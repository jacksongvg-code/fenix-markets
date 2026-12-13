export type AssetId = "WINFUT" | "WDOFUT" | "ES" | "BTCUSDT";
export type ScenarioId =
  | "neutral"
  | "macro_absorption"
  | "negative_gamma"
  | "positive_pin"
  | "risk_on"
  | "trap";
export type Regime = "positive" | "negative";
export type Dir = -1 | 0 | 1;

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  buyVol: number;
  sellVol: number;
  delta: number;
}

export interface Trade {
  id: number;
  time: number;
  price: number;
  qty: number;
  side: "buy" | "sell";
  broker: string;
  foreign: boolean;
  original: boolean;
}

export interface BrokerFlow {
  name: string;
  short: string;
  foreign: boolean;
  buy: number;
  sell: number;
  net: number;
}

export type MacroKey = "us10y" | "dxy" | "spx" | "di" | "wti" | "gold";

export interface MacroSeries {
  key: MacroKey;
  label: string;
  sub: string;
  value: number;
  open: number;
  decimals: number;
  unit: "pct" | "idx" | "usd";
  history: number[];
}

export type MacroState = Record<MacroKey, MacroSeries>;

export interface GexLevels {
  callWall: number;
  putWall: number;
  zeroGamma: number;
  iv: number;
  manual: boolean;
  regimeOverride: Regime | null;
}

export interface AssetConfig {
  id: AssetId;
  name: string;
  exchange: string;
  basePrice: number;
  tick: number;
  strikeStep: number;
  decimals: number;
  qtyDecimals: number;
  candleVolPct: number;
  baseVolume: number;
  instLot: number;
  lotMean: number;
  corrUs10y: Dir;
  corrDxy: Dir;
  unit: string;
  qtyUnit: string;
}

export interface Quote {
  price: number;
  change: number;
  changePct: number;
}

export interface EngineSnapshot {
  asset: AssetId;
  scenario: ScenarioId;
  scenarioAge: number;
  candleProgress: number;
  paused: boolean;
  speed: number;
  tick: number;
  candles: Candle[];
  trades: Trade[];
  brokers: BrokerFlow[];
  macro: MacroState;
  gex: GexLevels;
  quotes: Record<AssetId, Quote>;
}
