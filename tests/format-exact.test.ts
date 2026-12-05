import { describe, expect, test } from "vitest";
import { formatInr, formatInrExact, formatInrAxis, formatDate } from "../lib/format.ts";

describe("formatInrExact", () => {
  test("keeps paise with Indian grouping", () => { expect(formatInrExact(50402455.94)).toBe("₹5,04,02,455.94"); });
  test("one decimal place is shown as two", () => { expect(formatInrExact(73714531.1)).toBe("₹7,37,14,531.10"); });
  test("whole rupees show no decimals", () => { expect(formatInrExact(1346593)).toBe("₹13,46,593"); });
  test("nil is ₹0", () => { expect(formatInrExact(0)).toBe("₹0"); });
  test("below a lakh", () => { expect(formatInrExact(7094.5)).toBe("₹7,094.50"); expect(formatInrExact(50000)).toBe("₹50,000"); });
  test("float noise does not invent paise", () => { expect(formatInrExact(9109975.75)).toBe("₹91,09,975.75"); expect(formatInrExact(0.1 + 0.2)).toBe("₹0.30"); });
});

describe("formatInr keeps paise below a lakh", () => {
  test("paise", () => { expect(formatInr(7094.5)).toBe("₹7,094.50"); });
  test("rounded above a lakh", () => { expect(formatInr(50402455.94)).toBe("₹5.04 crore"); });
});

describe("formatInrAxis", () => {
  test("crore", () => { expect(formatInrAxis(120000000)).toBe("₹12 cr"); });
  test("lakh", () => { expect(formatInrAxis(4000000)).toBe("₹40 L"); });
  test("zero", () => { expect(formatInrAxis(0)).toBe("₹0"); });
});

describe("formatDate", () => {
  test("partial dates", () => { expect(formatDate("2024")).toBe("2024"); expect(formatDate("2024-06")).toBe("Jun 2024"); expect(formatDate("1990-11-16")).toBe("16 Nov 1990"); });
});
