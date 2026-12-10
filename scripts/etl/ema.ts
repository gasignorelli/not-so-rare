// EMA JSON data files (updated twice a day by EMA):
//  - medicines-output-medicines_json-report_en.json   (centrally authorised medicines)
//  - medicines-output-orphan_designations-json-report_en.json
// Each record is matched to ORPHAcodes by disease names/synonyms found in its indication text.
import { norm } from "../../lib/text";
import type { Designation, Disease, Medicine, MedicinesFile } from "../../lib/types";

type Rec = Record<string, unknown>;

/** The files wrap the records with metadata; take the largest array of objects found. */
export function records(json: unknown): Rec[] {
  if (Array.isArray(json)) return json as Rec[];
  let best: Rec[] = [];
  if (json && typeof json === "object") {
    for (const v of Object.values(json as Rec)) {
      const r = records(v);
      if (r.length > best.length) best = r;
    }
  }
  return best;
}

const s = (v: unknown) => (v == null ? "" : Array.isArray(v) ? v.join("; ") : String(v)).trim();
const yes = (v: unknown) => /^(yes|true|y|1)$/i.test(s(v));
const keyLike = (r: Rec, re: RegExp) => Object.keys(r).filter((k) => re.test(k));
/** "28/02/2020" or "2020-02-28" -> "2020-02-28", for sorting */
const dkey = (d?: string) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(d || ""); return m ? `${m[3]}-${m[2]}-${m[1]}` : d || ""; };
const LEAD = /^(the )?(treatment|prevention|diagnosis|treatment and prevention|prevention and treatment|management) of /;

interface Entry { o: number; group: boolean; tokens: number }

/** Index of normalised disease names -> ORPHAcodes, used to find diseases inside free text. */
export class NameIndex {
  private map = new Map<string, Entry[]>();
  maxLen = 1;
  constructor(diseases: Disease[]) {
    for (const d of diseases) {
      const group = !!(d.g && /group/i.test(d.g));
      for (const raw of [d.n.en, ...(d.s?.en || [])]) {
        const n = norm(raw);
        const toks = n.split(" ");
        // skip short abbreviations and one-word names shorter than 6 letters (too ambiguous)
        if (!n || (toks.length === 1 && n.length < 6) || /^[A-Z0-9-]{2,6}$/.test(raw.trim())) continue;
        const list = this.map.get(n) || [];
        if (!list.some((e) => e.o === d.o)) list.push({ o: d.o, group, tokens: toks.length });
        this.map.set(n, list);
        this.maxLen = Math.max(this.maxLen, toks.length);
      }
    }
  }
  /**
   * exact: the cleaned text is a disease name, or the name appears near the start of the indication.
   * partial: a disease name appears later in the text. Groups of disorders only match exactly or with 3+ words.
   */
  find(text: string): { o: number; match: "exact" | "partial" }[] {
    const n = norm(text).replace(LEAD, "");
    const found = new Map<number, "exact" | "partial">();
    for (const e of this.map.get(n) || []) found.set(e.o, "exact");
    const toks = n.split(" ");
    for (let i = 0; i < toks.length; i++) {
      for (let len = Math.min(this.maxLen, toks.length - i); len >= 1; len--) {
        const g = toks.slice(i, i + len).join(" ");
        for (const e of this.map.get(g) || []) {
          if (found.get(e.o) === "exact") continue;
          const m = i <= 12 ? "exact" : "partial";
          if (e.group && e.tokens < 3 && m !== "exact") continue;
          if (!found.has(e.o) || m === "exact") found.set(e.o, m);
        }
      }
    }
    return [...found].map(([o, match]) => ({ o, match }));
  }
}

export function buildMedicines(medJson: unknown, desJson: unknown, diseases: Disease[]): MedicinesFile {
  const idx = new NameIndex(diseases);
  const byOrpha: MedicinesFile["byOrpha"] = {};
  const slot = (o: number) => (byOrpha[o] ||= { med: [], des: [] });
  let matchedMedicines = 0, matchedDesignations = 0;

  const meds = records(medJson).filter((r) => !r.category || /human/i.test(s(r.category)));
  const des = records(desJson);
  if (meds[0]) console.log("  EMA medicine keys:", Object.keys(meds[0]).join(", "));
  if (des[0]) console.log("  EMA designation keys:", Object.keys(des[0]).join(", "));
  // a medicine is an orphan medicine if an orphan designation points to its EMA product number
  const pnum = (x: string) => { const m = /(\d{3,})\s*$/.exec(x.trim()); return m ? String(Number(m[1])) : ""; };
  const orphanProducts = new Set(des.flatMap((r) => s(r.related_ema_product_number).split(/[;,]+/)).map(pnum).filter(Boolean));

  for (const r of meds) {
    // MeSH terms come inverted ("Muscular Atrophy, Spinal"): add the natural order too
    const mesh = s(r.therapeutic_area_mesh).split(/\s*;\s*/).filter(Boolean).map((m) => (m.includes(", ") ? m.split(", ").reverse().join(" ") : m));
    const text = [s(r.therapeutic_indication), s(r.condition_indication), ...mesh].filter(Boolean).join(" . ");
    const hits = idx.find(text);
    if (!hits.length) continue;
    matchedMedicines++;
    const orphanKey = keyLike(r, /orphan/i)[0];
    const condKey = keyLike(r, /conditional/i)[0];
    const ema = s(r.ema_product_number);
    const m: Omit<Medicine, "match"> = {
      name: s(r.name_of_medicine || r.medicine_name || r.name),
      inn: s(r.international_non_proprietary_name_common_name || r.active_substance) || undefined,
      status: s(r.medicine_status) || undefined,
      orphan: (orphanKey ? yes(r[orphanKey]) : false) || (!!ema && orphanProducts.has(pnum(ema))) || undefined,
      conditional: condKey ? yes(r[condKey]) || undefined : undefined,
      decision: s(r.european_commission_decision_date) || undefined,
      url: s(r.medicine_url) || undefined,
      ema: ema || undefined,
    };
    for (const h of hits) slot(h.o).med.push({ ...m, match: h.match });
  }

  for (const r of des) {
    const intended = s(r.intended_use);
    if (!intended) continue;
    const hits = idx.find(intended);
    if (!hits.length) continue;
    matchedDesignations++;
    const d: Omit<Designation, "match"> = {
      medicine: s(r.medicine_name) || undefined,
      substance: s(r.active_substance) || undefined,
      intendedUse: intended,
      status: s(r.status) || undefined,
      date: s(r.date_of_designation_or_refusal) || undefined,
      euNumber: s(r.eu_designation_number) || undefined,
      url: s(r.orphan_designation_url) || undefined,
      relatedProduct: s(r.related_ema_product_number) || undefined,
    };
    for (const h of hits) slot(h.o).des.push({ ...d, match: h.match });
  }

  // Diseases with nothing of their own inherit from a matched disease whose name is contained in theirs
  // (e.g. "Proximal spinal muscular atrophy" ← "Spinal muscular atrophy"). Shown as "related".
  const matched = diseases
    .filter((d) => byOrpha[d.o]?.med.length || byOrpha[d.o]?.des.length)
    .map((d) => ({ d, names: [d.n.en, ...(d.s?.en || [])].map(norm).filter((n) => n.split(" ").length >= 2) }));
  let related = 0;
  for (const d of diseases) {
    if (byOrpha[d.o]) continue;
    const mine = [d.n.en, ...(d.s?.en || [])].map((x) => ` ${norm(x)} `);
    const mineCore = mine.map((x) => x.trim()).filter((x) => x.split(" ").length >= 2);
    const broader = matched.filter((m) => m.d.o !== d.o && m.names.some((n) => mine.some((x) => x.includes(` ${n} `))));
    const narrower = broader.length ? [] : matched.filter((m) => m.d.o !== d.o && m.names.some((n) => mineCore.some((x) => ` ${n} `.includes(` ${x} `))));
    const src = [...broader, ...narrower].slice(0, 2);
    if (!src.length) continue;
    related++;
    for (const m of src) {
      const v = byOrpha[m.d.o];
      const via = m.d.n.en;
      slot(d.o).med.push(...v.med.filter((x) => x.match !== "related").map((x) => ({ ...x, match: "related" as const, via })));
      slot(d.o).des.push(...v.des.filter((x) => x.match !== "related").map((x) => ({ ...x, match: "related" as const, via })));
    }
  }

  const rank = { exact: 0, partial: 1, related: 2 } as const;
  for (const v of Object.values(byOrpha)) {
    v.med.sort((a, b) => rank[a.match] - rank[b.match] || (/authori/i.test(a.status || "") ? 0 : 1) - (/authori/i.test(b.status || "") ? 0 : 1));
    v.des.sort((a, b) => rank[a.match] - rank[b.match] || dkey(b.date).localeCompare(dkey(a.date)));
    v.med = v.med.slice(0, 40);
    v.des = v.des.slice(0, 40);
  }
  console.log(`  related links added to ${related} diseases`);
  const pick = (r?: Rec) => r ? Object.fromEntries(Object.entries(r).filter(([k]) => /orphan|conditional|product|status|type|category/i.test(k)).map(([k, v]) => [k, s(v).slice(0, 80)])) : {};
  return {
    generated: new Date().toISOString(),
    sample: { medicineKeys: meds[0] ? Object.keys(meds[0]) : [], designationKeys: des[0] ? Object.keys(des[0]) : [], medicine: pick(meds.find((r) => /galafold/i.test(s(r.name_of_medicine))) || meds[0]), designation: pick(des[0]), orphanProducts: orphanProducts.size },
    byOrpha,
    stats: { medicines: meds.length, designations: des.length, matchedMedicines, matchedDesignations },
  };
}
