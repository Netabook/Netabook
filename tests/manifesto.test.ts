import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { parse, stringify } from "yaml";
import { validateRepo } from "../lib/validate-repo.ts";

const MP = "data/states/karnataka/mps/example-mp";
const editYaml = (root: string, rel: string, f: (d: any) => void) => {
  const p = join(root, rel); const d = parse(readFileSync(p, "utf8")); f(d); writeFileSync(p, stringify(d));
};
function run(opts: { origin: "own" | "party_manifesto"; url: string; mpParty?: string }) {
  const root = mkdtempSync(join(tmpdir(), "netabook-manifesto-"));
  cpSync("tests/fixtures/repo-ok", root, { recursive: true });
  const p = join(root, "sources/approved.yaml");
  writeFileSync(p, readFileSync(p, "utf8") + "  - { domain: exampleparty.org, tier: 3, name: Example Party, party: Example Party }\n");
  if (opts.mpParty) editYaml(root, `${MP}/basics.yaml`, (d) => { d.party.value = opts.mpParty; });
  editYaml(root, `${MP}/promises.yaml`, (d) => {
    const q = d.promises[0];
    q.origin = opts.origin; q.venue = "manifesto";
    q.quote.source = { name: "Example Party manifesto 2024", url: opts.url, tier: 3, archive_url: "https://web.archive.org/web/2024/" + opts.url };
    q.quote.as_of = "2024-03-01";
  });
  return validateRepo(root, "2026-12-05");
}

describe("party manifesto quotes", () => {
  test("manifesto item from the MP's own party site is ok", () => {
    expect(run({ origin: "party_manifesto", url: "https://exampleparty.org/manifesto-2024.pdf" }).errors).toEqual([]);
  });
  test("a party site cannot be used for the MP's own words", () => {
    const r = run({ origin: "own", url: "https://exampleparty.org/manifesto-2024.pdf" });
    expect(r.errors.some((e) => e.message.includes("official account"))).toBe(true);
  });
  test("another party's manifesto is rejected", () => {
    const r = run({ origin: "party_manifesto", url: "https://exampleparty.org/manifesto-2024.pdf", mpParty: "Other Party" });
    expect(r.errors.some((e) => e.message.includes("MP's own party"))).toBe(true);
  });
  test("a manifesto item must come from a party site, not a social account", () => {
    const r = run({ origin: "party_manifesto", url: "https://x.com/someone/status/1" });
    expect(r.errors.length).toBeGreaterThan(0);
  });
});
