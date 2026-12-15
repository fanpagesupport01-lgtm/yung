import "server-only";

import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from "@/lib/site-settings-types";

function validSiteUrl(value: string) {
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol === "https:") return value;
  } catch {
    console.error("The configured site URL must be a valid HTTPS URL.");
    return "";
  }
  console.error("The configured site URL must use HTTPS.");
  return "";
}

function getDefaultSiteUrl() {
  return validSiteUrl(process.env.NEXT_PUBLIC_SITE_URL ?? DEFAULT_SITE_SETTINGS.site_url);
}

export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("site_settings")
    .select("*")
    .eq("id", "main")
    .maybeSingle();

  if (error) {
    console.error("Could not load site settings:", error.message);
    return {
      ...DEFAULT_SITE_SETTINGS,
      site_url: getDefaultSiteUrl(),
    };
  }

  if (!data) {
    return {
      ...DEFAULT_SITE_SETTINGS,
      site_url: getDefaultSiteUrl(),
    };
  }

  const row = data as Partial<SiteSettings>;
  return {
    ...DEFAULT_SITE_SETTINGS,
    ...row,
    site_url: validSiteUrl(row.site_url || getDefaultSiteUrl()),
    translations: row.translations && typeof row.translations === "object" ? row.translations : {},
  };
});
