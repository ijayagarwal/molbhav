import { describe, expect, test } from "vitest";
import { format, formatDate, formatWhen } from "./format";

// 2 Dec 2026, 21:30 IST.
const AT = Date.UTC(2026, 11, 2, 16, 0);

describe("format helpers", () => {
  test("fills placeholders and leaves unknown ones visible", () => {
    expect(format("₹{x} कम · {y}", { x: "5,470" })).toBe("₹5,470 कम · {y}");
  });

  test("dates are in IST, in the page's language, with Western digits (hard rule 9)", () => {
    expect(formatWhen(AT, "en", "date")).toBe("2 Dec 2026");
    const hi = formatWhen(AT, "hi", "date");
    expect(hi).toMatch(/^2 दिस/);
    expect(hi).toContain("2026");
    expect(hi).not.toMatch(/[०-९]/);
    expect(formatWhen(AT, "en", "dateTime")).toMatch(/9:30\s?pm/i);
    expect(formatWhen(AT, "hi", "shortDateTime")).toMatch(/^2\/12\/26/);
    expect(formatDate(AT, "hi")).toMatch(/^2 दिस/);
  });
});
