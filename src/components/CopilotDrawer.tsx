import { useMemo, useState } from "react";
import type { Derived } from "@/engine/analysis";
import { fmtNum, fmtTimeS } from "@/engine/format";
import { buildReport, buildSnapshotJson, COPILOT_PROMPT, reportToText } from "@/engine/report";
import type { EngineSnapshot } from "@/engine/types";
import { cn } from "@/utils/cn";

interface Props {
  open: boolean;
  onClose: () => void;
  d: Derived;
  snap: EngineSnapshot;
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

export function CopilotDrawer({ open, onClose, d, snap }: Props) {
  const [tab, setTab] = useState<"report" | "prompt" | "json">("report");
  const [copied, setCopied] = useState<string | null>(null);
  const sections = useMemo(() => buildReport(d, snap), [d, snap]);
  const header = `COPILOTO MACROTRADING · ${d.cfg.id} @ ${fmtNum(d.price, d.cfg.decimals)} · ${fmtTimeS(Date.now())}`;
  const reportText = useMemo(() => reportToText(sections, header), [sections, header]);
  const json = useMemo(() => buildSnapshotJson(d, snap), [d, snap]);

  const doCopy = async (key: string, text: string) => {
    const ok = await copy(text);
    setCopied(ok ? key : "erro");
    window.setTimeout(() => setCopied(null), 1600);
  };

  const verdictColor = d.triggered ? (d.dir > 0 ? "text-up" : "text-down") : "text-gold";

  return (
    <>
      <div
        className={cn("fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] transition-opacity", open ? "opacity-100" : "pointer-events-none opacity-0")}
        onClick={onClose}
      />
      <aside
        className={cn(
          "fixed top-0 right-0 z-50 flex h-full w-full max-w-[560px] flex-col border-l border-ink-600 bg-ink-900 shadow-2xl transition-transform duration-300",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex items-center justify-between border-b border-ink-600 px-4 py-3">
          <div>
            <div className="text-[13px] font-extrabold tracking-wide text-ink-100">Copiloto de Leitura · Estilo Léo Molini</div>
            <div className="text-[10.5px] text-ink-300">Causa (Macro & GEX) → Efeito (Valor, Wyckoff, Fluxo) → Veredito</div>
          </div>
          <button className="btn" onClick={onClose}>
            Fechar ✕
          </button>
        </div>

        <div className="flex gap-1 border-b border-ink-600 px-4 py-2">
          {(
            [
              ["report", "Relatório automático"],
              ["prompt", "Prompt p/ print (IA)"],
              ["json", "Snapshot JSON"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} className={cn("btn", tab === k && "btn-primary")} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {tab === "report" && (
            <div className="flex flex-col gap-3">
              <div className={cn("rounded-md border border-ink-600 bg-ink-850 px-3 py-2 text-[12px] font-bold", verdictColor)}>
                {d.triggered
                  ? `VEREDITO: ${d.dir > 0 ? "COMPRA" : "VENDA"} ${d.cfg.id} · ${d.passed}/5 · Confluência ${d.confluence.total}%`
                  : `VEREDITO: FICAR DE FORA · ${d.passed}/5 · Confluência ${d.confluence.total}%`}
              </div>
              {sections.map((s) => (
                <section key={s.title}>
                  <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-sky">{s.title}</h3>
                  <ul className="flex flex-col gap-1">
                    {s.lines.map((l, i) => (
                      <li key={i} className="flex gap-2 text-[11.5px] leading-snug text-ink-100/90">
                        <span className="text-ink-400">•</span>
                        <span>{l}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              <div className="text-[10px] text-ink-400">
                Leitura gerada por regras determinísticas a partir dos dados do painel. Para analisar prints do Profit/TradingView, use a aba
                "Prompt p/ print" e cole junto com a imagem em um assistente de IA (ChatGPT, Claude, Gemini).
              </div>
            </div>
          )}
          {tab === "prompt" && (
            <div className="flex flex-col gap-2">
              <div className="text-[11px] text-ink-300">
                Copie este prompt e envie junto com o print da sua estação (Profit / TradingView / este painel). A IA responderá no formato
                Causa → Valor → Wyckoff → Veredito.
              </div>
              <pre className="rounded-md border border-ink-600 bg-ink-850 p-3 text-[11px] leading-relaxed whitespace-pre-wrap text-ink-100/90">
                {COPILOT_PROMPT}
              </pre>
            </div>
          )}
          {tab === "json" && (
            <div className="flex flex-col gap-2">
              <div className="text-[11px] text-ink-300">
                Snapshot estruturado do painel (macro, GEX, área de valor, Wyckoff, IFR, fluxo, checklist e últimos candles). Cole junto com o
                prompt para uma análise sem imagem.
              </div>
              <pre className="num rounded-md border border-ink-600 bg-ink-850 p-3 text-[10.5px] leading-relaxed whitespace-pre-wrap text-ink-100/90">
                {json}
              </pre>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-ink-600 px-4 py-3">
          <button className="btn btn-primary" onClick={() => doCopy("report", reportText)}>
            {copied === "report" ? "Copiado ✓" : "Copiar relatório"}
          </button>
          <button className="btn" onClick={() => doCopy("prompt", COPILOT_PROMPT)}>
            {copied === "prompt" ? "Copiado ✓" : "Copiar prompt"}
          </button>
          <button className="btn" onClick={() => doCopy("json", json)}>
            {copied === "json" ? "Copiado ✓" : "Copiar JSON"}
          </button>
          <button className="btn" onClick={() => doCopy("all", `${COPILOT_PROMPT}\n\nDADOS DA ESTAÇÃO:\n${json}`)}>
            {copied === "all" ? "Copiado ✓" : "Prompt + dados"}
          </button>
          {copied === "erro" && <span className="text-[10px] text-down">Falha ao copiar</span>}
        </div>
      </aside>
    </>
  );
}
