"use client";

import { useEffect, useState } from "react";

export type Sym = "BTC" | "ETH" | "SOL"; // the three featured coins in the hero / market panel
export type Quote = { price: number; change: number; spark?: number[] };
/** Prices keyed by asset symbol. Any asset in your assets table can appear here. */
export type Quotes = Record<string, Quote | undefined>;

/** Fetches cached prices from /api/prices and refreshes every 60s. */
export function useCryptoPrices() {
  const [quotes, setQuotes] = useState<Quotes>({});
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch("/api/prices");
        if (!res.ok) throw new Error("bad response");
        const data = await res.json();
        if (!alive) return;
        setQuotes(data);
        setStatus("ready");
      } catch {
        if (alive) setStatus((s) => (s === "ready" ? s : "error"));
      }
    }
    load();
    const id = window.setInterval(load, 60_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  return { quotes, status };
}

const usd = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);

export function PriceTicker() {
  const { quotes, status } = useCryptoPrices();
  if (status !== "ready") return null; // hides itself if prices can't load
  return (
    <div className="ticker-bar">
      <div className="wrap ticker-inner">
        <span className="ticker-live">
          <i /> Live prices
        </span>
        {(["BTC", "ETH", "SOL"] as Sym[]).map((s) => {
          const q = quotes[s];
          if (!q) return null;
          const up = q.change >= 0;
          return (
            <span className="tick" key={s}>
              <b>{s}</b> {usd(q.price)}{" "}
              <em className={up ? "up" : "down"}>
                {up ? "▲" : "▼"} {Math.abs(q.change).toFixed(1)}%
              </em>
            </span>
          );
        })}
      </div>
    </div>
  );
}
