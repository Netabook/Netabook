import { collapse } from "../lib/text.ts";

export type Delimitation = {
  number: number;
  name: string;
  reservation: "GEN" | "SC" | "ST";
  segments: { number: number; name: string; district: string }[];
  pdfPageB: number;
  pdfPagesA: number[];
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

function pagesOf(text: string): { page: number; lines: string[] }[] {
  const out: { page: number; lines: string[] }[] = [];
  for (const chunk of text.split(/^=====PAGE (\d+)=====$/m).slice(1).reduce<string[][]>((acc, v, i, arr) => (i % 2 === 0 ? [...acc, [v, arr[i + 1]]] : acc), [])) {
    out.push({ page: Number(chunk[0]), lines: chunk[1].split("\n") });
  }
  return out;
}

/**
 * Parse one state's Table A (assembly constituencies by district) and Table B (parliamentary constituencies)
 * from the text of the ECI Delimitation Order 2008. Names come from Table B; districts from Table A, by number.
 */
export function parseDelimitation(text: string, stateName: string): Delimitation[] {
  const pages = pagesOf(text);
  const flat: { l: string; page: number }[] = pages.flatMap((p) => p.lines.map((l) => ({ l: collapse(l), page: p.page })));
  const isA = (l: string) => /^(TABLE|PART)\s*-?\s*A\b/i.test(l);
  const isB = (l: string) => /^(TABLE|PART)\s*-?\s*B\b/i.test(l);
  // The state's schedule: a line that is only the state's name, with Table/Part A within the next few lines.
  const heads = flat.map((x, i) => ({ ...x, i })).filter((x) => norm(x.l) === norm(stateName) && flat.slice(x.i + 1, x.i + 8).some((y) => isA(y.l)));
  if (!heads.length) return [];
  const aI = flat.findIndex((x, i) => i > heads[heads.length - 1].i && isA(x.l));
  const bI = flat.findIndex((x, i) => i > aI && isB(x.l));
  if (aI < 0 || bI < 0) return [];
  let endB = flat.findIndex((x, i) => i > bI + 3 && (/^NOTE\b/.test(x.l) || isA(x.l) || /^SCHEDULE\b/i.test(x.l) || /^[A-Z][A-Z &.'()-]{3,}$/.test(x.l)));
  if (endB < 0) endB = flat.length;

  // districts for assembly numbers (Table A): "9 – DISTRICT : DHARWAD", then "69. Navalgund ..." or "1 - Manjeshwar ..."
  const districtOfAc = new Map<number, { district: string; page: number }>();
  let district = "";
  for (const x of flat.slice(aI, bI)) {
    const d = x.l.match(/^\d+\s*[–-]\s*DISTRICT\s*:\s*(.+)$/i);
    if (d) { district = titleDistrict(d[1]); continue; }
    const a = x.l.match(/^(\d{1,3})\s*[.–-]\s*[A-Za-z]/);
    if (a && district && !districtOfAc.has(Number(a[1]))) districtOfAc.set(Number(a[1]), { district, page: x.page });
  }

  // Table B: join the lines (a hyphen at a line end joins without a space)
  let joined = "";
  const pageOfOffset: { off: number; page: number }[] = [];
  for (const x of flat.slice(bI + 1, endB)) {
    if (/^\d{1,4}$/.test(x.l)) continue; // printed page numbers
    if (/^Sl\. No\./.test(x.l)) continue;
    pageOfOffset.push({ off: joined.length, page: x.page });
    joined += (/[-–]$/.test(joined) ? "" : " ") + x.l;
  }
  const out: Delimitation[] = [];
  const head = (n: number) => new RegExp(`(?<![\\d.])${n}\\s*[-–.]\\s*([A-Z][A-Za-z .'-]*?)(?:\\s*\\((SC|ST)\\))?\\s+(?=\\d{1,3}\\s*[-–.]?\\s*[A-Z])`, "g");
  const starts: { n: number; name: string; res: "GEN" | "SC" | "ST"; at: number; end: number }[] = [];
  let from = 0;
  for (let n = 1; n <= 99; n++) {
    const re = head(n);
    re.lastIndex = from;
    const m = re.exec(joined);
    if (!m) break;
    starts.push({ n, name: collapse(m[1]), res: (m[2] as "SC" | "ST") ?? "GEN", at: m.index, end: m.index + m[0].length });
    from = m.index + m[0].length;
  }
  for (let k = 0; k < starts.length; k++) {
    const st = starts[k];
    const body = joined.slice(st.end, k + 1 < starts.length ? starts[k + 1].at : undefined);
    const segs: Delimitation["segments"] = [];
    for (const s of body.matchAll(/(\d{1,3})\s*[-–.]?\s*([A-Z][^,;\d]*?)(?=\s*(?:[,;]|\band\b\s+\d|\d{1,3}\s*[-–.]?\s*[A-Z]|$))/g)) {
      const num = Number(s[1]);
      const nm = collapse(s[2]).replace(/[\s.]+$/, "").replace(/\s*-\s*$/, "");
      segs.push({ number: num, name: nm, district: districtOfAc.get(num)?.district ?? "" });
    }
    out.push({
      number: st.n,
      name: st.name,
      reservation: st.res,
      segments: segs,
      pdfPageB: pageOfOffset.filter((p) => p.off <= st.at).at(-1)?.page ?? 0,
      pdfPagesA: [...new Set(segs.map((s) => districtOfAc.get(s.number)?.page).filter((p): p is number => !!p))],
    });
  }
  return out;
}

export function titleDistrict(s: string): string {
  return collapse(s)
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase());
}
