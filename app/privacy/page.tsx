
import type { Metadata } from "next";
import Link from "next/link";
import { LanguageWidget } from "@/components/language-widget";

export const metadata: Metadata = {
  title: "Privacy & Security | yung kai — The Afterglow Club",
  description:
    "Your privacy matters. Discover how Yung Kai's Afterglow Club protects your information, secures your account, and respects your personal data.",
};

export default function PrivacyPage() {
  return (
    <>
      <header className="site-header page-header">
        <Link className="wordmark" href="/">
          yung <span>kai</span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <Link href="/events">Tour</Link>
          <Link href="/membership">Fan club</Link>
          <Link href="/">Home</Link>
        </nav>
        <LanguageWidget />
        <Link className="header-join" href="/dashboard">
          My account <span aria-hidden="true">↗</span>
        </Link>
      </header>

      <main className="data-page policy-page">
        <div className="eyebrow">
          <span className="section-index">INFO</span>
          YOUR TRUST, OUR PRIORITY
        </div>

        <h1>
          Privacy <em>&amp;</em> security.
        </h1>

        <p className="page-intro">
          Effective June 4, 2025. Welcome to The Afterglow Club,
          the official fan community of Yung Kai. Your trust is important
          to us. This policy explains how we handle, protect, and respect
          your personal information whenever you interact with our
          website, create an account, become a member, or purchase an
          experience.
        </p>

        <section
          className="policy-section"
          aria-labelledby="information-title"
        >
          <h2 id="information-title">01 — Information we collect</h2>

          <p>
            We collect only the information reasonably necessary to
            provide you with a secure, reliable, and personalized fan
            experience.
          </p>

          <p>
            Depending on how you use The Afterglow Club, this may include
            your name, email address, account information, membership
            details, ticket purchases, and transaction references.
          </p>

          <p>
            When you submit a payment request, we may collect the
            transaction information and supporting evidence necessary
            to review and confirm your purchase. This may include an
            uploaded payment confirmation or gift card image where
            applicable.
          </p>

          <p>
            We may also receive limited technical information, such as
            browser type, device information, and basic activity
            records, to maintain website functionality, identify
            suspicious activity, and improve the overall experience.
          </p>

          <p>
            We do not intentionally request sensitive personal
            information that is unrelated to your use of the platform.
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="use-title"
        >
          <h2 id="use-title">02 — How your information is used</h2>

          <p>
            Your information is used exclusively for legitimate
            operational purposes connected to The Afterglow Club.
          </p>

          <ul>
            <li>Creating and maintaining your personal account.</li>
            <li>
              Managing fan-club memberships and member privileges.
            </li>
            <li>
              Processing purchase requests and reviewing payment
              confirmations.
            </li>
            <li>
              Issuing tickets, membership credentials, and QR-based
              verification.
            </li>
            <li>
              Providing customer assistance and responding to
              inquiries.
            </li>
            <li>
              Maintaining platform integrity and preventing fraudulent
              or unauthorized activity.
            </li>
          </ul>

          <p>
            We do not sell your personal information or use your
            private account details as a commercial product.
            Your information is not made publicly available simply
            because you are a member of the community.
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="protection-title"
        >
          <h2 id="protection-title">03 — How we protect your data</h2>

          <p>
            Your privacy is not an afterthought. We take reasonable
            technical and organizational measures to protect the
            information entrusted to us against unauthorized access,
            alteration, disclosure, loss, or misuse.
          </p>

          <p>
            Our security practices include:
          </p>

          <ul>
            <li>
              <strong>Secure account access.</strong> Authentication
              controls are used to protect account access and help
              prevent unauthorized sign-ins.
            </li>
            <li>
              <strong>Protected information storage.</strong> Personal
              records and submitted payment evidence are maintained
              within restricted storage environments.
            </li>
            <li>
              <strong>Restricted administrative access.</strong>
              Access to sensitive account and transaction information
              is limited to authorized personnel who require it for
              legitimate administrative purposes.
            </li>
            <li>
              <strong>Secure data transmission.</strong> Encrypted
              connections are used to protect information transmitted
              between your browser and our website.
            </li>
            <li>
              <strong>Fraud prevention.</strong> We may review
              suspicious account activity, payment submissions, and
              ticket verification attempts to protect members and
              maintain platform integrity.
            </li>
          </ul>

          <p>
            We continuously aim to maintain appropriate safeguards
            as the platform evolves. While no internet-based service
            can promise absolute immunity from every security threat,
            protecting your information remains a serious
            responsibility.
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="sharing-title"
        >
          <h2 id="sharing-title">04 — Information sharing</h2>

          <p>
            Your personal information is treated as private. We do
            not sell, rent, or trade personal information to
            advertisers, data brokers, or unrelated commercial
            parties.
          </p>

          <p>
            Certain information may be processed by trusted service
            providers where necessary to operate essential website
            functions, maintain security, process transactions, or
            deliver services you request.
          </p>

          <p>
            Information may also be disclosed where required by
            applicable law, valid legal process, or where necessary
            to investigate fraud, protect our members, or safeguard
            the integrity of the platform.
          </p>

          <p>
            We aim to limit any such disclosure to the information
            reasonably necessary for the relevant purpose.
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="payments-title"
        >
          <h2 id="payments-title">05 — Payments and transactions</h2>

          <p>
            We take the handling of payment information seriously.
            Transaction records and supporting payment evidence are
            used to review purchase requests, confirm payments, and
            maintain accurate membership and ticket records.
          </p>

          <p>
            Where a payment requires manual review, authorized
            administrators may examine the submitted evidence before
            approving or declining the request.
          </p>

          <p>
            For your protection, never submit passwords, bank-card
            security codes, cryptocurrency recovery phrases, private
            keys, or other confidential financial credentials through
            our website or support channels.
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="retention-title"
        >
          <h2 id="retention-title">06 — Data retention and your rights</h2>

          <p>
            We retain personal information only for as long as
            reasonably necessary to provide our services, maintain
            membership and transaction records, resolve disputes,
            protect against fraud, and meet applicable legal
            obligations.
          </p>

          <p>
            You remain in control of your personal information.
            Subject to applicable law, you may contact us to:
          </p>

          <ul>
            <li>Request access to personal information we hold about you.</li>
            <li>Request correction of inaccurate information.</li>
            <li>Request deletion of eligible personal information.</li>
            <li>Raise concerns about how your information is handled.</li>
            <li>Request assistance with your account or membership.</li>
          </ul>

          <p>
            Some records may need to be retained where necessary
            for legitimate operational, security, dispute-resolution,
            or legal purposes.
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="cookies-title"
        >
          <h2 id="cookies-title">07 — Cookies and website functionality</h2>

          <p>
            Our website may use cookies and similar browser
            technologies to support essential functionality,
            maintain secure account sessions, remember certain
            preferences, and improve your browsing experience.
          </p>

          <p>
            Optional embedded content and support features may
            also involve technologies operated by their respective
            service providers.
          </p>

          <p>
            You can manage or restrict cookies through your browser
            settings. Please note that disabling essential cookies
            may affect account access and certain website features.
          </p>
        </section>

        <section
          className="policy-section"
          aria-labelledby="responsibility-title"
        >
          <h2 id="responsibility-title">08 — Keeping your account safe</h2>

          <p>
            Security is a shared responsibility. We encourage every
            member to take a few simple precautions:
          </p>

          <ul>
            <li>
              Choose a strong, unique password for your account.
            </li>
            <li>
              Never share your password or account verification links.
            </li>
            <li>
              Keep your ticket and membership QR codes private.
            </li>
            <li>
              Access your account through the official Yung Kai
              website.
            </li>
            <li>
              Avoid submitting confidential financial information
              through unofficial channels.
            </li>
            <li>
              Notify us immediately if you suspect unauthorized
              access to your account.
            </li>
          </ul>
        </section>

        <section
          className="policy-section"
          aria-labelledby="updates-title"
        >
          <h2 id="updates-title">09 — Updates to this policy</h2>

          <p>
            As The Afterglow Club grows and evolves, our privacy
            practices may change to reflect new features, improved
            safeguards, or applicable legal requirements.
          </p>

          <p>
            Any material updates will be reflected on this page.
            We encourage members to review this policy periodically
            to remain informed about how their information is
            handled.
          </p>
        </section>

        <section
          className="policy-contact"
          aria-labelledby="contact-title"
        >
          <h2 id="contact-title">Your trust means everything.</h2>

          <p>
            Whether you have a privacy question, need help with
            your account, or wish to report a potential security
            concern, our team is here to help.
          </p>

          <p>
            Contact our support team at{" "}
            <a href="mailto:fanpagesupport01@gmail.com">
              fanpagesupport01@gmail.com
            </a>
          </p>

          <p>
            We take privacy concerns seriously and will make
            reasonable efforts to review and address legitimate
            reports.
          </p>
        </section>
      </main>

      <footer className="site-footer">
        <Link className="wordmark" href="/">
          yung <span>kai</span>
        </Link>
        <span className="footer-copy">
          PRIVACY &amp; SECURITY
        </span>
        <div className="footer-links">
          <Link href="/">Home</Link>
          <Link href="/events">Tour</Link>
        </div>
      </footer>
    </>
  );
}
