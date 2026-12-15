import { NextResponse } from "next/server";
import { z } from "zod";
import type { User } from "@supabase/supabase-js";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";

const inviteSchema = z.object({
  email: z.string().trim().email().max(254),
  fullName: z.string().trim().min(1).max(100),
});

const updateSchema = z.object({
  id: z.string().uuid(),
  fullName: z.string().trim().min(1).max(100),
  role: z.enum(["fan", "admin"]),
  disabled: z.boolean(),
});

async function activeAdminCount(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  adminProfiles: { id: string }[],
) {
  let count = 0;
  for (let page = 1; ; page += 1) {
    const { data, error: usersError } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (usersError) throw new Error(`Could not check account status: ${usersError.message}`);
    const enabledIds = new Set(
      data.users.filter((user) => !user.banned_until || new Date(user.banned_until) <= new Date()).map((user) => user.id),
    );
    count += adminProfiles.filter((profile) => enabledIds.has(profile.id)).length;
    if (data.users.length < 1000) break;
  }
  return count;
}

export async function GET() {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch (error) {
    return errorResponse(error instanceof Error ? error.message : "Admin account management is not configured.", 503);
  }

  const users: User[] = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return errorResponse(`Could not load users: ${error.message}`, 500);
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }

  const { data: profiles, error: profileError } = await context.supabase
    .from("profiles")
    .select("id,full_name,role,created_at");
  if (profileError) return errorResponse(`Could not load user profiles with the signed-in admin session: ${profileError.message}`, 500);
  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  return NextResponse.json({
    users: users.map((user) => {
      const profile = profileById.get(user.id);
      return {
        id: user.id,
        email: user.email ?? "",
        full_name: profile?.full_name || String(user.user_metadata?.full_name ?? ""),
        role: profile?.role ?? "fan",
        created_at: profile?.created_at ?? user.created_at,
        disabled: Boolean(user.banned_until && new Date(user.banned_until) > new Date()),
      };
    }),
  });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);
  const body = await request.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid invitation.");

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.auth.admin.inviteUserByEmail(parsed.data.email, {
      data: { full_name: parsed.data.fullName },
      redirectTo: `${new URL(request.url).origin}/auth/callback`,
    });
    if (error) return errorResponse(`Could not invite user: ${error.message}`, 400);
    if (!data.user) return errorResponse("Supabase did not return the invited user.", 500);
    const { error: profileError } = await context.supabase
      .from("profiles")
      .update({ full_name: parsed.data.fullName })
      .eq("id", data.user.id);
    if (profileError) return errorResponse(`User was invited, but their profile could not be updated: ${profileError.message}`, 500);
    return NextResponse.json({ invited: true, userId: data.user.id }, { status: 201 });
  } catch (error) {
    return errorResponse(error instanceof Error ? error.message : "Admin account management is not configured.", 503);
  }
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);
  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid user update.");
  if (parsed.data.id === context.user.id && (parsed.data.disabled || parsed.data.role !== "admin")) {
    return errorResponse("You cannot disable or demote your own administrator account.");
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: existing, error: userError } = await admin.auth.admin.getUserById(parsed.data.id);
    if (userError) return errorResponse(`Could not load user account: ${userError.message}`, 502);
    if (!existing.user) return errorResponse("User account was not found.", 404);
    const { data: existingProfile, error: profileError } = await context.supabase
      .from("profiles")
      .select("role")
      .eq("id", parsed.data.id)
      .maybeSingle();
    if (profileError) return errorResponse(`Could not load user profile: ${profileError.message}`, 500);
    if (!existingProfile) return errorResponse("User profile was not found.", 404);

    const userIsActive = !existing.user.banned_until || new Date(existing.user.banned_until) <= new Date();
    const removesActiveAdmin = existingProfile?.role === "admin"
      && userIsActive
      && (parsed.data.disabled || parsed.data.role !== "admin");
    if (removesActiveAdmin) {
      const { data: adminProfiles, error: adminProfilesError } = await context.supabase
        .from("profiles")
        .select("id")
        .eq("role", "admin");
      if (adminProfilesError) {
        return errorResponse(`Could not verify the active administrator count: ${adminProfilesError.message}`, 500);
      }
      if (await activeAdminCount(admin, adminProfiles ?? []) <= 1) {
        return errorResponse("The last active administrator cannot be disabled or demoted.");
      }
    }

    const { error: updateError } = await context.supabase
      .from("profiles")
      .update({ full_name: parsed.data.fullName, role: parsed.data.role })
      .eq("id", parsed.data.id);
    if (updateError) return errorResponse(`Could not update user profile: ${updateError.message}`, 400);

    const { error: banError } = await admin.auth.admin.updateUserById(parsed.data.id, {
      ban_duration: parsed.data.disabled ? "876000h" : "none",
    });
    if (banError) return errorResponse(`Profile updated, but account access could not be changed: ${banError.message}`, 400);
    return NextResponse.json({ updated: true });
  } catch (error) {
    return errorResponse(error instanceof Error ? error.message : "Admin account management is not configured.", 503);
  }
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const body = await request.json().catch(() => null);
  const parsed = z.object({ id: z.string().uuid() }).safeParse(body);
  if (!parsed.success) return errorResponse("A valid user ID is required.");
  if (parsed.data.id === context.user.id) {
    return errorResponse("You cannot delete your own administrator account.", 403);
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: existing, error: userError } = await admin.auth.admin.getUserById(parsed.data.id);
    if (userError || !existing.user) return errorResponse("User account was not found.", 404);

    const proofPaths: string[] = [];
    for (let offset = 0; ; offset += 100) {
      const { data: files, error: listError } = await admin.storage
        .from("payment-proofs")
        .list(parsed.data.id, { limit: 100, offset });
      if (listError) {
        return errorResponse(`Could not inspect payment proof files: ${listError.message}`, 500);
      }
      proofPaths.push(...(files ?? [])
        .filter((file) => file.id !== null)
        .map((file) => `${parsed.data.id}/${file.name}`));
      if (!files || files.length < 100) break;
    }

    const { error: purgeError } = await admin.rpc("admin_purge_user_data", {
      p_actor_id: context.user.id,
      p_target_user_id: parsed.data.id,
    });
    if (purgeError) {
      if (purgeError.code === "PGRST202") {
        return errorResponse("The permanent account deletion migration is not available in the database. Apply the latest Supabase migration, then retry.", 503);
      }
      const status = purgeError.code === "42501" ? 403 : purgeError.code === "P0002" ? 404 : 409;
      return errorResponse(`Could not purge user data: ${purgeError.message}`, status);
    }

    for (let offset = 0; offset < proofPaths.length; offset += 100) {
      const { error: removeError } = await admin.storage
        .from("payment-proofs")
        .remove(proofPaths.slice(offset, offset + 100));
      if (removeError) {
        return errorResponse(`User data was purged, but payment proof files could not be removed. Retry deletion to finish cleanup: ${removeError.message}`, 500);
      }
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(parsed.data.id);
    if (deleteError) {
      return errorResponse(`User data was purged, but the Auth account could not be deleted. Retry deletion to finish cleanup: ${deleteError.message}`, 500);
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return errorResponse(error instanceof Error ? error.message : "Admin account deletion is not configured.", 503);
  }
}
