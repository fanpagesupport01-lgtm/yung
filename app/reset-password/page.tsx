"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { AccountHeader } from "@/components/account-header";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";
import { LocalizedText, useLanguage } from "@/components/language-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function ResetPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { text } = useLanguage();
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({ status: "idle", message: "", sequence: 0 });

  function showFeedback(status: ActionStatus, message: string) {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error || !data.session) {
        showFeedback("error", text("resetInvalidLink", "This reset link is invalid or has expired. Please request a new one."));
      } else {
        setReady(true);
      }
    });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") || "");
    const confirmation = String(formData.get("confirmation") || "");

    if (password !== confirmation) {
      showFeedback("error", text("resetPasswordMismatch", "Passwords do not match."));
      setBusy(false);
      return;
    }

    showFeedback("loading", text("resetUpdating", "Updating your password…"));
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      await supabase.auth.signOut();
      setUpdated(true);
      showFeedback("success", text("resetUpdatedFeedback", "Your password has been updated."));
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : text("resetUpdateError", "Could not update the password."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="account-page">
      <AccountHeader />
      <div className="account-layout account-layout-single">
        <section className="account-panel account-message-panel">
          <div className="eyebrow"><LocalizedText id="resetEyebrow">NEW PASSWORD</LocalizedText></div>
          <h1><LocalizedText id="resetHeadingFirst">Choose a</LocalizedText> <em><LocalizedText id="resetHeadingSecond">new password.</LocalizedText></em></h1>
          {updated ? (
            <>
              <p><LocalizedText id="resetPasswordReady">Your password is ready. Sign in with your new password to return to the club.</LocalizedText></p>
              <Link className="button button-lime" href="/login"><LocalizedText id="signIn">Sign in</LocalizedText> <span aria-hidden="true">↗</span></Link>
            </>
          ) : ready ? (
            <form className="account-form" onSubmit={submit}>
              <label htmlFor="new-password"><LocalizedText id="resetNewPassword">New password</LocalizedText></label>
              <div className="password-field">
                <input id="new-password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={8} maxLength={72} />
                <button className="password-visibility" type="button" aria-label={text(showPassword ? "hidePassword" : "showPassword", showPassword ? "Hide password" : "Show password")} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>◉</button>
              </div>
              <label htmlFor="confirm-password"><LocalizedText id="resetConfirmPassword">Confirm password</LocalizedText></label>
              <input id="confirm-password" name="confirmation" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={8} maxLength={72} />
              <button className="button button-lime" type="submit" disabled={busy}>{busy ? <LocalizedText id="resetUpdating">Updating your password…</LocalizedText> : <LocalizedText id="resetUpdatePassword">Update password</LocalizedText>} <span aria-hidden="true">↗</span></button>
            </form>
          ) : (
            <p><LocalizedText id="resetCheckingLink">Checking your secure reset link…</LocalizedText></p>
          )}
          <div className="account-switch"><Link href="/login"><LocalizedText id="backToSignIn">Back to sign in</LocalizedText></Link></div>
          <ActionFeedback status={feedback.status} message={feedback.message} sequence={feedback.sequence} onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))} />
        </section>
      </div>
    </main>
  );
}
