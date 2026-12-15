import type { Metadata, Viewport } from "next";
import { LanguageProvider } from "@/components/language-provider";
import { BackToTop } from "@/components/back-to-top";
import { PwaInstallPrompt } from "@/components/pwa-install-prompt";
import { Preloader } from "@/components/preloader";
import { TawkSupportWidget } from "@/components/tawk-support-widget";
import { getSiteSettings } from "@/lib/site-settings";
import type { CSSProperties } from "react";
import "../styles.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const image = settings.artist_photo_url;
  return {
    metadataBase: settings.site_url ? new URL(settings.site_url) : undefined,
    title: {
      default: settings.seo_title,
      template: `%s | ${settings.site_name}`,
    },
    applicationName: settings.site_name,
    description: settings.seo_description,
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      title: settings.artist_name,
      statusBarStyle: "black-translucent",
    },
    icons: {
      icon: settings.favicon_url,
      apple: settings.app_icon_url,
    },
    openGraph: {
      type: "website",
      siteName: settings.site_name,
      title: settings.seo_title,
      description: settings.seo_description,
      images: image ? [image] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: settings.seo_title,
      description: settings.seo_description,
      images: image ? [image] : [],
    },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const settings = await getSiteSettings();
  return { themeColor: settings.theme_color };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const siteSettings = await getSiteSettings();
  const artistPhoto = `url(${JSON.stringify(siteSettings.artist_photo_url)})`;
  return (
    <html lang="en">
      <body style={{ "--artist-photo": artistPhoto } as CSSProperties} suppressHydrationWarning>
        <LanguageProvider initialSettings={siteSettings}>
          <Preloader />
          {children}
          <PwaInstallPrompt />
          <TawkSupportWidget />
          <BackToTop />
        </LanguageProvider>
      </body>
    </html>
  );
}
