import { useEffect, useMemo, useState } from "react";
import { Checklist } from "@/components/Checklist";
import { ConfluenceGauge } from "@/components/ConfluenceGauge";
import { CopilotDrawer } from "@/components/CopilotDrawer";
import { ForeignFlow } from "@/components/ForeignFlow";
import { GexPanel } from "@/components/GexPanel";
import { Header } from "@/components/Header";
import { InstallModal } from "@/components/InstallModal";
import { IntermarketPanel } from "@/components/IntermarketPanel";
import { TimesAndTrades } from "@/components/TimesAndTrades";
import { TradingChart } from "@/components/TradingChart";
import { analyze } from "@/engine/analysis";
import { fmtNum, fmtPct, fmtSigned } from "@/engine/format";
import { useMarketEngine } from "@/hooks/useMarketEngine";
import type { LiveState } from "@/live/freeQuotes";
import { LiveTicker } from "@/site/LiveTicker";
import { ToolBar } from "@/site/SiteNav";
import { useInstall } from "@/site/useInstall";
import { cn } from "@/utils/cn";

export default function MacroDeskPage({ live }: { live: LiveState }) {
  const { snap, speed, paused, setAsset, setScenario, setGex, resetGex, setSpeed, setPaused } = useMarketEngine();
  const d = useMemo(() => analyze(snap), [snap]);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const inst = useInstall();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCopilotOpen(false);
        setInstallOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const cfg = d.cfg;
  const up = d.change >= 0;

  return (
    <div className="flex h-full flex-col bg-ink-950 text-ink-100 lg:h-dvh">
      <div className="shrink-0">
        <ToolBar route="macro" />
        <LiveTicker live={live} compact />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2">
        <Header
          snap={snap}
          speed={speed}
          paused={paused}
          onAsset={setAsset}
          onScenario={setScenario}
          onSpeed={setSpeed}
          onPause={setPaused}
          onCopilot={() => setCopilotOpen(true)}
          onInstall={() => setInstallOpen(true)}
          canInstall={inst.canInstall}
        />

        {/* FAIXA SUPERIOR — A CAUSA */}
        <section className="grid shrink-0 grid-cols-1 gap-2 xl:grid-cols-[1.55fr_1.05fr_0.95fr]">
          <IntermarketPanel macro={snap.macro} d={d} />
          <GexPanel gex={snap.gex} d={d} onChange={setGex} onReset={resetGex} />
          <ConfluenceGauge d={d} />
        </section>

        {/* BLOCOS PRINCIPAIS — O EFEITO */}
        <section className="grid min-h-0 flex-1 grid-cols-1 gap-2 lg:min-h-[560px] lg:grid-cols-[60fr_20fr_20fr]">
          <div className="panel flex min-h-[520px] flex-col p-2 lg:min-h-0">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-extrabold tracking-wide text-ink-100">{cfg.id}</span>
                <span className="text-[10.5px] text-ink-300">{cfg.name} · 1m</span>
                <span className={cn("num text-[14px] font-bold", up ? "text-up" : "text-down")}>{fmtNum(d.price, cfg.decimals)}</span>
                <span className={cn("num text-[11px] font-semibold", up ? "text-up" : "text-down")}>
                  {fmtSigned(d.change, cfg.decimals)} ({fmtPct(d.changePct)})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span className="chip border border-sky/30 bg-sky/10 text-sky">VAH {fmtNum(d.vah, cfg.decimals)}</span>
                <span className="chip border border-gold/30 bg-gold/10 text-gold">POC {fmtNum(d.poc, cfg.decimals)}</span>
                <span className="chip border border-sky/30 bg-sky/10 text-sky">VAL {fmtNum(d.val, cfg.decimals)}</span>
                <span className="chip border border-violet/30 bg-violet/10 text-violet">VWAP {fmtNum(d.vwapNow, cfg.decimals)}</span>
                <span
                  className={cn(
                    "chip border",
                    d.location.tag === "CARO" || d.location.tag === "VAH"
                      ? "border-down/40 bg-down/10 text-down"
                      : d.location.tag === "BARATO" || d.location.tag === "VAL"
                        ? "border-up/40 bg-up/10 text-up"
                        : "border-ink-500 bg-ink-750 text-ink-200",
                  )}
                >
                  {d.location.tag}
                </span>
              </div>
            </div>
            <div className="min-h-0 flex-1">
              <TradingChart candles={snap.candles} d={d} gex={snap.gex} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 px-1 text-[9.5px] text-ink-400">
              <Legend c="#38bdf8" t="VPVR / Área de Valor" />
              <Legend c="#f5b544" t="POC" />
              <Legend c="#a78bfa" t="VWAP · IFR" />
              <Legend c="#ea3943" t="Call Wall" />
              <Legend c="#16c784" t="Put Wall" />
              <Legend c="#aebbce" t="Zero Gamma" />
              <Legend c="#22d3ee" t="CVD" />
              <span>▲A/▼A absorção · scroll = zoom · arraste = navegar</span>
            </div>
          </div>

          <div className="flex min-h-0 flex-col gap-2">
            <TimesAndTrades trades={snap.trades} d={d} />
            <div className="shrink-0">
              <ForeignFlow brokers={snap.brokers} d={d} />
            </div>
          </div>

          <div className="min-h-[420px] lg:min-h-0">
            <Checklist d={d} />
          </div>
        </section>

        <footer className="hidden shrink-0 items-center justify-between px-1 text-[9.5px] text-ink-400 lg:flex">
          <span>Ferramenta gratuita de estudo (Macro → Wyckoff → Volume Profile → Delta → IFR → GEX). Gráfico simulado. Não é recomendação de investimento.</span>
          <span>
            Checklist {d.passed}/5 · Confluência {d.confluence.total}% · {d.regime === "positive" ? "Positive" : "Negative"} Gamma
          </span>
        </footer>
      </div>

      <CopilotDrawer open={copilotOpen} onClose={() => setCopilotOpen(false)} d={d} snap={snap} />
      <InstallModal
        open={installOpen}
        onClose={() => setInstallOpen(false)}
        canPrompt={inst.canInstall}
        onInstall={inst.install}
        installed={inst.installed}
      />
    </div>
  );
}

function Legend({ c, t }: { c: string; t: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-block h-1.5 w-3 rounded-sm" style={{ background: c }} />
      {t}
    </span>
  );
}
