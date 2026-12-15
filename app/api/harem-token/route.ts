import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const headers = {
    Accept: "text/html,application/xhtml+xml",
    "User-Agent": "Mozilla/5.0",
    Referer: "https://canlipiyasalar.haremaltin.com/",
  };
  try {
    const page = await fetch("https://canlipiyasalar.haremaltin.com/", { headers, cache: "no-store" });
    if (!page.ok) throw new Error(`Harem page returned ${page.status}`);
    const setCookie = page.headers.get("set-cookie")?.split(";")[0];
    const response = await fetch("https://canlipiyasalar.haremaltin.com/sock_t.php", {
      headers: { ...headers, Accept: "application/json", ...(setCookie ? { Cookie: setCookie } : {}) },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Harem token returned ${response.status}`);
    const payload = (await response.json()) as { t?: unknown };
    if (typeof payload.t !== "string" || payload.t.length < 10) throw new Error("Harem returned an invalid socket token");
    return NextResponse.json({ token: payload.t }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    console.error("[harem-token] failed", error);
    return NextResponse.json({ token: null }, { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
