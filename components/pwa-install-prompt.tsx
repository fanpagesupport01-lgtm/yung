"use client";

import { useEffect, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const dismissedKey = "yung-kai-install-prompt-dismissed";

function isAppleMobileDevice() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function PwaInstallPrompt() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [appleDevice, setAppleDevice] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone || window.localStorage.getItem(dismissedKey) === "true") return;

    const appleMobile = isAppleMobileDevice();
    setAppleDevice(appleMobile);

    const handleInstallAvailable = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
      setVisible(true);
    };
    const handleInstalled = () => {
      setVisible(false);
      window.localStorage.setItem(dismissedKey, "true");
    };

    window.addEventListener("beforeinstallprompt", handleInstallAvailable);
    window.addEventListener("appinstalled", handleInstalled);
    const appleTimer = appleMobile ? window.setTimeout(() => setVisible(true), 5000) : undefined;

    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallAvailable);
      window.removeEventListener("appinstalled", handleInstalled);
      if (appleTimer) window.clearTimeout(appleTimer);
    };
  }, []);

  async function installApp() {
    if (!installPrompt) {
      setShowInstructions(true);
      return;
    }
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setVisible(false);
    setInstallPrompt(null);
  }

  function dismissPrompt() {
    window.localStorage.setItem(dismissedKey, "true");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside className="pwa-install-banner" aria-label="Install the Yung Kai app" aria-live="polite">
      <img src="/images/yung-kai-app-180.png" alt="" width="48" height="48" />
      <div className="pwa-install-copy">
        <strong>Take Yung Kai with you.</strong>
        <p>{showInstructions
          ? "Tap Share, then choose Add to Home Screen."
          : appleDevice
            ? "Add the Afterglow Club to your Home Screen."
            : "Keep your tickets and the Afterglow Club close."}</p>
      </div>
      <button
        className="pwa-install-action"
        type="button"
        onClick={() => appleDevice && showInstructions ? dismissPrompt() : void installApp()}
      >
        {appleDevice ? showInstructions ? "Got it" : "How to install" : "Install app"}
      </button>
      <button className="pwa-install-dismiss" type="button" onClick={dismissPrompt} aria-label="Dismiss install prompt">×</button>
    </aside>
  );
}