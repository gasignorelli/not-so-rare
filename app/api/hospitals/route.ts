import { NextRequest, NextResponse } from "next/server";

// OpenStreetMap via the Overpass API — public, no key. Please keep request volume low (cached 1 day).
const OVERPASS = "https://overpass-api.de/api/interpreter";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const lat = Number(p.get("lat")), lon = Number(p.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return NextResponse.json({ error: "lat/lon required" }, { status: 400 });
  const r = Math.min(Math.max(Number(p.get("radius")) || 15000, 1000), 50000);
  const q = `[out:json][timeout:25];(node["amenity"="hospital"](around:${r},${lat},${lon});way["amenity"="hospital"](around:${r},${lat},${lon}););out center 40;`;
  try {
    const res = await fetch(OVERPASS, {
      method: "POST",
      body: new URLSearchParams({ data: q }),
      headers: { "User-Agent": `NotSoRare/0.1 (${process.env.OSM_CONTACT_EMAIL || "github"})` },
      next: { revalidate: 86400 },
    });
    if (!res.ok) throw new Error(`Overpass ${res.status}`);
    const json = await res.json();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const items = (json.elements || []).map((e: any) => ({
      name: e.tags?.name || "",
      lat: e.lat ?? e.center?.lat,
      lon: e.lon ?? e.center?.lon,
      website: e.tags?.website || e.tags?.["contact:website"] || "",
      phone: e.tags?.phone || e.tags?.["contact:phone"] || "",
    })).filter((h: { name: string }) => h.name);
    return NextResponse.json({ items });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message, items: [] }, { status: 502 });
  }
}
