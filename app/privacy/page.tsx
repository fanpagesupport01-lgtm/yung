
import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSiteSettings } from "@/lib/site-settings";
import { SiteWordmark } from "@/components/site-wordmark";
import { LocalizedText } from "@/components/language-provider";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    title: `Privacy & Security | ${settings.artist_name} — ${settings.site_name}`,
    description: `Your privacy matters. Discover how ${settings.artist_name}'s ${settings.site_name} protects your information, secures your account, and respects your personal data.`,
  };
}

export default async function PrivacyPage() {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  return (
    <>
      <SiteHeader isSignedIn={Boolean(authData.user)} />

      <main className="data-page policy-page">
        <div className="eyebrow">
          <span className="section-index">INFO</span>
          <LocalizedText id="privacyEyebrow">YOUR TRUST, OUR PRIORITY</LocalizedText>
        </div>

        <h1>
          <LocalizedText id="privacyHeadingFirst">Privacy</LocalizedText> <em>&amp;</em> <LocalizedText id="privacyHeadingSecond">security.</LocalizedText>
        </h1>

        <p className="page-intro">
          <LocalizedText id="privacyIntro">Effective June 4, 2025. Welcome to The Afterglow Club, the official fan community of yung kai. Your trust is important to us. This policy explains how we handle, protect, and respect your personal information whenever you interact with our website, create an account, become a member, or purchase an experience.</LocalizedText>
        </p>

        <section
          className="policy-section"
          aria-labelledby="information-title"
        >
          <h2 id="information-title"><LocalizedText id="privacyCollectHeading">01 — Information we collect</LocalizedText></h2>

          <p>
            <LocalizedText id="privacyCollectIntro">We collect only the information reasonably necessary to provide you with a secure, reliable, and personalized fan experience.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyCollectAccount">Depending on how you use The Afterglow Club, this may include your name, email address, account information, membership details, ticket purchases, transaction references, and a contact phone number when you place a merch order.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyCollectPayment">When you submit a payment request, we may collect the transaction information and supporting evidence necessary to review and confirm your purchase. This may include an uploaded payment confirmation or gift card image where applicable.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyCollectTechnical">We may also receive limited technical information, such as browser type, device information, and basic activity records, to maintain website functionality, identify suspicious activity, and improve the overall experience.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyCollectSensitive">We do not intentionally request sensitive personal information that is unrelated to your use of the platform.</LocalizedText>
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="use-title"
        >
          <h2 id="use-title"><LocalizedText id="privacyUseHeading">02 — How your information is used</LocalizedText></h2>

          <p>
            <LocalizedText id="privacyUseIntro">Your information is used exclusively for legitimate operational purposes connected to The Afterglow Club.</LocalizedText>
          </p>

          <ul>
            <li><LocalizedText id="privacyUseAccount">Creating and maintaining your personal account.</LocalizedText></li>
            <li><LocalizedText id="privacyUseMembership">Managing fan-club memberships and member privileges.</LocalizedText></li>
            <li><LocalizedText id="privacyUsePurchases">Processing purchase requests and reviewing payment confirmations.</LocalizedText></li>
            <li><LocalizedText id="privacyUseTickets">Issuing tickets, membership credentials, and QR-based verification.</LocalizedText></li>
            <li><LocalizedText id="privacyUseSupport">Providing customer assistance and responding to inquiries.</LocalizedText></li>
            <li><LocalizedText id="privacyUseIntegrity">Maintaining platform integrity and preventing fraudulent or unauthorized activity.</LocalizedText></li>
          </ul>

          <p>
            <LocalizedText id="privacyUseNoSale">We do not sell your personal information or use your private account details as a commercial product. Your information is not made publicly available simply because you are a member of the community.</LocalizedText>
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="protection-title"
        >
          <h2 id="protection-title"><LocalizedText id="privacyProtectHeading">03 — How we protect your data</LocalizedText></h2>

          <p>
            <LocalizedText id="privacyProtectIntro">Your privacy is not an afterthought. We take reasonable technical and organizational measures to protect the information entrusted to us against unauthorized access, alteration, disclosure, loss, or misuse.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyProtectMeasures">Our security practices include:</LocalizedText>
          </p>

          <ul>
            <li>
              <strong><LocalizedText id="privacyProtectLoginStrong">Secure account access.</LocalizedText></strong> <LocalizedText id="privacyProtectLogin">Authentication controls are used to protect account access and help prevent unauthorized sign-ins.</LocalizedText>
            </li>
            <li>
              <strong><LocalizedText id="privacyProtectStorageStrong">Protected information storage.</LocalizedText></strong> <LocalizedText id="privacyProtectStorage">Personal records and submitted payment evidence are maintained within restricted storage environments.</LocalizedText>
            </li>
            <li>
              <strong><LocalizedText id="privacyProtectAdminStrong">Restricted administrative access.</LocalizedText></strong> <LocalizedText id="privacyProtectAdmin">Access to sensitive account and transaction information is limited to authorized personnel who require it for legitimate administrative purposes.</LocalizedText>
            </li>
            <li>
              <strong><LocalizedText id="privacyProtectTransmissionStrong">Secure data transmission.</LocalizedText></strong> <LocalizedText id="privacyProtectTransmission">Encrypted connections are used to protect information transmitted between your browser and our website.</LocalizedText>
            </li>
            <li>
              <strong><LocalizedText id="privacyProtectFraudStrong">Fraud prevention.</LocalizedText></strong> <LocalizedText id="privacyProtectFraud">We may review suspicious account activity, payment submissions, and ticket verification attempts to protect members and maintain platform integrity.</LocalizedText>
            </li>
          </ul>

          <p>
            <LocalizedText id="privacyProtectDisclaimer">We continuously aim to maintain appropriate safeguards as the platform evolves. While no internet-based service can promise absolute immunity from every security threat, protecting your information remains a serious responsibility.</LocalizedText>
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="sharing-title"
        >
          <h2 id="sharing-title"><LocalizedText id="privacySharingHeading">04 — Information sharing</LocalizedText></h2>

          <p>
            <LocalizedText id="privacySharingIntro">Your personal information is treated as private. We do not sell, rent, or trade personal information to advertisers, data brokers, or unrelated commercial parties.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacySharingProviders">Certain information may be processed by trusted service providers where necessary to operate essential website functions, maintain security, process transactions, or deliver services you request.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacySharingLegal">Information may also be disclosed where required by applicable law, valid legal process, or where necessary to investigate fraud, protect our members, or safeguard the integrity of the platform.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacySharingLimit">We aim to limit any such disclosure to the information reasonably necessary for the relevant purpose.</LocalizedText>
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="payments-title"
        >
          <h2 id="payments-title"><LocalizedText id="privacyPaymentsHeading">05 — Payments and transactions</LocalizedText></h2>

          <p>
            <LocalizedText id="privacyPaymentsIntro">We take the handling of payment information seriously. Transaction records and supporting payment evidence are used to review purchase requests, confirm payments, and maintain accurate membership and ticket records.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyPaymentsReview">Where a payment requires manual review, authorized administrators may examine the submitted evidence before approving or declining the request.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyPaymentsWarning">For your protection, never submit passwords, bank-card security codes, cryptocurrency recovery phrases, private keys, or other confidential financial credentials through our website or support channels.</LocalizedText>
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="retention-title"
        >
          <h2 id="retention-title"><LocalizedText id="privacyRetentionHeading">06 — Data retention and your rights</LocalizedText></h2>

          <p>
            <LocalizedText id="privacyRetentionIntro">We retain personal information only for as long as reasonably necessary to provide our services, maintain membership and transaction records, resolve disputes, protect against fraud, and meet applicable legal obligations.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyRightsIntro">You remain in control of your personal information. Subject to applicable law, you may contact us to:</LocalizedText>
          </p>

          <ul>
            <li><LocalizedText id="privacyRightsAccess">Request access to personal information we hold about you.</LocalizedText></li>
            <li><LocalizedText id="privacyRightsCorrection">Request correction of inaccurate information.</LocalizedText></li>
            <li><LocalizedText id="privacyRightsDeletion">Request deletion of eligible personal information.</LocalizedText></li>
            <li><LocalizedText id="privacyRightsConcern">Raise concerns about how your information is handled.</LocalizedText></li>
            <li><LocalizedText id="privacyRightsAccount">Request assistance with your account or membership.</LocalizedText></li>
          </ul>

          <p>
            <LocalizedText id="privacyRetentionException">Some records may need to be retained where necessary for legitimate operational, security, dispute-resolution, or legal purposes.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyRetentionDeletion">Where permitted by law and applicable retention requirements, an administrator may permanently delete an account and its associated payment, ticket, membership, merch-order, and payment-proof records. This deletion cannot be undone.</LocalizedText>
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="cookies-title"
        >
          <h2 id="cookies-title"><LocalizedText id="privacyCookiesHeading">07 — Cookies and website functionality</LocalizedText></h2>

          <p>
            <LocalizedText id="privacyCookiesUse">Our website may use cookies and similar browser technologies to support essential functionality, maintain secure account sessions, remember certain preferences, and improve your browsing experience.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyCookiesEmbed">Optional embedded content and support features may also involve technologies operated by their respective service providers.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyCookiesControl">You can manage or restrict cookies through your browser settings. Please note that disabling essential cookies may affect account access and certain website features.</LocalizedText>
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="responsibility-title"
        >
          <h2 id="responsibility-title"><LocalizedText id="privacyAccountHeading">08 — Keeping your account safe</LocalizedText></h2>

          <p>
            <LocalizedText id="privacyAccountIntro">Security is a shared responsibility. We encourage every member to take a few simple precautions:</LocalizedText>
          </p>

          <ul>
            <li>
              <LocalizedText id="privacyAccountPassword">Choose a strong, unique password for your account.</LocalizedText>
            </li>
            <li>
              <LocalizedText id="privacyAccountLinks">Never share your password or account verification links.</LocalizedText>
            </li>
            <li>
              <LocalizedText id="privacyAccountCodes">Keep your ticket and membership QR codes private.</LocalizedText>
            </li>
            <li>
              <LocalizedText id="privacyAccountOfficial">Access your account through the official yung kai website.</LocalizedText>
            </li>
            <li>
              <LocalizedText id="privacyAccountFinancial">Avoid submitting confidential financial information through unofficial channels.</LocalizedText>
            </li>
            <li>
              <LocalizedText id="privacyAccountReport">Notify us immediately if you suspect unauthorized access to your account.</LocalizedText>
            </li>
          </ul>
        </section>

        <section
          className="policy-section"
          aria-labelledby="updates-title"
        >
          <h2 id="updates-title"><LocalizedText id="privacyUpdatesHeading">09 — Updates to this policy</LocalizedText></h2>

          <p>
            <LocalizedText id="privacyUpdatesIntro">As The Afterglow Club grows and evolves, our privacy practices may change to reflect new features, improved safeguards, or applicable legal requirements.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyUpdatesReview">Any material updates will be reflected on this page. We encourage members to review this policy periodically to remain informed about how their information is handled.</LocalizedText>
          </p>
        </section>

        <section
          className="policy-contact"
          aria-labelledby="contact-title"
        >
          <h2 id="contact-title"><LocalizedText id="privacyContactHeading">Your trust means everything.</LocalizedText></h2>

          <p>
            <LocalizedText id="privacyContactIntro">Whether you have a privacy question, need help with your account, or wish to report a potential security concern, our team is here to help.</LocalizedText>
          </p>

          <p>
            <LocalizedText id="privacyContactEmail">Contact our support team at</LocalizedText>{" "}
            <a href="mailto:fanpagesupport01@gmail.com">
              fanpagesupport01@gmail.com
            </a>
          </p>

          <p>
            <LocalizedText id="privacyContactFollowup">We take privacy concerns seriously and will make reasonable efforts to review and address legitimate reports.</LocalizedText>
          </p>
        </section>
      </main>

      <footer className="site-footer">
        <Link className="wordmark" href="/"><SiteWordmark /></Link>
        <span className="footer-copy">
          <LocalizedText id="privacyFooter">PRIVACY &amp; SECURITY</LocalizedText>
        </span>
        <div className="footer-links">
          <Link href="/"><LocalizedText id="dashboard">Home</LocalizedText></Link>
          <Link href="/events"><LocalizedText id="tour">Tour</LocalizedText></Link>
        </div>
      </footer>
    </>
  );
}
