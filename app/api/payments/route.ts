import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  kind: z.enum(["ticket", "membership"]),
  itemId: z.string().uuid(),
  method: z.enum(["gift_card", "btc", "eth", "usdt_bep20", "usdt_trc20"]),
  quantity: z.coerce.number().int().min(1).max(10),
  reference: z.string().trim().max(200).optional(),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 6 * 1024 * 1024) return errorResponse("Payment submission is too large.");

  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return errorResponse("Sign in to submit a payment.", 401);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse("Expected a multipart form submission.");
  }

  const parsed = requestSchema.safeParse({
    kind: formData.get("kind"),
    itemId: formData.get("itemId"),
    method: formData.get("method"),
    quantity: formData.get("quantity"),
    reference: formData.get("reference") || undefined,
  });
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message ?? "Invalid payment details.");
  }

  const { kind, itemId, method, quantity, reference } = parsed.data;
  const proofValue = formData.get("proof");
  const proof = proofValue instanceof File && proofValue.size > 0 ? proofValue : null;
  if (proof && (proof.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(proof.type))) {
    return errorResponse("Payment proof must be a JPEG, PNG, or WebP image under 5 MB.");
  }
  if (method === "gift_card" && proof && !["image/jpeg", "image/png", "image/webp"].includes(proof.type)) {
    return errorResponse("Unsupported gift card image format.");
  }
  if (method !== "gift_card" && proof) {
    return errorResponse("Gift card images can only be submitted with the gift card payment option.");
  }
  if (method !== "gift_card" && !reference) {
    return errorResponse("Enter the blockchain transaction hash or payment reference.");
  }
  if (method !== "gift_card") {
    const { data: wallet, error: walletError } = await supabase
      .from("wallet_settings")
      .select("address")
      .eq("method", method)
      .maybeSingle();
    if (walletError) return errorResponse("Unable to verify the payment wallet.", 500);
    if (!wallet?.address.trim()) return errorResponse("This payment wallet has not been published yet.");
  }

  let proofPath: string | null = null;
  if (proof) {
    const header = new Uint8Array(await proof.slice(0, 12).arrayBuffer());
    const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    const isPng = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
      .every((byte, index) => header[index] === byte);
    const isWebp = String.fromCharCode(...header.slice(0, 4)) === "RIFF"
      && String.fromCharCode(...header.slice(8, 12)) === "WEBP";
    if (
      (proof.type === "image/jpeg" && !isJpeg)
      || (proof.type === "image/png" && !isPng)
      || (proof.type === "image/webp" && !isWebp)
    ) {
      return errorResponse("The uploaded file content does not match its image format.");
    }
    const extension = proof.type === "image/png" ? "png" : proof.type === "image/webp" ? "webp" : "jpg";
    proofPath = `${authData.user.id}/${randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("payment-proofs")
      .upload(proofPath, proof, { contentType: proof.type, upsert: false });
    if (uploadError) return errorResponse(`Payment proof upload failed: ${uploadError.message}`, 400);
  }

  const { data, error } = await supabase.rpc("create_pending_purchase", {
    p_kind: kind,
    p_method: method,
    p_ticket_type_id: kind === "ticket" ? itemId : null,
    p_membership_plan_id: kind === "membership" ? itemId : null,
    p_quantity: kind === "ticket" ? quantity : 1,
    p_payment_reference: reference || null,
    p_proof_path: proofPath,
  });

  if (error) {
    if (proofPath) {
      const { error: cleanupError } = await supabase.storage.from("payment-proofs").remove([proofPath]);
      if (cleanupError) {
        console.error("Could not remove unreferenced payment proof", cleanupError.message);
      }
    }
    return errorResponse(error.message, error.code === "42501" ? 403 : 400);
  }

  const result = data as { payment_id?: string; status?: string };
  if (!result.payment_id || !result.status) {
    return errorResponse("The payment request could not be confirmed.", 500);
  }
  return NextResponse.json(
    { paymentId: result.payment_id, status: result.status },
    { status: 201 },
  );
}
