import { expect, test } from "vitest";
import { SCHEMAS } from "../schema/index.ts";

test("corrections schema", () => {
  expect(SCHEMAS.corrections.safeParse({ corrections: [{ date: "2026-12-05", file: "data/x.yaml", change: "Fixed vote count", reason: "Typo against ECI result" }] }).success).toBe(true);
  expect(SCHEMAS.corrections.safeParse({ corrections: [{ date: "2026-12-05", file: "data/x.yaml", change: "x" }] }).success).toBe(false);
});
