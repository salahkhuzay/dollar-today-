"use client";

import { useEffect, useMemo, useState } from "react";
import { io, type Socket } from "socket.io-client";
import {
  ArrowLeftRight,
  Bitcoin,
  ChevronDown,
  Clock3,
  Coins,
  Globe2,
  Landmark,
  Languages,
  Menu,
  Moon,
  Newspaper,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";

type Rates = {
  rates: Record<string, number>;
  syria: {
    market: { buy: number; sell: number; mid: number; timestamp: string | null; source: string; unit: "SYP_NEW" | "SYP_OLD" } | null;
    official: { buy: number; sell: number; mid: number; timestamp: string | null; source: string } | null;
  };
  meta: { globalSource: string | null; globalRateDate: string | null; globalAvailable: boolean };
};
type Asset = { symbol: string; name: string; price: number | null; change: number | null; currency: string; source: string; updatedAt: string | null };
type AssetsPayload = { assets: Asset[]; source: string; updatedAt: string | null };
type NewsItem = { title: string; url: string; domain: string; publishedAt: string | null; category: "economic" | "political"; language: "ar" | "en"; sourceCountry: string | null; image?: string | null };
type InsightItem = { title: string; url: string; domain: string; publishedAt: string | null; kind: "analysis" | "expert"; language: "ar" | "en"; summary?: string };
type NewsPayload = { articles: NewsItem[]; insights: InsightItem[]; source: string; updatedAt: string; unavailable?: boolean };
type HistoryPoint = { time: string; value: number };
type Detail = { symbol: string; type: "currency" | "asset"; label: string };
type HistoryPayload = { points: HistoryPoint[]; source: string; unavailable?: boolean };
type HaremQuote = { alis?: unknown; satis?: unknown; kapanis?: unknown };

type Lang = "ar" | "en";

const currencies = [
  ["USD", "الدولار الأمريكي", "US Dollar", "🇺🇸"], ["SYP", "الليرة السورية", "Syrian Pound", "SY_NEW"],
  ["TRY", "الليرة التركية", "Turkish Lira", "🇹🇷"], ["EUR", "اليورو", "Euro", "🇪🇺"],
  ["SAR", "الريال السعودي", "Saudi Riyal", "🇸🇦"], ["AED", "الدرهم الإماراتي", "UAE Dirham", "🇦🇪"],
  ["GBP", "الجنيه الإسترليني", "British Pound", "🇬🇧"], ["EGP", "الجنيه المصري", "Egyptian Pound", "🇪🇬"],
  ["KWD", "الدينار الكويتي", "Kuwaiti Dinar", "🇰🇼"], ["QAR", "الريال القطري", "Qatari Riyal", "🇶🇦"],
  ["JOD", "الدينار الأردني", "Jordanian Dinar", "🇯🇴"], ["IQD", "الدينار العراقي", "Iraqi Dinar", "🇮🇶"],
  ["JPY", "الين الياباني", "Japanese Yen", "🇯🇵"], ["CNY", "اليوان الصيني", "Chinese Yuan", "🇨🇳"],
  ["RUB", "الروبل الروسي", "Russian Ruble", "🇷🇺"], ["CAD", "الدولار الكندي", "Canadian Dollar", "🇨🇦"],
  ["SEK", "الكرونة السويدية", "Swedish Krona", "🇸🇪"], ["NOK", "الكرونة النرويجية", "Norwegian Krone", "🇳🇴"],
  ["DKK", "الكرونة الدنماركية", "Danish Krone", "🇩🇰"], ["CHF", "الفرنك السويسري", "Swiss Franc", "🇨🇭"],
  ["AUD", "الدولار الأسترالي", "Australian Dollar", "🇦🇺"], ["INR", "الروبية الهندية", "Indian Rupee", "🇮🇳"],
] as const;

const menu = [
  { id: "currencies", ar: "العملات", en: "Currencies", tone: "blue", icon: Globe2 },
  { id: "commodities", ar: "السلع", en: "Commodities", tone: "gold", icon: Coins },
  { id: "crypto", ar: "العملات الرقمية", en: "Crypto", tone: "violet", icon: Bitcoin },
  { id: "markets", ar: "الأسواق العالمية", en: "Global markets", tone: "cyan", icon: Landmark },
  { id: "news", ar: "الأخبار", en: "News", tone: "rose", icon: Newspaper },
  { id: "converter", ar: "محول العملات", en: "Currency converter", tone: "orange", icon: ArrowLeftRight },
];

const fmt = (n: number | null | undefined, digits = 2) => typeof n === "number" && Number.isFinite(n)
  ? new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(n)
  : "—";

function haremRates(payload: { data?: Record<string, HaremQuote> }) {
  const quotes = payload.data ?? {};
  const numberValue = (value: unknown) => {
    const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(/,/g, "")) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  };
  const mid = (code: string) => {
    const quote = quotes[code];
    const buy = numberValue(quote?.alis);
    const sell = numberValue(quote?.satis);
    return buy && sell ? (buy + sell) / 2 : numberValue(quote?.kapanis);
  };
  const rates: Record<string, number> = {};
  for (const code of ["TRY", "SAR", "QAR", "CAD", "JPY", "CHF"]) {
    const value = mid(`USD${code}`);
    if (value) rates[code] = value;
  }
  for (const code of ["EUR", "GBP", "AUD"]) {
    const value = mid(`${code}USD`);
    if (value) rates[code] = 1 / value;
  }
  for (const [code, pair] of [["AED", "AEDUSD"], ["KWD", "KWDUSD"], ["OMR", "OMRUSD"], ["JOD", "JODUSD"]] as const) {
    const value = mid(pair);
    if (value) rates[code] = ["KWD", "OMR", "JOD"].includes(code) ? 1 / value : value;
  }
  return rates;
}

const assetIcons: Record<string, string> = { XAU: "◈", XAG: "◇", PL: "✦", PA: "✧", BRENT: "🛢", WTI: "🛢", NG: "♨", BTC: "₿", ETH: "◆", SOL: "◎", BNB: "⬡", XRP: "✕", SPX: "▥", NDX: "▥", DJI: "▥", DAX: "▥", FTSE: "▥", N225: "▥" };
const assetIcon = (symbol: string) => assetIcons[symbol] ?? "•";

const copy = {
  ar: {
    home: "أسعار وتحليلات الأسواق بين يديك", favorites: "ملخص السوق", customize: "تخصيص المفضلة", updated: "آخر تحديث",
    economic: "أخبار اقتصادية", political: "أخبار سياسية", analysis: "تحليلات عالمية", experts: "قراءات خبراء",
    noNews: "لا توجد مواد مطابقة حالياً. لا نعرض عناوين تجريبية.", noInsights: "لا توجد قراءات موثقة متاحة حالياً.",
    source: "المصدر", unavailable: "غير متاح حالياً", loading: "جارٍ تحديث البيانات", currencies: "العملات",
    commodities: "السلع", crypto: "العملات الرقمية", markets: "الأسواق العالمية", news: "الأخبار",
    converter: "محول العملات", settings: "الإعدادات", language: "اللغة", theme: "المظهر", dark: "داكن", light: "فاتح",
    privacy: "الخصوصية", help: "المساعدة", invite: "مشاركة الموقع", dataNote: "البيانات مرجعية وقد تتأخر؛ لا تمثل توصية مالية.",
  },
  en: {
    home: "Markets, prices and insight at a glance", favorites: "Market overview", customize: "Customize watchlist", updated: "Last updated",
    economic: "Economic news", political: "Political news", analysis: "Global analysis", experts: "Expert reads",
    noNews: "No matching articles are available. We do not show placeholder headlines.", noInsights: "No sourced insight is available right now.",
    source: "Source", unavailable: "Currently unavailable", loading: "Updating market data", currencies: "Currencies",
    commodities: "Commodities & energy", crypto: "Crypto", markets: "Global markets", news: "News",
    converter: "Currency converter", settings: "Settings", language: "Language", theme: "Appearance", dark: "Dark", light: "Light",
    privacy: "Privacy", help: "Help", invite: "Share site", dataNote: "Reference data may be delayed; not financial advice.",
  },
} as const;

function SyrianFlag() {
  return <span className="syrian-new-flag" role="img" aria-label="علم سوريا"><i>★ ★ ★</i></span>;
}

export default function MarketDashboard() {
  const [rates, setRates] = useState<Rates | null>(null);
  const [assets, setAssets] = useState<AssetsPayload | null>(null);
  const [news, setNews] = useState<NewsPayload | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [settings, setSettings] = useState(true);
  const [theme, setTheme] = useState("dark");
  const [lang, setLang] = useState<Lang>("ar");
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [visible, setVisible] = useState<string[]>(menu.map((x) => x.id));
  const [favorite, setFavorite] = useState("BTC");
  const [favoritePicker, setFavoritePicker] = useState(false);
  const [from, setFrom] = useState("USD");
  const [to, setTo] = useState("TRY");
  const [amount, setAmount] = useState("1");
  const [query, setQuery] = useState("");
  const [newsFilter, setNewsFilter] = useState<"economic" | "political">("economic");
  const [busy, setBusy] = useState(true);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [history, setHistory] = useState<HistoryPayload | null>(null);
  const [historyRange, setHistoryRange] = useState("month");
  const t = copy[lang];
  const dir = lang === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    try {
      const saved = localStorage.getItem("dt-prefs");
      if (saved) {
        const p = JSON.parse(saved) as { theme?: string; lang?: Lang; favorite?: string; visible?: string[] };
        if (p.theme) setTheme(p.theme);
        if (p.lang === "ar" || p.lang === "en") setLang(p.lang);
        if (p.favorite) setFavorite(p.favorite);
        if (Array.isArray(p.visible)) setVisible(p.visible);
      }
    } catch { /* Ignore malformed local preferences. */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem("dt-prefs", JSON.stringify({ theme, lang, favorite, visible })); } catch { /* Storage is optional. */ }
  }, [theme, lang, favorite, visible]);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const [r, a, n] = await Promise.allSettled([
          fetch("/api/rates", { cache: "no-store" }),
          fetch("/api/assets", { cache: "no-store" }),
          fetch("/api/news", { cache: "no-store" }),
        ]);
        const [rd, ad, nd] = await Promise.all([
          r.status === "fulfilled" && r.value.ok ? r.value.json() : Promise.resolve(null),
          a.status === "fulfilled" && a.value.ok ? a.value.json() : Promise.resolve(null),
          n.status === "fulfilled" && n.value.ok ? n.value.json() : Promise.resolve(null),
        ]);
        if (mounted) {
          if (rd) setRates(rd);
          if (ad) setAssets(ad);
          if (nd) setNews(nd);
        }
      } catch (error) { console.error(error); }
      finally { if (mounted) setBusy(false); }
    };
    void load();
    const id = window.setInterval(load, 120000);
    return () => { mounted = false; window.clearInterval(id); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let socket: Socket | null = null;
    const connectToHarem = async () => {
      try {
        const tokenResponse = await fetch("/api/harem-token", { cache: "no-store" });
        if (!tokenResponse.ok) throw new Error("Harem token unavailable");
        const payload = (await tokenResponse.json()) as { token?: string | null };
        if (cancelled || !payload.token) return;
        socket = io("wss://hrmsocketonly.haremaltin.com:443", {
          transports: ["websocket"],
          query: { t: payload.token },
          reconnection: true,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 5000,
          timeout: 10000,
        });
        socket.on("price_changed", (quotePayload: { data?: Record<string, HaremQuote>; meta?: { time?: number } }) => {
          const liveRates = haremRates(quotePayload);
          if (!liveRates.TRY || !liveRates.EUR || !liveRates.SAR) return;
          const updatedAt = typeof quotePayload.meta?.time === "number" ? new Date(quotePayload.meta.time).toISOString() : null;
          setRates((current) => current ? {
            ...current,
            rates: { ...current.rates, ...liveRates },
            meta: {
              ...current.meta,
              globalSource: "Harem Altın (live browser primary); Frankfurter for missing pairs",
              globalRateDate: updatedAt?.slice(0, 10) ?? current.meta.globalRateDate,
              globalAvailable: true,
            },
          } : current);
        });
      } catch (error) {
        console.warn("[rates] Live Harem browser feed unavailable; keeping API fallback", error);
      }
    };
    void connectToHarem();
    return () => { cancelled = true; socket?.close(); };
  }, []);

  useEffect(() => {
    if (!detail) { setHistory(null); return; }
    let mounted = true;
    fetch(`/api/history?symbol=${encodeURIComponent(detail.symbol)}&type=${detail.type}&range=${historyRange}`, { cache: "no-store" }).then((response) => response.json()).then((payload: HistoryPayload) => { if (mounted) setHistory(payload); }).catch(() => { if (mounted) setHistory({ points: [], source: "Unavailable", unavailable: true }); });
    return () => { mounted = false; };
  }, [detail, historyRange]);

  const openDetail = (symbol: string, type: "currency" | "asset", label: string) => { setHistoryRange("month"); setDetail({ symbol, type, label }); };
  const perUsd = (code: string): number | null => code === "USD" ? 1 : code === "SYP" ? rates?.syria.market?.mid ?? null : rates?.rates?.[code] ?? null;
  const usdUnit = (code: string) => { const value = perUsd(code); return value && value > 0 ? 1 / value : null; };
  const convert = () => { const n = Number(amount), a = usdUnit(from), b = usdUnit(to); return Number.isFinite(n) && n >= 0 && a && b ? n * a / b : null; };
  const asset = (symbol: string) => assets?.assets.find((x) => x.symbol === symbol);
  const filteredCurrencies = currencies.filter((x) => x[0] !== "USD" && (x[0].toLowerCase().includes(query.toLowerCase()) || x[1].includes(query) || x[2].toLowerCase().includes(query.toLowerCase())));
  const filteredNews = (news?.articles ?? []).filter((n) => n.category === newsFilter && n.language === lang);
  const sectionTitle = (id: string) => { const item = menu.find((x) => x.id === id); return item ? (lang === "ar" ? item.ar : item.en) : ""; };
  const favoriteOptions = ["XAG", "BRENT", "SPX", "ETH", "SOL"];
  const priceFor = (id: string) => id === "SYP" ? perUsd("SYP") : id === "TRY" ? perUsd("TRY") : id === "EUR" ? (perUsd("EUR") ? 1 / (perUsd("EUR") as number) : null) : asset(id)?.price ?? null;
  const nameFor = (id: string) => ({ SYP: lang === "ar" ? "الدولار مقابل الليرة السورية" : "USD / Syrian pound", TRY: lang === "ar" ? "الدولار مقابل الليرة التركية" : "USD / Turkish lira", EUR: "USD / EUR", XAU: lang === "ar" ? "أونصة الذهب" : "Gold ounce", BTC: "Bitcoin", XAG: lang === "ar" ? "أونصة الفضة" : "Silver ounce", BRENT: "Brent crude", SPX: "S&P 500", ETH: "Ethereum", SOL: "Solana" }[id] ?? id);
  const detailValues = history?.points?.map((point) => point.value) ?? [];
  const detailHigh = detailValues.length ? Math.max(...detailValues) : null;
  const detailLow = detailValues.length ? Math.min(...detailValues) : null;
  const detailPeriodChange = detailValues.length > 1 && detailValues[0] !== 0
    ? ((detailValues[detailValues.length - 1] - detailValues[0]) / detailValues[0]) * 100
    : null;
  const detailCurrent = detail ? (detail.type === "currency"
    ? detail.symbol === "EUR" ? (perUsd("EUR") ? 1 / (perUsd("EUR") as number) : null) : perUsd(detail.symbol)
    : asset(detail.symbol)?.price ?? null) : null;

  const card = (id: string, index: number) => {
    const colors = ["mint", "blue", "euro", "gold", "violet", "custom"];
    const type = ["SYP", "TRY", "EUR"].includes(id) ? "currency" : "asset";
    return <article key={id} className={`favorite-card tone-${colors[index] ?? "custom"}`} role="button" tabIndex={0} onClick={() => openDetail(id, type, nameFor(id))} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openDetail(id, type, nameFor(id)); } }}>
      <span className="favorite-card-icon">{id === "SYP" ? <SyrianFlag /> : id === "TRY" ? "🇹🇷" : id === "EUR" ? "🇪🇺" : id === "BTC" || id === "ETH" ? <Bitcoin /> : <Coins />}</span>
      <span className="favorite-card-title">{nameFor(id)}</span>
      <strong className="favorite-card-value" dir="ltr">{fmt(priceFor(id), id === "EUR" ? 5 : 2)}</strong>
      <span className="favorite-card-subtitle">{id === "SYP" ? "1 USD · " + (lang === "ar" ? "السوق الموازية" : "parallel market") : id === "TRY" ? "1 USD = TRY" : id === "EUR" ? "1 USD = EUR" : asset(id)?.currency ?? "USD"}</span>
      <span className="favorite-card-note">{id === "SYP" ? (rates?.syria.market?.unit === "SYP_NEW" ? (lang === "ar" ? "الليرة السورية الجديدة" : "New Syrian pound") : t.unavailable) : asset(id)?.source ?? rates?.meta.globalSource ?? t.unavailable}</span>
    </article>;
  };

  return <main className={`site-shell market-redesign ${theme === "light" ? "theme-light" : ""}`} dir={dir} lang={lang}>
    <div className="topline"><div className="container topline-inner"><div className="topline-left"><span className="live-dot" /> الدولار اليوم <span className="topline-sep">/</span> {t.home}</div><div className="topline-right"><Clock3 size={13} /> {busy ? t.loading : rates?.meta.globalRateDate ? `${t.updated}: ${rates.meta.globalRateDate}` : t.unavailable}</div></div></div>
    <div className="ticker-shell ticker-currency"><div className="ticker-label">{t.currencies}</div><div className="ticker-window"><div className="ticker-track">{[0, 1].map((copyIndex) => <div className="ticker-group" key={copyIndex}>{currencies.slice(1).map((c) => <div className="ticker-item" key={c[0] + copyIndex}><span>{c[0] === "SYP" ? <SyrianFlag /> : c[3]}</span><b>{c[0]}</b><span className="ticker-price">{fmt(perUsd(c[0]))}</span></div>)}</div>)}</div></div></div>
    <div className="ticker-shell ticker-assets"><div className="ticker-label">{lang === "ar" ? "أسواق" : "Markets"}</div><div className="ticker-window"><div className="ticker-track">{[0, 1].map((copyIndex) => <div className="ticker-group" key={copyIndex}>{(assets?.assets ?? []).slice(0, 8).map((x) => <div className="ticker-item" key={x.symbol + copyIndex}><span className="ticker-asset-icon" aria-hidden="true">{assetIcon(x.symbol)}</span><span>{x.name}</span><b className="ticker-price">{fmt(x.price)}</b></div>)}</div>)}</div></div><span className="ticker-unavailable">{assets?.source ?? t.unavailable}</span></div>
    <header className="main-header"><div className="container header-inner"><button className="dashboard-button" type="button" onClick={() => setDrawer(true)} aria-label={lang === "ar" ? "فتح لوحة التحكم" : "Open control panel"}><Menu size={23} /></button><a href="#favorites" className="brand"><span className="brand-mark"><TrendingUp size={24} /></span><span><strong>الدولار <em>اليوم</em></strong><small>DOLLAR TODAY · MARKETS</small></span></a><div className="header-actions"><label className="header-currency">{lang === "ar" ? "عملة العرض" : "Display currency"}<select aria-label="Display currency" value="USD" disabled><option>USD</option></select></label><span className="market-chip"><i className="status-pulse" /> {lang === "ar" ? "متابعة الأسواق" : "Market watch"}</span></div></div></header>

    <div className="container dashboard-layout"><nav className="top-section-menu" aria-label={lang === "ar" ? "أقسام المنصة" : "Platform sections"}>{visible.map((id) => menu.find((item) => item.id === id)).filter(Boolean).map((item) => { if (!item) return null; const Icon = item.icon; return <button key={item.id} type="button" className={`top-section-menu-item tone-${item.tone}`} onClick={() => setActiveSection(item.id)}><Icon size={17} /><span>{lang === "ar" ? item.ar : item.en}</span><ChevronDown size={14} /></button>; })}</nav>
      <div className="dashboard-content">
        <section id="favorites" className="section-block favorites-section"><div className="section-heading"><div><div className="section-kicker">MARKET WATCHLIST</div><h1>{t.favorites} <span>{lang === "ar" ? "والأرقام الأهم" : "at a glance"}</span></h1><p>{lang === "ar" ? "أسعار مختارة مع المصدر ووحدة القياس ووقت التحديث." : "Selected prices with source, unit and update context."}</p></div><button className="outline-action" type="button" onClick={() => setFavoritePicker(!favoritePicker)}><Plus size={16} /> {t.customize}</button></div>
          {favoritePicker && <div className="favorite-picker"><label htmlFor="favorite-choice">{lang === "ar" ? "اختر البطاقة السادسة" : "Choose the sixth card"}</label><select id="favorite-choice" value={favorite} onChange={(e) => setFavorite(e.target.value)}>{favoriteOptions.map((id) => <option key={id} value={id}>{nameFor(id)}</option>)}</select><button type="button" onClick={() => setFavoritePicker(false)}>{lang === "ar" ? "حفظ" : "Save"}</button></div>}
          <div className="favorites-grid">{["SYP", "TRY", "EUR", "XAU", "BTC", favorite].filter((x, i, a) => a.indexOf(x) === i).slice(0, 6).map(card)}</div>
          <div className="favorite-foot"><Clock3 size={14} /> {t.updated}: {rates?.meta.globalRateDate ?? t.unavailable} · {t.dataNote}</div>
        </section>

        <section className="insights-strip" aria-label={lang === "ar" ? "التحليلات والقراءات" : "Analysis and expert reads"}><div className="insight-intro"><Sparkles size={20} /><div><b>{t.analysis}</b><p>{lang === "ar" ? "سياق عالمي من مواد منشورة ومصادر معلنة، لا تنبؤات مختلقة." : "Sourced global context, not invented forecasts."}</p></div></div><div className="insight-links"><button type="button" onClick={() => setActiveSection("news")}>{t.analysis}</button><button type="button" onClick={() => setActiveSection("news")}>{t.experts}</button></div></section>

        <div className={`section-frame-backdrop ${activeSection ? "" : "is-hidden"}`} style={{ display: activeSection ? "flex" : "none" }} role="dialog" aria-modal="true" aria-labelledby="section-frame-title" onClick={() => setActiveSection(null)}><div className="section-frame" onClick={(e) => e.stopPropagation()}><div className="section-frame-head"><strong id="section-frame-title">{activeSection ? sectionTitle(activeSection) : ""}</strong><button type="button" onClick={() => setActiveSection(null)} aria-label={lang === "ar" ? "إغلاق" : "Close"}><X size={20} /></button></div><div className="section-frame-body">
          {activeSection === "currencies" && <section className="section-block market-section tone-section-blue"><div className="dropdown-content"><div className="panel-toolbar"><div className="panel-title"><Globe2 size={18} /> {t.currencies}</div><label className="search-box"><Search size={16} /><input aria-label={lang === "ar" ? "البحث عن عملة" : "Search currency"} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={lang === "ar" ? "ابحث عن عملة أو رمز..." : "Search currency or code..."} /></label></div><div className="currency-head"><span>{lang === "ar" ? "العملة" : "Currency"}</span><span>{lang === "ar" ? "شراء" : "Buy"}</span><span>{lang === "ar" ? "مبيع" : "Sell"}</span><span>{lang === "ar" ? "التغير" : "Change"}</span><span>{lang === "ar" ? "مرجع" : "Reference"}</span><span>{t.source}</span></div><div className="currency-row" role="button" tabIndex={0} onClick={() => openDetail("SYP", "currency", lang === "ar" ? "الليرة السورية" : "Syrian pound")}><div className="currency-name"><SyrianFlag /><span><b>{lang === "ar" ? "الليرة السورية · الموازي" : "Syrian pound · parallel"}</b><small>SYP</small></span></div><b className="price-value">{fmt(rates?.syria.market?.buy)}</b><b className="price-value">{fmt(rates?.syria.market?.sell)}</b><span className="change-flat">—</span><b className="price-value">{fmt(rates?.syria.market?.mid)}</b><small>{rates?.syria.market?.source ?? t.unavailable}</small></div><div className="currency-row" role="button" tabIndex={0} onClick={() => openDetail("SYP", "currency", lang === "ar" ? "الليرة السورية الرسمية" : "Official Syrian pound")}><div className="currency-name"><SyrianFlag /><span><b>{lang === "ar" ? "الليرة السورية · الرسمي" : "Syrian pound · official"}</b><small>SYP official</small></span></div><b className="price-value">{fmt(rates?.syria.official?.buy)}</b><b className="price-value">{fmt(rates?.syria.official?.sell)}</b><span className="change-flat">—</span><b className="price-value">{fmt(rates?.syria.official?.mid)}</b><small>{rates?.syria.official?.source ?? t.unavailable}</small></div>{filteredCurrencies.filter((x) => x[0] !== "SYP").map((c) => <div className="currency-row" key={c[0]} role="button" tabIndex={0} onClick={() => openDetail(c[0], "currency", lang === "ar" ? c[1] : c[2])}><div className="currency-name"><span className="currency-flag">{c[3]}</span><span><b>{lang === "ar" ? c[1] : c[2]}</b><small>{c[0]}</small></span></div><b className="price-value">—</b><b className="price-value">—</b><span className="change-flat">—</span><b className="price-value">{fmt(perUsd(c[0]))}</b><small>{rates?.meta.globalSource ?? t.unavailable}</small></div>)}<p className="panel-note">{lang === "ar" ? "الأسعار العالمية مرجعية يومية، وسعر سورية إرشادي وقد يختلف حسب المدينة والجهة. تحقق من وحدة الليرة قبل الاستخدام." : "Global rates are daily references. Syria rates are indicative and can vary by city and source. Check the pound unit before use."}</p></div></section>}
          {activeSection === "commodities" && <AssetPanel assets={assets} ids={["XAU", "XAG", "PL", "PA", "BRENT", "WTI", "NG"]} title={t.commodities} lang={lang} onOpen={(symbol, label) => openDetail(symbol, "asset", label)} />}
          {activeSection === "crypto" && <AssetPanel assets={assets} ids={["BTC", "ETH", "SOL", "BNB", "XRP"]} title={t.crypto} lang={lang} crypto onOpen={(symbol, label) => openDetail(symbol, "asset", label)} />}
          {activeSection === "markets" && <AssetPanel assets={assets} ids={["SPX", "NDX", "DJI", "DAX", "FTSE", "N225"]} title={t.markets} lang={lang} onOpen={(symbol, label) => openDetail(symbol, "asset", label)} />}
          {activeSection === "news" && <NewsPanel news={news} lang={lang} filter={newsFilter} setFilter={setNewsFilter} />}
          {activeSection === "converter" && <div className="dropdown-content converter-panel"><div className="converter-field"><label>{lang === "ar" ? "المبلغ" : "Amount"}</label><input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} /><select value={from} onChange={(e) => setFrom(e.target.value)}>{currencies.map((c) => <option key={c[0]} value={c[0]}>{c[0]} — {lang === "ar" ? c[1] : c[2]}</option>)}</select></div><ArrowLeftRight className="converter-swap" /><div className="converter-field"><label>{lang === "ar" ? "الناتج" : "Result"}</label><strong dir="ltr">{fmt(convert(), 6)}</strong><select value={to} onChange={(e) => setTo(e.target.value)}>{currencies.map((c) => <option key={c[0]} value={c[0]}>{c[0]} — {lang === "ar" ? c[1] : c[2]}</option>)}</select></div><p className="converter-foot">{convert() === null ? t.unavailable : `1 ${from} = ${fmt((usdUnit(from) ?? 0) / (usdUnit(to) ?? 1), 6)} ${to}`} · {t.dataNote}</p></div>}
        </div></div></div>
      </div>
    </div>

        {detail && <div className="detail-backdrop" role="dialog" aria-modal="true" aria-labelledby="detail-title" onClick={() => setDetail(null)}><div className="detail-modal" onClick={(e) => e.stopPropagation()}><div className="detail-head"><div><span className="detail-kicker">{lang === "ar" ? "تفاصيل السوق" : "Market detail"}</span><h2 id="detail-title">{detail.label} <small>{detail.symbol}</small></h2></div><button type="button" onClick={() => setDetail(null)} aria-label={lang === "ar" ? "إغلاق" : "Close"}><X /></button></div><div className="detail-stats">
          <div className="detail-stat detail-stat-current"><span>{lang === "ar" ? "السعر الحالي / المرجعي" : "Current / reference price"}</span><strong dir="ltr">{fmt(detailCurrent, detail?.symbol === "EUR" ? 5 : 2)}</strong></div>
          <div className="detail-stat"><span>{lang === "ar" ? "التغير خلال الفترة" : "Period change"}</span><strong className={detailPeriodChange == null ? "" : detailPeriodChange >= 0 ? "positive" : "negative"} dir="ltr">{detailPeriodChange == null ? "—" : `${detailPeriodChange > 0 ? "+" : ""}${fmt(detailPeriodChange, 2)}%`}</strong></div>
          <div className="detail-stat"><span>{lang === "ar" ? "أعلى سعر بالفترة" : "Period high"}</span><strong dir="ltr">{fmt(detailHigh, 5)}</strong></div>
          <div className="detail-stat"><span>{lang === "ar" ? "أدنى سعر بالفترة" : "Period low"}</span><strong dir="ltr">{fmt(detailLow, 5)}</strong></div>
        </div>
        <div className="detail-ranges">{[["year", "سنة", "1 year"], ["sixMonths", "6 أشهر", "6 months"], ["threeMonths", "3 أشهر", "3 months"], ["month", "شهر", "1 month"], ["week", "أسبوع", "1 week"], ["sixHours", "6 ساعات", "6 hours"], ["threeHours", "3 ساعات", "3 hours"], ["oneHour", "ساعة", "1 hour"]].map(([key, ar, en]) => <button type="button" key={key} className={historyRange === key ? "selected" : ""} onClick={() => setHistoryRange(key)}>{lang === "ar" ? ar : en}</button>)}</div>{history?.points?.length ? <Chart points={history.points} lang={lang} /> : <div className="chart-empty">{lang === "ar" ? "البيانات التاريخية غير متاحة لهذا الأصل أو الفترة حالياً." : "Historical data is unavailable for this asset or period."}</div>}<div className="detail-source">{lang === "ar" ? "المصدر" : "Source"}: {history?.source ?? "—"} · {lang === "ar" ? "النقر على عنصر آخر يفتح تفاصيله" : "Select another item to view its detail"}</div></div></div>}
    <footer className="site-footer"><div className="container footer-main"><div className="brand footer-brand"><span className="brand-mark"><TrendingUp /></span><span><strong>الدولار <em>اليوم</em></strong><small>DOLLAR TODAY</small></span></div><p>{lang === "ar" ? "أسعار مرجعية وتحليلات عالمية وقراءات موثقة للأسواق." : "Reference prices, global analysis and sourced market reads."}</p><div className="footer-links"><a href="#favorites">{t.favorites}</a><a href="#news">{t.news}</a><a href="#privacy">{t.privacy}</a></div></div><div className="container footer-bottom"><span>© {new Date().getFullYear()} الدولار اليوم</span><span>{t.dataNote}</span></div></footer>
    {drawer && <div className="drawer-backdrop" onClick={() => setDrawer(false)}><aside className="control-drawer" role="dialog" aria-modal="true" aria-label={t.settings} onClick={(e) => e.stopPropagation()}><div className="drawer-head"><b><Menu size={17} /> {t.settings}</b><button type="button" onClick={() => setDrawer(false)} aria-label={lang === "ar" ? "إغلاق" : "Close"}><X /></button></div><div className="drawer-group"><span>{lang === "ar" ? "التنقل" : "Navigation"}</span>{menu.map((item) => { const Icon = item.icon; return <a key={item.id} href={`#${item.id}`} onClick={() => { setDrawer(false); setActiveSection(item.id); }}><Icon size={17} />{lang === "ar" ? item.ar : item.en}</a>; })}</div><div className="drawer-group"><button type="button" onClick={() => setSettings(!settings)}><Settings size={17} /> {t.settings} <ChevronDown size={15} /></button>{settings && <div className="drawer-settings"><label><Languages size={16} /> {t.language}<select value={lang} onChange={(e) => setLang(e.target.value as Lang)}><option value="ar">العربية</option><option value="en">English</option></select></label><div className="theme-switch"><span>{t.theme}</span><button type="button" className={theme === "dark" ? "active" : ""} onClick={() => setTheme("dark")}><Moon size={15} /> {t.dark}</button><button type="button" className={theme === "light" ? "active" : ""} onClick={() => setTheme("light")}><Sun size={15} /> {t.light}</button></div><div className="menu-customize"><b><SlidersHorizontal size={15} /> {lang === "ar" ? "إظهار الأقسام" : "Visible sections"}</b>{menu.map((item) => <label key={item.id}><input type="checkbox" checked={visible.includes(item.id)} onChange={(e) => setVisible((old) => e.target.checked ? [...old, item.id] : old.filter((x) => x !== item.id))} />{lang === "ar" ? item.ar : item.en}</label>)}</div></div>}</div><div className="drawer-group"><span>{lang === "ar" ? "المعلومات" : "Information"}</span><a href="#privacy" onClick={() => setDrawer(false)}><ShieldCheck size={17} /> {t.privacy}</a><a href="#help" onClick={() => setDrawer(false)}><Plus size={17} /> {t.help}</a><button type="button" onClick={() => { if (navigator.share) void navigator.share({ title: "الدولار اليوم", url: window.location.href }); else void navigator.clipboard?.writeText(window.location.href); }}><Plus size={17} /> {t.invite}</button></div></aside></div>}
    <div id="privacy" className="sr-only">{lang === "ar" ? "نحفظ تفضيلات المظهر واللغة محلياً على جهازك فقط." : "Appearance and language preferences are stored locally on your device."}</div><div id="help" className="sr-only">{lang === "ar" ? "اختر قسماً من القائمة العلوية لفتح التفاصيل." : "Choose a section from the top menu to open its details."}</div>
  </main>;
}

function Chart({ points, lang }: { points: HistoryPoint[]; lang: Lang }) {
  const values = points.map((point) => point.value);
  const min = Math.min(...values); const max = Math.max(...values); const span = max - min || 1;
  const plotted = points.slice(-160).map((point, index, visible) => `${(index / Math.max(visible.length - 1, 1)) * 100},${95 - ((point.value - min) / span) * 85}`).join(" ");
  const first = values[0]; const last = values[values.length - 1]; const change = first ? ((last - first) / first) * 100 : 0;
  return <div><div className="detail-chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={lang === "ar" ? "الرسم البياني التاريخي" : "Historical price chart"}><polyline points={plotted} /></svg></div><div className="detail-source">{lang === "ar" ? "التغير خلال الفترة" : "Change in period"}: <b dir="ltr">{change >= 0 ? "+" : ""}{fmt(change, 2)}%</b> · {lang === "ar" ? "عدد النقاط" : "Points"}: {points.length}</div></div>;
}

function AssetPanel({ assets, ids, title, lang, crypto = false, onOpen }: { assets: AssetsPayload | null; ids: string[]; title: string; lang: Lang; crypto?: boolean; onOpen: (symbol: string, label: string) => void }) {
  const names: Record<string, string> = { XAU: "الذهب · أونصة", XAG: "الفضة · أونصة", PL: "البلاتين", PA: "البلاديوم", BRENT: "خام برنت", WTI: "خام غرب تكساس", NG: "الغاز الطبيعي", BTC: "Bitcoin", ETH: "Ethereum", SOL: "Solana", BNB: "BNB", XRP: "XRP", SPX: "S&P 500", NDX: "Nasdaq 100", DJI: "Dow Jones", DAX: "DAX", FTSE: "FTSE 100", N225: "Nikkei 225" };
  return <section className="section-block market-section"><div className="dropdown-content asset-panel-heading"><h2>{title}</h2><div className="asset-grid">{ids.map((id) => { const a = assets?.assets.find((x) => x.symbol === id); return <article className="asset-tile" role="button" tabIndex={0} onClick={() => onOpen(id, names[id] ?? id)} key={id}><Coins /><h3>{names[id] ?? id}</h3><b>{fmt(a?.price)}</b><small>{a?.currency ?? "USD"} · {a?.change == null ? "—" : `${a.change > 0 ? "+" : ""}${fmt(a.change, 2)}%`} {lang === "ar" ? "خلال 24 ساعة" : "24h"} · {a?.source ?? (lang === "ar" ? "مصدر غير متاح" : "Source unavailable")}</small></article>; })}</div><p className="data-disclaimer">{crypto ? (lang === "ar" ? "الأصول الرقمية متقلبة وقد تتأخر الأسعار." : "Digital assets are volatile and quotes may be delayed.") : lang === "ar" ? "أسعار مرجعية قد تتأخر ولا تمثل بالضرورة سعر التنفيذ." : "Reference prices may be delayed and do not represent execution prices."}</p></div></section>;
}

function NewsPanel({ news, lang, filter, setFilter }: { news: NewsPayload | null; lang: Lang; filter: "economic" | "political"; setFilter: (filter: "economic" | "political") => void }) {
  const t = copy[lang];
  const articles = (news?.articles ?? []).filter((item) => item.category === filter && item.language === lang);
  const insights = (news?.insights ?? []).filter((item) => item.language === lang);
  return <section className="section-block market-section"><div className="dropdown-content news-panel"><div className="news-tabs" role="tablist" aria-label={lang === "ar" ? "نوع الأخبار" : "News type"}><button type="button" role="tab" aria-selected={filter === "economic"} className={filter === "economic" ? "selected" : ""} onClick={() => setFilter("economic")}>{t.economic}</button><button type="button" role="tab" aria-selected={filter === "political"} className={filter === "political" ? "selected" : ""} onClick={() => setFilter("political")}>{t.political}</button></div>{articles.length === 0 && <p className="data-disclaimer">{t.noNews}</p>}<div className="news-grid">{articles.map((item, index) => <a className="news-card news-article-link" key={item.url} href={item.url} target="_blank" rel="noopener noreferrer"><div className="news-art">{item.image ? <img src={item.image} alt="" loading="lazy" /> : null}<span className="news-number">{String(index + 1).padStart(2, "0")}</span><span className="news-symbol"><Newspaper /></span><span className="news-category">{filter === "economic" ? t.economic : t.political}</span></div><div className="news-content"><h3>{item.title}</h3><div className="news-meta"><span>{item.publishedAt ? new Date(item.publishedAt).toLocaleString(lang === "ar" ? "ar" : "en") : "—"}</span><span>{item.domain}</span></div></div></a>)}</div><div className="insight-section"><div className="insight-section-title"><Sparkles size={18} /><div><h2>{t.analysis}</h2><p>{lang === "ar" ? "تحليلات منشورة من مؤسسات ومراكز بحثية حول الاقتصاد والأسواق العالمية." : "Published analysis from research institutions and market publications."}</p></div></div><InsightList items={insights.filter((x) => x.kind === "analysis")} empty={t.noInsights} lang={lang} /></div><div className="insight-section"><div className="insight-section-title"><Landmark size={18} /><div><h2>{t.experts}</h2><p>{lang === "ar" ? "قراءات خبراء منشورة؛ لا ننسب رأياً لأي خبير ما لم يرد في المصدر الأصلي." : "Published expert commentary; we never attribute views beyond the original source."}</p></div></div><InsightList items={insights.filter((x) => x.kind === "expert")} empty={t.noInsights} lang={lang} /></div><p className="data-disclaimer">{lang === "ar" ? "الأخبار والقراءات روابط إلى مصادرها الأصلية، وليست اقتباسات أو توصيات من الدولار اليوم." : "News and reads link to their original sources and are not recommendations by Dollar Today."}</p></div></section>;
}

function InsightList({ items, empty, lang }: { items: InsightItem[]; empty: string; lang: Lang }) {
  if (!items.length) return <p className="data-disclaimer">{empty}</p>;
  return <div className="insight-list">{items.slice(0, 8).map((item) => <a className="insight-card" key={item.url} href={item.url} target="_blank" rel="noopener noreferrer"><span className="insight-card-kind">{item.kind === "expert" ? (lang === "ar" ? "رأي خبير" : "Expert view") : (lang === "ar" ? "تحليل" : "Analysis")}</span><b>{item.title}</b><small>{item.domain} · {item.publishedAt ? new Date(item.publishedAt).toLocaleDateString(lang === "ar" ? "ar" : "en") : "—"}</small></a>)}</div>;
}
