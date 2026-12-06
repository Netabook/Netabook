import { describe, expect, it } from "vitest";
import { paiseOnPage } from "../tools/ingest/audit.ts";
import { parsePeriod, classifyPositions } from "../tools/ingest/parse/sansad.ts";
import { parseCandidate } from "../tools/ingest/parse/myneta.ts";
import { buildCases, caseGapReason } from "../tools/ingest/stages/affidavits.ts";
import { Gaps } from "../tools/ingest/lib/fact.ts";

describe("audit: paise check", () => {
  it("flags paise only when every occurrence of the figure carries paise", () => {
    expect(paiseOnPage("24,92,001", "Totals (Calculated) Rs 24,92,001.16")).toBe("16");
  });
  it("does not flag when the affidavit row shows the plain figure and another row shows paise", () => {
    expect(paiseOnPage("24,92,001", "Gross Total Value (as per Affidavit) Rs 24,92,001 Totals Rs 24,92,001.16")).toBeUndefined();
  });
  it("does not flag a plain figure", () => {
    expect(paiseOnPage("24,92,001", "Rs 24,92,001 ")).toBeUndefined();
  });
});

describe("Sansad periods", () => {
  it("reads unambiguous forms", () => {
    expect(parsePeriod("May, 2014")).toMatchObject({ single: "2014-05" });
    expect(parsePeriod("22 Jul. 2010")).toMatchObject({ single: "2010-07-22" });
    expect(parsePeriod("30/04/2007")).toMatchObject({ single: "2007-04-30" });
    expect(parsePeriod("26-Sep-2024 onwards")).toMatchObject({ from: "2024-09-26", open: true });
    expect(parsePeriod("23-Nov-2024 -")).toMatchObject({ from: "2024-11-23", open: true });
    expect(parsePeriod("12 July 2012 – 12 Jan. 2016")).toMatchObject({ from: "2012-07-12", to: "2016-01-12" });
  });
  it("does not read ambiguous or compound text", () => {
    for (const t of ["Jun-20", "", "1994-99", "2004-06", "2004-2006 and 2011-2016", "04/05/2007", "1985 and 1991-2006"]) expect(parsePeriod(t), t).toBeNull();
  });
  it("records one full or month-level date as 'from' only; a bare year stays a gap", () => {
    const r = classifyPositions([
      { text: "Member, Standing Committee on Energy", period: "31 Aug. 2009" },
      { text: "Member, Railway Convention Committee", period: "1996" },
      { text: "Member, Committee on Papers Laid on the Table", period: "" },
    ]);
    expect(r.singleDate).toEqual([expect.objectContaining({ office: "Member, Standing Committee on Energy", from: "2009-08-31" })]);
    expect(r.earlier).toEqual([]);
    expect(r.unparsed.map((u) => u.text)).toEqual(["Member, Railway Convention Committee", "Member, Committee on Papers Laid on the Table"]);
  });
  it("reads 'Elected to 17 th Lok Sabha' and bye-election wording", () => {
    const r = classifyPositions([
      { text: "Elected to 17 th Lok Sabha", period: "May 2019" },
      { text: "Re-elected to 16 th Lok Sabha (Two Terms)", period: "May, 2014" },
      { text: "Elected in bye-election to 18th Lok Sabha", period: "23-Nov-2024 -" },
    ]);
    expect([...r.terms]).toEqual([[17, "2019-05"], [16, "2014-05"], [18, "2024-11-23"]]);
    expect(r.unparsed).toEqual([]);
  });
  it("splits 'Member of the Committee on X' without a comma", () => {
    const r = classifyPositions([{ text: "Chairperson of the Committee on External Affairs", period: "26-Sep-2024 onwards" }]);
    expect(r.current[0]).toMatchObject({ role: "Chairperson", body: "Committee on External Affairs", from: "2024-09-26" });
  });
});

const page = (rows: string) => `<h3>Details of Criminal Cases</h3>
<ul><li>4 charges related to Punishment for Rioting (IPC Section-147)<br><li>1 charges related to Public nuisance (IPC Section-283)<br></ul>
<h3>Cases where Pending</h3><table id=cases>
<tr><td>Serial No.</td><td>FIR No.</td><td>Case No.</td><td>Court</td><td>IPC Sections Applicable</td><td>Other Details / Other Acts / Sections Applicable</td><td>Charges Framed</td></tr>
${rows}</table> Disclaimer`;
const src = (loc: string) => ({ name: "n", url: "https://x", tier: 2, locator: loc }) as any;

describe("criminal cases", () => {
  it("records a case with only an FIR number (empty Case No. column) and keeps Other Acts text as a note", () => {
    const cand = parseCandidate(page(`<tr><td>1</td><td>54/2017, Aluva PS</td><td></td><td></td><td>147, 283</td><td>Section 62 Metro Act</td><td>No</td></tr>`));
    const gaps = new Gaps();
    const b = buildCases(cand, src, "2019", "2026-12-05", gaps, "LS 2019", "https://x");
    expect(b.items).toHaveLength(1);
    expect((b.items[0] as any).value.case_number).toBe("FIR 54/2017, Aluva PS");
    expect((b.items[0] as any).note).toContain("Section 62 Metro Act");
  });
  it("gap reason names what is actually missing", () => {
    const cand = parseCandidate(page(`<tr><td>1</td><td>802/2021, Museum PS</td><td></td><td></td><td></td><td>Section- 4(2) (e), 5 Kerala Epidemic Disease Ordinance 2021</td><td>No</td></tr>
<tr><td>2</td><td></td><td></td><td></td><td>147, 999</td><td></td><td>No</td></tr>`));
    const [a, b] = cand.cases;
    expect(caseGapReason(a, [], cand.sectionDescriptions)).toContain("'IPC Sections Applicable' cell is empty");
    expect(caseGapReason(a, [], cand.sectionDescriptions)).toContain("other Acts");
    const r = caseGapReason(b, ["147", "999"], cand.sectionDescriptions);
    expect(r).toContain("no case number and no FIR number");
    expect(r).toContain("no description for section(s) 999");
  });
});
