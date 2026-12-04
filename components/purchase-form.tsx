"use client";

import { FormEvent, useState } from "react";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";
import { useLanguage } from "@/components/language-provider";

type Wallet = {
  method: string;
  address: string;
  instructions: string;
};

type PurchaseFormProps = {
  kind: "ticket" | "membership";
  itemId: string;
  price: number;
  currency: string;
  wallets: Wallet[];
  maxQuantity?: number;
};

const methods = [
  ["gift_card", "Gift card"],
  ["btc", "Bitcoin (BTC)"],
  ["eth", "Ethereum (ETH)"],
  ["usdt_bep20", "USDT · BEP20"],
  ["usdt_trc20", "USDT · TRC20"],
];

export function PurchaseForm({
  kind,
  itemId,
  price,
  currency,
  wallets,
  maxQuantity = 1,
}: PurchaseFormProps) {
  const { text } = useLanguage();
  const [method, setMethod] = useState("gift_card");
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({
    status: "idle",
    message: "",
    sequence: 0,
  });
  const selectedWallet = wallets.find((wallet) => wallet.method === method);

  function showFeedback(status: ActionStatus, message: string) {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    showFeedback("loading", text("submitting", "Submitting…"));
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("kind", kind);
    formData.set("itemId", itemId);
    formData.set("method", price === 0 ? "gift_card" : method);

    try {
      const response = await fetch("/api/payments", { method: "POST", body: formData });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to submit payment.");
      showFeedback(
        "success",
        result.status === "approved"
          ? kind === "membership"
            ? text("freeMembershipSuccess", "Your free membership is active. Find your card in your dashboard.")
            : text("freeTicketSuccess", "Your free ticket is ready. Find it in your dashboard.")
          : `${text("paymentSubmitted", "Payment submitted for admin review.")} ${text("reference", "Reference")}: ${result.paymentId}`,
      );
      form.reset();
      setQuantity(1);
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Unable to submit payment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="purchase-form" onSubmit={submit}>
      <label htmlFor={`${kind}-${itemId}-quantity`}>{text("quantity", "Quantity")}</label>
      {kind === "ticket" ? (
        <input id={`${kind}-${itemId}-quantity`} name="quantity" type="number" min="1" max={maxQuantity} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} required />
      ) : (
        <input type="hidden" name="quantity" value="1" />
      )}
      {price > 0 && <>
        <label htmlFor={`${kind}-${itemId}-method`}>{text("paymentOption", "Payment option")}</label>
        <select id={`${kind}-${itemId}-method`} value={method} onChange={(event) => setMethod(event.target.value)}>
          {methods.map(([value, label]) => <option value={value} key={value}>{value === "gift_card" ? text("giftCard", label) : label}</option>)}
        </select>
      </>}
      {price === 0 ? <input type="hidden" name="method" value="gift_card" /> : method === "gift_card" ? (
        <>
          <label htmlFor={`${kind}-${itemId}-proof`}>{text("giftCardPhoto", "Gift card photo (JPEG, PNG or WebP; max 5 MB)")}</label>
          <input id={`${kind}-${itemId}-proof`} name="proof" type="file" accept="image/jpeg,image/png,image/webp" />
          <p className="payment-instructions">{text("giftCardInstructions", "Upload a clear photo of the gift card. The management team will review it before issuing anything.")}</p>
        </>
      ) : (
        <>
          <label htmlFor={`${kind}-${itemId}-reference`}>{text("transactionReference", "Transaction hash / reference")}</label>
          <input id={`${kind}-${itemId}-reference`} name="reference" type="text" autoComplete="off" maxLength={200} required={price > 0} />
          <div className="wallet-box">
            <strong>{text("sendToWallet", "Send")} {currency} {(price * (kind === "ticket" ? quantity : 1)).toFixed(2)} {text("toWallet", "to the")} {methods.find(([value]) => value === method)?.[1]} {text("wallet", "wallet")}</strong>
            <code>{selectedWallet?.address || text("walletUnpublished", "Wallet address not published yet")}</code>
            {selectedWallet?.instructions && <span>{selectedWallet.instructions}</span>}
            {!selectedWallet?.address && <span>{text("walletUnavailable", "Choose gift card or contact management; no crypto payment can be made until a wallet is published.")}</span>}
          </div>
        </>
      )}
      <button className="button button-lime" type="submit" disabled={busy}>
        {busy ? text("submitting", "Submitting…") : price === 0 ? text("activateFreeMembership", "Activate free membership") : text("submitForReview", "Submit for review")} <span aria-hidden="true">↗</span>
      </button>
      <ActionFeedback
        status={feedback.status}
        message={feedback.message}
        sequence={feedback.sequence}
        onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))}
      />
      <p className="payment-instructions">{price > 0 ? text("paymentPendingInstructions", "Your order remains pending until an administrator manually reviews and approves the payment. Tickets or memberships are not issued before approval.") : text("freeMembershipInstructions", "This free membership activates immediately. No payment is collected.")}</p>
    </form>
  );
}
