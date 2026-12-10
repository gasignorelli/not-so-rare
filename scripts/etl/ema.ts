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
const yes = (v: unknown) => /^(yes|true|y)$/i.test(s(v));
const keyLike = (r: Rec, re: RegExp) => Object.keys(r).filter((k) => re.test(k));

/** Index of normalised disease names -> ORPHAcodes, used to find diseases inside free text. */
export class NameIndex {
  private map = new Map<string, Set<number>>();
  maxLen = 1;
  constructor(diseases: Disease[]) {
    for (const d of diseases) {
      if (d.g && /group/i.test(d.g)) continue; // groups are too broad for automatic matching
      const names = [d.n.en, ...(d.s?.en || [])];
      for (const raw of names) {
        const n = norm(raw);
        const toks = n.split(" ");
        // skip short abbreviations and one-word names shorter than 6 letters (too ambiguous)
        if (!n || (toks.length === 1 && n.length < 6) || /^[A-Z0-9-]{2,6}$/.test(raw.trim())) continue;
        if (!this.map.has(n)) this.map.set(n, new Set());
        this.map.get(n)!.add(d.o);
        this.maxLen = Math.max(this.maxLen, toks.length);
      }
    }
  }
  /** Exact: the whole (cleaned) text is a disease name. Partial: a disease name appears inside it. */
  find(text: string): { o: number; match: "exact" | "partial" }[] {
    const n = norm(text).replace(/^(treatment|prevention|diagnosis|treatment and prevention) of /, "");
    const found = new Map<number, "exact" | "partial">();
    for (const o of this.map.get(n) || []) found.set(o, "exact");
    const toks = n.split(" ");
    for (let i = 0; i < toks.length; i++) {
      for (let len = Math.min(this.maxLen, toks.length - i); len >= 1; len--) {
        const g = toks.slice(i, i + len).join(" ");
        for (const o of this.map.get(g) || []) if (!found.has(o)) found.set(o, "partial");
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
  for (const r of meds) {
    const text = [s(r.therapeutic_indication), s(r.therapeutic_area_mesh), s(r.condition_indication)].join(" . ");
    const hits = idx.find(text);
    if (!hits.length) continue;
    matchedMedicines++;
    const orphanKey = keyLike(r, /orphan/i)[0];
    const condKey = keyLike(r, /conditional/i)[0];
    const m: Omit<Medicine, "match"> = {
      name: s(r.name_of_medicine || r.medicine_name || r.name),
      inn: s(r.international_non_proprietary_name_common_name || r.active_substance) || undefined,
      status: s(r.medicine_status) || undefined,
      orphan: orphanKey ? yes(r[orphanKey]) : undefined,
      conditional: condKey ? yes(r[condKey]) : undefined,
      decision: s(r.european_commission_decision_date) || undefined,
      url: s(r.medicine_url) || undefined,
    };
    for (const h of hits) slot(h.o).med.push({ ...m, match: h.match });
  }

  const des = records(desJson);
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

  // exact matches first; authorised before others
  for (const v of Object.values(byOrpha)) {
    v.med.sort((a, b) => (a.match === b.match ? 0 : a.match === "exact" ? -1 : 1) || (/authori/i.test(a.status || "") ? -1 : 1));
    v.des.sort((a, b) => (a.match === b.match ? 0 : a.match === "exact" ? -1 : 1) || (b.date || "").localeCompare(a.date || ""));
  }
  return {
    generated: new Date().toISOString(),
    byOrpha,
    stats: { medicines: meds.length, designations: des.length, matchedMedicines, matchedDesignations },
  };
}
