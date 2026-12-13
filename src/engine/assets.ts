import type { AssetConfig, AssetId } from "./types";

export const ASSET_IDS: AssetId[] = ["WINFUT", "WDOFUT", "ES", "BTCUSDT"];

export const ASSETS: Record<AssetId, AssetConfig> = {
  WINFUT: {
    id: "WINFUT",
    name: "Mini Índice Bovespa",
    exchange: "B3",
    basePrice: 128_500,
    tick: 5,
    strikeStep: 100,
    decimals: 0,
    qtyDecimals: 0,
    candleVolPct: 0.0009,
    baseVolume: 2400,
    instLot: 100,
    lotMean: 22,
    corrUs10y: -1,
    corrDxy: -1,
    unit: "pts",
    qtyUnit: "ctrs",
  },
  WDOFUT: {
    id: "WDOFUT",
    name: "Mini Dólar",
    exchange: "B3",
    basePrice: 5842.5,
    tick: 0.5,
    strikeStep: 10,
    decimals: 1,
    qtyDecimals: 0,
    candleVolPct: 0.0007,
    baseVolume: 1800,
    instLot: 50,
    lotMean: 11,
    corrUs10y: 1,
    corrDxy: 1,
    unit: "pts",
    qtyUnit: "ctrs",
  },
  ES: {
    id: "ES",
    name: "S&P 500 E-mini",
    exchange: "CME",
    basePrice: 5934.25,
    tick: 0.25,
    strikeStep: 5,
    decimals: 2,
    qtyDecimals: 0,
    candleVolPct: 0.0006,
    baseVolume: 1200,
    instLot: 25,
    lotMean: 5,
    corrUs10y: -1,
    corrDxy: -1,
    unit: "pts",
    qtyUnit: "ctrs",
  },
  BTCUSDT: {
    id: "BTCUSDT",
    name: "Bitcoin Perpétuo",
    exchange: "Binance",
    basePrice: 97_250,
    tick: 1,
    strikeStep: 250,
    decimals: 0,
    qtyDecimals: 2,
    candleVolPct: 0.0012,
    baseVolume: 180,
    instLot: 2,
    lotMean: 0.35,
    corrUs10y: -1,
    corrDxy: -1,
    unit: "USDT",
    qtyUnit: "BTC",
  },
};

export function roundTick(v: number, tick: number): number {
  const r = Math.round(v / tick) * tick;
  const d = tick < 1 ? Math.ceil(-Math.log10(tick)) : 0;
  return Number(r.toFixed(d));
}
