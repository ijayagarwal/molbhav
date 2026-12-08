# BUILD 2036 Grand Finale: the playbook

Molbhav is one of the Top 10 finalists of BUILD 2036, the official hackathon of TiE Global Summit 2026. This page
is the plan to win it: the facts, the pitch, the live demo and its fallbacks, the questions the jury will ask, and
the work left, day by day. It replaces nothing in DEMO.md (the general judge demo); where they differ for the finale,
this page wins. Written 8 Dec 2026.

## 1. The facts

| What | Detail |
|---|---|
| Demo day | **Mon 14 Dec 2026**: finalists pitch live before the grand jury (time not published yet) |
| Awards | **Tue 15 Dec 2026**: Grand Finale and awards on the TGS Main Stage (TGS100 "Recognize & Propel"); the 2036 Capsule is sealed live |
| Venue | Brilliant Convention Centre, Plot No. 5, Scheme No. 78 Part II, Vijay Nagar, Indore 452010 |
| Prizes | ₹3,00,000 (1st), ₹2,00,000 (2nd), ₹1,00,000 (3rd); Main Stage recognition; investor access |
| Our tracks | **Applied AI & Agentic Intelligence** (multi-agent systems, vertical AI copilots) and **The Rise of New India** (MSME digitisation, Bharat, Indore and MP) |
| Jury | TiE jury and steering committee; TiE founders, venture funds, enterprise leaders. Partners include MeitY Startup Hub, Venture Catalysts, ValleyNXT, VoiceOwl (AI voice) and WaVoAI (AI bot) |
| Capsule | Finalists are invited to record a message for the 2036 Capsule: "What future are you building towards?" |
| Induction | Moved to **Tue 8 Dec, 4:00–4:15 pm** (our slot). Fill in here what it says: pitch length, Q&A length, whether a live phone call is allowed in the hall, projector and Wi-Fi. |

Sources: [tieglobalsummit.org/hackathon](https://tieglobalsummit.org/hackathon/), [hack2skill.com/event/build2036](https://hack2skill.com/event/build2036).

## 2. What we pitched so far, and what changes for the finale

The 3-minute video and the prototype deck tell one story well: Ramesh ji, 20 years building houses in Jaipur, loses
a morning calling dealers who quote in different units with hidden भाड़ा and उतराई, gives up and buys from the old
dealer, then gets a surprise on the bill. Molbhav: one spoken order; AI agents call nearby dealers at once; code
turns every quote into one landed price; it bargains using only real quotes; his own dealer gets a chance to match;
the cheapest deal comes back with every call recorded. The close: "जहाँ भी दाम फ़ोन पे तय होता है, वहाँ मोलभाव"
(PG rent, shop goods, truck fare, home services). "आप बोलिए, मोलभाव हम करेंगे।"

Keep all of that, with two shifts the founders made on 8 Dec:

- **Who it is for: anyone buying, not only contractors.** Lead with a person building their own home (the everyday buyer), and keep contractors as the power users. The site, waitlist and app copy already say this (R54).
- **Where: all of India.** The waitlist takes any city (typed, from a list, or from the phone's location) and we open first where most people sign up. The live pilot is still Jaipur; say that plainly.

For a TiE jury of founders and investors in Indore, add three things the video can't show:

1. **It is real, not a mock-up.** A live AI call on stage, to a phone in the room, with the board updating as the
   phone rings. Then the numbers from production: 71 live AI calls since 19 Nov, a median call of 126 s, about
   US$0.12 a call. Every call the dealer picked up began with the AI and recording line (count them again before
   the deck is final).
2. **Honesty is the product.** The AI never invents a price: it listens, code does every rupee of the maths, and
   every price has a recording. Show one example from the 8 Dec call: "टोटल बिल में से 10% लेस". The
   agent says it back, code takes 10% off the items, GST on the rest, and the bill shows "छूट 10%".
3. **One engine, many markets: the 2036 vision** (docs/VISION.md). Construction is the wedge, not the ceiling. The
   same engine runs any deal priced over a phone call, so a new market is a new deal pack. If a second deal pack
   is ready (§6), show it for 20 seconds.

Fix before the finale: the video's agent says "मैं मोलभाव की AI असिस्टेंट बोल रही हूँ". The product never uses a
gendered first-person verb and speaks with a male voice (R20). On stage, use the product's own words: "नमस्ते जी,
… की तरफ़ से मोलभाव की AI कॉल है, और कॉल रिकॉर्ड हो रही है।"

## 3. The pitch (5 minutes; cut to 3 by dropping the starred parts)

| Time | Beat | On screen | Words (the gist) |
|---|---|---|---|
| 0:00 | Hook | Photo: a contractor on the phone at a site | "Every morning, 1 crore small businesses in India call 4 sellers to buy one thing. They lose an hour, still overpay, and keep no record." |
| 0:20 | Problem | The 4 quotes side by side: per kg, per ton, GST अलग, भाड़ा "देख लेंगे" | "You can't compare these. So people give up and buy from the old dealer." |
| 0:45 | **Live demo** | The app, then the live board | Speak the order in Hindi → Confirm → start calls: 1 live call to a teammate's phone on stage + demo dealers. Let the room hear the AI open with the AI + recording line. |
| 2:15 | Result | Result: every dealer's offer, the winner, the saving, the recording | "Code compared the full landed price. It bargained citing only a real quote. Here is every call's recording." Tap confirm: the confirm call starts at once. |
| 2:45 | Why it works | One slide, three lines | AI listens, code does the maths. Every price is recorded. The dealer always knows it's an AI. |
| 3:15* | Traction | A 15–20 s montage of real users, 1–2 s each: "हम मोलभाव use करते हैं" (§8), then the numbers | Live AI calls and quotes to date; waitlist sign-ups and how many cities they come from (count them the night before); dealers registered at /dealer. Real people only, each of whom actually ran an order. |
| 3:45* | Business | Freemium + success fee | First order free; pay per call or 10% of the saving (max ₹499); later sellers pay per delivered order. |
| 4:15 | Vision | "One engine, many markets" + the deal-pack line | "By 2036, wherever a price is settled on a phone call, in any language, Molbhav is on the buyer's side." |
| 4:45 | Ask | Team + the ask | What we want from TiE: Indore and Jaipur pilots with contractor associations; intros to building-material distributors; mentors in voice AI regulation (TRAI A2P). |

## 4. The live demo: runbook and fallbacks

**Setup (do the day before, in the hall if allowed):**
- Production (www.callagent.dev), founder account, live mode. Order the example: "कल सुबह तक 2 टन 12mm सरिया Fe500D और 150 बोरी PPC, मानसरोवर साइट, 15 दिन उधार".
- Two team phones on Bolna's trial "Verified numbers" list (R25), charged, ringer loud, on silent-vibrate off. One teammate answers as the dealer; a printed card with the dealer's lines: give rates with units, GST अलग, भाड़ा 500, उतराई फ्री, 7 दिन उधार, शक्ति / जयपुर गोल्ड, कांटा, then "हाँ सही है". Include one "टोटल बिल में से 5% लेस" to show the discount.
- No price table to update any more (R52): bargaining cites a quote when the other dealers' rates in the same order back it up. On the dealer card, keep the teammate's rates within 20% of the other dealer's per item, or the cheaper one is held back as "जाँच बाकी".
- Both team phones on Bolna's verified list (the founders confirmed, 8 Dec).
- A phone hotspot as the laptop's network; Wi-Fi as backup. Laptop on power; screen mirroring tested; phone audio through the hall's mic if they allow it (hold the phone to the mic otherwise).
- Hold the dealer phone on speaker near the mic so the room hears both sides.

**Fallback ladder (decide in 5 seconds, never debug on stage):**
1. The live call doesn't ring in 20 s → say "the line is busy, as it often is" and carry on with the demo dealers; the board still runs.
2. The site or the network fails → switch to the demo deployment or `docker compose up` on the laptop (sim mode, no network calls needed for demo dealers).
3. Anything else → play the 2:59 video from the laptop (downloaded, not streamed).

**Timing:** the demo pace runs the whole order in about a minute (SIM_PACE=demo); a live quote call takes about 2 minutes. Start the live call first, talk over the demo dealers' rows while it runs, and show its result last.

## 5. Questions the jury will ask, and our answers

| Question | Answer (short) |
|---|---|
| Is it legal for an AI to call businesses? | The AI says it's an AI and that the call is recorded in its first sentence, every time, enforced in code. Calls happen only in business hours, to dealers who opted in, at most twice a day each, and stop at the first "no". For scale: a registered business number and the TRAI A2P declaration, which is our next step. Until then the pilot is run by our team. |
| Will dealers talk to an AI? | 71 live calls so far: most dealers who picked up gave a full rate. They get serious buyers without chasing them, and a fair chance to match. |
| What if the AI hears a wrong price? | It never computes or invents a price. It reads back every figure, the dealer confirms, code checks each rate against the call transcript and against a dated market band, and anything unclear can't win. The confirm call says the full total and needs a clear yes. |
| Why won't Bolna / an AI calling company do this? | They sell calling minutes; we sell the buyer's outcome. The value is in the deal logic: the landed price, honest bargaining, the match call, proof and consent. Our script moves platforms; Bolna is replaceable. |
| IndiaMART, Infra.Market, Udaan? | Portals make you type and wait for sellers to call you; supplier platforms sell their own stock. We work for the buyer, over the phone, where these deals already happen. |
| How do you make money? | First order free; then pay per call Molbhav makes, or a success fee of about 10% of the saving (max ₹499, ₹0 if nothing is saved). Later, sellers pay per delivered order, never for ranking. |
| Unit economics? | About US$0.09 per AI call measured; 6–8 calls per order, so under ₹80 per order including speech and AI. |
| How big? | 10.27 lakh small construction establishments and 98.5 lakh households building homes (MoSPI); 9.16 crore Udyam MSMEs. Construction is the wedge; every phone-priced deal is the market. |
| Moat? | Trust (recordings, consent), a city price index from real landed quotes, the seller network that answers our calls, and deal packs tuned on real calls. |
| Languages, other cities? | Hindi and Hinglish today (Sarvam supports 11 Indian languages). A new city is a new area list, brand list and price band; a new market is a new deal pack. |
| Privacy? | Contractor audio is never stored; recordings are deleted at 30 days; phone numbers are hashed; opt-out is instant (DPDP). |
| What's the team's unfair advantage? | We ship weekly against real calls: every live call is read turn by turn and fixed at the layer it came from (R44–R55 this month). |
| Isn't this only for contractors? | No. Anyone building or renovating a home buys the same steel and cement with even less bargaining power; contractors are the frequent buyers. The waitlist asks who you're buying for, and "my own home" is the first answer. |
| How do you know a price is real without a price list? | The market is the order's own calls: each rate is checked against the other dealers' rates in the same order. One more than 20% below them is never repeated to another dealer and needs a check on the confirm call. Code decides this, not the AI. |
| Why will this work beyond Jaipur? | Building material is bought by phone the same way in every Indian city. A new city needs dealers who opt in and its local brands, not new code. The waitlist shows which cities want it first. |

## 6. The work left, day by day (8–14 Dec)

Decided 8 Dec: no new market before the finale. Make the current one excellent and get real people using it. Engineering runs at night; the founders' days go to people.

1. **Done in the early hours of 8 Dec (R52–R57):**
   - bargaining from the order's own market (no price table);
   - "Open the app" fast;
   - the site for anyone, across India, with no "demo";
   - the waitlist with your city;
   - Result and Placed short and clear, with a delivery checklist.
2. **9–10 Dec, founders on the ground (must):**
   - 10–20 real people (people building their own homes, contractors) each run one order on their own phone;
   - film each of them for 1–2 s (§8);
   - share the waitlist link in builder and contractor WhatsApp groups in 2–3 cities.
3. **10 Dec (must):** one full live test order with the two team phones: quote calls, a bargaining call on a real cited quote, and a confirm call. Claude reads every turn and fixes what it shows.
4. **11 Dec:**
   - deck v3 (the beats in §3) with the real numbers (live calls, quotes, waitlist and cities);
   - the 15–20 s montage, and a 60 s backup video of the live call;
   - the Capsule message.
5. **12 Dec evening: code freeze.** After it, only fixes for what the rehearsals find.
6. **12–13 Dec:**
   - Q&A drill (§5), two full rehearsals with the fallback ladder;
   - travel to Indore, and test in the hall if allowed.
7. **14 Dec:** pitch. **15 Dec:** Main Stage.

## 7. The 2036 Capsule message (30–40 s, draft)

> "नमस्ते 2036. हम मोलभाव हैं। 2026 में भारत का हर छोटा ठेकेदार, दुकानदार और परिवार सुबह-सुबह चार लोगों को फ़ोन करके
> दाम पूछता था, घंटों गँवाता था, और फिर भी ज़्यादा देता था। हमने एक AI बनाया जो खरीदार की तरफ़ से सबको एक साथ कॉल करता है, असली
> रेट से मोलभाव करता है, और हर दाम का सबूत रखता है। In 2036, we hope no one anywhere overpays because they
> didn't have time to call around, and every price settled on a phone is fair, recorded and in their own
> language. अगर ये सुन रहे हैं, तो बताइए: क्या अब भी कोई मोलभाव खुद करता है?"

## 8. The "हम मोलभाव use करते हैं" clips (for the traction beat)

The founders' idea (8 Dec): not 3–4 long videos, which a 5-minute pitch can't hold, but many 1–2 second clips of real people saying one line, cut into a 15–20 s montage.

- **Who:**
  - only people who actually ran an order on Molbhav: people building a home, contractors, a munshi, a dealer who took a call;
  - never actors, and never someone who hasn't used it (the jury will ask).
- **What they say:** one short line in their own words, for example:
  - "हम मोलभाव use करते हैं।"
  - "मोलभाव से रेट मँगवाया।"
  - "दो मिनट में चार dealers का रेट।"
  - a dealer: "मोलभाव की कॉल से ऑर्डर मिला।"
- **How to film:**
  - phone held vertical (9:16), face and the site or shop behind them, daylight, no music under the voice;
  - 3 takes each, so 1–2 s can be cut cleanly;
  - their name and city as a caption.
- **Consent:**
  - ask on camera, "क्या हम ये वीडियो दिखा सकते हैं?", and keep the "हाँ" in the raw file;
  - no phone numbers or bills on screen.
- **Count:** 10–15 clips. If there are fewer real users by 11 Dec, show fewer clips; never fill the gap.

## 9. Google Antigravity (the founders' Pro plan)

Antigravity is Google's agent-first coding tool. Claude can't drive it from here (there is no bridge into this session), and the code doesn't need a second agent. Where it can help in the next six days:

1. **An independent UX pass:**
   - let its browser agent use www.callagent.dev on a phone-size window as a first-time buyer would;
   - ask it to list every place it got confused;
   - paste that list here and Claude fixes it.

   A fresh pair of eyes is the thing we can't give ourselves.
2. **Visuals for the deck,** if the plan includes Google's image and video tools (check what the plan has): background shots of building sites and dealer shops. Never fake users, dealers, calls or numbers.
3. **Q&A practice:** give it §5 and have it play a tough TiE juror, so the founders practise answering out loud.

