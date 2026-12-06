/** Everything the profile tabs derive from one MP's data. Pure: no formatting decisions beyond labels. */
import { loadState, slugify, type MpData } from "../../lib/load-data.ts";
import { HOUSE, MIN_ROLE } from "../../lib/profile-view.ts";
import { TILES, PUBLISHED } from "../home/states.ts";

export const TABS = [
  ["", "Overview"], ["money", "Money"], ["parliament", "Parliament"], ["elections", "Elections"],
  ["mplads", "MPLADS"], ["cases", "Cases"], ["more", "More"],
] as const;
export type Tab = (typeof TABS)[number][0];

export function profilePaths() {
  // Go-live is state by state (PUBLISHED, after the roster is verified) and then MP by MP: a profile exists only once reviewed basics are merged.
  return [...PUBLISHED].flatMap((slug) => {
    const state = loadState(process.cwd(), slug);
    return state.mps.filter((mp) => mp.sections.basics).map((mp) => ({ params: { state: slug, mp: mp.entry.mp_id }, props: { mp, state } }));
  });
}

export const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
export const RES: Record<string, string> = { GEN: "General", SC: "Scheduled Castes", ST: "Scheduled Tribes" };
export const isNA = (m: any) => !!m && m.not_applicable === true;
export const has = (m: any) => !!m && !isNA(m);
const HO: Record<string, number> = { lok_sabha: 0, assembly: 1, council: 2 };

export function model(mp: MpData, state: ReturnType<typeof loadState>) {
  const { entry, sections: S, dir } = mp;
  const B = S.basics;
  const f = (k: string) => `${dir}/${k}.yaml`;
  const pc = state.constituencies[mp.pcId];
  const stateSlug = state.state;
  const stateName = TILES.find((t) => t.slug === stateSlug)?.name ?? stateSlug;
  const pcFile = `data/states/${stateSlug}/constituencies/${mp.pcId}.yaml`;
  const districts = pc ? pc.districts.value.map((d: string) => state.districts[slugify(d)]).filter(Boolean) : [];

  const els = (S.elections?.elections ?? []).map((e: any, i: number) => ({ e, i, v: e.value }))
    .sort((a: any, b: any) => a.v.year - b.v.year || HO[a.v.house] - HO[b.v.house]);
  const won = els.filter((x: any) => x.v.result === "won").length;

  const affs = (S.affidavits?.affidavits ?? []).map((a: any, i: number) => ({ a, i }))
    .sort((x: any, y: any) => x.a.election_year - y.a.election_year || HO[x.a.house] - HO[y.a.house]);
  const last = affs[affs.length - 1];
  const affLabel = (a: any) => `${a.election_year} · ${HOUSE[a.house]} · ${a.constituency}`;

  const terms = (S.parliament?.terms ?? []).map((t: any, i: number) => ({ t, i })).sort((a: any, b: any) => b.t.lok_sabha - a.t.lok_sabha);
  const cur = terms.find((x: any) => x.t.lok_sabha === B.lok_sabha);
  const earlier = terms.filter((x: any) => x !== cur);

  const ministry = S.ministry;
  const minister = ministry?.tenures?.length
    ? [...ministry.tenures].sort((a: any, b: any) => (b.value.from > a.value.from ? 1 : -1))[0] : null;
  const role = minister ? `Union ${MIN_ROLE[minister.value.role]}` : entry.union_minister ? "Union minister" : "Member of Parliament";

  const gaps = S.gaps?.gaps ?? [];
  const gapsBy = new Map<string, any[]>();
  for (const g of gaps) gapsBy.set(g.section, [...(gapsBy.get(g.section) ?? []), g]);
  const COV = [
    { k: "basics", label: "Basics", has: !!S.basics },
    { k: "elections", label: "Elections", has: !!S.elections },
    { k: "affidavits", label: "Affidavits", has: !!S.affidavits },
    { k: "parliament", label: "Parliament", has: !!S.parliament },
    ...(entry.union_minister ? [{ k: "ministry", label: "Ministry", has: !!S.ministry }] : []),
    { k: "mplads", label: "MPLADS funds", has: !!S.mplads },
    { k: "duties", label: "DISHA roles", has: !!S.duties?.disha?.length },
    { k: "sagy", label: "Adarsh Gram (SAGY)", has: !!S.duties?.sagy },
    { k: "promises", label: "Promises", has: !!S.promises },
    { k: "constituency", label: "Constituency", has: !!pc },
    { k: "districts", label: "District figures", has: districts.length > 0 },
  ];
  const sagyGaps = (gapsBy.get("duties") ?? []).filter((g: any) => /sagy|adarsh/i.test(g.item));
  const dishaGaps = (gapsBy.get("duties") ?? []).filter((g: any) => !/sagy|adarsh/i.test(g.item));
  /** Why a section is missing, from the research log; a plain statement when nothing is logged. */
  const why = (k: string) => {
    const g = k === "sagy" ? sagyGaps : k === "duties" ? dishaGaps : gapsBy.get(k) ?? [];
    return g.length ? g.map((x: any) => `${x.item}: ${x.reason}`).join(" ") : "netabook has not checked this yet.";
  };

  /** "Works Sanctioned" line of the MPLADS portal, parsed only to place the number; the text is shown verbatim too. */
  const mpSan = (() => {
    const i = (S.mplads?.notes ?? []).findIndex((n: any) => /^Works Sanctioned/i.test(n.value));
    if (i < 0) return null;
    const n = S.mplads.notes[i], num = (n.value.match(/number\s+([\d,]+)/) ?? [])[1], amt = (n.value.match(/Rs\s*([\d,]+(?:\.\d+)?)/) ?? [])[1];
    return num ? { i, n, num: Number(num.replace(/,/g, "")), amt: amt ? Number(amt.replace(/,/g, "")) : null } : null;
  })();

  /** The portal's term totals (allocated, sanctioned, spent), each read from its own verbatim note. */
  const rsOf = (t: string) => { const x = t.match(/Rs\s*([\d,]+(?:\.\d+)?)/); return x ? Number(x[1].replace(/,/g, "")) : null; };
  const noteBy = (re: RegExp) => { const i = (S.mplads?.notes ?? []).findIndex((n: any) => re.test(n.value)); return i < 0 ? null : { i, n: S.mplads.notes[i], amt: rsOf(S.mplads.notes[i].value) }; };
  const mpTerm = { allocated: noteBy(/^Allocated Limit/i), sanctioned: noteBy(/^Works Sanctioned/i), spent: noteBy(/^Expenditure/i) };

  return {
    entry, S, B, f, mpTerm, dir, stateSlug, stateName, pc, pcFile, districts, name: B.name.value as string,
    els, won, affs, last, affLabel, terms, cur, earlier, ministry, minister, role,
    gaps, gapsBy, COV, covN: COV.filter((c) => c.has).length, why, mpSan,
  };
}
export type Model = ReturnType<typeof model>;
