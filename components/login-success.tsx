"use client";

import { useEffect } from "react";
import { ActionFeedback } from "@/components/action-feedback";

export function LoginSuccess({ destination }: { destination: string }) {
  const safeDestination = destination === "/admin" ? "/admin" : "/dashboard";

  useEffect(() => {
    const timer = window.setTimeout(() => window.location.replace(safeDestination), 2300);
    return () => window.clearTimeout(timer);
  }, [safeDestination]);

  return (
    <main className="account-page account-page-message">
      <section className="account-panel account-message-panel account-login-success">
        <div className="account-success-mark" aria-hidden="true">✳</div>
        <div className="eyebrow">THE AFTERGLOW CLUB</div>
        <h1>You’re <em>in.</em></h1>
        <p>Your sign-in is complete. Taking you to your space now…</p>
        <div className="success-progress" aria-hidden="true"><span /></div>
        <ActionFeedback status="success" message="Login successful — welcome back!" sequence={1} />
      </section>
    </main>
  );
}
