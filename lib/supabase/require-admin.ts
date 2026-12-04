import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return { ok: false as const, error: "Sign in required.", status: 401 as const };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (error) {
    return { ok: false as const, error: "Could not verify administrator access.", status: 500 as const };
  }
  if (profile?.role !== "admin") {
    return { ok: false as const, error: "Administrator access required.", status: 403 as const };
  }

  return { ok: true as const, supabase, user: authData.user };
}
