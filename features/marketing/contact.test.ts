import { describe, expect, test } from "vitest";
import { contactEmail, contactEmails, contactPhone, PRIVACY_UPDATED_AT, TEAM_EMAIL, whatsappDigits, whatsappLink } from "./contact";

describe("the team's email (NEXT_PUBLIC_CONTACT_EMAIL)", () => {
  test("unset or blank: none, so no email link renders", () => {
    expect(contactEmail("")).toBeNull();
    expect(contactEmail("   ")).toBeNull();
  });

  test("a plain address is used as given, trimmed", () => {
    expect(contactEmail(" team@callagent.dev ")).toBe("team@callagent.dev");
    expect(contactEmail("privacy+requests@mail.callagent.co.in")).toBe("privacy+requests@mail.callagent.co.in");
  });

  test("anything that could break or bend a mailto: link renders nothing", () => {
    for (const bad of ["team", "team@", "@callagent.dev", "team@callagent", "a b@callagent.dev", "team@callagent.dev?cc=x@y.z", "team@callagent.dev&body=x", "javascript:alert(1)@x.io", `${"a".repeat(250)}@x.io`]) {
      expect(contactEmail(bad), bad).toBeNull();
    }
  });
});

test("/privacy's date was moved with the 20 Nov 2026 edit (IST midnight)", () => {
  expect(new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(PRIVACY_UPDATED_AT)).toBe("20 November 2026");
});

describe("WhatsApp click-to-chat", () => {
  test("no number, no link", () => {
    expect(whatsappDigits("")).toBeNull();
    expect(whatsappLink("नमस्ते", "")).toBeNull();
  });

  test("normalises the team number for wa.me", () => {
    expect(whatsappDigits("+91 98290 12345")).toBe("919829012345");
    expect(whatsappDigits("9829012345")).toBe("919829012345");
    expect(whatsappDigits("0141-2345678")).toBe("911412345678");
    expect(whatsappDigits("919829012345")).toBe("919829012345");
  });

  test("anything malformed renders nothing", () => {
    for (const bad of ["abc", "12345", "+91 98290 12345 ext 2", "https://wa.me/91982", "0000000000"]) expect(whatsappDigits(bad), bad).toBeNull();
  });

  test("the message is URL-encoded", () => {
    expect(whatsappLink("नमस्ते, मोलभाव?", "+919829012345")).toBe(
      `https://wa.me/919829012345?text=${encodeURIComponent("नमस्ते, मोलभाव?")}`,
    );
  });
});

describe("the team contact in the footer", () => {
  test("the professional address first, then the other one; the phone as a tel: link", () => {
    expect(contactEmail(undefined)).toBe(TEAM_EMAIL);
    expect(contactEmails()).toEqual(["jay@callagent.dev", "jayagarwal133@gmail.com"]);
    expect(contactPhone()).toEqual({ href: "tel:+919509612425", display: "+91 95096 12425" });
  });
  test("a malformed phone renders nothing", () => {
    expect(contactPhone("12345")).toBeNull();
    expect(contactPhone("+9195096124250")).toBeNull();
  });
});
