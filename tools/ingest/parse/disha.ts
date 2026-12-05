import { collapse } from "../lib/text.ts";

export type DishaRow = { district: string; districtNo?: number; name: string; role: "Chairperson" | "Co-Chairperson" | "Special Invitee"; constituency: string; page: number };

const ROLE = /\b(Co-Chairperson|Chairperson|Special Invitee)\b/;
const TITLE = /^(Shri|Smt|Dr|Adv|Kumari|Prof|Capt|Col|Maj|Lt|Er|Sh)\b\.?/;
const STATE_HEADING = /^[A-Z][A-Z &.'()-]+$/;

/** Split the DISHA chair/co-chair PDF text (pages joined with =====PAGE n===== markers) into the rows of one state. */
export function parseDishaState(text: string, stateName: string): DishaRow[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
  const lines: { t: string; page: number }[] = [];
  let page = 0;
  for (const raw of text.split("\n")) {
    const pm = raw.match(/^=====PAGE (\d+)=====$/);
    if (pm) { page = Number(pm[1]); continue; }
    const t = collapse(raw);
    if (t) lines.push({ t, page });
  }
  const start = lines.findIndex((l) => STATE_HEADING.test(l.t) && norm(l.t) === norm(stateName));
  if (start < 0) return [];
  const rows: DishaRow[] = [];
  let district = "";
  let districtNo: number | undefined;
  let buf: { text: string; page: number } | null = null;
  const flush = () => {
    if (!buf) return;
    const m = buf.text.match(ROLE);
    if (m && m.index !== undefined) {
      rows.push({
        district,
        districtNo,
        name: collapse(buf.text.slice(0, m.index)),
        role: m[1] as DishaRow["role"],
        constituency: collapse(buf.text.slice(m.index + m[0].length)),
        page: buf.page,
      });
    }
    buf = null;
  };
  for (const { t, page: pg } of lines.slice(start + 1)) {
    if (/^S\.N\.|^District$|^Name$|^Members of Parliament/.test(t)) continue;
    // the next state heading (a line of capitals only) ends the section
    if (/^[A-Z][A-Z &.'()-]+$/.test(t) && norm(t) !== norm(stateName) && !ROLE.test(t)) {
      flush();
      break;
    }
    const d = t.match(/^(\d+)\s+([A-Z][A-Z .()\-']+?)\s+(?=(?:Shri|Smt|Dr|Adv|Kumari|Prof|Capt|Col|Maj|Lt|Er|Sh)\b)/);
    if (d) { flush(); district = d[2].trim(); districtNo = Number(d[1]); buf = { text: t.slice(d[0].length), page: pg }; continue; }
    if (TITLE.test(t)) { flush(); buf = { text: t, page: pg }; continue; }
    if (buf) buf.text += " " + t;
  }
  flush();
  return rows;
}

export const dishaRole = (r: DishaRow["role"]): "chair" | "co_chair" | null => (r === "Chairperson" ? "chair" : r === "Co-Chairperson" ? "co_chair" : null);
