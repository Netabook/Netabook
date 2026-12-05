# Research brief: one MP

You are researching **one** Member of Parliament for netabook. Your output is
that MP's data folder, reviewed by the owner as a pull request.

Read first: the design (`docs/superpowers/specs/2026-12-05-netabook-design.md`,
sections 3, 5, 6, 10) and the schemas in `schema/mp.ts` and `schema/place.ts`.
The schemas are the exact format; the validator enforces them.

## Input

- `mp_id` — from `data/states/karnataka/roster.yaml`.

## Set up

```sh
cd /home/user/netabook
git fetch origin main
git worktree add ../work/<mp_id> -b research/<mp_id> origin/main
cd ../work/<mp_id> && npm ci
```

Work only inside your worktree. Commits must be authored as the owner:
`git config user.name` should print `Santosh Kumar` and `user.email`
`2376909+importerror@users.noreply.github.com`. Never add co-author lines.

## Order of work

1. **Verify the MP.** Confirm on sansad.in (Lok Sabha members) or ECI that this
   person is the sitting MP for this constituency. Set `verified: true` on their
   roster line. If they are not, write a gap explaining what you found, open the
   PR with only that, and stop.
2. **Sections in this order**, each in its own file under
   `data/states/karnataka/mps/<mp_id>/`:
   1. `basics.yaml` — spec §6.1. No photo; `official_profile` is the sansad.in page.
      `official_accounts`: the MP's official X / Facebook URLs (e.g.
      `https://x.com/handle`), each sourced from an official page (sansad.in
      profile, the MP's affidavit, or PIB). Only list an account you saw named on
      such a page.
   2. `elections.yaml` — §6.2. Every election contested: Lok Sabha **and**
      Assembly/Council.
   3. `affidavits.yaml` — §6.3–6.5. Every affidavit available since 2004, any house.
      Money is rupees with `unit: inr` (₹4.2 crore → `42000000`). Affidavit
      amounts keep paise exactly as declared (₹5,04,02,455.94 → `50402455.94`);
      never drop or round them. MPLADS amounts are whole rupees.
      If the page does not show the occupation, leave `occupation_self` out and
      log it in `gaps.yaml`; never write a placeholder as a value.
      Cases exactly as declared: `pending` or `convicted`. Section descriptions
      are the plain legal meaning of the section, nothing more.
      `asset_change` entries are `derived` with the formula and inputs.
   4. `parliament.yaml` — §6.6. Full lists (questions, debates, bills,
      committees) for the **18th Lok Sabha only**; counts only for earlier terms.
      If a duty does not apply (Union minister, Speaker), use `not_applicable`
      with the official reason. **Never** record a zero for a duty that does not apply.
   5. `mplads.yaml` — §6.7. Year totals for the whole tenure; works list for
      the 18th Lok Sabha.
   6. `duties.yaml` — §6.8 (DISHA, SAGY).
   7. `promises.yaml` — §6.9. The MP's own statements, plus party-manifesto
      items about this constituency, Karnataka, or a ministry they run.
      Not national party promises. Quote exactly. Manifesto items are tier 3,
      `origin: party_manifesto`, `venue: manifesto`, sourced to the MP's own party
      site in `sources/approved.yaml` (exact PDF/page URL + page number in
      `locator`, plus `archive_url`). Never use another party's manifesto. Set `proposed_status` only —
      **never `status`** (the owner sets it). No evidence ⇒ `unclear`.
   8. `ministry.yaml` — §6.10, only if `union_minister: true`.
3. **Constituency file** `data/states/karnataka/constituencies/<pc_id>.yaml`
   (assembly segments and districts, from ECI delimitation). `pc_id` is the
   constituency name as a slug, e.g. `uttara-kannada`.
4. **Gaps.** Anything you looked for and could not source goes in `gaps.yaml`:
   section, item, the URLs you tried, why.

## Rules (these are not negotiable)

- Only domains in `sources/approved.yaml`, with the tier it gives.
- **Never edit `sources/approved.yaml`.** If you need an official government
  site (`*.gov.in`, `*.nic.in`) that is not on the list, record each fact you
  could not add in `gaps.yaml` with reason `source not yet approved: <domain>`,
  and list the domains under "Sources proposed" in your PR body. The owner adds
  approved domains in their own pull request (CI blocks a PR that changes the
  list together with data). Never propose any other kind of site.
- Tier 3 is the MP's own official X / Facebook posts, only for the `quote` of a
  promise, and only from an account listed in `official_accounts` (the checker
  enforces this). Quote the post's text exactly; `said_on` is the post date. Try to save it at
  `https://web.archive.org/save/<url>` and record `archive_url`
  (only web.archive.org or archive.ph links are accepted).
- Never estimate, round, infer or fill in — not even by arithmetic between
  declared values. A value must be read on a fetched page. Unsourced ⇒ `gaps.yaml`.
- Legal section descriptions come from India Code (indiacode.nic.in) or the
  source page itself, never from memory.
- Partial sections are fine: write what you sourced (e.g. MPLADS year totals
  without works, DISHA without SAGY) and log the rest as gaps. Don't drop a
  whole file because one field is missing.
- No adjectives or opinions, anywhere: not "poor", "only", "massive", "failed".
- `as_of` = the date the fact refers to; `checked` = today, when you saw it.
- Use `locator` (page, table, section) whenever the document is long.
- News allegations are out of scope. Do not record them, even as gaps.

## Finish

```sh
npm run validate        # must print "0 errors"
git add -A && git commit -m "research: <mp_id>"
git push -u origin research/<mp_id>
gh pr create --base main --title "Research: <MP name> (<constituency>)" --body-file <file>
```

The PR body follows `.github/pull_request_template.md`, with the number of gaps.
Do not add any "Generated with" or Claude line. Then report back: the PR link,
counts per section, gap count, and any proposed sources.
