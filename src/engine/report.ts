import type { Derived } from "./analysis";
import { fmtBps, fmtNum, fmtPct, fmtSigned } from "./format";
import type { EngineSnapshot } from "./types";

export interface ReportSection {
  title: string;
  lines: string[];
}

export function buildReport(d: Derived, snap: EngineSnapshot): ReportSection[] {
  const { cfg } = d;
  const fp = (v: number) => fmtNum(v, cfg.decimals);
  const m = snap.macro;
  const g = snap.gex;
  const dirWord = d.dir > 0 ? "COMPRA" : d.dir < 0 ? "VENDA" : "FICAR DE FORA";
  const foreignBrokers = snap.brokers.filter((b) => b.foreign);
  const topBuyer = [...foreignBrokers].sort((a, b) => b.net - a.net)[0];
  const topSeller = [...foreignBrokers].sort((a, b) => a.net - b.net)[0];

  const causa: string[] = [
    `US10Y ${fmtNum(m.us10y.value, 3)}% (${fmtBps(d.macro.dUs)}) · DXY ${fmtNum(m.dxy.value, 2)} (${fmtSigned(d.macro.dDx, 2)}) · S&P ${fmtNum(m.spx.value, 2)} (${fmtPct(((m.spx.value - m.spx.open) / m.spx.open) * 100)}) · DI1F27 ${fmtNum(m.di.value, 2)}% (${fmtBps((m.di.value - m.di.open) * 100)}).`,
    d.macro.globalText,
    `Para ${cfg.id}: ${d.macro.text}`,
    `Fluxo gringo: ${d.flow.text}${topBuyer && topSeller ? ` Maior comprador: ${topBuyer.short} (${fmtSigned(topBuyer.net, 0)}); maior vendedor: ${topSeller.short} (${fmtSigned(topSeller.net, 0)}).` : ""}`,
    `GEX: regime ${d.regime === "positive" ? "POSITIVE GAMMA (contenção / reversão à média)" : "NEGATIVE GAMMA (aceleração / expansão de volatilidade)"} · Call Wall ${fp(g.callWall)} (${fmtSigned(d.gex.distCallPct, 2)}%) · Put Wall ${fp(g.putWall)} (${fmtSigned(-d.gex.distPutPct, 2)}%) · Zero Gamma ${fp(g.zeroGamma)} · IV ${fmtNum(g.iv, 1)}%.`,
    d.gex.text,
  ];

  const valor: string[] = [
    `Área de Valor: VAH ${fp(d.vah)} · POC ${fp(d.poc)} · VAL ${fp(d.val)} · VWAP ${fp(d.vwapNow)}.`,
    d.location.text,
    `Preço ${d.price > d.vwapNow ? "ACIMA" : "ABAIXO"} da VWAP (${fmtSigned(d.price - d.vwapNow, cfg.decimals)} ${cfg.unit}) → ${
      d.price > d.vwapNow ? "média institucional comprada no dia" : "média institucional vendida no dia"
    }${d.location.stretched ? "; preço esticado, evitar entrar a mercado — esperar retorno à região de valor" : ""}.`,
  ];

  const wy: string[] = [
    `Esforço × Resultado: ${d.wyckoff.text}`,
    `Delta do candle analisado: ${fmtSigned(snap.candles[d.wyckoff.idx]?.delta ?? 0, cfg.qtyDecimals)} ${cfg.qtyUnit} · Volume relativo ${fmtNum(d.wyckoff.relVol, 1)}x.`,
    `IFR(14): ${fmtNum(d.ifr.value, 0)} (${d.ifr.state})${d.ifr.divergence ? ` · divergência ${d.ifr.divergence}` : ""}. ${d.ifr.text}`,
  ];

  const faltam = d.checklist.filter((c) => !c.ok).map((c) => c.title.split(" (")[0]);
  const veredito: string[] = [
    `Checklist: ${d.passed}/5 condições${d.passed >= 4 ? " → GATILHO LIBERADO" : ` → aguardar (faltam: ${faltam.join(", ") || "—"})`}. Confluência Causa+Efeito: ${d.confluence.total}% (${d.confluence.label}; Causa ${d.confluence.causa}/50 · Efeito ${d.confluence.efeito}/50).`,
    d.triggered && d.plan
      ? `AÇÃO: ${dirWord} ${cfg.id} @ ${fp(d.plan.entry)} · Alvo 1: ${fp(d.plan.target1)} · Alvo 2: ${fp(d.plan.target2)} · R:R ${fmtNum(d.plan.rr, 1)}.${
          d.plan.caution ? ` ⚠ ${d.plan.caution}` : ""
        }`
      : d.dir !== 0
        ? `AÇÃO: FICAR DE FORA por enquanto. Viés ${dirWord.toLowerCase() === "compra" ? "comprador" : "vendedor"} em ${cfg.id}, mas sem convergência mínima (4 de 5). Esperar o preço chegar na região de valor/GEX com volume e Delta confirmando.`
        : `AÇÃO: FICAR DE FORA. Sem causa macro definida e sem localização de valor — não há setup. Esperar o cenário global ditar a direção.`,
    d.triggered && d.plan
      ? `INVALIDAÇÃO: ${fp(d.plan.stop)} (${d.dir > 0 ? "perda" : "superação"} da extremidade absorvida${d.dir > 0 ? (d.plan.stop < g.putWall ? "/Put Wall" : "") : d.plan.stop > g.callWall ? "/Call Wall" : ""}). Se US10Y/DXY inverterem a direção, a tese macro cai antes mesmo do stop.`
      : `INVALIDAÇÃO DA LEITURA: ${d.dir > 0 ? `perda da VAL ${fp(d.val)} / Put Wall ${fp(g.putWall)} com Delta vendedor` : d.dir < 0 ? `superação da VAH ${fp(d.vah)} / Call Wall ${fp(g.callWall)} com Delta comprador` : "rompimento da Área de Valor com volume e Delta direcionais"}, ou inversão de US10Y/DXY.`,
  ];

  return [
    { title: "1. Diagnóstico da Causa (Macro & GEX)", lines: causa },
    { title: "2. Diagnóstico de Valor (Caro vs. Barato)", lines: valor },
    { title: "3. Wyckoff: Volume, Delta e IFR", lines: wy },
    { title: "4. Veredito Operacional", lines: veredito },
  ];
}

export function reportToText(sections: ReportSection[], header: string): string {
  return [header, "", ...sections.flatMap((s) => [s.title.toUpperCase(), ...s.lines.map((l) => `• ${l}`), ""])].join("\n");
}

export const COPILOT_PROMPT = `Atue como um Trader Institucional especialista na metodologia de Léo Molini (Macrotrading, Teoria de Wyckoff, Volume Profile, Delta Volume, IFR de força e Exposição de Gamma/GEX).

Vou te enviar capturas de tela (prints) ou dados da minha estação operacional. Analise o cenário seguindo rigorosamente a lógica "Causa (Macro) -> Efeito (Gráfico/Fluxo)":

1) Diagnóstico da Causa (Macro & GEX):
- Com base nos juros americanos (Treasuries/US10Y), DXY, S&P 500 e DIs visíveis, qual é a direção natural do fluxo estrangeiro hoje?
- Se houver níveis de opções (GEX / Call Wall / Put Wall / Volatilidade), o mercado está em regime de contenção (Positive Gamma) ou aceleração (Negative Gamma)?

2) Diagnóstico de Valor (Caro vs. Barato):
- Onde o preço está em relação à Área de Valor (VAH, VAL, POC) e VWAP? Está esticado em região de preço "caro/barato" institucional?

3) Leitura de Wyckoff e os 3 Indicadores (Volume, Delta Volume e IFR):
- Esforço vs. Resultado: o Volume financeiro e o Delta Volume (saldo de agressão) estão confirmando o deslocamento do preço ou há divergência de absorção institucional?
- IFR (Força): o IFR mostra ganho de força para continuidade ou exaustão de momentum na extremidade?

4) Veredito Operacional:
- Alinhamento Causa + Efeito: existe confluência entre o cenário macro e a leitura de Wyckoff/Fluxo?
- Ação Recomendada: Compra, Venda ou Ficar de Fora (aguardar preço chegar na região de valor/GEX).
- Ponto de Invalidação: onde a tese macro/Wyckoff é invalidada.

Seja direto, técnico, objetivo e baseie-se estritamente nos dados da imagem/contexto.`;

export function buildSnapshotJson(d: Derived, snap: EngineSnapshot): string {
  const m = snap.macro;
  const lastCandles = snap.candles.slice(-12).map((c) => ({
    t: new Date(c.time).toISOString().slice(11, 16),
    o: c.open,
    h: c.high,
    l: c.low,
    c: c.close,
    vol: Math.round(c.volume),
    delta: Math.round(c.delta),
  }));
  return JSON.stringify(
    {
      ativo: d.cfg.id,
      preco: d.price,
      variacaoPct: Number(d.changePct.toFixed(2)),
      macro: {
        us10y: { valor: Number(m.us10y.value.toFixed(3)), bps: Number(d.macro.dUs.toFixed(1)) },
        dxy: { valor: Number(m.dxy.value.toFixed(2)), var: Number(d.macro.dDx.toFixed(2)) },
        spx: Number(m.spx.value.toFixed(2)),
        di1f27: Number(m.di.value.toFixed(2)),
        wti: Number(m.wti.value.toFixed(2)),
        ouro: Number(m.gold.value.toFixed(1)),
        leitura: d.macro.globalText,
      },
      gex: { regime: d.regime, callWall: snap.gex.callWall, putWall: snap.gex.putWall, zeroGamma: snap.gex.zeroGamma, iv: snap.gex.iv },
      valor: { vah: d.vah, poc: d.poc, val: d.val, vwap: Number(d.vwapNow.toFixed(d.cfg.decimals)), zona: d.location.tag },
      wyckoff: { tipo: d.wyckoff.type, volumeRelativo: Number(d.wyckoff.relVol.toFixed(2)), leitura: d.wyckoff.text },
      ifr: { valor: Number(d.ifr.value.toFixed(1)), estado: d.ifr.state, divergencia: d.ifr.divergence },
      fluxoGringo: { saldo: Math.round(d.flow.foreignNet), corretoras: snap.brokers.filter((b) => b.foreign).map((b) => ({ [b.short]: Math.round(b.net) })) },
      checklist: d.checklist.map((c) => ({ item: c.title, ok: c.ok, detalhe: c.detail })),
      confluencia: d.confluence.total,
      direcao: d.dir > 0 ? "COMPRA" : d.dir < 0 ? "VENDA" : "NEUTRO",
      gatilho: d.triggered,
      plano: d.plan,
      ultimosCandles: lastCandles,
    },
    null,
    2,
  );
}
