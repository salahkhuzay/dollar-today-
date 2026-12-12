import { NextResponse } from "next/server";

export const revalidate = 60;

const instruments = [
  { symbol: "XAU", name: "الذهب · أونصة", ticker: "GC=F", currency: "USD" },
  { symbol: "XAG", name: "الفضة · أونصة", ticker: "SI=F", currency: "USD" },
  { symbol: "PL", name: "البلاتين", ticker: "PL=F", currency: "USD" },
  { symbol: "PA", name: "البلاديوم", ticker: "PA=F", currency: "USD" },
  { symbol: "BRENT", name: "خام برنت", ticker: "BZ=F", currency: "USD" },
  { symbol: "WTI", name: "خام غرب تكساس", ticker: "CL=F", currency: "USD" },
  { symbol: "NG", name: "الغاز الطبيعي", ticker: "NG=F", currency: "USD" },
  { symbol: "BTC", name: "Bitcoin", ticker: "BTC-USD", currency: "USD" },
  { symbol: "ETH", name: "Ethereum", ticker: "ETH-USD", currency: "USD" },
  { symbol: "SOL", name: "Solana", ticker: "SOL-USD", currency: "USD" },
  { symbol: "BNB", name: "BNB", ticker: "BNB-USD", currency: "USD" },
  { symbol: "XRP", name: "XRP", ticker: "XRP-USD", currency: "USD" },
  { symbol: "SPX", name: "S&P 500", ticker: "^GSPC", currency: "points" },
  { symbol: "NDX", name: "Nasdaq 100", ticker: "^NDX", currency: "points" },
  { symbol: "DJI", name: "Dow Jones", ticker: "^DJI", currency: "points" },
  { symbol: "DAX", name: "DAX", ticker: "^GDAXI", currency: "points" },
  { symbol: "FTSE", name: "FTSE 100", ticker: "^FTSE", currency: "points" },
  { symbol: "N225", name: "Nikkei 225", ticker: "^N225", currency: "points" },
] as const;

type YahooChart = {
  chart?: {
    result?: Array<{
      meta?: { regularMarketPrice?: number; chartPreviousClose?: number; previousClose?: number; currency?: string };
    }>;
    error?: { description?: string } | null;
  };
};

async function quote(item: (typeof instruments)[number]) {
  try {
    const endpoint = new URL("https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(item.ticker));
    endpoint.searchParams.set("range", "1d");
    endpoint.searchParams.set("interval", "5m");
    const response = await fetch(endpoint, {
      headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 DollarToday/1.1" },
      next: { revalidate: 60 },
    });
    if (!response.ok) throw new Error("Yahoo Finance returned " + response.status);
    const payload = (await response.json()) as YahooChart;
    const meta = payload.chart?.result?.[0]?.meta;
    const price = meta?.regularMarketPrice;
    const previous = meta?.chartPreviousClose ?? meta?.previousClose;
    if (typeof price !== "number" || !Number.isFinite(price)) throw new Error("Quote unavailable");
    const change = typeof previous === "number" && previous > 0 ? ((price - previous) / previous) * 100 : null;
    return {
      symbol: item.symbol,
      name: item.name,
      price,
      change,
      currency: item.currency,
      source: "Yahoo Finance",
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error("[assets] quote unavailable for " + item.ticker, error);
    return {
      symbol: item.symbol,
      name: item.name,
      price: null,
      change: null,
      currency: item.currency,
      source: "غير متاح حالياً",
      updatedAt: null,
    };
  }
}

export async function GET() {
  const assets = await Promise.all(instruments.map(quote));
  const available = assets.filter((item) => item.price !== null).length;
  return NextResponse.json(
    {
      assets,
      source: "Yahoo Finance",
      updatedAt: new Date().toISOString(),
      available,
      total: assets.length,
      note: "Indicative market data; delayed quotes may apply.",
    },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
