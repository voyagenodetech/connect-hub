"use client";

import { useEffect, useState, type DragEvent, type FormEvent } from "react";
import { submitKyc } from "@/app/actions";
import { COUNTRIES, US } from "@/lib/countries";
import { DIAL_CODES, buildPhone } from "@/lib/dial-codes";

const ID_TYPES = [
  "Passport",
  "Driver’s license",
  "National ID card",
  "Residence permit",
];
const ALLOWED = ["image/jpeg", "image/png", "application/pdf"];
const MAX_MB = 8;

const formatSsn = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 9);
  if (d.length <= 3) return d;
  if (d.length <= 5) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}`;
};

const eighteenYearsAgo = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 18);
  return d.toISOString().slice(0, 10);
};

export default function KycPanel({
  kycStatus,
  onSubmitted,
}: {
  kycStatus: string;
  onSubmitted: () => void;
}) {
  const [legalName, setLegalName] = useState("");
  const [dob, setDob] = useState("");
  const [country, setCountry] = useState("");
  const [phoneLocal, setPhoneLocal] = useState("");
  const [maiden, setMaiden] = useState("");
  const [ssn, setSsn] = useState("");
  const [showSsn, setShowSsn] = useState(false);
  const [idType, setIdType] = useState(ID_TYPES[0]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isUS = country === US;
  const dial = DIAL_CODES[country] ?? "";

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function pick(f: File | undefined | null) {
    if (!f) return;
    if (!ALLOWED.includes(f.type)) {
      setError("Please upload a JPG, PNG or PDF.");
      return;
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(
        `That file is larger than ${MAX_MB} MB. Please upload a smaller scan or photo.`,
      );
      return;
    }
    setError("");
    setFile(f);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!file) {
      setError("Please upload a photo or scan of your government ID.");
      return;
    }
    const phone = buildPhone(dial, phoneLocal);
    if (!/^\+\d{7,15}$/.test(phone)) {
      setError(
        "Please enter a valid phone number. The country code is added for you.",
      );
      return;
    }
    const ssnDigits = ssn.replace(/\D/g, "");
    if (isUS && ssnDigits.length !== 9) {
      setError("Please enter your 9-digit Social Security Number.");
      return;
    }
    const fd = new FormData();
    fd.set("legalName", legalName.trim());
    fd.set("dob", dob);
    fd.set("country", country);
    fd.set("phone", phone);
    fd.set("mothersMaidenName", maiden.trim());
    if (isUS) fd.set("ssn", ssnDigits);
    fd.set("idType", idType);
    fd.set("idDocument", file);
    setBusy(true);
    try {
      const res = await submitKyc(fd);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSubmitted();
    } catch {
      setError(
        "We couldn’t reach the server. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const badgeCls =
    kycStatus === "approved"
      ? "badge"
      : kycStatus === "pending"
        ? "badge pending"
        : "badge rejected";
  const statusLabel = kycStatus.replace(/^./, (s) => s.toUpperCase());

  return (
    <div className="content-grid">
      <section className="panel form-panel">
        <div className="panel-head">
          <h3>Your identity details</h3>
          <span className={badgeCls}>{statusLabel}</span>
        </div>

        {kycStatus === "approved" ? (
          <div className="notice">
            You’re verified. There’s nothing more to do here.
          </div>
        ) : (
          <form onSubmit={onSubmit}>
            <p className="form-intro">
              Enter your details exactly as they appear on your
              government-issued ID. A specialist reviews every submission.
            </p>
            {error && <div className="notice error">{error}</div>}

            <label>
              Legal name
              <input
                placeholder="As shown on your ID"
                required
                minLength={2}
                autoComplete="name"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
              />
            </label>

            <label>
              Date of birth
              <input
                type="date"
                required
                max={eighteenYearsAgo()}
                autoComplete="bday"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </label>

            <label>
              Country or region
              <select
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                autoComplete="country-name"
              >
                <option value="">Select your country</option>
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Phone number
              <span className="phone-wrap">
                <span className={`dial ${dial ? "" : "empty"}`}>
                  {dial || "+"}
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  disabled={!country}
                  placeholder={
                    country
                      ? "Your number, without the country code"
                      : "Select a country first"
                  }
                  autoComplete="tel-national"
                  value={phoneLocal}
                  onChange={(e) => setPhoneLocal(e.target.value)}
                />
              </span>
              <small className="field-note">
                {dial
                  ? `We add ${dial} for you. Just type your number.`
                  : "The country code is added when you choose a country."}
              </small>
            </label>

            {isUS && (
              <label>
                Social Security Number
                <span className="ssn-wrap">
                  <input
                    type={showSsn ? "text" : "password"}
                    inputMode="numeric"
                    placeholder="XXX-XX-XXXX"
                    autoComplete="off"
                    required
                    value={ssn}
                    onChange={(e) => setSsn(formatSsn(e.target.value))}
                  />
                  <button type="button" onClick={() => setShowSsn((s) => !s)}>
                    {showSsn ? "Hide" : "Show"}
                  </button>
                </span>
                <small className="field-note">
                  Required for U.S. residents. We only use it to verify your
                  identity.
                </small>
              </label>
            )}

            <label>
              Mother’s maiden name
              <input
                required
                minLength={2}
                autoComplete="off"
                value={maiden}
                onChange={(e) => setMaiden(e.target.value)}
              />
              <small className="field-note">
                Used as an extra identity check.
              </small>
            </label>

            <label>
              Type of ID
              <select
                value={idType}
                onChange={(e) => setIdType(e.target.value)}
              >
                {ID_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>

            <label
              className={`dropzone ${drag ? "drag" : ""} ${file ? "has-file" : ""}`}
              onDragOver={(e: DragEvent) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e: DragEvent) => {
                e.preventDefault();
                setDrag(false);
                pick(e.dataTransfer.files?.[0]);
              }}
            >
              <input
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                onChange={(e) => pick(e.target.files?.[0])}
              />
              {file ? (
                <span className="dz-file">
                  {preview ? (
                    <img src={preview} alt="Preview of your ID" />
                  ) : (
                    <span className="dz-pdf">PDF</span>
                  )}
                  <span>
                    <b>{file.name}</b>
                    <small>
                      {(file.size / 1024 / 1024).toFixed(2)} MB. Click to
                      replace.
                    </small>
                  </span>
                </span>
              ) : (
                <span className="dz-empty">
                  <span className="qr-icon" aria-hidden="true">
                    ⇪
                  </span>
                  <b>Upload your government ID</b>
                  <small>
                    Drag a file here or click to browse. JPG, PNG or PDF, up to{" "}
                    {MAX_MB} MB. Make sure all four corners are visible.
                  </small>
                </span>
              )}
            </label>

            <div className="notice">
              Your details are sent over an encrypted connection and used only
              to verify your identity. Never email your documents to anyone.
            </div>

            <button className="button button-green" disabled={busy}>
              {busy ? "Submitting…" : "Submit for review →"}
            </button>
          </form>
        )}
      </section>

      <aside className="panel">
        <div className="panel-head">
          <h3>Why we verify</h3>
        </div>
        <div className="help-card">
          <h4>One small step. More peace of mind.</h4>
          <p>
            Identity checks help prevent fraud and keep your account secure.
            Your information is handled with care and is only used for
            verification.
          </p>
        </div>
        <div className="activity-row">
          <span className="activity-icon">✓</span>
          <span className="activity-copy">
            <b>Usually reviewed within one business day</b>
            <span>We’ll update your dashboard when there’s news.</span>
          </span>
        </div>
      </aside>
    </div>
  );
}
