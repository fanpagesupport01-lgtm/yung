import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { MerchStorefront } from "@/components/merch-storefront";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSiteSettings } from "@/lib/site-settings";
import { SiteWordmark } from "@/components/site-wordmark";
import { SiteText } from "@/components/site-text";
import { LocalizedText } from "@/components/language-provider";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    title: `Merch | ${settings.artist_name} — ${settings.site_name}`,
    description: `Explore ${settings.artist_name} ${settings.site_name} merch, apparel, and accessories.`,
  };
}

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
        <div className="eyebrow"><span className="section-index"><SiteText value="AFTERGLOW CLUB" /></span> <LocalizedText id="merchPageEyebrow">THE MERCH EDIT</LocalizedText></div>
        <h1><LocalizedText id="merchHeadingFirst">Wear the</LocalizedText> <em><LocalizedText id="merchHeadingSecond">feeling.</LocalizedText></em></h1>
        <p className="page-intro"><LocalizedText id="merchPageIntro">A little piece to take with you. Choose your favorite, select a size or style, and place your order for payment review.</LocalizedText></p>
        {!authData.user && (
          <div className="empty-state merch-signin-prompt">
            <h2><LocalizedText id="merchSignInPrompt">Sign in before placing a merch order.</LocalizedText></h2>
            <p><Link href="/login"><LocalizedText id="signIn">Sign in</LocalizedText></Link> <LocalizedText id="or">or</LocalizedText> <Link href="/signup"><LocalizedText id="createFanAccount">create a fan account</LocalizedText></Link> <LocalizedText id="merchOrderPrompt">to order from the shop.</LocalizedText></p>
          </div>
        )}
        {error ? (
          <div className="empty-state"><h2><LocalizedText id="merchUnavailable">Merch is temporarily unavailable.</LocalizedText></h2><p>{error.message}</p></div>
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
        <Link className="wordmark" href="/"><SiteWordmark /></Link>
        <span className="footer-copy"><SiteText value="AFTERGLOW CLUB · MERCH" /></span>
        <div className="footer-links"><Link href="/events"><LocalizedText id="tour">Tour</LocalizedText></Link><Link href="/membership"><LocalizedText id="fanClub">Fan club</LocalizedText></Link><Link href="/privacy"><LocalizedText id="privacyLink">Privacy &amp; security</LocalizedText></Link></div>
      </footer>
    </>
  );
}
