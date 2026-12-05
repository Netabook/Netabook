import { describe, expect, test } from "vitest";
import { validateRepo, type Issue } from "../lib/validate-repo.ts";

const TODAY = "2026-12-05";
const has = (list: Issue[], file: string, text: string) =>
  list.some((i) => i.file.endsWith(file) && i.message.includes(text));

describe("validateRepo", () => {
  test("clean repo has no errors", () => {
    const r = validateRepo("tests/fixtures/repo-ok", TODAY);
    if (r.errors.length) console.error(r.errors);
    expect(r.errors).toEqual([]);
  });

  const bad = validateRepo("tests/fixtures/repo-bad", TODAY);
  test("broken YAML reported by file", () => { expect(has(bad.errors, "example-mp/promises.yaml", "YAML")).toBe(true); });
  test("misspelled file is an unknown file", () => { expect(has(bad.errors, "promsies.yaml", "unknown file")).toBe(true); });
  test("unapproved domain rejected", () => { expect(has(bad.errors, "elections.yaml", "not approved")).toBe(true); });
  test("tier 3 on evidence rejected", () => { expect(has(bad.errors, "ministry.yaml", "tier 3 only")).toBe(true); });
  test("tier 3 quote without archive warns", () => { expect(has(bad.warnings, "ministry.yaml", "missing archive")).toBe(true); });
  test("tier 3 quote is not itself an error", () => {
    expect(bad.errors.some((i) => i.file.endsWith("ministry.yaml") && i.path.endsWith("quote") && i.message.includes("tier 3"))).toBe(false);
  });
});

describe("validateRepo layout rules", () => {
  const bad = validateRepo("tests/fixtures/repo-bad", TODAY);
  test("stray yaml under data is unknown", () => { expect(has(bad.errors, "karnataka/notes.yaml", "unknown file")).toBe(true); });
  test("mp_id must match folder", () => { expect(has(bad.errors, "basics.yaml", "folder")).toBe(true); });
});
