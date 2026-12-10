// Shared data shapes produced by the ETL (scripts/etl) and read by the app.

export type Lang = "pt" | "es" | "en";
export const LANGS: Lang[] = ["pt", "es", "en"];

/** Body-system keys, mapped to HPO top-level categories in lib/hpo-map.ts */
export type SystemKey =
  | "mus" | "ner" | "blo" | "met" | "lun" | "bon" | "hea" | "dig" | "kid" | "dev" | "imm" | "ski";

export interface Disease {
  /** ORPHAcode */
  o: number;
  /** Preferred name per language (en always present) */
  n: Partial<Record<Lang, string>> & { en: string };
  /** Synonyms per language */
  s?: Partial<Record<Lang, string[]>>;
  /** Orphanet disorder group: "Disorder" | "Group of disorders" | "Subtype of a disorder" */
  g?: string;
  /** ICD-10 codes (exact or broader mappings from Orphanet) */
  icd10?: string[];
  /** OMIM numbers */
  omim?: string[];
  /** Body systems affected (from frequent HPO phenotypes) */
  sys?: SystemKey[];
  /** Associated gene symbols */
  genes?: string[];
}

export interface DiseasesFile {
  generated: string;
  source: string;
  items: Disease[];
}

/** HPO frequency: 1 very frequent, 2 frequent, 3 occasional, 4 very rare, 5 excluded, 0 unknown */
export type Freq = 0 | 1 | 2 | 3 | 4 | 5;

export interface PhenotypesFile {
  generated: string;
  /** HPO id -> English term */
  hpo: Record<string, string>;
  /** ORPHAcode -> [hpoId, freq][] */
  byOrpha: Record<string, [string, Freq][]>;
}

export interface Medicine {
  name: string;
  inn?: string;
  status?: string;
  orphan?: boolean;
  conditional?: boolean;
  decision?: string;
  url?: string;
  /** "exact": the indication is about this disease; "partial": it is mentioned; "related": inherited from a broader/related name */
  match: "exact" | "partial" | "related";
  /** For "related": the disease name the medicine was matched to */
  via?: string;
  ema?: string;
}

export interface Designation {
  medicine?: string;
  substance?: string;
  intendedUse: string;
  status?: string;
  date?: string;
  euNumber?: string;
  url?: string;
  relatedProduct?: string;
  match: "exact" | "partial" | "related";
  via?: string;
}

export interface MedicinesFile {
  generated: string;
  /** field names and a few values seen in the EMA files, to diagnose format changes */
  sample?: Record<string, unknown>;
  byOrpha: Record<string, { med: Medicine[]; des: Designation[] }>;
  stats: { medicines: number; designations: number; matchedMedicines: number; matchedDesignations: number };
}

export interface MetaFile {
  generated: string;
  fixtures: boolean;
  counts: Record<string, number>;
  sources: Record<string, string>;
  ema?: Record<string, unknown>;
}
