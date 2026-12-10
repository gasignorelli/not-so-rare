import { NextRequest, NextResponse } from "next/server";

// Nominatim (OpenStreetMap) — max 1 request/second, identify the app. https://operations.osmfoundation.org/policies/nominatim/
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim().slice(0, 100);
  if (q.length < 2) return NextResponse.json({ items: [] });
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "5");
  url.searchParams.set("featureType", "city");
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": `NotSoRare/0.1 (${process.env.OSM_CONTACT_EMAIL || "github"})`, "Accept-Language": req.headers.get("accept-language") || "en" },
      next: { revalidate: 7 * 86400 },
    });
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const items = ((await res.json()) as any[]).map((r) => ({ name: r.display_name as string, lat: Number(r.lat), lon: Number(r.lon) }));
    return NextResponse.json({ items });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message, items: [] }, { status: 502 });
  }
}
