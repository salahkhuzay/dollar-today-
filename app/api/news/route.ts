import { NextResponse } from "next/server";

export const revalidate = 900;

type GdeltArticle = {
  title?: unknown;
  url?: unknown;
  domain?: unknown;
  seendate?: unknown;
  sourcecountry?: unknown;
};

function categoryFor(title: string): string {
  const value = title.toLowerCase();
  if (/gold|bullion|precious metal|ذهب|الذهب/.test(value)) return "الذهب";
  if (/oil|crude|brent|energy|gas price|نفط|النفط|الطاقة/.test(value)) return "الطاقة";
  if (/dollar|currency|forex|exchange rate|central bank|interest rate|inflation|currency|ليرة|دولار|عملات|مصرف مركزي|تضخم/.test(value)) return "العملات";
  return "اقتصاد عالمي";
}

function parseSeenDate(value: unknown): string | null {
  if (typeof value !== "string" || !/^\\d{8}T\\d{6}Z$/.test(value)) return null;
  const iso = value.replace(
    /^(\\d{4})(\\d{2})(\\d{2})T(\\d{2})(\\d{2})(\\d{2})Z$/,
    "$1-$2-$3T$4:$5:$6Z",
  );
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function GET() {
  const query = '(gold OR oil OR crude OR inflation OR "central bank" OR dollar OR currency OR "interest rate" OR "financial markets" OR ذهب OR نفط OR تضخم OR عملات)';
  const url = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
  url.searchParams.set("query", query);
  url.searchParams.set("mode", "ArtList");
  url.searchParams.set("format", "json");
  url.searchParams.set("maxrecords", "36");
  url.searchParams.set("timespan", "24h");
  url.searchParams.set("sort", "DateDesc");

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "DollarToday/1.0 (economic headlines; https://github.com/salahkhuzay/dollar-today-)" },
      next: { revalidate: 900 },
    });
    if (!response.ok) throw new Error(`GDELT returned ${response.status}`);

    const payload = (await response.json()) as { articles?: GdeltArticle[] };
    const articles = (Array.isArray(payload.articles) ? payload.articles : [])
      .filter((item) => typeof item.title === "string" && typeof item.url === "string" && /^https?:\\/\\//.test(item.url))
      .map((item) => ({
        title: (item.title as string).trim(),
        url: item.url as string,
        domain: typeof item.domain === "string" ? item.domain : new URL(item.url as string).hostname,
        publishedAt: parseSeenDate(item.seendate),
        category: categoryFor(item.title as string),
        sourceCountry: typeof item.sourcecountry === "string" ? item.sourcecountry : null,
      }))
      .filter((item) => item.title.length > 0);

    return NextResponse.json(
      { articles, source: "GDELT Project", updatedAt: new Date().toISOString(), unavailable: false },
      { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" } },
    );
  } catch (error) {
    console.error("[news] GDELT feed unavailable", error);
    return NextResponse.json(
      { articles: [], source: "GDELT Project", updatedAt: new Date().toISOString(), unavailable: true },
      { status: 200, headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } },
    );
  }
}
