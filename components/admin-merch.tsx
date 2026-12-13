"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";

type MerchVariant = {
  id: string;
  label: string;
  stock: number;
  available: number;
};

type MerchProduct = {
  id: string;
  name: string;
  category: string;
  description: string;
  image_url: string | null;
  price: number;
  currency: string;
  active: boolean;
  merch_variants: MerchVariant[];
};

type VariantDraft = {
  id?: string;
  label: string;
  stock: number;
  available?: number;
};

type ProductDraft = {
  id?: string;
  name: string;
  category: string;
  description: string;
  imageUrl: string;
  price: number;
  currency: string;
  active: boolean;
  variants: VariantDraft[];
};

const emptyDraft: ProductDraft = {
  name: "",
  category: "Apparel",
  description: "",
  imageUrl: "",
  price: 25,
  currency: "USD",
  active: true,
  variants: [{ label: "One size", stock: 0 }],
};

async function responseJson(response: Response) {
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Merch request failed.");
  return result;
}

export function AdminMerch() {
  const [products, setProducts] = useState<MerchProduct[]>([]);
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({
    status: "idle",
    message: "",
    sequence: 0,
  });

  const showFeedback = useCallback((status: ActionStatus, message: string) => {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }, []);

  const loadProducts = useCallback(async () => {
    const result = await responseJson(await fetch("/api/admin/merch"));
    setProducts(result.products);
  }, []);

  useEffect(() => {
    loadProducts().catch((error: unknown) =>
      showFeedback("error", error instanceof Error ? error.message : "Could not load merch products."),
    );
  }, [loadProducts, showFeedback]);

  function editProduct(product: MerchProduct) {
    setDraft({
      id: product.id,
      name: product.name,
      category: product.category,
      description: product.description,
      imageUrl: product.image_url ?? "",
      price: Number(product.price),
      currency: product.currency,
      active: product.active,
      variants: product.merch_variants.map((variant) => ({ ...variant })),
    });
    document.getElementById("admin-merch-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function updateVariant(index: number, patch: Partial<VariantDraft>) {
    setDraft((current) => ({
      ...current,
      variants: current.variants.map((variant, variantIndex) =>
        variantIndex === index ? { ...variant, ...patch } : variant,
      ),
    }));
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    showFeedback("loading", draft.id ? "Updating merch product…" : "Adding merch product…");
    try {
      await responseJson(await fetch("/api/admin/merch", {
        method: draft.id ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...draft,
          price: Number(draft.price),
          variants: draft.variants.map(({ id, label, stock }) => ({
            ...(id ? { id } : {}),
            label,
            stock: Number(stock),
          })),
        }),
      }));
      const savedName = draft.name;
      const wasEditing = Boolean(draft.id);
      setDraft(emptyDraft);
      await loadProducts();
      showFeedback("success", `${savedName} ${wasEditing ? "updated" : "added"} to the merch catalog.`);
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not save merch product.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadImage(file: File | undefined) {
    if (!file) return;
    setImageUploading(true);
    showFeedback("loading", "Uploading product image…");
    try {
      const formData = new FormData();
      formData.set("image", file);
      const result = await responseJson(await fetch("/api/admin/merch/image", {
        method: "POST",
        body: formData,
      }));
      setDraft((current) => ({ ...current, imageUrl: result.imageUrl }));
      showFeedback("success", "Product image uploaded.");
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not upload product image.");
    } finally {
      setImageUploading(false);
    }
  }

  async function deleteProduct(product: MerchProduct) {
    if (!window.confirm(`Delete "${product.name}"? Products with order history must be deactivated instead.`)) return;
    setBusy(true);
    showFeedback("loading", `Deleting ${product.name}…`);
    try {
      await responseJson(await fetch("/api/admin/merch", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: product.id }),
      }));
      if (draft.id === product.id) setDraft(emptyDraft);
      await loadProducts();
      showFeedback("success", `${product.name} deleted.`);
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not delete merch product.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="dashboard-section">
      <div className="section-heading">
        <div><div className="eyebrow muted">MERCH CATALOG</div><h2>Manage <em>the merch.</em></h2></div>
        <span className="admin-count">{products.length} products</span>
      </div>
      <p className="payment-instructions">Add apparel and accessories with size or style variants, prices, and stock. Customer contact details are collected with each order for fulfillment.</p>
      <ActionFeedback
        status={feedback.status}
        message={feedback.message}
        sequence={feedback.sequence}
        onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))}
      />
      <div className="admin-event-list">
        {products.map((product) => (
          <article className="admin-event-row" key={product.id}>
            <div>
              <span className={`admin-user-status${product.active ? "" : " is-disabled"}`}>{product.active ? "Active" : "Hidden"}</span>
              <h3>{product.name} · {product.currency} {Number(product.price).toFixed(2)}</h3>
              <p>{product.category} · {product.description || "No description"}</p>
              <small>{product.merch_variants.map((variant) => `${variant.label}: ${variant.available}/${variant.stock}`).join(" · ")}</small>
            </div>
            <div className="admin-user-actions">
              <button className="ticket-button" type="button" disabled={busy} onClick={() => editProduct(product)}>Edit</button>
              <button className="ticket-button" type="button" disabled={busy} onClick={() => void deleteProduct(product)}>Delete</button>
            </div>
          </article>
        ))}
        {products.length === 0 && <div className="empty-state"><h3>No merch products yet.</h3></div>}
      </div>
      <form id="admin-merch-editor" className="admin-event-form admin-plan-editor" onSubmit={saveProduct}>
        <h3>{draft.id ? `Edit ${draft.name}` : "Add a merch product"}</h3>
        <label>Product name<input value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} required maxLength={140} /></label>
        <label>Category<input value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))} placeholder="Apparel, accessories…" required maxLength={60} /></label>
        <label>Description<textarea value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} rows={3} maxLength={3000} /></label>
        <label>Product image (JPEG, PNG, or WebP; up to 5 MB)
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={imageUploading || busy} onChange={(event) => void uploadImage(event.target.files?.[0])} />
        </label>
        {draft.imageUrl && (
          <div className="admin-merch-image-preview">
            <img src={draft.imageUrl} alt={`${draft.name || "Product"} preview`} />
            <button className="ticket-button" type="button" disabled={busy || imageUploading} onClick={() => setDraft((current) => ({ ...current, imageUrl: "" }))}>Remove image</button>
          </div>
        )}
        <label>Price<input type="number" min="0.01" step="0.01" value={draft.price} onChange={(event) => setDraft((current) => ({ ...current, price: Number(event.target.value) }))} required /></label>
        <label>Currency<input value={draft.currency} onChange={(event) => setDraft((current) => ({ ...current, currency: event.target.value.toUpperCase() }))} pattern="[A-Z]{3}" required maxLength={3} /></label>
        <div className="admin-merch-variants">
          <div className="section-heading">
            <h4>Sizes &amp; styles</h4>
            <button className="ticket-button" type="button" disabled={draft.variants.length >= 30} onClick={() => setDraft((current) => ({ ...current, variants: [...current.variants, { label: "", stock: 0 }] }))}>Add variant</button>
          </div>
          {draft.variants.map((variant, index) => (
            <fieldset className="admin-merch-variant" key={variant.id ?? `new-${index}`}>
              <label>Variant label<input value={variant.label} onChange={(event) => updateVariant(index, { label: event.target.value })} placeholder="Size M · Black" required maxLength={100} /></label>
              <label>Stock quantity<input type="number" min={variant.id ? (variant.stock - (variant.available ?? variant.stock)) : 0} max="10000" value={variant.stock} onChange={(event) => updateVariant(index, { stock: Number(event.target.value) })} required /></label>
              {variant.id && <small className="merch-stock-note">{variant.available} currently available</small>}
              <button className="ticket-button admin-merch-variant-remove" type="button" disabled={draft.variants.length === 1} onClick={() => setDraft((current) => ({ ...current, variants: current.variants.filter((_, variantIndex) => variantIndex !== index) }))}>Remove variant</button>
            </fieldset>
          ))}
        </div>
        <label className="checkbox-label"><input type="checkbox" checked={draft.active} onChange={(event) => setDraft((current) => ({ ...current, active: event.target.checked }))} /> Show in the shop</label>
        <div className="admin-user-actions">
          <button className="button button-lime" type="submit" disabled={busy || imageUploading}>{imageUploading ? "Uploading…" : busy ? "Saving…" : draft.id ? "Save product" : "Add product"} <span aria-hidden="true">↗</span></button>
          {draft.id && <button className="ticket-button" type="button" disabled={busy} onClick={() => setDraft(emptyDraft)}>Cancel edit</button>}
        </div>
      </form>
    </section>
  );
}
