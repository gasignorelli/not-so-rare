// Shapes and helpers for ClinicalTrials.gov API v2 results, plus the Match Me heuristics (runs in the browser).

export interface Site { facility?: string; city?: string; country?: string; lat?: number; lon?: number; km?: number }
export interface Contact { name?: string; email?: string; phone?: string }
export interface Trial {
  id: string; title: string; status: string; phases: string[];
  minAge?: number; maxAge?: number; sex: "ALL" | "FEMALE" | "MALE";
  criteria: string; sites: Site[]; contacts: Contact[]; nearestKm?: number;
}

/** "18 Years" / "6 Months" -> years */
export function ageYears(v?: string): number | undefined {
  if (!v) return undefined;
  const m = /([\d.]+)\s*(year|month|week|day)/i.exec(v);
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  const u = m[2].toLowerCase();
  return u === "year" ? n : u === "month" ? n / 12 : u === "week" ? n / 52 : n / 365;
}

export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371, r = (x: number) => (x * Math.PI) / 180;
  const dl = r(b.lat - a.lat), dn = r(b.lon - a.lon);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dn / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/** Map one study from the v2 API to our Trial shape. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapStudy(s: any, here?: { lat: number; lon: number }): Trial {
  const p = s?.protocolSection || {};
  const id = p.identificationModule?.nctId || "";
  const el = p.eligibilityModule || {};
  const cl = p.contactsLocationsModule || {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sites: Site[] = (cl.locations || []).map((l: any) => {
    const site: Site = { facility: l.facility, city: l.city, country: l.country, lat: l.geoPoint?.lat, lon: l.geoPoint?.lon };
    if (here && site.lat != null && site.lon != null) site.km = haversineKm(here, { lat: site.lat, lon: site.lon });
    return site;
  });
  sites.sort((a, b) => (a.km ?? 1e9) - (b.km ?? 1e9));
  return {
    id,
    title: p.identificationModule?.briefTitle || id,
    status: p.statusModule?.overallStatus || "",
    phases: p.designModule?.phases || [],
    minAge: ageYears(el.minimumAge),
    maxAge: ageYears(el.maximumAge),
    sex: el.sex || "ALL",
    criteria: (el.eligibilityCriteria || "").slice(0, 6000),
    sites: sites.slice(0, 25),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    contacts: (cl.centralContacts || []).map((c: any) => ({ name: c.name, email: c.email, phone: c.phone })),
    nearestKm: sites[0]?.km,
  };
}

// ---------- Match Me ----------
export interface Profile { age: string; sex: "" | "FEMALE" | "MALE"; dx: "" | "gen" | "cli" | "no"; tr: "" | "none" | "stable" | "recent"; gt: "" | "yes" | "no"; walk: "" | "yes" | "no"; preg: "" | "yes" | "no" | "na"; prev: "" | "yes" | "no"; max: string }
export const EMPTY_PROFILE: Profile = { age: "", sex: "", dx: "", tr: "", gt: "", walk: "", preg: "", prev: "", max: "" };
export type CheckState = "y" | "n" | "u" | "w";
export interface Check { key: string; st: CheckState; arg?: number | string }
export interface MatchResult { score: number; level: "good" | "maybe" | "low"; checks: Check[] }

function sections(criteria: string) {
  const t = criteria.replace(/\r/g, "");
  const i = t.search(/exclusion criteria/i);
  return { inc: i >= 0 ? t.slice(0, i) : t, exc: i >= 0 ? t.slice(i) : "" };
}

/**
 * Structured fields (age, sex, distance) are reliable. Everything else is read from the free-text
 * eligibility criteria with simple patterns, so it is shown as an estimate.
 */
export function matchTrial(t: Trial, P: Profile): MatchResult {
  const checks: Check[] = [];
  const { inc, exc } = sections(t.criteria);
  const age = P.age === "" ? null : Number(P.age);
  if (t.minAge != null || t.maxAge != null) {
    checks.push({ key: "age", arg: `${t.minAge != null ? Math.round(t.minAge) : 0}–${t.maxAge != null ? Math.round(t.maxAge) : "+"}`,
      st: age == null ? "u" : (t.minAge == null || age >= t.minAge) && (t.maxAge == null || age <= t.maxAge) ? "y" : "n" });
  }
  if (t.sex !== "ALL") checks.push({ key: "sex", arg: t.sex, st: !P.sex ? "u" : P.sex === t.sex ? "y" : "n" });
  if (/genetic(ally)? (confirm|diagnos|test)|confirmed by genetic|mutation (in|of)|pathogenic variant/i.test(inc))
    checks.push({ key: "dxg", st: !P.dx ? "u" : P.dx === "gen" ? "y" : "n" });
  else if (/diagnos(is|ed) of|confirmed diagnosis/i.test(inc)) checks.push({ key: "dx", st: !P.dx ? "u" : P.dx === "no" ? "n" : "y" });
  if (/gene therapy/i.test(exc)) checks.push({ key: "gt", st: !P.gt ? "u" : P.gt === "no" ? "y" : "n" });
  if (/ambulat|able to walk|walk (at least|\d+)/i.test(inc)) checks.push({ key: "walk", st: !P.walk ? "u" : P.walk === "yes" ? "y" : "n" });
  if (/stable (dose|regimen|treatment)|on a stable/i.test(inc)) checks.push({ key: "stab", st: !P.tr ? "u" : P.tr === "stable" ? "y" : "n" });
  if (/pregnan|breast-?feed|lactat/i.test(exc)) checks.push({ key: "preg", st: !P.preg ? "u" : P.preg === "yes" ? "n" : "y" });
  if (/(completed|participated in|enrolled in) (a |the )?(previous|prior|parent|antecedent) (study|trial)|rollover|open-label extension/i.test(inc))
    checks.push({ key: "prev", st: !P.prev ? "u" : P.prev === "yes" ? "y" : "n" });
  const y = checks.filter((c) => c.st === "y").length, u = checks.filter((c) => c.st === "u").length, n = checks.filter((c) => c.st === "n").length;
  let score = checks.length ? Math.round(((y + u * 0.5) / checks.length) * 100) : 60;
  if (P.max && t.nearestKm != null && t.nearestKm > Number(P.max)) { checks.push({ key: "dist", st: "w", arg: t.nearestKm }); score -= 15; }
  if (n) score = Math.min(score, 25);
  score = Math.max(0, score);
  return { score, level: n ? "low" : score >= 80 ? "good" : score >= 50 ? "maybe" : "low", checks };
}
