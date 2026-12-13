import { useId, useState } from "react";
import { cn } from "@/utils/cn";
import type { LineSeries } from "./data";

// ---------- Linha única com tooltip ----------
export function LineChart({
  data,
  color,
  height = 92,
  fill = false,
  zeroLine = false,
  fmt,
  showLast = true,
}: {
  data: number[];
  color: string;
  height?: number;
  fill?: boolean;
  zeroLine?: boolean;
  fmt?: (v: number) => string;
  showLast?: boolean;
}) {
  const gid = useId();
  const [hov, setHov] = useState<number | null>(null);
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pad = (max - min) * 0.12 || Math.abs(max) * 0.05 || 1;
  const lo = min - pad;
  const hi = max + pad;
  const W = 300;
  const H = 100;
  const px = (i: number) => (i / (data.length - 1)) * W;
  const py = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const pts = data.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(" ");
  const last = data[data.length - 1];
  const up = last >= data[0];
  const zeroY = zeroLine && lo < 0 && hi > 0 ? py(0) : null;

  return (
    <div
      className="relative w-full cursor-crosshair"
      style={{ height }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const idx = Math.round(((e.clientX - r.left) / r.width) * (data.length - 1));
        setHov(Math.max(0, Math.min(data.length - 1, idx)));
      }}
      onMouseLeave={() => setHov(null)}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full">
        {fill && (
          <>
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.35" />
                <stop offset="100%" stopColor={color} stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <polygon points={`0,${H} ${pts} ${W},${H}`} fill={`url(#${gid})`} />
          </>
        )}
        {zeroY !== null && (
          <line x1={0} x2={W} y1={zeroY} y2={zeroY} stroke="#4a5c78" strokeWidth={0.6} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        )}
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="#1b2432" strokeWidth={0.7} vectorEffect="non-scaling-stroke" />
        ))}
        <polyline points={pts} fill="none" stroke={color} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <circle cx={px(data.length - 1)} cy={py(last)} r={2.4} fill={color} />
        {hov !== null && (
          <line x1={px(hov)} x2={px(hov)} y1={0} y2={H} stroke="#dfe6f0" strokeWidth={0.7} strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      {hov !== null && fmt && (
        <div
          className="num pointer-events-none absolute -top-1 rounded border border-ink-500 bg-ink-950/95 px-1.5 py-0.5 text-[10px] text-ink-100"
          style={{ left: `${(hov / (data.length - 1)) * 100}%`, transform: "translateX(-50%)" }}
        >
          {fmt(data[hov])}
        </div>
      )}
      {showLast && (
        <div className={cn("num absolute right-1 bottom-0.5 text-[10px] font-semibold", up ? "text-up" : "text-down")}>
          {fmt ? fmt(last) : last.toFixed(2)}
        </div>
      )}
    </div>
  );
}

// ---------- Múltiplas linhas normalizadas (base 100) ----------
export function MultiLine({ series, height = 120 }: { series: LineSeries[]; height?: number }) {
  const [hov, setHov] = useState<number | null>(null);
  const n = series[0]?.data.length ?? 0;
  const norm = series.map((s) => {
    const b = s.data[0] || 1;
    return s.data.map((v) => ((v - b) / b) * 100);
  });
  const all = norm.flat();
  const min = Math.min(...all, 0);
  const max = Math.max(...all, 0);
  const pad = (max - min) * 0.15 || 0.1;
  const lo = min - pad;
  const hi = max + pad;
  const W = 300;
  const H = 100;
  const px = (i: number) => (i / (n - 1)) * W;
  const py = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const zeroY = lo < 0 && hi > 0 ? py(0) : null;

  return (
    <div>
      <div
        className="relative w-full cursor-crosshair"
        style={{ height }}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setHov(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))));
        }}
        onMouseLeave={() => setHov(null)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full">
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="#1b2432" strokeWidth={0.7} vectorEffect="non-scaling-stroke" />
          ))}
          {zeroY !== null && (
            <line x1={0} x2={W} y1={zeroY} y2={zeroY} stroke="#4a5c78" strokeWidth={0.7} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          )}
          {norm.map((d, k) => (
            <polyline
              key={series[k].label}
              points={d.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(" ")}
              fill="none"
              stroke={series[k].color}
              strokeWidth={k === 0 ? 1.5 : 1.1}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              opacity={hov === null ? 1 : 0.9}
            />
          ))}
        </svg>
      </div>
      <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5">
        {series.map((s) => {
          const v = s.data[hov ?? n - 1];
          const chg = ((v - s.data[0]) / (s.data[0] || 1)) * 100;
          return (
            <div key={s.label} className="flex items-center justify-between text-[10px]">
              <span className="flex items-center gap-1.5 text-ink-300">
                <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
                {s.label}
              </span>
              <span className="num text-ink-100">
                {v.toLocaleString("pt-BR", { maximumFractionDigits: v > 20 ? 2 : 4 })}{" "}
                <span className={cn("font-semibold", chg >= 0 ? "text-up" : "text-down")}>
                  {chg >= 0 ? "+" : "−"}
                  {Math.abs(chg).toFixed(2).replace(".", ",")}%
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Barras verticais (estilo Blue Chips / Mercados) ----------
export function VBars({ items, height = 96, hideLabels = false }: { items: { label: string; value: number; sub?: string }[]; height?: number; hideLabels?: boolean }) {
  const max = Math.max(0.5, ...items.map((i) => Math.abs(i.value)));
  return (
    <div>
      <div className="relative flex items-stretch gap-1" style={{ height }}>
        <div className="pointer-events-none absolute top-1/2 right-0 left-0 border-t border-dashed border-ink-500/70" />
        {items.map((it) => {
          const h = Math.max(4, (Math.abs(it.value) / max) * 46);
          const up = it.value >= 0;
          return (
            <div key={it.label} title={`${it.label}: ${it.value >= 0 ? "+" : "−"}${Math.abs(it.value).toFixed(2).replace(".", ",")}%`} className="relative flex min-w-0 flex-1 flex-col items-center justify-center">
              <div className="relative h-full w-full">
                <div
                  className={cn("absolute left-1/2 w-[62%] max-w-[22px] -translate-x-1/2 rounded-[2px]", up ? "bg-up/85" : "bg-down/85")}
                  style={up ? { bottom: "50%", height: `${h}%` } : { top: "50%", height: `${h}%` }}
                />
              </div>
              {!hideLabels && <span className="mt-0.5 w-full truncate text-center text-[8px] font-semibold tracking-wide text-ink-300">{it.label}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Semáforo / gauge de fluxo ----------
export function Gauge({ ratio, label, value, compact = false }: { ratio: number; label: string; value: string; compact?: boolean }) {
  const r = Math.max(-1, Math.min(1, ratio));
  const ang = (r * 90 * Math.PI) / 180;
  const cx = 60;
  const cy = 56;
  const R = 44;
  const nx = cx + R * Math.sin(ang);
  const ny = cy - R * Math.cos(ang);
  const col = r > 0.15 ? "#16c784" : r < -0.15 ? "#ea3943" : "#7b8ca5";
  return (
    <div className={cn("flex shrink-0 flex-col items-center", compact ? "w-full" : "w-[104px]")}>
      <svg viewBox="0 0 120 66" className="w-full">
        <path d="M 16 56 A 44 44 0 0 1 104 56" fill="none" stroke="#223042" strokeWidth="9" strokeLinecap="round" />
        <path
          d={r >= 0 ? `M 60 56 A 44 44 0 0 1 ${104 - (1 - r) * 0} 56` : `M 60 56 A 44 44 0 0 0 16 56`}
          fill="none"
          stroke={col}
          strokeWidth="9"
          strokeLinecap="round"
          opacity={0.9}
          style={{ display: Math.abs(r) < 0.03 ? "none" : undefined }}
        />
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#dfe6f0" strokeWidth="2" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="4" fill="#dfe6f0" />
      </svg>
      <div className={cn("num -mt-1 w-full truncate text-center font-bold", compact ? "text-[9.5px]" : "text-[11px]")} style={{ color: col }}>
        {value}
      </div>
      {!compact && <div className="text-center text-[8.5px] leading-tight text-ink-300">{label}</div>}
    </div>
  );
}

// ---------- Barra dividida compra x venda ----------
export function SplitBar({ buy, sell }: { buy: number; sell: number }) {
  const t = buy + sell || 1;
  const pb = (buy / t) * 100;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-ink-700">
      <div className="flex h-full w-full">
        <div className="h-full bg-up" style={{ width: `${pb}%` }} />
        <div className="h-full bg-down" style={{ width: `${100 - pb}%` }} />
      </div>
    </div>
  );
}

// ---------- Ranking horizontal de corretoras ----------
export function BrokerBars({ rows, max }: { rows: { short: string; net: number; gringa: boolean }[]; max: number }) {
  return (
    <div className="flex flex-col gap-[3px]">
      {rows.map((r) => {
        const w = Math.max(2, (Math.abs(r.net) / (max || 1)) * 50);
        const up = r.net >= 0;
        return (
          <div key={r.short} className="grid grid-cols-[44px_1fr_64px] items-center gap-1.5">
            <span className={cn("truncate text-[10px] font-bold", r.gringa ? "text-sky" : "text-ink-300")}>{r.short}</span>
            <div className="relative h-[9px] rounded-sm bg-ink-700/60">
              <div className="absolute top-0 bottom-0 left-1/2 w-px bg-ink-400/70" />
              <div
                className={cn("absolute top-[1px] bottom-[1px] rounded-sm", up ? "bg-up/90" : "bg-down/90")}
                style={up ? { left: "50%", width: `${w}%` } : { right: "50%", width: `${w}%` }}
              />
            </div>
            <span className={cn("num text-right text-[10px] font-semibold", up ? "text-up" : "text-down")}>
              {up ? "+" : "−"}
              {Math.abs(Math.round(r.net)).toLocaleString("pt-BR")}
            </span>
          </div>
        );
      })}
    </div>
  );
}
