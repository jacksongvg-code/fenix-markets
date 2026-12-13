import { useEffect, useState } from "react";
import type { Market } from "@/markets/universe";

export type Impact = "Alta" | "Média" | "Baixa" | "Feriado";

export interface NewsEvent {
  id: string;
  time: number; // epoch ms
  title: string;
  country: string; // USD, BRL, EUR, CNY...
  impact: Impact;
  forecast?: string;
  previous?: string;
  markets: Market[]; // mercados afetados
  source: "ForexFactory" | "Recorrente" | "Pregão";
  estimated?: boolean;
}

// ---------------------------------------------------------------------------
// fuso horário sem bibliotecas
function tzOffsetMs(tz: string, at: number) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(at));
  const g = (t: string) => Number(p.find((x) => x.type === t)?.value);
  const asUTC = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour") % 24, g("minute"), g("second"));
  return asUTC - at;
}
/** epoch ms para "dia y-m-d às h:mi" no fuso tz */
export function zoned(y: number, m: number, d: number, h: number, mi: number, tz: string) {
  const guess = Date.UTC(y, m, d, h, mi);
  return guess - tzOffsetMs(tz, guess);
}
function ymdIn(tz: string, at: number) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(new Date(at));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { y: Number(g("year")), m: Number(g("month")) - 1, d: Number(g("day")), wd: g("weekday") };
}

// ---------------------------------------------------------------------------
const TRANSLATE: [RegExp, string][] = [
  [/Non-Farm Employment Change/i, "Payroll (criação de empregos EUA)"],
  [/Unemployment Rate/i, "Taxa de desemprego"],
  [/Unemployment Claims/i, "Pedidos de seguro-desemprego"],
  [/Core CPI/i, "CPI núcleo (inflação)"],
  [/^CPI/i, "CPI (inflação ao consumidor)"],
  [/Core PCE/i, "PCE núcleo (inflação preferida do Fed)"],
  [/PPI/i, "PPI (inflação ao produtor)"],
  [/Federal Funds Rate/i, "Decisão de juros do Fed (FOMC)"],
  [/FOMC Statement|FOMC Press Conference/i, "Comunicado/coletiva do FOMC"],
  [/FOMC Meeting Minutes/i, "Ata do FOMC"],
  [/Fed Chair .* Speaks|Powell Speaks/i, "Discurso do presidente do Fed"],
  [/FOMC Member .* Speaks/i, "Discurso de membro do Fed"],
  [/Crude Oil Inventories/i, "Estoques de petróleo (EIA)"],
  [/Natural Gas Storage/i, "Estoques de gás natural"],
  [/Advance GDP|Prelim GDP|Final GDP|GDP/i, "PIB"],
  [/Retail Sales/i, "Vendas no varejo"],
  [/ISM Manufacturing PMI/i, "ISM industrial"],
  [/ISM Services PMI/i, "ISM serviços"],
  [/Flash Manufacturing PMI|Manufacturing PMI/i, "PMI industrial"],
  [/Services PMI/i, "PMI serviços"],
  [/JOLTS/i, "JOLTS (vagas abertas)"],
  [/ADP Non-Farm/i, "ADP (emprego privado)"],
  [/Consumer Confidence|Consumer Sentiment/i, "Confiança do consumidor"],
  [/Durable Goods/i, "Bens duráveis"],
  [/Building Permits|Housing Starts/i, "Construção de casas"],
  [/Main Refinancing Rate/i, "Decisão de juros do BCE"],
  [/ECB President .* Speaks/i, "Discurso da presidente do BCE"],
  [/Trade Balance/i, "Balança comercial"],
  [/Bank Holiday/i, "Feriado bancário"],
];

const COUNTRY_MARKETS: Record<string, Market[]> = {
  USD: ["US", "B3", "CR"],
  BRL: ["B3"],
  EUR: ["US", "B3"],
  CNY: ["B3", "US"],
  GBP: ["US"],
  JPY: ["US", "CR"],
  CAD: ["US"],
  AUD: ["B3"],
  CHF: ["US"],
  NZD: [],
};

function translate(t: string) {
  for (const [re, pt] of TRANSLATE) if (re.test(t)) return t.match(/m\/m|y\/y|q\/q/) ? `${pt} (${t.match(/m\/m|y\/y|q\/q/)![0]})` : pt;
  return t;
}

const IMPACT: Record<string, Impact> = { High: "Alta", Medium: "Média", Low: "Baixa", Holiday: "Feriado" };

interface FFEvent {
  title: string;
  country: string;
  date: string;
  impact: string;
  forecast?: string;
  previous?: string;
}

async function fetchFF(): Promise<NewsEvent[] | null> {
  const urls = ["./api/ff-calendar", "https://nfs.faireconomy.media/ff_calendar_thisweek.json"];
  for (const u of urls) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 9000);
      const r = await fetch(u, { signal: ctrl.signal, cache: "no-store" });
      clearTimeout(t);
      if (!r.ok) continue;
      const data = (await r.json()) as FFEvent[];
      if (!Array.isArray(data)) continue;
      return data
        .filter((e) => e.country && e.date)
        .map((e, i) => ({
          id: `ff-${i}-${e.date}`,
          time: new Date(e.date).getTime(),
          title: translate(e.title),
          country: e.country,
          impact: IMPACT[e.impact] ?? "Baixa",
          forecast: e.forecast || undefined,
          previous: e.previous || undefined,
          markets: COUNTRY_MARKETS[e.country] ?? [],
          source: "ForexFactory" as const,
        }));
    } catch {
      /* tenta a próxima */
    }
  }
  return null;
}

/** Eventos recorrentes (Brasil sempre; EUA só se o feed real falhar) + horários de pregão. */
function recurring(now: number, includeUS: boolean): NewsEvent[] {
  const out: NewsEvent[] = [];
  const add = (e: Omit<NewsEvent, "id">) => out.push({ ...e, id: `${e.source}-${e.title}-${e.time}` });
  for (let dd = -1; dd <= 2; dd++) {
    const at = now + dd * 86400000;
    const br = ymdIn("America/Sao_Paulo", at);
    const ny = ymdIn("America/New_York", at);
    const weekday = !["Sat", "Sun"].includes(br.wd);
    if (!weekday) continue;
    const B = (h: number, mi: number) => zoned(br.y, br.m, br.d, h, mi, "America/Sao_Paulo");
    const N = (h: number, mi: number) => zoned(ny.y, ny.m, ny.d, h, mi, "America/New_York");
    // horários de pregão (mexem muito com volatilidade intraday)
    add({ time: B(9, 0), title: "Abertura dos futuros B3 (WIN, WDO, DI)", country: "BRL", impact: "Média", markets: ["B3"], source: "Pregão" });
    add({ time: B(10, 0), title: "Abertura do mercado de ações B3", country: "BRL", impact: "Média", markets: ["B3"], source: "Pregão" });
    add({ time: N(9, 30), title: "Abertura de Nova York (NYSE/Nasdaq)", country: "USD", impact: "Alta", markets: ["US", "B3", "CR"], source: "Pregão" });
    add({ time: B(16, 55), title: "Leilão de fechamento B3", country: "BRL", impact: "Baixa", markets: ["B3"], source: "Pregão" });
    add({ time: N(16, 0), title: "Fechamento de Nova York", country: "USD", impact: "Média", markets: ["US", "CR"], source: "Pregão" });
    // Brasil (agenda típica — datas estimadas)
    if (br.wd === "Mon") add({ time: B(8, 25), title: "Boletim Focus (BCB)", country: "BRL", impact: "Média", markets: ["B3"], source: "Recorrente" });
    if (br.wd === "Wed") add({ time: B(14, 30), title: "Fluxo cambial semanal (BCB)", country: "BRL", impact: "Baixa", markets: ["B3"], source: "Recorrente" });
    if (br.wd === "Thu") add({ time: B(11, 0), title: "Leilão do Tesouro Nacional", country: "BRL", impact: "Baixa", markets: ["B3"], source: "Recorrente" });
    if (br.d >= 9 && br.d <= 11 && br.wd !== "Mon")
      add({ time: B(9, 0), title: "IPCA (inflação oficial)", country: "BRL", impact: "Alta", markets: ["B3"], source: "Recorrente", estimated: true });
    if (br.d >= 24 && br.d <= 26) add({ time: B(9, 0), title: "IPCA-15 (prévia da inflação)", country: "BRL", impact: "Média", markets: ["B3"], source: "Recorrente", estimated: true });
    // EUA (só quando o feed real não estiver disponível)
    if (includeUS) {
      if (ny.wd === "Thu") add({ time: N(8, 30), title: "Pedidos de seguro-desemprego", country: "USD", impact: "Média", markets: ["US", "B3", "CR"], source: "Recorrente", estimated: true });
      if (ny.wd === "Wed") add({ time: N(10, 30), title: "Estoques de petróleo (EIA)", country: "USD", impact: "Média", markets: ["US"], source: "Recorrente", estimated: true });
      if (ny.wd === "Fri" && ny.d <= 7) add({ time: N(8, 30), title: "Payroll (criação de empregos EUA)", country: "USD", impact: "Alta", markets: ["US", "B3", "CR"], source: "Recorrente", estimated: true });
      if (ny.d >= 10 && ny.d <= 14 && ny.wd === "Wed") add({ time: N(8, 30), title: "CPI (inflação ao consumidor)", country: "USD", impact: "Alta", markets: ["US", "B3", "CR"], source: "Recorrente", estimated: true });
    }
  }
  return out;
}

export interface CalendarState {
  events: NewsEvent[];
  status: "loading" | "live" | "fallback";
  updatedAt: number | null;
}

export function useCalendar(): CalendarState {
  const [st, setSt] = useState<CalendarState>({ events: recurring(Date.now(), true), status: "loading", updatedAt: null });
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const ff = await fetchFF();
      if (!alive) return;
      const now = Date.now();
      const evs = [...(ff ?? []), ...recurring(now, !ff)].filter((e) => e.time > now - 3 * 3600000 && e.time < now + 48 * 3600000).sort((a, b) => a.time - b.time);
      setSt({ events: evs, status: ff ? "live" : "fallback", updatedAt: now });
    };
    load();
    const id = window.setInterval(load, 30 * 60_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  return st;
}

export function fmtCountdown(ms: number) {
  const neg = ms < 0;
  const a = Math.abs(ms);
  const h = Math.floor(a / 3600000);
  const m = Math.floor((a % 3600000) / 60000);
  const s = Math.floor((a % 60000) / 1000);
  const txt = h > 0 ? `${h}h${String(m).padStart(2, "0")}` : m > 0 ? `${m}min ${String(s).padStart(2, "0")}s` : `${s}s`;
  return neg ? `há ${txt}` : `em ${txt}`;
}

export function fmtHourBR(ts: number) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", weekday: "short" }).format(new Date(ts));
}
