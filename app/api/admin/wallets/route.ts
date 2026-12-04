import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const walletSchema = z.object({
  wallets: z.array(z.object({
    method: z.enum(["btc", "eth", "usdt_bep20", "usdt_trc20"]),
    address: z.string().trim().max(250),
    instructions: z.string().trim().max(1000).default(""),
  })).length(4),
});

export async function GET() {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("wallet_settings")
    .select("method,address,instructions")
    .order("method");
  if (error) return errorResponse(`Could not load wallet settings: ${error.message}`, 500);
  return NextResponse.json({ wallets: data });
}

export async function PUT(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = walletSchema.safeParse(body);
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid wallet settings.");

  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return errorResponse("Sign in required.", 401);
  const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
  if (profileError) return errorResponse("Could not verify administrator access.", 500);
  if (profile?.role !== "admin") return errorResponse("Administrator access required.", 403);

  const { error } = await supabase.rpc("update_wallet_settings", {
    p_wallets: parsed.data.wallets,
  });
  if (error) return errorResponse(`Could not save payment wallets: ${error.message}`, error.code === "42501" ? 403 : 400);
  return NextResponse.json({ saved: true });
}
