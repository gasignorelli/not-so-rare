# Not So Rare

**Together, we're not so rare.** Each rare disease affects few people, but together they reach over 300 million
worldwide. Not So Rare brings families, associations, researchers and reference centres together around each disease,
in Portuguese, Spanish and English.

> 🇵🇹/🇧🇷 **Em português:** ver [mais abaixo](#em-português).

## What it does

For any of the ~6,000 diseases in the Orphanet nomenclature, found by name, abbreviation, symptom or ORPHAcode
(forgiving search: accents, typos, any of the three languages):

| Tab | What you get | Source |
|---|---|---|
| **Community** | Patient associations and foundations, well-known people who live or lived with the condition, community suggestions with a *verified / not verified* badge | Curated + Supabase |
| **Caring** | Tips by role (main carer, family, friend), tips tied to the disease's main symptoms, self-care for carers, optional AI tips for a specific concern | Curated + HPO + Claude (optional) |
| **Trials** | Recruiting trials sorted by distance, **Match Me** (age, sex, treatment history… answers stay in the browser), contact sheet with a ready-made message, plain-language eligibility | ClinicalTrials.gov API v2 (live) |
| **Medicines** | EU-authorised medicines and orphan designations linked to the disease, explained in plain words | EMA JSON files |
| **Centres** | The European Reference Network for the disease, a referral message for your doctor, hospitals near you | Curated ERN map + OpenStreetMap |

Plus: explore by body system and symptoms, a saved list with a summary to copy for the family doctor, phone-first layout.

## Architecture

```
Next.js 16 (App Router, TypeScript)
├─ app/                 pages + API routes (search, explore, trials, hospitals, geocode, explain)
├─ components/          UI (home, explorer, disease tabs, moderation)
├─ lib/                 data access, search, Match Me, i18n (PT/ES/EN), HPO body-system map
├─ data/                generated JSON (diseases, phenotypes, medicines, meta) + curated/
├─ scripts/etl/         downloads and normalises Orphadata, HPO and EMA → data/
├─ supabase/migrations/ community suggestions + moderation, with row-level security
└─ .github/workflows/   CI + weekly data refresh
```

- **Static data** (Orphanet, HPO, EMA) is rebuilt every Monday by a GitHub Action and committed to `/data`.
- **Live data** (trials, hospitals, places) is fetched server-side and cached (6 h / 1 day / 1 week).
- **Community data** lives in Supabase. Anyone can read; signed-in people suggest; only admins verify or hide.
  People (public figures) appear only after verification, and require a public source plus the sender's confirmation.

## Getting started

```bash
npm install
npm run etl          # downloads the full data (~2–5 min). Offline? use: npm run etl:sample
npm test             # ETL + trials/Match Me tests
npm run dev          # http://localhost:3000
```

The repository ships with **sample data** (33 diseases) so it runs right after cloning; a banner says so until the
full ETL has run.

### Environment

Copy `.env.example` to `.env.local`:

| Variable | Needed for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Community suggestions and moderation (optional; hidden when missing) |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Plain-language explanations and caregiver tips (optional) |
| `OSM_CONTACT_EMAIL` | Identifies the app to OpenStreetMap services, as their policy asks |

### Supabase

1. Create a free project at <https://supabase.com>.
2. Run `supabase/migrations/0001_community.sql` in the SQL editor.
3. Enable **Email** sign-in (magic link) under Authentication.
4. Make yourself an admin:
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';
   ```
5. Open `/admin` to verify or hide suggestions.

### Deploy

Vercel works out of the box: import the repository, add the environment variables, deploy. The weekly data Action
pushes a commit, which triggers a new deployment.

## Data sources

Orphadata (CC BY 4.0), Human Phenotype Ontology, European Medicines Agency, ClinicalTrials.gov and OpenStreetMap.
See [DATA_SOURCES.md](DATA_SOURCES.md) for licences and the attribution each one requires.

## Known limits and roadmap

- **Match Me**: age, sex and distance come from structured fields; the rest is read from free-text criteria with
  simple patterns and is shown as an estimate. Next: extract criteria with an LLM and have them reviewed.
- **EMA ↔ disease links** come from text matching (marked "≈" when partial). Next: a reviewed mapping table.
- **ERN networks** are curated for the sample diseases only. `data/curated/ern-centres.csv` is ready for an import of
  the ERN directory (network, hospital, city, country, lat, lon, url).
- **CTIS** (EU trials register) is linked but not yet queried; its public API is not documented as stable.
- Associations come from a curated list; next: Orphanet's directory of patient organisations (needs a data agreement).

## Contributing

Issues and pull requests are welcome, especially: verified associations for more diseases, ERN mappings,
translations, and reviews of the caregiver tips by health professionals or patient organisations.

**Not So Rare is not medical advice.** Always talk to your care team before any decision.

## Licence

Code: [MIT](LICENSE). Data: see [DATA_SOURCES.md](DATA_SOURCES.md).

---

## Em português

**Not So Rare** junta famílias, associações, investigadores e centros de referência à volta de cada doença rara, em
português, espanhol e inglês: comunidade e associações, dicas para cuidadores, ensaios clínicos em tempo real com
**Match Me**, medicamentos da EMA e redes europeias de referência.

```bash
npm install
npm run etl        # base completa (Orphadata, HPO, EMA)
npm run dev
```

- O GitHub Action **Update data** atualiza a base todas as segundas-feiras.
- A comunidade (sugestões com selo “verificado / não verificado” e moderação) usa Supabase: ver a secção *Supabase* acima.
- As explicações em linguagem simples usam a API do Claude, se definir `ANTHROPIC_API_KEY`.

Não substitui o aconselhamento médico.
