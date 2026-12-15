import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminConsole } from "@/components/admin-console";
import { AccountHeader } from "@/components/account-header";
import { SiteHeader } from "@/components/site-header";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SiteWordmark } from "@/components/site-wordmark";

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
      <SiteHeader isSignedIn isAdmin showSignOut />
      <main className="data-page">
        <div className="eyebrow"><span className="section-index">MANAGEMENT</span> ADMIN DASHBOARD</div>
        <h1>Keep the <em>afterglow.</em></h1>
        <p className="page-intro">Review payments before issuing tickets or memberships, and manage the Afterglow merch catalog.</p>
        <AdminConsole currentAdminId={authData.user.id} />
      </main>
      <footer className="site-footer"><Link className="wordmark" href="/"><SiteWordmark /></Link><span className="footer-copy">Admin changes are recorded in the platform database.</span></footer>
    </>
  );
}
