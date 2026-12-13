import type { Derived } from "@/engine/analysis";
import { fmtCompact, fmtSigned } from "@/engine/format";
import type { BrokerFlow } from "@/engine/types";
import { cn } from "@/utils/cn";

export function ForeignFlow({ brokers, d }: { brokers: BrokerFlow[]; d: Derived }) {
  const foreign = brokers.filter((b) => b.foreign);
  const locals = brokers.filter((b) => !b.foreign);
  const maxAbs = Math.max(...foreign.map((b) => Math.abs(b.net)), 1);
  const net = d.flow.foreignNet;
  const localNet = locals.reduce((a, b) => a + b.net, 0);
  const dirTxt = net > 0 ? "COMPRADOR" : net < 0 ? "VENDEDOR" : "NEUTRO";
  const exp = d.flow.expected;
  const label = d.cfg.exchange === "B3" ? "Fluxo Estrangeiro (Gringo)" : "Fluxo Institucional";
  const totalTurn = brokers.reduce((a, b) => a + b.buy + b.sell, 0);
  const foreignTurn = foreign.reduce((a, b) => a + b.buy + b.sell, 0);
  const share = totalTurn > 0 ? (foreignTurn / totalTurn) * 100 : 0;
  return (
    <div className="panel flex flex-col gap-1.5 p-2.5">
      <div className="flex items-center justify-between">
        <div className="panel-title">{label}</div>
        <span className="text-[9.5px] text-ink-400">{d.cfg.exchange}</span>
      </div>
      <div
        className={cn(
          "flex items-center justify-between rounded-md border px-2 py-1.5",
          net > 0 ? "border-up/30 bg-up/5" : net < 0 ? "border-down/30 bg-down/5" : "border-ink-600 bg-ink-850",
        )}
      >
        <div>
          <div className="text-[9.5px] uppercase tracking-wider text-ink-300">Saldo líquido gringo</div>
          <div className={cn("text-[12px] font-extrabold", net > 0 ? "text-up" : net < 0 ? "text-down" : "text-ink-200")}>{dirTxt}</div>
        </div>
        <div className={cn("num text-[17px] font-bold", net > 0 ? "text-up" : net < 0 ? "text-down" : "text-ink-200")}>
          {fmtSigned(net, 0)}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        {foreign.map((b) => {
          const pct = (Math.abs(b.net) / maxAbs) * 50;
          return (
            <div key={b.short} className="grid grid-cols-[34px_1fr_58px] items-center gap-1.5 text-[10.5px]">
              <span className="font-bold text-sky">{b.short}</span>
              <div className="relative h-2.5 w-full overflow-hidden rounded-sm bg-ink-700/70">
                <div className="absolute top-0 bottom-0 left-1/2 w-px bg-ink-400/60" />
                <div
                  className={cn("absolute top-0 bottom-0 transition-all duration-500", b.net >= 0 ? "left-1/2 bg-up" : "right-1/2 bg-down")}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className={cn("num text-right font-semibold", b.net >= 0 ? "text-up" : "text-down")}>{fmtSigned(b.net, 0)}</span>
            </div>
          );
        })}
        <div className="mt-0.5 flex items-center justify-between border-t border-ink-600 pt-1 text-[10px] text-ink-300">
          <span>Locais (XP + BTG) · contraparte</span>
          <span className={cn("num font-semibold", localNet >= 0 ? "text-up" : "text-down")}>{fmtSigned(localNet, 0)}</span>
        </div>
      </div>
      <div
        className={cn(
          "rounded-md border px-2 py-1.5 text-[10px] leading-snug",
          exp === 0 ? "border-ink-600 bg-ink-850 text-ink-300" : d.flow.aligned ? "border-up/30 bg-up/5 text-up" : "border-gold/30 bg-gold/5 text-gold",
        )}
      >
        <span className="font-bold">Juros EUA × Fluxo: </span>
        {exp === 0
          ? "US10Y sem direção → sem expectativa de fluxo direcional."
          : `US10Y ${d.macro.usDir > 0 ? "abrindo" : "fechando"} → gringo tende a ${exp > 0 ? "COMPRAR" : "VENDER"} ${d.cfg.id}. ${
              d.flow.aligned ? "ALINHADO ✓" : d.flow.dir === 0 ? "Fluxo ainda neutro ⏳" : "DESALINHADO ⚠ (fluxo contra a causa)"
            }`}
        <div className="mt-0.5 text-ink-400">
          Participação gringa no giro: {fmtCompact(share, 0)}% · giro total {fmtCompact(totalTurn, 0)} {d.cfg.qtyUnit}
        </div>
      </div>
    </div>
  );
}
