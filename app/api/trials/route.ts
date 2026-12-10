import { NextRequest, NextResponse } from "next/server";
import { mapStudy } from "@/lib/trials";

// ClinicalTrials.gov API v2 — public, no key. https://clinicaltrials.gov/data-api/api
const BASE = "https://clinicaltrials.gov/api/v2/studies";
const FIELDS = [
  "protocolSection.identificationModule",
  "protocolSection.statusModule",
  "protocolSection.designModule",
  "protocolSection.eligibilityModule",
  "protocolSection.contactsLocationsModule",
].join(",");

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const cond = (p.get("cond") || "").slice(0, 200);
  if (!cond) return NextResponse.json({ error: "cond required" }, { status: 400 });
  const lat = Number(p.get("lat")), lon = Number(p.get("lon"));
  const here = Number.isFinite(lat) && Number.isFinite(lon) && p.get("lat") ? { lat, lon } : undefined;
  const radius = Math.min(Math.max(Number(p.get("radius")) || 0, 0), 20000);

  const url = new URL(BASE);
  url.searchParams.set("query.cond", cond);
  url.searchParams.set("filter.overallStatus", "RECRUITING|NOT_YET_RECRUITING");
  if (here && radius) url.searchParams.set("filter.geo", `distance(${lat.toFixed(4)},${lon.toFixed(4)},${radius}km)`);
  url.searchParams.set("fields", FIELDS);
  url.searchParams.set("pageSize", "50");
  url.searchParams.set("format", "json");

  try {
    const res = await fetch(url, { headers: { Accept: "application/json" }, next: { revalidate: 6 * 3600 } });
    if (!res.ok) throw new Error(`ClinicalTrials.gov ${res.status}`);
    const json = await res.json();
    const trials = (json.studies || []).map((s: unknown) => mapStudy(s, here));
    if (here) trials.sort((a: { nearestKm?: number }, b: { nearestKm?: number }) => (a.nearestKm ?? 1e9) - (b.nearestKm ?? 1e9));
    return NextResponse.json({ trials, total: json.totalCount ?? trials.length, source: url.toString().replace(/&fields=[^&]+/, "") });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message, trials: [] }, { status: 502 });
  }
}
