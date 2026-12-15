"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";
import { useLanguage } from "@/components/language-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { text } = useLanguage();
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({
    status: "idle",
    message: "",
    sequence: 0,
  });
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (mode === "login" && new URLSearchParams(window.location.search).has("error")) {
      setFeedback({ status: "error", message: text("emailVerificationFailed", "That email link could not be verified. Please request a new one or sign in."), sequence: 1 });
    }
  }, [mode]);

  function showFeedback(status: ActionStatus, message: string) {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const formData = new FormData(event.currentTarget);
    const supabase = createSupabaseBrowserClient();
    const email = String(formData.get("email") || "");
    const password = String(formData.get("password") || "");
    const fullName = String(formData.get("fullName") || "").trim();
    if (mode === "signup" && fullName.length < 2) {
      showFeedback("error", text("nameRequired", "Please enter your full name."));
      setBusy(false);
      return;
    }
    showFeedback("loading", text(mode === "signup" ? "creatingAccount" : "signingIn", mode === "signup" ? "Creating your account…" : "Signing you in…"));
    try {
      const emailRedirectTo = `${window.location.origin}/auth/callback`;
      const result =
        mode === "signup"
          ? await supabase.auth.signUp({
              email,
              password,
              options: {
                data: { full_name: fullName },
                emailRedirectTo,
              },
            })
          : await supabase.auth.signInWithPassword({ email, password });

      if (result.error) {
        showFeedback("error", result.error.message);
      } else if (mode === "signup" && !result.data.session) {
        window.location.assign(`/verify-email?email=${encodeURIComponent(email)}`);
      } else {
        const userId = result.data.user?.id;
        if (mode === "signup") {
          window.location.assign("/login-success?next=%2Fdashboard");
        } else if (userId) {
          const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", userId)
            .maybeSingle();
          if (profileError) {
            showFeedback("error", `Signed in, but could not check your account role: ${profileError.message}`);
            setBusy(false);
            return;
          }
          const next = profile?.role === "admin" ? "/admin" : "/dashboard";
          window.location.assign(`/login-success?next=${encodeURIComponent(next)}`);
        } else {
          showFeedback("error", text("signInIncomplete", "Sign-in could not be completed. Please try again."));
        }
      }
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : text("authUnexpectedError", "Something went wrong. Please try again."));
    }
    setBusy(false);
  }

  return (
    <form className="account-form" onSubmit={submit}>
      {mode === "signup" && (
        <>
          <label htmlFor="fullName">{text("yourName", "Your name")}</label>
          <input id="fullName" name="fullName" autoComplete="name" required minLength={2} maxLength={100} />
        </>
      )}
      <label htmlFor="email">{text("emailAddress", "Email address")}</label>
      <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
      <label htmlFor="password">{text("password", "Password")}</label>
      <div className="password-field">
        <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={8} maxLength={72} />
        <button
          className="password-visibility"
          type="button"
          aria-label={showPassword ? text("hidePassword", "Hide password") : text("showPassword", "Show password")}
          aria-pressed={showPassword}
          onClick={() => setShowPassword((visible) => !visible)}
        >
          {showPassword ? (
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" />
              <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5.1 0 8.5 4.5 9.5 6-.4.6-1.3 1.8-2.7 2.9M6.2 6.2C3.9 7.6 2.8 9.4 2.5 11c1 1.5 4.4 6 9.5 6 1 0 1.9-.2 2.7-.5" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
          )}
        </button>
      </div>
      {mode === "login" && (
        <div className="account-recovery-link"><a href="/forgot-password">{text("forgotPasswordLink", "Forgot password?")}</a></div>
      )}
      <button className="button button-lime" type="submit" disabled={busy}>
        {busy ? text("submitting", "One moment…") : mode === "signup" ? text("createAccountAction", "Create account") : text("signIn", "Sign in")} <span aria-hidden="true">↗</span>
      </button>
      <ActionFeedback
        status={feedback.status}
        message={feedback.message}
        sequence={feedback.sequence}
        onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))}
      />
      {mode === "signup" && (
        <p className="account-switch">
          {text("privacyAgreementStart", "By creating an account, you agree to our")} <Link href="/privacy">{text("privacyLink", "Privacy & security")}</Link> {text("privacyAgreementEnd", "notice.")}
        </p>
      )}
    </form>
  );
}
