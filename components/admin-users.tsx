"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ActionFeedback, type ActionStatus } from "@/components/action-feedback";

type ManagedUser = {
  id: string;
  email: string;
  full_name: string;
  role: "fan" | "admin";
  created_at: string;
  disabled: boolean;
};

async function responseJson(response: Response) {
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "User request failed.");
  return result;
}

export function AdminUsers({ currentAdminId }: { currentAdminId: string }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ status: ActionStatus; message: string; sequence: number }>({
    status: "idle",
    message: "",
    sequence: 0,
  });

  function showFeedback(status: ActionStatus, message: string) {
    setFeedback((previous) => ({ status, message, sequence: previous.sequence + 1 }));
  }

  const loadUsers = useCallback(async () => {
    const result = await responseJson(await fetch("/api/admin/users"));
    setUsers(result.users);
  }, []);

  useEffect(() => {
    loadUsers().catch((error: unknown) =>
      showFeedback("error", error instanceof Error ? error.message : "Could not load users."),
    );
  }, [loadUsers]);

  async function inviteUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    showFeedback("loading", "Sending user invitation…");
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      await responseJson(await fetch("/api/admin/users", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          fullName: formData.get("fullName"),
        }),
      }));
      form.reset();
      showFeedback("success", "Invitation sent.");
      await loadUsers();
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not invite user.");
    } finally {
      setBusy(false);
    }
  }

  async function saveUser(user: ManagedUser, form: HTMLFormElement) {
    setBusy(true);
    showFeedback("loading", "Saving user changes…");
    const formData = new FormData(form);
    try {
      await responseJson(await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: user.id,
          fullName: formData.get("fullName"),
          role: formData.get("role"),
          disabled: user.disabled,
        }),
      }));
      showFeedback("success", `Saved changes for ${user.email}.`);
      await loadUsers();
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not update user.");
    } finally {
      setBusy(false);
    }
  }

  async function setDisabled(user: ManagedUser) {
    setBusy(true);
    showFeedback("loading", user.disabled ? "Restoring account access…" : "Disabling account access…");
    try {
      await responseJson(await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: user.id,
          fullName: user.full_name || user.email,
          role: user.role,
          disabled: !user.disabled,
        }),
      }));
      showFeedback("success", user.disabled ? `Access restored for ${user.email}.` : `Access disabled for ${user.email}.`);
      await loadUsers();
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not change user access.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteUser(user: ManagedUser) {
    const accountLabel = user.email || user.id;
    if (!window.confirm(`Permanently delete ${accountLabel} and all of their purchases, tickets, memberships, and merch orders? This cannot be undone.`)) return;
    const confirmation = window.prompt(`To confirm permanent deletion, type this account identifier exactly:\n${accountLabel}`);
    if (confirmation?.trim().toLowerCase() !== accountLabel.toLowerCase()) return;

    setBusy(true);
    showFeedback("loading", `Deleting ${accountLabel} and linked test data…`);
    try {
      await responseJson(await fetch("/api/admin/users", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: user.id }),
      }));
      showFeedback("success", `Account ${accountLabel} and its linked test data were permanently deleted.`);
      await loadUsers().catch((error: unknown) =>
        showFeedback("error", `Account deleted, but the user list could not be refreshed: ${error instanceof Error ? error.message : "Unknown error."}`),
      );
    } catch (error) {
      showFeedback("error", error instanceof Error ? error.message : "Could not delete user account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="dashboard-section">
      <div className="section-heading">
        <div><div className="eyebrow muted">ACCOUNT MANAGEMENT</div><h2>Manage <em>users.</em></h2></div>
        <span className="admin-count">{users.length} accounts</span>
      </div>
      <p className="payment-instructions">Invite fans, edit profile names and roles, or disable access. Permanent deletion is irreversible; use it for test accounts or only when transaction records are not subject to retention requirements.</p>
      <form className="admin-event-form admin-invite-form" onSubmit={inviteUser}>
        <label>Name<input name="fullName" required maxLength={100} /></label>
        <label>Email address<input name="email" type="email" required maxLength={254} /></label>
        <button className="button button-lime" type="submit" disabled={busy}>Invite user <span aria-hidden="true">↗</span></button>
      </form>
      <ActionFeedback
        status={feedback.status}
        message={feedback.message}
        sequence={feedback.sequence}
        onDismiss={() => setFeedback((current) => ({ ...current, status: "idle" }))}
      />
      <div className="admin-user-list">
        {users.map((user) => (
          <form
            className="admin-user-row"
            key={user.id}
            onSubmit={(event) => {
              event.preventDefault();
              void saveUser(user, event.currentTarget);
            }}
          >
            <div className="admin-user-identity">
              <strong>{user.full_name || user.email}</strong>
              <span>{user.email}</span>
              <small>Joined {new Date(user.created_at).toLocaleDateString()}</small>
            </div>
            <label>Name<input name="fullName" defaultValue={user.full_name} required maxLength={100} /></label>
            <label>Role<select name="role" defaultValue={user.role} aria-label={`Role for ${user.email}`} disabled={user.id === currentAdminId}><option value="fan">Fan</option><option value="admin">Admin</option></select>{user.id === currentAdminId && <input type="hidden" name="role" value="admin" />}</label>
            <div className="admin-user-actions">
              <span className={`admin-user-status${user.disabled ? " is-disabled" : ""}`}>{user.disabled ? "Disabled" : "Active"}</span>
              <button className="ticket-button" type="submit" disabled={busy}>Save</button>
              <button className="ticket-button" type="button" disabled={busy || user.id === currentAdminId} onClick={() => void setDisabled(user)}>
                {user.disabled ? "Restore" : "Disable"}
              </button>
              <button className="ticket-button admin-delete-button" type="button" disabled={busy || user.id === currentAdminId} onClick={() => void deleteUser(user)}>
                Delete permanently
              </button>
            </div>
          </form>
        ))}
        {users.length === 0 && <div className="empty-state"><h3>No user accounts found.</h3></div>}
      </div>
    </section>
  );
}
