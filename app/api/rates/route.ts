import { NextResponse } from "next/server";
import { io } from "socket.io-client";

export const revalidate = 60;

type RateMap = Record<string, number>;
type SyriaRate = {
  buy: number;
  sell: number;
  mid: number;
  timestamp: string | null;
  source: string;
  type: "market" | "official" | "manual";
  unit: "SYP_NEW" | "SYP_OLD";
};
type ProviderResult = {
  rates: RateMap;
  source: string;
  updatedAt: string | null;
  rateDate?: string | null;
};
type HaremQuote = { alis?: unknown; satis?: unknown; tarih?: string; kapanis?: unknown };

const GLOBAL_SYMBOLS = "TRY,EUR,SAR,EGP,AED,KWD,QAR,BHD,OMR,JOD,GBP,IQD,JPY,CNY,RUB,CAD,SEK,NOK,DKK,CHF,AUD,INR";

function validRate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}
function numberValue(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(/,/g, "")) : NaN;
  return validRate(parsed) ? parsed : null;
}
function quoteMid(quotes: Record<string, HaremQuote>, code: string): number | null {
  const quote = quotes[code];
  const buy = numberValue(quote?.alis);
  const sell = numberValue(quote?.satis);
  if (buy && sell) return (buy + sell) / 2;
  return numberValue(quote?.kapanis);
}

async function getHaremSocketToken(): Promise<string | null> {
  const headers = {
    Accept: "text/html,application/xhtml+xml",
    "User-Agent": "Mozilla/5.0",
    Referer: "https://canlipiyasalar.haremaltin.com/",
  };
  const page = await fetch("https://canlipiyasalar.haremaltin.com/", { headers, cache: "no-store" });
  if (!page.ok) return null;
  const setCookie = page.headers.get("set-cookie")?.split(";")[0];
  const tokenResponse = await fetch("https://canlipiyasalar.haremaltin.com/sock_t.php", {
    headers: { ...headers, Accept: "application/json", ...(setCookie ? { Cookie: setCookie } : {}) },
    cache: "no-store",
  });
  if (!tokenResponse.ok) return null;
  const payload = (await tokenResponse.json()) as { t?: unknown };
  return typeof payload.t === "string" && payload.t.length > 10 ? payload.t : null;
}

async function getHarem(): Promise<ProviderResult> {
  return await new Promise((resolve, reject) => {
    let settled = false;
    const finishReject = (error: unknown) => { if (!settled) { settled = true; reject(error); } };
    const finishResolve = (result: ProviderResult) => { if (!settled) { settled = true; resolve(result); } };
    getHaremSocketToken().then((token) => {
      const socket = io("wss://hrmsocketonly.haremaltin.com:443", {
      transports: ["websocket"],
      query: token ? { t: token } : undefined,
      timeout: 7000,
      reconnection: false,
      });
      const timer = setTimeout(() => { socket.close(); finishReject(new Error("Harem socket timeout")); }, 8000);
      socket.once("connect_error", (error) => { clearTimeout(timer); socket.close(); finishReject(error); });
      socket.once("price_changed", (payload: { meta?: { time?: number }; data?: Record<string, HaremQuote> }) => {
      clearTimeout(timer); socket.close();
      const quotes = payload.data ?? {};
      const rates: RateMap = {};
      const direct = ["TRY", "SAR", "QAR", "CAD", "JPY", "CHF"];
      for (const code of direct) {
        const value = quoteMid(quotes, `USD${code}`);
        if (value) rates[code] = value;
      }
      const inverted = ["EUR", "GBP", "AUD"];
      for (const code of inverted) {
        const value = quoteMid(quotes, `${code}USD`);
        if (value) rates[code] = 1 / value;
      }
      for (const [code, source] of [["AED", "AEDUSD"]] as const) {
        const value = quoteMid(quotes, source);
        if (value) rates[code] = value;
      }
      for (const [code, source] of [["KWD", "KWDUSD"], ["OMR", "OMRUSD"], ["JOD", "JODUSD"]] as const) {
        const value = quoteMid(quotes, source);
        if (value) rates[code] = 1 / value;
      }
      if (!rates.TRY || !rates.EUR || !rates.SAR) return finishReject(new Error("Harem response is missing required currencies"));
      const updatedAt = typeof payload.meta?.time === "number" ? new Date(payload.meta.time).toISOString() : null;
      finishResolve({ rates, source: "Harem Altın (primary, token-authenticated)", updatedAt, rateDate: updatedAt?.slice(0, 10) ?? null });
      });
    }).catch(finishReject);
  });
}

async function getFrankfurter(): Promise<ProviderResult> {
  const url = new URL("https://api.frankfurter.dev/v2/rates");
  url.searchParams.set("base", "USD");
  url.searchParams.set("quotes", GLOBAL_SYMBOLS.toLowerCase());
  const response = await fetch(url, { headers: { Accept: "application/json" }, next: { revalidate: 86400 } });
  if (!response.ok) throw new Error(`Frankfurter returned ${response.status}`);
  const rows = (await response.json()) as Array<{ base?: string; quote?: string; rate?: unknown; date?: string }>;
  const rates: RateMap = {};
  for (const row of rows) {
    if (row.base === "USD" && row.quote && validRate(row.rate)) rates[row.quote.toUpperCase()] = row.rate;
  }
  if (!rates.TRY || !rates.EUR || !rates.SAR) throw new Error("Frankfurter response is missing required currencies");
  const date = rows.find((row) => row.date)?.date;
  return { rates, source: "Frankfurter (reference rates)", updatedAt: null, rateDate: date ?? null };
}

async function getCurrencyApiFallback(): Promise<ProviderResult> {
  const response = await fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json", { headers: { Accept: "application/json" }, next: { revalidate: 86400 } });
  if (!response.ok) throw new Error("Currency API fallback returned " + response.status);
  const payload = (await response.json()) as { date?: string; usd?: Record<string, unknown> };
  if (!payload.usd) throw new Error("Currency API fallback returned an invalid payload");
  const rates: RateMap = {};
  for (const code of GLOBAL_SYMBOLS.split(",")) {
    const value = payload.usd[code.toLowerCase()];
    if (validRate(value)) rates[code] = value;
  }
  if (!rates.TRY || !rates.EUR || !rates.SAR) throw new Error("Currency API fallback is missing required currencies");
  return { rates, source: "Fawaz Currency API (daily fallback)", updatedAt: null, rateDate: payload.date ?? null };
}

async function getGlobalRates(): Promise<ProviderResult | null> {
  const [haremResult, referenceResult] = await Promise.allSettled([getHarem(), getFrankfurter()]);
  const harem = haremResult.status === "fulfilled" ? haremResult.value : null;
  let reference = referenceResult.status === "fulfilled" ? referenceResult.value : null;
  if (!harem && haremResult.status === "rejected") console.error("[rates] Harem failed; using reference provider", haremResult.reason);
  if (!reference && referenceResult.status === "rejected") {
    console.error("[rates] Frankfurter failed; trying the free daily JSON mirror", referenceResult.reason);
    try { reference = await getCurrencyApiFallback(); } catch (fallbackError) { console.error("[rates] All reference providers are unavailable", fallbackError); }
  }
  if (!harem && !reference) return null;
  if (!harem) return reference;
  if (!reference) return harem;
  return {
    rates: { ...reference.rates, ...harem.rates },
    source: `${harem.source}; ${reference.source} for missing pairs`,
    updatedAt: harem.updatedAt,
    rateDate: harem.rateDate ?? reference.rateDate,
  };
}

async function getSyriaRates(): Promise<{ market: SyriaRate | null; official: SyriaRate | null }> {
  try {
    const city = process.env.SYRIA_CITY || "damascus";
    const url = new URL("https://liraty.com/api/v1/latest");
    url.searchParams.set("city", city);
    const response = await fetch(url, { headers: { Accept: "application/json" }, next: { revalidate: 60 } });
    if (!response.ok) throw new Error("Liraty returned " + response.status);
    const payload = (await response.json()) as { updated_at?: string; unit?: string; rates?: Array<{ code?: string; buy?: unknown; sell?: unknown }>; official?: { code?: string; buy?: unknown; sell?: unknown; updated_at?: string } };
    const marketRow = payload.rates?.find((row) => row.code === "USD");
    const unit = payload.unit === "old" ? "SYP_OLD" : payload.unit === "new" ? "SYP_NEW" : null;
    const makeRate = (row: { buy?: unknown; sell?: unknown } | undefined, type: "market" | "official", timestamp?: string): SyriaRate | null => {
      if (!row || !validRate(row.buy) || !validRate(row.sell) || !unit) return null;
      return { buy: row.buy, sell: row.sell, mid: (row.buy + row.sell) / 2, timestamp: timestamp ?? payload.updated_at ?? null, source: "Liraty", type, unit };
    };
    return { market: makeRate(marketRow, "market"), official: makeRate(payload.official, "official", payload.official?.updated_at) };
  } catch (error) { console.error("[rates] Liraty Syria rates failed", error); return { market: null, official: null }; }
}

export async function GET() {
  const [global, syria] = await Promise.all([getGlobalRates(), getSyriaRates()]);
  const { market, official } = syria;
  return NextResponse.json({
    base: "USD",
    rates: global?.rates ?? {},
    syria: { market, official },
    meta: {
      globalSource: global?.source ?? null,
      globalUpdatedAt: global?.updatedAt ?? null,
      globalRateDate: global?.rateDate ?? null,
      generatedAt: new Date().toISOString(),
      globalAvailable: Boolean(global),
      syriaMarketAvailable: Boolean(market),
      syriaOfficialAvailable: Boolean(official),
      cachePolicy: "Harem live primary; Frankfurter daily reference fallback; fresh response required",
    },
  }, { headers: { "Cache-Control": "no-store, max-age=0, must-revalidate" } });
}
