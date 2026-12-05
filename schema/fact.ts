import { z } from "zod";

export const httpUrl = z.url({ protocol: /^https?$/ });

/** Where a fact comes from. `tier` must match the approved-source list. */
export const Source = z
  .object({
    name: z.string().min(1),
    url: httpUrl,
    tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    archive_url: httpUrl.optional(),
    locator: z.string().optional(),
  })
  .strict();
export type Source = z.infer<typeof Source>;

const YEAR = /^\d{4}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function isRealDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** A full calendar date, YYYY-MM-DD. */
export const FullDate = z.string().refine(isRealDate, "must be a real date YYYY-MM-DD");
/** YYYY, YYYY-MM or YYYY-MM-DD. */
export const PartialDate = z
  .string()
  .refine((s) => YEAR.test(s) || MONTH.test(s) || isRealDate(s), "must be YYYY, YYYY-MM or YYYY-MM-DD");

/** A value with its source, the date it refers to, and the date it was checked. */
export function fact<T extends z.ZodType>(value: T) {
  return z
    .object({
      value,
      unit: z.string().optional(),
      source: Source,
      as_of: PartialDate,
      checked: FullDate,
      note: z.string().optional(),
    })
    .strict();
}

/** A field that does not apply to this MP (e.g. a minister's attendance), with the official reason. */
export const notApplicable = z
  .object({ not_applicable: z.literal(true), reason: z.string().min(1), source: Source, as_of: PartialDate, checked: FullDate })
  .strict();

/** A value we calculated from sourced inputs. */
export function derived<T extends z.ZodType>(value: T) {
  return z
    .object({ value, derived: z.literal(true), formula: z.string().min(1), inputs: z.array(z.string()).min(1) })
    .strict();
}

function firstDay(partial: string): string {
  if (YEAR.test(partial)) return partial + "-01-01";
  if (MONTH.test(partial)) return partial + "-01";
  return partial;
}

/** null if the dates are consistent, otherwise a message. */
export function checkDates(f: { as_of: string; checked: string }, today: string): string | null {
  if (f.checked > today) return `checked date ${f.checked} is in the future`;
  if (firstDay(f.as_of) > f.checked) return `as_of ${f.as_of} is after checked ${f.checked}`;
  return null;
}
