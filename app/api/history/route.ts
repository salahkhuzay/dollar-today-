import { NextResponse } from "next/server";

export const revalidate = 300;
const yahooSymbols: Record<string, string> = { XAU: "GC=F", XAG: "SI=F", PL: "PL=F", PA: "PA=F", BRENT: "BZ=F", WTI: "CL=F", NG: "NG=F", BTC: "BTC-USD", ETH: "ETH-USD", SOL: "SOL-USD", BNB: "BNB-USD", XRP: "XRP-USD", SPX: "^GSPC", NDX: "^NDX", DJI: "^DJI", DAX: "^GDAXI", FTSE: "^FTSE", N225: "^N225" };
const ranges: Record<string, { range: string; interval: string }> = { year: { range: "1y", interval: "1d" }, sixMonths: { range: "6mo", interval: "1d" }, threeMonths: { range: "3mo", interval: "1d" }, month: { range: "1mo", interval: "1d" }, week: { range: "5d", interval: "1h" }, day: { range: "1d", interval: "5m" }, hours: { range: "1d", interval: "5m" } };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const symbol = params.get("symbol")?.toUpperCase() ?? "";
  const type = params.get("type") ?? "asset";
  const rangeKey = params.get("range") ?? "month";
  const selected = ranges[rangeKey] ?? ranges.month;
  try {
    if (type === "currency") {
      const code = symbol === "USD" ? "EUR" : symbol;
      const end = new Date();
      const start = new Date(end);
      start.setDate(start.getDate() - (rangeKey === "year" ? 365 : rangeKey === "sixMonths" ? 180 : rangeKey === "threeMonths" ? 90 : rangeKey === "month" ? 31 : 7));
      const endpoint = new URL("https://api.frankfurter.dev/v2/rates");
      endpoint.searchParams.set("base", "USD"); endpoint.searchParams.set("symbols", code); endpoint.searchParams.set("from", start.toISOString().slice(0, 10)); endpoint.searchParams.set("to", end.toISOString().slice(0, 10));
      const response = await fetch(endpoint, { next: { revalidate: 300 } });
      if (!response.ok) throw new Error("Historical currency unavailable");
      const rows = (await response.json()) as Array<{ date?: string; quote?: string; rate?: number }>;
      const points = rows.filter((row) => row.date && typeof row.rate === "number").map((row) => ({ time: row.date as string, value: row.rate as number }));
      return NextResponse.json({ symbol, points, source: "Frankfurter", unavailable: points.length === 0 });
    }
    const ticker = yahooSymbols[symbol];
    if (!ticker) return NextResponse.json({ symbol, points: [], source: "Unavailable", unavailable: true });
    const endpoint = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}`); endpoint.searchParams.set("range", selected.range); endpoint.searchParams.set("interval", selected.interval);
    const response = await fetch(endpoint, { headers: { Accept: "application/json", "User-Agent": "DollarToday/1.2" }, next: { revalidate: 300 } });
    if (!response.ok) throw new Error("Historical asset unavailable");
    const payload = await response.json() as { chart?: { result?: Array<{ timestamp?: number[]; indicators?: { quote?: Array<{ close?: Array<number | null> }> } }> } };
    const result = payload.chart?.result?.[0]; const timestamps = result?.timestamp ?? []; const closes = result?.indicators?.quote?.[0]?.close ?? [];
    const points = timestamps.map((time, index) => ({ time: new Date(time * 1000).toISOString(), value: closes[index] })).filter((point): point is { time: string; value: number } => typeof point.value === "number" && Number.isFinite(point.value));
    return NextResponse.json({ symbol, points, source: "Yahoo Finance", unavailable: points.length === 0 });
  } catch (error) {
    console.error("[history] unavailable", error);
    return NextResponse.json({ symbol, points: [], source: "Unavailable", unavailable: true }, { status: 200 });
  }
}
