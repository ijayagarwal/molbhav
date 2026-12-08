# Molbhav: progress log

This is the living record of what we are building, what is done, and what comes next. It is kept up to date
as work happens, so a person or an AI agent can pick up the project from this page. Git history has the
detail; this page has the story. Newest entries are at the top of each section.

**Last updated:** 8 Dec 2026

---

## 1. What we are building (one paragraph)

Molbhav (मोलभाव, "bargaining") is a voice-first buying agent for anyone buying building material in India:
people building or renovating their own homes, and small building contractors (thekedars) (R54).
1. The contractor speaks one order in Hindi or Hinglish ("कल सुबह तक 2 टन 12mm सरिया Fe500D और 150 बोरी PPC…").
2. Molbhav's AI phone agents call nearby dealers and collect landed prices (rate + GST + delivery + unloading).
3. They bargain with the best two using only real, read-back-confirmed quotes.
4. They give the contractor's regular dealer a chance to match.
5. They hand back the cheapest comparable option as a "parchi" (receipt), with recordings as proof.

The contractor confirms by voice. It is a **web app only** (phone first, with a full desktop "Munshi desk"),
in Hindi by default with a full English switch. **Simulator mode is the default**: every flow works with
fictional DEMO dealers at zero call cost. Real AI calls happen only through a guarded path, after the
legal and account steps.

## 2. Where things are

| What | Where |
|---|---|
| Live app (production) | https://www.callagent.dev (also https://molbhav-weld.vercel.app) |
| Domain and DNS | callagent.dev at Spaceship (registrar and DNS since 3 Dec 2026); records in `docs/DEPLOYMENTS.md` |
| The money shot (20 s design piece) | https://molbhav-weld.vercel.app/styleguide/money-shot |
| Component styleguide (hi + en) | https://molbhav-weld.vercel.app/styleguide |
| App shell demo (phone + Munshi desk) | https://molbhav-weld.vercel.app/styleguide/shell |
| Founders' admin (read-only) | /app/admin (admin sessions only) |
| Code | https://github.com/ijayagarwal/molbhav (private) |
| Decisions (wins over every other doc) | `docs/DECISIONS.md`, especially §R (R1–R18) |
| Product, design, architecture | `docs/PRODUCT.md`, `docs/DESIGN.md`, `docs/ARCHITECTURE.md` |
| Phone agents' scripts | `docs/CALL_SCRIPT.md` |
| Build plan, phase by phase | `PROMPTS.md` |
| Deployments and infrastructure | `docs/DEPLOYMENTS.md` |
| Approved mockups | `design/reference/*.html` |

**Stack:**
- Next.js 16 on Vercel (Mumbai `bom1` for the voice routes);
- Convex for the database, realtime, jobs and auth (production in EU);
- Tailwind v4 with our tokens, Motion, Phosphor icons;
- Sarvam for speech-to-text and text-to-speech;
- OpenAI (gpt-5.4-mini, R19) for parsing and extraction;
- Bolna for phone agents.

## 3. Phase tracker

Order (DECISIONS R11): 1A → 3 → 1B → 2A → 2B → 4 → 5 → 6A → 6B → 8A → 8B → 8C → Team test → 1C → 7 → 9 → 10.
Phase 4 (voice) waits for API keys, so the key-free phases go first.

| Phase | What | Status | Commit / tag |
|---|---|---|---|
| 0 | Read-through, doc fixes, plan centred on the negotiation agent | Done | `a2c67a4`, `bc66f4c` |
| 1A | Scaffold, Convex, anonymous auth, schema, access rules, CI, deploy | Done, reviewed | `phase-1A` |
| 3 | The negotiation brain: pricing, haggle, Hindi numbers, voice commands, sim personas, seed | Done, reviewed | `phase-3` |
| 1B | Tokens, fonts, wordmark, i18n (hi/en), styleguide | Done, reviewed | `phase-1B` |
| 2A | The 20-second money shot (design gate) | Done, approved by the user | `phase-2A` |
| 8A | Live-call guards (`claimDial`), CLI-only admin, disclosure check (pulled forward) | Done, reviewed | `phase-8A` |
| 2B | Component library, phone shell, Munshi desk, mic gestures, Space push-to-talk | Done, reviewed | `phase-2B` |
| 5 / 6A / 6B engine | Sim sweep, extraction job, haggle, match, ranking, place + undo + confirm call | Done in sim (live dial waits for 8B; the extraction golden set is ready to run with the OpenAI key) | `f571ea4`, `b06d39a`, `10fb8c7`, `a701ce6` |
| App screens | Onboarding, Home, Settings (language switch), Confirm | Done (sim; voice and typed parsing come with Phase 4) | `6caaa21` |
| App screens 2 | Choose dealers, Sweep board, Result, Placed, Share, landing, PWA | Done in sim; reviewed (17 defects fixed); verified on production | `f32e70f` … `8781d88` |
| 4 | Real voice: recorder, Sarvam STT, OpenAI parse (R19), read-back TTS | Built; works end to end on local dev with real speech; deployed. Real-phone test pending | `5f8ba5a` … `286269e` |
| 8B | Bolna dial, webhooks, report_quote, agent sync, admin web calls | Built and deployed (inert); waits for the Bolna key, then a founder's "go" | `6b3dbdd` … `242e9d7` |
| 8C | Recordings and retention | Built and deployed (inert until live calls) | `54613db` … `f47cf1b` |
| Team test | Real AI calls to teammates' verified phones | Later | — |
| 1C | Landing, waitlist, /dealer opt-in, /privacy draft, analytics, robots | Done; deployed; indexing waits for the lawyer (`PUBLIC_LAUNCH`) | `2053ea7` … `9380285` |
| 7 | /try sandbox, live hero board, /present | Done; /try verified on production; /present needs an admin session | `b960acc` … `3e03782` |
| 9, 10 | Hardening and demo deployment; go-live for real dealers | Later | — |

## 3b. Road to a live showcase (17 Nov 2026, night)

**Works today (simulator, zero call cost):** onboarding, a spoken or typed order (real Sarvam speech-to-text and
OpenAI parse), Confirm with the read-back in a male voice, choosing dealers, the live board with DEMO dealers,
haggle and match, Result, placing with undo, the confirm call, the shared parchi. On phone and desk, in hi and en.

**Step 1: a live AI call we can watch (needs the founders: a Bolna account and its API key).**
1. Claude: `pnpm bolna:sync` creates the four phone agents (Quote, Haggle, Match, Confirm) from CALL_SCRIPT.md
   with the male voice (R20), the webhook and the `report_quote` tool; `pnpm bolna:check` shows them.
2. Fastest showcase, if Bolna offers browser web calls: a founder opens `/app/admin/agents` and talks to the
   Quote agent from the browser, playing a dealer. No phone number, no verification; the founder presses Start.
3. The Team test (docs/TEAM_TEST.md): two teammates' phones verified in the Bolna dashboard; Claude adds them
   as test dealers; a founder says "go"; Claude turns on `LIVE_CALLS_ENABLED` on the dev deployment only; a
   founder starts a live order from the app; the board fills from real calls; extraction reads the transcripts;
   Result and the parchi as usual. Rollback: `LIVE_CALLS_ENABLED=false`.
4. Recordings as proof (Phase 8C): stored in Convex behind signed links, deleted after 30 days.

**Step 2: real dealers (Milestone 2, Phase 10; legal and accounts).** A registered business number (our own
Plivo or Exotel account with KYC), the TRAI A2P declaration, dealers who opted in on /dealer and were called
back by the team, IST call hours, a lawyer's read of the privacy and consent text.

**Step 3: public launch.** The landing page with the waitlist, /dealer and /privacy (Phase 1C, being built), the
team's WhatsApp number, phone-number login (an SMS provider with DLT registration, so logging out doesn't lose
the account), the sandbox /try and the presenter view for demos (Phase 7), hardening and a demo deployment
(Phase 9).

## 4. Session log (what happened, newest first)

### 8 Dec 2026 (06:00): two live test calls read turn by turn; the calls fixed (R57)
The founders made two live quote calls (05:18, cement only; 05:28, steel and two cements) and found the agent "leaving open-ended questions… waiting". Read: Bolna's transcripts, turn timings and both stereo recordings (each side measured), and the dealer's side re-transcribed with Sarvam.
- **Found:**
  - Replies came 1.5–2.4 s after the dealer stopped (endpointing 1000 ms; the model and voice take about 0.5 s).
  - Terse dealer answers switched the agent to FAST questions that were bare nouns ("कांटे की तौल?"); one left a dealer waiting 5 s and saying "हेलो".
  - It asked about weighing on a cement order and credit nobody wanted, and talked past "कितने दिन का उधार चाहिए?".
  - The rate question said "PPC सीमेंट और PPC सीमेंट".
  - **The live transcriber garbled numbers:** the dealer said ₹72/kg and ₹325/₹425 a bag; the transcript had 700, 25 and ₹25. The agent read "पच्चीस रुपये बोरी" back and he said "सही है".
- **Fixed (R57):**
  - Whole-sentence questions, and FAST pace only when asked.
  - Credit and weighing questions only when the order needs them, built in code; his credit question answered.
  - Conditions said back and read back; same-sounding items carry their brand; named brands only confirmed.
  - His latest figure wins; an impossible rate is asked once more; no figures mid-call; Hindi number words 1–99 from code.
  - Code flags `implausible_rate` (a mishearing guard) and same-kind items within one quote, so a misheard rate can't win or be cited.
  - Endpointing 700 + 900 ms.
- **Rehearsed:** the first call went from 0/3 to the right total with no wrong questions in every run. The second call never read ₹25 back; when the right figure never came, the guard flagged it.
- **Then:**
  - The fixed replies (abuse and vulgar-word line, "जी।") are kept exact; the new rule had made the agent read a vulgar brand back, which a side-by-side rehearsal of the old code proved.
  - Extraction prompt v7: a minimum order is not partial stock. The 05:18 quote was stored `partial_stock` and blocked; its transcript is now a golden case.
  - Deployed, and synced to all 8 Bolna agents. Production's Quote agent was read back: endpointing 700, incremental delay 900, the new rules present.
- **Still open:** the live transcriber's number errors themselves (the same Sarvam model on the whole passage was right). Next: re-transcribe the dealer's side after each call and extract from that (needs a channel split outside Convex), or try another streaming setting in a test call.

### 8 Dec 2026 (05:00): pushed; everyone can try sample orders (R56)
- **Pushed** R52–R55 and the docs (`7c3cc81..df575d5`), at the founders' word.
- **R56:** a Google sign-in is approved at once, so anyone can run sample orders without waiting. Real calls still need the founders' "Allow real calls" (3 real orders a day by default). The founders chose this over letting unverified people make real calls. 1,345 unit tests, and the e2e access, sim and admin flows, pass.

### 8 Dec 2026 (night to 05:00): the market from the calls, a fast app, for everyone across India (R52–R55)
The founders' word before sleeping (8 Dec): no price bands (bargain on the rates the calls bring back), make the current flow excellent before any new market, the product is for everyday buyers across India, no "demo" on the site, the app opens slowly, and users struggle with reading the result and with what happens after confirming. They chose the 20% rule.
- **R52, the market is the order's own quotes.** Each rate is judged against the other dealers' rates in the same order (per kg or bag, before GST). More than 20% below them gets `below_market`: never cited, and confirmable only "जाँच के साथ". A single quote is never cited; two within 20% let the dearer dealer hear the cheaper total. The band checks, `admin:setPriceBand` and the admin bands are gone. This fixes "0 of 31 live quotes citable".
- **R53, "Open the app" is fast.** The skeleton shows the moment it is tapped. Home's data comes in one first batch, its code downloads in parallel, there is no token refresh on every open, and signed-out visitors get sign-in at once. Phone profile: Home at about 1.3–1.5 s (was about 2.4 s, with 0.85 s of a frozen page first).
- **R54, for anyone, anywhere in India.**
  - The landing speaks to anyone building or renovating.
  - The waitlist asks who you're buying for (own home first) and takes any city: typed, from a 59-city list, or "मेरी जगह से ढूँढिए", which is matched on the phone and never sent.
  - "Try it free" and "Example" replace "demo" on the site. Simulated orders say "नमूना / SAMPLE", still clearly fictional.
  - The Jaipur pilot line is unchanged.
- **R55, Result and Placed.** At 360 px:
  - offers are cards (the table cut its rate column off);
  - each dealer's calls fold;
  - long "बाकी जानकारी" lists fold after three things;
  - Placed has "सामान आए तो ये देख लीजिए", built from the confirmed offer.

  Result is 13,300 → 9,400 px and Placed 11,200 → 7,000 px.
- **Docs:** DECISIONS R52–R55, ARCHITECTURE §9, DESIGN §11, §12.7, §12.8, CALL_SCRIPT, TEAM_TEST and BOLNA_SETUP have no bands. FINALE.md has the induction slot (8 Dec, 4:00–4:15 pm), the everyday-buyer and all-India pitch, a new day plan with a code freeze on 12 Dec evening, three new jury questions, the "हम मोलभाव use करते हैं" clips plan, and what Antigravity can do. In VISION.md, truck freight comes after the finale.
- **Checked:** 1,344 unit tests, typecheck and lint pass; the e2e sim, access, admin and landing flows pass at 360 px (en) and 1440 px (hi); screenshots compared. Deployed to www.callagent.dev. No live call was placed and no live setting was changed.
- **Not pushed yet:** commits `119f58e` to `f88e2b4` wait for the founders' "push".

### 8 Dec 2026 (late night): the BUILD 2036 finale and the vision
- **Molbhav is a Top 10 finalist of BUILD 2036** (TiE Global Summit 2026). Demo day is Mon 14 Dec and the awards are Tue 15 Dec, at Brilliant Convention Centre, Indore. docs/FINALE.md has the pitch, the live-demo runbook and fallbacks, the Q&A, the day plan and a draft 2036 Capsule message.
- **The vision** is written down in docs/VISION.md: the buyer's agent for every deal settled on a phone call, one engine with a deal pack per market. Deal pack #2 is recommended as truck freight.
- **Found while preparing:** the bargaining round has never run on a real call. 0 of 31 live quotes were citable, because the price bands are dated 17 Nov (citing needs bands updated in the last 14 days), and 22 of 31 were `out_of_band`. The cement minimum (₹300/bag before GST) flags a normal ₹350 GST-included quote. The founders must check today's prices; Claude then sets the bands.

### 8 Dec 2026 (late night): a 10% discount on the bill now counts (R51)
- **Pushed** R48–R50 to GitHub (`4024ba9..9797642`), at the founders' word.
- **The bug:** in the live call the dealer said "टोटल बिल में से 10% लेस कर देंगे" during the read-back. The agent read on over it, and the app kept the full total (₹2,30,225).
- **Fixed:**
  - Extraction keeps the percentage only if he said that number. Code takes it off the items, then GST on the rest; the total is now ₹2,07,363.
  - The parchi shows "छूट 10%" and the table "पूरे बिल पे 10% छूट"; the Confirm call says the discount and the new total.
  - The agent says a discount added during the read-back back to him.
  - A credit answer's "1000 रुपये" is no longer read as ₹1,000/kg.
- **Checked:** 1,329 unit tests, typecheck, lint; `eval:extract` 19/19 including the live call. Rehearsal "billdiscount": the discount is read back and priced. **Deployed:** `molbhav-56fqng6fk`; 8 agents synced.

### 8 Dec 2026 (night): the live test's list, fixed (R50)
- **Read:** the two simultaneous live quote calls and the confirm call of 01:06–01:15 IST (Bolna's raw logs, turn timings, and what the app stored). One dealer quoted ₹65/kg and ₹425/bag. The other's ₹50/kg was flagged `out_of_band`. On the confirm call the first dealer said the stock was gone.
- **Confirm calls start at once:** no 120 s wait (`UNDO_WINDOW_SEC` now defaults to 0; the undo window remains only if it is set).
- **Every dealer's offer on Result:** one table with every quote: ranked, then "जाँच बाकी", then set aside. Each item's rate is shown with its brand. A tap opens the dealer's whole offer, saying what is unsettled. An offer that can't win can still be confirmed "जाँच के साथ"; the confirm call checks the full total. A card at the top says which dealer the order didn't go to, and why (the call's note). A dealer picked for the credit asked for is no longer called "the lowest".
- **Placed:** a compact hero, then "आगे क्या" (delivery, payment, what the dealer said, a one-tap call, recordings) and the whole parchi with every item.
- **"सुनिए" stops:** the button becomes "रोकिए" while it plays, and leaving the screen stops it.
- **The agent lets the dealer finish:** longer waits (1000 + 1100 ms), it stops after 2 of his words, and a half sentence gets only "जी।". The rule sits at the top of the fixed replies with examples from this call. A new "fragments" rehearsal dealer passes 3/3 (0/3 before the examples).
- **Checked:** 1,320 unit tests, typecheck and lint pass. The e2e sim flow passes at 360 px (en) and 1440 px (hi): it opens a needing-a-check offer, confirms with no wait, and checks "आगे क्या". A forced terms-changed confirm call showed the new "didn't go to" card and the set-aside row. Full rehearsal 17/24: misses are gpt-4.1-mini's known quirks, plus a simulated dealer that said ₹6,300 a bag, which code flagged `out_of_band`. **Deployed:** production `molbhav-hs06wejxj` (www.callagent.dev, Convex functions with it). All 8 Bolna agents synced and read back (endpointing 1000, incremental delay 1100, interruption 2 words, the rule in every prompt).

### 8 Dec 2026 (later): ElevenLabs removed (R49)
- **Why:** the founders aren't using it ("remove all the things related to ElevenLabs"); Sarvam has been the only live voice since R45.
- **Code:** the ElevenLabs voice, `pnpm bolna:sync --voice`, the voice-set switch (`bolna/voice-sets.json`, `pnpm bolna:voice`) and the Voice chips on /app/admin/agents are gone; the admin web call always talks to the deployment's own agent. /privacy no longer lists ElevenLabs. Docs updated (BOLNA_SETUP, ARCHITECTURE, CALL_SCRIPT).
- **Bolna:** the eight `[dev-elevenlabs]` / `[prod-elevenlabs]` agents are deleted, after checking that dev and production both use the Sarvam `[dev]` / `[prod]` sets. The connected ElevenLabs key is removed from Bolna. The account now has 8 agents and no provider keys. The key is also out of `.env.local`.
- **Checked:** 1,317 unit tests, typecheck and lint pass; the committed agent configs didn't change (the voice was already Sarvam), so no re-sync was needed.

### 8 Dec 2026: what the 4–6 Dec live calls got wrong, fixed (R48)
- **Read:** all twelve production calls since 4 Dec (eleven Quote, one Confirm), turn by turn, against what the app stored (rates, flags, notes, outcomes).
- **Found and fixed, by where it came from:**
  - *Speech-to-text:* it read our own keyword list back as the dealer's answer ("हमाली, कांटा, पक्का बिल, कच्चा बिल, अलग, मिलाके…"). The list is now only codes and company names.
  - *The agent:* ended a call as "abuse" on a garbled phrase; read the order over a dealer handing the phone to his manager and then ended on a bare "नहीं"; ignored "10% डिस्काउंट" and "उधार पे 10% ब्याज"; took "TMT" and "पक्की कंपनी" as brands; said "350" as "पैंतीस सौ"; re-asked units; skipped weighing or the best price; a follow-up call asked everything again; the Confirm call never said the rate it was confirming and took "हम्म" as yes. Each has a rule now, and the follow-up gate opens the Quote prompt.
  - *Code safety nets:* per-quintal/ton/bag charges are worked out for the order (a quote had stored "350 per quintal" as a flat 350 and still counted as comparable); an unpriced percentage flags the quote; a type word is never a brand; an answered call where nobody spoke gets a code-written note and "फ़ोन उठा, पर कोई नहीं बोला" (an LLM had invented a reason).
- **Checked:** tests for every safety net; extraction eval 18/18 with four new cases from these calls; six new rehearsal dealers. After the fixes every new rehearsal dealer ends as it should, and the earlier ones still pass. Left: gpt-4.1-mini's occasional mid-call "सही है?" and a "सत्तावन" heard back as "पचहत्तर" (code flags it, so the quote can't win). Deployed to production (molbhav-f1wmvdhx6); all 16 agents synced and read back. Next live calls will show the follow-up routing and the new waits.

### 4 Dec 2026 (morning, later): the agent matches the dealer's pace (R47)
- **The founders' ask:** "if the dealer is saying 'speak fast', then we need to make our agent speak fast". Bolna fixes the voice's own speed per agent (Sarvam's pace), and neither a graph node nor a custom voice server can change it mid-call, so the agent changes how much it says: on "जल्दी बोलो", "फटाफट", "टाइम नहीं है", two-word answers or cutting in it says "जी, बिल्कुल।" and then asks only short questions ("भाड़ा कितना?", "कब तक पहुँचेगा?") with no acknowledgments, and reads back in one part; on "धीरे बोलो" or "समझ नहीं आया" it uses simpler words, one thing per turn.
- **Rehearsal:** new "hurry" and "slow" dealers. Slow ends complete every time; fast turns shrank (the longest from 18 words to about 11), though gpt-4.1-mini still sometimes adds "जी, ठीक है।" or skips an item, which the post-call check flags. Synced to all 16 agents; not yet heard on a real call.
- **Option for the founders:** a faster voice on every call (Bolna's speed goes up to 2.0; now 1.0).

### 4 Dec 2026 (morning): a live-call demo on WhatsApp (R46), the dealer consent line, Sarvam stays
- **WhatsApp for a live-call demo (R46):** the landing's hero and closing band now say "लाइव AI कॉल खुद सुनकर देखनी है? WhatsApp पे +91 95096 12425 पर मैसेज कीजिए, हम खुशी से आपको डेमो देंगे।" with a "लाइव कॉल का डेमो: WhatsApp" button (the message asks for the demo); the phone's bottom bar has the call and WhatsApp as icons, so "डेमो चलाइए" stays on one line. Checked at 360 px and 1440 px in both languages.
- **Dealer consent (R38, approved by the founders):** /dealer's checkbox now also says contractors whose orders a dealer is called about may see his number and call him; /privacy says so too (updated 4 Dec 2026).
- **ElevenLabs (R45):** the founders chose (c): Sarvam stays the voice.
- **The live test call (04:11 IST) worked:** the new short greeting, then "हाँ, क्या चाहिए?" got the order with its quantities and the stock question (R44); "सब कॉल रोकिए" sent the stop event, Bolna let the agent finish its sentence (its rule for events that arrive mid-speech), then the stop line and the hang-up, about 16 s from the tap. The stop line is now half as long ("जी, माफ़ कीजिए, ये ऑर्डर अभी रुक गया है। धन्यवाद, नमस्ते।"), synced to all 16 agents.

### 4 Dec 2026 (early morning): every call one tap away after placing (R43), calls that talk like a person (R44), why ElevenLabs is silent
- **Recordings and conversations after the deal (R43):** a placed order showed only the parchi; its calls (recordings, conversations, notes) were unreachable, because Result redirects a placed order to Placed. Placed now has "रिकॉर्डिंग और बातचीत": one card per dealer, the dealer the order went to first ("ऑर्डर इन्हें दिया", his confirm call included), then the others; each call with its recording (live), the whole conversation and the one-tap call link. A link under "ऑर्डर पक्का" jumps there. A cancelled or failed order now opens a read-only calls page instead of going home. Result and Placed share one component. Checked in the browser at 360 px (en) and 1440 px (hi) in sim; the e2e flow asserts it. Recordings are never downloadable: they are deleted 30 days after the call, as every call tells the dealer.
- **Calls that talk like a person (R44), from the 02:02 test call:** the welcome read the whole order in one 15-second sentence; the dealer talked over it and asked three times what was needed, and the agent answered each time with its own question ("पूरा माल मिल जाएगा न?" four times), said "आवाज़ कट गई थी" when nothing had cut, and took "नहीं, कितना माल चाहिए…" as out of stock ("बाकी माल आप दे पाएँगे?" three times). Now the welcome says only who calls and why ("…सरिया और सीमेंट का रेट चाहिए था, अभी दो मिनट बात हो सकती है?") and the first reply says the order; every agent answers his question first, never says a sentence twice, says "जी, माफ़ कीजिए।" when he can't hear, and asks for the other item by name. Demo calls follow the same flow. Rehearsal (`pnpm eval:calls`, with a new "confused" dealer copied from this call): 13 of 15 simulated dealers end with a complete, comparable quote, and every call passes the new checks (no question twice, no "आवाज़ कट", no "बाकी माल", the order given whenever asked); the two misses are gpt-4.1-mini's old mid-call "सही है?" (R41). Synced to all 16 agents; not yet heard on a real call.
- **ElevenLabs silence, the real cause (R45):** Bolna runs our calls on its Indian servers (`region: in`), which reach ElevenLabs' India data-residency service. The founders' ElevenLabs key is an ordinary elevenlabs.io key: it works there (a streaming test with Bolna's exact settings returned audio) but India residency rejects it ("API key is invalid"). So no reply was ever made: Bolna logged 300 and 370 characters "with the user's key" for tonight's two ElevenLabs calls, and the founders' ElevenLabs account was charged nothing for them (its usage API); the 2 Dec 18:51 calls, before Bolna's change, did reach it. Bolna's own docs say calls with your own keys go through US servers; ours didn't. R40's explanation (the voice pool) wasn't the cause. Sarvam keeps working; the founders choose the way forward (section 6).
- **Dealer consent wording explained** to the founders (section 6): what the /dealer checkbox says today and the one line R38 needs.
- **Shipped:** production deployed (www.callagent.dev, molbhav-qkjt4cax5, Convex functions with it), then all 16 Bolna agents synced and read back (the prod Quote agents carry the new rules, the stop event and gpt-4.1-mini). 1,304 unit tests, typecheck and lint pass; the sim e2e passes at 360 px (en) and 1440 px (hi); the bundle budgets hold (/app first load 175 KB of JS).

### 4 Dec 2026 (night): calls end when they should; "सब कॉल रोकिए" ends a live call (R42)
- **From tonight's three live calls (prod, 00:02–01:21 IST):** the agent said its goodbye but the call never closed. It repeated "…धन्यवाद, नमस्ते।" seven times in one call until the dealer hung up, and twelve times in another (asking questions again in between) until the 5-minute cut-off. Earlier calls had ended through Bolna's `end_call`, which the model calls itself; on gpt-5.6-luna (R41) it never did. Luna also slipped into Gujarati script twice. "सब कॉल रोकिए" was pressed twice during live calls: both times Bolna refused our stop (HTTP 400, it only cancels queued calls) and the call went on.
- **Fixed, live on all 16 agents:** every agent is back on gpt-4.1-mini, which hung up in every call that reached its goodbye. The script now says: Hindi in Devanagari only; nothing more after the closing line; "आप सुनते ही नहीं" is annoyance, not abuse (a call had ended on it).
- **"सब कॉल रोकिए" now ends answered calls:** the Quote and Haggle agents are graph agents (Bolna's only way to act on a live call), with the same script plus one event. The stop sends `order_stopped` to every live call; the agent says "जी, माफ़ कीजिए, ये ऑर्डर अभी रुक गया है, इसलिए अभी रेट नहीं चाहिए। आपके समय के लिए धन्यवाद, नमस्ते।" and hangs up. A call still ringing at the stop gets it once answered. An answered Match call still ends with its own goodbye (graph Match comes after a test).
- **Verified:** Bolna stored all 16 agents as built (read back); 1,299 unit tests pass, including the whole stop path against a fake Bolna that refuses to stop answered calls like the real one; production deployed (www.callagent.dev). **Not yet verified:** a real call through the graph agent, and the stop event on it.
- **Mail:** jay@callagent.dev works: the founders added Zoho's mail records at Spaceship after the 3 Dec check.

### 3 Dec 2026 (night): pushed; callagent.dev moved to Spaceship and checked live
- **Pushed** the R41 work to `main` (`5d5d5c4`, `9fef88d`, `7340954`). The site already ran exactly this code (deployed at 22:40 IST).
- **Domain:** the founders moved callagent.dev to Spaceship (registrar and DNS; the registry changed at 23:36 IST). Its records point straight at Vercel and DNSSEC checks out. Checked at ~23:55 IST from this Mac and eleven public resolvers: callagent.dev redirects to www.callagent.dev, which answers 200 from Vercel Mumbai with valid certificates; every page and route answers as expected; home, /app and /privacy render with no console errors at 360 and 1440 px, and the app connects to production Convex.
- **Right after the move**, resolvers that still remembered name.com's old servers got name.com's parked page instead, or, with DNSSEC, no answer (Jio's did for ~15 minutes, so the site looked down from a Jio connection). That clears as their memory runs out: all should have the new records by ~02:40 IST at the latest.
- **Mail:** at ~23:55 IST there were no mail records at Spaceship yet; the founders added Zoho's soon after (4 Dec), and `jay@callagent.dev` receives mail.

### 3 Dec 2026: the agent listens to the end and cross-checks once, in the read-back (R41)
- **From four live calls today (prod, Sarvam voice):** dealers speak in pieces with 1–2 s pauses and the agent answered half sentences and got talked over; it asked "एक बार फिर बताएँगे?" up to four times for a figure already said, told one dealer his ₹1200 cement rate was "बहुत ज्यादा" and should be "ढाई सौ से पाँच सौ के बीच" (a judgment and a suggested range), assumed a unit he never said, and hung up on "क्या मज़ाक है?" as if it were abuse. The calls that reached the closing read-back went well: the dealer corrected GST there and the call closed.
- **Changed:** the agent waits longer before answering (700 ms + 800 ms, was 500 + 400) and says only "जी, बताइए।" to a half sentence; takes every clear answer as said; mid-call asks only a missing unit (as a choice), words it truly didn't catch (once) or which of two figures to write; never judges, compares or names a range (the ranges are gone from the call data); annoyance gets "जी, माफ़ कीजिए।" and the next item; the read-back says back every figure as he said it, even an odd one, and is the one place he confirms or corrects. The online check waits 12 s. An odd rate he confirms is still flagged by code after the call.
- **Smarter model for the Quote call:** gpt-5.6-luna with reasoning off. Same 11 rehearsed dealers: 8–9 end the way the script asks with every total right, against 5 for gpt-4.1-mini; first words as fast (~0.9 s); no extra cost (inside Bolna's flat rate; the full gpt-4.1 was barely better and billed on top). Haggle, Match and Confirm keep gpt-4.1-mini until rehearsed.
- **Rehearsal:** three new dealers from today's calls (insists on an odd rate, no units, speaks in pieces), checks for judging words, ranges, a mid-call "सही है?" and repeated asks, a cement-only mode (no सरिया, R35), and the read-back now comes in two short parts (items, then terms).
- **Deployed:** production (www.callagent.dev) and all 16 Bolna agents synced and read back (Quote on gpt-5.6-luna with reasoning off, temperature 1; every agent on the new turn timing and 12 s online check; no rate range in any prompt). 1,295 unit tests pass. Not yet heard on a live call. Pushed to GitHub the same night.

### 2 Dec 2026 (late night): ElevenLabs single-language (R40), dealer numbers after a call (R38), one call gets everything (R39)
- **ElevenLabs was still silent after the evening fix** (three browser calls at ~22:15: welcome played, 0 ms of replies). The cause was Bolna's, and matches its open issue bolna-ai/bolna#1092: any agent with a multi-language block (ours was switched off, but present) runs a voice pool that reads its voice socket only once; the welcome plays from a saved clip, so the ElevenLabs socket sat idle ~20 s, ElevenLabs closed it, and after the reconnect nothing read the audio. Our agents now have no multi-language block at all (Hindi-only stands, R23). The ElevenLabs sets moved to Turbo v2.5 (Bolna's standard production model) for the welcome's rhythm: on the demo welcome Flash ran the last clause on and paused unevenly; Turbo paused at every comma and longest at the sentence end. Not yet heard on a call.
- **R38, dealer numbers:** on Result, each dealer card in "हर कॉल का हाल" shows "कॉल कीजिए +91 …" (one tap, `tel:`), for every real dealer a call reached; demo dealers and dealers who opted out say why there's no number. Only `contacts.dealerContacts` returns a dealer's number, only to the order's owner; hard rule 6 and the access probe say so.
- **R39, one call gets everything:** the third ask for a missing item is a one-word choice; the Quote call may run 5 minutes and Match 4 (a live call ran out of time while still clarifying); the Confirm call also checks stock. Result has "फ़ैसला क्यों" under the winner (cheapest of n, how much less than the next, and "every detail settled" or what the confirm call settles), and "call again" now shows only for an offer that can't be compared.
- **Checks:** 1,295 unit tests, the e2e sim flow in both languages (it now checks the decision lines and that demo dealers show no number), all 16 agents synced and read back.

### 2 Dec 2026 (evening): the ElevenLabs silent replies (cause found, config fixed), abuse is a decline (R37), lessons from the first live calls
- **ElevenLabs (the founders' grant key, received 2 Dec):** their web and phone calls on "Molbhav Quote [prod-elevenlabs]" played the welcome, then every reply was silent (Bolna: agent speaking time 0 ms), so the dealer kept saying "हेलो", "कुछ बोलेगा?". The key is fine: an active grant plan with ~30M characters, the Abhay voice reachable, and Bolna's own streaming steps (its open-source ElevenLabs code, replayed with the key) returned audio every time, even four streams at once. The cause was our config: Bolna fills the voice settings only into an agent's base voice, while the replies speak through the per-language copies we send, which had none; ElevenLabs refuses a stream whose voice settings are null (code 1008, "Could not parse input message"), so each reply died in about 0.1 s. Every ElevenLabs voice entry now carries its full settings (`lib/bolna/agents.ts`). Not yet heard on a call: the founders' browser call on the ElevenLabs set confirms it (section 6). The key is saved in `.env.local` as `ELEVENLABS_API_KEY` (gitignored) for checks like these.
- **R37, the founders' decision:** abuse, insults or anger alone end the call as `declined`, so the recording, transcript and note stay (and the dealer stays callable; the panel counts rude calls). Only a clear "आगे कॉल मत करना" (with or without abuse) is an opt-out, which still deletes that dealer's recordings (R15). Written into the extraction prompt (v4), the call-note prompt (v2), the Match agent's `report_quote` field and CALL_SCRIPT rules 6 and 9. Four new golden cases; `pnpm eval:extract` 14/14 twice.
- **From the founders' first live calls today (prod, Sarvam voice):** the agent now never says a vulgar word, even one a dealer offers as a brand (it had repeated one twice); a network hold message gets only "जी।" until the dealer speaks (it had answered ~30 loops and the call hit the 4-minute limit); a rude word that only means he couldn't hear ("अबे निकम्मे, कुछ बोल ले") gets "जी, माफ़ कीजिए, आवाज़ कट गई थी।" and the last question, not the goodbye; Bolna's "are you there?" line is Hindi in both language entries (it played "Are you still on the line?" in English); the Quote prompt's opt-out goodbye ends with "नमस्ते" like every closing line. These sit as step 0 of each agent's per-reply steps, where the model follows them.
- **The rehearsal (`pnpm eval:calls`) was missing R35's variables** (the rate ranges and per-order questions), so its agent had nothing to check a rate against; it now builds them with the live code, a test keeps every variable filled, and five dealers from today's calls joined it (hold message, vulgar "brand", can't-hear, abuse, opt-out). The RATE CHECK's ranges carry digits after the words (the model compares digits better). Result: 11/11 rehearsed dealers end as they should (7/11 before these fixes).
- **/app/admin/agents:** a Voice choice (Sarvam · Ashutosh / ElevenLabs · Abhay) talks to that set's agents with the same script and demo order, without switching what real calls use.
- **Deployed:** production (www.callagent.dev) and all 16 Bolna agents synced with the same ids; read back from Bolna, every ElevenLabs voice entry (base, Hindi, English) has its settings and the online check is Hindi. `pnpm bolna:check` ok (wallet ₹9,991, 0/2 calls running). 1,284 unit tests pass after the P2 merge. Pushed to GitHub.
- **The UI audit's P2 list, done (second deploy the same night):**
  - The result page: "WhatsApp पे भेजिए" sits under the winner and saving (it was at the bottom of an 8-screen page; now about 6), call notes are one card per dealer, and every "पूरी बातचीत पढ़िए" names its dealer and call for screen readers.
  - SlotChecklist chips no longer put checkbox roles inside the row's button; their state is spoken in words.
  - The call panel shows "हमने क्या समझा" above the transcript, and a total from an earlier call says so instead of crediting the haggle call.
  - Hindi sentences start with "Dealer"; the "real calls aren't on for your account" card shows only on an order that ran live.
  - Home's history rows show the site and the total (DESIGN §12.2; `orders.listMine`).
  - The /p savings card is a real parchi. A demo saving's headline stays anonymous on purpose ("डेमो: ₹5,470 की बचत"): a public link never ties a real name to a simulated saving.
  - Admin dates follow the page language.
  - The shortcut toggle shows on the desk only, and the landing's desk nav links are 56 px tall.
  - The /try DEMO tile no longer wraps to three lines, and its end card leads into the app's onboarding.
  - Found on the way: a /try sample tapped while the session was still loading sent a signed-in visitor through Google again; now it waits for the session.
  - Left as is: Hindi "Dealer" column headers (the copy deck keeps "dealer" in Latin script); the share sheet already showed its error (fixed earlier); the docked confirm button wraps to two lines at 360 px on the result page (minor).

### 2 Dec 2026: a note for every call (R34), calls that ask only about the order (R35), friendlier calls (R36), audit fixes
- **Deployed:** production (www.callagent.dev) and all 16 Bolna agents synced (dev, prod and both ElevenLabs sets, same ids); `pnpm bolna:check` passes. 1,271 unit tests pass. Dev e2e test users purged. Local commits are not pushed to GitHub yet.
- **R35 + R36, the call script (tested on simulated dealers before syncing):** a cement-only order never hears सरिया (3/3 in the eval; the old script asked); the welcome leads with the contractor's name; each reply checks what the dealer said, acknowledges it in a few words, takes every fact he gave and answers his question before asking the next missing item; abuse ends the call with one calm line; every closing line ends with "नमस्ते" and Bolna's hang-up check keys on it. Complete one-call quotes 10/12 (was 9/12). The Quote prompt grew from ~8.4k to ~14.1k characters: check latency on a Web Call SDK test before live use.
- **Audit fixes (UI):** Settings can change the site area (the old site is kept, so sent orders keep theirs); the desk sweep ledger uses the full main column and wraps long names and notes; no empty band under the phone sweep's top bar; the result's top bar says "Result" when it isn't simply the cheapest of several, with one DEMO badge; a call note says why there is no recording (opted out, or not arrived yet). Admin dealer cards count rude or abusive calls.
- **Landing footer:** "Jay Agarwal on LinkedIn" (landing page only).
- **Earlier the same day:** stop-all keeps quotes still being read; the board shows "reading the rates" and "no rate given"; placing after an unclear confirm call offers a retry or the next offer; no placing outside call hours; a result with no deal can call other dealers or close the order; per-kg rates in the comparison; weekday deadlines parse; onboarding explains a missing consent.
- **R34, the founders' report (a bad or abusive call left no recording):** every live call that reached a person now keeps its transcript and recording and gets a short note (Hindi and English, no prices, mood, useful points), whatever its status; late Bolna updates keep what was said; the result screen's "What happened on each call" lists every call with its note, recording and conversation; the board's call panel shows the note. Demo calls get code-written notes. 1,260 unit tests and the demo e2e pass.
- **R35 (code part):** user_data now carries per-order questions (`orderQuestions`: items list, rate/brand/weighing questions, rate ranges), so a cement-only order is never asked about सरिया once the call script uses them.

### 30 Nov 2026: a light landing (R33, after R32); freemium wording; hackathon decks
- **Runs with one command, no keys (hackathon rules):** `docker compose up --build` serves the app on port 3000 from a fresh clone with no `.env`; the landing, /dealer and /privacy render fully, and /app and /try show a "Backend not set" page (with a link to the live demo) instead of crashing when `NEXT_PUBLIC_CONVEX_URL` is missing. Tested with Docker (colima) on a fresh clone; README has the run steps. Pushed to GitHub.
- **R33, the founders' request ("the black colour just after opening it does not look good"):** the landing is light from the first screen. The hero is paper with "मोलभाव हम करेंगे।" stamped in a haldi box (ink border, painted shadow) and the live board on a white card; numbered section labels (§ 01 …); a light call window; a new **pick a deal** switcher (construction live; PG rent, shop stock, truck fare, home services next); where dealers come from (registered today, found on the web soon); FAQ: **freemium** (demo and first order free, then pay per call, or an optional success fee ≈10% of the saving, max ₹499) and a new "where do the dealers come from?"; a haldi closing band. Deployed to www.callagent.dev.
- **R32, the founders' request:** the landing has no blurred colours any more. Night bands are plain ink (the radial glows and drifting aurora are gone), the haldi headline line has no light sweep, the voice ripples and the blurred haldi glow under the board and buttons are removed, cards lift with the painted shadow, and the header and the phones' bottom bar are solid paper (no frosted blur). DESIGN §21.1 updated.
- **Decks (not in git):** `presentations_deck/` holds the Build with Google Gemini idea deck and the India Runs on Voice (Scaler × Wispr Flow) Round 2 deck, both with the new demo video link (youtu.be/NRreece3PSY).

### 24 Nov 2026: one-call quotes, mood and noise (R29), a fuller landing page (R30)
- **Calls collect the whole quote in one call (R29).** The Quote agent works from a per-item checklist (stock, rate with unit, brand, GST; pakka bill, भाड़ा, उतराई, time, credit, weighing, best price), asks one thing per turn, treats a bare "हाँ" to a how-much question as no answer and asks again (up to three times), re-checks an impossible rate (e.g. "बारह सौ रुपये टन" for steel) without suggesting a number, and reads back and ends only when complete. Cut-offs: Quote 240 s, Haggle 120 s, Match 180 s. Synced to Bolna (dev and prod) and verified on the stored agents.
- **Rehearsal before any live call:** `pnpm eval:calls` runs the Quote agent's exact prompt (gpt-4.1-mini, as on Bolna) against six awkward dealer personas and scores the transcript with our extraction and pricing. Old script: 2 of 6 complete one-call quotes; new: 9 of 12 and 7 of 11 across runs, 3 of 3 on the "wrong unit" dealer after the last fix. The misses left are mostly the simulated dealer contradicting itself, which the price checks catch.
- **Mood:** every agent's prompt now reads the dealer's mood from his words (busy, irritated, confused, doubtful about AI, friendly) and adapts. The agents still hear words, not tone: hearing tone needs a speech-to-speech model (Bolna offers Gemini Live and GPT realtime), a separate test.
- **Noise:** Bolna's background-noise filter is on for every agent (`noise_cancellation_level` 85). The app's microphone now also asks for voice isolation (keeps only the main speaker on newer Chrome/Safari) on top of noise suppression; Sarvam's speech-to-text already gets our keyterms.
- **Numbers:** speech-to-text spellings with one consonant for a double one ("सतावन") now read as the same number (57).
- **Landing (R30), from research on established products:** an order to say and a call button in the hero; "what's live today"; "hear a call" (a shortened call recreated with AI voices, labelled DEMO, line-by-line player with transcript); the landed-price example priced by `lib/pricing.ts` (the lower rate costs ₹1,040 more delivered); what Molbhav never does; one engine, many markets; concrete dealer points; FAQ; team and contact; a demo/call bar on phones. Deployed to www.callagent.dev; 1,227 unit and 12 end-to-end tests pass.
- **Landing redesign (R31):** a night hero (ink, haldi glow, faint grid, haldi headline), the live board on a glowing stage with an "AI call · demo" chip and moving waveform, a measured stats row, eyebrowed sections, the demo call as a call window, a frosted sticky header and scroll fade-ins; same tokens and fonts, motion stops with reduced motion. Deployed; 1,227 unit and 12 end-to-end tests pass.
- **Dealer OTP inside the platform: still blocked.** Bolna's dashboard verifies numbers with the founders' dashboard login, not the API key our server holds; our server's `verify-otp` call gets 404 every time. Testing the dashboard's own request headers from our server was refused as unauthorized access, so it isn't used. Ways forward: Bolna enables number verification for API keys (support@bolna.ai), or the account leaves the trial (paid accounts call any number, so no verification list is needed; our own consent and approval stay).


### 20 Nov 2026: follow-up calls for missing information (R28)
- **Built:** Result lists, per quote, what the dealer hasn't said or confirmed ("बाकी जानकारी": GST, भाड़ा, उतराई, a missing
  item's rate, stock, weighing, brand, bill, credit, delivery time, the rate once more) and "दोबारा कॉल करके पूछिए" calls
  that dealer again to ask only those things (at most 2 per dealer per order, only while the order is ready). The answers
  merge into his quote (a new quote row; the old one and both recordings stay), lib/pricing.ts prices it, and the ranking
  and winner are computed again. Sim runs it end to end at zero cost (card C, Rathore: ₹2,02,960 can't win → asked again →
  ₹2,03,460, comparable, ranked). Live follow-ups dial only through claimDial, which allows them only while ready.
- **Code:** `lib/followUp.ts` (gaps, spoken asks, merge), `convex/followUp.ts` (`forOrder`, `start`, the merge after
  extraction), the Quote agent's follow-up branch and `{quote_opening}` in `docs/CALL_SCRIPT.md` (normal welcome unchanged),
  `features/app/FollowUpSection.tsx` + `components/mb/MissingInfo.tsx` on Result.
- **Still to do:** `pnpm bolna:sync` for dev and prod (the Quote agent's welcome and prompt changed); a native speaker's look
  at the `followUp.*` copy; the DESIGN.md copy-deck rows; a visual check of Result at 360 and 1440 px.

### 20 Nov 2026: live on www.callagent.dev, a fresh database, live calls on (trial)
- **Follow-up calls (R28) deployed (20 Nov, ~3:30 IST):** Result lists each quote's missing or unconfirmed details
  and "दोबारा कॉल करके पूछिए" calls that dealer again asking only those; the merged quote is re-priced and the
  ranking updated. Checked end to end in sim (hi and en). All four Bolna agent sets (dev, prod, and both
  ElevenLabs sets) were synced with the new Quote script after the code went live; production checks ok.
- **First live tests (night of 20 Nov):** Vercel BotID marked every phone as a bot while callagent.dev went through
  Cloudflare's proxy (spoken orders, /try and the dealer code all refused). Fixed: the founders switched Cloudflare
  to DNS only; signed-in voice and read-back requests treat BotID as a logged signal (R27); Home's example plays a
  recorded clip in our voice; the dealer page says "reload and retry" when the check fails; founders can verify a
  dealer's number by code from the panel during a call; Choose dealers says why Live is missing.
- **New address:** the founders pointed callagent.dev at the site (it forwards to **www.callagent.dev**). Sign-in now
  returns to whichever address the visitor started on (www.callagent.dev or molbhav-weld.vercel.app), and only to
  those; production's SITE_URL is https://www.callagent.dev.
- **Fresh start on production** (the founders' request): a full backup was exported first (local, git-ignored
  `.backups/`), then `freshStart:wipe` deleted every account, profile, order, call, dealer, application and form
  entry except the admin (gangescompany@gmail.com), the DEMO dealers and the price bands.
- **Live calls switched on in production on the Bolna trial** (BOLNA_TRIAL=true, LIVE_CONCURRENCY=2,
  LIVE_CALLS_ENABLED=true; the founders' "go"): calls reach only numbers on Bolna's verified list, for approved
  people whom the admin has allowed real calls, to dealers the admin approved for test calls.

### 19–20 Nov 2026: Google sign-in, the founders' approval wall, and the admin panel (R26)
- **The founders tested the Bolna code step on /dealer with a teammate's number: the code arrived and the number
  was verified.**
- **Google sign-in for everyone** (Convex Auth's Google provider, the founders' OAuth client; keys set on dev and
  production, never printed). Anonymous sign-in is gone. After sign-in, onboarding asks name, WhatsApp number and
  address (with the consent) and the site area.
- **Nothing that costs money runs until a founder approves the person:** new people are *pending* (they see their
  details, can edit them and can try the /try demo); *approved* people use the app; *blocked* people see only a
  "switched off" page. Enforced on the server (the builders, the voice budget, app sweeps, and a new claimDial guard
  so a blocked or pending owner never dials). Admins are the Google emails in `ADMIN_EMAILS`.
- **Admin panel** with one tab bar: **Overview**, **People** (everyone who signed in: email, name, number, address,
  area, sign-up and last sign-in, orders; approve / block / back to pending; allow real calls after a callback, stop
  them, change the daily limit), **Dealers** (applications, plus the directory), **Agents**. Every action needs a
  note and is audit-logged.
- **Testing without Google:** a test-only sign-in for the local dev deployment (`convex/e2eAuth.ts`, inert anywhere
  else). End to end: sign-in screen, onboarding → waiting screen, and the whole demo order as an approved user pass
  in hi and en.

### 18 Nov 2026: dealers verify their own number through Bolna; Firebase removed (R25)
- **No more Bolna dashboard step and no SMS bill:** Bolna's dashboard fills its trial "Verified numbers" list
  through three calls on Bolna's API that accept the Bearer key we already hold (found in the dashboard's code,
  confirmed with a read-only list call). `/dealer` now does the same: after the application, "कोड भेजिए" makes
  Bolna text a 6-digit code to the number, the dealer types it, and Bolna checks it. That proves the number is
  the dealer's **and** puts it on Bolna's list, so a panel-approved test dealer is callable on the trial at once.
- **Safety:** only our server (secret + BotID + a one-time ticket from the application step) can ask for a code;
  Bolna always texts the stored number; limits per IP, per number (3, then about 5 a day), per Google account and
  200 a day overall; 5 tries per code; codes live 15 minutes; restricted, opted-out and demo numbers get nothing.
  The client used here can't dial. Anything that fails ends in "our team will call back", as before.
- **Panel:** each card shows whether the number is on Bolna's list ("Bolna की लिस्ट में") and the Google account
  (masked). "Bolna की लिस्ट से मिलाइए" reads Bolna's list (it found the founder's own number on dev). The
  "verify in Bolna" reminder now shows only for a number that isn't on the list.
- **Google sign-in (optional, free):** when `GOOGLE_CLIENT_ID` is set, /dealer asks for "Google से जोड़िए"
  before sending (Google's popup; the server checks the token with Google against our client id; the email is
  kept, the account id only hashed). Off until the founders create the OAuth client.
- **Firebase is gone** (code, the `firebase` and `jose` packages, the env vars). /privacy now names Bolna for the
  code and Google for sign-in. 1,049+ tests, typecheck and lint pass; checked on /dealer at 360 px in hi and en.

### 17 Nov 2026 (night): keys in, OpenAI instead of Gemini, /app back under budget
- **Keys:** the founders sent the Sarvam and OpenAI keys. They are set in `.env.local`, Vercel production and
  both Convex deployments (never printed or committed). Also generated: `CONVEX_SERVER_SECRET` (dev and prod),
  and `HASH_SECRET` copied to Vercel. Production voice spend is capped at ₹200 a day (`VOICE_DAILY_INR_CAP`).
- **R19: OpenAI replaces Gemini** for the order parse and the call extraction, as the founders asked.
  `gpt-5.4-mini` with reasoning off parsed the 20-case golden set 20/20 at a median of 1.5 s (gpt-4.1-mini,
  gpt-5.5, gpt-5.6-luna and gpt-6-luna also 20/20 but slower; gpt-5.4-nano 19/20).
- **First real voice round trip:** Bulbul spoke the demo line, Saaras transcribed it in 0.5 s, and the parse
  got every field right in 1.7 s (about 2.2 s from end of speech to a draft; target 2.5 s). Note: Saaras v4
  writes English words in Devanagari ("एफ.ई.500डी") even in codemix mode; the parse copes.
- **Phase 4 server half merged** (keyless build, mocked tests): parse, Sarvam clients, `/api/voice/order`
  (NDJSON stream), `/api/tts`, rate limits and the daily ₹ cap, BotID, the parse golden set.
- **/app's first load was over budget** (260 KB of JS against 200 KB). Now 182 KB on production: icons ship
  one weight instead of six, motion code loads only on order screens, and Home and onboarding load on demand.
  CI now measures /app's real first render on a Pixel 7 profile.
- **OpenAI swap merged** (every call site, guard 8 reads `OPENAI_API_KEY`, `@google/genai` removed). With the
  real key: `pnpm eval:parse` 20/20 (p50 1.4 s); `pnpm eval:extract` 10/10 after a fix the first run exposed
  (a dealer agreeing with the read-back was read as "confirmed"; code now decides that only confirm calls
  can be confirmed).
- **The voice route works end to end on local dev with the real keys** (Pixel profile, signed-in contractor):
  10.8 s of spoken Hindi → transcript streamed at 1.2 s → draft at 3.1 s → Confirm shows 12mm Fe500D 2 ton
  (tier asked), PPC 150 bags ("कोई भी" pre-selected), Mansarovar, कल सुबह, 15 days. Typed fallback: draft at
  2.6 s. Server-built read-back from Sarvam: 3.5 s.
- **Phase 4 client half merged; real voice works end to end on local dev.** Chrome's fake microphone plays the
  demo line (e2e/demo.wav, Bulbul's synthetic voice for now) into the real mic button: listening sheet with a
  live level meter → send → Sarvam STT → OpenAI parse → Confirm with 12mm Fe500D 2 ton, PPC 150 bags,
  Mansarovar, tomorrow morning, 15 days. Also: the mic permission primer, every route error in plain words,
  the typed fallback (phone sheet and desk composer), Confirm asking one thing at a time, the Sarvam read-back
  (auto-plays once, can be stopped and muted, falls back to the browser's voice).
  - Fixed on the way: Saaras spells areas in different ways ("Manasarovar", "Manas Sarovar"); the area match
    now compares consonants on whole words. Bar size is asked with mm chips (suta → 12 or 16 mm, P7), and the
    server refuses steel without a size.
  - `E2E_LIVE_VOICE=1 pnpm e2e` runs the spoken and typed order tests (real API calls; local dev only, because
    production's BotID correctly refuses automated browsers).
  - /app's first load on production: 195 KB of JS (budget 200 KB): watch it.
- **Male voice (R20):** the read-back now speaks with Sarvam's `ashutosh_hi_conversational` (Hindi) and
  `dev_en_conversational` (English); samples of five candidates are in `~/Downloads/molbhav-voice-samples`.
- **Log out** in Settings, with an honest warning: sessions are anonymous until phone-number login exists.
- **Phase 1C merged and deployed:** the landing page now has a "for dealers" section and the waitlist (consent
  required, rate-limited by IP hash); `/dealer` (Hindi first) records a dealer's opt-in without making the
  number callable (S2); `/privacy` is a plain hi/en draft for the lawyer; analytics events (G6, no personal
  data); a bilingual OG image. Search engines stay out until `PUBLIC_LAUNCH=true` (after the lawyer's review).
  Verified on dev: a dealer sign-up lands in the waitlist and creates no dealer.
- **Phase 8B merged (built without a Bolna key; nothing dialled).** Live calls go only through `claimDial`; the
  webhook (`/bolna/webhook`) and `report_quote` (`/bolna/report-quote`) check `x-molbhav-secret` and fail closed
  (503) until it is set: checked on dev and production. `pnpm bolna:build` builds the four agents from
  CALL_SCRIPT.md (male voice: Sarvam `ashutosh_hi_conversational`; `--voice elevenlabs` swaps in an ElevenLabs
  male Hindi voice); `pnpm bolna:sync` creates them in Bolna; `pnpm bolna:check` is read-only. Founders can talk
  to the agents from the browser at `/app/admin/agents` (Bolna web call; starts only on a founder's tap; the key
  stays on the server). Steps once the key arrives: `docs/BOLNA_SETUP.md` §8.
- **Choose dealers: Demo / Live** appears only when the server says live calls are possible for this contractor;
  live lists only test_ok or opted-in dealers; a live order's screens show LIVE, never DEMO.
- **Confirm** now asks an unsaid steel grade and cement type with chips (PRODUCT §4) and shows a named brand.
- **Bolna connected (18 Nov 2026, dev deployment):** the founders' key is set; eight agents exist in their Bolna
  account: the Sarvam set `[dev]` and the ElevenLabs set `[dev-elevenlabs]` (Abhay voice), all checks ok;
  `pnpm bolna:voice` switches between them without touching Bolna (dev is on ElevenLabs now). One teammate is
  a `test_ok` dealer ("Agarwal Steels", Card A) and on `TEST_PHONE_HASHES`; the founder's account "ramesh" is
  verified. `LIVE_CALLS_ENABLED` is NOT set: no live call until a founder says "go".
- **First tests (18 Nov, early morning):** browser calls with the ElevenLabs set were silent after the greeting:
  the founders' own ElevenLabs key (connected in Bolna) produced no audio (likely their ElevenLabs plan and the
  Voice Library voice); the Sarvam set worked on two dashboard phone calls. Dev is on Sarvam until that's fixed.
  A test call also slipped into "बोल रहा हूँ": the shared prompt now spells out हम / impersonal phrasing. The
  webhook secret now rides in the URL (`?token=`), so no manual dashboard step is ever needed. `pnpm team:setup`
  (or `--solo` when a founder plays the dealer on their own phone) sets the test numbers; solo is set now.
- **Live calls work (18 Nov, 02:45–04:10, dev, the founder's own phone as the test dealer):** four live calls
  through `claimDial` → Bolna → webhooks → extraction. Lessons, each fixed and re-synced: the Quote agent took
  too many turns and accepted a per-piece rate (R22: five combined questions and an honest best-price ask); it
  spoke a tool call aloud and switched to English (R23: gpt-4.1-mini, tools on Match only, Hindi only); a live
  order held the fictional regular dealer (live sweeps now use only callable dealers); the founder hit the
  3-live-orders-a-day cap (test account raised to 20; Choose dealers now says why Live is unavailable). The
  third call asked every step and produced a comparable quote (₹3,62,520 all-in, GST extra, 6 days' credit);
  the read-back still added an unsaid term and skipped re-confirming a correction (fixed in the prompt). Dealers
  who ask get the buyer's number (R21, Settings switch).
- **R24 merged and deployed (dealer self-onboarding + the founder approval panel):** `/dealer` saves an application
  (never a callable number): shop, area, materials, WhatsApp number, optional shop location (rounded to ~100 m)
  and consent; an SMS code step appears once Firebase is configured (otherwise the founders call back). Founders
  approve for test calls, approve for live (needs the SMS code), restrict or re-allow at `/app/admin/dealers`
  (confirmation + note, audit-logged). In trial mode a panel-approved test dealer is callable (the number must also
  be verified in Bolna); restricted dealers are never listed or dialled. Old /dealer sign-ups imported as pending
  (dev 3, prod 1). The all-routes size guard is now 760 KB; /app's first load is 181 KB (budget 200).
- **Production is ready for live calls, switched off (18 Nov 2026, morning):** the latest code is deployed; production
  Convex has the Bolna key and its own webhook secret; two production agent sets exist (`[prod]` Sarvam, active,
  and `[prod-elevenlabs]`), all checks ok; the production webhook accepts its token (200) and refuses requests
  without it (401). Still off until a founder says "go" for production: `BOLNA_TRIAL`, `LIVE_CALLS_ENABLED`,
  the test phones, and the founder's production account (admin + verified).
- **Phase 8C merged:** live calls' recordings are copied into Convex storage, played through 10-minute signed links
  (`/rec`, seekable) on the board and on Result; recordings and transcripts are deleted at 30 days, callLog after a
  year, never-onboarded anonymous users after 7 days. Inert until live calls exist.
- **Phase 7 merged and verified on production:** `/try` (no sign-up, sample orders first, typing, mic behind a tap,
  DEMO dealers only, limits enforced on the server, ends with "अपने असली dealers का रेट चाहिए?"): a sample order
  reaches the DEMO parchi in 56 s on production. The landing hero now shows the live sweep board (client-side
  fixtures). `/present` (admin-only presenter view with the pipeline lights, event log and "Reset demo") needs
  the presenter's session in `ADMIN_USER_IDS` and `DEMO_DEPLOYMENT=true` on a demo deployment.
- **Still to do in Phase 4:** a test on a real phone over HTTPS (production refuses automated browsers, so only
  a person can check it), the founders' own recording, voice "हाँ, शुरू कीजिए" on Confirm (needs a
  speech-only route), and the "change site" sheet listing more than the home site.

### 17 Nov 2026 (evening): the whole sim flow works end to end
- **What a contractor can do now (sim, DEMO dealers, zero call cost):** onboard → tap the example order →
  confirm it → choose dealers → watch the live sweep board (calls ring, captions, a stamp per rate, the
  haggle and the regular dealer's match) → Result (winner parchi, "₹5,470 कम" tally, the regular dealer's
  card, the comparison) → place with a 5 s undo → the confirm call → "ऑर्डर पक्का" → share the parchi.
- **Verified in a real browser:** 360 px in English (placed at 113 s) and 1440 px in Hindi, no console errors.
  Numbers match TEAM_TEST: winner अग्रवाल स्टील्स ₹1,98,830, ₹5,470 below the regular dealer's first rate
  ₹2,04,300; Balaji came down ₹4,200 and stays ₹1,270 dearer.
- **Engine (Phases 5, 6A, 6B backend), merged from the parallel agent:**
  - sweep with sim personas, the extraction job, advance and watchdog;
  - haggle the best two, give the regular dealer the match, freeze the ranking;
  - place with an undo window, the sim confirm call, "not reached" with one retry, terms changed → back to Result with the runner-up;
  - the extraction golden set and `pnpm eval:extract` (not run yet: needs a Gemini key).
- **Screens:** Choose dealers, the Sweep board, Result, Placed; the shared parchi at `/p/<id>` in three modes
  (full, savings only, munshi) with a Hindi-correct preview image; the landing page in pilot wording (G2);
  PWA icon, manifest and an offline page.
- **Fixes found while testing:** "उन्हीं से लीजिए" (choosing the own dealer on Result) was refused by the
  engine, which only accepted the cheapest; it now takes any standing ranked offer. The DEMO stamp no longer
  covers the parchi's status line.
- **Deployed and seeded production** (`HASH_SECRET` generated on prod; 9 DEMO dealers). The whole flow runs
  on https://molbhav-weld.vercel.app in 114 s, with the share page working.
- **Playwright e2e** (`pnpm e2e`): the whole order, with an undo, at 360 px in English and 1440 px in Hindi.
  It also checks that board prices are actually opaque, not just present in the page.
- **Two independent reviews (backend, screens) found 17 real defects. Fixed so far:**
  - Board prices, captions and price drops were invisible in the app: the motion provider was only mounted on
    the styleguide. It now wraps every product route.
  - The share preview image rendered broken Hindi in production ("अग्‌रवाल"): Next.js swaps `@vercel/og` for its
    own HarfBuzz-less copy. Fixed with an npm alias (`vercel-og`), a two-line patch to its wasm loader, and a
    fixed `/p/<id>/parchi.png` URL for the share sheet (the og:image URL is hashed in production).
  - Share links: one link per mode, so a link already sent never changes. The public saving uses the same
    rules as the owner's Result (a non-comparable first rate is never the basis). The parchi shows the offer
    actually being placed, never one set aside. A savings-only page now carries the DEMO stamp.
  - Placing always has a way out: a dealer who changes terms, says no or opts out on the confirm call is set
    aside and the next cheapest is offered. After a failed call: one retry, then "अगला सबसे सस्ता देखिए". A
    stale confirm job can't dial an earlier choice.
  - An opt-out mid-order no longer strands the order, no call is ever created for an opted-out dealer, and a
    scripted sim opt-out never opts out the shared DEMO dealers.
  - Result and share use the engine's frozen ranking (the outlier rule no longer runs twice). Placing errors
    are shown. Units come from the dictionary. "Buy from them", not "him".
  - Desk: the main action (confirm, start calling) stays in view at the bottom of the column.
  - Screens (a parallel agent, merged): app links opened without a session land on onboarding instead of
    crashing, and /app has a proper error page; the board shows the haggle and match phases and announces the
    first quote; the Dealers back link no longer loops; bottom sheets are real modals (focus in, Tab trapped,
    focus returned); nothing truncates at 360 px (buttons wrap); the desk ledger flag stays in its cell; the
    last hard-coded copy moved to the dictionary (Confirm no longer invents "PPC"); Home's running banner
    shows "· 3/4 रेट मिले". On phone the title and DEMO show once, in the top bar.
- **Production re-verified after the fixes** (1440 px, Hindi): board prices visible, placed at 113 s, the share
  link and its preview image (correct Hindi shaping) work, no console errors.
- **All review fixes deployed and re-verified on production** at 360 px (English) and 1440 px (Hindi).
- **Phase 4 started without keys:** an agent is building the server half (parse schema and prompt, Sarvam
  and Gemini clients, `/api/voice/order` and `/api/tts` with BotID, rate limits and a daily ₹ cap, the
  20-utterance golden set), tested with mocks so it works the moment the keys are set. The client half
  (real recorder, mic primer, wiring) follows.

### 17 Nov 2026
- **The user asked for:**
  - a full Hindi ⇄ English switch in Settings;
  - this living document;
  - regular checks of the design direction against the target audience;
  - more parallel agents, for speed without losing quality.
- **Phase 2B review fixed and tagged (`phase-2B`).**
  - Mic robustness:
    - each take has an id;
    - a second tap can't overlap a take that is still stopping;
    - the mic is released on unmount and on Esc;
    - only the finger that started the take drives it;
    - the cap and the no-speech timer start once the mic is really open.
  - Desk: a locked take shows रद्द and a send button in the dock.
  - The drawer under 1280 px is a labelled modal dialog: focus goes to Close, Tab stays inside, and focus returns to the row.
  - The locked phone sheet is modal, with focus on रद्द.
  - The ledger is an ARIA grid with one tab stop.
  - The scrubber has a visible focus ring.
  - ⌘K works on any keyboard layout; the hint reads "Ctrl K" off a Mac.
  - The DEMO stamp is now 14 px; scrims are documented in DESIGN §7.
- **The real app, first slice (sim, works end to end up to choosing dealers):**
  - **Onboarding** in three steps: language, name with privacy and consent, site. The anonymous session now starts at the consent tap. Every new contractor gets the default sim dealer book, so the full flow works at once.
  - **Home** (as `Main.html`): greeting, site, the "ऐसे बोलिए" example with Listen and "इसी से शुरू कीजिए" (the demo order as a draft), the running-sweep banner and recent orders.
  - **Settings:**
    - **language (हिंदी ⇄ English)**, switching the whole app; the choice is saved on the profile and in the cookie the server reads;
    - sounds, the spoken result and single-key shortcuts, saved per device;
    - the site, the demo-mode note and privacy.
  - **Confirm** (as `Confirm.html`): what was heard, item cards with tier chips (remembered per contractor), sheets for "by when" and credit, a read-back spoken by the browser, and "हाँ, मोलभाव शुरू कीजिए".
  - The language toggle is also in the phone top bar. The desk has the rail and the Bahi list of recent orders.
  - Until Phase 4 the mic and the typed composer say honestly that voice orders are coming soon.
  - Verified in a browser at 360 and 1440 px, in hi and en: no overflow; the whole path from onboarding to confirm works.

### 15–16 Nov 2026
- **Setup and plan:**
  - Set up the Mac, GitHub, Convex (dev in the US, prod in the EU), Vercel and CI.
  - Reviewed every doc and recorded changes as DECISIONS §R (R1–R18).
  - The plan now centres on the negotiation agent.
- **Phases built and reviewed:**
  - 1A (secure backend skeleton).
  - 3 (the brain, which lands on the exact TEAM_TEST numbers: winner ₹1,98,830, saved ₹5,470).
  - 1B (design system).
  - 2A (money shot). The user approved it, then asked for the bottom showcase fix. That pass also made yellow mean only "the winner" and turned the DEMO watermark into the mockup's corner stamp.
  - 8A (live-call guards), pulled forward while 2A was in review. A red team and a correctness review found and fixed S5 false passes, trusted round labels and leaky refusal codes.
- 2B was built: every component in hi and en, the phone shell and the Munshi desk at 1024, 1280 and 1536 px.

## 4b. Design direction inspections (repeated at each milestone)

### 17 Nov 2026: who it's for, and does the design fit them?

**The user:** a thekedar in Jaipur, 30–55. Hindi first; reads Devanagari and some Roman Hindi, little English. Lives on WhatsApp. Uses a ₹10–15k Android, often outdoors at noon, sometimes with dusty hands. Trusts dealers he knows, the bahi-khata and paper parchis.

**What fits, and should stay:**
- The visual language is paper, ink and haldi (bahi-khata and parchi) with high contrast. All primary text and prices are at 7:1 or better, and buttons press into the paper. It reads in sunlight and feels like the ledger they already keep, not like a fintech app.
- Big targets everywhere: 56 px minimum, a 64 px primary button, an 88 px mic, a one-handed bottom dock. Language comes first in onboarding, as 120 px buttons.
- Hindi is the default and English is a full switch, now in Settings and the top bar. Mixed script ("dealer", "GST", "PPC") matches how they actually talk.
- Western digits with Indian grouping (₹1,98,830): the way dealers write and read rates.
- Honesty signals everywhere: DEMO badges and a stamp in sim, "हर call में बताएँगे कि ये AI है", "सिर्फ असली रेट बताया, नाम नहीं". For a buyer who fears being cheated, these build trust.
- Signature moments that mean something: the stamp when a rate lands, the red strike when a price drops, yellow only for the winner. The "₹5,470 कम" tally is the shareable proof.

**Risks to watch (with what we do about each):**
1. **Latin "match" inside Hindi** ("match कॉल", "आख़िर में match का मौका"). Most contractors say "मैच". Action: native-speaker review of every Hindi string before launch; consider "मैच".
2. **Reading load on Confirm.** Two item cards, tier questions and tiles is a lot of text for a low-literacy user. The read-back (Listen) carries it. Action: in Phase 4, play the read-back automatically after a voice order (V3), and keep tier questions to one tap.
3. **The browser's Hindi voice** varies by phone. Action: Sarvam Bulbul read-back in Phase 4 (needs the Sarvam key).
4. **Typing a name** in Devanagari on Android is slow. Roman names are accepted; speaking the name comes with Phase 4.
5. **Voice is the core promise and isn't live yet.** Until the keys arrive, Home leads with the example order, and the mic says plainly that voice is coming. No fake understanding.
6. **The desk is dense** (ledger, panel, Bahi). That suits the munshi persona; the phone stays single-column.

## 5. Key decisions to know (full list in DECISIONS.md)

- **R1:** phone agents never add numbers up; code computes every total.
- **R11:** the build order puts the negotiation agent first.
- **R12:** Claude Code does installs, sign-ins, env vars, deploys and agent setup. The founders give keys, accounts, phones, money, legal steps and design-taste reviews.
- **R17:** honesty hardening of pricing (what may win, what may be cited).
- **R18 (8A):**
  - Admin writes run only from the Convex command line.
  - Per order and dealer: 3 calls before placing, plus the confirm call and one retry.
  - Daily slots are proven through `callLog.opensSlot`.
  - Clients only ever see grouped refusal reasons.
  - Test phones must always be listed by hash.
  - Call hours stay within 9–21 IST.
- **Yellow (haldi) means the winner or "your action", and nothing else** (DESIGN §5). Every status has an icon and a word.

## 6. What we need from the founders

| Item | Why | How to get it |
|---|---|---|
| ~~Sarvam API key~~ | Received 17 Nov 2026; set in `.env.local` and Vercel production | Done. Rotate it once things run (it was pasted in chat). |
| ~~OpenAI API key~~ (replaces both Gemini keys, R19) | Received 17 Nov 2026; set in `.env.local`, Vercel production and both Convex deployments | Done. Rotate it once things run (it was pasted in chat). Set a monthly budget limit in the OpenAI dashboard. |
| `~/Downloads/demo.m4a` | A real human voice for the voice test (the automated test can use Bulbul's synthetic voice meanwhile) | Record the demo line from docs/DEMO.md in Voice Memos and save it to Downloads |
| A real phone for HTTPS tests | The last Phase 4 check: speak an order on https://molbhav-weld.vercel.app/app (automated browsers are refused there by design) | Any Android in Chrome: open the link, onboard, tap the mic, say the demo line, and tell Claude what Confirm showed |
| Later: Bolna account + teammates' phone numbers | The Team test (real AI calls to teammates only) | START_HERE.md Part C5 |
| ~~The team's WhatsApp number~~ | Given 4 Dec 2026: the founder's WhatsApp, for live-call demos (R46) | Done; a WhatsApp Business number can replace it later through `NEXT_PUBLIC_WHATSAPP_NUMBER` |
| Later: a privacy contact (email or the WhatsApp number) and the legal entity name | /privacy says how to ask for erasure (DPDP) | Send them; Claude fills `features/marketing/contact.ts` |
| ~~Firebase project for dealers' SMS codes (R24)~~ | Not needed any more: Bolna's own code verifies dealers' numbers (R25) | Nothing to do |
| ~~Google OAuth client~~ (R26) | Received 19 Nov 2026; set on dev and production Convex (`AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`) | Done. Rotate the secret later (it was pasted in chat): create a new secret in the same OAuth client and send it the same way. |
| ~~Google Cloud Console: sign-in addresses~~ (R26) | Done by the founders 20 Nov 2026; Google now shows its sign-in page on dev and production | Optional: Branding (app name Molbhav, logo, home and privacy links) so Google shows "Molbhav" instead of the Convex address |
| ~~Admin emails~~ (R26) | Production's only admin: gangescompany@gmail.com (`ADMIN_EMAILS`, 20 Nov 2026) | Sign in with it on /app; Settings → "Open the admin panel" |
| Later: phone-number login | So logging out doesn't lose the account | An SMS OTP provider (needs DLT registration in India) or WhatsApp OTP; founders choose and sign up |
| Later: a lawyer's read of /privacy and the consent text | Before the landing link is shared publicly (Phase 1C, DPDP) | Claude drafts both; the lawyer reviews |
| ~~ElevenLabs key (R20)~~ | Removed 8 Dec 2026 (R49): disconnected from Bolna and deleted from `.env.local` | Optional: it was pasted in chat once, so revoke it in the ElevenLabs dashboard (API keys) if it's still active |
| ~~ElevenLabs on Bolna: choose a way (R45)~~ | Bolna's Indian servers send our ElevenLabs key to ElevenLabs' India-residency service, which rejects it | Decided 4 Dec 2026: (c), Sarvam stays the voice; ElevenLabs removed 8 Dec 2026 (R49) |
| **One live test call (R48 + R50)** | Not yet heard on a real call: the longer waits and "जी।" for a half sentence, the hand-over wait, the follow-up call, and a confirm call that starts the moment you confirm | Start a live order and answer as the dealer: speak in pieces with pauses ("सर, ये आपको… सत्तावन रुपये… किलो"), say "रुकिए, भाई को देता हूँ" once, and leave one thing vague (e.g. the bill) so a follow-up is offered; on Result, open another dealer's offer and confirm; tell Claude what you heard |
| ~~Dealer consent wording (R38, legal)~~ (approved 4 Dec 2026; live on /dealer and /privacy) | The /dealer sign-up checkbox (what a dealer agrees to before AI calls) says the team may contact him and make recorded AI calls. Since R38 the contractor also sees the dealer's number after a call, which the dealer never agreed to (DPDP: a new use of his number needs his consent) | Approve a line such as "…and contractors whose orders I'm called about may see my number and call me." (hi: "…और जिन contractors के ऑर्डर के लिए मुझे कॉल आएगी, वे मेरा नंबर देखकर मुझे कॉल कर सकते हैं।"); Claude then updates /dealer and /privacy |
| ~~Decide: does abuse count as an opt-out?~~ | Decided 2 Dec 2026 (R37): abuse alone is a decline and the recording stays; a clear "don't call again" is still an opt-out | Done |
| Anytime: 30 minutes of a native Hindi speaker's time | A pass over every Hindi string ("match" vs "मैच", tone) | Claude exports the copy deck as a list to read through |

## 7. Working agreements (from the founders)

- Claude does everything it can itself and asks only for what only the founders can give. Passwords are typed into macOS dialogs, never into chat.
- Claude opens the pages itself, checks them at phone and desk sizes against the mockups, and fixes what it finds before reporting. It proceeds without asking permission for routine work.
- Still off-limits without an explicit go-ahead at that moment:
  - placing any live call;
  - turning on live calls or changing production live-call settings;
  - spending money;
  - buying a number;
  - anything legally binding.
- Every phase gets an independent review by agents. Every review so far found real bugs.

## 8. How to run it

- **Install and check:** `pnpm install`, then `pnpm typecheck`, `pnpm lint`, `pnpm test`.
- **App:** `pnpm dev`. **Convex:** `npx convex dev --once` after changes in `convex/`.
- **Seed demo data:** `npx convex run seed:reset` (touches only DEMO rows; add `--prod` for production).
- **End-to-end test:** `pnpm e2e` runs the whole sim order (onboarding → placed, with an undo) at 360 px in English
  and 1440 px in Hindi against the dev deployment. It needs `.env.local` and seeded demo dealers; CI doesn't run it.
- **Deploy:** `npx vercel@65.16.0 deploy --prod --yes --scope ganges1`. Details are in `docs/DEPLOYMENTS.md`.
