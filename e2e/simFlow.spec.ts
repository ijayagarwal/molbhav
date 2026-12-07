import { expect, expectNoHorizontalScroll, expectOpaque, test, signInForTest, testEmail } from "./fixtures";

// The whole order in sim mode (Phase 6B done-when): onboarding → the example order → Confirm → choose dealers
// → the sweep board → Result → every offer → place (the confirm call starts at once, R50) → placed. DEMO dealers only; no
// call is ever dialled. The numbers are the TEAM_TEST ones the pricing golden tests also pin.
test("a new contractor gets the cheapest comparable offer and places it", async ({ page, lang, errors }) => {
  const L = <T,>(hi: T, en: T): T => (lang === "hi" ? hi : en);

  // Onboarding: language, name + consent, site.
  await signInForTest(page, testEmail("approved"));
  await page.goto("/app");
  await page.getByRole("radio", { name: lang === "hi" ? "हिंदी" : "English" }).click();
  await page.locator("#ob-name").fill(L("रमेश यादव", "Ramesh Yadav"));
  await page.locator("#ob-phone").fill("98290 12345");
  await page.locator("#ob-address").fill(L("प्लॉट 12, सेक्टर 5, मानसरोवर, जयपुर", "Plot 12, Sector 5, Mansarovar, Jaipur"));
  await page.locator("input[type=checkbox]").check();
  await page.getByRole("button", { name: L("आगे", "Next"), exact: true }).click();
  await page.getByRole("button", { name: L("मानसरोवर", "Mansarovar") }).click();
  await page.getByRole("button", { name: L("शुरू कीजिए", "Let's start") }).click();
  await expectNoHorizontalScroll(page);

  // Home → the example order as a draft → Confirm.
  await page.getByRole("button", { name: L("इसी से शुरू कीजिए", "Start with this") }).click({ timeout: 20_000 });
  await page.waitForURL(/\/confirm$/);
  await expectNoHorizontalScroll(page);
  await page.getByRole("button", { name: L("हाँ, मोलभाव शुरू कीजिए", "Yes, start bargaining") }).last().click();

  // Choose dealers → start the sweep.
  await page.waitForURL(/\/dealers$/);
  await expectNoHorizontalScroll(page);
  await page.getByRole("button", { name: L("कॉल शुरू कीजिए", "Start calling") }).last().click();
  await page.waitForURL(/\/sweep$/);
  // R54: simulated orders are labelled "नमूना" / "SAMPLE" (no "demo" anywhere a visitor reads).
  await expect(page.locator("main").getByText(L("नमूना", "SAMPLE"), { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expectNoHorizontalScroll(page);

  // The first landed price shows on the board, and a person can actually see it (not just in the DOM).
  const firstPrice = page.locator("main").getByText(/₹\d{1,2},\d{2},\d{3}/).filter({ visible: true }).first();
  await firstPrice.waitFor({ timeout: 90_000 });
  await expectOpaque(firstPrice);

  // The board runs the sweep, the haggle and the match on its own, then hands over to Result.
  await page.waitForURL(/\/result$/, { timeout: 180_000 });
  const main = page.locator("main");
  await expect(main).toContainText("1,98,830");
  await expect(page.getByRole("img", { name: "₹5,470" })).toBeVisible(); // the rolling tally speaks its final value
  await expect(main).toContainText("2,04,300");
  await expectNoHorizontalScroll(page);
  // R39: why this offer, under the winner, in code-built lines.
  const decision = page.getByRole("region", { name: L("फ़ैसला क्यों", "Why this offer") });
  await expect(decision).toContainText(L("पक्के रेटों में सब मिलाके सबसे कम", "confirmed quotes"));
  await expect(decision).toContainText(L(/पक्की हुईं|पक्का करेंगे/, /settled on the call|confirm call will settle/));
  if (process.env.E2E_SHOTS) await decision.screenshot({ path: `${process.env.E2E_SHOTS}/decision-${lang}.png` });

  // R34: every call has a note: Gupta's unanswered call says so; a quote call's note is written in code in sim.
  const notes = page.getByRole("region", { name: L("हर कॉल का हाल", "What happened on each call") });
  await expect(notes).toContainText(L("फ़ोन नहीं उठाया", "Didn't pick up"));
  await expect(notes).toContainText(L("मोलभाव किया", "We bargained by citing a real lower quote"));
  // R38: a real dealer's card has a one-tap call link; sample dealers are fictional, so their cards say so instead.
  await expect(notes.getByText(L("नमूना dealer · असली नंबर नहीं", "Sample dealer · no real number")).first()).toBeVisible();
  await expect(notes.locator('a[href^="tel:"]')).toHaveCount(0);
  if (process.env.E2E_SHOTS) await notes.screenshot({ path: `${process.env.E2E_SHOTS}/notes-${lang}.png` });

  // R50: every dealer's offer is a row, the ones that can't win too; a row opens that dealer's whole offer.
  const offers = page.getByRole("region", { name: L("सभी dealers के रेट", "Every dealer's offer") });
  await expect(offers).toContainText(L("जाँच बाकी", "Needs a check"));
  await offers.getByRole("button", { name: new RegExp(L("राठौड़", "Rathore")) }).click();
  const detail = page.getByRole("region", { name: L("राठौड़ बिल्डिंग मटेरियल: पूरा रेट", "Rathore Building Material: the whole offer") });
  await expect(detail).toBeVisible();
  await expect(detail).toContainText(L("अभी ये पक्का नहीं:", "Not settled yet:"));
  await expectNoHorizontalScroll(page);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/offer-detail-${lang}.png` });
  await detail.getByRole("button", { name: L("बंद कीजिए", "Close") }).click();
  await expect(detail).toHaveCount(0);

  // Confirm: the call to the dealer starts at once (no undo window) and the order is placed.
  const confirmWinner = page.getByRole("button", { name: L("अग्रवाल स्टील्स को confirm कीजिए", "Confirm Agarwal Steels") }).last();
  await confirmWinner.click();
  await page.waitForURL(/\/placed$/);
  await expect(page.getByRole("heading", { name: L("ऑर्डर पक्का", "Order confirmed") })).toBeVisible({ timeout: 120_000 });
  await expect(main).toContainText(L("अग्रवाल स्टील्स", "Agarwal Steels"));
  await expect(page.getByRole("button", { name: L("पर्ची भेजिए", "Share the parchi") })).toBeVisible();
  // "आगे क्या": delivery and payment, and the parchi with every item.
  const next = page.getByRole("region", { name: L("आगे क्या", "What's next") });
  await expect(next).toContainText(L("भुगतान", "Payment"));
  await expect(main).toContainText("TMT 12mm Fe500D");
  await expectNoHorizontalScroll(page);

  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/placed-top-${lang}.png` });

  // R43: once placed, every call stays one tap away: the dealer the order went to first, with his confirm call,
  // then everyone else; the link under the hero jumps there, and each call opens its whole conversation.
  const calls = page.getByRole("region", { name: L("रिकॉर्डिंग और बातचीत", "Recordings and conversations") });
  await page.getByRole("link", { name: L("रिकॉर्डिंग और बातचीत सुनिए", "Hear the recordings and conversations") }).click();
  await expect(calls).toBeInViewport();
  const chosen = calls.getByRole("listitem").first();
  await expect(chosen).toContainText(L("अग्रवाल स्टील्स", "Agarwal Steels"));
  await expect(chosen).toContainText(L("ऑर्डर इन्हें दिया", "Ordered from them"));
  await expect(chosen).toContainText(L("पक्का करने की कॉल", "Confirm call"));
  await expect(calls).toContainText(L("फ़ोन नहीं उठाया", "Didn't pick up"));
  await expect(calls).toContainText(L("नमूना कॉल की रिकॉर्डिंग नहीं होती", "Sample calls have no recording"));
  // R55: a dealer's calls are folded; open them, then one call's whole conversation.
  const group = chosen.locator("details").first();
  await group.locator("summary").first().click();
  await expect(group).toHaveAttribute("open", "");
  const talk = group.locator("details").first();
  await talk.locator("summary").click();
  await expect(talk).toHaveAttribute("open", "");
  await expectNoHorizontalScroll(page);
  // The jump lands the heading below the phone's sticky top bar, not under it.
  const heading = calls.getByRole("heading", { name: L("रिकॉर्डिंग और बातचीत", "Recordings and conversations") });
  await expect
    .poll(
      () =>
        heading.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + 8, r.top + r.height / 2);
          return hit !== null && (hit === el || el.contains(hit));
        }),
      { message: "the heading is drawn on top, not covered by the sticky top bar", timeout: 5_000 },
    )
    .toBe(true);
  // The desk scrolls inside its column, so these are viewport shots (a full-page shot would show one slice).
  if (process.env.E2E_SHOTS) {
    await heading.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${process.env.E2E_SHOTS}/placed-calls-${lang}.png` });
    await calls.getByRole("listitem").filter({ hasText: L("गुप्ता हार्डवेयर", "Gupta Hardware") }).first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${process.env.E2E_SHOTS}/placed-calls-more-${lang}.png` });
  }

  expect(errors).toEqual([]);
});
