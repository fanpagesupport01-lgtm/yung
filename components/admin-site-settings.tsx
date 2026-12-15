"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";
import { getBaseTextForLanguage, getSiteCopyKeys, languages, useLanguage } from "@/components/language-provider";
import { getSiteCopyGroups } from "@/lib/site-copy-fields";
import { DEFAULT_SITE_SETTINGS, type SiteLanguageCode, type SiteSettings } from "@/lib/site-settings-types";

type AssetField = "artist_photo_url" | "logo_url" | "favicon_url" | "app_icon_url";

const assetFields: { id: AssetField; label: string; note: string; accept: string }[] = [
  { id: "artist_photo_url", label: "Artist / hero photo", note: "JPEG, PNG, or WebP · up to 5 MB", accept: "image/jpeg,image/png,image/webp" },
  { id: "logo_url", label: "Site logo", note: "Transparent PNG or WebP works best · up to 5 MB", accept: "image/jpeg,image/png,image/webp" },
  { id: "favicon_url", label: "Browser favicon", note: "Square PNG · up to 5 MB", accept: "image/png" },
  { id: "app_icon_url", label: "Mobile app icon", note: "Square PNG, ideally 512 × 512 px · up to 5 MB", accept: "image/png" },
];

function fieldLabel(key: string) {
  return key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ").replace(/^./, (letter) => letter.toUpperCase());
}

export function AdminSiteSettings() {
  const router = useRouter();
  const { siteSettings, setSiteSettings, textForLanguage } = useLanguage();
  const [draft, setDraft] = useState<SiteSettings>(siteSettings);
  const [activeLocale, setActiveLocale] = useState<SiteLanguageCode>("en");
  const [activeGroup, setActiveGroup] = useState("home");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<AssetField | null>(null);
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({
    status: "idle",
    message: "",
    sequence: 0,
  });
  const copyGroups = useMemo(() => getSiteCopyGroups(getSiteCopyKeys()), []);
  const selectedGroup = copyGroups.find((group) => group.id === activeGroup) ?? copyGroups[0];
  const visibleCopyKeys = (selectedGroup?.keys ?? []).filter((key) =>
    fieldLabel(key).toLowerCase().includes(search.trim().toLowerCase()),
  );

  useEffect(() => {
    setDraft(siteSettings);
  }, [siteSettings.updated_at]);

  function showFeedback(status: ActionStatus, message: string) {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }

  function updateField<K extends keyof SiteSettings>(field: K, value: SiteSettings[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function updateCopy(key: string, value: string) {
    setDraft((current) => {
      const translations = { ...current.translations };
      const localeCopy = { ...(translations[activeLocale] ?? {}) };
      if (value === "") delete localeCopy[key];
      else localeCopy[key] = value;
      translations[activeLocale] = localeCopy;
      return { ...current, translations };
    });
  }

  async function uploadAsset(field: AssetField, event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setUploading(field);
    showFeedback("loading", `Uploading ${assetFields.find((asset) => asset.id === field)?.label.toLowerCase()}…`);
    const formData = new FormData();
    formData.set("kind", field.replace("_url", ""));
    formData.set("file", file);
    try {
      const response = await fetch("/api/admin/site-assets", { method: "POST", body: formData });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not upload this image.");
      updateField(field, result.url as string);
      showFeedback("success", "Image uploaded. Save site settings to publish it.");
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not upload this image.");
    } finally {
      setUploading(null);
    }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    showFeedback("loading", "Saving site settings and page copy…");
    try {
      const response = await fetch("/api/admin/site-settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(draft),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save site settings.");
      setDraft(result.settings as SiteSettings);
      setSiteSettings(result.settings as SiteSettings);
      showFeedback("success", "Site settings saved. Public pages, metadata, and the app manifest are updated.");
      router.refresh();
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not save site settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="dashboard-section admin-site-settings">
      <div className="section-heading">
        <div>
          <div className="eyebrow muted">SITE IDENTITY &amp; CONTENT</div>
          <h2>Make it <em>yours.</em></h2>
        </div>
      </div>
      <p className="payment-instructions">Update the artist identity, shared imagery, search information, and public copy. Changes apply site-wide after saving.</p>
      <ActionFeedback
        status={feedback.status}
        message={feedback.message}
        sequence={feedback.sequence}
        onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))}
      />
      <form className="admin-site-settings-form" onSubmit={saveSettings}>
        <section className="admin-site-settings-group" aria-labelledby="site-identity-heading">
          <div className="admin-site-settings-heading">
            <h3 id="site-identity-heading">Site identity</h3>
            <p>These shared values are used in navigation, page titles, previews, and installable app details.</p>
          </div>
          <div className="admin-site-settings-fields">
            <label>Artist / creator name<input value={draft.artist_name} onChange={(event) => updateField("artist_name", event.target.value)} maxLength={80} required /></label>
            <label>Community / site name<input value={draft.site_name} onChange={(event) => updateField("site_name", event.target.value)} maxLength={100} required /></label>
            <label>Tagline<input value={draft.tagline} onChange={(event) => updateField("tagline", event.target.value)} maxLength={180} /></label>
            <label>SEO title<input value={draft.seo_title} onChange={(event) => updateField("seo_title", event.target.value)} maxLength={160} required /></label>
            <label className="admin-site-settings-wide">SEO description<textarea value={draft.seo_description} onChange={(event) => updateField("seo_description", event.target.value)} maxLength={320} rows={3} /></label>
            <label>Canonical site URL<input type="url" inputMode="url" placeholder="https://your-domain.com" value={draft.site_url} onChange={(event) => updateField("site_url", event.target.value)} /></label>
            <label>Browser / app theme color<input type="color" value={draft.theme_color} onChange={(event) => updateField("theme_color", event.target.value)} /></label>
          </div>
        </section>

        <section className="admin-site-settings-group" aria-labelledby="site-assets-heading">
          <div className="admin-site-settings-heading">
            <h3 id="site-assets-heading">Images &amp; icons</h3>
            <p>Upload an image, then save the settings to publish it. Existing page layouts remain unchanged.</p>
          </div>
          <div className="admin-site-assets-grid">
            {assetFields.map((asset) => (
              <div className="admin-site-asset" key={asset.id}>
                <div className="admin-site-asset-preview">
                  {draft[asset.id]
                    ? <img src={draft[asset.id]} alt={`${asset.label} preview`} />
                    : <span>No image uploaded</span>}
                </div>
                <div className="admin-site-asset-copy">
                  <label htmlFor={`site-asset-${asset.id}`}>{asset.label}</label>
                  <small>{asset.note}</small>
                  <input
                    id={`site-asset-${asset.id}`}
                    type="file"
                    accept={asset.accept}
                    disabled={busy || uploading !== null}
                    onChange={(event) => void uploadAsset(asset.id, event)}
                  />
                </div>
                {draft[asset.id] && (
                  <button className="ticket-button" type="button" disabled={busy || uploading !== null} onClick={() => updateField(asset.id, DEFAULT_SITE_SETTINGS[asset.id])}>
                    Use default
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="admin-site-settings-group" aria-labelledby="site-copy-heading">
          <div className="admin-site-settings-heading">
            <h3 id="site-copy-heading">Public page copy</h3>
            <p>Edit individual public-facing text in any supported language. Leave a field empty to use its built-in default.</p>
          </div>
          <div className="admin-site-copy-toolbar">
            <label>Language
              <select value={activeLocale} onChange={(event) => setActiveLocale(event.target.value as SiteLanguageCode)}>
                {languages.map((language) => <option key={language.code} value={language.code}>{language.name}</option>)}
              </select>
            </label>
            <label>Page section
              <select value={selectedGroup?.id ?? ""} onChange={(event) => setActiveGroup(event.target.value)}>
                {copyGroups.map((group) => <option key={group.id} value={group.id}>{group.label}</option>)}
              </select>
            </label>
            <label className="admin-site-copy-search">Find copy
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search text labels" />
            </label>
          </div>
          <div className="admin-site-copy-fields">
            {visibleCopyKeys.map((key) => (
              <label className="admin-site-copy-field" key={key}>
                <span>{fieldLabel(key)}</span>
                <textarea
                  value={draft.translations[activeLocale]?.[key] ?? textForLanguage(activeLocale, key, getBaseTextForLanguage(activeLocale, key))}
                  onChange={(event) => updateCopy(key, event.target.value)}
                  rows={Math.min(5, Math.max(2, Math.ceil((getBaseTextForLanguage(activeLocale, key).length || 60) / 90)))}
                  maxLength={5000}
                />
              </label>
            ))}
            {visibleCopyKeys.length === 0 && <p className="payment-instructions">No copy fields match this search.</p>}
          </div>
        </section>

        <div className="admin-site-settings-save">
          <button className="button button-lime" type="submit" disabled={busy || uploading !== null}>
            {busy ? "Saving…" : "Save all site settings"} <span aria-hidden="true">↗</span>
          </button>
          {uploading && <span className="payment-instructions">An image is still uploading.</span>}
        </div>
      </form>
    </section>
  );
}
