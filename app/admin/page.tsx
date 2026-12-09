import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminConsole } from "@/components/admin-console";
import { AccountHeader } from "@/components/account-header";
import { LocalizedText } from "@/components/language-provider";
import { LanguageWidget } from "@/components/language-widget";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) redirect("/login");
  const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
  if (error) {
    return (
      <main className="account-page">
        <AccountHeader />
        <section className="account-panel">
          <div className="eyebrow">ADMIN ACCESS</div>
          <h1>We couldn’t verify your <em>role.</em></h1>
          <p>Supabase returned an error while checking your profile: {error.message}</p>
          <Link className="button button-lime" href="/dashboard">Return to dashboard</Link>
        </section>
      </main>
    );
  }
  if (profile?.role !== "admin") {
    return (
      <main className="account-page">
        <AccountHeader />
        <section className="account-panel">
          <div className="eyebrow">ADMIN ACCESS</div>
          <h1>This account isn’t an <em>admin.</em></h1>
          <p>The signed-in user is <strong>{authData.user.email}</strong>. The profile role currently reads <strong>{profile?.role ?? "missing profile"}</strong>. Promote this exact account in the Supabase SQL editor, then sign out and sign back in.</p>
          <Link className="button button-lime" href="/dashboard">Return to dashboard</Link>
        </section>
      </main>
    );
  }

  return (
    <>
      <header className="site-header page-header"><Link className="wordmark" href="/">yung <span>kai</span></Link><nav className="main-nav"><Link href="/events"><LocalizedText id="tour">Tour</LocalizedText></Link><Link href="/membership"><LocalizedText id="fanClub">Fan club</LocalizedText></Link><Link href="/dashboard"><LocalizedText id="dashboard">Dashboard</LocalizedText></Link></nav><LanguageWidget /><span className="admin-flag">ADMIN</span><form action="/auth/signout" method="post"><button className="header-join" type="submit"><LocalizedText id="signOut">Sign out</LocalizedText> <span aria-hidden="true">↗</span></button></form></header>
      <main className="data-page">
        <div className="eyebrow"><span className="section-index">MANAGEMENT</span> ADMIN DASHBOARD</div>
        <h1>Keep the <em>afterglow.</em></h1>
        <p className="page-intro">Review payments before issuing tickets or memberships. Event and ticket data is stored in Supabase.</p>
        <AdminConsole currentAdminId={authData.user.id} />
      </main>
      <footer className="site-footer"><Link className="wordmark" href="/">yung <span>kai</span></Link><span className="footer-copy">Admin changes are recorded in the platform database.</span></footer>
    </>
  );
}
