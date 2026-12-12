"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowDownLeft, ArrowLeftRight, ArrowUpLeft, BarChart3, Bell,
  ChevronLeft, Clock3, Coins, Globe2, Landmark, Menu, Newspaper, Search, Gem, CircleDollarSign,
  ShieldCheck, Sparkles, TrendingUp, Wallet, Zap
} from "lucide-react";

type Currency = { code: string; name: string; flag: string; buy: string; sell: string; change: string };
type NewsItem = { title: string; url: string; domain: string; publishedAt: string | null; category: string; sourceCountry: string | null };
type NewsPayload = { articles: NewsItem[]; source: string; updatedAt: string; unavailable?: boolean };
type RatesPayload = {
  rates: Record<string, number>;
  syria: {
    market: { buy: number; sell: number; mid: number; timestamp: string | null; source: string; unit: "SYP_NEW" | "SYP_OLD" } | null;
    official: { buy: number; sell: number; mid: number; timestamp: string | null; source: string } | null;
  };
  meta: { globalSource: string | null; globalUpdatedAt: string | null; globalRateDate?: string | null; globalAvailable: boolean };
};
const formatRate = (value?: number, digits = 2) =>
  typeof value === "number" && Number.isFinite(value)
    ? new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(value)
    : "—";
const currencies: Currency[] = [
  { code: "USD", name: "الدولار الأمريكي", flag: "🇺🇸", buy: "—", sell: "—", change: "—" },
  { code: "TRY", name: "الليرة التركية", flag: "🇹🇷", buy: "—", sell: "—", change: "—" },
  { code: "SYP", name: "الليرة السورية", flag: "🇸🇾", buy: "—", sell: "—", change: "—" },
  { code: "EUR", name: "اليورو", flag: "🇪🇺", buy: "—", sell: "—", change: "—" },
  { code: "SAR", name: "الريال السعودي", flag: "🇸🇦", buy: "—", sell: "—", change: "—" },
  { code: "AED", name: "الدرهم الإماراتي", flag: "🇦🇪", buy: "—", sell: "—", change: "—" },
  { code: "KWD", name: "الدينار الكويتي", flag: "🇰🇼", buy: "—", sell: "—", change: "—" },
  { code: "QAR", name: "الريال القطري", flag: "🇶🇦", buy: "—", sell: "—", change: "—" },
  { code: "BHD", name: "الدينار البحريني", flag: "🇧🇭", buy: "—", sell: "—", change: "—" },
  { code: "OMR", name: "الريال العُماني", flag: "🇴🇲", buy: "—", sell: "—", change: "—" },
  { code: "JOD", name: "الدينار الأردني", flag: "🇯🇴", buy: "—", sell: "—", change: "—" },
  { code: "GBP", name: "الجنيه الإسترليني", flag: "🇬🇧", buy: "—", sell: "—", change: "—" },
  { code: "EGP", name: "الجنيه المصري", flag: "🇪🇬", buy: "—", sell: "—", change: "—" }
];
const sections = ["الكل", "سورية", "تركيا", "الخليج", "اقتصاد عالمي", "سياسة"];
const displayCurrencies = [
  ["USD", "الدولار الأمريكي"], ["SYP", "الليرة السورية"], ["TRY", "الليرة التركية"],
  ["EUR", "اليورو"], ["SAR", "الريال السعودي"], ["AED", "الدرهم الإماراتي"],
  ["GBP", "الجنيه الإسترليني"], ["KWD", "الدينار الكويتي"], ["EGP", "الجنيه المصري"],
  ["QAR", "الريال القطري"], ["BHD", "الدينار البحريني"], ["OMR", "الريال العُماني"], ["JOD", "الدينار الأردني"]
] as const;
const news = [
  { category: "سورية", tag: "اقتصاد", title: "اقتصاد سورية وأسواق الصرف", summary: "متابعة القرارات الاقتصادية والتجارة والطاقة وحركة الأسواق المحلية.", source: "سيظهر مصدر الخبر عند الربط" },
  { category: "تركيا", tag: "أسواق", title: "تركيا: الليرة والسياسة النقدية", summary: "قرارات البنك المركزي والتضخم والتجارة والاستثمار والعلاقات الإقليمية.", source: "سيظهر مصدر الخبر عند الربط" },
  { category: "الخليج", tag: "اقتصاد", title: "اقتصادات الخليج والطاقة والاستثمار", summary: "أخبار السعودية والإمارات وقطر والكويت والبحرين وعُمان.", source: "سيظهر مصدر الخبر عند الربط" },
  { category: "سياسة", tag: "سياسة", title: "تطورات سياسية تؤثر في المنطقة", summary: "تغطية للشأن السوري والتركي والخليجي من مصادر إخبارية موثوقة ومتعددة.", source: "سيظهر مصدر الخبر عند الربط" },
  { category: "اقتصاد عالمي", tag: "أسواق عالمية", title: "الدولار والذهب والنفط في الأسواق العالمية", summary: "قراءة في أبرز المؤشرات والقرارات الاقتصادية العالمية وانعكاساتها الإقليمية.", source: "سيظهر مصدر الخبر عند الربط" },
  { category: "سورية", tag: "سياسة", title: "الشأن السوري: ملفات وقرارات وتطورات", summary: "مساحة للأخبار السياسية السورية ذات الأثر المحلي والإقليمي.", source: "سيظهر مصدر الخبر عند الربط" }
];

function MarketWave() {
  return <div className="wave-wrap" aria-label="رسم توضيحي متحرك لحركة السوق">
    <div className="wave-grid" />
    <svg viewBox="0 0 640 190" preserveAspectRatio="none" className="wave-svg">
      <defs>
        <linearGradient id="waveFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#31d6a0" stopOpacity=".28"/><stop offset="100%" stopColor="#31d6a0" stopOpacity="0"/></linearGradient>
      </defs>
      <path className="wave-area" d="M0 148 C35 140 40 112 78 122 S126 151 158 116 S210 84 240 102 S286 133 320 91 S368 102 396 72 S440 96 470 58 S520 73 548 44 S602 60 640 20 L640 190 L0 190 Z" fill="url(#waveFill)"/>
      <path className="wave-line" d="M0 148 C35 140 40 112 78 122 S126 151 158 116 S210 84 240 102 S286 133 320 91 S368 102 396 72 S440 96 470 58 S520 73 548 44 S602 60 640 20" fill="none" stroke="#38d9a5" strokeWidth="3" strokeLinecap="round"/>
    </svg>
    <div className="wave-label"><span className="live-dot" /> حركة مرئية تجريبية · بانتظار ربط بيانات السوق</div>
  </div>;
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("الكل");
  const [displayCurrency, setDisplayCurrency] = useState("USD");
  const [converterFrom, setConverterFrom] = useState("USD");
  const [converterTo, setConverterTo] = useState("TRY");
  const [converterAmount, setConverterAmount] = useState("1");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [ratesData, setRatesData] = useState<RatesPayload | null>(null);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [newsData, setNewsData] = useState<NewsPayload | null>(null);
  const [newsLoading, setNewsLoading] = useState(true);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("dollar-today-display-currency");
      if (saved && displayCurrencies.some(([code]) => code === saved)) {
        setDisplayCurrency(saved);
        setConverterFrom(saved);
      }
    } catch { /* USD remains the default if local storage is unavailable */ }
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem("dollar-today-display-currency", displayCurrency); } catch { /* optional preference */ }
  }, [displayCurrency]);

  const unitsPerUsd = (code: string): number | null => {
    if (code === "USD") return 1;
    if (code === "SYP") return ratesData?.syria.market?.mid ?? null;
    const value = ratesData?.rates?.[code];
    return typeof value === "number" && value > 0 ? value : null;
  };
  // Display the number of selected-currency units for exactly 1 unit of the row currency.
  // Example: with SYP selected, USD=155 and EUR≈163 (not their reciprocals).
  const rateInDisplayCurrency = (code: string): number | null => {
    const target = unitsPerUsd(code);
    const base = unitsPerUsd(displayCurrency);
    return target !== null && base !== null && target > 0 ? base / target : null;
  };
  // For pair cards, show how many target-currency units 1 selected-currency unit buys.
  const rateFromDisplayCurrency = (code: string): number | null => {
    const target = unitsPerUsd(code);
    const base = unitsPerUsd(displayCurrency);
    return target !== null && base !== null && base > 0 ? target / base : null;
  };
  const usdValueOf = (code: string): number | null => {
    const units = unitsPerUsd(code);
    return units !== null && units > 0 ? 1 / units : null;
  };
  const parsedAmount = Number(converterAmount);
  const fromUsd = usdValueOf(converterFrom);
  const toUsd = usdValueOf(converterTo);
  const convertedAmount = Number.isFinite(parsedAmount) && parsedAmount >= 0 && fromUsd !== null && toUsd !== null
    ? parsedAmount * fromUsd / toUsd : null;

  useEffect(() => {
    let active = true;
    const loadRates = async () => {
      try {
        const response = await fetch("/api/rates", { cache: "no-store" });
        if (!response.ok) throw new Error(`Rates API returned ${response.status}`);
        const payload = (await response.json()) as RatesPayload;
        if (active) setRatesData(payload);
      } catch (error) {
        console.error("Unable to load cached currency rates", error);
      } finally {
        if (active) setRatesLoading(false);
      }
    };
    void loadRates();
    const interval = window.setInterval(loadRates, 5 * 60 * 1000);
    return () => { active = false; window.clearInterval(interval); };
  }, []);

  const filtered = useMemo(() => currencies
    .filter(c => !["USD","TRY","SYP","EUR","SAR"].includes(c.code))
    .filter(c => (c.name + " " + c.code).toLowerCase().includes(query.toLowerCase()))
    .map(c => {
      const rate = rateInDisplayCurrency(c.code);
      return rate !== null ? { ...c, buy: formatRate(rate, 6), sell: formatRate(rate, 6) } : c;
    }), [query, ratesData, displayCurrency]);
  useEffect(() => {
    let active = true;
    fetch("/api/news", { cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error(`News API returned ${response.status}`);
        return await response.json() as NewsPayload;
      })
      .then(payload => { if (active) setNewsData(payload); })
      .catch(error => console.error("Unable to load economic news", error))
      .finally(() => { if (active) setNewsLoading(false); });
    return () => { active = false; };
  }, []);

  const filteredNews = (newsData?.articles ?? []).filter(item => section === "الكل" || item.category === section);

  return <main className="site-shell">
    <div className="topline"><div className="container topline-inner">
      <div className="topline-left"><span className="live-dot" /> منصة الدولار اليوم <span className="topline-sep">/</span><span>الأسواق بين يديك</span></div>
      <div className="topline-right"><Clock3 size={13}/> {ratesData?.meta.globalUpdatedAt ? `آخر تحديث: ${new Date(ratesData.meta.globalUpdatedAt).toLocaleString("ar")}` : ratesData?.meta.globalRateDate ? `تاريخ السعر المرجعي: ${ratesData.meta.globalRateDate}` : ratesLoading ? "جارٍ تحميل الأسعار" : "الأسعار المرجعية غير متاحة"}</div>
    </div></div>

    <div className="ticker-shell" aria-label="شريط العملات المتحرك">
      <div className="ticker-label"><Activity size={15}/> نبض السوق</div>
      <div className="ticker-window"><div className="ticker-track">
        {[0,1].map(copy => <div className="ticker-group" key={copy}>
          {currencies.slice(0,10).map(c => <div className="ticker-item" key={c.code + copy}>
            <span className="ticker-flag">{c.flag}</span><b>{c.code}</b><span className="ticker-price">{rateInDisplayCurrency(c.code) !== null ? formatRate(rateInDisplayCurrency(c.code) as number, 6) : "—"}</span><span className="ticker-change">{ratesData?.meta.globalSource ?? "بانتظار السعر"}</span>
          </div>)}
        </div>)}
      </div></div>
      <div className="ticker-status"><span className="status-pulse"/> غير متصل</div>
    </div>

    <header className="main-header"><div className="container header-inner">
      <a href="#home" className="brand"><span className="brand-mark"><TrendingUp size={25}/></span><span><strong>الدولار <em>اليوم</em></strong><small>DOLLAR TODAY · MARKET & NEWS</small></span></a>
      <nav className={mobileOpen ? "main-nav nav-open" : "main-nav"}>
        <a href="#home" className="active">الرئيسية</a><a href="#currencies">أسعار العملات</a><a href="#assets">الذهب والطاقة</a><a href="#news">الأخبار</a><a href="#converter">محول العملات</a>
      </nav>
      <div className="header-actions"><span className="market-chip"><span className="status-pulse"/> متابعة الأسواق</span><button className="mobile-menu" onClick={() => setMobileOpen(!mobileOpen)} aria-label="فتح القائمة"><Menu size={21}/></button></div>
    </div></header>

    <section id="home" className="container hero-section">
      <div className="hero-copy">
        <div className="eyebrow"><Sparkles size={14}/> الصورة الكاملة للأسواق الإقليمية</div>
        <h1>الأسواق تتحرك.<br/><span>كن في قلب الحدث.</span></h1>
        <p>أسعار العملات والذهب، وتحليلات وأخبار اقتصادية وسياسية من سورية وتركيا ودول الخليج، في منصة واحدة واضحة وسريعة.</p>
        <div className="hero-cta"><a className="btn-primary" href="#currencies">استكشف أسعار الصرف <ChevronLeft size={17}/></a><a className="btn-quiet" href="#news">تابع آخر الأخبار</a></div>
        <div className="hero-trust"><span><ShieldCheck size={15}/> مصادر موثقة</span><span><Zap size={15}/> تحديثات دورية</span><span><Globe2 size={15}/> تغطية إقليمية</span></div>
      </div>
      <div className="hero-visual">
        <div className="visual-top"><span><span className="live-dot"/> MARKET OVERVIEW</span><span className="visual-tag">LIVE DATA · SOON</span></div>
        <div className="visual-main"><div><small>مؤشر حركة السوق</small><strong>— — —</strong><span className="visual-sub">تُعرض المؤشرات عند ربط مزود البيانات</span></div><div className="visual-icon"><Activity size={23}/></div></div>
        <MarketWave/>
        <div className="visual-bottom"><div><small>العملات الرئيسية</small><b>USD · TRY · SYP · EUR</b></div><div className="visual-bars" aria-hidden="true">{[25,42,34,58,48,70,55,82,66,92,76,100].map((h,i)=><i key={i} style={{"--bar-height":h+"%","--bar-delay":i*55+"ms"} as React.CSSProperties}/>)}</div></div>
      </div>
    </section>

    <section className="container rates-overview" aria-label="أسعار الصرف الرئيسية">
      <div className="rates-focus-heading"><div><div className="section-kicker">TOP EXCHANGE RATES</div><h2>أسعار الصرف <span>مباشرة على الواجهة</span></h2></div><span className="section-live"><i className="status-pulse"/> {ratesData?.meta.globalSource ?? (ratesLoading ? "جارٍ التحميل" : "المصدر غير متاح")}</span></div>
      <div className="primary-rates">
        <article className="primary-rate-card main-rate">
          <div className="rate-card-top"><span className="rate-label"><span className="rate-live-dot"/> السعر الأبرز · السوق التركي</span><span className="rate-icon">₺</span></div>
          <div className="pair-title"><b>{displayCurrency}</b><span className="pair-divider">/</span><span className="pair-flag">🇹🇷</span><b>الليرة التركية</b></div>
          <div className="pair-code">{displayCurrency} <span>→</span> TRY</div>
          <div className="pair-price">{formatRate(rateFromDisplayCurrency("TRY") ?? undefined, 6)} <small>ليرة تركية</small></div>
          <div className="rate-card-bottom"><span>سعر الدولار مقابل الليرة التركية</span><span className="rate-pending">{ratesData?.meta.globalSource ?? "بانتظار مصدر موثوق"}</span></div>
        </article>
        <article className="primary-rate-card syria-rate">
          <div className="rate-card-top"><span className="rate-label">السوق السوري</span><span className="rate-icon">S£</span></div>
          <div className="pair-title"><b>{displayCurrency}</b><span className="pair-divider">/</span><span className="pair-flag">🇸🇾</span><b>الليرة السورية</b></div>
          <div className="pair-code">{displayCurrency} <span>→</span> SYP</div>
          <div className="pair-price">{formatRate(rateFromDisplayCurrency("SYP") ?? undefined, 6)} <small>ليرة سورية · السوق الموازي</small></div>
          <div className="rate-card-bottom"><span>شراء {formatRate((ratesData?.syria.market?.buy ?? 0) / (unitsPerUsd(displayCurrency) ?? 1), 6)} · مبيع {formatRate((ratesData?.syria.market?.sell ?? 0) / (unitsPerUsd(displayCurrency) ?? 1), 6)}</span><span className="rate-pending">الرسمي: {formatRate(ratesData?.syria.official?.mid ? ratesData.syria.official.mid / (unitsPerUsd(displayCurrency) ?? 1) : undefined, 6)}</span></div>
          <div className="panel-note">بيانات السوق السوري: <a href="https://liraty.com" target="_blank" rel="noreferrer">ليرتي (Liraty)</a> · آخر تحديث: {ratesData?.syria.market?.timestamp ? new Date(ratesData.syria.market.timestamp).toLocaleString("ar") : "غير متاح"}</div>
        </article>
      </div>
      <div className="secondary-rates">
        <article className="secondary-rate-card"><span className="secondary-icon euro">€</span><div><small>اليورو مقابل الدولار</small><b>🇺🇸 USD <span>/</span> 🇪🇺 EUR</b></div><strong>{formatRate(rateInDisplayCurrency("EUR") ?? undefined, 6)}</strong></article>
        <article className="secondary-rate-card"><span className="secondary-icon sar">﷼</span><div><small>الدولار مقابل الريال السعودي</small><b>🇺🇸 USD <span>/</span> 🇸🇦 SAR</b></div><strong>{formatRate(rateInDisplayCurrency("SAR") ?? undefined, 6)}</strong></article>
      </div>
    </section>

    <section id="currencies" className="container section-block">
      <div className="section-heading"><div><div className="section-kicker">CURRENCY EXCHANGE</div><h2>أسعار <span>العملات</span></h2><p>الأسعار مقابل الدولار الأمريكي · مرتبة حسب أولويات الموقع</p></div><div className="section-live"><span className="status-pulse"/> {ratesData?.meta.globalSource ?? (ratesLoading ? "جارٍ التحميل" : "المصدر غير متاح")}</div></div>
      <div className="market-panel">
        <div className="panel-toolbar"><div className="panel-title"><BarChart3 size={19}/> لوحة أسعار الصرف</div><div className="rates-controls"><label className="currency-select-label">عرض الأسعار مقابل <select value={displayCurrency} onChange={e => setDisplayCurrency(e.target.value)}>{displayCurrencies.map(([code,name]) => <option value={code} key={code}>{code} — {name}</option>)}</select></label><label className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث عن عملة أو رمز..."/></label></div></div>
        <div className="currency-head"><span>العملة</span><span>سعر مرجعي</span><span>مقابل 1</span><span>التغير</span></div>
        {filtered.map((c,i)=><div className="currency-row" key={c.code} style={{"--row-delay":i*45+"ms"} as React.CSSProperties}><div className="currency-name"><span className="currency-flag">{c.flag}</span><span><b>{c.name}</b><small>{c.code}</small></span></div><b className="price-value">{c.buy}</b><b className="price-value">{c.sell}</b><span className="change-flat">{c.change}</span></div>)}
        {filtered.length===0&&<div className="empty-state">لا توجد عملة مطابقة لبحثك.</div>}
        <div className="panel-note"><ShieldCheck size={15}/> العملة المرجعية المختارة: {displayCurrency}. الأسعار العالمية مرجعية يومية وليست أسعار شراء وبيع لدى الصرافين؛ وعند اختيار SYP يُستخدم سعر السوق الموازي للتحويل مع إبقاء السعر الرسمي منفصلاً في بطاقة سورية.</div>
      </div>
    </section>

    <section id="assets" className="container section-block">
      <div className="section-heading"><div><div className="section-kicker">COMMODITIES & INDICATORS</div><h2>ما وراء <span>العملات</span></h2><p>مؤشرات تساعدك على فهم المشهد الاقتصادي</p></div></div>
      <div className="feature-grid metals-grid">
        <article className="feature-card metal-card gold-metal"><div className="metal-symbol gold-symbol"><Coins size={27}/></div><div className="metal-heading"><h3>الذهب</h3><span className="metal-code">XAU / USD</span></div><div className="metal-price">— <small>دولار للأونصة</small></div><p>الأونصة العالمية وعيارات الذهب 24 و21 و18.</p><span className="coming">السعر قريباً</span><div className="feature-line gold-line"/></article>
        <article className="feature-card metal-card silver-metal"><div className="metal-symbol silver-symbol"><Gem size={27}/></div><div className="metal-heading"><h3>الفضة</h3><span className="metal-code">XAG / USD</span></div><div className="metal-price">— <small>دولار للأونصة</small></div><p>السعر الفوري للفضة ومتابعة تغيراتها.</p><span className="coming">السعر قريباً</span><div className="feature-line blue-line"/></article>
        <article className="feature-card metal-card other-metal"><div className="metal-symbol other-symbol"><Landmark size={27}/></div><div className="metal-heading"><h3>معادن أخرى</h3><span className="metal-code">PLATINUM · PALLADIUM</span></div><div className="metal-price">— <small>أسعار فورية</small></div><p>البلاتين والبلاديوم ومؤشرات المعادن الصناعية.</p><span className="coming">الأسعار قريباً</span><div className="feature-line green-line"/></article>
      </div>
    </section>

    <section id="converter" className="container section-block">
      <div className="converter-panel"><div className="converter-copy"><div className="section-kicker">SMART CONVERTER</div><h2>حوّل عملتك <span>بسهولة</span></h2><p>تحويل مباشر باستخدام أسعار الصرف المخزنة مؤقتاً. العملة الافتراضية USD.</p></div><div className="converter-fields"><div className="converter-field"><small>المبلغ والعملة المصدر</small><input aria-label="المبلغ المراد تحويله" type="number" min="0" step="any" value={converterAmount} onChange={e=>setConverterAmount(e.target.value)}/><select aria-label="عملة المصدر" value={converterFrom} onChange={e=>setConverterFrom(e.target.value)}>{displayCurrencies.map(([code,name])=><option value={code} key={code}>{code} — {name}</option>)}</select></div><ArrowLeftRight className="converter-swap"/><div className="converter-field"><small>العملة المستهدفة</small><strong>{convertedAmount === null ? "—" : formatRate(convertedAmount, 6)}</strong><select aria-label="العملة المستهدفة" value={converterTo} onChange={e=>setConverterTo(e.target.value)}>{displayCurrencies.map(([code,name])=><option value={code} key={code}>{code} — {name}</option>)}</select></div></div><div className="converter-foot"><ShieldCheck size={15}/> {convertedAmount === null ? "سعر التحويل غير متاح حالياً من المصادر المتصلة." : "1 " + converterFrom + " = " + formatRate((usdValueOf(converterFrom) ?? 0) / (usdValueOf(converterTo) ?? 1), 6) + " " + converterTo} · التحويل لا يغير عملة عرض الذهب أو النفط أو المؤشرات أو الأصول الرقمية.</div></div>
    </section>

    <section id="news" className="container section-block news-section">
      <div className="section-heading"><div><div className="section-kicker">REGIONAL BRIEFING</div><h2>المشهد <span>الإخباري</span></h2><p>اقتصاد وسياسة من سورية وتركيا ودول الخليج</p></div><a className="all-news" href="#news">كل التغطيات <ChevronLeft size={16}/></a></div>
      <div className="news-tabs">{sections.map(s=><button key={s} onClick={()=>setSection(s)} className={section===s?"selected":""}>{s}</button>)}</div>
      {newsLoading && <div className="editorial-note"><Clock3 size={17}/><span>جارٍ جلب أحدث الأخبار الاقتصادية…</span></div>}
      {!newsLoading && filteredNews.length === 0 && <div className="editorial-note"><Newspaper size={17}/><span>لا تتوفر أخبار مطابقة حالياً. قد يتوقف مزود الأخبار مؤقتاً أو لا تكون هناك نتائج ضمن الفترة المحددة.</span></div>}
      <div className="news-grid">{filteredNews.map((n,i)=><article className="news-card" key={n.url}>
        <a href={n.url} target="_blank" rel="noopener noreferrer" className="news-article-link" aria-label={`اقرأ الخبر: ${n.title}`}>
          <div className="news-art"><span className="news-number">{String(i+1).padStart(2,"0")}</span><span className="news-symbol">{n.category==="العملات"?"$":n.category==="الذهب"?"Au":n.category==="الطاقة"?"◈":"↗"}</span><span className="news-category">{n.category}</span></div>
          <div className="news-content"><h3>{n.title}</h3><p>للاطلاع على تفاصيل الخبر وسياقه، انتقل إلى المصدر الأصلي.</p>
            <div className="news-meta"><span><Clock3 size={13}/>{n.publishedAt ? new Date(n.publishedAt).toLocaleString("ar") : "وقت الرصد غير متاح"}</span><span>{n.domain}</span></div>
          </div>
        </a>
      </article>)}</div>
      <div className="editorial-note"><Newspaper size={17}/><span>عناوين وروابط الأخبار مجمعة عبر مشروع GDELT، وتبقى المقالات وحقوق نشرها للمواقع الأصلية. لا ننقل نصوص المقالات. قد تتفاوت التغطية العربية، ولا تمثل العناوين توصية استثمارية.</span></div>
    </section>

    <footer className="site-footer"><div className="container footer-main"><div className="brand footer-brand"><span className="brand-mark"><TrendingUp size={24}/></span><span><strong>الدولار <em>اليوم</em></strong><small>DOLLAR TODAY</small></span></div><p>منصة لمتابعة أسعار الصرف والذهب وأخبار الاقتصاد والسياسة في المنطقة.</p><div className="footer-links"><a href="#currencies">أسعار العملات</a><a href="#assets">الذهب والطاقة</a><a href="#news">الأخبار</a></div></div><div className="container footer-bottom"><span>© {new Date().getFullYear()} الدولار اليوم</span><span>البيانات لأغراض المعلومات، وليست توصية مالية.</span></div></footer>
  </main>;
}
