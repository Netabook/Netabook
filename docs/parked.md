# Parked items

Things deliberately set aside, with why and what would bring them back.
Add new items at the end of the relevant section; move an item to "Decided —
excluded" once the owner rules it out for good.

## Scope

| # | Item | Parked on | Why | Revisit when |
|---|------|-----------|-----|--------------|
| 1 | News allegations against MPs | 2026-12-05 | Out of scope by design (spec §6.12); only affidavit-declared cases are shown. | Owner revisits scope. |
| 2 | DISHA meetings held per district | 2026-12-06 | Data is per district per quarter, not per MP (MPs chair/co-chair several districts; districts have several MPs), so it can't be attributed to one MP, and a "held vs required" count reads like a score. DISHA chair/co-chair roles are recorded. | Owner wants a neutral per-district line ("Meetings held: N") with no target comparison. Public API: `erp.disha.gov.in/api/compliance/*`. |
| 3 | MPs beyond Karnataka's 28 | 2026-12-05 | Owner asked to wait. Same worker brief will be reused. | Owner says go. |

## Data blocked by sources

| # | Item | Parked on | Why | Revisit when |
|---|------|-----------|-----|--------------|
| 4 | BJP manifesto items (16 BJP MPs + Tejasvi Surya) | 2026-12-06 | bjp.org times out from this machine. The Wayback copy of the BJP 2024 Sankalp Patra (English, 76 pp.) was searched: no mention of Karnataka, Bengaluru/Bangalore or Kannada, so there is nothing constituency- or state-specific to record; national items are out of scope. | Only if a Karnataka-specific BJP document on bjp.org is found. |
| 5 | MPLADS per-year figures (released/sanctioned/spent/unspent), entitlement per year, village/taluk per work, spent for ongoing works | 2026-12-06 | mplads.mospi.gov.in gives term-to-date totals and works only; mplads.gov.in and esakshi.mospi.gov.in unreachable. | Those portals reachable. |
| 6 | 2019 Lok Sabha results detail (votes, vote %, margin, turnout, NOTA) | 2026-12-05 | old.eci.gov.in resets the connection; results.eci.gov.in no longer serves 2019. | ECI 2019 statistical reports reachable. |
| 7 | Assets split by holder (self / spouse / dependents) | 2026-12-06 | MyNeta shows per-column values; a holder total would need summing, which the brief forbids. | An official per-holder total is found (e.g. the affidavit PDF). |
| 8 | MP's own-words promises | 2026-12-05 | Tier 3 quotes need an official account listed on an official page; many MPs have none on sansad.in. | Official accounts are sourced for the MP. |
| 13 | SAGY adopted villages per MP | 2026-12-06 | saanjhi.dord.gov.in public reports list gram panchayats by district/block/phase but never the adopting MP; phases stop at VIII (2023, before the 18th Lok Sabha); site says last updated 14/12/2022. MP-wise data only behind Dashboard/MIS logins. | A public MP-wise SAGY report appears. |

## Before go-live

| # | Item | Parked on | Why | Revisit when |
|---|------|-----------|-----|--------------|
| 9 | Remove `/design/` sample pages, `src/styles/ds.css` and their old fonts | 2026-12-06 | Done on build/profile-v2 (pages, ds.css, DesignShell, sample data and the four old font packages removed). | Closes when that branch merges. |
| 10 | MP photos for 16 MPs | 2026-12-06 | Photos are hotlinked from Wikimedia Commons (not stored), free licences only, identity checked by Wikidata date of birth = Sansad date of birth. 12 MPs have one. No usable image for: Priyanka Jarkiholi, Radhakrishna Doddamani, Shreyas Patel, V. Somanna, C.N. Manjunath, K. Sudhakar, M. Mallesh Babu (Wikidata identity mismatch or missing date of birth); Gaddigoudar, Hitnal, Tukaram, Raghavendra, Kota Srinivas Poojary, Brijesh Chowta, Govind Karjol (no free image); Yaduveer Wadiyar, Sunil Bose (only non-portrait images). Initials shown instead. | A free portrait is uploaded to Commons, or Wikidata is corrected. |
| 11 | Profile page weight | 2026-12-06 | Profile is now split into one static page per tab; the largest tab page is ~133 KB raw. | A single tab grows past ~300 KB; then load its long list as JSON. |

## Decided — excluded

| # | Item | Decided on | Decision |
|---|------|-----------|----------|
| 12 | INC Nyay Patra 2024 "Indira Canteens … as has been done in Karnataka and Rajasthan" (p. 21) | 2026-12-06 | Not recorded: a national promise that names Karnataka only as an example. |
