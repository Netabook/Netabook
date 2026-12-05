import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { Roster } from "../schema/place.ts";

test("Karnataka roster: 28 MPs, PCs 1–28, unique ids, 4 Union ministers", () => {
  const r = Roster.parse(parse(readFileSync("data/states/karnataka/roster.yaml", "utf8")));
  expect(r.mps.length).toBe(28);
  expect(r.mps.map((m) => m.pc_number).sort((a, b) => a - b)).toEqual(Array.from({ length: 28 }, (_, i) => i + 1));
  expect(new Set(r.mps.map((m) => m.mp_id)).size).toBe(28);
  expect(r.mps.filter((m) => m.union_minister).map((m) => m.mp_id).sort()).toEqual(
    ["h-d-kumaraswamy", "pralhad-joshi", "shobha-karandlaje", "v-somanna"],
  );
});
