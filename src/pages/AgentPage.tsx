import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmtCountdown, fmtHourBR, useCalendar, type NewsEvent } from "@/agent/calendar";
import {
  HELP,
  actionEmoji,
  askGemini,
  assetReport,
  contextFor,
  findKeyInText,
  mkMsg,
  newsAlert,
  newsList,
  parseIntent,
  summary,
  topList,
  type Msg,
} from "@/agent/brain";
import { analyzeAll, rankOpportunities, type Signal } from "@/agent/signals";
import { canListen, canSpeak, listen, speak, stopSpeaking } from "@/agent/voice";
import { Flag, MarketBadge, alpha, fmtChange, fmtPrice } from "@/markets/ui";
import { HEADLINE, MARKETS, type Market } from "@/markets/universe";
import type { useMarkets } from "@/markets/useMarkets";
import { ToolBar } from "@/site/SiteNav";
import { cn } from "@/utils/cn";

const LS = { chat: "fx.chat", auto: "fx.auto", int: "fx.int", voice: "fx.voice", news: "fx.newsAlerts", gk: "fx.gemKey", gm: "fx.gemModel" };
const QUICK = ["Resumo do mercado", "Melhores compras", "Melhores vendas", "Próximas notícias", "Bitcoin", "Dólar", "Índice", "S&P 500", "Ouro"];

function load<T>(k: string, d: T): T {
  try {
    const s = localStorage.getItem(k);
    return s ? (JSON.parse(s) as T) : d;
  } catch {
    return d;
  }
}
function save(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* noop */
  }
}

/** **negrito** + quebras de linha */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, li) => (
        <div key={li} className={cn(li > 0 && "mt-1")}>
          {line.split("**").map((part, pi) =>
            pi % 2 === 1 ? (
              <b key={pi} className="font-bold text-ink-100">
                {part}
              </b>
            ) : (
              <Fragment key={pi}>{part}</Fragment>
            ),
          )}
        </div>
      ))}
    </>
  );
}

const ACTION_STYLE: Record<string, string> = {
  COMPRA: "bg-up/15 text-up border-up/40",
  VENDA: "bg-down/15 text-down border-down/40",
  "PREPARAR COMPRA": "bg-gold/10 text-gold border-gold/30",
  "PREPARAR VENDA": "bg-gold/10 text-gold border-gold/30",
  "AGUARDAR NOTÍCIA": "bg-sky/10 text-sky border-sky/30",
  AGUARDAR: "bg-ink-700 text-ink-300 border-ink-500",
};

// ===========================================================================
export default function AgentPage({ mk, wantedRef }: { mk: ReturnType<typeof useMarkets>; wantedRef: React.MutableRefObject<string[]> }) {
  const { quotes } = mk;
  const cal = useCalendar();
  const [now, setNow] = useState(Date.now());
  const [msgs, setMsgs] = useState<Msg[]>(() => load<Msg[]>(LS.chat, []));
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState<boolean>(() => load(LS.auto, true));
  const [intervalMin, setIntervalMin] = useState<number>(() => load(LS.int, 3));
  const [voice, setVoice] = useState<boolean>(() => load(LS.voice, false));
  const [newsOn, setNewsOn] = useState<boolean>(() => load(LS.news, true));
  const [gemKey, setGemKey] = useState<string>(() => load(LS.gk, ""));
  const [gemModel, setGemModel] = useState<string>(() => load(LS.gm, "gemini-2.5-flash"));
  const [radarMk, setRadarMk] = useState<Market | "ALL">("ALL");
  const [showAI, setShowAI] = useState(false);
  const [listening, setListening] = useState(false);
  const [lastRead, setLastRead] = useState<number | null>(null);
  const stopListen = useRef<(() => void) | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const favs = useMemo(() => load<string[]>("md.favs", ["CR:BTCUSDT", "B3:WIN", "B3:WDO", "US:ES"]), []);

  useEffect(() => save(LS.chat, msgs.slice(-120)), [msgs]);
  useEffect(() => save(LS.auto, auto), [auto]);
  useEffect(() => save(LS.int, intervalMin), [intervalMin]);
  useEffect(() => save(LS.voice, voice), [voice]);
  useEffect(() => save(LS.news, newsOn), [newsOn]);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // leitura contínua do dashboard (recalcula a cada atualização de cotações)
  const analysis = useMemo(() => analyzeAll(quotes, cal.events), [quotes, cal.events]);
  const A = useRef(analysis);
  A.current = analysis;
  const { macro, sigs } = analysis;

  // a agente pede cotações reais dos ativos que importam
  useEffect(() => {
    const top = rankOpportunities(sigs, "all").slice(0, 20).map((s) => s.key);
    const head = (["B3", "US", "CR"] as Market[]).flatMap((m) => HEADLINE[m].map((t) => `${m}:${t}`));
    wantedRef.current = Array.from(new Set([...favs, ...head, ...top]));
  }, [sigs, favs, wantedRef]);

  const post = useCallback(
    (m: Msg) => {
      setMsgs((x) => [...x, m]);
      if (m.role === "agent" && voice && (m.kind === "noticia" || m.kind === "sinal" || m.kind === "resumo" || m.kind === "analise")) speak(m.text.split("\n").slice(0, m.kind === "resumo" ? 3 : 4).join("\n"));
    },
    [voice],
  );

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [msgs.length, busy]);

  // saudação + primeira leitura
  const greeted = useRef(false);
  useEffect(() => {
    if (greeted.current) return;
    greeted.current = true;
    const t = window.setTimeout(() => {
      const { macro: m, sigs: s } = A.current;
      post(mkMsg("agent", msgs.length ? "🔥 Voltei. Retomando a leitura do dashboard…" : HELP, "info", ["Resumo do mercado", "Melhores compras", "Próximas notícias"]));
      post(mkMsg("agent", summary(m, s, cal.events, favs), "resumo"));
      setLastRead(Date.now());
    }, 2500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // modo automático: leitura periódica
  useEffect(() => {
    if (!auto) return;
    const id = window.setInterval(() => {
      const { macro: m, sigs: s } = A.current;
      post(mkMsg("agent", summary(m, s, cal.events, favs), "resumo"));
      setLastRead(Date.now());
    }, intervalMin * 60_000);
    return () => window.clearInterval(id);
  }, [auto, intervalMin, post, cal.events, favs]);

  // modo automático: alerta quando um ativo da sua lista (ou com dado real) atinge 4/5
  const lastAction = useRef<Record<string, string>>({});
  const lastAlert = useRef<Record<string, number>>({});
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!auto) return;
      const { macro: m, sigs: s } = A.current;
      for (const sg of s) {
        const watch = favs.includes(sg.key) || sg.q.source === "real";
        if (!watch) continue;
        const prev = lastAction.current[sg.key];
        lastAction.current[sg.key] = sg.action;
        if (!prev || prev === sg.action) continue;
        if ((sg.action === "COMPRA" || sg.action === "VENDA") && Date.now() - (lastAlert.current[sg.key] ?? 0) > 10 * 60_000) {
          lastAlert.current[sg.key] = Date.now();
          post(mkMsg("agent", `🔔 **Novo sinal em ${sg.inst.t}!**\n${assetReport(sg, m)}`, "sinal", [`Analisar ${sg.inst.t}`, "Melhores compras", "Melhores vendas"]));
        }
      }
    }, 10_000);
    return () => window.clearInterval(id);
  }, [auto, favs, post]);

  // alertas de notícia (24h, nos dois modos)
  const alerted = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!newsOn) return;
    const check = () => {
      const t = Date.now();
      for (const ev of cal.events) {
        if (ev.impact !== "Alta" && ev.impact !== "Média") continue;
        const minutes = (ev.time - t) / 60000;
        if (minutes < -2 || minutes > 31) continue;
        const ths = ev.impact === "Alta" ? [30, 15, 5, 0] : [15, 0];
        const due = ths.filter((th) => minutes <= th && !alerted.current.has(`${ev.id}-${th}`));
        if (!due.length) continue;
        const th = Math.min(...due);
        ths.filter((x) => x >= th).forEach((x) => alerted.current.add(`${ev.id}-${x}`));
        post(mkMsg("agent", newsAlert(ev, minutes), "noticia", ["Próximas notícias", "Resumo do mercado"]));
      }
    };
    check();
    const id = window.setInterval(check, 15_000);
    return () => window.clearInterval(id);
  }, [cal.events, newsOn, post]);

  // ------------------------------------------------------------------------
  const respond = useCallback(
    async (text: string) => {
      const q = text.trim();
      if (!q) return;
      post(mkMsg("user", q));
      setInput("");
      const { macro: m, sigs: s } = A.current;
      const intent = parseIntent(q.replace(/^analisar\s+/i, ""));
      const reply = (t: string, kind: Msg["kind"], chips?: string[]) => window.setTimeout(() => post(mkMsg("agent", t, kind, chips)), 350);
      switch (intent.t) {
        case "asset": {
          const sg = s.find((x) => x.key === intent.key);
          if (!sg) return reply("Ainda estou carregando o histórico desse ativo. Tente em alguns segundos.", "info");
          return reply(assetReport(sg, m), "analise", ["Melhores compras", "Melhores vendas", "Próximas notícias"]);
        }
        case "summary":
          setLastRead(Date.now());
          return reply(summary(m, s, cal.events, favs), "resumo", ["Melhores compras", "Melhores vendas"]);
        case "top":
          return reply(topList(s, intent.side, intent.market), "analise", intent.side === "buy" ? ["Melhores vendas", "Resumo do mercado"] : ["Melhores compras", "Resumo do mercado"]);
        case "news":
          return reply(newsList(cal.events), "noticia", ["Resumo do mercado"]);
        case "auto":
          setAuto(intent.on);
          return reply(intent.on ? `🤖 **Modo automático ligado.** Leio o mercado a cada ${intervalMin} min e aviso sinais 4/5 da sua lista e notícias.` : "✋ **Modo manual.** Só respondo quando você pedir (alertas de notícia continuam ligados).", "info");
        case "help":
          return reply(HELP, "info", QUICK.slice(0, 5));
        default:
          if (gemKey) {
            setBusy(true);
            try {
              const txt = await askGemini({ key: gemKey, model: gemModel, question: q, context: contextFor(m, s, cal.events, findKeyInText(q)), history: msgs });
              post(mkMsg("agent", txt, "analise"));
            } catch (e) {
              post(mkMsg("agent", `Não consegui falar com a IA avançada (${(e as Error).message}). Respondo pelo motor local: peça "resumo", um ativo ou "notícias".`, "erro"));
            } finally {
              setBusy(false);
            }
            return;
          }
          return reply(
            `Não entendi totalmente. Posso analisar qualquer ativo (ex.: **PETR4**, **dólar**, **bitcoin**, **NVDA**), dar o **resumo**, os **rankings de compra/venda** ou a **agenda de notícias**. Para conversa livre, conecte a **IA avançada** (Gemini, grátis) no botão acima.`,
            "info",
            QUICK.slice(0, 6),
          );
      }
    },
    [post, cal.events, favs, gemKey, gemModel, intervalMin, msgs],
  );

  const toggleMic = () => {
    if (listening) {
      stopListen.current?.();
      setListening(false);
      return;
    }
    const stop = listen(
      (t) => respond(t),
      () => setListening(false),
    );
    if (stop) {
      stopListen.current = stop;
      setListening(true);
    }
  };

  // ------------------------------------------------------------------------
  const upcoming = cal.events.filter((e) => e.time > now - 20 * 60000 && e.impact !== "Baixa").slice(0, 14);
  const hot = upcoming.find((e) => e.impact === "Alta" && e.time - now < 30 * 60000 && e.time - now > -5 * 60000);
  const radar = rankOpportunities(sigs, "all", radarMk === "ALL" ? undefined : radarMk).slice(0, 16);
  const regimeCol = macro.regime === "RISK-ON" ? "text-up border-up/40 bg-up/10" : macro.regime === "RISK-OFF" ? "text-down border-down/40 bg-down/10" : "text-ink-200 border-ink-500 bg-ink-800";

  return (
    <div className="flex min-h-full flex-col bg-ink-950 text-ink-100 lg:h-dvh">
      <ToolBar route="agente" />
      {/* CABEÇALHO DA AGENTE */}
      <header className="border-b border-ink-600 bg-ink-900/95">
        <div className="mx-auto flex max-w-[1720px] flex-wrap items-center gap-3 px-3 py-2">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <img src="./icons/fenix-96.png" alt="Fênix" className="h-10 w-10 rounded-full border border-[#f7931a]/60 object-cover" />
              <span className={cn("absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-ink-900", auto ? "animate-pulse bg-up" : "bg-gold")} />
            </div>
            <div className="leading-tight">
              <div className="text-[15px] font-extrabold tracking-wide">
                Fênix <span className="text-[#f7931a]">· Agente Trader IA</span>
              </div>
              <div className="text-[10.5px] text-ink-300">
                Lendo {sigs.length} ativos (B3 · EUA · Bitcoin) + agenda 24h · {lastRead ? `última leitura ${new Date(lastRead).toLocaleTimeString("pt-BR")}` : "iniciando…"}
              </div>
            </div>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <div className="flex rounded-md border border-ink-600 bg-ink-950 p-0.5">
              <button onClick={() => setAuto(true)} className={cn("rounded px-2.5 py-1 text-[11.5px] font-bold", auto ? "bg-up/15 text-up" : "text-ink-400")}>
                Automático
              </button>
              <button onClick={() => setAuto(false)} className={cn("rounded px-2.5 py-1 text-[11.5px] font-bold", !auto ? "bg-gold/15 text-gold" : "text-ink-400")}>
                Manual
              </button>
            </div>
            {auto && (
              <select value={intervalMin} onChange={(e) => setIntervalMin(Number(e.target.value))} className="rounded-md border border-ink-600 bg-ink-900 px-1.5 py-1 text-[11.5px] text-ink-100" title="Intervalo da leitura automática">
                {[1, 3, 5, 15].map((n) => (
                  <option key={n} value={n}>
                    a cada {n} min
                  </option>
                ))}
              </select>
            )}
            {!auto && (
              <button className="btn !py-1 text-[11.5px]" onClick={() => respond("resumo")}>
                Ler mercado agora
              </button>
            )}
            {canSpeak() && (
              <button
                onClick={() => {
                  if (voice) stopSpeaking();
                  setVoice((v) => !v);
                }}
                className={cn("btn !py-1 text-[11.5px]", voice && "border-[#f7931a]/50 text-[#f7931a]")}
                title="A Fênix fala os alertas em voz alta"
              >
                {voice ? "🔊 Voz ligada" : "🔈 Voz"}
              </button>
            )}
            <button onClick={() => setNewsOn((v) => !v)} className={cn("btn !py-1 text-[11.5px]", newsOn && "border-sky/50 text-sky")} title="Avisos 30/15/5 min antes das notícias">
              {newsOn ? "🔔 Alertas de notícia" : "🔕 Alertas"}
            </button>
            <button onClick={() => setShowAI(true)} className={cn("btn !py-1 text-[11.5px]", gemKey && "border-violet/50 text-violet")}>
              {gemKey ? "✨ IA avançada ligada" : "✨ IA avançada"}
            </button>
            <button onClick={() => setMsgs([])} className="btn !py-1 text-[11.5px]" title="Limpar conversa">
              Limpar
            </button>
          </div>
        </div>
        {/* faixa macro */}
        <div className="mx-auto flex max-w-[1720px] flex-wrap items-center gap-2 px-3 pb-2 text-[11px]">
          <span className={cn("chip border !text-[10.5px]", regimeCol)}>{macro.regime}</span>
          {macro.drivers.slice(0, 4).map((d) => (
            <span key={d} className="rounded border border-ink-600 bg-ink-850 px-1.5 py-0.5 text-ink-300">
              {d}
            </span>
          ))}
          <span className="num ml-auto text-ink-400">
            DXY {macro.dxy >= 0 ? "+" : ""}
            {macro.dxy.toFixed(2)}% · US10Y {macro.us10y >= 0 ? "+" : ""}
            {macro.us10y.toFixed(1)}bps · VIX {macro.vixLevel.toFixed(1)} · S&P {macro.spx >= 0 ? "+" : ""}
            {macro.spx.toFixed(2)}% · BTC {macro.btc >= 0 ? "+" : ""}
            {macro.btc.toFixed(2)}%
          </span>
        </div>
      </header>

      {hot && (
        <div className="animate-pulse border-b border-down/40 bg-down/15 px-3 py-1.5 text-center text-[12.5px] font-bold text-down">
          ⚠ {hot.title} ({hot.country}) {fmtCountdown(hot.time - now)} — evite novas entradas e proteja posições
        </div>
      )}

      <main className="mx-auto grid w-full max-w-[1720px] min-h-0 flex-1 grid-cols-1 gap-2.5 p-2.5 lg:grid-cols-[1fr_400px]">
        {/* CHAT */}
        <section className="panel flex h-[72dvh] min-h-0 flex-col lg:h-auto">
          <div ref={scroller} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
            {msgs.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-sky/20 px-3 py-2 text-[13px] text-ink-100">{m.text}</div>
                </div>
              ) : (
                <div key={m.id} className="flex gap-2">
                  <img src="./icons/fenix-96.png" alt="" className="mt-0.5 h-7 w-7 shrink-0 rounded-full border border-[#f7931a]/50" />
                  <div className="min-w-0 max-w-[92%]">
                    <div
                      className={cn(
                        "rounded-2xl rounded-tl-sm border px-3 py-2 text-[12.8px] leading-relaxed text-ink-200",
                        m.kind === "noticia" ? "border-sky/40 bg-sky/[0.07]" : m.kind === "sinal" ? "border-[#f7931a]/50 bg-[#f7931a]/[0.07]" : m.kind === "erro" ? "border-down/40 bg-down/[0.07]" : m.kind === "resumo" ? "border-violet/30 bg-violet/[0.05]" : "border-ink-600 bg-ink-850",
                      )}
                    >
                      <RichText text={m.text} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <span className="text-[9.5px] text-ink-500">{new Date(m.time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                      {m.chips?.map((c) => (
                        <button key={c} onClick={() => respond(c)} className="rounded-full border border-ink-600 px-2 py-0.5 text-[10.5px] text-ink-300 hover:border-[#f7931a]/60 hover:text-[#f7931a]">
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ),
            )}
            {busy && (
              <div className="flex items-center gap-2 text-[12px] text-ink-400">
                <img src="./icons/fenix-96.png" alt="" className="h-6 w-6 animate-pulse rounded-full" /> Fênix está pensando…
              </div>
            )}
          </div>
          <div className="border-t border-ink-600 p-2">
            <div className="mb-1.5 flex gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none]">
              {QUICK.map((c) => (
                <button key={c} onClick={() => respond(c)} className="shrink-0 rounded-full border border-ink-600 bg-ink-850 px-2.5 py-1 text-[11px] text-ink-200 hover:border-[#f7931a]/60 hover:text-[#f7931a]">
                  {c}
                </button>
              ))}
            </div>
            <form
              className="flex gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                respond(input);
              }}
            >
              {canListen() && (
                <button type="button" onClick={toggleMic} className={cn("btn !px-3", listening && "animate-pulse border-down/60 text-down")} title="Falar com a Fênix">
                  {listening ? "● Ouvindo" : "🎤"}
                </button>
              )}
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder='Pergunte à Fênix: "compro PETR4?", "dólar", "melhores vendas na B3", "notícias"…'
                className="min-w-0 flex-1 rounded-md border border-ink-500 bg-ink-950 px-3 py-2 text-[13px] outline-none focus:border-[#f7931a]"
              />
              <button type="submit" className="rounded-md bg-[#f7931a] px-4 text-[13px] font-bold text-ink-950 hover:brightness-110" disabled={busy}>
                Enviar
              </button>
            </form>
          </div>
        </section>

        {/* COLUNA DIREITA */}
        <aside className="flex min-h-0 flex-col gap-2.5 lg:overflow-y-auto">
          <NewsCard events={upcoming} now={now} status={cal.status} />
          <section className="panel p-2.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="panel-title">Radar de confluência</span>
              <div className="flex gap-0.5">
                {(["ALL", "B3", "US", "CR"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setRadarMk(m)}
                    className={cn("rounded px-1.5 py-0.5 text-[10px] font-bold", radarMk === m ? "bg-ink-700 text-ink-100" : "text-ink-400")}
                    style={radarMk === m && m !== "ALL" ? { color: MARKETS[m].accent } : undefined}
                  >
                    {m === "ALL" ? "Todos" : m === "US" ? "EUA" : m === "CR" ? "BTC" : "B3"}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col">
              {radar.map((s) => (
                <RadarRow key={s.key} s={s} onClick={() => respond(`analisar ${s.inst.t}`)} />
              ))}
            </div>
            <p className="mt-2 text-[10px] text-ink-500">Clique em um ativo para a Fênix analisar no chat. Ordenado por sinais 4/5 e confluência.</p>
          </section>
        </aside>
      </main>

      {showAI && (
        <AIModal
          onClose={() => setShowAI(false)}
          gemKey={gemKey}
          gemModel={gemModel}
          onSave={(k, m) => {
            setGemKey(k);
            setGemModel(m);
            save(LS.gk, k);
            save(LS.gm, m);
            setShowAI(false);
            post(mkMsg("agent", k ? "✨ **IA avançada conectada.** Agora posso conversar livremente usando os dados do dashboard." : "IA avançada desconectada. Sigo com o motor local.", "info"));
          }}
        />
      )}
    </div>
  );
}

// ===========================================================================
function RadarRow({ s, onClick }: { s: Signal; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2 rounded px-1.5 py-1.5 text-left hover:bg-ink-750">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] font-extrabold">{s.inst.t}</span>
          <MarketBadge m={s.inst.m} inst={s.inst} />
        </div>
        <div className="num truncate text-[10px] text-ink-400">
          {fmtPrice(s.inst, s.q.price)} · <span className={s.chg >= 0 ? "text-up" : "text-down"}>{fmtChange(s.inst, s.q)}</span>
          {s.q.source === "real" && <span className="ml-1 text-up">· real</span>}
        </div>
      </div>
      <div className="flex flex-col items-end gap-0.5">
        <span className={cn("rounded border px-1.5 py-[1px] text-[9.5px] font-bold whitespace-nowrap", ACTION_STYLE[s.action])}>
          {actionEmoji(s.action)} {s.action}
        </span>
        <div className="flex items-center gap-1">
          <div className="h-1 w-14 overflow-hidden rounded-full bg-ink-700">
            <div className={cn("h-full", s.dir > 0 ? "bg-up" : "bg-down")} style={{ width: `${s.conf}%` }} />
          </div>
          <span className="num text-[9.5px] text-ink-400">{s.passed}/5</span>
        </div>
      </div>
    </button>
  );
}

function NewsCard({ events, now, status }: { events: NewsEvent[]; now: number; status: string }) {
  return (
    <section className="panel p-2.5">
      <div className="mb-2 flex items-center justify-between">
        <span className="panel-title">Notícias · próximas 24h</span>
        <span className={cn("chip", status === "live" ? "bg-up/15 text-up" : "bg-ink-700 text-ink-300")} title={status === "live" ? "Calendário real ForexFactory + agenda Brasil" : "Agenda recorrente (feed real indisponível neste host)"}>
          {status === "live" ? "calendário real" : status === "loading" ? "carregando" : "agenda recorrente"}
        </span>
      </div>
      <div className="flex max-h-[300px] flex-col gap-1 overflow-y-auto pr-0.5">
        {events.length === 0 && <div className="py-4 text-center text-[11.5px] text-ink-400">Sem eventos relevantes nas próximas horas.</div>}
        {events.map((e) => {
          const ms = e.time - now;
          const near = ms > -5 * 60000 && ms < 30 * 60000;
          const past = ms < 0;
          return (
            <div
              key={e.id}
              className={cn("flex items-start gap-2 rounded border px-2 py-1.5", near && e.impact === "Alta" ? "animate-pulse border-down/60 bg-down/10" : near ? "border-gold/50 bg-gold/5" : "border-ink-600 bg-ink-850/60", past && !near && "opacity-50")}
            >
              <span className={cn("mt-1 h-2 w-2 shrink-0 rounded-full", e.impact === "Alta" ? "bg-down" : e.impact === "Média" ? "bg-gold" : "bg-ink-400")} />
              <div className="min-w-0 flex-1">
                <div className="text-[11.5px] leading-snug font-semibold text-ink-100">{e.title}</div>
                <div className="num text-[10px] text-ink-400">
                  {fmtHourBR(e.time)} · {e.country} · impacto {e.impact.toLowerCase()}
                  {e.forecast ? ` · proj. ${e.forecast}` : ""}
                  {e.previous ? ` · ant. ${e.previous}` : ""}
                  {e.estimated ? " · estimada" : ""}
                </div>
                <div className="mt-0.5 flex gap-0.5">
                  {e.markets.map((m) => (
                    <Flag key={m} m={m} className="h-2.5 w-3.5" />
                  ))}
                </div>
              </div>
              <span className={cn("num shrink-0 text-[10.5px] font-bold", near ? "text-down" : "text-ink-300")}>{fmtCountdown(ms)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function AIModal({ onClose, gemKey, gemModel, onSave }: { onClose: () => void; gemKey: string; gemModel: string; onSave: (k: string, m: string) => void }) {
  const [k, setK] = useState(gemKey);
  const [m, setM] = useState(gemModel);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={onClose}>
      <div className="panel w-full max-w-[520px] p-4" onClick={(e) => e.stopPropagation()}>
        <div className="text-[15px] font-extrabold">✨ IA avançada (opcional e grátis)</div>
        <p className="mt-1.5 text-[12px] leading-snug text-ink-300">
          A Fênix já funciona sem chave, com o motor local. Para conversa livre (perguntas abertas), conecte uma chave gratuita do <b className="text-ink-100">Google Gemini</b>: acesse{" "}
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="text-sky underline">
            aistudio.google.com/apikey
          </a>
          , clique em “Create API key” e cole abaixo. A chave fica só no seu navegador; o contexto do dashboard é enviado ao Google a cada pergunta livre.
        </p>
        <label className="mt-3 block text-[11px] text-ink-300">Chave Gemini</label>
        <input value={k} onChange={(e) => setK(e.target.value)} placeholder="AIza…" className="num mt-1 w-full rounded-md border border-ink-500 bg-ink-950 px-2.5 py-1.5 text-[12px] outline-none focus:border-violet" />
        <label className="mt-2 block text-[11px] text-ink-300">Modelo</label>
        <input value={m} onChange={(e) => setM(e.target.value)} className="num mt-1 w-full rounded-md border border-ink-500 bg-ink-950 px-2.5 py-1.5 text-[12px] outline-none focus:border-violet" />
        <div className="mt-3 flex justify-end gap-2">
          {gemKey && (
            <button className="btn" onClick={() => onSave("", m)}>
              Desconectar
            </button>
          )}
          <button className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={() => onSave(k.trim(), m.trim() || "gemini-2.5-flash")}>
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}

export { alpha };
