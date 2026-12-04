import type { Metadata, Viewport } from "next";
import { LanguageProvider } from "@/components/language-provider";
import { LanguageWidget } from "@/components/language-widget";
import { BackToTop } from "@/components/back-to-top";
import { PwaInstallPrompt } from "@/components/pwa-install-prompt";
import { Preloader } from "@/components/preloader";
import { TawkSupportWidget } from "@/components/tawk-support-widget";
import "../styles.css";

export const metadata: Metadata = {
  title: "yung kai — The Afterglow Club",
  applicationName: "Yung Kai",
  description:
    "The official yung kai fan club. Find tour dates, join the community, and celebrate the music of Max Zhang.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Yung Kai",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/images/favicon.png",
    apple: "/images/yung-kai-app-180.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#05080f",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <LanguageProvider>
          <Preloader />
          {children}
          <PwaInstallPrompt />
          <LanguageWidget />
          <TawkSupportWidget />
          <BackToTop />
        </LanguageProvider>
      </body>
    </html>
  );
}
