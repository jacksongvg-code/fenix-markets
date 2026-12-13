import { fmtChange, fmtPrice } from "@/markets/ui";
import { BY_KEY, MARKETS, UNIVERSE, keyOf, type Market } from "@/markets/universe";
import { fmtCountdown, fmtHourBR, type NewsEvent } from "./calendar";
import { rankOpportunities, type MacroCtx, type Signal } from "./signals";

export interface Msg {
  id: string;
  role: "agent" | "user";
  text: string;
  time: number;
  kind?: "resumo" | "sinal" | "noticia" | "analise" | "info" | "erro";
  chips?: string[];
}

let seq = 0;
export const mkMsg = (role: Msg["role"], text: string, kind?: Msg["kind"], chips?: string[]): Msg => ({ id: `${Date.now()}-${++seq}`, role, text, time: Date.now(), kind, chips });

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const mk = (m: Market) => (m === "B3" ? "B3" : m === "US" ? "EUA" : "Bitcoin");
const f2 = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2).replace(".", ",")}`;

export function actionEmoji(a: Signal["action"]) {
  return a === "COMPRA" ? "🟢" : a === "VENDA" ? "🔴" : a.startsWith("PREPARAR") ? "🟡" : a === "AGUARDAR NOTÍCIA" ? "⏰" : "⚪";
}

// ---------------------------------------------------------------------------
export function macroLine(m: MacroCtx) {
  const tone =
    m.regime === "RISK-ON"
      ? pick(["Cenário global de apetite a risco", "Ambiente risk-on lá fora", "O mundo está comprando risco"])
      : m.regime === "RISK-OFF"
        ? pick(["Cenário global de aversão a risco", "Ambiente risk-off lá fora", "O mundo está se protegendo"])
        : pick(["Macro global sem direção clara", "Cenário lá fora está neutro", "Causa macro indefinida no momento"]);
  return `${tone}: DXY ${f2(m.dxy)}% · US10Y ${f2(m.us10y)} bps · VIX ${m.vixLevel.toFixed(1).replace(".", ",")} (${f2(m.vix)}%) · S&P ${f2(m.spx)}% · Ibov ${f2(m.ibov)}% · BTC ${f2(m.btc)}%.`;
}

function flowHint(m: MacroCtx) {
  if (m.regime === "RISK-OFF") return "Fluxo natural do gringo: **vender bolsa e comprar dólar**. Nos EUA, prioridade para defesa (VIX, Treasuries, ouro).";
  if (m.regime === "RISK-ON") return "Fluxo natural do gringo: **comprar bolsa e vender dólar**. Ambiente favorável a ações, tech e Bitcoin.";
  return "Sem causa forte, o mercado tende a **girar em range**: operar só nas extremidades (barato/caro) e com stop curto.";
}

// ---------------------------------------------------------------------------
export function assetReport(s: Signal, m: MacroCtx): string {
  const i = s.inst;
  const where = i.m === "CR" ? (i.venue === "CRIPTO" ? "cripto 24h" : i.venue === "US" ? "listado nos EUA" : "listado na B3") : MARKETS[i.m].name;
  const head = `**${i.t}** · ${i.n} (${where}) — ${fmtPrice(i, s.q.price)} (${fmtChange(i, s.q)})${s.q.source === "real" ? " · dado REAL" : " · simulado"}`;
  const causa = `**Causa:** ${s.checks[0].why}.`;
  const efeito = `**Efeito:** ${s.checks
    .slice(1)
    .map((c) => c.why)
    .join("; ")}.`;
  const list = s.checks.map((c) => `${c.ok ? "✅" : "❌"} ${c.label}`).join("  ");
  let verdict: string;
  if (s.action === "COMPRA" || s.action === "VENDA") {
    const p = s.plan!;
    verdict = `${actionEmoji(s.action)} **${s.action}** com ${s.passed}/5 de confluência (${s.conf}%). Entrada ~${fmtPrice(i, p.entry)} · stop ${fmtPrice(i, p.stop)} · alvo 1 ${fmtPrice(i, p.t1)} · alvo 2 ${fmtPrice(i, p.t2)} (R:R 1:${p.rr}). ${pick([
      "Respeite o stop: se a causa macro virar, saia antes.",
      "Gerencie: parcial no alvo 1 e stop no zero a zero.",
      "Tamanho de posição pequeno, a regra é sobreviver.",
    ])}`;
  } else if (s.action === "AGUARDAR NOTÍCIA") {
    verdict = `⏰ **AGUARDAR NOTÍCIA**: o setup ${s.dir > 0 ? "comprador" : "vendedor"} existe (${s.passed}/5), mas **${s.news!.ev.title}** sai ${fmtCountdown(s.news!.ev.time - Date.now())}. Não abra posição antes do número. Depois, reavalie com o mercado já precificado.`;
  } else if (s.action.startsWith("PREPARAR")) {
    const miss = s.checks.filter((c) => !c.ok).map((c) => c.label.toLowerCase());
    verdict = `🟡 **${s.action}**: 3/5 condições. Falta ${miss.join(" e ")}. ${s.dir > 0 ? "Espere o preço vir para a região barata/preço justo" : "Espere o preço esticar para a região cara/preço justo"} com fluxo confirmando.`;
  } else {
    verdict = `⚪ **AGUARDAR** melhor oportunidade (${s.passed}/5). ${s.dir === 0 ? "Sem causa e sem tendência: não há trade aqui." : "A leitura ainda não converge — paciência é posição."}`;
  }
  const inval = s.plan && (s.action === "COMPRA" || s.action === "VENDA") ? `\n**Invalidação:** ${s.dir > 0 ? "perda" : "rompimento"} de ${fmtPrice(i, s.plan.stop)} ou virada do macro (${m.regime}).` : "";
  return `${head}\n${causa}\n${efeito}\n${list}\n${verdict}${inval}`;
}

export function summary(m: MacroCtx, sigs: Signal[], events: NewsEvent[], focus: string[]): string {
  const buys = rankOpportunities(sigs, "buy").filter((s) => s.action === "COMPRA").slice(0, 3);
  const sells = rankOpportunities(sigs, "sell").filter((s) => s.action === "VENDA").slice(0, 3);
  const nextHigh = events.find((e) => e.impact === "Alta" && e.time > Date.now());
  const lines = [
    `${pick(["📡 Leitura do dashboard", "📡 Varredura completa", "📡 Atualização do mercado"])} — ${sigs.length} ativos analisados.`,
    macroLine(m),
    flowHint(m),
  ];
  const by = (mm: Market) => sigs.filter((s) => s.inst.m === mm);
  const pulse = (["B3", "US", "CR"] as Market[])
    .map((mm) => {
      const l = by(mm);
      const up = l.filter((s) => s.chg > 0).length;
      return `${mk(mm)} ${Math.round((up / Math.max(1, l.length)) * 100)}% em alta`;
    })
    .join(" · ");
  lines.push(`**Amplitude:** ${pulse}.`);
  const tag = (s: Signal) => `${s.inst.t} (${mk(s.inst.m)}, ${s.conf}%${s.q.source === "real" ? ", real" : ", sim"})`;
  if (buys.length) lines.push(`🟢 **Melhores compras:** ${buys.map(tag).join(", ")}.`);
  if (sells.length) lines.push(`🔴 **Melhores vendas:** ${sells.map(tag).join(", ")}.`);
  if (!buys.length && !sells.length) lines.push("⚪ Nenhum ativo com 4/5 agora. **Aguardar** é a melhor decisão.");
  const fs = focus.map((k) => sigs.find((s) => s.key === k)).filter(Boolean) as Signal[];
  if (fs.length) lines.push(`⭐ **Sua lista:** ${fs.map((s) => `${s.inst.t} ${actionEmoji(s.action)} ${s.action.toLowerCase()}`).join(" · ")}.`);
  if (nextHigh) lines.push(`⏰ Próxima notícia de alto impacto: **${nextHigh.title}** (${nextHigh.country}) ${fmtCountdown(nextHigh.time - Date.now())} — ${fmtHourBR(nextHigh.time)}.`);
  return lines.join("\n");
}

export function topList(sigs: Signal[], side: "buy" | "sell", market?: Market) {
  const l = rankOpportunities(sigs, side, market).slice(0, 6);
  if (!l.length) return `Nenhum ativo com viés ${side === "buy" ? "comprador" : "vendedor"}${market ? ` em ${mk(market)}` : ""} agora. Aguardar.`;
  const title = `${side === "buy" ? "🟢 Ranking de COMPRA" : "🔴 Ranking de VENDA"}${market ? ` · ${mk(market)}` : " · todos os mercados"}`;
  return [
    title,
    ...l.map((s, n) => `${n + 1}. **${s.inst.t}** (${mk(s.inst.m)}) ${fmtPrice(s.inst, s.q.price)} ${fmtChange(s.inst, s.q)} — ${actionEmoji(s.action)} ${s.action} · ${s.passed}/5${s.q.source === "real" ? " · real" : " · sim"}`),
    "Dica: peça a análise do ativo para ver entrada, stop e alvo.",
  ].join("\n");
}

export function newsList(events: NewsEvent[]) {
  const now = Date.now();
  const up = events.filter((e) => e.time > now - 15 * 60000 && e.impact !== "Baixa").slice(0, 8);
  if (!up.length) return "Sem notícias relevantes nas próximas horas. Mercado guiado por fluxo técnico.";
  return ["🗓️ **Agenda das próximas horas** (horário de Brasília):", ...up.map((e) => `${e.impact === "Alta" ? "🔴" : "🟠"} ${fmtHourBR(e.time)} · **${e.title}** (${e.country}) ${fmtCountdown(e.time - now)}${e.forecast ? ` · proj. ${e.forecast}` : ""}${e.previous ? ` · ant. ${e.previous}` : ""}${e.estimated ? " · data estimada" : ""}`)].join("\n");
}

export function newsAlert(e: NewsEvent, minutes: number) {
  const affected = e.markets.map(mk).join(", ");
  if (minutes <= 0)
    return `🚨 **Saiu agora: ${e.title}** (${e.country}).${e.forecast ? ` Projeção ${e.forecast}` : ""}${e.previous ? `, anterior ${e.previous}` : ""}. Espere 1 a 3 minutos de volatilidade antes de agir em ${affected}. Vou reler o mercado em seguida.`;
  return `⏰ **Atenção: ${e.title}** (${e.country}, impacto ${e.impact.toLowerCase()}) em **${Math.round(minutes)} min** — ${fmtHourBR(e.time)}. Afeta ${affected}. ${minutes <= 5 ? "Não abra posição agora; ajuste stops de quem já está posicionado." : minutes <= 15 ? "Evite novas entradas e reduza a mão." : "Planeje: defina se vai zerar ou proteger antes do número."}`;
}

export const HELP = `Eu sou a **Fênix**, sua agente trader. Leio o dashboard inteiro (B3, EUA e Bitcoin) o tempo todo pela lógica **Causa → Efeito** e o checklist 4 de 5.
Você pode me pedir:
• **PETR4**, **dólar**, **índice**, **bitcoin**, **ouro**, **nasdaq**: análise completa com compra/venda/aguardar
• **resumo**: leitura geral do mercado
• **melhores compras** / **melhores vendas** (ex.: "vendas na B3", "compras em bitcoin")
• **notícias**: agenda das próximas horas
• **modo automático** / **modo manual**`;

// ---------------------------------------------------------------------------
const ALIAS: Record<string, string> = {
  dolar: "B3:WDO",
  "mini dolar": "B3:WDO",
  wdo: "B3:WDO",
  indice: "B3:WIN",
  "mini indice": "B3:WIN",
  win: "B3:WIN",
  ibovespa: "B3:IBOV",
  ibov: "B3:IBOV",
  bitcoin: "CR:BTCUSDT",
  btc: "CR:BTCUSDT",
  cripto: "CR:BTCUSDT",
  ouro: "US:GC",
  gold: "US:GC",
  petroleo: "US:CL",
  "s&p": "US:SPX",
  sp500: "US:SPX",
  "s&p500": "US:SPX",
  nasdaq: "US:NDX",
  dow: "US:DJI",
  vix: "US:VIX",
  treasury: "US:US10Y",
  treasuries: "US:US10Y",
  juros: "B3:DI1F27",
  di: "B3:DI1F27",
  ethereum: "CR:ETHBTC",
  petrobras: "B3:PETR4",
  vale: "B3:VALE3",
  itau: "B3:ITUB4",
  nvidia: "US:NVDA",
  apple: "US:AAPL",
  tesla: "US:TSLA",
  microsoft: "US:MSFT",
  amazon: "US:AMZN",
};

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export type Intent =
  | { t: "asset"; key: string }
  | { t: "summary" }
  | { t: "top"; side: "buy" | "sell"; market?: Market }
  | { t: "news" }
  | { t: "auto"; on: boolean }
  | { t: "help" }
  | { t: "unknown" };

export function parseIntent(raw: string): Intent {
  const s = norm(raw).trim();
  if (!s) return { t: "unknown" };
  if (/^(ajuda|help|comandos|\?)/.test(s)) return { t: "help" };
  if (/modo auto|automatic|ligar auto|auto on/.test(s)) return { t: "auto", on: true };
  if (/modo manual|desligar auto|manual/.test(s)) return { t: "auto", on: false };
  if (/noticia|agenda|calendario|horario de noticia|payroll|cpi|fomc|copom/.test(s)) return { t: "news" };
  const market: Market | undefined = /\bb3\b|brasil|bovespa/.test(s) ? "B3" : /\beua\b|americ|wall|nyse|nasdaq/.test(s) && /(compra|venda|vender|comprar)/.test(s) ? "US" : /bitcoin|cripto|\bbtc\b/.test(s) && /(compra|venda|vender|comprar)/.test(s) ? "CR" : undefined;
  if (/(melhores|ranking|top|oportunidades?).*(compra|comprar)|^compras?\b|onde comprar|o que comprar/.test(s)) return { t: "top", side: "buy", market };
  if (/(melhores|ranking|top).*(venda|vender)|^vendas?\b|onde vender|o que vender|short/.test(s)) return { t: "top", side: "sell", market };
  // ticker exato (prioriza tokens em maiúsculas digitados)
  const tokens = raw.toUpperCase().match(/[A-Z0-9.!&-]{2,14}/g) ?? [];
  for (const tk of tokens) {
    const hits = UNIVERSE.filter((i) => i.t === tk);
    if (hits.length) {
      const pref = hits.find((h) => h.m === "B3") ?? hits.find((h) => h.m === "US") ?? hits[0];
      // "BTC" sozinho = bitcoin à vista (não o ETF da Grayscale)
      if (tk === "BTC") return { t: "asset", key: "CR:BTCUSDT" };
      return { t: "asset", key: keyOf(pref) };
    }
  }
  for (const [a, k] of Object.entries(ALIAS).sort((x, y) => y[0].length - x[0].length)) if (new RegExp(`(^|\\W)${a.replace(/[.*+?^${}()|[\]\\&]/g, "\\$&")}(\\W|$)`).test(s)) return { t: "asset", key: k };
  if (/resumo|mercado|cenario|macro|leitura|como esta|panorama|geral/.test(s)) return { t: "summary" };
  if (/compra|comprar/.test(s)) return { t: "top", side: "buy", market };
  if (/venda|vender/.test(s)) return { t: "top", side: "sell", market };
  return { t: "unknown" };
}

// ---------------------------------------------------------------------------
// IA avançada opcional (Gemini, chave grátis do Google AI Studio)
export async function askGemini(opts: { key: string; model: string; question: string; context: unknown; history: Msg[] }): Promise<string> {
  const system = `Você é a Fênix, agente trader institucional do app Fênix Markets, especialista na metodologia de Léo Molini (Macrotrading: Causa macro → Efeito no gráfico; Wyckoff, Volume Profile, Delta, IFR, GEX; checklist 4 de 5).
Responda SEMPRE em português do Brasil, direto, técnico e curto (máx. 12 linhas), como em um chat de mesa de operações.
Baseie-se ESTRITAMENTE no JSON de contexto do dashboard (dados ao vivo; campos "fonte" indicam real ou simulado). Nunca invente preços.
Sempre termine com um veredito claro: COMPRA, VENDA ou AGUARDAR, com invalidação, e avise se houver notícia de alto impacto próxima. Lembre que não é recomendação de investimento quando for pertinente.`;
  const contents = [
    ...opts.history.slice(-8).map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.text.slice(0, 1500) }] })),
    { role: "user", parts: [{ text: `CONTEXTO DO DASHBOARD (JSON):\n${JSON.stringify(opts.context)}\n\nPERGUNTA: ${opts.question}` }] },
  ];
  const models = Array.from(new Set([opts.model, "gemini-2.5-flash", "gemini-2.0-flash"].filter(Boolean)));
  let lastErr = "";
  for (const model of models) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(opts.key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.4, maxOutputTokens: 700 } }),
    });
    const j = (await r.json().catch(() => null)) as { candidates?: { content?: { parts?: { text?: string }[] } }[]; error?: { message?: string } } | null;
    if (r.ok) {
      const txt = j?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
      if (txt) return txt;
      lastErr = "resposta vazia";
    } else {
      lastErr = j?.error?.message ?? `HTTP ${r.status}`;
      if (r.status !== 404) break;
    }
  }
  throw new Error(lastErr);
}

export function contextFor(m: MacroCtx, sigs: Signal[], events: NewsEvent[], focusKey?: string) {
  const brief = (s: Signal) => ({
    ativo: s.inst.t,
    mercado: mk(s.inst.m),
    nome: s.inst.n,
    preco: Number(s.q.price.toPrecision(7)),
    variacao: fmtChange(s.inst, s.q),
    fonte: s.q.source === "real" ? `real (${s.q.realSrc})` : "simulado",
    acao: s.action,
    confluencia: `${s.passed}/5`,
    checklist: Object.fromEntries(s.checks.map((c) => [c.label, `${c.ok ? "OK" : "não"} — ${c.why}`])),
    plano: s.plan ? { entrada: s.plan.entry, stop: s.plan.stop, alvo1: s.plan.t1, alvo2: s.plan.t2 } : null,
    extra: s.q.extra,
  });
  const focus = focusKey ? sigs.find((s) => s.key === focusKey) : undefined;
  return {
    horario: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
    macro: { regime: m.regime, drivers: m.drivers, dxy: m.dxy, us10y_bps: m.us10y, vix: m.vixLevel, spx: m.spx, ibov: m.ibov, wdo: m.wdo, btc: m.btc },
    ativo_em_foco: focus ? brief(focus) : null,
    melhores_compras: rankOpportunities(sigs, "buy").slice(0, 5).map(brief),
    melhores_vendas: rankOpportunities(sigs, "sell").slice(0, 5).map(brief),
    noticias: events.filter((e) => e.time > Date.now() - 30 * 60000).slice(0, 8).map((e) => ({ hora: fmtHourBR(e.time), evento: e.title, pais: e.country, impacto: e.impact, projecao: e.forecast, anterior: e.previous })),
  };
}

export function findKeyInText(raw: string): string | undefined {
  const it = parseIntent(raw);
  return it.t === "asset" ? it.key : undefined;
}

export { BY_KEY };
