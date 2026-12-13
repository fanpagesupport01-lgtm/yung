"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";
import { useLanguage } from "@/components/language-provider";

type Wallet = {
  method: string;
  address: string;
  instructions: string;
};

type PurchaseFormProps = {
  kind: "ticket" | "membership" | "merch";
  itemId: string;
  price: number;
  currency: string;
  wallets: Wallet[];
  maxQuantity?: number;
  contactName?: string;
  contactEmail?: string;
};

const methods = [
  ["gift_card", "Gift card"],
  ["btc", "Bitcoin (BTC)"],
  ["eth", "Ethereum (ETH)"],
  ["usdt_bep20", "USDT · BEP20"],
  ["usdt_trc20", "USDT · TRC20"],
];

type CopyState = "idle" | "copying" | "copied" | "error";

function copyTextFallback(value: string) {
  const textArea = document.createElement("textarea");
  textArea.value = value;
  textArea.setAttribute("readonly", "");
  textArea.style.position = "fixed";
  textArea.style.left = "-9999px";
  document.body.appendChild(textArea);

  let copied = false;
  try {
    textArea.select();
    copied = document.execCommand("copy");
  } finally {
    textArea.remove();
  }

  if (!copied) throw new Error("Clipboard access is unavailable.");
}

export function PurchaseForm({
  kind,
  itemId,
  price,
  currency,
  wallets,
  maxQuantity = 1,
  contactName = "",
  contactEmail = "",
}: PurchaseFormProps) {
  const { text } = useLanguage();
  const [method, setMethod] = useState("gift_card");
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const copyAttemptRef = useRef(0);
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({
    status: "idle",
    message: "",
    sequence: 0,
  });
  const selectedWallet = wallets.find((wallet) => wallet.method === method);

  useEffect(() => {
    if (copyState !== "copied" && copyState !== "error") return;
    const timer = window.setTimeout(() => setCopyState("idle"), 2200);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  function showFeedback(status: ActionStatus, message: string) {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }

  async function copyWalletAddress() {
    const address = selectedWallet?.address;
    if (!address || copyState === "copying") return;

    const attempt = ++copyAttemptRef.current;
    setCopyState("copying");
    try {
      try {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable.");
        await navigator.clipboard.writeText(address);
      } catch {
        copyTextFallback(address);
      }
      if (copyAttemptRef.current === attempt) setCopyState("copied");
    } catch {
      if (copyAttemptRef.current === attempt) setCopyState("error");
    }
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
      {kind !== "membership" ? (
        <input id={`${kind}-${itemId}-quantity`} name="quantity" type="number" min="1" max={Math.min(10, maxQuantity)} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} required />
      ) : (
        <input type="hidden" name="quantity" value="1" />
      )}
      {kind === "merch" && (
        <div className="merch-contact-fields">
          <label>
            Recipient name
            <input name="recipientName" autoComplete="name" defaultValue={contactName} required maxLength={100} />
          </label>
          <label>
            Contact email
            <input name="contactEmail" type="email" autoComplete="email" defaultValue={contactEmail} required maxLength={254} />
          </label>
          <label>
            Contact phone
            <input name="contactPhone" type="tel" autoComplete="tel" required maxLength={40} />
          </label>
        </div>
      )}
      {price > 0 && <>
        <label htmlFor={`${kind}-${itemId}-method`}>{text("paymentOption", "Payment option")}</label>
        <select id={`${kind}-${itemId}-method`} value={method} onChange={(event) => {
          copyAttemptRef.current += 1;
          setCopyState("idle");
          setMethod(event.target.value);
        }}>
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
            <strong>{text("sendToWallet", "Send")} {currency} {(price * (kind !== "membership" ? quantity : 1)).toFixed(2)} {text("toWallet", "to the")} {methods.find(([value]) => value === method)?.[1]} {text("wallet", "wallet")}</strong>
            <code>{selectedWallet?.address || text("walletUnpublished", "Wallet address not published yet")}</code>
            {selectedWallet?.address && (
              <button
                className={`wallet-copy-button wallet-copy-button-${copyState}`}
                type="button"
                onClick={() => void copyWalletAddress()}
                disabled={copyState === "copying"}
                aria-live="polite"
                aria-label={
                  copyState === "copied"
                    ? text("walletAddressCopied", "Wallet address copied")
                    : copyState === "error"
                      ? text("walletAddressCopyFailed", "Copy failed. Try again.")
                      : copyState === "copying"
                        ? text("copyingWalletAddress", "Copying wallet address")
                        : text("copyWalletAddress", "Copy wallet address")
                }
              >
                <span className="wallet-copy-icon" aria-hidden="true">
                  {copyState === "copied" ? (
                    <svg viewBox="0 0 20 20" fill="none"><path d="m4 10 4 4 8-8" /></svg>
                  ) : (
                    <svg viewBox="0 0 20 20" fill="none"><rect x="7" y="7" width="9" height="10" rx="1.5" /><path d="M13 7V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v8A1.5 1.5 0 0 0 4.5 14H7" /></svg>
                  )}
                </span>
                <span>
                  {copyState === "copied"
                    ? text("copied", "Copied!")
                    : copyState === "copying"
                      ? text("copying", "Copying…")
                      : copyState === "error"
                        ? text("copyFailed", "Copy failed — try again")
                        : text("copyAddress", "Copy address")}
                </span>
              </button>
            )}
            {selectedWallet?.instructions && <span>{selectedWallet.instructions}</span>}
            {!selectedWallet?.address && <span>{text("walletUnavailable", "Choose gift card or contact management; no crypto payment can be made until a wallet is published.")}</span>}
          </div>
        </>
      )}
      <button className="button button-lime" type="submit" disabled={busy}>
        {busy ? text("submitting", "Submitting…") : kind === "merch" ? "Submit merch order" : price === 0 ? text("activateFreeMembership", "Activate free membership") : text("submitForReview", "Submit for review")} <span aria-hidden="true">↗</span>
      </button>
      <ActionFeedback
        status={feedback.status}
        message={feedback.message}
        sequence={feedback.sequence}
        onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))}
      />
      <p className="payment-instructions">{kind === "merch" ? "Your merch order remains pending until an administrator reviews and approves the payment. Your order is not confirmed before approval." : price > 0 ? text("paymentPendingInstructions", "Your order remains pending until system's automatic approvals. Tickets or memberships are not issued before approval.") : text("freeMembershipInstructions", "This free membership activates immediately. No payment is collected.")}</p>
      <style jsx>{`
        .wallet-copy-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: fit-content;
          min-height: 38px;
          padding: 8px 12px;
          border: 1px solid rgba(138, 217, 240, .45);
          border-radius: 6px;
          background: rgba(138, 217, 240, .08);
          color: var(--lime);
          font: inherit;
          font-size: 12px;
          font-weight: 650;
          cursor: pointer;
          transition: transform 160ms ease, background 180ms ease, border-color 180ms ease, color 180ms ease, box-shadow 180ms ease;
        }
        .wallet-copy-button:hover:not(:disabled) {
          transform: translateY(-2px);
          border-color: var(--lime);
          background: rgba(138, 217, 240, .16);
          box-shadow: 0 5px 18px rgba(138, 217, 240, .12);
        }
        .wallet-copy-button:active:not(:disabled) {
          transform: translateY(0) scale(.97);
        }
        .wallet-copy-button:focus-visible {
          outline: 2px solid var(--lime);
          outline-offset: 3px;
        }
        .wallet-copy-button:disabled {
          cursor: wait;
          opacity: .8;
        }
        .wallet-copy-button-copied {
          border-color: #9bd8c1;
          background: rgba(155, 216, 193, .12);
          color: #9bd8c1;
        }
        .wallet-copy-button-error {
          border-color: #f0a3a3;
          background: rgba(240, 163, 163, .1);
          color: #ffc0c0;
        }
        .wallet-copy-icon {
          display: inline-flex;
          width: 16px;
          height: 16px;
          animation: wallet-copy-pop 220ms ease both;
        }
        .wallet-copy-icon svg {
          width: 100%;
          height: 100%;
          stroke: currentColor;
          stroke-width: 1.7;
          stroke-linecap: round;
          stroke-linejoin: round;
        }
        .wallet-copy-button-copying .wallet-copy-icon {
          animation: wallet-copy-pulse 700ms ease-in-out infinite alternate;
        }
        .wallet-copy-button-copied .wallet-copy-icon {
          animation: wallet-copy-pop 260ms cubic-bezier(.2, 1.6, .4, 1) both;
        }
        @keyframes wallet-copy-pop {
          from { opacity: .4; transform: scale(.65) rotate(-12deg); }
          to { opacity: 1; transform: scale(1) rotate(0); }
        }
        @keyframes wallet-copy-pulse {
          from { opacity: .5; transform: scale(.88); }
          to { opacity: 1; transform: scale(1.08); }
        }
        @media (max-width: 480px) {
          .wallet-copy-button { width: 100%; min-height: 44px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .wallet-copy-button, .wallet-copy-icon { animation: none; transition: none; }
        }
      `}</style>
    </form>
  );
}
