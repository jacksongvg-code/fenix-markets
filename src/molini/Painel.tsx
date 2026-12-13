import type { ReactNode } from "react";
import { cn } from "@/utils/cn";
import { BrokerBars, Gauge, LineChart, MultiLine, SplitBar, VBars } from "./charts";
import {
  fmt1,
  fmt2,
  fmtInt,
  fmtMoneyMi,
  fmtPct,
  fmtSigned,
  type AssetFlow,
  type DeskState,
  type Veredito,
} from "./data";

// ---------- moldura ----------
export function Card({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel p-2">
      <header className="mb-1.5 flex items-center justify-between gap-2">
        <h3 className="panel-title">{title}</h3>
        {right && <div className="text-[10px] text-ink-300">{right}</div>}
      </header>
      {children}
    </section>
  );
}

function QuoteHead({ a, lots }: { a: AssetFlow; lots: string }) {
  const chg = ((a.price - a.open) / a.open) * 100;
  const up = chg >= 0;
  const dec = a.price > 20000 ? 0 : 1;
  const px = a.price.toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return (
    <div className="panel flex items-center justify-between gap-2 p-2">
      <div>
        <div className="text-[13px] font-extrabold tracking-widest text-ink-100">
          {a.symbol} <span className="text-[10px] font-medium tracking-normal text-ink-300">· {a.name}</span>
        </div>
        <div className="num mt-0.5 text-[10px] text-ink-300">
          Fluxo estrang. <span className={cn("font-bold", a.flow >= 0 ? "text-up" : "text-down")}>{fmtMoneyMi(a.flow)}</span>
          <span className="mx-1.5 text-ink-500">|</span>
          Vol. <span className="text-ink-100">{fmtInt(a.buy + a.sell)} {lots}</span>
        </div>
      </div>
      <div className="text-right">
        <div className={cn("num text-[17px] leading-none font-bold", up ? "text-up" : "text-down")}>{px}</div>
        <div className={cn("num mt-1 text-[11px] font-semibold", up ? "text-up" : "text-down")}>{fmtPct(chg)}</div>
      </div>
    </div>
  );
}

// ---------- coluna de ativo (DÓLAR / ÍNDICE) ----------
export function AssetCol({ a, lots }: { a: AssetFlow; lots: string }) {
  const net = a.buy - a.sell;
  const nets = a.brokers.map((b) => ({ short: b.short, net: b.buy - b.sell, gringa: b.gringa }));
  const gringas = nets.filter((n) => a.brokers.find((b) => b.short === n.short)?.gringa);
  const gNet = gringas.reduce((x, n) => x + n.net, 0);
  const max = Math.max(1, ...nets.map((n) => Math.abs(n.net)));
  const fHist = a.flowHist;
  const fMin = Math.min(...fHist);
  const fMax = Math.max(...fHist);
  const ratio = a.flow / Math.max(Math.abs(fMin), Math.abs(fMax), 1);
  const dLast = a.deltaHist[a.deltaHist.length - 1];

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <QuoteHead a={a} lots={lots} />
      <Card title="Evolução do fluxo" right={<span className="num">acumulado · R$ mi</span>}>
        <div className="flex items-center gap-2">
          <Gauge ratio={ratio} label="saldo vs. banda do dia" value={fmtMoneyMi(a.flow)} />
          <div className="min-w-0 flex-1">
            <LineChart data={fHist} color={a.flow >= 0 ? "#16c784" : "#ea3943"} height={86} fill fmt={(v) => fmtMoneyMi(v)} />
            <div className="num mt-0.5 flex justify-between text-[9px] text-ink-400">
              <span>mín {fmtMoneyMi(fMin)}</span>
              <span>máx {fmtMoneyMi(fMax)}</span>
            </div>
          </div>
        </div>
      </Card>
      <Card title={`Agressões · ${lots}`} right={<span className={cn("num font-bold", net >= 0 ? "text-up" : "text-down")}>saldo {fmtSigned(net)}</span>}>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded border border-up/25 bg-up/[0.06] p-1.5 text-center">
            <div className="text-[9px] tracking-wider text-up/90 uppercase">Compra</div>
            <div className="num text-[15px] font-bold text-up">{fmtInt(a.buy)}</div>
          </div>
          <div className="rounded border border-down/25 bg-down/[0.06] p-1.5 text-center">
            <div className="text-[9px] tracking-wider text-down/90 uppercase">Venda</div>
            <div className="num text-[15px] font-bold text-down">{fmtInt(a.sell)}</div>
          </div>
        </div>
        <div className="mt-1.5">
          <SplitBar buy={a.buy} sell={a.sell} />
        </div>
      </Card>
      <Card title="Evolução das agressões" right={<span className={cn("num font-bold", dLast >= 0 ? "text-up" : "text-down")}>Δ {fmtSigned(Math.round(dLast))}</span>}>
        <LineChart data={a.deltaHist} color="#22d3ee" height={78} zeroLine fmt={(v) => `Δ ${fmtSigned(Math.round(v))}`} />
      </Card>
      <Card
        title="Corretoras · saldo do dia"
        right={
          <span className="num">
            gringas <span className={cn("font-bold", gNet >= 0 ? "text-up" : "text-down")}>{fmtSigned(Math.round(gNet))}</span>
          </span>
        }
      >
        <BrokerBars rows={[...nets].sort((x, y) => y.net - x.net)} max={max} />
        <div className="num mt-1.5 border-t border-ink-600 pt-1 text-right text-[10px] text-ink-300">
          Total {fmtInt(a.buy + a.sell)} {lots} · turnover
        </div>
      </Card>
    </div>
  );
}

// ---------- coluna central ----------
export function MacroCol({ s }: { s: DeskState }) {
  const dxy = s.dxy.data;
  const dxyLast = dxy[dxy.length - 1];
  const dxyChg = ((dxyLast - s.dxyOpen) / s.dxyOpen) * 100;
  const avg = (xs: { value: number }[]) => xs.reduce((a, b) => a + b.value, 0) / xs.length;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Card title="Blue chips WIN" right={<span className="num">peso × var%</span>}>
          <VBars items={s.blueChips} height={104} />
          <div className="num mt-1 border-t border-ink-600 pt-1 text-right text-[10px] text-ink-300">
            média <span className={cn("font-bold", avg(s.blueChips) >= 0 ? "text-up" : "text-down")}>{fmtPct(avg(s.blueChips))}</span>
          </div>
        </Card>
        <Card title="Mercados internacionais" right={<span className="num">à vista · %</span>}>
          <VBars items={s.internac} height={104} />
          <div className="num mt-1 border-t border-ink-600 pt-1 text-right text-[10px] text-ink-300">
            S&P500 <span className={cn("font-bold", s.internac[0].value >= 0 ? "text-up" : "text-down")}>{fmtPct(s.internac[0].value)}</span>
          </div>
        </Card>
      </div>
      <Card title="Moedas globais" right={<span className="num">base 100 · tempo real</span>}>
        <MultiLine series={s.moedas} height={118} />
      </Card>
      <Card
        title="DXY · Dollar Index"
        right={
          <span className="num">
            <span className="text-[13px] font-bold text-ink-100">{fmt2(dxyLast)}</span>{" "}
            <span className={cn("font-bold", dxyChg >= 0 ? "text-up" : "text-down")}>{fmtPct(dxyChg)}</span>
          </span>
        }
      >
        <LineChart data={dxy} color={dxyChg >= 0 ? "#16c784" : "#ea3943"} height={92} fill fmt={(v) => fmt2(v)} />
      </Card>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Card title="Juros · DI & Treasuries" right={<span className="num">% a.a.</span>}>
          <div className="flex flex-col">
            {s.dis.map((d) => (
              <div key={d.label} className="flex items-center justify-between border-b border-ink-700/60 py-1 text-[11px] last:border-0">
                <span className="font-semibold text-ink-200">{d.label}</span>
                <span className="num text-ink-100">
                  {fmt2(d.value)}%{" "}
                  <span className={cn("text-[10px] font-semibold", d.chg >= 0 ? "text-down" : "text-up")}>
                    {d.chg >= 0 ? "▲" : "▼"} {Math.abs(d.chg).toFixed(2).replace(".", ",")}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Commodities" right={<span className="num">spot</span>}>
          <div className="flex flex-col">
            {s.commods.map((c) => (
              <div key={c.label} className="flex items-center justify-between border-b border-ink-700/60 py-1 text-[11px] last:border-0">
                <span className="font-semibold text-ink-200">{c.label}</span>
                <span className="num text-ink-100">
                  {c.value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} <span className={cn("text-[10px] font-semibold", c.chg >= 0 ? "text-up" : "text-down")}>{fmtPct(c.chg)}</span>
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

// ---------- faixa de veredito ----------
export function VerdictStrip({ v }: { v: Veredito }) {
  const hot = v.conf >= 70;
  return (
    <div className={cn("panel flex flex-col gap-1.5 p-2.5 lg:flex-row lg:items-center", hot ? "border-up/40" : "border-gold/30")}>
      <div className="flex items-center gap-2 lg:min-w-[300px]">
        <span className={cn("chip", hot ? "bg-up/15 text-up" : "bg-gold/15 text-gold")}>Causa → Efeito</span>
        <div>
          <div className={cn("text-[13px] font-extrabold tracking-wide", hot ? "text-up" : "text-gold")}>{v.texto}</div>
          <div className="num text-[10px] text-ink-300">{v.detalhe}</div>
        </div>
      </div>
      <div className="grid flex-1 grid-cols-1 gap-1 sm:grid-cols-3">
        {[
          ["Macro global", v.macro],
          ["Fluxo WDO", v.fluxoDolar],
          ["Fluxo WIN", v.fluxoIndice],
        ].map(([k, val]) => (
          <div key={k} className="rounded border border-ink-600 bg-ink-850 px-2 py-1 text-[10.5px]">
            <span className="text-ink-400">{k}: </span>
            <span className="font-semibold text-ink-100">{val}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-ink-700">
          <div className={cn("h-full", hot ? "bg-up" : "bg-gold")} style={{ width: `${v.conf}%` }} />
        </div>
        <span className="num text-[12px] font-bold text-ink-100">{v.conf}%</span>
      </div>
    </div>
  );
}

export function ColHead({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="flex items-baseline justify-center gap-2 pt-0.5">
      <h2 className="text-[14px] font-extrabold tracking-[0.22em] text-ink-100">{children}</h2>
      {sub && <span className="num text-[11px] text-ink-300">{sub}</span>}
    </div>
  );
}

export function MiniStat({ k, v, tone }: { k: string; v: string; tone?: "up" | "down" }) {
  return (
    <span className="text-[10px] text-ink-300">
      {k}{" "}
      <span className={cn("num font-bold", tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink-100")}>{v}</span>
    </span>
  );
}

export { fmt1 };
