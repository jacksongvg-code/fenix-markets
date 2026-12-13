// Universo de ativos — B3 (Brasil, R$) e EUA (Wall Street, US$), SEMPRE separados.
// Preços-base aproximados: servem de âncora para a simulação quando não há dado real.

export type Market = "B3" | "US" | "CR";
export type CategoryB3 = "acoes" | "indices" | "futuros" | "fiis" | "etfs" | "bdrs";
export type CategoryUS = "acoes" | "indices" | "futuros" | "etfs" | "juros" | "adrs";
export type CategoryCR = "spot" | "pares" | "derivativos" | "etfs_us" | "etfs_b3" | "empresas";
export type Category = CategoryB3 | CategoryUS | CategoryCR;
export type Venue = "CRIPTO" | "B3" | "US";

export interface Instrument {
  t: string; // ticker
  n: string; // nome
  m: Market;
  c: Category;
  s: string; // setor / grupo
  p: number; // preço-base
  d: number; // casas decimais
  v: number; // multiplicador de volatilidade
  pair?: string; // ativo correspondente no OUTRO mercado (BDR ↔ ação EUA, ADR ↔ ação B3)
  unit?: string; // unidade de cotação quando não é moeda (pts, % a.a.)
  venue?: Venue; // (aba Bitcoin) onde o ativo é realmente negociado
  ccy?: string; // (aba Bitcoin) moeda de cotação exibida: USDT, R$, US$, BTC, € ...
  bn?: string; // símbolo Binance (cotação real grátis)
  okx?: string; // instId OKX (perpétuos + funding reais)
}

export interface MarketMeta {
  id: Market;
  name: string;
  short: string;
  exchange: string;
  city: string;
  tz: string;
  currency: string;
  accent: string; // cor de identidade do mercado (nunca verde/vermelho)
  categories: { id: Category; label: string; hint: string }[];
}

export const MARKETS: Record<Market, MarketMeta> = {
  B3: {
    id: "B3",
    name: "Brasil · B3",
    short: "B3",
    exchange: "B3 — Brasil, Bolsa, Balcão",
    city: "São Paulo",
    tz: "America/Sao_Paulo",
    currency: "R$",
    accent: "#facc15",
    categories: [
      { id: "acoes", label: "Ações", hint: "Ações brasileiras por setor (carteira Ibovespa e principais)" },
      { id: "indices", label: "Índices", hint: "Ibovespa, IFIX, Small Caps e índices setoriais" },
      { id: "futuros", label: "Futuros", hint: "Mini índice, mini dólar, DI, commodities agro" },
      { id: "fiis", label: "FIIs", hint: "Fundos imobiliários (cota em R$)" },
      { id: "etfs", label: "ETFs", hint: "ETFs listados na B3, em R$" },
      { id: "bdrs", label: "BDRs", hint: "Empresas estrangeiras negociadas NA B3, em R$" },
    ],
  },
  US: {
    id: "US",
    name: "EUA · Wall Street",
    short: "EUA",
    exchange: "NYSE · Nasdaq · CME",
    city: "Nova York",
    tz: "America/New_York",
    currency: "US$",
    accent: "#818cf8",
    categories: [
      { id: "acoes", label: "Ações", hint: "Ações americanas por setor (principais do S&P 500)" },
      { id: "indices", label: "Índices", hint: "S&P 500, Nasdaq 100, Dow Jones, Russell, VIX" },
      { id: "futuros", label: "Futuros", hint: "CME/CBOT/NYMEX/COMEX: índices, energia, metais, juros, moedas" },
      { id: "etfs", label: "ETFs", hint: "ETFs americanos, em US$" },
      { id: "juros", label: "Juros", hint: "Treasuries — rendimento (% a.a.)" },
      { id: "adrs", label: "ADRs Brasil", hint: "Empresas BRASILEIRAS negociadas em Nova York, em US$" },
    ],
  },
  CR: {
    id: "CR",
    name: "Bitcoin · Cripto",
    short: "BTC",
    exchange: "Binance · OKX · CME · Nasdaq/NYSE · B3",
    city: "24h · 7 dias",
    tz: "UTC",
    currency: "multimoeda",
    accent: "#f7931a",
    categories: [
      { id: "spot", label: "À vista", hint: "Bitcoin à vista em várias moedas (Binance, 24/7)" },
      { id: "pares", label: "Pares em BTC", hint: "Altcoins cotadas EM bitcoin (ex.: ETH/BTC)" },
      { id: "derivativos", label: "Futuros e perpétuos", hint: "Perpétuos (OKX), futuros CME (EUA) e futuro BIT (B3)" },
      { id: "etfs_us", label: "ETFs EUA", hint: "ETFs de Bitcoin listados nos EUA, em US$ (pregão americano)" },
      { id: "etfs_b3", label: "ETFs B3", hint: "ETFs de Bitcoin/cripto listados na B3, em R$ (pregão brasileiro)" },
      { id: "empresas", label: "Empresas", hint: "Mineradoras e empresas com Bitcoin em tesouraria" },
    ],
  },
};

// ---------------------------------------------------------------------------
type Row = [string, string, number] | [string, string, number, string];

function group(m: Market, c: Category, s: string, rows: Row[], v = 1, d = 2, unit?: string): Instrument[] {
  return rows.map((r) => ({ t: r[0], n: r[1], m, c, s, p: r[2], d, v, pair: r[3], unit }));
}

// =============================== B3 ========================================
const B3_ACOES: Instrument[] = [
  ...group("B3", "acoes", "Financeiro", [
    ["ITUB4", "Itaú Unibanco PN", 36.4],
    ["BBDC4", "Bradesco PN", 15.1],
    ["BBDC3", "Bradesco ON", 13.2],
    ["BBAS3", "Banco do Brasil ON", 22.6],
    ["SANB11", "Santander Brasil Unit", 28.9],
    ["BPAC11", "BTG Pactual Unit", 42.7],
    ["ITSA4", "Itaúsa PN", 10.9],
    ["B3SA3", "B3 ON", 13.4],
    ["BBSE3", "BB Seguridade ON", 36.8],
    ["CXSE3", "Caixa Seguridade ON", 15.6],
    ["PSSA3", "Porto Seguro ON", 45.2],
    ["IRBR3", "IRB Re ON", 48.5],
  ]),
  ...group("B3", "acoes", "Petróleo e Gás", [
    ["PETR4", "Petrobras PN", 39.8],
    ["PETR3", "Petrobras ON", 42.6],
    ["PRIO3", "PetroRio ON", 41.3],
    ["RECV3", "PetroReconcavo ON", 14.2],
    ["BRAV3", "Brava Energia ON", 17.9],
    ["CSAN3", "Cosan ON", 7.9],
    ["UGPA3", "Ultrapar ON", 18.6],
    ["VBBR3", "Vibra Energia ON", 21.4],
  ], 1.15),
  ...group("B3", "acoes", "Mineração e Siderurgia", [
    ["VALE3", "Vale ON", 56.2],
    ["CMIN3", "CSN Mineração ON", 5.4],
    ["GGBR4", "Gerdau PN", 17.3],
    ["GOAU4", "Metalúrgica Gerdau PN", 9.8],
    ["CSNA3", "CSN ON", 8.9],
    ["USIM5", "Usiminas PNA", 5.6],
    ["BRAP4", "Bradespar PN", 17.8],
  ], 1.2),
  ...group("B3", "acoes", "Energia Elétrica", [
    ["ELET3", "Eletrobras ON", 41.5],
    ["ELET6", "Eletrobras PNB", 45.1],
    ["EQTL3", "Equatorial ON", 33.2],
    ["CMIG4", "Cemig PN", 11.4],
    ["CPLE6", "Copel PNB", 10.6],
    ["ENGI11", "Energisa Unit", 44.1],
    ["TAEE11", "Taesa Unit", 34.8],
    ["EGIE3", "Engie Brasil ON", 40.2],
    ["CPFE3", "CPFL Energia ON", 36.9],
    ["AURE3", "Auren ON", 9.6],
    ["ISAE4", "ISA Energia PN", 23.7],
    ["NEOE3", "Neoenergia ON", 21.3],
  ], 0.8),
  ...group("B3", "acoes", "Saneamento", [
    ["SBSP3", "Sabesp ON", 104.6],
    ["CSMG3", "Copasa ON", 22.8],
    ["SAPR11", "Sanepar Unit", 28.4],
  ], 0.85),
  ...group("B3", "acoes", "Varejo e Consumo", [
    ["MGLU3", "Magazine Luiza ON", 8.9],
    ["LREN3", "Lojas Renner ON", 15.7],
    ["ASAI3", "Assaí ON", 7.6],
    ["CRFB3", "Carrefour Brasil ON", 7.2],
    ["PCAR3", "Pão de Açúcar ON", 3.4],
    ["AZZA3", "Azzas 2154 ON", 33.5],
    ["VIVA3", "Vivara ON", 24.6],
    ["PETZ3", "Petz ON", 4.6],
    ["CEAB3", "C&A ON", 13.9],
    ["SMFT3", "Smart Fit ON", 22.4],
  ], 1.35),
  ...group("B3", "acoes", "Alimentos e Bebidas", [
    ["ABEV3", "Ambev ON", 13.1],
    ["JBSS3", "JBS ON", 39.5],
    ["MRFG3", "Marfrig ON", 21.7],
    ["BEEF3", "Minerva ON", 5.2],
    ["SLCE3", "SLC Agrícola ON", 17.6],
    ["SMTO3", "São Martinho ON", 18.9],
    ["MDIA3", "M. Dias Branco ON", 25.3],
  ]),
  ...group("B3", "acoes", "Saúde", [
    ["RDOR3", "Rede D'Or ON", 34.2],
    ["HAPV3", "Hapvida ON", 37.8],
    ["RADL3", "Raia Drogasil ON", 20.6],
    ["FLRY3", "Fleury ON", 13.4],
    ["HYPE3", "Hypera ON", 21.1],
  ], 1.2),
  ...group("B3", "acoes", "Indústria e Bens de Capital", [
    ["WEGE3", "WEG ON", 44.8],
    ["EMBR3", "Embraer ON", 75.3, "ERJ"],
    ["RAIL3", "Rumo ON", 16.8],
    ["POMO4", "Marcopolo PN", 7.9],
    ["RENT3", "Localiza ON", 44.6],
    ["MOVI3", "Movida ON", 7.1],
    ["VAMO3", "Vamos ON", 4.6],
  ]),
  ...group("B3", "acoes", "Papel, Celulose e Química", [
    ["SUZB3", "Suzano ON", 52.4],
    ["KLBN11", "Klabin Unit", 19.6],
    ["BRKM5", "Braskem PNA", 8.4],
    ["UNIP6", "Unipar PNB", 58.2],
  ], 1.1),
  ...group("B3", "acoes", "Construção e Imóveis", [
    ["CYRE3", "Cyrela ON", 25.7],
    ["MRVE3", "MRV ON", 7.4],
    ["EZTC3", "EZTec ON", 15.2],
    ["DIRR3", "Direcional ON", 37.4],
    ["CURY3", "Cury ON", 27.9],
    ["MULT3", "Multiplan ON", 26.8],
    ["IGTI11", "Iguatemi Unit", 21.5],
    ["ALOS3", "Allos ON", 23.1],
  ], 1.25),
  ...group("B3", "acoes", "Telecom e Tecnologia", [
    ["VIVT3", "Telefônica Vivo ON", 31.8],
    ["TIMS3", "TIM ON", 18.7],
    ["TOTS3", "Totvs ON", 41.6],
    ["LWSA3", "Locaweb ON", 4.4],
  ]),
  ...group("B3", "acoes", "Transporte e Logística", [
    ["AZUL4", "Azul PN", 3.1],
    ["MOTV3", "Motiva (CCR) ON", 13.6],
    ["ECOR3", "Ecorodovias ON", 7.8],
    ["STBP3", "Santos Brasil ON", 13.2],
  ], 1.4),
  ...group("B3", "acoes", "Educação", [
    ["COGN3", "Cogna ON", 2.9],
    ["YDUQ3", "Yduqs ON", 12.4],
  ], 1.5),
];

// pares ADR para ações brasileiras
const ADR_OF: Record<string, string> = {
  PETR4: "PBR",
  VALE3: "VALE",
  ITUB4: "ITUB",
  BBDC4: "BBD",
  ABEV3: "ABEV",
  GGBR4: "GGB",
  SBSP3: "SBS",
  EMBR3: "ERJ",
};
for (const a of B3_ACOES) if (ADR_OF[a.t]) a.pair = ADR_OF[a.t];

const B3_INDICES: Instrument[] = [
  ...group("B3", "indices", "Amplos", [
    ["IBOV", "Ibovespa", 136420],
    ["IBXX", "IBrX 100", 57380],
    ["SMLL", "Small Caps", 2125],
    ["IDIV", "Dividendos", 9310],
  ], 0.7, 0, "pts"),
  ...group("B3", "indices", "Imobiliário", [["IFIX", "Índice de FIIs", 3365]], 0.25, 0, "pts"),
  ...group("B3", "indices", "Setoriais", [
    ["IFNC", "Financeiro", 15020],
    ["IMAT", "Materiais Básicos", 5130],
    ["IEEX", "Energia Elétrica", 101400],
    ["ICON", "Consumo", 2985],
    ["IMOB", "Imobiliário", 935],
    ["UTIL", "Utilidade Pública", 11240],
  ], 0.85, 0, "pts"),
];

const B3_FUTUROS: Instrument[] = [
  ...group("B3", "futuros", "Índice", [
    ["WIN", "Mini Índice Bovespa", 138550],
    ["IND", "Índice Bovespa cheio", 138550],
  ], 0.8, 0, "pts"),
  ...group("B3", "futuros", "Câmbio", [
    ["WDO", "Mini Dólar", 5762.5],
    ["DOL", "Dólar cheio", 5762.5],
  ], 0.55, 1, "pts"),
  ...group("B3", "futuros", "Juros (DI)", [
    ["DI1F26", "DI Jan/26", 14.92],
    ["DI1F27", "DI Jan/27", 14.38],
    ["DI1F29", "DI Jan/29", 13.62],
    ["DI1F31", "DI Jan/31", 13.71],
  ], 0.15, 3, "% a.a."),
  ...group("B3", "futuros", "Agro", [
    ["BGI", "Boi Gordo (R$/@)", 318.4],
    ["CCM", "Milho (R$/sc)", 71.3],
    ["ICF", "Café Arábica (US$/sc)", 412.5],
    ["SJC", "Soja Cross (US$/sc)", 24.6],
  ], 0.7),
  ...group("B3", "futuros", "Internacionais na B3", [["WSP", "Mini S&P 500 (B3)", 5986.25]], 1, 2, "pts"),
];

const B3_FIIS: Instrument[] = [
  ...group("B3", "fiis", "Papel (Recebíveis)", [
    ["MXRF11", "Maxi Renda", 9.62],
    ["KNCR11", "Kinea Rendimentos", 104.8],
    ["CPTS11", "Capitânia Securities", 7.84],
    ["IRDM11", "Iridium Recebíveis", 66.1],
    ["RECR11", "REC Recebíveis", 79.3],
    ["KNIP11", "Kinea Índices de Preços", 88.6],
  ], 0.3),
  ...group("B3", "fiis", "Logística", [
    ["HGLG11", "CSHG Logística", 158.4],
    ["BTLG11", "BTG Logística", 101.2],
    ["XPLG11", "XP Log", 98.7],
    ["VILG11", "Vinci Logística", 84.5],
  ], 0.3),
  ...group("B3", "fiis", "Shoppings", [
    ["XPML11", "XP Malls", 103.6],
    ["VISC11", "Vinci Shopping", 104.2],
    ["HGBS11", "Hedge Brasil Shopping", 19.8],
  ], 0.3),
  ...group("B3", "fiis", "Híbridos e Renda", [
    ["KNRI11", "Kinea Renda Imobiliária", 141.7],
    ["HGRU11", "CSHG Renda Urbana", 121.3],
    ["TGAR11", "TG Ativo Real", 88.9],
    ["JSRE11", "JS Real Estate", 61.4],
  ], 0.3),
];

const B3_ETFS: Instrument[] = [
  ...group("B3", "etfs", "Bolsa Brasil", [
    ["BOVA11", "iShares Ibovespa", 132.6],
    ["BOVV11", "It Now Ibovespa", 137.2],
    ["SMAL11", "iShares Small Cap", 99.1],
    ["DIVO11", "It Now Dividendos", 104.3],
    ["FIND11", "It Now Financeiro", 105.8],
  ], 0.7),
  ...group("B3", "etfs", "Exterior (em R$)", [
    ["IVVB11", "iShares S&P 500 (R$)", 365.4],
    ["NASD11", "Trend Nasdaq 100 (R$)", 16.9],
    ["SPXI11", "It Now S&P 500 (R$)", 356.2],
    ["ACWI11", "iShares MSCI ACWI (R$)", 118.6],
    ["XINA11", "Trend China (R$)", 8.4],
  ], 0.8),
  ...group("B3", "etfs", "Renda Fixa e Ouro", [
    ["IMAB11", "It Now IMA-B", 84.2],
    ["B5P211", "It Now IMA-B5 P2", 99.6],
    ["GOLD11", "Trend Ouro (R$)", 18.7],
  ], 0.6),
];

const B3_BDRS: Instrument[] = group("B3", "bdrs", "BDRs (empresas estrangeiras em R$)", [
  ["AAPL34", "Apple (BDR)", 63.4, "AAPL"],
  ["MSFT34", "Microsoft (BDR)", 99.8, "MSFT"],
  ["NVDC34", "Nvidia (BDR)", 17.1, "NVDA"],
  ["AMZO34", "Amazon (BDR)", 64.2, "AMZN"],
  ["GOGL34", "Alphabet (BDR)", 81.5, "GOOGL"],
  ["M1TA34", "Meta (BDR)", 129.3, "META"],
  ["TSLA34", "Tesla (BDR)", 92.6, "TSLA"],
  ["NFLX34", "Netflix (BDR)", 125.4, "NFLX"],
  ["BERK34", "Berkshire Hathaway (BDR)", 140.1, "BRK.B"],
  ["JPMC34", "JPMorgan (BDR)", 157.8, "JPM"],
  ["COCA34", "Coca-Cola (BDR)", 66.3, "KO"],
  ["MCDC34", "McDonald's (BDR)", 75.6, "MCD"],
  ["DISB34", "Disney (BDR)", 55.8, "DIS"],
  ["ROXO34", "Nubank (BDR)", 13.6, "NU"],
  ["MELI34", "Mercado Livre (BDR)", 112.4],
]);

// =============================== EUA =======================================
const US_ACOES: Instrument[] = [
  ...group("US", "acoes", "Tecnologia", [
    ["AAPL", "Apple", 229.8, "AAPL34"],
    ["MSFT", "Microsoft", 476.2, "MSFT34"],
    ["NVDA", "Nvidia", 178.4, "NVDC34"],
    ["AVGO", "Broadcom", 312.6],
    ["ORCL", "Oracle", 236.1],
    ["CRM", "Salesforce", 254.8],
    ["AMD", "AMD", 162.3],
    ["ADBE", "Adobe", 362.5],
    ["CSCO", "Cisco", 68.4],
    ["INTC", "Intel", 24.1],
    ["QCOM", "Qualcomm", 158.7],
    ["IBM", "IBM", 251.3],
    ["TXN", "Texas Instruments", 196.5],
    ["MU", "Micron", 118.9],
    ["PLTR", "Palantir", 154.2],
  ], 1.3),
  ...group("US", "acoes", "Comunicação", [
    ["GOOGL", "Alphabet A", 196.4, "GOGL34"],
    ["META", "Meta Platforms", 738.6, "M1TA34"],
    ["NFLX", "Netflix", 1215.4, "NFLX34"],
    ["DIS", "Walt Disney", 118.2, "DISB34"],
    ["T", "AT&T", 28.1],
    ["VZ", "Verizon", 43.6],
    ["TMUS", "T-Mobile US", 241.8],
  ], 1.1),
  ...group("US", "acoes", "Consumo Discricionário", [
    ["AMZN", "Amazon", 228.6, "AMZO34"],
    ["TSLA", "Tesla", 332.1, "TSLA34"],
    ["HD", "Home Depot", 381.4],
    ["MCD", "McDonald's", 301.2, "MCDC34"],
    ["NKE", "Nike", 72.6],
    ["SBUX", "Starbucks", 89.4],
    ["BKNG", "Booking Holdings", 5480.0],
    ["LOW", "Lowe's", 238.7],
  ], 1.2),
  ...group("US", "acoes", "Consumo Básico", [
    ["WMT", "Walmart", 98.3],
    ["PG", "Procter & Gamble", 158.6],
    ["KO", "Coca-Cola", 69.8, "COCA34"],
    ["PEP", "PepsiCo", 142.1],
    ["COST", "Costco", 965.4],
    ["PM", "Philip Morris", 172.5],
    ["MDLZ", "Mondelez", 66.9],
  ], 0.7),
  ...group("US", "acoes", "Financeiro", [
    ["BRK.B", "Berkshire Hathaway B", 487.6, "BERK34"],
    ["JPM", "JPMorgan Chase", 289.4, "JPMC34"],
    ["V", "Visa", 351.2],
    ["MA", "Mastercard", 572.8],
    ["BAC", "Bank of America", 47.6],
    ["WFC", "Wells Fargo", 79.3],
    ["GS", "Goldman Sachs", 712.5],
    ["MS", "Morgan Stanley", 141.8],
    ["C", "Citigroup", 81.2],
    ["AXP", "American Express", 312.4],
    ["BLK", "BlackRock", 1068.0],
  ]),
  ...group("US", "acoes", "Saúde", [
    ["LLY", "Eli Lilly", 768.4],
    ["UNH", "UnitedHealth", 302.6],
    ["JNJ", "Johnson & Johnson", 162.1],
    ["ABBV", "AbbVie", 189.7],
    ["MRK", "Merck", 82.4],
    ["PFE", "Pfizer", 24.6],
    ["TMO", "Thermo Fisher", 428.3],
    ["ABT", "Abbott", 131.5],
    ["AMGN", "Amgen", 291.2],
  ], 0.9),
  ...group("US", "acoes", "Energia", [
    ["XOM", "ExxonMobil", 109.8],
    ["CVX", "Chevron", 152.4],
    ["COP", "ConocoPhillips", 94.6],
    ["SLB", "Schlumberger", 35.2],
    ["EOG", "EOG Resources", 121.3],
    ["OXY", "Occidental", 43.8],
  ], 1.15),
  ...group("US", "acoes", "Indústria", [
    ["GE", "GE Aerospace", 246.7],
    ["CAT", "Caterpillar", 398.2],
    ["BA", "Boeing", 221.4],
    ["HON", "Honeywell", 228.6],
    ["UPS", "UPS", 98.7],
    ["RTX", "RTX", 151.3],
    ["LMT", "Lockheed Martin", 462.8],
    ["DE", "Deere", 512.4],
    ["UNP", "Union Pacific", 231.9],
  ]),
  ...group("US", "acoes", "Materiais", [
    ["LIN", "Linde", 468.2],
    ["FCX", "Freeport-McMoRan", 44.6],
    ["NEM", "Newmont", 61.8],
    ["SHW", "Sherwin-Williams", 345.1],
  ], 1.1),
  ...group("US", "acoes", "Utilidades", [
    ["NEE", "NextEra Energy", 72.4],
    ["DUK", "Duke Energy", 121.6],
    ["SO", "Southern Co.", 92.3],
  ], 0.6),
  ...group("US", "acoes", "Imobiliário (REITs)", [
    ["PLD", "Prologis", 108.4],
    ["AMT", "American Tower", 214.6],
    ["O", "Realty Income", 57.9],
  ], 0.7),
  ...group("US", "acoes", "Fintech LatAm", [["NU", "Nu Holdings (Nubank)", 13.2, "ROXO34"]], 1.5),
];

const US_INDICES: Instrument[] = [
  ...group("US", "indices", "Amplos", [
    ["SPX", "S&P 500", 6012.4],
    ["NDX", "Nasdaq 100", 21640.2],
    ["DJI", "Dow Jones Industrial", 44210.5],
    ["RUT", "Russell 2000", 2238.6],
  ], 0.7, 2, "pts"),
  ...group("US", "indices", "Setoriais e Volatilidade", [
    ["SOX", "Philadelphia Semiconductor", 5412.3],
    ["VIX", "VIX (volatilidade S&P)", 16.4],
    ["DXY", "Dollar Index (ICE)", 104.25],
  ], 0.8, 2, "pts"),
];
US_INDICES.find((i) => i.t === "VIX")!.v = 3;
US_INDICES.find((i) => i.t === "DXY")!.v = 0.25;

const US_FUTUROS: Instrument[] = [
  ...group("US", "futuros", "Índices (CME)", [
    ["ES", "E-mini S&P 500", 6025.25],
    ["MES", "Micro E-mini S&P 500", 6025.25],
    ["NQ", "E-mini Nasdaq 100", 21705.5],
    ["MNQ", "Micro E-mini Nasdaq 100", 21705.5],
    ["YM", "E-mini Dow", 44290],
    ["RTY", "E-mini Russell 2000", 2244.6],
  ], 0.75, 2, "pts"),
  ...group("US", "futuros", "Energia (NYMEX)", [
    ["CL", "Petróleo WTI", 71.42],
    ["NG", "Gás Natural", 3.42],
  ], 1.3),
  ...group("US", "futuros", "Metais (COMEX)", [
    ["GC", "Ouro", 2938.6],
    ["SI", "Prata", 32.84],
    ["HG", "Cobre", 4.62],
  ], 0.9),
  ...group("US", "futuros", "Juros (CBOT)", [
    ["ZN", "T-Note 10 anos", 110.52],
    ["ZB", "T-Bond 30 anos", 115.84],
  ], 0.3, 3),
  ...group("US", "futuros", "Agrícolas (CBOT)", [
    ["ZS", "Soja (¢/bu)", 1042.5],
    ["ZC", "Milho (¢/bu)", 452.25],
  ], 0.8),
  ...group("US", "futuros", "Moedas (CME)", [
    ["6E", "Euro FX", 1.0842],
    ["6L", "Real Brasileiro (BRL)", 0.17345],
  ], 0.6, 4),
];
US_FUTUROS.find((i) => i.t === "6L")!.d = 5;

const US_ETFS: Instrument[] = [
  ...group("US", "etfs", "Índices EUA", [
    ["SPY", "SPDR S&P 500", 599.4],
    ["VOO", "Vanguard S&P 500", 551.2],
    ["QQQ", "Invesco QQQ (Nasdaq 100)", 526.8],
    ["DIA", "SPDR Dow Jones", 441.6],
    ["IWM", "iShares Russell 2000", 222.4],
    ["VTI", "Vanguard Total Market", 296.3],
  ], 0.7),
  ...group("US", "etfs", "Setoriais (SPDR)", [
    ["XLK", "Tecnologia", 241.6],
    ["XLF", "Financeiro", 51.2],
    ["XLE", "Energia", 88.4],
    ["XLV", "Saúde", 138.9],
    ["XLY", "Consumo Discricionário", 218.4],
    ["XLP", "Consumo Básico", 80.6],
    ["XLI", "Indústria", 140.2],
    ["XLU", "Utilidades", 79.8],
    ["SMH", "Semicondutores", 254.6],
  ], 0.85),
  ...group("US", "etfs", "Internacional", [
    ["EWZ", "iShares MSCI Brasil (em US$)", 27.4],
    ["EEM", "iShares Emergentes", 44.8],
  ], 1.1),
  ...group("US", "etfs", "Renda Fixa e Commodities", [
    ["TLT", "Treasury 20+ anos", 88.6],
    ["IEF", "Treasury 7-10 anos", 94.2],
    ["HYG", "High Yield", 79.6],
    ["LQD", "Investment Grade", 108.4],
    ["GLD", "SPDR Gold", 271.8],
    ["SLV", "iShares Silver", 29.6],
    ["USO", "US Oil Fund", 76.3],
    ["VNQ", "Vanguard Real Estate", 91.4],
  ], 0.6),
];

const US_JUROS: Instrument[] = group("US", "juros", "Treasuries (rendimento)", [
  ["US03M", "T-Bill 3 meses", 4.312],
  ["US02Y", "Treasury 2 anos", 3.982],
  ["US05Y", "Treasury 5 anos", 4.064],
  ["US10Y", "Treasury 10 anos", 4.285],
  ["US30Y", "Treasury 30 anos", 4.812],
], 0.08, 3, "% a.a.");

const US_ADRS: Instrument[] = group("US", "adrs", "ADRs (empresas brasileiras em US$)", [
  ["PBR", "Petrobras (ADR)", 13.6, "PETR4"],
  ["VALE", "Vale (ADR)", 9.74, "VALE3"],
  ["ITUB", "Itaú Unibanco (ADR)", 6.31, "ITUB4"],
  ["BBD", "Bradesco (ADR)", 2.62, "BBDC4"],
  ["ABEV", "Ambev (ADR)", 2.27, "ABEV3"],
  ["GGB", "Gerdau (ADR)", 3.0, "GGBR4"],
  ["SBS", "Sabesp (ADR)", 18.1, "SBSP3"],
  ["ERJ", "Embraer (ADR)", 52.2, "EMBR3"],
  ["XP", "XP Inc.", 17.9],
  ["STNE", "StoneCo", 14.6],
  ["PAGS", "PagSeguro", 9.1],
], 1.25);


// =============================== BITCOIN ===================================
// Aba própria. Cada ativo informa ONDE é negociado (venue) e em QUAL moeda (ccy).
type CRow = { t: string; n: string; p: number; d: number; v?: number; ccy: string; venue: Venue; s: string; bn?: string; okx?: string; unit?: string };
const cr = (c: CategoryCR, rows: CRow[]): Instrument[] =>
  rows.map((r) => ({ t: r.t, n: r.n, m: "CR" as Market, c, s: r.s, p: r.p, d: r.d, v: r.v ?? 2.2, venue: r.venue, ccy: r.ccy, bn: r.bn, okx: r.okx, unit: r.unit }));

const BTC_SPOT = cr("spot", [
  { t: "BTCUSDT", n: "Bitcoin / Tether", p: 96850, d: 2, ccy: "USDT", venue: "CRIPTO", s: "Stablecoins (dólar digital)", bn: "BTCUSDT" },
  { t: "BTCUSDC", n: "Bitcoin / USD Coin", p: 96830, d: 2, ccy: "USDC", venue: "CRIPTO", s: "Stablecoins (dólar digital)", bn: "BTCUSDC" },
  { t: "BTCFDUSD", n: "Bitcoin / First Digital USD", p: 96880, d: 2, ccy: "FDUSD", venue: "CRIPTO", s: "Stablecoins (dólar digital)", bn: "BTCFDUSD" },
  { t: "BTCBRL", n: "Bitcoin / Real", p: 558900, d: 0, ccy: "R$", venue: "CRIPTO", s: "Moedas fiduciárias", bn: "BTCBRL" },
  { t: "BTCEUR", n: "Bitcoin / Euro", p: 89350, d: 2, ccy: "€", venue: "CRIPTO", s: "Moedas fiduciárias", bn: "BTCEUR" },
  { t: "BTCJPY", n: "Bitcoin / Iene", p: 14920000, d: 0, ccy: "¥", venue: "CRIPTO", s: "Moedas fiduciárias", bn: "BTCJPY" },
  { t: "BTCMXN", n: "Bitcoin / Peso mexicano", p: 1658000, d: 0, ccy: "MX$", venue: "CRIPTO", s: "Moedas fiduciárias", bn: "BTCMXN" },
  { t: "BTCTRY", n: "Bitcoin / Lira turca", p: 3415000, d: 0, ccy: "₺", venue: "CRIPTO", s: "Moedas fiduciárias", bn: "BTCTRY" },
  { t: "WBTCUSDT", n: "Wrapped Bitcoin / Tether", p: 96860, d: 2, ccy: "USDT", venue: "CRIPTO", s: "Bitcoin tokenizado", bn: "WBTCUSDT" },
  { t: "WBTCBTC", n: "Wrapped Bitcoin / Bitcoin", p: 1.0002, d: 4, v: 0.02, ccy: "BTC", venue: "CRIPTO", s: "Bitcoin tokenizado", bn: "WBTCBTC" },
]);

const BTC_PARES = cr("pares", [
  { t: "ETHBTC", n: "Ethereum em BTC", p: 0.0306, d: 5, ccy: "BTC", venue: "CRIPTO", s: "Grandes", bn: "ETHBTC" },
  { t: "BNBBTC", n: "BNB em BTC", p: 0.00945, d: 6, ccy: "BTC", venue: "CRIPTO", s: "Grandes", bn: "BNBBTC" },
  { t: "SOLBTC", n: "Solana em BTC", p: 0.0012, d: 7, ccy: "BTC", venue: "CRIPTO", s: "Grandes", bn: "SOLBTC" },
  { t: "XRPBTC", n: "XRP em BTC", p: 0.00001638, d: 8, ccy: "BTC", venue: "CRIPTO", s: "Grandes", bn: "XRPBTC" },
  { t: "ADABTC", n: "Cardano em BTC", p: 0.0000026, d: 8, ccy: "BTC", venue: "CRIPTO", s: "Altcoins", bn: "ADABTC" },
  { t: "DOGEBTC", n: "Dogecoin em BTC", p: 0.000001, d: 8, ccy: "BTC", venue: "CRIPTO", s: "Altcoins", bn: "DOGEBTC" },
  { t: "LTCBTC", n: "Litecoin em BTC", p: 0.000839, d: 6, ccy: "BTC", venue: "CRIPTO", s: "Altcoins", bn: "LTCBTC" },
  { t: "BCHBTC", n: "Bitcoin Cash em BTC", p: 0.00391, d: 6, ccy: "BTC", venue: "CRIPTO", s: "Altcoins", bn: "BCHBTC" },
  { t: "LINKBTC", n: "Chainlink em BTC", p: 0.0001502, d: 7, ccy: "BTC", venue: "CRIPTO", s: "Altcoins", bn: "LINKBTC" },
  { t: "AVAXBTC", n: "Avalanche em BTC", p: 0.0001203, d: 7, ccy: "BTC", venue: "CRIPTO", s: "Altcoins", bn: "AVAXBTC" },
  { t: "DOTBTC", n: "Polkadot em BTC", p: 0.0000114, d: 8, ccy: "BTC", venue: "CRIPTO", s: "Altcoins", bn: "DOTBTC" },
  { t: "TRXBTC", n: "Tron em BTC", p: 0.00000572, d: 8, ccy: "BTC", venue: "CRIPTO", s: "Altcoins", bn: "TRXBTC" },
]);

const BTC_DERIV = cr("derivativos", [
  { t: "BTCUSDT-PERP", n: "Perpétuo BTC margem USDT (OKX)", p: 96880, d: 1, ccy: "USDT", venue: "CRIPTO", s: "Perpétuos 24/7", okx: "BTC-USDT-SWAP" },
  { t: "BTCUSDC-PERP", n: "Perpétuo BTC margem USDC (OKX)", p: 96870, d: 1, ccy: "USDC", venue: "CRIPTO", s: "Perpétuos 24/7", okx: "BTC-USDC-SWAP" },
  { t: "BTCUSD-PERP", n: "Perpétuo BTC margem em BTC (inverso, OKX)", p: 96890, d: 1, ccy: "US$", venue: "CRIPTO", s: "Perpétuos 24/7", okx: "BTC-USD-SWAP" },
  { t: "BTC1!", n: "Bitcoin Futures CME (5 BTC)", p: 97240, d: 0, ccy: "US$", venue: "US", s: "Futuros CME (EUA)" },
  { t: "MBT1!", n: "Micro Bitcoin Futures CME (0,1 BTC)", p: 97240, d: 0, ccy: "US$", venue: "US", s: "Futuros CME (EUA)" },
  { t: "BIT", n: "Bitcoin Futuro (B3)", p: 562400, d: 0, ccy: "R$", venue: "B3", s: "Futuro B3 (Brasil)" },
]);

const BTC_ETFS_US = cr("etfs_us", [
  { t: "IBIT", n: "iShares Bitcoin Trust (BlackRock)", p: 55.1, d: 2, ccy: "US$", venue: "US", s: "Bitcoin à vista" },
  { t: "FBTC", n: "Fidelity Wise Origin Bitcoin", p: 84.9, d: 2, ccy: "US$", venue: "US", s: "Bitcoin à vista" },
  { t: "GBTC", n: "Grayscale Bitcoin Trust", p: 78.6, d: 2, ccy: "US$", venue: "US", s: "Bitcoin à vista" },
  { t: "BTC", n: "Grayscale Bitcoin Mini Trust", p: 43.1, d: 2, ccy: "US$", venue: "US", s: "Bitcoin à vista" },
  { t: "ARKB", n: "ARK 21Shares Bitcoin", p: 96.4, d: 2, ccy: "US$", venue: "US", s: "Bitcoin à vista" },
  { t: "BITB", n: "Bitwise Bitcoin", p: 52.8, d: 2, ccy: "US$", venue: "US", s: "Bitcoin à vista" },
  { t: "HODL", n: "VanEck Bitcoin", p: 28.9, d: 2, ccy: "US$", venue: "US", s: "Bitcoin à vista" },
  { t: "BTCO", n: "Invesco Galaxy Bitcoin", p: 105.2, d: 2, ccy: "US$", venue: "US", s: "Bitcoin à vista" },
  { t: "BRRR", n: "CoinShares Valkyrie Bitcoin", p: 21.4, d: 2, ccy: "US$", venue: "US", s: "Bitcoin à vista" },
  { t: "EZBC", n: "Franklin Bitcoin", p: 54.6, d: 2, ccy: "US$", venue: "US", s: "Bitcoin à vista" },
  { t: "BTCW", n: "WisdomTree Bitcoin", p: 104.8, d: 2, ccy: "US$", venue: "US", s: "Bitcoin à vista" },
  { t: "BITO", n: "ProShares Bitcoin Strategy (futuros)", p: 21.8, d: 2, ccy: "US$", venue: "US", s: "Baseado em futuros" },
  { t: "BITX", n: "2x Bitcoin Strategy (alavancado 2x)", p: 52.4, d: 2, ccy: "US$", venue: "US", s: "Alavancados e inversos" },
  { t: "BITU", n: "ProShares Ultra Bitcoin (2x)", p: 53.1, d: 2, ccy: "US$", venue: "US", s: "Alavancados e inversos" },
  { t: "SBIT", n: "ProShares UltraShort Bitcoin (−2x)", p: 13.2, d: 2, ccy: "US$", venue: "US", s: "Alavancados e inversos" },
  { t: "BITI", n: "ProShares Short Bitcoin (−1x)", p: 32.5, d: 2, ccy: "US$", venue: "US", s: "Alavancados e inversos" },
]);

const BTC_ETFS_B3 = cr("etfs_b3", [
  { t: "QBTC11", n: "QR CME CF Bitcoin", p: 21.6, d: 2, ccy: "R$", venue: "B3", s: "Bitcoin" },
  { t: "BITH11", n: "Hashdex Bitcoin", p: 71.8, d: 2, ccy: "R$", venue: "B3", s: "Bitcoin" },
  { t: "BITI11", n: "It Now Bloomberg Galaxy Bitcoin", p: 94.3, d: 2, ccy: "R$", venue: "B3", s: "Bitcoin" },
  { t: "HASH11", n: "Hashdex Nasdaq Crypto Index (cesta, maioria BTC)", p: 79.4, d: 2, ccy: "R$", venue: "B3", s: "Cesta cripto" },
]);

const BTC_EMPRESAS = cr("empresas", [
  { t: "MSTR", n: "Strategy (MicroStrategy) — maior tesouraria em BTC", p: 412.3, d: 2, v: 3, ccy: "US$", venue: "US", s: "Tesouraria em Bitcoin" },
  { t: "SMLR", n: "Semler Scientific", p: 41.2, d: 2, v: 3, ccy: "US$", venue: "US", s: "Tesouraria em Bitcoin" },
  { t: "CASH3", n: "Méliuz (tesouraria em BTC, B3)", p: 7.8, d: 2, v: 2.6, ccy: "R$", venue: "B3", s: "Tesouraria em Bitcoin" },
  { t: "COIN", n: "Coinbase", p: 312.4, d: 2, v: 2.6, ccy: "US$", venue: "US", s: "Corretoras e serviços" },
  { t: "GLXY", n: "Galaxy Digital", p: 22.5, d: 2, v: 2.8, ccy: "US$", venue: "US", s: "Corretoras e serviços" },
  { t: "MARA", n: "MARA Holdings", p: 18.4, d: 2, v: 3.6, ccy: "US$", venue: "US", s: "Mineradoras" },
  { t: "RIOT", n: "Riot Platforms", p: 11.6, d: 2, v: 3.6, ccy: "US$", venue: "US", s: "Mineradoras" },
  { t: "CLSK", n: "CleanSpark", p: 11.2, d: 2, v: 3.8, ccy: "US$", venue: "US", s: "Mineradoras" },
  { t: "HUT", n: "Hut 8", p: 24.8, d: 2, v: 3.6, ccy: "US$", venue: "US", s: "Mineradoras" },
  { t: "CORZ", n: "Core Scientific", p: 14.3, d: 2, v: 3.4, ccy: "US$", venue: "US", s: "Mineradoras" },
  { t: "IREN", n: "IREN", p: 12.6, d: 2, v: 3.8, ccy: "US$", venue: "US", s: "Mineradoras" },
  { t: "CIFR", n: "Cipher Mining", p: 5.4, d: 2, v: 4, ccy: "US$", venue: "US", s: "Mineradoras" },
  { t: "WULF", n: "TeraWulf", p: 5.1, d: 2, v: 4, ccy: "US$", venue: "US", s: "Mineradoras" },
  { t: "BITF", n: "Bitfarms", p: 1.42, d: 2, v: 4, ccy: "US$", venue: "US", s: "Mineradoras" },
]);

// ---------------------------------------------------------------------------
export const UNIVERSE: Instrument[] = [
  ...B3_ACOES,
  ...B3_INDICES,
  ...B3_FUTUROS,
  ...B3_FIIS,
  ...B3_ETFS,
  ...B3_BDRS,
  ...US_ACOES,
  ...US_INDICES,
  ...US_FUTUROS,
  ...US_ETFS,
  ...US_JUROS,
  ...US_ADRS,
  ...BTC_SPOT,
  ...BTC_PARES,
  ...BTC_DERIV,
  ...BTC_ETFS_US,
  ...BTC_ETFS_B3,
  ...BTC_EMPRESAS,
];

/** chave única: mercado + ticker (evita confundir VALE3 x VALE, ITUB4 x ITUB etc.) */
export const keyOf = (i: { m: Market; t: string }) => `${i.m}:${i.t}`;

export const BY_KEY: Record<string, Instrument> = Object.fromEntries(UNIVERSE.map((i) => [keyOf(i), i]));

export function findPair(i: Instrument): Instrument | undefined {
  if (!i.pair || i.m === "CR") return undefined;
  const other: Market = i.m === "B3" ? "US" : "B3";
  return BY_KEY[`${other}:${i.pair}`];
}

export const HEADLINE: Record<Market, string[]> = {
  B3: ["IBOV", "WIN", "WDO", "IFIX", "SMLL", "DI1F27"],
  US: ["SPX", "NDX", "DJI", "ES", "VIX", "US10Y"],
  CR: ["BTCUSDT", "BTCBRL", "BTCUSDT-PERP", "BTC1!", "IBIT", "MSTR"],
};

export function countBy(m: Market, c: Category) {
  return UNIVERSE.filter((i) => i.m === m && i.c === c).length;
}
