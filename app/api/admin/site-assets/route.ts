import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";

const assetKinds = ["artist_photo", "logo", "favicon", "app_icon"] as const;
type AssetKind = (typeof assetKinds)[number];
const maxBytes = 5 * 1024 * 1024;

function hasValidImageSignature(bytes: Uint8Array, contentType: string) {
  if (contentType === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (contentType === "image/png") {
    return [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
      .every((byte, index) => bytes[index] === byte);
  }
  return contentType === "image/webp"
    && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  const kind = formData?.get("kind");
  if (!(file instanceof File) || typeof kind !== "string" || !assetKinds.includes(kind as AssetKind)) {
    return errorResponse("Choose a supported site image to upload.");
  }
  if (file.size < 1 || file.size > maxBytes) {
    return errorResponse("Images must be smaller than 5 MB.");
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return errorResponse("Upload a JPEG, PNG, or WebP image.");
  }
  if ((kind === "favicon" || kind === "app_icon") && file.type !== "image/png") {
    return errorResponse("Favicon and app icons must be PNG files.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasValidImageSignature(bytes, file.type)) {
    return errorResponse("The uploaded file content does not match its image format.");
  }

  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const path = `branding/${kind}/${randomUUID()}.${extension}`;
  try {
    const admin = createSupabaseAdminClient();
    const { error } = await admin.storage.from("site-assets").upload(path, bytes, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false,
    });
    if (error) return errorResponse(`Could not upload site image: ${error.message}`, 400);

    const { data } = admin.storage.from("site-assets").getPublicUrl(path);
    if (!data.publicUrl) {
      const { error: cleanupError } = await admin.storage.from("site-assets").remove([path]);
      if (cleanupError) console.error("Could not clean up an unused site image:", cleanupError.message);
      return errorResponse("The uploaded image URL could not be generated.", 500);
    }
    return NextResponse.json({ url: data.publicUrl });
  } catch (error) {
    return errorResponse(error instanceof Error ? error.message : "Site image uploads are not configured.", 503);
  }
}
