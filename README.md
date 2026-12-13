# Fênix Markets — Agente trader IA 100% grátis

Site público e gratuito (sem cadastro, sem cartão, sem anúncios) com duas ferramentas:

| Rota | Ferramenta |
| --- | --- |
| `#/` | Landing page: ferramentas, como funciona, instalação, hospedagem grátis, FAQ |
| `#/agente` | **Fênix — Agente Trader IA**: chat que lê o dashboard inteiro o tempo todo, confluência em todos os ativos, compra/venda/aguardar, agenda de notícias 24h com alertas |
| `#/desk` | **Desk Fluxo**: réplica do painel de 3 colunas DÓLAR · CENÁRIO MACRO · ÍNDICE |
| `#/macro` | **Macrotrading Desk**: Wyckoff, Volume Profile, GEX, Delta, IFR, Checklist 4/5, Copiloto |
| `#/mercados` | **Mercados B3 · EUA · Bitcoin**: ~360 ativos, três abas separadas por cor (B3 amarelo / EUA índigo / Bitcoin laranja), bandeira/ícone e moeda |

### Fênix — Agente Trader IA (`#/agente`)
- **Leitura contínua** de ~370 ativos (B3, EUA, Bitcoin) pelo método Causa → Efeito + checklist 4 de 5
  (causa macro explicada por ativo · tendência · localização barato/caro · IFR · fluxo)
- Veredito **COMPRA / VENDA / PREPARAR / AGUARDAR / AGUARDAR NOTÍCIA**, com entrada, stop, alvos (R:R 1:2) e invalidação
- **Modo automático** (leitura a cada 1/3/5/15 min + alerta quando um ativo da sua lista ou com dado real chega a 4/5) ou **manual**
- **Agenda 24h**: calendário real ForexFactory (via proxy `/api/ff-calendar` no Netlify/Vercel) + agenda Brasil e horários de pregão;
  alertas 30/15/5 min antes e no horário; bloqueia entradas perto de notícia de alto impacto
- **Voz** (fala os alertas) e **microfone** (Web Speech API, grátis)
- Motor local sem chave; **IA avançada opcional** com chave grátis do Google Gemini para conversa livre usando o contexto do dashboard

### Dados reais gratuitos
- **Coinbase** (`api.coinbase.com/v2/exchange-rates`): USD/BRL, EUR/USD, USD/MXN, USD/JPY
- **Binance data-api** (`data-api.binance.vision`): BTCUSDT, ETHUSDT com variação de 24h

- **brapi.dev** (B3): PETR4, VALE3, ITUB4, MGLU3 sem chave; com chave grátis, ações/FIIs/ETFs/BDRs/Ibovespa
- **Finnhub** (EUA): chave grátis para ações, ETFs e ADRs

As chaves ficam só no `localStorage` do navegador. Coinbase e Binance são públicas, sem chave e com CORS liberado; são consultadas a cada 30 s direto do navegador.
O Desk Fluxo **ancora** o WDO e as moedas nessas cotações. Fluxo por corretora, agressões da B3, DIs e GEX
não têm fonte gratuita e continuam **simulados** (GEX pode ser digitado manualmente).

### Mercados B3 · EUA — organização anti-confusão
- Chave única `mercado:ticker` (VALE3 na B3 ≠ VALE em NY)
- B3: Ações por setor · Índices · Futuros (WIN, WDO, DI, agro) · FIIs · ETFs · BDRs
- EUA: Ações por setor (S&P 500) · Índices · Futuros CME · ETFs · Juros (Treasuries) · ADRs Brasil
- BDR ↔ ação americana e ADR ↔ ação brasileira ligados, com aviso “Não confunda”
- Busca avisa quando o ticker está no outro mercado · relógio e status de pregão B3/NYSE
- Minha lista separada em duas colunas (B3 | EUA) · tabela e mapa de calor

### Aba Bitcoin (62 ativos, todos ligados ao BTC)
| Categoria | Ativos | Fonte |
| --- | --- | --- |
| À vista | BTC em USDT, USDC, FDUSD, R$, €, ¥, MX$, ₺ + WBTC | **Real** — Binance (15 s, sem chave) |
| Pares em BTC | ETH, BNB, SOL, XRP, ADA, DOGE, LTC, BCH, LINK, AVAX, DOT, TRX cotados em BTC | **Real** — Binance |
| Futuros e perpétuos | Perpétuos USDT/USDC/inverso com **funding** · CME BTC1!/MBT1! · BIT (B3) | Perpétuos **reais** — OKX (30 s) |
| ETFs EUA | IBIT, FBTC, GBTC, BTC, ARKB, BITB, HODL, BTCO, BRRR, EZBC, BTCW, BITO, BITX/BITU (2x), SBIT (−2x), BITI (−1x) | Finnhub (chave grátis) ou simulado ancorado no BTC real |
| ETFs B3 | QBTC11, BITH11, BITI11, HASH11 | brapi (chave grátis) ou simulado ancorado no BTC/BRL real |
| Empresas | MSTR, SMLR, CASH3, COIN, GLXY, MARA, RIOT, CLSK, HUT, CORZ, IREN, CIFR, WULF, BITF | Finnhub/brapi ou simulado (beta alto ao BTC) |

Cada linha mostra **onde o ativo é negociado** (24h cripto, EUA ou B3) e **a moeda**. ETFs alavancados/inversos seguem
alavancagem × variação diária do BTC. As abas B3/EUA avisam que os ativos de Bitcoin ficam na aba própria.

### Publicar grátis (seu próprio link)
`npm run build` gera `dist/` (um único `index.html` + manifest, service worker e ícones).

- **Netlify Drop**: arraste `dist/` em https://app.netlify.com/drop (1 minuto) · `netlify.toml` incluso
- **GitHub Pages**: suba o repositório → Settings → Pages → Source: *GitHub Actions* (`.github/workflows/deploy-pages.yml` incluso)
- **Vercel**: importe o repositório (`vercel.json` incluso)
- **Cloudflare Pages**: build `npm run build`, output `dist`

Todas oferecem HTTPS grátis, necessário para instalar como app (PWA) e gerar APK no PWABuilder.

---

## Macrotrading Desk — Causa & Efeito

> “O cenário global dita a causa, o gráfico registra o efeito.”

Dashboard interativo de trading (tema dark institucional) construído em **React + Vite + Tailwind**, focado na metodologia de **Macrotrading** (Léo Molini): Macro → GEX → Volume Profile → Wyckoff (Volume + Delta) → IFR → Fluxo, com **Checklist 4 de 5** e **Copiloto de Leitura**.

Funciona como **site**, como **app instalável no PC** (Chrome/Edge) e como **app Android** (PWA ou APK via PWABuilder/Bubblewrap).

---

## Estrutura do painel

| Área | Conteúdo |
| --- | --- |
| **Faixa superior — A Causa** | Painel Intermarket (US10Y, DXY, S&P 500, DI1F27, WTI, Ouro) com sparklines e leitura automática · Mapa de Volatilidade & GEX (Positive/Negative Gamma, Call Wall, Put Wall, Zero Gamma, IV, perfil de gamma, **edição manual dos níveis do Morning Call**) · Termômetro de Confluência 0–100% (Causa 50 + Efeito 50) |
| **Esquerda 60% — O Efeito** | Candles 1m com **Volume Profile (VPVR)** destacando VAH/VAL/POC, **VWAP**, Call/Put Wall e Zero Gamma plotados no preço, marcas de absorção (▲A/▼A), plano operacional (stop/alvo) · Subgráfico **Volume + Delta (saldo de agressão) + CVD** · Subgráfico **IFR(14)** com detecção de divergência · crosshair, zoom (scroll) e navegação (arraste) |
| **Centro 20% — Fluxo** | **Times & Trades filtrado** (só lotes institucionais, destaque para “Ordem Original”) com saldo de agressão · **Fluxo Estrangeiro** (UBS, JPM, MS, GS) com alinhamento à direção dos juros americanos |
| **Direita 20% — Checklist** | Regra 4/5: Causa Macro · Regime GEX · Localização (VAH/VAL/POC/VWAP) · Wyckoff (Esforço × Resultado) · Força (IFR). Gatilho liberado só com 4 de 5 → entrada, invalidação, alvos e R:R |

**Controles:** seletor de ativos (WINFUT, WDOFUT, ES/S&P 500, BTCUSDT), velocidade (1x/2x/4x), pausa e cenários simulados:

- Mercado Balanceado (Neutro)
- Abertura US10Y + Absorção Wyckoff no Dólar
- Regime Negative Gamma (Aceleração)
- Positive Gamma: Pinning entre Walls
- Fechamento US10Y + Gringo Comprador (Risk-On)
- Armadilha: Preço sem Delta (Divergência)

**Copiloto (botão 🧭):** gera o relatório “Causa → Valor → Wyckoff → Veredito” com os dados do painel, e fornece o **prompt pronto** para enviar prints do Profit/TradingView a um assistente de IA (ChatGPT, Claude, Gemini), além do snapshot JSON.

---

## Rodando

```bash
npm install
npm run dev      # desenvolvimento
npm run build    # gera dist/ (index.html único + manifest, sw.js e ícones)
npm run preview  # testa o build
```

Teste determinístico dos cenários (motor + checklist) no terminal:

```bash
npx esbuild scripts/sim-test.ts --bundle --platform=node --format=cjs --outfile=/tmp/sim-test.cjs && node /tmp/sim-test.cjs
```

---

## Instalar como app

### 💻 PC (Windows / macOS / Linux)
1. Publique a pasta `dist/` em um host HTTPS (Vercel, Netlify, GitHub Pages, Cloudflare Pages) — ou rode `npm run preview` localmente.
2. Abra no **Chrome** ou **Edge** → ícone **“Instalar”** na barra de endereço (ou botão **⬇ App** dentro do painel).
3. O painel vira uma janela própria, ideal para deixar ao lado do Profit em outro monitor.
4. Executável nativo (opcional): empacote o `dist/` com **Electron** ou **Tauri**.

### 📱 Android (PWA)
Chrome → Menu ⋮ → **“Instalar app”** / “Adicionar à tela inicial”. Abre em tela cheia e funciona offline (service worker).

### 📦 Gerar um `.apk` / `.aab`
1. Publique o `dist/` em HTTPS (o manifesto está em `/manifest.webmanifest`).
2. Acesse **https://www.pwabuilder.com** → cole a URL → **Package for stores → Android** → baixe o APK/AAB assinado (Trusted Web Activity).
3. Alternativa via CLI:
   ```bash
   npx @bubblewrap/cli init --manifest https://SEU-DOMINIO/manifest.webmanifest
   npx @bubblewrap/cli build
   ```
4. Alternativa híbrida: `npm i @capacitor/core @capacitor/cli @capacitor/android && npx cap init && npx cap add android && npx cap copy && npx cap open android`.

### 🍎 iPhone/iPad
Safari → Compartilhar → **Adicionar à Tela de Início**.

---

## Conectando dados reais

Os dados atuais são **simulados** (motor em `src/engine/simulation.ts`). O restante do app consome apenas o `EngineSnapshot` (`src/engine/types.ts`), então para dados reais basta alimentar essa estrutura:

- **Candles / Volume / Delta:** feed da corretora (Profit RTD/DDE via ponte local, websocket da Binance para `BTCUSDT`, Databento/Rithmic para ES).
- **Macro:** cotações de US10Y, DXY, DI e commodities (TradingView, Investing, B3 UP2DATA, APIs de dados).
- **GEX:** como Profit/TradingView não calculam GEX nativamente, use o botão **“Editar níveis”** para inserir Call Wall, Put Wall, Zero Gamma e IV do Morning Call do dia (ou integre uma planilha/API de opções).
- **Fluxo estrangeiro / T&T por corretora:** disponível em plataformas com ranking de corretoras (Profit Pro, Nelogica Flow, Tryd).

A lógica de leitura (macro, localização de valor, Wyckoff, IFR, GEX, fluxo, checklist e confluência) está em `src/engine/analysis.ts`, e o gerador do relatório do Copiloto em `src/engine/report.ts`.

---

## Regra do Checklist (resumo)

1. **Causa Macro:** US10Y e DXY (com thresholds de 2 bps / 0,10) validam a direção do ativo segundo sua correlação (WIN/ES/BTC inversa; WDO direta).
2. **Regime GEX:** preço testando Call/Put Wall ou rompendo o Zero Gamma; regime positivo favorece reversão na parede, negativo favorece aceleração.
3. **Localização:** preço em VAH/VAL (ou fora da área: “caro/barato”), no POC ou testando a VWAP.
4. **Wyckoff:** volume ≥ 1,5× a média com absorção (Delta contra o candle), rejeição (pavio) ou esforço = resultado a favor da direção.
5. **IFR:** exaustão na extremidade (virada a partir de 40/60, divergência) ou rompimento de força (cruzamento do 50).

Gatilho só com **4 de 5** convergindo. O painel ainda alerta quando a entrada está “esticada” (fora da área de valor com IFR em extremo), sugerindo esperar o pullback.

> Dados simulados para estudo da metodologia. Não constitui recomendação de investimento.
