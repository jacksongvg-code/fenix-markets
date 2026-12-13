import { useEffect, useRef, useState } from "react";

/**
 * Cotações reais de APIs GRATUITAS, sem chave e com CORS liberado:
 *  - Coinbase exchange-rates  → câmbio (USD/BRL, EUR/USD, USD/MXN, USD/JPY)
 *  - Binance data-api (público) → BTCUSDT / ETHUSDT com variação 24h
 * Se alguma fonte falhar, o app continua funcionando com simulação.
 */

export interface LiveQuote {
  symbol: string;
  label: string;
  price: number;
  changePct: number | null; // null = sem referência ainda
  changeRef: "24h" | "sessão";
  decimals: number;
  source: string;
}

export type LiveStatus = "loading" | "live" | "partial" | "offline";

export interface LiveState {
  status: LiveStatus;
  quotes: LiveQuote[];
  updatedAt: number | null;
  usdbrl: number | null;
  eurusd: number | null;
  usdmxn: number | null;
}

const COINBASE = "https://api.coinbase.com/v2/exchange-rates?currency=USD";
const BINANCE = "https://data-api.binance.vision/api/v3/ticker/24hr?symbols=%5B%22BTCUSDT%22,%22ETHUSDT%22%5D";
const POLL_MS = 30_000;

async function getJson<T>(url: string, ms = 8000): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

interface CoinbaseResp {
  data: { rates: Record<string, string> };
}
interface BinanceTicker {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
}

export function useFreeQuotes(): LiveState {
  const [state, setState] = useState<LiveState>({
    status: "loading",
    quotes: [],
    updatedAt: null,
    usdbrl: null,
    eurusd: null,
    usdmxn: null,
  });
  const sessionOpen = useRef<Record<string, number>>({});

  useEffect(() => {
    let alive = true;

    const load = async () => {
      const [fx, cr] = await Promise.allSettled([getJson<CoinbaseResp>(COINBASE), getJson<BinanceTicker[]>(BINANCE)]);
      if (!alive) return;
      const quotes: LiveQuote[] = [];
      let usdbrl: number | null = null;
      let eurusd: number | null = null;
      let usdmxn: number | null = null;

      const sess = (sym: string, v: number) => {
        if (sessionOpen.current[sym] === undefined) sessionOpen.current[sym] = v;
        const o = sessionOpen.current[sym];
        return o ? ((v - o) / o) * 100 : null;
      };

      if (fx.status === "fulfilled") {
        const r = fx.value.data.rates;
        const brl = Number(r.BRL);
        const eur = Number(r.EUR);
        const mxn = Number(r.MXN);
        const jpy = Number(r.JPY);
        if (brl > 0) {
          usdbrl = brl;
          quotes.push({ symbol: "USDBRL", label: "Dólar/Real", price: brl, changePct: sess("USDBRL", brl), changeRef: "sessão", decimals: 4, source: "Coinbase" });
        }
        if (eur > 0) {
          eurusd = 1 / eur;
          quotes.push({ symbol: "EURUSD", label: "Euro/Dólar", price: eurusd, changePct: sess("EURUSD", eurusd), changeRef: "sessão", decimals: 4, source: "Coinbase" });
        }
        if (mxn > 0) {
          usdmxn = mxn;
          quotes.push({ symbol: "USDMXN", label: "Dólar/Peso MX", price: mxn, changePct: sess("USDMXN", mxn), changeRef: "sessão", decimals: 3, source: "Coinbase" });
        }
        if (jpy > 0) {
          quotes.push({ symbol: "USDJPY", label: "Dólar/Iene", price: jpy, changePct: sess("USDJPY", jpy), changeRef: "sessão", decimals: 2, source: "Coinbase" });
        }
      }
      if (cr.status === "fulfilled" && Array.isArray(cr.value)) {
        for (const t of cr.value) {
          quotes.push({
            symbol: t.symbol,
            label: t.symbol === "BTCUSDT" ? "Bitcoin" : "Ethereum",
            price: Number(t.lastPrice),
            changePct: Number(t.priceChangePercent),
            changeRef: "24h",
            decimals: t.symbol === "BTCUSDT" ? 0 : 1,
            source: "Binance",
          });
        }
      }

      const okFx = fx.status === "fulfilled";
      const okCr = cr.status === "fulfilled";
      setState((prev) => ({
        status: okFx && okCr ? "live" : okFx || okCr ? "partial" : prev.quotes.length ? "partial" : "offline",
        quotes: quotes.length ? quotes : prev.quotes,
        updatedAt: quotes.length ? Date.now() : prev.updatedAt,
        usdbrl: usdbrl ?? prev.usdbrl,
        eurusd: eurusd ?? prev.eurusd,
        usdmxn: usdmxn ?? prev.usdmxn,
      }));
    };

    load();
    const id = window.setInterval(load, POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  return state;
}
