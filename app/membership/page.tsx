import Link from "next/link";
import { LocalizedText } from "@/components/language-provider";
import { LanguageWidget } from "@/components/language-widget";
import { PurchaseForm } from "@/components/purchase-form";
import { MembershipPlanCard } from "@/components/membership-plan-card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function MembershipPage() {
  const supabase = await createSupabaseServerClient();
  const [{ data: plans, error }, { data: wallets }, { data: authData }] = await Promise.all([
    supabase.from("membership_plans").select("id,name,description,price,currency,duration_days,benefits").eq("active", true).order("price"),
    supabase.from("wallet_settings").select("method,address,instructions"),
    supabase.auth.getUser(),
  ]);

  return (
    <>
      <header className="site-header page-header"><Link className="wordmark" href="/">yung <span>kai</span></Link><nav className="main-nav"><Link href="/events"><LocalizedText id="tour">Tour</LocalizedText></Link><Link href="/membership"><LocalizedText id="fanClub">Fan club</LocalizedText></Link><Link href="/dashboard"><LocalizedText id="dashboard">Dashboard</LocalizedText></Link></nav><LanguageWidget /><Link className="header-join" href={authData.user ? "/dashboard" : "/login"}><LocalizedText id={authData.user ? "dashboard" : "signIn"}>{authData.user ? "Dashboard" : "Sign in"}</LocalizedText> <span aria-hidden="true">↗</span></Link></header>
      <main className="data-page">
        <div className="eyebrow"><span className="section-index">02</span> <LocalizedText id="membershipEyebrow">CLOSER, IF YOU WANT</LocalizedText></div>
        <h1><LocalizedText id="welcomeClub">Welcome to the club.</LocalizedText></h1>
        <p className="page-intro"><LocalizedText id="chooseMembership">Choose your level of closeness.</LocalizedText> <LocalizedText id="paymentPending">Paid memberships activate only after an administrator reviews and approves your payment.</LocalizedText></p>
        {!authData.user && <div className="empty-state"><h3><LocalizedText id="membershipPromptTitle">First, join the fan family.</LocalizedText></h3><p><Link href="/login"><LocalizedText id="signIn">Sign in</LocalizedText></Link> <LocalizedText id="or">or</LocalizedText> <Link href="/signup"><LocalizedText id="createAccount">create an account</LocalizedText></Link> <LocalizedText id="membershipPromptBody">to select a membership.</LocalizedText></p></div>}
        {error ? <div className="empty-state"><h3><LocalizedText id="membershipsUnavailable">Memberships are temporarily unavailable.</LocalizedText></h3><p>{error.message}</p></div> : null}
        <div className="membership-grid">
          {plans?.map((plan, index) => (
            <MembershipPlanCard key={plan.id} plan={plan} index={index} action="none">
              {authData.user && <PurchaseForm kind="membership" itemId={plan.id} price={Number(plan.price)} currency={plan.currency} wallets={wallets ?? []} />}
            </MembershipPlanCard>
          ))}
        </div>
      </main>
      <footer className="site-footer"><Link className="wordmark" href="/">yung <span>kai</span></Link><span className="footer-copy"><LocalizedText id="footerNoIssue">No card or membership is issued until confirmed.</LocalizedText></span><div className="footer-links"><Link href="/privacy">Privacy &amp; security</Link></div></footer>
    </>
  );
}
