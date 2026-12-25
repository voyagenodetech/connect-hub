"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import {
  deleteNews,
  deleteUser,
  inviteUser,
  publishNews,
  reviewKyc,
  reviewLoan,
  reviewWithdrawal,
} from "@/app/actions";
import type { LoanRecord, NewsRecord } from "@/lib/db";
import AdminPasswordForm from "@/components/admin-password-form";
import ThemeToggle from "@/components/theme-toggle";
import type { AssetRow } from "@/lib/loan-assets";
import type { KycUser } from "@/components/kyc-details";
import KycDetails from "@/components/kyc-details";
import AssetManager from "@/components/asset-manager";
import type { ActionResult } from "@/lib/action-result";

type Account = KycUser;

const nav = [
  ["overview", "⌂", "Overview"],
  ["applications", "▤", "Loan applications"],
  ["users", "♙", "Users & KYC"],
  ["withdrawals", "⇧", "Withdrawals"],
  ["news", "▧", "News & updates"],
  ["assets", "◈", "Assets"],
  ["settings", "⚙", "Settings"],
];
const money = (n: string | number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number(n));
const day = (d: string) =>
  new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export default function AdminDashboard({
  name,
  loans,
  users,
  withdrawals,
  news,
  assets,
  dbReady,
}: {
  name: string;
  loans: LoanRecord[];
  users: Account[];
  withdrawals: {
    id: string;
    amount: string;
    asset: string;
    wallet_address: string;
    status: string;
    created_at: string;
    full_name: string;
    email: string;
  }[];
  news: NewsRecord[];
  assets: AssetRow[];
  dbReady: boolean;
}) {
  const router = useRouter();
  const [section, setSection] = useState("overview"),
    [sidebarOpen, setSidebarOpen] = useState(false),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  async function send(
    action: (fd: FormData) => Promise<unknown>, // was Promise<void>
    e: FormEvent<HTMLFormElement>,
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setNotice("");
    setError(false);
    try {
      const res = (await action(new FormData(form))) as
        | ActionResult
        | undefined;
      if (res && !res.ok) throw new Error(res.error); // ← new
      form.reset();
      setNotice("Saved successfully.");
      router.refresh();
    } catch (err) {
      setError(true);
      setNotice(
        err instanceof Error ? err.message : "Could not save this change.",
      );
    } finally {
      setBusy(false);
    }
  }
  const title = nav.find((n) => n[0] === section)?.[2] ?? "Overview",
    pending = loans.filter((l) => l.status === "pending").length;
  return (
    <div className={`app-shell ${sidebarOpen ? "sidebar-open" : ""}`}>
      <button
        className="sidebar-backdrop"
        aria-label="Close navigation"
        onClick={() => setSidebarOpen(false)}
        tabIndex={sidebarOpen ? 0 : -1}
      />
      <aside className="sidebar" id="admin-sidebar">
        <Link className="brand" href="/">
          <span className="brand-mark">c</span> Connect Hub
        </Link>
        <div className="workspace-label">ADMIN CONSOLE</div>
        <div className="nav-list">
          {nav.map(([id, icon, label]) => (
            <button
              key={id}
              onClick={() => {
                setSection(id);
                setSidebarOpen(false);
              }}
              className={`nav-item ${section === id ? "active" : ""}`}
            >
              <span className="nav-icon">{icon}</span>
              {label}
              {id === "applications" && pending > 0 && (
                <span className="badge pending" style={{ marginLeft: "auto" }}>
                  {pending}
                </span>
              )}
            </button>
          ))}
          <Link
            href="/dashboard"
            className="nav-item"
            onClick={() => setSidebarOpen(false)}
          >
            <span className="nav-icon">↩</span>Borrower view
          </Link>
        </div>
        <div className="nav-bottom">
          <div className="sidebar-help">
            <b>Administrator access</b>
            <p>
              Reviews and account data are visible to authorized staff only.
            </p>
          </div>
          <div className="profile-mini">
            <span className="profile-avatar">{name.charAt(0)}</span>
            <div>
              <b>{name}</b>
              <span>Administrator</span>
            </div>
            <UserButton />
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="workspace-top">
          <button
            className="sidebar-toggle"
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={sidebarOpen}
            aria-controls="admin-sidebar"
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <span aria-hidden="true">{sidebarOpen ? "×" : "☰"}</span>
          </button>
          <div className="crumb">
            Admin console&nbsp; / &nbsp;<b>{title}</b>
          </div>
          <div className="top-user">
            <span className="greeting">Connect Hub operations</span>
            <ThemeToggle />
            <UserButton />
          </div>
        </header>
        <main className="workspace-content">
          {notice && (
            <div className={`notice ${error ? "error" : ""}`}>{notice}</div>
          )}
          {!dbReady && (
            <div className="notice">
              PostgreSQL is not configured yet. Add DATABASE_URL and run the
              Prisma migrations to enable records and review actions.
            </div>
          )}
          {section === "overview" && (
            <>
              <div className="page-title-row">
                <div>
                  <div className="eyebrow-small">OPERATIONS OVERVIEW</div>
                  <h1>Welcome back, {name}</h1>
                  <p>Here’s a clear view of your lending activity.</p>
                </div>
                <button
                  onClick={() => setSection("applications")}
                  className="button-green"
                >
                  Review applications →
                </button>
              </div>
              <div className="stats-grid">
                <Stat
                  icon="♙"
                  label="Registered users"
                  value={users.length.toString()}
                  foot="Accounts in the platform"
                />
                <Stat
                  icon="▤"
                  label="Applications"
                  value={loans.length.toString()}
                  foot="All submitted loan requests"
                />
                <Stat
                  icon="◷"
                  label="Awaiting review"
                  value={pending.toString()}
                  foot="Applications need a decision"
                />
                <Stat
                  icon="▧"
                  label="Published updates"
                  value={news.length.toString()}
                  foot="Homepage news posts"
                />
              </div>
              <div className="dash-columns">
                <section className="panel">
                  <div className="panel-head">
                    <h3>Needs your attention</h3>
                    <button onClick={() => setSection("applications")}>
                      All applications →
                    </button>
                  </div>
                  {loans
                    .filter((l) => l.status === "pending")
                    .slice(0, 5)
                    .map((l) => (
                      <LoanReview
                        key={l.id}
                        loan={l}
                        onSubmit={send}
                        busy={busy}
                      />
                    ))}
                  {pending === 0 && (
                    <div className="empty-state">
                      You’re all caught up. New applications will appear here.
                    </div>
                  )}
                </section>
                <section className="panel">
                  <div className="panel-head">
                    <h3>Latest activity</h3>
                  </div>
                  {users.slice(0, 5).map((u) => (
                    <div className="activity-row" key={u.id}>
                      <span className="activity-icon">♙</span>
                      <span className="activity-copy">
                        <b>{u.full_name || u.email || "New user"}</b>
                        <span>
                          Joined {day(u.created_at)} · KYC {u.kyc_status}
                        </span>
                      </span>
                    </div>
                  ))}
                  {users.length === 0 && (
                    <div className="empty-state">
                      User activity appears here.
                    </div>
                  )}
                </section>
              </div>
              <section className="panel" style={{ marginTop: 15 }}>
                <div className="panel-head">
                  <h3>Recent applications</h3>
                  <button onClick={() => setSection("applications")}>
                    View queue →
                  </button>
                </div>
                <LoanTable
                  loans={loans.slice(0, 6)}
                  onSubmit={send}
                  busy={busy}
                />
              </section>
            </>
          )}
          {section === "applications" && (
            <>
              <PageTitle
                title="Loan applications"
                kicker="UNDERWRITING QUEUE"
                desc="Review each request and record a clear decision."
              />
              <div className="panel">
                <LoanTable loans={loans} onSubmit={send} busy={busy} />
              </div>
            </>
          )}
          {section === "users" && (
            <>
              <PageTitle
                title="Users & identity checks"
                kicker="CUSTOMER DIRECTORY"
                desc="Invite customers, review identity checks, and manage accounts."
              />
              <section
                className="panel form-panel"
                style={{ marginBottom: 15 }}
              >
                <div className="panel-head">
                  <h3>Invite a user</h3>
                </div>
                <p className="form-intro">
                  Clerk will email an invitation link so the user can create
                  their account securely.
                </p>
                <form
                  className="form-row"
                  onSubmit={(e) => send(inviteUser, e)}
                >
                  <label>
                    Email address
                    <input
                      name="email"
                      type="email"
                      placeholder="borrower@example.com"
                      required
                    />
                  </label>
                  <button className="button-green" disabled={busy}>
                    {busy ? "Sending…" : "Send invitation →"}
                  </button>
                </form>
              </section>
              <div className="panel">
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>USER / EMAIL</th>
                        <th>JOINED</th>
                        <th>LEGAL NAME</th>
                        <th>DATE OF BIRTH</th>
                        <th>COUNTRY</th>
                        <th>KYC STATUS / REVIEW</th>
                        <th>ACCOUNT</th>
                        <th>PHONE</th>
                        <th>DETAILS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <b>{u.full_name || "—"}</b>
                            <br />
                            <small>
                              {u.email} · {u.id.slice(0, 12)}…
                            </small>
                          </td>
                          <td>{day(u.created_at)}</td>
                          <td>{u.legal_name || "—"}</td>
                          <td>{u.date_of_birth || "—"}</td>
                          <td>{u.country || "—"}</td>
                          <td>
                            {u.kyc_id && u.kyc_status === "pending" ? (
                              <KycReview
                                id={u.kyc_id}
                                onSubmit={send}
                                busy={busy}
                              />
                            ) : (
                              <Badge status={u.kyc_status} />
                            )}
                          </td>
                          <td>
                            <form
                              className="admin-actions"
                              onSubmit={(e) => {
                                if (
                                  !window.confirm(
                                    `Permanently delete ${u.email || "this account"} and its borrower records?`,
                                  )
                                ) {
                                  e.preventDefault();
                                  return;
                                }
                                void send(deleteUser, e);
                              }}
                            >
                              <input type="hidden" name="userId" value={u.id} />
                              <button disabled={busy}>Delete user</button>
                            </form>
                          </td>
                          <td>{u.phone || "—"}</td>
                          <td>
                            <KycDetails u={u} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {users.length === 0 && (
                    <div className="empty-state">No registered users yet.</div>
                  )}
                </div>
              </div>
              <p className="form-intro">
                Deleting a user removes their Clerk login and borrower records.
                Published news is retained.
              </p>
            </>
          )}
          {section === "withdrawals" && (
            <>
              <PageTitle
                title="Withdrawal requests"
                kicker="PAYOUT OPERATIONS"
                desc="Review destination addresses and track manual payout processing."
              />
              <div className="panel">
                <WithdrawalTable
                  rows={withdrawals}
                  onSubmit={send}
                  busy={busy}
                />
              </div>
              <p className="form-intro">
                Changing a request to Processing or Completed only updates its
                status. It does not initiate a blockchain transfer.
              </p>
            </>
          )}
          {section === "news" && (
            <>
              <PageTitle
                title="News & updates"
                kicker="HOMEPAGE CONTENT"
                desc="Publish a short update for everyone visiting Connect Hub."
              />
              <div className="content-grid">
                <section className="panel form-panel">
                  <div className="panel-head">
                    <h3>Write an update</h3>
                  </div>
                  <form onSubmit={(e) => send(publishNews, e)}>
                    <label>
                      Headline
                      <input
                        name="title"
                        maxLength={140}
                        minLength={5}
                        placeholder="A clear, useful headline"
                        required
                      />
                    </label>
                    <label>
                      Update
                      <textarea
                        name="body"
                        maxLength={5000}
                        minLength={10}
                        placeholder="Share a product update or helpful announcement."
                        required
                      />
                    </label>
                    <button className="button-green" disabled={busy}>
                      {busy ? "Publishing…" : "Publish to homepage →"}
                    </button>
                  </form>
                </section>
                <section className="panel">
                  <div className="panel-head">
                    <h3>Published updates</h3>
                  </div>
                  {news.map((n) => (
                    <div key={n.id} className="activity-row">
                      <span className="activity-icon">▧</span>
                      <span className="activity-copy">
                        <b>{n.title}</b>
                        <span>
                          {day(n.created_at)} · {n.body.slice(0, 75)}
                          {n.body.length > 75 ? "…" : ""}
                        </span>
                      </span>
                      <form
                        className="admin-actions"
                        onSubmit={(e) => {
                          if (
                            !window.confirm(
                              `Delete “${n.title}” from the homepage?`,
                            )
                          ) {
                            e.preventDefault();
                            return;
                          }
                          void send(deleteNews, e);
                        }}
                      >
                        <input type="hidden" name="id" value={n.id} />
                        <button disabled={busy}>Delete</button>
                      </form>
                    </div>
                  ))}
                  {news.length === 0 && (
                    <div className="empty-state">
                      Published updates will appear here.
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          {section === "assets" && (
            <>
              <PageTitle
                title="Assets"
                kicker="LENDING MARKETS"
                desc="Edit the figures borrowers see, and add or remove assets (up to 20)."
              />
              <AssetManager assets={assets} />
            </>
          )}

          {section === "settings" && (
            <>
              <PageTitle
                title="Administrator settings"
                kicker="ACCOUNT SECURITY"
                desc="Manage your admin sign-in and keep this workspace secure."
              />
              <div className="content-grid">
                <section className="panel form-panel">
                  <div className="panel-head">
                    <h3>Change password</h3>
                    <UserButton />
                  </div>
                  <p className="form-intro">
                    Update your password here. We’ll sign out your other active
                    sessions after the change.
                  </p>
                  <AdminPasswordForm />
                  <div className="notice" style={{ marginTop: 14 }}>
                    Admin access is granted through Clerk metadata. Only an
                    authorized owner can grant or remove the admin role.
                  </div>
                </section>
                <section className="panel">
                  <div className="panel-head">
                    <h3>Review principles</h3>
                  </div>
                  <div className="help-card">
                    <h4>Keep decisions clear</h4>
                    <p>
                      Record a short reason with each decline so the borrower
                      can understand what to do next. Only grant admin access to
                      staff who need customer data.
                    </p>
                  </div>
                </section>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
function Stat({
  icon,
  label,
  value,
  foot,
}: {
  icon: string;
  label: string;
  value: string;
  foot: string;
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-bottom">{foot}</div>
    </div>
  );
}
function PageTitle({
  title,
  kicker,
  desc,
}: {
  title: string;
  kicker: string;
  desc: string;
}) {
  return (
    <div className="page-title-row">
      <div>
        <div className="eyebrow-small">{kicker}</div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
    </div>
  );
}
function Badge({ status }: { status: string }) {
  const positive = ["approved", "completed"].includes(status),
    pending = ["pending", "processing", "not started"].includes(status);
  return (
    <span
      className={`badge ${positive ? "" : pending ? "pending" : "rejected"}`}
    >
      {status.replace(/^./, (s) => s.toUpperCase())}
    </span>
  );
}
function LoanTable({
  loans,
  onSubmit,
  busy,
}: {
  loans: LoanRecord[];
  onSubmit: (
    a: (fd: FormData) => Promise<unknown>,
    e: FormEvent<HTMLFormElement>,
  ) => void;
  busy: boolean;
}) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>APPLICANT</th>
            <th>LOAN</th>
            <th>LOAN ASSET</th>
            <th>COLLATERAL</th>
            <th>TERM</th>
            <th>RECEIVING ADDRESS</th>
            <th>SUBMITTED</th>
            <th>STATUS / DECISION</th>
          </tr>
        </thead>
        <tbody>
          {loans.map((l) => (
            <tr key={l.id}>
              <td>
                <b>{l.full_name || "Borrower"}</b>
                <br />
                <small>{l.email}</small>
              </td>
              <td>
                <b>{money(l.amount)}</b>
              </td>
              <td>{l.asset}</td>
              <td>
                {l.collateral_amount} {l.collateral_asset}
              </td>
              <td>{l.term_months} mo.</td>
              <td>
                <WalletEvidence loan={l} />
              </td>
              <td>{day(l.created_at)}</td>
              <td>
                {l.status === "pending" ? (
                  <LoanReview loan={l} onSubmit={onSubmit} busy={busy} />
                ) : (
                  <Badge status={l.status} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {loans.length === 0 && (
        <div className="empty-state">No applications to review.</div>
      )}
    </div>
  );
}
function LoanReview({
  loan,
  onSubmit,
  busy,
}: {
  loan: LoanRecord;
  onSubmit: (
    a: (fd: FormData) => Promise<unknown>,
    e: FormEvent<HTMLFormElement>,
  ) => void;
  busy: boolean;
}) {
  return (
    <div className="activity-row loan-review-row">
      <span className="activity-icon">↗</span>
      <span className="activity-copy">
        <b>
          {money(loan.amount)} · {loan.full_name || "Borrower"}
        </b>
        <span>
          {loan.email} · {loan.term_months} months · {day(loan.created_at)}
        </span>
        <span>{loan.purpose}</span>
        <WalletEvidence loan={loan} />
      </span>
      <form className="admin-actions" onSubmit={(e) => onSubmit(reviewLoan, e)}>
        <input type="hidden" name="id" value={loan.id} />
        <input type="hidden" name="status" value="approved" />
        <input type="hidden" name="note" value="Application approved" />
        <button disabled={busy}>Approve</button>
      </form>
      <form className="admin-actions" onSubmit={(e) => onSubmit(reviewLoan, e)}>
        <input type="hidden" name="id" value={loan.id} />
        <input type="hidden" name="status" value="declined" />
        <input
          type="hidden"
          name="note"
          value="Please contact support for next steps."
        />
        <button disabled={busy}>Decline</button>
      </form>
    </div>
  );
}
function KycReview({
  id,
  onSubmit,
  busy,
}: {
  id: string;
  onSubmit: (
    a: (fd: FormData) => Promise<unknown>,
    e: FormEvent<HTMLFormElement>,
  ) => void;
  busy: boolean;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
      <span className="badge pending">Pending</span>
      <form className="admin-actions" onSubmit={(e) => onSubmit(reviewKyc, e)}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="status" value="approved" />
        <button disabled={busy}>Verify</button>
      </form>
      <form className="admin-actions" onSubmit={(e) => onSubmit(reviewKyc, e)}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="status" value="rejected" />
        <button disabled={busy}>Reject</button>
      </form>
    </div>
  );
}
function WithdrawalTable({
  rows,
  onSubmit,
  busy,
}: {
  rows: {
    id: string;
    amount: string;
    asset: string;
    wallet_address: string;
    status: string;
    created_at: string;
    full_name: string;
    email: string;
  }[];
  onSubmit: (
    a: (fd: FormData) => Promise<unknown>,
    e: FormEvent<HTMLFormElement>,
  ) => void;
  busy: boolean;
}) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>USER</th>
            <th>AMOUNT</th>
            <th>ASSET</th>
            <th>DESTINATION</th>
            <th>REQUESTED</th>
            <th>STATUS / NEXT STEP</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => (
            <tr key={w.id}>
              <td>
                <b>{w.full_name || "Borrower"}</b>
                <br />
                <small>{w.email}</small>
              </td>
              <td>{money(w.amount)}</td>
              <td>{w.asset}</td>
              <td>
                <CopyAddress address={w.wallet_address} />
              </td>
              <td>{day(w.created_at)}</td>
              <td>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Badge status={w.status} />
                  {w.status === "pending" && (
                    <WithdrawalAction
                      id={w.id}
                      status="processing"
                      label="Mark processing"
                      onSubmit={onSubmit}
                      busy={busy}
                    />
                  )}
                  {w.status === "processing" && (
                    <WithdrawalAction
                      id={w.id}
                      status="completed"
                      label="Mark complete"
                      onSubmit={onSubmit}
                      busy={busy}
                    />
                  )}
                  {["pending", "processing"].includes(w.status) && (
                    <WithdrawalAction
                      id={w.id}
                      status="declined"
                      label="Decline"
                      onSubmit={onSubmit}
                      busy={busy}
                    />
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && (
        <div className="empty-state">No withdrawal requests yet.</div>
      )}
    </div>
  );
}
function CopyAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div
      style={{ display: "flex", alignItems: "center", gap: 6 }}
      title={address}
    >
      <span>
        {address.slice(0, 9)}…{address.slice(-5)}
      </span>
      <button
        type="button"
        className="button-outline"
        aria-label="Copy full wallet address"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(address);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function WalletEvidence({ loan }: { loan: LoanRecord }) {
  return (
    <div className="wallet-evidence">
      <CopyAddress address={loan.wallet_address} />
      {loan.has_qr && (
        <a
          className="qr-thumb"
          href={`/api/admin/loan-qr/${loan.id}`}
          target="_blank"
          rel="noreferrer"
          title="QR code uploaded by the borrower"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/admin/loan-qr/${loan.id}`}
            alt="Wallet QR code uploaded by the borrower"
          />
        </a>
      )}
    </div>
  );
}
function WithdrawalAction({
  id,
  status,
  label,
  onSubmit,
  busy,
}: {
  id: string;
  status: string;
  label: string;
  onSubmit: (
    a: (fd: FormData) => Promise<unknown>,
    e: FormEvent<HTMLFormElement>,
  ) => void;
  busy: boolean;
}) {
  return (
    <form
      className="admin-actions"
      onSubmit={(e) => onSubmit(reviewWithdrawal, e)}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button disabled={busy}>{label}</button>
    </form>
  );
}
