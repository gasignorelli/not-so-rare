// Parsers for Orphadata Science XML products (CC BY 4.0) and the HPO ontology.
// product1: nomenclature + synonyms + cross-references (one file per language)
// product4: HPO phenotypes with frequency
// product6: genes
import { XMLParser } from "fast-xml-parser";
import { arr, findAll, txt } from "./util";
import { SYSTEM_HPO } from "../../lib/hpo-map";
import type { Freq, SystemKey } from "../../lib/types";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: false,
  trimValues: true,
  isArray: (name) =>
    ["Disorder", "Synonym", "ExternalReference", "HPODisorderAssociation", "DisorderGeneAssociation", "HPODisorderSetStatus"].includes(name),
});

export interface P1Entry { name: string; syns: string[]; group?: string; icd10: string[]; omim: string[] }

export function parseProduct1(xml: string): Map<number, P1Entry> {
  const doc = parser.parse(xml);
  const out = new Map<number, P1Entry>();
  for (const d of findAll(doc, "OrphaCode")) {
    const o = Number(txt(d.OrphaCode));
    if (!o || !d.Name) continue;
    const syns = arr((d.SynonymList as Record<string, unknown> | undefined)?.Synonym).map(txt).filter(Boolean);
    const refs = arr((d.ExternalReferenceList as Record<string, unknown> | undefined)?.ExternalReference) as Record<string, unknown>[];
    const icd10 = refs.filter((r) => /^ICD-?10$/i.test(txt(r.Source))).map((r) => txt(r.Reference)).filter(Boolean);
    const omim = refs.filter((r) => /^OMIM$/i.test(txt(r.Source))).map((r) => txt(r.Reference)).filter(Boolean);
    const group = txt((d.DisorderGroup as Record<string, unknown> | undefined)?.Name) || undefined;
    out.set(o, { name: txt(d.Name), syns, group, icd10: [...new Set(icd10)], omim: [...new Set(omim)] });
  }
  return out;
}

function freqCode(label: string): Freq {
  const l = label.toLowerCase();
  if (l.startsWith("obligate") || l.startsWith("very frequent")) return 1;
  if (l.startsWith("frequent")) return 2;
  if (l.startsWith("occasional")) return 3;
  if (l.startsWith("very rare")) return 4;
  if (l.startsWith("excluded")) return 5;
  return 0;
}

export function parseProduct4(xml: string): { hpo: Record<string, string>; byOrpha: Record<string, [string, Freq][]> } {
  const doc = parser.parse(xml);
  const hpo: Record<string, string> = {};
  const byOrpha: Record<string, [string, Freq][]> = {};
  for (const d of findAll(doc, "HPODisorderAssociationList")) {
    const o = Number(txt(d.OrphaCode));
    if (!o) continue;
    const list: [string, Freq][] = [];
    for (const a of arr((d.HPODisorderAssociationList as Record<string, unknown>).HPODisorderAssociation) as Record<string, unknown>[]) {
      const h = a.HPO as Record<string, unknown> | undefined;
      const id = txt(h?.HPOId);
      if (!id) continue;
      hpo[id] = txt(h?.HPOTerm);
      list.push([id, freqCode(txt((a.HPOFrequency as Record<string, unknown> | undefined)?.Name))]);
    }
    if (list.length) byOrpha[o] = list.sort((x, y) => (x[1] || 9) - (y[1] || 9));
  }
  return { hpo, byOrpha };
}

export function parseProduct6(xml: string): Map<number, string[]> {
  const doc = parser.parse(xml);
  const out = new Map<number, string[]>();
  for (const d of findAll(doc, "DisorderGeneAssociationList")) {
    const o = Number(txt(d.OrphaCode));
    if (!o) continue;
    const genes = (arr((d.DisorderGeneAssociationList as Record<string, unknown>).DisorderGeneAssociation) as Record<string, unknown>[])
      .map((a) => txt((a.Gene as Record<string, unknown> | undefined)?.Symbol))
      .filter(Boolean);
    if (genes.length) out.set(o, [...new Set(genes)]);
  }
  return out;
}

/** Parse is_a links from hp.obo: child -> parents */
export function parseObo(text: string): Map<string, string[]> {
  const parents = new Map<string, string[]>();
  for (const block of text.split(/\n\[Term\]\n/)) {
    const id = /^id: (HP:\d{7})/m.exec(block)?.[1];
    if (!id) continue;
    const ps = [...block.matchAll(/^is_a: (HP:\d{7})/gm)].map((m) => m[1]);
    parents.set(id, ps);
  }
  return parents;
}

/** Which body systems a set of HPO ids belongs to, walking up the hierarchy. */
export function systemsFor(ids: string[], parents: Map<string, string[]>): SystemKey[] {
  const top = new Map(Object.entries(SYSTEM_HPO).map(([k, v]) => [v, k as SystemKey]));
  const memo = new Map<string, Set<SystemKey>>();
  const walk = (id: string, seen = new Set<string>()): Set<SystemKey> => {
    if (memo.has(id)) return memo.get(id)!;
    const res = new Set<SystemKey>();
    if (top.has(id)) res.add(top.get(id)!);
    if (!seen.has(id)) {
      seen.add(id);
      for (const p of parents.get(id) || []) for (const s of walk(p, seen)) res.add(s);
    }
    memo.set(id, res);
    return res;
  };
  const all = new Set<SystemKey>();
  for (const id of ids) for (const s of walk(id)) all.add(s);
  return [...all];
}
