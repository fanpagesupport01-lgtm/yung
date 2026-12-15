"use client";

import { useMemo, useState } from "react";
import { PurchaseForm } from "@/components/purchase-form";
import { LocalizedText, useLanguage } from "@/components/language-provider";

type MerchVariant = {
  id: string;
  label: string;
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
  merch_variants: MerchVariant[];
};

type Wallet = {
  method: string;
  address: string;
  instructions: string;
};

function MerchCard({
  product,
  wallets,
  signedIn,
  contactName,
  contactEmail,
  index,
}: {
  product: MerchProduct;
  wallets: Wallet[];
  signedIn: boolean;
  contactName: string;
  contactEmail: string;
  index: number;
}) {
  const initialVariant = product.merch_variants.find((variant) => variant.available > 0) ?? product.merch_variants[0];
  const [variantId, setVariantId] = useState(initialVariant?.id ?? "");
  const selectedVariant = product.merch_variants.find((variant) => variant.id === variantId);
  const availableVariants = product.merch_variants.filter((variant) => variant.available > 0);

  return (
    <article className="merch-card" style={{ "--merch-index": index } as React.CSSProperties}>
      <div className="merch-card-media">
        {product.image_url ? (
          <img src={product.image_url} alt={product.name} loading="lazy" />
        ) : (
          <div className="merch-placeholder" aria-hidden="true">{product.category}</div>
        )}
        <span className="merch-product-badge">{product.category}</span>
      </div>
      <div className="merch-card-content">
        <div className="merch-card-heading">
          <div>
            <span className="merch-card-category"><LocalizedText id="fanClub">Fan club</LocalizedText></span>
            <h2>{product.name}</h2>
          </div>
          <strong className="merch-card-price">{product.currency} {Number(product.price).toFixed(2)}</strong>
        </div>
        <p className="merch-card-description">{product.description || <LocalizedText id="merchKeepsake">A keepsake made for the community.</LocalizedText>}</p>
        {availableVariants.length > 0 ? (
          <>
            <label className="purchase-form merch-variant-label" htmlFor={`merch-variant-${product.id}`}><LocalizedText id="merchChooseVariant">Choose size or style</LocalizedText></label>
            <select
              className="merch-search"
              id={`merch-variant-${product.id}`}
              value={variantId}
              onChange={(event) => setVariantId(event.target.value)}
            >
              {product.merch_variants.map((variant) => (
                <option key={variant.id} value={variant.id} disabled={variant.available < 1}>
                  {variant.label}{variant.available < 1 ? <> · <LocalizedText id="merchVariantSoldOut">Sold out</LocalizedText></> : ` · ${variant.available} `}
                  {variant.available > 0 && <LocalizedText id="merchVariantAvailable">available</LocalizedText>}
                </option>
              ))}
            </select>
            {selectedVariant && signedIn && selectedVariant.available > 0 && (
              <PurchaseForm
                kind="merch"
                itemId={selectedVariant.id}
                price={Number(product.price)}
                currency={product.currency}
                wallets={wallets}
                maxQuantity={Math.min(10, selectedVariant.available)}
                contactName={contactName}
                contactEmail={contactEmail}
              />
            )}
            {selectedVariant && selectedVariant.available < 1 && <p className="merch-stock-note"><LocalizedText id="merchSizeSoldOut">This size or style is sold out.</LocalizedText></p>}
          </>
        ) : (
          <p className="merch-stock-note"><LocalizedText id="merchSoldOut">Currently sold out.</LocalizedText></p>
        )}
      </div>
    </article>
  );
}

export function MerchStorefront({
  products,
  wallets,
  signedIn,
  contactName,
  contactEmail,
}: {
  products: MerchProduct[];
  wallets: Wallet[];
  signedIn: boolean;
  contactName: string;
  contactEmail: string;
}) {
  const { text } = useLanguage();
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const categories = useMemo(() => ["All", ...new Set(products.map((product) => product.category))], [products]);
  const visibleProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) =>
      (category === "All" || product.category === category)
      && (!term || `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(term)),
    );
  }, [category, products, search]);

  return (
    <>
      <div className="merch-toolbar">
        <div className="merch-filters" aria-label={text("merchFilterLabel", "Filter merchandise by category")}>
          {categories.map((item) => (
            <button
              className={`merch-filter${category === item ? " is-selected" : ""}`}
              type="button"
              key={item}
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
            >
              {item === "All" ? <LocalizedText id="merchAllCategories">All</LocalizedText> : item}
            </button>
          ))}
        </div>
        <input
          className="merch-search"
          type="search"
          aria-label={text("merchSearchLabel", "Search merchandise")}
          placeholder={text("merchSearchPlaceholder", "Search the collection")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {visibleProducts.length ? (
        <div className="merch-grid">
          {visibleProducts.map((product, index) => (
            <MerchCard
              key={product.id}
              product={product}
              wallets={wallets}
              signedIn={signedIn}
              contactName={contactName}
              contactEmail={contactEmail}
              index={index}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state merch-empty">
          <h2>{products.length
            ? <LocalizedText id="merchNoSearchMatch">No merch matches that search.</LocalizedText>
            : <LocalizedText id="merchFirstDropComing">The first merch drop is on its way.</LocalizedText>}</h2>
          <p>{products.length
            ? <LocalizedText id="merchSearchAgain">Try another search or category.</LocalizedText>
            : <LocalizedText id="merchNewPiecesComing">New pieces will appear here as soon as they are available.</LocalizedText>}</p>
        </div>
      )}
    </>
  );
}
