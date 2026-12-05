import type { Ctx, MpInfo, Src } from "../lib/types.ts";
import type { Shared } from "../lib/shared.ts";
import { Gaps, fact } from "../lib/fact.ts";
import { DISHA_PDF } from "../lib/sources.ts";
import { collapse, normPlace, tokensCompatible } from "../lib/text.ts";
import { dishaRole, parseDishaState } from "../parse/disha.ts";

export async function dutiesStage(ctx: Ctx, shared: Shared, mp: MpInfo, gaps: Gaps): Promise<Record<string, unknown> | null> {
  const today = ctx.today;
  const name = mp.sansadList.mpFirstLastName as string;
  const { text, lastModified } = await shared.disha();
  const rows = parseDishaState(text, mp.stateName).filter((r) => normPlace(r.constituency) === normPlace(mp.roster.constituency));
  const mine = rows.filter((r) => tokensCompatible(r.name, name) || r.name.split(" ").some((t) => name.toLowerCase().split(" ").includes(t.toLowerCase())));
  const asOf = lastModified ?? today;
  const disha: Record<string, unknown>[] = [];
  const dname = "DISHA - Members of Parliament (18th Lok Sabha) nominated as Chairperson / Co-Chairperson of District Level";
  for (const r of mine) {
    const role = dishaRole(r.role);
    const district = collapse(r.district).toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase());
    if (!role) {
      gaps.add("duties", `DISHA ${district}: ${r.role}`, [DISHA_PDF], `The list shows '${r.role}', which is not a role the schema holds (chair, co_chair, member); not recorded.`);
      continue;
    }
    const s = (loc: string): Src => ({ name: dname, url: DISHA_PDF, tier: 1, locator: loc });
    disha.push({
      district: fact(district, s(`${mp.stateName}, PDF page ${r.page}, row ${r.districtNo} (${r.district})`), asOf, today, { note: "as_of is the Last-Modified date of the PDF as served by disha.gov.in; the list carries no date of its own." }),
      role: fact(role, s(`${mp.stateName}, PDF page ${r.page}, row ${r.districtNo} (${r.district}), constituency column '${r.constituency}'`), asOf, today),
      meetings: [],
    });
  }
  gaps.add("duties", "DISHA district committee meetings held (per year, of 4 expected)", [DISHA_PDF, "https://erp.disha.gov.in/compliancepublic"], "Parked: the meeting data is per district per quarter, not per MP, and cannot be attributed to one MP (docs/parked.md item 2). meetings is left empty.");
  gaps.add("duties", "SAGY villages adopted (all phases)", ["https://saanjhi.dord.gov.in/NationalReport.aspx"], "The public SAGY portal lists gram panchayats by state, district and block but does not name the adopting MP; MP-wise data is behind logins (docs/parked.md item 13). Not recorded.");
  if (!disha.length) {
    gaps.add("duties", "DISHA chair / co-chair roles", [DISHA_PDF], `No row with constituency '${mp.roster.constituency}' and a name matching '${name}' was found in the ${mp.stateName} section of the DISHA list.`);
    return null;
  }
  return { disha };
}
