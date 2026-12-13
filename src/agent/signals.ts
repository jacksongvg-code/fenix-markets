import type { Quote, Quotes } from "@/markets/engine";
import { change } from "@/markets/ui";
import { BY_KEY, UNIVERSE, keyOf, type Instrument, type Market } from "@/markets/universe";
import type { NewsEvent } from "./calendar";

export type Dir = -1 | 0 | 1;
export type Action = "COMPRA" | "VENDA" | "PREPARAR COMPRA" | "PREPARAR VENDA" | "AGUARDAR" | "AGUARDAR NOTÍCIA";

export interface MacroCtx {
  dxy: number; // % dia
  us10y: number; // bps
  vix: number; // % dia
  vixLevel: number;
  spx: number;
  ndx: number;
  ibov: number;
  wdo: number;
  di: number; // bps
  btc: number;
  oil: number;
  gold: number;
  score: number; // -4..+4
  regime: "RISK-ON" | "RISK-OFF" | "NEUTRO";
  drivers: string[];
}

export interface Check {
  key: "macro" | "tendencia" | "local" | "ifr" | "fluxo";
  label: string;
  ok: boolean;
  why: string;
}

export interface Signal {
  key: string;
  inst: Instrument;
  q: Quote;
  chg: number;
  dir: Dir;
  macroDir: Dir;
  trend: Dir;
  rsi: number;
  pos: number; // 0..1 dentro da faixa do dia
  fair: number; // preço justo (média intraday)
  checks: Check[];
  passed: number;
  conf: number; // 0..100
  action: Action;
  news?: { ev: NewsEvent; minutes: number };
  plan?: { entry: number; stop: number; t1: number; t2: number; rr: number };
}

const sgn = (x: number): Dir => (x > 0 ? 1 : x < 0 ? -1 : 0);
const pct = (k: string, qs: Quotes) => {
  const i = BY_KEY[k];
  const q = qs[k];
  return i && q ? change(i, q).value : 0;
};

export function macroContext(qs: Quotes): MacroCtx {
  const c: Omit<MacroCtx, "score" | "regime" | "drivers"> = {
    dxy: pct("US:DXY", qs),
    us10y: pct("US:US10Y", qs),
    vix: pct("US:VIX", qs),
    vixLevel: qs["US:VIX"]?.price ?? 16,
    spx: pct("US:SPX", qs),
    ndx: pct("US:NDX", qs),
    ibov: pct("B3:IBOV", qs),
    wdo: pct("B3:WDO", qs),
    di: pct("B3:DI1F27", qs),
    btc: pct("CR:BTCUSDT", qs),
    oil: pct("US:CL", qs),
    gold: pct("US:GC", qs),
  };
  let score = 0;
  const drivers: string[] = [];
  if (c.spx > 0.2) (score++, drivers.push("S&P em alta"));
  else if (c.spx < -0.2) (score--, drivers.push("S&P em queda"));
  if (c.vix < -3 || c.vixLevel < 14) (score++, drivers.push("VIX baixo/caindo"));
  else if (c.vix > 4 || c.vixLevel > 22) (score--, drivers.push("VIX subindo (medo)"));
  if (c.dxy < -0.1) (score++, drivers.push("DXY fraco"));
  else if (c.dxy > 0.1) (score--, drivers.push("DXY forte"));
  if (c.us10y < -2) (score++, drivers.push("Treasuries fechando"));
  else if (c.us10y > 2) (score--, drivers.push("Treasuries abrindo"));
  const regime = score >= 2 ? "RISK-ON" : score <= -2 ? "RISK-OFF" : "NEUTRO";
  if (!drivers.length) drivers.push("macro sem direção clara");
  return { ...c, score, regime, drivers };
}

/** Viés macro (a CAUSA) para cada tipo de ativo, com o motivo em português. */
function macroBias(i: Instrument, m: MacroCtx): [Dir, string] {
  const risk = sgn(m.score);
  const t = i.t;
  const f = (v: number, u = "%") => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(u === "%" ? 2 : 1).replace(".", ",")}${u}`;
  const riskTxt = m.regime === "RISK-ON" ? "apetite a risco global" : m.regime === "RISK-OFF" ? "aversão a risco global" : "macro global neutro";
  if (t === "VIX") return [(-risk) as Dir, `${riskTxt} (${m.drivers.slice(0, 2).join(", ")})`];
  if (t === "DXY") return [sgn(m.dxy), `DXY ${f(m.dxy)} no dia`];
  if (t === "6L") return [sgn(-(m.dxy + (m.score < 0 ? 0.2 : 0))), `DXY ${f(m.dxy)} e ${riskTxt}`];
  if (t === "WDO" || t === "DOL") {
    const v = m.dxy * 2 - m.score * 0.3 + m.us10y * 0.05;
    return [sgn(v), `DXY ${f(m.dxy)}, US10Y ${f(m.us10y, " bps")} e ${riskTxt}`];
  }
  if (i.c === "juros") return [sgn(m.us10y), `Treasuries ${f(m.us10y, " bps")}`];
  if (i.s === "Juros (DI)") return [sgn(m.di + m.us10y * 0.3), `DI ${f(m.di, " bps")} e US10Y ${f(m.us10y, " bps")}`];
  if (["ZN", "ZB", "TLT", "IEF"].includes(t)) return [sgn(-m.us10y), `US10Y ${f(m.us10y, " bps")} (preço do título anda contra a taxa)`];
  if (["GC", "GLD", "SI", "SLV", "GOLD11"].includes(t)) return [sgn(-m.dxy * 2 - m.score * 0.2), `DXY ${f(m.dxy)} e ${riskTxt} (metais = proteção)`];
  if (["CL", "USO", "XLE"].includes(t) || i.s === "Petróleo e Gás" || i.s === "Energia") return [sgn(m.oil * 2 + m.score * 0.3), `petróleo WTI ${f(m.oil)} e ${riskTxt}`];
  if (i.m === "CR") {
    if (i.c === "pares") return [0, "pares em BTC não têm causa macro direta"];
    const lev = t === "SBIT" || t === "BITI" ? -1 : 1;
    const d = sgn(m.btc * 2 - m.dxy * 3 + m.ndx);
    return [(d * lev) as Dir, `BTC ${f(m.btc)}, DXY ${f(m.dxy)} e Nasdaq ${f(m.ndx)}${lev < 0 ? " (ETF inverso: lucra na queda)" : ""}`];
  }
  if (i.m === "B3") {
    const exporter = ["Mineração e Siderurgia", "Papel, Celulose e Química"].includes(i.s);
    const parts: string[] = [riskTxt];
    let base = m.score;
    if (m.di > 3) (base--, parts.push(`DI abrindo ${f(m.di, " bps")}`));
    else if (m.di < -3) (base++, parts.push(`DI fechando ${f(m.di, " bps")}`));
    if (m.wdo > 0.3) (base += exporter ? 1 : -1, parts.push(`dólar subindo ${f(m.wdo)}${exporter ? " (bom para exportadora)" : ""}`));
    else if (m.wdo < -0.3) (base += exporter ? -1 : 1, parts.push(`dólar caindo ${f(m.wdo)}`));
    if (Math.abs(m.ibov) > 0.4) (base += sgn(m.ibov), parts.push(`Ibovespa ${f(m.ibov)}`));
    return [sgn(base), parts.join(", ")];
  }
  if (i.m === "US") {
    const rateSensitive = ["Tecnologia", "Comunicação", "Imobiliário (REITs)", "Consumo Discricionário"].includes(i.s) || ["NDX", "NQ", "MNQ", "QQQ", "XLK", "SMH", "SOX"].includes(t);
    let base = m.score;
    const parts = [riskTxt];
    if (rateSensitive && m.us10y > 3) (base--, parts.push(`juros longos subindo ${f(m.us10y, " bps")} (pesa em tech)`));
    if (Math.abs(m.spx) > 0.3) (base += sgn(m.spx), parts.push(`S&P ${f(m.spx)}`));
    return [sgn(base), parts.join(", ")];
  }
  return [0, "sem causa macro mapeada"];
}

function ema(a: number[], n: number) {
  const k = 2 / (n + 1);
  let e = a[0];
  for (let i = 1; i < a.length; i++) e = a[i] * k + e * (1 - k);
  return e;
}
function rsi(a: number[], n = 14) {
  if (a.length <= n) return 50;
  let g = 0;
  let l = 0;
  for (let i = a.length - n; i < a.length; i++) {
    const d = a[i] - a[i - 1];
    if (d > 0) g += d;
    else l -= d;
  }
  if (l === 0) return g === 0 ? 50 : 100;
  return 100 - 100 / (1 + g / l);
}

export function analyzeOne(i: Instrument, q: Quote, m: MacroCtx, events: NewsEvent[], now: number): Signal {
  const h = q.hist;
  const price = q.price;
  const chg = change(i, q).value;
  const ef = ema(h, 8);
  const es = ema(h, 21);
  const trend = sgn((ef - es) / price > 0.0004 ? 1 : (ef - es) / price < -0.0004 ? -1 : 0);
  const r = rsi(h);
  const rPrev = rsi(h.slice(0, -2));
  const range = Math.max(q.high - q.low, price * 0.001);
  const pos = Math.min(1, Math.max(0, (price - q.low) / range));
  const fair = h.reduce((a, b) => a + b, 0) / h.length;
  const mom = sgn(h[h.length - 1] - h[Math.max(0, h.length - 7)]);
  const [md, mdWhy] = macroBias(i, m);
  const dir: Dir = md !== 0 ? md : trend;

  const checks: Check[] = [];
  const name = i.c === "juros" || i.s === "Juros (DI)" ? "a taxa" : "o preço";
  checks.push({
    key: "macro",
    label: "Causa macro",
    ok: md !== 0,
    why: md === 0 ? `${mdWhy} → macro não dita direção para este ativo` : `${mdWhy} → favorece ${md > 0 ? "alta" : "queda"}`,
  });
  checks.push({
    key: "tendencia",
    label: "Tendência",
    ok: dir !== 0 && trend === dir,
    why: trend === 0 ? "médias curtas de lado" : `médias ${trend > 0 ? "apontam alta" : "apontam queda"}${dir !== 0 && trend !== dir ? " (contra o viés)" : ""}`,
  });
  const locBuy = pos < 0.4 || (trend > 0 && price <= fair * 1.001);
  const locSell = pos > 0.6 || (trend < 0 && price >= fair * 0.999);
  checks.push({
    key: "local",
    label: "Localização",
    ok: dir > 0 ? locBuy : dir < 0 ? locSell : false,
    why: pos < 0.25 ? `${name} está barato, perto da mínima do dia` : pos > 0.75 ? `${name} está caro, perto da máxima do dia` : price > fair ? `acima do preço justo do dia` : `abaixo do preço justo do dia`,
  });
  const ifrBuy = (r > 40 && r < 66 && r >= rPrev) || (r < 35 && r > rPrev);
  const ifrSell = (r < 60 && r > 34 && r <= rPrev) || (r > 65 && r < rPrev);
  checks.push({
    key: "ifr",
    label: "Força (IFR)",
    ok: dir > 0 ? ifrBuy : dir < 0 ? ifrSell : false,
    why: `IFR ${r.toFixed(0)} ${r > rPrev ? "subindo" : r < rPrev ? "caindo" : "estável"}${r > 70 ? " (sobrecomprado)" : r < 30 ? " (sobrevendido)" : ""}`,
  });
  checks.push({
    key: "fluxo",
    label: "Fluxo/momento",
    ok: dir !== 0 && mom === dir,
    why: mom === 0 ? "sem impulso recente" : `impulso recente ${mom > 0 ? "comprador" : "vendedor"}`,
  });
  const passed = dir === 0 ? 0 : checks.filter((c) => c.ok).length;
  const conf = Math.round((passed / 5) * 100);

  // notícia de alto impacto próxima que afeta este mercado
  let news: Signal["news"];
  for (const ev of events) {
    if (ev.impact !== "Alta" || !ev.markets.includes(i.m === "CR" && i.venue && i.venue !== "CRIPTO" ? (i.venue as Market) : i.m)) continue;
    const minutes = (ev.time - now) / 60000;
    if (minutes > -5 && minutes < 30) {
      news = { ev, minutes };
      break;
    }
  }

  let action: Action = "AGUARDAR";
  if (dir !== 0 && passed >= 4) action = dir > 0 ? "COMPRA" : "VENDA";
  else if (dir !== 0 && passed === 3) action = dir > 0 ? "PREPARAR COMPRA" : "PREPARAR VENDA";
  if (news && action !== "AGUARDAR") action = "AGUARDAR NOTÍCIA";

  let plan: Signal["plan"];
  if (dir !== 0) {
    const steps = h.slice(1).map((v, k) => Math.abs(v - h[k]));
    const unit = Math.max((steps.reduce((a, b) => a + b, 0) / Math.max(steps.length, 1)) * 5, price * 0.0015);
    const recent = h.slice(-10);
    const stop = dir > 0 ? Math.min(...recent, price - unit) - unit * 0.3 : Math.max(...recent, price + unit) + unit * 0.3;
    const risk = Math.abs(price - stop);
    const t1 = price + dir * risk * 2;
    const t2 = price + dir * risk * 3;
    plan = { entry: price, stop, t1, t2, rr: 2 };
  }
  return { key: keyOf(i), inst: i, q, chg, dir, macroDir: md, trend, rsi: r, pos, fair, checks, passed, conf, action, news, plan };
}

export function analyzeAll(qs: Quotes, events: NewsEvent[], now = Date.now()) {
  const m = macroContext(qs);
  const sigs: Signal[] = [];
  for (const i of UNIVERSE) {
    const q = qs[keyOf(i)];
    if (!q || q.hist.length < 25) continue;
    sigs.push(analyzeOne(i, q, m, events, now));
  }
  return { macro: m, sigs };
}

export function rankOpportunities(sigs: Signal[], side: "buy" | "sell" | "all", market?: Market) {
  const rank = (s: Signal) => (s.action === "COMPRA" || s.action === "VENDA" ? 2 : s.action.startsWith("PREPARAR") ? 1 : 0) * 100 + s.conf;
  return sigs
    .filter((s) => (!market || s.inst.m === market) && s.inst.c !== "indices" && s.inst.c !== "juros")
    .filter((s) => (side === "buy" ? s.dir > 0 : side === "sell" ? s.dir < 0 : s.dir !== 0))
    .sort((a, b) => rank(b) - rank(a) || Math.abs(b.chg) - Math.abs(a.chg));
}
