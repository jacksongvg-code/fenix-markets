import type { Derived } from "@/engine/analysis";
import { cn } from "@/utils/cn";

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 180) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const s = polar(cx, cy, r, a0);
  const e = polar(cx, cy, r, a1);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}

export function ConfluenceGauge({ d }: { d: Derived }) {
  const { total, causa, efeito, parts, label } = d.confluence;
  const color = total >= 70 ? "#16c784" : total >= 40 ? "#f5b544" : "#ea3943";
  const cx = 70;
  const cy = 62;
  const r = 52;
  const ang = (total / 100) * 180;
  const needle = polar(cx, cy, r - 6, ang);
  const dirTxt = d.dir > 0 ? "COMPRA" : d.dir < 0 ? "VENDA" : "SEM DIREÇÃO";
  return (
    <div className="panel flex h-full flex-col gap-1.5 p-2.5">
      <div className="flex items-center justify-between">
        <div className="panel-title">Termômetro de Confluência</div>
        <span className="text-[9.5px] text-ink-300">Causa × Efeito</span>
      </div>
      <div className="flex items-center gap-2">
        <svg viewBox="0 0 140 72" className="h-[72px] w-[140px] shrink-0">
          <path d={arc(cx, cy, r, 0, 72)} stroke="rgba(234,57,67,0.35)" strokeWidth={9} fill="none" strokeLinecap="butt" />
          <path d={arc(cx, cy, r, 72, 126)} stroke="rgba(245,181,68,0.35)" strokeWidth={9} fill="none" />
          <path d={arc(cx, cy, r, 126, 180)} stroke="rgba(22,199,132,0.35)" strokeWidth={9} fill="none" />
          <path d={arc(cx, cy, r, 0, Math.max(ang, 0.5))} stroke={color} strokeWidth={9} fill="none" />
          <line x1={cx} y1={cy} x2={needle.x} y2={needle.y} stroke="#dfe6f0" strokeWidth={2} strokeLinecap="round" />
          <circle cx={cx} cy={cy} r={3.5} fill="#dfe6f0" />
          <text x={cx} y={cy - 14} textAnchor="middle" fontSize={20} fontWeight={800} fill={color} fontFamily="JetBrains Mono, monospace">
            {total}%
          </text>
          <text x={8} y={70} fontSize={6.5} fill="#7b8ca5" fontFamily="Inter, sans-serif">
            0
          </text>
          <text x={132} y={70} fontSize={6.5} fill="#7b8ca5" textAnchor="end" fontFamily="Inter, sans-serif">
            100
          </text>
        </svg>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="text-[11px] font-extrabold tracking-wide" style={{ color }}>
            {label}
          </div>
          <div className={cn("text-[10.5px] font-semibold", d.dir > 0 ? "text-up" : d.dir < 0 ? "text-down" : "text-ink-300")}>
            Viés: {dirTxt} {d.cfg.id}
          </div>
          <Bar label="Causa (Macro + GEX)" v={causa} max={50} color="#38bdf8" />
          <Bar label="Efeito (Valor + Wyckoff + IFR + Fluxo)" v={efeito} max={50} color="#a78bfa" />
        </div>
      </div>
      <div className="flex flex-wrap gap-1">
        {parts.map((p) => {
          const pct = p.score / p.max;
          return (
            <span
              key={p.label}
              className={cn(
                "chip border",
                pct >= 0.99 ? "border-up/40 bg-up/10 text-up" : pct > 0 ? "border-gold/40 bg-gold/10 text-gold" : "border-ink-600 bg-ink-850 text-ink-400",
              )}
            >
              {p.label} {p.score}/{p.max}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Bar({ label, v, max, color }: { label: string; v: number; max: number; color: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex justify-between text-[9.5px] text-ink-300">
        <span className="truncate">{label}</span>
        <span className="num">
          {v}/{max}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(v / max) * 100}%`, background: color }} />
      </div>
    </div>
  );
}
