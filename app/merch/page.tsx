import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { MerchStorefront } from "@/components/merch-storefront";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Merch | yung kai — The Afterglow Club",
  description: "Explore yung kai Afterglow Club merch, apparel, and accessories.",
};

export const dynamic = "force-dynamic";

export default async function MerchPage() {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  const [{ data: products, error }, { data: wallets }, { data: profile }] = await Promise.all([
    supabase
      .from("merch_products")
      .select("id,name,category,description,image_url,price,currency,merch_variants(id,label,available)")
      .eq("active", true)
      .order("created_at", { ascending: false }),
    supabase.from("wallet_settings").select("method,address,instructions"),
    authData.user
      ? supabase.from("profiles").select("full_name").eq("id", authData.user.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return (
    <>
      <SiteHeader isSignedIn={Boolean(authData.user)} />
      <main className="data-page merch-page">
        <div className="eyebrow"><span className="section-index">AFTERGLOW CLUB</span> THE MERCH EDIT</div>
        <h1>Wear the <em>feeling.</em></h1>
        <p className="page-intro">A little piece of the Afterglow to take with you. Choose your favorite, select a size or style, and place your order for payment review.</p>
        {!authData.user && (
          <div className="empty-state merch-signin-prompt">
            <h2>Sign in before placing a merch order.</h2>
            <p><Link href="/login">Sign in</Link> or <Link href="/signup">create a fan account</Link> to order from the shop.</p>
          </div>
        )}
        {error ? (
          <div className="empty-state"><h2>Merch is temporarily unavailable.</h2><p>{error.message}</p></div>
        ) : (
          <MerchStorefront
            products={products ?? []}
            wallets={wallets ?? []}
            signedIn={Boolean(authData.user)}
            contactName={profile?.full_name ?? ""}
            contactEmail={authData.user?.email ?? ""}
          />
        )}
      </main>
      <footer className="site-footer">
        <Link className="wordmark" href="/">yung <span>kai</span></Link>
        <span className="footer-copy">AFTERGLOW CLUB · MERCH</span>
        <div className="footer-links"><Link href="/events">Tour</Link><Link href="/membership">Fan club</Link><Link href="/privacy">Privacy &amp; security</Link></div>
      </footer>
    </>
  );
}
