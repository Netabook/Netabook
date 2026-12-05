import type { Ctx, MpInfo, RosterMp } from "../lib/types.ts";
import type { Shared } from "../lib/shared.ts";
import { bestMatch, normPlace, normState, slugName, slugify } from "../lib/text.ts";
import { sameState, stateSlug } from "../lib/state.ts";
import { classifyPositions, sittingMembers } from "../parse/sansad.ts";
import { parseDelimitation } from "../parse/delimitation.ts";

export type RosterResult = { mps: MpInfo[]; skipped: string[]; stateName: string };

/** Sitting MPs of one state from Sansad, with PC number from ECI and the Union-minister flag from Sansad's positions. */
export async function buildRoster(ctx: Ctx, shared: Shared, slug: string): Promise<RosterResult> {
  const list = await shared.sansadList();
  const rows = list.filter((m) => stateSlug(m.stateName) === slug || sameState(m.stateName, slug.replace(/-/g, " ")));
  if (!rows.length) throw new Error(`no Lok Sabha members found for state "${slug}" (Sansad state names: ${[...new Set(list.map((m) => stateSlug(m.stateName)))].join(", ")})`);
  const stateName: string = rows[0].stateName;
  const sitting = sittingMembers(rows, stateName);
  const eci = await shared.eci();
  const pcs = eci.pcs.filter((p) => normState(p.stateName) === normState(stateName));

  const ids = new Map<string, number>();
  const mps: MpInfo[] = [];
  const skipped: string[] = [];
  for (const m of sitting) {
    const name: string = m.mpFirstLastName;
    let pc = pcs.find((p) => normPlace(p.name) === normPlace(m.constName)) ?? bestMatch(m.constName, pcs, (p) => p.name, 0.85);
    let pcNumber = pc?.number;
    if (!pcNumber) {
      const d = parseDelimitation(await shared.delimitationText(), stateName).find((x) => normPlace(x.name) === normPlace(m.constName));
      pcNumber = d?.number;
    }
    if (!pcNumber) { skipped.push(`${name} (${m.constName}): PC number not found in ECI report 32 or the delimitation order`); continue; }
    let id = slugName(name);
    if (ids.has(id)) id = `${id}-${slugify(m.constName)}`;
    ids.set(id, 1);
    const pos = await ctx.http.json<{ period: string; positionHeld: string }[]>(`https://sansad.in/api_ls/member/positionHeld?mpCode=${m.mpsno}&locale=en`);
    const roles = classifyPositions(pos.map((p) => ({ text: p.positionHeld, period: p.period })));
    const roster: RosterMp = {
      mp_id: id,
      name,
      pc_number: pcNumber,
      constituency: m.constName,
      party: m.partySname,
      union_minister: roles.isUnionMinister,
      verified: false,
    };
    mps.push({ roster, state: slug, stateName, sansadCode: m.mpsno, sansadList: m });
  }
  mps.sort((a, b) => a.roster.pc_number - b.roster.pc_number);
  return { mps, skipped, stateName };
}

/** --mp accepts the mp_id or the Sansad code. */
export function pickMps(all: MpInfo[], sel?: string): MpInfo[] {
  if (!sel) return all;
  const hit = all.filter((m) => m.roster.mp_id === sel || String(m.sansadCode) === sel);
  if (!hit.length) throw new Error(`--mp ${sel}: not found among ${all.length} sitting MPs of this state (use mp_id or Sansad code)`);
  return hit;
}
