// Checks the ClinicalTrials.gov v2 mapping and the Match Me heuristics with a study in the API's shape.
import assert from "node:assert/strict";
import { EMPTY_PROFILE, mapStudy, matchTrial } from "../lib/trials";

const study = {
  protocolSection: {
    identificationModule: { nctId: "NCT00000001", briefTitle: "Gene therapy in ambulatory boys with DMD" },
    statusModule: { overallStatus: "RECRUITING" },
    designModule: { phases: ["PHASE3"] },
    eligibilityModule: {
      eligibilityCriteria: "Inclusion Criteria:\n* Diagnosis of DMD confirmed by genetic testing\n* Ambulatory, able to walk 100 m\n* On a stable dose of corticosteroids for 12 weeks\n\nExclusion Criteria:\n* Prior gene therapy\n* Pregnancy",
      minimumAge: "4 Years", maximumAge: "7 Years", sex: "MALE",
    },
    contactsLocationsModule: {
      centralContacts: [{ name: "Study Team", email: "trial@example.org", phone: "+34 900 000 000" }],
      locations: [
        { facility: "Hospital A", city: "Paris", country: "France", geoPoint: { lat: 48.86, lon: 2.35 } },
        { facility: "Hospital B", city: "Barcelona", country: "Spain", geoPoint: { lat: 41.39, lon: 2.17 } },
      ],
    },
  },
};

const t = mapStudy(study, { lat: 41.4, lon: 2.2 });
assert.equal(t.id, "NCT00000001");
assert.equal(t.minAge, 4); assert.equal(t.maxAge, 7); assert.equal(t.sex, "MALE");
assert.equal(t.sites[0].city, "Barcelona", "nearest site first");
assert.ok((t.nearestKm ?? 99) < 10);
assert.equal(t.contacts[0].email, "trial@example.org");

const good = matchTrial(t, { ...EMPTY_PROFILE, age: "6", sex: "MALE", dx: "gen", gt: "no", walk: "yes", tr: "stable", preg: "na" });
assert.equal(good.level, "good"); assert.equal(good.score, 100);
const bad = matchTrial(t, { ...EMPTY_PROFILE, age: "6", gt: "yes" });
assert.equal(bad.level, "low", "prior gene therapy excludes");
const unknown = matchTrial(t, EMPTY_PROFILE);
assert.ok(unknown.checks.every((c) => c.st === "u"));
assert.deepEqual(unknown.checks.map((c) => c.key), ["age", "sex", "dxg", "gt", "walk", "stab", "preg"]);
console.log("✓ trials mapping and Match Me tests passed");
