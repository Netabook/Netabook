# netabook

Sourced, opinion-free profiles of Indian Members of Parliament, so voters can
see the full picture before they vote: affidavits (education, assets, criminal
cases), the parliamentary record, MPLADS spending, promises against delivery,
and the hard numbers of each constituency.

Starting with Karnataka's 28 Lok Sabha MPs, then state by state.

## Rules

- **Every line is sourced.** Each fact carries its source link, the date it
  refers to, and the date it was checked.
- **Credible sources only.** Only sites on the approved list
  (`sources/approved.yaml`) are accepted, and an automatic check blocks
  anything else.
- **No opinion.** No adjectives, ratings or scores about any politician. The
  same rules apply to every MP and every party.

The full design is in
[`docs/superpowers/specs/2026-12-05-netabook-design.md`](docs/superpowers/specs/2026-12-05-netabook-design.md).

## Checking the data

```sh
npm install
npm test           # unit tests
npm run validate   # checks every data file against the rules
```

## Licences

- Code: MIT ([LICENSE](LICENSE))
- Data in `data/`: CC BY 4.0 ([LICENSE-DATA](LICENSE-DATA)); please credit netabook.
