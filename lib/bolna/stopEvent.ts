// R42 (4 Dec 2026): how our side ends a call that is already live. Bolna's POST /call/{id}/stop cancels a call only
// while it is queued or scheduled (an answered call gets HTTP 400; it happened on both "सब कॉल रोकिए" presses on
// 4 Dec), so the stop also sends the call STOP_EVENT (POST /v1/call/{id}/events, Bolna's real-time event injection).
// The Quote and Haggle agents are graph agents: their one conversation node has an event edge to a static node that
// says STOP_LINE and hangs up (end_call). Shared by the agent builder (lib/bolna/agents.ts) and convex/bolna.ts.

/** The event name. It must equal the graph edge's event_name (lib/bolna/agents.ts). */
export const STOP_EVENT = "order_stopped";

/**
 * What the agent says before it hangs up (CALL_SCRIPT.md, situations: "सब कॉल रोकिए"). Static audio, cached by
 * Bolna when the agent is saved, so it names no variable. Respectful आप form, no gendered first-person verb.
 */
export const STOP_LINE = "जी, माफ़ कीजिए, ये ऑर्डर अभी रुक गया है, इसलिए अभी रेट नहीं चाहिए। आपके समय के लिए धन्यवाद, नमस्ते।";
