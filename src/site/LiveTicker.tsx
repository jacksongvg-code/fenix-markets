import type { LiveState } from "@/live/freeQuotes";
import { cn } from "@/utils/cn";

function hhmmss(ts: number) {
  const d = new Date(ts);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
}

export function LiveTicker({ live, compact = false }: { live: LiveState; compact?: boolean }) {
  const label =
    live.status === "live"
      ? "COTAÇÕES REAIS"
      : live.status === "partial"
        ? "REAL (PARCIAL)"
        : live.status === "loading"
          ? "CONECTANDO…"
          : "OFFLINE · SIMULADO";
  const dot = live.status === "live" ? "bg-up" : live.status === "partial" ? "bg-gold" : live.status === "loading" ? "bg-sky" : "bg-down";

  return (
    <div className={cn("flex items-center gap-3 overflow-hidden border-ink-600 bg-ink-900/90", compact ? "border-b px-2.5 py-1" : "rounded-lg border px-3 py-2")}>
      <span className="flex shrink-0 items-center gap-1.5 text-[10px] font-bold tracking-wider text-ink-200">
        <span className={cn("inline-block h-2 w-2 rounded-full", dot, live.status !== "offline" && "animate-pulse")} />
        {label}
      </span>
      <div className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto whitespace-nowrap [scrollbar-width:none]">
        {live.quotes.length === 0 && (
          <span className="text-[11px] text-ink-400">
            {live.status === "offline" ? "Sem conexão com as APIs gratuitas — o painel segue em modo simulado." : "Buscando cotações gratuitas…"}
          </span>
        )}
        {live.quotes.map((q) => {
          const up = (q.changePct ?? 0) >= 0;
          return (
            <span key={q.symbol} className="flex items-baseline gap-1.5 text-[11px]" title={`${q.label} · fonte ${q.source} · variação ${q.changeRef}`}>
              <span className="font-bold text-ink-200">{q.symbol}</span>
              <span className="num text-ink-100">{q.price.toLocaleString("pt-BR", { minimumFractionDigits: q.decimals, maximumFractionDigits: q.decimals })}</span>
              {q.changePct !== null && (
                <span className={cn("num text-[10px] font-semibold", up ? "text-up" : "text-down")}>
                  {up ? "▲" : "▼"}
                  {Math.abs(q.changePct).toFixed(2).replace(".", ",")}%
                  <span className="ml-0.5 font-normal text-ink-400">{q.changeRef}</span>
                </span>
              )}
            </span>
          );
        })}
      </div>
      {live.updatedAt && !compact && (
        <span className="hidden shrink-0 text-[10px] text-ink-400 md:inline">
          Coinbase · Binance · {hhmmss(live.updatedAt)}
        </span>
      )}
    </div>
  );
}
