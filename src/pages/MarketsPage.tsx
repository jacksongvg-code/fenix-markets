import { useEffect, useMemo, useState } from "react";
import { LineChart } from "@/molini/charts";
import { session, type Quote, type Quotes } from "@/markets/engine";
import {
  Flag,
  MarketBadge,
  SourceDot,
  Spark,
  alpha,
  change,
  fmtChange,
  fmtPrice,
  fmtVol,
  upColor,
} from "@/markets/ui";
import { BY_KEY, HEADLINE, MARKETS, UNIVERSE, countBy, findPair, keyOf, type Category, type Instrument, type Market } from "@/markets/universe";
import type { RealStatus, useMarkets } from "@/markets/useMarkets";
import { ToolBar } from "@/site/SiteNav";
import { cn } from "@/utils/cn";

type Tab = Market | "LISTA";
type SortKey = "chg" | "ticker" | "price" | "vol";
const DESK_ASSETS = new Set(["B3:WIN", "B3:WDO", "US:ES", "US:SPX", "CR:BTCUSDT"]);
const DEFAULT_CATS: Record<Market, Category> = { B3: "acoes", US: "acoes", CR: "spot" };
const ALL_MARKETS: Market[] = ["B3", "US", "CR"];

function useLocal<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem(key);
      return s ? (JSON.parse(s) as T) : init;
    } catch {
      return init;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {
      /* noop */
    }
  }, [key, v]);
  return [v, setV] as const;
}

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

// ===========================================================================
export default function MarketsPage({ mk, wantedRef }: { mk: ReturnType<typeof useMarkets>; wantedRef: React.MutableRefObject<string[]> }) {
  const { quotes, real, brapiToken, finnToken, setBrapiToken, setFinnToken } = mk;
  const now = useNow();

  const [tab, setTab] = useLocal<Tab>("md.mkt.tab", "B3");
  const [cats, setCats] = useLocal<Record<Market, Category>>("md.mkt.cats", DEFAULT_CATS);
  const [sector, setSector] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: "vol", dir: -1 });
  const [view, setView] = useLocal<"tabela" | "mapa">("md.mkt.view", "tabela");
  const [favs, setFavs] = useLocal<string[]>("md.favs", ["B3:PETR4", "B3:VALE3", "B3:WIN", "US:AAPL", "US:NVDA", "US:ES", "CR:BTCUSDT", "CR:IBIT", "CR:MSTR"]);
  const [sel, setSel] = useState<string | null>(null);
  const [showData, setShowData] = useState(false);

  const market: Market = tab === "LISTA" ? "B3" : tab;
  const cat = cats[market] ?? DEFAULT_CATS[market];
  const meta = MARKETS[market];
  const favSet = useMemo(() => new Set(favs), [favs]);
  const toggleFav = (k: string) => setFavs((f) => (f.includes(k) ? f.filter((x) => x !== k) : [...f, k]));

  useEffect(() => setSector("all"), [tab, cat]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSel(null);
        setShowData(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // lista do mercado/categoria atual
  const inCat = useMemo(() => UNIVERSE.filter((i) => i.m === market && i.c === cat), [market, cat]);
  const sectors = useMemo(() => Array.from(new Set(inCat.map((i) => i.s))), [inCat]);
  const s = search.trim().toUpperCase();
  const match = (i: Instrument) => !s || i.t.toUpperCase().includes(s) || i.n.toUpperCase().includes(s);

  const rows = useMemo(() => {
    const base = s ? UNIVERSE.filter((i) => i.m === market && match(i)) : inCat.filter((i) => sector === "all" || i.s === sector);
    const val = (i: Instrument) => {
      const q = quotes[keyOf(i)];
      if (sort.k === "ticker") return i.t;
      if (sort.k === "price") return q.price;
      if (sort.k === "vol") return q.volume || 0;
      return change(i, q).value;
    };
    return [...base].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      if (typeof x === "string" && typeof y === "string") return x.localeCompare(y) * sort.dir;
      return ((x as number) - (y as number)) * sort.dir;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inCat, sector, s, market, quotes, sort]);

  const otherMatches = useMemo(
    () => (s ? ALL_MARKETS.filter((m) => m !== market).map((m) => ({ m, list: UNIVERSE.filter((i) => i.m === m && match(i)) })).filter((x) => x.list.length) : []),
    [s, market], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // o que vale a pena buscar em tempo real
  useEffect(() => {
    const visible = tab === "LISTA" ? favs : rows.slice(0, 30).map(keyOf);
    const head = ALL_MARKETS.flatMap((m) => HEADLINE[m].map((t) => `${m}:${t}`));
    wantedRef.current = Array.from(new Set([...(sel ? [sel] : []), ...visible, ...favs, ...head]));
  }, [rows, favs, sel, tab]);

  const selInst = sel ? BY_KEY[sel] : null;

  return (
    <div className="min-h-full overflow-x-hidden bg-ink-950 text-ink-100">
      <div className="z-30 bg-ink-950 md:sticky md:top-0">
        <ToolBar route="mercados" />
        {/* SELETOR DE MERCADO */}
        <div className="border-b border-ink-600 bg-ink-900/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1720px] flex-wrap items-center gap-2 px-2.5 py-2">
            <div className="flex w-full rounded-lg border border-ink-600 bg-ink-950 p-1 sm:w-auto">
              {ALL_MARKETS.map((m) => {
                const mm = MARKETS[m];
                const active = tab === m;
                return (
                  <button
                    key={m}
                    onClick={() => setTab(m)}
                    className={cn("flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md px-1.5 py-1.5 text-left transition sm:flex-none sm:justify-start sm:gap-2 sm:px-3", !active && "hover:bg-ink-800")}
                    style={active ? { background: alpha(mm.accent, 0.16), boxShadow: `inset 0 0 0 1px ${alpha(mm.accent, 0.6)}` } : undefined}
                  >
                    <Flag m={m} className={m === "CR" ? "h-4 w-4" : "h-3.5 w-5 sm:h-4 sm:w-6"} />
                    <span className="min-w-0 leading-tight">
                      <span className="block text-[12.5px] font-extrabold whitespace-nowrap" style={{ color: active ? mm.accent : "#dfe6f0" }}>
                        <span className="sm:hidden">{mm.short}</span>
                        <span className="hidden sm:inline">{mm.name}</span>
                      </span>
                      <span className="hidden text-[9.5px] whitespace-nowrap text-ink-300 sm:block">
                        {mm.currency} · {mm.city}
                      </span>
                    </span>
                  </button>
                );
              })}
              <button
                onClick={() => setTab("LISTA")}
                className={cn("ml-1 flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-[12.5px] font-extrabold whitespace-nowrap transition sm:px-3", tab === "LISTA" ? "bg-sky/15 text-sky ring-1 ring-sky/50 ring-inset" : "text-ink-200 hover:bg-ink-800")}
              >
                ★ <span className="hidden sm:inline">Minha lista</span>
                <span className="sm:hidden">Lista</span> <span className="num text-[10px] font-semibold text-ink-400">{favs.length}</span>
              </button>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:gap-3">
              <SessionPill m="B3" now={now} />
              <SessionPill m="US" now={now} />
              <SessionPill m="CR" now={now} />
              <button className="btn !py-1 text-[11px]" onClick={() => setShowData(true)}>
                <span className={cn("inline-block h-2 w-2 rounded-full", real.b3At || real.usAt ? "bg-up" : "bg-gold")} />
                Dados reais
              </button>
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1720px] p-2.5">
        {tab === "LISTA" ? (
          <Watchlist favs={favs} quotes={quotes} onOpen={setSel} onFav={toggleFav} />
        ) : (
          <>
            {/* FAIXA DO MERCADO */}
            <section className="panel overflow-hidden" style={{ borderColor: alpha(meta.accent, 0.35) }}>
              <div className="flex flex-wrap items-center gap-3 px-3 py-2" style={{ background: `linear-gradient(90deg, ${alpha(meta.accent, 0.14)}, transparent 70%)` }}>
                <Flag m={market} className="h-5 w-7" />
                <div className="leading-tight">
                  <div className="text-[15px] font-extrabold tracking-wide" style={{ color: meta.accent }}>
                    {market === "B3" ? "MERCADO BRASILEIRO" : market === "US" ? "MERCADO AMERICANO" : "BITCOIN · TODOS OS ATIVOS LIGADOS AO BTC"}
                  </div>
                  <div className="text-[10.5px] text-ink-300">
                    {meta.exchange} · {market === "CR" ? (
                      <>cada ativo mostra <b className="text-ink-100">onde é negociado e a moeda</b></>
                    ) : (
                      <>cotações em <b className="text-ink-100">{meta.currency}</b></>
                    )} · {session(market, now).note}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-px bg-ink-600/50 sm:grid-cols-3 xl:grid-cols-6">
                {HEADLINE[market].map((t) => {
                  const k = `${market}:${t}`;
                  const i = BY_KEY[k];
                  const q = quotes[k];
                  if (!i || !q) return null;
                  const col = upColor(i, q);
                  return (
                    <button key={k} onClick={() => setSel(k)} className="flex items-center justify-between gap-2 bg-ink-850 px-3 py-2 text-left transition hover:bg-ink-800">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-ink-200">
                          {t} <SourceDot q={q} />
                        </div>
                        <div className="truncate text-[9.5px] text-ink-400">{i.n}</div>
                        <div className="num mt-0.5 text-[15px] font-bold text-ink-100">{fmtPrice(i, q.price)}</div>
                        <div className={cn("num text-[10.5px] font-semibold", col)}>
                          {fmtChange(i, q)}
                          {q.extra && <span className="ml-1 font-normal text-ink-400">{q.extra.replace(" / 8h", "")}</span>}
                        </div>
                      </div>
                      <Spark data={q.hist} up={col === "text-up"} w={58} h={30} />
                    </button>
                  );
                })}
              </div>
            </section>

            {/* CATEGORIAS */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1 border-b border-ink-600 pb-2">
              {meta.categories.map((c) => {
                const active = c.id === cat && !s;
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      setSearch("");
                      setCats((x) => ({ ...x, [market]: c.id }));
                    }}
                    title={c.hint}
                    className={cn("rounded-md border px-3 py-1.5 text-[12px] font-bold transition", !active && "border-transparent text-ink-300 hover:bg-ink-800 hover:text-ink-100")}
                    style={active ? { color: meta.accent, borderColor: alpha(meta.accent, 0.55), background: alpha(meta.accent, 0.12) } : undefined}
                  >
                    {c.label} <span className="num ml-0.5 text-[10px] font-semibold opacity-70">{countBy(market, c.id)}</span>
                  </button>
                );
              })}
              <div className="ml-auto flex w-full items-center gap-1.5 sm:w-auto">
                <div className="relative flex-1 sm:w-64 sm:flex-none">
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={market === "B3" ? "Buscar na B3 (ex.: PETR4, Itaú)" : market === "US" ? "Buscar nos EUA (ex.: AAPL, Nvidia)" : "Buscar em Bitcoin (ex.: IBIT, BRL, MSTR)"}
                    className="w-full rounded-md border bg-ink-900 px-2.5 py-1.5 text-[12px] text-ink-100 outline-none placeholder:text-ink-400"
                    style={{ borderColor: alpha(meta.accent, 0.35) }}
                  />
                  {search && (
                    <button className="absolute top-1/2 right-2 -translate-y-1/2 text-[12px] text-ink-400 hover:text-ink-100" onClick={() => setSearch("")}>
                      ✕
                    </button>
                  )}
                </div>
                <div className="flex rounded-md border border-ink-600 bg-ink-900 p-0.5">
                  {(["tabela", "mapa"] as const).map((v) => (
                    <button key={v} onClick={() => setView(v)} className={cn("rounded px-2 py-1 text-[11px] font-semibold", view === v ? "bg-ink-700 text-ink-100" : "text-ink-400")}>
                      {v === "mapa" ? "Mapa de calor" : "Tabela"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* aviso de busca no outro mercado */}
            {s && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11.5px]">
                <span className="text-ink-300">
                  {rows.length} resultado(s) em <MarketBadge m={market} />
                </span>
                {otherMatches.map(({ m: om, list }) => (
                  <button
                    key={om}
                    onClick={() => setTab(om)}
                    className="flex items-center gap-1.5 rounded-md border px-2 py-1 font-semibold transition hover:brightness-125"
                    style={{ color: MARKETS[om].accent, borderColor: alpha(MARKETS[om].accent, 0.4), background: alpha(MARKETS[om].accent, 0.08) }}
                  >
                    Também há {list.length} em <Flag m={om} className="h-2.5 w-3.5" /> {MARKETS[om].name}: {list.slice(0, 3).map((i) => i.t).join(", ")}
                    {list.length > 3 ? "…" : ""} →
                  </button>
                ))}
              </div>
            )}

            {!s && market !== "CR" && (cat === "etfs" || cat === "futuros" || cat === "acoes") && (
              <button
                onClick={() => {
                  setTab("CR");
                  setCats((x) => ({ ...x, CR: cat === "etfs" ? (market === "B3" ? "etfs_b3" : "etfs_us") : cat === "futuros" ? "derivativos" : "empresas" }));
                }}
                className="mt-2 flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-[11.5px] font-semibold transition hover:brightness-125"
                style={{ color: MARKETS.CR.accent, borderColor: alpha(MARKETS.CR.accent, 0.4), background: alpha(MARKETS.CR.accent, 0.07) }}
              >
                <Flag m="CR" className="h-3.5 w-3.5" />
                {cat === "etfs"
                  ? `ETFs de Bitcoin ${market === "B3" ? "da B3 (QBTC11, BITH11, HASH11…)" : "dos EUA (IBIT, FBTC, GBTC…)"} ficam na aba Bitcoin →`
                  : cat === "futuros"
                    ? `Futuros de Bitcoin (${market === "B3" ? "BIT da B3" : "CME BTC e MBT"}) e perpétuos ficam na aba Bitcoin →`
                    : `Empresas de Bitcoin (${market === "B3" ? "CASH3" : "MSTR, COIN, mineradoras"}) ficam na aba Bitcoin →`}
              </button>
            )}

            {/* SETORES */}
            {!s && sectors.length > 1 && (
              <div className="mt-2 flex gap-1 overflow-x-auto pb-1 [scrollbar-width:thin]">
                <SectorChip label="Todos" active={sector === "all"} onClick={() => setSector("all")} accent={meta.accent} />
                {sectors.map((x) => {
                  const list = inCat.filter((i) => i.s === x);
                  const avg = list.reduce((a, i) => a + change(i, quotes[keyOf(i)]).value, 0) / list.length;
                  return <SectorChip key={x} label={x} avg={avg} active={sector === x} onClick={() => setSector(x)} accent={meta.accent} />;
                })}
              </div>
            )}

            <div className="mt-2 grid gap-2.5 xl:grid-cols-[1fr_320px]">
              <div className="min-w-0">
                {view === "tabela" ? (
                  <AssetTable rows={rows} quotes={quotes} favSet={favSet} onFav={toggleFav} onOpen={setSel} sort={sort} setSort={setSort} accent={meta.accent} />
                ) : (
                  <Heatmap rows={rows} quotes={quotes} onOpen={setSel} />
                )}
              </div>
              <SidePanel market={market} list={s ? rows : inCat} quotes={quotes} onOpen={setSel} catLabel={meta.categories.find((c) => c.id === cat)?.label ?? ""} />
            </div>
          </>
        )}

        <p className="mt-4 text-center text-[10.5px] text-ink-400">
          <b className="text-ink-300">REAL</b> = cotação de fonte gratuita (brapi para B3 · Finnhub para EUA · Coinbase/Binance para câmbio/cripto). <b className="text-ink-300">SIM</b> = simulação
          para estudo. Horários sem feriados. Não é recomendação de investimento.
        </p>
      </main>

      {selInst && sel && (
        <DetailDrawer
          inst={selInst}
          q={quotes[sel]}
          fav={favSet.has(sel)}
          onFav={() => toggleFav(sel)}
          onClose={() => setSel(null)}
          onOpenPair={(k) => {
            const p = BY_KEY[k];
            if (p) {
              setTab(p.m);
              setSel(k);
            }
          }}
        />
      )}
      {showData && (
        <DataModal
          onClose={() => setShowData(false)}
          real={real}
          brapiToken={brapiToken}
          finnToken={finnToken}
          setBrapiToken={setBrapiToken}
          setFinnToken={setFinnToken}
        />
      )}
    </div>
  );
}

// ===========================================================================
function SessionPill({ m, now }: { m: Market; now: Date }) {
  const ss = session(m, now);
  const meta = MARKETS[m];
  const col = ss.open ? "text-up" : ss.status === "FECHADO" ? "text-ink-400" : "text-gold";
  return (
    <div className="flex items-center gap-2 rounded-md border px-2 py-1" style={{ borderColor: alpha(meta.accent, 0.35) }} title={ss.note}>
      <Flag m={m} className="h-3 w-4" />
      <div className="leading-tight">
        <div className="text-[9px] font-bold tracking-wider" style={{ color: meta.accent }}>
          {m === "B3" ? "B3 · SÃO PAULO" : m === "US" ? "NYSE · NOVA YORK" : "BITCOIN · UTC"}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="num text-[11.5px] font-bold text-ink-100">{ss.clock}</span>
          <span className={cn("text-[9.5px] font-extrabold", col)}>● {m === "CR" ? "24/7" : ss.status}</span>
        </div>
      </div>
    </div>
  );
}

function SectorChip({ label, avg, active, onClick, accent }: { label: string; avg?: number; active: boolean; onClick: () => void; accent: string }) {
  return (
    <button
      onClick={onClick}
      className={cn("flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition", !active && "border-ink-600 bg-ink-850 text-ink-200 hover:border-ink-400")}
      style={active ? { color: accent, borderColor: alpha(accent, 0.6), background: alpha(accent, 0.12) } : undefined}
    >
      {label}
      {avg !== undefined && (
        <span className={cn("num text-[10px]", avg >= 0 ? "text-up" : "text-down")}>
          {avg >= 0 ? "+" : "−"}
          {Math.abs(avg).toFixed(2).replace(".", ",")}%
        </span>
      )}
    </button>
  );
}

function PairHint({ i }: { i: Instrument }) {
  const p = findPair(i);
  if (!p) return null;
  const label = i.c === "bdrs" ? `BDR de ${p.t} (EUA)` : i.c === "adrs" ? `ADR de ${p.t} (B3)` : p.c === "adrs" ? `ADR em NY: ${p.t}` : p.c === "bdrs" ? `BDR na B3: ${p.t}` : `par: ${p.t}`;
  return (
    <span className="inline-flex items-center gap-1 rounded border border-ink-500 px-1 text-[9px] font-semibold text-ink-300">
      <Flag m={p.m} className="h-2 w-3" />
      {label}
    </span>
  );
}

// ===========================================================================
function AssetTable({
  rows,
  quotes,
  favSet,
  onFav,
  onOpen,
  sort,
  setSort,
  accent,
}: {
  rows: Instrument[];
  quotes: Quotes;
  favSet: Set<string>;
  onFav: (k: string) => void;
  onOpen: (k: string) => void;
  sort: { k: SortKey; dir: 1 | -1 };
  setSort: (s: { k: SortKey; dir: 1 | -1 }) => void;
  accent: string;
}) {
  const H = ({ k, label, className }: { k: SortKey; label: string; className?: string }) => (
    <button
      onClick={() => setSort({ k, dir: sort.k === k ? ((-sort.dir) as 1 | -1) : k === "ticker" ? 1 : -1 })}
      className={cn("flex items-center gap-0.5 text-[9.5px] font-bold tracking-wider uppercase hover:text-ink-100", sort.k === k ? "text-ink-100" : "text-ink-400", className)}
    >
      {label}
      {sort.k === k && <span>{sort.dir > 0 ? "▲" : "▼"}</span>}
    </button>
  );
  if (!rows.length) return <div className="panel p-8 text-center text-[13px] text-ink-400">Nenhum ativo encontrado neste mercado.</div>;
  return (
    <div className="panel overflow-hidden">
      <div className="grid grid-cols-[22px_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.8fr)] items-center gap-2 border-b px-2.5 py-2 md:grid-cols-[22px_minmax(0,1.8fr)_minmax(0,1fr)_minmax(0,0.8fr)_80px_minmax(0,1fr)_minmax(0,0.9fr)_44px]" style={{ borderColor: alpha(accent, 0.35), background: alpha(accent, 0.06) }}>
        <span />
        <H k="ticker" label="Ativo" />
        <H k="price" label="Último" className="justify-end" />
        <H k="chg" label="Var." className="justify-end" />
        <span className="hidden text-[9.5px] font-bold tracking-wider text-ink-400 uppercase md:block">Intraday</span>
        <span className="hidden text-[9.5px] font-bold tracking-wider text-ink-400 uppercase md:block">Mín · Máx</span>
        <H k="vol" label="Volume" className="hidden justify-end md:flex" />
        <span className="hidden text-right text-[9.5px] font-bold tracking-wider text-ink-400 uppercase md:block">Fonte</span>
      </div>
      <div className="max-h-[calc(100dvh-330px)] min-h-[300px] overflow-y-auto">
        {rows.map((i) => {
          const k = keyOf(i);
          const q = quotes[k];
          const col = upColor(i, q);
          const pos = q.high > q.low ? ((q.price - q.low) / (q.high - q.low)) * 100 : 50;
          return (
            <div
              key={k}
              onClick={() => onOpen(k)}
              className="grid cursor-pointer grid-cols-[22px_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.8fr)] items-center gap-2 border-b border-ink-700/50 px-2.5 py-1.5 transition hover:bg-ink-750 md:grid-cols-[22px_minmax(0,1.8fr)_minmax(0,1fr)_minmax(0,0.8fr)_80px_minmax(0,1fr)_minmax(0,0.9fr)_44px]"
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onFav(k);
                }}
                className={cn("text-[14px] leading-none", favSet.has(k) ? "text-gold" : "text-ink-500 hover:text-ink-200")}
                title={favSet.has(k) ? "Remover da lista" : "Adicionar à minha lista"}
              >
                {favSet.has(k) ? "★" : "☆"}
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[12.5px] font-extrabold text-ink-100">{i.t}</span>
                  <MarketBadge m={i.m} inst={i} />
                  <PairHint i={i} />
                  {q.extra && <span className="num rounded border border-ink-500 px-1 text-[9px] font-semibold text-ink-300">{q.extra}</span>}
                </div>
                <div className="truncate text-[10.5px] text-ink-400">
                  {i.n} <span className="text-ink-500">· {i.s}</span>
                </div>
              </div>
              <div className="num text-right text-[12.5px] font-semibold text-ink-100">{fmtPrice(i, q.price)}</div>
              <div className={cn("num text-right text-[12px] font-bold", col)}>{fmtChange(i, q)}</div>
              <div className="hidden md:block">
                <Spark data={q.hist} up={col === "text-up"} w={78} h={24} />
              </div>
              <div className="hidden md:block">
                <div className="relative h-1.5 rounded-full bg-ink-700">
                  <div className="absolute top-1/2 h-2.5 w-1 -translate-y-1/2 rounded-sm bg-ink-100" style={{ left: `calc(${pos}% - 2px)` }} />
                </div>
                <div className="num mt-0.5 flex justify-between text-[9px] text-ink-400">
                  <span>{fmtPrice(i, q.low, false)}</span>
                  <span>{fmtPrice(i, q.high, false)}</span>
                </div>
              </div>
              <div className="num hidden text-right text-[11px] text-ink-300 md:block">{fmtVol(i.m, q.volume, i)}</div>
              <div className="hidden justify-end md:flex">
                <SourceDot q={q} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===========================================================================
function heatColor(v: number) {
  const a = Math.min(1, Math.abs(v) / 2.5);
  return v >= 0 ? `rgba(22,199,132,${0.12 + a * 0.6})` : `rgba(234,57,67,${0.12 + a * 0.6})`;
}

function Heatmap({ rows, quotes, onOpen }: { rows: Instrument[]; quotes: Quotes; onOpen: (k: string) => void }) {
  const groups = useMemo(() => {
    const m = new Map<string, Instrument[]>();
    for (const i of rows) m.set(i.s, [...(m.get(i.s) ?? []), i]);
    return Array.from(m.entries());
  }, [rows]);
  return (
    <div className="panel flex flex-col gap-3 p-2.5">
      {groups.map(([sec, list]) => (
        <div key={sec}>
          <div className="mb-1 text-[10px] font-bold tracking-wider text-ink-300 uppercase">{sec}</div>
          <div className="flex flex-wrap gap-1">
            {list.map((i) => {
              const k = keyOf(i);
              const q = quotes[k];
              const c = change(i, q).value;
              const vis = i.unit === "% a.a." || i.t === "VIX" ? -c : c;
              const big = (q.volume || 0) > (i.m === "B3" ? 6e8 : 5e9);
              return (
                <button
                  key={k}
                  onClick={() => onOpen(k)}
                  className={cn("flex flex-col items-center justify-center rounded border border-black/30 px-1 text-center transition hover:brightness-125", big ? "h-[66px] w-[112px]" : "h-[54px] w-[88px]")}
                  style={{ background: heatColor(vis) }}
                  title={`${i.t} · ${i.n}`}
                >
                  <span className={cn("font-extrabold text-ink-100", big ? "text-[13px]" : "text-[11.5px]")}>{i.t}</span>
                  <span className="num text-[10.5px] font-bold text-ink-100/90">{fmtChange(i, q)}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ===========================================================================
function SidePanel({ market, list, quotes, onOpen, catLabel }: { market: Market; list: Instrument[]; quotes: Quotes; onOpen: (k: string) => void; catLabel: string }) {
  const meta = MARKETS[market];
  const scored = list.map((i) => ({ i, q: quotes[keyOf(i)], c: change(i, quotes[keyOf(i)]).value }));
  const top = [...scored].sort((a, b) => b.c - a.c).slice(0, 5);
  const bottom = [...scored].sort((a, b) => a.c - b.c).slice(0, 5);
  const ups = scored.filter((x) => x.c > 0).length;
  const downs = scored.filter((x) => x.c < 0).length;
  const Row = ({ x }: { x: (typeof scored)[number] }) => (
    <button onClick={() => onOpen(keyOf(x.i))} className="flex w-full items-center justify-between gap-2 rounded px-1.5 py-1 text-left hover:bg-ink-750">
      <span className="min-w-0">
        <span className="block text-[11.5px] font-bold text-ink-100">{x.i.t}</span>
        <span className="block truncate text-[9.5px] text-ink-400">{x.i.n}</span>
      </span>
      <span className="text-right">
        <span className="num block text-[11px] text-ink-200">{fmtPrice(x.i, x.q.price)}</span>
        <span className={cn("num block text-[10.5px] font-bold", upColor(x.i, x.q))}>{fmtChange(x.i, x.q)}</span>
      </span>
    </button>
  );
  return (
    <aside className="flex flex-col gap-2.5">
      <div className="panel p-2.5" style={{ borderColor: alpha(meta.accent, 0.3) }}>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="panel-title">Amplitude · {catLabel}</span>
          <MarketBadge m={market} inst={list[0]} />
        </div>
        <div className="flex h-2 overflow-hidden rounded-full bg-ink-700">
          <div className="bg-up" style={{ width: `${(ups / Math.max(1, scored.length)) * 100}%` }} />
          <div className="bg-down" style={{ width: `${(downs / Math.max(1, scored.length)) * 100}%` }} />
        </div>
        <div className="num mt-1 flex justify-between text-[10.5px]">
          <span className="text-up">{ups} em alta</span>
          <span className="text-ink-400">{scored.length - ups - downs} estáveis</span>
          <span className="text-down">{downs} em baixa</span>
        </div>
      </div>
      <div className="panel p-2">
        <div className="panel-title mb-1 px-1.5">Maiores altas</div>
        {top.map((x) => (
          <Row key={keyOf(x.i)} x={x} />
        ))}
      </div>
      <div className="panel p-2">
        <div className="panel-title mb-1 px-1.5">Maiores baixas</div>
        {bottom.map((x) => (
          <Row key={keyOf(x.i)} x={x} />
        ))}
      </div>
    </aside>
  );
}

// ===========================================================================
function Watchlist({ favs, quotes, onOpen, onFav }: { favs: string[]; quotes: Quotes; onOpen: (k: string) => void; onFav: (k: string) => void }) {
  return (
    <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
      {ALL_MARKETS.map((m) => {
        const meta = MARKETS[m];
        const list = favs.map((k) => BY_KEY[k]).filter((i): i is Instrument => !!i && i.m === m);
        return (
          <section key={m} className="panel overflow-hidden" style={{ borderColor: alpha(meta.accent, 0.4) }}>
            <header className="flex items-center gap-2 px-3 py-2" style={{ background: `linear-gradient(90deg, ${alpha(meta.accent, 0.16)}, transparent)` }}>
              <Flag m={m} className="h-4 w-6" />
              <span className="text-[13px] font-extrabold" style={{ color: meta.accent }}>
                {meta.name}
              </span>
              <span className="text-[10.5px] text-ink-300">{m === "CR" ? "24/7 + ETFs/ações" : `em ${meta.currency}`}</span>
              <span className="num ml-auto text-[10.5px] text-ink-400">{list.length} ativos</span>
            </header>
            {list.length === 0 ? (
              <div className="p-6 text-center text-[12px] text-ink-400">Nenhum favorito. Clique na ☆ ao lado de um ativo para adicioná-lo aqui.</div>
            ) : (
              list.map((i) => {
                const k = keyOf(i);
                const q = quotes[k];
                const col = upColor(i, q);
                return (
                  <div key={k} onClick={() => onOpen(k)} className="flex cursor-pointer items-center gap-2 border-t border-ink-700/60 px-3 py-2 hover:bg-ink-750">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onFav(k);
                      }}
                      className="text-[14px] text-gold"
                      title="Remover"
                    >
                      ★
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[12.5px] font-extrabold">{i.t}</span>
                        <SourceDot q={q} />
                      </div>
                      <div className="truncate text-[10px] text-ink-400">{i.n}</div>
                    </div>
                    <Spark data={q.hist} up={col === "text-up"} w={70} h={24} />
                    <div className="w-[104px] text-right">
                      <div className="num text-[12.5px] font-semibold">{fmtPrice(i, q.price)}</div>
                      <div className={cn("num text-[11px] font-bold", col)}>{fmtChange(i, q)}</div>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        );
      })}
    </div>
  );
}

// ===========================================================================
function DetailDrawer({ inst, q, fav, onFav, onClose, onOpenPair }: { inst: Instrument; q: Quote; fav: boolean; onFav: () => void; onClose: () => void; onOpenPair: (k: string) => void }) {
  const meta = MARKETS[inst.m];
  const pair = findPair(inst);
  const col = upColor(inst, q);
  const k = keyOf(inst);
  const catLabel = meta.categories.find((c) => c.id === inst.c)?.label;
  const stats: [string, string][] = [
    ["Abertura", fmtPrice(inst, q.open)],
    ["Máxima", fmtPrice(inst, q.high)],
    ["Mínima", fmtPrice(inst, q.low)],
    ["Fech. anterior", fmtPrice(inst, q.prev)],
    ["Volume" + (inst.m === "CR" && inst.venue === "CRIPTO" ? " 24h" : ""), fmtVol(inst.m, q.volume, inst)],
    ["Fonte", q.source === "real" ? `Real · ${q.realSrc}` : "Simulado"],
    ...(q.extra ? ([["Funding (perpétuo)", q.extra]] as [string, string][]) : []),
  ];
  const venueTxt =
    inst.m !== "CR"
      ? meta.exchange
      : inst.venue === "CRIPTO"
        ? `corretoras de cripto 24/7 (${q.realSrc ?? "Binance/OKX"})`
        : inst.venue === "US"
          ? "bolsa americana (NYSE/Nasdaq/CME) — segue o pregão dos EUA"
          : "B3 — segue o pregão brasileiro";
  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="fixed top-0 right-0 z-50 flex h-full w-full max-w-[480px] flex-col overflow-y-auto border-l bg-ink-900 shadow-2xl" style={{ borderColor: alpha(meta.accent, 0.5) }}>
        <div className="px-4 py-3" style={{ background: `linear-gradient(180deg, ${alpha(meta.accent, 0.16)}, transparent)` }}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <MarketBadge m={inst.m} size="md" inst={inst} />
                <span className="text-[10.5px] text-ink-300">
                  {catLabel} · {inst.s}
                </span>
              </div>
              <div className="mt-1.5 text-[24px] leading-none font-extrabold">{inst.t}</div>
              <div className="mt-0.5 text-[12.5px] text-ink-300">{inst.n}</div>
            </div>
            <button className="btn" onClick={onClose}>
              ✕
            </button>
          </div>
          <div className="mt-3 flex items-end gap-3">
            <span className="num text-[28px] leading-none font-bold">{fmtPrice(inst, q.price)}</span>
            <span className={cn("num pb-0.5 text-[15px] font-bold", col)}>{fmtChange(inst, q)}</span>
          </div>
          <div className="mt-1 text-[10.5px] text-ink-400">
            Negociado em <b style={{ color: meta.accent }}>{venueTxt}</b> · moeda <b className="text-ink-200">{inst.ccy ?? meta.currency}</b>
            {inst.unit && inst.unit !== "% a.a." ? ` · cotação em ${inst.unit}` : ""}
          </div>
        </div>
        <div className="px-4">
          <div className="panel p-2">
            <LineChart data={q.hist} color={col === "text-up" ? "#16c784" : "#ea3943"} height={150} fill fmt={(v) => fmtPrice(inst, v)} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {stats.map(([a, b]) => (
              <div key={a} className="rounded border border-ink-600 bg-ink-850 px-2.5 py-1.5">
                <div className="text-[9.5px] tracking-wider text-ink-400 uppercase">{a}</div>
                <div className="num text-[12.5px] font-semibold text-ink-100">{b}</div>
              </div>
            ))}
          </div>

          {pair && (
            <div className="mt-3 rounded-lg border p-3" style={{ borderColor: alpha(MARKETS[pair.m].accent, 0.45), background: alpha(MARKETS[pair.m].accent, 0.07) }}>
              <div className="text-[11px] font-bold tracking-wider uppercase" style={{ color: MARKETS[pair.m].accent }}>
                ⚠ Não confunda: existe no outro mercado
              </div>
              <p className="mt-1 text-[12px] leading-snug text-ink-200">
                {inst.c === "bdrs"
                  ? `${inst.t} é um BDR: recibo negociado na B3, em R$, que representa a ação americana ${pair.t} (negociada em US$ nos EUA). O preço é diferente porque há conversão cambial e proporção de recibos.`
                  : inst.c === "adrs"
                    ? `${inst.t} é um ADR: recibo negociado em Nova York, em US$, que representa a ação brasileira ${pair.t} (negociada em R$ na B3).`
                    : pair.c === "adrs"
                      ? `${inst.t} é a ação original na B3 (R$). Em Nova York ela é negociada como ADR ${pair.t}, em US$.`
                      : `${inst.t} é a ação original nos EUA (US$). Na B3 existe o BDR ${pair.t}, negociado em R$.`}
              </p>
              <button
                onClick={() => onOpenPair(keyOf(pair))}
                className="mt-2 flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[12px] font-bold"
                style={{ color: MARKETS[pair.m].accent, borderColor: alpha(MARKETS[pair.m].accent, 0.5) }}
              >
                <Flag m={pair.m} className="h-3 w-4" /> Ver {pair.t} em {MARKETS[pair.m].name} →
              </button>
            </div>
          )}

          <div className="mt-3 mb-6 flex flex-wrap gap-2">
            <button onClick={onFav} className={cn("btn", fav && "border-gold/50 text-gold")}>
              {fav ? "★ Na minha lista" : "☆ Adicionar à minha lista"}
            </button>
            {DESK_ASSETS.has(k) && (
              <a href="#/macro" className="btn btn-primary">
                Analisar no Macrotrading Desk →
              </a>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

// ===========================================================================
function DataModal({
  onClose,
  real,
  brapiToken,
  finnToken,
  setBrapiToken,
  setFinnToken,
}: {
  onClose: () => void;
  real: RealStatus;
  brapiToken: string;
  finnToken: string;
  setBrapiToken: (v: string) => void;
  setFinnToken: (v: string) => void;
}) {
  const [b, setB] = useState(brapiToken);
  const [f, setF] = useState(finnToken);
  const hhmm = (t: number | null) => (t ? new Date(t).toLocaleTimeString("pt-BR") : "—");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={onClose}>
      <div className="panel max-h-[92vh] w-full max-w-[620px] overflow-y-auto p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[15px] font-extrabold">Conectar dados reais — grátis</div>
            <div className="text-[11.5px] text-ink-300">As chaves ficam salvas só no seu navegador. Nada é enviado a nenhum servidor nosso.</div>
          </div>
          <button className="btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <section className="mt-3 rounded-lg border p-3" style={{ borderColor: alpha(MARKETS.CR.accent, 0.4), background: alpha(MARKETS.CR.accent, 0.05) }}>
          <div className="flex items-center gap-2">
            <Flag m="CR" className="h-4 w-4" />
            <span className="text-[13px] font-extrabold" style={{ color: MARKETS.CR.accent }}>
              Bitcoin — Binance + OKX
            </span>
            <span className={cn("chip ml-auto", real.cr === "live" ? "bg-up/15 text-up" : real.cr === "loading" ? "bg-ink-700 text-ink-300" : "bg-down/15 text-down")}>
              {real.cr === "live" ? "conectado · sem chave" : real.cr === "loading" ? "conectando" : "erro"}
            </span>
          </div>
          <p className="mt-1.5 text-[11.5px] leading-snug text-ink-300">
            Já conectado, sem cadastro: BTC à vista em 8 moedas, WBTC e 12 altcoins cotadas em BTC (Binance, a cada 15 s) + perpétuos com funding (OKX, a cada 30 s). ETFs, futuros CME/B3 e
            empresas acompanham o BTC real (simulados até haver fonte gratuita).
          </p>
          <div className="mt-1.5 text-[10.5px] text-ink-400">
            Última atualização: {hhmm(real.crAt)} {real.crMsg ? `· ${real.crMsg}` : ""}
          </div>
        </section>
        {(["B3", "US"] as Market[]).map((m) => {
          const meta = MARKETS[m];
          const isB3 = m === "B3";
          const st = isB3 ? real.b3 : real.us;
          const ok = st === "token" || st === "free";
          return (
            <section key={m} className="mt-3 rounded-lg border p-3" style={{ borderColor: alpha(meta.accent, 0.4), background: alpha(meta.accent, 0.05) }}>
              <div className="flex items-center gap-2">
                <Flag m={m} className="h-4 w-6" />
                <span className="text-[13px] font-extrabold" style={{ color: meta.accent }}>
                  {meta.name} — {isB3 ? "brapi.dev" : "Finnhub"}
                </span>
                <span className={cn("chip ml-auto", ok ? "bg-up/15 text-up" : st === "off" ? "bg-ink-700 text-ink-300" : "bg-down/15 text-down")}>
                  {st === "token" ? "conectado" : st === "free" ? "modo sem chave" : st === "off" ? "desligado" : "erro"}
                </span>
              </div>
              <p className="mt-1.5 text-[11.5px] leading-snug text-ink-300">
                {isB3 ? (
                  <>
                    Sem chave: <b className="text-ink-100">PETR4, VALE3, ITUB4 e MGLU3</b> já vêm reais. Com uma chave grátis de{" "}
                    <a className="text-sky underline" href="https://brapi.dev/dashboard" target="_blank" rel="noreferrer">
                      brapi.dev
                    </a>{" "}
                    você libera ações, FIIs, ETFs, BDRs e o Ibovespa (atualiza a cada 2 min os ativos na tela). Futuros (WIN, WDO, DI) continuam simulados.
                  </>
                ) : (
                  <>
                    Crie uma chave grátis em{" "}
                    <a className="text-sky underline" href="https://finnhub.io/register" target="_blank" rel="noreferrer">
                      finnhub.io
                    </a>{" "}
                    para ações, ETFs e ADRs americanos (até 25 ativos na tela, a cada 1 min). Índices e futuros seguem simulados no plano gratuito.
                  </>
                )}
              </p>
              <div className="mt-2 flex gap-1.5">
                <input
                  value={isB3 ? b : f}
                  onChange={(e) => (isB3 ? setB(e.target.value) : setF(e.target.value))}
                  placeholder={isB3 ? "Cole sua chave brapi (opcional)" : "Cole sua chave Finnhub"}
                  className="num flex-1 rounded-md border border-ink-500 bg-ink-950 px-2.5 py-1.5 text-[12px] outline-none focus:border-sky"
                />
                <button className="btn btn-primary" onClick={() => (isB3 ? setBrapiToken(b) : setFinnToken(f))}>
                  Salvar
                </button>
                {(isB3 ? brapiToken : finnToken) && (
                  <button
                    className="btn"
                    onClick={() => {
                      if (isB3) {
                        setB("");
                        setBrapiToken("");
                      } else {
                        setF("");
                        setFinnToken("");
                      }
                    }}
                  >
                    Remover
                  </button>
                )}
              </div>
              <div className="mt-1.5 text-[10.5px] text-ink-400">
                Última atualização: {hhmm(isB3 ? real.b3At : real.usAt)} {isB3 ? (real.b3Msg ? `· ${real.b3Msg}` : "") : real.usMsg ? `· ${real.usMsg}` : ""}
              </div>
            </section>
          );
        })}
        <p className="mt-3 text-[10.5px] text-ink-400">
          Câmbio (USD/BRL, EUR/USD) e Bitcoin já vêm reais (Coinbase/Binance) e ancoram WDO, DOL, 6L, 6E e o BTC da CME.
        </p>
      </div>
    </div>
  );
}
