"use client";

import { useState } from "react";
import Link from "next/link";
import { LOAN_LIMITS } from "@/lib/loan-config";

const APR = 8.9; // matches the "rates from" figure on the site
const MIN = LOAN_LIMITS.min;
const MAX = LOAN_LIMITS.max;
const TERMS = LOAN_LIMITS.terms;

const usd = (n: number, digits = 0) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);

const chip = (t: number) =>
  t >= 24 && t % 12 === 0 ? `${t / 12} yr` : `${t} mo`;
const long = (t: number) =>
  t >= 24 && t % 12 === 0 ? `${t} months (${t / 12} years)` : `${t} months`;

export default function LoanCalculator() {
  const [amount, setAmount] = useState<number>(MIN);
  const [term, setTerm] = useState<number>(12);

  const r = APR / 100 / 12;
  const payment = (amount * r) / (1 - Math.pow(1 + r, -term));
  const total = payment * term;
  const interest = total - amount;
  const principalPct = Math.round((amount / total) * 100);

  return (
    <section className="calc wrap" id="calculator">
      <div className="calc-card">
        <div className="calc-controls">
          <div className="section-kicker">Loan calculator</div>
          <h2>See your monthly payment.</h2>
          <p>Move the slider and pick a term. No sign-up needed to explore.</p>

          <label className="calc-label" htmlFor="calc-amount">
            <span>Loan amount</span>
            <b>{usd(amount)}</b>
          </label>
          <input
            id="calc-amount"
            className="calc-range"
            type="range"
            min={MIN}
            max={MAX}
            step={5000}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
          <div className="calc-scale">
            <span>{usd(MIN)}</span>
            <span>{usd(MAX)}</span>
          </div>

          <div className="calc-label">
            <span>Repayment term</span>
            <b>{long(term)}</b>
          </div>
          <div className="calc-terms" role="group" aria-label="Repayment term">
            {TERMS.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={term === t}
                className={term === t ? "on" : ""}
                onClick={() => setTerm(t)}
              >
                {chip(t)}
              </button>
            ))}
          </div>
        </div>

        <div className="calc-result">
          <div className="calc-result-label">Estimated monthly payment</div>
          <div className="calc-pay">{usd(payment)}</div>

          <div className="calc-split" aria-hidden="true">
            <i style={{ width: `${principalPct}%` }} />
          </div>
          <div className="calc-legend">
            <span>
              <i className="dot-a" /> Borrowed {usd(amount)}
            </span>
            <span>
              <i className="dot-b" /> Interest {usd(interest)}
            </span>
          </div>

          <div className="calc-rows">
            <div>
              <span>Total repayment</span>
              <b>{usd(total)}</b>
            </div>
            <div>
              <span>Rate used</span>
              <b>{APR}% APR</b>
            </div>
            <div>
              <span>Early repayment</span>
              <b>Fee-free</b>
            </div>
          </div>

          <Link className="button button-lime" href="/dashboard">
            Start an application <span aria-hidden="true">↗</span>
          </Link>
          <small>
            Illustrative estimate at the starting rate. Final terms depend on
            eligibility and collateral value.
          </small>
        </div>
      </div>
    </section>
  );
}
