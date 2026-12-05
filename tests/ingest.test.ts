import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { decodePackedBlock, decodePacked } from "../tools/ingest/parse/myneta-decode.ts";
import { formatIndian, hasAtMostPaise, parseIndianAmount } from "../tools/ingest/lib/num.ts";
import { parseReport32Sheet, parseReport33, winnerRow } from "../tools/ingest/parse/eci.ts";
import { districtOf, sectorOf, workStatus, portalDate } from "../tools/ingest/parse/mplads.ts";
import { dishaRole, parseDishaState } from "../tools/ingest/parse/disha.ts";
import { nameTokens, slugName, slugify, normPlace, normState, tokensCompatible, titleCaseMinistry } from "../tools/ingest/lib/text.ts";
import { dobMatches, identityOk, licenceOk } from "../tools/ingest/parse/photo.ts";
import { parseAccountUrl, mapGender, reservationOf, parsePeriod, splitMinister } from "../tools/ingest/parse/sansad.ts";
import { parseMpList } from "../tools/ingest/parse/prs.ts";
import { toIsoDate } from "../tools/ingest/lib/dates.ts";
import { extraDigitCandidates } from "../tools/ingest/audit.ts";
import { stateSlug } from "../tools/ingest/lib/state.ts";

const fx = (f: string) => readFileSync(new URL(`./fixtures/ingest/${f}`, import.meta.url), "utf8");

/** Test-side encoder for MyNeta's packed script: byte + t written in base e with the alphabet, delimited by alphabet[e]. */
function encode(text: string, alphabet: string, t: number, e: number) {
  return [...Buffer.from(text, "utf8")].map((b) => (b + t).toString(e).split("").map((d) => alphabet[Number(d)]).join("") + alphabet[e]).join("");
}

describe("MyNeta packed-table decoder", () => {
  const alphabet = "ABCDEFGHIJ";
  it("decodes a packed block with the page's own alphabet", () => {
    const text = "<td>Rs 1,44,16,733</td>";
    expect(decodePackedBlock(encode(text, alphabet, 29, 7), alphabet, 29, 7)).toBe(text);
    const u = "Rs 5,00,000 ₹ ü";
    expect(decodePackedBlock(encode(u, alphabet, 12, 8), alphabet, 12, 8)).toBe(u);
  });
  it("finds packed blocks in a page and never executes them", () => {
    const body = encode("<td>Cash</td>", alphabet, 29, 7);
    const html = `<script>eval(function(h,u,n,t,e,r){/* unpack */}("${body}",0,"${alphabet}",29,7,0))</script>`;
    expect(decodePacked(html)).toEqual(["<td>Cash</td>"]);
  });
});

describe("Indian amounts", () => {
  it("parses groupings, paise and Nil", () => {
    expect(parseIndianAmount("Rs 1,44,16,733")).toBe(14416733);
    expect(parseIndianAmount("5,04,02,455.94")).toBe(50402455.94);
    expect(parseIndianAmount("Nil")).toBe(0);
    expect(parseIndianAmount("Rs 0")).toBe(0);
    expect(parseIndianAmount("12,3456")).toBeNull();
    expect(parseIndianAmount("abc")).toBeNull();
  });
  it("formats in lakh/crore grouping", () => {
    expect(formatIndian(14416733)).toBe("1,44,16,733");
    expect(formatIndian(50402455.94)).toBe("5,04,02,455.94");
    expect(formatIndian(999)).toBe("999");
    expect(formatIndian(100000)).toBe("1,00,000");
    expect(hasAtMostPaise(0.1 + 0.2)).toBe(true);
    expect(hasAtMostPaise(1.234)).toBe(false);
  });
  it("detects an extra typed digit", () => {
    expect(extraDigitCandidates(144167333, "worth Rs 1,44,16,733 only")).toEqual(["1,44,16,733"]);
    expect(extraDigitCandidates(14416733, "worth Rs 1,44,16,733 only")).toEqual([]);
  });
});

describe("ECI reports", () => {
  it("parses a report 32 sheet", () => {
    const pc = parseReport32Sheet("S10-11", JSON.parse(fx("eci-r32-sheet.json")))!;
    expect(pc).toMatchObject({ stateName: "Karnataka", number: 11, name: "Dharwad", reservation: "GEN", electors: 1873512, turnoutPct: 71.88, nota: 6011, margin: 71920 });
    expect(pc.winner).toEqual({ party: "BJP", candidate: "Pralhad Joshi", votes: 716231 });
    expect(parseReport32Sheet("Sheet1", [])).toBeNull();
  });
  it("parses report 33 and picks the winner", () => {
    const rows = parseReport33(JSON.parse(fx("eci-r33-rows.json")));
    expect(rows).toHaveLength(2);
    const pc = parseReport32Sheet("S10-11", JSON.parse(fx("eci-r32-sheet.json")))!;
    const w = winnerRow(rows, pc);
    expect(w.row?.candidate).toBe("PRALHAD JOSHI");
    expect(w.row?.votes).toBe(716231);
  });
  it("fails loudly when the layout changes", () => {
    expect(() => parseReport33([["x", "y"]])).toThrow(/layout changed/);
  });
});

describe("MPLADS mapping", () => {
  it("maps portal stages to schema statuses", () => {
    expect(workStatus("anything", true)).toBe("completed");
    expect(workStatus("Work partially Completed", false)).toBe("ongoing");
    expect(workStatus("Unknown stage", false)).toBeNull();
  });
  it("extracts sector, district and date", () => {
    const r = JSON.parse(fx("mplads-report.json"));
    expect(sectorOf(r.activity)).toBe("2.7 Roads and Bridges");
    expect(districtOf(r.ida)).toBe("Dharwad");
    expect(portalDate(r.date)).toBe("2025-06-10");
  });
});

describe("DISHA PDF lines", () => {
  it("reads one state's rows only", () => {
    const rows = parseDishaState(fx("disha-sample.txt"), "Karnataka");
    expect(rows.map((r) => [r.name, r.role, r.constituency])).toEqual([
      ["Shri Pralhad Joshi", "Chairperson", "Dharwad"],
      ["Shri Jagadish Shettar", "Special Invitee", "Belgaum"],
      ["Shri G Kumar Naik", "Co-Chairperson", "Raichur"],
    ].map((x) => expect.arrayContaining(x)) as any);
    expect(parseDishaState(fx("disha-sample.txt"), "Goa")).toHaveLength(1);
  });
  it("maps roles; Special Invitee has no schema role", () => {
    expect(dishaRole("Chairperson")).toBe("chair");
    expect(dishaRole("Co-Chairperson")).toBe("co_chair");
    expect(dishaRole("Special Invitee")).toBeNull();
  });
});

describe("names, slugs, places", () => {
  it("slugs MP ids", () => {
    expect(slugName("Shri G. Kumar Naik")).toBe("g-kumar-naik");
    expect(slugName("Dr. Prashant Yadaorao Padole")).toBe(slugify("Prashant Yadaorao Padole"));
    expect(slugify("Bangalore South")).toBe("bangalore-south");
  });
  it("strips titles and matches name variants", () => {
    expect(nameTokens("Shri Pralhad Joshi")).toEqual(["pralhad", "joshi"]);
    expect(tokensCompatible("Pralhad Venkatesh Joshi", "Pralhad Joshi")).toBe(true);
    expect(tokensCompatible("Pralhad Joshi", "Vinod Asooti")).toBe(false);
  });
  it("normalises places and states", () => {
    expect(normPlace("Dharwad (SC)")).toBe(normPlace("dharwad"));
    expect(normState("Keralam")).toBe(normState("Kerala"));
    expect(stateSlug("Tamil Nadu")).toBe("tamil-nadu");
  });
  it("title-cases ministries keeping small words", () => {
    expect(titleCaseMinistry("AGRICULTURE AND FARMERS WELFARE")).toBe("Agriculture and Farmers Welfare");
  });
});

describe("DOB identity and licence", () => {
  const entity = (time: string, precision = 11, label = "Pralhad Joshi", human = true) => ({
    labels: { en: { value: label } },
    claims: { P31: [{ mainsnak: { datavalue: { value: { id: human ? "Q5" : "Q1" } } } }], P569: [{ mainsnak: { datavalue: { value: { time, precision } } } }] },
  });
  it("matches at the item's precision", () => {
    expect(dobMatches("+1962-11-27T00:00:00Z", 11, "1962-11-27")).toBe(true);
    expect(dobMatches("+1962-11-27T00:00:00Z", 11, "1962-11-28")).toBe(false);
    expect(dobMatches("+1962-00-00T00:00:00Z", 9, "1962-11-27")).toBe(true);
  });
  it("accepts only a matching human", () => {
    expect(identityOk(entity("+1962-11-27T00:00:00Z"), "Pralhad Joshi", "1962-11-27").ok).toBe(true);
    expect(identityOk(entity("+1970-01-01T00:00:00Z"), "Pralhad Joshi", "1962-11-27").ok).toBe(false);
    expect(identityOk(entity("+1962-11-27T00:00:00Z", 11, "Someone Else"), "Pralhad Joshi", "1962-11-27").ok).toBe(false);
    expect(identityOk(entity("+1962-11-27T00:00:00Z", 11, "Pralhad Joshi", false), "Pralhad Joshi", "1962-11-27").ok).toBe(false);
  });
  it("allows only free licences", () => {
    expect(licenceOk("CC BY-SA 4.0")).toBe(true);
    expect(licenceOk("CC0")).toBe(true);
    expect(licenceOk("GODL-India")).toBe(true);
    expect(licenceOk("CC BY-NC 4.0")).toBe(false);
    expect(licenceOk("All rights reserved")).toBe(false);
  });
});

describe("Sansad and PRS helpers", () => {
  it("maps simple fields", () => {
    expect(mapGender("Male")).toBe("male");
    expect(reservationOf("Dharwad (SC)")).toBe("SC");
    expect(toIsoDate("27-Nov-1962")).toBe("1962-11-27");
    expect(toIsoDate("11.12.2025")).toBe("2025-12-11");
  });
  it("accepts only single-segment account URLs", () => {
    expect(parseAccountUrl("https://twitter.com/JoshiPralhad")).toContain("JoshiPralhad");
    expect(parseAccountUrl("https://twitter.com/a/b/c")).toBeNull();
    expect(parseAccountUrl("not a url")).toBeNull();
  });
  it("reads position periods and minister titles", () => {
    expect(parsePeriod("07-Sep-2018 to 25-May-2019")).toMatchObject({ from: "2018-09-07", to: "2019-05-25" });
    expect(splitMinister("Union Cabinet Minister, Ministry of Coal")).not.toBeNull;
  });
  it("parses the PRS list pager with encoded ampersands", () => {
    const html = `<div class="views-row"><h3><a href="/mptrack/18th-lok-sabha/x">X Y</a></h3></div><a href="/mptrack?a=1&amp;page=3&amp;per-page=9">3</a>`;
    expect(parseMpList(html).lastPage).toBe(3);
  });
});
