import { toIsoDate, toPartialDate } from "../lib/dates.ts";
import { collapse, normState, stripTags } from "../lib/text.ts";

/** Sitting members of one state from the Sansad members list (18th Lok Sabha). */
export function sittingMembers(list: any[], stateName: string): any[] {
  return list.filter((m) => normState(m.stateName) === normState(stateName) && m.status === "Sitting");
}

export function mapGender(g: string): "male" | "female" | "other" | null {
  const s = g.trim().toLowerCase();
  return s === "male" ? "male" : s === "female" ? "female" : s ? "other" : null;
}

export function reservationOf(categoryCode: string): "GEN" | "SC" | "ST" {
  const m = categoryCode.match(/\((SC|ST)\)/);
  return (m ? m[1] : "GEN") as "GEN" | "SC" | "ST";
}

/** "<body>\n a@b.c<br>d@e.f\n</body>" -> ["a@b.c","d@e.f"]. */
export function parseEmails(html: string | null | undefined): string[] {
  if (!html) return [];
  return [...stripTags(html).matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)].map((m) => m[0]);
}

/** Only a working-looking account URL counts: x.com / twitter.com / facebook.com with one path segment. */
export function parseAccountUrl(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    if (!/^(www\.)?(x\.com|twitter\.com|facebook\.com)$/.test(u.hostname)) return null;
    const seg = u.pathname.split("/").filter(Boolean);
    if (seg.length !== 1 || !/^[A-Za-z0-9_.]+$/.test(seg[0])) return null;
    return `https://${u.hostname.replace(/^www\./, "")}/${seg[0]}`;
  } catch {
    return null;
  }
}

export type Position = { text: string; period: string };
export type Period = { from?: string; to?: string; open: boolean; single?: string };

const DATE = String.raw`\d{1,2}[-\s.]+[A-Za-z]+\.?[-\s.,]+\d{4}|[A-Za-z]+\.?,?\s+\d{4}|\d{4}`;

/** Sansad period text -> dates. "09-Jun-2024 - ", "21 Nov. 2019 onwards", "12 July 2012 – 12 Jan. 2016", "June 2024", "2004". */
export function parsePeriod(raw: string): Period | null {
  const s = collapse(raw.replace(/[–—]/g, "-")).replace(/\s*-\s*$/, " -");
  const dates = [...s.matchAll(new RegExp(DATE, "g"))].map((m) => toPartialDate(m[0].replace(/\s*,\s*/g, " ").trim()));
  if (dates.some((d) => d === null) || dates.length === 0) return null;
  const open = /onwards\s*$/i.test(s) || /-\s*$/.test(s);
  if (dates.length >= 2) return { from: dates[0]!, to: dates[1]!, open: false };
  if (open) return { from: dates[0]!, open: true };
  return { single: dates[0]!, open: false };
}

export type Roles = {
  /** "Elected to Nth Lok Sabha": term number -> period text year/month */
  terms: Map<number, string>;
  current: { role: string; body: string; from: string; text: string; period: string }[];
  earlier: { office: string; from: string; to?: string; text: string; period: string }[];
  /** Ministerial entries that are still open but began before the 18th Lok Sabha: no end date known. */
  openMinisterial: { text: string; period: string }[];
  unparsed: { text: string; period: string; why: string }[];
  isUnionMinister: boolean;
};

const MIN_RE = /^(?:Union\s+)?(?:Cabinet\s+)?Minister\b|^Minister of State\b|^Union Minister\b/i;

/** role/body for a ministerial position text. */
export function splitMinister(text: string): { role: string; body: string } | null {
  const t = collapse(text);
  let m = t.match(/^((?:Union\s+)?(?:Cabinet\s+)?Minister(?:\s+of\s+State)?(?:\s*\([^)]*\))?)\s+(?:of|for)\s+(.+)$/i);
  if (!m) m = t.match(/^((?:Union\s+)?(?:Cabinet\s+)?Minister(?:\s+of\s+State)?(?:\s*\([^)]*\))?)\s*,\s*(.+)$/i);
  if (!m) return null;
  return { role: m[1], body: m[2].replace(/;\s*and\s+Minister\s+of\s+/gi, "; and ").replace(/\s+;/g, ";") };
}

export function classifyPositions(rows: Position[], ls18Start = "2024-06-04"): Roles {
  const r: Roles = { terms: new Map(), current: [], earlier: [], openMinisterial: [], unparsed: [], isUnionMinister: false };
  const parsed = rows.map((p) => ({ ...p, text: stripTags(p.text), p: parsePeriod(p.period ?? "") }));
  const openMin = parsed.filter((x) => MIN_RE.test(x.text) && x.p?.open && x.p.from);
  const latestMinStart = openMin.map((x) => x.p!.from!).sort().at(-1);
  for (const x of parsed) {
    const e = x.text.match(/^(?:Re-)?[Ee]lected to (\d+)(?:st|nd|rd|th)? Lok Sabha/);
    if (e) { if (x.p?.single || x.p?.from) r.terms.set(Number(e[1]), (x.p.single ?? x.p.from)!); continue; }
    if (!x.p) { r.unparsed.push({ text: x.text, period: x.period, why: "period could not be read" }); continue; }
    const isMin = MIN_RE.test(x.text);
    if (x.p.open) {
      if (isMin) {
        if (x.p.from! >= ls18Start && x.p.from === latestMinStart) {
          const sp = splitMinister(x.text);
          if (!sp) { r.unparsed.push({ text: x.text, period: x.period, why: "ministerial role/body could not be split" }); continue; }
          r.current.push({ ...sp, from: x.p.from!, text: x.text, period: x.period });
          r.isUnionMinister = true;
        } else r.openMinisterial.push({ text: x.text, period: x.period });
        continue;
      }
      const i = x.text.indexOf(",");
      if (i < 0) { r.unparsed.push({ text: x.text, period: x.period, why: "no role/body separator" }); continue; }
      r.current.push({ role: collapse(x.text.slice(0, i)), body: collapse(x.text.slice(i + 1)), from: x.p.from!, text: x.text, period: x.period });
    } else if (x.p.from && x.p.to) r.earlier.push({ office: x.text, from: x.p.from, to: x.p.to, text: x.text, period: x.period });
    else if (x.p.single) r.unparsed.push({ text: x.text, period: x.period, why: "single date without start/end" });
  }
  return r;
}

export { toIsoDate };
