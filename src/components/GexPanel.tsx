import { useMemo, useState } from "react";
import type { Derived } from "@/engine/analysis";
import { fmtNum, fmtSigned } from "@/engine/format";
import type { GexLevels, Regime } from "@/engine/types";
import { cn } from "@/utils/cn";

interface Props {
  gex: GexLevels;
  d: Derived;
  onChange: (patch: Partial<GexLevels>) => void;
  onReset: () => void;
}

function GammaProfile({ gex, price, regime }: { gex: GexLevels; price: number; regime: Regime }) {
  const bars = useMemo(() => {
    const lo = Math.min(gex.putWall, price) - (gex.callWall - gex.putWall) * 0.25;
    const hi = Math.max(gex.callWall, price) + (gex.callWall - gex.putWall) * 0.25;
    const n = 21;
    const out: { k: number; g: number }[] = [];
    const sig = (hi - lo) / 7;
    for (let i = 0; i < n; i++) {
      const k = lo + ((hi - lo) * i) / (n - 1);
      const g =
        Math.exp(-Math.pow((k - gex.callWall) / sig, 2)) * 1.0 -
        Math.exp(-Math.pow((k - gex.putWall) / sig, 2)) * 0.9 +
        (k - gex.zeroGamma) / (hi - lo) * 0.35;
      out.push({ k, g });
    }
    return { out, lo, hi };
  }, [gex, price]);
  const maxG = Math.max(...bars.out.map((b) => Math.abs(b.g)), 0.01);
  const W = 100;
  const H = 46;
  const mid = H / 2;
  const xOf = (k: number) => ((k - bars.lo) / (bars.hi - bars.lo)) * W;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[46px] w-full" preserveAspectRatio="none">
      <line x1={0} x2={W} y1={mid} y2={mid} stroke="rgba(123,140,165,0.35)" strokeWidth={0.5} />
      {bars.out.map((b, i) => {
        const h = (Math.abs(b.g) / maxG) * (mid - 3);
        return (
          <rect
            key={i}
            x={xOf(b.k) - W / 21 / 2 + 0.4}
            width={W / 21 - 0.8}
            y={b.g >= 0 ? mid - h : mid}
            height={h}
            fill={b.g >= 0 ? "rgba(22,199,132,0.7)" : "rgba(234,57,67,0.7)"}
          />
        );
      })}
      <line x1={xOf(gex.zeroGamma)} x2={xOf(gex.zeroGamma)} y1={0} y2={H} stroke="#aebbce" strokeDasharray="1.5 1.5" strokeWidth={0.7} />
      <line x1={xOf(price)} x2={xOf(price)} y1={0} y2={H} stroke={regime === "positive" ? "#38bdf8" : "#f5b544"} strokeWidth={1.2} />
      <text x={xOf(price) + 1.5} y={6} fontSize={5} fill={regime === "positive" ? "#38bdf8" : "#f5b544"} fontFamily="JetBrains Mono, monospace">
        SPOT
      </text>
      <text x={1} y={H - 2} fontSize={4.5} fill="#ea3943" fontFamily="JetBrains Mono, monospace">
        PUT WALL
      </text>
      <text x={W - 1} y={H - 2} fontSize={4.5} fill="#16c784" textAnchor="end" fontFamily="JetBrains Mono, monospace">
        CALL WALL
      </text>
    </svg>
  );
}

function LevelRow({ label, value, dist, color, decimals, hit }: { label: string; value: number; dist: number; color: string; decimals: number; hit: boolean }) {
  return (
    <div className={cn("flex items-center justify-between rounded px-1.5 py-0.5", hit && "bg-ink-700/70 ring-1 ring-inset ring-gold/40")}>
      <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color }}>
        {label}
        {hit && <span className="ml-1 text-gold">● teste</span>}
      </span>
      <span className="num text-[11.5px] text-ink-100">
        {fmtNum(value, decimals)} <span className="text-[9.5px] text-ink-300">({fmtSigned(dist, 2)}%)</span>
      </span>
    </div>
  );
}

export function GexPanel({ gex, d, onChange, onReset }: Props) {
  const [edit, setEdit] = useState(false);
  const regime = d.regime;
  const dec = d.cfg.decimals;
  const pos = regime === "positive";
  const num = (v: string) => {
    const x = Number(v.replace(",", "."));
    return Number.isFinite(x) ? x : undefined;
  };
  return (
    <div className="panel flex h-full flex-col gap-1.5 p-2.5">
      <div className="flex items-center justify-between">
        <div className="panel-title">Mapa de Volatilidade & GEX</div>
        <div className="flex items-center gap-1">
          {gex.manual && <span className="chip bg-gold/15 text-gold">manual</span>}
          <button className="btn !px-2 !py-0.5 text-[10px]" onClick={() => setEdit((v) => !v)}>
            {edit ? "Fechar" : "Editar níveis"}
          </button>
        </div>
      </div>

      <div
        className={cn(
          "flex items-center justify-between rounded-md border px-2.5 py-1.5",
          pos ? "border-sky/40 bg-sky/10" : "border-down/40 bg-down/10",
        )}
      >
        <div>
          <div className={cn("text-[13px] font-extrabold tracking-wide", pos ? "text-sky" : "text-down")}>
            {pos ? "POSITIVE GAMMA" : "NEGATIVE GAMMA"}
          </div>
          <div className="text-[10px] leading-tight text-ink-200">
            {pos
              ? "Mercado travado · reversão à média · MMs seguram extremidades"
              : "Alta volatilidade · aceleração de tendência · MMs amplificam"}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[9.5px] uppercase tracking-wider text-ink-300">IV implícita</div>
          <div className={cn("num text-[15px] font-bold", gex.iv >= 22 ? "text-down" : gex.iv <= 12 ? "text-sky" : "text-ink-100")}>
            {fmtNum(gex.iv, 1)}%
          </div>
        </div>
      </div>

      {edit ? (
        <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
          {(
            [
              ["callWall", "Call Wall"],
              ["putWall", "Put Wall"],
              ["zeroGamma", "Zero Gamma"],
              ["iv", "IV (%)"],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex flex-col gap-0.5">
              <span className="text-ink-300">{label}</span>
              <input
                type="number"
                step={k === "iv" ? 0.5 : d.cfg.tick}
                className="num rounded border border-ink-500 bg-ink-900 px-1.5 py-1 text-ink-100 outline-none focus:border-sky"
                value={gex[k]}
                onChange={(e) => {
                  const v = num(e.target.value);
                  if (v !== undefined) onChange({ [k]: v, manual: true } as Partial<GexLevels>);
                }}
              />
            </label>
          ))}
          <label className="col-span-2 flex items-center justify-between gap-2">
            <span className="text-ink-300">Regime</span>
            <select
              className="rounded border border-ink-500 bg-ink-900 px-1.5 py-1 text-ink-100 outline-none"
              value={gex.regimeOverride ?? "auto"}
              onChange={(e) => onChange({ regimeOverride: e.target.value === "auto" ? null : (e.target.value as Regime), manual: true })}
            >
              <option value="auto">Auto (spot vs. Zero Gamma)</option>
              <option value="positive">Forçar Positive Gamma</option>
              <option value="negative">Forçar Negative Gamma</option>
            </select>
          </label>
          <div className="col-span-2 flex items-center justify-between">
            <span className="text-[9.5px] text-ink-400">Insira os níveis do Morning Call do dia.</span>
            <button className="btn !px-2 !py-0.5 text-[10px]" onClick={onReset}>
              Restaurar automático
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-0.5">
            <LevelRow label="Call Wall" value={gex.callWall} dist={d.gex.distCallPct} color="#ea3943" decimals={dec} hit={d.gex.nearCall} />
            <LevelRow label="Zero Gamma" value={gex.zeroGamma} dist={-d.gex.distZeroPct} color="#aebbce" decimals={dec} hit={d.gex.crossed !== 0} />
            <LevelRow label="Put Wall" value={gex.putWall} dist={-d.gex.distPutPct} color="#16c784" decimals={dec} hit={d.gex.nearPut} />
          </div>
          <GammaProfile gex={gex} price={d.price} regime={regime} />
        </>
      )}
    </div>
  );
}
