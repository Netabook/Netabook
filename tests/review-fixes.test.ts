import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { parse, stringify } from "yaml";
import { validateRepo } from "../lib/validate-repo.ts";
import { SCHEMAS } from "../schema/index.ts";
import { checkSourceListChange } from "../lib/source-list-guard.ts";

const TODAY = "2026-12-05";
const MP = "data/states/karnataka/mps/example-mp";
function repoWith(edit: (root: string) => void) {
  const root = mkdtempSync(join(tmpdir(), "netabook-"));
  cpSync("tests/fixtures/repo-ok", root, { recursive: true });
  edit(root);
  return validateRepo(root, TODAY);
}
const editYaml = (root: string, rel: string, f: (d: any) => void) => {
  const p = join(root, rel);
  const d = parse(readFileSync(p, "utf8"));
  f(d);
  writeFileSync(p, stringify(d));
};
const load = (p: string) => parse(readFileSync(p, "utf8"));

describe("C1: URLs inside values are checked", () => {
  test("javascript: profile rejected", () => {
    const r = repoWith((root) => editYaml(root, `${MP}/basics.yaml`, (d) => { d.official_profile.value = "javascript:alert(1)"; }));
    expect(r.errors.length).toBeGreaterThan(0);
  });
  test("question url on unapproved host rejected", () => {
    const r = repoWith((root) => editYaml(root, `${MP}/parliament.yaml`, (d) => { d.terms[0].questions[0].value.url = "https://evil.example/q"; }));
    expect(r.errors.some((e) => e.message.includes("not approved"))).toBe(true);
  });
});

describe("M2: archive links limited to archive services", () => {
  test("archive_url on other host rejected", () => {
    const r = repoWith((root) => editYaml(root, `${MP}/elections.yaml`, (d) => { d.elections[0].source.archive_url = "https://evil.example/a"; }));
    expect(r.errors.some((e) => e.message.includes("archive"))).toBe(true);
  });
  test("web.archive.org accepted", () => {
    const r = repoWith((root) => editYaml(root, `${MP}/elections.yaml`, (d) => { d.elections[0].source.archive_url = "https://web.archive.org/web/2024/https://results.eci.gov.in/x"; }));
    expect(r.errors).toEqual([]);
  });
});

describe("I1: displayed place fields are sourced", () => {
  test("plain constituency reservation fails", () => {
    const d = load("tests/fixtures/place/constituency.yaml");
    d.reservation = "SC";
    expect(SCHEMAS.constituency.safeParse(d).success).toBe(false);
  });
  test("plain DISHA district fails", () => {
    const d = load("tests/fixtures/mp/duties.yaml");
    d.disha[0].district = "Example";
    expect(SCHEMAS.duties.safeParse(d).success).toBe(false);
  });
  test("plain district name fails", () => {
    const d = load("tests/fixtures/place/district.yaml");
    d.name = "Example";
    expect(SCHEMAS.district.safeParse(d).success).toBe(false);
  });
});

describe("I2: money unit enforced", () => {
  test("MPLADS year in lakh rejected", () => {
    const d = load("tests/fixtures/mp/mplads.yaml");
    d.years[0].unit = "lakh_inr";
    expect(SCHEMAS.mplads.safeParse(d).success).toBe(false);
  });
  test("MPLADS work without inr unit rejected", () => {
    const d = load("tests/fixtures/mp/mplads.yaml");
    delete d.works[0].unit;
    expect(SCHEMAS.mplads.safeParse(d).success).toBe(false);
  });
  test("indicator unit must match registry", () => {
    const d = load("tests/fixtures/place/district.yaml");
    d.indicators.per_capita_income = { ...d.indicators.literacy_total, unit: "lakh_inr", value: 2 };
    expect(SCHEMAS.district.safeParse(d).success).toBe(false);
  });
});

describe("I3: approved-source list changes stand alone", () => {
  test("list changed together with data → error", () => {
    expect(checkSourceListChange(["sources/approved.yaml", "data/states/karnataka/mps/x/basics.yaml"])).toContain("own pull request");
  });
  test("list changed alone → ok", () => { expect(checkSourceListChange(["sources/approved.yaml"])).toBeNull(); });
  test("data alone → ok", () => { expect(checkSourceListChange(["data/a.yaml"])).toBeNull(); });
});

describe("I4: not_applicable dated, derived inputs resolve", () => {
  test("not_applicable without checked fails", () => {
    const d = load("tests/fixtures/mp/parliament.yaml");
    delete d.terms[0].private_bills_count.checked;
    expect(SCHEMAS.parliament.safeParse(d).success).toBe(false);
  });
  test("derived input that doesn't resolve is an error", () => {
    const r = repoWith((root) => editYaml(root, `${MP}/affidavits.yaml`, (d) => {
      d.asset_change = [{ value: 10, derived: true, formula: "(b-a)/a*100", inputs: ["affidavits[5].assets.total"] }];
    }));
    expect(r.errors.some((e) => e.message.includes("derived input"))).toBe(true);
  });
  test("derived input that resolves to a sourced number is fine", () => {
    const r = repoWith((root) => editYaml(root, `${MP}/affidavits.yaml`, (d) => {
      d.asset_change = [{ value: 0, derived: true, formula: "a-a", inputs: ["affidavits[0].assets.total"] }];
    }));
    expect(r.errors).toEqual([]);
  });
});

describe("link check does not flag ordinary text", () => {
  test("text with a colon and space is not a link", () => {
    const r = repoWith((root) => editYaml(root, `${MP}/affidavits.yaml`, (d) => { d.affidavits[0].occupation_self.value = "Note: agriculture"; }));
    expect(r.errors).toEqual([]);
  });
});
