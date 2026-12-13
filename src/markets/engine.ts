import { BY_KEY, UNIVERSE, keyOf, type Instrument, type Market } from "./universe";

export interface Quote {
  price: number;
  prev: number; // fechamento anterior
  open: number;
  high: number;
  low: number;
  volume: number; // volume financeiro simulado (moeda local)
  hist: number[];
  source: "sim" | "real";
  realAt?: number;
  realSrc?: string;
  extra?: string; // ex.: taxa de funding dos perpétuos
}

export type Quotes = Record<string, Quote>;

const HIST = 64;

function gauss(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Seguidores: preço = líder × (base seguidor / base líder). Mantém coerência entre ativos. */
const FOLLOW: [string, string][] = [
  ["B3:WIN", "B3:IBOV"],
  ["B3:IND", "B3:IBOV"],
  ["B3:BOVA11", "B3:IBOV"],
  ["B3:BOVV11", "B3:IBOV"],
  ["B3:DOL", "B3:WDO"],
  ["B3:WSP", "US:SPX"],
  ["B3:IVVB11", "US:SPX"],
  ["B3:SPXI11", "US:SPX"],
  ["B3:NASD11", "US:NDX"],
  ["US:ES", "US:SPX"],
  ["US:MES", "US:SPX"],
  ["US:SPY", "US:SPX"],
  ["US:VOO", "US:SPX"],
  ["US:NQ", "US:NDX"],
  ["US:MNQ", "US:NDX"],
  ["US:QQQ", "US:NDX"],
  ["US:YM", "US:DJI"],
  ["US:DIA", "US:DJI"],
  ["US:RTY", "US:RUT"],
  ["US:IWM", "US:RUT"],
  ["US:GLD", "US:GC"],
  ["US:EWZ", "B3:IBOV"],
  // ---- aba Bitcoin: tudo ancorado no BTC à vista
  ["CR:BTCUSDC", "CR:BTCUSDT"],
  ["CR:BTCFDUSD", "CR:BTCUSDT"],
  ["CR:WBTCUSDT", "CR:BTCUSDT"],
  ["CR:BTCBRL", "CR:BTCUSDT"],
  ["CR:BTCEUR", "CR:BTCUSDT"],
  ["CR:BTCJPY", "CR:BTCUSDT"],
  ["CR:BTCMXN", "CR:BTCUSDT"],
  ["CR:BTCTRY", "CR:BTCUSDT"],
  ["CR:BTCUSDT-PERP", "CR:BTCUSDT"],
  ["CR:BTCUSDC-PERP", "CR:BTCUSDT"],
  ["CR:BTCUSD-PERP", "CR:BTCUSDT"],
  ["CR:BTC1!", "CR:BTCUSDT"],
  ["CR:MBT1!", "CR:BTCUSDT"],
  ["CR:BIT", "CR:BTCBRL"],
  ...["IBIT", "FBTC", "GBTC", "BTC", "ARKB", "BITB", "HODL", "BTCO", "BRRR", "EZBC", "BTCW", "BITO"].map((t) => [`CR:${t}`, "CR:BTCUSDT"] as [string, string]),
  ...["QBTC11", "BITH11", "BITI11", "HASH11"].map((t) => [`CR:${t}`, "CR:BTCBRL"] as [string, string]),
];

/** ETFs alavancados/inversos: variação = alavancagem × variação do BTC no dia. */
const LEVERED: [string, string, number][] = [
  ["CR:BITX", "CR:BTCUSDT", 2],
  ["CR:BITU", "CR:BTCUSDT", 2],
  ["CR:SBIT", "CR:BTCUSDT", -2],
  ["CR:BITI", "CR:BTCUSDT", -1],
];

function seedQuote(i: Instrument): Quote {
  // abre o "dia" com variação inicial plausível
  const gap = gauss() * 0.006 * i.v;
  const prev = i.p / (1 + gap);
  const hist: number[] = [];
  let x = prev;
  for (let k = 0; k < HIST; k++) {
    x = x * (1 + gauss() * 0.0012 * i.v + (i.p - x) / i.p / (HIST - k + 2));
    hist.push(x);
  }
  hist[HIST - 1] = i.p;
  const hi = Math.max(...hist);
  const lo = Math.min(...hist);
  const MEGA = ["BTCUSDT", "BTCUSDT-PERP", "IBIT", "MSTR", "COIN", "PETR4", "VALE3", "ITUB4", "BBDC4", "BBAS3", "B3SA3", "WIN", "WDO", "DOL", "IND", "BOVA11", "AAPL", "MSFT", "NVDA", "AMZN", "TSLA", "META", "GOOGL", "SPY", "QQQ", "ES", "NQ", "CL", "GC"];
  const size = MEGA.includes(i.t) ? 2.5 + Math.random() : 0.04 + Math.random() ** 2 * 1.2;
  const volBase =
    i.ccy === "BTC"
      ? 20 + Math.random() * 300 // volume em BTC
      : i.c === "indices" || i.c === "juros"
        ? 0
        : (i.m === "B3" ? 4e8 : i.m === "CR" ? 1.2e9 : 3e9) * size * (i.c === "fiis" ? 0.05 : 1);
  return { price: i.p, prev, open: hist[0], high: hi, low: lo, volume: volBase, hist, source: "sim" };
}

export class MarketsEngine {
  q: Quotes = {};
  private factor: Record<Market, number> = { B3: 0, US: 0, CR: 0 };
  private sector: Record<string, number> = {};

  constructor() {
    for (const i of UNIVERSE) this.q[keyOf(i)] = seedQuote(i);
    this.applyFollowers(true);
  }

  private applyFollowers(init = false) {
    for (const [f, l] of FOLLOW) {
      const fi = BY_KEY[f];
      const li = BY_KEY[l];
      const fq = this.q[f];
      const lq = this.q[l];
      if (!fi || !li || !fq || !lq || fq.source === "real") continue;
      const k = fi.p / li.p;
      const price = lq.price * k * (1 + gauss() * 0.0002);
      fq.price = price;
      fq.prev = lq.prev * k;
      fq.open = lq.open * k;
      if (init || lq.source === "real") fq.hist = lq.hist.map((v) => v * k);
      fq.high = Math.max(lq.high * k, price);
      fq.low = Math.min(lq.low * k, price);
    }
    // BDR segue a ação americana; ADR segue a ação brasileira
    for (const i of UNIVERSE) {
      if (!i.pair || (i.c !== "bdrs" && i.c !== "adrs")) continue;
      const other = i.m === "B3" ? "US" : "B3";
      const lk = `${other}:${i.pair}`;
      const li = BY_KEY[lk];
      const lq = this.q[lk];
      const fq = this.q[keyOf(i)];
      if (!li || !lq || !fq || fq.source === "real") continue;
      // k usa o nível do líder: se o líder virou "real", o par acompanha a variação real
      const k = i.p / li.p;
      fq.price = lq.price * k * (1 + gauss() * 0.0006);
      fq.prev = lq.prev * k;
      fq.open = lq.open * k;
      if (init || lq.source === "real") fq.hist = lq.hist.map((v) => v * k);
      fq.high = Math.max(lq.high * k, fq.price);
      fq.low = Math.min(lq.low * k, fq.price);
    }
    for (const [f, l, lev] of LEVERED) {
      const fq = this.q[f];
      const lq = this.q[l];
      if (!fq || !lq || fq.source === "real" || !lq.prev) continue;
      const ret = lq.price / lq.prev - 1;
      fq.price = Math.max(0.01, fq.prev * (1 + lev * ret));
      if (init || lq.source === "real") {
        const base = lq.hist[0] || lq.prev;
        fq.hist = lq.hist.map((v) => fq.prev * (1 + lev * (v / base - 1)));
      }
      fq.high = Math.max(fq.high, fq.price);
      fq.low = Math.min(fq.low, fq.price);
    }
  }

  step() {
    // fatores de mercado com leve persistência
    this.factor.B3 = this.factor.B3 * 0.6 + gauss() * 0.8;
    this.factor.US = this.factor.US * 0.6 + gauss() * 0.8;
    this.factor.CR = this.factor.CR * 0.65 + gauss() * 0.9 + this.factor.US * 0.15;
    for (const k of Object.keys(this.sector)) this.sector[k] = this.sector[k] * 0.5 + gauss() * 0.7;
    const base = 0.0009;

    for (const i of UNIVERSE) {
      const key = keyOf(i);
      const q = this.q[key];
      if (q.source === "real") continue;
      const sk = `${i.m}:${i.s}`;
      if (this.sector[sk] === undefined) this.sector[sk] = gauss() * 0.7;
      let mkt = this.factor[i.m];
      // ativos "anti-risco"
      if (i.t === "VIX") mkt = -this.factor.US * 2.2;
      if (i.t === "WDO" || i.t === "DOL") mkt = -this.factor.B3 * 0.9;
      if (i.t === "DXY") mkt = -this.factor.US * 0.4;
      if (i.c === "juros" || i.s === "Juros (DI)") mkt = -this.factor[i.m] * 0.5;
      if (i.c === "empresas") mkt = this.factor.CR * 1.2 + this.factor.US * 0.3; // beta alto ao BTC
      if (i.c === "pares") mkt = -this.factor.CR * 0.3; // altcoins/BTC tendem a cair quando o BTC lidera
      const r = base * i.v * (0.55 * mkt + 0.3 * this.sector[sk] + 0.6 * gauss());
      // reversão suave ao preço-base para não "fugir" ao longo do dia
      const rev = ((i.p - q.price) / i.p) * 0.004;
      q.price = q.price * (1 + r + rev);
      q.high = Math.max(q.high, q.price);
      q.low = Math.min(q.low, q.price);
      if (q.volume > 0) q.volume += i.ccy === "BTC" ? Math.random() * 0.5 : Math.abs(r) * 1e9 * (i.m === "B3" ? 0.3 : 2) * (0.5 + Math.random());
    }
    this.applyFollowers();
    for (const i of UNIVERSE) {
      const q = this.q[keyOf(i)];
      q.hist = [...q.hist.slice(1), q.price];
    }
  }

  /** Aplica cotação real (brapi / Finnhub / Coinbase / Binance). */
  setReal(key: string, r: { price: number; prev?: number; high?: number; low?: number; open?: number; volume?: number; quoteVolume?: number }, src: string, extra?: string) {
    const q = this.q[key];
    if (!q || !(r.price > 0)) return;
    const first = q.source !== "real";
    if (first) {
      // reescala histórico para o nível real
      const k = r.price / q.price;
      q.hist = q.hist.map((v) => v * k);
    }
    q.price = r.price;
    if (r.prev && r.prev > 0) q.prev = r.prev;
    if (r.open && r.open > 0) q.open = r.open;
    if (r.high && r.high > 0) q.high = r.high;
    else q.high = Math.max(q.high, r.price);
    if (r.low && r.low > 0) q.low = r.low;
    else q.low = Math.min(q.low, r.price);
    if (r.quoteVolume && r.quoteVolume > 0) q.volume = r.quoteVolume;
    else if (r.volume && r.volume > 0) q.volume = r.volume * r.price;
    if (extra) q.extra = extra;
    q.hist = [...q.hist.slice(1), r.price];
    q.source = "real";
    q.realAt = Date.now();
    q.realSrc = src;
  }

  /** Ancora (sem marcar como real) em uma referência real — ex.: WDO a partir do USD/BRL. */
  anchor(key: string, price: number) {
    const q = this.q[key];
    if (!q || q.source === "real" || !(price > 0)) return;
    const k = price / q.price;
    q.price = price;
    q.prev *= k;
    q.open *= k;
    q.high *= k;
    q.low *= k;
    q.hist = q.hist.map((v) => v * k);
  }

  snapshot(): Quotes {
    const out: Quotes = {};
    for (const k in this.q) out[k] = { ...this.q[k] };
    return out;
  }
}

// ---------------------------------------------------------------------------
// Horário de pregão (sem feriados)
// ---------------------------------------------------------------------------
export interface Session {
  status: "ABERTO" | "PRÉ-ABERTURA" | "LEILÃO" | "PRÉ-MERCADO" | "AFTER-HOURS" | "FECHADO";
  open: boolean;
  clock: string;
  note: string;
}

function localParts(tz: string, now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const h = Number(g("hour")) % 24;
  const m = Number(g("minute"));
  const s = Number(g("second"));
  return { wd: g("weekday"), h, m, s, mins: h * 60 + m, clock: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` };
}

export function session(m: Market, now = new Date()): Session {
  if (m === "CR") {
    const p = localParts("UTC", now);
    return {
      status: "ABERTO",
      open: true,
      clock: p.clock,
      note: "Cripto à vista e perpétuos: 24h, 7 dias (UTC) · ETFs e ações seguem o pregão da bolsa onde estão listados (EUA ou B3) · variação de 24h",
    };
  }
  if (m === "B3") {
    const p = localParts("America/Sao_Paulo", now);
    const weekend = p.wd === "Sat" || p.wd === "Sun";
    let status: Session["status"] = "FECHADO";
    if (!weekend) {
      if (p.mins >= 9 * 60 + 45 && p.mins < 10 * 60) status = "PRÉ-ABERTURA";
      else if (p.mins >= 10 * 60 && p.mins < 16 * 60 + 55) status = "ABERTO";
      else if (p.mins >= 16 * 60 + 55 && p.mins < 17 * 60) status = "LEILÃO";
    }
    const fut = !weekend && p.mins >= 9 * 60 && p.mins < 18 * 60 + 25;
    return {
      status,
      open: status === "ABERTO",
      clock: p.clock,
      note: `Ações 10:00–17:00 · Futuros 09:00–18:25 (${fut ? "abertos" : "fechados"}) · horário de Brasília`,
    };
  }
  const p = localParts("America/New_York", now);
  const weekend = p.wd === "Sat" || p.wd === "Sun";
  let status: Session["status"] = "FECHADO";
  if (!weekend) {
    if (p.mins >= 4 * 60 && p.mins < 9 * 60 + 30) status = "PRÉ-MERCADO";
    else if (p.mins >= 9 * 60 + 30 && p.mins < 16 * 60) status = "ABERTO";
    else if (p.mins >= 16 * 60 && p.mins < 20 * 60) status = "AFTER-HOURS";
  }
  // CME: dom 18h → sex 17h ET, pausa diária 17h–18h
  const cme = !(p.wd === "Sat" || (p.wd === "Sun" && p.mins < 18 * 60) || (p.wd === "Fri" && p.mins >= 17 * 60) || (p.mins >= 17 * 60 && p.mins < 18 * 60));
  const brt = localParts("America/Sao_Paulo", now);
  const diff = Math.round(((brt.mins - p.mins + 1440) % 1440) / 60);
  return {
    status,
    open: status === "ABERTO",
    clock: p.clock,
    note: `NYSE/Nasdaq 09:30–16:00 ET (Brasília +${diff}h) · Futuros CME quase 24h (${cme ? "abertos" : "fechados"})`,
  };
}
