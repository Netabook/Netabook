import { parseIndianAmount } from "../lib/num.ts";
import { collapse, stripTags } from "../lib/text.ts";
import { expandPage } from "./myneta-decode.ts";

export type AssetRow = { label: string; total: number | null; rawTotal: string; cells: string[] };
export type ParsedCase = {
  serial: string;
  heading: string;
  caseNumber?: string;
  fir?: string;
  /** True when the table has a 'Case No.' column (it may still be empty for this row). */
  caseNoColumn?: boolean;
  court?: string;
  sectionsText: string;
  otherDetails?: string;
  chargesFramed?: boolean | null;
  punishment?: string;
};

export type Candidate = {
  name: string;
  winner: boolean;
  constituency: string;
  state: string;
  party: string;
  age?: number;
  selfProfession?: string;
  spouseProfession?: string;
  education?: { category?: string; text: string };
  assetsTotal?: number;
  liabilitiesTotal?: number;
  assetsTotalText?: string;
  incomeSources?: { self?: string; spouse?: string; dependent?: string };
  itr: { fy: string; self?: number; spouse?: number }[];
  itrZeroes: { relation: string; fy: string }[];
  crimeCount?: number;
  crimeLine?: string;
  sectionDescriptions: Record<string, { act: string; description: string }>;
  cases: ParsedCase[];
  convictedNoCases: boolean;
  movable: { rows: AssetRow[]; gross?: AssetRow; calc?: AssetRow };
  immovable: { rows: AssetRow[]; marketTotal?: AssetRow; calc?: AssetRow };
  liabilities: { rows: AssetRow[]; grand?: AssetRow; calc?: AssetRow; govtDues?: AssetRow };
  compareUrl?: string;
};

function cellText(c: string): string {
  return collapse(
    c
      .replace(/<span style='color:brown[^>]*>[\s\S]*?<\/span>/g, "")
      .replace(/<span class=desc>[\s\S]*?<\/span>/g, "")
      .replace(/<span class=immov>[\s\S]*?<\/span>/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&"),
  );
}

const ROMAN = /^(\([a-z]\)\s*)?[ivx]+$|^\([a-z]\)$/;

/** Rows of one asset/liability table: label, per-holder cells and the last ("Rs" total) cell. */
export function parseAssetTable(page: string, id: "movable_assets" | "immovable_assets" | "liabilities"): AssetRow[] {
  const m = page.match(new RegExp(`<table id=${id}[\\s\\S]*?</table>`));
  if (!m) return [];
  const rows: AssetRow[] = [];
  for (const tr of m[0].matchAll(/<tr[\s\S]*?<\/tr>/g)) {
    const c = [...tr[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => cellText(x[1]));
    if (c.length < 3 || c[0] === "Sr No") continue;
    const label = ROMAN.test(c[0]) ? c[1] : c[0];
    const raw = c[c.length - 1];
    rows.push({ label, cells: c, rawTotal: raw, total: parseIndianAmount(raw) });
  }
  return rows;
}

const find = (rows: AssetRow[], re: RegExp) => rows.find((r) => re.test(r.label));

export function parseCandidate(rawHtml: string): Candidate {
  const page = expandPage(rawHtml);
  const h2 = rawHtml.match(/<h2>([^<]+?)\s*(?:<font color=green>\(Winner\)<\/font>)?\s*<\/h2>\s*<h5>\s*([^<]*?)\s*\(([^)]*)\)\s*<\/h5>/);
  const body = rawHtml.replace(/<script[\s\S]*?<\/script>/g, "");
  const party = body.match(/<b>Party:<\/b>\s*([^<]*)</)?.[1]?.trim() ?? "";
  const c: Candidate = {
    name: collapse(h2?.[1] ?? ""),
    winner: /<h2>[^<]*<font color=green>\(Winner\)/.test(rawHtml),
    constituency: collapse(h2?.[2] ?? ""),
    state: collapse(h2?.[3] ?? ""),
    party,
    age: Number(body.match(/<b>Age:<\/b>\s*(\d+)/)?.[1]) || undefined,
    selfProfession: body.match(/<b>Self Profession:<\/b>\s*([^<]*)</)?.[1]?.trim() || undefined,
    spouseProfession: body.match(/<b>Spouse Profession:<\/b>\s*([^<]*)</)?.[1]?.trim() || undefined,
    itr: [],
    itrZeroes: [],
    sectionDescriptions: {},
    cases: [],
    convictedNoCases: false,
    movable: { rows: parseAssetTable(page, "movable_assets") },
    immovable: { rows: parseAssetTable(page, "immovable_assets") },
    liabilities: { rows: parseAssetTable(page, "liabilities") },
  };
  c.movable.gross = find(c.movable.rows, /^Gross Total Value/);
  c.movable.calc = find(c.movable.rows, /^Totals?( \(Calculated|$)/);
  c.immovable.marketTotal = find(c.immovable.rows, /^Total Current Market Value/);
  c.immovable.calc = find(c.immovable.rows, /^Totals?( Calculated|$)/);
  c.liabilities.grand = find(c.liabilities.rows, /^Grand Total of Liabilities/);
  c.liabilities.calc = find(c.liabilities.rows, /^Totals?( \(Calculated|$)/);
  c.liabilities.govtDues = find(c.liabilities.rows, /^Grand Total of all Govt Dues/);

  const al = body.match(/<td>\s*Assets:\s*<\/td>\s*<td>\s*<b>([^<]*)<\/b>[\s\S]*?<td>\s*Liabilities:\s*<\/td>\s*<td>\s*<b>([^<]*)<\/b>/);
  if (al) {
    c.assetsTotalText = collapse(al[1]);
    c.assetsTotal = parseIndianAmount(al[1]) ?? undefined;
    c.liabilitiesTotal = parseIndianAmount(al[2]) ?? undefined;
  }

  const edu = body.match(/<h3>\s*Educational Details\s*<\/h3>([\s\S]*?)(?=<div class='w3-panel|<\/div>\s*<\/div>)/);
  if (edu) {
    const lines = edu[1].replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ").split("\n").map(collapse).filter(Boolean);
    const catLine = lines.find((l) => /^Category:/i.test(l));
    const rest = lines.filter((l) => l !== catLine && !/^Educational Details$/i.test(l));
    const first = catLine ? catLine.replace(/^Category:\s*/i, "") : "";
    c.education = { category: first || undefined, text: rest.join(" ").trim() };
    // older pages put the declared text on the same line as the category
    if (!c.education.text && catLine) c.education = { category: undefined, text: first };
  }

  const inc = body.match(/<h3>\s*Sources Of Income \(Details\)\s*<\/h3>([\s\S]*?)<\/TABLE>/i);
  if (inc) {
    const rows = [...inc[1].matchAll(/<tr><td[^>]*>\s*(Self|Spouse|Dependent)\s*<\/td><td><b>([\s\S]*?)<\/b><\/td><\/tr>/gi)];
    c.incomeSources = {};
    for (const r of rows) (c.incomeSources as any)[r[1].toLowerCase()] = collapse(stripTags(r[2]));
  }

  // Income tax returns
  const itr = body.match(/<table id=income_tax[\s\S]*?<\/table>/)?.[0];
  if (itr) {
    const byFy = new Map<string, { fy: string; self?: number; spouse?: number }>();
    for (const tr of itr.matchAll(/<tr><td>(self|spouse)<\/td>([\s\S]*?)<\/tr>/g)) {
      const rel = tr[1] as "self" | "spouse";
      const cells = [...tr[2].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => x[1]);
      const last = cells[cells.length - 1] ?? "";
      let pairs = [...last.matchAll(/(\d{4}\s*-\s*\d{4})\s*\*\*\s*<b>([^<]*)<\/b>/g)].map((m) => [m[1], m[2]] as const);
      if (!pairs.length) {
        const fy = collapse(stripTags(cells[1] ?? "")).match(/\d{4}\s*-\s*\d{2,4}/)?.[0];
        const amt = last.match(/<b>([^<]*)<\/b>/)?.[1] ?? stripTags(last);
        if (fy) pairs = [[fy, amt] as const];
      }
      for (const [fyRaw, amtRaw] of pairs) {
        const fy = fyRaw.replace(/\s+/g, "");
        const amt = parseIndianAmount(amtRaw);
        if (amt === null) continue;
        if (amt === 0) { c.itrZeroes.push({ relation: rel, fy }); continue; }
        const e = byFy.get(fy) ?? { fy };
        e[rel] = amt;
        byFy.set(fy, e);
      }
    }
    c.itr = [...byFy.values()];
  }

  // Crime-o-meter + cases
  const crime = body.match(/Crime-O-Meter[\s\S]*?id='chart_div'>\s*<\/div>\s*<div align=center>([\s\S]*?)<\/div>/);
  c.crimeLine = crime ? collapse(stripTags(crime[1])) : undefined;
  const n = c.crimeLine?.match(/(\d+)/)?.[1];
  if (c.crimeLine && /no criminal cases/i.test(c.crimeLine)) c.crimeCount = 0;
  else if (n) c.crimeCount = Number(n);

  for (const m of body.matchAll(/charges related to\s*([\s\S]*?)\s*\((IPC|BNS)\s*Section-([^)]+)\)/g)) {
    const key = m[3].trim();
    c.sectionDescriptions[key] = { act: m[2] === "BNS" ? "Bharatiya Nyaya Sanhita" : "Indian Penal Code", description: collapse(stripTags(m[1])) };
  }
  const casesStart = body.indexOf("Details of Criminal Cases");
  if (casesStart >= 0) {
    const seg = body.slice(casesStart, body.indexOf("Disclaimer", casesStart) > 0 ? undefined : undefined);
    for (const sec of seg.split(/<h3>\s*(?=Cases where)/i).slice(1)) {
      const heading = collapse(stripTags(sec.slice(0, sec.indexOf("</h3>"))));
      const table = sec.match(/<table id=cases[\s\S]*?<\/table>/)?.[0] ?? "";
      const trs = [...table.matchAll(/<tr[\s\S]*?<\/tr>/g)].map((t) => [...t[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => collapse(stripTags(x[1]))));
      const header = trs[0] ?? [];
      const idx = (re: RegExp) => header.findIndex((h) => re.test(h));
      const iSer = idx(/^Serial/i), iFir = idx(/^FIR/i), iCase = idx(/^Case No/i), iCourt = idx(/^Court/i), iIpc = idx(/^IPC Sections/i), iOther = idx(/^Other Details/i), iFramed = idx(/^Charges Framed/i), iPun = idx(/Punishment/i);
      for (const row of trs.slice(1)) {
        if (!/^\d+$/.test(row[iSer < 0 ? 0 : iSer] ?? "")) {
          if (/convicted/i.test(heading) && /No Cases/i.test(row.join(" "))) c.convictedNoCases = true;
          continue;
        }
        const framed = iFramed >= 0 ? row[iFramed] : undefined;
        c.cases.push({
          serial: row[iSer < 0 ? 0 : iSer],
          heading,
          fir: iFir >= 0 ? row[iFir] || undefined : undefined,
          caseNoColumn: iCase >= 0,
          caseNumber: iCase >= 0 ? row[iCase] || undefined : undefined,
          court: iCourt >= 0 ? row[iCourt] || undefined : undefined,
          sectionsText: iIpc >= 0 ? row[iIpc] : "",
          otherDetails: iOther >= 0 ? row[iOther] || undefined : undefined,
          chargesFramed: framed === undefined ? undefined : /^yes/i.test(framed) ? true : /^no/i.test(framed) ? false : null,
          punishment: iPun >= 0 ? row[iPun] || undefined : undefined,
        });
      }
    }
  }
  c.compareUrl = rawHtml.match(/href=['"]?(\/compare_profile\.php\?group_id=[^'"\s>]+)/)?.[1];
  return c;
}

export type CompareRow = { url: string; folder: string; id: number; label: string; constituency: string; party: string };

/** "Click here for more details" page: every election MyNeta links to this person. */
export function parseCompare(html: string): CompareRow[] {
  const rows: CompareRow[] = [];
  for (const m of html.matchAll(/<a href='(\/([^\/']+)\/candidate\.php\?candidate_id=(\d+))'[^>]*>([^<]*) in ([^<]*?)<\/a><br><\/td>\s*<td\s*>([^<]*)<\/td>\s*<td[^>]*>[^<]*<\/td>\s*<td[^>]*>([^<]*)<\/td>/g)) {
    rows.push({ url: m[1], folder: m[2], id: Number(m[3]), label: collapse(m[5]), constituency: collapse(m[6]), party: collapse(m[7]) });
  }
  return rows;
}

export type ElectionKind = { house: "lok_sabha" | "assembly" | "council" | "rajya_sabha" | "other"; year: number | null };

export function electionKind(folder: string, label: string): ElectionKind {
  const year = Number(label.match(/(\d{4})\s*$/)?.[1]) || Number(folder.match(/(\d{4})/)?.[1]) || null;
  if (/^(loksabha|ls)\d{4}$/i.test(folder)) return { house: "lok_sabha", year };
  if (/rajya/i.test(folder + label)) return { house: "rajya_sabha", year };
  if (/council|vidhan\s*parishad/i.test(folder + label)) return { house: "council", year };
  if (/\d{4}$/.test(folder)) return { house: "assembly", year };
  return { house: "other", year };
}

/** MyNeta home page of an election: state name -> constituencies (name, id). */
export function parseElectionHome(html: string): Map<string, { name: string; id: number }[]> {
  const out = new Map<string, { name: string; id: number }[]>();
  const parts = html.split(/<button[^>]*dropbtnJS[^>]*>/).slice(1);
  for (const p of parts) {
    const state = collapse(stripTags(p.slice(0, p.indexOf("<span"))));
    const list = [...p.matchAll(/href=index\.php\?action=show_candidates&constituency_id=(\d+)[^>]*>([^<]+)</g)].map((m) => ({ id: Number(m[1]), name: collapse(m[2]) }));
    if (state && list.length) out.set(state, list);
  }
  return out;
}

/** Candidate list of one constituency: ids, names and who is marked Winner. */
export function parseCandidateList(html: string): { id: number; name: string; party: string; winner: boolean }[] {
  const out: { id: number; name: string; party: string; winner: boolean }[] = [];
  for (const tr of html.matchAll(/<tr>\s*<td>\s*\d+\s*<\/td>\s*<td><a href=candidate\.php\?candidate_id=(\d+)>([^<]*)<\/a>([\s\S]*?)<\/td>\s*<td>([^<]*)<\/td>/g)) {
    out.push({ id: Number(tr[1]), name: collapse(tr[2]), party: collapse(tr[4]), winner: /Winner/.test(tr[3]) });
  }
  return out;
}
