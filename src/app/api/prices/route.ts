// app/api/prices/route.ts  (replaces the previous version: prices for every enabled asset in the database)
import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";

export const dynamic = "force-dynamic"; // reads the assets table; CoinGecko calls are still cached for 60s below

type Row = {
  id: string;
  current_price: number;
  price_change_percentage_24h: number | null;
  sparkline_in_7d?: { price: number[] };
};
type Quote = { price: number; change: number; spark: number[] };

export async function GET() {
  try {
    const assets = await getPrisma().asset.findMany({
      where: { enabled: true },
      select: { id: true, coingeckoId: true, fixedPrice: true },
    });
    const out: Record<string, Quote> = {};

    // fixed-price assets (e.g. stablecoins) are always available
    for (const a of assets) {
      if (a.fixedPrice)
        out[a.id] = {
          price: Number(a.fixedPrice.toString()),
          change: 0,
          spark: [],
        };
    }

    // live prices (+ 7-day sparkline) for everything with a CoinGecko id
    const bySymbol = new Map<string, string>(); // coingeckoId -> symbol
    for (const a of assets)
      if (a.coingeckoId) bySymbol.set(a.coingeckoId, a.id);
    if (bySymbol.size) {
      try {
        const headers: Record<string, string> = {};
        if (process.env.COINGECKO_API_KEY)
          headers["x-cg-demo-api-key"] = process.env.COINGECKO_API_KEY;
        const url =
          "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&per_page=250&sparkline=true&price_change_percentage=24h&ids=" +
          encodeURIComponent([...bySymbol.keys()].join(","));
        const res = await fetch(url, { headers, next: { revalidate: 60 } });
        if (res.ok) {
          const rows: Row[] = await res.json();
          for (const r of rows) {
            const sym = bySymbol.get(r.id);
            if (!sym || typeof r.current_price !== "number") continue;
            const full = r.sparkline_in_7d?.price ?? [];
            const step = Math.max(1, Math.floor(full.length / 42));
            out[sym] = {
              price: r.current_price,
              change: r.price_change_percentage_24h ?? 0,
              spark: full.filter((_, i) => i % step === 0),
            };
          }
        }
      } catch {
        /* keep whatever we have (fixed prices) */
      }
    }

    if (Object.keys(out).length === 0) throw new Error("No prices");
    return NextResponse.json(out);
  } catch {
    return NextResponse.json({ error: "Prices unavailable" }, { status: 503 });
  }
}
