"use client";

import { useEffect } from "react";
import { ActionFeedback } from "@/components/action-feedback";
import { LocalizedText, useLanguage } from "@/components/language-provider";
import { SiteText } from "@/components/site-text";

export function LoginSuccess({ destination }: { destination: string }) {
  const safeDestination = destination === "/admin" ? "/admin" : "/dashboard";
  const { text } = useLanguage();

  useEffect(() => {
    const timer = window.setTimeout(() => window.location.replace(safeDestination), 2300);
    return () => window.clearTimeout(timer);
  }, [safeDestination]);

  return (
    <main className="account-page account-page-message">
      <section className="account-panel account-message-panel account-login-success">
        <div className="account-success-mark" aria-hidden="true">✳</div>
        <div className="eyebrow"><SiteText value="THE AFTERGLOW CLUB" /></div>
        <h1><LocalizedText id="loginSuccessHeadingFirst">You’re</LocalizedText> <em><LocalizedText id="loginSuccessHeadingSecond">in.</LocalizedText></em></h1>
        <p><LocalizedText id="loginSuccessMessage">Your sign-in is complete. Taking you to your space now…</LocalizedText></p>
        <div className="success-progress" aria-hidden="true"><span /></div>
        <ActionFeedback status="success" message={text("loginSuccessFeedback", "Login successful — welcome back!")} sequence={1} />
      </section>
    </main>
  );
}
