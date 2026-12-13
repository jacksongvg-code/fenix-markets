import type { Derived } from "@/engine/analysis";
import { fmtBps, fmtNum, fmtPct, fmtSigned } from "@/engine/format";
import type { MacroKey, MacroSeries, MacroState } from "@/engine/types";
import { cn } from "@/utils/cn";

function Sparkline({ data, up }: { data: number[]; up: boolean }) {
  if (data.length < 2) return <svg width={54} height={20} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const r = max - min || 1;
  const w = 54;
  const h = 20;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - 2 - ((v - min) / r) * (h - 4)}`).join(" ");
  const color = up ? "#16c784" : "#ea3943";
  return (
    <svg width={w} height={h} className="shrink-0">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={w} cy={h - 2 - ((data[data.length - 1] - min) / r) * (h - 4)} r={1.8} fill={color} />
    </svg>
  );
}

const READ: Record<MacroKey, (d: number, up: boolean) => string> = {
  us10y: (_d, up) => (up ? "abrindo → pressiona EM / pró-dólar" : "fechando → alivia EM / pró-bolsa"),
  dxy: (_d, up) => (up ? "dólar forte → risk-off" : "dólar fraco → risk-on"),
  spx: (_d, up) => (up ? "apetite a risco global" : "aversão a risco global"),
  di: (_d, up) => (up ? "juros local abrindo → pesa na bolsa" : "juros local fechando → ajuda bolsa"),
  wti: (_d, up) => (up ? "commodities firmes → ajuda PETR/IBOV" : "petróleo cede → pesa em PETR"),
  gold: (_d, up) => (up ? "busca por proteção" : "menor demanda por hedge"),
};

function Tile({ s }: { s: MacroSeries }) {
  const diff = s.value - s.open;
  const up = diff >= 0;
  const noise = s.unit === "pct" ? Math.abs(diff * 100) < 2 : s.key === "dxy" ? Math.abs(diff) < 0.1 : Math.abs(diff / s.open) < 0.001;
  const chg =
    s.unit === "pct" ? fmtBps(diff * 100) : s.key === "dxy" ? fmtSigned(diff, 2) : fmtPct((diff / s.open) * 100);
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-md border border-ink-600/70 bg-ink-850/70 px-2 py-1.5" title={s.sub}>
      <div className="flex items-center justify-between gap-1">
        <span className="text-[11px] font-bold tracking-wide text-ink-100">{s.label}</span>
        <span className={cn("num text-[10px] font-semibold whitespace-nowrap", up ? "text-up" : "text-down")}>
          {up ? "▲" : "▼"} {chg}
        </span>
      </div>
      <div className="flex items-end justify-between gap-1">
        <span className="num text-[15px] leading-tight font-semibold text-ink-100">
          {fmtNum(s.value, s.decimals)}
          {s.unit === "pct" ? "%" : ""}
        </span>
        <Sparkline data={s.history} up={up} />
      </div>
      <div className={cn("truncate text-[9.5px]", noise ? "text-ink-400" : up ? "text-up/80" : "text-down/80")}>
        {noise ? "sem direção relevante" : READ[s.key](diff, up)}
      </div>
    </div>
  );
}

export function IntermarketPanel({ macro, d }: { macro: MacroState; d: Derived }) {
  const order: MacroKey[] = ["us10y", "dxy", "spx", "di", "wti", "gold"];
  const bias = d.macro.bias;
  return (
    <div className="panel flex h-full flex-col gap-2 p-2.5">
      <div className="flex items-center justify-between">
        <div className="panel-title">A Causa · Painel Intermarket</div>
        <div className="flex items-center gap-1.5">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-up opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-up" />
          </span>
          <span className="text-[9.5px] uppercase tracking-wider text-ink-300">Cotações simuladas · tempo real</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 2xl:grid-cols-6">
        {order.map((k) => (
          <Tile key={k} s={macro[k]} />
        ))}
      </div>
      <div
        className={cn(
          "flex items-start gap-2 rounded-md border px-2.5 py-1.5 text-[11px] leading-snug",
          bias > 0 ? "border-up/30 bg-up/5 text-up" : bias < 0 ? "border-down/30 bg-down/5 text-down" : "border-ink-600 bg-ink-850/60 text-ink-200",
        )}
      >
        <span className="chip mt-px shrink-0 bg-ink-700 text-ink-100">Leitura Macro</span>
        <span className="text-ink-100/90">{d.macro.globalText}</span>
      </div>
    </div>
  );
}
