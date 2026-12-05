# netabook Data Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the 29 research workers a strict, machine-checked place to put data — schemas, approved-source list, validator, CI, the 28-MP roster and the worker briefs — so research can start before the website exists.

**Architecture:** Data lives as YAML under `data/`. Zod schemas in `schema/` describe every file; a validator (`scripts/validate.ts`) maps each file to its schema by path, enforces the sourced-fact and approved-source rules, and exits non-zero on any error. GitHub Actions runs tests + validator on every pull request. The Astro site is a separate, later plan that imports these same schemas.

**Tech Stack:** Node 22, TypeScript, zod 4, yaml 2, vitest 4, tsx 4.

**Spec:** `docs/superpowers/specs/2026-12-05-netabook-design.md`

**Scope note:** The spec has three parts — data foundation (this plan), research runs (operational, driven by the briefs in Task 6), and the website (next plan, written while research runs).

## Global Constraints

- Every commit authored as `Santosh Kumar <2376909+importerror@users.noreply.github.com>`; no `Co-Authored-By` or Claude lines in commits or PR bodies.
- Licences: code MIT (`LICENSE`), data CC BY 4.0 (`LICENSE-DATA`), copyright "netabook contributors".
- Every displayed fact has `source.url`, `source.name`, `source.tier`, `as_of`, `checked`.
- Every `source.url` host must equal, or be a subdomain of, a domain in `sources/approved.yaml`, and the fact's `tier` must equal that entry's tier.
- Tier 3 sources are allowed only on a promise/commitment `quote`. Tier 3 without `archive_url` is a warning, not an error.
- Promise statuses: `done | partly_done | not_done | unclear`; any status other than `unclear` needs ≥1 evidence item.
- Criminal case status: `pending | convicted` only (exactly as declared in the affidavit).
- Money is integer rupees (`unit: inr`), never strings like "₹4.2 crore".
- No opinion text anywhere in data; no scores or ratings fields exist.
- Unsourced findings go in `gaps.yaml`, never in data.

## Review Focus

1. Look-alike domain (`eci.gov.in.example.com`, `fakeeci.gov.in`) → rejected as unapproved. (Task 2 test)
2. Broken YAML in one file → that file reported by path with the parse error; other files still validated; no crash. (Task 4 test)
3. Misspelled file in an MP folder (`promsies.yaml`) → error "unknown file", not silently skipped. (Task 4 test)
4. Money written as text (`"4.2 crore"`) → schema error at that field path. (Task 3 test)
5. `checked` in the future, or `as_of` later than `checked` → error. (Task 2 test)

---

### Task 1: Repository scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `LICENSE`, `LICENSE-DATA`, `README.md`, `tests/smoke.test.ts`

**Interfaces:**
- Produces: npm scripts `test` (`vitest run`), `validate` (`tsx scripts/validate.ts`).

- [ ] **Step 1:** `npm init -y`; set `"type": "module"`, `"private": true`, `"license": "MIT"`, `"engines": {"node": ">=22"}`; install dev deps `typescript zod yaml vitest tsx @types/node`.
- [ ] **Step 2:** Write `tests/smoke.test.ts`: `expect(1 + 1).toBe(2)`. Run `npm test` → PASS.
- [ ] **Step 3:** `LICENSE` = MIT text; `LICENSE-DATA` = CC BY 4.0 notice pointing to https://creativecommons.org/licenses/by/4.0/ and stating it covers `data/`. `README.md`: one-paragraph purpose, neutrality rule, licences, link to the spec. `.gitignore`: `node_modules`, `dist`, `.astro`.
- [ ] **Step 4:** Commit `chore: scaffold repository, licences`.

### Task 2: Sourced fact and approved sources

**Files:**
- Create: `schema/fact.ts`, `schema/sources.ts`, `sources/approved.yaml`, `tests/fact.test.ts`, `tests/sources.test.ts`

**Interfaces:**
- Produces:
  - `Source` = `{ name: string; url: string(url, http/https); tier: 1|2|3; archive_url?: url; locator?: string }`
  - `fact<T>(value: ZodType<T>)` → schema of `{ value: T; unit?: string; source: Source; as_of: "YYYY"|"YYYY-MM"|"YYYY-MM-DD"; checked: "YYYY-MM-DD"; note?: string }`
  - `notApplicable` = `{ not_applicable: true; reason: string; source: Source }`
  - `derived<T>(value)` = `{ value: T; derived: true; formula: string; inputs: string[] }`
  - `ApprovedSource` = `{ domain: string; tier: 1|2|3; name: string }`; `loadApproved(path: string): ApprovedSource[]`
  - `checkSource(src: Source, approved: ApprovedSource[]): string | null` (null = OK, else message)
  - `checkDates(f: {as_of: string; checked: string}, today: string): string | null`

- [ ] **Step 1: Failing tests** (`tests/fact.test.ts`, `tests/sources.test.ts`):
  - valid fact parses; missing `checked` fails; `as_of: "2024-13-01"` fails.
  - `checkDates({as_of:"2024-04-03",checked:"2026-12-05"},"2026-12-05")` → null; `checked:"2026-12-06"` with today `2026-12-05` → message containing `future`; `as_of:"2026-12-06", checked:"2026-12-05"` → message containing `after checked`. Partial `as_of` (`"2024"`) compares as its first day.
  - `checkSource` with approved `[{domain:"eci.gov.in",tier:1}]`: `https://affidavit.eci.gov.in/x` tier 1 → null; `https://eci.gov.in.example.com/x` → message containing `not approved`; `https://fakeeci.gov.in` → `not approved`; correct host but tier 2 → message containing `tier`.
- [ ] **Step 2:** `npm test` → FAIL (modules missing).
- [ ] **Step 3:** Implement. Host match: `host === d || host.endsWith("." + d)`, lower-cased, using `new URL()`.
- [ ] **Step 4:** Write `sources/approved.yaml` (Tier 1): `eci.gov.in`, `sansad.in`, `loksabha.nic.in`, `mplads.gov.in`, `mplads.mospi.gov.in`, `esakshi.mospi.gov.in`, `disha.gov.in`, `saanjhi.gov.in`, `censusindia.gov.in`, `rchiips.org`, `udiseplus.gov.in`, `pmgsy.nic.in`, `omms.nic.in`, `ejalshakti.gov.in`, `jaljeevanmission.gov.in`, `ncrb.gov.in`, `pib.gov.in`, `indiabudget.gov.in`, `karnataka.gov.in`, `des.karnataka.gov.in`, `ecourts.gov.in`, `main.sci.gov.in`, `karnatakajudiciary.kar.nic.in`, `nic.in`-hosted ministry sites added individually as found. (Tier 2): `myneta.info`, `adrindia.org`, `prsindia.org`. (Tier 3): empty — added only by owner-approved PRs. Each entry has a `name`. Comment at top: "Adding a domain requires the owner's approval in its own PR."
- [ ] **Step 5:** Add a test that loads the real `sources/approved.yaml` and asserts no duplicate domains and tiers ∈ {1,2,3}. `npm test` → PASS.
- [ ] **Step 6:** Commit `feat: sourced-fact schema and approved-source list`.

### Task 3: Section schemas

**Files:**
- Create: `schema/mp.ts`, `schema/place.ts`, `schema/index.ts`, `tests/mp.test.ts`, `tests/place.test.ts`, `tests/fixtures/mp/` (one minimal valid file per section, fictional MP `example-mp`, real-looking approved URLs)

**Interfaces:**
- Consumes: `fact`, `notApplicable`, `derived`, `Source` (Task 2).
- Produces (all `.strict()` — unknown keys are errors). `F<x>` = `fact(x)`; `inr` = integer ≥ 0 with `unit: "inr"`:
  - `Basics`: `mp_id` slug; `name F<string>`; `name_kn? F<string>`; `gender F<"male"|"female"|"other">`; `date_of_birth? F<string>`; `party F<string>`; `constituency {name F<string>, number F<int>, reservation F<"GEN"|"SC"|"ST">}`; `house: "lok_sabha"`; `lok_sabha: int`; `official_profile F<url>`; `earlier_offices F<{office, from, to?}>[]`; `current_roles F<{role, body}>[]`; `contact? {email? F<string>, address? F<string>}`.
  - `Elections`: `elections F<{year:int, house:"lok_sabha"|"assembly"|"council", constituency, party, result:"won"|"lost", votes?:int, vote_pct?:number, margin?:int, position?:int, turnout_pct?:number, electors?:int, nota_votes?:int}>[]`.
  - `Affidavits`: `affidavits {election_year:int, house, constituency, document: Source, education F<{qualification, institution?, year?}>, occupation_self F<string>, occupation_spouse? F<string>, income_sources? F<string>, assets {movable F<inr>, immovable F<inr>, total F<inr>, by_holder? F<{self:int, spouse?:int, dependents?:int}>, breakdown? F<partial record of cash|bank_deposits|investments|vehicles|jewellery|agricultural_land|non_agricultural_land|buildings|other → int>}, liabilities F<inr>, government_dues? F<inr>, itr_income? F<{financial_year, self?:int, spouse?:int}>[], cases {pending_count F<int>, convicted_count F<int>, items F<Case>[]}}[]`; `asset_change? derived<number>[]`.
    `Case` = `{case_number, police_station?, court?, sections {act, section, description}[], charges_framed: boolean|null, cognizance_date?, status:"pending"|"convicted", sentence?, adr_serious?: boolean}`.
  - `Parliament`: `terms {lok_sabha:int, attendance_pct, attendance_state_avg?, attendance_national_avg?, debates_count, questions_count, private_bills_count}` where each count/pct is `F<number> | notApplicable`; plus optional lists `questions F<{date, type:"starred"|"unstarred", ministry, subject, url}>[]`, `debates F<{date, title, type}>[]`, `bills F<{title, introduced, status}>[]`, `committees F<{committee, role, from, to?}>[]`.
  - `Mplads`: `entitlement_per_year F<inr>`; `years F<{year:"YYYY-YY", released:int, sanctioned:int, spent:int, unspent:int}>[]`; `works F<{work_id, description, sector, district, taluk?, village?, recommended_date?, sanctioned_date?, sanctioned_amount:int, spent_amount?:int, status:"completed"|"ongoing"|"sanctioned"|"not_started"|"cancelled"}>[]`; `notes? F<string>[]`.
  - `Duties`: `disha {district, role F<"chair"|"co_chair"|"member">, meetings F<{year:int, held:int, expected:4}>[]}[]`; `sagy {villages F<{village, gram_panchayat?, district, adopted_on?, phase?, recorded_progress?}>[]}`.
  - `Promise` = `{id, quote F<string>, said_on, venue:"speech"|"interview"|"social_post"|"manifesto"|"press_release"|"parliament"|"other", origin:"own"|"party_manifesto", category, target?, deadline?, proposed_status, status?, evidence F<string>[], last_reviewed?}`; statuses as Global Constraints; refinement: `proposed_status`/`status` ≠ `unclear` ⇒ `evidence.length ≥ 1`. `Promises` = `{promises: Promise[]}`.
  - `Ministry`: `tenures F<{ministry, role:"cabinet"|"mos_independent"|"mos", from, to?}>[]`; `commitments Promise[]`.
  - `Gaps`: `gaps {section, item, looked_at: string[], reason}[]` (no fact wrapper).
  - `Constituency` (place.ts): `pc_id, state, number:int, name, reservation, assembly_segments F<{number:int, name, district}[]>, districts F<string[]>`.
  - `District` (place.ts): `district_id, name, state, indicators: partial record of IndicatorId → F<number>`; `INDICATORS` const list of `{id, label, unit}` covering spec §6.11 (population, sex_ratio, sc_pct, st_pct, urban_pct, literacy_total/male/female, stunting_u5, wasting_u5, anaemia_women, anaemia_children, institutional_births, full_immunisation, improved_sanitation, clean_fuel, health_insurance, schools, pupil_teacher_ratio, schools_with_toilets_pct, schools_with_electricity_pct, dropout_secondary, pmgsy_km_sanctioned, pmgsy_km_completed, tap_connection_pct, phc_count, chc_count, district_hospitals, per_capita_income, ipc_crimes_total).
  - `Roster`: `{state, lok_sabha:int, mps {mp_id, name, pc_number:int, constituency, party, union_minister:boolean, verified:boolean}[]}`.
  - `schema/index.ts` exports `SCHEMAS: Record<string, ZodType>` keyed by file kind: `basics, elections, affidavits, parliament, mplads, duties, promises, ministry, gaps, constituency, district, roster`.

- [ ] **Step 1: Failing tests:** each fixture parses with its schema; then mutations fail at the right path: `assets.total.value: "4.2 crore"` → issue path ends `total.value`; case `status: "acquitted"` fails; promise `proposed_status: "done", evidence: []` fails with message containing `evidence`; extra key `rating: 5` on `Basics` fails (strict); parliament `attendance_pct: {not_applicable:true, reason:"Union minister", source:{…}}` passes.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement schemas.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: schemas for MP sections, constituencies, districts, roster`.

### Task 4: Repository validator

**Files:**
- Create: `scripts/validate.ts`, `lib/validate-repo.ts`, `tests/validate-repo.test.ts`, `tests/fixtures/repo-ok/`, `tests/fixtures/repo-bad/`

**Interfaces:**
- Consumes: `SCHEMAS`, `loadApproved`, `checkSource`, `checkDates`.
- Produces: `type Issue = {file: string; path: string; message: string}`; `validateRepo(root: string, today: string): {errors: Issue[]; warnings: Issue[]}`.
  File-kind mapping (paths relative to `root`):
  - `data/states/<state>/roster.yaml` → `roster`
  - `data/states/<state>/mps/<mp_id>/<kind>.yaml`, kind ∈ {basics, elections, affidavits, parliament, mplads, duties, promises, ministry, gaps}; any other filename → error `unknown file`; `basics.mp_id` must equal folder name.
  - `data/states/<state>/constituencies/<pc_id>.yaml` → `constituency`; `…/districts/<district_id>.yaml` → `district`; id must equal filename.
  - Any other `.yaml` under `data/` → error `unknown file`.
  After schema parse, walk every object having `source`+`as_of` (facts) and every `Source`: apply `checkSource` and `checkDates`; Tier 3 anywhere except a path ending `.quote` → error `tier 3 only allowed for an MP's own quoted words`; Tier 3 without `archive_url` → warning `missing archive`.
  Roster cross-check: every MP folder's `mp_id` is in the roster → else error.

- [ ] **Step 1: Failing tests:** `repo-ok` → 0 errors; `repo-bad` contains (a) `promises.yaml` with invalid YAML, (b) `promsies.yaml`, (c) a fact on `example.com`, (d) Tier 3 on an `evidence` item, (e) a Tier 3 quote without archive. Assert errors include, by file: (a) message containing `YAML`, (b) `unknown file`, (c) `not approved`, (d) `tier 3 only`; and warnings include (e) `missing archive`; and that (a) did not stop (b)–(e) being reported.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement; parse errors caught per file. `scripts/validate.ts` prints `file: path — message` lines, a summary `N errors, M warnings`, and exits 1 if errors > 0. Today = system date (UTC).
- [ ] **Step 4:** `npm test` → PASS; `npm run validate` on the repo → `0 errors`.
- [ ] **Step 5:** Commit `feat: repository data validator`.

### Task 5: Roster and CI

**Files:**
- Create: `data/states/karnataka/roster.yaml`, `.github/workflows/check.yml`, `.github/pull_request_template.md`

- [ ] **Step 1:** Write the roster with the 28 MPs from spec §7 (slugs like `pralhad-joshi`, PC numbers 1–28 per ECI ordering, `union_minister: true` for Pralhad Joshi, H.D. Kumaraswamy, V. Somanna, Shobha Karandlaje; `verified: false` for all — workers flip it).
- [ ] **Step 2:** `npm run validate` → `0 errors`.
- [ ] **Step 3:** `check.yml`: on `pull_request` and `push` to `main`; Node 22; `npm ci`, `npm test`, `npm run validate`.
- [ ] **Step 4:** PR template headings: What this adds · MP / district · Sources used (tiers) · Gaps logged · Checklist (every fact sourced; no opinion words; cases exactly as declared; promise statuses have evidence).
- [ ] **Step 5:** Commit `chore: Karnataka roster and pull-request checks`; push `main`; confirm the Actions run is green with `gh run list --limit 1`.

### Task 6: Research worker briefs

**Files:**
- Create: `docs/research/mp-worker-brief.md`, `docs/research/district-worker-brief.md`

- [ ] **Step 1: MP brief** — inputs: `mp_id`; order of work: (1) verify sitting MP on sansad.in/ECI, set `verified: true` in roster or log a gap and stop; (2) sections in spec order §6.1–§6.10 (ministry only if `union_minister`); scope per spec §10 (full lists for 18th Lok Sabha, totals for earlier terms; affidavits since 2004, all houses); rules: only `sources/approved.yaml` domains, never estimate, unsourced ⇒ `gaps.yaml`, `proposed_status` only (never `status`), no adjectives, cases exactly as declared, money in integer rupees, try Wayback for Tier 3 and record `archive_url`; if a needed official site (`*.gov.in`, `*.nic.in`) is missing from the approved list, add it in its own commit titled `source: add <domain>` so the owner can approve or reject it separately in the PR — never add non-government domains; output: branch `research/<mp_id>`, commit as the owner, `npm run validate` must show 0 errors, open a PR using the template, body lists gap count. Constituency file `constituencies/<pc_id>.yaml` is written by the MP worker.
- [ ] **Step 2: District brief** — inputs: list of Karnataka districts covering the 28 PCs; fill `districts/<district_id>.yaml` for every `INDICATORS` id from its source family; branch `research/districts`; same rules and PR.
- [ ] **Step 3:** Commit `docs: research worker briefs`; push.
