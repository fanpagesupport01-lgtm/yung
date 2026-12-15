import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, isSupabaseConfigured } from "@/lib/http";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";
import { SITE_LANGUAGE_CODES, type SiteLanguageCode } from "@/lib/site-settings-types";

const imageUrl = z.string().trim().max(2048).refine(
  (value) => !value || value.startsWith("/images/") || value.startsWith("https://"),
  "Image URLs must use HTTPS or the site's /images directory.",
);

function isValidHttpsUrl(value: string) {
  if (!value) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

const settingsSchema = z.object({
  artist_name: z.string().trim().min(1).max(80),
  site_name: z.string().trim().min(1).max(100),
  tagline: z.string().trim().max(180),
  seo_title: z.string().trim().min(1).max(160),
  seo_description: z.string().trim().max(320),
  site_url: z.string().trim().max(2048).refine(isValidHttpsUrl, "Enter a valid HTTPS site URL."),
  theme_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  artist_photo_url: imageUrl,
  logo_url: imageUrl,
  favicon_url: imageUrl,
  app_icon_url: imageUrl,
  translations: z.record(
    z.enum(SITE_LANGUAGE_CODES),
    z.record(z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,79}$/), z.string().max(5000)),
  ),
}).strict();

const assetFields = ["artist_photo_url", "logo_url", "favicon_url", "app_icon_url"] as const;
type AssetField = (typeof assetFields)[number];

function replaceBrandName(value: string, previousName: string, nextName: string) {
  const names = [previousName, "yung kai"].filter((name, index, list) =>
    name.trim() && list.findIndex((candidate) => candidate.toLowerCase() === name.toLowerCase()) === index,
  );
  return names.reduce((text, name) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return text.replace(new RegExp(escaped, "gi"), () => nextName);
  }, value);
}

function getStoredAssetPath(url: string, supabaseUrl: string) {
  try {
    const parsedUrl = new URL(url);
    const projectUrl = new URL(supabaseUrl);
    const prefix = "/storage/v1/object/public/site-assets/";
    if (parsedUrl.origin !== projectUrl.origin || !parsedUrl.pathname.startsWith(prefix)) return null;
    return decodeURIComponent(parsedUrl.pathname.slice(prefix.length));
  } catch {
    return null;
  }
}

export async function GET() {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.from("site_settings").select("*").eq("id", "main").maybeSingle();
    if (error) return errorResponse(`Could not load site settings: ${error.message}`, 500);
    if (!data) return errorResponse("Site settings are missing. Apply the site customization migration first.", 503);
    return NextResponse.json({ settings: data });
  } catch (error) {
    return errorResponse(error instanceof Error ? error.message : "Site settings are not configured.", 503);
  }
}

export async function PUT(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase is not configured.", 503);
  const context = await requireAdmin();
  if (!context.ok) return errorResponse(context.error, context.status);

  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid site settings.");

  try {
    const admin = createSupabaseAdminClient();
    const { data: existing, error: loadError } = await admin
      .from("site_settings")
      .select("artist_name,site_name,seo_title,seo_description,translations,artist_photo_url,logo_url,favicon_url,app_icon_url")
      .eq("id", "main")
      .maybeSingle();
    if (loadError) return errorResponse(`Could not load the current site assets: ${loadError.message}`, 500);
    if (!existing) return errorResponse("Site settings are missing. Apply the site customization migration first.", 503);

    const settings = { ...parsed.data };
    if (existing.artist_name && existing.artist_name.toLowerCase() !== settings.artist_name.toLowerCase()) {
      settings.seo_title = replaceBrandName(settings.seo_title, existing.artist_name, settings.artist_name);
      settings.seo_description = replaceBrandName(settings.seo_description, existing.artist_name, settings.artist_name);
      const translations = { ...settings.translations };
      for (const language of SITE_LANGUAGE_CODES as readonly SiteLanguageCode[]) {
        const localeCopy = translations[language];
        if (!localeCopy) continue;
        translations[language] = Object.fromEntries(
          Object.entries(localeCopy).map(([key, value]) => [key, replaceBrandName(value, existing.artist_name, settings.artist_name)]),
        );
      }
      settings.translations = translations;
    }
    if (existing.site_name && existing.site_name.toLowerCase() !== settings.site_name.toLowerCase()) {
      settings.seo_title = replaceBrandName(settings.seo_title, existing.site_name, settings.site_name);
      settings.seo_description = replaceBrandName(settings.seo_description, existing.site_name, settings.site_name);
      const translations = { ...settings.translations };
      for (const language of SITE_LANGUAGE_CODES as readonly SiteLanguageCode[]) {
        const localeCopy = translations[language];
        if (!localeCopy) continue;
        translations[language] = Object.fromEntries(
          Object.entries(localeCopy).map(([key, value]) => [
            key,
            replaceBrandName(value, existing.site_name, settings.site_name),
          ]),
        );
      }
      settings.translations = translations;
    }

    const { data, error } = await admin
      .from("site_settings")
      .update({ ...settings, updated_at: new Date().toISOString() })
      .eq("id", "main")
      .select("*")
      .single();
    if (error) return errorResponse(`Could not save site settings: ${error.message}`, 400);

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const obsoletePaths = supabaseUrl
      ? assetFields
          .filter((field) => existing[field] !== settings[field])
          .map((field) => getStoredAssetPath(existing[field] ?? "", supabaseUrl))
          .filter((path): path is string => Boolean(path))
      : [];
    if (obsoletePaths.length) {
      const { error: cleanupError } = await admin.storage.from("site-assets").remove(obsoletePaths);
      if (cleanupError) {
        console.error("Could not remove replaced site assets:", cleanupError.message);
      }
    }

    return NextResponse.json({ settings: data });
  } catch (error) {
    return errorResponse(error instanceof Error ? error.message : "Site settings are not configured.", 503);
  }
}
