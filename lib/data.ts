import "server-only";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { SYMPTOMS, symptomMatches } from "./hpo-map";
import { norm, queryTokens, termScore } from "./text";
import type { Disease, DiseasesFile, Lang, MedicinesFile, MetaFile, PhenotypesFile, SystemKey } from "./types";

const DATA = path.join(process.cwd(), "data");
const load = <T,>(f: string): T => JSON.parse(readFileSync(path.join(DATA, f), "utf8")) as T;

let cache: {
  diseases: DiseasesFile; byCode: Map<number, Disease>; phen: PhenotypesFile; med: MedicinesFile; meta: MetaFile;
  index: { d: Disease; terms: { v: string; lang?: Lang; toks: string[] }[] }[];
  orgs: Curated["orgs"]; people: Curated["people"]; ern: Curated["ern"]; care: Curated["care"];
  centres: ErnCentre[];
} | null = null;

export interface ErnCentre { network: string; name: string; country: string; ap?: boolean; lat?: number; lon?: number }

export interface Curated {
  orgs: { checked: string; umbrella: { name: string; country: string; url: string }[]; items: { id: string; name: string; country: string; url: string; email: string | null; orpha: number[] }[] };
  people: { items: { orpha: number; name: string; years: string; bio: Record<Lang, string>; wiki: string; social: { name: string; url: string }[] }[] };
  ern: { directory: string; networks: string[]; diseaseNetworks: Record<string, string[]> };
  care: { role: Record<string, Record<Lang, string[]>>; self: Record<Lang, string[]>; sym: Record<string, Record<Lang, string>> };
}

function db() {
  if (cache) return cache;
  const diseases = load<DiseasesFile>("diseases.json");
  const byCode = new Map(diseases.items.map((d) => [d.o, d]));
  const index = diseases.items.map((d) => {
    const terms: { v: string; lang?: Lang; toks: string[] }[] = [];
    for (const [l, v] of Object.entries(d.n)) terms.push({ v, lang: l as Lang, toks: norm(v).split(" ") });
    for (const [l, list] of Object.entries(d.s || {})) for (const v of list || []) terms.push({ v, lang: l as Lang, toks: norm(v).split(" ") });
    return { d, terms };
  });
  cache = {
    diseases, byCode, index,
    phen: load<PhenotypesFile>("phenotypes.json"),
    med: load<MedicinesFile>("medicines.json"),
    meta: load<MetaFile>("meta.json"),
    orgs: load("curated/organisations.json"),
    people: load("curated/people.json"),
    ern: load("curated/ern.json"),
    care: load("curated/care.json"),
    centres: existsSync(path.join(DATA, "ern-centres.json")) ? load<{ items: ErnCentre[] }>("ern-centres.json").items : [],
  };
  return cache;
}

export const getMeta = () => db().meta;
export const getCare = () => db().care;
export const getDisease = (o: number) => db().byCode.get(o) || null;

export interface Hit { o: number; name: string; via?: string; kind?: "symptom"; group?: string }

/** Forgiving search over names and synonyms in every language; ORPHAcode lookup; falls back to symptoms. */
export function search(raw: string, lang: Lang, limit = 8): Hit[] {
  const { index, byCode } = db();
  const v = norm(raw);
  if (!v) return [];
  const code = v.replace(/^orpha\s*/, "");
  if (/^\d+$/.test(code)) {
    return index.filter((x) => String(x.d.o).startsWith(code)).slice(0, limit).map((x) => ({ o: x.d.o, name: x.d.n[lang] || x.d.n.en, group: x.d.g }));
  }
  const qt = queryTokens(raw);
  const scored: { d: Disease; s: number; via: string }[] = [];
  for (const { d, terms } of index) {
    let best = 0, via = "";
    for (const t of terms) {
      const s = termScore(qt, t.toks) + (t.lang === lang ? 0.05 : 0);
      if (s > 0.05 && s > best) { best = s; via = t.v; }
    }
    // prefer real disorders over groups, and names that start with the query
    if (best) scored.push({ d, s: best + (d.g && /group/i.test(d.g) ? -0.3 : 0) + (norm(via).startsWith(qt[0]) ? 0.2 : 0), via });
  }
  scored.sort((a, b) => b.s - a.s || a.via.length - b.via.length);
  const hits: Hit[] = scored.slice(0, limit).map(({ d, via }) => {
    const name = d.n[lang] || d.n.en;
    return { o: d.o, name, via: norm(via) === norm(name) ? undefined : via, group: d.g };
  });
  if (hits.length < limit) {
    const keys = symptomKeysFor(qt);
    for (const r of exploreDiseases({ q: raw }).slice(0, limit - hits.length)) {
      if (!hits.some((h) => h.o === r.o)) {
        const d = byCode.get(r.o)!;
        hits.push({ o: r.o, name: d.n[lang] || d.n.en, via: keys.length ? SYMPTOMS[keys[0]].label[lang] : r.why[0], kind: "symptom", group: d.g });
      }
    }
  }
  return hits;
}

/** Everyday symptom chips whose label (in any language) matches the query tokens. */
function symptomKeysFor(qt: string[]): string[] {
  if (!qt.length) return [];
  return Object.entries(SYMPTOMS)
    .filter(([, s]) => Object.values(s.label).some((l) => termScore(qt, norm(l).split(" ")) > 0))
    .map(([k]) => k);
}

/** Find diseases by body system, symptom chips and/or free-text phenotype (English HPO terms). */
export function exploreDiseases(opts: { sys?: SystemKey | null; sym?: string[]; q?: string }, limit = 60): { o: number; score: number; why: string[] }[] {
  const { diseases, phen } = db();
  const sym = (opts.sym || []).filter((k) => SYMPTOMS[k]);
  const qt = opts.q ? queryTokens(opts.q) : [];
  const qKeys = symptomKeysFor(qt);
  const out: { o: number; score: number; why: string[] }[] = [];
  for (const d of diseases.items) {
    if (opts.sys && !(d.sys || []).includes(opts.sys)) continue;
    const ph = phen.byOrpha[d.o] || [];
    let score = 0;
    const why: string[] = [];
    let ok = true;
    for (const k of sym) {
      const hit = ph.find(([id]) => symptomMatches(k, id, phen.hpo[id] || ""));
      if (!hit) { ok = false; break; }
      score += 5 - Math.min(hit[1] || 4, 4);
      why.push(phen.hpo[hit[0]]);
    }
    if (!ok) continue;
    if (qt.length) {
      let best = 0, term = "";
      for (const [id, f] of ph) {
        const t = phen.hpo[id] || "";
        let s = termScore(qt, norm(t).split(" "));
        if (!s && qKeys.some((k) => symptomMatches(k, id, t))) s = 2;
        if (s && s + (5 - Math.min(f || 4, 4)) / 10 > best) { best = s + (5 - Math.min(f || 4, 4)) / 10; term = t; }
      }
      if (!best) continue;
      score += best;
      why.push(term);
    }
    if (!sym.length && !qt.length && !opts.sys) continue;
    out.push({ o: d.o, score, why });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** ERN networks that cover each body system, used to suggest a network when none is curated. */
const SYS_ERN: Record<SystemKey, string> = {
  mus: "EURO-NMD", ner: "ERN-RND", blo: "EuroBloodNet", met: "MetabERN", lun: "ERN-LUNG", bon: "ERN BOND",
  hea: "ERN GUARD-HEART", dig: "ERN RARE-LIVER", kid: "ERKNet", dev: "ERN ITHACA", imm: "ERN RITA", ski: "ERN-Skin",
};

/** Everything the disease page needs, small enough to send to the client. */
export function diseaseBundle(o: number) {
  const x = db();
  const d = x.byCode.get(o);
  if (!d) return null;
  const ph = (x.phen.byOrpha[o] || []).slice(0, 40).map(([id, f]) => ({ id, term: x.phen.hpo[id] || id, f }));
  const symptomKeys = Object.keys(SYMPTOMS).filter((k) => ph.some((p) => (p.f === 1 || p.f === 2) && symptomMatches(k, p.id, p.term)));
  const networks: string[] = x.ern.diseaseNetworks[o] || [];
  const suggested: string[] = networks.length ? [] : [...new Set([...(symptomKeys.includes("seiz") ? ["ERN EpiCARE"] : []), ...(d.sys || []).map((k) => SYS_ERN[k])])].slice(0, 3);
  return {
    disease: d,
    phenotypes: ph,
    symptomKeys,
    medicines: x.med.byOrpha[o] || { med: [], des: [] },
    orgs: x.orgs.items.filter((g) => g.orpha.includes(o)),
    umbrella: x.orgs.umbrella,
    people: x.people.items.filter((p) => p.orpha === o),
    networks,
    suggestedNetworks: suggested,
    centres: x.centres.filter((c) => networks.includes(c.network) || suggested.includes(c.network)),
    ernDirectory: x.ern.directory,
    care: x.care,
    meta: { generated: x.meta.generated, fixtures: x.meta.fixtures },
  };
}
export type DiseaseBundle = NonNullable<ReturnType<typeof diseaseBundle>>;

export function namesFor(codes: number[], lang: Lang) {
  const { byCode } = db();
  return codes.map((o) => { const d = byCode.get(o); return d ? { o, name: d.n[lang] || d.n.en, sys: d.sys || [] } : null; }).filter(Boolean) as { o: number; name: string; sys: SystemKey[] }[];
}
