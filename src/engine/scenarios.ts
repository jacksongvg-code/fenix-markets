import type { ScenarioId } from "./types";

/** Drift por candle: us10y/di em bps, demais em pontos */
export interface MacroDrift {
  us10y: number;
  dxy: number;
  spx: number;
  di: number;
  wti: number;
  gold: number;
}

export interface ScenarioDef {
  id: ScenarioId;
  label: string;
  short: string;
  description: string;
  drift: MacroDrift;
  iv: number;
  foreignStrength: number;
  accent: string;
}

export const SCENARIOS: Record<ScenarioId, ScenarioDef> = {
  neutral: {
    id: "neutral",
    label: "Mercado Balanceado (Neutro)",
    short: "Neutro",
    description:
      "Macro sem direção clara, preço girando em torno do POC. Sem causa, não há efeito operável.",
    drift: { us10y: 0, dxy: 0, spx: 0, di: 0, wti: 0, gold: 0 },
    iv: 16,
    foreignStrength: 0,
    accent: "#94a3b8",
  },
  macro_absorption: {
    id: "macro_absorption",
    label: "Abertura US10Y + Absorção Wyckoff no Dólar",
    short: "US10Y ↑ + Absorção",
    description:
      "Treasuries abrindo e DXY forte: fluxo natural compra Dólar / vende Bolsa. Preço recua à Área de Valor e é absorvido com volume alto.",
    drift: { us10y: 0.9, dxy: 0.045, spx: -1.8, di: 0.7, wti: 0.05, gold: -0.8 },
    iv: 15,
    foreignStrength: 0.7,
    accent: "#f5b544",
  },
  negative_gamma: {
    id: "negative_gamma",
    label: "Regime Negative Gamma (Aceleração)",
    short: "Negative Gamma",
    description:
      "Spot abaixo do Zero Gamma: dealers short gamma amplificam o movimento. Volatilidade expande e a tendência acelera até a parede.",
    drift: { us10y: 1.4, dxy: 0.06, spx: -4.5, di: 1.1, wti: -0.2, gold: 1.2 },
    iv: 28,
    foreignStrength: 0.8,
    accent: "#ea3943",
  },
  positive_pin: {
    id: "positive_pin",
    label: "Positive Gamma: Pinning entre Walls",
    short: "Positive Gamma",
    description:
      "Dealers long gamma vendem topo e compram fundo. Mercado travado entre Put Wall e Call Wall, reversão à média, volume baixo.",
    drift: { us10y: 0, dxy: 0, spx: 0, di: 0, wti: 0, gold: 0 },
    iv: 11,
    foreignStrength: 0,
    accent: "#38bdf8",
  },
  risk_on: {
    id: "risk_on",
    label: "Fechamento US10Y + Gringo Comprador (Risk-On)",
    short: "Risk-On Gringo",
    description:
      "Treasuries fechando e DXY fraco: estrangeiro compra Bolsa e vende Dólar. Tendência com pullbacks de baixo volume.",
    drift: { us10y: -1.0, dxy: -0.05, spx: 2.5, di: -0.8, wti: 0.1, gold: 0.6 },
    iv: 14,
    foreignStrength: 0.85,
    accent: "#16c784",
  },
  trap: {
    id: "trap",
    label: "Armadilha: Preço sem Delta (Divergência)",
    short: "Armadilha",
    description:
      "Preço anda contra a causa macro com volume baixo e Delta contrário. Esforço não confirma resultado: ficar de fora até a reversão.",
    drift: { us10y: 0.8, dxy: 0.04, spx: -1.2, di: 0.6, wti: 0, gold: 0 },
    iv: 15,
    foreignStrength: 0.5,
    accent: "#a78bfa",
  },
};

export const SCENARIO_LIST: ScenarioDef[] = Object.values(SCENARIOS);
