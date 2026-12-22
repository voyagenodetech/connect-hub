// lib/loan-assets.ts  (replaces the earlier static version; assets now come from the database)
import type { Period } from "./period";
export type { Period } from "./period";

export type AssetRow = {
  id: string; // symbol, e.g. "BTC"
  name: string;
  glyph: string;
  color: string;
  category: "crypto" | "stablecoin";
  network: string;
  coingeckoId: string | null;
  fixedPrice: number | null;
  supplied: number; // tokens
  borrowed: number; // tokens
  supplyApy: number; // %
  borrowApr: number; // %
  borrowable: boolean;
  collateral: boolean;
  maxLtv: number;
  liqThreshold: number;
  liqPenalty: number;
  addressFormat: "evm" | "btc" | "other";
  enabled: boolean;
  sortOrder: number;
};

const POINTS: Record<Period, number> = {
  "1D": 24,
  "1W": 28,
  "1M": 30,
  "6M": 26,
  "1Y": 52,
};
const AMP: Record<Period, number> = {
  "1D": 0.05,
  "1W": 0.12,
  "1M": 0.25,
  "6M": 0.5,
  "1Y": 0.8,
};

const seedOf = (s: string) =>
  [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);

/** Deterministic sample series so the chart doesn't change on every render. */
export function sampleSeries(
  a: Pick<AssetRow, "id" | "borrowApr">,
  p: Period,
): number[] {
  const n = POINTS[p];
  let s = seedOf(a.id) + n * 7919;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const amp = AMP[p];
  let v = a.borrowApr;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    v += (rnd() - 0.5) * amp * 0.6 + (a.borrowApr - v) * 0.12;
    out.push(Math.max(a.borrowApr - amp * 2, v));
  }
  out[n - 1] = a.borrowApr;
  return out;
}
