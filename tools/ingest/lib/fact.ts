import type { Gap, Src } from "./types.ts";

/** Build a fact (value + source + dates). Keys with undefined values are dropped. */
export function fact<T>(value: T, source: Src, asOf: string, checked: string, extra: { note?: string; unit?: string } = {}) {
  const o: Record<string, unknown> = { value };
  if (extra.unit) o.unit = extra.unit;
  o.source = clean(source);
  o.as_of = asOf;
  o.checked = checked;
  if (extra.note) o.note = extra.note;
  return o;
}

export const inr = (value: number, source: Src, asOf: string, checked: string, note?: string) => fact(value, source, asOf, checked, { unit: "inr", note });

export function clean<T extends object>(o: T): T {
  const out: any = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) out[k] = v;
  return out;
}

export class Gaps {
  items: Gap[] = [];
  add(section: string, item: string, looked_at: string[], reason: string) {
    if (this.items.some((g) => g.section === section && g.item === item)) return;
    this.items.push({ section, item, looked_at, reason });
  }
}

export const SANSAD_NOTE_NAME = "Sansad";
