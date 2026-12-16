"use client";

import { useCryptoPrices, type Sym } from "./price-ticker";

export type Draft = {
  amount: number;
  collateralAsset: string;
  collateralAmount: number;
};
export const emptyDraft: Draft = {
  amount: 0,
  collateralAsset: "BTC",
  collateralAmount: 0,
};

const usd = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);

export default function CollateralEstimator({ draft }: { draft: Draft }) {
  const { quotes, status } = useCryptoPrices();
  const quote = quotes[draft.collateralAsset as Sym];

  if (!draft.amount || !draft.collateralAmount) {
    return (
      <div className="estimate">
        <b>Collateral check</b>
        <p>
          Enter a loan amount and your collateral to see how they compare at
          today’s price.
        </p>
      </div>
    );
  }
  if (status === "error" || (status === "ready" && !quote)) {
    return (
      <div className="estimate">
        <b>Collateral check</b>
        <p>
          Live prices are unavailable right now. You can still submit your
          application.
        </p>
      </div>
    );
  }
  if (!quote) {
    return (
      <div className="estimate">
        <b>Collateral check</b>
        <p>Loading today’s price…</p>
      </div>
    );
  }

  const value = quote.price * draft.collateralAmount;
  const ratio = (draft.amount / value) * 100;
  const stress = [0, 20, 40].map((drop) => ({
    drop,
    ratio: ratio / (1 - drop / 100),
  }));

  return (
    <div className="estimate">
      <div className="estimate-head">
        <b>Collateral check</b>
        <span>
          {draft.collateralAsset} at {usd(quote.price)}
        </span>
      </div>
      <div className="estimate-main">
        <div>
          <small>Collateral value today</small>
          <strong>{usd(value)}</strong>
        </div>
        <div>
          <small>Loan as a share of that value</small>
          <strong>{ratio.toFixed(0)}%</strong>
        </div>
      </div>
      <div className="est-stress-title">
        If {draft.collateralAsset} falls in price
      </div>
      <div className="est-stress">
        {stress.map((s) => (
          <div key={s.drop}>
            <small>{s.drop === 0 ? "Today" : `−${s.drop}%`}</small>
            <b>{s.ratio.toFixed(0)}%</b>
          </div>
        ))}
      </div>
      <p>
        Informational only. Prices move, and final collateral requirements are
        set during review. This prototype records your proposal; it does not
        lock or transfer coins.
      </p>
    </div>
  );
}
