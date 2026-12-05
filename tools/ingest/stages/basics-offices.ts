import { fact } from "../lib/fact.ts";
import { ordinal, prsTerm, sansadPositions } from "../lib/sources.ts";
import type { PrsTerm } from "./prs-terms.ts";

/** "Member of Parliament, 17th Lok Sabha (Dharwad)" rows from PRS term pages; Sansad's "Elected to Nth Lok Sabha" where PRS has no page. */
export function prsTermPagesToOffices(terms: Map<number, PrsTerm>, today: string, constituency: string, sansadElected: Map<number, string>, name: string, code: number): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const [t, p] of terms) {
    if (t === 18) continue; // current term: the current Lok Sabha membership is not an "earlier" office
    const from = p.page.startOfTerm;
    const to = p.page.endOfTerm && /^\d{4}-\d{2}-\d{2}$/.test(p.page.endOfTerm) ? p.page.endOfTerm : undefined;
    if (!from || !/^\d{4}-\d{2}-\d{2}$/.test(from)) continue;
    out.push(fact({ office: `Member of Parliament, ${ordinal(t)} Lok Sabha (${constituency})`, from, ...(to ? { to } : {}) }, prsTerm(t, p.page.name, p.url, "Start of Term / End of Term"), to ?? from, today));
  }
  for (const [t, period] of sansadElected) {
    if (t === 18 || terms.has(t)) continue;
    out.push(
      fact({ office: `Member of Parliament, ${ordinal(t)} Lok Sabha`, from: period }, sansadPositions(name, code, `Positions held: 'Elected to ${ordinal(t)} Lok Sabha', period '${period}'`), period, today, {
        note: /^\d{4}$/.test(period) ? "Sansad gives the year only." : undefined,
      }),
    );
  }
  return out;
}
