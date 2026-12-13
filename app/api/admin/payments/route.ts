import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function getAdminClient() {
  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return { ok: false as const, error: "Sign in required.", status: 401 as const };
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (error) return { ok: false as const, error: "Could not verify administrator access.", status: 500 as const };
  if (profile?.role !== "admin") return { ok: false as const, error: "Administrator access required.", status: 403 as const };
  return { ok: true as const, supabase };
}

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const context = await getAdminClient();
  if (!context.ok) return errorResponse(context.error, context.status);

  const searchParams = new URL(request.url).searchParams;
  if (searchParams.get("history") === "true") {
    const parsedPage = z.coerce.number().int().min(0).safeParse(searchParams.get("page") ?? "0");
    const status = searchParams.get("status") ?? "all";
    if (!parsedPage.success) return errorResponse("Invalid payment history page.");
    if (!["all", "pending", "approved", "rejected"].includes(status)) {
      return errorResponse("Invalid payment status filter.");
    }

    const pageSize = 25;
    let query = context.supabase
      .from("payments")
      .select("id,user_id,kind,status,method,amount,currency,quantity,payment_reference,created_at,review_note,reviewed_at,profiles!payments_user_id_fkey(full_name),ticket_types(name,events(title,city)),membership_plans(name),merch_orders(recipient_name,contact_email,contact_phone,selected_size,merch_variants(label,merch_products(name)))", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(parsedPage.data * pageSize, parsedPage.data * pageSize + pageSize - 1);
    if (status !== "all") query = query.eq("status", status);

    const { data: payments, error, count } = await query;
    if (error) return errorResponse(`Could not load payment history: ${error.message}`, 500);
    return NextResponse.json({
      payments: payments ?? [],
      total: count ?? 0,
      page: parsedPage.data,
      pageSize,
    });
  }

  const { data: payments, error } = await context.supabase
    .from("payments")
    .select("id,user_id,kind,status,method,amount,currency,quantity,payment_reference,proof_path,created_at,profiles!payments_user_id_fkey(full_name),ticket_types(name,events(title,city)),membership_plans(name),merch_orders(recipient_name,contact_email,contact_phone,selected_size,merch_variants(label,merch_products(name)))")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) return errorResponse(`Could not load payment queue: ${error.message}`, 500);

  const results = await Promise.all((payments ?? []).map(async (payment) => {
    let proofUrl: string | null = null;
    const proofPath = payment.proof_path ?? null;
    if (proofPath) {
      const { data, error: signedUrlError } = await context.supabase.storage
        .from("payment-proofs")
        .createSignedUrl(proofPath, 300);
      if (signedUrlError || !data) {
        console.error("Could not create payment-proof link", signedUrlError?.message ?? "No signed URL returned.");
      } else {
        proofUrl = data.signedUrl;
      }
    }
    return { ...payment, proof_url: proofUrl };
  }));
  return NextResponse.json({ payments: results });
}
