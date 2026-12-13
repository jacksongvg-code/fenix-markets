import { useEffect, useState } from "react";
import { ASSETS, ASSET_IDS } from "@/engine/assets";
import { fmtNum, fmtPct, fmtTimeS } from "@/engine/format";
import { SCENARIO_LIST } from "@/engine/scenarios";
import type { AssetId, EngineSnapshot, ScenarioId } from "@/engine/types";
import { cn } from "@/utils/cn";

interface Props {
  snap: EngineSnapshot;
  speed: number;
  paused: boolean;
  onAsset: (id: AssetId) => void;
  onScenario: (id: ScenarioId) => void;
  onSpeed: (s: number) => void;
  onPause: (p: boolean) => void;
  onCopilot: () => void;
  onInstall: () => void;
  canInstall: boolean;
}

function Clock() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return <span className="num text-[12px] font-semibold text-ink-100">{fmtTimeS(now)}</span>;
}

export function Header({ snap, speed, paused, onAsset, onScenario, onSpeed, onPause, onCopilot, onInstall, canInstall }: Props) {
  return (
    <header className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2 lg:gap-3">
        <div className="flex flex-1 items-center gap-2.5 pr-2 lg:flex-none">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-sky/40 bg-sky/10 font-mono text-[13px] font-extrabold text-sky">
            MD
          </div>
          <div className="leading-tight">
            <div className="text-[13px] font-extrabold tracking-wide text-ink-100">
              MACROTRADING <span className="text-sky">DESK</span>
            </div>
            <div className="hidden text-[10px] text-ink-300 sm:block">“O cenário global dita a causa, o gráfico registra o efeito.”</div>
          </div>
        </div>

        <nav className="order-last flex basis-full items-center gap-1 overflow-x-auto pb-0.5 lg:order-none lg:flex-1 lg:basis-auto lg:flex-wrap lg:pb-0">
          {ASSET_IDS.map((id) => {
            const q = snap.quotes[id];
            const cfg = ASSETS[id];
            const active = id === snap.asset;
            const up = q.change >= 0;
            return (
              <button
                key={id}
                onClick={() => onAsset(id)}
                className={cn(
                  "flex min-w-[118px] shrink-0 flex-col items-start rounded-md border px-2 py-1 text-left transition",
                  active ? "border-sky/60 bg-sky/10" : "border-ink-600 bg-ink-800 hover:border-ink-400",
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className={cn("text-[11px] font-extrabold tracking-wide", active ? "text-sky" : "text-ink-100")}>{id}</span>
                  <span className="text-[9px] text-ink-400">{cfg.exchange}</span>
                </div>
                <div className="flex w-full items-baseline justify-between gap-2">
                  <span className="num text-[12px] font-semibold text-ink-100">{fmtNum(q.price, cfg.decimals)}</span>
                  <span className={cn("num text-[10px] font-semibold", up ? "text-up" : "text-down")}>{fmtPct(q.changePct)}</span>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5">
          <div className="hidden items-center gap-1 rounded-md border border-ink-600 bg-ink-800 px-1 py-0.5 md:flex">
            {[1, 2, 4].map((s) => (
              <button
                key={s}
                onClick={() => onSpeed(s)}
                className={cn("rounded px-1.5 py-0.5 text-[10px] font-bold", speed === s ? "bg-sky/20 text-sky" : "text-ink-300 hover:text-ink-100")}
              >
                {s}x
              </button>
            ))}
            <button onClick={() => onPause(!paused)} className="rounded px-1.5 py-0.5 text-[11px] text-ink-200 hover:text-ink-100" title={paused ? "Retomar" : "Pausar"}>
              {paused ? "▶" : "❚❚"}
            </button>
          </div>
          <button className="btn btn-primary" onClick={onCopilot}>
            ◎ Copiloto
          </button>
          <button className={cn("btn", canInstall && "border-up/40 text-up")} onClick={onInstall} title="Instalar como app (Android / PC)">
            ⬇ App
          </button>
          <div className="hidden flex-col items-end leading-tight xl:flex">
            <Clock />
            <span className="text-[9px] uppercase tracking-wider text-ink-400">{paused ? "pausado" : `simulação ${speed}x · 1m`}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="panel-title mr-1">Simular cenário</span>
        {SCENARIO_LIST.map((sc) => {
          const active = sc.id === snap.scenario;
          return (
            <button
              key={sc.id}
              onClick={() => onScenario(sc.id)}
              title={sc.description}
              className={cn(
                "rounded-md border px-2 py-1 text-[10.5px] font-semibold transition",
                active ? "text-ink-950" : "border-ink-600 bg-ink-800 text-ink-200 hover:border-ink-400",
              )}
              style={active ? { background: sc.accent, borderColor: sc.accent } : undefined}
            >
              {sc.label}
            </button>
          );
        })}
        <span className="ml-auto hidden text-[10px] text-ink-400 lg:inline">
          Cenário ativo há {snap.scenarioAge} candle{snap.scenarioAge === 1 ? "" : "s"} · {SCENARIO_LIST.find((s) => s.id === snap.scenario)?.description}
        </span>
      </div>
    </header>
  );
}
