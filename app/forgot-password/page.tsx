"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { AccountHeader } from "@/components/account-header";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({ status: "idle", message: "", sequence: 0 });

  function showFeedback(status: ActionStatus, message: string) {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    showFeedback("loading", "Sending password reset link…");

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) throw error;
      setSent(true);
      showFeedback("success", "Check your email for the secure password reset link.");
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not send the reset link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="account-page">
      <AccountHeader />
      <div className="account-layout account-layout-single">
        <section className="account-panel account-message-panel">
          <div className="eyebrow">ACCOUNT RECOVERY</div>
          <h1>Reset your <em>password.</em></h1>
          <p>Enter the email connected to your account. Supabase will send you a secure magic link to choose a new password.</p>
          {sent ? (
            <div className="empty-state"><h3>Reset link sent.</h3><p>If an account exists for that email, it will arrive shortly.</p></div>
          ) : (
            <form className="account-form" onSubmit={submit}>
              <label htmlFor="reset-email">Email address</label>
              <input id="reset-email" name="email" type="email" autoComplete="email" required maxLength={254} />
              <button className="button button-lime" type="submit" disabled={busy}>{busy ? "Sending…" : "Send reset link"} <span aria-hidden="true">↗</span></button>
            </form>
          )}
          <div className="account-switch"><Link href="/login">Back to sign in</Link></div>
          <ActionFeedback status={feedback.status} message={feedback.message} sequence={feedback.sequence} onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))} />
        </section>
      </div>
    </main>
  );
}
