"use client";

import { useLanguage } from "@/components/language-provider";

function replaceBrandName(value: string, previousNames: string[], nextName: string) {
  const names = previousNames.filter((name, index, list) =>
    name.trim() && list.findIndex((candidate) => candidate.toLowerCase() === name.toLowerCase()) === index,
  );
  return names.reduce((text, name) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return text.replace(new RegExp(escaped, "gi"), () => nextName);
  }, value);
}

export function SiteText({ value }: { value: string }) {
  const { siteSettings } = useLanguage();
  const withArtist = replaceBrandName(value, [siteSettings.artist_name, "yung kai"], siteSettings.artist_name);
  const withSite = replaceBrandName(
    withArtist,
    [siteSettings.site_name, "The Afterglow Club", "Afterglow Club"],
    siteSettings.site_name,
  );
  return <>{replaceBrandName(withSite, [siteSettings.tagline, "Made with feeling."], siteSettings.tagline)}</>;
}
