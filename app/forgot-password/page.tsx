"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { AccountHeader } from "@/components/account-header";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";
import { LocalizedText, useLanguage } from "@/components/language-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const { text } = useLanguage();
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({ status: "idle", message: "", sequence: 0 });

  function showFeedback(status: ActionStatus, message: string) {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    showFeedback("loading", text("recoverySending", "Sending…"));

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) throw error;
      setSent(true);
      showFeedback("success", text("recoverySentFeedback", "Check your email for the secure password reset link."));
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : text("recoverySendError", "Could not send the reset link."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="account-page">
      <AccountHeader />
      <div className="account-layout account-layout-single">
        <section className="account-panel account-message-panel">
          <div className="eyebrow"><LocalizedText id="recoveryEyebrow">ACCOUNT RECOVERY</LocalizedText></div>
          <h1><LocalizedText id="recoveryHeadingFirst">Reset your</LocalizedText> <em><LocalizedText id="recoveryHeadingSecond">password.</LocalizedText></em></h1>
          <p><LocalizedText id="recoveryInstructions">Enter the email connected to your account. We will send you a secure link to choose a new password.</LocalizedText></p>
          {sent ? (
            <div className="empty-state"><h3><LocalizedText id="recoveryLinkSent">Reset link sent.</LocalizedText></h3><p><LocalizedText id="recoveryCheckEmail">If an account exists for that email, it will arrive shortly.</LocalizedText></p></div>
          ) : (
            <form className="account-form" onSubmit={submit}>
              <label htmlFor="reset-email"><LocalizedText id="emailAddress">Email address</LocalizedText></label>
              <input id="reset-email" name="email" type="email" autoComplete="email" required maxLength={254} />
              <button className="button button-lime" type="submit" disabled={busy}>{busy ? <LocalizedText id="recoverySending">Sending…</LocalizedText> : <LocalizedText id="recoverySendLink">Send reset link</LocalizedText>} <span aria-hidden="true">↗</span></button>
            </form>
          )}
          <div className="account-switch"><Link href="/login"><LocalizedText id="backToSignIn">Back to sign in</LocalizedText></Link></div>
          <ActionFeedback status={feedback.status} message={feedback.message} sequence={feedback.sequence} onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))} />
        </section>
      </div>
    </main>
  );
}
