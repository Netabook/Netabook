import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { parse, stringify } from "yaml";
import { SCHEMAS } from "../schema/index.ts";
import { validateRepo } from "../lib/validate-repo.ts";

const load = (p: string) => parse(readFileSync(p, "utf8"));
const MP = "data/states/karnataka/mps/example-mp";
function repoWith(edit: (root: string) => void) {
  const root = mkdtempSync(join(tmpdir(), "netabook-v2-"));
  cpSync("tests/fixtures/repo-ok", root, { recursive: true });
  edit(root);
  return validateRepo(root, "2026-12-05");
}
const editYaml = (root: string, rel: string, f: (d: any) => void) => {
  const p = join(root, rel); const d = parse(readFileSync(p, "utf8")); f(d); writeFileSync(p, stringify(d));
};
const x = (url: string) => ({ name: "MP official X account", url, tier: 3 });

describe("partial sections are allowed", () => {
  test("basics without constituency number", () => {
    const d = load("tests/fixtures/mp/basics.yaml"); delete d.constituency.number;
    expect(SCHEMAS.basics.safeParse(d).success).toBe(true);
  });
  test("question without url", () => {
    const d = load("tests/fixtures/mp/parliament.yaml"); delete d.terms[0].questions[0].value.url;
    expect(SCHEMAS.parliament.safeParse(d).success).toBe(true);
  });
  test("mplads with only year totals", () => {
    const d = load("tests/fixtures/mp/mplads.yaml"); delete d.entitlement_per_year; delete d.works;
    expect(SCHEMAS.mplads.safeParse(d).success).toBe(true);
  });
  test("duties with only SAGY or only DISHA", () => {
    const a = load("tests/fixtures/mp/duties.yaml"); delete a.disha;
    const b = load("tests/fixtures/mp/duties.yaml"); delete b.sagy;
    expect(SCHEMAS.duties.safeParse(a).success).toBe(true);
    expect(SCHEMAS.duties.safeParse(b).success).toBe(true);
  });
});

describe("tier 3 quotes must come from the MP's own declared accounts", () => {
  const withQuote = (root: string, quoteUrl: string, accounts?: string[]) => {
    if (accounts) editYaml(root, `${MP}/basics.yaml`, (d) => {
      d.official_accounts = accounts.map((u) => ({ value: u, source: { name: "sansad.in profile", url: "https://sansad.in/ls/members/1", tier: 1 }, as_of: "2026-12-05", checked: "2026-12-05" }));
    });
    editYaml(root, `${MP}/promises.yaml`, (d) => { d.promises[0].quote.source = x(quoteUrl); d.promises[0].quote.as_of = "2024-03-01"; });
  };
  const addTier3 = (root: string) => {
    const p = join(root, "sources/approved.yaml");
    writeFileSync(p, readFileSync(p, "utf8") + "  - { domain: x.com, tier: 3, name: X }\n");
  };
  test("quote from declared account is ok (warns only for archive)", () => {
    const r = repoWith((root) => { addTier3(root); withQuote(root, "https://x.com/examplemp/status/1", ["https://x.com/examplemp"]); });
    expect(r.errors).toEqual([]);
  });
  test("quote from another account on the same site is rejected", () => {
    const r = repoWith((root) => { addTier3(root); withQuote(root, "https://x.com/someoneelse/status/1", ["https://x.com/examplemp"]); });
    expect(r.errors.some((e) => e.message.includes("official account"))).toBe(true);
  });
  test("lookalike handle prefix is rejected", () => {
    const r = repoWith((root) => { addTier3(root); withQuote(root, "https://x.com/examplemp2/status/1", ["https://x.com/examplemp"]); });
    expect(r.errors.some((e) => e.message.includes("official account"))).toBe(true);
  });
  test("tier 3 quote with no declared accounts is rejected", () => {
    const r = repoWith((root) => { addTier3(root); withQuote(root, "https://x.com/examplemp/status/1"); });
    expect(r.errors.some((e) => e.message.includes("official account"))).toBe(true);
  });
  test("official account itself must be sourced from tier 1 or 2", () => {
    const r = repoWith((root) => {
      addTier3(root);
      editYaml(root, `${MP}/basics.yaml`, (d) => {
        d.official_accounts = [{ value: "https://x.com/examplemp", source: x("https://x.com/examplemp"), as_of: "2026-12-05", checked: "2026-12-05" }];
      });
    });
    expect(r.errors.length).toBeGreaterThan(0);
  });
});
