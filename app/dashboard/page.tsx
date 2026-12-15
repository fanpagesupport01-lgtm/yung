import QRCode from "qrcode";
import Link from "next/link";
import { LocalizedText } from "@/components/language-provider";
import { membershipPalette, membershipStyle } from "@/components/membership-plan-card";
import { SiteHeader } from "@/components/site-header";
import { SiteText } from "@/components/site-text";
import { SiteWordmark } from "@/components/site-wordmark";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSiteSettings } from "@/lib/site-settings";

export const dynamic = "force-dynamic";

function first<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    '"': "&quot;",
    "'": "&apos;",
  })[character] ?? character);
}

function downloadableCard(title: string, detail: string, identifier: string, qrSvg: string, artistName: string, siteName: string) {
  const qrContent = qrSvg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="440" viewBox="0 0 760 440"><rect width="760" height="440" fill="#171814"/><rect x="22" y="22" width="716" height="396" fill="none" stroke="#8ad9f0" stroke-width="2"/><text x="54" y="76" fill="#8ad9f0" font-family="Arial,sans-serif" font-size="16" letter-spacing="4">${escapeXml(artistName)} · ${escapeXml(siteName)}</text><text x="54" y="172" fill="#f0eee6" font-family="Arial,sans-serif" font-size="44" font-weight="700">${escapeXml(title)}</text><text x="54" y="220" fill="#c6c5bb" font-family="Arial,sans-serif" font-size="20">${escapeXml(detail)}</text><text x="54" y="345" fill="#8ad9f0" font-family="Arial,sans-serif" font-size="15">${escapeXml(identifier)}</text><text x="54" y="377" fill="#aaa99f" font-family="Arial,sans-serif" font-size="13">Keep this QR code ready for verification.</text><rect x="535" y="129" width="165" height="165" fill="#f0eee6"/><g transform="translate(542 136) scale(1.47)">${qrContent}</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function downloadableMembershipCard({
  planName,
  memberName,
  memberNumber,
  expiresAt,
  qrSvg,
  style,
  artistName,
  siteName,
}: {
  planName: string;
  memberName: string;
  memberNumber: string;
  expiresAt: string;
  qrSvg: string;
  style: string;
  artistName: string;
  siteName: string;
}) {
  const qrContent = qrSvg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  const palette = membershipPalette(style);
  const date = new Date(expiresAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "2-digit" });
  const safePlanName = escapeXml(planName.toUpperCase().slice(0, 32));
  const safeMemberName = escapeXml(memberName.slice(0, 48));
  const safeMemberNumber = escapeXml(memberNumber.slice(0, 36));
  const safeArtistName = escapeXml(artistName.toUpperCase().slice(0, 32));
  const safeSiteName = escapeXml(siteName.toUpperCase().slice(0, 32));
  const planFontSize = planName.length > 24 ? 34 : planName.length > 16 ? 42 : 54;
  const memberFontSize = memberName.length > 34 ? 18 : memberName.length > 24 ? 21 : 27;
  const memberNumberFontSize = memberNumber.length > 24 ? 12 : memberNumber.length > 18 ? 14 : 16;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="540" viewBox="0 0 900 540" role="img" aria-labelledby="card-title card-description"><title id="card-title">${safeArtistName} membership card</title><desc id="card-description">${safePlanName} membership for ${safeMemberName}</desc><defs><linearGradient id="card" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${palette.glow}" stop-opacity=".72"/><stop offset=".42" stop-color="${palette.background}"/><stop offset="1" stop-color="#090b0a"/></linearGradient><linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffffff" stop-opacity=".11"/><stop offset=".45" stop-color="#ffffff" stop-opacity="0"/></linearGradient><radialGradient id="orbit"><stop stop-color="${palette.accent}" stop-opacity=".28"/><stop offset=".68" stop-color="${palette.accent}" stop-opacity=".04"/><stop offset="1" stop-color="${palette.accent}" stop-opacity="0"/></radialGradient><clipPath id="cardClip"><rect width="900" height="540" rx="30"/></clipPath></defs><g clip-path="url(#cardClip)"><rect width="900" height="540" rx="30" fill="url(#card)"/><rect width="900" height="540" rx="30" fill="url(#sheen)"/><circle cx="835" cy="74" r="260" fill="url(#orbit)"/><circle cx="845" cy="64" r="180" fill="none" stroke="${palette.accent}" stroke-opacity=".13"/><circle cx="845" cy="64" r="128" fill="none" stroke="${palette.accent}" stroke-opacity=".09"/><path d="M590 0C625 122 744 134 900 184V0Z" fill="${palette.accent}" opacity=".055"/><rect x="24" y="24" width="852" height="492" rx="20" fill="none" stroke="${palette.accent}" stroke-opacity=".58" stroke-width="1.5"/><rect x="24" y="24" width="852" height="492" rx="20" fill="none" stroke="#ffffff" stroke-opacity=".06" stroke-width="6" transform="translate(4 4)"/><text x="58" y="72" fill="${palette.accent}" font-family="Georgia,serif" font-size="18" font-weight="700" letter-spacing="3.5">${safeArtistName}</text><text x="58" y="98" fill="#c8cbc3" font-family="Arial,sans-serif" font-size="11" font-weight="700" letter-spacing="4">${safeSiteName}</text><text x="842" y="72" fill="${palette.accent}" text-anchor="end" font-family="Arial,sans-serif" font-size="11" font-weight="700" letter-spacing="3">DIGITAL MEMBER</text><line x1="58" y1="126" x2="842" y2="126" stroke="${palette.accent}" stroke-opacity=".22"/><text x="58" y="174" fill="#9ea49b" font-family="Arial,sans-serif" font-size="10" font-weight="700" letter-spacing="3.5">MEMBERSHIP</text><text x="58" y="232" fill="${palette.foreground}" font-family="Georgia,serif" font-size="${planFontSize}" font-weight="700">${safePlanName}</text><text x="60" y="268" fill="${palette.accent}" font-family="Georgia,serif" font-size="20" font-style="italic">Member access</text><text x="58" y="334" fill="#9ea49b" font-family="Arial,sans-serif" font-size="10" font-weight="700" letter-spacing="3.5">MEMBER NAME</text><text x="58" y="374" fill="${palette.foreground}" font-family="Arial,sans-serif" font-size="${memberFontSize}" font-weight="600">${safeMemberName}</text><text x="58" y="424" fill="#9ea49b" font-family="Arial,sans-serif" font-size="10" font-weight="700" letter-spacing="3.5">MEMBER NUMBER</text><text x="58" y="456" fill="${palette.accent}" font-family="Arial,sans-serif" font-size="${memberNumberFontSize}" font-weight="700" letter-spacing="2">${safeMemberNumber}</text><text x="58" y="490" fill="#aeb2a8" font-family="Arial,sans-serif" font-size="11" letter-spacing="1.5">VALID THROUGH ${escapeXml(date.toUpperCase())}</text><rect x="626" y="164" width="216" height="216" rx="18" fill="#f4f1e8"/><rect x="637" y="175" width="194" height="194" rx="10" fill="#f4f1e8" stroke="${palette.accent}" stroke-opacity=".28"/><g transform="translate(637 175)">${qrContent}</g><text x="734" y="414" fill="${palette.accent}" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="700" letter-spacing="2.5">SCAN TO VERIFY</text><text x="734" y="470" fill="#9ea49b" text-anchor="middle" font-family="Georgia,serif" font-size="12" font-style="italic">Keep close. Stay afterglow.</text></g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const siteSettings = await getSiteSettings();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) redirect("/login");

  const { data: accountProfile, error: accountProfileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (!accountProfileError && accountProfile?.role === "admin") redirect("/admin");

  const [{ data: profile }, { data: tickets, error: ticketError }, { data: memberships, error: membershipError }, { data: payments, error: paymentError }, { data: drops }] =
    await Promise.all([
      supabase.from("profiles").select("full_name,role").eq("id", authData.user.id).maybeSingle(),
      supabase.from("tickets").select("id,ticket_code,created_at,redeemed_at,ticket_types(name,events(id,title,venue,city,starts_at))").eq("user_id", authData.user.id).order("created_at", { ascending: false }),
      supabase.from("memberships").select("id,member_number,starts_at,expires_at,membership_plans(name,price,benefits)").eq("user_id", authData.user.id).order("expires_at", { ascending: false }),
      supabase.from("payments").select("id,kind,status,method,amount,currency,quantity,created_at,review_note,merch_orders(recipient_name,contact_email,contact_phone,selected_size,merch_variants(label,merch_products(name)))").eq("user_id", authData.user.id).order("created_at", { ascending: false }).limit(50),
      supabase.from("afterglow_drops").select("id,title,body,media_url,media_type,audience,required_plan_id,min_passport_shows,published,created_at").eq("published", true).order("created_at", { ascending: false }).limit(30),
    ]);

  const activeMemberships = memberships?.filter((membership) => new Date(membership.expires_at) > new Date()) ?? [];
  const passportStampMap = new Map<string, { id: string; title: string; city: string; redeemedAt: string }>();
  for (const ticket of tickets ?? []) {
    if (!ticket.redeemed_at) continue;
    const event = first(first(ticket.ticket_types)?.events);
    if (event && !passportStampMap.has(event.id)) {
      passportStampMap.set(event.id, {
        id: event.id,
        title: event.title,
        city: event.city,
        redeemedAt: ticket.redeemed_at,
      });
    }
  }
  const passportStamps = [...passportStampMap.values()].sort(
    (firstStamp, secondStamp) => new Date(secondStamp.redeemedAt).getTime() - new Date(firstStamp.redeemedAt).getTime(),
  );
  const passportMilestones = [
    { shows: 1, copyKey: "passportMilestoneFirst" },
    { shows: 3, copyKey: "passportMilestoneRegular" },
    { shows: 5, copyKey: "passportMilestoneRoad" },
  ];
  const nextPassportMilestone = passportMilestones.find((milestone) => passportStamps.length < milestone.shows);
  const passportProgressMax = nextPassportMilestone?.shows ?? 5;
  const passportProgress = Math.min(passportStamps.length, passportProgressMax);
  const memberName = profile?.full_name?.trim()
    || (typeof authData.user.user_metadata?.full_name === "string" ? authData.user.user_metadata.full_name.trim() : "")
    || authData.user.email
    || "Member";
  const ticketCards = await Promise.all((tickets ?? []).map(async (ticket) => {
    const details = first(ticket.ticket_types);
    const event = first(details?.events);
    const [qr, qrSvg] = await Promise.all([
      QRCode.toDataURL(ticket.ticket_code, { width: 180, margin: 1 }),
      QRCode.toString(ticket.ticket_code, { type: "svg", width: 160, margin: 1 }),
    ]);
    return {
      ...ticket,
      qr,
      cardFile: downloadableCard(
        event?.title ?? `${siteSettings.artist_name} event`,
        `${details?.name ?? "Ticket"} · ${event?.venue ?? ""} · ${event?.city ?? ""}`,
        `TICKET · ${ticket.ticket_code}`,
        qrSvg,
        siteSettings.artist_name,
        siteSettings.site_name,
      ),
    };
  }));
  const membershipCards = await Promise.all(activeMemberships.map(async (membership, index) => {
    const plan = first(membership.membership_plans);
    const tierStyle = membershipStyle(plan?.name ?? "Fan", Number(plan?.price ?? 0), index);
    const [qr, qrSvg] = await Promise.all([
      QRCode.toDataURL(membership.member_number, { width: 160, margin: 1 }),
      QRCode.toString(membership.member_number, { type: "svg", width: 194, margin: 1 }),
    ]);
    return {
      ...membership,
      qr,
      memberCardFile: downloadableMembershipCard({
        planName: plan?.name ?? "Fan Club Member",
        memberName,
        memberNumber: membership.member_number,
        expiresAt: membership.expires_at,
        qrSvg,
        style: tierStyle,
        artistName: siteSettings.artist_name,
        siteName: siteSettings.site_name,
      }),
      tierStyle,
      benefits: Array.isArray(plan?.benefits)
        ? plan.benefits.filter((benefit): benefit is string => typeof benefit === "string").slice(0, 3)
        : [],
    };
  }));
  const firstName = memberName.split(/\s+/)[0] || "Fan";
  const pendingPayments = payments?.filter((payment) => payment.status === "pending").length ?? 0;
  const memberInitials = memberName.split(/\s+/).slice(0, 2).map((part: string) => part[0]).join("").toUpperCase();
  const artistInitials = siteSettings.artist_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <>
      <SiteHeader isSignedIn isAdmin={profile?.role === "admin"} showSignOut />
      <main className="data-page">
        <section className="dashboard-welcome" aria-labelledby="dashboard-welcome-title">
          <div className="dashboard-welcome-photo" aria-hidden="true" />
          <div className="dashboard-welcome-shade" aria-hidden="true" />
          <div className="dashboard-welcome-content">
            <div className="eyebrow"><span className="section-index">AFTERGLOW</span> <LocalizedText id="fanDashboard">YOUR PERSONAL SPACE</LocalizedText></div>
            <div className="dashboard-profile-line"><span className="dashboard-avatar" aria-hidden="true">{memberInitials || "F"}</span><span>{authData.user.email}</span></div>
            <h1 id="dashboard-welcome-title">Hello, <em>{firstName}.</em></h1>
            <p><LocalizedText id="dashboardWelcomeIntro">It gladdens me to see you here. This is your little corner of The Afterglow Club. Stay close to yung kai, the music, and the moments still to come.</LocalizedText></p>
            <div className="dashboard-actions">
              <a className="button button-lime" href="#tickets"><LocalizedText id="dashboardTicketsAction">Your tickets</LocalizedText> <span aria-hidden="true">↓</span></a>
              <Link className="button button-outline" href="/events"><LocalizedText id="dashboardShowsAction">Explore shows</LocalizedText> <span aria-hidden="true">↗</span></Link>
              <a className="dashboard-listen-link" href="https://open.spotify.com/artist/6zO1dZ40fTZ5hY9NnnRJSk" target="_blank" rel="noopener noreferrer"><LocalizedText id="dashboardMusicAction">Stay with the music</LocalizedText> <span aria-hidden="true">↗</span></a>
            </div>
          </div>
          <div className="dashboard-welcome-index" aria-hidden="true"><SiteText value="YUNG KAI · AFTERGLOW CLUB" /></div>
        </section>

        <section className="dashboard-overview" aria-label="Your account overview">
          <a className="dashboard-stat" href="#tickets"><span><LocalizedText id="dashboardStatTickets">YOUR TICKETS</LocalizedText></span><strong>{ticketCards.length}</strong><small><LocalizedText id={ticketCards.length === 1 ? "dashboardTicketReadySingular" : "dashboardTicketReadyPlural"}>{ticketCards.length === 1 ? "ready for your next night out" : "saved here for your next night out"}</LocalizedText></small><i aria-hidden="true">↗</i></a>
          <a className="dashboard-stat" href="#membership"><span><LocalizedText id="dashboardStatMembership">MEMBERSHIP</LocalizedText></span><strong>{activeMemberships.length ? <>{activeMemberships.length} <LocalizedText id="dashboardMembershipActive">active</LocalizedText></> : <LocalizedText id="dashboardMembershipOpen">Open</LocalizedText>}</strong><small><LocalizedText id={activeMemberships.length ? "dashboardMembershipWaiting" : "dashboardMembershipPrompt"}>{activeMemberships.length ? "your place in the club is waiting" : "find the level that feels like you"}</LocalizedText></small><i aria-hidden="true">↗</i></a>
          <a className="dashboard-stat" href="#activity"><span><LocalizedText id="dashboardStatPayments">PAYMENT UPDATES</LocalizedText></span><strong>{pendingPayments}</strong><small><LocalizedText id={pendingPayments === 1 ? "dashboardPaymentOne" : "dashboardPaymentMany"}>{pendingPayments === 1 ? "request awaiting review" : "requests awaiting review"}</LocalizedText></small><i aria-hidden="true">↗</i></a>
        </section>

        <section className="dashboard-section passport-section" id="passport" aria-labelledby="passport-title">
          <div className="section-heading"><div><div className="eyebrow muted"><LocalizedText id="passportEyebrow">AFTERGLOW PASSPORT</LocalizedText></div><h2 id="passport-title"><LocalizedText id="passportHeadingFirst">Nights that</LocalizedText> <em><LocalizedText id="passportHeadingSecond">stay.</LocalizedText></em></h2></div><span className="passport-total">{passportStamps.length} <LocalizedText id={passportStamps.length === 1 ? "passportShowSingular" : "passportShowPlural"}>{passportStamps.length === 1 ? "show stamped" : "shows stamped"}</LocalizedText></span></div>
          <div className="passport-progress-panel">
            <div className="passport-progress-copy">
              <span><LocalizedText id={nextPassportMilestone ? "passportNextMilestone" : "passportAllMilestones"}>{nextPassportMilestone ? "NEXT MILESTONE" : "ALL MILESTONES EARNED"}</LocalizedText></span>
              <strong>{nextPassportMilestone ? <LocalizedText id={nextPassportMilestone.copyKey}>{nextPassportMilestone.copyKey === "passportMilestoneFirst" ? "First night" : nextPassportMilestone.copyKey === "passportMilestoneRegular" ? "Afterglow regular" : "Road tested"}</LocalizedText> : <LocalizedText id="passportFallbackMilestone">A true Afterglow regular</LocalizedText>}</strong>
              <small>{nextPassportMilestone ? <>{passportStamps.length} <LocalizedText id="passportCount">of</LocalizedText> {nextPassportMilestone.shows} <LocalizedText id={nextPassportMilestone.shows === 1 ? "passportShow" : "passportShows"}>{nextPassportMilestone.shows === 1 ? "show" : "shows"}</LocalizedText></> : <LocalizedText id="passportKeepCollecting">Keep collecting nights on the road.</LocalizedText>}</small>
            </div>
            <div
              className="passport-progress-track"
              role="progressbar"
              aria-label="Progress to next passport milestone"
              aria-valuemin={0}
              aria-valuemax={passportProgressMax}
              aria-valuenow={passportProgress}
            >
              <span style={{ width: `${(passportProgress / passportProgressMax) * 100}%` }} />
            </div>
          </div>
          <ol className="passport-milestones" aria-label="Passport milestones">
            {passportMilestones.map((milestone) => {
              const earned = passportStamps.length >= milestone.shows;
              return (
                <li className={earned ? "is-earned" : ""} key={milestone.shows}>
                  <span className="passport-milestone-mark" aria-hidden="true">{earned ? "✦" : milestone.shows}</span>
                  <span><strong><LocalizedText id={milestone.copyKey}>{milestone.copyKey === "passportMilestoneFirst" ? "First night" : milestone.copyKey === "passportMilestoneRegular" ? "Afterglow regular" : "Road tested"}</LocalizedText></strong><small>{milestone.shows} <LocalizedText id={milestone.shows === 1 ? "passportShow" : "passportShows"}>{milestone.shows === 1 ? "show" : "shows"}</LocalizedText></small></span>
                </li>
              );
            })}
          </ol>
          <div className="passport-stamps" aria-label="Attended shows">
            {passportStamps.map((stamp) => (
              <article className="passport-stamp" key={stamp.id}>
                <span className="passport-stamp-mark" aria-hidden="true">{artistInitials}</span>
                <div><h3>{stamp.title}</h3><p>{stamp.city}</p><small>Stamped {new Date(stamp.redeemedAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</small></div>
              </article>
            ))}
            {passportStamps.length === 0 && (
              <div className="passport-empty"><span aria-hidden="true">✦</span><p><LocalizedText id="passportEmpty">Your first show stamp is waiting.</LocalizedText></p><Link href="/events"><LocalizedText id="exploreShows">Explore upcoming shows.</LocalizedText> <span aria-hidden="true">↗</span></Link></div>
            )}
          </div>
        </section>

        <section className="dashboard-section" id="tickets">
          <div className="section-heading"><div><div className="eyebrow muted"><LocalizedText id="readyForShow">READY FOR THE SHOW</LocalizedText></div><h2><LocalizedText id="yourTickets">Your tickets.</LocalizedText></h2></div><Link className="underlined-link" href="/events"><LocalizedText id="findShow">Find a show</LocalizedText> <span aria-hidden="true">↗</span></Link></div>
          {ticketError ? <p className="inline-error"><LocalizedText id="dashboardTicketLoadError">Tickets could not be loaded:</LocalizedText> {ticketError.message}</p> : null}
          {!ticketError && ticketCards.length === 0 && <div className="empty-state"><h3><LocalizedText id="nextNight">Your next favorite night is out there.</LocalizedText></h3><p><Link href="/events"><LocalizedText id="exploreShows">Explore upcoming shows.</LocalizedText></Link></p></div>}
          <div className="issued-grid">
            {ticketCards.map((ticket) => {
              const details = first(ticket.ticket_types);
              const event = first(details?.events);
              return (
                <article className="issued-card" key={ticket.id}>
                  <img src={ticket.qr} alt={`QR code for ticket ${ticket.ticket_code}`} width="112" height="112" />
                  <div><span className="eyebrow muted"><LocalizedText id={ticket.redeemed_at ? "alreadyScanned" : "validTicket"}>{ticket.redeemed_at ? "ALREADY SCANNED" : "VALID TICKET"}</LocalizedText></span><h3>{event?.title ?? <LocalizedText id="dashboardEventFallback">yung kai event</LocalizedText>}</h3><p>{details?.name} · {event?.venue} · {event?.city}</p><small>Ref: {ticket.ticket_code}</small><a className="card-download" href={ticket.cardFile} download={`${siteSettings.artist_name.toLowerCase().replace(/\s+/g, "-")}-ticket-${ticket.ticket_code}.svg`}><LocalizedText id="downloadTicket">Download ticket</LocalizedText> ↧</a></div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="dashboard-section" id="membership">
          <div className="section-heading"><div><div className="eyebrow muted"><LocalizedText id="memberCard">YOUR MEMBER CARD</LocalizedText></div><h2><LocalizedText id="stayClose">Stay close.</LocalizedText></h2></div><Link className="underlined-link" href="/membership"><LocalizedText id="explorePlans">Explore plans</LocalizedText> <span aria-hidden="true">↗</span></Link></div>
          {membershipError ? <p className="inline-error"><LocalizedText id="dashboardMembershipLoadError">Memberships could not be loaded:</LocalizedText> {membershipError.message}</p> : null}
          {!membershipError && membershipCards.length === 0 && <div className="empty-state"><h3><LocalizedText id="noMembership">No active membership yet.</LocalizedText></h3><p><LocalizedText id="chooseLevel">Choose the level that feels right.</LocalizedText></p></div>}
          <div className="issued-grid">
            {membershipCards.map((membership) => {
              const plan = first(membership.membership_plans);
              return (
                <article className={`issued-member-card issued-member-card-${membership.tierStyle}`} key={membership.id}>
                  <div className="issued-member-card-glow" aria-hidden="true" />
                  <div className="issued-member-card-top">
                    <span className="eyebrow"><SiteText value="YUNG KAI · AFTERGLOW CLUB" /></span>
                    <span className="issued-member-badge"><LocalizedText id={Number(plan?.price ?? 0) > 0 ? "dashboardMembershipPremium" : "dashboardMembershipStandard"}>{Number(plan?.price ?? 0) > 0 ? "PREMIUM MEMBER" : "STANDARD MEMBER"}</LocalizedText></span>
                  </div>
                  <div className="issued-member-card-main">
                    <div className="issued-member-card-info">
                      <span className="issued-member-kicker"><LocalizedText id="dashboardMembershipPersonal">PERSONAL DIGITAL MEMBERSHIP</LocalizedText></span>
                      <h3>{plan?.name ?? "Fan"}</h3>
                      <p className="issued-member-name">{memberName}</p>
                      {membership.benefits.length > 0 && (
                        <ul className="issued-member-benefits">
                          {membership.benefits.map((benefit, benefitIndex) => <li key={`${membership.id}-${benefitIndex}`}>{benefit}</li>)}
                        </ul>
                      )}
                    </div>
                    <div className="issued-member-qr">
                      <img src={membership.qr} alt={`QR membership card for ${membership.member_number}`} width="112" height="112" />
                      <span><LocalizedText id="dashboardScanVerify">SCAN TO VERIFY</LocalizedText></span>
                    </div>
                  </div>
                  <div className="issued-member-card-bottom">
                    <span><small><LocalizedText id="dashboardMemberNumber">MEMBER NUMBER</LocalizedText></small><strong>{membership.member_number}</strong></span>
                    <span><small><LocalizedText id="dashboardActiveThrough">ACTIVE THROUGH</LocalizedText></small><strong>{new Date(membership.expires_at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</strong></span>
                  </div>
                  <a className="card-download" href={membership.memberCardFile} download={`${siteSettings.artist_name.toLowerCase().replace(/\s+/g, "-")}-membership-${membership.member_number}.svg`}><LocalizedText id="downloadMemberCard">Download member card</LocalizedText> ↧</a>
                </article>
              );
            })}
          </div>
        </section>

        <section className="dashboard-section" id="afterglow-drops">
          <div className="section-heading"><div><div className="eyebrow muted"><LocalizedText id="dashboardDropEyebrow">FROM yung kai</LocalizedText></div><h2><LocalizedText id="dashboardDropsFirst">Afterglow</LocalizedText> <em><LocalizedText id="dashboardDropsSecond">drops.</LocalizedText></em></h2></div></div>
          {drops?.length ? (
            <div className="member-drop-feed">
              {drops.map((drop) => (
                <article className="drop-card" key={drop.id}>
                  {drop.media_type === "image" && drop.media_url && <img src={drop.media_url} alt="" />}
                  {drop.media_type === "video" && drop.media_url && <video src={drop.media_url} controls preload="metadata" />}
                  {drop.media_type === "audio" && drop.media_url && <audio src={drop.media_url} controls preload="metadata" />}
                  <div><span className="drop-kicker"><LocalizedText id={drop.audience === "public" ? "dashboardPublicDrop" : "dashboardMemberDrop"}>{drop.audience === "public" ? "PUBLIC DROP" : "MEMBER DROP"}</LocalizedText></span><h3>{drop.title}</h3><p>{drop.body}</p><small>{new Date(drop.created_at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</small></div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state"><h3><LocalizedText id="dashboardNoDrops">No drops are available to you yet.</LocalizedText></h3><p><LocalizedText id="dashboardDropsEmpty">Public updates and eligible member exclusives will appear here.</LocalizedText></p></div>
          )}
        </section>

        <section className="dashboard-section" id="activity">
          <div className="section-heading"><div><div className="eyebrow muted"><LocalizedText id="yourActivity">YOUR ACTIVITY</LocalizedText></div><h2><LocalizedText id="paymentHistory">Payment history.</LocalizedText></h2></div></div>
          {paymentError ? <p className="inline-error"><LocalizedText id="dashboardPaymentLoadError">Payment history could not be loaded:</LocalizedText> {paymentError.message}</p> : null}
          {!paymentError && payments?.length === 0 && <div className="empty-state"><h3><LocalizedText id="noPaymentRequests">No payment requests yet.</LocalizedText></h3></div>}
          {payments?.map((payment) => {
            const merchOrder = first(payment.merch_orders);
            const merchVariant = first(merchOrder?.merch_variants);
            const merchProduct = first(merchVariant?.merch_products);
            return (
              <div className="payment-history-row" key={payment.id}>
                <span>{payment.kind === "merch"
                  ? <>{merchProduct?.name ?? <LocalizedText id="dashboardMerchFallback">Merch</LocalizedText>} · {merchOrder?.selected_size || merchVariant?.label || <LocalizedText id="dashboardVariantFallback">Variant</LocalizedText>} × {payment.quantity}</>
                  : `${payment.kind} · ${payment.method.replaceAll("_", " ")}`}</span>
                <strong>{payment.currency} {Number(payment.amount).toFixed(2)}</strong>
                <span className={`status-pill status-${payment.status}`}>{payment.status}</span>
                <small>{new Date(payment.created_at).toLocaleDateString()}</small>
                {payment.review_note && <small>{payment.review_note}</small>}
              </div>
            );
          })}
        </section>
      </main>
      <footer className="site-footer"><Link className="wordmark" href="/"><SiteWordmark /></Link><span className="footer-copy"><LocalizedText id="keepKind">Keep it kind. Keep it afterglow.</LocalizedText></span><div className="footer-links"><Link href="/privacy"><LocalizedText id="privacyFooter">PRIVACY &amp; SECURITY</LocalizedText></Link></div></footer>
    </>
  );
}
