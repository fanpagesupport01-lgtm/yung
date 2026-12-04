import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { requireAdmin } from "@/lib/supabase/require-admin";

const planSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(1000).default(""),
  price: z.number().finite().min(0),
  currency: z.string().regex(/^[A-Z]{3}$/),
  durationDays: z.number().int().min(1).max(3650),
  benefits: z.array(z.string().trim().min(1).max(200)).max(20),
  active: z.boolean().default(true),
});

const planUpdateSchema = planSchema.extend({ id: z.string().uuid() });

export async function GET() {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);
  const { data: plans, error } = await context.supabase
    .from("membership_plans")
    .select("id,name,description,price,currency,duration_days,benefits,active")
    .order("price", { ascending: true });
  if (error) return errorResponse(`Could not load membership plans: ${error.message}`, 500);
  return NextResponse.json({ plans });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = planSchema.safeParse(body);
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid membership plan.");
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const plan = parsed.data;
  const { data, error } = await context.supabase.from("membership_plans").insert({
    name: plan.name,
    description: plan.description,
    price: plan.price,
    currency: plan.currency,
    duration_days: plan.durationDays,
    benefits: plan.benefits,
    active: plan.active,
  }).select("id,name").single();
  if (error) return errorResponse(`Could not save membership plan: ${error.message}`, 400);
  return NextResponse.json({ plan: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = planUpdateSchema.safeParse(body);
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid membership plan.");
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const { id, ...plan } = parsed.data;
  const { data, error } = await context.supabase.from("membership_plans").update({
    name: plan.name,
    description: plan.description,
    price: plan.price,
    currency: plan.currency,
    duration_days: plan.durationDays,
    benefits: plan.benefits,
    active: plan.active,
  }).eq("id", id).select("id,name").single();
  if (error) return errorResponse(`Could not update membership plan: ${error.message}`, 400);
  return NextResponse.json({ plan: data });
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = z.object({ id: z.string().uuid() }).safeParse(body);
  if (!parsed.success) return errorResponse("A valid membership plan ID is required.");
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const { error } = await context.supabase.from("membership_plans").delete().eq("id", parsed.data.id);
  if (error) {
    if (error.code === "23503") {
      return errorResponse("This plan is linked to payment or membership records. Deactivate it instead.", 409);
    }
    return errorResponse(`Could not delete membership plan: ${error.message}`, 400);
  }
  return NextResponse.json({ deleted: true });
}
