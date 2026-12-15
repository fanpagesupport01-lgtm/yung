"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language-provider";
import { SiteWordmark } from "@/components/site-wordmark";
import { SiteText } from "@/components/site-text";

export function Preloader() {
  const { text, siteSettings } = useLanguage();
  const [leaving, setLeaving] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fadeTimer = window.setTimeout(() => setLeaving(true), reducedMotion ? 120 : 1250);
    const hideTimer = window.setTimeout(
      () => setHidden(true),
      reducedMotion ? 180 : 1850,
    );

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (hidden) return null;

  return (
    <div
      className={`preloader${leaving ? " preloader-leaving" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={text("loadingFanClub", `Loading ${siteSettings.artist_name} fan club`)}
      aria-hidden={leaving ? "true" : undefined}
    >
      <div className="preloader-grid" aria-hidden="true" />
      <div className="preloader-content">
        <div className="preloader-mark" aria-hidden="true">
          <span className="preloader-orbit preloader-orbit-one" />
          <span className="preloader-orbit preloader-orbit-two" />
          <span className="preloader-core" />
          <span className="preloader-spark">✳</span>
        </div>
        <p className="preloader-kicker"><SiteText value="AFTERGLOW CLUB · EST. 2026" /></p>
        <p className="preloader-wordmark"><SiteWordmark /></p>
        <div className="preloader-wave" aria-hidden="true">
          {Array.from({ length: 31 }, (_, index) => (
            <i
              key={index}
              style={{
                height: `${[7, 11, 16, 23, 16, 11, 7][index % 7]}px`,
                animationDelay: `${index * -34}ms`,
              }}
            />
          ))}
        </div>
        <p className="preloader-caption">{text("tuningFrequency", "TUNING INTO YOUR FREQUENCY")}</p>
        <div className="preloader-progress" aria-hidden="true"><span /></div>
        <p className="preloader-status">{text("loadingFeeling", "LOADING THE FEELING")}<span>...</span></p>
      </div>
      <span className="preloader-coordinate preloader-coordinate-left" aria-hidden="true">YK—001 / VANCOUVER</span>
      <span className="preloader-coordinate preloader-coordinate-right" aria-hidden="true">LOVE · LONGING · NOSTALGIA</span>
    </div>
  );
}
