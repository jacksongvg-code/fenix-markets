import { cn } from "@/utils/cn";

interface Props {
  open: boolean;
  onClose: () => void;
  canPrompt: boolean;
  onInstall: () => void;
  installed: boolean;
}

export function InstallModal({ open, onClose, canPrompt, onInstall, installed }: Props) {
  if (!open) return null;
  const url = typeof location !== "undefined" ? location.href.split("#")[0] : "";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-[2px]" onClick={onClose}>
      <div className="panel max-h-[92vh] w-full max-w-[640px] overflow-y-auto p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[14px] font-extrabold text-ink-100">Instalar o Macrotrading Desk</div>
            <div className="text-[11px] text-ink-300">Mesmo app no celular (APK/PWA) e no PC — ao lado do Profit.</div>
          </div>
          <button className="btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className={cn("btn btn-primary", !canPrompt && "opacity-60")} onClick={onInstall} disabled={!canPrompt || installed}>
            {installed ? "✓ Já instalado" : canPrompt ? "⬇ Instalar agora" : "Instalação pelo menu do navegador"}
          </button>
          <span className="text-[10px] text-ink-400">
            {canPrompt ? "O navegador suporta instalação direta." : "Se o botão estiver desativado, siga os passos abaixo (precisa estar em HTTPS)."}
          </span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Step
            title="📱 Android (app na tela inicial)"
            items={[
              "Abra este endereço no Chrome do celular.",
              "Menu ⋮ → “Instalar app” (ou “Adicionar à tela inicial”).",
              "Abre em tela cheia, funciona offline e aparece na gaveta de apps.",
            ]}
          />
          <Step
            title="📦 Gerar um .APK de verdade"
            items={[
              "Publique a pasta dist/ em um host HTTPS (Vercel, Netlify, GitHub Pages).",
              "Acesse pwabuilder.com → cole a URL → “Package for stores” → Android.",
              "Baixe o .apk/.aab assinado (Trusted Web Activity). Instale ou publique na Play Store.",
              "Alternativa dev: npx @bubblewrap/cli init --manifest <URL>/manifest.webmanifest && bubblewrap build.",
            ]}
          />
          <Step
            title="💻 PC (Windows / macOS / Linux)"
            items={[
              "Chrome ou Edge: clique no ícone “Instalar” na barra de endereço (ou Menu → Instalar Macrotrading Desk).",
              "Vira uma janela própria, sem abas — ideal para deixar ao lado do Profit em outro monitor.",
              "Executável nativo (opcional): empacote com Electron ou Tauri apontando para o dist/.",
            ]}
          />
          <Step
            title="🍎 iPhone / iPad"
            items={["Safari → botão Compartilhar → “Adicionar à Tela de Início”.", "Abre em modo app (standalone)."]}
          />
        </div>

        <div className="mt-3 rounded-md border border-ink-600 bg-ink-850 px-3 py-2 text-[10.5px] text-ink-300">
          <div className="font-semibold text-ink-100">URL atual</div>
          <div className="num break-all text-sky">{url}</div>
          <div className="mt-1">
            Os dados exibidos são simulados. Para dados reais, conecte uma fonte (ex.: API da corretora/Profit DDE, websocket da Binance para BTCUSDT) ao
            motor em <span className="num">src/engine/simulation.ts</span>.
          </div>
        </div>
      </div>
    </div>
  );
}

function Step({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-md border border-ink-600 bg-ink-850/70 p-3">
      <div className="text-[12px] font-bold text-ink-100">{title}</div>
      <ol className="mt-1.5 flex list-decimal flex-col gap-1 pl-4 text-[10.5px] leading-snug text-ink-200">
        {items.map((it, i) => (
          <li key={i}>{it}</li>
        ))}
      </ol>
    </div>
  );
}
