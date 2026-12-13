import { useEffect, useRef } from "react";
import { useFreeQuotes } from "@/live/freeQuotes";
import { useMarkets } from "@/markets/useMarkets";
import AgentPage from "@/pages/AgentPage";
import FluxoDeskPage from "@/pages/FluxoDeskPage";
import Landing from "@/pages/Landing";
import MacroDeskPage from "@/pages/MacroDeskPage";
import MarketsPage from "@/pages/MarketsPage";
import { useRoute } from "@/site/router";

const TITLES = {
  home: "Fênix Markets — Agente trader IA, B3 · EUA · Bitcoin | grátis",
  desk: "Desk Fluxo (grátis) — Dólar · Cenário Macro · Índice | Fênix Markets",
  macro: "Macrotrading Desk (grátis) — Wyckoff · GEX · Checklist 4/5 | Fênix Markets",
  mercados: "Mercados B3 · EUA · Bitcoin (grátis) | Fênix Markets",
  agente: "Fênix — Agente Trader IA ao vivo (grátis) | Fênix Markets",
} as const;

export default function App() {
  const route = useRoute();
  const live = useFreeQuotes();
  // um único "dashboard" de mercado compartilhado por Mercados e pela agente Fênix
  const wantedRef = useRef<string[]>([]);
  const mk = useMarkets(live, wantedRef);

  useEffect(() => {
    document.title = TITLES[route];
  }, [route]);

  if (route === "desk") return <FluxoDeskPage live={live} />;
  if (route === "macro") return <MacroDeskPage live={live} />;
  if (route === "mercados") return <MarketsPage mk={mk} wantedRef={wantedRef} />;
  if (route === "agente") return <AgentPage mk={mk} wantedRef={wantedRef} />;
  return <Landing live={live} />;
}
