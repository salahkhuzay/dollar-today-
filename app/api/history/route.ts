import { NextResponse } from "next/server";

export const revalidate = 300;

type Point = { time: string; value: number };
type RangeConfig = { range: string; interval: string; hours?: number };

const yahooSymbols: Record<string, string> = {
  XAU: "GC=F", XAG: "SI=F", PL: "PL=F", PA: "PA=F", BRENT: "BZ=F", WTI: "CL=F", NG: "NG=F",
  BTC: "BTC-USD", ETH: "ETH-USD", SOL: "SOL-USD", BNB: "BNB-USD", XRP: "XRP-USD",
  SPX: "^GSPC", NDX: "^NDX", DJI: "^DJI", DAX: "^GDAXI", FTSE: "^FTSE", N225: "^N225",
  EUR: "EURUSD=X", TRY: "USDTRY=X", SAR: "USDSAR=X", AED: "USDAED=X", GBP: "GBPUSD=X", EGP: "USDEGP=X", KWD: "USDKWD=X",
  IQD: "IQD=X", JPY: "JPY=X", CNY: "CNY=X", RUB: "RUB=X", CAD: "CAD=X", SEK: "SEK=X", NOK: "NOK=X", DKK: "DKK=X", CHF: "CHF=X", AUD: "AUD=X", INR: "INR=X",
};
const ranges: Record<string, RangeConfig> = {
  year: { range: "1y", interval: "1d" },
  sixMonths: { range: "6mo", interval: "1d" },
  threeMonths: { range: "3mo", interval: "1d" },
  month: { range: "1mo", interval: "1d" },
  week: { range: "5d", interval: "1h" },
  sixHours: { range: "1d", interval: "5m", hours: 6 },
  threeHours: { range: "1d", interval: "5m", hours: 3 },
  oneHour: { range: "1d", interval: "5m", hours: 1 },
  // Backward-compatible alias for old links.
  hours: { range: "1d", interval: "5m", hours: 6 },
};

function yahooPoints(payload: unknown, invert = false, hours?: number): Point[] {
  const result = (payload as { chart?: { result?: Array<{ timestamp?: number[]; indicators?: { quote?: Array<{ close?: Array<number | null> }> } }> } }).chart?.result?.[0];
  const timestamps = result?.timestamp ?? [];
  const closes = result?.indicators?.quote?.[0]?.close ?? [];
  const cutoff = hours ? Date.now() - hours * 60 * 60 * 1000 : 0;
  return timestamps.map((time, index) => ({ time: new Date(time * 1000).toISOString(), value: closes[index] }))
    .filter((point): point is { time: string; value: number } => Boolean(point.time) && (!cutoff || new Date(point.time).getTime() >= cutoff) && typeof point.value === "number" && Number.isFinite(point.value))
    .map((point) => ({ ...point, value: invert ? 1 / point.value : point.value }));
}

async function fetchYahoo(ticker: string, config: RangeConfig, invert = false): Promise<Point[]> {
  const endpoint = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}`);
  endpoint.searchParams.set("range", config.range);
  endpoint.searchParams.set("interval", config.interval);
  const response = await fetch(endpoint, { headers: { Accept: "application/json", "User-Agent": "DollarToday/1.3" }, next: { revalidate: 300 } });
  if (!response.ok) throw new Error(`Yahoo returned ${response.status}`);
  const points = yahooPoints(await response.json(), invert, config.hours);
  if (points.length || !config.hours) return points;

  // Markets may be closed (weekend/holiday). Use the latest available session
  // so the intraday chart remains useful instead of appearing broken.
  const fallback = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}`);
  fallback.searchParams.set("range", "5d");
  fallback.searchParams.set("interval", "5m");
  const fallbackResponse = await fetch(fallback, { headers: { Accept: "application/json", "User-Agent": "DollarToday/1.3" }, next: { revalidate: 300 } });
  if (!fallbackResponse.ok) return points;
  const fallbackPoints = yahooPoints(await fallbackResponse.json(), invert);
  return fallbackPoints.slice(-(config.hours * 12));
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const symbol = params.get("symbol")?.toUpperCase() ?? "";
  const type = params.get("type") ?? "asset";
  const rangeKey = params.get("range") ?? "month";
  const selected = ranges[rangeKey] ?? ranges.month;
  try {
    if (type === "currency" && symbol === "SYP") {
      return NextResponse.json({ symbol, points: [], source: "Unavailable", unavailable: true });
    }
    const ticker = yahooSymbols[symbol];
    if (ticker) {
      const points = await fetchYahoo(ticker, selected, symbol === "EUR" || symbol === "GBP");
      return NextResponse.json({ symbol, points, source: "Yahoo Finance", unavailable: points.length === 0 });
    }
    if (type === "currency") {
      const endpoint = new URL("https://api.frankfurter.dev/v2/rates");
      const end = new Date();
      const start = new Date(end);
      start.setDate(start.getDate() - (rangeKey === "year" ? 365 : rangeKey === "sixMonths" ? 180 : rangeKey === "threeMonths" ? 90 : rangeKey === "month" ? 31 : 7));
      endpoint.searchParams.set("base", "USD");
      endpoint.searchParams.set("quotes", symbol);
      endpoint.searchParams.set("from", start.toISOString().slice(0, 10));
      endpoint.searchParams.set("to", end.toISOString().slice(0, 10));
      const response = await fetch(endpoint, { headers: { Accept: "application/json" }, next: { revalidate: 300 } });
      if (!response.ok) throw new Error(`Frankfurter returned ${response.status}`);
      const rows = (await response.json()) as Array<{ date?: string; quote?: string; rate?: number }>;
      const points = rows.filter((row) => row.date && row.quote?.toUpperCase() === symbol && typeof row.rate === "number").map((row) => ({ time: row.date as string, value: row.rate as number }));
      return NextResponse.json({ symbol, points, source: "Frankfurter", unavailable: points.length === 0 });
    }
    return NextResponse.json({ symbol, points: [], source: "Unavailable", unavailable: true });
  } catch (error) {
    console.error("[history] unavailable", error);
    return NextResponse.json({ symbol, points: [], source: "Unavailable", unavailable: true }, { status: 200 });
  }
}
