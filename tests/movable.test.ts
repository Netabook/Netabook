import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { SCHEMAS } from "../schema/index.ts";

test("affidavit without movable/immovable split still parses (total required)", () => {
  const d = parse(readFileSync("tests/fixtures/mp/affidavits.yaml", "utf8"));
  delete d.affidavits[0].assets.movable;
  delete d.affidavits[0].assets.immovable;
  expect(SCHEMAS.affidavits.safeParse(d).success).toBe(true);
  delete d.affidavits[0].assets.total;
  expect(SCHEMAS.affidavits.safeParse(d).success).toBe(false);
});
