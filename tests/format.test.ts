import { describe, expect, test } from "vitest";
import { formatInr, formatPct, promiseLabel, reportUrl } from "../lib/format.ts";

describe("formatInr", () => {
  test("crore", () => { expect(formatInr(42000000)).toBe("₹4.20 crore"); });
  test("large crore with grouping", () => { expect(formatInr(1234500000000)).toBe("₹1,23,450.00 crore"); });
  test("lakh", () => { expect(formatInr(500000)).toBe("₹5.00 lakh"); });
  test("below a lakh uses Indian grouping", () => { expect(formatInr(50000)).toBe("₹50,000"); });
  test("zero", () => { expect(formatInr(0)).toBe("₹0"); });
});

test("formatPct", () => { expect(formatPct(85)).toBe("85%"); expect(formatPct(52.14)).toBe("52.1%"); });

describe("promiseLabel", () => {
  test("owner status shown", () => { expect(promiseLabel({ proposed_status: "done", status: "partly_done" })).toBe("Partly done"); });
  test("proposed only is under review", () => { expect(promiseLabel({ proposed_status: "done" })).toBe("Under review"); });
});

test("reportUrl prefills a GitHub issue", () => {
  const u = new URL(reportUrl("data/states/karnataka/mps/x/basics.yaml", "party"));
  expect(u.origin + u.pathname).toBe("https://github.com/Netabook/Netabook/issues/new");
  expect(u.searchParams.get("title")).toContain("basics.yaml");
  expect(u.searchParams.get("body")).toContain("party");
});
