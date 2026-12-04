"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type TawkApi = {
  customStyle?: { zIndex?: number | string };
  hideWidget?: () => void;
  maximize?: () => void;
  onChatMaximized?: () => void;
  onChatMinimized?: () => void;
  onLoad?: () => void;
  showWidget?: () => void;
};

declare global {
  interface Window {
    Tawk_API?: TawkApi;
  }
}

function isAdminPath(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function TawkSupportWidget() {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    const api = window.Tawk_API ?? {};
    window.Tawk_API = api;
    api.customStyle = { ...api.customStyle, zIndex: 15 };
    api.onLoad = () => {
      if (isAdminPath(window.location.pathname)) {
        api.hideWidget?.();
        setReady(false);
        return;
      }
      api.hideWidget?.();
      setReady(true);
    };
    api.onChatMaximized = () => setChatOpen(true);
    api.onChatMinimized = () => {
      setChatOpen(false);
      api.hideWidget?.();
    };

    if (isAdminPath(pathname)) {
      setReady(false);
      setChatOpen(false);
      api.hideWidget?.();
      return;
    }

    api.hideWidget?.();
    setChatOpen(false);
    setReady(typeof api.maximize === "function");
    if (document.getElementById("tawk-to-widget")) return;

    const script = document.createElement("script");
    script.id = "tawk-to-widget";
    script.async = true;
    script.src = "https://embed.tawk.to/6b132788ef1ee83cb02c6654/1k91d4ri7";
    script.charset = "UTF-8";
    script.setAttribute("crossorigin", "*");

    const firstScript = document.querySelector("script");
    if (firstScript?.parentNode) firstScript.parentNode.insertBefore(script, firstScript);
    else document.head.appendChild(script);
  }, [pathname]);

  if (isAdminPath(pathname) || !ready || chatOpen) return null;

  return (
    <button
      className="support-chat-launcher"
      type="button"
      aria-label="Chat with support"
      title="Chat with support"
      onClick={() => {
        const api = window.Tawk_API;
        api?.showWidget?.();
        api?.maximize?.();
      }}
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 8 8 0 0 1-3.1-.62L4 20l1.62-4.1A7.47 7.47 0 0 1 5 12.5 7.5 7.5 0 1 1 20 11.5Z" />
        <path d="M8.5 11.5h.01m3.49 0h.01m3.49 0h.01" />
      </svg>
    </button>
  );
}