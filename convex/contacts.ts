// R38 (the founders, 2 Dec 2026): after one call, the contractor can see and call every real dealer that call
// reached. This is the ONLY public function that returns a dealer's phone number, and only to the order's owner
// (requireOwnedOrder), only for dealers this order's calls reached (dealerSpoke), never a demo dealer's (they are
// fictional) and never one who asked not to be called again (consent opted_out). Every other projection still
// strips phones (convex/lib/projections.ts), and the access probe allows the number here alone.
import { v } from "convex/values";
import { contactFor, dealerSpoke, type DealerContact } from "../lib/dealerContact";
import type { Id } from "./_generated/dataModel";
import { requireOwnedOrder } from "./lib/access";
import { userQuery } from "./lib/functions";

export const dealerContacts = userQuery({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }): Promise<DealerContact[]> => {
    const order = await requireOwnedOrder(ctx, orderId);
    const calls = await ctx.db
      .query("calls")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .collect();
    const reached = new Set<Id<"dealers">>(calls.filter((c) => dealerSpoke(c.transcript)).map((c) => c.dealerId));
    const out: DealerContact[] = [];
    for (const dealerId of reached) {
      const d = await ctx.db.get(dealerId);
      if (d !== null) out.push(contactFor(d));
    }
    return out;
  },
});
