import Link from "next/link";
import { LocalizedText } from "@/components/language-provider";
import { LanguageWidget } from "@/components/language-widget";
import { MembershipPlanCard } from "@/components/membership-plan-card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createSupabaseServerClient();
  const [{ data: events, error: eventsError }, { data: plans, error: plansError }, { data: authData }, { data: publicDrops }] =
    await Promise.all([
      supabase
        .from("events")
        .select("id,title,venue,city,country,starts_at,ticket_types(id,name,price,currency,available)")
        .eq("published", true)
        .gte("starts_at", new Date().toISOString())
        .order("starts_at", { ascending: true })
        .limit(4),
      supabase
        .from("membership_plans")
        .select("id,name,description,price,currency,duration_days,benefits")
        .eq("active", true)
        .order("price", { ascending: true }),
      supabase.auth.getUser(),
      supabase.from("afterglow_drops").select("id,title,body,media_url,media_type,created_at").eq("published", true).eq("audience", "public").order("created_at", { ascending: false }).limit(6),
    ]);

  return (
    <>
      <div className="announcement">
        <span className="announcement-dot" />
        <span>THE AFTERGLOW CLUB</span>
        <Link href="/events"><LocalizedText id="tourDatesTickets">Tour dates & tickets</LocalizedText> <span aria-hidden="true">↗</span></Link>
      </div>
      <header className="site-header">
        <Link className="wordmark" href="/" aria-label="yung kai home">yung <span>kai</span></Link>
        <nav className="main-nav" aria-label="Main navigation">
          <Link href="/events"><LocalizedText id="tour">Tour</LocalizedText></Link>
          <Link href="/membership"><LocalizedText id="fanClub">Fan club</LocalizedText></Link>
          <Link href="/#about"><LocalizedText id="about">About yung kai</LocalizedText></Link>
          <Link href={authData.user ? "/dashboard" : "/login"}><LocalizedText id="myAccount">My account</LocalizedText></Link>
        </nav>
        <LanguageWidget />
        <Link className="header-join" href={authData.user ? "/dashboard" : "/login"}>
          <LocalizedText id={authData.user ? "myDashboard" : "signIn"}>{authData.user ? "My dashboard" : "Sign in"}</LocalizedText> <span aria-hidden="true">↗</span>
        </Link>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-image" role="img" aria-label="Yung kai artist photo" />
          <div className="hero-shade" />
          <div className="hero-content">
            <div className="eyebrow"><span className="eyebrow-line" /> <LocalizedText id="heroRole">CHINESE-CANADIAN SINGER · SONGWRITER · PRODUCER</LocalizedText></div>
            <h1><LocalizedText id="heroFirst">Stay for</LocalizedText><br /><em><LocalizedText id="heroSecond">the feeling.</LocalizedText></em></h1>
            <p><LocalizedText id="heroDescription">Bedroom-made songs about love, longing, and all the little moments that stay with you.</LocalizedText></p>
            <div className="hero-actions">
              <Link className="button button-lime" href="/events"><LocalizedText id="seeTourDates">See tour dates</LocalizedText> <span aria-hidden="true">↗</span></Link>
              <Link className="text-link" href="/membership"><span className="play-icon" aria-hidden="true">✳</span> <LocalizedText id="joinClub">Join the club</LocalizedText></Link>
            </div>
          </div>
          <div className="hero-caption"><span></span><span className="caption-rule" /></div>
          <Link className="scroll-cue" href="#about"><LocalizedText id="scrollExplore">SCROLL TO EXPLORE</LocalizedText> <span aria-hidden="true">↓</span></Link>
          <div className="hero-sticker"><span><LocalizedText id="fanClub">FAN CLUB</LocalizedText></span><strong>’25</strong><span><LocalizedText id="comeCloser">COME CLOSER</LocalizedText></span></div>
        </section>

        <section className="artist-bio section-wrap" id="about">
          <div className="artist-bio-heading">
            <div className="eyebrow"><span className="section-index">01</span> <LocalizedText id="bioLabel">THE PERSON BEHIND THE SONGS</LocalizedText></div>
            <h2><LocalizedText id="meetArtist">Meet yung kai.</LocalizedText></h2>
            <p className="bio-lede"><LocalizedText id="bioLead">Bedroom-made, heart-first music for the ones who feel everything.</LocalizedText></p>
          </div>
          <div className="artist-bio-copy">
            <p><LocalizedText id="bioHistory1">yung kai is the stage name of Max Zhang, a Chinese-Canadian singer, songwriter, and bedroom producer. Born in Burnaby in 2002, he grew up in Shanghai, returned to Canada for university, and is now based in Vancouver.</LocalizedText></p>
            <p><LocalizedText id="bioHistory2">Encouraged by his older brother, he learned drums, piano, and guitar, then began producing beats in 2018. In 2022, he shared covers online and connected with artists including Canadian rapper Bbno$.</LocalizedText></p>
            <p><LocalizedText id="bioHistory3">In August 2024, his self-written, self-produced single “Blue”—made in his bedroom in about two weeks and inspired by a Chinese drama—found a global audience. It charted on the Billboard Global 200 and earned Gold certification in the United States and Platinum certification in Canada.</LocalizedText></p>
            <p><LocalizedText id="bioHistory4">After a remix with Minnie, festival performances, and the Flower Moon and Star Tour, he released his debut album, Stay with the Ocean, I'll Find You, in 2025. In 2026, he received a Juno Award nomination and is represented by Wasserman and Flood Division / BMG.</LocalizedText></p>
            <p><LocalizedText id="bioHistory5">His sound blends bedroom pop, indie pop, and soul, drawing on hip-hop, wave to earth, keshi, Laufey, Sunset Rollercoaster, and Chinese and Korean drama soundtracks.</LocalizedText></p>
            <div className="bio-facts">
              <div><strong>Max Zhang</strong><span><LocalizedText id="bioBorn">BORN JULY 5, 2002</LocalizedText></span></div>
              <div><strong>Burnaby · Shanghai · Vancouver</strong><span><LocalizedText id="bioRoots">ROOTS & HOME</LocalizedText></span></div>
              <div><strong>Bedroom pop · Indie pop</strong><span><LocalizedText id="bioSound">THE SOUND</LocalizedText></span></div>
            </div>
          </div>
        </section>

        <section className="music-section section-wrap" id="listen">
          <div className="music-copy">
            <div className="eyebrow"><span className="section-index">02</span> <LocalizedText id="listenLabel">STREAM THE MUSIC</LocalizedText></div>
            <h2><LocalizedText id="listenTitle">Stay with the music.</LocalizedText></h2>
            <p><LocalizedText id="listenDescription">Explore yung kai’s songs and releases on Spotify, all in one place.</LocalizedText></p>
            <a
              className="button button-lime"
              href="https://open.spotify.com/artist/6zO1dZ40fTZ5hY9NnnRJSk"
              target="_blank"
              rel="noopener noreferrer"
            >
              <LocalizedText id="openSpotify">Open Spotify</LocalizedText> <span aria-hidden="true">↗</span>
            </a>
            <p className="release-meta"><LocalizedText id="artistProfile">YUNG KAI · OFFICIAL ARTIST PROFILE</LocalizedText></p>
          </div>
          <div className="spotify-embed">
            <iframe
              title="Listen to yung kai on Spotify"
              src="https://open.spotify.com/embed/artist/6zO1dZ40fTZ5hY9NnnRJSk?utm_source=generator&theme=0"
              loading="lazy"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </section>

        <section className="tour-section section-wrap" id="tour">
          <div className="section-heading">
            <div><div className="eyebrow muted"><span className="section-index">03</span> <LocalizedText id="comeSing">COME SING WITH ME</LocalizedText></div><h2><LocalizedText id="tourList">The tour list</LocalizedText></h2></div>
            <Link className="underlined-link" href="/events"><LocalizedText id="allDates">All dates</LocalizedText> <span aria-hidden="true">↗</span></Link>
          </div>
          {eventsError ? (
            <div className="empty-state"><h3><LocalizedText id="tourLoadError">Tour dates couldn’t load.</LocalizedText></h3><p>{eventsError.message}</p></div>
          ) : events?.length ? (
            <div className="tour-list">
              {events.map((event) => {
                const ticketTypes = Array.isArray(event.ticket_types) ? event.ticket_types : [];
                const prices = ticketTypes.map((ticket) => Number(ticket.price));
                const lowest = prices.length ? Math.min(...prices) : null;
                return (
                  <article className="tour-date" key={event.id}>
                    <div className="date-block">
                      <strong>{new Date(event.starts_at).toLocaleDateString("en-US", { day: "2-digit", timeZone: "UTC" })}</strong>
                      <span>{new Date(event.starts_at).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase()}</span>
                    </div>
                    <div className="date-info">
                      <span>{event.city}{event.country ? `, ${event.country}` : ""}</span>
                      <strong>{event.title}</strong>
                      <small>{event.venue}</small>
                    </div>
                    <span className="date-note">{lowest === null ? <LocalizedText id="comingSoon">COMING SOON</LocalizedText> : <><LocalizedText id="from">FROM</LocalizedText> ${lowest.toFixed(2)}</>}</span>
                    <Link className="ticket-button" href={`/events/${event.id}`}><LocalizedText id="details">Details</LocalizedText> <span aria-hidden="true">↗</span></Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <h3><LocalizedText id="tourEmptyTitle">The next chapter is on its way.</LocalizedText></h3>
              <p><LocalizedText id="tourEmptyBody">New dates will appear here as soon as they’re announced.</LocalizedText></p>
            </div>
          )}
        </section>

        <section className="club-section section-wrap" id="club">
          <div className="section-heading">
            <div><div className="eyebrow muted"><span className="section-index">04</span> <LocalizedText id="membershipEyebrow">CLOSER, IF YOU WANT</LocalizedText></div><h2><LocalizedText id="membershipTitle">Welcome to the club.</LocalizedText></h2></div>
            <Link className="underlined-link" href="/membership"><LocalizedText id="exploreMemberships">Explore memberships</LocalizedText> <span aria-hidden="true">↗</span></Link>
          </div>
          {plansError ? (
            <div className="empty-state"><h3><LocalizedText id="membershipsLoadError">Memberships couldn’t load.</LocalizedText></h3><p>{plansError.message}</p></div>
          ) : plans?.length ? (
            <div className="membership-grid">
              {plans.map((plan, index) => (
                <MembershipPlanCard key={plan.id} plan={plan} index={index} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h3><LocalizedText id="membershipsEmptyTitle">Memberships are being prepared.</LocalizedText></h3>
              <p><LocalizedText id="membershipsEmptyBody">Check back soon for ways to get closer to the music.</LocalizedText></p>
            </div>
          )}
        </section>

        <section className="community-section section-wrap" id="community">
          <div className="community-copy">
            <div className="eyebrow muted"><span className="section-index">05</span> <LocalizedText id="communityEyebrow">YOUR PEOPLE ARE HERE</LocalizedText></div>
            <h2><LocalizedText id="communityTitle">A space for all of us.</LocalizedText></h2>
            <p><LocalizedText id="communityDescription">Your fan community is just getting started. Sign in to manage your tickets, memberships, and account.</LocalizedText></p>
            <Link className="button button-dark" href={authData.user ? "/dashboard" : "/signup"}>{authData.user ? <LocalizedText id="openDashboard">Open your dashboard</LocalizedText> : <LocalizedText id="createYourAccount">Create your account</LocalizedText>} <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="community-feed">
            <div className="feed-heading"><span>THE AFTERGLOW CLUB</span><span><LocalizedText id="fansOnly">BUILT FOR FANS</LocalizedText></span></div>
            {publicDrops?.length ? (
              <div className="public-drop-feed">
                {publicDrops.map((drop) => (
                  <article className="drop-card" key={drop.id}>
                    {drop.media_type === "image" && drop.media_url && <img src={drop.media_url} alt="" />}
                    {drop.media_type === "video" && drop.media_url && <video src={drop.media_url} controls preload="metadata" />}
                    {drop.media_type === "audio" && drop.media_url && <audio src={drop.media_url} controls preload="metadata" />}
                    <div><span className="drop-kicker">AFTERGLOW DROP</span><h3>{drop.title}</h3><p>{drop.body}</p><small>{new Date(drop.created_at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</small></div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <h3><LocalizedText id="communityEmptyTitle">A kind corner of the internet.</LocalizedText></h3>
                <p><LocalizedText id="communityEmptyBody">New public Afterglow Drops from yung kai will appear here.</LocalizedText></p>
              </div>
            )}
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <Link className="wordmark" href="/">yung <span>kai</span></Link>
        <span className="footer-copy"><LocalizedText id="footerMade">MADE WITH FEELING. © 2026 YUNG KAI.</LocalizedText></span>
        <div className="footer-links"><Link href="/events"><LocalizedText id="tour">Tour</LocalizedText></Link><Link href="/membership"><LocalizedText id="fanClub">Membership</LocalizedText></Link><Link href="/dashboard"><LocalizedText id="dashboard">Dashboard</LocalizedText></Link><Link href="/privacy">Privacy &amp; security</Link></div>
        <Link className="back-top" href="#home" aria-label="Back to top">↑</Link>
      </footer>
    </>
  );
}
