// app/api/prices/route.ts
import { NextResponse } from "next/server";

export const revalidate = 60;

const URL =
  "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd&include_24hr_change=true";

export async function GET() {
  try {
    const headers: Record<string, string> = {};
    if (process.env.COINGECKO_API_KEY) {
      headers["x-cg-demo-api-key"] = process.env.COINGECKO_API_KEY;
    }
    const res = await fetch(URL, { headers, next: { revalidate: 60 } });
    if (!res.ok) throw new Error(`Upstream ${res.status}`);
    const d = await res.json();
    return NextResponse.json({
      BTC: { price: d.bitcoin.usd, change: d.bitcoin.usd_24h_change },
      ETH: { price: d.ethereum.usd, change: d.ethereum.usd_24h_change },
      SOL: { price: d.solana.usd, change: d.solana.usd_24h_change },
    });
  } catch {
    return NextResponse.json({ error: "Prices unavailable" }, { status: 503 });
  }
}
