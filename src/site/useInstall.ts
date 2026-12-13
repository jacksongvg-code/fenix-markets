import { useCallback, useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Instalação PWA (PC/Android) + download da versão offline em arquivo único. */
export function useInstall() {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setEvt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!evt) return false;
    await evt.prompt();
    const c = await evt.userChoice;
    if (c.outcome === "accepted") setInstalled(true);
    setEvt(null);
    return c.outcome === "accepted";
  }, [evt]);

  /** Baixa o próprio site (build em arquivo único) para abrir offline no PC. */
  const downloadOffline = useCallback(async () => {
    try {
      const url = window.location.href.split("#")[0];
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) throw new Error("fetch");
      const html = await r.text();
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "fenix-markets-offline.html";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return true;
    } catch {
      return false;
    }
  }, []);

  return { canInstall: !!evt && !installed, installed, install, downloadOffline };
}
