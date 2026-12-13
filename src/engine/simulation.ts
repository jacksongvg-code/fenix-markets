import { ASSETS, ASSET_IDS, roundTick } from "./assets";
import { volumeProfile } from "./indicators";
import { SCENARIOS, type ScenarioDef } from "./scenarios";
import type {
  AssetConfig,
  AssetId,
  BrokerFlow,
  Candle,
  Dir,
  EngineSnapshot,
  GexLevels,
  MacroKey,
  MacroState,
  Quote,
  Regime,
  ScenarioId,
  Trade,
} from "./types";

export const SUBTICKS = 20;
export const CANDLE_MS = 60_000;
const HISTORY = 170;
const MAX_CANDLES = 280;
const MAX_TRADES = 140;

const BROKER_DEFS: Omit<BrokerFlow, "buy" | "sell" | "net">[] = [
  { name: "UBS BB", short: "UBS", foreign: true },
  { name: "J.P. Morgan", short: "JPM", foreign: true },
  { name: "Morgan Stanley", short: "MS", foreign: true },
  { name: "Goldman Sachs", short: "GS", foreign: true },
  { name: "XP Investimentos", short: "XP", foreign: false },
  { name: "BTG Pactual", short: "BTG", foreign: false },
];

function gauss(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function logn(mean: number, sigma: number): number {
  return mean * Math.exp(sigma * gauss() - (sigma * sigma) / 2);
}
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const sgn = (x: number): Dir => (x > 0 ? 1 : x < 0 ? -1 : 0);

interface SimParams {
  drift: number;
  vol: number;
  volumeMult: number;
  deltaBias: number;
  absorb: Dir;
  target?: number;
  reversion: number;
}

interface Levels {
  vah: number;
  val: number;
  poc: number;
}

interface Frozen extends Levels {
  vaW: number;
  price: number;
}

interface AssetState {
  candles: Candle[];
  trades: Trade[];
  brokers: BrokerFlow[];
  gex: GexLevels;
  frozen: Frozen;
  live: Levels;
  sessionOpen: number;
}

function sessionStart(): number {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  return d.getTime();
}

function initMacro(): MacroState {
  const mk = (
    key: MacroKey,
    label: string,
    sub: string,
    value: number,
    open: number,
    decimals: number,
    unit: "pct" | "idx" | "usd",
  ) => ({ key, label, sub, value, open, decimals, unit, history: [value] });
  return {
    us10y: mk("us10y", "US10Y", "Treasury 10 anos", 4.284, 4.272, 3, "pct"),
    dxy: mk("dxy", "DXY", "Índice Dólar", 104.37, 104.31, 2, "idx"),
    spx: mk("spx", "S&P 500", "E-mini (ES)", 5934.25, 5934.25, 2, "idx"),
    di: mk("di", "DI1F27", "Juros local Jan/27", 14.86, 14.85, 2, "pct"),
    wti: mk("wti", "WTI", "Petróleo (US$/bbl)", 71.42, 71.2, 2, "usd"),
    gold: mk("gold", "OURO", "Gold (US$/oz)", 2651.3, 2649.6, 1, "usd"),
  };
}

export function scenarioBias(sc: ScenarioDef, cfg: AssetConfig): Dir {
  return sgn(cfg.corrUs10y * sgn(sc.drift.us10y) + cfg.corrDxy * sgn(sc.drift.dxy));
}

export class MarketEngine {
  asset: AssetId = "WINFUT";
  scenario: ScenarioId = "neutral";
  paused = false;
  speed = 1;

  private st: Record<AssetId, AssetState>;
  private macro: MacroState;
  private subtick = 0;
  private tickCount = 0;
  private candleCounter = 0;
  private scenarioStart = 0;
  private tradeSeq = 0;

  constructor() {
    this.macro = initMacro();
    const t0 = sessionStart();
    this.st = {} as Record<AssetId, AssetState>;
    for (const id of ASSET_IDS) {
      const cfg = ASSETS[id];
      const price = cfg.basePrice;
      const atr = cfg.basePrice * cfg.candleVolPct;
      const first: Candle = {
        time: t0,
        open: price,
        high: price,
        low: price,
        close: price,
        volume: 0,
        buyVol: 0,
        sellVol: 0,
        delta: 0,
      };
      this.st[id] = {
        candles: [first],
        trades: [],
        brokers: BROKER_DEFS.map((b) => ({ ...b, buy: 0, sell: 0, net: 0 })),
        gex: {
          callWall: roundTick(price + atr * 6, cfg.strikeStep),
          putWall: roundTick(price - atr * 6, cfg.strikeStep),
          zeroGamma: roundTick(price - atr * 2, cfg.tick),
          iv: 16,
          manual: false,
          regimeOverride: null,
        },
        frozen: { vah: price, val: price, poc: price, vaW: atr * 4, price },
        live: { vah: price, val: price, poc: price },
        sessionOpen: price,
      };
    }
    for (let i = 0; i < HISTORY * SUBTICKS; i++) this.step(true);
    for (const id of ASSET_IDS) {
      const s = this.st[id];
      const cfg = ASSETS[id];
      for (const b of s.brokers) {
        b.buy = Math.round(logn(cfg.lotMean * 120, 0.5));
        b.sell = Math.round(logn(cfg.lotMean * 120, 0.5));
        b.net = b.buy - b.sell;
      }
      s.sessionOpen = s.candles[0].open;
    }
    this.applyScenario("neutral");
    for (let i = 0; i < SUBTICKS * 3; i++) this.step(false);
  }

  // ---------- controls ----------
  setAsset(id: AssetId) {
    this.asset = id;
  }
  setPaused(p: boolean) {
    this.paused = p;
  }
  setSpeed(s: number) {
    this.speed = s;
  }
  setGex(patch: Partial<GexLevels>) {
    const s = this.st[this.asset];
    s.gex = { ...s.gex, ...patch };
  }
  resetGexAuto() {
    const s = this.st[this.asset];
    const cfg = ASSETS[this.asset];
    const sc = SCENARIOS[this.scenario];
    s.gex = this.computeGex(sc, cfg, s, scenarioBias(sc, cfg));
  }

  applyScenario(id: ScenarioId) {
    this.scenario = id;
    this.scenarioStart = this.candleCounter;
    const sc = SCENARIOS[id];
    for (const aid of ASSET_IDS) {
      const cfg = ASSETS[aid];
      const s = this.st[aid];
      const atr = cfg.basePrice * cfg.candleVolPct;
      const price = s.candles[s.candles.length - 1].close;
      s.frozen = {
        ...s.live,
        vaW: Math.max(s.live.vah - s.live.val, atr * 3),
        price,
      };
      if (!s.gex.manual) {
        s.gex = this.computeGex(sc, cfg, s, scenarioBias(sc, cfg));
      }
    }
  }

  private computeGex(sc: ScenarioDef, cfg: AssetConfig, s: AssetState, bias: Dir): GexLevels {
    const atr = cfg.basePrice * cfg.candleVolPct;
    const { vah, val, poc, vaW, price } = s.frozen;
    const rs = (v: number) => roundTick(v, cfg.strikeStep);
    const rt = (v: number) => roundTick(v, cfg.tick);
    let callWall: number;
    let putWall: number;
    let zeroGamma: number;
    switch (sc.id) {
      case "macro_absorption": {
        const b = bias || -1;
        if (b > 0) {
          putWall = rs(val - 0.18 * vaW);
          callWall = rs(vah + 0.9 * vaW);
          zeroGamma = rt(val - 0.1 * vaW);
        } else {
          callWall = rs(vah + 0.18 * vaW);
          putWall = rs(val - 0.9 * vaW);
          zeroGamma = rt(val - 0.3 * vaW);
        }
        break;
      }
      case "negative_gamma": {
        const b = bias || -1;
        if (b < 0) {
          putWall = rs(price - 10 * atr);
          callWall = rs(price + 6 * atr);
          zeroGamma = rt(price + 0.6 * atr);
        } else {
          callWall = rs(price + 10 * atr);
          putWall = rs(price - 6 * atr);
          zeroGamma = rt(price + 1.5 * atr);
        }
        break;
      }
      case "positive_pin":
        callWall = rs(poc + 0.9 * vaW);
        putWall = rs(poc - 0.9 * vaW);
        zeroGamma = rt(val - 0.4 * vaW);
        break;
      case "risk_on": {
        const b = bias || 1;
        callWall = rs(vah + (b > 0 ? 1.2 : 0.5) * vaW);
        putWall = rs(val - (b > 0 ? 0.5 : 1.2) * vaW);
        zeroGamma = rt(val - 0.3 * vaW);
        break;
      }
      case "trap": {
        const b = bias || -1;
        callWall = rs(vah + (b < 0 ? 0.3 : 0.8) * vaW);
        putWall = rs(val - (b < 0 ? 0.8 : 0.3) * vaW);
        zeroGamma = rt(val - 0.3 * vaW);
        break;
      }
      default:
        callWall = rs(vah + 0.6 * vaW);
        putWall = rs(val - 0.6 * vaW);
        zeroGamma = rt(val - 0.3 * vaW);
    }
    if (callWall <= putWall) callWall = rs(putWall + 2 * cfg.strikeStep);
    return { callWall, putWall, zeroGamma, iv: sc.iv, manual: false, regimeOverride: null };
  }

  // ---------- scripts ----------
  private script(sc: ScenarioDef, bias: Dir, age: number, s: AssetState): SimParams {
    const f = s.frozen;
    const base: SimParams = {
      drift: 0,
      vol: 1,
      volumeMult: 1,
      deltaBias: 0,
      absorb: 0,
      target: s.live.poc,
      reversion: 0.0025,
    };
    switch (sc.id) {
      case "macro_absorption": {
        const b = bias || -1;
        const ext = b > 0 ? f.val : f.vah;
        if (age < 6)
          return { drift: -b * 0.45, vol: 0.9, volumeMult: 0.85, deltaBias: -b * 0.25, absorb: 0, target: ext, reversion: 0.03 };
        if (age < 14)
          return { drift: 0, vol: 0.55, volumeMult: 2.6, deltaBias: b * 0.85, absorb: b, target: ext, reversion: 0.08 };
        if (age < 30)
          return { drift: b * 0.6, vol: 1.1, volumeMult: 1.5, deltaBias: b * 0.55, absorb: 0, reversion: 0 };
        return { ...base, deltaBias: b * 0.2, target: undefined };
      }
      case "negative_gamma": {
        const b = bias || -1;
        const wall = b > 0 ? s.gex.callWall : s.gex.putWall;
        if (age < 3) return { drift: b * 0.5, vol: 1.3, volumeMult: 1.3, deltaBias: b * 0.35, absorb: 0, reversion: 0 };
        if (age < 16) return { drift: b * 0.8, vol: 2.0, volumeMult: 1.9, deltaBias: b * 0.7, absorb: 0, reversion: 0 };
        if (age < 28)
          return { drift: 0, vol: 1.6, volumeMult: 1.4, deltaBias: -b * 0.5, absorb: (-b) as Dir, target: wall, reversion: 0.05 };
        return { drift: 0, vol: 1.3, volumeMult: 1.1, deltaBias: 0, absorb: 0, target: wall, reversion: 0.02 };
      }
      case "positive_pin": {
        const target = f.poc + Math.sin((age / 9) * 2 * Math.PI) * f.vaW * 0.95;
        const edge = sgn(target - f.poc);
        return { drift: 0, vol: 0.65, volumeMult: 0.8, deltaBias: -edge * 0.15, absorb: 0, target, reversion: 0.04 };
      }
      case "risk_on": {
        const b = bias || 1;
        if (age < 40) {
          const cyc = age % 10;
          if (cyc >= 7) return { drift: -b * 0.3, vol: 0.8, volumeMult: 0.65, deltaBias: -b * 0.05, absorb: 0, reversion: 0 };
          if (cyc <= 1) return { drift: b * 0.7, vol: 1.1, volumeMult: 2.0, deltaBias: b * 0.65, absorb: 0, reversion: 0 };
          return { drift: b * 0.4, vol: 1, volumeMult: 1.35, deltaBias: b * 0.5, absorb: 0, reversion: 0 };
        }
        return { ...base, deltaBias: b * 0.15 };
      }
      case "trap": {
        const b = bias || -1;
        if (age < 12) return { drift: -b * 0.3, vol: 0.8, volumeMult: 0.6, deltaBias: b * 0.4, absorb: 0, reversion: 0 };
        if (age < 22) return { drift: b * 0.9, vol: 1.3, volumeMult: 1.8, deltaBias: b * 0.7, absorb: 0, reversion: 0 };
        return { ...base, deltaBias: b * 0.2 };
      }
      default:
        return base;
    }
  }

  // ---------- stepping ----------
  step(warm = false) {
    this.tickCount++;
    this.subtick++;
    const closing = this.subtick >= SUBTICKS;
    const age = this.candleCounter - this.scenarioStart;
    this.stepMacro(age);
    for (const id of ASSET_IDS) this.stepAsset(id, age, closing, warm);
    const es = this.st.ES.candles;
    this.macro.spx.value = es[es.length - 1].close;
    this.macro.spx.open = this.st.ES.sessionOpen;
    if (this.tickCount % 2 === 0) {
      const h = this.macro.spx.history;
      h.push(this.macro.spx.value);
      if (h.length > 90) h.shift();
    }
    if (closing) {
      this.subtick = 0;
      this.candleCounter++;
    }
  }

  private stepMacro(age: number) {
    const sc = SCENARIOS[this.scenario];
    const decay = age < 20 ? 1 : age < 40 ? 0.3 : 0;
    const noise: Record<MacroKey, number> = { us10y: 0.001, dxy: 0.005, spx: 0, di: 0.0008, wti: 0.015, gold: 0.25 };
    const scale: Record<MacroKey, number> = { us10y: 0.01, di: 0.01, dxy: 1, spx: 1, wti: 1, gold: 1 };
    const revert = sc.drift.us10y === 0 && sc.drift.dxy === 0;
    for (const key of Object.keys(this.macro) as MacroKey[]) {
      if (key === "spx") continue;
      const m = this.macro[key];
      m.value +=
        (sc.drift[key] * scale[key] * decay) / SUBTICKS +
        gauss() * noise[key] +
        (revert ? (m.open - m.value) * 0.006 : 0);
      if (this.tickCount % 2 === 0) {
        m.history.push(m.value);
        if (m.history.length > 90) m.history.shift();
      }
    }
  }

  private stepAsset(id: AssetId, age: number, closing: boolean, warm: boolean) {
    const cfg = ASSETS[id];
    const s = this.st[id];
    const arr = s.candles;
    const cur = arr[arr.length - 1];
    const sc = SCENARIOS[this.scenario];
    const bias = scenarioBias(sc, cfg);
    const atr = cfg.basePrice * cfg.candleVolPct;
    const p = this.script(sc, bias, age, s);

    const prevClose = cur.close;
    const subVol = (atr * p.vol * 1.1) / Math.sqrt(SUBTICKS);
    let move = gauss() * subVol + (p.drift * atr) / SUBTICKS;
    if (p.target !== undefined) move += (p.target - prevClose) * p.reversion;
    let price = prevClose + move;
    let excursion = price;
    if (p.absorb !== 0 && p.target !== undefined) {
      const limit = p.target - p.absorb * 0.45 * atr;
      const beyond = p.absorb > 0 ? price < limit : price > limit;
      if (beyond) {
        excursion = price;
        price = limit + p.absorb * Math.random() * 0.4 * atr;
      }
    }
    price = roundTick(price, cfg.tick);
    excursion = roundTick(excursion, cfg.tick);
    cur.high = Math.max(cur.high, price, excursion);
    cur.low = Math.min(cur.low, price, excursion);
    cur.close = price;

    const v = Math.max(cfg.baseVolume / SUBTICKS / 10, logn(cfg.baseVolume / SUBTICKS, 0.5) * p.volumeMult);
    const dirMove = sgn(price - prevClose);
    let ab = p.absorb !== 0 ? p.deltaBias * 0.85 - dirMove * 0.15 : p.deltaBias * 0.55 + dirMove * 0.45;
    ab = clamp(ab + gauss() * 0.2, -0.95, 0.95);
    const buy = v * (0.5 + ab / 2);
    const sell = v - buy;
    cur.volume += v;
    cur.buyVol += buy;
    cur.sellVol += sell;
    cur.delta = cur.buyVol - cur.sellVol;

    if (!warm) {
      const foreignBias = sc.foreignStrength * bias;
      this.spawnTrades(cfg, s, cur, ab, p.volumeMult, foreignBias);
      this.stepBrokers(cfg, s, foreignBias);
    }

    if (closing) {
      const next: Candle = {
        time: cur.time + CANDLE_MS,
        open: cur.close,
        high: cur.close,
        low: cur.close,
        close: cur.close,
        volume: 0,
        buyVol: 0,
        sellVol: 0,
        delta: 0,
      };
      arr.push(next);
      if (arr.length > MAX_CANDLES) arr.shift();
      const prof = volumeProfile(arr, cfg.tick);
      s.live = { vah: prof.vah, val: prof.val, poc: prof.poc };
    }
  }

  private spawnTrades(cfg: AssetConfig, s: AssetState, cur: Candle, ab: number, volumeMult: number, foreignBias: number) {
    const count = 1 + (Math.random() < 0.5 ? 1 : 0) + (volumeMult > 1.7 ? 1 : 0);
    const simNow = cur.time + (this.subtick / SUBTICKS) * CANDLE_MS;
    for (let i = 0; i < count; i++) {
      let qty = cfg.lotMean * Math.exp(1.2 * gauss()) * (volumeMult > 1.5 ? 1.7 : 1);
      qty = cfg.qtyDecimals === 0 ? Math.max(1, Math.round(qty)) : Math.max(0.01, Number(qty.toFixed(cfg.qtyDecimals)));
      const side: "buy" | "sell" = Math.random() < 0.5 + ab / 2 ? "buy" : "sell";
      const off = Math.random() < 0.5 ? cfg.tick : 0;
      const price = roundTick(cur.close + (side === "buy" ? off : -off), cfg.tick);
      const inst = qty >= cfg.instLot;
      let broker: Omit<BrokerFlow, "buy" | "sell" | "net">;
      if (inst) {
        const sideDir = side === "buy" ? 1 : -1;
        const aligned = foreignBias === 0 || sgn(foreignBias) === sideDir;
        const pForeign = aligned ? 0.8 : 0.45;
        broker =
          Math.random() < pForeign
            ? BROKER_DEFS[Math.floor(Math.random() * 4)]
            : BROKER_DEFS[4 + Math.floor(Math.random() * 2)];
      } else {
        broker = BROKER_DEFS[Math.floor(Math.random() * BROKER_DEFS.length)];
      }
      s.trades.push({
        id: ++this.tradeSeq,
        time: simNow + i * 150,
        price,
        qty,
        side,
        broker: broker.short,
        foreign: broker.foreign,
        original: qty >= cfg.instLot * 3,
      });
    }
    if (s.trades.length > MAX_TRADES) s.trades.splice(0, s.trades.length - MAX_TRADES);
  }

  private stepBrokers(cfg: AssetConfig, s: AssetState, foreignBias: number) {
    for (const b of s.brokers) {
      const q = logn(cfg.lotMean * 3, 0.8);
      const bias = b.foreign ? foreignBias : -foreignBias * 0.8;
      const pBuy = 0.5 + bias * 0.35;
      if (Math.random() < pBuy) b.buy += q;
      else b.sell += q;
      b.net = b.buy - b.sell;
    }
  }

  // ---------- snapshot ----------
  regime(id: AssetId = this.asset): Regime {
    const s = this.st[id];
    if (s.gex.regimeOverride) return s.gex.regimeOverride;
    const price = s.candles[s.candles.length - 1].close;
    return price >= s.gex.zeroGamma ? "positive" : "negative";
  }

  snapshot(): EngineSnapshot {
    const a = this.asset;
    const s = this.st[a];
    const candles = s.candles.slice();
    candles[candles.length - 1] = { ...candles[candles.length - 1] };
    const quotes = {} as Record<AssetId, Quote>;
    for (const id of ASSET_IDS) {
      const st = this.st[id];
      const price = st.candles[st.candles.length - 1].close;
      const change = price - st.sessionOpen;
      quotes[id] = { price, change, changePct: (change / st.sessionOpen) * 100 };
    }
    const macro = {} as MacroState;
    for (const key of Object.keys(this.macro) as MacroKey[]) {
      macro[key] = { ...this.macro[key], history: this.macro[key].history.slice() };
    }
    return {
      asset: a,
      scenario: this.scenario,
      scenarioAge: this.candleCounter - this.scenarioStart,
      candleProgress: this.subtick / SUBTICKS,
      paused: this.paused,
      speed: this.speed,
      tick: this.tickCount,
      candles,
      trades: s.trades.slice(),
      brokers: s.brokers.map((b) => ({ ...b })),
      macro,
      gex: { ...s.gex },
      quotes,
    };
  }
}
