import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/require-admin";

const eventSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(5000).default(""),
  venue: z.string().trim().min(1).max(200),
  city: z.string().trim().min(1).max(100),
  country: z.string().trim().max(100).default(""),
  startsAt: z.string().datetime(),
  published: z.boolean().default(false),
  ticketTypes: z.array(z.object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1).max(80),
    price: z.number().finite().min(0),
    currency: z.string().regex(/^[A-Z]{3}$/),
    capacity: z.number().int().min(0),
  })).max(20).default([]),
});

export async function GET() {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const { data: events, error } = await context.supabase
    .from("events")
    .select("id,title,description,venue,city,country,starts_at,published,ticket_types(id,name,price,currency,capacity,available)")
    .order("starts_at", { ascending: true })
    .limit(1000);
  if (error) return errorResponse(`Could not load events: ${error.message}`, 500);
  return NextResponse.json({ events });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid event.");
  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return errorResponse("Sign in required.", 401);
  const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
  if (profileError) return errorResponse("Could not verify administrator access.", 500);
  if (profile?.role !== "admin") return errorResponse("Administrator access required.", 403);

  const { data, error } = await supabase.rpc("create_event_with_tickets", {
    p_event: {
      title: parsed.data.title,
      description: parsed.data.description,
      venue: parsed.data.venue,
      city: parsed.data.city,
      country: parsed.data.country,
      starts_at: parsed.data.startsAt,
      published: parsed.data.published,
    },
    p_ticket_types: parsed.data.ticketTypes,
  });
  if (error) return errorResponse(error.message, error.code === "42501" ? 403 : 400);
  return NextResponse.json({ event: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) {
    return errorResponse(parsed.success ? "An event ID is required." : parsed.error.issues[0]?.message ?? "Invalid event.");
  }
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);
  const { id, ...event } = parsed.data;
  const { data, error } = await context.supabase.rpc("update_event_with_tickets", {
    p_event_id: id,
    p_event: {
      title: event.title,
      description: event.description,
      venue: event.venue,
      city: event.city,
      country: event.country,
      starts_at: event.startsAt,
      published: event.published,
    },
    p_ticket_types: event.ticketTypes,
  });
  if (error) return errorResponse(`Could not update event: ${error.message}`, error.code === "42501" ? 403 : 400);
  return NextResponse.json({ event: data });
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = z.object({ id: z.string().uuid() }).safeParse(body);
  if (!parsed.success) return errorResponse("A valid event ID is required.");
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);
  const { error } = await context.supabase.from("events").delete().eq("id", parsed.data.id);
  if (error) return errorResponse(`Could not delete event: ${error.message}`, 409);
  return NextResponse.json({ deleted: true });
}
