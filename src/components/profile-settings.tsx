"use client";

import { useRef, useState, type FormEvent } from "react";
import { useUser } from "@clerk/nextjs";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";

type Note = { tone: "ok" | "bad"; text: string } | null;
type ClerkUser = NonNullable<ReturnType<typeof useUser>["user"]>;
type PendingEmail = Awaited<ReturnType<ClerkUser["createEmailAddress"]>>;

const errText = (e: unknown) =>
  isClerkAPIResponseError(e)
    ? (e.errors[0]?.longMessage ??
      e.errors[0]?.message ??
      "Something went wrong. Please try again.")
    : e instanceof Error
      ? e.message
      : "Something went wrong. Please try again.";

function Notice({ note }: { note: Note }) {
  if (!note) return null;
  return (
    <div className={`notice ${note.tone === "bad" ? "error" : ""}`}>
      {note.text}
    </div>
  );
}

export default function ProfileSettings({ onSaved }: { onSaved?: () => void }) {
  const { isLoaded, user } = useUser();

  const [first, setFirst] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [nameNote, setNameNote] = useState<Note>(null);
  const [photoNote, setPhotoNote] = useState<Note>(null);
  const [emailNote, setEmailNote] = useState<Note>(null);
  const [pwNote, setPwNote] = useState<Note>(null);
  const [busy, setBusy] = useState<"" | "name" | "photo" | "email" | "pw">("");

  const [newEmail, setNewEmail] = useState("");
  const [pending, setPending] = useState<PendingEmail | null>(null);
  const [code, setCode] = useState("");

  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [newPw2, setNewPw2] = useState("");
  const [signOutOthers, setSignOutOthers] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!isLoaded)
    return (
      <div className="panel">
        <div className="empty-state">Loading your profile…</div>
      </div>
    );
  if (!user)
    return (
      <div className="panel">
        <div className="empty-state">
          Please sign in again to edit your profile.
        </div>
      </div>
    );

  const firstName = first ?? user.firstName ?? "";
  const lastName = last ?? user.lastName ?? "";
  const primary = user.primaryEmailAddress?.emailAddress ?? "";
  const initials = (user.firstName?.[0] ?? primary[0] ?? "?").toUpperCase();

  async function saveName(e: FormEvent) {
    e.preventDefault();
    setBusy("name");
    setNameNote(null);
    try {
      await user!.update({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      setFirst(null);
      setLast(null);
      setNameNote({ tone: "ok", text: "Your name has been updated." });
      onSaved?.();
    } catch (err) {
      setNameNote({ tone: "bad", text: errText(err) });
    } finally {
      setBusy("");
    }
  }

  async function savePhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      setPhotoNote({ tone: "bad", text: "Please choose an image under 5 MB." });
      return;
    }
    setBusy("photo");
    setPhotoNote(null);
    try {
      await user!.setProfileImage({ file });
      setPhotoNote({ tone: "ok", text: "Your photo has been updated." });
      onSaved?.();
    } catch (err) {
      setPhotoNote({ tone: "bad", text: errText(err) });
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function startEmailChange(e: FormEvent) {
    e.preventDefault();
    setBusy("email");
    setEmailNote(null);
    try {
      const created = await user!.createEmailAddress({
        email: newEmail.trim(),
      });
      await created.prepareVerification({ strategy: "email_code" });
      setPending(created);
      setEmailNote({
        tone: "ok",
        text: `We sent a 6-digit code to ${newEmail.trim()}. Enter it below.`,
      });
    } catch (err) {
      setEmailNote({ tone: "bad", text: errText(err) });
    } finally {
      setBusy("");
    }
  }

  async function confirmEmailChange(e: FormEvent) {
    e.preventDefault();
    if (!pending) return;
    setBusy("email");
    setEmailNote(null);
    try {
      const res = await pending.attemptVerification({ code: code.trim() });
      if (res.verification?.status !== "verified")
        throw new Error("That code didn’t work. Check it and try again.");
      const old = user!.primaryEmailAddress;
      await user!.update({ primaryEmailAddressId: pending.id });
      try {
        await old?.destroy(); // remove the old address once the new one is primary
      } catch {
        /* keeping the old address is harmless */
      }
      await user!.reload();
      setPending(null);
      setNewEmail("");
      setCode("");
      setEmailNote({
        tone: "ok",
        text: "Your email address has been changed.",
      });
      onSaved?.();
    } catch (err) {
      setEmailNote({ tone: "bad", text: errText(err) });
    } finally {
      setBusy("");
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    setPwNote(null);
    if (newPw !== newPw2) {
      setPwNote({ tone: "bad", text: "The two new passwords don’t match." });
      return;
    }
    setBusy("pw");
    try {
      await user!.updatePassword({
        newPassword: newPw,
        ...(user!.passwordEnabled ? { currentPassword: curPw } : {}),
        signOutOfOtherSessions: signOutOthers,
      });
      setCurPw("");
      setNewPw("");
      setNewPw2("");
      setPwNote({
        tone: "ok",
        text: user!.passwordEnabled
          ? "Your password has been changed."
          : "Your password has been set.",
      });
    } catch (err) {
      setPwNote({ tone: "bad", text: errText(err) });
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="profile-stack">
      {/* Photo + name */}
      <section className="panel form-panel">
        <div className="panel-head">
          <h3>Personal details</h3>
        </div>

        <div className="profile-photo">
          {user.hasImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.imageUrl} alt="Your profile photo" />
          ) : (
            <span className="profile-initial">{initials}</span>
          )}
          <div>
            <b>Profile photo</b>
            <small>JPG or PNG, up to 5 MB.</small>
            <div>
              <label className="button button-outline button-small file-btn">
                {busy === "photo" ? "Uploading…" : "Change photo"}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  disabled={busy === "photo"}
                  onChange={(e) => savePhoto(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>
        </div>
        <Notice note={photoNote} />

        <form onSubmit={saveName}>
          <div className="form-row">
            <label>
              First name
              <input
                value={firstName}
                onChange={(e) => setFirst(e.target.value)}
                required
                autoComplete="given-name"
              />
            </label>
            <label>
              Last name
              <input
                value={lastName}
                onChange={(e) => setLast(e.target.value)}
                autoComplete="family-name"
              />
            </label>
          </div>
          <Notice note={nameNote} />
          <button className="button button-green" disabled={busy === "name"}>
            {busy === "name" ? "Saving…" : "Save changes"}
          </button>
        </form>
      </section>

      {/* Email */}
      <section className="panel form-panel">
        <div className="panel-head">
          <h3>Email address</h3>
        </div>
        <div className="current-email">
          <span>Current email</span>
          <b>{primary || "No email on this account"}</b>
        </div>

        {!pending ? (
          <form onSubmit={startEmailChange}>
            <label>
              New email address
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </label>
            <Notice note={emailNote} />
            <button className="button button-green" disabled={busy === "email"}>
              {busy === "email" ? "Sending code…" : "Send verification code"}
            </button>
          </form>
        ) : (
          <form onSubmit={confirmEmailChange}>
            <Notice note={emailNote} />
            <label>
              Verification code
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <div className="flow-actions">
              <button
                type="button"
                className="button button-outline"
                onClick={() => {
                  setPending(null);
                  setCode("");
                  setEmailNote(null);
                }}
              >
                Cancel
              </button>
              <button
                className="button button-green"
                disabled={busy === "email"}
              >
                {busy === "email" ? "Checking…" : "Confirm new email"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Password */}
      <section className="panel form-panel">
        <div className="panel-head">
          <h3>{user.passwordEnabled ? "Change password" : "Set a password"}</h3>
        </div>
        <form onSubmit={savePassword}>
          {user.passwordEnabled && (
            <label>
              Current password
              <input
                type="password"
                required
                autoComplete="current-password"
                value={curPw}
                onChange={(e) => setCurPw(e.target.value)}
              />
            </label>
          )}
          <div className="form-row">
            <label>
              New password
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPw2}
                onChange={(e) => setNewPw2(e.target.value)}
              />
            </label>
          </div>
          <label className="check-row">
            <input
              type="checkbox"
              checked={signOutOthers}
              onChange={(e) => setSignOutOthers(e.target.checked)}
            />
            <span>Sign me out of my other devices</span>
          </label>
          <Notice note={pwNote} />
          <button className="button button-green" disabled={busy === "pw"}>
            {busy === "pw"
              ? "Saving…"
              : user.passwordEnabled
                ? "Change password"
                : "Set password"}
          </button>
        </form>
      </section>
    </div>
  );
}
