import { describe, expect, test } from "vitest";
import { loadState } from "../lib/load-data.ts";

describe("loadState", () => {
  const s = loadState("tests/fixtures/repo-ok", "karnataka");
  test("roster MPs with their sections", () => {
    expect(s.mps.map((m) => m.entry.mp_id)).toEqual(["example-mp"]);
    expect(Object.keys(s.mps[0].sections).sort()).toEqual(["affidavits", "basics", "duties", "elections", "gaps", "mplads", "parliament", "promises"]);
  });
  test("pcId from constituency name", () => { expect(s.mps[0].pcId).toBe("example"); });
  test("places loaded", () => {
    expect(Object.keys(s.constituencies)).toEqual(["example"]);
    expect(Object.keys(s.districts)).toEqual(["example"]);
  });
  test("real repo: 28 MPs, sections may be empty", () => {
    const k = loadState(".", "karnataka");
    expect(k.mps.length).toBe(28);
    expect(k.mps.find((m) => m.entry.mp_id === "pralhad-joshi")!.pcId).toBe("dharwad");
  });
});
