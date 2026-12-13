import { useEffect, useMemo, useState } from "react";
import type { LiveState } from "@/live/freeQuotes";
import { AssetCol, ColHead, MacroCol, VerdictStrip } from "@/molini/Painel";
import { anchorDesk, computeVerdict, createInitial, fmtHora, tickDesk, type DeskState } from "@/molini/data";
import { LiveTicker } from "@/site/LiveTicker";
import { ToolBar } from "@/site/SiteNav";
import { cn } from "@/utils/cn";

export default function FluxoDeskPage({ live }: { live: LiveState }) {
  const [desk, setDesk] = useState<DeskState>(() => {
    const s = createInitial();
    return live.usdbrl ? anchorDesk(s, live) : s;
  });
  const [running, setRunning] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setDesk((s) => tickDesk(s)), 1400);
    return () => window.clearInterval(id);
  }, [running]);

  // ancora a simulação sempre que chega cotação real nova
  useEffect(() => {
    if (!live.updatedAt) return;
    setDesk((s) => anchorDesk(s, live));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.updatedAt]);

  const veredito = useMemo(() => computeVerdict(desk), [desk]);
  const anchored = !!live.usdbrl;

  return (
    <div className="min-h-full bg-ink-950 text-ink-100">
      <div className="sticky top-0 z-30">
        <ToolBar route="desk" />
        <LiveTicker live={live} compact />
        <header className="border-b border-ink-600 bg-ink-900/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1720px] flex-wrap items-center gap-2 px-2.5 py-1.5">
            <div className="leading-tight">
              <div className="text-[12px] font-extrabold tracking-widest">DESK FLUXO · PAINEL 01 FUTUROS</div>
              <div className="text-[9.5px] text-ink-300">Dólar · Cenário Macro · Índice — “a causa dita, o gráfico registra”</div>
            </div>
            <span
              className={cn("chip border", anchored ? "border-up/40 bg-up/10 text-up" : "border-ink-500 bg-ink-800 text-ink-300")}
              title="WDO e moedas oscilam em torno das cotações reais gratuitas (Coinbase). Fluxo e agressões são simulados."
            >
              {anchored ? `⚓ ancorado no USD/BRL real ${live.usdbrl!.toFixed(4).replace(".", ",")}` : "modo 100% simulado"}
            </span>
            <div className="ml-auto flex items-center gap-2">
              <span className="flex items-center gap-1.5 text-[10.5px] text-ink-300">
                <span className={cn("inline-block h-2 w-2 rounded-full", running ? "animate-pulse bg-up" : "bg-ink-500")} />
                {running ? "AO VIVO" : "PAUSADO"}
              </span>
              <span className="num text-[12px] font-bold">{fmtHora(now)}</span>
              <button className="btn !py-1 text-[11px]" onClick={() => setRunning((v) => !v)}>
                {running ? "❚❚ Pausar" : "▶ Retomar"}
              </button>
              <button className="btn !py-1 text-[11px]" onClick={() => setDesk(anchorDesk(createInitial(), live))} title="Reiniciar o dia simulado">
                ↺ Novo dia
              </button>
            </div>
          </div>
        </header>
      </div>

      <main className="mx-auto grid max-w-[1720px] grid-cols-1 gap-2 p-2 xl:grid-cols-[1fr_1.35fr_1fr]">
        <div>
          <ColHead>DÓLAR</ColHead>
          <div className="mt-1">
            <AssetCol a={desk.dolar} lots="ctrs" />
          </div>
        </div>
        <div>
          <ColHead sub={fmtHora(now)}>CENÁRIO MACRO</ColHead>
          <div className="mt-1">
            <MacroCol s={desk} />
          </div>
        </div>
        <div>
          <ColHead>ÍNDICE</ColHead>
          <div className="mt-1">
            <AssetCol a={desk.indice} lots="ctrs" />
          </div>
        </div>
      </main>

      <footer className="mx-auto max-w-[1720px] p-2 pt-0">
        <VerdictStrip v={veredito} />
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 px-0.5 text-[9.5px] text-ink-400">
          <span>Ferramenta gratuita de estudo. Câmbio/cripto reais (Coinbase/Binance); fluxo, agressões e B3 simulados. Não é recomendação de investimento.</span>
          <span className="num">
            tick #{desk.seq} · WDO {desk.dolar.price.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} · WIN{" "}
            {desk.indice.price.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}
          </span>
        </div>
      </footer>
    </div>
  );
}
