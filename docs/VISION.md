# Molbhav: the vision and how we get there

The founders, 8 Dec 2026: "A global platform: wherever bargaining happens on a call, Molbhav must be there.
Wherever a person wants the best deal on a call among a bunch of people, Molbhav must be there. It reduces the time
and gives the best, transparent deal."

This page turns that into a direction the code can follow. DECISIONS.md still decides anything specific; PROGRESS.md
tracks what is built.

## 1. The one-line version

**Molbhav is the buyer's agent for every deal settled on a phone call.** It is for everyday buyers (someone
building a home, not only professionals), across India first. You say what you need once. Molbhav calls
every seller at the same time and gets offers you can compare. It bargains honestly, using only real quotes, and
hands back the best deal with proof, in your language.

## 2. Why it can be global

- **The behaviour is universal.** In India, the Gulf, Southeast Asia, Africa and Latin America, prices for building
  material, freight, rentals, repairs, events and wholesale goods are still settled by calling around and
  bargaining. Online marketplaces cover a small share of these deals.
- **The cost just collapsed.** An AI call costs about US$0.09 (measured, Nov 2026), so calling 8 sellers costs less
  than the buyer's own phone time.
- **Trust is the missing piece, and we built it in from day one:**
  - the AI says it is an AI and that the call is recorded;
  - code, not the AI, does every sum;
  - every price has a recording;
  - sellers opt in and can opt out at once.
  These rules travel to any market and any law.

## 3. The engine is already general; the market is a "deal pack"

Five parts of the engine don't depend on the market:

1. **Intent capture:** a spoken or typed request becomes a structured ask, read back for a yes.
2. **Seller discovery:** today sellers register at /dealer. Next, Molbhav finds them on the web and maps itself, and
   calls a seller only after he opts in on the first call.
3. **Parallel calling agents:** quote, bargain, match and confirm calls, with all the guards (consent, hours, caps,
   disclosure), turn-taking and pace.
4. **Comparable offers:** the AI extracts what was said; code turns it into one landed price and decides what is
   comparable and what may be cited.
5. **Honest bargaining and proof:** bargaining cites only real quotes, the regular seller gets a chance to match, a
   confirm call relays only approved terms, and the parchi and recordings are the record.

What changes per market is a **deal pack**:

- the ask (fields and read-back);
- the checklist of terms the agent must get;
- the landed-price formula and the dated sanity bands;
- the agent's wording and pace;
- the outcome copy.

Construction materials is deal pack #1, and the deepest. Adding a market should take days, not months.

## 4. Deal pack #2: truck freight ("ट्रक का भाड़ा"), after the finale

The founders decided on 8 Dec: first make construction materials excellent for everyday buyers across India; the
second deal pack waits until after 15 Dec.

**Why it comes next:**
- It is the contractor's next phone call after the material: the same users and the same trust.
- Freight is settled almost entirely by phone with brokers and transporters.
- Indore is a freight hub, which matters to an Indore jury.
- It fits both of our finale tracks (Agentic AI; New India, MSME and supply chains).

**What it needs:**
- **The ask:** from, to, load (tons or bags), vehicle (pickup / 407 / 10-wheeler), loading date and time, loading
  and unloading at whose cost, return load or not.
- **The terms:** the freight per trip, what loading and unloading cost, tolls and entry included or not, waiting
  charge per hour after the free hours, advance or payment on delivery, GST/bill, insurance, vehicle and driver
  details.
- **Landed price:** freight + loading + unloading + tolls (if extra) + GST (if a bill). Waiting is listed, not
  added, unless the buyer gives expected hours. A sanity band per km and vehicle.
- **Agents:** the same four calls with freight wording; the same disclosure; read-back in two parts.
- **Build plan:**
  - Generalise the order and quote types behind a `dealPack` key. Construction keeps its own code path untouched
    until freight works.
  - Freight gets its own parse prompt, extraction schema, pricing function with golden tests, call script section,
    demo transporters (sim) and eval personas.
  - The board and Result read field labels from the pack.
- **For the finale:** freight in demo mode with simulated transporters, and one live call to a team phone. Say
  plainly on stage which calls are simulated.

## 5. Roadmap (dates are targets, not promises)

| When | Market and reach | What gets built |
|---|---|---|
| Now (Dec 2026) | Construction materials for anyone building or renovating; team-run pilot in Jaipur; an all-India waitlist by city | The finale; live bargaining on real cited quotes (R52); real users and their clips |
| Jan 2027 | + the first waitlist cities with the most sign-ups | Dealers there opted in; deal pack #2 (freight) |
| Q1 2027 | Construction + freight; 2 cities; 50 contractors | A registered business number + TRAI A2P; seller discovery from the web with opt-in on the first call; WhatsApp ordering; the pilot's north star (a second order within 30 days) |
| Q2–Q3 2027 | + PG / rentals, kirana wholesale, home services | A deal-pack toolkit (a new market in a week); 5 Indian languages; seller app for one-tap quotes; city price index |
| 2028 | All of India | Sellers pay per delivered order (never for ranking); procurement API for SMEs and enterprises |
| 2029+ | Global: Gulf, Southeast Asia, Africa, Latin America | Local languages and voices; local law packs for AI calls; the same engine and rules |

## 6. What must never change, whatever the market

- The AI says it is an AI and that the call is recorded, at the start of every call.
- The AI never invents or computes a price: it extracts, and code does the arithmetic and decides what is
  comparable and what may be cited.
- Bargaining cites only real, confirmed quotes, and never names the other seller.
- Every price has proof, and recordings are deleted on schedule.
- Sellers consent, can opt out at once, and are called only in their hours and within caps.
- We work for the buyer, and sellers never pay for ranking.
