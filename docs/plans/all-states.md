# Rollout plan: all states

Goal: the same kind of data that Karnataka has (28 MPs, hand-built) for every state and Union Territory, 543 MPs, with AI reviewers checking and filling gaps instead of building from scratch.

## 1. The tool

`tools/ingest/` builds a state's files from official sources. Run:

    npx tsx tools/ingest/run.ts --state <slug> [--mp <mp-id|sansad-code>] [--out <dir>] [--only basics,elections,affidavits,parliament,mplads,duties,photo,constituency] [--validate]

Per MP it writes basics, elections, affidavits, parliament, mplads, duties, gaps and the constituency file, plus the state roster (`verified: false`). Every fact carries source, as_of and checked. Anything it cannot fill becomes an entry in gaps.yaml with the URLs looked at and a specific reason; it never invents, rounds or infers. A built-in self-audit re-reads each MyNeta page and checks every rupee amount in Indian grouping (extra-digit detector), every ECI figure against the spreadsheet, movable plus immovable against total, and derived values. Exit status is non-zero on mismatch. Network responses are cached in /tmp/nb-ingest-cache and throttled per host (1 s; Wikimedia 2.5 s) with 429 back-off.

Checked on Karnataka (pralhad-joshi, g-kumar-naik): all numeric fields equal the reviewed data. Known weak spots: assembly segments from the Delimitation Order work for Karnataka, Kerala and Goa but other states' PDF layouts are unverified (the stage fails soft with a gap); ECI reports before 2024 are not read; the portrait check on photos is manual.

## 2. Order of work

1. Pilot: Kerala (20) and Goa (2). Run the tool, review by hand, fix tool bugs found, then freeze the tool version.
2. Waves, each one a group of states:
   - South: Tamil Nadu, Andhra Pradesh, Telangana, Puducherry, Lakshadweep, Andaman and Nicobar
   - West: Maharashtra, Gujarat, Rajasthan, Dadra and Nagar Haveli and Daman and Diu
   - East: West Bengal, Odisha, Bihar, Jharkhand, Assam and the north-east states
   - North: Delhi, Haryana, Punjab, Himachal Pradesh, Uttarakhand, Jammu and Kashmir, Ladakh, Chandigarh, Madhya Pradesh, Chhattisgarh
   - UP last (80 MPs, largest, learns from everything before it)
3. One pull request per state, the tool output plus reviewer fixes, validator at 0 errors before the PR opens.

## 3. Agents per wave

Per wave: 6 Sonnet gap-fillers (take gaps.yaml items, read the listed pages, fill or re-justify), 3 Sonnet reviewers (check each MP file against sources, spot digits and identity errors), 2 Haiku auditors (mechanical re-checks: URLs resolve, dates not in the future, numbers appear on the page), 1 Sonnet ministry worker (ministry.yaml for union ministers, which the tool cannot produce).

## 4. Estimate

About 55 to 60 agent-hours in total and 2 to 3 days elapsed, mostly in the gap-filling and review passes. The tool runs themselves are about 1 to 3 minutes per MP uncached, and shared downloads (ECI, DISHA, Delimitation) are fetched once.

## 5. Owner approvals needed

- State Chief Electoral Officer domains (for state-level results and electoral rolls) added to sources/approved.yaml.
- More party sites for manifesto and promise sources.
- Photo policy: confirm Wikimedia Commons free licences are acceptable for all states and that a human checks each portrait.
- Whether Special Invitee DISHA roles need a schema value.

## 6. Risks

- Rate limits and blocks (PRS, MyNeta, MPLADS, Wikimedia): mitigated by throttle, cache and back-off; run one state at a time.
- Name spellings differ across Sansad, ECI, MyNeta and PRS: always match by Sansad code plus constituency number; names only as a check.
- By-elections and replaced MPs: roster comes from Sansad's sitting-member list; the tool skips vacant seats and reports them; re-run after by-elections.
- Regional-language pages and PDFs (state sites, some delimitation orders) need a human or a gap.
- Delimitation order layouts vary by state; expect fail-soft gaps in several states.
- Upstream layout changes: parsers throw on unrecognised layouts rather than guessing; the self-audit catches wrong numbers.
- Old xlsx package has known advisories; it only reads ECI government files and nothing is executed.
