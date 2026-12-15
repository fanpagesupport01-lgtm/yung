import type { MetadataRoute } from "next";
import { getSiteSettings } from "@/lib/site-settings";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const settings = await getSiteSettings();
  if (!settings.site_url) return [];

  const siteUrl = settings.site_url.replace(/\/+$/, "");
  const pages = ["", "/events", "/membership", "/merch", "/privacy"];
  const entries: MetadataRoute.Sitemap = pages.map((path) => ({
    url: `${siteUrl}${path}`,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.7,
  }));

  const supabase = await createSupabaseServerClient();
  const { data: events, error } = await supabase
    .from("events")
    .select("id,created_at")
    .eq("published", true);
  if (error) {
    console.error("Could not load events for sitemap:", error.message);
    return entries;
  }

  for (const event of events ?? []) {
    entries.push({
      url: `${siteUrl}/events/${event.id}`,
      lastModified: event.created_at,
      changeFrequency: "weekly",
      priority: 0.6,
    });
  }
  return entries;
}
