export const SITE_LANGUAGE_CODES = [
  "en",
  "fr",
  "es",
  "de",
  "zh",
  "ja",
  "ko",
  "pt",
  "it",
  "hi",
  "ar",
  "ru",
] as const;

export type SiteLanguageCode = (typeof SITE_LANGUAGE_CODES)[number];
export type SiteTranslations = Partial<Record<SiteLanguageCode, Record<string, string>>>;

export type SiteSettings = {
  artist_name: string;
  site_name: string;
  tagline: string;
  seo_title: string;
  seo_description: string;
  site_url: string;
  theme_color: string;
  artist_photo_url: string;
  logo_url: string;
  favicon_url: string;
  app_icon_url: string;
  translations: SiteTranslations;
  updated_at: string | null;
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  artist_name: "yung kai",
  site_name: "The Afterglow Club",
  tagline: "Made with feeling.",
  seo_title: "yung kai — The Afterglow Club",
  seo_description: "The official yung kai fan club. Find tour dates, join the community, and celebrate the music of Max Zhang.",
  site_url: "",
  theme_color: "#05080f",
  artist_photo_url: "/images/artist/hero.webp",
  logo_url: "",
  favicon_url: "/images/favicon.png",
  app_icon_url: "/images/yung-kai-app-512.png",
  translations: {},
  updated_at: null,
};
