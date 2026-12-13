import { MarketEngine, SUBTICKS } from "../src/engine/simulation";
import { analyze } from "../src/engine/analysis";
import type { AssetId, ScenarioId } from "../src/engine/types";

function run(asset: AssetId, scenario: ScenarioId, candlesN = 34) {
  const e = new MarketEngine();
  e.setAsset(asset);
  e.applyScenario(scenario);
  const rows: string[] = [];
  let maxPassed = 0; let trig = 0; let nan = false;
  for (let c = 0; c < candlesN; c++) {
    for (let s = 0; s < SUBTICKS; s++) e.step();
    const snap = e.snapshot();
    const d = analyze(snap);
    if (!Number.isFinite(d.price) || !Number.isFinite(d.confluence.total) || !Number.isFinite(d.rsiNow)) nan = true;
    maxPassed = Math.max(maxPassed, d.passed);
    if (d.triggered) trig++;
    if (c % 3 === 0 || d.triggered) rows.push(`  c${String(c).padStart(2)} px=${d.price.toFixed(d.cfg.decimals)} zone=${d.location.tag.padEnd(6)} reg=${d.regime.slice(0,3)} dir=${d.dir} pass=${d.passed} conf=${d.confluence.total} [${d.checklist.map(x=>x.ok?'1':'0').join('')}] wy=${d.wyckoff.type}(${d.wyckoff.relVol.toFixed(1)}x) rsi=${d.rsiNow.toFixed(0)} macro=${d.macro.strength}${d.macro.conflict?'!':''} flow=${d.flow.dir} ${d.triggered?'TRIGGER':''}`);
  }
  console.log(`\n=== ${asset} / ${scenario} :: maxPassed=${maxPassed} triggers=${trig} nan=${nan}`);
  console.log(rows.join("\n"));
}

run("WDOFUT", "macro_absorption");
run("WINFUT", "macro_absorption");
run("WINFUT", "negative_gamma");
run("WDOFUT", "negative_gamma");
run("WINFUT", "risk_on");
run("WINFUT", "trap");
run("ES", "positive_pin", 24);
run("BTCUSDT", "neutral", 12);
