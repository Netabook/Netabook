import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parse } from "yaml";
import { SCHEMAS } from "../schema/index.ts";

const load = (p: string) => parse(readFileSync(p, "utf8"));
const kinds = ["basics", "elections", "affidavits", "parliament", "mplads", "duties", "promises", "ministry", "gaps"] as const;

describe("MP fixtures parse", () => {
  for (const k of kinds) {
    test(k, () => {
      const r = SCHEMAS[k].safeParse(load(`tests/fixtures/mp/${k}.yaml`));
      if (!r.success) console.error(k, JSON.stringify(r.error.issues, null, 1));
      expect(r.success).toBe(true);
    });
  }
});

const pathOf = (r: any) => r.error.issues.map((i: any) => i.path.join("."));

describe("MP schema rules", () => {
  test("money as text fails at total.value", () => {
    const d = load("tests/fixtures/mp/affidavits.yaml");
    d.affidavits[0].assets.total.value = "4.2 crore";
    const r = SCHEMAS.affidavits.safeParse(d);
    expect(r.success).toBe(false);
    expect(pathOf(r).some((p: string) => p.endsWith("total.value"))).toBe(true);
  });
  test("money must have unit inr", () => {
    const d = load("tests/fixtures/mp/affidavits.yaml");
    delete d.affidavits[0].assets.total.unit;
    expect(SCHEMAS.affidavits.safeParse(d).success).toBe(false);
  });
  test("case status acquitted fails", () => {
    const d = load("tests/fixtures/mp/affidavits.yaml");
    d.affidavits[0].cases.items[0].value.status = "acquitted";
    expect(SCHEMAS.affidavits.safeParse(d).success).toBe(false);
  });
  test("status other than unclear needs evidence", () => {
    const d = load("tests/fixtures/mp/promises.yaml");
    d.promises[0].proposed_status = "done";
    const r = SCHEMAS.promises.safeParse(d);
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error!.issues)).toContain("evidence");
  });
  test("owner status also needs evidence", () => {
    const d = load("tests/fixtures/mp/promises.yaml");
    d.promises[0].status = "not_done";
    expect(SCHEMAS.promises.safeParse(d).success).toBe(false);
  });
  test("extra key such as rating fails (strict)", () => {
    const d = load("tests/fixtures/mp/basics.yaml");
    d.rating = 5;
    expect(SCHEMAS.basics.safeParse(d).success).toBe(false);
  });
  test("attendance may be not_applicable", () => {
    const d = load("tests/fixtures/mp/parliament.yaml");
    d.terms[0].attendance_pct = { not_applicable: true, reason: "Union minister", source: d.terms[0].debates_count.source, as_of: "2026-08-12", checked: "2026-12-05" };
    expect(SCHEMAS.parliament.safeParse(d).success).toBe(true);
  });
  test("duplicate promise ids fail", () => {
    const d = load("tests/fixtures/mp/promises.yaml");
    d.promises.push({ ...d.promises[0] });
    expect(SCHEMAS.promises.safeParse(d).success).toBe(false);
  });
});
