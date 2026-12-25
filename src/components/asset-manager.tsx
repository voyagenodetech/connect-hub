"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { deleteAsset, saveAsset, seedAssets } from "@/app/actions";
import type { AssetRow } from "@/lib/loan-assets";
import { MAX_ASSETS } from "@/lib/loan-config";
import type { ActionResult } from "@/lib/action-result";

const compact = (n: number) =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(n);

function Icon({ a }: { a: Pick<AssetRow, "id" | "glyph" | "color"> }) {
  return (
    <span className="ai sm" style={{ background: a.color }} aria-hidden="true">
      {a.glyph || a.id[0]}
    </span>
  );
}

const BLANK: AssetRow = {
  id: "",
  name: "",
  glyph: "",
  color: "#6366f1",
  category: "crypto",
  network: "",
  coingeckoId: null,
  fixedPrice: null,
  supplied: 0,
  borrowed: 0,
  supplyApy: 0,
  borrowApr: 8.9,
  borrowable: true,
  collateral: false,
  maxLtv: 0,
  liqThreshold: 0,
  liqPenalty: 0,
  addressFormat: "other",
  enabled: true,
  sortOrder: 0,
};

export default function AssetManager({ assets }: { assets: AssetRow[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<AssetRow | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{
    tone: "ok" | "bad";
    text: string;
  } | null>(null);

  const full = assets.length >= MAX_ASSETS;
  const draft =
    editing === "new" ? { ...BLANK, sortOrder: assets.length } : editing;

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (editing && !d.open) d.showModal();
    if (!editing && d.open) d.close();
  }, [editing]);

  async function run(fn: () => Promise<ActionResult<unknown>>, ok: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fn();
      if (!res.ok) throw new Error(res.error);
      setNotice({ tone: "ok", text: ok });
      setEditing(null);
      router.refresh();
    } catch (err) {
      setNotice({
        tone: "bad",
        text: err instanceof Error ? err.message : "Something went wrong.",
      });
    } finally {
      setBusy(false);
    }
  }

  function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    void run(
      () => saveAsset(fd),
      editing === "new" ? "Asset added." : "Asset saved.",
    );
  }

  function onDelete(a: AssetRow) {
    if (
      !window.confirm(
        `Delete ${a.name} (${a.id})? Existing applications keep their asset symbol, but borrowers can no longer choose it.`,
      )
    )
      return;
    const fd = new FormData();
    fd.set("id", a.id);
    void run(() => deleteAsset(fd), `${a.id} deleted.`);
  }

  return (
    <>
      {notice && (
        <div className={`notice ${notice.tone === "bad" ? "error" : ""}`}>
          {notice.text}
        </div>
      )}

      <section className="panel">
        <div className="panel-head">
          <h3>
            Lending markets{" "}
            <span className="count-pill">
              {assets.length} / {MAX_ASSETS}
            </span>
          </h3>
          <div className="asset-tools">
            {assets.length === 0 && (
              <button
                type="button"
                className="button button-outline button-small"
                disabled={busy}
                onClick={() =>
                  run(() => seedAssets(), "Starter assets loaded.")
                }
              >
                Load 20 starter assets
              </button>
            )}
            <button
              type="button"
              className="button button-green"
              disabled={full || busy}
              onClick={() => setEditing("new")}
            >
              ＋ Add asset
            </button>
          </div>
        </div>
        {full && (
          <p className="form-intro">
            You’ve reached the {MAX_ASSETS}-asset limit. Delete one to add
            another.
          </p>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ASSET</th>
                <th>TOTAL SUPPLIED</th>
                <th>SUPPLY APY</th>
                <th>TOTAL BORROWED</th>
                <th>BORROW APR</th>
                <th>ROLE</th>
                <th>STATUS</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {assets.map((a) => (
                <tr key={a.id}>
                  <td>
                    <div className="asset-cell sm">
                      <Icon a={a} />
                      <div>
                        <b>{a.name}</b>
                        <span>
                          {a.id} · {a.category}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td>
                    {compact(a.supplied)} {a.id}
                  </td>
                  <td>{a.supplyApy.toFixed(2)}%</td>
                  <td>
                    {compact(a.borrowed)} {a.id}
                  </td>
                  <td>{a.borrowApr.toFixed(2)}%</td>
                  <td>
                    {a.borrowable && <span className="chip">Borrow</span>}
                    {a.collateral && (
                      <span className="chip alt">Collateral</span>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${a.enabled ? "" : "pending"}`}>
                      {a.enabled ? "Live" : "Hidden"}
                    </span>
                  </td>
                  <td>
                    <div className="admin-actions">
                      <button
                        type="button"
                        onClick={() => setEditing(a)}
                        disabled={busy}
                      >
                        Edit
                      </button>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          onDelete(a);
                        }}
                        className="admin-actions"
                      >
                        <button disabled={busy}>Delete</button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {assets.length === 0 && (
            <div className="empty-state">
              No assets yet. Add one, or load the starter list.
            </div>
          )}
        </div>
        <p className="fine">
          Figures here are what borrowers see on the asset list and detail
          pages. Prices come from CoinGecko (by id) or from the fixed price you
          set.
        </p>
      </section>

      <dialog
        ref={dialog}
        className="asset-dialog"
        onClose={() => setEditing(null)}
        onClick={(e) => {
          if (e.target === dialog.current) setEditing(null);
        }}
      >
        {draft && (
          <form
            key={editing === "new" ? "new" : (editing as AssetRow).id}
            onSubmit={onSave}
            className="form-panel"
          >
            <div className="panel-head">
              <h3>
                {editing === "new" ? "Add an asset" : `Edit ${draft.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <input
              type="hidden"
              name="mode"
              value={editing === "new" ? "create" : "edit"}
            />

            <fieldset>
              <legend>Basics</legend>
              <div className="form-row">
                <label>
                  Symbol
                  <input
                    name="id"
                    defaultValue={draft.id}
                    required
                    pattern="[A-Za-z0-9]{2,10}"
                    placeholder="BTC"
                    readOnly={editing !== "new"}
                    style={{ textTransform: "uppercase" }}
                  />
                </label>
                <label>
                  Name
                  <input
                    name="name"
                    defaultValue={draft.name}
                    required
                    placeholder="Bitcoin"
                  />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Icon character
                  <input
                    name="glyph"
                    defaultValue={draft.glyph}
                    maxLength={3}
                    placeholder="₿"
                  />
                </label>
                <label>
                  Icon colour
                  <input name="color" type="color" defaultValue={draft.color} />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Category
                  <select name="category" defaultValue={draft.category}>
                    <option value="crypto">Crypto</option>
                    <option value="stablecoin">Stablecoin</option>
                  </select>
                </label>
                <label>
                  Network
                  <input
                    name="network"
                    defaultValue={draft.network}
                    placeholder="Ethereum"
                  />
                </label>
              </div>
            </fieldset>

            <fieldset>
              <legend>Pricing</legend>
              <div className="form-row">
                <label>
                  CoinGecko id (live price)
                  <input
                    name="coingeckoId"
                    defaultValue={draft.coingeckoId ?? ""}
                    placeholder="bitcoin"
                  />
                </label>
                <label>
                  Fixed price (USD, optional)
                  <input
                    name="fixedPrice"
                    type="number"
                    step="any"
                    min="0"
                    defaultValue={draft.fixedPrice ?? ""}
                    placeholder="1"
                  />
                </label>
              </div>
              <small className="field-note">
                Use the id from the coin’s CoinGecko page URL. A fixed price is
                used when there’s no live price (for example, stablecoins).
              </small>
            </fieldset>

            <fieldset>
              <legend>Market figures</legend>
              <div className="form-row">
                <label>
                  Total supplied (tokens)
                  <input
                    name="supplied"
                    type="number"
                    step="any"
                    min="0"
                    defaultValue={draft.supplied}
                    required
                  />
                </label>
                <label>
                  Total borrowed (tokens)
                  <input
                    name="borrowed"
                    type="number"
                    step="any"
                    min="0"
                    defaultValue={draft.borrowed}
                    required
                  />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Supply APY (%)
                  <input
                    name="supplyApy"
                    type="number"
                    step="any"
                    min="0"
                    defaultValue={draft.supplyApy}
                    required
                  />
                </label>
                <label>
                  Borrow APR (%)
                  <input
                    name="borrowApr"
                    type="number"
                    step="any"
                    min="0"
                    defaultValue={draft.borrowApr}
                    required
                  />
                </label>
              </div>
            </fieldset>

            <fieldset>
              <legend>Loan settings</legend>
              <div className="check-grid">
                <label className="check-row">
                  <input
                    type="checkbox"
                    name="borrowable"
                    defaultChecked={draft.borrowable}
                  />
                  <span>Borrowers can receive loans in this asset</span>
                </label>
                <label className="check-row">
                  <input
                    type="checkbox"
                    name="collateral"
                    defaultChecked={draft.collateral}
                  />
                  <span>Borrowers can pledge it as collateral</span>
                </label>
                <label className="check-row">
                  <input
                    type="checkbox"
                    name="enabled"
                    defaultChecked={draft.enabled}
                  />
                  <span>Visible to borrowers</span>
                </label>
              </div>
              <div className="form-row three">
                <label>
                  Max LTV (%)
                  <input
                    name="maxLtv"
                    type="number"
                    step="any"
                    min="0"
                    max="100"
                    defaultValue={draft.maxLtv}
                  />
                </label>
                <label>
                  Liq. threshold (%)
                  <input
                    name="liqThreshold"
                    type="number"
                    step="any"
                    min="0"
                    max="100"
                    defaultValue={draft.liqThreshold}
                  />
                </label>
                <label>
                  Liq. penalty (%)
                  <input
                    name="liqPenalty"
                    type="number"
                    step="any"
                    min="0"
                    max="100"
                    defaultValue={draft.liqPenalty}
                  />
                </label>
              </div>
              <small className="field-note">
                The three collateral figures only matter when the asset can be
                used as collateral.
              </small>
            </fieldset>

            <fieldset>
              <legend>Wallet addresses &amp; order</legend>
              <div className="form-row">
                <label>
                  Address format
                  <select
                    name="addressFormat"
                    defaultValue={draft.addressFormat}
                  >
                    <option value="evm">Ethereum-style (0x…)</option>
                    <option value="btc">Bitcoin (bc1… / 1… / 3…)</option>
                    <option value="other">Other (no format check)</option>
                  </select>
                </label>
                <label>
                  List position
                  <input
                    name="sortOrder"
                    type="number"
                    min="0"
                    defaultValue={draft.sortOrder}
                  />
                </label>
              </div>
            </fieldset>

            <div className="flow-actions">
              <button
                type="button"
                className="button button-outline"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
              <button className="button button-green" disabled={busy}>
                {busy ? "Saving…" : "Save asset"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
