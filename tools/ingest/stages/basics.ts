import type { Ctx, MpInfo, Src } from "../lib/types.ts";
import type { Shared } from "../lib/shared.ts";
import { Gaps, fact } from "../lib/fact.ts";
import { collapse, normPlace, normState, bestMatch } from "../lib/text.ts";
import { toIsoDate } from "../lib/dates.ts";
import { classifyPositions, mapGender, parseAccountUrl, parseEmails } from "../parse/sansad.ts";
import { eciR32, ordinal, prsTerm, sansadBio, sansadPositions, SANSAD } from "../lib/sources.ts";
import type { PrsIndex } from "./prs-terms.ts";
import { prsTermPagesToOffices } from "./basics-offices.ts";

export async function findEciPc(shared: Shared, mp: MpInfo) {
  const eci = await shared.eci();
  const pcs = eci.pcs.filter((p) => normState(p.stateName) === normState(mp.stateName));
  return pcs.find((p) => normPlace(p.name) === normPlace(mp.sansadList.constName)) ?? bestMatch(mp.sansadList.constName, pcs, (p) => p.name, 0.85);
}

export async function basicsStage(ctx: Ctx, shared: Shared, prs: PrsIndex, mp: MpInfo, gaps: Gaps): Promise<Record<string, unknown>> {
  const code = mp.sansadCode;
  const today = ctx.today;
  const detail = await ctx.http.json<any>(`${SANSAD}/api_ls/member/${code}?locale=en`);
  const displayName: string = detail.firstLastName ?? mp.sansadList.mpFirstLastName;
  const bio = (loc: string): Src => sansadBio(displayName, code, loc);
  const out: Record<string, unknown> = { mp_id: mp.roster.mp_id };

  out.name = fact(displayName, bio("Name"), "2024-06", today, detail.fullName && detail.fullName !== displayName ? { note: `Sansad lists the member as '${collapse(detail.fullName)}'.` } : {});

  // gender: Sansad's members list (the biography has no gender field)
  const listUrl = `${SANSAD}/api_ls/member?loksabha=18&searchText=${encodeURIComponent(detail.lastName ?? displayName.split(" ").pop() ?? displayName)}&page=1&size=20&locale=en`;
  let g = mapGender(String(mp.sansadList.gender ?? ""));
  try {
    const l = await ctx.http.json<any>(listUrl);
    const row = (l.membersDtoList as any[]).find((r) => r.mpsno === code);
    if (row) g = mapGender(String(row.gender ?? ""));
  } catch { /* the full list already gave a value */ }
  if (g) out.gender = fact(g, { name: "Sansad, Lok Sabha members list (18th Lok Sabha)", url: listUrl, tier: 1, locator: "gender field" }, "2024-06", today);
  else gaps.add("basics", "gender", [listUrl], "Sansad lists no gender for this member.");

  const dob = toIsoDate(String(detail.dateOfBirth ?? ""));
  if (dob) out.date_of_birth = fact(dob, bio(`Date of birth: ${detail.dateOfBirth}`), dob, today);
  else gaps.add("basics", "date of birth", [`${SANSAD}/api_ls/member/${code}?locale=en`], "Sansad shows no readable date of birth.");

  out.party = fact(detail.partyFname ?? mp.sansadList.partyFname, bio(`Party: ${detail.partyFname} (${detail.partySname})`), "2024-06", today);

  const pc = await findEciPc(shared, mp);
  const cons: Record<string, unknown> = { name: fact(detail.constituency ?? mp.sansadList.constName, bio("Constituency"), "2024-06", today) };
  if (pc) {
    const sheetLoc = (extra: string) => `Sheet ${pc.sheet} (State code ${pc.stateCode} ${pc.stateName}, PC ${pc.number})${extra}`;
    cons.number = fact(pc.number, eciR32(sheetLoc(`; header '${pc.name}-${pc.reservation}'`)), "2024-06-04", today);
    cons.reservation = fact(pc.reservation, eciR32(`Sheet ${pc.sheet} header 'Constituency Name & Code: ${pc.name}-${pc.reservation}'`), "2024-06-04", today, {
      note: mp.sansadList.categoryCode && /\((SC|ST)\)/.test(mp.sansadList.categoryCode) ? `Sansad members list also shows categoryCode '${collapse(mp.sansadList.categoryCode)}' for this member.` : undefined,
    });
  } else {
    const res = /\((SC|ST)\)/.exec(String(mp.sansadList.categoryCode ?? ""))?.[1] ?? "GEN";
    cons.reservation = fact(res, { name: "Sansad, Lok Sabha members list (18th Lok Sabha)", url: listUrl, tier: 1, locator: "categoryCode" }, "2024-06", today);
    gaps.add("basics", "constituency number and ECI reservation", [], "Constituency not found in ECI Statistical Report 32; reservation taken from Sansad's categoryCode.");
  }
  out.constituency = cons;
  out.house = "lok_sabha";
  out.lok_sabha = 18;
  const profile = `${SANSAD}/ls/members/biography/${code}?from=members`;
  out.official_profile = fact(profile, { name: "Sansad, Lok Sabha member biography", url: profile, tier: 1 }, "2024-06", today);

  // official accounts: only if Sansad lists a working-looking account URL
  const accounts: Record<string, unknown>[] = [];
  for (const [field, label] of [["twitter", "X/Twitter"], ["facebook", "Facebook"]] as const) {
    const u = parseAccountUrl(detail[field]);
    if (u) accounts.push(fact(u, bio(`${label} field`), "2024-06", today));
  }
  if (accounts.length) out.official_accounts = accounts;
  else {
    const odd = [detail.twitter, detail.facebook].map((x: string) => collapse(x ?? "")).filter(Boolean);
    gaps.add("basics", "official X/Twitter and Facebook accounts", [`${SANSAD}/api_ls/member/${code}?locale=en`],
      odd.length
        ? `Sansad's social fields hold ${odd.map((x: string) => `'${x}'`).join(" and ")}, which are not working account URLs. No account URL is named on another tier 1/2 page, so official_accounts is not listed and no tier 3 source is used.`
        : "Sansad's social fields are blank and no other tier 1/2 page names an account, so official_accounts is not listed.");
  }

  // positions held: earlier offices, current roles
  const posUrl = `${SANSAD}/api_ls/member/positionHeld?mpCode=${code}&locale=en`;
  const pos = await ctx.http.json<{ period: string; positionHeld: string }[]>(posUrl);
  const roles = classifyPositions(pos.map((p) => ({ text: p.positionHeld, period: p.period })));
  const posSrc = (r: { text: string; period: string }): Src => sansadPositions(displayName, code, `Positions held: '${r.text}', period '${collapse(r.period)}'`);

  const terms = await prs.forMp(mp);
  const earlier: Record<string, unknown>[] = prsTermPagesToOffices(terms, today, mp.sansadList.constName, roles.terms, displayName, code);
  for (const e of roles.earlier)
    earlier.push(fact({ office: e.office, from: e.from, to: e.to }, posSrc(e), e.to ?? e.from, today));
  for (const e of roles.singleDate)
    earlier.push(fact({ office: e.office, from: e.from }, posSrc(e), e.from, today, { note: `Sansad gives one date ('${collapse(e.period)}') and no end date for this position; it is recorded as the 'from' date as listed, and no end date is stated.` }));
  earlier.sort((a, b) => String((b.value as any).from).localeCompare(String((a.value as any).from)));
  // keep Sansad "elected to" rows after the PRS ones; offices newest first
  out.earlier_offices = earlier;

  out.current_roles = roles.current.map((r) =>
    fact({ role: r.role, body: r.body }, posSrc(r), r.from, today, { note: "Sansad lists no end date for this position." }),
  );
  for (const x of roles.openMinisterial)
    gaps.add("basics", `ministerial tenure end date: ${collapse(x.text)}`, [posUrl], `Sansad gives '${collapse(x.period)}' with no end date and a later ministerial entry exists; no end date is recorded.`);
  for (const x of roles.unparsed)
    gaps.add("basics", `position not recorded: ${collapse(x.text)}`, [posUrl], `Sansad period '${collapse(x.period)}': ${x.why}, so term and dates are unknown.`);

  // contact
  const emails = parseEmails(detail.email);
  const contact: Record<string, unknown> = {};
  if (emails.length) {
    const pick = emails.find((e) => /@mpls\.sansad\.in$/i.test(e)) ?? emails[0];
    const others = emails.filter((e) => e !== pick);
    contact.email = fact(pick, bio("E-mail"), today, today, { note: others.length ? `Sansad also lists ${others.join(", ")}.` : undefined });
  }
  const addr = collapse([detail.presentFaddr, detail.presentLaddr].filter(Boolean).join(" "));
  if (addr) contact.address = fact(addr, bio("Present address"), today, today);
  if (Object.keys(contact).length) out.contact = contact;

  gaps.add("basics", "name in Kannada or another regional language", [`${SANSAD}/api_ls/member/${code}?locale=en`], "Not shown on any page this tool reads (Sansad English profile).");
  return out;
}
