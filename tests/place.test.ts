import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parse } from "yaml";
import { SCHEMAS } from "../schema/index.ts";
import { INDICATORS } from "../schema/place.ts";

const load = (p: string) => parse(readFileSync(p, "utf8"));

describe("place schemas", () => {
  for (const k of ["constituency", "district", "roster"] as const) {
    test(`${k} fixture parses`, () => {
      const r = SCHEMAS[k].safeParse(load(`tests/fixtures/place/${k}.yaml`));
      if (!r.success) console.error(JSON.stringify(r.error.issues));
      expect(r.success).toBe(true);
    });
  }
  test("unknown indicator fails", () => {
    const d = load("tests/fixtures/place/district.yaml");
    d.indicators.happiness = d.indicators.literacy_total;
    expect(SCHEMAS.district.safeParse(d).success).toBe(false);
  });
  test("indicator ids unique", () => {
    const ids = INDICATORS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
