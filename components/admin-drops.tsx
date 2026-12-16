"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type MembershipPlan = { id: string; name: string; active: boolean };
type Drop = {
  id: string;
  title: string;
  body: string;
  media_url: string | null;
  media_type: "image" | "video" | "audio" | null;
  audience: "public" | "members";
  required_plan_id: string | null;
  min_passport_shows: number;
  published: boolean;
  created_at: string;
  membership_plans: { name: string } | null;
};

const emptyDrop = {
  title: "",
  body: "",
  mediaUrl: "",
  mediaType: "" as "" | "image" | "video" | "audio",
  audience: "members" as "public" | "members",
  requiredPlanId: "",
  minPassportShows: 0,
  published: true,
};

const mediaTypes = {
  "image/jpeg": { mediaType: "image", extension: "jpg" },
  "image/png": { mediaType: "image", extension: "png" },
  "image/webp": { mediaType: "image", extension: "webp" },
  "video/mp4": { mediaType: "video", extension: "mp4" },
  "video/webm": { mediaType: "video", extension: "webm" },
  "video/quicktime": { mediaType: "video", extension: "mov" },
} as const;
const maxMediaBytes = 50 * 1024 * 1024;

export function AdminDrops() {
  const [drops, setDrops] = useState<Drop[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [editing, setEditing] = useState<Drop | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(emptyDrop);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({
    status: "idle",
    message: "",
    sequence: 0,
  });

  const showFeedback = useCallback((status: ActionStatus, message: string) => {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }, []);

  const loadDrops = useCallback(async () => {
    const response = await fetch("/api/admin/drops");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load Afterglow Drops.");
    setDrops(result.drops);
  }, []);

  useEffect(() => {
    loadDrops().catch((error: unknown) => showFeedback("error", error instanceof Error ? error.message : "Could not load drops."));
    Promise.all([
      fetch("/api/admin/membership-plans").then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load membership plans.");
        return result.plans as MembershipPlan[];
      }),
    ]).then(([availablePlans]) => setPlans(availablePlans)).catch((error: unknown) =>
      showFeedback("error", error instanceof Error ? error.message : "Could not load membership plans."),
    );
  }, [loadDrops, showFeedback]);

  function editDrop(drop: Drop) {
    setEditing(drop);
    setMediaFile(null);
    if (mediaInputRef.current) mediaInputRef.current.value = "";
    setDraft({
      title: drop.title,
      body: drop.body,
      mediaUrl: drop.media_url ?? "",
      mediaType: drop.media_type ?? "",
      audience: drop.audience,
      requiredPlanId: drop.required_plan_id ?? "",
      minPassportShows: drop.min_passport_shows,
      published: drop.published,
    });
    document.getElementById("drop-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function saveDrop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    showFeedback("loading", editing ? "Updating Afterglow Drop…" : "Publishing Afterglow Drop…");
    let uploadedPath: string | null = null;
    let saved = false;
    try {
      let mediaUrl = draft.mediaUrl.trim() || null;
      let mediaType: typeof draft.mediaType | null = mediaUrl ? draft.mediaType || null : null;
      if (mediaFile) {
        const format = Object.entries(mediaTypes).find(([type]) => type === mediaFile.type)?.[1];
        if (!format || mediaFile.size < 1 || mediaFile.size > maxMediaBytes) {
          throw new Error("Choose an image or video under 50 MB.");
        }
        mediaType = format.mediaType;
        const path = `drops/${crypto.randomUUID()}.${format.extension}`;
        const supabase = createSupabaseBrowserClient();
        const { error: uploadError } = await supabase.storage
          .from("afterglow-media")
          .upload(path, mediaFile, { contentType: mediaFile.type, cacheControl: "3600", upsert: false });
        if (uploadError) throw new Error(`Media upload failed: ${uploadError.message}`);
        uploadedPath = path;
        const { data } = supabase.storage.from("afterglow-media").getPublicUrl(path);
        mediaUrl = data.publicUrl;
        if (!mediaUrl) throw new Error("Could not create a URL for the uploaded media.");
      }

      const payload = {
        ...draft,
        mediaUrl,
        mediaType: mediaUrl ? mediaType : null,
        requiredPlanId: draft.audience === "members" && draft.requiredPlanId ? draft.requiredPlanId : null,
        minPassportShows: draft.audience === "members" ? draft.minPassportShows : 0,
      };
      const response = await fetch("/api/admin/drops", {
        method: editing ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(editing ? { ...payload, id: editing.id } : payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save the drop.");
      saved = true;
      setDraft(emptyDrop);
      setMediaFile(null);
      if (mediaInputRef.current) mediaInputRef.current.value = "";
      setEditing(null);
      await loadDrops();
      showFeedback("success", editing ? "Afterglow Drop updated." : "Afterglow Drop posted.");
    } catch (error) {
      if (uploadedPath && !saved) {
        const { error: cleanupError } = await createSupabaseBrowserClient()
          .storage.from("afterglow-media")
          .remove([uploadedPath]);
        if (cleanupError) console.error("Could not remove an unused Afterglow upload:", cleanupError.message);
      }
      showFeedback("error", error instanceof Error ? error.message : "Could not save the drop.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteDrop(drop: Drop) {
    if (!window.confirm(`Delete “${drop.title}”?`)) return;
    setBusy(true);
    showFeedback("loading", "Deleting Afterglow Drop…");
    try {
      const response = await fetch("/api/admin/drops", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: drop.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete the drop.");
      await loadDrops();
      showFeedback("success", "Afterglow Drop deleted.");
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not delete the drop.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="dashboard-section drops-admin">
      <ActionFeedback status={feedback.status} message={feedback.message} sequence={feedback.sequence} onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))} />
      <div className="section-heading"><div><div className="eyebrow muted">AFTERGLOW DROPS</div><h2>Post <em>exclusives.</em></h2></div></div>
      <div className="admin-drops-list">
        {drops.map((drop) => (
          <article className="admin-drop-row" key={drop.id}>
            {drop.media_url && drop.media_type === "image" && <img src={drop.media_url} alt="" />}
            {drop.media_url && drop.media_type === "video" && <video src={drop.media_url} controls preload="metadata" />}
            <div className="admin-drop-main">
              <div className="admin-drop-meta"><span className={`status-pill ${drop.published ? "status-approved" : "status-pending"}`}>{drop.published ? "Published" : "Draft"}</span><span>{drop.audience === "public" ? "Public" : "Paid members"}</span></div>
              <h3>{drop.title}</h3>
              <p>{drop.body}</p>
              <small>{drop.membership_plans?.name ? `Plan: ${drop.membership_plans.name}` : "All active paid memberships"} · {drop.min_passport_shows} passport shows required</small>
            </div>
            <div className="admin-user-actions"><button className="ticket-button" type="button" onClick={() => editDrop(drop)}>Edit</button><button className="ticket-button" type="button" disabled={busy} onClick={() => void deleteDrop(drop)}>Delete</button></div>
          </article>
        ))}
        {drops.length === 0 && <div className="empty-state"><h3>No drops have been posted yet.</h3></div>}
      </div>
      <form id="drop-editor" className="admin-event-form admin-drop-editor" onSubmit={saveDrop}>
        <h3>{editing ? `Edit ${editing.title}` : "Create an Afterglow Drop"}</h3>
        <label>Title<input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} required maxLength={140} /></label>
        <label>Caption<textarea value={draft.body} onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))} required maxLength={5000} rows={5} /></label>
        <div className="admin-drop-grid">
          <label>Media type<select value={draft.mediaType} onChange={(event) => {
            const mediaType = event.target.value as "" | "image" | "video" | "audio";
            setMediaFile(null);
            if (mediaInputRef.current) mediaInputRef.current.value = "";
            setDraft((current) => ({ ...current, mediaType, mediaUrl: mediaType ? current.mediaUrl : "" }));
          }}><option value="">Text only</option><option value="image">Image</option><option value="video">Video</option><option value="audio">Audio</option></select></label>
          <label>Media URL<input type="url" value={draft.mediaUrl} onChange={(event) => setDraft((current) => ({ ...current, mediaUrl: event.target.value }))} placeholder="https://…" disabled={!draft.mediaType || Boolean(mediaFile)} /></label>
        </div>
        <label>Upload image or video<input ref={mediaInputRef} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={(event) => {
          const file = event.currentTarget.files?.[0] ?? null;
          if (!file) {
            setMediaFile(null);
            return;
          }
          const format = Object.entries(mediaTypes).find(([type]) => type === file.type)?.[1];
          if (!format || file.size < 1 || file.size > maxMediaBytes) {
            showFeedback("error", "Choose a JPEG, PNG, WebP, MP4, WebM, or MOV file under 50 MB.");
            event.currentTarget.value = "";
            return;
          }
          setMediaFile(file);
          setDraft((current) => ({ ...current, mediaType: format.mediaType, mediaUrl: "" }));
        }} /><small>JPEG, PNG, WebP, MP4, WebM, or MOV · up to 50 MB</small></label>
        {mediaFile && <p className="admin-drop-file-name">Selected: {mediaFile.name} · {(mediaFile.size / (1024 * 1024)).toFixed(1)} MB</p>}
        <div className="admin-drop-grid">
          <label>Who can see it<select value={draft.audience} onChange={(event) => setDraft((current) => ({ ...current, audience: event.target.value as "public" | "members", requiredPlanId: event.target.value === "public" ? "" : current.requiredPlanId }))}><option value="public">Everyone, including visitors</option><option value="members">Paid members only</option></select></label>
          <label>Membership tier<select value={draft.requiredPlanId} onChange={(event) => setDraft((current) => ({ ...current, requiredPlanId: event.target.value }))} disabled={draft.audience === "public"}><option value="">All active paid memberships</option>{plans.filter((plan) => plan.active).map((plan) => <option value={plan.id} key={plan.id}>{plan.name}</option>)}</select></label>
        </div>
        <label>Minimum passport shows<input type="number" min="0" max="1000" value={draft.minPassportShows} onChange={(event) => setDraft((current) => ({ ...current, minPassportShows: Number(event.target.value) }))} disabled={draft.audience === "public"} /></label>
        <label className="checkbox-label"><input type="checkbox" checked={draft.published} onChange={(event) => setDraft((current) => ({ ...current, published: event.target.checked }))} /> Published</label>
        <div className="admin-user-actions"><button className="button button-lime" type="submit" disabled={busy || (Boolean(draft.mediaType) && !draft.mediaUrl && !mediaFile)}>{editing ? "Update drop" : "Post drop"}</button>{editing && <button className="ticket-button" type="button" disabled={busy} onClick={() => { setEditing(null); setDraft(emptyDrop); setMediaFile(null); if (mediaInputRef.current) mediaInputRef.current.value = ""; }}>Cancel edit</button>}</div>
      </form>
    </section>
  );
}
