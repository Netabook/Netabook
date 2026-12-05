import { normState, slugify } from "./text.ts";

/** State slug as used in data/states/<slug>: Sansad's spelling, with the spellings the rest of the site uses. */
export function stateSlug(sansadName: string): string {
  const s = slugify(sansadName);
  const alias: Record<string, string> = { keralam: "kerala", "nct-of-delhi": "delhi" };
  return alias[s] ?? s;
}

export const sameState = (a: string, b: string) => normState(a) === normState(b);
