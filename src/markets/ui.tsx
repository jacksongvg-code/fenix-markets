import { cn } from "@/utils/cn";
import type { Quote } from "./engine";
import { MARKETS, type Instrument, type Market } from "./universe";

export function alpha(hex: string, a: number) {
  const h = hex.replace("#", "");
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function BtcCoin({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cn("shrink-0", className)} aria-label="Bitcoin">
      <circle cx="10" cy="10" r="10" fill="#f7931a" />
      <path
        d="M13.9 8.6c.2-1.3-.8-2-2.1-2.5l.4-1.7-1-.3-.4 1.7-.8-.2.4-1.7-1-.3-.4 1.7-.7-.2-1.4-.3-.3 1.1s.8.2.7.2c.4.1.5.4.5.6l-1.2 4.8c-.1.1-.2.3-.6.2l-.7-.2-.5 1.2 1.3.3.7.2-.4 1.8 1 .3.4-1.7.8.2-.4 1.7 1 .3.4-1.8c1.8.3 3.1.2 3.7-1.4.5-1.3 0-2-1-2.5.7-.2 1.2-.6 1.4-1.6zm-2.4 3.4c-.3 1.3-2.5.6-3.2.4l.6-2.3c.7.2 3 .5 2.6 1.9zm.3-3.4c-.3 1.2-2.1.6-2.7.4l.5-2.1c.6.2 2.5.4 2.2 1.7z"
        fill="#fff"
      />
    </svg>
  );
}

export function Flag({ m, className = "h-3.5 w-5" }: { m: Market; className?: string }) {
  if (m === "CR")
    return (
      <span className={cn("inline-flex shrink-0 items-center justify-center", className)}>
        <BtcCoin className="h-full w-auto" />
      </span>
    );
  if (m === "B3")
    return (
      <svg viewBox="0 0 20 14" className={cn("shrink-0 rounded-[2px]", className)} aria-label="Brasil">
        <rect width="20" height="14" fill="#009c3b" />
        <path d="M10 1.6 18.2 7 10 12.4 1.8 7z" fill="#ffdf00" />
        <circle cx="10" cy="7" r="3.1" fill="#002776" />
        <path d="M7.1 6.3c1.9-.5 4-.3 5.8.7" stroke="#fff" strokeWidth=".55" fill="none" />
      </svg>
    );
  return (
    <svg viewBox="0 0 20 14" className={cn("shrink-0 rounded-[2px]", className)} aria-label="Estados Unidos">
      <rect width="20" height="14" fill="#fff" />
      {[0, 2, 4, 6, 8, 10, 12].map((y) => (
        <rect key={y} y={y} width="20" height="1.08" fill="#b22234" />
      ))}
      <rect width="9" height="7.5" fill="#3c3b6e" />
      {[1.5, 3.5, 5.5].map((y) => [1.5, 3.5, 5.5, 7.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r=".45" fill="#fff" />))}
    </svg>
  );
}

/** Selo do mercado — aparece em TODA linha/cartão para nunca confundir B3 x EUA. */
const VENUE_LABEL: Record<string, string> = { CRIPTO: "24h", US: "EUA", B3: "B3" };

export function MarketBadge({ m, size = "sm", inst }: { m: Market; size?: "sm" | "md"; inst?: Instrument }) {
  const meta = MARKETS[m];
  if (m === "CR") {
    const v = inst?.venue ?? "CRIPTO";
    return (
      <span
        className={cn("inline-flex shrink-0 items-center gap-1 rounded border font-bold tracking-wider", size === "sm" ? "px-1 py-[1px] text-[9px]" : "px-1.5 py-0.5 text-[10.5px]")}
        style={{ color: meta.accent, borderColor: alpha(meta.accent, 0.45), background: alpha(meta.accent, 0.1) }}
        title={v === "CRIPTO" ? "Negociado 24/7 em corretoras de cripto" : v === "US" ? "Listado nos EUA (pregão americano, US$)" : "Listado na B3 (pregão brasileiro, R$)"}
      >
        <BtcCoin className={size === "sm" ? "h-2.5 w-2.5" : "h-3 w-3"} />
        {v === "CRIPTO" ? "BTC" : "BTC"}
        <span className="rounded-sm bg-black/30 px-[3px] font-semibold opacity-90">
          {VENUE_LABEL[v]} {inst?.ccy ?? ""}
        </span>
      </span>
    );
  }
  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-1 rounded border font-bold tracking-wider", size === "sm" ? "px-1 py-[1px] text-[9px]" : "px-1.5 py-0.5 text-[10.5px]")}
      style={{ color: meta.accent, borderColor: alpha(meta.accent, 0.45), background: alpha(meta.accent, 0.1) }}
    >
      <Flag m={m} className={size === "sm" ? "h-2.5 w-3.5" : "h-3 w-4"} />
      {meta.short}
      <span className="font-semibold opacity-80">{meta.currency}</span>
    </span>
  );
}

const nfCache = new Map<number, Intl.NumberFormat>();
function nf(d: number) {
  let f = nfCache.get(d);
  if (!f) {
    f = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
    nfCache.set(d, f);
  }
  return f;
}

export const isRate = (i: Instrument) => i.unit === "% a.a.";

export function usesCurrency(i: Instrument) {
  return !!i.ccy || ["acoes", "fiis", "etfs", "bdrs", "adrs"].includes(i.c);
}

export function fmtPrice(i: Instrument, v: number, withCcy = true) {
  const n = nf(i.d).format(v);
  if (isRate(i)) return `${n}%`;
  if (withCcy && i.ccy) return `${i.ccy} ${n}`;
  if (withCcy && usesCurrency(i)) return `${MARKETS[i.m].currency} ${n}`;
  return n;
}

export function change(i: Instrument, q: Quote) {
  if (isRate(i)) return { value: (q.price - q.prev) * 100, label: "bps" as const };
  return { value: q.prev ? ((q.price - q.prev) / q.prev) * 100 : 0, label: "%" as const };
}

export function fmtChange(i: Instrument, q: Quote) {
  const c = change(i, q);
  const s = c.value > 0 ? "+" : c.value < 0 ? "−" : "";
  return c.label === "bps" ? `${s}${nf(1).format(Math.abs(c.value))} bps` : `${s}${nf(2).format(Math.abs(c.value))}%`;
}

/** Para juros, alta da taxa = vermelho (ruim para ativos de risco). */
export function upColor(i: Instrument, q: Quote) {
  const c = change(i, q).value;
  const good = isRate(i) || i.t === "VIX" ? c <= 0 : c >= 0;
  return good ? "text-up" : "text-down";
}

export function fmtVol(m: Market, v: number, inst?: Instrument) {
  if (!v) return "—";
  if (inst?.ccy === "BTC") return `${nf(v < 10 ? 2 : 0).format(v)} BTC`;
  const ccy = m === "CR" ? (inst?.ccy ? inst.ccy : "US$") : MARKETS[m].currency;
  if (v >= 1e9) return `${ccy} ${nf(1).format(v / 1e9)} bi`;
  if (v >= 1e6) return `${ccy} ${nf(1).format(v / 1e6)} mi`;
  return `${ccy} ${nf(0).format(v / 1e3)} mil`;
}

export function Spark({ data, up, w = 72, h = 22 }: { data: number[]; up: boolean; w?: number; h?: number }) {
  if (data.length < 2) return <svg width={w} height={h} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const r = max - min || 1;
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - min) / r) * (h - 4)).toFixed(1)}`).join(" ");
  return (
    <svg width={w} height={h} className="shrink-0">
      <polyline points={pts} fill="none" stroke={up ? "#16c784" : "#ea3943"} strokeWidth={1.3} strokeLinejoin="round" />
    </svg>
  );
}

export function SourceDot({ q }: { q: Quote }) {
  return q.source === "real" ? (
    <span className="chip bg-up/15 !px-1 !py-0 text-[8.5px] text-up" title={`Cotação real · ${q.realSrc}`}>
      REAL
    </span>
  ) : (
    <span className="chip bg-ink-700 !px-1 !py-0 text-[8.5px] text-ink-400" title="Simulado (sem fonte gratuita conectada)">
      SIM
    </span>
  );
}
