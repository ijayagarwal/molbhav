// The server's clock, once per session (audit, 2 Dec 2026): scripted demo lines and the undo countdown are
// timed by the server, so a phone whose clock is a few seconds off still shows them at the right moment
// (features/app/useNow.ts keeps the offset). A mutation, so the answer is never a cached one.
import { userMutation } from "./lib/functions";

export const now = userMutation({
  args: {},
  handler: async (): Promise<number> => Date.now(),
});
