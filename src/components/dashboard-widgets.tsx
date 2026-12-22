"use client";

import { useId, useState } from "react";
import { useCryptoPrices, type Quotes, type Sym } from "./price-ticker";

type Loan = {
  id: string;
  amount: string | number;
  asset: string;
  status: string;
  collateral_asset: string;
  collateral_amount: string | number;
  wallet_address: string;
  created_at: string;
};

const SYMS: Sym[] = ["BTC", "ETH", "SOL"];
const COINS: Record<Sym, { name: string; glyph: string }> = {
  BTC: { name: "Bitcoin", glyph: "₿" },
  ETH: { name: "Ethereum", glyph: "Ξ" },
  SOL: { name: "Solana", glyph: "◎" },
};

const usd = (n: number, d = 0) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  }).format(n);

/* ───────── small pieces ───────── */

export function CoinChip({ sym }: { sym: Sym }) {
  return (
    <span className={`coin-chip c-${sym.toLowerCase()}`} aria-hidden="true">
      {COINS[sym].glyph}
    </span>
  );
}

export function Pill({
  tone = "flat",
  children,
}: {
  tone?: "up" | "down" | "warn" | "flat";
  children: React.ReactNode;
}) {
  return <span className={`pill ${tone}`}>{children}</span>;
}

function Delta({ change }: { change: number }) {
  const up = change >= 0;
  return (
    <Pill tone={up ? "up" : "down"}>
      {up ? "▲" : "▼"} {Math.abs(change).toFixed(1)}%
    </Pill>
  );
}

export function Sparkline({ values, up }: { values: number[]; up: boolean }) {
  const gid = useId().replace(/:/g, "");
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [
    (i / (values.length - 1)) * 100,
    28 - ((v - min) / span) * 24,
  ]);
  const line = pts
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const color = up ? "#10b981" : "#f43f5e";
  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      className="spark"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L100 32 L0 32 Z`} fill={`url(#${gid})`} />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StatCard({
  icon,
  label,
  value,
  pill,
  note,
  progress,
}: {
  icon: string;
  label: string;
  value: string;
  pill?: { text: string; tone?: "up" | "warn" | "flat" };
  note?: string;
  progress?: { label: string; pct: number; right: string };
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <div className="stat-value">{value}</div>
      {(pill || note) && (
        <div className="stat-row">
          {pill && <Pill tone={pill.tone}>{pill.text}</Pill>}
          {note && <span>{note}</span>}
        </div>
      )}
      {progress && (
        <div className="stat-progress">
          <div>
            <span>{progress.label}</span>
            <b>{progress.right}</b>
          </div>
          <div className="bar">
            <i
              style={{ width: `${Math.max(2, Math.min(100, progress.pct))}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────── position maths (informational) ───────── */

function position(loans: Loan[], quotes: Quotes, status: string) {
  const approved = loans.filter((l) => l.status === "approved");
  const proposed = approved.length === 0;
  const basis = proposed
    ? loans.filter((l) => l.status === "pending")
    : approved;
  const borrowed = basis.reduce((n, l) => n + Number(l.amount), 0);
  let value = 0;
  let missing = false;
  for (const l of basis) {
    const q = quotes[l.collateral_asset as Sym];
    if (q) value += q.price * Number(l.collateral_amount);
    else missing = true;
  }
  const ready = status === "ready" && basis.length > 0 && !missing && value > 0;
  return {
    approved,
    basis,
    proposed,
    borrowed,
    value,
    ltv: ready ? (borrowed / value) * 100 : null,
  };
}
type Position = ReturnType<typeof position>;

/* ───────── Portfolio hero ───────── */

export function PortfolioHero({
  name,
  loans,
  onApply,
  onWithdraw,
}: {
  name: string;
  loans: Loan[];
  onApply: () => void;
  onWithdraw: () => void;
}) {
  const { quotes, status } = useCryptoPrices();
  const p = position(loans, quotes, status);
  const first = name.split(" ")[0] || "there";
  const showProposed = p.proposed && p.basis.length > 0;
  return (
    <section className="pf-hero">
      <span className="pf-coin" aria-hidden="true">
        ₿
      </span>
      <div className="pf-top">
        <div>
          <div className="pf-kicker">
            <i /> {showProposed ? "Proposed borrowing" : "Total borrowed"}
          </div>
          <div className="pf-amount">{usd(p.borrowed)}</div>
          <p className="pf-sub">
            {loans.length === 0
              ? `Welcome, ${first}. Your portfolio starts with your first application.`
              : showProposed
                ? "Based on your pending applications."
                : `Across ${p.approved.length} approved loan${p.approved.length === 1 ? "" : "s"}.`}
          </p>
        </div>
        <div className="pf-chips">
          {SYMS.map((s) => {
            const q = quotes[s];
            return (
              <div className="pf-chip" key={s}>
                <CoinChip sym={s} />
                <div>
                  <b>{s}</b>
                  <span>{q ? usd(q.price) : "…"}</span>
                </div>
                {q && <Delta change={q.change} />}
              </div>
            );
          })}
        </div>
      </div>

      <div className="pf-tiles">
        <div>
          <small>Collateral value now</small>
          <b>{p.ltv !== null ? usd(p.value) : "—"}</b>
        </div>
        <div>
          <small>Loan-to-value</small>
          <b>{p.ltv !== null ? `${p.ltv.toFixed(0)}%` : "—"}</b>
        </div>
        <div>
          <small>Applications</small>
          <b>{loans.length}</b>
        </div>
      </div>

      <div className="pf-actions">
        <button className="button button-lime" onClick={onApply}>
          Apply for a loan <span aria-hidden="true">↗</span>
        </button>
        <button className="button button-ghost" onClick={onWithdraw}>
          Request withdrawal
        </button>
      </div>
    </section>
  );
}

/* ───────── Loan health gauge ───────── */

const polar = (cx: number, cy: number, r: number, deg: number) => {
  const a = ((deg - 180) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};
const arc = (r: number, from: number, to: number) => {
  const [x0, y0] = polar(100, 100, r, from);
  const [x1, y1] = polar(100, 100, r, to);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};

function LoanHealth({ p, status }: { p: Position; status: string }) {
  const [target, setTarget] = useState(65);
  const ltv = p.ltv;
  const deg = ltv === null ? 0 : (Math.min(ltv, 100) / 100) * 180;
  const [mx, my] = polar(100, 100, 80, deg);
  const drop = ltv === null ? 0 : Math.max(0, (1 - ltv / target) * 100);

  return (
    <section className="panel health">
      <div className="panel-head">
        <h3>Loan health</h3>
        <span className="live-tag">
          <i /> Live
        </span>
      </div>

      <div className="gauge">
        <svg
          viewBox="0 0 200 112"
          role="img"
          aria-label={
            ltv === null
              ? "Loan-to-value gauge"
              : `Loan-to-value ${ltv.toFixed(0)} percent`
          }
        >
          <path
            d={arc(80, 0, 88)}
            stroke="#10b981"
            strokeWidth="14"
            fill="none"
          />
          <path
            d={arc(80, 92, 133)}
            stroke="#f59e0b"
            strokeWidth="14"
            fill="none"
          />
          <path
            d={arc(80, 137, 180)}
            stroke="#f43f5e"
            strokeWidth="14"
            fill="none"
          />
          {ltv !== null && (
            <circle
              cx={mx}
              cy={my}
              r="9"
              fill="#fff"
              stroke="#6366f1"
              strokeWidth="4"
            />
          )}
        </svg>
        <div className="gauge-center">
          <b>{ltv === null ? "—" : `${ltv.toFixed(0)}%`}</b>
          <span>loan-to-value</span>
        </div>
      </div>

      {ltv === null ? (
        <p className="health-note">
          {status === "error"
            ? "Live prices are unavailable right now."
            : p.basis.length === 0
              ? "Your loan health shows up here once you have an application."
              : "Loading today’s prices…"}
        </p>
      ) : (
        <>
          <div className="health-split">
            <div>
              <small>{p.proposed ? "Proposed" : "Borrowed"}</small>
              <b>{usd(p.borrowed)}</b>
            </div>
            <div>
              <small>Collateral now</small>
              <b>{usd(p.value)}</b>
            </div>
          </div>
          <div className="whatif">
            <span>What if LTV reached</span>
            <div className="seg" role="group" aria-label="Target LTV">
              {[50, 65, 75].map((t) => (
                <button
                  key={t}
                  type="button"
                  className={target === t ? "on" : ""}
                  aria-pressed={target === t}
                  onClick={() => setTarget(t)}
                >
                  {t}%
                </button>
              ))}
            </div>
          </div>
          <p className="health-note">
            {ltv >= target
              ? `You are already at or above ${target}%.`
              : `Collateral would need to fall about ${drop.toFixed(0)}% to reach ${target}% LTV.`}
          </p>
        </>
      )}
      <small className="fine">
        Informational what-if scenarios, not lending thresholds. Final
        collateral requirements are set during review.
      </small>
    </section>
  );
}

/* ───────── Market panel ───────── */

function MarketPanel({ quotes, status }: { quotes: Quotes; status: string }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h3>Market</h3>
        <span className="live-tag">
          <i /> 7-day
        </span>
      </div>
      {status === "error" && (
        <div className="empty-state">
          Live prices are unavailable right now.
        </div>
      )}
      {status !== "error" &&
        SYMS.map((s) => {
          const q = quotes[s];
          return (
            <div className="mk-row" key={s}>
              <CoinChip sym={s} />
              <div className="mk-name">
                <b>{COINS[s].name}</b>
                <span>{s}</span>
              </div>
              <div className="mk-spark">
                {q ? (
                  <Sparkline values={q.spark ?? []} up={q.change >= 0} />
                ) : (
                  <span className="sk" />
                )}
              </div>
              <div className="mk-price">
                {q ? (
                  <>
                    <b>{usd(q.price)}</b>
                    <Delta change={q.change} />
                  </>
                ) : (
                  <span className="sk w" />
                )}
              </div>
            </div>
          );
        })}
    </section>
  );
}

/* ───────── Wallet card ───────── */

function hue(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}

function WalletCard({ loan }: { loan?: Loan }) {
  const [copied, setCopied] = useState(false);
  if (!loan) {
    return (
      <section className="panel wallet">
        <div className="w-head">
          <span
            className="w-avatar"
            style={{ background: "linear-gradient(135deg,#6366f1,#22d3ee)" }}
          />
          <div>
            <b>Receiving wallet</b>
            <span>Not added yet</span>
          </div>
        </div>
        <p className="w-note">
          You’ll add a wallet you control when you apply. We never need your
          recovery phrase.
        </p>
      </section>
    );
  }
  const addr = loan.wallet_address;
  const h = hue(addr);
  return (
    <section className="panel wallet">
      <div className="w-head">
        <span
          className="w-avatar"
          style={{
            background: `linear-gradient(135deg,hsl(${h} 80% 62%),hsl(${(h + 70) % 360} 80% 52%))`,
          }}
        />
        <div>
          <b>Receiving wallet</b>
          <span>Receives {loan.asset}</span>
        </div>
        <span className="w-net">{loan.asset}</span>
      </div>
      <div className="w-addr" title={addr}>
        {addr.slice(0, 10)}…{addr.slice(-8)}
      </div>
      <button
        type="button"
        className="button button-ghost button-small"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(addr);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Copied ✓" : "Copy address"}
      </button>
      <p className="w-note">
        From your latest application. Double-check addresses: crypto transfers
        can’t be reversed.
      </p>
    </section>
  );
}

/* ───────── Row that shares one price fetch ───────── */

export function InsightRow({ loans }: { loans: Loan[] }) {
  const { quotes, status } = useCryptoPrices();
  const p = position(loans, quotes, status);
  const latest = [...loans].sort(
    (a, b) => +new Date(b.created_at) - +new Date(a.created_at),
  )[0];
  return (
    <div className="dash-trio">
      <LoanHealth p={p} status={status} />
      <MarketPanel quotes={quotes} status={status} />
      <WalletCard loan={latest} />
    </div>
  );
}
