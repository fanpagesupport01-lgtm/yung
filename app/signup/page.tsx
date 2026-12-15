import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { AccountHeader } from "@/components/account-header";
import { LocalizedText } from "@/components/language-provider";
import { SiteText } from "@/components/site-text";
import { getSiteSettings } from "@/lib/site-settings";

export default async function SignupPage() {
  const siteSettings = await getSiteSettings();
  return (
    <main className="account-page">
      <AccountHeader />
      <div className="account-layout">
        <section className="account-visual" aria-label={siteSettings.site_name}>
          <div className="account-orbit account-orbit-one" />
          <div className="account-orbit account-orbit-two" />
          <div className="account-visual-content">
            <span className="account-visual-kicker"><SiteText value="YUNG KAI · AFTERGLOW CLUB" /></span>
            <div className="account-visual-mark" aria-hidden="true">✳</div>
            <p className="account-visual-title"><LocalizedText id="authVisualFirst">A little closer</LocalizedText><br /><em><LocalizedText id="authVisualSecond">to the music.</LocalizedText></em></p>
            <div className="account-wave" aria-hidden="true">
              {Array.from({ length: 31 }, (_, index) => <i key={index} style={{ height: `${[9, 15, 23, 34, 20, 12, 27, 38, 17, 10, 25, 34][index % 12]}px` }} />)}
            </div>
            <p className="account-visual-caption"><LocalizedText id="authVisualCaption">LOVE · LONGING · NOSTALGIA</LocalizedText></p>
          </div>
          <span className="account-visual-index" aria-hidden="true">{siteSettings.artist_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}—001 / VANCOUVER</span>
        </section>
        <section className="account-panel">
          <div className="eyebrow"><SiteText value="THE AFTERGLOW CLUB" /></div>
          <h1><LocalizedText id="signupHeading">Come on in.</LocalizedText></h1>
          <p><LocalizedText id="createFanPurpose">Create your fan account to buy tickets and join the membership.</LocalizedText></p>
          <AuthForm mode="signup" />
          <div className="account-switch"><LocalizedText id="alreadyMember">Already a member?</LocalizedText> <Link href="/login"><LocalizedText id="signIn">Sign in</LocalizedText></Link></div>
        </section>
      </div>
    </main>
  );
}
