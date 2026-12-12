"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowLeftRight, BarChart3, Bitcoin, ChevronDown, Clock3, Coins, Gem, Globe2, HelpCircle, Languages, Landmark, Menu, Moon, Newspaper, Plus, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Sun, TrendingUp, Wallet, X, Zap } from "lucide-react";

type RatesPayload = {
  rates: Record<string, number>;
  syria: {
    market: { buy: number; sell: number; mid: number; timestamp: string | null; source: string; unit: "SYP_NEW" | "SYP_OLD" } | null;
    official: { buy: number; sell: number; mid: number; timestamp: string | null; source: string } | null;
  };
  meta: { globalSource: string | null; globalUpdatedAt: string | null; globalRateDate?: string | null; globalAvailable: boolean };
};
type NewsItem = { title: string; url: string; domain: string; publishedAt: string | null; category: string; sourceCountry: string | null };
type NewsPayload = { articles: NewsItem[]; source: string; updatedAt: string; unavailable?: boolean };
const currencyOptions = [
  ["USD","الدولار الأمريكي","🇺🇸"],["SYP","الليرة السورية","🇸🇾"],["TRY","الليرة التركية","🇹🇷"],["EUR","اليورو","🇪🇺"],["SAR","الريال السعودي","🇸🇦"],["AED","الدرهم الإماراتي","🇦🇪"],["GBP","الجنيه الإسترليني","🇬🇧"],["KWD","الدينار الكويتي","🇰🇼"],["EGP","الجنيه المصري","🇪🇬"],["QAR","الريال القطري","🇶🇦"],["BHD","الدينار البحريني","🇧🇭"],["OMR","الريال العُماني","🇴🇲"],["JOD","الدينار الأردني","🇯🇴"]
] as const;
const menuItems = [
  {id:"favorites",label:"المفضلة",tone:"mint",icon:Wallet},
  {id:"currencies",label:"العملات",tone:"blue",icon:Globe2},
  {id:"commodities",label:"السلع",tone:"gold",icon:Coins},
  {id:"crypto",label:"العملات الرقمية",tone:"violet",icon:Bitcoin},
  {id:"markets",label:"الأسواق المالية",tone:"cyan",icon:Landmark},
  {id:"news",label:"الأخبار",tone:"rose",icon:Newspaper},
  {id:"converter",label:"محول العملات",tone:"orange",icon:ArrowLeftRight},
  {id:"ai-analysis",label:"تحليل السوق بالذكاء الاصطناعي",tone:"purple",icon:Sparkles}
];
const favoriteChoices = [
  {id:"SAR",label:"الدولار مقابل الريال السعودي"},{id:"AED",label:"الدولار مقابل الدرهم الإماراتي"},{id:"GBP",label:"الجنيه الإسترليني"},{id:"XAG",label:"أونصة الفضة"},{id:"BRENT",label:"خام برنت"},{id:"ETH",label:"إيثيريوم"},{id:"SPX",label:"مؤشر S&P 500"}
];
const fmt = (n: number | null | undefined, digits=3) => typeof n==="number" && Number.isFinite(n) && n>0 ? new Intl.NumberFormat("en-US",{maximumFractionDigits:digits}).format(n) : "—";

export default function Home() {
  const [rates,setRates]=useState<RatesPayload|null>(null);
  const [news,setNews]=useState<NewsPayload|null>(null);
  const [ratesLoading,setRatesLoading]=useState(true);
  const [newsLoading,setNewsLoading]=useState(true);
  const [displayCurrency,setDisplayCurrency]=useState("USD");
  const [from,setFrom]=useState("USD");
  const [to,setTo]=useState("TRY");
  const [amount,setAmount]=useState("1");
  const [query,setQuery]=useState("");
  const [drawer,setDrawer]=useState(false);
  const [settings,setSettings]=useState(false);
  const [theme,setTheme]=useState<"dark"|"light">("dark");
  const [language,setLanguage]=useState("ar");
  const [customFavorite,setCustomFavorite]=useState("SAR");
  const [favoritePicker,setFavoritePicker]=useState(false);
  const [visibleMenus,setVisibleMenus]=useState<string[]>(menuItems.map(x=>x.id));
  const [newsFilter,setNewsFilter]=useState("الكل");

  useEffect(()=>{
    try {
      const c=localStorage.getItem("dollar-today-display-currency");
      const t=localStorage.getItem("dollar-today-theme");
      const f=localStorage.getItem("dollar-today-custom-favorite");
      const m=localStorage.getItem("dollar-today-visible-menus");
      const l=localStorage.getItem("dollar-today-language");
      if(c && currencyOptions.some(x=>x[0]===c)){setDisplayCurrency(c);setFrom(c);}
      if(t==="light"||t==="dark")setTheme(t);
      if(f && favoriteChoices.some(x=>x.id===f))setCustomFavorite(f);
      if(m){const parsed=JSON.parse(m) as string[];if(Array.isArray(parsed))setVisibleMenus(menuItems.map(x=>x.id).filter(id=>parsed.includes(id)));}
      if(l)setLanguage(l);
    } catch {}
  },[]);
  useEffect(()=>{
    try {
      localStorage.setItem("dollar-today-display-currency",displayCurrency);
      localStorage.setItem("dollar-today-theme",theme);
      localStorage.setItem("dollar-today-custom-favorite",customFavorite);
      localStorage.setItem("dollar-today-visible-menus",JSON.stringify(visibleMenus));
      localStorage.setItem("dollar-today-language",language);
    } catch {}
  },[displayCurrency,theme,customFavorite,visibleMenus,language]);

  useEffect(()=>{
    let active=true;
    const load=async()=>{try{const r=await fetch("/api/rates",{cache:"no-store"});if(!r.ok)throw new Error("Rates API "+r.status);const d=await r.json() as RatesPayload;if(active)setRates(d);}catch(e){console.error(e);}finally{if(active)setRatesLoading(false);}};
    void load();const timer=window.setInterval(load,300000);return()=>{active=false;window.clearInterval(timer);};
  },[]);
  useEffect(()=>{
    let active=true;
    fetch("/api/news",{cache:"no-store"}).then(async r=>{if(!r.ok)throw new Error("News API "+r.status);return await r.json() as NewsPayload;})
      .then(d=>{if(active)setNews(d);}).catch(e=>console.error(e)).finally(()=>{if(active)setNewsLoading(false);});
    return()=>{active=false;};
  },[]);

  const unitsPerUsd=(code:string):number|null=>{
    if(code==="USD")return 1;
    if(code==="SYP")return rates?.syria.market?.mid??null;
    const v=rates?.rates?.[code];return typeof v==="number"&&v>0?v:null;
  };
  // How many selected-currency units equal one unit of the row currency.
  const rateInDisplay=(code:string):number|null=>{
    const row=unitsPerUsd(code),base=unitsPerUsd(displayCurrency);
    return row!==null&&base!==null&&row>0?base/row:null;
  };
  const usdValue=(code:string):number|null=>{const v=unitsPerUsd(code);return v!==null&&v>0?1/v:null;};
  const converted=(()=>{const a=Number(amount),f=usdValue(from),t=usdValue(to);return Number.isFinite(a)&&a>=0&&f!==null&&t!==null?a*f/t:null;})();
  const filteredCurrencies=useMemo(()=>currencyOptions.filter(x=>x[0]!=="USD"&&x[0]!=="SYP"&&x[0]!=="TRY"&&x[1].includes(query)||currencyOptions.some(c=>c[0]===x[0]&&c[0].toLowerCase().includes(query.toLowerCase()))),[query]);
  const filteredNews=(news?.articles??[]).filter(n=>newsFilter==="الكل"||n.category===newsFilter);
  const usdTry=unitsPerUsd("TRY");
  const usdSyp=unitsPerUsd("SYP");
  const usdEur=unitsPerUsd("EUR");
  const custom=favoriteChoices.find(x=>x.id===customFavorite);
  const customValue=customFavorite==="SAR"||customFavorite==="AED"||customFavorite==="GBP"?fmt(unitsPerUsd(customFavorite)): "—";

  return <main className={theme==="light"?"site-shell theme-light":"site-shell"} dir="rtl">
    <div className="topline"><div className="container topline-inner">
      <div className="topline-left"><span className="live-dot"/> الدولار اليوم <span className="topline-sep">/</span> الأسواق بين يديك</div>
      <div className="topline-right"><Clock3 size={13}/> {rates?.meta.globalUpdatedAt? "آخر تحديث: "+new Date(rates.meta.globalUpdatedAt).toLocaleString("ar"):rates?.meta.globalRateDate?"تاريخ السعر المرجعي: "+rates.meta.globalRateDate:ratesLoading?"جارٍ تحميل الأسعار":"الأسعار المرجعية غير متاحة"}</div>
    </div></div>

    <div className="ticker-shell ticker-currency"><div className="ticker-label"><Activity size={15}/> أسعار العملات</div><div className="ticker-window"><div className="ticker-track">{[0,1].map(copy=><div className="ticker-group" key={copy}>{currencyOptions.slice(0,9).map(c=><div className="ticker-item" key={c[0]+copy}><span className="ticker-flag">{c[2]}</span><b>{c[0]}</b><span className="ticker-price">{fmt(rateInDisplay(c[0]))}</span></div>)}</div>)}</div></div></div>
    <div className="ticker-shell ticker-assets"><div className="ticker-label"><TrendingUp size={15}/> السلع والأسواق</div><div className="ticker-window"><div className="ticker-static"><span>الذهب <b>—</b></span><span>الفضة <b>—</b></span><span>النفط <b>—</b></span><span>الغاز <b>—</b></span><span>بيتكوين <b>—</b></span><span>المؤشرات <b>—</b></span></div></div><span className="ticker-unavailable">بانتظار مصادر البيانات</span></div>

    <header className="main-header"><div className="container header-inner">
      <button className="dashboard-button" onClick={()=>setDrawer(true)} aria-label="لوحة التحكم"><Menu size={23}/></button>
      <a href="#favorites" className="brand"><span className="brand-mark"><TrendingUp size={24}/></span><span><strong>الدولار <em>اليوم</em></strong><small>DOLLAR TODAY · MARKETS</small></span></a>
      <div className="header-actions"><label className="header-currency">عملة العرض <select value={displayCurrency} onChange={e=>setDisplayCurrency(e.target.value)}>{currencyOptions.map(c=><option key={c[0]} value={c[0]}>{c[0]}</option>)}</select></label><span className="market-chip"><i className="status-pulse"/> متابعة الأسواق</span></div>
    </div></header>

    <div className="container dashboard-layout">
      <aside className="side-nav">
        <div className="side-nav-caption">أقسام المنصة</div>
        {menuItems.filter(item=>visibleMenus.includes(item.id)).map(item=>{const Icon=item.icon;return <a key={item.id} className={`side-nav-link tone-${item.tone}`} href={`#${item.id}`}><Icon size={18}/><span>{item.label}</span><ChevronDown size={14}/></a>;})}
        <div className="side-nav-note"><ShieldCheck size={15}/> بيانات واضحة ومصادر معلنة</div>
      </aside>

      <div className="dashboard-content">
        <section id="favorites" className="section-block favorites-section">
          <div className="section-heading"><div><div className="section-kicker">YOUR MARKET WATCHLIST</div><h1>المفضلة <span>وملخص السوق</span></h1><p>أهم الأسعار التي تتابعها في مكان واحد.</p></div><button className="outline-action" onClick={()=>setFavoritePicker(!favoritePicker)}><Plus size={16}/> تخصيص المربع السادس</button></div>
          {favoritePicker&&<div className="favorite-picker"><label>اختر العنصر المفضل السادس</label><select value={customFavorite} onChange={e=>setCustomFavorite(e.target.value)}>{favoriteChoices.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select><button onClick={()=>setFavoritePicker(false)}>حفظ الاختيار</button></div>}
          <div className="favorites-grid">
            <article className="favorite-card tone-mint"><span className="favorite-card-icon">🇸🇾</span><span className="favorite-card-title">الدولار مقابل الليرة السورية</span><strong className="favorite-card-value" dir="ltr">{fmt(usdSyp)}</strong><span className="favorite-card-subtitle">1 USD · السوق الموازي</span><span className="favorite-card-note">الرسمي: {fmt(rates?.syria.official?.mid)}</span></article>
            <article className="favorite-card tone-blue"><span className="favorite-card-icon">🇹🇷</span><span className="favorite-card-title">الدولار مقابل الليرة التركية</span><strong className="favorite-card-value" dir="ltr">{fmt(usdTry)}</strong><span className="favorite-card-subtitle">1 USD = TRY</span><span className="favorite-card-note">{rates?.meta.globalSource??"مصدر السعر غير متاح"}</span></article>
            <article className="favorite-card tone-euro"><span className="favorite-card-icon">🇪🇺</span><span className="favorite-card-title">الدولار مقابل اليورو</span><strong className="favorite-card-value" dir="ltr">{fmt(usdEur&&usdEur>0?1/usdEur:null,5)}</strong><span className="favorite-card-subtitle">1 USD = EUR</span><span className="favorite-card-note">سعر مرجعي</span></article>
            <article className="favorite-card tone-gold"><span className="favorite-card-icon"><Coins size={24}/></span><span className="favorite-card-title">أونصة الذهب</span><strong className="favorite-card-value">—</strong><span className="favorite-card-subtitle">XAU / USD</span><span className="favorite-card-note">مصدر السعر غير مربوط</span></article>
            <article className="favorite-card tone-violet"><span className="favorite-card-icon"><Bitcoin size={24}/></span><span className="favorite-card-title">بيتكوين</span><strong className="favorite-card-value">—</strong><span className="favorite-card-subtitle">BTC / USD</span><span className="favorite-card-note">مصدر السعر غير مربوط</span></article>
            <article className="favorite-card tone-custom"><span className="favorite-card-icon"><Sparkles size={24}/></span><span className="favorite-card-title">{custom?.label??"عنصر مفضل"}</span><strong className="favorite-card-value" dir="ltr">{customValue}</strong><span className="favorite-card-subtitle">{customFavorite} / USD</span><button className="favorite-edit" onClick={()=>setFavoritePicker(true)}>تغيير العنصر</button></article>
          </div>
          <div className="favorite-foot"><Clock3 size={14}/> {rates?.meta.globalUpdatedAt? "آخر تحديث: "+new Date(rates.meta.globalUpdatedAt).toLocaleString("ar"):ratesLoading?"جارٍ جلب الأسعار":"بيانات الأسعار غير متاحة حالياً"} · تبقى أسعار الذهب والبيتكوين بالدولار.</div>
        </section>

        <section id="currencies" className="section-block market-section tone-section-blue">
          <details className="section-dropdown" open><summary><span className="section-summary-icon"><Globe2/></span><span><b>العملات</b><small>أسعار الصرف والعملات العالمية</small></span><ChevronDown/></summary>
            <div className="dropdown-content"><div className="panel-toolbar"><div className="panel-title"><BarChart3 size={18}/> أسعار العملات مقابل {displayCurrency}</div><label className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث عن عملة أو رمز..."/></label></div>
              <div className="currency-head"><span>العملة</span><span>سعر الوحدة</span><span>مقابل 1 {displayCurrency}</span></div>
              {filteredCurrencies.map(c=><div className="currency-row" key={c[0]}><div className="currency-name"><span className="currency-flag">{c[2]}</span><span><b>{c[1]}</b><small>{c[0]}</small></span></div><b className="price-value">{fmt(rateInDisplay(c[0]))}</b><b className="price-value">{fmt(unitsPerUsd(c[0])&&unitsPerUsd(displayCurrency)?unitsPerUsd(c[0])!/unitsPerUsd(displayCurrency)!:null)}</b></div>)}
              <p className="panel-note">عند اختيار SYP تُستخدم قيمة السوق الموازي للتحويل، ويظل السعر الرسمي معروضاً على نحو منفصل.</p>
            </div>
          </details>
        </section>

        <section id="commodities" className="section-block market-section tone-section-gold">
          <details className="section-dropdown"><summary><span className="section-summary-icon"><Coins/></span><span><b>السلع والمعادن والطاقة</b><small>الذهب والفضة والبلاتين والنفط والغاز</small></span><ChevronDown/></summary>
            <div className="dropdown-content asset-grid">
              <article className="asset-tile asset-gold"><Coins/><h3>الذهب</h3><b>—</b><small>دولار للأونصة · XAU/USD</small></article>
              <article className="asset-tile asset-silver"><Gem/><h3>الفضة</h3><b>—</b><small>دولار للأونصة · XAG/USD</small></article>
              <article className="asset-tile asset-platinum"><Gem/><h3>البلاتين والبلاديوم</h3><b>—</b><small>أسعار المعادن الثمينة</small></article>
              <article className="asset-tile asset-oil"><Activity/><h3>النفط</h3><b>—</b><small>Brent · WTI</small></article>
              <article className="asset-tile asset-gas"><Zap/><h3>الغاز الطبيعي</h3><b>—</b><small>Natural Gas</small></article>
            </div><p className="data-disclaimer">لا توجد حالياً أسعار حية موصولة لهذه الأصول؛ لن نعرض أرقاماً تقديرية على أنها أسعار سوق.</p>
          </details>
        </section>

        <section id="crypto" className="section-block market-section tone-section-violet">
          <details className="section-dropdown"><summary><span className="section-summary-icon"><Bitcoin/></span><span><b>العملات الرقمية</b><small>بيتكوين وإيثيريوم وأبرز الأصول الرقمية</small></span><ChevronDown/></summary>
            <div className="dropdown-content asset-grid">
              <article className="asset-tile asset-crypto"><Bitcoin/><h3>Bitcoin</h3><b>—</b><small>BTC / USD</small></article>
              <article className="asset-tile asset-eth"><CircleDollarIcon/><h3>Ethereum</h3><b>—</b><small>ETH / USD</small></article>
            </div><p className="data-disclaimer">مصدر أسعار العملات الرقمية لم يُربط بعد.</p>
          </details>
        </section>

        <section id="markets" className="section-block market-section tone-section-cyan">
          <details className="section-dropdown"><summary><span className="section-summary-icon"><Landmark/></span><span><b>الأسواق المالية</b><small>المؤشرات والأسواق العالمية</small></span><ChevronDown/></summary>
            <div className="dropdown-content asset-grid">
              <article className="asset-tile"><Landmark/><h3>S&P 500</h3><b>—</b><small>الولايات المتحدة</small></article>
              <article className="asset-tile"><Landmark/><h3>Nasdaq</h3><b>—</b><small>الولايات المتحدة</small></article>
              <article className="asset-tile"><Landmark/><h3>Dow Jones</h3><b>—</b><small>الولايات المتحدة</small></article>
            </div><p className="data-disclaimer">بيانات المؤشرات غير متاحة حتى ربط مزود بيانات مناسب.</p>
          </details>
        </section>

        <section id="news" className="section-block market-section tone-section-rose">
          <details className="section-dropdown" open><summary><span className="section-summary-icon"><Newspaper/></span><span><b>الأخبار</b><small>أخبار اقتصادية وسياسية عالمية وإقليمية</small></span><ChevronDown/></summary>
            <div className="dropdown-content">
              <div className="news-tabs">{["الكل","اقتصاد عالمي","اقتصاد إقليمي","سياسة عالمية","سياسة إقليمية","سورية","تركيا","الخليج"].map(x=><button key={x} className={newsFilter===x?"selected":""} onClick={()=>setNewsFilter(x)}>{x}</button>)}</div>
              {newsLoading&&<p className="data-disclaimer">جارٍ جلب الأخبار...</p>}
              {!newsLoading&&filteredNews.length===0&&<p className="data-disclaimer">لا توجد أخبار مطابقة حالياً. لا نعرض عناوين تجريبية.</p>}
              <div className="news-grid">{filteredNews.map((n,i)=><a className="news-card news-article-link" key={n.url} href={n.url} target="_blank" rel="noopener noreferrer"><div className="news-art"><span className="news-number">{String(i+1).padStart(2,"0")}</span><span className="news-symbol"><Globe2/></span><span className="news-category">{n.category}</span></div><div className="news-content"><h3>{n.title}</h3><div className="news-meta"><span>{n.publishedAt?new Date(n.publishedAt).toLocaleString("ar"):"وقت النشر غير متاح"}</span><span>{n.domain}</span></div></div></a>)}</div>
              <p className="data-disclaimer">الأخبار وروابطها من مصادرها الأصلية؛ لا ننقل نصوص المقالات.</p>
            </div>
          </details>
        </section>

        <section id="converter" className="section-block market-section tone-section-orange">
          <details className="section-dropdown" open><summary><span className="section-summary-icon"><ArrowLeftRight/></span><span><b>محول العملات</b><small>تحويل بين العملات باستخدام السعر المرجعي</small></span><ChevronDown/></summary>
            <div className="dropdown-content converter-panel"><div className="converter-field"><label>المبلغ</label><input type="number" min="0" step="any" value={amount} onChange={e=>setAmount(e.target.value)}/><select value={from} onChange={e=>setFrom(e.target.value)}>{currencyOptions.map(c=><option key={c[0]} value={c[0]}>{c[0]} — {c[1]}</option>)}</select></div><ArrowLeftRight className="converter-swap"/><div className="converter-field"><label>الناتج</label><strong dir="ltr">{fmt(converted,6)}</strong><select value={to} onChange={e=>setTo(e.target.value)}>{currencyOptions.map(c=><option key={c[0]} value={c[0]}>{c[0]} — {c[1]}</option>)}</select></div><p className="converter-foot">{converted===null?"سعر التحويل غير متاح حالياً من المصادر المتصلة.":`1 ${from} = ${fmt((usdValue(from)??0)/(usdValue(to)??1),6)} ${to}`} · أسعار المعادن والأصول الأخرى تبقى بالدولار.</p></div>
          </details>
        </section>

        <section id="ai-analysis" className="section-block market-section tone-section-purple">
          <details className="section-dropdown"><summary><span className="section-summary-icon"><Sparkles/></span><span><b>تحليل السوق بالذكاء الاصطناعي</b><small>قراءة الاتجاهات وربط الأخبار بحركة الأسواق</small></span><ChevronDown/></summary>
            <div className="dropdown-content ai-panel"><Sparkles size={28}/><h3>مساعد تحليل الأسواق</h3><p>سيقدم هذا القسم ملخصاً للسوق، وأبرز العوامل المؤثرة، وسيناريوهات محتملة مع توضيح المصادر وحدود البيانات. لن يصدر توصيات شراء أو بيع دون بيانات موثوقة.</p><span className="data-state">خدمة التحليل لم تُفعّل بعد</span></div>
          </details>
        </section>
      </div>
    </div>

    <footer className="site-footer"><div className="container footer-main"><div className="brand footer-brand"><span className="brand-mark"><TrendingUp size={23}/></span><span><strong>الدولار <em>اليوم</em></strong><small>DOLLAR TODAY</small></span></div><p>منصة متابعة العملات والسلع والأسواق والأخبار.</p><div className="footer-links"><a href="#favorites">المفضلة</a><a href="#news">الأخبار</a><a href="#converter">محول العملات</a></div></div><div className="container footer-bottom"><span>© {new Date().getFullYear()} الدولار اليوم</span><span>البيانات لأغراض المعلومات وليست توصية مالية.</span></div></footer>

    {drawer&&<div className="drawer-backdrop" onClick={()=>setDrawer(false)}><aside className="control-drawer" onClick={e=>e.stopPropagation()}><div className="drawer-head"><b>لوحة التحكم</b><button onClick={()=>setDrawer(false)} aria-label="إغلاق"><X/></button></div>
      <div className="drawer-group"><span>التنقل</span>{menuItems.map(item=>{const Icon=item.icon;return <a key={item.id} href={`#${item.id}`} onClick={()=>setDrawer(false)}><Icon size={17}/>{item.label}</a>;})}</div>
      <div className="drawer-group"><span>الإعدادات</span><button onClick={()=>setSettings(!settings)}><Settings size={17}/> الإعدادات <ChevronDown size={15}/></button>
        {settings&&<div className="drawer-settings"><label><Languages size={16}/> اللغة <select value={language} onChange={e=>setLanguage(e.target.value)}><option value="ar">العربية (الأولوية)</option><option value="en" disabled>English · قريباً</option><option value="tr" disabled>Türkçe · قريباً</option><option value="fr" disabled>Français · قريباً</option></select></label><div className="theme-switch"><span>الخلفية</span><button className={theme==="dark"?"active":""} onClick={()=>setTheme("dark")}><Moon size={15}/> داكنة</button><button className={theme==="light"?"active":""} onClick={()=>setTheme("light")}><Sun size={15}/> فاتحة</button></div><div className="menu-customize"><b><SlidersHorizontal size={15}/> تخصيص القوائم</b>{menuItems.map(item=><label key={item.id}><input type="checkbox" checked={visibleMenus.includes(item.id)} onChange={e=>setVisibleMenus(old=>e.target.checked?[...old,item.id]:old.filter(x=>x!==item.id))}/>{item.label}</label>)}</div></div>}
      </div>
      <div className="drawer-group"><span>المساعدة والمعلومات</span><a href="#privacy" onClick={()=>setDrawer(false)}><ShieldCheck size={17}/> سياسة الخصوصية</a><a href="#version"><Zap size={17}/> نسخة التطبيق · 1.0</a><a href="#help" onClick={()=>setDrawer(false)}><HelpCircle size={17}/> مركز المساعدة</a><button onClick={()=>{if(navigator.share)void navigator.share({title:"الدولار اليوم",url:window.location.href});else void navigator.clipboard?.writeText(window.location.href);}}><Plus size={17}/> دعوة الأصدقاء</button></div>
    </aside></div>}
    <div id="privacy" className="sr-only">سياسة الخصوصية: تُحفظ تفضيلات الواجهة محلياً على جهازك. لا نقدم بياناتك الشخصية لأطراف أخرى.</div>
    <div id="version" className="sr-only">نسخة التطبيق 1.0</div>\n    <div id="help" className="sr-only">مركز المساعدة: تتوفر إرشادات استخدام الأقسام والإعدادات داخل لوحة التحكم. قنوات التواصل المباشر ستضاف لاحقاً.</div>
  </main>;
}

function CircleDollarIcon(){return <span className="circle-dollar-icon">$</span>;}
