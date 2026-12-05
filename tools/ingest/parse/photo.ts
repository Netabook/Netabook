import { nameTokens, tokensCompatible } from "../lib/text.ts";

/** Wikidata time value ("+1962-11-27T00:00:00Z", precision 11 = day, 10 = month, 9 = year) against Sansad's date of birth. */
export function dobMatches(wikidataTime: string, precision: number, dobIso: string): boolean {
  const t = wikidataTime.replace(/^\+/, "").slice(0, 10);
  const len = precision >= 11 ? 10 : precision === 10 ? 7 : precision === 9 ? 4 : 0;
  return len > 0 && t.slice(0, len) === dobIso.slice(0, len);
}

/** Identity rule: Wikidata item is a human, has a date of birth equal to Sansad's (at the item's precision), and the label's name tokens fit. */
export function identityOk(entity: any, sansadName: string, dobIso: string): { ok: boolean; why: string } {
  const claims = entity?.claims ?? {};
  const isHuman = (claims.P31 ?? []).some((c: any) => c?.mainsnak?.datavalue?.value?.id === "Q5");
  if (!isHuman) return { ok: false, why: "not a human (P31 lacks Q5)" };
  const label: string = entity?.labels?.en?.value ?? "";
  if (!label) return { ok: false, why: "no English label" };
  if (!tokensCompatible(label, sansadName) && !surnameAndGiven(label, sansadName)) return { ok: false, why: `name mismatch: Wikidata '${label}' vs Sansad '${sansadName}'` };
  const dobs: { time: string; precision: number }[] = (claims.P569 ?? []).map((c: any) => c?.mainsnak?.datavalue?.value).filter((v: any) => v?.time);
  if (!dobs.length) return { ok: false, why: "Wikidata has no date of birth (P569)" };
  const hit = dobs.find((d) => dobMatches(d.time, d.precision ?? 11, dobIso));
  if (!hit) return { ok: false, why: `date of birth mismatch: Wikidata ${dobs.map((d) => d.time.replace(/^\+/, "").slice(0, 10)).join(", ")} vs Sansad ${dobIso}` };
  return { ok: true, why: `Wikidata P569 ${hit.time.replace(/^\+/, "").slice(0, 10)} (precision ${hit.precision}) equals Sansad date of birth ${dobIso}; label '${label}'` };
}

/** Same surname token and at least one shared given-name token (handles "G Kumar Naik" vs "Kumar Naik G"). */
function surnameAndGiven(a: string, b: string): boolean {
  const ta = nameTokens(a), tb = nameTokens(b);
  if (!ta.length || !tb.length) return false;
  const last = tb[tb.length - 1];
  return ta.includes(last) && ta.some((t) => tb.includes(t) && t !== last);
}

/** Licences the schema accepts (see schema/mp.ts). */
export function licenceOk(short: string): boolean {
  return /^(CC0( 1\.0)?|Public domain|CC BY(-SA)? \d\.\d|GODL-India)$/.test(short.trim());
}

export function stripHtml(s: string | undefined): string {
  return (s ?? "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
