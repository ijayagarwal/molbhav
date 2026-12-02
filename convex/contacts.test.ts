// R38: contacts.dealerContacts, the only public function that returns a dealer's number.
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";
import { modules } from "./test.setup";

const SPOKE = "assistant: नमस्ते जी, मोलभाव की AI कॉल है, और कॉल रिकॉर्ड हो रही है।\nuser: हाँ जी, बोलिए";
const NO_REPLY = "assistant: नमस्ते जी, मोलभाव की AI कॉल है, और कॉल रिकॉर्ड हो रही है।";

async function setup() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const userA = await ctx.db.insert("users", { email: "a@example.com", emailVerificationTime: 1, access: "approved" });
    const userB = await ctx.db.insert("users", { email: "b@example.com", emailVerificationTime: 1, access: "approved" });
    const contractorA = await ctx.db.insert("contractors", { userId: userA, name: "रमेश", language: "hi", verified: true, liveDailyCap: 2, consentAt: 1 });
    await ctx.db.insert("contractors", { userId: userB, name: "Sunita", language: "en", verified: false, liveDailyCap: 0, consentAt: 1 });
    const dealer = (name: string, phone: string, over: { isDemo?: boolean; consent?: "test_ok" | "opted_in" | "opted_out" } = {}) =>
      ctx.db.insert("dealers", {
        name, area: "Mansarovar", city: "Jaipur", phoneE164: phone, phoneHash: `hash-${phone}`, materials: ["tmt_steel"],
        source: "admin", consent: over.consent ?? "opted_in", isDemo: over.isDemo ?? false,
      });
    const real = await dealer("Agarwal Steels", "+919829012345");
    const silent = await dealer("Om Sai", "+919829011111");
    const optedOut = await dealer("Rathore", "+919829022222", { consent: "opted_out" });
    const demo = await dealer("DEMO · Balaji", "+919999900000", { isDemo: true, consent: "test_ok" });
    const order = await ctx.db.insert("orders", {
      ownerUserId: userA, contractorId: contractorA, kind: "app", mode: "live", roundSeq: 1,
      transcript: "2 ton 12mm sariya", items: [], missing: [], status: "ready", selectedDealerIds: [real, silent, optedOut, demo],
    });
    const call = (dealerId: Id<"dealers">, transcript: string | undefined) =>
      ctx.db.insert("calls", {
        orderId: order, dealerId, round: "quote", mode: "live", attempt: 1, roundSeq: 1, status: "completed", statusRank: 9,
        deadlineAt: 0, extract: "done", extractAttempts: 1, ...(transcript === undefined ? {} : { transcript }),
      });
    await call(real, SPOKE);
    await call(silent, NO_REPLY);
    await call(optedOut, SPOKE);
    await call(demo, SPOKE);
    return { userA, userB, order, real, silent, optedOut, demo };
  });
  const as = (userId: Id<"users">) => t.withIdentity({ subject: `${userId}|session-${userId}` });
  return { t, ids, asA: as(ids.userA), asB: as(ids.userB) };
}

describe("contacts.dealerContacts (R38)", () => {
  test("the owner gets the number of each real dealer a call reached; demo and opted-out dealers come without one", async () => {
    const { asA, ids } = await setup();
    const got = await asA.query(api.contacts.dealerContacts, { orderId: ids.order });
    const byId = new Map(got.map((c) => [c.dealerId, c]));
    expect(byId.get(ids.real)).toEqual({ dealerId: ids.real, kind: "number", phone: "+919829012345" });
    expect(byId.get(ids.demo)).toEqual({ dealerId: ids.demo, kind: "demo" });
    expect(byId.get(ids.optedOut)).toEqual({ dealerId: ids.optedOut, kind: "opted_out" });
    // The call didn't reach him (only our welcome), so his number isn't shown.
    expect(byId.has(ids.silent)).toBe(false);
    const json = JSON.stringify(got);
    for (const hidden of ["+919829011111", "+919829022222", "+919999900000", "hash-"]) expect(json).not.toContain(hidden);
  });

  test("another user and a signed-out caller are refused", async () => {
    const { t, asB, ids } = await setup();
    await expect(asB.query(api.contacts.dealerContacts, { orderId: ids.order })).rejects.toThrow();
    await expect(t.query(api.contacts.dealerContacts, { orderId: ids.order })).rejects.toThrow();
  });
});
