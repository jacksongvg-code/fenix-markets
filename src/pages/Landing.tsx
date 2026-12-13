import { useEffect, useState, type ReactNode } from "react";
import type { LiveState } from "@/live/freeQuotes";
import { Gauge, LineChart, VBars } from "@/molini/charts";
import { anchorDesk, createInitial, fmtMoneyMi, tickDesk, type DeskState } from "@/molini/data";
import { IconAndroid, IconApple, IconDownload, IconLock, IconMenu, IconMonitor, IconPackage, IconPhone, IconPlus, IconSave, IconWifiOff } from "@/site/Icons";
import { Flag } from "@/markets/ui";
import { LiveTicker } from "@/site/LiveTicker";
import { href, scrollToId } from "@/site/router";
import { useInstall } from "@/site/useInstall";
import { cn } from "@/utils/cn";

// ---------------------------------------------------------------------------
// Preview ao vivo (mini desk rodando de verdade dentro do hero)
// ---------------------------------------------------------------------------
function HeroPreview({ live }: { live: LiveState }) {
  const [s, setS] = useState<DeskState>(() => createInitial());
  useEffect(() => {
    const id = window.setInterval(() => setS((x) => tickDesk(x)), 1400);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (live.updatedAt) setS((x) => anchorDesk(x, live));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.updatedAt]);

  const col = (title: string, flow: number, hist: number[]) => {
    const mx = Math.max(...hist.map(Math.abs), 1);
    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="text-center text-[10px] font-extrabold tracking-[0.2em] text-ink-100">{title}</div>
        <div className="panel flex items-center gap-1.5 p-1.5">
          <div className="w-full shrink-0 sm:w-[76px]">
            <Gauge ratio={flow / mx} label="fluxo gringo" value={fmtMoneyMi(flow)} compact />
          </div>
          <div className="hidden min-w-0 flex-1 sm:block">
            <LineChart data={hist} color={flow >= 0 ? "#16c784" : "#ea3943"} height={58} fill showLast={false} />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-[28px] bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.18),transparent_65%)]" />
      <div className="overflow-hidden rounded-xl border border-ink-500 bg-ink-900 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]">
        <div className="flex items-center gap-1.5 border-b border-ink-600 bg-ink-850 px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-down/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-gold/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-up/80" />
          <span className="ml-3 truncate rounded bg-ink-950 px-2 py-0.5 text-[10px] text-ink-300">fenixmarkets.app/#/desk</span>
          <span className="ml-auto flex items-center gap-1 text-[9.5px] font-bold text-up">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-up" /> AO VIVO
          </span>
        </div>
        <div className="grid grid-cols-[1fr_1.25fr_1fr] gap-1.5 p-2">
          {col("DÓLAR", s.dolar.flow, s.dolar.flowHist)}
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="text-center text-[10px] font-extrabold tracking-[0.2em] text-ink-100">CENÁRIO MACRO</div>
            <div className="panel p-1.5">
              <div className="mb-0.5 text-[8.5px] font-semibold tracking-wider text-ink-300 uppercase">Mercados internacionais</div>
              <VBars items={s.internac.slice(0, 6)} height={58} hideLabels />
              <div className="mt-0.5 flex justify-between text-[8px] font-semibold text-ink-400">
                <span>EUA</span>
                <span>EUROPA</span>
                <span>ÁSIA</span>
              </div>
            </div>
          </div>
          {col("ÍNDICE", s.indice.flow, s.indice.flowHist)}
          <div className="col-span-3 panel p-1.5">
            <div className="mb-0.5 flex justify-between text-[8.5px] font-semibold tracking-wider text-ink-300 uppercase">
              <span>DXY · Dollar Index</span>
              <span className="num normal-case">{s.dxy.data[s.dxy.data.length - 1].toFixed(2).replace(".", ",")}</span>
            </div>
            <LineChart data={s.dxy.data} color="#f5b544" height={48} fill showLast={false} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
function Section({ id, eyebrow, title, sub, children }: { id: string; eyebrow: string; title: string; sub?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-16 py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          <div className="text-[11px] font-bold tracking-[0.25em] text-sky uppercase">{eyebrow}</div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-100 sm:text-3xl">{title}</h2>
          {sub && <p className="mt-3 text-[14px] leading-relaxed text-ink-300">{sub}</p>}
        </div>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

function Check({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-2 text-[13px] leading-snug text-ink-200">
      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-up/15 text-[10px] font-bold text-up">✓</span>
      <span>{children}</span>
    </li>
  );
}

function Faq({ q, a }: { q: string; a: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-ink-600 bg-ink-850/70">
      <button className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className="text-[14px] font-semibold text-ink-100">{q}</span>
        <IconPlus className={cn("h-4 w-4 shrink-0 text-ink-300 transition-transform", open && "rotate-45")} />
      </button>
      {open && <div className="px-4 pb-4 text-[13px] leading-relaxed text-ink-300">{a}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
export default function Landing({ live }: { live: LiveState }) {
  const inst = useInstall();
  const [msg, setMsg] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);

  const flash = (m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg(null), 4500);
  };

  const onInstall = async () => {
    if (inst.installed) return flash("O app já está instalado neste dispositivo ✓");
    if (inst.canInstall) {
      const ok = await inst.install();
      flash(ok ? "Instalado! Procure “Fênix Markets” nos seus apps." : "Instalação cancelada.");
    } else {
      flash("Use o menu do navegador: Chrome/Edge → “Instalar app”. No iPhone: Compartilhar → “Adicionar à Tela de Início”.");
      scrollToId("instalar");
    }
  };

  const onDownload = async () => {
    const ok = await inst.downloadOffline();
    flash(ok ? "Download iniciado: abra o arquivo fenix-markets-offline.html no navegador." : "Não foi possível baixar aqui. Publique o site (veja abaixo) e tente de lá.");
  };

  const navLinks: [string, string][] = [
    ["ferramentas", "Ferramentas"],
    ["como-funciona", "Como funciona"],
    ["instalar", "Instalar"],
    ["hospedar", "Hospedar grátis"],
    ["faq", "FAQ"],
  ];

  return (
    <div className="min-h-full bg-ink-950 text-ink-100">
      {/* NAV */}
      <header className="sticky top-0 z-40 border-b border-ink-600/70 bg-ink-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
          <a href={href("home")} className="flex items-center gap-2">
            <img src="./icons/fenix-96.png" alt="Fênix Markets" className="h-9 w-9 rounded-md" />
            <span className="leading-tight">
              <span className="block text-[14px] font-extrabold tracking-wide">
                Fênix <span className="text-[#f7931a]">Markets</span>
              </span>
              <span className="block text-[10px] text-ink-300">grátis · sem cadastro</span>
            </span>
          </a>
          <nav className="ml-6 hidden items-center gap-1 md:flex">
            {navLinks.map(([id, label]) => (
              <button key={id} onClick={() => scrollToId(id)} className="rounded px-2.5 py-1.5 text-[13px] text-ink-300 transition hover:bg-ink-800 hover:text-ink-100">
                {label}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <a href={href("desk")} className="rounded-md bg-sky px-3.5 py-2 text-[13px] font-bold text-ink-950 transition hover:bg-sky/85">
              Usar grátis
            </a>
            <button className="btn md:hidden" onClick={() => setMenu((v) => !v)} aria-label="Menu">
              <IconMenu className="h-4 w-4" />
            </button>
          </div>
        </div>
        {menu && (
          <div className="border-t border-ink-600 px-4 py-2 md:hidden">
            {navLinks.map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  setMenu(false);
                  scrollToId(id);
                }}
                className="block w-full rounded px-2 py-2 text-left text-[14px] text-ink-200 hover:bg-ink-800"
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(123,140,165,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(123,140,165,0.06)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-12 pb-10 sm:pt-16 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-up/30 bg-up/10 px-3 py-1 text-[11px] font-bold tracking-wide text-up">
              <span className="h-1.5 w-1.5 rounded-full bg-up" /> 100% GRÁTIS · SEM CADASTRO · SEM CARTÃO
            </span>
            <h1 className="mt-4 text-[34px] leading-[1.08] font-extrabold tracking-tight sm:text-[46px]">
              <span className="text-[#f7931a]">Fênix Markets</span>: sua agente trader IA, direto no navegador.
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-300">
              “O cenário global dita a causa, o gráfico registra o efeito.” Painéis de <b className="text-ink-100">Dólar · Cenário Macro · Índice</b>, fluxo
              estrangeiro, Wyckoff, Volume Profile, GEX e o checklist 4 de 5. Abra no PC ao lado do Profit ou instale no celular.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <a href={href("agente")} className="rounded-lg bg-[#f7931a] px-5 py-3 text-[14px] font-bold text-ink-950 shadow-[0_8px_30px_-8px_rgba(247,147,26,0.6)] transition hover:brightness-110">
                🔥 Falar com a Fênix →
              </a>
              <a href={href("desk")} className="rounded-lg bg-sky px-5 py-3 text-[14px] font-bold text-ink-950 transition hover:bg-sky/85">
                Abrir Desk Fluxo
              </a>
              <a href={href("macro")} className="rounded-lg border border-ink-500 bg-ink-800 px-5 py-3 text-[14px] font-bold text-ink-100 transition hover:border-ink-300">
                Abrir Macrotrading Desk
              </a>
              <a href={href("mercados")} className="rounded-lg border border-[#f7931a]/40 bg-[#f7931a]/10 px-5 py-3 text-[14px] font-bold text-[#f7931a] transition hover:bg-[#f7931a]/20">
                Mercados B3 · EUA · Bitcoin
              </a>
            </div>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-ink-300">
              <span className="flex items-center gap-1.5"><IconMonitor className="h-4 w-4 text-sky" /> Instala no PC</span>
              <span className="flex items-center gap-1.5"><IconPhone className="h-4 w-4 text-sky" /> Instala no Android/iPhone</span>
              <span className="flex items-center gap-1.5"><IconWifiOff className="h-4 w-4 text-sky" /> Funciona offline</span>
              <span className="flex items-center gap-1.5"><IconLock className="h-4 w-4 text-sky" /> Nada sai do seu navegador</span>
            </div>
          </div>
          <HeroPreview live={live} />
        </div>
        <div className="relative mx-auto max-w-6xl px-4 pb-6">
          <LiveTicker live={live} />
        </div>
      </section>

      {/* FERRAMENTAS */}
      <Section id="ferramentas" eyebrow="Ferramentas grátis" title="Uma agente IA e três painéis, uma metodologia" sub="Escolha o painel e comece a usar agora. Sem login, sem limite de uso, sem anúncios.">
        <a href={href("agente")} className="panel mb-5 flex flex-col items-center gap-5 overflow-hidden border-[#f7931a]/40 p-5 transition hover:-translate-y-0.5 md:flex-row" style={{ background: "linear-gradient(120deg, rgba(247,147,26,0.14), transparent 60%)" }}>
          <img src="./icons/icon-192.png" alt="Fênix" className="h-24 w-24 rounded-2xl border border-[#f7931a]/40" />
          <div className="flex-1">
            <span className="chip bg-[#f7931a]/15 text-[#f7931a]">Novo · Agente IA</span>
            <div className="mt-1 text-[20px] font-extrabold">Fênix — agente trader que lê o dashboard o tempo todo</div>
            <p className="mt-1 text-[13px] leading-snug text-ink-300">
              Conversa com você como um chat de IA, faz a confluência Causa → Efeito em todos os ativos (B3, EUA e Bitcoin) e diz <b className="text-ink-100">COMPRA, VENDA ou AGUARDAR</b> com entrada,
              stop e alvo. Modo automático ou manual, voz, e alertas 30/15/5 min antes de cada notícia (agenda 24h).
            </p>
          </div>
          <span className="rounded-lg bg-[#f7931a] px-5 py-2.5 text-[14px] font-bold whitespace-nowrap text-ink-950">Falar com a Fênix →</span>
        </a>
        <a href={href("mercados")} className="panel mb-5 flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-ink-400 md:flex-row">
          <div className="grid flex-1 grid-cols-1 sm:grid-cols-3">
            <div className="border-b border-ink-600 p-5 sm:border-r sm:border-b-0" style={{ background: "linear-gradient(135deg, rgba(250,204,21,0.14), transparent 70%)" }}>
              <div className="flex items-center gap-2">
                <Flag m="B3" className="h-5 w-7" />
                <span className="text-[15px] font-extrabold text-[#facc15]">B3 · Brasil · R$</span>
              </div>
              <p className="mt-2 text-[12.5px] leading-snug text-ink-300">Ações por setor, Índices, Futuros (WIN, WDO, DI, agro), FIIs, ETFs e BDRs.</p>
            </div>
            <div className="p-5" style={{ background: "linear-gradient(135deg, rgba(129,140,248,0.16), transparent 70%)" }}>
              <div className="flex items-center gap-2">
                <Flag m="US" className="h-5 w-7" />
                <span className="text-[15px] font-extrabold text-[#818cf8]">EUA · Wall Street · US$</span>
              </div>
              <p className="mt-2 text-[12.5px] leading-snug text-ink-300">Ações do S&P 500 por setor, Índices, Futuros CME, ETFs, Treasuries e ADRs brasileiros.</p>
            </div>
            <div className="border-t border-ink-600 p-5 sm:border-t-0 sm:border-l" style={{ background: "linear-gradient(135deg, rgba(247,147,26,0.16), transparent 70%)" }}>
              <div className="flex items-center gap-2">
                <Flag m="CR" className="h-5 w-5" />
                <span className="text-[15px] font-extrabold text-[#f7931a]">Bitcoin · 24/7</span>
              </div>
              <p className="mt-2 text-[12.5px] leading-snug text-ink-300">BTC em 8 moedas, pares em BTC, perpétuos com funding, CME, ETFs EUA/B3 e mineradoras — reais via Binance/OKX.</p>
            </div>
          </div>
          <div className="flex flex-col justify-center gap-2 border-t border-ink-600 p-5 md:w-[300px] md:border-t-0 md:border-l">
            <span className="chip self-start bg-up/15 text-up">Novo · ~360 ativos</span>
            <div className="text-[18px] font-extrabold">Mercados B3 · EUA · Bitcoin</div>
            <p className="text-[12.5px] leading-snug text-ink-300">Os dois mercados separados por cor, bandeira e moeda. BDRs e ADRs avisam onde está o ativo original.</p>
            <span className="mt-1 inline-flex items-center justify-center rounded-lg bg-[#facc15] px-4 py-2 text-[13px] font-bold text-ink-950">Abrir grátis →</span>
          </div>
        </a>
        <div className="grid gap-5 md:grid-cols-2">
          <ToolCard
            badge="Painel 01 · Futuros"
            title="Desk Fluxo"
            desc="Réplica do painel de 3 colunas: DÓLAR · CENÁRIO MACRO · ÍNDICE. Leia o fluxo gringo e as agressões alinhados ao macro global."
            to={href("desk")}
            accent="sky"
            items={[
              "Evolução do fluxo estrangeiro (WDO e WIN) com gauge",
              "Agressões compra × venda e evolução do saldo",
              "Blue chips do WIN e mercados internacionais",
              "Moedas globais, DXY, DIs/US10Y e commodities",
              "Câmbio ancorado em cotação real gratuita",
              "Veredito Causa → Efeito com % de confluência",
            ]}
            preview={<MiniFluxo />}
          />
          <ToolCard
            badge="Wyckoff · GEX · 4 de 5"
            title="Macrotrading Desk"
            desc="Gráfico com Volume Profile, VWAP e paredes de GEX, Delta, IFR, Times & Trades institucional e o checklist de entrada que só libera com 4 de 5."
            to={href("macro")}
            accent="gold"
            items={[
              "Candles + VPVR (VAH, VAL, POC) + VWAP",
              "Call Wall, Put Wall e Zero Gamma editáveis",
              "Volume + Delta + CVD e IFR com divergência",
              "WINFUT, WDOFUT, S&P 500 e BTCUSDT",
              "6 cenários simulados para treinar a leitura",
              "Copiloto: relatório + prompt para analisar prints com IA",
            ]}
            preview={<MiniMacro />}
          />
        </div>
      </Section>

      {/* COMO FUNCIONA */}
      <section id="como-funciona" className="scroll-mt-16 border-y border-ink-600/70 bg-ink-900/60 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-[11px] font-bold tracking-[0.25em] text-sky uppercase">Como funciona</div>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Causa → Efeito → Gatilho</h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              ["01", "A Causa", "US10Y, DXY, S&P, DIs e commodities mostram para onde o fluxo estrangeiro tende a ir. GEX diz se o mercado trava (Positive Gamma) ou acelera (Negative Gamma).", "text-sky"],
              ["02", "O Efeito", "Preço na Área de Valor (VAH/VAL/POC/VWAP), Volume e Delta (esforço × resultado de Wyckoff) e IFR confirmam ou negam a causa.", "text-violet"],
              ["03", "O Gatilho", "Checklist automático: só libera a entrada quando 4 de 5 condições convergem, com invalidação, alvos e R:R. Sem confluência, fica de fora.", "text-up"],
            ].map(([n, t, d, c]) => (
              <div key={n} className="panel p-5">
                <div className={cn("num text-[28px] font-extrabold", c)}>{n}</div>
                <div className="mt-1 text-[17px] font-bold">{t}</div>
                <p className="mt-2 text-[13px] leading-relaxed text-ink-300">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* INSTALAR */}
      <Section id="instalar" eyebrow="Instalar grátis" title="Use como app no PC e no celular" sub="O Fênix Markets é um app web instalável (PWA). Instala em segundos, abre em janela própria e funciona sem internet.">
        <div className="mb-6 flex flex-wrap items-center justify-center gap-2.5">
          <button onClick={onInstall} className={cn("rounded-lg px-5 py-3 text-[14px] font-bold transition", inst.canInstall ? "bg-up text-ink-950 hover:bg-up/85" : "border border-ink-500 bg-ink-800 text-ink-100 hover:border-ink-300")}>
            <span className="flex items-center gap-2">
              <IconDownload className="h-4 w-4" />
              {inst.installed ? "App instalado" : "Instalar app agora"}
            </span>
          </button>
          <button onClick={onDownload} className="rounded-lg border border-ink-500 bg-ink-800 px-5 py-3 text-[14px] font-bold text-ink-100 transition hover:border-ink-300">
            <span className="flex items-center gap-2">
              <IconSave className="h-4 w-4" /> Baixar versão offline (.html)
            </span>
          </button>
        </div>
        {msg && <div className="mx-auto mb-6 max-w-xl rounded-md border border-sky/30 bg-sky/10 px-4 py-2 text-center text-[13px] text-sky">{msg}</div>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Step icon={<IconMonitor className="h-6 w-6" />} title="PC (Windows/Mac/Linux)" steps={["Abra o site no Chrome ou Edge", "Clique no ícone “Instalar” na barra de endereço", "Pronto: janela própria ao lado do Profit"]} />
          <Step icon={<IconAndroid className="h-6 w-6" />} title="Android" steps={["Abra no Chrome", "Menu ⋮ → “Instalar app”", "O ícone aparece na tela inicial"]} />
          <Step icon={<IconApple className="h-6 w-6" />} title="iPhone / iPad" steps={["Abra no Safari", "Compartilhar → “Adicionar à Tela de Início”", "Abre em tela cheia, como app"]} />
          <Step icon={<IconPackage className="h-6 w-6" />} title="APK (opcional)" steps={["Publique o site (seção abaixo)", "Cole a URL em pwabuilder.com", "Baixe o APK grátis em “Android”"]} />
        </div>
      </Section>

      {/* HOSPEDAR */}
      <section id="hospedar" className="scroll-mt-16 border-y border-ink-600/70 bg-ink-900/60 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-[11px] font-bold tracking-[0.25em] text-sky uppercase">Seu próprio link, grátis</div>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Publique sua cópia sem pagar nada</h2>
            <p className="mt-3 text-[14px] leading-relaxed text-ink-300">
              O build gera uma pasta <code className="num rounded bg-ink-800 px-1 text-ink-100">dist/</code> estática (um único index.html + ícones). Qualquer hospedagem estática gratuita serve.
            </p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Host name="Netlify Drop" tag="mais fácil · 1 min" steps={["Rode npm run build", "Acesse app.netlify.com/drop", "Arraste a pasta dist/ → link público pronto"]} />
            <Host name="GitHub Pages" tag="automático" steps={["Suba o projeto num repositório", "Settings → Pages → Source: GitHub Actions", "O workflow incluso publica a cada push"]} />
            <Host name="Vercel" tag="grátis" steps={["vercel.com → Add New Project", "Importe o repositório", "Build: npm run build · Output: dist"]} />
            <Host name="Cloudflare Pages" tag="grátis · CDN global" steps={["pages.cloudflare.com → Create", "Conecte o repositório", "Build: npm run build · Output: dist"]} />
          </div>
          <p className="mt-6 text-center text-[12px] text-ink-400">Todos com HTTPS grátis — necessário para instalar como app e gerar o APK.</p>
        </div>
      </section>

      {/* FAQ */}
      <Section id="faq" eyebrow="Perguntas frequentes" title="Dúvidas comuns">
        <div className="mx-auto grid max-w-3xl gap-2.5">
          <Faq q="É grátis mesmo? Tem pegadinha?" a="Sim, 100% grátis. Não tem cadastro, cartão, anúncios nem limite de uso. Tudo roda no seu navegador — você pode até hospedar sua própria cópia de graça." />
          <Faq
            q="Os dados são reais?"
            a={
              <>
                Parcialmente. Câmbio (USD/BRL, EUR/USD, USD/MXN, USD/JPY) e cripto (BTC, ETH) vêm em tempo real de APIs públicas e gratuitas (Coinbase e Binance). Em Mercados B3 · EUA, PETR4, VALE3, ITUB4 e MGLU3 já vêm reais (brapi); com chaves grátis da brapi.dev e da Finnhub você libera ações, FIIs, ETFs, BDRs e ADRs reais. O Desk Fluxo
                ancora o WDO e as moedas nesses valores. Dados da B3 (fluxo por corretora, agressões, WIN/WDO tick a tick), DIs e GEX <b className="text-ink-100">não têm fonte gratuita</b>,
                por isso são simulados para estudo. Os níveis de GEX podem ser digitados manualmente a partir do seu Morning Call.
              </>
            }
          />
          <Faq q="Funciona com o Profit / TradingView?" a="Ele roda ao lado: instale no PC e deixe numa janela/monitor separado. No Macrotrading Desk, o Copiloto gera um prompt pronto para você colar junto com o print do Profit/TradingView numa IA (ChatGPT, Claude, Gemini) e receber a leitura Causa → Efeito." />
          <Faq q="Funciona no celular e sem internet?" a="Sim. Instale como app (Android ou iPhone). Depois de aberto uma vez, funciona offline em modo simulado; as cotações reais voltam quando houver conexão." />
          <Faq q="Meus dados ficam salvos em algum servidor?" a="Não. Não há servidor nem conta. Nada do que você faz no painel sai do seu dispositivo." />
          <Faq q="Isso é recomendação de investimento?" a="Não. É uma ferramenta educacional para estudar a metodologia de Macrotrading (macro, fluxo, Wyckoff, Volume Profile, IFR e GEX). Decisões de investimento são de sua responsabilidade." />
        </div>
      </Section>

      {/* CTA FINAL */}
      <section className="px-4 pb-16">
        <div className="mx-auto max-w-4xl rounded-2xl border border-sky/30 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.16),transparent_70%)] p-8 text-center sm:p-12">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Comece agora. É grátis.</h2>
          <p className="mx-auto mt-2 max-w-lg text-[14px] text-ink-300">Abra o painel, escolha o ativo e treine a leitura Causa → Efeito.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <a href={href("desk")} className="rounded-lg bg-sky px-5 py-3 text-[14px] font-bold text-ink-950 hover:bg-sky/85">
              Abrir Desk Fluxo →
            </a>
            <a href={href("macro")} className="rounded-lg border border-ink-500 bg-ink-800 px-5 py-3 text-[14px] font-bold hover:border-ink-300">
              Abrir Macrotrading Desk
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-ink-600/70 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-[12px] text-ink-400 sm:flex-row">
          <span>© {new Date().getFullYear()} Fênix Markets · ferramenta gratuita e educacional · não é recomendação de investimento.</span>
          <span>Cotações: Coinbase · Binance (APIs públicas)</span>
        </div>
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------------------
function ToolCard({ badge, title, desc, items, to, accent, preview }: { badge: string; title: string; desc: string; items: string[]; to: string; accent: "sky" | "gold"; preview: ReactNode }) {
  return (
    <div className={cn("panel flex flex-col overflow-hidden transition hover:-translate-y-0.5", accent === "sky" ? "hover:border-sky/50" : "hover:border-gold/50")}>
      <div className="border-b border-ink-600 bg-ink-900 p-3">{preview}</div>
      <div className="flex flex-1 flex-col p-5">
        <span className={cn("chip self-start", accent === "sky" ? "bg-sky/15 text-sky" : "bg-gold/15 text-gold")}>{badge}</span>
        <h3 className="mt-2 text-[20px] font-extrabold">{title}</h3>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-300">{desc}</p>
        <ul className="mt-4 grid gap-1.5">
          {items.map((i) => (
            <Check key={i}>{i}</Check>
          ))}
        </ul>
        <a
          href={to}
          className={cn(
            "mt-5 inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-[14px] font-bold transition",
            accent === "sky" ? "bg-sky text-ink-950 hover:bg-sky/85" : "bg-gold text-ink-950 hover:bg-gold/85",
          )}
        >
          Abrir grátis →
        </a>
      </div>
    </div>
  );
}

function MiniFluxo() {
  const bars = [62, -30, 45, 80, -55, 20, 70, -18];
  return (
    <div className="grid grid-cols-3 gap-2">
      {["DÓLAR", "MACRO", "ÍNDICE"].map((t, k) => (
        <div key={t} className="rounded border border-ink-600 bg-ink-850 p-1.5">
          <div className="text-center text-[8.5px] font-extrabold tracking-[0.18em] text-ink-200">{t}</div>
          {k === 1 ? (
            <div className="mt-1 flex h-12 items-center gap-[3px]">
              {bars.map((b, i) => (
                <div key={i} className="relative h-full flex-1">
                  <div className={cn("absolute left-0 w-full rounded-[1px]", b > 0 ? "bottom-1/2 bg-up/80" : "top-1/2 bg-down/80")} style={{ height: `${Math.abs(b) / 2}%` }} />
                </div>
              ))}
            </div>
          ) : (
            <svg viewBox="0 0 100 40" className="mt-1 h-12 w-full" preserveAspectRatio="none">
              <polyline
                points={k === 0 ? "0,30 15,26 30,28 45,18 60,20 75,12 100,8" : "0,10 15,14 30,12 45,22 60,20 75,28 100,32"}
                fill="none"
                stroke={k === 0 ? "#16c784" : "#ea3943"}
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
        </div>
      ))}
    </div>
  );
}

function MiniMacro() {
  const c = [
    [30, 20, 34, 18],
    [24, 14, 28, 12],
    [16, 12, 26, 10],
    [18, 8, 20, 6],
    [10, 6, 16, 4],
    [12, 10, 22, 8],
    [20, 16, 30, 14],
    [26, 18, 32, 16],
    [22, 14, 28, 12],
    [16, 10, 22, 8],
  ];
  return (
    <div className="rounded border border-ink-600 bg-ink-850 p-1.5">
      <svg viewBox="0 0 200 48" className="h-[72px] w-full" preserveAspectRatio="none">
        <line x1="0" x2="200" y1="9" y2="9" stroke="#ea3943" strokeDasharray="4 3" strokeWidth="0.8" />
        <line x1="0" x2="200" y1="40" y2="40" stroke="#16c784" strokeDasharray="4 3" strokeWidth="0.8" />
        <line x1="0" x2="200" y1="24" y2="24" stroke="#f5b544" strokeWidth="0.8" />
        {[30, 38, 45, 34, 22].map((w, i) => (
          <rect key={i} x={200 - w} y={14 + i * 5} width={w} height={4} fill="rgba(56,189,248,0.22)" />
        ))}
        {c.map(([o, l, h, cl], i) => {
          const x = 8 + i * 16;
          const up = cl < o;
          const col = up ? "#16c784" : "#ea3943";
          return (
            <g key={i}>
              <line x1={x} x2={x} y1={48 - h} y2={48 - l + 4} stroke={col} strokeWidth="0.8" />
              <rect x={x - 3} y={48 - Math.max(o, cl)} width="6" height={Math.max(2, Math.abs(o - cl))} fill={col} />
            </g>
          );
        })}
        <polyline points="0,28 40,30 80,33 120,30 160,27 200,26" fill="none" stroke="#a78bfa" strokeWidth="1" />
      </svg>
      <div className="mt-1 flex gap-1">
        {["Macro ✓", "GEX ✓", "Valor ✓", "Wyckoff ✓", "IFR"].map((t, i) => (
          <span key={t} className={cn("flex-1 rounded px-1 py-0.5 text-center text-[8px] font-bold", i < 4 ? "bg-up/15 text-up" : "bg-ink-700 text-ink-400")}>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

function Step({ icon, title, steps }: { icon: ReactNode; title: string; steps: string[] }) {
  return (
    <div className="panel p-5">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-sky/30 bg-sky/10 text-sky">{icon}</div>
      <div className="mt-3 text-[15px] font-bold">{title}</div>
      <ol className="mt-3 grid list-decimal gap-1.5 pl-4 text-[13px] leading-snug text-ink-300">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </div>
  );
}

function Host({ name, tag, steps }: { name: string; tag: string; steps: string[] }) {
  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[15px] font-bold">{name}</div>
        <span className="chip bg-up/15 text-up">{tag}</span>
      </div>
      <ol className="mt-3 grid list-decimal gap-1.5 pl-4 text-[13px] leading-snug text-ink-300">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </div>
  );
}
