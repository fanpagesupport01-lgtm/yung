import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const verifySchema = z.object({ memberNumber: z.string().trim().min(1).max(40) });

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) return errorResponse("Enter a valid membership number.");
  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return errorResponse("Sign in required.", 401);
  const { data, error } = await supabase.rpc("verify_membership", { p_member_number: parsed.data.memberNumber });
  if (error) return errorResponse(error.message, error.code === "42501" ? 403 : 404);
  return NextResponse.json({ membership: data });
}
