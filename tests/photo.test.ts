import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { SCHEMAS } from "../schema/index.ts";

const base = () => parse(readFileSync("tests/fixtures/mp/basics.yaml", "utf8"));
const photo = {
  image_url: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Example.jpg/480px-Example.jpg",
  file_page: "https://commons.wikimedia.org/wiki/File:Example.jpg",
  license: "CC BY-SA 4.0",
  license_url: "https://creativecommons.org/licenses/by-sa/4.0",
  author: "Example Author",
  checked: "2026-12-05",
};
const ok = (p: unknown) => { const d = base(); d.photo = p; return SCHEMAS.basics.safeParse(d).success; };

test("Wikimedia Commons photo link with free licence is accepted", () => { expect(ok(photo)).toBe(true); });
test("image must be on upload.wikimedia.org", () => { expect(ok({ ...photo, image_url: "https://sansad.in/x.jpg" })).toBe(false); });
test("file page must be a Commons File: page", () => { expect(ok({ ...photo, file_page: "https://en.wikipedia.org/wiki/Example" })).toBe(false); });
test("only free licences", () => {
  for (const l of ["CC0", "Public domain", "CC BY 4.0", "CC BY-SA 3.0", "GODL-India"]) expect(ok({ ...photo, license: l })).toBe(true);
  expect(ok({ ...photo, license: "Fair use" })).toBe(false);
});
test("author is required", () => { const { author, ...rest } = photo; expect(ok(rest)).toBe(false); });
test("licence link host is pinned", () => { expect(ok({ ...photo, license_url: "https://example.com/l" })).toBe(false); });
