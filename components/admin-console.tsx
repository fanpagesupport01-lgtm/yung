"use client";

import { FormEvent, KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";
import { AdminEvents } from "@/components/admin-events";
import { AdminUsers } from "@/components/admin-users";
import { AdminDrops } from "@/components/admin-drops";
import { AdminMerch } from "@/components/admin-merch";
import { AdminSiteSettings } from "@/components/admin-site-settings";

type MaybeRelation<T> = T | T[] | null;
type MerchOrderDetails = {
  recipient_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  selected_size: string | null;
  merch_variants: MaybeRelation<{
    label: string;
    merch_products: MaybeRelation<{ name: string }>;
  }>;
};

function firstRelation<T>(value: MaybeRelation<T>): T | null {
  return Array.isArray(value) ? value[0] ?? null : value;
}

type Payment = {
  id: string;
  kind: string;
  method: string;
  amount: number;
  currency: string;
  quantity: number;
  payment_reference: string | null;
  proof_url: string | null;
  created_at: string;
  profiles: { full_name: string } | null;
  ticket_types: { name: string; events: { title: string; city: string } | null } | null;
  membership_plans: { name: string } | null;
  merch_orders: MaybeRelation<MerchOrderDetails>;
};

type Wallet = { method: string; address: string; instructions: string };
type MembershipPlan = {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  duration_days: number;
  benefits: string[];
  active: boolean;
};
type PaymentHistoryItem = Payment & {
  user_id: string;
  status: "pending" | "approved" | "rejected";
  review_note: string | null;
  reviewed_at: string | null;
};

const adminTabs = [
  { id: "payments", label: "Payments" },
  { id: "users", label: "Users" },
  { id: "memberships", label: "Memberships" },
  { id: "check-in", label: "Check-in" },
  { id: "drops", label: "Afterglow Drops" },
  { id: "events", label: "Events" },
  { id: "merch", label: "Merch" },
  { id: "settings", label: "Settings" },
] as const;

type AdminTab = (typeof adminTabs)[number]["id"];

export function AdminConsole({ currentAdminId }: { currentAdminId: string }) {
  const [activeTab, setActiveTab] = useState<AdminTab>("payments");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [membershipPlans, setMembershipPlans] = useState<MembershipPlan[]>([]);
  const [editingPlan, setEditingPlan] = useState<MembershipPlan | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistoryItem[]>([]);
  const [historyStatus, setHistoryStatus] = useState("all");
  const [historyPage, setHistoryPage] = useState(0);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyError, setHistoryError] = useState("");
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [ticketCode, setTicketCode] = useState("");
  const [memberNumber, setMemberNumber] = useState("");
  const [verification, setVerification] = useState("");
  const [busy, setBusy] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({
    status: "idle",
    message: "",
    sequence: 0,
  });

  const showFeedback = useCallback((status: ActionStatus, message: string) => {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }, []);

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % adminTabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + adminTabs.length) % adminTabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = adminTabs.length - 1;
    else return;

    event.preventDefault();
    const nextTab = adminTabs[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
  }

  const loadPayments = useCallback(async () => {
    const response = await fetch("/api/admin/payments");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Failed to load payment queue.");
    setPayments(result.payments);
  }, []);

  const loadMembershipPlans = useCallback(async () => {
    const response = await fetch("/api/admin/membership-plans");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Failed to load membership plans.");
    setMembershipPlans(result.plans);
  }, []);

  const loadPaymentHistory = useCallback(async (page = historyPage, status = historyStatus) => {
    const response = await fetch(`/api/admin/payments?history=true&page=${page}&status=${status}`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Failed to load payment history.");
    setPaymentHistory(result.payments);
    setHistoryTotal(result.total);
    setHistoryPage(result.page);
    setHistoryError("");
  }, [historyPage, historyStatus]);

  useEffect(() => {
    loadPayments().catch((error: unknown) =>
      showFeedback("error", error instanceof Error ? error.message : "Failed to load payment queue."),
    );
    loadPaymentHistory().catch((error: unknown) =>
      setHistoryError(error instanceof Error ? error.message : "Failed to load payment history."),
    );
    loadMembershipPlans().catch((error: unknown) =>
      showFeedback("error", error instanceof Error ? error.message : "Failed to load membership plans."),
    );
    const supabase = createSupabaseBrowserClient();
    const paymentChannel = supabase
      .channel("admin-payment-requests")
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, (payload) => {
        loadPayments().catch((error: unknown) =>
          showFeedback("error", error instanceof Error ? error.message : "Failed to refresh payment queue."),
        );
        loadPaymentHistory().catch((error: unknown) =>
          setHistoryError(error instanceof Error ? error.message : "Failed to refresh payment history."),
        );
        if (payload.eventType === "INSERT" && payload.new.status === "pending") {
          showFeedback("success", "A new payment request just arrived.");
        }
      })
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });
    const refreshTimer = window.setInterval(() => {
      loadPayments().catch((error: unknown) =>
        showFeedback("error", error instanceof Error ? error.message : "Failed to refresh payment queue."),
      );
      loadPaymentHistory().catch((error: unknown) =>
        setHistoryError(error instanceof Error ? error.message : "Failed to refresh payment history."),
      );
    }, 15_000);
    fetch("/api/admin/wallets")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Failed to load wallets.");
        setWallets(result.wallets);
      })
      .catch((error: unknown) => showFeedback("error", error instanceof Error ? error.message : "Failed to load wallets."));
    return () => {
      window.clearInterval(refreshTimer);
      void supabase.removeChannel(paymentChannel);
    };
  }, [loadMembershipPlans, loadPaymentHistory, loadPayments, showFeedback]);

  async function refreshPaymentQueue() {
    showFeedback("loading", "Refreshing payment requests…");
    try {
      await loadPayments();
      showFeedback("success", "Payment request queue is up to date.");
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Failed to load payment queue.");
    }
  }

  async function review(paymentId: string, decision: "approved" | "rejected") {
    setBusy(true);
    showFeedback("loading", decision === "approved" ? "Approving payment request…" : "Rejecting payment request…");
    try {
      const response = await fetch(`/api/admin/payments/${paymentId}/review`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Review failed.");
      showFeedback("success", `Payment ${result.result.status}. ${result.result.ticket_ids?.length ? `${result.result.ticket_ids.length} ticket(s) issued.` : result.result.membership_id ? "Membership issued." : ""}`);
      await Promise.all([loadPayments(), loadPaymentHistory()]);
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Review failed.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    showFeedback("loading", "Checking ticket…");
    try {
      const response = await fetch("/api/tickets/redeem", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ticketCode }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Ticket verification failed.");
      showFeedback("success", `Valid ticket · ${result.result.event}. This ticket is now marked as redeemed.`);
      setTicketCode("");
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Ticket verification failed.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyMembership(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setVerification("");
    showFeedback("loading", "Checking membership…");
    try {
      const response = await fetch("/api/memberships/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ memberNumber }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Membership verification failed.");
      const card = result.membership;
      setVerification(`${card.valid ? "ACTIVE" : "EXPIRED"} · ${card.name} · ${card.plan} · Expires ${new Date(card.expires_at).toLocaleDateString()}`);
      showFeedback("success", `${card.valid ? "Active" : "Expired"} membership verified for ${card.name}.`);
    } catch (error) {
      setVerification(error instanceof Error ? error.message : "Membership verification failed.");
      showFeedback("error", error instanceof Error ? error.message : "Membership verification failed.");
    } finally {
      setBusy(false);
    }
  }

  async function saveWallets(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    showFeedback("loading", "Saving payment wallet settings…");
    const formData = new FormData(event.currentTarget);
    const settings = wallets.map((wallet) => ({
      method: wallet.method,
      address: String(formData.get(`${wallet.method}-address`) || ""),
      instructions: String(formData.get(`${wallet.method}-instructions`) || ""),
    }));
    try {
      const response = await fetch("/api/admin/wallets", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallets: settings }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save wallets.");
      showFeedback("success", "Payment wallet settings saved.");
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not save wallets.");
    } finally {
      setBusy(false);
    }
  }

  async function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    showFeedback("loading", "Saving membership plan…");
    const form = event.currentTarget;
    const formData = new FormData(form);
    const plan = {
      name: String(formData.get("planName") || ""),
      description: String(formData.get("planDescription") || ""),
      price: Number(formData.get("planPrice")),
      currency: String(formData.get("planCurrency") || "USD"),
      durationDays: Number(formData.get("durationDays")),
      benefits: String(formData.get("planBenefits") || "").split("\n").map((benefit) => benefit.trim()).filter(Boolean),
      active: formData.get("planActive") === "on",
    };
    try {
      const response = await fetch("/api/admin/membership-plans", {
        method: editingPlan ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(editingPlan ? { ...plan, id: editingPlan.id } : plan),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save membership plan.");
      form.reset();
      setEditingPlan(null);
      await loadMembershipPlans();
      showFeedback("success", `${result.plan.name} membership plan ${editingPlan ? "updated" : "saved"}.`);
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not save membership plan.");
    } finally {
      setBusy(false);
    }
  }

  async function deletePlan(plan: MembershipPlan) {
    if (!window.confirm(`Delete the ${plan.name} plan? Plans linked to past payments or memberships cannot be deleted.`)) return;
    setBusy(true);
    showFeedback("loading", `Deleting ${plan.name} membership plan…`);
    try {
      const response = await fetch("/api/admin/membership-plans", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: plan.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete membership plan.");
      await loadMembershipPlans();
      showFeedback("success", `${plan.name} membership plan deleted.`);
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not delete membership plan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-console">
      <ActionFeedback
        status={feedback.status}
        message={feedback.message}
        sequence={feedback.sequence}
        onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))}
      />
      <div className="admin-tab-list" role="tablist" aria-label="Admin dashboard sections">
        {adminTabs.map((tab, index) => (
          <button
            key={tab.id}
            ref={(element) => { tabRefs.current[index] = element; }}
            className={`admin-tab${activeTab === tab.id ? " is-active" : ""}`}
            id={`admin-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`admin-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div id="admin-panel-payments" className="admin-tab-panel" role="tabpanel" aria-labelledby="admin-tab-payments" hidden={activeTab !== "payments"} tabIndex={0}>
      <section className="dashboard-section">
        <div className="section-heading"><div><div className="eyebrow muted">MANUAL PAYMENT REVIEW</div><h2>Pending <em>payments.</em></h2></div><div className="admin-live-tools"><span className={`admin-live-indicator${realtimeConnected ? " is-live" : ""}`}>{realtimeConnected ? "Live updates on" : "Connecting · auto-refresh on"}</span><button className="ticket-button" type="button" disabled={busy} onClick={() => void refreshPaymentQueue()}>Refresh queue</button></div></div>
        {payments.length === 0 && <div className="empty-state"><h3>The review queue is clear.</h3></div>}
        {payments.map((payment) => {
          const merchOrder = firstRelation(payment.merch_orders);
          const merchVariant = firstRelation(merchOrder?.merch_variants ?? null);
          const merchProduct = firstRelation(merchVariant?.merch_products ?? null);
          return (
            <article className="admin-payment" key={payment.id}>
              <div>
                <div className="eyebrow muted">{payment.kind.toUpperCase()} · {payment.method.replaceAll("_", " ").toUpperCase()}</div>
                <h3>{payment.profiles?.full_name || "Fan"} · {payment.currency} {Number(payment.amount).toFixed(2)}</h3>
                <p>{payment.ticket_types ? `${payment.ticket_types.events?.title ?? "Event"} · ${payment.ticket_types.name} × ${payment.quantity}` : merchOrder ? `${merchProduct?.name ?? "Merch"} · ${merchOrder.selected_size || merchVariant?.label || "Variant"} × ${payment.quantity}` : payment.membership_plans?.name}</p>
                {merchOrder && <small>Contact: {merchOrder.recipient_name || "Legacy order"} · {merchOrder.contact_email || "No email recorded"} · {merchOrder.contact_phone || "No phone recorded"}</small>}
                <small>{new Date(payment.created_at).toLocaleString()} · Ref: {payment.payment_reference || "Gift card photo submitted"}</small>
              </div>
              <div className="admin-payment-actions">
                {payment.proof_url && <a className="underlined-link" href={payment.proof_url} target="_blank" rel="noreferrer">View evidence ↗</a>}
                <button className="button button-lime" type="button" disabled={busy} onClick={() => review(payment.id, "approved")}>Approve</button>
                <button className="ticket-button" type="button" disabled={busy} onClick={() => review(payment.id, "rejected")}>Reject</button>
              </div>
            </article>
          );
        })}
      </section>
      <section className="dashboard-section">
        <div className="section-heading">
          <div><div className="eyebrow muted">ALL USER TRANSACTIONS</div><h2>Payment <em>history.</em></h2></div>
          <div className="admin-history-controls">
            <label htmlFor="payment-history-status">Status</label>
            <select
              id="payment-history-status"
              value={historyStatus}
              onChange={(event) => {
                const nextStatus = event.target.value;
                setHistoryStatus(nextStatus);
                setHistoryPage(0);
                loadPaymentHistory(0, nextStatus).catch((error: unknown) =>
                  setHistoryError(error instanceof Error ? error.message : "Failed to load payment history."),
                );
              }}
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Declined</option>
            </select>
            <button
              className="ticket-button"
              type="button"
              disabled={busy}
              onClick={() => loadPaymentHistory().catch((error: unknown) =>
                setHistoryError(error instanceof Error ? error.message : "Failed to load payment history."),
              )}
            >
              Refresh history
            </button>
          </div>
        </div>
        {historyError && <p className="inline-error">{historyError}</p>}
        {!historyError && paymentHistory.length === 0 && (
          <div className="empty-state"><h3>No transactions match this filter.</h3></div>
        )}
        <div className="admin-payment-history">
          {paymentHistory.map((payment) => {
            const merchOrder = firstRelation(payment.merch_orders);
            const merchVariant = firstRelation(merchOrder?.merch_variants ?? null);
            const merchProduct = firstRelation(merchVariant?.merch_products ?? null);
            const item = payment.ticket_types
              ? `${payment.ticket_types.events?.title ?? "Event"} · ${payment.ticket_types.name} × ${payment.quantity}`
              : merchOrder
                ? `${merchProduct?.name ?? "Merch"} · ${merchVariant?.label ?? "Variant"} × ${payment.quantity}`
                : payment.membership_plans?.name ?? "Membership";
            return (
              <article className="admin-history-row" key={payment.id}>
                <div className="admin-history-user">
                  <strong>{payment.profiles?.full_name || "Fan"}</strong>
                  <small>{payment.user_id}</small>
                </div>
                <div className="admin-history-detail">
                  <span>{payment.kind.toUpperCase()} · {payment.method.replaceAll("_", " ").toUpperCase()}</span>
                  <strong>{item}</strong>
                  <small>{new Date(payment.created_at).toLocaleString()} · Ref: {payment.payment_reference || "Gift card photo submitted"}</small>
                  {payment.review_note && <small className="admin-history-note">Review note: {payment.review_note}</small>}
                  {payment.reviewed_at && <small>Reviewed {new Date(payment.reviewed_at).toLocaleString()}</small>}
                  {merchOrder && <small>Fulfillment contact: {merchOrder.recipient_name || "Legacy order"} · {merchOrder.contact_email || "No email recorded"} · {merchOrder.contact_phone || "No phone recorded"}</small>}
                </div>
                <strong className="admin-history-amount">{payment.currency} {Number(payment.amount).toFixed(2)}</strong>
                <span className={`status-pill status-${payment.status}`}>
                  {payment.status === "rejected" ? "Declined" : payment.status}
                </span>
              </article>
            );
          })}
        </div>
        {historyTotal > 25 && (
          <div className="admin-history-pagination">
            <span>{historyTotal} transactions · page {historyPage + 1} of {Math.ceil(historyTotal / 25)}</span>
            <div>
              <button
                className="ticket-button"
                type="button"
                disabled={historyPage === 0}
                onClick={() => loadPaymentHistory(historyPage - 1).catch((error: unknown) =>
                  setHistoryError(error instanceof Error ? error.message : "Failed to load payment history."),
                )}
              >
                Previous
              </button>
              <button
                className="ticket-button"
                type="button"
                disabled={(historyPage + 1) * 25 >= historyTotal}
                onClick={() => loadPaymentHistory(historyPage + 1).catch((error: unknown) =>
                  setHistoryError(error instanceof Error ? error.message : "Failed to load payment history."),
                )}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
      </div>
      <div id="admin-panel-users" className="admin-tab-panel" role="tabpanel" aria-labelledby="admin-tab-users" hidden={activeTab !== "users"} tabIndex={0}>
        <AdminUsers currentAdminId={currentAdminId} />
      </div>
      <div id="admin-panel-memberships" className="admin-tab-panel" role="tabpanel" aria-labelledby="admin-tab-memberships" hidden={activeTab !== "memberships"} tabIndex={0}>
      <section className="dashboard-section">
        <div className="section-heading"><div><div className="eyebrow muted">MEMBER SERVICES</div><h2>Verify a <em>member.</em></h2></div></div>
        <form className="inline-form" onSubmit={verifyMembership}>
          <label htmlFor="member-number">Scan membership QR or enter number</label>
          <input id="member-number" value={memberNumber} onChange={(event) => setMemberNumber(event.target.value)} placeholder="YK-..." required />
          <button className="button button-lime" type="submit" disabled={busy}>Validate membership <span aria-hidden="true">↗</span></button>
        </form>
        {verification && <p className="form-feedback" role="status">{verification}</p>}
      </section>
      <section className="dashboard-section">
        <div className="section-heading"><div><div className="eyebrow muted">MEMBERSHIP CATALOG</div><h2>Manage <em>plans.</em></h2></div></div>
        <div className="admin-plan-list">
          {membershipPlans.map((plan) => (
            <article className="admin-plan-row" key={plan.id}>
              <div>
                <span className={`admin-user-status${plan.active ? "" : " is-disabled"}`}>{plan.active ? "Active" : "Inactive"}</span>
                <h3>{plan.name} · {plan.currency} {Number(plan.price).toFixed(2)}</h3>
                <p>{plan.description || "No description"} · {plan.duration_days} days</p>
                <small>{plan.benefits.join(" · ") || "No benefits listed"}</small>
              </div>
              <div className="admin-user-actions">
                <button className="ticket-button" type="button" disabled={busy} onClick={() => {
                  setEditingPlan(plan);
                  document.getElementById("admin-membership-plan-editor")?.scrollIntoView({ behavior: "smooth" });
                }}>Edit</button>
                <button className="ticket-button" type="button" disabled={busy} onClick={() => void deletePlan(plan)}>Delete</button>
              </div>
            </article>
          ))}
          {membershipPlans.length === 0 && <div className="empty-state"><h3>No membership plans yet.</h3></div>}
        </div>
        <form id="admin-membership-plan-editor" className="admin-event-form admin-plan-editor" onSubmit={savePlan}>
          <h3>{editingPlan ? `Edit ${editingPlan.name}` : "Add a plan"}</h3>
          <label>Plan name<input key={`name-${editingPlan?.id ?? "new"}`} name="planName" defaultValue={editingPlan?.name ?? ""} required maxLength={80} /></label>
          <label>Description<input key={`description-${editingPlan?.id ?? "new"}`} name="planDescription" defaultValue={editingPlan?.description ?? ""} maxLength={1000} /></label>
          <label>Price<input key={`price-${editingPlan?.id ?? "new"}`} name="planPrice" type="number" min="0" step="0.01" defaultValue={editingPlan?.price ?? ""} required /></label>
          <label>Currency<input key={`currency-${editingPlan?.id ?? "new"}`} name="planCurrency" defaultValue={editingPlan?.currency ?? "USD"} pattern="[A-Z]{3}" required /></label>
          <label>Duration (days)<input key={`duration-${editingPlan?.id ?? "new"}`} name="durationDays" type="number" min="1" max="3650" defaultValue={editingPlan?.duration_days ?? 365} required /></label>
          <label>Benefits (one per line)<textarea key={`benefits-${editingPlan?.id ?? "new"}`} name="planBenefits" rows={4} defaultValue={editingPlan?.benefits.join("\n") ?? ""} /></label>
          <label className="checkbox-label"><input key={`active-${editingPlan?.id ?? "new"}`} name="planActive" type="checkbox" defaultChecked={editingPlan?.active ?? true} /> Active</label>
          <div className="admin-user-actions">
            <button className="button button-lime" type="submit" disabled={busy}>{editingPlan ? "Update membership plan" : "Save membership plan"} <span aria-hidden="true">↗</span></button>
            {editingPlan && <button className="ticket-button" type="button" disabled={busy} onClick={() => setEditingPlan(null)}>Cancel edit</button>}
          </div>
        </form>
      </section>
      </div>
      <div id="admin-panel-check-in" className="admin-tab-panel" role="tabpanel" aria-labelledby="admin-tab-check-in" hidden={activeTab !== "check-in"} tabIndex={0}>
        <section className="dashboard-section">
          <div className="section-heading"><div><div className="eyebrow muted">ENTRY MANAGEMENT</div><h2>Verify a <em>ticket.</em></h2></div></div>
          <form className="inline-form" onSubmit={verifyTicket}>
            <label htmlFor="ticket-code">Scan QR or enter ticket code</label>
            <input id="ticket-code" value={ticketCode} onChange={(event) => setTicketCode(event.target.value)} placeholder="Ticket UUID" required />
            <button className="button button-lime" type="submit" disabled={busy}>Validate & redeem <span aria-hidden="true">↗</span></button>
          </form>
        </section>
      </div>
      <div id="admin-panel-drops" className="admin-tab-panel" role="tabpanel" aria-labelledby="admin-tab-drops" hidden={activeTab !== "drops"} tabIndex={0}>
        <AdminDrops />
      </div>
      <div id="admin-panel-events" className="admin-tab-panel" role="tabpanel" aria-labelledby="admin-tab-events" hidden={activeTab !== "events"} tabIndex={0}>
        <AdminEvents />
      </div>
      <div id="admin-panel-merch" className="admin-tab-panel" role="tabpanel" aria-labelledby="admin-tab-merch" hidden={activeTab !== "merch"} tabIndex={0}>
        <AdminMerch />
      </div>
      <div id="admin-panel-settings" className="admin-tab-panel" role="tabpanel" aria-labelledby="admin-tab-settings" hidden={activeTab !== "settings"} tabIndex={0}>
        <AdminSiteSettings />
        <section className="dashboard-section">
          <div className="section-heading"><div><div className="eyebrow muted">PAYMENT DESTINATIONS</div><h2>Publish <em>wallets.</em></h2></div></div>
          <p className="payment-instructions">Wallet addresses are public. Verify each address carefully before saving; the platform does not custody or verify on-chain transfers.</p>
          <form className="admin-event-form" onSubmit={saveWallets}>
            {wallets.map((wallet) => (
              <fieldset className="wallet-editor" key={wallet.method}>
                <legend>{wallet.method.replaceAll("_", " ").toUpperCase()}</legend>
                <label>Wallet address<input name={`${wallet.method}-address`} defaultValue={wallet.address} maxLength={250} /></label>
                <label>Payment instructions<input name={`${wallet.method}-instructions`} defaultValue={wallet.instructions} maxLength={1000} /></label>
              </fieldset>
            ))}
            <button className="button button-lime" type="submit" disabled={busy}>Save payment wallets <span aria-hidden="true">↗</span></button>
          </form>
        </section>
      </div>
    </div>
  );
}
