import { cn } from "@/utils/cn";
import { IconDownload } from "./Icons";
import { href, scrollToId, type Route } from "./router";

/** Barra fina usada dentro das ferramentas para voltar ao site e trocar de painel. */
export function ToolBar({ route }: { route: Route }) {
  const tabs: { r: Route; label: string }[] = [
    { r: "agente", label: "🔥 Fênix IA" },
    { r: "mercados", label: "Mercados B3 · EUA · BTC" },
    { r: "desk", label: "Desk Fluxo" },
    { r: "macro", label: "Macrotrading" },
  ];
  return (
    <div className="flex items-center gap-1 border-b border-ink-600 bg-ink-950 px-2 py-1">
      <a href={href("home")} className="flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[11px] font-bold text-ink-200 hover:bg-ink-800">
        <img src="./icons/fenix-96.png" alt="" className="h-5 w-5 rounded" />
        <span className="hidden sm:inline">
          Fênix <span className="text-[#f7931a]">Markets</span>
        </span>
        <span className="hidden text-ink-500 sm:inline">·</span>
        <span className="hidden text-up sm:inline">grátis</span>
      </a>
      <div className="ml-2 flex min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
        {tabs.map((t) => (
          <a
            key={t.r}
            href={href(t.r)}
            className={cn(
              "shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap transition",
              route === t.r ? "bg-sky/15 text-sky" : "text-ink-300 hover:bg-ink-800 hover:text-ink-100",
            )}
          >
            {t.label}
          </a>
        ))}
      </div>
      <button onClick={() => scrollToId("instalar")} className="ml-auto flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold text-ink-300 hover:bg-ink-800 hover:text-ink-100">
        <IconDownload className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Instalar grátis</span>
      </button>
    </div>
  );
}
