import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const redeemSchema = z.object({ ticketCode: z.string().uuid() });

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = redeemSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Enter a valid ticket QR code.");

  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return errorResponse("Sign in required.", 401);
  const { data: result, error } = await supabase.rpc("redeem_ticket", {
    p_ticket_code: parsed.data.ticketCode,
  });
  if (error) return errorResponse(error.message, error.code === "42501" ? 403 : 409);
  return NextResponse.json({ result });
}
