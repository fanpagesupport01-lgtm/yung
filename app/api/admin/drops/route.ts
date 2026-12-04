import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { requireAdmin } from "@/lib/supabase/require-admin";

const dropSchema = z.object({
  title: z.string().trim().min(1).max(140),
  body: z.string().trim().min(1).max(5000),
  mediaUrl: z.string().url().refine((value) => new URL(value).protocol === "https:", "Media URL must use HTTPS.").nullable(),
  mediaType: z.enum(["image", "video", "audio"]).nullable(),
  audience: z.enum(["public", "members"]),
  requiredPlanId: z.string().uuid().nullable(),
  minPassportShows: z.number().int().min(0).max(1000),
  published: z.boolean(),
}).superRefine((drop, context) => {
  if (Boolean(drop.mediaUrl) !== Boolean(drop.mediaType)) {
    context.addIssue({ code: "custom", message: "Choose a media type when a media URL is provided." });
  }
});

const dropUpdateSchema = dropSchema.extend({ id: z.string().uuid() });

function dropRecord(drop: z.infer<typeof dropSchema>) {
  return {
    title: drop.title,
    body: drop.body,
    media_url: drop.mediaUrl,
    media_type: drop.mediaType,
    audience: drop.audience,
    required_plan_id: drop.requiredPlanId,
    min_passport_shows: drop.minPassportShows,
    published: drop.published,
    updated_at: new Date().toISOString(),
  };
}

export async function GET() {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const { data: drops, error } = await context.supabase
    .from("afterglow_drops")
    .select("id,title,body,media_url,media_type,audience,required_plan_id,min_passport_shows,published,created_at,updated_at,membership_plans(name)")
    .order("created_at", { ascending: false });
  if (error) return errorResponse(`Could not load Afterglow Drops: ${error.message}`, 500);
  return NextResponse.json({ drops });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = dropSchema.safeParse(body);
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid Afterglow Drop.");
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const { data: drop, error } = await context.supabase
    .from("afterglow_drops")
    .insert({ ...dropRecord(parsed.data), created_by: context.user.id })
    .select("id,title,published")
    .single();
  if (error) return errorResponse(`Could not create Afterglow Drop: ${error.message}`, 400);
  return NextResponse.json({ drop }, { status: 201 });
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = dropUpdateSchema.safeParse(body);
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid Afterglow Drop.");
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const { id, ...drop } = parsed.data;
  const { data, error } = await context.supabase
    .from("afterglow_drops")
    .update(dropRecord(drop))
    .eq("id", id)
    .select("id,title,published")
    .single();
  if (error) return errorResponse(`Could not update Afterglow Drop: ${error.message}`, 400);
  return NextResponse.json({ drop: data });
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = z.object({ id: z.string().uuid() }).safeParse(body);
  if (!parsed.success) return errorResponse("A valid Afterglow Drop ID is required.");
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const { error } = await context.supabase.from("afterglow_drops").delete().eq("id", parsed.data.id);
  if (error) return errorResponse(`Could not delete Afterglow Drop: ${error.message}`, 400);
  return NextResponse.json({ deleted: true });
}