// lib/assets.ts  (server only: reads the assets table)
import { getPrisma } from "@/lib/db";
import type { AssetRow } from "@/lib/loan-assets";

type D = { toString(): string };
type DbAsset = {
  id: string;
  name: string;
  glyph: string;
  color: string;
  category: string;
  network: string;
  coingeckoId: string | null;
  fixedPrice: D | null;
  supplied: D;
  borrowed: D;
  supplyApy: D;
  borrowApr: D;
  borrowable: boolean;
  collateral: boolean;
  maxLtv: D;
  liqThreshold: D;
  liqPenalty: D;
  addressFormat: string;
  enabled: boolean;
  sortOrder: number;
};

const n = (d: D) => Number(d.toString());

export function toAssetRow(a: DbAsset): AssetRow {
  return {
    id: a.id,
    name: a.name,
    glyph: a.glyph || a.id[0],
    color: a.color,
    category: a.category === "stablecoin" ? "stablecoin" : "crypto",
    network: a.network,
    coingeckoId: a.coingeckoId,
    fixedPrice: a.fixedPrice ? n(a.fixedPrice) : null,
    supplied: n(a.supplied),
    borrowed: n(a.borrowed),
    supplyApy: n(a.supplyApy),
    borrowApr: n(a.borrowApr),
    borrowable: a.borrowable,
    collateral: a.collateral,
    maxLtv: n(a.maxLtv),
    liqThreshold: n(a.liqThreshold),
    liqPenalty: n(a.liqPenalty),
    addressFormat:
      a.addressFormat === "evm" || a.addressFormat === "btc"
        ? a.addressFormat
        : "other",
    enabled: a.enabled,
    sortOrder: a.sortOrder,
  };
}

export async function getAssetRows(onlyEnabled = true): Promise<AssetRow[]> {
  const rows = await getPrisma().asset.findMany({
    where: onlyEnabled ? { enabled: true } : undefined,
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  return rows.map(toAssetRow);
}
