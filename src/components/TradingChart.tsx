import { useCallback, useEffect, useRef, useState } from "react";
import type { Derived } from "@/engine/analysis";
import { fmtCompact, fmtNum, fmtSigned, fmtTime } from "@/engine/format";
import type { Candle, GexLevels } from "@/engine/types";

interface Props {
  candles: Candle[];
  d: Derived;
  gex: GexLevels;
}

const C = {
  bg: "#0a0f17",
  grid: "rgba(123,140,165,0.10)",
  axisText: "#7b8ca5",
  up: "#16c784",
  down: "#ea3943",
  vwap: "#a78bfa",
  poc: "#f5b544",
  va: "#38bdf8",
  call: "#ea3943",
  put: "#16c784",
  zero: "#aebbce",
  cvd: "#22d3ee",
  text: "#dfe6f0",
};

function niceStep(range: number, target: number, tick: number): number {
  const raw = range / target;
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9))));
  const candidates = [1, 2, 2.5, 5, 10].map((m) => m * pow);
  let step = candidates.find((s) => s >= raw) ?? candidates[candidates.length - 1];
  if (step < tick) step = tick;
  return step;
}

export function TradingChart({ candles, d, gex }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState({ count: 90, offset: 0 });
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ x: number; offset: number; moved: boolean } | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setSize({ w: Math.floor(r.width), h: Math.floor(r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // wheel zoom (listener nativo não-passivo para bloquear o scroll da página)
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = viewRef.current;
      const factor = e.deltaY > 0 ? 1.15 : 0.87;
      const count = Math.round(Math.min(240, Math.max(30, v.count * factor)));
      setView({ count, offset: Math.min(v.offset, Math.max(0, candles.length - count)) });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [candles.length]);

  const zoom = useCallback(
    (dir: 1 | -1) => {
      setView((v) => ({ ...v, count: Math.round(Math.min(240, Math.max(30, v.count * (dir > 0 ? 0.8 : 1.25)))) }));
    },
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || size.w < 10 || size.h < 10) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = size.w;
    const h = size.h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cfg = d.cfg;
    const dec = cfg.decimals;
    const fp = (v: number) => fmtNum(v, dec);

    // ---------- layout ----------
    const AXIS_W = 78;
    const TIME_H = 22;
    const plotW = w - AXIS_W;
    const plotH = h - TIME_H;
    const mainH = Math.floor(plotH * 0.6);
    const volH = Math.floor(plotH * 0.23);
    const rsiH = plotH - mainH - volH;
    const main = { y: 0, h: mainH };
    const vol = { y: mainH, h: volH };
    const rsiP = { y: mainH + volH, h: rsiH };

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);

    // ---------- visible window ----------
    const total = candles.length;
    const count = Math.min(view.count, total);
    const end = total - view.offset;
    const start = Math.max(0, end - count);
    const vis = candles.slice(start, end);
    if (!vis.length) return;
    const slot = plotW / count;
    const bodyW = Math.max(1.5, Math.min(slot * 0.66, 18));
    const xOf = (i: number) => (i - start) * slot + slot / 2;

    // ---------- main scale ----------
    let lo = Infinity;
    let hi = -Infinity;
    for (const c of vis) {
      if (c.low < lo) lo = c.low;
      if (c.high > hi) hi = c.high;
    }
    const pr = Math.max(hi - lo, cfg.tick * 10);
    const fitLo = lo - pr * 0.55;
    const fitHi = hi + pr * 0.55;
    const fitLevels = [d.vah, d.val, d.poc, gex.callWall, gex.putWall, gex.zeroGamma, d.plan?.stop, d.plan?.target1]
      .filter((v): v is number => typeof v === "number" && v >= fitLo && v <= fitHi);
    for (let i = start; i < end; i++) {
      const vw = d.vwap[i];
      if (vw >= fitLo && vw <= fitHi) fitLevels.push(vw);
    }
    for (const v of fitLevels) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const pad = (hi - lo) * 0.07;
    lo -= pad;
    hi += pad;
    const mTop = main.y + 10;
    const mBot = main.y + main.h - 8;
    const yOf = (p: number) => mTop + ((hi - p) / (hi - lo)) * (mBot - mTop);
    const pOf = (y: number) => hi - ((y - mTop) / (mBot - mTop)) * (hi - lo);

    ctx.font = "10px JetBrains Mono, ui-monospace, monospace";
    ctx.textBaseline = "middle";

    // ---------- grid + price axis ----------
    const step = niceStep(hi - lo, 7, cfg.tick);
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    ctx.fillStyle = C.axisText;
    ctx.textAlign = "left";
    for (let p = Math.ceil(lo / step) * step; p <= hi; p += step) {
      const y = Math.round(yOf(p)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotW, y);
      ctx.stroke();
      ctx.fillText(fp(p), plotW + 6, y);
    }
    // vertical grid
    const labelEvery = Math.max(1, Math.ceil(count / 8));
    for (let i = start; i < end; i++) {
      if ((i - start) % labelEvery !== 0) continue;
      const x = Math.round(xOf(i)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, plotH);
      ctx.stroke();
    }

    // ---------- volume profile (VPVR) ----------
    const prof = d.profile;
    const maxBarW = plotW * 0.26;
    for (const b of prof.bins) {
      if (b.top < lo || b.price > hi) continue;
      const y1 = yOf(b.top);
      const y2 = yOf(b.price);
      const bw = (b.volume / Math.max(prof.maxVol, 1e-9)) * maxBarW;
      const hgt = Math.max(1, y2 - y1 - 0.6);
      ctx.fillStyle = b.isPoc ? "rgba(245,181,68,0.55)" : b.inVA ? "rgba(56,189,248,0.22)" : "rgba(123,140,165,0.13)";
      ctx.fillRect(plotW - bw, y1, bw, hgt);
    }
    // value area shade
    ctx.fillStyle = "rgba(56,189,248,0.035)";
    ctx.fillRect(0, yOf(d.vah), plotW, yOf(d.val) - yOf(d.vah));

    // ---------- horizontal levels ----------
    const usedLeft: number[] = [];
    const usedRight: number[] = [];
    const placeLabel = (y: number, right: boolean) => {
      const used = right ? usedRight : usedLeft;
      let ly = y;
      for (let guard = 0; guard < 12; guard++) {
        const hit = used.find((u) => Math.abs(u - ly) < 14);
        if (hit === undefined) break;
        ly = hit + 14;
      }
      used.push(ly);
      return ly;
    };
    const drawLevel = (p: number, color: string, label: string, dash: number[], lw = 1, labelRight = false) => {
      if (p < lo || p > hi) return;
      const y = Math.round(yOf(p)) + 0.5;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotW, y);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!label) {
        ctx.restore();
        return;
      }
      const ly = placeLabel(y, labelRight);
      ctx.font = "600 9.5px JetBrains Mono, ui-monospace, monospace";
      const txt = `${label} ${fp(p)}`;
      const tw = ctx.measureText(txt).width + 8;
      const x0 = labelRight ? plotW - tw - 4 : 4;
      ctx.fillStyle = "rgba(10,15,23,0.85)";
      ctx.fillRect(x0, ly - 7, tw, 14);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, ly - 6.5, tw - 1, 13);
      ctx.fillStyle = color;
      ctx.textAlign = "left";
      ctx.fillText(txt, x0 + 4, ly);
      ctx.restore();
    };
    const offscreen = (p: number, color: string, label: string) => {
      if (p >= lo && p <= hi) return;
      const up = p > hi;
      const pct = ((p - d.price) / d.price) * 100;
      const txt = `${up ? "▲" : "▼"} ${label} ${fp(p)} (${fmtSigned(pct, 2)}%)`;
      ctx.save();
      ctx.font = "600 9.5px JetBrains Mono, ui-monospace, monospace";
      ctx.textAlign = "right";
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.9;
      ctx.fillText(txt, plotW - maxBarW - 8, up ? main.y + 12 : main.y + main.h - 12);
      ctx.restore();
    };
    drawLevel(d.vah, C.va, "VAH", [4, 3]);
    drawLevel(d.val, C.va, "VAL", [4, 3]);
    drawLevel(d.poc, C.poc, "POC", [], 1.2);
    drawLevel(gex.callWall, C.call, "CALL WALL", [8, 4], 1.4, true);
    drawLevel(gex.putWall, C.put, "PUT WALL", [8, 4], 1.4, true);
    drawLevel(gex.zeroGamma, C.zero, "ZERO Γ", [2, 3], 1, true);
    offscreen(gex.callWall, C.call, "CALL WALL");
    offscreen(gex.putWall, C.put, "PUT WALL");
    if (d.plan) {
      const known = [d.vah, d.val, d.poc, gex.callWall, gex.putWall, gex.zeroGamma, d.vwap[end - 1]];
      const dup = (p: number) => known.some((k) => Math.abs(k - p) <= cfg.tick * 2);
      drawLevel(d.plan.stop, "#ff7b86", dup(d.plan.stop) ? "" : "STOP", [2, 2], 1);
      drawLevel(d.plan.target1, "#5eead4", dup(d.plan.target1) ? "" : "ALVO 1", [2, 2], 1);
    }

    // ---------- VWAP ----------
    ctx.save();
    ctx.strokeStyle = C.vwap;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let started = false;
    for (let i = start; i < end; i++) {
      const v = d.vwap[i];
      const x = xOf(i);
      const y = yOf(v);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
    {
      const vwNow = d.vwap[end - 1];
      if (vwNow >= lo && vwNow <= hi) {
        const ly = placeLabel(Math.round(yOf(vwNow)) + 0.5, false);
        ctx.save();
        ctx.font = "600 9.5px JetBrains Mono, ui-monospace, monospace";
        ctx.fillStyle = C.vwap;
        ctx.textAlign = "left";
        ctx.fillText(`VWAP ${fp(vwNow)}`, 8, ly);
        ctx.restore();
      }
    }

    // ---------- candles ----------
    for (let i = start; i < end; i++) {
      const c = candles[i];
      const x = xOf(i);
      const upC = c.close >= c.open;
      const col = upC ? C.up : C.down;
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 1;
      const xw = Math.round(x) + 0.5;
      ctx.beginPath();
      ctx.moveTo(xw, yOf(c.high));
      ctx.lineTo(xw, yOf(c.low));
      ctx.stroke();
      const yo = yOf(c.open);
      const yc = yOf(c.close);
      const top = Math.min(yo, yc);
      const hh = Math.max(1, Math.abs(yc - yo));
      ctx.fillRect(x - bodyW / 2, top, bodyW, hh);
    }

    // ---------- absorption marks ----------
    for (const mk of d.absorptionMarks) {
      if (mk.idx < start || mk.idx >= end) continue;
      const c = candles[mk.idx];
      const x = xOf(mk.idx);
      const y = mk.dir > 0 ? yOf(c.low) + 9 : yOf(c.high) - 9;
      ctx.save();
      ctx.fillStyle = mk.dir > 0 ? C.up : C.down;
      ctx.beginPath();
      if (mk.dir > 0) {
        ctx.moveTo(x, y - 5);
        ctx.lineTo(x - 4.5, y + 3);
        ctx.lineTo(x + 4.5, y + 3);
      } else {
        ctx.moveTo(x, y + 5);
        ctx.lineTo(x - 4.5, y - 3);
        ctx.lineTo(x + 4.5, y - 3);
      }
      ctx.closePath();
      ctx.fill();
      ctx.font = "700 8px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("A", x, mk.dir > 0 ? y + 11 : y - 11);
      ctx.restore();
    }

    // ---------- last price ----------
    {
      const last = candles[total - 1];
      const y = yOf(last.close);
      if (y >= mTop - 8 && y <= mBot + 8) {
        const col = last.close >= last.open ? C.up : C.down;
        ctx.save();
        ctx.strokeStyle = col;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(0, Math.round(y) + 0.5);
        ctx.lineTo(plotW, Math.round(y) + 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        ctx.fillRect(plotW + 1, y - 9, AXIS_W - 2, 18);
        ctx.fillStyle = "#04070c";
        ctx.font = "700 10.5px JetBrains Mono, ui-monospace, monospace";
        ctx.textAlign = "left";
        ctx.fillText(fp(last.close), plotW + 6, y);
        ctx.restore();
      }
    }

    // ---------- pane separators & labels ----------
    const sep = (y: number) => {
      ctx.strokeStyle = "rgba(123,140,165,0.3)";
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    };
    sep(vol.y);
    sep(rsiP.y);
    sep(plotH);

    // ---------- volume + delta pane ----------
    let maxVol = 0;
    for (const c of vis) if (c.volume > maxVol) maxVol = c.volume;
    maxVol = Math.max(maxVol, 1e-9);
    const vTop = vol.y + 16;
    const vBot = vol.y + vol.h - 4;
    const vH = vBot - vTop;
    for (let i = start; i < end; i++) {
      const c = candles[i];
      const x = xOf(i);
      const upC = c.close >= c.open;
      const hv = (c.volume / maxVol) * vH;
      ctx.fillStyle = upC ? "rgba(22,199,132,0.28)" : "rgba(234,57,67,0.28)";
      ctx.fillRect(x - bodyW / 2, vBot - hv, bodyW, hv);
      const hd = (Math.abs(c.delta) / maxVol) * vH;
      ctx.fillStyle = c.delta >= 0 ? C.up : C.down;
      ctx.fillRect(x - bodyW * 0.25, vBot - hd, bodyW * 0.5, hd);
    }
    // avg volume line (20)
    ctx.save();
    ctx.strokeStyle = "rgba(245,181,68,0.7)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    let st2 = false;
    for (let i = start; i < end; i++) {
      const from = Math.max(0, i - 20);
      const seg = candles.slice(from, i);
      if (seg.length < 5) continue;
      const av = seg.reduce((a, c) => a + c.volume, 0) / seg.length;
      const y = vBot - (av / maxVol) * vH;
      if (!st2) {
        ctx.moveTo(xOf(i), y);
        st2 = true;
      } else ctx.lineTo(xOf(i), y);
    }
    ctx.stroke();
    ctx.restore();
    // CVD line (janela visível)
    {
      let cum = 0;
      const cvd: number[] = [];
      for (let i = start; i < end; i++) {
        cum += candles[i].delta;
        cvd.push(cum);
      }
      const cmin = Math.min(...cvd, 0);
      const cmax = Math.max(...cvd, 0);
      const cr = Math.max(cmax - cmin, 1e-9);
      ctx.save();
      ctx.strokeStyle = C.cvd;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      cvd.forEach((v, k) => {
        const x = xOf(start + k);
        const y = vBot - ((v - cmin) / cr) * vH * 0.9 - vH * 0.05;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }
    {
      const last = candles[total - 1];
      ctx.save();
      ctx.font = "600 9.5px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = C.axisText;
      ctx.fillText("VOLUME + DELTA (Saldo de Agressão) · CVD", 6, vol.y + 8);
      ctx.textAlign = "right";
      ctx.font = "600 9.5px JetBrains Mono, ui-monospace, monospace";
      ctx.fillStyle = last.delta >= 0 ? C.up : C.down;
      ctx.fillText(`Δ ${fmtSigned(last.delta, cfg.qtyDecimals)}  ·  Vol ${fmtCompact(last.volume)}  ·  ${fmtNum(last.volume / Math.max(d.avgVol * Math.max(0.3, 1), 1e-9), 1)}x média`, plotW - 4, vol.y + 8);
      ctx.restore();
    }

    // ---------- RSI pane ----------
    const rTop = rsiP.y + 14;
    const rBot = rsiP.y + rsiP.h - 4;
    const rY = (v: number) => rBot - (v / 100) * (rBot - rTop);
    ctx.fillStyle = "rgba(234,57,67,0.07)";
    ctx.fillRect(0, rY(100), plotW, rY(70) - rY(100));
    ctx.fillStyle = "rgba(22,199,132,0.07)";
    ctx.fillRect(0, rY(30), plotW, rY(0) - rY(30));
    ctx.save();
    ctx.setLineDash([3, 3]);
    for (const lv of [30, 50, 70]) {
      ctx.strokeStyle = lv === 50 ? "rgba(174,187,206,0.35)" : "rgba(123,140,165,0.3)";
      ctx.beginPath();
      ctx.moveTo(0, Math.round(rY(lv)) + 0.5);
      ctx.lineTo(plotW, Math.round(rY(lv)) + 0.5);
      ctx.stroke();
      ctx.fillStyle = C.axisText;
      ctx.textAlign = "left";
      ctx.fillText(String(lv), plotW + 6, rY(lv));
    }
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = C.vwap;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let rs = false;
    for (let i = start; i < end; i++) {
      const v = d.rsi[i];
      if (v == null) continue;
      const x = xOf(i);
      const y = rY(v);
      if (!rs) {
        ctx.moveTo(x, y);
        rs = true;
      } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
    {
      const v = d.rsiNow;
      const y = rY(v);
      const col = v >= 70 ? C.down : v <= 30 ? C.up : C.vwap;
      ctx.fillStyle = col;
      ctx.fillRect(plotW + 1, y - 8, AXIS_W - 2, 16);
      ctx.fillStyle = "#04070c";
      ctx.font = "700 10px JetBrains Mono, ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.fillText(fmtNum(v, 1), plotW + 6, y);
      ctx.font = "600 9.5px Inter, sans-serif";
      ctx.fillStyle = C.axisText;
      ctx.fillText("IFR (14) · Força / Divergência de momentum", 6, rsiP.y + 7);
      if (d.ifr.divergence) {
        ctx.textAlign = "right";
        ctx.fillStyle = d.ifr.divergence === "altista" ? C.up : C.down;
        ctx.font = "700 9.5px Inter, sans-serif";
        ctx.fillText(`DIVERGÊNCIA ${d.ifr.divergence.toUpperCase()}`, plotW - 4, rsiP.y + 7);
      }
    }

    // ---------- time axis ----------
    ctx.fillStyle = C.axisText;
    ctx.font = "10px JetBrains Mono, ui-monospace, monospace";
    ctx.textAlign = "center";
    for (let i = start; i < end; i++) {
      if ((i - start) % labelEvery !== 0) continue;
      ctx.fillText(fmtTime(candles[i].time), xOf(i), plotH + TIME_H / 2);
    }

    // ---------- crosshair ----------
    let infoIdx = total - 1;
    if (hover && hover.x >= 0 && hover.x <= plotW && hover.y >= 0 && hover.y <= plotH) {
      const idx = Math.min(end - 1, Math.max(start, start + Math.floor(hover.x / slot)));
      infoIdx = idx;
      const x = Math.round(xOf(idx)) + 0.5;
      ctx.save();
      ctx.strokeStyle = "rgba(223,230,240,0.45)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, plotH);
      ctx.moveTo(0, Math.round(hover.y) + 0.5);
      ctx.lineTo(plotW, Math.round(hover.y) + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
      // y label
      let lbl = "";
      if (hover.y >= main.y && hover.y <= main.y + main.h) lbl = fp(pOf(hover.y));
      else if (hover.y >= rsiP.y) lbl = fmtNum(((rBot - hover.y) / (rBot - rTop)) * 100, 1);
      else lbl = fmtCompact(((vBot - hover.y) / vH) * maxVol);
      ctx.fillStyle = "#2b3a4e";
      ctx.fillRect(plotW + 1, hover.y - 8, AXIS_W - 2, 16);
      ctx.fillStyle = C.text;
      ctx.font = "600 10px JetBrains Mono, ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.fillText(lbl, plotW + 6, hover.y);
      // time label
      const tt = fmtTime(candles[idx].time);
      const tw = ctx.measureText(tt).width + 10;
      ctx.fillStyle = "#2b3a4e";
      ctx.fillRect(x - tw / 2, plotH + 2, tw, TIME_H - 4);
      ctx.fillStyle = C.text;
      ctx.textAlign = "center";
      ctx.fillText(tt, x, plotH + TIME_H / 2);
      ctx.restore();
    }

    // ---------- info box ----------
    {
      const c = candles[infoIdx];
      const upC = c.close >= c.open;
      const col = upC ? C.up : C.down;
      const rv = d.avgVol > 0 ? c.volume / d.avgVol : 0;
      const items: [string, string, string][] = [
        ["O", fp(c.open), C.text],
        ["H", fp(c.high), C.text],
        ["L", fp(c.low), C.text],
        ["C", fp(c.close), col],
        ["Vol", `${fmtCompact(c.volume)} (${fmtNum(rv, 1)}x)`, rv >= 1.5 ? C.poc : C.text],
        ["Δ", fmtSigned(c.delta, cfg.qtyDecimals), c.delta >= 0 ? C.up : C.down],
        ["IFR", d.rsi[infoIdx] != null ? fmtNum(d.rsi[infoIdx] as number, 1) : "—", C.vwap],
        ["VWAP", fp(d.vwap[infoIdx]), C.vwap],
      ];
      ctx.save();
      ctx.font = "600 10px JetBrains Mono, ui-monospace, monospace";
      let x = 8;
      const y = main.y + main.h - 18;
      const boxW = items.reduce((a, [k, v]) => a + ctx.measureText(`${k} ${v}`).width + 14, 0) + 90;
      ctx.fillStyle = "rgba(10,15,23,0.78)";
      ctx.fillRect(2, y - 10, Math.min(boxW, plotW - 4), 20);
      ctx.fillStyle = C.axisText;
      ctx.textAlign = "left";
      ctx.fillText(`${fmtTime(c.time)} · ${cfg.id} 1m`, x, y);
      x += ctx.measureText(`${fmtTime(c.time)} · ${cfg.id} 1m`).width + 14;
      for (const [k, v, colr] of items) {
        if (x > plotW - 60) break;
        ctx.fillStyle = C.axisText;
        ctx.fillText(k, x, y);
        x += ctx.measureText(k).width + 4;
        ctx.fillStyle = colr;
        ctx.fillText(v, x, y);
        x += ctx.measureText(v).width + 12;
      }
      ctx.restore();
    }
  }, [candles, d, gex, size, view, hover]);

  // ---------- pointer events (hover + drag/pan) ----------
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = { x: e.clientX - rect.left, offset: view.offset, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setHover({ x, y });
    const dr = dragRef.current;
    if (dr) {
      const plotW = size.w - 78;
      const slot = plotW / Math.min(view.count, candles.length);
      const dCandles = Math.round((x - dr.x) / slot);
      if (Math.abs(dCandles) >= 1) {
        dr.moved = true;
        const maxOff = Math.max(0, candles.length - view.count);
        setView((v) => ({ ...v, offset: Math.min(maxOff, Math.max(0, dr.offset + dCandles)) }));
      }
    }
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
  };

  return (
    <div ref={wrapRef} className="relative h-full w-full select-none overflow-hidden rounded-md">
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-crosshair touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => {
          setHover(null);
          dragRef.current = null;
        }}
      />
      <div className="absolute top-1 right-1 flex items-center gap-0.5">
        <button className="btn !px-1.5 !py-0 text-[11px] leading-5" onClick={() => zoom(1)} title="Zoom in">
          +
        </button>
        <button className="btn !px-1.5 !py-0 text-[11px] leading-5" onClick={() => zoom(-1)} title="Zoom out">
          −
        </button>
        {view.offset > 0 && (
          <button className="btn !px-1.5 !py-0 text-[11px] leading-5" onClick={() => setView((v) => ({ ...v, offset: 0 }))} title="Ir para o último candle">
            ⟫
          </button>
        )}
      </div>
    </div>
  );
}
