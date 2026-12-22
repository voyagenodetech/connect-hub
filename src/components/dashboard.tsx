"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { submitKyc, submitLoan, submitWithdrawal } from "@/app/actions";
import type { LoanRecord } from "@/lib/db";
import ThemeToggle from "@/components/theme-toggle";
import ProgressTracker from "@/components/progress-tracker";
import LoanApplyFlow from "@/components/loan-apply-flow";
import KycPanel from "@/components/kyc-panel";
import type { AssetRow } from "@/lib/loan-assets";
import { LOAN_LIMITS } from "@/lib/loan-config";
import {
  PortfolioHero,
  InsightRow,
  StatCard,
} from "@/components/dashboard-widgets";
import CollateralEstimator, {
  emptyDraft,
  type Draft,
} from "@/components/collateral-estimator";

type Withdrawal = {
  id: string;
  amount: string;
  asset: string;
  status: string;
  created_at: string;
};
const nav = [
  ["overview", "⌂", "Overview"],
  ["kyc", "◉", "Identity check"],
  ["loans", "↗", "My loans"],
  ["apply", "＋", "Apply for a loan"],
  ["withdraw", "⇧", "Withdrawals"],
  ["profile", "◎", "Profile settings"],
];
const money = (amount: string | number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number(amount));
const niceDate = (date: string) =>
  new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

export default function Dashboard({
  name,
  email,
  isAdmin,
  loans,
  kycStatus,
  withdrawals,
  assets,
  dbReady,
}: {
  name: string;
  email: string;
  isAdmin: boolean;
  loans: LoanRecord[];
  kycStatus: string;
  withdrawals: Withdrawal[];
  assets: AssetRow[];
  dbReady: boolean;
}) {
  const router = useRouter();
  const [section, setSection] = useState("overview"),
    [sidebarOpen, setSidebarOpen] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [applyKey, setApplyKey] = useState(0);
  const noticeText = notice;
  async function submit(
    action: (fd: FormData) => Promise<void>,
    e: FormEvent<HTMLFormElement>,
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setNotice("");
    setError(false);
    try {
      await action(new FormData(form));
      form.reset();
      setDraft(emptyDraft);
      setNotice("Submitted successfully. You can follow its status here.");
      router.refresh();
    } catch (err) {
      setError(true);
      setNotice(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const selectedName = nav.find(([id]) => id === section)?.[2] ?? "Overview";
  const approved = loans.filter((l) => l.status === "approved");
  const approvedTotal = approved.reduce((n, l) => n + Number(l.amount), 0);
  const pendingLoans = loans.filter((l) => l.status === "pending").length;
  const pendingWithdrawals = withdrawals.filter(
    (w) => w.status === "pending",
  ).length;
  const limitPct = Math.min(
    100,
    Math.round((approvedTotal / LOAN_LIMITS.max) * 100),
  );
  return (
    <div className={`app-shell ${sidebarOpen ? "sidebar-open" : ""}`}>
      <button
        className="sidebar-backdrop"
        aria-label="Close navigation"
        onClick={() => setSidebarOpen(false)}
        tabIndex={sidebarOpen ? 0 : -1}
      />
      <aside className="sidebar" id="dashboard-sidebar">
        <Link className="brand" href="/">
          <span className="brand-mark">c</span> Connect Hub
        </Link>
        <div className="workspace-label">YOUR ACCOUNT</div>
        <div className="nav-list">
          {nav.map(([id, icon, label]) => (
            <button
              key={id}
              onClick={() => {
                if (id === "apply") setApplyKey((k) => k + 1);
                setSection(id);
                setNotice("");
                setSidebarOpen(false);
              }}
              className={`nav-item ${section === id ? "active" : ""}`}
            >
              <span className="nav-icon">{icon}</span>
              {label}
            </button>
          ))}
          {isAdmin && (
            <Link
              className="nav-item"
              href="/admin"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="nav-icon">▦</span>Admin workspace
            </Link>
          )}
        </div>
        <div className="nav-bottom">
          <div className="sidebar-help">
            <b>Need a hand?</b>
            <p>Our team is here if you have questions about your account.</p>
            <Link href="/contact">Contact support ↗</Link>
          </div>
          <div className="profile-mini">
            <span className="profile-avatar">
              {name.charAt(0).toUpperCase()}
            </span>
            <div>
              <b>{name}</b>
              <span>Personal account</span>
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
            aria-controls="dashboard-sidebar"
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <span aria-hidden="true">{sidebarOpen ? "×" : "☰"}</span>
          </button>
          <div className="crumb">
            Workspace&nbsp; / &nbsp;<b>{selectedName}</b>
          </div>
          <div className="top-user">
            <span className="greeting">Good to see you, {name}</span>
            <ThemeToggle />
            <button className="icon-button" aria-label="Notifications">
              ♧<i className="notif-dot" />
            </button>
            <UserButton />
          </div>
        </header>
        <main className="workspace-content">
          {noticeText && (
            <div className={`notice ${error ? "error" : ""}`}>{noticeText}</div>
          )}
          {!dbReady && (
            <div className="notice">
              Your workspace is in preview mode. Add Clerk and PostgreSQL
              credentials to enable saved applications and reviews.
            </div>
          )}
          {section === "overview" && (
            <>
              <div className="page-title-row">
                <div>
                  <div className="eyebrow-small">MONDAY, DECEMBER 14, 2026</div>
                  <h1>Your overview</h1>
                  <p>Here’s what’s happening with your account.</p>
                </div>
                <button
                  className="button-green"
                  onClick={() => setSection("apply")}
                >
                  ＋ &nbsp; New loan application
                </button>
              </div>
              <PortfolioHero
                name={name}
                loans={loans}
                onApply={() => setSection("apply")}
                onWithdraw={() => setSection("withdraw")}
              />

              <section className="panel tracker-panel">
                <div className="panel-head">
                  <h3>Your progress</h3>
                  <span className="eyebrow-small">
                    From verification to approval
                  </span>
                </div>
                <ProgressTracker
                  kycStatus={kycStatus}
                  loans={loans}
                  onGo={setSection}
                />
              </section>
              <InsightRow loans={loans} />
              <div className="stats-grid">
                <StatCard
                  icon="↗"
                  label="Total borrowed"
                  value={money(approvedTotal)}
                  pill={{
                    text: `${approved.length} approved`,
                    tone: approved.length ? "up" : "flat",
                  }}
                  note="across approved loans"
                  progress={{
                    label: "Of the $1,000,000 maximum",
                    pct: limitPct,
                    right: `${limitPct}%`,
                  }}
                />
                <StatCard
                  icon="◈"
                  label="Active loans"
                  value={String(approved.length).padStart(2, "0")}
                  pill={{
                    text: `${pendingLoans} pending`,
                    tone: pendingLoans ? "warn" : "flat",
                  }}
                  note="awaiting review"
                />
                <StatCard
                  icon="◉"
                  label="Identity check"
                  value={title(kycStatus)}
                  pill={{
                    text:
                      kycStatus === "approved"
                        ? "Verified"
                        : kycStatus === "pending"
                          ? "In review"
                          : "Not started",
                    tone:
                      kycStatus === "approved"
                        ? "up"
                        : kycStatus === "pending"
                          ? "warn"
                          : "flat",
                  }}
                  note={
                    kycStatus === "approved"
                      ? "You’re all set"
                      : "unlocks applications"
                  }
                />
                <StatCard
                  icon="⇧"
                  label="Withdrawals"
                  value={String(withdrawals.length).padStart(2, "0")}
                  pill={{
                    text: `${pendingWithdrawals} pending`,
                    tone: pendingWithdrawals ? "warn" : "flat",
                  }}
                  note="payout requests"
                />
              </div>
              <div className="dash-columns">
                <section className="panel">
                  <div className="panel-head">
                    <h3>Recent loan applications</h3>
                    <button onClick={() => setSection("loans")}>
                      View all →
                    </button>
                  </div>
                  {loans.length === 0 ? (
                    <div className="empty-state">
                      Your applications will appear here when you apply.
                    </div>
                  ) : (
                    loans
                      .slice(0, 3)
                      .map((l) => <LoanItem key={l.id} loan={l} />)
                  )}
                </section>
                <section className="panel">
                  <div className="panel-head">
                    <h3>Quick actions</h3>
                    <span className="eyebrow-small">YOUR NEXT STEP</span>
                  </div>
                  <div className="quick-grid">
                    <Quick
                      icon="◉"
                      title="Complete KYC"
                      detail="Verify your identity"
                      onClick={() => setSection("kyc")}
                    />
                    <Quick
                      icon="＋"
                      title="Apply for a loan"
                      detail="See your options"
                      onClick={() => setSection("apply")}
                    />
                    <Quick
                      icon="⇧"
                      title="Request a withdrawal"
                      detail="Manage payouts"
                      onClick={() => setSection("withdraw")}
                    />
                  </div>
                  <div
                    className="notice"
                    style={{ marginTop: 14, marginBottom: 0 }}
                  >
                    🔒 &nbsp; We’ll never ask for your wallet recovery phrase.
                  </div>
                </section>
              </div>
              <section className="panel" style={{ marginTop: 15 }}>
                <div className="panel-head">
                  <h3>Recent withdrawals</h3>
                  <button onClick={() => setSection("withdraw")}>
                    Manage withdrawals →
                  </button>
                </div>
                {withdrawals.length === 0 ? (
                  <div className="empty-state">No withdrawals to show yet.</div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>REQUEST</th>
                          <th>ASSET</th>
                          <th>DATE</th>
                          <th>STATUS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {withdrawals.map((w) => (
                          <tr key={w.id}>
                            <td>
                              <b>{money(w.amount)}</b>
                            </td>
                            <td>{w.asset}</td>
                            <td>{niceDate(w.created_at)}</td>
                            <td>
                              <Badge status={w.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
          {section === "kyc" && (
            <>
              <PageTitle
                kicker="ACCOUNT VERIFICATION"
                title="Identity check"
                desc="A quick verification helps protect your account and keeps lending fair."
              />
              <KycPanel
                kycStatus={kycStatus}
                onSubmitted={() => {
                  setError(false);
                  setNotice(
                    "Submitted successfully. We’ll update your dashboard when there’s news.",
                  );
                  router.refresh();
                }}
              />
            </>
          )}
          {section === "loans" && (
            <>
              <PageTitle
                kicker="YOUR BORROWING"
                title="My loans"
                desc="Track applications, approved loans, and the next step in your journey."
                action={
                  <button
                    className="button-green"
                    onClick={() => setSection("apply")}
                  >
                    ＋ &nbsp; New application
                  </button>
                }
              />
              <section className="panel">
                {loans.length === 0 ? (
                  <div className="empty-state">
                    No loan applications yet. When you’re ready, explore your
                    options.
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>APPLICATION</th>
                          <th>ASSET</th>
                          <th>TERM</th>
                          <th>WALLET</th>
                          <th>SUBMITTED</th>
                          <th>STATUS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loans.map((l) => (
                          <tr key={l.id}>
                            <td>
                              <b>{money(l.amount)}</b>
                              <br />
                              <small>#{l.id}</small>
                            </td>
                            <td>{l.asset}</td>
                            <td>{l.term_months} months</td>
                            <td title={l.wallet_address}>
                              {l.wallet_address.slice(0, 9)}…
                              {l.wallet_address.slice(-5)}
                            </td>
                            <td>{niceDate(l.created_at)}</td>
                            <td>
                              <Badge status={l.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
          {section === "apply" && (
            <LoanApplyFlow
              key={applyKey}
              loans={loans}
              assets={assets}
              onSubmitted={() => {
                setSection("loans");
                setError(false);
                setNotice(
                  "Application submitted. You can follow its status here.",
                );
                router.refresh();
              }}
            />
          )}
          {section === "withdraw" && (
            <>
              <PageTitle
                kicker="PAYOUTS & TRANSFERS"
                title="Withdrawals"
                desc="Request a payout to a wallet address you control."
              />
              <div className="content-grid">
                <section className="panel form-panel">
                  <div className="panel-head">
                    <h3>New withdrawal request</h3>
                  </div>
                  <form onSubmit={(e) => submit(submitWithdrawal, e)}>
                    <label>
                      Amount (USD)
                      <input
                        name="amount"
                        type="number"
                        min="1"
                        step="0.01"
                        placeholder="250.00"
                        required
                      />
                    </label>
                    <div className="form-row">
                      <label>
                        Asset
                        <select
                          name="asset"
                          defaultValue={assets.find((a) => a.borrowable)?.id}
                        >
                          {assets
                            .filter((a) => a.borrowable)
                            .map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.id}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label>
                        Receiving wallet
                        <input
                          name="wallet"
                          minLength={16}
                          placeholder="Your wallet address"
                          required
                        />
                      </label>
                    </div>
                    <div className="notice">
                      Withdrawal requests are reviewed before processing.
                      Network fees and delivery times depend on the selected
                      asset and network.
                    </div>
                    <button className="button-green" disabled={busy}>
                      {busy ? "Submitting…" : "Request withdrawal →"}
                    </button>
                  </form>
                </section>
                <section className="panel">
                  <div className="panel-head">
                    <h3>Request history</h3>
                  </div>
                  {withdrawals.length === 0 ? (
                    <div className="empty-state">
                      Your requests will appear here.
                    </div>
                  ) : (
                    withdrawals.map((w) => (
                      <div className="activity-row" key={w.id}>
                        <span className="activity-icon">⇧</span>
                        <span className="activity-copy">
                          <b>
                            {money(w.amount)} · {w.asset}
                          </b>
                          <span>{niceDate(w.created_at)}</span>
                        </span>
                        <Badge status={w.status} />
                      </div>
                    ))
                  )}
                </section>
              </div>
            </>
          )}
          {section === "profile" && (
            <>
              <PageTitle
                kicker="ACCOUNT PREFERENCES"
                title="Profile settings"
                desc="Manage your personal account and sign-in details."
              />
              <div className="content-grid">
                <section className="panel">
                  <div className="panel-head">
                    <h3>Personal details</h3>
                  </div>
                  <div className="activity-row">
                    <span className="activity-icon">◎</span>
                    <span className="activity-copy">
                      <b>{name}</b>
                      <span>Display name</span>
                    </span>
                  </div>
                  <div className="activity-row">
                    <span className="activity-icon">✉</span>
                    <span className="activity-copy">
                      <b>{email || "Email not available"}</b>
                      <span>Primary email</span>
                    </span>
                  </div>
                  <p className="form-intro">
                    Use the account menu to update your name, email, password,
                    and multi-factor authentication settings.
                  </p>
                  <UserButton />
                  <div style={{ marginTop: 18 }}>
                    <button
                      className="button-outline"
                      onClick={() =>
                        setNotice(
                          "Choose your avatar above, then select Manage account to edit profile and security settings.",
                        )
                      }
                    >
                      How to edit your profile
                    </button>
                  </div>
                </section>
                <aside className="panel">
                  <div className="panel-head">
                    <h3>Sign-in & security</h3>
                  </div>
                  <div className="help-card">
                    <h4>Your account is secured by Clerk</h4>
                    <p>
                      Manage password changes, email verification, and available
                      multi-factor options in your account profile.
                    </p>
                  </div>
                  <div className="notice" style={{ marginTop: 13 }}>
                    For extra security, use a unique password and turn on
                    multi-factor authentication in your account settings.
                  </div>
                </aside>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function title(s: string) {
  return s
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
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
function Badge({ status }: { status: string }) {
  const cls = ["approved", "completed"].includes(status)
    ? "badge"
    : ["pending", "processing"].includes(status)
      ? "badge pending"
      : "badge rejected";
  return <span className={cls}>{title(status)}</span>;
}
function LoanItem({ loan }: { loan: LoanRecord }) {
  return (
    <div className="activity-row">
      <span className="activity-icon">↗</span>
      <span className="activity-copy">
        <b>
          {money(loan.amount)} {loan.asset}
        </b>
        <span>
          {loan.collateral_amount} {loan.collateral_asset} collateral ·{" "}
          {loan.term_months} month term · {niceDate(loan.created_at)}
        </span>
      </span>
      <Badge status={loan.status} />
    </div>
  );
}
function Quick({
  icon,
  title,
  detail,
  onClick,
}: {
  icon: string;
  title: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button className="quick-card" onClick={onClick}>
      <span>{icon}</span>
      <b>{title}</b>
      <small>{detail}</small>
    </button>
  );
}
function PageTitle({
  kicker,
  title,
  desc,
  action,
}: {
  kicker: string;
  title: string;
  desc: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-title-row">
      <div>
        <div className="eyebrow-small">{kicker}</div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      {action}
    </div>
  );
}
