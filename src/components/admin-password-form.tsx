"use client";

import { useState, type FormEvent } from "react";
import { useUser } from "@clerk/nextjs";

export default function AdminPasswordForm() {
  const { user, isLoaded } = useUser();
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const target = event.currentTarget;
    const form = new FormData(target);
    const currentPassword = String(form.get("currentPassword") ?? "");
    const newPassword = String(form.get("newPassword") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");
    if (newPassword.length < 8) {
      setError(true);
      setMessage("Use a password with at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(true);
      setMessage("The new passwords do not match.");
      return;
    }

    setBusy(true);
    setMessage("");
    setError(false);
    try {
      await user.updatePassword({
        currentPassword,
        newPassword,
        signOutOfOtherSessions: true,
      });
      target.reset();
      setMessage(
        "Password updated. Other active sessions have been signed out.",
      );
    } catch (cause) {
      setError(true);
      setMessage(
        cause instanceof Error
          ? cause.message
          : "Could not update your password.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-panel" onSubmit={changePassword}>
      {message && (
        <div className={`notice ${error ? "error" : ""}`} role="status">
          {message}
        </div>
      )}
      <label>
        Current password
        <input
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      <label>
        New password
        <input
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </label>
      <label>
        Confirm new password
        <input
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </label>
      <button className="button-green" disabled={!isLoaded || !user || busy}>
        {busy ? "Updating…" : "Change password"}
      </button>
    </form>
  );
}
