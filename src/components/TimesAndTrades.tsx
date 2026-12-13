import { useMemo, useState } from "react";
import type { Derived } from "@/engine/analysis";
import { fmtCompact, fmtNum, fmtSigned, fmtTimeS } from "@/engine/format";
import type { Trade } from "@/engine/types";
import { cn } from "@/utils/cn";

export function TimesAndTrades({ trades, d }: { trades: Trade[]; d: Derived }) {
  const [onlyOriginal, setOnlyOriginal] = useState(false);
  const cfg = d.cfg;
  const filtered = useMemo(() => {
    const inst = trades.filter((t) => t.qty >= cfg.instLot && (!onlyOriginal || t.original));
    return inst.slice(-40).reverse();
  }, [trades, cfg.instLot, onlyOriginal]);
  const agg = useMemo(() => {
    const inst = trades.filter((t) => t.qty >= cfg.instLot);
    let b = 0;
    let s = 0;
    for (const t of inst) {
      if (t.side === "buy") b += t.qty;
      else s += t.qty;
    }
    return { b, s, net: b - s, pct: b + s > 0 ? (b / (b + s)) * 100 : 50 };
  }, [trades, cfg.instLot]);
  const qd = cfg.qtyDecimals;
  return (
    <div className="panel flex min-h-[230px] flex-1 flex-col p-2.5">
      <div className="flex items-center justify-between">
        <div className="panel-title">T&T Institucional</div>
        <button
          className={cn("chip border", onlyOriginal ? "border-gold/50 bg-gold/15 text-gold" : "border-ink-600 bg-ink-850 text-ink-300")}
          onClick={() => setOnlyOriginal((v) => !v)}
          title="Exibir apenas ordens originais (≥ 3× lote institucional)"
        >
          ⚡ só Ordem Original
        </button>
      </div>
      <div className="mt-1 text-[9.5px] text-ink-400">
        Lotes ≥ {fmtNum(cfg.instLot, qd)} {cfg.qtyUnit} (institucional) · Ordem Original ≥ {fmtNum(cfg.instLot * 3, qd)}
      </div>

      <div className="mt-1.5 flex flex-col gap-0.5">
        <div className="flex justify-between text-[9.5px] text-ink-300">
          <span className="text-up">Agressão compradora {fmtCompact(agg.b, qd)}</span>
          <span className="text-down">{fmtCompact(agg.s, qd)} vendedora</span>
        </div>
        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
          <div className="h-full bg-up transition-all duration-500" style={{ width: `${agg.pct}%` }} />
          <div className="h-full bg-down transition-all duration-500" style={{ width: `${100 - agg.pct}%` }} />
        </div>
        <div className={cn("num text-right text-[10px] font-semibold", agg.net >= 0 ? "text-up" : "text-down")}>
          Saldo institucional {fmtSigned(agg.net, qd)} {cfg.qtyUnit}
        </div>
      </div>

      <div className="mt-1.5 grid grid-cols-[46px_1fr_1fr_38px] gap-1 border-b border-ink-600 pb-1 text-[9px] uppercase tracking-wider text-ink-400">
        <span>Hora</span>
        <span className="text-right">Preço</span>
        <span className="text-right">Qtd</span>
        <span className="text-right">Corr.</span>
      </div>
      <div className="max-h-[300px] min-h-0 flex-1 overflow-y-auto lg:max-h-none">
        {filtered.length === 0 && <div className="py-4 text-center text-[10.5px] text-ink-400">Aguardando lotes institucionais…</div>}
        {filtered.map((t) => (
          <div
            key={t.id}
            className={cn(
              "flash-in grid grid-cols-[46px_1fr_1fr_38px] items-center gap-1 border-b border-ink-700/50 py-[3px] text-[10.5px]",
              t.original && (t.side === "buy" ? "bg-up/10" : "bg-down/10"),
            )}
          >
            <span className="num text-ink-300">{fmtTimeS(t.time).slice(0, 8)}</span>
            <span className={cn("num text-right font-semibold", t.side === "buy" ? "text-up" : "text-down")}>
              {t.side === "buy" ? "▲" : "▼"} {fmtNum(t.price, cfg.decimals)}
            </span>
            <span className={cn("num text-right font-bold", t.original ? "text-gold" : "text-ink-100")}>
              {t.original && "⚡"}
              {fmtNum(t.qty, qd)}
            </span>
            <span className={cn("truncate text-right text-[9.5px]", t.foreign ? "text-sky" : "text-ink-300")}>{t.broker}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
