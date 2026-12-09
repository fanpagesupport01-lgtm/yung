import Link from "next/link";
import { LocalizedText } from "@/components/language-provider";
import { LanguageWidget } from "@/components/language-widget";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const supabase = await createSupabaseServerClient();
  const { data: events, error } = await supabase
    .from("events")
    .select("id,title,description,venue,city,country,starts_at,ticket_types(id,name,price,currency,available)")
    .eq("published", true)
    .gte("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: true });

  return (
    <>
      <header className="site-header page-header">
        <Link className="wordmark" href="/">yung <span>kai</span></Link>
        <nav className="main-nav"><Link href="/events"><LocalizedText id="tour">Tour</LocalizedText></Link><Link href="/membership"><LocalizedText id="fanClub">Fan club</LocalizedText></Link><Link href="/dashboard"><LocalizedText id="dashboard">Dashboard</LocalizedText></Link></nav>
        <LanguageWidget />
        <Link className="header-join" href="/login"><LocalizedText id="signIn">Sign in</LocalizedText> <span aria-hidden="true">↗</span></Link>
      </header>
      <main className="data-page">
        <div className="eyebrow"><span className="section-index">01</span> <LocalizedText id="comeSing">COME SING WITH ME</LocalizedText></div>
        <h1><LocalizedText id="tourList">The tour list</LocalizedText></h1>
        <p className="page-intro"><LocalizedText id="findCity">Find your city, choose your spot, and make a night of it.</LocalizedText></p>
        {error ? <div className="empty-state"><h3><LocalizedText id="eventUnavailable">Events are temporarily unavailable.</LocalizedText></h3><p>{error.message}</p></div> : null}
        {!error && events?.length === 0 ? <div className="empty-state"><h3><LocalizedText id="noDates">No dates announced just yet</LocalizedText>.</h3><p><LocalizedText id="comeBackTour">Come back soon for tour news.</LocalizedText></p></div> : null}
        <div className="event-list">
          {events?.map((event) => (
            <article className="event-card" key={event.id}>
              <div className="date-block"><strong>{new Date(event.starts_at).toLocaleDateString("en-US", { day: "2-digit", timeZone: "UTC" })}</strong><span>{new Date(event.starts_at).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase()}</span></div>
              <div className="event-card-info">
                <span>{event.city}{event.country ? `, ${event.country}` : ""}</span>
                <h2>{event.title}</h2>
                <p>{event.venue} · {new Date(event.starts_at).toLocaleString("en-US", { hour: "numeric", minute: "2-digit", timeZoneName: "short" })}</p>
                {event.description && <p>{event.description}</p>}
              </div>
              <div className="event-card-action">
                <span>{event.ticket_types?.length ?? 0} <LocalizedText id="ticketCategories">ticket categories</LocalizedText></span>
                <Link className="button button-lime" href={`/events/${event.id}`}><LocalizedText id="eventDetails">Event details</LocalizedText> <span aria-hidden="true">↗</span></Link>
              </div>
            </article>
          ))}
        </div>
      </main>
      <footer className="site-footer"><Link className="wordmark" href="/">yung <span>kai</span></Link><span className="footer-copy"><LocalizedText id="footerMade">MADE WITH FEELING. © 2026 YUNG KAI.</LocalizedText></span><div className="footer-links"><Link href="/privacy">Privacy &amp; security</Link></div></footer>
    </>
  );
}
