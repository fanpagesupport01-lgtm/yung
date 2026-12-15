import Link from "next/link";
import { LocalizedText } from "@/components/language-provider";
import { SiteHeader } from "@/components/site-header";
import { notFound } from "next/navigation";
import { PurchaseForm } from "@/components/purchase-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SiteWordmark } from "@/components/site-wordmark";

export const dynamic = "force-dynamic";

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const supabase = await createSupabaseServerClient();
  const [{ data: event }, { data: wallets }, { data: authData }] = await Promise.all([
    supabase
      .from("events")
      .select("id,title,description,venue,city,country,starts_at,ticket_types(id,name,price,currency,available)")
      .eq("id", eventId)
      .eq("published", true)
      .maybeSingle(),
    supabase.from("wallet_settings").select("method,address,instructions"),
    supabase.auth.getUser(),
  ]);
  if (!event) notFound();

  return (
    <>
      <SiteHeader isSignedIn={Boolean(authData.user)} />
      <main className="data-page">
        <Link className="underlined-link" href="/events">← <LocalizedText id="allDates">All tour dates</LocalizedText></Link>
        <div className="eyebrow"><span className="section-index">LIVE</span> <LocalizedText id="eventTourLabel">THE YUNG KAI TOUR</LocalizedText></div>
        <h1>{event.title}</h1>
        <p className="page-intro">{event.city}{event.country ? `, ${event.country}` : ""} · {event.venue} · {new Date(event.starts_at).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" })}</p>
        {event.description && <p className="page-intro">{event.description}</p>}
        {!authData.user && <div className="empty-state"><h3><LocalizedText id="signInTicketPrompt">Sign in before choosing tickets.</LocalizedText></h3><p><Link href="/login"><LocalizedText id="signIn">Sign in</LocalizedText></Link> <LocalizedText id="or">or</LocalizedText> <Link href="/signup"><LocalizedText id="createFanAccount">create a fan account</LocalizedText></Link> <LocalizedText id="submitTicketRequest">to submit a ticket request.</LocalizedText></p></div>}
        <div className="purchase-grid">
          {event.ticket_types?.map((ticket) => (
            <article className="purchase-card" key={ticket.id}>
              <div className="eyebrow muted">{ticket.available} <LocalizedText id="available">AVAILABLE</LocalizedText></div>
              <h2>{ticket.name}</h2>
              <div className="tier-price">{ticket.currency} {Number(ticket.price).toFixed(2)}<span> / <LocalizedText id="ticket">ticket</LocalizedText></span></div>
              {authData.user ? (
                ticket.available > 0 ? <PurchaseForm kind="ticket" itemId={ticket.id} price={Number(ticket.price)} currency={ticket.currency} maxQuantity={Math.min(10, ticket.available)} wallets={wallets ?? []} /> : <p className="payment-instructions"><LocalizedText id="categorySoldOut">This category is sold out.</LocalizedText></p>
              ) : null}
            </article>
          ))}
        </div>
      </main>
      <footer className="site-footer"><Link className="wordmark" href="/"><SiteWordmark /></Link><span className="footer-copy"><LocalizedText id="ticketApprovalNotice">Ticket issuance requires admin approval of payment.</LocalizedText></span><div className="footer-links"><Link href="/privacy"><LocalizedText id="privacyLink">Privacy &amp; security</LocalizedText></Link></div></footer>
    </>
  );
}
