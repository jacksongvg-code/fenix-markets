// Motor de dados simulados — réplica do desk da imagem:
// Coluna DÓLAR (WDO) | Coluna central CENÁRIO MACRO | Coluna ÍNDICE (WIN)
export interface BrokerRow {
  short: string;
  name: string;
  gringa: boolean;
  buy: number;
  sell: number;
}

export interface AssetFlow {
  symbol: string;
  name: string;
  price: number;
  open: number;
  flow: number; // saldo estrangeiro acumulado (R$ mi)
  flowHist: number[];
  buy: number; // agressão compradora acumulada (contratos)
  sell: number; // agressão vendedora acumulada (contratos)
  deltaHist: number[]; // saldo de agressão por intervalo
  brokers: BrokerRow[];
}

export interface BarItem {
  label: string;
  value: number; // variação % no dia
  sub?: string;
}

export interface LineSeries {
  label: string;
  color: string;
  data: number[];
  unit: string;
}

export interface DeskState {
  seq: number;
  dolar: AssetFlow;
  indice: AssetFlow;
  blueChips: BarItem[];
  internac: BarItem[];
  moedas: LineSeries[];
  dxy: LineSeries;
  dxyOpen: number;
  dis: { label: string; value: number; chg: number }[];
  commods: { label: string; value: number; chg: number }[];
}

export const HIST = 110;

function gauss(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function walk(n: number, start: number, drift: number, vol: number): number[] {
  const out: number[] = [start];
  for (let i = 1; i < n; i++) out.push(out[i - 1] + drift + gauss() * vol);
  return out;
}

const BROKERS_WDO: Omit<BrokerRow, "buy" | "sell">[] = [
  { short: "JPM", name: "J.P. Morgan", gringa: true },
  { short: "UBS", name: "UBS", gringa: true },
  { short: "MS", name: "Morgan Stanley", gringa: true },
  { short: "GS", name: "Goldman Sachs", gringa: true },
  { short: "CITI", name: "Citibank", gringa: true },
  { short: "XP", name: "XP", gringa: false },
  { short: "BTG", name: "BTG Pactual", gringa: false },
  { short: "ITAÚ", name: "Itaú", gringa: false },
];

const BROKERS_WIN: Omit<BrokerRow, "buy" | "sell">[] = [
  { short: "UBS", name: "UBS", gringa: true },
  { short: "JPM", name: "J.P. Morgan", gringa: true },
  { short: "MS", name: "Morgan Stanley", gringa: true },
  { short: "GS", name: "Goldman Sachs", gringa: true },
  { short: "BofA", name: "Bank of America", gringa: true },
  { short: "XP", name: "XP", gringa: false },
  { short: "BTG", name: "BTG Pactual", gringa: false },
  { short: "BRAD", name: "Bradesco", gringa: false },
];

function mkAsset(
  symbol: string,
  name: string,
  price: number,
  flowStart: number,
  lots: number,
  defs: Omit<BrokerRow, "buy" | "sell">[],
): AssetFlow {
  const flowHist = walk(HIST, 0, flowStart / HIST, Math.abs(flowStart) / HIST / 2 + 4);
  const deltaHist = walk(HIST, 0, 0, lots / 14).map((v, i) => (i === 0 ? 0 : v - walk(1, 0, 0, 1)[0]));
  const brokers = defs.map((b) => ({
    ...b,
    buy: Math.round(lots * (0.5 + Math.random() * 2.2)),
    sell: Math.round(lots * (0.5 + Math.random() * 2.2)),
  }));
  const buy = brokers.reduce((a, b) => a + b.buy, 0);
  const sell = brokers.reduce((a, b) => a + b.sell, 0);
  return { symbol, name, price, open: price, flow: flowHist[HIST - 1], flowHist, buy, sell, deltaHist, brokers };
}

export function createInitial(): DeskState {
  const dolar = mkAsset("WDO", "Dólar cheio", 5732.5, 214, 900, BROKERS_WDO);
  const indice = mkAsset("WIN", "Índice cheio", 158420, -96, 1400, BROKERS_WIN);
  const blueChips: BarItem[] = [
    { label: "PETR4", value: 1.24, sub: "12,4%" },
    { label: "VALE3", value: 0.86, sub: "9,1%" },
    { label: "ITUB4", value: 0.42, sub: "7,8%" },
    { label: "BBDC4", value: -0.31, sub: "5,2%" },
    { label: "B3SA3", value: 0.95, sub: "4,6%" },
    { label: "WEGE3", value: 1.68, sub: "3,9%" },
    { label: "ELET3", value: -0.58, sub: "3,4%" },
    { label: "GGBR4", value: 0.22, sub: "2,8%" },
  ];
  const internac: BarItem[] = [
    { label: "S&P500", value: -0.42, sub: "EUA" },
    { label: "NASD", value: -0.81, sub: "EUA" },
    { label: "DOW", value: -0.18, sub: "EUA" },
    { label: "DAX", value: 0.35, sub: "ALE" },
    { label: "FTSE", value: 0.12, sub: "UK" },
    { label: "NIKKEI", value: 0.64, sub: "JAP" },
    { label: "HSI", value: 1.05, sub: "HK" },
    { label: "MEX", value: -0.22, sub: "MEX" },
  ];
  const moedas: LineSeries[] = [
    { label: "USDBRL", color: "#e8edf3", data: walk(HIST, 5.731, 0.00012, 0.0016), unit: "" },
    { label: "DXY", color: "#f5b544", data: walk(HIST, 104.4, 0.0012, 0.02), unit: "" },
    { label: "EURUSD", color: "#38bdf8", data: walk(HIST, 1.084, -0.00002, 0.0006), unit: "" },
    { label: "USDMXN", color: "#a78bfa", data: walk(HIST, 17.12, 0.0004, 0.008), unit: "" },
  ];
  const dxyData = walk(HIST, 104.4, 0.0012, 0.02);
  return {
    seq: 0,
    dolar,
    indice,
    blueChips,
    internac,
    moedas,
    dxy: { label: "DXY", color: "#16c784", data: dxyData, unit: "" },
    dxyOpen: dxyData[0],
    dis: [
      { label: "DI JAN27", value: 13.42, chg: 0.06 },
      { label: "DI JAN29", value: 13.18, chg: 0.04 },
      { label: "DI JAN31", value: 13.31, chg: -0.02 },
      { label: "US10Y", value: 4.31, chg: 0.03 },
    ],
    commods: [
      { label: "Ouro", value: 2912.4, chg: 0.62 },
      { label: "WTI", value: 72.85, chg: -0.44 },
      { label: "Minério", value: 104.2, chg: 1.12 },
      { label: "Soja", value: 1042.5, chg: 0.28 },
    ],
  };
}

function tickAsset(a: AssetFlow, bias: number, lots: number, flowVol: number): AssetFlow {
  const price = a.price + a.price * (bias * 0.00008 + gauss() * 0.00028);
  const inst = bias * 9 + gauss() * flowVol;
  const flow = a.flow + inst;
  const flowHist = [...a.flowHist.slice(1), flow];
  const bTick = Math.max(0, lots * 0.06 + gauss() * lots * 0.05 + (bias > 0 ? lots * 0.02 : 0));
  const sTick = Math.max(0, lots * 0.06 + gauss() * lots * 0.05 + (bias < 0 ? lots * 0.02 : 0));
  const deltaHist = [...a.deltaHist.slice(1), bTick - sTick];
  const brokers = a.brokers.map((b) => {
    const tilt = b.gringa ? bias : -bias * 0.6;
    const bb = Math.max(0, b.buy + lots * 0.02 * (0.5 + tilt) + gauss() * lots * 0.02);
    const ss = Math.max(0, b.sell + lots * 0.02 * (0.5 - tilt) + gauss() * lots * 0.02);
    return { ...b, buy: bb, sell: ss };
  });
  return { ...a, price, flow, flowHist, buy: a.buy + bTick, sell: a.sell + sTick, deltaHist, brokers };
}

export function tickDesk(s: DeskState): DeskState {
  const dxyLast = s.dxy.data[s.dxy.data.length - 1];
  const dxyDrift = gauss() * 0.02 - (dxyLast - s.dxyOpen) * 0.002;
  const dxyData = [...s.dxy.data.slice(1), dxyLast + dxyDrift];
  const sp = s.internac[0].value + gauss() * 0.03;
  const riskOff = dxyDrift > 0.002 || sp < -0.2;
  const biasWdo = riskOff ? 0.7 : dxyDrift < -0.002 ? -0.5 : 0.1;
  const biasWin = -biasWdo * 0.8;
  return {
    seq: s.seq + 1,
    dolar: tickAsset(s.dolar, biasWdo, 900, 11),
    indice: tickAsset(s.indice, biasWin, 1400, 9),
    blueChips: s.blueChips.map((b) => ({ ...b, value: b.value + gauss() * 0.05 + biasWin * 0.01 })),
    internac: s.internac.map((b, i) =>
      i === 0 ? { ...b, value: sp } : { ...b, value: b.value + gauss() * 0.04 },
    ),
    moedas: s.moedas.map((m, i) => ({
      ...m,
      data: [...m.data.slice(1), m.data[m.data.length - 1] + (i === 1 ? dxyDrift : gauss() * 0.0012)],
    })),
    dxy: { ...s.dxy, data: dxyData },
    dxyOpen: s.dxyOpen,
    dis: s.dis.map((d) => ({ ...d, value: d.value + gauss() * 0.008, chg: d.chg + gauss() * 0.004 })),
    commods: s.commods.map((c) => ({ ...c, value: c.value * (1 + gauss() * 0.0009), chg: c.chg + gauss() * 0.05 })),
  };
}

/**
 * Ancora a simulação em cotações reais gratuitas: reescala as séries de moedas
 * e o preço do WDO (spot × 1000 + pontos a termo aproximados) mantendo o formato
 * intradiário simulado. Chamado quando chega uma nova cotação real.
 */
export function anchorDesk(
  s: DeskState,
  real: { usdbrl: number | null; eurusd: number | null; usdmxn: number | null },
): DeskState {
  const rescale = (data: number[], target: number | null) => {
    if (!target) return data;
    const last = data[data.length - 1];
    if (!last) return data;
    const k = target / last;
    return data.map((v) => v * k);
  };
  const moedas = s.moedas.map((m) => {
    if (m.label === "USDBRL") return { ...m, data: rescale(m.data, real.usdbrl) };
    if (m.label === "EURUSD") return { ...m, data: rescale(m.data, real.eurusd) };
    if (m.label === "USDMXN") return { ...m, data: rescale(m.data, real.usdmxn) };
    return m;
  });
  let dolar = s.dolar;
  if (real.usdbrl) {
    const target = Math.round(real.usdbrl * 1000 * 1.0035 * 2) / 2; // futuro ≈ spot + cupom
    const k = target / s.dolar.price;
    dolar = { ...s.dolar, price: target, open: s.dolar.open * k };
  }
  return { ...s, moedas, dolar };
}

// ---------- formatação pt-BR ----------
const nf0 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function fmtInt(v: number): string {
  return nf0.format(Math.round(v));
}
export function fmt1(v: number): string {
  return nf1.format(v);
}
export function fmt2(v: number): string {
  return nf2.format(v);
}
export function fmtSigned(v: number, d = 0): string {
  const f = d === 0 ? nf0 : d === 1 ? nf1 : nf2;
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return sign + f.format(Math.abs(v));
}
export function fmtPct(v: number): string {
  return fmtSigned(v, 2) + "%";
}
export function fmtMoneyMi(v: number): string {
  const sign = v < 0 ? "−" : "";
  const a = Math.abs(v);
  if (a >= 1000) return `${sign}R$ ${(a / 1000).toFixed(2).replace(".", ",")} bi`;
  return `${sign}R$ ${a.toFixed(1).replace(".", ",")} mi`;
}
export function fmtHora(ts: number): string {
  const d = new Date(ts);
  return (
    String(d.getHours()).padStart(2, "0") +
    ":" +
    String(d.getMinutes()).padStart(2, "0") +
    ":" +
    String(d.getSeconds()).padStart(2, "0")
  );
}

export interface Veredito {
  texto: string;
  detalhe: string;
  conf: number;
  macro: string;
  fluxoDolar: string;
  fluxoIndice: string;
}

export function computeVerdict(s: DeskState): Veredito {
  const dxyChg = ((s.dxy.data[s.dxy.data.length - 1] - s.dxyOpen) / s.dxyOpen) * 100;
  const sp = s.internac[0].value;
  const fD = s.dolar.flow;
  const fI = s.indice.flow;
  const riskOff = dxyChg > 0.02 || sp < -0.15;
  const riskOn = dxyChg < -0.02 || sp > 0.25;
  let up = 0;
  if (riskOff || riskOn) up += 1;
  if ((riskOff && fD > 0) || (riskOn && fI > 0) || (!riskOff && !riskOn)) up += 1;
  if (Math.sign(fD) !== Math.sign(fI) && (fD !== 0 || fI !== 0)) up += 1;
  if (Math.abs(sp) > 0.1 || Math.abs(dxyChg) > 0.02) up += 1;
  const conf = Math.round((up / 4) * 100);
  const macro = riskOff ? "RISK-OFF (DXY forte / bolsas fora)" : riskOn ? "RISK-ON (DXY fraco / bolsas firmes)" : "Macro neutro, sem causa clara";
  const fluxoDolar = fD >= 0 ? "Gringo comprador no dólar" : "Gringo vendedor no dólar";
  const fluxoIndice = fI >= 0 ? "Gringo comprador no índice" : "Gringo vendedor no índice";
  const texto = riskOff
    ? "VIÉS: COMPRA DÓLAR · VENDA ÍNDICE"
    : riskOn
      ? "VIÉS: VENDA DÓLAR · COMPRA ÍNDICE"
      : "VIÉS: NEUTRO — aguardar causa macro";
  const detalhe = `DXY ${fmtPct(dxyChg)} · S&P500 ${fmtPct(sp)} · fluxo WDO ${fmtMoneyMi(fD)} · fluxo WIN ${fmtMoneyMi(fI)}`;
  return { texto, detalhe, conf, macro, fluxoDolar, fluxoIndice };
}
