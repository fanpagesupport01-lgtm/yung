"use client";

import { useState } from "react";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";
import { LocalizedText, useLanguage } from "@/components/language-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function VerifyEmail({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const { text } = useLanguage();
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({
    status: email ? "success" : "idle",
    message: email ? text("verifyInitialFeedback", "Your account is ready for verification — the sign-in link is on its way.") : "",
    sequence: 1,
  });

  function show(status: ActionStatus, message: string) {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }

  async function resend() {
    setBusy(true);
    show("loading", text("verifySendingFeedback", "Sending a fresh verification link…"));
    try {
      const { error } = await createSupabaseBrowserClient().auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
      show("success", text("verifyResentFeedback", "A fresh link is on its way. Check your inbox."));
    } catch (error) {
      show("error", error instanceof Error ? error.message : text("verifyResendError", "Could not resend the verification link."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="button button-lime" type="button" disabled={busy || !email} onClick={() => void resend()}>
        {busy ? text("recoverySending", "Sending…") : <LocalizedText id="verifyResendLink">Resend verification link</LocalizedText>} <span aria-hidden="true">↗</span>
      </button>
      <ActionFeedback
        status={feedback.status}
        message={feedback.message}
        sequence={feedback.sequence}
        onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))}
      />
    </>
  );
}
