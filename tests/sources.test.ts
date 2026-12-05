import { describe, expect, test } from "vitest";
import { checkSource, loadApproved } from "../schema/sources.ts";

const approved = [{ domain: "eci.gov.in", tier: 1 as const, name: "ECI" }];
const s = (url: string, tier: 1 | 2 | 3 = 1) => ({ name: "x", url, tier });

describe("checkSource", () => {
  test("subdomain of approved domain ok", () => { expect(checkSource(s("https://affidavit.eci.gov.in/x"), approved)).toBeNull(); });
  test("exact domain ok, case-insensitive", () => { expect(checkSource(s("https://ECI.gov.in/"), approved)).toBeNull(); });
  test("look-alike suffix rejected", () => { expect(checkSource(s("https://eci.gov.in.example.com/x"), approved)).toContain("not approved"); });
  test("look-alike prefix rejected", () => { expect(checkSource(s("https://fakeeci.gov.in"), approved)).toContain("not approved"); });
  test("wrong tier rejected", () => { expect(checkSource(s("https://eci.gov.in/x", 2), approved)).toContain("tier"); });
  test("archive_url host is not checked against list", () => {
    expect(checkSource({ ...s("https://eci.gov.in/x"), archive_url: "https://web.archive.org/web/1/x" }, approved)).toBeNull();
  });
});

describe("approved.yaml", () => {
  const list = loadApproved("sources/approved.yaml");
  test("has entries, no duplicates, valid tiers", () => {
    expect(list.length).toBeGreaterThan(10);
    const domains = list.map((a) => a.domain);
    expect(new Set(domains).size).toBe(domains.length);
    for (const a of list) expect([1, 2, 3]).toContain(a.tier);
  });
});
