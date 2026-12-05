import { describe, expect, test } from "vitest";
import { z } from "zod";
import { fact, notApplicable, derived, checkDates } from "../schema/fact.ts";

const src = { name: "ECI affidavit 2024", url: "https://affidavit.eci.gov.in/x", tier: 1 };
const ok = { value: 42, source: src, as_of: "2024-04-03", checked: "2026-12-05" };

describe("fact", () => {
  const F = fact(z.number());
  test("valid fact parses", () => { expect(F.safeParse(ok).success).toBe(true); });
  test("missing checked fails", () => {
    const { checked, ...rest } = ok;
    expect(F.safeParse(rest).success).toBe(false);
  });
  test("invalid month in as_of fails", () => {
    expect(F.safeParse({ ...ok, as_of: "2024-13-01" }).success).toBe(false);
  });
  test("partial as_of accepted", () => {
    expect(F.safeParse({ ...ok, as_of: "2024" }).success).toBe(true);
    expect(F.safeParse({ ...ok, as_of: "2024-04" }).success).toBe(true);
  });
  test("non-http url fails", () => {
    expect(F.safeParse({ ...ok, source: { ...src, url: "ftp://eci.gov.in" } }).success).toBe(false);
  });
  test("unknown key fails", () => {
    expect(F.safeParse({ ...ok, opinion: "bad" }).success).toBe(false);
  });
  test("notApplicable and derived parse", () => {
    expect(notApplicable.safeParse({ not_applicable: true, reason: "Union minister", source: src, as_of: "2026-08-12", checked: "2026-12-05" }).success).toBe(true);
    expect(derived(z.number()).safeParse({ value: 12.5, derived: true, formula: "(b-a)/a*100", inputs: ["a", "b"] }).success).toBe(true);
  });
});

describe("checkDates", () => {
  test("valid", () => { expect(checkDates({ as_of: "2024-04-03", checked: "2026-12-05" }, "2026-12-05")).toBeNull(); });
  test("checked in future", () => {
    expect(checkDates({ as_of: "2024-04-03", checked: "2026-12-06" }, "2026-12-05")).toContain("future");
  });
  test("as_of after checked", () => {
    expect(checkDates({ as_of: "2026-12-06", checked: "2026-12-05" }, "2026-12-07")).toContain("after checked");
  });
  test("partial as_of compares as first day", () => {
    expect(checkDates({ as_of: "2026", checked: "2026-01-01" }, "2026-12-05")).toBeNull();
    expect(checkDates({ as_of: "2026-12", checked: "2026-11-30" }, "2026-12-05")).toContain("after checked");
  });
});
