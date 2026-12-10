// Builds small sample files in the same formats as Orphadata, HPO and EMA, from fixtures/sample-diseases.json.
// Used to test the ETL offline and to give a fresh clone working demo data. The real data comes from `npm run etl`.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SYMPTOMS } from "../../lib/hpo-map";

const dir = path.join(__dirname, "fixtures");
type S = { o: number; n: Record<"pt" | "es" | "en", string>; s: string[]; icd10: string[]; sm: string[]; dr: [string, string, string][] | null };
const sample: S[] = JSON.parse(readFileSync(path.join(dir, "sample-diseases.json"), "utf8"));

const GENES: Record<number, string[]> = {
  98896: ["DMD"], 70: ["SMN1"], 324: ["GLA"], 365: ["GAA"], 355: ["GBA1"], 586: ["CFTR"], 716: ["PAH"], 399: ["HTT"], 204: ["PRNP"],
  273: ["DMPK"], 95: ["FXN"], 778: ["MECP2"], 72: ["UBE3A"], 908: ["FMR1"], 33069: ["SCN1A"], 805: ["TSC1", "TSC2"], 636: ["NF1"],
  98878: ["F8"], 98879: ["F9"], 232: ["HBB"], 848: ["HBB"], 558: ["FBN1"], 905: ["ATP7B"], 666: ["COL1A1", "COL1A2"], 15: ["FGFR3"],
  213: ["CTNS"], 579: ["IDUA"],
};
// which body-system branch each sample symptom term hangs from (for the mini hp.obo)
const SYM_SYS: Record<string, string> = {
  weak: "HP:0003011", walk: "HP:0000707", breath: "HP:0002086", swal: "HP:0025031", seiz: "HP:0000707", devd: "HP:0012759",
  bleed: "HP:0001871", tired: "HP:0001871", frac: "HP:0000924", short: "HP:0000924", tall: "HP:0000924", pain: "HP:0000707",
  mem: "HP:0000707", invol: "HP:0000707", bal: "HP:0000707", eat: "HP:0001939", heart: "HP:0001626", kidn: "HP:0000119",
  livr: "HP:0025031", skin: "HP:0001574", ulc: "HP:0001574",
};
const TERM: Record<string, string> = {
  weak: "Muscle weakness", walk: "Frequent falls", breath: "Dyspnea", swal: "Dysphagia", seiz: "Seizure", devd: "Global developmental delay",
  bleed: "Abnormal bleeding", tired: "Fatigue", frac: "Recurrent fractures", short: "Short stature", tall: "Tall stature", pain: "Pain",
  mem: "Memory impairment", invol: "Chorea", bal: "Ataxia", eat: "Polyphagia", heart: "Cardiomyopathy", kidn: "Abnormality of the kidney",
  livr: "Hepatomegaly", skin: "Cafe-au-lait spot", ulc: "Oral ulcer",
};
const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

for (const lang of ["en", "es", "pt"] as const) {
  const body = sample.map((d) => {
    const syn = d.s;
    const refs = d.icd10.map((c, i) => `<ExternalReference id="${d.o}${i}"><Source>ICD-10</Source><Reference>${c}</Reference></ExternalReference>`).join("");
    return `<Disorder id="${d.o}"><OrphaCode>${d.o}</OrphaCode><Name lang="${lang}">${esc(d.n[lang])}</Name><SynonymList count="${syn.length}">${syn.map((x) => `<Synonym lang="${lang}">${esc(x)}</Synonym>`).join("")}</SynonymList><DisorderGroup id="36547"><Name lang="${lang}">Disorder</Name></DisorderGroup><ExternalReferenceList count="${d.icd10.length}">${refs}</ExternalReferenceList></Disorder>`;
  });
  writeFileSync(path.join(dir, `${lang}_product1.xml`), `<?xml version="1.0" encoding="UTF-8"?><JDBOR date="sample" version="fixture"><DisorderList count="${sample.length}">${body.join("")}</DisorderList></JDBOR>`);
}

const p4 = sample.map((d) => `<HPODisorderSetStatus id="${d.o}"><Disorder id="${d.o}"><OrphaCode>${d.o}</OrphaCode><Name lang="en">${esc(d.n.en)}</Name><HPODisorderAssociationList count="${d.sm.length}">${d.sm
  .map((k, i) => `<HPODisorderAssociation id="${d.o}${i}"><HPO id="${i}"><HPOId>${SYMPTOMS[k].hpo[0]}</HPOId><HPOTerm>${TERM[k]}</HPOTerm></HPO><HPOFrequency id="1"><Name lang="en">${i < 2 ? "Very frequent (99-80%)" : "Frequent (79-30%)"}</Name></HPOFrequency></HPODisorderAssociation>`)
  .join("")}</HPODisorderAssociationList></Disorder></HPODisorderSetStatus>`);
writeFileSync(path.join(dir, "en_product4.xml"), `<?xml version="1.0" encoding="UTF-8"?><JDBOR><HPODisorderSetStatusList count="${sample.length}">${p4.join("")}</HPODisorderSetStatusList></JDBOR>`);

const p6 = sample.filter((d) => GENES[d.o]).map((d) => `<Disorder id="${d.o}"><OrphaCode>${d.o}</OrphaCode><Name lang="en">${esc(d.n.en)}</Name><DisorderGeneAssociationList count="${GENES[d.o].length}">${GENES[d.o]
  .map((g) => `<DisorderGeneAssociation><Gene id="1"><Name lang="en">${g}</Name><Symbol>${g}</Symbol></Gene></DisorderGeneAssociation>`).join("")}</DisorderGeneAssociationList></Disorder>`);
writeFileSync(path.join(dir, "en_product6.xml"), `<?xml version="1.0" encoding="UTF-8"?><JDBOR><DisorderList count="${p6.length}">${p6.join("")}</DisorderList></JDBOR>`);

const terms = new Set<string>();
let obo = "format-version: 1.2\nontology: hp\n";
for (const top of new Set(Object.values(SYM_SYS))) obo += `\n[Term]\nid: ${top}\nname: top\nis_a: HP:0000118 ! Phenotypic abnormality\n`;
for (const [k, s] of Object.entries(SYMPTOMS)) {
  const id = s.hpo[0];
  if (terms.has(id)) continue;
  terms.add(id);
  obo += `\n[Term]\nid: ${id}\nname: ${TERM[k]}\nis_a: ${SYM_SYS[k]} ! parent\n`;
}
writeFileSync(path.join(dir, "hp.obo"), obo);

const slug = (x: string) => x.toLowerCase().split(/\s*\+\s*/)[0].replace(/[^a-z0-9]+/g, "-");
const meds = sample.flatMap((d) => (d.dr || []).map(([name, inn, st]) => ({
  category: "Human", name_of_medicine: name, international_non_proprietary_name_common_name: inn, medicine_status: "Authorised",
  orphan_medicine: "Yes", conditional_approval: st === "c" ? "Yes" : "No", therapeutic_indication: `Treatment of patients with ${d.n.en}.`,
  medicine_url: `https://www.ema.europa.eu/en/medicines/human/EPAR/${slug(name)}`,
})));
writeFileSync(path.join(dir, "ema-medicines.json"), JSON.stringify({ meta: { note: "fixture" }, data: meds }));
const des = sample.slice(0, 6).map((d, i) => ({
  medicine_name: "", active_substance: `Sample substance ${i + 1}`, intended_use: `Treatment of ${d.n.en}`, status: "Positive",
  date_of_designation_or_refusal: "2025-01-01", eu_designation_number: `EU/3/25/000${i}`, orphan_designation_url: "https://www.ema.europa.eu/en/human-regulatory-overview/orphan-designation-overview",
}));
writeFileSync(path.join(dir, "ema-designations.json"), JSON.stringify({ meta: { note: "fixture" }, data: des }));
console.log(`fixtures: ${sample.length} diseases, ${meds.length} medicines, ${des.length} designations`);
