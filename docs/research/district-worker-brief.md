# Research brief: Karnataka districts

You are collecting the district numbers that every constituency page shows
(spec §6.11). One worker does all districts, so the 28 MP workers don't fetch
the same tables 28 times.

Read first: spec sections 3, 5, 6.11, 10, and `schema/place.ts`
(`INDICATORS` is the exact list of numbers to collect).

## Input

- All districts of Karnataka that any of the 28 Lok Sabha constituencies
  covers (in practice, every district of Karnataka). Use the district names as
  ECI delimitation and Census 2011 give them; note renamed or newly created
  districts in the file's facts (`note`).

## Set up

```sh
cd /home/user/netabook
git fetch origin main
git worktree add ../work/districts -b research/districts origin/main
cd ../work/districts && npm ci
```

Commits authored as the owner (check `git config user.name` = `Santosh Kumar`).

## Work

For each district, write `data/states/karnataka/districts/<district_id>.yaml`
with every indicator in `INDICATORS` you can source:

| Indicators | Source family |
|---|---|
| population, sex_ratio, sc_pct, st_pct, urban_pct, literacy_* | Census 2011 (censusindia.gov.in) |
| stunting_u5, wasting_u5, anaemia_*, institutional_births, full_immunisation, improved_sanitation, clean_fuel, health_insurance | NFHS-5 district fact sheets (rchiips.org) |
| schools, pupil_teacher_ratio, schools_with_*, dropout_secondary | UDISE+ (latest year) |
| pmgsy_km_* | PMGSY / OMMAS |
| tap_connection_pct | Jal Jeevan Mission dashboard |
| phc_count, chc_count, district_hospitals | Health Dynamics of India / state health department (official only) |
| per_capita_income | Karnataka Economic Survey / DES |
| ipc_crimes_total | NCRB Crime in India, district table |

Each value is a sourced fact with `unit` and `locator`. Newer data (a newer
survey year) replaces older only if the source is the same official series;
keep `as_of` exact. Anything you cannot source goes in a `gaps` list in your
final report (district files have no gaps field).

## Rules

Same as the MP brief: approved domains only; never edit `sources/approved.yaml`
(list needed official sites under "Sources proposed" in the PR body); never
estimate; no adjectives.

## Finish

`npm run validate` → 0 errors; commit `research: karnataka districts`; push
`research/districts`; open a PR using the template; report the PR link, the
indicators filled per district, and the gaps.
