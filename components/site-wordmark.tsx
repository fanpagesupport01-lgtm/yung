"use client";

import { useLanguage } from "@/components/language-provider";

export function SiteWordmark({ className = "site-wordmark-content" }: { className?: string }) {
  const { siteSettings } = useLanguage();

  if (siteSettings.logo_url) {
    return <img className={`${className} site-brand-image`} src={siteSettings.logo_url} alt={siteSettings.artist_name} />;
  }

  return <span className={className}>{siteSettings.artist_name}</span>;
}
