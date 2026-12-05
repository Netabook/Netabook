import type { Ctx, MpInfo } from "../lib/types.ts";
import type { Shared } from "../lib/shared.ts";
import { Gaps, fact } from "../lib/fact.ts";
import { eciDelim, eciR32 } from "../lib/sources.ts";
import { collapse, normPlace, slugify } from "../lib/text.ts";
import { parseDelimitation } from "../parse/delimitation.ts";
import { findEciPc } from "./basics.ts";

export function pcId(constituency: string) {
  return slugify(constituency.replace(/\((SC|ST)\)/gi, ""));
}

/** Constituency file: assembly segments and districts from the ECI Delimitation Order 2008. Fails soft when the text layout is not understood. */
export async function constituencyStage(ctx: Ctx, shared: Shared, mp: MpInfo, gaps: Gaps): Promise<{ pc_id: string; doc: Record<string, unknown> } | null> {
  const today = ctx.today;
  const pc = await findEciPc(shared, mp);
  const text = await shared.delimitationText();
  const list = parseDelimitation(text, mp.stateName);
  const hit = list.find((d) => d.number === mp.roster.pc_number && normPlace(d.name) === normPlace(mp.sansadList.constName));
  const looked = [eciDelim("the Delimitation Order, 2008").url];
  if (!hit) {
    gaps.add("constituency", "assembly segments and districts", looked, `The ECI Delimitation Order text for ${mp.stateName} could not be parsed into a PC ${mp.roster.pc_number} '${mp.sansadList.constName}' entry (this tool reads the 'Table A / Table B' layout; ${list.length} constituencies were parsed). The constituency file is not written.`);
    return null;
  }
  if (!hit.segments.length || hit.segments.some((s) => !s.district)) {
    gaps.add("constituency", "assembly segments and districts", looked, `Segments of PC ${hit.number} could not all be matched to a district in Table A (${hit.segments.map((s) => `${s.number}:${s.district || "?"}`).join(", ")}). The constituency file is not written.`);
    return null;
  }
  const districts: string[] = [];
  for (const s of hit.segments) if (!districts.includes(s.district)) districts.push(s.district);
  const pdfPages = hit.pdfPagesA.length ? `PDF page${hit.pdfPagesA.length > 1 ? "s" : ""} ${hit.pdfPagesA.join(", ")}` : "";
  const bLoc = `Schedule, ${mp.stateName} parliamentary constituencies, entry ${hit.number} (PDF page ${hit.pdfPageB})`;
  const aLoc = `PC ${hit.number} entry (PDF page ${hit.pdfPageB}); segment districts from Table A (${pdfPages})`;
  const asOf = "2008";
  const doc: Record<string, unknown> = {
    pc_id: pcId(hit.name),
    state: mp.state,
    number: fact(hit.number, eciDelim(bLoc), asOf, today),
    name: fact(hit.name, eciDelim(bLoc), asOf, today),
    reservation: pc
      ? fact(pc.reservation, eciR32(`Sheet ${pc.sheet} header '${pc.name}-${pc.reservation}'`), "2024-06-04", today)
      : fact(hit.reservation, eciDelim(bLoc), asOf, today),
    assembly_segments: fact(hit.segments.map((s) => ({ number: s.number, name: s.name, district: s.district })), eciDelim(aLoc), asOf, today, {
      note: "Segment names as spelled in the 2008 order. Districts are the 2008 district names under which each segment is listed.",
    }),
    districts: fact(districts, eciDelim(aLoc), asOf, today),
  };
  return { pc_id: doc.pc_id as string, doc };
}

export { collapse };
