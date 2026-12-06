import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import type { Http } from "./lib/http.ts";
import type { Shared } from "./lib/shared.ts";
import { formatIndian } from "./lib/num.ts";
import { expandPage } from "./parse/myneta-decode.ts";
import { parsePrsPage } from "./parse/prs.ts";
import { winnerRow } from "./parse/eci.ts";
import { normPlace, normState } from "./lib/text.ts";

export type AuditResult = { lines: string[]; errors: number; warnings: number; checked: number };

const present = (formatted: string, text: string) => new RegExp(`(?<![\\d,])${formatted.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!,?\\d)`).test(text);
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Paise shown on the page for an integer amount, but only when EVERY occurrence of the amount carries paise.
 * If the plain figure also appears (e.g. the 'Gross Total Value (as per Affidavit)' row shows 24,92,001 while the
 * 'Totals (Calculated as Sum of Values)' row shows 24,92,001.16), the recorded integer is what the page shows
 * for that row and nothing was dropped.
 */
export const paiseOnPage = (formatted: string, text: string): string | undefined => {
  const base = `(?<![\\d,])${escRe(formatted)}`;
  if (new RegExp(`${base}(?!\\d|,\\d|\\.\\d)`).test(text)) return undefined;
  return text.match(new RegExp(`${base}\\.(\\d{2})(?!\\d)`))?.[1];
};

/** One-digit-removed candidates that do appear on the page: evidence of an extra digit typed into the value. */
export function extraDigitCandidates(n: number, text: string): string[] {
  const s = String(Math.trunc(n));
  const out = new Set<string>();
  for (let i = 0; i < s.length; i++) {
    const t = s.slice(0, i) + s.slice(i + 1);
    if (!t || (t.length > 1 && t[0] === "0")) continue;
    const f = formatIndian(Number(t));
    if (present(f, text)) out.add(f);
  }
  return [...out];
}

type Amount = { path: string; value: number; url: string; locator?: string; zeroOk?: boolean };

function collectAmounts(doc: any): Amount[] {
  const out: Amount[] = [];
  doc.affidavits?.forEach((a: any, i: number) => {
    const base = `affidavits[${i}]`;
    const add = (path: string, f: any) => {
      if (f && typeof f.value === "number" && f.unit === "inr" && f.source?.url) out.push({ path, value: f.value, url: f.source.url, locator: f.source.locator });
    };
    for (const k of ["movable", "immovable", "total"]) add(`${base}.assets.${k}`, a.assets?.[k]);
    const bd = a.assets?.breakdown;
    if (bd?.value) for (const [k, v] of Object.entries(bd.value)) out.push({ path: `${base}.assets.breakdown.${k}`, value: v as number, url: bd.source.url, locator: bd.source.locator });
    add(`${base}.liabilities`, a.liabilities);
    add(`${base}.government_dues`, a.government_dues);
    a.itr_income?.forEach((r: any, j: number) => {
      for (const who of ["self", "spouse"]) if (typeof r.value?.[who] === "number") out.push({ path: `${base}.itr_income[${j}].${who}`, value: r.value[who], url: r.source.url, locator: r.source.locator });
    });
  });
  return out;
}

export async function auditMp(http: Http, shared: Shared, outDir: string, state: string, mpId: string): Promise<AuditResult> {
  const r: AuditResult = { lines: [], errors: 0, warnings: 0, checked: 0 };
  const err = (m: string) => { r.errors++; r.lines.push(`  ERROR   ${m}`); };
  const warn = (m: string) => { r.warnings++; r.lines.push(`  WARNING ${m}`); };
  const dir = join(outDir, "data", "states", state, "mps", mpId);
  const load = (f: string) => (existsSync(join(dir, f)) ? parse(readFileSync(join(dir, f), "utf8")) : null);

  // 1. every rupee amount appears on its MyNeta page in Indian grouping
  const aff = load("affidavits.yaml");
  if (aff) {
    const pages = new Map<string, string>();
    const pageText = async (url: string) => {
      if (!pages.has(url)) {
        const { text } = await http.text(url);
        pages.set(url, expandPage(text).replace(/&nbsp;| /g, " "));
      }
      return pages.get(url)!;
    };
    for (const a of collectAmounts(aff)) {
      r.checked++;
      let text: string;
      try { text = await pageText(a.url); } catch (e) { err(`${a.path}: source page not readable (${(e as Error).message})`); continue; }
      if (a.value === 0) {
        if (!/\bNil\b|Rs\s*0\b/.test(text)) err(`${a.path}: recorded 0 but the page shows no 'Nil' or 'Rs 0'`);
        continue;
      }
      const f = formatIndian(a.value);
      if (present(f, text)) {
        const p = Number.isInteger(a.value) ? paiseOnPage(f, text) : undefined;
        if (p && p !== "00") err(`${a.path}: recorded ${a.value} but the page shows ${f}.${p} (paise dropped)`);
        continue;
      }
      const cands = extraDigitCandidates(a.value, text);
      err(`${a.path}: ${a.value} (${f}) is not on ${a.url}${cands.length ? `; EXTRA DIGIT? one digit fewer appears on the page: ${cands.join(", ")}` : ""}`);
    }
    // 2. movable + immovable vs total
    aff.affidavits?.forEach((a: any, i: number) => {
      const m = a.assets?.movable?.value, im = a.assets?.immovable?.value, t = a.assets?.total?.value;
      if (typeof m === "number" && typeof im === "number" && typeof t === "number" && Math.round((m + im) * 100) !== Math.round(t * 100)) {
        const noted = /does not equal the declared total/.test(a.assets.movable.note ?? "");
        (noted ? warn : err)(`affidavits[${i}] (${a.election_year}): movable ${m} + immovable ${im} = ${Math.round((m + im) * 100) / 100} differs from total ${t}${noted ? " (stated in a note; the page itself shows these figures)" : " and no note says so"}`);
      }
    });
    // 3. derived values
    const get = (path: string) => path.split(/[.[\]]+/).filter(Boolean).reduce<any>((o, k) => o?.[k], aff);
    aff.asset_change?.forEach((c: any, i: number) => {
      const [x, y] = (c.inputs as string[]).map((p) => { const g = get(p); return typeof g === "object" ? g?.value : g; });
      if (typeof x !== "number" || typeof y !== "number") err(`asset_change[${i}]: inputs do not resolve`);
      else if (Math.round((x - y) * 100) !== Math.round(c.value * 100)) err(`asset_change[${i}]: recorded ${c.value}, recomputed ${Math.round((x - y) * 100) / 100}`);
    });
  }

  // 4. ECI figures equal the spreadsheets
  const el = load("elections.yaml");
  const e24 = el?.elections?.find((e: any) => e.value.year === 2024 && /eci\.gov\.in/.test(e.source?.url ?? ""));
  if (e24) {
    const eci = await shared.eci();
    const v = e24.value;
    const pc = eci.pcs.find((p) => normState(p.stateName) === normState(state.replace(/-/g, " ")) && normPlace(p.name) === normPlace(v.constituency));
    if (!pc) err(`elections: no ECI sheet found for ${v.constituency}`);
    else {
      const w = winnerRow(eci.rows33, pc).row;
      const cmp = (k: string, got: unknown, want: unknown) => { r.checked++; if (got !== want) err(`elections 2024 ${k}: recorded ${got}, ECI xls has ${want}`); };
      cmp("electors", v.electors, pc.electors); cmp("turnout_pct", v.turnout_pct, pc.turnoutPct); cmp("nota_votes", v.nota_votes, pc.nota); cmp("margin", v.margin, pc.margin);
      if (w) { cmp("votes", v.votes, w.votes); cmp("vote_pct", v.vote_pct, w.pctValid); }
      if (pc.winner && v.votes !== undefined) cmp("votes vs report 32 winner", v.votes, pc.winner.votes);
    }
  }

  // 5. PRS counts equal the page
  const par = load("parliament.yaml");
  for (const t of par?.terms ?? []) {
    for (const [k, label] of [["attendance_pct", "attendance"], ["debates_count", "debates"], ["questions_count", "questions"], ["private_bills_count", "bills"]] as const) {
      const f = t[k];
      if (!f || f.not_applicable) continue;
      r.checked++;
      try {
        const page = parsePrsPage((await http.text(f.source.url)).text);
        const want = (page as any)[label === "attendance" ? "attendance" : label].value;
        if (want !== f.value) err(`parliament ${t.lok_sabha}th ${k}: recorded ${f.value}, PRS page shows ${want}`);
      } catch (e) { warn(`parliament ${k}: PRS page not readable (${(e as Error).message})`); }
    }
    if (t.questions && t.questions_count && !t.questions_count.not_applicable && t.questions.length !== t.questions_count.value) warn(`parliament 18th: ${t.questions.length} questions listed, PRS count ${t.questions_count.value} (difference noted in gaps.yaml)`);
  }
  return r;
}
