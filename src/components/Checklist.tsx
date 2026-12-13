import type { Derived } from "@/engine/analysis";
import { fmtNum } from "@/engine/format";
import { cn } from "@/utils/cn";

const ICONS: Record<string, string> = {
  macro: "◎",
  gex: "Γ",
  loc: "◫",
  wyckoff: "⚖",
  ifr: "⚡",
};

export function Checklist({ d }: { d: Derived }) {
  const { checklist, passed, triggered, plan, dir, cfg } = d;
  const fp = (v: number) => fmtNum(v, cfg.decimals);
  const missing = checklist.filter((c) => !c.ok).map((c) => c.title.split(" (")[0]);
  const buy = dir > 0;
  return (
    <div className="panel flex h-full min-h-0 flex-col gap-2 p-2.5">
      <div className="flex items-center justify-between">
        <div className="panel-title">Checklist de Entrada · 4/5</div>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1">
          {checklist.map((c) => (
            <div key={c.key} className={cn("h-1.5 flex-1 rounded-full transition-colors", c.ok ? "bg-up" : "bg-ink-600")} />
          ))}
        </div>
        <span className={cn("num text-[13px] font-extrabold", passed >= 4 ? "text-up" : passed >= 2 ? "text-gold" : "text-ink-300")}>
          {passed}/5
        </span>
      </div>

      <div
        className={cn(
          "rounded-md border px-2.5 py-2",
          triggered
            ? buy
              ? "glow-up border-up/60 bg-up/10"
              : "glow-down border-down/60 bg-down/10"
            : "border-ink-600 bg-ink-850",
        )}
      >
        {triggered && plan ? (
          <>
            <div className={cn("text-[13px] font-extrabold tracking-wide", buy ? "text-up" : "text-down")}>
              ● GATILHO LIBERADO · {buy ? "COMPRA" : "VENDA"} {cfg.id}
            </div>
            <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10.5px]">
              <Row k="Entrada" v={fp(plan.entry)} c="text-ink-100" />
              <Row k="Invalidação" v={fp(plan.stop)} c="text-down" />
              <Row k="Alvo 1" v={fp(plan.target1)} c="text-up" />
              <Row k="Alvo 2" v={fp(plan.target2)} c="text-up" />
              <Row k="Risco" v={`${fp(Math.abs(plan.entry - plan.stop))} ${cfg.unit}`} c="text-ink-200" />
              <Row k="R:R (alvo 1)" v={`1 : ${fmtNum(plan.rr, 1)}`} c={plan.rr >= 1.5 ? "text-up" : "text-gold"} />
            </div>
            {plan.caution ? (
              <div className="mt-1 rounded border border-gold/40 bg-gold/10 px-1.5 py-1 text-[9.5px] leading-snug text-gold">⚠ {plan.caution}</div>
            ) : (
              <div className="mt-1 text-[9.5px] text-ink-300">
                Stop técnico atrás da extremidade absorvida. Se US10Y/DXY inverterem, a causa cai: sair antes do stop.
              </div>
            )}
          </>
        ) : (
          <>
            <div className="text-[12px] font-extrabold tracking-wide text-ink-200">
              ○ AGUARDAR · {passed}/5 condições
            </div>
            <div className="mt-0.5 text-[10px] leading-snug text-ink-300">
              {dir === 0
                ? "Sem direção: a causa macro não ditou o fluxo e o preço não está em extremidade de valor."
                : `Viés ${buy ? "comprador" : "vendedor"} em ${cfg.id}, mas faltam: ${missing.join(", ")}.`}
            </div>
            <div className="mt-1 text-[9.5px] text-ink-400">Só opera com 4 de 5 convergindo. Causa manda, efeito confirma.</div>
          </>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5">
        {checklist.map((c, i) => (
          <div
            key={c.key}
            className={cn(
              "rounded-md border px-2 py-1.5 transition-colors",
              c.ok ? "border-up/30 bg-up/[0.06]" : "border-ink-600 bg-ink-850/60",
            )}
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                  c.ok ? "bg-up text-ink-950" : "bg-ink-600 text-ink-300",
                )}
              >
                {c.ok ? "✓" : "✗"}
              </span>
              <span className="w-3 text-center text-[10px] text-ink-300">{ICONS[c.key]}</span>
              <span className={cn("text-[11px] font-semibold", c.ok ? "text-ink-100" : "text-ink-200")}>
                {i + 1}. {c.title}
              </span>
            </div>
            <div className="mt-1 pl-6.5 text-[10px] leading-snug text-ink-300">{c.detail}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Row({ k, v, c }: { k: string; v: string; c: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-ink-300">{k}</span>
      <span className={cn("num font-bold", c)}>{v}</span>
    </div>
  );
}
