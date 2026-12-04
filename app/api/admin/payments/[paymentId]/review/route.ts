import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const reviewSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  note: z.string().trim().max(500).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ paymentId: string }> },
) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const { paymentId } = await params;
  if (!z.string().uuid().safeParse(paymentId).success) return errorResponse("Invalid payment ID.");
  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid review.");

  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return errorResponse("Sign in required.", 401);
  const { data: profile, error: profileError } = await supabase
    .from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
  if (profileError) return errorResponse("Could not verify administrator access.", 500);
  if (profile?.role !== "admin") return errorResponse("Administrator access required.", 403);

  const { data, error } = await supabase.rpc("review_payment", {
    p_payment_id: paymentId,
    p_decision: parsed.data.decision,
    p_review_note: parsed.data.note || null,
  });
  if (error) return errorResponse(error.message, error.code === "42501" ? 403 : 409);
  return NextResponse.json({ result: data });
}
