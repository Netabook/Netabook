import type { Ctx, MpInfo } from "../lib/types.ts";
import type { Shared } from "../lib/shared.ts";
import { Gaps } from "../lib/fact.ts";
import { MYNETA } from "../lib/sources.ts";
import { bestMatch, normPlace, normState, tokensCompatible } from "../lib/text.ts";
import { electionKind, parseCandidate, parseCandidateList, parseCompare, type Candidate, type ElectionKind } from "../parse/myneta.ts";

export type MynetaElection = {
  kind: ElectionKind;
  year: number;
  url: string;
  id: number;
  folder: string;
  label: string;
  cand: Candidate;
  html: string;
};

/** Every MyNeta affidavit page ADR links to this MP: the 2024 winner of the constituency, then the "Click here for more details" group. */
export async function mynetaProfile(ctx: Ctx, shared: Shared, mp: MpInfo, gaps: Gaps): Promise<MynetaElection[]> {
  const home = await shared.mynetaHome2024();
  const stateKey = [...home.keys()].find((k) => normState(k) === normState(mp.stateName));
  const cons = stateKey ? home.get(stateKey)! : [];
  const target = mp.sansadList.constName as string;
  const c = cons.find((x) => normPlace(x.name) === normPlace(target)) ?? bestMatch(target, cons, (x) => x.name, 0.85);
  const looked = [`${MYNETA}/LokSabha2024/`];
  if (!c) {
    gaps.add("affidavits", "all affidavits", looked, `MyNeta Lok Sabha 2024 lists no constituency matching '${target}' in ${mp.stateName}.`);
    return [];
  }
  const listUrl = `${MYNETA}/LokSabha2024/index.php?action=show_candidates&constituency_id=${c.id}`;
  looked.push(listUrl);
  const list = parseCandidateList((await ctx.http.text(listUrl)).text);
  const winner = list.find((x) => x.winner);
  const name = mp.sansadList.mpFirstLastName as string;
  if (!winner || !tokensCompatible(winner.name, name)) {
    const by = list.filter((x) => tokensCompatible(x.name, name));
    gaps.add("affidavits", "all affidavits", looked, `MyNeta's 2024 winner for ${c.name} is '${winner?.name ?? "not marked"}', which does not match Sansad's '${name}'${by.length ? ` (a candidate '${by[0].name}' matches by name but is not marked Winner)` : ""}. Possible by-election or spelling difference; not matched automatically.`);
    return [];
  }
  const out: MynetaElection[] = [];
  const first = await fetchCand(ctx, `${MYNETA}/LokSabha2024/candidate.php?candidate_id=${winner.id}`);
  out.push({ kind: { house: "lok_sabha", year: 2024 }, year: 2024, url: first.url, id: winner.id, folder: "LokSabha2024", label: "Lok Sabha 2024", cand: first.cand, html: first.html });
  if (!first.cand.compareUrl) return out;
  const cmpUrl = `${MYNETA}${first.cand.compareUrl}`;
  const rows = parseCompare((await ctx.http.text(cmpUrl)).text);
  for (const r of rows) {
    if (r.id === winner.id && r.folder === "LokSabha2024") continue;
    const kind = electionKind(r.folder, r.label);
    if (!kind.year || (kind.house !== "lok_sabha" && kind.house !== "assembly" && kind.house !== "council")) {
      gaps.add("affidavits", `affidavit for ${r.label}`, [cmpUrl], `MyNeta links this election (${r.label}, ${r.constituency}) to the same person, but it is not a Lok Sabha, Assembly or Council election the schema holds (Rajya Sabha or other); not recorded.`);
      continue;
    }
    const url = `${MYNETA}${r.url}`;
    const f = await fetchCand(ctx, url);
    out.push({ kind, year: kind.year, url, id: r.id, folder: r.folder, label: r.label, cand: f.cand, html: f.html });
  }
  out.sort((a, b) => a.year - b.year || a.id - b.id);
  return out;
}

async function fetchCand(ctx: Ctx, url: string) {
  const { text } = await ctx.http.text(url);
  return { url, html: text, cand: parseCandidate(text) };
}
