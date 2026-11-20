# Showcase playbook

For the founders and teammates who show Molbhav to early users, dealers, investors and judges. Production: **https://www.callagent.dev** (English link: `https://www.callagent.dev/?lang=en`). Last checked 20 Nov 2026.

## The one-liner (say it every time, word for word if you like)
> Molbhav is a voice buying agent for building contractors. You say your order once. It phones nearby dealers, bargains with the best two using only real quotes, gives your own dealer a chance to match, and hands back the cheapest landed price, with the call recordings as proof. Today you'll see it in demo mode with simulated dealers, and live on real phone calls to our teammates. AI calls to real dealers start once our business number is registered and declared with TRAI. Until then our team runs the Jaipur pilot by hand.

## Three ways to show it
| | What people see | Who can run it | Time |
|---|---|---|---|
| **A. `/try`** | Pick a sample order or speak one. Simulated dealers are called and bargained with, then a parchi with the saving. | Anyone signed in with Google. No approval needed. | 1 min |
| **B. The app, Demo mode** | The real app: speak an order, Hindi read-back, choose dealers, watch the calls, the haggle and the match, confirm with one tap, share the parchi. Dealers are scripted personas marked डेमो. | Approved accounts. | 3 min |
| **C. The app, Live mode** | Same as B, but Bolna phones teammates who play dealers from the role cards in `docs/TEAM_TEST.md`. Real calls, real recordings. | Only an account with real calls on (gangescompany@gmail.com), and only to numbers on Bolna's verified list. | 4–6 min |

Lead with **B** (it always works), prove it with **C**, and send people to **A** on their own phones.

## Before the event
### 60 minutes before: devices and accounts
- [ ] **Demo laptop** at 1440 × 900 in Chrome, signed in at `/app` as gangescompany@gmail.com (admin, approved, real calls on). Sound on, reduced motion off.
- [ ] **Your phone** signed in to the same account, plus the admin panel on a second phone: `/app/admin/users` to approve people as they sign in.
- [ ] **Phone hotspot** for the laptop. Venue Wi-Fi puts everyone on one IP address, and the per-network limits are built for that, but a hotspot is faster and safer.
- [ ] **Auto-approval (optional).** To let everyone in the room use the full app without waiting, ask Claude Code to set `AUTO_APPROVE=all` on production at the start and remove it afterwards (or set a list of invitee emails). It never makes anyone an admin and never turns on real calls. Without it, approve people from **People**: the tab shows how many are waiting.
- [ ] **Contact:** if `NEXT_PUBLIC_WHATSAPP_NUMBER` and `NEXT_PUBLIC_CONTACT_EMAIL` aren't set yet, people who want to follow up have no way to reach you from the site. Send them to Claude Code (Vercel env, then a redeploy).

### Live calls: what must be true
1. **Bolna's trial dials only numbers on its Verified numbers list.** At 20:40 IST on 20 Nov the list held Ramnit ••47, JJ ••36 and Anuj ••17. Ayush ••97 and Ganges ••43 were **not** on it, so they can't get calls. To add a teammate: Bolna dashboard (platform.bolna.ai) → **Verified numbers** → **Verify phone number**, and the teammate reads out the code (SMS, or "get it via call" if the SMS doesn't arrive). Then press **Bolna की लिस्ट से मिलाइए** in Admin → Dealers, or wait up to 10 minutes for the automatic check. On Choose dealers, a greyed-out dealer isn't on the list.
2. **Two lines at a time** on the trial. A third dealer waits for a free line. Don't start browser test calls from Admin → Agents during a live order.
3. **3 live orders an hour** for the whole deployment (`MAX_LIVE_SWEEPS_PER_HOUR`, default 3). The 4th says live calls are busy. For a long session, ask Claude Code to raise it (it needs your explicit go each time) and to set it back afterwards.
4. **Bargaining needs two complete quotes.** Each teammate must give rate, GST (included or extra), delivery, unloading, pakka bill and credit, then confirm the read-back with "हाँ, सही है". A vague quote can't be cited, and with only one citable quote the haggle is skipped.
5. **The match call needs a real regular dealer.** Every account starts with a demo regular dealer, and Live mode never calls demo dealers. Tell Claude Code which listed teammate plays your regular dealer (Card D) and it links them (`admin:setRegularDealer`, with your go).
6. **Wallet:** a live call costs about $0.10 for two minutes, so a full live order (2 quotes, 2 haggles, 1 match, 1 confirm) is about $0.60. The balance is on Admin → Overview.

### 30 minutes before: one full live rehearsal
- Phones: **P1 = Card A** (Agarwal Steels), **P2 = Card B** (Om Sai), **P3 = Card D** (Shree Balaji, linked as your regular dealer). All three must be on Bolna's list.
- On Home, say: *"Kal subah tak 2 ton 12mm sariya Fe500D aur 150 bori PPC cement, Mansarovar wali site pe, 15 din ka udhaar chahiye."*
- Confirm: steel **लोकल ISI**, then **हाँ, मोलभाव शुरू कीजिए**. Choose dealers: **असली कॉल**, tick P1 and P2, then **कॉल शुरू कीजिए**.
- Expected: A ₹2,00,610 and B ₹2,00,750. B's haggle cites ₹2,00,610 and B comes down to ₹1,99,400. A's haggle cites ₹1,99,400 and A comes down to ₹1,98,830. D's match goes from ₹2,04,300 to ₹2,00,100. Winner: A at ₹1,98,830.
- If the totals don't match the cards, a teammate said something different from the card. Run it again before the audience arrives.

## Scripts
### Early users (contractors, munshis): Hindi, hands-on, about 5 minutes
1. Give them your phone with `/app` open, or have them sign in on their own (Google → approval → name, site address, phone).
2. "अपना असली ऑर्डर बोलिए, जैसे dealer को फ़ोन पर बोलते हैं।" They hold the mic and speak their own order.
3. **Confirm:** they hear the read-back in Hindi, fix anything with **Fix**, and pick the steel type.
4. **Choose dealers:** **डेमो**. Say: "ये डेमो dealers हैं, असली कॉल नहीं जा रही।" Start.
5. **Board:** point at the AI disclosure that opens every call, the landed-price checklist (rate, GST, भाड़ा, उतराई, उधार), the dealer who won't say GST and so can't win, the haggle strike-throughs, and their own dealer's match.
6. **Result:** the cheapest comparable landed price, the saving against their own dealer's first rate, and the recordings. One tap to confirm, then share the parchi on WhatsApp.
7. **Ask, and write the answers down:** How many dealers do you call before a slab? What do you buy most? Would you let an AI call your dealers for you? Would you pay 10% of what it saves, at most ₹499? Can we add your dealers? (Send dealers to `/dealer`.)

### Dealers: about 2 minutes
- They sign up at `/dealer` with shop name, area, materials, phone and shop location.
- The rules to say out loud: every call starts by saying it's an AI and that it's recorded; at most 2 orders a day; only in call hours; saying "कॉल मत करना" stops all calls at once.
- Our team calls them back before any AI call (today: their number goes on Bolna's verified list).

### Investors: about 7 minutes
| Time | Show | Say |
|---|---|---|
| 0:00 | Landing page | The problem: contractors phone dealers one by one, the real price lives inside a phone call, and landed prices for the same order differ a lot. Use your real spread-test figure and its sample size. |
| 0:30 | Demo B on the laptop | Walk the flow as in the early-user script, faster. |
| 3:30 | Live C on speaker, or the recorded clips | "These are teammates playing dealers on verified phones, in Bolna's trial. The code doesn't change for real dealers; the numbers and the consent do." |
| 5:30 | Result and parchi | Business model (a hypothesis): 10% of the measured saving, capped at ₹499, nothing if nothing was saved; later, dealers pay per delivered order, never for ranking. |
| 6:30 | — | What's live and what isn't (below), then your ask. |

### Judges: 3 minutes
Use the script in `docs/DEMO.md`, presenting from the app on the laptop (Munshi desk view at 1440 px), not from `/present`, which runs only on the demo deployment and isn't set up. Keep the optional live call out of the main path.

## What's real, and how to say it
- **Real:** speech understanding (Sarvam Saaras), the order parse (OpenAI), the Hindi read-back voice (Sarvam Bulbul), the AI phone calls in Live mode (Bolna, to teammates' verified phones), the call recordings, and the price maths, which is plain code: the AI never adds up numbers or invents a price.
- **Simulated:** in Demo mode the dealers, their answers and the regular dealer are scripted personas marked डेमो / DEMO. No call goes out.
- **Not live yet:** AI calls to real dealers. That needs our own registered business number and TRAI's A2P declaration. Until then our team runs the Jaipur pilot by hand.
- Never present a demo saving as money a real contractor saved.

## If something goes wrong
| What you see | Do this |
|---|---|
| "Live calls are busy" on Choose dealers | The 3-an-hour cap. Switch to Demo, or ask Claude Code to raise the cap (your go). |
| A dealer is greyed out in Live mode | Not on Bolna's verified list. Verify the number in Bolna's dashboard and sync, or pick another dealer. |
| A teammate's phone doesn't ring | The number isn't on Bolna's list, or both lines are busy (the third call waits). |
| One quote only, no bargaining | A quote was incomplete. Run it again with the role cards. |
| Someone is stuck on "waiting for approval" | Approve them in Admin → People, or turn on auto-approval for the event. |
| Google's screen names a "…convex.site" address | That's our backend's address. It shows callagent.dev once the Google sign-in fix is switched on (see PROGRESS, founder inputs). |
| The mic doesn't work | Type the order in the box, or use a sample on `/try`. |
| "Too many tries" on `/try` | Per-network limits. Use mobile data, or sign in (per-person limits are higher). |
| The Wi-Fi drops | Switch the laptop to the phone hotspot. If even that fails, play the backup recording. |

## After the event
- [ ] Remove `AUTO_APPROVE` and set `MAX_LIVE_SWEEPS_PER_HOUR` back (ask Claude Code).
- [ ] Go through Admin → People (approve or block), the Waitlist, and dealer applications.
- [ ] Put the feedback in a sheet: who, role, answers to the five questions, what confused them.
- [ ] Ask the dealers who signed up to verify their number on a call with your team.
