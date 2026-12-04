"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";

type TicketDraft = {
  id?: string;
  name: string;
  price: number;
  currency: string;
  capacity: number;
  available?: number;
};

type EventDraft = {
  id?: string;
  title: string;
  description: string;
  venue: string;
  city: string;
  country: string;
  startsAt: string;
  published: boolean;
  ticketTypes: TicketDraft[];
};

type ManagedEvent = Omit<EventDraft, "startsAt" | "ticketTypes"> & {
  starts_at: string;
  ticket_types: (TicketDraft & { available: number })[];
};

const emptyDraft: EventDraft = {
  title: "",
  description: "",
  venue: "",
  city: "",
  country: "",
  startsAt: "",
  published: false,
  ticketTypes: [],
};

async function responseJson(response: Response) {
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Event request failed.");
  return result;
}

function localDateTime(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function AdminEvents() {
  const [events, setEvents] = useState<ManagedEvent[]>([]);
  const [draft, setDraft] = useState<EventDraft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({
    status: "idle",
    message: "",
    sequence: 0,
  });

  function showFeedback(status: ActionStatus, message: string) {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }

  const loadEvents = useCallback(async () => {
    const result = await responseJson(await fetch("/api/admin/events"));
    setEvents(result.events);
  }, []);

  useEffect(() => {
    loadEvents().catch((error: unknown) =>
      showFeedback("error", error instanceof Error ? error.message : "Could not load events."),
    );
  }, [loadEvents]);

  function editEvent(event: ManagedEvent) {
    setDraft({
      id: event.id,
      title: event.title,
      description: event.description,
      venue: event.venue,
      city: event.city,
      country: event.country,
      startsAt: localDateTime(event.starts_at),
      published: event.published,
      ticketTypes: event.ticket_types.map((ticket) => ({ ...ticket })),
    });
    document.getElementById("admin-event-editor")?.scrollIntoView({ behavior: "smooth" });
  }

  function addTicketType() {
    setDraft((current) => ({
      ...current,
      ticketTypes: [...current.ticketTypes, { name: "", price: 0, currency: "USD", capacity: 0 }],
    }));
  }

  function updateTicket(index: number, patch: Partial<TicketDraft>) {
    setDraft((current) => ({
      ...current,
      ticketTypes: current.ticketTypes.map((ticket, ticketIndex) =>
        ticketIndex === index ? { ...ticket, ...patch } : ticket,
      ),
    }));
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    showFeedback("loading", draft.id ? "Updating event and ticket categories…" : "Creating event and ticket categories…");
    try {
      const response = await fetch("/api/admin/events", {
        method: draft.id ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...draft,
          startsAt: new Date(draft.startsAt).toISOString(),
          ticketTypes: draft.ticketTypes.map(({ id, name, price, currency, capacity }) => ({
            ...(id ? { id } : {}),
            name,
            price: Number(price),
            currency,
            capacity: Number(capacity),
          })),
        }),
      });
      await responseJson(response);
      showFeedback("success", draft.id ? "Event and ticket categories updated." : "Event created.");
      setDraft(emptyDraft);
      await loadEvents();
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not save event.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteEvent(event: ManagedEvent) {
    if (!window.confirm(`Permanently delete "${event.title}"? Events with payment or ticket history cannot be deleted.`)) return;
    setBusy(true);
    showFeedback("loading", `Deleting ${event.title}…`);
    try {
      await responseJson(await fetch("/api/admin/events", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: event.id }),
      }));
      showFeedback("success", `${event.title} deleted.`);
      if (draft.id === event.id) setDraft(emptyDraft);
      await loadEvents();
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not delete event.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="dashboard-section">
      <div className="section-heading">
        <div><div className="eyebrow muted">EVENT MANAGEMENT</div><h2>Manage <em>the tour.</em></h2></div>
        <span className="admin-count">{events.length} events</span>
      </div>
      <p className="payment-instructions">Update event details and ticket categories. Categories with payment history cannot be removed, and capacity cannot be reduced below reservations or sales.</p>
      <ActionFeedback
        status={feedback.status}
        message={feedback.message}
        sequence={feedback.sequence}
        onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))}
      />
      <div className="admin-event-list">
        {events.map((event) => (
          <article className="admin-event-row" key={event.id}>
            <div>
              <span className={`admin-user-status${event.published ? "" : " is-disabled"}`}>{event.published ? "Published" : "Draft"}</span>
              <h3>{event.title}</h3>
              <p>{event.city}{event.country ? `, ${event.country}` : ""} · {new Date(event.starts_at).toLocaleString()}</p>
              <small>{event.ticket_types.length} ticket categories</small>
            </div>
            <div className="admin-user-actions">
              <button className="ticket-button" type="button" disabled={busy} onClick={() => editEvent(event)}>Edit</button>
              <button className="ticket-button" type="button" disabled={busy} onClick={() => void deleteEvent(event)}>Delete</button>
            </div>
          </article>
        ))}
        {events.length === 0 && <div className="empty-state"><h3>No events yet.</h3></div>}
      </div>

      <form id="admin-event-editor" className="admin-event-form admin-event-editor" onSubmit={saveEvent}>
        <h3>{draft.id ? "Edit event" : "Create an event"}</h3>
        <label>Event title<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} required maxLength={160} /></label>
        <label>Venue<input value={draft.venue} onChange={(event) => setDraft({ ...draft, venue: event.target.value })} required maxLength={200} /></label>
        <label>City<input value={draft.city} onChange={(event) => setDraft({ ...draft, city: event.target.value })} required maxLength={100} /></label>
        <label>Country<input value={draft.country} onChange={(event) => setDraft({ ...draft, country: event.target.value })} maxLength={100} /></label>
        <label>Date &amp; time<input type="datetime-local" value={draft.startsAt} onChange={(event) => setDraft({ ...draft, startsAt: event.target.value })} required /></label>
        <label>Description<textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} rows={3} maxLength={5000} /></label>
        <label className="checkbox-label"><input type="checkbox" checked={draft.published} onChange={(event) => setDraft({ ...draft, published: event.target.checked })} /> Publish event</label>
        <div className="admin-ticket-editor">
          <div className="section-heading"><h4>Ticket categories</h4><button className="ticket-button" type="button" onClick={addTicketType}>Add category</button></div>
          {draft.ticketTypes.map((ticket, index) => (
            <fieldset className="wallet-editor" key={ticket.id ?? `new-${index}`}>
              <legend>{ticket.name || `Category ${index + 1}`}{typeof ticket.available === "number" ? ` · ${ticket.available} available` : ""}</legend>
              <label>Category name<input value={ticket.name} onChange={(event) => updateTicket(index, { name: event.target.value })} required maxLength={80} /></label>
              <label>Price<input type="number" min="0" step="0.01" value={ticket.price} onChange={(event) => updateTicket(index, { price: Number(event.target.value) })} required /></label>
              <label>Capacity<input type="number" min={ticket.id ? ticket.capacity - (ticket.available ?? ticket.capacity) : 0} value={ticket.capacity} onChange={(event) => updateTicket(index, { capacity: Number(event.target.value) })} required /></label>
              <label>Currency<input value={ticket.currency} onChange={(event) => updateTicket(index, { currency: event.target.value.toUpperCase() })} pattern="[A-Z]{3}" required /></label>
              <button className="ticket-button" type="button" onClick={() => setDraft((current) => ({ ...current, ticketTypes: current.ticketTypes.filter((_, ticketIndex) => ticketIndex !== index) }))}>Remove category</button>
            </fieldset>
          ))}
        </div>
        <div className="admin-user-actions">
          <button className="button button-lime" type="submit" disabled={busy}>{busy ? "Saving…" : draft.id ? "Save event" : "Create event"} <span aria-hidden="true">↗</span></button>
          {draft.id && <button className="ticket-button" type="button" disabled={busy} onClick={() => setDraft(emptyDraft)}>Cancel edit</button>}
        </div>
      </form>
    </section>
  );
}
