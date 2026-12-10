// Builds /data from public sources. Run: `npm run etl` (network) or `npm run etl:sample` (offline fixtures).
//   Orphadata Science (CC BY 4.0): https://www.orphadata.com/
//   Human Phenotype Ontology:      https://hpo.jax.org/
//   EMA JSON data files:           https://www.ema.europa.eu/en/about-us/about-website/download-website-data-json-data-format
import { download, readFixture, writeJson } from "./util";
import { parseObo, parseProduct1, parseProduct4, parseProduct6, systemsFor } from "./orphadata";
import { buildMedicines } from "./ema";
import { ERN_ZIP, fetchErnCentres, geocodeCentres, type ErnCentre } from "./ern";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CACHE_DIR, DATA_DIR } from "./util";
import type { Disease, DiseasesFile, Lang, MetaFile, PhenotypesFile } from "../../lib/types";

const FIX = process.argv.includes("--fixtures");
const LANGS: Lang[] = ["en", "es", "pt"];
const SRC = {
  product1: (l: string) => `https://www.orphadata.com/data/xml/${l}_product1.xml`,
  product4: "https://www.orphadata.com/data/xml/en_product4.xml",
  product6: "https://www.orphadata.com/data/xml/en_product6.xml",
  hpo: "https://purl.obolibrary.org/obo/hp.obo",
  emaMedicines: "https://www.ema.europa.eu/en/documents/report/medicines-output-medicines_json-report_en.json",
  emaDesignations: "https://www.ema.europa.eu/en/documents/report/medicines-output-orphan_designations-json-report_en.json",
};
const FIXTURE: Record<string, string> = {
  hpo: "hp.obo", product4: "en_product4.xml", product6: "en_product6.xml", emaMedicines: "ema-medicines.json", emaDesignations: "ema-designations.json",
};

async function get(key: string, url: string, file: string): Promise<string | null> {
  try {
    console.log(`↓ ${key}`);
    return FIX ? await readFixture(file) : await download(url, file);
  } catch (e) {
    console.warn(`! ${key} unavailable: ${(e as Error).message}`);
    return null;
  }
}

async function main() {
  const t0 = Date.now();
  // 1. Nomenclature (English is required; other languages are optional)
  const en = await get("product1 en", SRC.product1("en"), "en_product1.xml");
  if (!en) throw new Error("English nomenclature is required; keeping the existing /data untouched.");
  const base = parseProduct1(en);
  const byLang: Partial<Record<Lang, ReturnType<typeof parseProduct1>>> = { en: base };
  for (const l of LANGS.filter((x) => x !== "en")) {
    const x = await get(`product1 ${l}`, SRC.product1(l), `${l}_product1.xml`);
    if (x) byLang[l] = parseProduct1(x);
  }

  // 2. Phenotypes, genes and HPO hierarchy (optional)
  const p4 = await get("product4", SRC.product4, FIXTURE.product4);
  const phen = p4 ? parseProduct4(p4) : { hpo: {}, byOrpha: {} };
  const p6 = await get("product6", SRC.product6, FIXTURE.product6);
  const genes = p6 ? parseProduct6(p6) : new Map<number, string[]>();
  const obo = await get("hp.obo", SRC.hpo, FIXTURE.hpo);
  const parents = obo ? parseObo(obo) : new Map<string, string[]>();

  // 3. Merge into diseases
  const items: Disease[] = [];
  for (const [o, e] of base) {
    const d: Disease = { o, n: { en: e.name }, g: e.group };
    const s: Disease["s"] = {};
    for (const l of LANGS) {
      const x = byLang[l]?.get(o);
      if (!x) continue;
      if (l !== "en") d.n[l] = x.name;
      if (x.syns.length) s[l] = x.syns;
    }
    if (Object.keys(s).length) d.s = s;
    if (e.icd10.length) d.icd10 = e.icd10;
    if (e.omim.length) d.omim = e.omim;
    const g = genes.get(o);
    if (g) d.genes = g;
    const ph = phen.byOrpha[o];
    if (ph && parents.size) {
      const sys = systemsFor(ph.filter(([, f]) => f === 1 || f === 2).map(([id]) => id), parents);
      if (sys.length) d.sys = sys;
    }
    items.push(d);
  }
  items.sort((a, b) => a.o - b.o);

  // 4. EMA medicines and orphan designations
  const medRaw = await get("EMA medicines", SRC.emaMedicines, FIXTURE.emaMedicines);
  const desRaw = await get("EMA orphan designations", SRC.emaDesignations, FIXTURE.emaDesignations);
  // curated extra names, used only for linking EMA records
  let aliases: Record<string, string[]> = {};
  try { aliases = JSON.parse(readFileSync(path.join(DATA_DIR, "curated", "aliases.json"), "utf8")).aliases; } catch {}
  const forMatch = items.map((d) => (aliases[d.o] ? { ...d, s: { ...d.s, en: [...(d.s?.en || []), ...aliases[d.o]] } } : d));
  const medicines = buildMedicines(medRaw ? JSON.parse(medRaw) : [], desRaw ? JSON.parse(desRaw) : [], forMatch);

  // 5. ERN member hospitals (European Commission PDFs) + coordinates (cached in data/ern-geo.json)
  if (!FIX) {
    let ern: ErnCentre[] | null = null;
    try {
      console.log("↓ ERN members");
      const res = await fetch(ERN_ZIP, { headers: { "User-Agent": "NotSoRare-ETL/0.1" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const zip = path.join(CACHE_DIR, "ern_memberspernetwork.zip");
      writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
      ern = fetchErnCentres(zip);
    } catch (e) { console.warn(`! ERN download failed: ${(e as Error).message}`); }
    const ernFile = path.join(DATA_DIR, "ern-centres.json"), geoFile = path.join(DATA_DIR, "ern-geo.json");
    if (!ern && existsSync(ernFile)) ern = JSON.parse(readFileSync(ernFile, "utf8")).items;
    if (ern) {
      const cache = existsSync(geoFile) ? JSON.parse(readFileSync(geoFile, "utf8")) : {};
      const added = await geocodeCentres(ern, cache, process.env.OSM_CONTACT_EMAIL || "github");
      writeFileSync(geoFile, JSON.stringify(cache));
      writeFileSync(ernFile, JSON.stringify({ generated: new Date().toISOString(), source: "European Commission — ERN members per network", items: ern }));
      console.log(`✓ ERN: ${ern.length} centres, ${ern.filter((c) => c.lat != null).length} with coordinates (${added} new)`);
    }
  }

  // 6. Write
  const generated = new Date().toISOString();
  const sizes: Record<string, number> = {};
  sizes.diseases = await writeJson("diseases.json", { generated, source: "Orphadata Science (CC BY 4.0)", items } satisfies DiseasesFile);
  sizes.phenotypes = await writeJson("phenotypes.json", { generated, ...phen } satisfies PhenotypesFile);
  sizes.medicines = await writeJson("medicines.json", medicines);
  const meta: MetaFile = {
    generated,
    fixtures: FIX,
    counts: {
      diseases: items.length,
      withSpanish: items.filter((d) => d.n.es).length,
      withPortuguese: items.filter((d) => d.n.pt).length,
      withPhenotypes: Object.keys(phen.byOrpha).length,
      hpoTerms: Object.keys(phen.hpo).length,
      withGenes: genes.size,
      ...medicines.stats,
    },
    sources: { ...SRC, product1: SRC.product1("{lang}") },
    ema: medicines.sample,
  };
  await writeJson("meta.json", meta);
  console.log(`✓ data written in ${((Date.now() - t0) / 1000).toFixed(1)}s`, meta.counts, Object.fromEntries(Object.entries(sizes).map(([k, v]) => [k, `${(v / 1e6).toFixed(2)} MB`])));
}

main().catch((e) => {
  console.error("✗ ETL failed:", e.message);
  process.exit(1);
});
