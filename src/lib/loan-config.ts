// lib/loan-config.ts  (safe to import from both server and client code)
export const LOAN_LIMITS = {
  min: 50_000,
  max: 1_000_000,
  terms: [3, 6, 12, 18, 24, 36, 48, 60], // months; 60 = 5 years
} as const;

export const MAX_ASSETS = 20;

export const SAMPLE_NOTICE =
  "Market figures are set by the Connect Hub team for this demonstration. Final rates and terms depend on eligibility and collateral value.";

export const termLabel = (t: number) =>
  t >= 24 && t % 12 === 0 ? `${t} months (${t / 12} years)` : `${t} months`;
