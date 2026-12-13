const cache = new Map<number, Intl.NumberFormat>();

function nf(d: number): Intl.NumberFormat {
  let f = cache.get(d);
  if (!f) {
    f = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
    cache.set(d, f);
  }
  return f;
}

export function fmtNum(v: number, d = 0): string {
  if (!Number.isFinite(v)) return "—";
  return nf(d).format(v);
}

export function fmtSigned(v: number, d = 0): string {
  if (!Number.isFinite(v)) return "—";
  const s = v > 0 ? "+" : v < 0 ? "-" : "";
  return s + nf(d).format(Math.abs(v));
}

export function fmtPct(v: number, d = 2): string {
  return fmtSigned(v, d) + "%";
}

export function fmtBps(v: number): string {
  return fmtSigned(v, 1) + " bps";
}

export function fmtCompact(v: number, d = 1): string {
  const a = Math.abs(v);
  const s = v < 0 ? "-" : "";
  if (a >= 1_000_000) return s + fmtNum(a / 1_000_000, d) + "M";
  if (a >= 10_000) return s + fmtNum(a / 1000, d) + "k";
  return s + fmtNum(a, a < 10 && d > 0 ? d : 0);
}

export function fmtTime(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function fmtTimeS(ms: number): string {
  const d = new Date(ms);
  return `${fmtTime(ms)}:${String(d.getSeconds()).padStart(2, "0")}`;
}

export function dirLabel(d: number): string {
  return d > 0 ? "COMPRA" : d < 0 ? "VENDA" : "NEUTRO";
}
