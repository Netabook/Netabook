/**
 * ECI 2024 Statistical Reports, parsed from row arrays (one array per sheet row, as the xlsx package gives them).
 * Report 32: Constituency Data Summary (one sheet per PC, "S10-11").  Report 33: Constituency Wise Detailed Result.
 */

export type EciPc = {
  sheet: string;
  stateName: string;
  stateCode: string;
  number: number;
  name: string;
  reservation: "GEN" | "SC" | "ST";
  electors?: number;
  turnoutPct?: number;
  nota?: number;
  winner?: { party: string; candidate: string; votes: number };
  runnerUp?: { party: string; candidate: string; votes: number };
  margin?: number;
};

const filled = (row: unknown[]) => row.filter((c) => c !== "" && c !== null && c !== undefined);
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && /^[\d.,]+$/.test(v.trim()) ? Number(v.replace(/,/g, "")) : undefined);
const lastNum = (cells: unknown[]) => [...cells].reverse().map(num).find((n) => n !== undefined);

export function parseReport32Sheet(sheet: string, rows: unknown[][]): EciPc | null {
  const m = sheet.match(/^([SU]\d+)-(\d+)$/);
  if (!m) return null;
  const head = rows.slice(0, 4).map(filled).find((c) => c[0] === "State/UT & Code");
  if (!head || head.length < 4) return null;
  const st = String(head[1]).match(/^(.*)-([SU]\d+)$/);
  const pc = String(head[3]).match(/^(.*)-(GEN|SC|ST)$/);
  if (!st || !pc) return null;
  const out: EciPc = { sheet, stateName: st[1].trim(), stateCode: st[2], number: Number(m[2]), name: pc[1].trim(), reservation: pc[2] as EciPc["reservation"] };
  let section = "";
  for (const row of rows) {
    const c = filled(row);
    if (!c.length) continue;
    const label = String(c[0]).trim();
    if (c.length === 1 && /^[A-Z ]+$/.test(label)) { section = label; continue; }
    if (section === "ELECTORS" && label === "Total") out.electors = lastNum(c.slice(1));
    else if (label === "POLLING PERCENTAGE") out.turnoutPct = num(c[1]);
    else if (/^Votes Polled for 'NOTA'/.test(label)) out.nota = num(c[1]);
    else if (label === "Winner" && c.length >= 4) out.winner = { party: String(c[1]), candidate: String(c[2]).trim(), votes: Number(c[3]) };
    else if (label === "Runner-Up" && c.length >= 4) out.runnerUp = { party: String(c[1]), candidate: String(c[2]).trim(), votes: Number(c[3]) };
    else if (label === "Margin") out.margin = num(c[1]);
  }
  return out;
}

export type EciRow = { state: string; pc: string; candidate: string; party: string; votes: number; pctValid: number; pctPolled: number; electors: number; validVotes: number };

/** Report 33 rows -> typed rows; throws if the column layout changed. */
export function parseReport33(rows: unknown[][]): EciRow[] {
  const hi = rows.findIndex((r) => r[0] === "State Name");
  if (hi < 0) throw new Error("ECI report 33: header row 'State Name' not found; layout changed");
  const h = rows[hi].map((x) => String(x).replace(/\s+/g, " ").trim());
  const col = (name: string | RegExp) => {
    const i = h.findIndex((x) => (typeof name === "string" ? x === name : name.test(x)));
    if (i < 0) throw new Error(`ECI report 33: column ${name} not found`);
    return i;
  };
  const iS = col("State Name"), iP = col("PC Name"), iC = col("Candidate Name"), iParty = col("Party Name");
  const iVotes = h.lastIndexOf("Total"), iPv = col("Over Total Valid Votes Polled In Constituency"), iPp = col("Over Total Votes Polled In Constituency");
  const iEl = col("Total Electors"), iValid = col("Valid Votes");
  if (iVotes < 0) throw new Error("ECI report 33: 'Total' votes column not found");
  const out: EciRow[] = [];
  for (const r of rows.slice(hi + 1)) {
    if (typeof r[iS] !== "string" || !r[iS] || typeof r[iVotes] !== "number") continue;
    out.push({
      state: String(r[iS]).trim(), pc: String(r[iP]).trim(), candidate: String(r[iC]).trim(), party: String(r[iParty]).trim(),
      votes: r[iVotes] as number, pctValid: Number(r[iPv]), pctPolled: Number(r[iPp]), electors: Number(r[iEl]), validVotes: Number(r[iValid]),
    });
  }
  return out;
}

/** The winner row of one PC in report 33: the non-NOTA row with most votes, which must equal report 32's winner votes. */
export function winnerRow(rows33: EciRow[], pc: EciPc): { row?: EciRow; problem?: string } {
  const here = rows33.filter((r) => r.pc.toLowerCase().replace(/[^a-z0-9]/g, "") === pc.name.toLowerCase().replace(/[^a-z0-9]/g, "") && sameState(r.state, pc.stateName) && r.candidate !== "NOTA");
  if (!here.length) return { problem: `no rows for ${pc.name} in report 33` };
  const top = [...here].sort((a, b) => b.votes - a.votes)[0];
  if (pc.winner && top.votes !== pc.winner.votes) return { problem: `report 33 top votes ${top.votes} differ from report 32 winner votes ${pc.winner.votes}` };
  return { row: top };
}

const sameState = (a: string, b: string) => a.toLowerCase().replace(/[^a-z]/g, "") === b.toLowerCase().replace(/[^a-z]/g, "");
