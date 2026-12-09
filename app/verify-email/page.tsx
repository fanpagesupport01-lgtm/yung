import Link from "next/link";
import { VerifyEmail } from "@/components/verify-email";
import { AccountHeader } from "@/components/account-header";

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
        <div className="eyebrow">ONE LAST STEP</div>
        <h1>Verify your <em>email.</em></h1>
        <p>We sent a secure sign-in link to <strong>{email}</strong>. Open it on this device to verify your email and sign in automatically.</p>
        <VerifyEmail email={email} />
        <div className="account-switch"><Link href="/login">Back to sign in</Link></div>
      </section>
    </main>
  );
}
