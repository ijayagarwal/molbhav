import { expect, test, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { landedExample } from "./landedExample";

test("the lower steel rate costs more once delivery and unloading are added (lib/pricing.ts totals)", () => {
  const e = landedExample();
  expect(e.low.steelRate).toBeLessThan(e.best.steelRate);
  expect(e.low.totalPaise).toBe(20_165_000);
  expect(e.best.totalPaise).toBe(20_061_000);
  expect(e.extraPaise).toBe(104_000);
});
