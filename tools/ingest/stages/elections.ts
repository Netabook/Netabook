import type { Ctx, MpInfo } from "../lib/types.ts";
import type { Shared } from "../lib/shared.ts";
import { Gaps, fact } from "../lib/fact.ts";
import { eciR32, eciR33, mynetaDoc } from "../lib/sources.ts";
import { nameTokens, normPlace, tokensCompatible, similarity } from "../lib/text.ts";
import { winnerRow } from "../parse/eci.ts";
import { findEciPc } from "./basics.ts";
import type { MynetaElection } from "./myneta.ts";
import { constituencyLabel } from "./affidavits.ts";

/** Fuzzy name agreement for the same person spelt differently (Srinivasa/Srinivas). */
export function sameWinner(a: string, b: string): boolean {
  if (tokensCompatible(a, b)) return true;
  const ta = nameTokens(a), tb = nameTokens(b);
  const [s, l] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  return s.length > 0 && s.every((t) => l.some((u) => similarity(t, u) >= 0.82 || (t.length === 1 && u.startsWith(t)) || (u.length === 1 && t.startsWith(u))));
}

export async function electionsStage(ctx: Ctx, shared: Shared, mp: MpInfo, profile: MynetaElection[], gaps: Gaps): Promise<Record<string, unknown> | null> {
  const today = ctx.today;
  const items: Record<string, unknown>[] = [];
  const pc = await findEciPc(shared, mp);
  const eci = await shared.eci();
  const name = mp.sansadList.mpFirstLastName as string;
  if (!pc) {
    gaps.add("elections", "2024 result", [], "Constituency not found in ECI Statistical Report 32.");
  } else if (!pc.winner || !sameWinner(pc.winner.candidate, name)) {
    gaps.add("elections", "2024 result", [`ECI Report 32 sheet ${pc.sheet}`], `ECI lists the 2024 winner of ${pc.name} as '${pc.winner?.candidate ?? "none"}', which does not match Sansad's '${name}' (by-election, resignation or spelling difference); not recorded.`);
  } else {
    const w = winnerRow(eci.rows33, pc);
    const loc = `Sheet ${pc.sheet} (${pc.stateName}, ${pc.name}-${pc.reservation}): Electors Total, Polling Percentage, NOTA, Result Winner, Margin`;
    const value: Record<string, unknown> = { year: 2024, house: "lok_sabha", constituency: pc.name, party: w.row?.party ?? mp.sansadList.partySname, result: "won" };
    if (w.row) { value.votes = w.row.votes; value.vote_pct = w.row.pctValid; }
    if (pc.margin !== undefined) value.margin = pc.margin;
    value.position = 1;
    if (pc.turnoutPct !== undefined) value.turnout_pct = pc.turnoutPct;
    if (pc.electors !== undefined) value.electors = pc.electors;
    if (pc.nota !== undefined) value.nota_votes = pc.nota;
    const note = w.row
      ? `Votes (${w.row.votes}) and vote share over total valid votes polled (${w.row.pctValid}%) from Statistical Report 33 (${eciR33("").url}), row ${pc.stateName} / ${pc.name} / ${w.row.candidate}. Position 1 = 'Winner' row in Report 32.`
      : `Votes and vote share not recorded: ${w.problem}. Position 1 = 'Winner' row in Report 32.`;
    items.push(fact(value, eciR32(loc), "2024-06-04", today, { note }));
    if (!w.row) gaps.add("elections", "2024 votes and vote share", [eciR33("").url], w.problem ?? "Report 33 row not found.");
  }
  for (const e of profile) {
    if (e.year === 2024 && e.kind.house === "lok_sabha") continue;
    const cand = e.cand;
    const house = e.kind.house === "council" ? "council" : e.kind.house === "assembly" ? "assembly" : "lok_sabha";
    const cons = constituencyLabel(cand.constituency);
    const label = house === "lok_sabha" ? `Lok Sabha ${e.year}` : e.label;
    items.push(
      fact(
        { year: e.year, house, constituency: cons, party: cand.party, result: cand.winner ? "won" : "lost" },
        mynetaDoc(label, name, cons, e.url, `Candidate header: ${cand.winner ? "(Winner)" : "(no Winner mark)"}`),
        String(e.year),
        today,
        { note: `Votes, vote share, margin, turnout, electors and NOTA not recorded: the ECI statistical report for this election is not read by this tool (see gaps.yaml).` },
      ),
    );
  }
  if (profile.some((e) => e.year !== 2024))
    gaps.add("elections", "votes, vote %, margin, turnout, electors, NOTA for elections before 2024", ["https://old.eci.gov.in/", "https://results.eci.gov.in/"], "ECI's earlier statistical reports are on old.eci.gov.in, which refuses the connection; results.eci.gov.in does not serve these years. Only the result (won/lost) from MyNeta is recorded.");
  gaps.add("elections", "Assembly or Council elections contested, if not linked by MyNeta", ["https://www.myneta.info/"], "Only elections that MyNeta (ADR) links to the same person are recorded; an election MyNeta does not link would be missed, so absence is not confirmed.");
  items.sort((a, b) => ((a.value as any).year as number) - ((b.value as any).year as number)).reverse();
  return items.length ? { elections: items } : null;
}

export { normPlace };
