import { describe, expect, it } from "vitest";
import { Book } from "../src/profile/sources.ts";

const fact = (url: string, as_of: string, checked: string, extra: Record<string, unknown> = {}) => ({
  value: 1, source: { name: `Source ${url}`, url, tier: 1, ...extra }, as_of, checked,
});

describe("Book (one Sources list per section)", () => {
  it("groups facts by source URL and keeps a stable anchor id", () => {
    const b = new Book("x");
    const a = b.add("Assets", fact("https://a.example/1", "2019", "2026-12-01"), "f.yaml", "p[0]");
    const a2 = b.add("Liabilities", fact("https://a.example/1", "2024", "2026-12-05", { locator: "Part B" }), "f.yaml", "p[1]");
    const c = b.add("Cases", fact("https://c.example/", "2024", "2026-12-02"), "f.yaml", "p[2]");
    expect(a).toBe("src-x-1");
    expect(a2).toBe(a);
    expect(c).toBe("src-x-2");
    const [g] = b.list();
    expect(g.n).toBe(2);
    expect(g.labels).toEqual(["Assets", "Liabilities"]);
    expect(g.locators).toEqual(["Part B"]);
    expect(g.asof).toBe("2019 to 2024");
    expect(g.report).toContain("issues/new");
  });
  it("ignores facts without a source (derived values)", () => {
    const b = new Book("y");
    expect(b.add("Change", { value: 3, derived: true }, "f.yaml", "p")).toBeUndefined();
    expect(b.list()).toEqual([]);
  });
});
