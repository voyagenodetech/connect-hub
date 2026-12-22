"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { submitLoan } from "@/app/actions";
import type { AssetRow } from "@/lib/loan-assets";
import { LOAN_LIMITS, termLabel } from "@/lib/loan-config";
import type { LoanRecord } from "@/lib/db";
import { AssetDetail, AssetIcon, AssetList } from "./asset-market";
import CollateralEstimator from "./collateral-estimator";

type Step = "assets" | "detail" | "details" | "wallet";
type Draft = {
  amount: string;
  term: string;
  collateralAsset: string;
  collateralAmount: string;
  asset: string;
  purpose: string;
  wallet: string;
};

const STEPS: [Step, string][] = [
  ["assets", "Choose asset"],
  ["detail", "Asset details"],
  ["details", "Loan details"],
  ["wallet", "Wallet & submit"],
];

const usd0 = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);

/* ───────── QR helpers ───────── */

/** "bitcoin:bc1q…?amount=1", "ethereum:0xabc@1/transfer…" or a plain address → just the address. */
function parseAddress(raw: string) {
  let s = raw.trim().replace(/^[a-z][a-z0-9+.-]*:(\/\/)?/i, "");
  s = s.split(/[?@/]/)[0];
  return s.trim();
}

async function decodeQr(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { default: jsQR } = await import("jsqr");
  const res = jsQR(img.data, img.width, img.height, {
    inversionAttempts: "attemptBoth",
  });
  return res?.data ?? null;
}

function looksValid(format: AssetRow["addressFormat"], addr: string) {
  if (format === "btc")
    return /^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$/.test(addr);
  if (format === "evm") return /^0x[a-fA-F0-9]{40}$/.test(addr);
  return true; // other networks: no format check
}

const networkHint = (a: AssetRow | undefined) => {
  if (!a) return "";
  if (a.addressFormat === "btc")
    return "Bitcoin addresses usually start with bc1, 1 or 3.";
  if (a.addressFormat === "evm")
    return `Use an Ethereum-style address (starts with 0x, 42 characters). ${a.id} may run on several networks, so check which one your wallet uses.`;
  return `Use a ${a.network || a.id} address. Check that your wallet and the network match.`;
};

/* ═════════ Main flow ═════════ */

export default function LoanApplyFlow({
  loans,
  assets,
  onSubmitted,
}: {
  loans: LoanRecord[];
  assets: AssetRow[];
  onSubmitted: () => void;
}) {
  const borrowable = assets.filter((a) => a.enabled && a.borrowable);
  const collateralOptions = assets.filter((a) => a.enabled && a.collateral);

  const [step, setStep] = useState<Step>("assets");
  const [viewing, setViewing] = useState<string>(borrowable[0]?.id ?? "");
  const [draft, setDraft] = useState<Draft>({
    amount: "",
    term: "12",
    collateralAsset: collateralOptions[0]?.id ?? "",
    collateralAmount: "",
    asset: borrowable[0]?.id ?? "",
    purpose: "",
    wallet: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [qrState, setQrState] = useState<{
    tone: "ok" | "bad";
    text: string;
  } | null>(null);
  const qrInput = useRef<HTMLInputElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));
  const stepIdx = STEPS.findIndex(([id]) => id === step);
  const picked = assets.find((a) => a.id === draft.asset);
  const viewed = assets.find((a) => a.id === viewing);

  function clearQr() {
    if (qrInput.current) qrInput.current.value = "";
  }

  async function onQr(file: File | undefined) {
    if (!file) return;
    setQrState(null);
    try {
      const data = await decodeQr(file);
      if (!data) {
        clearQr();
        setQrState({
          tone: "bad",
          text: "We couldn’t read a QR code from that image. Try a clearer screenshot, or paste the address.",
        });
        return;
      }
      const addr = parseAddress(data);
      if (addr.length < 16) {
        clearQr();
        setQrState({
          tone: "bad",
          text: "That QR code doesn’t look like a wallet address.",
        });
        return;
      }
      set("wallet", addr);
      setQrState({
        tone: "ok",
        text: "Address read from your QR code. The image is saved with your application. Please check the address matches your wallet.",
      });
    } catch {
      clearQr();
      setQrState({
        tone: "bad",
        text: "We couldn’t open that image. Try a PNG or JPG screenshot.",
      });
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (
      Number(draft.amount) < LOAN_LIMITS.min ||
      Number(draft.amount) > LOAN_LIMITS.max
    ) {
      setError(
        `Loan amounts run from ${usd0(LOAN_LIMITS.min)} to ${usd0(LOAN_LIMITS.max)}.`,
      );
      return;
    }
    setBusy(true);
    try {
      await submitLoan(new FormData(e.currentTarget)); // includes the "walletQr" file if one was chosen
      onSubmitted();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const addrOk =
    draft.wallet && picked
      ? looksValid(picked.addressFormat, draft.wallet.trim())
      : true;

  return (
    <>
      <div className="page-title-row">
        <div>
          <div className="eyebrow-small">FIND A LOAN THAT FITS</div>
          <h1>Start an application</h1>
          <p>
            Pick the asset you want to receive, then share a few details. You’ll
            see the full offer before you commit.
          </p>
        </div>
      </div>

      <ol className="flow-steps" aria-label="Application progress">
        {STEPS.map(([id, label], i) => (
          <li
            key={id}
            className={i < stepIdx ? "done" : i === stepIdx ? "current" : ""}
            aria-current={i === stepIdx ? "step" : undefined}
          >
            <span>{i < stepIdx ? "✓" : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      {/* ── 1. Asset list ── */}
      {step === "assets" && (
        <AssetList
          assets={assets}
          onDetails={(id) => {
            setViewing(id);
            setStep("detail");
          }}
        />
      )}

      {/* ── 2. Asset detail ── */}
      {step === "detail" && viewed && (
        <AssetDetail
          asset={viewed}
          assets={assets}
          loans={loans}
          onBack={() => setStep("assets")}
          onBorrow={(id) => {
            set("asset", id); // pre-fills "Receive loan in"
            setStep("details");
          }}
        />
      )}

      {/* ── 3. Loan details ── */}
      {step === "details" && (
        <div className="content-grid">
          <section className="panel form-panel">
            <div className="panel-head">
              <h3>Your loan details</h3>
              <span className="eyebrow-small">NO OBLIGATION TO ACCEPT</span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setStep("wallet");
              }}
            >
              <div className="form-row">
                <label>
                  Loan amount (USD)
                  <input
                    type="number"
                    inputMode="decimal"
                    min={LOAN_LIMITS.min}
                    max={LOAN_LIMITS.max}
                    step="100"
                    placeholder="50,000"
                    required
                    value={draft.amount}
                    onChange={(e) => set("amount", e.target.value)}
                  />
                  <small className="field-note">
                    From {usd0(LOAN_LIMITS.min)} up to {usd0(LOAN_LIMITS.max)}.
                  </small>
                </label>
                <label>
                  Repayment term
                  <select
                    value={draft.term}
                    onChange={(e) => set("term", e.target.value)}
                  >
                    {LOAN_LIMITS.terms.map((t) => (
                      <option key={t} value={t}>
                        {termLabel(t)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="form-row">
                <label>
                  Collateral asset
                  <select
                    value={draft.collateralAsset}
                    onChange={(e) => set("collateralAsset", e.target.value)}
                    required
                  >
                    {collateralOptions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.id}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Collateral amount
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0.00000001"
                    step="any"
                    placeholder="0.25"
                    required
                    value={draft.collateralAmount}
                    onChange={(e) => set("collateralAmount", e.target.value)}
                  />
                </label>
              </div>

              <CollateralEstimator
                draft={{
                  amount: Number(draft.amount) || 0,
                  collateralAsset: draft.collateralAsset,
                  collateralAmount: Number(draft.collateralAmount) || 0,
                }}
              />

              <div className="notice">
                Collateral is the crypto you propose to pledge as security for
                the loan. Enter its quantity in the selected asset (for example,
                0.25 BTC). It is separate from the amount you want to borrow.
                This prototype only records the proposal; it does not lock or
                transfer coins.
              </div>

              <label>
                Receive loan in
                <select
                  value={draft.asset}
                  onChange={(e) => set("asset", e.target.value)}
                  required
                >
                  {borrowable.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.id}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                What are you planning?
                <textarea
                  placeholder="A short note helps us understand your goals."
                  required
                  minLength={5}
                  value={draft.purpose}
                  onChange={(e) => set("purpose", e.target.value)}
                />
              </label>

              <div className="flow-actions">
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => setStep("detail")}
                >
                  ← Back
                </button>
                <button className="button button-green">
                  Continue to review →
                </button>
              </div>
            </form>
          </section>

          <aside className="panel">
            <div className="panel-head">
              <h3>You’re borrowing in</h3>
            </div>
            {picked && (
              <div className="picked-asset">
                <AssetIcon a={picked} size="lg" />
                <div>
                  <b>{picked.name}</b>
                  <span>{picked.id}</span>
                </div>
                <button
                  type="button"
                  className="button button-outline button-small"
                  onClick={() => setStep("assets")}
                >
                  Change
                </button>
              </div>
            )}
            <div className="terms-list">
              <div>
                <span>Loan size</span>
                <b>
                  {usd0(LOAN_LIMITS.min)} – {usd0(LOAN_LIMITS.max)}
                </b>
              </div>
              <div>
                <span>Terms</span>
                <b>3 – 60 months</b>
              </div>
              <div>
                <span>Early repayment</span>
                <b>Fee-free</b>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ── 4. Wallet + submit ── */}
      {step === "wallet" && (
        <div className="wallet-step">
          {error && <div className="notice error">{error}</div>}

          <section className="panel review-card">
            <div className="panel-head">
              <h3>Your application</h3>
              <button type="button" onClick={() => setStep("details")}>
                Edit
              </button>
            </div>
            <div className="review-grid">
              <div>
                <small>Loan amount</small>
                <b>{usd0(Number(draft.amount))}</b>
              </div>
              <div>
                <small>Term</small>
                <b>{termLabel(Number(draft.term))}</b>
              </div>
              <div>
                <small>Collateral</small>
                <b>
                  {draft.collateralAmount} {draft.collateralAsset}
                </b>
              </div>
              <div>
                <small>Receive in</small>
                <b>{draft.asset}</b>
              </div>
            </div>
          </section>

          {/* Wallet setup comes first… */}
          <section className="panel wallet-setup">
            <div className="panel-head">
              <h3>Set up a receiving wallet</h3>
              <a href="#wallet-address">I already have one ↓</a>
            </div>
            <p className="form-intro">
              You’ll need a wallet you control to receive funds. Coinbase Wallet
              is a self-custody option with a straightforward setup.
            </p>
            <div className="help-card">
              <h4>Coinbase Wallet</h4>
              <p>
                Create your wallet, choose the correct asset and network, then
                copy its public receiving address. Different assets and networks
                may need different wallet types and addresses.
              </p>
              <a
                href="https://wallet.coinbase.com"
                target="_blank"
                rel="noreferrer"
              >
                Open wallet.coinbase.com ↗
              </a>
              <br />
              <a
                href="https://help.coinbase.com/en/wallet/getting-started/what-types-of-crypto-does-wallet-support"
                target="_blank"
                rel="noreferrer"
              >
                Check supported assets &amp; networks ↗
              </a>
            </div>
            <div className="notice" style={{ marginTop: 12, marginBottom: 0 }}>
              Your recovery phrase is the key to your wallet. Write it down and
              keep it private. Connect Hub will never ask for it. Wallet
              availability and supported networks vary by region.
            </div>
          </section>

          {/* …then the address */}
          <section className="panel form-panel" id="wallet-address">
            <div className="panel-head">
              <h3>Where should we send your {draft.asset}?</h3>
            </div>
            <form onSubmit={onSubmit}>
              <input type="hidden" name="amount" value={draft.amount} />
              <input type="hidden" name="term" value={draft.term} />
              <input
                type="hidden"
                name="collateralAsset"
                value={draft.collateralAsset}
              />
              <input
                type="hidden"
                name="collateralAmount"
                value={draft.collateralAmount}
              />
              <input type="hidden" name="asset" value={draft.asset} />
              <input type="hidden" name="purpose" value={draft.purpose} />

              <label>
                Wallet address
                <input
                  name="wallet"
                  className="mono"
                  placeholder="Paste your receiving wallet address"
                  required
                  minLength={16}
                  autoComplete="off"
                  spellCheck={false}
                  value={draft.wallet}
                  onChange={(e) => {
                    set("wallet", e.target.value.trim());
                    setQrState(null);
                  }}
                />
                <small className="field-note">{networkHint(picked)}</small>
              </label>
              {!addrOk && (
                <div className="notice warn">
                  This doesn’t look like a standard{" "}
                  {picked?.addressFormat === "btc"
                    ? "Bitcoin"
                    : "Ethereum-style"}{" "}
                  address. Check the network before continuing.
                </div>
              )}

              <div className="or-line">
                <span>or</span>
              </div>

              <label className="qr-drop">
                <input
                  ref={qrInput}
                  name="walletQr"
                  type="file"
                  accept="image/*"
                  onChange={(e) => onQr(e.target.files?.[0])}
                />
                <span className="qr-icon" aria-hidden="true">
                  ▦
                </span>
                <span>
                  <b>Upload your wallet’s QR code</b>
                  <small>
                    A screenshot of your receive screen works. We’ll read the
                    address for you and keep the image with your application.
                  </small>
                </span>
              </label>
              {qrState && (
                <div
                  className={`notice ${qrState.tone === "bad" ? "error" : ""}`}
                >
                  {qrState.text}
                </div>
              )}

              <label className="check-row">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                <span>
                  I’ve double-checked this address and network. I understand
                  crypto transfers can’t be reversed if sent to the wrong
                  address.
                </span>
              </label>

              <div className="flow-actions">
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => setStep("details")}
                >
                  ← Back
                </button>
                <button
                  className="button button-green"
                  disabled={busy || !confirmed}
                >
                  {busy ? "Submitting…" : "Submit application →"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
