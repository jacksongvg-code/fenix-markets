import type { Candle } from "./types";

export function rsi(closes: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d > 0) gain += d;
    else loss -= d;
  }
  gain /= period;
  loss /= period;
  out[period] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    gain = (gain * (period - 1) + Math.max(d, 0)) / period;
    loss = (loss * (period - 1) + Math.max(-d, 0)) / period;
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
}

export function vwap(candles: Candle[]): number[] {
  let pv = 0;
  let v = 0;
  return candles.map((c) => {
    const tp = (c.high + c.low + c.close) / 3;
    pv += tp * c.volume;
    v += c.volume;
    return v > 0 ? pv / v : c.close;
  });
}

export function sma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  let acc = 0;
  for (let i = 0; i < values.length; i++) {
    acc += values[i];
    if (i >= period) acc -= values[i - period];
    if (i >= period - 1) out[i] = acc / period;
  }
  return out;
}

export function atr(candles: Candle[], period = 20): number {
  const closed = candles.slice(Math.max(0, candles.length - 1 - period), candles.length - 1);
  if (!closed.length) return candles[candles.length - 1]?.high - candles[candles.length - 1]?.low || 1;
  const s = closed.reduce((a, c) => a + (c.high - c.low), 0);
  return Math.max(s / closed.length, 1e-9);
}

export interface ProfileBin {
  price: number;
  top: number;
  volume: number;
  inVA: boolean;
  isPoc: boolean;
}

export interface Profile {
  bins: ProfileBin[];
  poc: number;
  vah: number;
  val: number;
  binSize: number;
  maxVol: number;
  total: number;
}

export function volumeProfile(candles: Candle[], tick: number, targetBins = 48): Profile {
  if (!candles.length) {
    return { bins: [], poc: 0, vah: 0, val: 0, binSize: tick, maxVol: 0, total: 0 };
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (const c of candles) {
    if (c.low < lo) lo = c.low;
    if (c.high > hi) hi = c.high;
  }
  const range = Math.max(hi - lo, tick * 10);
  let binSize = range / targetBins;
  binSize = Math.max(tick, Math.ceil(binSize / tick) * tick);
  const n = Math.floor((hi - lo) / binSize) + 1;
  const vols = new Array<number>(n).fill(0);
  for (const c of candles) {
    const b0 = Math.min(n - 1, Math.max(0, Math.floor((c.low - lo) / binSize)));
    const b1 = Math.min(n - 1, Math.max(0, Math.floor((c.high - lo) / binSize)));
    const span = b1 - b0 + 1;
    const per = c.volume / span;
    for (let b = b0; b <= b1; b++) vols[b] += per;
  }
  let total = 0;
  let pocIdx = 0;
  for (let i = 0; i < n; i++) {
    total += vols[i];
    if (vols[i] > vols[pocIdx]) pocIdx = i;
  }
  let acc = vols[pocIdx];
  let up = pocIdx;
  let dn = pocIdx;
  while (acc < 0.7 * total && (up < n - 1 || dn > 0)) {
    const vu = up < n - 1 ? vols[up + 1] : -1;
    const vd = dn > 0 ? vols[dn - 1] : -1;
    if (vu >= vd) {
      up++;
      acc += vu;
    } else {
      dn--;
      acc += vd;
    }
  }
  const bins: ProfileBin[] = vols.map((v, i) => ({
    price: lo + i * binSize,
    top: lo + (i + 1) * binSize,
    volume: v,
    inVA: i >= dn && i <= up,
    isPoc: i === pocIdx,
  }));
  const rt = (v: number) => Math.round(v / tick) * tick;
  return {
    bins,
    poc: rt(lo + (pocIdx + 0.5) * binSize),
    vah: rt(lo + (up + 1) * binSize),
    val: rt(lo + dn * binSize),
    binSize,
    maxVol: vols[pocIdx],
    total,
  };
}
