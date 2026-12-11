import { NextResponse } from "next/server";

export const revalidate = 300;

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

const GLOBAL_SYMBOLS = "TRY,EUR,SAR,EGP,AED,KWD,QAR,BHD,OMR,JOD,GBP";

function validRate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

async function getOpenExchangeRates(): Promise<ProviderResult> {
  const appId = process.env.OPEN_EXCHANGE_RATES_APP_ID;
  if (!appId) throw new Error("OPEN_EXCHANGE_RATES_APP_ID is not configured");

  const url = new URL("https://openexchangerates.org/api/latest.json");
  url.searchParams.set("app_id", appId);
  url.searchParams.set("symbols", GLOBAL_SYMBOLS);

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 3600 },
  });
  if (!response.ok) throw new Error(`Open Exchange Rates returned ${response.status}`);

  const payload = (await response.json()) as {
    base?: string;
    timestamp?: number;
    rates?: Record<string, unknown>;
  };
  if (payload.base !== "USD" || !payload.rates) {
    throw new Error("Open Exchange Rates returned an unexpected base or payload");
  }

  const rates: RateMap = {};
  for (const code of GLOBAL_SYMBOLS.split(",")) {
    const value = payload.rates[code];
    if (validRate(value)) rates[code] = value;
  }
  if (!rates.TRY || !rates.EUR || !rates.SAR) {
    throw new Error("Open Exchange Rates response is missing required currencies");
  }

  return {
    rates,
    source: "Open Exchange Rates",
    updatedAt: payload.timestamp ? new Date(payload.timestamp * 1000).toISOString() : null,
  };
}

async function getFrankfurter(): Promise<ProviderResult> {
  const url = new URL("https://api.frankfurter.dev/v2/rates");
  url.searchParams.set("base", "USD");
  url.searchParams.set("quotes", GLOBAL_SYMBOLS.toLowerCase());

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 86400 },
  });
  if (!response.ok) throw new Error(`Frankfurter returned ${response.status}`);

  const rows = (await response.json()) as Array<{
    base?: string;
    quote?: string;
    rate?: unknown;
    date?: string;
  }>;
  const rates: RateMap = {};
  for (const row of rows) {
    if (row.base === "USD" && row.quote && validRate(row.rate)) {
      rates[row.quote.toUpperCase()] = row.rate;
    }
  }
  if (!rates.TRY || !rates.EUR || !rates.SAR) {
    throw new Error("Frankfurter response is missing required currencies");
  }

  const date = rows.find((row) => row.date)?.date;
  return {
    rates,
    source: "Frankfurter (reference rates)",
    updatedAt: null,
    rateDate: date ?? null,
  };
}

async function getGlobalRates(): Promise<ProviderResult | null> {
  try {
    return await getOpenExchangeRates();
  } catch (primaryError) {
    console.error("[rates] Primary provider failed; trying Frankfurter", primaryError);
    try {
      return await getFrankfurter();
    } catch (fallbackError) {
      console.error("[rates] All global providers failed", fallbackError);
      return null;
    }
  }
}

async function getSyriaRate(type: "market" | "official"): Promise<SyriaRate | null> {
  const apiKey = process.env.SYPNOW_API_KEY;
  if (apiKey) {
    try {
      const url = new URL("https://sypnow.com/api/v1/rates/latest");
      url.searchParams.set("type", type);
      url.searchParams.set("pair", "USD_SYP");

      // Two-hour upstream cache keeps two SYPNow endpoints within 720 calls/month.
      const response = await fetch(url, {
        headers: { "X-API-Key": apiKey, Accept: "application/json" },
        next: { revalidate: 7200 },
      });
      if (!response.ok) throw new Error(`SYPNow returned ${response.status}`);

      const payload = (await response.json()) as {
        success?: boolean;
        data?: Array<{
          pair?: string;
          buy?: unknown;
          sell?: unknown;
          mid?: unknown;
          timestamp?: string;
        }>;
      };
      const row = payload.data?.find((item) => item.pair === "USD_SYP");
      if (!payload.success || !row || !validRate(row.buy) || !validRate(row.sell)) {
        throw new Error("SYPNow returned invalid USD/SYP data");
      }
      const mid = validRate(row.mid) ? row.mid : (row.buy + row.sell) / 2;
      return {
        buy: row.buy,
        sell: row.sell,
        mid,
        timestamp: row.timestamp ?? null,
        source: "SYPNow",
        type,
        unit: "SYP_NEW",
      };
    } catch (error) {
      console.error(`[rates] SYPNow ${type} rate failed`, error);
    }
  }

  const manualValue =
    type === "market"
      ? process.env.SYP_MANUAL_MARKET_MID
      : process.env.SYP_MANUAL_OFFICIAL_MID;
  const manual = Number(manualValue);
  const manualUnit = process.env.SYP_MANUAL_UNIT;
  if (validRate(manual) && (manualUnit === "SYP_NEW" || manualUnit === "SYP_OLD")) {
    const now = new Date().toISOString();
    return {
      buy: manual,
      sell: manual,
      mid: manual,
      timestamp: now,
      source: "Manual fallback",
      type: "manual",
      unit: manualUnit,
    };
  }
  return null;
}

export async function GET() {
  const [global, market, official] = await Promise.all([
    getGlobalRates(),
    getSyriaRate("market"),
    getSyriaRate("official"),
  ]);

  const response = {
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
      // Do not imply that missing or cached rates are live.
      cachePolicy: "Global upstream: 1h (Frankfurter: 24h); Syria upstream: 2h",
    },
  };

  return NextResponse.json(response, {
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
    },
  });
}
