import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { requireAdmin } from "@/lib/supabase/require-admin";

const merchSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(140),
  category: z.string().trim().min(1).max(60),
  description: z.string().trim().max(3000).default(""),
  imageUrl: z.string().trim().url().refine((value) => new URL(value).protocol === "https:", "Image URL must use HTTPS.").or(z.literal("")).default(""),
  price: z.number().finite().min(0.01).max(999999999.99),
  currency: z.string().regex(/^[A-Z]{3}$/),
  active: z.boolean().default(true),
  variants: z.array(z.object({
    id: z.string().uuid().optional(),
    label: z.string().trim().min(1).max(100),
    stock: z.number().int().min(0).max(10000),
  })).min(1).max(30),
});

export async function GET() {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const { data: products, error } = await context.supabase
    .from("merch_products")
    .select("id,name,category,description,image_url,price,currency,active,created_at,merch_variants(id,label,stock,available)")
    .order("created_at", { ascending: false });
  if (error) return errorResponse(`Could not load merch products: ${error.message}`, 500);
  return NextResponse.json({ products });
}

async function saveProduct(request: Request, update: boolean) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = merchSchema.safeParse(body);
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid merch product.");
  if (update && !parsed.data.id) return errorResponse("A product ID is required.");
  if (!update && parsed.data.id) return errorResponse("A product ID cannot be supplied when creating a product.");
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const { id, variants, imageUrl, ...product } = parsed.data;
  const { data, error } = await context.supabase.rpc("save_merch_product", {
    p_product: { ...product, image_url: imageUrl || null },
    p_variants: variants,
    p_product_id: id ?? null,
  });
  if (error) return errorResponse(`Could not save merch product: ${error.message}`, error.code === "42501" ? 403 : 400);
  return NextResponse.json({ product: data }, { status: update ? 200 : 201 });
}

export async function POST(request: Request) {
  return saveProduct(request, false);
}

export async function PATCH(request: Request) {
  return saveProduct(request, true);
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const body = await request.json().catch(() => null);
  const parsed = z.object({ id: z.string().uuid() }).safeParse(body);
  if (!parsed.success) return errorResponse("A valid product ID is required.");
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const { error } = await context.supabase.from("merch_products").delete().eq("id", parsed.data.id);
  if (error) {
    if (error.code === "23503") return errorResponse("This product has order history and cannot be deleted. Deactivate it instead.", 409);
    return errorResponse(`Could not delete merch product: ${error.message}`, 400);
  }
  return NextResponse.json({ deleted: true });
}
