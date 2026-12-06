import type { Ctx, MpInfo, Src } from "../lib/types.ts";
import { Gaps, fact, inr } from "../lib/fact.ts";
import { mynetaDoc } from "../lib/sources.ts";
import { collapse } from "../lib/text.ts";
import { formatIndian } from "../lib/num.ts";
import type { MynetaElection } from "./myneta.ts";
import type { AssetRow, Candidate, ParsedCase } from "../parse/myneta.ts";

/** "DHARWAD (SC)" -> "Dharwad"; mixed-case labels are kept. */
export function constituencyLabel(raw: string): string {
  const s = collapse(raw.replace(/\((SC|ST|GEN)\)/gi, ""));
  return s === s.toUpperCase() ? s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase()) : s;
}

/** "Bachelor Of Engineering, Civil, University X, Bengaluru, 1985" -> qualification text without the trailing year, and the year. */
export function splitEducation(text: string): { qualification: string; year?: string } {
  const t = collapse(text);
  const m = t.match(/^(.*?)[\s,(]*(?:in\s+)?((?:19|20)\d{2})\)?\.?$/i);
  if (m && m[1].trim()) return { qualification: m[1].trim().replace(/[,\s]+$/, ""), year: m[2] };
  return { qualification: t };
}

const MOV = ["cash", "bank_deposits", "investments", "vehicles", "jewellery", "other"] as const;
export type MovCat = (typeof MOV)[number];

/** Movable-asset row label -> breakdown category; rows not mapped are listed in a note, never added in. */
export function movableCategory(label: string): MovCat | "unmapped" {
  if (/^Cash/i.test(label)) return "cash";
  if (/^Deposits/i.test(label)) return "bank_deposits";
  if (/^Bonds/i.test(label)) return "investments";
  if (/^Motor/i.test(label)) return "vehicles";
  if (/^Jewel/i.test(label)) return "jewellery";
  if (/^Other assets/i.test(label)) return "other";
  return "unmapped";
}

const rawAmount = (row: AssetRow) => row.rawTotal.replace(/^Rs\.?\s*/i, "").trim();
const r2 = (n: number) => Math.round(n * 100) / 100;

export function movableBreakdown(rows: AssetRow[]): { cats: Partial<Record<MovCat, number>>; nil: string[]; unmapped: string[] } {
  const cats: Partial<Record<MovCat, number>> = {};
  const nil: string[] = [];
  const unmapped: string[] = [];
  for (const r of rows) {
    if (/^(Gross Total|Totals?\b)/i.test(r.label)) continue;
    const c = movableCategory(r.label);
    if (c === "unmapped") {
      if (r.total !== null && r.total !== 0) unmapped.push(`${r.label.replace(/ \*\*.*/, "")}: ${rawAmount(r)}`);
      continue;
    }
    if (r.total === null) continue;
    if (r.total === 0) nil.push(c);
    else cats[c] = r.total;
  }
  return { cats, nil, unmapped };
}

function splitCaseNumber(c: ParsedCase): { caseNumber: string; dateNote?: string } | null {
  if (c.caseNumber) return { caseNumber: c.caseNumber };
  // The page has a Case No. column that is empty for this row: the only identifier declared is the FIR; the
  // 'Other Details' cell then holds other Acts, not a case number.
  if (c.caseNoColumn && c.fir) return { caseNumber: `FIR ${c.fir}` };
  if (c.caseNoColumn) return null;
  if (!c.otherDetails) return null;
  const parts = c.otherDetails.split(",").map((p) => p.trim()).filter(Boolean);
  const date = parts.find((p) => /^Date\b/i.test(p));
  const rest = parts.filter((p) => !/^Date\b/i.test(p));
  return rest.length ? { caseNumber: rest.join(", "), dateNote: date } : null;
}

/** Why a case row cannot be recorded; worded from what the page actually shows. */
export function caseGapReason(c: ParsedCase, keys: string[], descs: Record<string, unknown>, heading = c.heading): string {
  const why: string[] = [];
  if (!c.caseNumber && !c.fir && (c.caseNoColumn || !c.otherDetails)) why.push("the row shows no case number and no FIR number");
  if (!keys.length) why.push(`the 'IPC Sections Applicable' cell is empty${c.otherDetails ? `; the only sections declared are other Acts ('${collapse(c.otherDetails)}'), which have no description on the page` : ""}`);
  else {
    const missing = keys.filter((k) => !descs[k]);
    if (missing.length) why.push(`the page gives no description for section(s) ${missing.join(", ")}`);
  }
  return `MyNeta lists a case under '${heading}' (sections: ${collapse(c.sectionsText || "none") }) but ${why.join("; ") || "it could not be read"}. Descriptions must come from India Code. Only the count is recorded.`;
}

export function buildCases(cand: Candidate, src: (loc: string) => Src, year: string, today: string, gaps: Gaps, label: string, url: string) {
  const items: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  const convictedRows = cand.cases.filter((c) => /convicted/i.test(c.heading));
  const pendingRows = cand.cases.filter((c) => !/convicted/i.test(c.heading));
  for (const c of cand.cases) {
    const cn = splitCaseNumber(c);
    const keys = c.sectionsText.split(/[\s,]+(?:and\s+)?/).map((s) => s.trim()).filter((s) => s && s.toLowerCase() !== "and");
    const secs = keys.map((k) => ({ k, d: cand.sectionDescriptions[k] }));
    if (!cn || !keys.length || secs.some((s) => !s.d)) {
      gaps.add("affidavits", `${label} case ${c.serial}: sections and description`, [url, "https://www.indiacode.nic.in/"], caseGapReason(c, keys, cand.sectionDescriptions));
      continue;
    }
    const dedupe = `${cn.caseNumber}|${c.court ?? ""}|${keys.join(",")}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    const noteBits: string[] = [];
    if (c.fir) noteBits.push(`FIR No. as declared: '${c.fir}'.`);
    if (cn.dateNote) noteBits.push(`Declared as '${cn.dateNote}'.`);
    if (c.chargesFramed === undefined) noteBits.push(`Listed by MyNeta under '${c.heading}'; charges framed not stated.`);
    else if (c.chargesFramed !== null) noteBits.push(`Charges framed: '${c.chargesFramed ? "Yes" : "No"}'.`);
    if (c.otherDetails && (c.caseNumber || c.caseNoColumn)) noteBits.push(`Other Details / Other Acts as declared: '${c.otherDetails}'.`);
    noteBits.push("Descriptions are MyNeta's wording of the sections.");
    const value: Record<string, unknown> = { case_number: cn.caseNumber };
    if (c.court) value.court = c.court;
    value.sections = secs.map((s) => ({ act: s.d!.act, section: s.k, description: s.d!.description }));
    value.charges_framed = c.chargesFramed === undefined ? null : c.chargesFramed;
    value.status = /convicted/i.test(c.heading) ? "convicted" : "pending";
    if (c.punishment) value.sentence = c.punishment;
    items.push(fact(value, src(`Details of Criminal Cases: ${c.heading}, serial ${c.serial}`), year, today, { note: noteBits.join(" ") }));
  }
  return { items, pendingRows: pendingRows.length, convictedRows: convictedRows.length };
}

export function affidavitsStage(ctx: Ctx, mp: MpInfo, profile: MynetaElection[], gaps: Gaps): Record<string, unknown> | null {
  const today = ctx.today;
  const name = mp.sansadList.mpFirstLastName as string;
  const affidavits: Record<string, unknown>[] = [];
  const totals: { total: number; year: number }[] = [];
  for (const e of profile) {
    const c = e.cand;
    const year = String(e.year);
    const house = e.kind.house === "council" ? "council" : e.kind.house === "assembly" ? "assembly" : "lok_sabha";
    const cons = constituencyLabel(c.constituency);
    const label = house === "lok_sabha" ? `Lok Sabha ${e.year}` : e.label;
    const src = (locator?: string): Src => mynetaDoc(label, name, cons, e.url, locator);
    const A: Record<string, unknown> = { election_year: e.year, house, constituency: cons, document: src() };
    const tag = `${label} (${cons})`;

    // education
    if (c.education?.text) {
      const ed = splitEducation(c.education.text);
      A.education = fact({ qualification: ed.qualification, ...(ed.year ? { year: ed.year } : {}) }, src("Educational Details"), year, today, {
        note: `Declared: '${c.education.text}'.${c.education.category ? ` MyNeta category: ${c.education.category}.` : ""}`,
      });
    } else {
      gaps.add("affidavits", `${tag} education`, [e.url], "Education is not shown on the MyNeta page; the affidavit is not written without it (the schema requires education).");
      continue;
    }
    if (c.selfProfession) A.occupation_self = fact(c.selfProfession, src("Self Profession"), year, today);
    else gaps.add("affidavits", `${tag} occupation (self)`, [e.url], "The MyNeta page shows no self profession; occupation_self is left out.");
    if (c.spouseProfession) A.occupation_spouse = fact(c.spouseProfession, src("Spouse Profession"), year, today);
    if (c.incomeSources && (c.incomeSources.self || c.incomeSources.spouse)) {
      const t = (s?: string) => (s ? s.replace(/\.\s*$/, "") : "Not stated");
      A.income_sources = fact(`Self: ${t(c.incomeSources.self)}. Spouse: ${t(c.incomeSources.spouse)}. Dependent: ${t(c.incomeSources.dependent)}.`, src("Sources Of Income (Details)"), year, today);
    } else gaps.add("affidavits", `${tag} income sources`, [e.url], "Not shown on this MyNeta page.");

    // assets
    const assets: Record<string, unknown> = {};
    const mrow = c.movable.gross && (c.movable.gross.total ?? 0) > 0 ? c.movable.gross : c.movable.calc;
    const irow = c.immovable.marketTotal && c.immovable.marketTotal.total !== null ? c.immovable.marketTotal : c.immovable.calc;
    const total = c.assetsTotal;
    if (total === undefined) {
      gaps.add("affidavits", `${tag} total assets`, [e.url], "Assets total not found in the 'Assets & Liabilities' box; the affidavit is not written without it.");
      continue;
    }
    let mnote: string | undefined;
    if (mrow && mrow.total !== null) {
      if (mrow === c.movable.calc) mnote = (c.movable.gross ? `The 'Gross Total Value (as per Affidavit)' row shows '${c.movable.gross.rawTotal}'; the figure recorded is` : "MyNeta shows no affidavit gross-total row for this table; the figure recorded is") + ` MyNeta's '${mrow.label}'.`;
      if (irow && irow.total !== null && r2(mrow.total + irow.total) !== r2(total)) {
        const extra = `Movable (${mrow.total}) plus immovable (${irow.total}) does not equal the declared total (${total}); each figure is recorded as shown on the page.`;
        mnote = mnote ? `${mnote} ${extra}` : extra;
      }
      assets.movable = inr(mrow.total, src(`Details of Movable Assets: ${mrow.label}`), year, today, mnote);
    } else gaps.add("affidavits", `${tag} movable assets`, [e.url], "No movable-assets total could be read on the page.");
    if (irow && irow.total !== null) assets.immovable = inr(irow.total, src(`Details of Immovable Assets: ${irow.label === "Total Current Market Value of (i) to (v) (as per Affidavit)" || /^Total Current Market Value/.test(irow.label) ? "Total Current Market Value (as per Affidavit)" : irow.label}`), year, today);
    else gaps.add("affidavits", `${tag} immovable assets`, [e.url], "No immovable-assets total could be read on the page.");
    assets.total = inr(total, src("Assets & Liabilities: Assets"), year, today);
    const bd = movableBreakdown(c.movable.rows);
    if (Object.keys(bd.cats).length) {
      const ordered: Record<string, number> = {};
      for (const k of MOV) if (bd.cats[k] !== undefined) ordered[k] = bd.cats[k]!;
      const bnote =
        "Movable categories from 'Details of Movable Assets' (rows as listed on MyNeta, all holders): Cash: row i; Bank deposits: row ii; Investments: row iii (bonds, debentures, shares); Vehicles: motor vehicles; Jewellery: jewellery row; Other: other assets." +
        (bd.nil.length ? ` Declared 'Nil': ${bd.nil.join(", ")}.` : "") +
        (bd.unmapped.length ? ` Rows not mapped to a category and not included: ${bd.unmapped.join("; ")}.` : "");
      assets.breakdown = inr(0, src("Details of Movable Assets: category totals, 'Rs' total column"), year, today, bnote);
      (assets.breakdown as any).value = ordered;
    }
    A.assets = assets;

    // liabilities
    const lrow = c.liabilities.grand && c.liabilities.grand.total !== null ? c.liabilities.grand : c.liabilities.calc;
    const lval = lrow?.total ?? c.liabilitiesTotal;
    if (lval === undefined || lval === null) {
      gaps.add("affidavits", `${tag} liabilities`, [e.url], "Liabilities total not found; the affidavit is not written without it.");
      continue;
    }
    A.liabilities = inr(lval, src(`Details of Liabilities: ${lrow?.label ?? "Assets & Liabilities box"}`), year, today);
    if (c.liabilities.govtDues && c.liabilities.govtDues.total !== null)
      A.government_dues = inr(c.liabilities.govtDues.total, src(`Details of Liabilities: ${c.liabilities.govtDues.label}`), year, today, c.liabilities.govtDues.total === 0 ? "Declared 'Nil'." : undefined);

    // ITR
    if (c.itr.length) A.itr_income = c.itr.map((r) => fact({ financial_year: r.fy, ...(r.self !== undefined ? { self: r.self } : {}), ...(r.spouse !== undefined ? { spouse: r.spouse } : {}) }, src("Details of PAN and status of Income Tax return"), year, today, { unit: "inr" }));
    if (c.itrZeroes.length)
      gaps.add("affidavits", `${tag} income-tax return amounts shown as Rs 0`, [e.url], `MyNeta shows 'Rs 0' for ${c.itrZeroes.map((z) => `${z.relation} ${z.fy}`).join(", ")}; it is not clear whether declared as zero or left blank, so these values are not recorded.`);

    // cases
    const built = buildCases(c, src, year, today, gaps, tag, e.url);
    if (c.crimeCount === undefined) gaps.add("affidavits", `${tag} number of criminal cases`, [e.url], "The Crime-O-Meter count could not be read; cases are not recorded.");
    A.cases = {
      pending_count: fact(c.crimeCount ?? built.pendingRows, src(c.crimeLine && /no criminal/i.test(c.crimeLine) ? "Crime-O-Meter: No criminal cases" : "Crime-O-Meter: Number of Criminal Cases"), year, today),
      convicted_count: fact(built.convictedRows, src(built.convictedRows ? "Details of Criminal Cases: Cases where Convicted" : c.convictedNoCases ? "Cases where Convicted: No Cases" : "Details of Criminal Cases: no criminal cases"), year, today),
      items: built.items,
    };
    affidavits.push(A);
    totals.push({ total, year: e.year });
  }
  if (!affidavits.length) return null;
  const out: Record<string, unknown> = { affidavits };
  if (affidavits.length > 1) {
    out.asset_change = affidavits.slice(1).map((_, k) => {
      const i = k + 1;
      const a = (affidavits[i].assets as any).total.value as number;
      const b = (affidavits[i - 1].assets as any).total.value as number;
      return {
        value: r2(a - b),
        derived: true,
        formula: `affidavits[${i}].assets.total - affidavits[${i - 1}].assets.total (rupees, ${affidavits[i].election_year} minus ${affidavits[i - 1].election_year})`,
        inputs: [`affidavits[${i}].assets.total`, `affidavits[${i - 1}].assets.total`],
      };
    });
  }
  gaps.add("affidavits", "assets split by self / spouse / dependents (by_holder)", [], "MyNeta shows movable assets in separate columns per holder but no declared holder-wise total of all assets; forming one would require adding values, which is not recorded.");
  gaps.add("affidavits", "original ECI affidavit links", ["https://affidavit.eci.gov.in/"], "MyNeta pages do not link to the ECI affidavits; affidavit.eci.gov.in is not read by this tool.");
  return out;
}

export { formatIndian };
