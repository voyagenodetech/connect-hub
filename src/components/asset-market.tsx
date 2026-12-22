"use client";

import { useId, useMemo, useState } from "react";
import { useCryptoPrices, type Quotes } from "./price-ticker";
import { sampleSeries, type AssetRow, type Period } from "@/lib/loan-assets";
import { LOAN_LIMITS, SAMPLE_NOTICE, termLabel } from "@/lib/loan-config";

/* ───────── formatting ───────── */
const compact = (n: number) =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(n);
const usdCompact = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(n);
const usdFull = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: n < 1 ? 4 : 2,
  }).format(n);
const usd0 = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);

/** Live price, or the admin's fixed price, or null if neither is available. */
export function priceOf(a: AssetRow, quotes: Quotes): number | null {
  return quotes[a.id]?.price ?? a.fixedPrice ?? null;
}

export function AssetIcon({
  a,
  size = "md",
}: {
  a: Pick<AssetRow, "id" | "glyph" | "color">;
  size?: "md" | "lg" | "sm";
}) {
  return (
    <span
      className={`ai ${size === "lg" ? "lg" : size === "sm" ? "sm" : ""}`}
      style={{ background: a.color }}
      aria-hidden="true"
    >
      {a.glyph || a.id[0]}
    </span>
  );
}

/* ═════════ Page 1: asset list ═════════ */

type SortKey =
  | "name"
  | "supplied"
  | "supplyApy"
  | "borrowed"
  | "borrowApr"
  | "liquidity";

export function AssetList({
  assets,
  onDetails,
}: {
  assets: AssetRow[];
  onDetails: (id: string) => void;
}) {
  const { quotes } = useCryptoPrices();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<"all" | "stablecoin" | "crypto">("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({
    key: "supplied",
    dir: -1,
  });

  const rows = assets
    .filter((a) => a.enabled && a.borrowable)
    .filter(
      (a) =>
        (cat === "all" || a.category === cat) &&
        `${a.name} ${a.id}`.toLowerCase().includes(q.trim().toLowerCase()),
    )
    .map((a) => ({ a, px: priceOf(a, quotes) }));

  rows.sort((x, y) => {
    const val = (r: (typeof rows)[number]) => {
      const px = r.px ?? 0;
      switch (sort.key) {
        case "name":
          return r.a.name;
        case "supplied":
          return r.a.supplied * px;
        case "borrowed":
          return r.a.borrowed * px;
        case "liquidity":
          return (r.a.supplied - r.a.borrowed) * px;
        case "supplyApy":
          return r.a.supplyApy;
        case "borrowApr":
          return r.a.borrowApr;
      }
    };
    const a = val(x),
      b = val(y);
    if (typeof a === "string" && typeof b === "string")
      return a.localeCompare(b) * sort.dir;
    return ((a as number) - (b as number)) * sort.dir;
  });

  const th = (key: SortKey, label: string, cls = "") => (
    <th
      className={cls}
      aria-sort={
        sort.key === key
          ? sort.dir === 1
            ? "ascending"
            : "descending"
          : "none"
      }
    >
      <button
        type="button"
        className="th-sort"
        onClick={() =>
          setSort((s) => ({
            key,
            dir: s.key === key ? (s.dir === 1 ? -1 : 1) : -1,
          }))
        }
      >
        {label} <i aria-hidden="true">⇅</i>
      </button>
    </th>
  );

  const two = (tok: number, px: number | null) => (
    <div className="cell-2">
      <b>{compact(tok)}</b>
      <span>{px === null ? "—" : usdCompact(tok * px)}</span>
    </div>
  );

  return (
    <section className="panel market-panel">
      <div className="market-tools">
        <label className="market-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            placeholder="Search asset name or symbol"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search assets"
          />
        </label>
        <select
          value={cat}
          onChange={(e) => setCat(e.target.value as typeof cat)}
          aria-label="Category"
          className="market-select"
        >
          <option value="all">All categories</option>
          <option value="stablecoin">Stablecoins</option>
          <option value="crypto">Crypto</option>
        </select>
      </div>

      <div className="table-wrap">
        <table className="data-table market-table">
          <thead>
            <tr>
              {th("name", "ASSET")}
              {th("supplied", "TOTAL SUPPLIED", "hide-sm")}
              {th("supplyApy", "SUPPLY APY", "hide-sm")}
              {th("borrowed", "TOTAL BORROWED", "hide-sm")}
              {th("borrowApr", "BORROW APR")}
              {th("liquidity", "INSTANT BORROW LIQUIDITY", "hide-sm")}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map(({ a, px }) => (
              <tr key={a.id}>
                <td>
                  <div className="asset-cell">
                    <AssetIcon a={a} size="lg" />
                    <div>
                      <b>{a.name}</b>
                      <span>{a.id}</span>
                    </div>
                  </div>
                </td>
                <td className="hide-sm">{two(a.supplied, px)}</td>
                <td className="hide-sm">
                  <b>{a.supplyApy.toFixed(2)}%</b>
                </td>
                <td className="hide-sm">{two(a.borrowed, px)}</td>
                <td>
                  <b>{a.borrowApr.toFixed(2)}%</b>
                </td>
                <td className="hide-sm">
                  {two(Math.max(0, a.supplied - a.borrowed), px)}
                </td>
                <td>
                  <button
                    type="button"
                    className="button button-outline button-small"
                    onClick={() => onDetails(a.id)}
                  >
                    Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="empty-state">
            {assets.length === 0
              ? "No assets are available yet. Please check back soon."
              : "No assets match your search."}
          </div>
        )}
      </div>
      <p className="fine">{SAMPLE_NOTICE}</p>
    </section>
  );
}

/* ═════════ Page 2: asset detail ═════════ */

function xLabels(period: Period, n: number): string[] {
  const now = new Date();
  const stepMs = {
    "1D": 3600e3,
    "1W": 6 * 3600e3,
    "1M": 864e5,
    "6M": 7 * 864e5,
    "1Y": 7 * 864e5,
  }[period];
  const at = (i: number) => new Date(now.getTime() - (n - 1 - i) * stepMs);
  const fmt = (d: Date) =>
    period === "1D"
      ? d.toLocaleTimeString("en-US", { hour: "numeric" })
      : period === "1W"
        ? d.toLocaleDateString("en-US", { weekday: "short", day: "numeric" })
        : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return [0, Math.floor((n - 1) / 2), n - 1].map((i) => fmt(at(i)));
}

function AprChart({ values, period }: { values: number[]; period: Period }) {
  const gid = useId().replace(/:/g, "");
  const W = 600,
    H = 230,
    L = 46,
    R = 10,
    T = 12,
    B = 28;
  const min = Math.min(...values),
    max = Math.max(...values);
  const pad = (max - min) * 0.25 || 0.2;
  const lo = min - pad,
    hi = max + pad;
  const x = (i: number) => L + (i / (values.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const line = values
    .map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)
    .join(" ");
  const ticks = [hi, (hi + lo) / 2, lo];
  const labels = xLabels(period, values.length);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="apr-chart"
      role="img"
      aria-label="Borrow APR history (illustrative)"
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6366f1" stopOpacity="0.32" />
          <stop offset="1" stopColor="#6366f1" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid-line" />
          <text x={L - 8} y={y(t) + 4} textAnchor="end" className="axis-text">
            {t.toFixed(2)}%
          </text>
        </g>
      ))}
      <path
        d={`${line} L${x(values.length - 1)} ${H - B} L${L} ${H - B} Z`}
        fill={`url(#${gid})`}
      />
      <path
        d={line}
        fill="none"
        stroke="#6366f1"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <text x={L} y={H - 6} textAnchor="start" className="axis-text">
        {labels[0]}
      </text>
      <text
        x={(L + W - R) / 2}
        y={H - 6}
        textAnchor="middle"
        className="axis-text"
      >
        {labels[1]}
      </text>
      <text x={W - R} y={H - 6} textAnchor="end" className="axis-text">
        {labels[2]}
      </text>
    </svg>
  );
}

const PERIODS: Period[] = ["1D", "1W", "1M", "6M", "1Y"];

export function AssetDetail({
  asset,
  assets,
  loans,
  onBack,
  onBorrow,
}: {
  asset: AssetRow;
  assets: AssetRow[];
  loans: { asset: string; amount: string | number }[];
  onBack: () => void;
  onBorrow: (id: string) => void;
}) {
  const { quotes } = useCryptoPrices();
  const px = priceOf(asset, quotes);
  const [period, setPeriod] = useState<Period>("1W");
  const series = useMemo(() => sampleSeries(asset, period), [asset, period]);
  const avg = series.reduce((a, b) => a + b, 0) / series.length;
  const liquidity = Math.max(0, asset.supplied - asset.borrowed);
  const utilization =
    asset.supplied > 0 ? (asset.borrowed / asset.supplied) * 100 : 0;
  const mine = loans.filter((l) => l.asset === asset.id);
  const mineTotal = mine.reduce((n, l) => n + Number(l.amount), 0);
  const money = (tok: number) => (px === null ? "—" : usdCompact(tok * px));
  const collateral = assets.filter((c) => c.enabled && c.collateral);

  return (
    <div className="asset-detail">
      <button type="button" className="back-link" onClick={onBack}>
        ← All assets
      </button>

      <header className="asset-head panel">
        <div className="asset-title">
          <AssetIcon a={asset} size="lg" />
          <div>
            <h2>
              {asset.name} <span>{asset.id}</span>
            </h2>
            <small>Network: {asset.network || "—"}</small>
          </div>
        </div>
        <div className="asset-stats">
          <div>
            <small>Reserve size</small>
            <b>{money(asset.supplied)}</b>
          </div>
          <div>
            <small>Available liquidity</small>
            <b>{money(liquidity)}</b>
          </div>
          <div>
            <small>Utilization rate</small>
            <b>{utilization.toFixed(2)}%</b>
          </div>
          <div>
            <small>Oracle price</small>
            <b>{px === null ? "—" : usdFull(px)}</b>
          </div>
        </div>
      </header>

      <div className="detail-grid">
        <div className="detail-main">
          <section className="panel">
            <div className="panel-head">
              <h3>Borrow market</h3>
            </div>
            <div className="metric-row">
              <div>
                <small>Total supplied</small>
                <b>
                  {compact(asset.supplied)} {asset.id}
                </b>
                <span>{money(asset.supplied)}</span>
              </div>
              <div>
                <small>Available to borrow</small>
                <b>
                  {compact(liquidity)} {asset.id}
                </b>
                <span>{money(liquidity)}</span>
              </div>
              <div>
                <small>Total borrowed</small>
                <b>
                  {compact(asset.borrowed)} {asset.id}
                </b>
                <span>{money(asset.borrowed)}</span>
              </div>
            </div>

            <div className="chart-head">
              <div className="metric-row small">
                <div>
                  <small>Borrow APR</small>
                  <b>{asset.borrowApr.toFixed(2)}%</b>
                </div>
                <div>
                  <small>{period} average</small>
                  <b>{avg.toFixed(2)}%</b>
                </div>
              </div>
              <div className="seg" role="group" aria-label="Chart period">
                {PERIODS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={period === p ? "on" : ""}
                    aria-pressed={period === p}
                    onClick={() => setPeriod(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <AprChart values={series} period={period} />
          </section>

          <section className="panel">
            <div className="collateral-ok">
              <span className="ok-dot" aria-hidden="true">
                ✓
              </span>
              <div>
                <b>Borrow {asset.id} against your crypto</b>
                <p>
                  Pledge one of the assets below as collateral. Borrowing power
                  and risk parameters vary by collateral asset.
                </p>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>COLLATERAL</th>
                    <th>MAX LTV</th>
                    <th>LIQ. THRESHOLD</th>
                    <th>LIQ. PENALTY</th>
                  </tr>
                </thead>
                <tbody>
                  {collateral.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div className="asset-cell sm">
                          <AssetIcon a={c} size="sm" />
                          <b>{c.name}</b>
                        </div>
                      </td>
                      <td>
                        <b>{c.maxLtv.toFixed(2)}%</b>
                      </td>
                      <td>
                        <b>{c.liqThreshold.toFixed(2)}%</b>
                      </td>
                      <td>
                        <b>{c.liqPenalty.toFixed(2)}%</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {collateral.length === 0 && (
                <div className="empty-state">
                  No collateral assets are available yet.
                </div>
              )}
            </div>
            <p className="fine">{SAMPLE_NOTICE}</p>
          </section>
        </div>

        <aside className="panel position-panel">
          <div className="panel-head">
            <h3>Your position</h3>
          </div>
          {mine.length ? (
            <div className="position-have">
              <b>{usd0(mineTotal)}</b>
              <span>
                across {mine.length} {asset.id} application
                {mine.length === 1 ? "" : "s"}
              </span>
            </div>
          ) : (
            <p className="form-intro">You don’t have a {asset.id} loan yet.</p>
          )}
          <div className="terms-list">
            <div>
              <span>Loan size</span>
              <b>
                {usd0(LOAN_LIMITS.min)} – {usd0(LOAN_LIMITS.max)}
              </b>
            </div>
            <div>
              <span>Repayment terms</span>
              <b>
                {LOAN_LIMITS.terms[0]} –{" "}
                {LOAN_LIMITS.terms[LOAN_LIMITS.terms.length - 1]} months
              </b>
            </div>
            <div>
              <span>Borrow APR</span>
              <b>from {asset.borrowApr.toFixed(2)}%</b>
            </div>
            <div>
              <span>Early repayment</span>
              <b>Always fee-free</b>
            </div>
          </div>
          <button
            type="button"
            className="button button-dark borrow-btn"
            onClick={() => onBorrow(asset.id)}
          >
            Borrow {asset.id} <span aria-hidden="true">↗</span>
          </button>
          <small className="fine">
            You’ll choose your collateral and amount on the next page. Longest
            term: {termLabel(60)}.
          </small>
        </aside>
      </div>
    </div>
  );
}
