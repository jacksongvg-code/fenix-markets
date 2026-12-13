import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MarketEngine } from "@/engine/simulation";
import type { AssetId, EngineSnapshot, GexLevels, ScenarioId } from "@/engine/types";

const BASE_INTERVAL = 500;

export function useMarketEngine() {
  const engineRef = useRef<MarketEngine | null>(null);
  if (!engineRef.current) engineRef.current = new MarketEngine();
  const engine = engineRef.current;

  const [snap, setSnap] = useState<EngineSnapshot>(() => engine.snapshot());
  const [speed, setSpeedState] = useState(1);
  const [paused, setPausedState] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      engine.step();
      setSnap(engine.snapshot());
    }, BASE_INTERVAL / speed);
    return () => window.clearInterval(id);
  }, [engine, speed, paused]);

  const refresh = useCallback(() => setSnap(engine.snapshot()), [engine]);

  const setAsset = useCallback(
    (id: AssetId) => {
      engine.setAsset(id);
      refresh();
    },
    [engine, refresh],
  );

  const setScenario = useCallback(
    (id: ScenarioId) => {
      engine.applyScenario(id);
      refresh();
    },
    [engine, refresh],
  );

  const setGex = useCallback(
    (patch: Partial<GexLevels>) => {
      engine.setGex(patch);
      refresh();
    },
    [engine, refresh],
  );

  const resetGex = useCallback(() => {
    engine.resetGexAuto();
    refresh();
  }, [engine, refresh]);

  const setSpeed = useCallback(
    (s: number) => {
      engine.setSpeed(s);
      setSpeedState(s);
    },
    [engine],
  );

  const setPaused = useCallback(
    (p: boolean) => {
      engine.setPaused(p);
      setPausedState(p);
    },
    [engine],
  );

  return useMemo(
    () => ({ snap, speed, paused, setAsset, setScenario, setGex, resetGex, setSpeed, setPaused }),
    [snap, speed, paused, setAsset, setScenario, setGex, resetGex, setSpeed, setPaused],
  );
}
