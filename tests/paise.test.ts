import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { SCHEMAS } from "../schema/index.ts";

const load = () => parse(readFileSync("tests/fixtures/mp/affidavits.yaml", "utf8"));
const ok = (d: unknown) => SCHEMAS.affidavits.safeParse(d).success;

test("affidavit amounts keep paise exactly as declared", () => {
  const d = load();
  d.affidavits[0].liabilities.value = 50402455.94;
  d.affidavits[0].assets.total.value = 73714531.1;
  expect(ok(d)).toBe(true);
});

test("affidavit amounts reject more than two decimal places", () => {
  const d = load();
  d.affidavits[0].liabilities.value = 50402455.945;
  expect(ok(d)).toBe(false);
});

test("affidavit amounts stay non-negative", () => {
  const d = load();
  d.affidavits[0].liabilities.value = -1;
  expect(ok(d)).toBe(false);
});

test("MPLADS amounts stay whole rupees", () => {
  const m = {
    years: [{ value: { year: "2024-25", released: 1.5, sanctioned: 0, spent: 0, unspent: 0 },
      unit: "inr", source: { name: "MPLADS", url: "https://mplads.mospi.gov.in/", tier: 1 }, as_of: "2025-03", checked: "2026-12-05" }],
  };
  expect(SCHEMAS.mplads.safeParse(m).success).toBe(false);
});

test("occupation is optional when the source page does not show it", () => {
  const d = load();
  delete d.affidavits[0].occupation_self;
  expect(ok(d)).toBe(true);
});
