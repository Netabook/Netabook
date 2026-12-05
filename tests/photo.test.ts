import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { parse, stringify } from "yaml";
import { SCHEMAS } from "../schema/index.ts";
import { validateRepo } from "../lib/validate-repo.ts";

const MP = "data/states/karnataka/mps/example-mp";
const photo = (value: string) => ({
  value, source: { name: "Sansad member record", url: "https://sansad.in/api_ls/member/1?locale=en", tier: 1, locator: "photoUrl" },
  as_of: "2026-12-05", checked: "2026-12-05",
});
function repo(value: string, writeFile: boolean) {
  const root = mkdtempSync(join(tmpdir(), "netabook-photo-"));
  cpSync("tests/fixtures/repo-ok", root, { recursive: true });
  const p = join(root, MP, "basics.yaml"); const d = parse(readFileSync(p, "utf8"));
  d.photo = photo(value); writeFileSync(p, stringify(d));
  if (writeFile) { mkdirSync(join(root, "public/photos/mps"), { recursive: true }); writeFileSync(join(root, "public", value), "x"); }
  return validateRepo(root, "2026-12-05");
}

test("photo path must be public/photos/mps/<mp-id>.jpg form", () => {
  const d = parse(readFileSync("tests/fixtures/mp/basics.yaml", "utf8"));
  d.photo = photo("photos/mps/example-mp.jpg");
  expect(SCHEMAS.basics.safeParse(d).success).toBe(true);
  d.photo = photo("https://sansad.in/x.jpg");
  expect(SCHEMAS.basics.safeParse(d).success).toBe(false);
});
test("photo file must exist and be named after the MP", () => {
  expect(repo("photos/mps/example-mp.jpg", true).errors).toEqual([]);
  expect(repo("photos/mps/example-mp.jpg", false).errors.some((e) => e.message.includes("photo file"))).toBe(true);
  expect(repo("photos/mps/someone-else.jpg", true).errors.some((e) => e.message.includes("photo file"))).toBe(true);
});
