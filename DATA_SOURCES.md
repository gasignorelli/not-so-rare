# Data sources and licences

The code is MIT. The data in `/data` comes from these sources, each under its own terms.
Keep these attributions visible in the app (footer) and in any copy of the data.

| Source | What we use | Licence / terms | Attribution |
|---|---|---|---|
| **Orphadata Science** (Orphanet, INSERM) — https://www.orphadata.com | Nomenclature in EN/ES/PT, synonyms, ICD-10/OMIM mappings (product 1), HPO phenotypes (product 4), genes (product 6) | CC BY 4.0 | "Orphadata: Free access data from Orphanet. © INSERM 1999. Available on https://www.orphadata.com. Data version (XML data version)." |
| **Human Phenotype Ontology** — https://hpo.jax.org | `hp.obo` hierarchy, to group phenotypes by body system | HPO licence (free use with attribution) | "This product uses the Human Phenotype Ontology. Find out more at https://hpo.jax.org." |
| **European Medicines Agency** — JSON data files | Centrally authorised medicines and orphan designations | EMA website reuse policy: reproduction authorised with acknowledgement of the source | "Source: European Medicines Agency (EMA)." |
| **ClinicalTrials.gov API v2** (U.S. NLM) | Recruiting trials, queried live | ClinicalTrials.gov terms of use | "Data from ClinicalTrials.gov." |
| **OpenStreetMap** via Overpass and Nominatim | Nearby hospitals, place search | ODbL; Nominatim usage policy (≤1 request/s, identify the app) | "© OpenStreetMap contributors" |

Curated files in `/data/curated` (associations, people, ERN mapping, caregiver tips) were written and checked by the
project maintainers. Associations and people link to their official pages; people are listed only when they spoke
publicly about their own condition, or are historical figures with a documented diagnosis.

**Disclaimer.** Not So Rare is information and orientation, not medical advice. Automatic links between EMA records
and diseases come from text matching and must be checked against the official record.
