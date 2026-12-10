// Offline checks of the parsers and the matcher, using the fixtures. Run: npm run test:etl
import assert from "node:assert/strict";
import { readFixture } from "./util";
import { parseObo, parseProduct1, parseProduct4, parseProduct6, systemsFor } from "./orphadata";
import { NameIndex, buildMedicines, records } from "./ema";
import type { Disease } from "../../lib/types";

async function main() {
  const p1 = parseProduct1(await readFixture("en_product1.xml"));
  assert.ok(p1.size >= 30, "product1 parsed");
  const cjd = p1.get(204)!;
  assert.match(cjd.name, /Creutzfeldt-Jakob/);
  assert.ok(cjd.syns.includes("CJD"), "synonyms parsed");
  assert.deepEqual(cjd.icd10, ["A81.0"], "ICD-10 parsed");

  const es = parseProduct1(await readFixture("es_product1.xml"));
  assert.match(es.get(324)!.name, /Enfermedad de Fabry/);

  const p4 = parseProduct4(await readFixture("en_product4.xml"));
  assert.ok(p4.byOrpha["33069"].some(([id]) => id === "HP:0001250"), "Dravet has seizures");
  assert.equal(p4.byOrpha["33069"][0][1], 1, "frequency parsed");

  const p6 = parseProduct6(await readFixture("en_product6.xml"));
  assert.deepEqual(p6.get(586), ["CFTR"]);

  const parents = parseObo(await readFixture("hp.obo"));
  assert.deepEqual(systemsFor(["HP:0001250"], parents), ["ner"]);

  assert.equal(records({ meta: {}, data: [{ a: 1 }, { a: 2 }] }).length, 2, "records() unwraps EMA files");

  const diseases: Disease[] = [...p1].map(([o, e]) => ({ o, n: { en: e.name }, s: { en: e.syns }, g: e.group }));
  const idx = new NameIndex(diseases);
  assert.deepEqual(idx.find("Treatment of Fabry disease"), [{ o: 324, match: "exact" }]);
  assert.ok(idx.find("For long-term enzyme replacement in patients with a confirmed diagnosis of Fabry disease (alpha-galactosidase A deficiency).").some((h) => h.o === 324));
  assert.ok(idx.find("This medicine is used in adults who have already been treated with several other medicines for different conditions including Fabry disease").some((h) => h.o === 324 && h.match === "partial"), "late mention is partial");
  assert.equal(idx.find("Treatment of hypertension").length, 0, "no false match");

  const med = buildMedicines(JSON.parse(await readFixture("ema-medicines.json")), JSON.parse(await readFixture("ema-designations.json")), diseases);
  assert.ok(med.byOrpha["70"].med.some((m) => m.name === "Spinraza"), "SMA medicines matched");
  assert.equal(med.byOrpha["98896"].med[0].conditional, true, "conditional flag read");
  // related: a broader name with medicines is inherited by a more specific disease name
  const rel = buildMedicines(
    { data: [{ category: "Human", name_of_medicine: "Medix", therapeutic_indication: "Treatment of spinal muscular atrophy", ema_product_number: "EMEA/H/C/000001" }] },
    { data: [{ intended_use: "Treatment of Rett syndrome", related_ema_product_number: "EMA/H/C/000001" }] },
    [{ o: 1, n: { en: "Spinal muscular atrophy" }, g: "Disorder" }, { o: 2, n: { en: "Proximal spinal muscular atrophy" }, g: "Disorder" }, { o: 3, n: { en: "Rett syndrome" }, g: "Disorder" }],
  );
  assert.equal(rel.byOrpha["2"].med[0].match, "related");
  assert.equal(rel.byOrpha["2"].med[0].via, "Spinal muscular atrophy");
  assert.equal(rel.byOrpha["1"].med[0].orphan, true, "orphan flag from designation product number (any format)");
  const grp = buildMedicines(
    { data: [{ category: "Human", name_of_medicine: "Spinx", therapeutic_indication: "Treatment of 5q spinal muscular atrophy." }] }, { data: [] },
    [{ o: 10, n: { en: "Spinal muscular atrophy" }, g: "Group of disorders" }, { o: 70, n: { en: "Proximal spinal muscular atrophy" }, g: "Disorder" }, { o: 71, n: { en: "Muscular atrophy" }, g: "Group of disorders" }],
  );
  assert.equal(grp.byOrpha["10"].med[0].match, "exact", "group matched near the start");
  assert.equal(grp.byOrpha["70"].med[0].via, "Spinal muscular atrophy", "specific disease inherits from the group");
  const mesh = buildMedicines({ data: [{ category: "Human", name_of_medicine: "Meshy", therapeutic_indication: "Indicated in adults.", therapeutic_area_mesh: "Muscular Atrophy, Spinal" }] }, { data: [] },
    [{ o: 70, n: { en: "Proximal spinal muscular atrophy" }, s: { en: ["spinal muscular atrophy"] }, g: "Disorder" }]);
  assert.ok(mesh.byOrpha["70"]?.med.length, "inverted MeSH term matched");
  console.log("✓ ETL tests passed", med.stats);
}
main().catch((e) => { console.error("✗", e.message); process.exit(1); });
