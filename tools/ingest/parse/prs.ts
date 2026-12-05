import { toIsoDate } from "../lib/dates.ts";
import { collapse, stripTags } from "../lib/text.ts";

export type PrsCard = { name: string; state: string; constituency: string; party: string; href: string };

/** One page of the PRS MP Track list -> cards, and the highest page number linked. */
export function parseMpList(html: string): { cards: PrsCard[]; lastPage: number } {
  const cards: PrsCard[] = [];
  for (const m of html.matchAll(/<div class="views-row[^"]*"[^>]*>([\s\S]*?)(?=<div class="views-row|<\/div>\s*<\/div>\s*<\/div>\s*<div class="pager|$)/g)) {
    const b = m[1];
    const href = b.match(/href="(\/mptrack\/[^"]+)"/)?.[1];
    const name = b.match(/<h3><a [^>]*>([^<]+)<\/a>/)?.[1];
    const fields = [...b.matchAll(/class="field-content[^"]*">([^<]*)</g)].map((x) => collapse(x[1]));
    const party = b.match(/views-field-field-political-party[\s\S]*?<div class="field-content">\s*([^<]*)</)?.[1];
    const spans = [...b.matchAll(/<(?:span|div) class="field-content sec-ff fs-16">([^<]*)</g)].map((x) => collapse(x[1]));
    void fields;
    if (!href || !name) continue;
    cards.push({ name: collapse(stripTags(name)), state: spans[0] ?? "", constituency: spans[1] ?? "", party: collapse(party ?? ""), href });
  }
  const pages = [...html.matchAll(/(?:\?|&|&amp;)page=(\d+)/g)].map((m) => Number(m[1]));
  return { cards, lastPage: pages.length ? Math.max(...pages) : 1 };
}

export type Metric = { value: number | null; national: number | null; state: number | null };
export type PrsPage = {
  name: string;
  state: string;
  constituency: string;
  party: string;
  startOfTerm?: string;
  endOfTerm?: string; // ISO date, or "In Office"
  dataPeriod?: { from?: string; to?: string };
  ministerBanner?: string;
  attendance: Metric;
  debates: Metric;
  questions: Metric;
  bills: Metric;
  debateRows: { date: string; title: string; type: string }[];
  questionRows: { date: string; title: string; type: string; ministry: string; url?: string }[];
  billRows: { introduced: string; title: string; status: string }[];
};

const field = (html: string, label: string) => {
  const re = new RegExp(`<div class="field-label">\\s*${label}\\s*:?\\s*</div>([\\s\\S]*?)</div>\\s*(?:</div>)*`, "i");
  const m = html.match(re);
  return m ? collapse(stripTags(m[1])) : undefined;
};

function metricNum(s: string | undefined): number | null {
  if (!s) return null;
  const m = s.replace(/%/g, "").trim().match(/^\d+(\.\d+)?$/);
  return m ? Number(m[0]) : null;
}

function metricBlock(html: string, title: RegExp): Metric {
  const i = html.search(title);
  const empty: Metric = { value: null, national: null, state: null };
  if (i < 0) return empty;
  const seg = html.slice(i, i + 3000);
  const get = (label: string) => {
    const m = seg.match(new RegExp(`<span>${label}</span>[\\s\\S]*?<div class="field-item even">([^<]*)<`));
    return m ? metricNum(m[1].trim()) : null;
  };
  return { value: get("Selected MP"), national: get("National Average"), state: get("State Average") };
}

export function tableRows(sectionHtml: string): string[][] {
  const rows: string[][] = [];
  for (const tr of sectionHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => collapse(stripTags(c[1])));
    if (cells.length) rows.push(cells);
  }
  return rows;
}

function section(html: string, heading: RegExp): string {
  const m = html.match(new RegExp(`<h2 class="block-title[^>]*>\\s*(?:${heading.source})[\\s\\S]*?</h2>([\\s\\S]*?)</table>`, heading.flags.replace("g", "")));
  return m ? m[1] : "";
}

export function parsePrsPage(html: string): PrsPage {
  const text = collapse(stripTags(html));
  const banner = text.match(/This MP is (?:a|the) [^.]*\.(?:[^.]*\.){0,2}?(?= Data corresponds|\s*$)/)?.[0];
  const D = String.raw`\d{1,2}[-\s.][A-Za-z0-9]{1,9}[-\s.]\d{4}`;
  const period = text.match(new RegExp(`Data corresponds to the period (?:from )?(${D}) to (${D})`));
  const sel = (re: RegExp) => collapse(stripTags(html.match(re)?.[1] ?? ""));
  const state = sel(/<div class="mp_state">\s*<div class="field-label">State\s*:?\s*<\/div>([\s\S]*?)<\/div>/).replace(/\(.*?\)/g, "").trim();
  const iso = (s?: string) => (s ? toIsoDate(s) ?? s : undefined);
  const out: PrsPage = {
    name: collapse(stripTags(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? html.match(/<h2[^>]*class="[^"]*mp-name[^"]*"[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? "")),
    state,
    constituency: field(html.slice(html.indexOf("mp_state")), "Constituency") ?? "",
    party: (field(html, "Party") ?? "").replace(/\(.*?\)/g, "").trim(),
    startOfTerm: iso(html.match(/<div class="term_start">[\s\S]*?date-display-single">([^<]*)</)?.[1]),
    endOfTerm: iso(sel(/<div class="term_end">\s*<div class="field-label">End of Term\s*:?\s*<\/div>([\s\S]*?)<\/div>\s*<div/)),
    dataPeriod: period ? { from: iso(period[1].trim()), to: iso(period[2].trim()) } : undefined,
    ministerBanner: banner,
    attendance: metricBlock(html, /title="Attendance"/),
    debates: metricBlock(html, /title="Number of Debates"/),
    questions: metricBlock(html, /title="Number of Questions"/),
    bills: metricBlock(html, /(title="Private Member|Private Member's Bills)/),
    debateRows: tableRows(section(html, /Debates \(Participated/)).map((c) => ({ date: iso(c[0])!, title: c[1], type: c[2] ?? "" })),
    questionRows: [],
    billRows: tableRows(section(html, /Private Member Bills/)).map((c) => ({ introduced: iso(c[0])!, title: c[1], status: c[2] ?? "" })),
  };
  const qs = section(html, /Questions details/);
  for (const tr of qs.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const tds = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1]);
    if (tds.length < 4) continue;
    const url = tds[1].match(/href="(https?:[^"]+)"/)?.[1];
    out.questionRows.push({ date: iso(collapse(stripTags(tds[0])))!, title: collapse(stripTags(tds[1])), type: collapse(stripTags(tds[2])), ministry: collapse(stripTags(tds[3])), url });
  }
  return out;
}

/** Values of the State filter on the MP Track list. */
export function parseStateOptions(html: string): string[] {
  const m = html.match(/<select id="StateId"[\s\S]*?<\/select>/);
  if (!m) return [];
  return [...m[0].matchAll(/<option value="([^"]+)"/g)].map((x) => x[1].replace(/&amp;/g, "&"));
}
