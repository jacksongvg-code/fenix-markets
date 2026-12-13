import { useCallback, useEffect, useRef, useState } from "react";
import type { LiveState } from "@/live/freeQuotes";
import { MarketsEngine, type Quotes } from "./engine";
import { BY_KEY, UNIVERSE, keyOf } from "./universe";

const LS_BRAPI = "md.brapiToken";
const LS_FINN = "md.finnhubToken";
const BRAPI_FREE = ["PETR4", "VALE3", "ITUB4", "MGLU3"];
const BRAPI_MAP: Record<string, string> = { IBOV: "^BVSP" };

export interface RealStatus {
  b3: "free" | "token" | "error";
  us: "off" | "token" | "error";
  cr: "loading" | "live" | "error";
  b3At: number | null;
  usAt: number | null;
  crAt: number | null;
  crMsg?: string;
  b3Msg?: string;
  usMsg?: string;
}

function readLS(k: string) {
  try {
    return localStorage.getItem(k) ?? "";
  } catch {
    return "";
  }
}
function writeLS(k: string, v: string) {
  try {
    if (v) localStorage.setItem(k, v);
    else localStorage.removeItem(k);
  } catch {
    /* modo privado */
  }
}

async function getJson(url: string, ms = 9000): Promise<{ ok: boolean; status: number; body: unknown }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    let body: unknown = null;
    try {
      body = await r.json();
    } catch {
      /* sem corpo */
    }
    return { ok: r.ok, status: r.status, body };
  } finally {
    clearTimeout(t);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface BrapiResult {
  symbol: string;
  regularMarketPrice?: number;
  regularMarketPreviousClose?: number;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  regularMarketOpen?: number;
  regularMarketVolume?: number;
}

export function useMarkets(live: LiveState, wantedRef: React.MutableRefObject<string[]>) {
  const engRef = useRef<MarketsEngine | null>(null);
  if (!engRef.current) engRef.current = new MarketsEngine();
  const eng = engRef.current;

  const [quotes, setQuotes] = useState<Quotes>(() => eng.snapshot());
  const [brapiToken, setBrapiTokenState] = useState(() => readLS(LS_BRAPI));
  const [finnToken, setFinnTokenState] = useState(() => readLS(LS_FINN));
  const [real, setReal] = useState<RealStatus>({ b3: "free", us: "off", cr: "loading", b3At: null, usAt: null, crAt: null });

  const setBrapiToken = useCallback((v: string) => {
    writeLS(LS_BRAPI, v.trim());
    setBrapiTokenState(v.trim());
  }, []);
  const setFinnToken = useCallback((v: string) => {
    writeLS(LS_FINN, v.trim());
    setFinnTokenState(v.trim());
  }, []);

  // simulação
  useEffect(() => {
    const id = window.setInterval(() => {
      eng.step();
      setQuotes(eng.snapshot());
    }, 2000);
    return () => window.clearInterval(id);
  }, [eng]);

  // âncoras a partir das cotações gratuitas já existentes (Coinbase/Binance)
  useEffect(() => {
    if (!live.updatedAt) return;
    if (live.usdbrl) {
      const wdo = Math.round(live.usdbrl * 1000 * 1.0035 * 2) / 2;
      eng.anchor("B3:WDO", wdo);
      eng.anchor("B3:DOL", wdo);
      eng.anchor("US:6L", 1 / live.usdbrl);
    }
    if (live.eurusd) eng.anchor("US:6E", live.eurusd);
    setQuotes(eng.snapshot());
  }, [live.updatedAt, live.usdbrl, live.eurusd, eng]);

  // ---------------- Bitcoin: Binance (à vista) + OKX (perpétuos/funding) ----------------
  useEffect(() => {
    let alive = true;
    const bnList = UNIVERSE.filter((i) => i.m === "CR" && i.bn);
    const okxList = UNIVERSE.filter((i) => i.m === "CR" && i.okx);
    const symbols = encodeURIComponent(JSON.stringify(bnList.map((i) => i.bn)));
    const runSpot = async () => {
      const r = await getJson(`https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${symbols}`);
      if (!alive) return;
      const arr = r.body as { symbol: string; lastPrice: string; openPrice: string; highPrice: string; lowPrice: string; quoteVolume: string }[] | null;
      let ok = 0;
      if (r.ok && Array.isArray(arr)) {
        for (const t of arr) {
          const inst = bnList.find((i) => i.bn === t.symbol);
          if (!inst) continue;
          eng.setReal(
            keyOf(inst),
            {
              price: Number(t.lastPrice),
              prev: Number(t.openPrice), // referência 24h
              high: Number(t.highPrice),
              low: Number(t.lowPrice),
              quoteVolume: Number(t.quoteVolume), // em BTC para pares cotados em BTC
            },
            "Binance",
          );
          ok++;
        }
      }
      setReal((s) => ({ ...s, cr: ok ? "live" : s.crAt ? s.cr : "error", crAt: ok ? Date.now() : s.crAt, crMsg: ok ? `${ok} pares Binance reais` : "Binance indisponível" }));
      setQuotes(eng.snapshot());
    };
    const runPerp = async () => {
      for (const inst of okxList) {
        const [tk, fr] = await Promise.all([
          getJson(`https://www.okx.com/api/v5/market/ticker?instId=${inst.okx}`),
          getJson(`https://www.okx.com/api/v5/public/funding-rate?instId=${inst.okx}`),
        ]);
        if (!alive) return;
        const t = (tk.body as { data?: { last: string; open24h: string; high24h: string; low24h: string; volCcy24h: string }[] } | null)?.data?.[0];
        const f = (fr.body as { data?: { fundingRate: string }[] } | null)?.data?.[0];
        if (t && Number(t.last) > 0) {
          const fund = f ? Number(f.fundingRate) * 100 : null;
          const extra = fund === null ? undefined : `funding ${fund >= 0 ? "+" : "−"}${Math.abs(fund).toFixed(4).replace(".", ",")}% / 8h`;
          const coinVol = Number(t.volCcy24h);
          eng.setReal(
            keyOf(inst),
            {
              price: Number(t.last),
              prev: Number(t.open24h),
              high: Number(t.high24h),
              low: Number(t.low24h),
              quoteVolume: inst.okx === "BTC-USD-SWAP" ? coinVol * Number(t.last) : coinVol * Number(t.last),
            },
            "OKX",
            extra,
          );
        }
      }
      if (alive) setQuotes(eng.snapshot());
    };
    runSpot();
    runPerp();
    const a = window.setInterval(runSpot, 15_000);
    const b = window.setInterval(runPerp, 30_000);
    return () => {
      alive = false;
      window.clearInterval(a);
      window.clearInterval(b);
    };
  }, [eng]);

  // ---------------- B3 via brapi ----------------
  useEffect(() => {
    let alive = true;
    const run = async () => {
      let tickers: string[];
      const symToKey: Record<string, string> = {};
      for (const t of BRAPI_FREE) symToKey[t] = `B3:${t}`;
      if (!brapiToken) {
        tickers = BRAPI_FREE;
      } else {
        const wanted = wantedRef.current
          .map((k) => BY_KEY[k])
          .filter(
            (i) =>
              i &&
              ((i.m === "B3" && (["acoes", "fiis", "etfs", "bdrs"].includes(i.c) || i.t === "IBOV")) ||
                (i.m === "CR" && i.venue === "B3" && i.c !== "derivativos")),
          );
        for (const i of wanted) symToKey[BRAPI_MAP[i.t] ?? i.t] = keyOf(i);
        tickers = Array.from(new Set([...BRAPI_FREE, ...wanted.map((i) => BRAPI_MAP[i.t] ?? i.t)])).slice(0, 24);
      }
      const tokenQ = brapiToken ? `?token=${encodeURIComponent(brapiToken)}` : "";
      const apply = (results: BrapiResult[]) => {
        for (const r of results) {
          const t = Object.entries(BRAPI_MAP).find(([, v]) => v === r.symbol)?.[0] ?? r.symbol;
          eng.setReal(
            symToKey[r.symbol] ?? `B3:${t}`,
            {
              price: r.regularMarketPrice ?? 0,
              prev: r.regularMarketPreviousClose,
              high: r.regularMarketDayHigh,
              low: r.regularMarketDayLow,
              open: r.regularMarketOpen,
              volume: t === "IBOV" ? undefined : r.regularMarketVolume,
            },
            "brapi",
          );
        }
      };
      let okCount = 0;
      let lastErr = "";
      // lotes de 10; se o plano não permitir lote, cai para 1 por vez
      const chunks: string[][] = [];
      for (let i = 0; i < tickers.length; i += 10) chunks.push(tickers.slice(i, i + 10));
      for (const ch of chunks) {
        const r = await getJson(`https://brapi.dev/api/quote/${ch.map(encodeURIComponent).join(",")}${tokenQ}`);
        if (!alive) return;
        const body = r.body as { results?: BrapiResult[]; message?: string } | null;
        if (r.ok && body?.results) {
          apply(body.results);
          okCount += body.results.length;
        } else {
          lastErr = body?.message ?? `HTTP ${r.status}`;
          for (const t of ch.slice(0, 6)) {
            const r1 = await getJson(`https://brapi.dev/api/quote/${encodeURIComponent(t)}${tokenQ}`);
            if (!alive) return;
            const b1 = r1.body as { results?: BrapiResult[] } | null;
            if (r1.ok && b1?.results) {
              apply(b1.results);
              okCount += b1.results.length;
            }
            await sleep(250);
          }
        }
      }
      if (!alive) return;
      setReal((s) => ({
        ...s,
        b3: okCount > 0 ? (brapiToken ? "token" : "free") : "error",
        b3At: okCount > 0 ? Date.now() : s.b3At,
        b3Msg: okCount > 0 ? `${okCount} ativos B3 reais` : lastErr || "sem resposta",
      }));
      setQuotes(eng.snapshot());
    };
    run();
    const id = window.setInterval(run, brapiToken ? 120_000 : 60_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [brapiToken, eng, wantedRef]);

  // ---------------- EUA via Finnhub ----------------
  useEffect(() => {
    if (!finnToken) {
      setReal((s) => ({ ...s, us: "off", usMsg: undefined }));
      return;
    }
    let alive = true;
    const run = async () => {
      const wantedInst = wantedRef.current
        .map((k) => BY_KEY[k])
        .filter((i) => i && ((i.m === "US" && ["acoes", "etfs", "adrs"].includes(i.c)) || (i.m === "CR" && i.venue === "US" && (i.c === "etfs_us" || i.c === "empresas"))))
        .slice(0, 25);
      let ok = 0;
      let lastErr = "";
      for (const inst of wantedInst) {
        const t = inst.t;
        const r = await getJson(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(t)}&token=${encodeURIComponent(finnToken)}`);
        if (!alive) return;
        const b = r.body as { c?: number; h?: number; l?: number; o?: number; pc?: number; error?: string } | null;
        if (r.ok && b && b.c && b.c > 0) {
          eng.setReal(keyOf(inst), { price: b.c, prev: b.pc, high: b.h, low: b.l, open: b.o }, "Finnhub");
          ok++;
        } else if (b?.error) {
          lastErr = b.error;
          if (r.status === 401) break;
        }
        await sleep(300);
      }
      if (!alive) return;
      setReal((s) => ({
        ...s,
        us: ok > 0 ? "token" : "error",
        usAt: ok > 0 ? Date.now() : s.usAt,
        usMsg: ok > 0 ? `${ok} ativos EUA reais` : lastErr || "nenhum ativo elegível visível",
      }));
      setQuotes(eng.snapshot());
    };
    const first = window.setTimeout(run, 800);
    const id = window.setInterval(run, 60_000);
    return () => {
      alive = false;
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [finnToken, eng, wantedRef]);

  return { quotes, real, brapiToken, finnToken, setBrapiToken, setFinnToken };
}
