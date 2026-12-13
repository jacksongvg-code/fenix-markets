import { ASSETS, roundTick } from "./assets";
import { fmtBps, fmtNum, fmtSigned } from "./format";
import { atr as calcAtr, rsi as calcRsi, volumeProfile, vwap as calcVwap, type Profile } from "./indicators";
import type { AssetConfig, Dir, EngineSnapshot, Regime } from "./types";

export type Zone = "acima_vah" | "vah" | "poc" | "val" | "abaixo_val" | "vwap" | "dentro";
export type WyType = "absorcao" | "rejeicao" | "esforco_resultado" | "esforco_sem_resultado" | "sem_esforco" | "neutro";

export interface ChecklistItem {
  key: string;
  title: string;
  ok: boolean;
  detail: string;
}

export interface ConfluencePart {
  label: string;
  score: number;
  max: number;
  group: "causa" | "efeito";
}

export interface Derived {
  cfg: AssetConfig;
  price: number;
  change: number;
  changePct: number;
  vwap: number[];
  vwapNow: number;
  rsi: (number | null)[];
  rsiNow: number;
  rsiPrev: number;
  profile: Profile;
  vah: number;
  val: number;
  poc: number;
  vaW: number;
  atr: number;
  avgVol: number;
  regime: Regime;
  macro: {
    dUs: number;
    dDx: number;
    usDir: Dir;
    dxDir: Dir;
    bias: Dir;
    strength: 0 | 1 | 2;
    conflict: boolean;
    text: string;
    globalText: string;
  };
  location: { zone: Zone; text: string; atExtremity: boolean; nearPoc: boolean; stretched: boolean; tag: string };
  wyckoff: { type: WyType; dir: Dir; relVol: number; ok: boolean; text: string; idx: number };
  ifr: { value: number; divergence: "altista" | "baixista" | null; ok: boolean; text: string; state: string };
  gex: { nearCall: boolean; nearPut: boolean; crossed: Dir; aligned: boolean; ok: boolean; text: string; distCallPct: number; distPutPct: number; distZeroPct: number };
  flow: { foreignNet: number; localNet: number; dir: Dir; expected: Dir; aligned: boolean; text: string };
  dir: Dir;
  checklist: ChecklistItem[];
  passed: number;
  triggered: boolean;
  plan: { entry: number; stop: number; target1: number; target2: number; rr: number; caution: string | null } | null;
  confluence: { total: number; causa: number; efeito: number; parts: ConfluencePart[]; label: string };
  absorptionMarks: { idx: number; dir: Dir }[];
}

const sgn = (x: number): Dir => (x > 0 ? 1 : x < 0 ? -1 : 0);

export function analyze(snap: EngineSnapshot): Derived {
  const cfg = ASSETS[snap.asset];
  const c = snap.candles;
  const n = c.length;
  const last = c[n - 1];
  const price = last.close;
  const closes = c.map((x) => x.close);
  const rsiArr = calcRsi(closes, 14);
  const vwapArr = calcVwap(c);
  const profile = volumeProfile(c, cfg.tick);
  const atr = calcAtr(c, 20);
  const closedVols = c.slice(Math.max(0, n - 21), n - 1).map((x) => x.volume);
  const avgVol = closedVols.length ? closedVols.reduce((a, b) => a + b, 0) / closedVols.length : last.volume || 1;
  const vaW = Math.max(profile.vah - profile.val, atr * 3);
  const tol = Math.max(vaW * 0.12, cfg.tick * 3);
  const regime: Regime = snap.gex.regimeOverride ?? (price >= snap.gex.zeroGamma ? "positive" : "negative");
  const q = snap.quotes[snap.asset];
  const fp = (v: number) => fmtNum(v, cfg.decimals);

  // ---------- MACRO ----------
  const m = snap.macro;
  const dUs = (m.us10y.value - m.us10y.open) * 100;
  const dDx = m.dxy.value - m.dxy.open;
  const usDir: Dir = Math.abs(dUs) >= 2 ? sgn(dUs) : 0;
  const dxDir: Dir = Math.abs(dDx) >= 0.1 ? sgn(dDx) : 0;
  const impUs = (cfg.corrUs10y * usDir) as Dir;
  const impDx = (cfg.corrDxy * dxDir) as Dir;
  let macroBias: Dir = 0;
  let strength: 0 | 1 | 2 = 0;
  let conflict = false;
  if (impUs && impDx) {
    if (impUs === impDx) {
      macroBias = impUs;
      strength = 2;
    } else conflict = true;
  } else if (impUs || impDx) {
    macroBias = (impUs || impDx) as Dir;
    strength = 1;
  }
  const usTxt = usDir > 0 ? "abrindo" : usDir < 0 ? "fechando" : "de lado";
  const dxTxt = dxDir > 0 ? "forte" : dxDir < 0 ? "fraco" : "neutro";
  const biasTxt = macroBias > 0 ? "COMPRADOR" : macroBias < 0 ? "VENDEDOR" : "NEUTRO";
  const macroText = conflict
    ? `US10Y ${usTxt} (${fmtBps(dUs)}) mas DXY ${dxTxt} (${fmtSigned(dDx, 2)}): sinais conflitantes → sem causa macro clara para ${cfg.id}`
    : strength === 0
      ? `US10Y ${fmtBps(dUs)} e DXY ${fmtSigned(dDx, 2)} dentro do ruído: macro não valida direção. Aguardar causa.`
      : `US10Y ${usTxt} (${fmtBps(dUs)}) ${impDx ? `e DXY ${dxTxt} (${fmtSigned(dDx, 2)})` : "(DXY neutro)"} → viés ${biasTxt} em ${cfg.id}${strength === 2 ? " (dupla validação)" : " (validação parcial)"}`;
  const globalText =
    usDir === 0 && dxDir === 0
      ? "Treasuries e DXY sem direção: fluxo estrangeiro sem convicção. Dia de range, operar só nas extremidades de valor/GEX."
      : usDir > 0 || (usDir === 0 && dxDir > 0)
        ? `US10Y ${usTxt} (${fmtBps(dUs)}) e DXY ${dxTxt}: fluxo natural do gringo é VENDER Bolsa (WIN/ES) e COMPRAR Dólar (WDO). Risk-off.`
        : `US10Y ${usTxt} (${fmtBps(dUs)}) e DXY ${dxTxt}: fluxo natural do gringo é COMPRAR Bolsa (WIN/ES) e VENDER Dólar (WDO). Risk-on.`;

  // ---------- LOCALIZAÇÃO ----------
  const above = price > profile.vah + tol;
  const below = price < profile.val - tol;
  const atVah = Math.abs(price - profile.vah) <= tol;
  const atVal = Math.abs(price - profile.val) <= tol;
  const atPoc = Math.abs(price - profile.poc) <= tol;
  const vwapNowV = vwapArr[n - 1];
  const atVwap = !atPoc && Math.abs(price - vwapNowV) <= tol;
  const zone: Zone = above ? "acima_vah" : atVah ? "vah" : below ? "abaixo_val" : atVal ? "val" : atPoc ? "poc" : atVwap ? "vwap" : "dentro";
  const stretched = (above && price - profile.vah > vaW * 0.5) || (below && profile.val - price > vaW * 0.5);
  const locText: Record<Zone, string> = {
    acima_vah: `Preço ${fp(price)} ACIMA da VAH ${fp(profile.vah)} → região de preço "caro"${stretched ? " e esticado" : ""}. Institucional vende caro.`,
    vah: `Preço testando a VAH ${fp(profile.vah)} (extremidade superior da Área de Valor) → zona de decisão: vendedor defende ou rompe.`,
    abaixo_val: `Preço ${fp(price)} ABAIXO da VAL ${fp(profile.val)} → região de preço "barato"${stretched ? " e esticado" : ""}. Institucional compra barato.`,
    val: `Preço testando a VAL ${fp(profile.val)} (extremidade inferior da Área de Valor) → zona de decisão: comprador defende ou rompe.`,
    poc: `Preço no POC ${fp(profile.poc)} (preço justo / maior volume negociado) → equilíbrio, aguardar deslocamento para a extremidade.`,
    vwap: `Preço testando a VWAP ${fp(vwapNowV)} (média institucional do dia) → pullback para o valor justo dinâmico; entrada a favor da causa se houver absorção.`,
    dentro: `Preço dentro da Área de Valor (${fp(profile.val)} – ${fp(profile.vah)}), longe das extremidades → sem vantagem de localização.`,
  };
  const locTag: Record<Zone, string> = {
    acima_vah: "CARO",
    vah: "VAH",
    abaixo_val: "BARATO",
    val: "VAL",
    poc: "POC",
    vwap: "VWAP",
    dentro: "VALOR",
  };
  const atExtremity = above || below || atVah || atVal;

  // ---------- DIREÇÃO DO SETUP ----------
  let dir: Dir = macroBias;
  if (!dir) {
    if (atVah || above) dir = -1;
    else if (atVal || below) dir = 1;
  }

  // ---------- GEX ----------
  const g = snap.gex;
  const gtol = Math.max(vaW * 0.22, cfg.tick * 4);
  const nearCall = Math.abs(price - g.callWall) <= gtol;
  const nearPut = Math.abs(price - g.putWall) <= gtol;
  let crossed: Dir = 0;
  for (let i = Math.max(0, n - 8); i < n; i++) {
    if (c[i].low <= g.zeroGamma && c[i].high >= g.zeroGamma) crossed = sgn(price - g.zeroGamma);
  }
  if (crossed && Math.abs(price - g.zeroGamma) > vaW * 1.2) crossed = 0;
  if (!dir) {
    if (crossed) dir = crossed;
    else if (nearCall) dir = -1;
    else if (nearPut) dir = 1;
  }
  const gexOk = nearCall || nearPut || crossed !== 0;
  const gexAligned =
    (regime === "positive" && ((nearPut && dir > 0) || (nearCall && dir < 0))) ||
    (regime === "negative" && crossed !== 0 && crossed === dir);
  const regTxt = regime === "positive" ? "Positive Gamma (MMs seguram extremidades)" : "Negative Gamma (MMs amplificam o movimento)";
  const distCallPct = ((g.callWall - price) / price) * 100;
  const distPutPct = ((price - g.putWall) / price) * 100;
  const distZeroPct = ((price - g.zeroGamma) / price) * 100;
  let gexText: string;
  if (nearCall) gexText = `Preço testando a CALL WALL ${fp(g.callWall)} em ${regTxt}${regime === "positive" ? " → parede vendedora, favorece reversão" : " → se romper, acelera (gamma squeeze)"}.`;
  else if (nearPut) gexText = `Preço testando a PUT WALL ${fp(g.putWall)} em ${regTxt}${regime === "positive" ? " → parede compradora, favorece reversão" : " → se romper, acelera a queda"}.`;
  else if (crossed) gexText = `Preço ${crossed > 0 ? "rompeu ACIMA" : "rompeu ABAIXO"} do Zero Gamma ${fp(g.zeroGamma)} → regime ${regime === "negative" ? "negativo: aceleração e volatilidade" : "positivo: tende a travar"}.`;
  else gexText = `${regTxt}. Preço longe das paredes: Call ${fmtSigned(distCallPct, 2)}% | Put ${fmtSigned(-distPutPct, 2)}% | Flip ${fmtSigned(distZeroPct, 2)}%. Sem gatilho de liquidez.`;

  // ---------- WYCKOFF ----------
  const cands: number[] = [];
  for (let i = Math.max(1, n - 4); i < n; i++) cands.push(i);
  let bestIdx = n - 1;
  let bestRv = 0;
  for (const idx of cands) {
    const k = c[idx];
    const frac = idx === n - 1 ? Math.max(snap.candleProgress, 0.3) : 1;
    const rv = k.volume / (avgVol * frac);
    if (idx === n - 1 && snap.candleProgress < 0.35) continue;
    if (rv > bestRv) {
      bestRv = rv;
      bestIdx = idx;
    }
  }
  const k = c[bestIdx];
  const range = Math.max(k.high - k.low, cfg.tick);
  const body = k.close - k.open;
  const bodyRatio = Math.abs(body) / range;
  const upperW = (k.high - Math.max(k.open, k.close)) / range;
  const lowerW = (Math.min(k.open, k.close) - k.low) / range;
  const dDir: Dir = k.volume > 0 && Math.abs(k.delta) / k.volume >= 0.08 ? sgn(k.delta) : 0;
  const cDir = sgn(body);
  let wyType: WyType = "neutro";
  let wyDir: Dir = 0;
  let wyOk = false;
  let wyText = "";
  const rvS = fmtNum(bestRv, 1);
  const dS = fmtSigned(k.delta, cfg.qtyDecimals);
  if (bestRv >= 1.5) {
    if (dDir && cDir && dDir !== cDir) {
      wyType = "absorcao";
      wyDir = dDir;
      wyText = `Vol ${rvS}x a média com Delta ${dS} contra o candle de ${cDir > 0 ? "alta" : "baixa"} → absorção ${wyDir > 0 ? "compradora (vendedor agride e não derruba)" : "vendedora (comprador agride e não sobe)"}.`;
    } else if (bodyRatio < 0.35 && (lowerW >= 0.4 || upperW >= 0.4)) {
      wyType = "rejeicao";
      wyDir = lowerW > upperW ? 1 : -1;
      wyText = `Vol ${rvS}x com pavio ${lowerW > upperW ? "inferior" : "superior"} de ${fmtNum((lowerW > upperW ? lowerW : upperW) * 100, 0)}% do range → rejeição ${wyDir > 0 ? "das mínimas" : "das máximas"} (esforço sem resultado).`;
    } else if (bodyRatio >= 0.5 && cDir) {
      wyType = "esforco_resultado";
      wyDir = cDir;
      wyText = `Vol ${rvS}x, corpo ${fmtNum(bodyRatio * 100, 0)}% e Delta ${dS} a favor → esforço = resultado, ${wyDir > 0 ? "compradores" : "vendedores"} no controle.`;
    } else {
      wyType = "esforco_sem_resultado";
      wyDir = dDir || (lowerW > upperW ? 1 : -1);
      wyText = `Vol ${rvS}x sem deslocamento (corpo ${fmtNum(bodyRatio * 100, 0)}%) → esforço sem resultado; Delta ${dS} sugere ${wyDir > 0 ? "defesa compradora" : "defesa vendedora"}.`;
    }
    wyOk = dir !== 0 && wyDir === dir;
  } else {
    const from = Math.max(0, n - 5);
    const sumDelta = c.slice(from, n - 1).reduce((a, x) => a + x.delta, 0);
    const move = c[n - 2] ? c[n - 2].close - c[from].open : 0;
    if (sgn(move) && sgn(sumDelta) && sgn(move) !== sgn(sumDelta)) {
      wyType = "sem_esforco";
      wyDir = (-sgn(move)) as Dir;
      wyText = `Volume baixo (${rvS}x) e preço ${move > 0 ? "sobe" : "cai"} com Delta acumulado ${fmtSigned(sumDelta, cfg.qtyDecimals)} contrário → movimento sem agressão (possível armadilha).`;
    } else {
      wyText = `Volume ${rvS}x da média, sem anomalia de esforço × resultado. Aguardar volume institucional na extremidade.`;
    }
  }
  if (!dir && wyDir && (wyType === "absorcao" || wyType === "rejeicao")) dir = wyDir;

  // ---------- IFR ----------
  const rsiNow = rsiArr[n - 1] ?? 50;
  const rsiPrev = rsiArr[n - 2] ?? rsiNow;
  const rsi3 = rsiArr[n - 4] ?? rsiPrev;
  let divergence: "altista" | "baixista" | null = null;
  if (n > 20) {
    const w = 16;
    const seg = c.slice(n - 1 - w, n - 1);
    const half = Math.floor(seg.length / 2);
    const a = seg.slice(0, half);
    const b = seg.slice(half);
    const minI = (arr: typeof seg, off: number) => {
      let mi = 0;
      arr.forEach((x, i) => {
        if (x.low < arr[mi].low) mi = i;
      });
      return n - 1 - w + off + mi;
    };
    const maxI = (arr: typeof seg, off: number) => {
      let mi = 0;
      arr.forEach((x, i) => {
        if (x.high > arr[mi].high) mi = i;
      });
      return n - 1 - w + off + mi;
    };
    const l1 = minI(a, 0);
    const l2 = minI(b, half);
    const h1 = maxI(a, 0);
    const h2 = maxI(b, half);
    const r = (i: number) => rsiArr[i] ?? 50;
    if (c[l2].low < c[l1].low && r(l2) > r(l1) + 2) divergence = "altista";
    if (c[h2].high > c[h1].high && r(h2) < r(h1) - 2) divergence = "baixista";
  }
  const rS = fmtNum(rsiNow, 0);
  let ifrOk = false;
  let ifrText = "";
  const ifrState =
    rsiNow >= 70 ? "sobrecompra" : rsiNow <= 30 ? "sobrevenda" : rsiNow >= 55 ? "força compradora" : rsiNow <= 45 ? "força vendedora" : "neutro";
  if (dir > 0) {
    if (rsiNow <= 40 && rsiNow > rsiPrev) {
      ifrOk = true;
      ifrText = `IFR ${rS} virando para cima a partir de sobrevenda → exaustão vendedora na extremidade.`;
    } else if (divergence === "altista") {
      ifrOk = true;
      ifrText = `Divergência altista: preço fez mínima menor e IFR (${rS}) mínima maior → perda de momentum vendedor.`;
    } else if (rsiNow >= 55 && rsiNow > rsiPrev && rsi3 < 50) {
      ifrOk = true;
      ifrText = `Rompimento de força: IFR cruzou 50 e segue em ${rS} → momentum comprador confirmado.`;
    } else if (rsiNow >= 55 && rsiNow < 70 && rsiNow > rsiPrev) {
      ifrOk = true;
      ifrText = `IFR ${rS} em zona de força e subindo → continuidade compradora.`;
    } else if (rsiNow >= 70) {
      ifrText = `IFR ${rS} sobrecomprado: comprar aqui é perseguir preço esticado. Esperar pullback ou perda de força.`;
    } else {
      ifrText = `IFR ${rS} sem confirmação de força/exaustão para compra.`;
    }
  } else if (dir < 0) {
    if (rsiNow >= 60 && rsiNow < rsiPrev) {
      ifrOk = true;
      ifrText = `IFR ${rS} virando para baixo a partir de sobrecompra → exaustão compradora na extremidade.`;
    } else if (divergence === "baixista") {
      ifrOk = true;
      ifrText = `Divergência baixista: preço fez máxima maior e IFR (${rS}) máxima menor → perda de momentum comprador.`;
    } else if (rsiNow <= 45 && rsiNow < rsiPrev && rsi3 > 50) {
      ifrOk = true;
      ifrText = `Rompimento de força: IFR perdeu 50 e segue em ${rS} → momentum vendedor confirmado.`;
    } else if (rsiNow <= 45 && rsiNow > 30 && rsiNow < rsiPrev) {
      ifrOk = true;
      ifrText = `IFR ${rS} em zona de fraqueza e caindo → continuidade vendedora.`;
    } else if (rsiNow <= 30) {
      ifrText = `IFR ${rS} sobrevendido: vender aqui é perseguir preço esticado. Esperar repique ou perda de força.`;
    } else {
      ifrText = `IFR ${rS} sem confirmação de força/exaustão para venda.`;
    }
  } else {
    ifrText = `IFR ${rS} (${ifrState}) — sem direção definida pela causa macro/localização.`;
  }

  // ---------- FLUXO ----------
  const foreignNet = snap.brokers.filter((b) => b.foreign).reduce((a, b) => a + b.net, 0);
  const localNet = snap.brokers.filter((b) => !b.foreign).reduce((a, b) => a + b.net, 0);
  const thr = cfg.lotMean * 60;
  const flowDir: Dir = foreignNet > thr ? 1 : foreignNet < -thr ? -1 : 0;
  const expected: Dir = usDir ? ((cfg.corrUs10y * usDir) as Dir) : 0;
  const flowAligned = expected !== 0 && flowDir === expected;
  const flowText =
    flowDir === 0
      ? `Saldo gringo ${fmtSigned(foreignNet, 0)} ${cfg.qtyUnit}: neutro, sem convicção direcional.`
      : `Gringo ${flowDir > 0 ? "COMPRADOR" : "VENDEDOR"} líquido (${fmtSigned(foreignNet, 0)} ${cfg.qtyUnit})${
          expected ? (flowAligned ? " — alinhado à direção dos juros EUA ✓" : " — CONTRA a direção dos juros EUA ⚠") : " — juros EUA sem direção"
        }.`;

  // ---------- CHECKLIST ----------
  const checklist: ChecklistItem[] = [
    { key: "macro", title: "Causa Macro (US10Y + DXY)", ok: strength >= 1 && !conflict, detail: macroText },
    { key: "gex", title: "Regime GEX (Walls / Zero Gamma)", ok: gexOk, detail: gexText },
    { key: "loc", title: "Localização (VAH / VAL / POC / VWAP)", ok: atExtremity || atPoc || atVwap, detail: locText[zone] },
    { key: "wyckoff", title: "Wyckoff (Esforço × Resultado)", ok: wyOk, detail: wyText },
    { key: "ifr", title: "Força (IFR)", ok: ifrOk, detail: ifrText },
  ];
  const passed = checklist.filter((x) => x.ok).length;
  const triggered = passed >= 4 && dir !== 0;

  // ---------- PLANO ----------
  let plan: Derived["plan"] = null;
  if (triggered) {
    const recent = c.slice(Math.max(0, n - 4));
    const buf = Math.max(cfg.tick * 2, atr * 0.15);
    const minDist = Math.max(atr * 0.8, cfg.tick * 4);
    const rt = (v: number) => roundTick(v, cfg.tick);
    const caution =
      stretched && !ifrOk
        ? "Preço esticado fora da Área de Valor e IFR em extremo: gatilho válido pela regra 4/5, mas a entrada ideal é no pullback (VAL/VAH ou VWAP), não a mercado."
        : null;
    if (dir > 0) {
      const lo = Math.min(...recent.map((x) => x.low));
      const stop = rt(Math.max(lo, price - 1.5 * atr) - buf);
      const ups = [profile.poc, vwapArr[n - 1], profile.vah, g.callWall].filter((v) => v >= price + minDist).sort((a, b) => a - b);
      const t1 = rt(ups[0] ?? price + 2 * atr);
      const t2 = rt(ups.find((v) => v >= t1 + minDist) ?? Math.max(t1 + atr, price + 3 * atr));
      plan = { entry: price, stop, target1: t1, target2: t2, rr: (t1 - price) / Math.max(price - stop, cfg.tick), caution };
    } else {
      const hi = Math.max(...recent.map((x) => x.high));
      const stop = rt(Math.min(hi, price + 1.5 * atr) + buf);
      const dns = [profile.poc, vwapArr[n - 1], profile.val, g.putWall].filter((v) => v <= price - minDist).sort((a, b) => b - a);
      const t1 = rt(dns[0] ?? price - 2 * atr);
      const t2 = rt(dns.find((v) => v <= t1 - minDist) ?? Math.min(t1 - atr, price - 3 * atr));
      plan = { entry: price, stop, target1: t1, target2: t2, rr: (price - t1) / Math.max(stop - price, cfg.tick), caution };
    }
  }

  // ---------- CONFLUÊNCIA ----------
  const parts: ConfluencePart[] = [
    { label: "Macro", score: conflict ? 0 : strength === 2 ? 30 : strength === 1 ? 15 : 0, max: 30, group: "causa" },
    { label: "GEX", score: gexAligned ? 20 : gexOk ? 8 : 4, max: 20, group: "causa" },
    { label: "Valor", score: atExtremity ? 15 : atPoc || atVwap ? 10 : 0, max: 15, group: "efeito" },
    { label: "Wyckoff", score: wyOk ? 15 : bestRv >= 1.5 ? 5 : 0, max: 15, group: "efeito" },
    { label: "IFR", score: ifrOk ? 10 : 3, max: 10, group: "efeito" },
    { label: "Fluxo", score: dir !== 0 && flowDir === dir ? 10 : flowDir === 0 ? 4 : 0, max: 10, group: "efeito" },
  ];
  const causa = parts.filter((p) => p.group === "causa").reduce((a, p) => a + p.score, 0);
  const efeito = parts.filter((p) => p.group === "efeito").reduce((a, p) => a + p.score, 0);
  const total = causa + efeito;
  const confLabel = total >= 70 ? "CONFLUÊNCIA FORTE" : total >= 40 ? "CONFLUÊNCIA PARCIAL" : "SEM CONFLUÊNCIA";

  // ---------- MARCAS DE ABSORÇÃO ----------
  const absorptionMarks: { idx: number; dir: Dir }[] = [];
  for (let i = 20; i < n - 1; i++) {
    const x = c[i];
    const prev = c.slice(Math.max(0, i - 20), i).map((y) => y.volume);
    const av = prev.reduce((a, b) => a + b, 0) / Math.max(prev.length, 1);
    if (av <= 0) continue;
    const rv = x.volume / av;
    const bd = sgn(x.close - x.open);
    const dd = Math.abs(x.delta) / x.volume >= 0.12 ? sgn(x.delta) : 0;
    if (rv >= 1.8 && dd && bd && dd !== bd) absorptionMarks.push({ idx: i, dir: dd });
  }

  return {
    cfg,
    price,
    change: q.change,
    changePct: q.changePct,
    vwap: vwapArr,
    vwapNow: vwapArr[n - 1],
    rsi: rsiArr,
    rsiNow,
    rsiPrev,
    profile,
    vah: profile.vah,
    val: profile.val,
    poc: profile.poc,
    vaW,
    atr,
    avgVol,
    regime,
    macro: { dUs, dDx, usDir, dxDir, bias: macroBias, strength, conflict, text: macroText, globalText },
    location: { zone, text: locText[zone], atExtremity, nearPoc: atPoc || atVwap, stretched, tag: locTag[zone] },
    wyckoff: { type: wyType, dir: wyDir, relVol: bestRv, ok: wyOk, text: wyText, idx: bestIdx },
    ifr: { value: rsiNow, divergence, ok: ifrOk, text: ifrText, state: ifrState },
    gex: { nearCall, nearPut, crossed, aligned: gexAligned, ok: gexOk, text: gexText, distCallPct, distPutPct, distZeroPct },
    flow: { foreignNet, localNet, dir: flowDir, expected, aligned: flowAligned, text: flowText },
    dir,
    checklist,
    passed,
    triggered,
    plan,
    confluence: { total, causa, efeito, parts, label: confLabel },
    absorptionMarks,
  };
}
