import { describe, expect, test } from "vitest";
import { niceAxis, perMonth, ranked, initials, yearOf, monthRange } from "../lib/profile-view.ts";

describe("niceAxis", () => {
  test("integer counts get whole, round steps", () => { const a = niceAxis(30, 4, true); expect(a.max).toBe(30); expect(a.ticks.map((t) => t.v)).toEqual([0, 10, 20, 30]); });
  test("rupee axis rounds up", () => { const a = niceAxis(41030489, 4); expect(a.max).toBe(50000000); expect(a.ticks.length).toBeLessThanOrEqual(6); });
  test("small integer max", () => { expect(niceAxis(3, 4, true).ticks.map((t) => t.v)).toEqual([0, 1, 2, 3]); });
});

describe("perMonth", () => {
  test("fills empty months with zero between first and last", () => {
    expect(perMonth(["2024-11-02", "2025-01-10", "2025-01-11"], (d) => d)).toEqual([{ month: "2024-11", n: 1 }, { month: "2024-12", n: 0 }, { month: "2025-01", n: 2 }]);
  });
  test("no items, no months", () => { expect(perMonth([], (d: string) => d)).toEqual([]); });
  test("month range crosses years", () => { expect(monthRange("2024-12", "2025-01")).toEqual(["2024-12", "2025-01"]); });
});

describe("ranked", () => {
  test("largest first and folds the tail", () => {
    const items = ["a", "a", "a", "b", "b", "c", "d", "e"];
    const r = ranked(items, (x) => x, 2);
    expect(r[0]).toEqual({ label: "a", n: 3 });
    expect(r[2]).toMatchObject({ n: 3, other: 3 });
  });
});

test("initials and yearOf", () => {
  expect(initials("H. D. Kumaraswamy")).toBe("HK");
  expect(initials("Tejasvi Surya")).toBe("TS");
  expect(yearOf("2024")).toBe(2024);
  expect(yearOf("2024-07-01")).toBeCloseTo(2024.5, 1);
});
