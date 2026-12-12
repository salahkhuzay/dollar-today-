import { NextResponse } from "next/server";

export const revalidate = 900;

type Language = "ar" | "en";
type Category = "economic" | "political";
type Kind = "analysis" | "expert";
type Article = { title?: unknown; url?: unknown; domain?: unknown; seendate?: unknown; sourcecountry?: unknown; socialimage?: unknown };
type Feed = { category?: Category; kind?: Kind; language: Language; query: string };
type NewsItem = { title: string; url: string; domain: string; publishedAt: string | null; category: Category; language: Language; sourceCountry: string | null; image?: string | null };
type InsightItem = { title: string; url: string; domain: string; publishedAt: string | null; kind: Kind; language: Language };

const feeds: Feed[] = [
  { category: "economic", language: "en", query: "(economy OR markets OR inflation OR central bank OR interest rates OR stocks OR gold OR oil OR trade OR GDP)" },
  { category: "economic", language: "ar", query: "(اقتصاد OR أسواق OR تضخم OR بنك مركزي OR فائدة OR ذهب OR نفط OR تجارة OR عملة) sourcelang:Arabic" },
  { category: "political", language: "en", query: "(election OR parliament OR government OR diplomacy OR sanctions OR summit OR conflict OR ceasefire OR security OR foreign policy)" },
  { category: "political", language: "ar", query: "(انتخابات OR حكومة OR دبلوماسية OR عقوبات OR هدنة OR صراع OR أمن OR سياسة) sourcelang:Arabic" },
  { kind: "analysis", language: "en", query: "(market outlook OR economic outlook OR analysis OR strategist OR research note OR global markets)" },
  { kind: "analysis", language: "ar", query: "(تحليل اقتصادي OR تحليل الأسواق OR توقعات الأسواق OR قراءة اقتصادية OR اقتصاد عالمي) sourcelang:Arabic" },
  { kind: "expert", language: "en", query: "(economist OR chief economist OR market strategist OR investor opinion OR expert commentary)" },
  { kind: "expert", language: "ar", query: "(خبير اقتصادي OR محلل اقتصادي OR استراتيجي الأسواق OR رأي خبير OR قراءة خبير) sourcelang:Arabic" },
];

function seenDate(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{8}T\d{6}Z$/.test(value)) return null;
  const iso = value.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, "$1-$2-$3T$4:$5:$6Z");
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

async function fetchFeed(feed: Feed): Promise<{ articles: NewsItem[]; insights: InsightItem[] }> {
  const url = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
  url.searchParams.set("query", feed.query);
  url.searchParams.set("mode", "ArtList");
  url.searchParams.set("format", "json");
  url.searchParams.set("maxrecords", feed.kind ? "12" : "18");
  url.searchParams.set("timespan", "48h");
  url.searchParams.set("sort", "DateDesc");
  const response = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "DollarToday/1.2 (news headlines)" }, next: { revalidate: 900 } });
  if (!response.ok) throw new Error(`GDELT returned ${response.status}`);
  const payload = (await response.json()) as { articles?: Article[] };
  const clean = (Array.isArray(payload.articles) ? payload.articles : [])
    .filter((item) => typeof item.title === "string" && typeof item.url === "string" && /^https?:\/\//.test(item.url))
    .map((item) => ({
      title: (item.title as string).trim(),
      url: item.url as string,
      domain: typeof item.domain === "string" ? item.domain : new URL(item.url as string).hostname,
      publishedAt: seenDate(item.seendate),
      language: feed.language,
      sourceCountry: typeof item.sourcecountry === "string" ? item.sourcecountry : null,
      image: typeof item.socialimage === "string" && /^https?:\/\//.test(item.socialimage) ? item.socialimage : null,
    }))
    .filter((item) => item.title.length > 0);
  if (feed.kind) return { articles: [], insights: clean.map((item) => ({ ...item, kind: feed.kind as Kind })) };
  return { insights: [], articles: clean.map((item) => ({ ...item, category: feed.category as Category })) };
}

function decodeXml(value: string) {
  return value.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
}

async function fetchRss(feed: Feed): Promise<{ articles: NewsItem[]; insights: InsightItem[] }> {
  const url = new URL("https://news.google.com/rss/search");
  url.searchParams.set("q", feed.query);
  url.searchParams.set("hl", feed.language === "ar" ? "ar" : "en-US");
  url.searchParams.set("gl", feed.language === "ar" ? "SA" : "US");
  url.searchParams.set("ceid", feed.language === "ar" ? "SA:ar" : "US:en");
  const response = await fetch(url, { headers: { Accept: "application/rss+xml", "User-Agent": "DollarToday/1.2" }, next: { revalidate: 900 } });
  if (!response.ok) throw new Error(`Google News RSS returned ${response.status}`);
  const xml = await response.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((match) => match[1]);
  const clean = items.map((item) => {
    const get = (tag: string) => { const match = item.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`)); return match ? decodeXml(match[1]) : ""; };
    const link = get("link");
    const parsedDate = new Date(get("pubDate"));
    return { title: get("title"), url: link, domain: get("source") || "news.google.com", publishedAt: Number.isNaN(parsedDate.getTime()) ? null : parsedDate.toISOString(), language: feed.language };
  }).filter((item) => item.title && /^https?:\/\//.test(item.url));
  if (feed.kind) return { articles: [], insights: clean.map((item) => ({ ...item, kind: feed.kind as Kind })) };
  return { insights: [], articles: clean.map((item) => ({ ...item, category: feed.category as Category, sourceCountry: null })) };
}

export async function GET() {
  const results = await Promise.allSettled(feeds.map(fetchFeed));
  const articleMap = new Map<string, NewsItem>();
  const insightMap = new Map<string, InsightItem>();
  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    for (const item of result.value.articles) articleMap.set(`${item.url}:${item.language}`, item);
    for (const item of result.value.insights) insightMap.set(`${item.url}:${item.language}`, item);
  }
  if (articleMap.size === 0 && insightMap.size === 0) {
    const fallbackFeeds: Feed[] = [
      { category: "economic", language: "en", query: "global economy markets" },
      { category: "economic", language: "ar", query: "اقتصاد أسواق" },
      { category: "political", language: "en", query: "world politics diplomacy" },
      { category: "political", language: "ar", query: "أخبار سياسية دولية" },
      { kind: "analysis", language: "en", query: "global markets analysis" },
      { kind: "analysis", language: "ar", query: "تحليل الأسواق العالمية" },
      { kind: "expert", language: "en", query: "economist market outlook" },
      { kind: "expert", language: "ar", query: "خبير اقتصادي الأسواق" },
    ];
    const fallbackResults = await Promise.allSettled(fallbackFeeds.map(fetchRss));
    for (const result of fallbackResults) {
      if (result.status !== "fulfilled") continue;
      for (const item of result.value.articles) articleMap.set(`${item.url}:${item.language}`, item);
      for (const item of result.value.insights) insightMap.set(`${item.url}:${item.language}`, item);
    }
  }
  const articles = [...articleMap.values()].sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  const insights = [...insightMap.values()].sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  return NextResponse.json(
    { articles, insights, source: "GDELT Project", updatedAt: new Date().toISOString(), unavailable: articles.length === 0 && insights.length === 0 },
    { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" } },
  );
}
