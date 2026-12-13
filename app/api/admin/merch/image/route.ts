import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { requireAdmin } from "@/lib/supabase/require-admin";

const imageTypes = {
  "image/jpeg": { extension: "jpg", matches: (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  "image/png": { extension: "png", matches: (bytes: Uint8Array) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte) },
  "image/webp": { extension: "webp", matches: (bytes: Uint8Array) => String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP" },
};

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 5 * 1024 * 1024 + 64 * 1024) {
    return errorResponse("Merch images must be under 5 MB.");
  }

  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse("Expected an image upload.");
  }

  const image = formData.get("image");
  if (!(image instanceof File) || image.size === 0 || image.size > 5 * 1024 * 1024) {
    return errorResponse("Choose an image under 5 MB.");
  }
  const format = Object.entries(imageTypes).find(([contentType]) => contentType === image.type)?.[1];
  if (!format) return errorResponse("Merch images must be JPEG, PNG, or WebP.");

  const header = new Uint8Array(await image.slice(0, 12).arrayBuffer());
  if (!format.matches(header)) return errorResponse("The uploaded file content does not match its image format.");

  const path = `products/${randomUUID()}.${format.extension}`;
  const { error } = await context.supabase.storage
    .from("merch-images")
    .upload(path, image, { contentType: image.type, upsert: false });
  if (error) return errorResponse(`Image upload failed: ${error.message}`, 400);

  const { data } = context.supabase.storage.from("merch-images").getPublicUrl(path);
  return NextResponse.json({ imageUrl: data.publicUrl }, { status: 201 });
}
