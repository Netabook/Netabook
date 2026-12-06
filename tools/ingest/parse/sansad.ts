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

// Numeric day-first dates (30/04/2007) come first so their year is not matched on its own.
const NUMERIC = String.raw`\d{1,2}[/.]\d{1,2}[/.]\d{4}`;
const DATE = String.raw`${NUMERIC}|\d{1,2}[-\s.]+[A-Za-z]+\.?[-\s.,]+\d{4}|[A-Za-z]+\.?,?\s+\d{4}|\d{4}`;
const SEP = String.raw`\s*(?:-|to)\s*`;
const WHOLE = new RegExp(`^(${DATE})(?:${SEP}(${DATE})|\\s*(-|onwards))?$`, "i");

/** A numeric date is only read when it cannot be month-first: the first number must be above 12. */
function readDate(t: string): string | null {
  const n = t.match(/^(\d{1,2})[/.](\d{1,2})[/.]\d{4}$/);
  if (n && !(Number(n[1]) > 12 && Number(n[2]) <= 12)) return null;
  return toPartialDate(t.replace(/\s*,\s*/g, " ").trim());
}

/**
 * Sansad period text -> dates. "09-Jun-2024 - ", "21 Nov. 2019 onwards", "12 July 2012 – 12 Jan. 2016", "June 2024", "2004".
 * The whole text must be one date, "date - date", or "date -" / "date onwards"; anything else (two-digit years such as
 * 'Jun-20' or '1994-99', several ranges, stray words) is not read.
 */
export function parsePeriod(raw: string): Period | null {
  const s = collapse(raw.replace(/[–—]/g, "-"));
  const m = s.match(WHOLE);
  if (!m) return null;
  const d1 = readDate(m[1]);
  if (!d1) return null;
  if (m[2]) {
    const d2 = readDate(m[2]);
    return d2 ? { from: d1, to: d2, open: false } : null;
  }
  if (m[3]) return { from: d1, open: true };
  return { single: d1, open: false };
}

export type Roles = {
  /** "Elected to Nth Lok Sabha": term number -> period text year/month */
  terms: Map<number, string>;
  current: { role: string; body: string; from: string; text: string; period: string }[];
  earlier: { office: string; from: string; to?: string; text: string; period: string }[];
  /** Ministerial entries that are still open but began before the 18th Lok Sabha: no end date known. */
  openMinisterial: { text: string; period: string }[];
  /** One full or month-level date and no end: recorded as given (from only), never as an end date. */
  singleDate: { office: string; from: string; text: string; period: string }[];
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
  const r: Roles = { terms: new Map(), current: [], earlier: [], openMinisterial: [], singleDate: [], unparsed: [], isUnionMinister: false };
  const parsed = rows.map((p) => ({ ...p, text: stripTags(p.text), p: parsePeriod(p.period ?? "") }));
  const openMin = parsed.filter((x) => MIN_RE.test(x.text) && x.p?.open && x.p.from);
  const latestMinStart = openMin.map((x) => x.p!.from!).sort().at(-1);
  for (const x of parsed) {
    const e = x.text.match(/^(?:Re-)?[Ee]lected (?:in bye-election )?to (\d+)\s*(?:st|nd|rd|th)? Lok Sabha/);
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
      if (i < 0) {
        const mo = collapse(x.text).match(/^(Member|Chairperson|Chairman|Chairwoman) of (?:the )?(.+)$/);
        if (!mo) { r.unparsed.push({ text: x.text, period: x.period, why: "no role/body separator" }); continue; }
        r.current.push({ role: mo[1], body: mo[2], from: x.p.from!, text: x.text, period: x.period });
        continue;
      }
      r.current.push({ role: collapse(x.text.slice(0, i)), body: collapse(x.text.slice(i + 1)), from: x.p.from!, text: x.text, period: x.period });
    } else if (x.p.from && x.p.to) r.earlier.push({ office: x.text, from: x.p.from, to: x.p.to, text: x.text, period: x.period });
    else if (x.p.single) {
      if (x.p.single.length >= 7) r.singleDate.push({ office: x.text, from: x.p.single, text: x.text, period: x.period });
      else r.unparsed.push({ text: x.text, period: x.period, why: "only a year is given, which could mean a start year or the whole tenure" });
    }
  }
  return r;
}

export { toIsoDate };
