import { NextResponse } from "next/server";

export const revalidate = 900;

type Article = { title?: unknown; url?: unknown; domain?: unknown; seendate?: unknown; sourcecountry?: unknown };
type Feed = { category: "اقتصاد عالمي" | "اقتصاد إقليمي" | "سياسة عالمية" | "سياسة إقليمية"; query: string };

const regional = '(Syria OR Syrian OR Turkey OR Turkish OR Lebanon OR Iraq OR Jordan OR Saudi OR UAE OR Emirates OR Egypt OR Iran OR Israel OR Palestine OR Yemen OR Gulf OR Middle East OR سورية OR سوريا OR تركيا OR لبنان OR العراق OR الأردن OR السعودية OR الخليج OR مصر OR إيران OR فلسطين)';
const feeds: Feed[] = [
  { category: "اقتصاد عالمي", query: '(economy OR markets OR inflation OR central bank OR interest rates OR stocks OR gold OR oil OR trade OR GDP OR اقتصاد OR أسواق OR تضخم OR ذهب OR نفط)' },
  { category: "اقتصاد إقليمي", query: regional + ' (economy OR currency OR inflation OR central bank OR trade OR energy OR reconstruction OR اقتصاد OR عملة OR تضخم OR طاقة)' },
  { category: "سياسة عالمية", query: '(election OR parliament OR government OR diplomacy OR sanctions OR summit OR conflict OR ceasefire OR security OR foreign policy OR انتخابات OR حكومة OR دبلوماسية OR عقوبات OR هدنة)' },
  { category: "سياسة إقليمية", query: regional + ' (election OR government OR diplomacy OR sanctions OR conflict OR ceasefire OR security OR parliament OR انتخابات OR حكومة OR دبلوماسية OR عقوبات OR هدنة)' },
];

function seenDate(value: unknown): string | null {
  if (typeof value !== "string" || !/^\\d{8}T\\d{6}Z$/.test(value)) return null;
  const iso = value.replace(/^(\\d{4})(\\d{2})(\\d{2})T(\\d{2})(\\d{2})(\\d{2})Z$/, "$1-$2-$3T$4:$5:$6Z");
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

async function fetchFeed(feed: Feed) {
  const url = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
  url.searchParams.set("query", feed.query);
  url.searchParams.set("mode", "ArtList");
  url.searchParams.set("format", "json");
  url.searchParams.set("maxrecords", "18");
  url.searchParams.set("timespan", "24h");
  url.searchParams.set("sort", "DateDesc");
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "DollarToday/1.1 (news headlines)" },
    next: { revalidate: 900 },
  });
  if (!response.ok) throw new Error("GDELT " + feed.category + " returned " + response.status);
  const payload = (await response.json()) as { articles?: Article[] };
  return (Array.isArray(payload.articles) ? payload.articles : [])
    .filter((item) => typeof item.title === "string" && typeof item.url === "string" && (item.url.startsWith("https://") || item.url.startsWith("http://")))
    .map((item) => ({
      title: (item.title as string).trim(),
      url: item.url as string,
      domain: typeof item.domain === "string" ? item.domain : new URL(item.url as string).hostname,
      publishedAt: seenDate(item.seendate),
      category: feed.category,
      sourceCountry: typeof item.sourcecountry === "string" ? item.sourcecountry : null,
    }))
    .filter((item) => item.title.length > 0);
}

export async function GET() {
  try {
    const results = await Promise.allSettled(feeds.map(fetchFeed));
    const articles = results.flatMap((result) => result.status === "fulfilled" ? result.value : []);
    const unique = Array.from(new Map(articles.map((item) => [item.url, item])).values())
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    const failedFeeds = results.filter((result) => result.status === "rejected").length;
    return NextResponse.json(
      { articles: unique, source: "GDELT Project", updatedAt: new Date().toISOString(), unavailable: unique.length === 0, partial: failedFeeds > 0, failedFeeds },
      { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" } },
    );
  } catch (error) {
    console.error("[news] GDELT feeds unavailable", error);
    return NextResponse.json(
      { articles: [], source: "GDELT Project", updatedAt: new Date().toISOString(), unavailable: true },
      { status: 200, headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } },
    );
  }
}
