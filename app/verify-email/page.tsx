import Link from "next/link";
import { VerifyEmail } from "@/components/verify-email";
import { AccountHeader } from "@/components/account-header";
import { LocalizedText } from "@/components/language-provider";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email = "" } = await searchParams;
  return (
    <main className="account-page account-page-message">
      <AccountHeader />
      <section className="account-panel account-message-panel">
        <div className="account-success-mark" aria-hidden="true">✉</div>
        <div className="eyebrow"><LocalizedText id="verifyStep">ONE LAST STEP</LocalizedText></div>
        <h1><LocalizedText id="verifyHeadingFirst">Verify your</LocalizedText> <em><LocalizedText id="verifyHeadingSecond">email.</LocalizedText></em></h1>
        <p><LocalizedText id="verifyInstructions">We sent a secure sign-in link to</LocalizedText> <strong>{email}</strong>. <LocalizedText id="verifyInstructionsEnd">Open it on this device to verify your email and sign in automatically.</LocalizedText></p>
        <VerifyEmail email={email} />
        <div className="account-switch"><Link href="/login"><LocalizedText id="backToSignIn">Back to sign in</LocalizedText></Link></div>
      </section>
    </main>
  );
}
