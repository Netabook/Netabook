/** Collects the facts behind one section and groups them by source URL for that section's
 *  single "Sources" disclosure. `add` returns the anchor id of the source entry, so a value can link to it. */
import { formatDate, reportUrl } from "../../lib/format.ts";

export type SourceEntry = {
  id: string; name: string; tier: number; url: string; archive?: string;
  locators: string[]; notes: string[]; labels: string[]; n: number; report: string; asof: string; checked: string;
};

export class Book {
  private g = new Map<string, SourceEntry & { a: string[]; c: string[] }>();
  constructor(private key: string) {}

  add(label: string, fact: any, file: string, path: string): string | undefined {
    const s = fact?.source;
    if (!s) return undefined;
    let e = this.g.get(s.url);
    if (!e) {
      e = { id: `src-${this.key}-${this.g.size + 1}`, name: s.name, tier: s.tier, url: s.url, archive: s.archive_url,
        locators: [], notes: [], labels: [], n: 0, report: reportUrl(file, path), asof: "", checked: "", a: [], c: [] };
      this.g.set(s.url, e);
    }
    e.n++;
    if (s.locator && !e.locators.includes(s.locator)) e.locators.push(s.locator);
    if (fact.note && !e.notes.includes(fact.note)) e.notes.push(fact.note);
    if (!e.labels.includes(label)) e.labels.push(label);
    e.a.push(String(fact.as_of));
    e.c.push(String(fact.checked));
    return e.id;
  }

  list(): SourceEntry[] {
    return [...this.g.values()].map(({ a, c, ...e }) => {
      const as = [...a].sort(), cs = [...c].sort();
      const asof = as[0] === as[as.length - 1] ? formatDate(as[0]) : `${formatDate(as[0])} to ${formatDate(as[as.length - 1])}`;
      return { ...e, asof, checked: formatDate(cs[cs.length - 1]) };
    });
  }
}
