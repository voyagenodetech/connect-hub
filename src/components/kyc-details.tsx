"use client";

import { useRef, useState } from "react";
import { revealKycSecrets } from "@/app/actions";

export type KycUser = {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
  kyc_status: string;
  legal_name: string | null;
  date_of_birth: string | null;
  country: string | null;
  kyc_id: string | null;
  phone: string | null;
  id_type: string | null;
  ssn_last4: string | null;
  has_ssn: boolean;
  has_maiden: boolean;
  doc_mime: string | null;
  kyc_created_at: string | null;
};

const day = (d: string) =>
  new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const fmtSsn = (s: string) =>
  s.length === 9 ? `${s.slice(0, 3)}-${s.slice(3, 5)}-${s.slice(5)}` : s;

export default function KycDetails({ u }: { u: KycUser }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [secrets, setSecrets] = useState<{
    ssn: string | null;
    mothersMaidenName: string | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (!u.kyc_id) return <span className="muted-dash">—</span>;

  async function reveal() {
    setBusy(true);
    setErr("");
    try {
      const res = await revealKycSecrets(u.kyc_id!);
      if (!res.ok) throw new Error(res.error);
      setSecrets(res.data);
    } catch (e) {
      setErr(
        e instanceof Error ? e.message : "Could not reveal these details.",
      );
    } finally {
      setBusy(false);
    }
  }

  const isImage = u.doc_mime?.startsWith("image/");
  const row = (label: string, value: React.ReactNode) => (
    <div className="kd-row">
      <span>{label}</span>
      <b>{value || "—"}</b>
    </div>
  );

  return (
    <>
      <button
        type="button"
        className="button button-outline button-small"
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        Details
      </button>
      <dialog
        ref={ref}
        className="asset-dialog kyc-dialog"
        onClose={() => {
          setOpen(false);
          setSecrets(null); // never keep revealed data around after closing
          setErr("");
        }}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
      >
        {open && (
          <div className="kd">
            <div className="panel-head">
              <h3>KYC details · {u.legal_name || u.full_name || u.email}</h3>
              <button
                type="button"
                onClick={() => ref.current?.close()}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="kd-grid">
              <section>
                <h4>Account</h4>
                {row("Name on account", u.full_name)}
                {row("Email", u.email)}
                {row("Joined", day(u.created_at))}
                {row("User id", <code>{u.id}</code>)}
              </section>

              <section>
                <h4>Identity</h4>
                {row(
                  "Status",
                  <span
                    className={`badge ${u.kyc_status === "approved" ? "" : u.kyc_status === "pending" ? "pending" : "rejected"}`}
                  >
                    {u.kyc_status}
                  </span>,
                )}
                {row("Legal name", u.legal_name)}
                {row("Date of birth", u.date_of_birth)}
                {row("Country", u.country)}
                {row("Phone", u.phone)}
                {row(
                  "Submitted",
                  u.kyc_created_at ? day(u.kyc_created_at) : null,
                )}
              </section>

              <section className="kd-wide">
                <h4>Sensitive details</h4>
                {secrets ? (
                  <>
                    {row(
                      "Social Security Number",
                      u.has_ssn
                        ? secrets.ssn
                          ? fmtSsn(secrets.ssn)
                          : "—"
                        : "Not required (non-US)",
                    )}
                    {row("Mother’s maiden name", secrets.mothersMaidenName)}
                  </>
                ) : (
                  <>
                    {row(
                      "Social Security Number",
                      u.has_ssn
                        ? `•••-••-${u.ssn_last4 ?? "••••"}`
                        : "Not required (non-US)",
                    )}
                    {row(
                      "Mother’s maiden name",
                      u.has_maiden ? "••••••••" : null,
                    )}
                    <div className="kd-reveal">
                      <button
                        type="button"
                        className="button button-green"
                        disabled={busy}
                        onClick={reveal}
                      >
                        {busy ? "Decrypting…" : "Reveal full details"}
                      </button>
                      <small>
                        Each reveal is recorded in the audit log with your name
                        and the time.
                      </small>
                    </div>
                  </>
                )}
                {err && <div className="notice error">{err}</div>}
              </section>

              <section className="kd-wide">
                <h4>Government ID ({u.id_type ?? "type not recorded"})</h4>
                {u.doc_mime ? (
                  isImage ? (
                    <a
                      href={`/api/admin/kyc-document/${u.kyc_id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="kd-id"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/admin/kyc-document/${u.kyc_id}`}
                        alt="Uploaded government ID"
                      />
                    </a>
                  ) : (
                    <a
                      className="button button-outline button-small"
                      href={`/api/admin/kyc-document/${u.kyc_id}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open PDF ↗
                    </a>
                  )
                ) : (
                  <p className="form-intro">
                    No ID file was uploaded with this submission.
                  </p>
                )}
              </section>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
