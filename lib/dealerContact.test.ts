import { describe, expect, test } from "vitest";
import { contactFor, dealerSpoke } from "./dealerContact";

describe("dealer contacts (R38)", () => {
  test("a call reached the dealer only when he said something", () => {
    expect(dealerSpoke(undefined)).toBe(false);
    expect(dealerSpoke("assistant: नमस्ते जी, मोलभाव की AI कॉल है, और कॉल रिकॉर्ड हो रही है।")).toBe(false);
    expect(dealerSpoke("assistant: नमस्ते जी\nuser: ")).toBe(false);
    expect(dealerSpoke("assistant: नमस्ते जी\nuser: हाँ जी बोलिए")).toBe(true);
  });

  test("a real dealer's number; never a demo dealer's; never one who opted out", () => {
    const base = { _id: "d1", phoneE164: "+919829012345" };
    expect(contactFor({ ...base, isDemo: false, consent: "opted_in" })).toEqual({ dealerId: "d1", kind: "number", phone: "+919829012345" });
    expect(contactFor({ ...base, isDemo: false, consent: "test_ok" })).toEqual({ dealerId: "d1", kind: "number", phone: "+919829012345" });
    expect(contactFor({ ...base, isDemo: true, consent: "test_ok" })).toEqual({ dealerId: "d1", kind: "demo" });
    expect(contactFor({ ...base, isDemo: false, consent: "opted_out" })).toEqual({ dealerId: "d1", kind: "opted_out" });
  });
});
