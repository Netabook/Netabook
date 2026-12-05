/** Pure helpers that turn one MP's sourced data into chart-ready shapes. No new facts are made here:
 *  only counts, sorting, grouping and scale arithmetic over the facts already in the data. */

export type Tick = { v: number; p: number };

/** Round a maximum up to a readable axis end (1, 2, 2.5, 5 × 10^k). */
export function niceMax(n: number): number {
  if (!(n > 0)) return 1;
  const k = Math.pow(10, Math.floor(Math.log10(n)));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * k >= n) return m * k;
  return 10 * k;
}

/** Axis with round tick steps (1, 2, 2.5, 5 × 10^k, integers when asked): returns the axis end and its ticks. */
export function niceAxis(max: number, target = 4, integer = false): { max: number; ticks: Tick[] } {
  const m = Math.max(max, integer ? 1 : 1e-9);
  const k = Math.pow(10, Math.floor(Math.log10(m / target)));
  const steps = [0.5, 1, 2, 2.5, 5, 10, 20].map((x) => x * k).filter((st) => !integer || Number.isInteger(st) && st >= 1);
  let best = { top: Infinity, n: 0, st: 1 };
  for (const st of steps.length ? steps : [1]) {
    const n = Math.max(1, Math.ceil(m / st));
    if (n > target + 1) continue;
    if (n * st < best.top) best = { top: n * st, n, st };
  }
  return { max: best.top, ticks: Array.from({ length: best.n + 1 }, (_, i) => ({ v: i * best.st, p: (i / best.n) * 100 })) };
}

/** Evenly spaced ticks from 0 to max, with their position as a percentage. */
export function ticks(max: number, count = 4): Tick[] {
  return Array.from({ length: count + 1 }, (_, i) => ({ v: (max / count) * i, p: (i / count) * 100 }));
}

/** Decimal year from a partial date (YYYY, YYYY-MM, YYYY-MM-DD). */
export function yearOf(d: string): number {
  const [y, m, day] = d.split("-").map(Number);
  return y + ((m ? m - 1 : 0) + (day ? (day - 1) / 31 : 0)) / 12;
}

/** Initials for a typographic monogram: "H. D. Kumaraswamy" -> "HK", "Tejasvi Surya" -> "TS". */
export function initials(name: string): string {
  const parts = name.replace(/[^A-Za-z\s.]/g, " ").split(/[\s.]+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const HOUSE: Record<string, string> = { lok_sabha: "Lok Sabha", assembly: "Assembly", council: "Council" };
export const MIN_ROLE: Record<string, string> = { cabinet: "Cabinet Minister", mos_independent: "Minister of State (Independent Charge)", mos: "Minister of State" };

/** Months from start (YYYY-MM) to end (YYYY-MM) inclusive. */
export function monthRange(start: string, end: string): string[] {
  const out: string[] = [];
  let [y, m] = start.split("-").map(Number);
  const [ey, em] = end.split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}

/** Count items per month across the range of their dates. */
export function perMonth<T>(items: T[], date: (t: T) => string): { month: string; n: number }[] {
  if (!items.length) return [];
  const ds = items.map((t) => date(t).slice(0, 7)).sort();
  const counts = new Map<string, number>();
  for (const d of ds) counts.set(d, (counts.get(d) ?? 0) + 1);
  return monthRange(ds[0], ds[ds.length - 1]).map((month) => ({ month, n: counts.get(month) ?? 0 }));
}

/** Group and count, largest first; the tail beyond `top` folds into one "Other" row. */
export function ranked<T>(items: T[], key: (t: T) => string, top = 8): { label: string; n: number; other?: number }[] {
  const m = new Map<string, number>();
  for (const t of items) m.set(key(t), (m.get(key(t)) ?? 0) + 1);
  const rows = [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([label, n]) => ({ label, n }));
  if (rows.length <= top + 1) return rows;
  const tail = rows.slice(top);
  return [...rows.slice(0, top), { label: `${tail.length} other ministries`, n: tail.reduce((s, r) => s + r.n, 0), other: tail.length }];
}

/** Facts grouped by source URL, for a chart's source line. */
export function sourcesOf(facts: any[]): { fact: any; n: number }[] {
  const m = new Map<string, { fact: any; n: number }>();
  for (const f of facts) {
    if (!f?.source) continue;
    const k = f.source.url;
    const e = m.get(k);
    if (e) e.n++;
    else m.set(k, { fact: f, n: 1 });
  }
  return [...m.values()];
}

/** Latest `checked` date across a set of facts (used as the end of open-ended timelines). */
export function latestChecked(facts: any[]): string {
  return facts.map((f) => f?.checked).filter(Boolean).sort().pop() ?? "1970-01-01";
}

/** Horizontal placement of a tooltip so it stays inside the plot near the edges. */
export function tipSide(p: number): "l" | "c" | "r" {
  return p < 22 ? "l" : p > 78 ? "r" : "c";
}

export const pctOf = (v: number, max: number) => (max > 0 ? Math.max(0, Math.min(100, (v / max) * 100)) : 0);
