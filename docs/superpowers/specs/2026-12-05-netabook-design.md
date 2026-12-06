# netabook — Design

Date: 2026-12-05 · Status: draft, awaiting owner approval

## 1. Intent

A public, open-source website where an Indian voter looks up their Member of
Parliament and sees the full, sourced picture before voting — who the MP is,
what they declared, how they performed in the role they held, what they
promised and what happened — alongside the hard numbers of their constituency.

Why: voters currently have to stitch this together from MyNeta, PRS, sansad.in,
the MPLADS portal, ECI and scattered news. One page per MP, every line traceable
to an official or primary source, removes that barrier.

## 2. Goals, non-goals, anti-goals

**Goals**
- One profile page per MP covering the parameters in §6.
- Every displayed fact carries its source link, source name, the date the fact
  refers to, and the date it was checked.
- Start with Karnataka's 28 Lok Sabha MPs (18th Lok Sabha, elected 2024);
  data layout ready to add states one at a time.
- Judge each MP against what their role demanded of them (MP duties; for
  Union ministers, their ministry too) — using official records, not opinion.
- Fast and good-looking on cheap phones and slow mobile data; links shared over
  WhatsApp must open straight into the profile.
- Open source; later, public contributions via pull request (design deferred).

**Non-goals (for now)**
- Public contribution workflow and contributor guide (later phase).
- Kannada translation (structure must allow it; content later).
- Rajya Sabha members, MLAs, other states.
- Mobile app; user accounts; comments; anything needing a server.
- Final page UX for long profiles (e.g. ministers) — designed later.

**Anti-goals — the site has failed if any of these happen, even if it works**
- Any displayed line without a source.
- Any opinion, adjective or score of our own about a politician
  ("poor attendance", "corrupt", rankings, star ratings). Plain numbers and
  official comparisons (MP vs state/national average) are fine.
- Criminal cases presented as anything other than what the affidavit states
  (pending ≠ convicted).
- A minister's record shown as zeros where the duty doesn't apply to them.

## 3. Constraints

- **Sources:** official and primary only — ECI affidavits/results, MyNeta/ADR
  (as an affidavit mirror, attributed), PRS Legislative Research, sansad.in /
  Lok Sabha, MPLADS / eSAKSHI, DISHA dashboard, SAGY portal, Census, NFHS,
  UDISE+, PMGSY, Jal Jeevan Mission, NCRB, Karnataka Economic Survey, ministry
  reports / PIB for ministers. News is used only as the source of an MP's *own
  quoted words* (promises), never for allegations.
- **Credible sources only — enforced by CI.** The repo keeps an approved-source
  list (`sources/approved.yaml`, by domain). A fact whose `source.url` is not on
  it fails the check. Adding a domain is a separate change the owner approves.
  - Tier 1 — official government: ECI, sansad.in / Lok Sabha, MPLADS/eSAKSHI,
    DISHA, SAGY, Census, NFHS (IIPS), UDISE+, PMGSY, Jal Jeevan Mission, NCRB,
    PIB, Union ministries, Government of Karnataka, court records.
  - Tier 2 — established non-partisan research: ADR/MyNeta (affidavit mirror;
    original ECI affidavit linked where possible), PRS Legislative Research.
  - Tier 3 — the MP's own words only: their verified official social accounts,
    official press releases, and a short owner-approved list of established
    news outlets. Tier 3 may be used only for what the MP said (promises), never
    for claims about the MP.
  - Never: blogs, forwards, unverified accounts, partisan sites, Wikipedia.
  Each fact records its tier.
- **Allegations from news are parked** — out of scope until the owner revisits.
- **Promises** count from two places: (a) the MP's own statements, quoted;
  (b) their party's manifesto, **only** items that fall to them — about their
  constituency, Karnataka, or a ministry they run. National party promises do
  not go on an individual page.
- **Network:** this build environment's proxy blocks direct downloads from the
  government/data sites (tested 2026-12-05: myneta.info, prsindia.org,
  sansad.in, mplads, ECI, census, NFHS, UDISE+, PMGSY, Jal Jeevan). Research
  workers read pages via a web-reading tool; if that fails, the owner approves
  adding those hosts to the environment.
- **Identity:** every commit is authored as the owner (Santosh Kumar, GitHub
  noreply email). No Claude co-author lines.
- **Hosting:** free, static — GitHub Pages.

## 4. Approaches considered

| Approach | Trade-off |
|---|---|
| **A. Structured data files (YAML) + Astro static site + CI source check** — *chosen* | Owner reviews facts, not formatting; CI mechanically enforces "every line sourced"; cross-MP comparisons and charts are easy; adding a state is mostly adding data. Contributors edit structured files (mitigated later with templates). |
| B. One Markdown page per MP | Easiest to edit, but sourcing can't be enforced, pages drift, charts/comparisons hard, review load grows per state. |
| C. Database + admin panel | Friendly editing, but bypasses PR review and needs hosting/logins. |

Owner picked **A**, website only (mobile-first), Astro. Astro does not limit
design: custom styling, animation, interactive charts, a clickable Karnataka
map, search and comparison are all possible.

## 5. Data model

### 5.1 The sourced fact (applies everywhere)
Every value that reaches the page is a sourced fact:

```yaml
value: 4.2           # number, text, date, list…
unit: crore_inr      # where relevant
source:
  name: "ECI affidavit, Form 26, 2024"
  url: "https://…"
  archive_url: "https://web.archive.org/…"   # required for news/social sources
  locator: "Part A, item 7(ii)"              # page/section/table, where possible
as_of: 2024-04-03    # date the fact refers to
checked: 2026-12-05  # date someone verified it at the source
note: ""             # optional factual clarification
```

A value we derived (e.g. asset growth %) is marked `derived: true` with the
formula and the sourced inputs it came from.

A fact that could not be sourced does **not** go in the data. It goes in the
MP's `gaps.yaml` (what's missing, where it was looked for) so the owner sees it.

### 5.2 Layout (builder's call on exact names)
```
data/
  states/karnataka/
    state.yaml                     # state-level averages, sources
    mps/<mp-slug>/
      basics.yaml
      elections.yaml
      affidavits.yaml              # education, occupation, assets, cases — per election
      parliament.yaml
      mplads.yaml
      duties.yaml                  # DISHA, SAGY
      promises.yaml
      ministry.yaml                # Union ministers only
      gaps.yaml                    # not displayed as facts; review aid
    constituencies/<pc-slug>.yaml  # segments, districts, reality numbers
    districts/<district-slug>.yaml # shared district datasets
schema/                            # machine-checkable schema for all of the above
```
Constituency and district data live apart from the MP because they outlive any
one MP and districts are shared between constituencies.

## 6. Parameters

### 6.1 Basics (sansad.in, ECI)
Full name as in affidavit; name in Kannada; link to official sansad.in profile (no photo in v1);
gender; date of birth/age; party; constituency name and number; reservation
(SC/ST/General); Lok Sabha terms served; earlier offices (MLA, MLC, Rajya Sabha,
minister); current roles (minister, committee memberships); official contact
(email, office address).

### 6.2 Election history (ECI) — every election contested
Year, house, constituency, party, votes, vote %, margin, position, turnout,
electors, NOTA votes.

### 6.3 Education & occupation (each affidavit, kept per election)
Declared qualification and institution/year; declared occupation of self and
spouse; declared sources of income. Kept per election so differences between
affidavits are visible as-is, without comment.

### 6.4 Assets & liabilities (affidavits: 2009, 2014, 2019, 2024 as applicable)
Totals — movable, immovable, overall — split self / spouse / dependents;
breakdown: cash, bank deposits, investments, vehicles, jewellery, agricultural
land, non-agricultural land, buildings; liabilities; government dues; income
per last five ITRs (self/spouse); change between elections (derived).

### 6.5 Criminal cases (affidavits)
Counts pending and convicted, per affidavit. Per case: case/FIR number, police
station, court, sections (IPC/BNS etc.) with plain description of each section,
charges framed (Y/N), dates, status as declared, sentence if convicted. ADR's
"serious" classification shown only as attributed to ADR.

### 6.6 Parliament record (PRS MP Track, sansad.in) — current and past terms
Attendance %, with state and national averages; counts of debates, questions,
private member bills; lists of each question (date, type, ministry, subject,
link), debate (date, title, type), bill (title, date, status); committee
memberships. **Ministers and presiding officers:** fields that don't apply are
marked `not_applicable` with the official reason, never shown as zero.

### 6.7 MPLADS (MPLADS / eSAKSHI portal)
Entitlement, released, sanctioned, spent, unspent, % utilised — per year and
for the term; note on the 2020–22 suspension. Per work: description, sector,
village/taluk, recommended/sanctioned dates, amounts sanctioned and spent,
status. Sector-wise totals (derived).

### 6.8 Duties of the role (official records)
- **DISHA** (District Development Coordination & Monitoring Committee):
  meetings held per year in the MP's district(s) vs the 4/year expected by the
  guidelines; whether the MP is chair/co-chair.
- **SAGY** (Saansad Adarsh Gram Yojana): villages adopted, dates, and progress
  as recorded on the SAGY portal.

### 6.9 Promises vs delivery
Per promise: exact quote; date; where said (speech, interview, social post,
manifesto); origin (`own` or `party_manifesto`); source URL **plus archived
copy**; category; measurable target and deadline if stated; status —
`done` / `partly_done` / `not_done` / `unclear`; evidence items (each a sourced
fact) supporting the status; last reviewed date.
Rule: no evidence ⇒ `unclear`. Status is proposed by the researcher and set
only by the owner at review.

### 6.10 Ministry record (Union ministers only: Pralhad Joshi, H.D. Kumaraswamy, V. Somanna, Shobha Karandlaje — verify current portfolios)
Ministry/ministries and tenure dates; ministry commitments in that tenure
(budget announcements, manifesto items assigned to the ministry, stated
targets) with official progress data (ministry annual reports, outcome budgets,
PIB, parliamentary answers). Same status rules as §6.9.

### 6.11 Constituency reality
Assembly segments (8 per PC) and the districts the PC covers. District-level
numbers, each labelled with the district it actually covers (PC ≠ district):
- Census 2011 (latest available): population, sex ratio, SC/ST %, urban %,
  literacy (total/male/female).
- NFHS-5 district factsheets: child stunting, wasting, anaemia (women,
  children), institutional births, full immunisation, improved sanitation,
  clean cooking fuel, health insurance coverage.
- UDISE+: schools, pupil–teacher ratio, schools with toilets/electricity,
  dropout rates.
- PMGSY: rural road length sanctioned vs completed.
- Jal Jeevan Mission: % households with tap connection.
- Health facilities: PHCs/CHCs/district hospitals.
- Karnataka Economic Survey: per-capita district income.
- NCRB: district crime figures.

### 6.12 Excluded
Family beyond affidavit declarations; news allegations (parked); social-media
opinions; any ranking, rating or score of our own.

## 7. Research process (initial data)

- **28 research workers**, one per MP, each producing that MP's folder (§5.2)
  plus `gaps.yaml`. **One shared worker** (builder's call, to avoid 28
  duplicate fetches) produces the district and constituency datasets.
- Each worker first verifies its MP is still the sitting member (ECI /
  Lok Sabha) — the starting list was compiled from memory of 2024 results.
- Each worker's output arrives as its own pull request authored as the owner;
  the owner reviews and merges. This rehearses the future contribution flow.
- Workers never invent or estimate a value; unsourced ⇒ gap.

### Starting list (2024; to be verified)
BJP: Jagadish Shettar (Belgaum), P.C. Gaddigoudar (Bagalkot), Ramesh Jigajinagi
(Bijapur), Basavaraj Bommai (Haveri), Pralhad Joshi (Dharwad), Vishweshwar Hegde
Kageri (Uttara Kannada), B.Y. Raghavendra (Shimoga), Kota Srinivas Poojary
(Udupi–Chikmagalur), Brijesh Chowta (Dakshina Kannada), Govind Karjol
(Chitradurga), V. Somanna (Tumkur), Yaduveer Wadiyar (Mysore), C.N. Manjunath
(Bangalore Rural), Shobha Karandlaje (Bangalore North), P.C. Mohan (Bangalore
Central), Tejasvi Surya (Bangalore South), K. Sudhakar (Chikkballapur).
INC: Priyanka Jarkiholi (Chikkodi), Radhakrishna Doddamani (Gulbarga), G. Kumar
Naik (Raichur), Sagar Khandre (Bidar), K. Rajashekar Hitnal (Koppal), E. Tukaram
(Bellary), Prabha Mallikarjun (Davanagere), Shreyas Patel (Hassan), Sunil Bose
(Chamarajanagar).
JD(S): H.D. Kumaraswamy (Mandya), M. Mallesh Babu (Kolar).

## 8. Site

- Astro, static output, GitHub Pages.
- Pages: home (find your MP — search + Karnataka map), MP profile, constituency
  section within profile, methodology & sources page, about/neutrality policy.
- Profile is tabbed, one topic per page (overview, money, parliament,
  elections, MPLADS, cases, more). Each section ends with one "Sources"
  disclosure listing the source of every fact in it (owner, 2026-12-06).
- Font: Host Grotesk only.
- **Colour rule (owner, 2026-12-06, revised same day):** each topic has its
  own colour so a reader can find their way: money teal, parliament indigo,
  elections brown, MPLADS rose, cases and roles graphite. The colour names the
  topic only (tab dot, card top edge, chart marks, links); it never says good
  or bad, and text stays in the neutral inks. The one comparison colour stays:
  a figure against an official average (attendance vs state/national) is
  cyan-blue above, magenta below, always with an arrow and words. No green or
  red judgement colours and no hues that read as a party colour (saffron,
  amber, party green, party blue).
- Overview first: the profile opens on facts plus one chart card per topic,
  each linking to its tab. Long tables in the tabs are folded behind
  "All N ..." and open on request (owner, 2026-12-06).
- Photos: hotlinked from Wikimedia Commons (free licences only, credited);
  never stored. Initials when no verified portrait exists.
- **Safeguards (owner, v1):**
  - Neutrality & inclusion policy page — what is included/excluded, identical
    for every MP and party.
  - "Report an error" on every fact, and a public corrections log.
  - Share cards per MP and per fact that always carry the source and date
    inside the image.
  - Right of reply — an MP's official response, if sent, is linked as-is.
- Mobile-first, light pages, works on slow connections; shareable per-MP URLs
  with good link previews.
- Visual design: owner wants it distinctive; detailed UX (especially long
  minister pages) is a later design pass.
- i18n-ready structure for Kannada.

## 9. Quality gates (CI on every pull request)
- Schema validation of all data files.
- Every `source.url` is on the approved-source list for its tier.
- Every displayed fact has `source.url`, `source.name`, `as_of`, `checked`.
- News/social sources also have `archive_url`.
- Promise statuses from the allowed set; non-`unclear` status requires ≥1
  evidence item.
- Criminal case status from the allowed set.
- Site builds successfully.

## 10. Calls made during review (owner may override)
- **Election scope:** election history covers every election contested,
  Lok Sabha and state Assembly/Council. Affidavit details (education, assets,
  cases) are collected from every available affidavit since 2004, whichever
  house — several MPs (e.g. Shettar, Bommai, Karjol, Kumaraswamy) mostly
  contested Assembly seats.
- **Archives:** workers try to save each news/social source to the Wayback
  Machine. If they can't, the fact is kept with its original URL and the archive
  is listed in `gaps.yaml`; CI warns rather than blocks on a missing archive.
- **Ministry record (§6.10) is in v1 data.** Only its page layout waits for the
  later UX pass.
- **Detail (owner):** full item lists (questions, debates, bills, MPLADS
  works) for the current term (18th Lok Sabha, 2024–); totals only for earlier
  terms. Full history may be added later.
- **Go-live (owner):** publish MP by MP once each profile is reviewed. Any
  unfinished section shows the same neutral label on every page —
  "not yet researched" — never a blank that could read as a verdict.
- **Licences (owner):** code MIT; data CC BY 4.0. No MP photos for now; link to
  the official sansad.in profile instead until photo rights are confirmed.
  MyNeta/ADR used as an affidavit mirror: link the original ECI affidavit where
  possible and credit ADR.
- **Repository (owner):** public, under a new GitHub organisation owned by
  `importerror` (name `netabook` if available); site at `<org>.github.io`.
  Commits still authored by the owner.
- **Commit identity:** Santosh Kumar,
  `2376909+importerror@users.noreply.github.com` (GitHub account `importerror`).

## 11. Left to the builder
Exact file/field names, slugs, schema tooling, component library, chart
library, map implementation, CI provider details (GitHub Actions expected).

## 12. Open (owner)
- None blocking. Public contribution workflow, Kannada, UX for long pages:
  later phases.
