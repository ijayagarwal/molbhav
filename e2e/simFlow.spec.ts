import { expect, expectNoHorizontalScroll, expectOpaque, test, signInForTest, testEmail } from "./fixtures";

// The whole order in sim mode (Phase 6B done-when): onboarding → the example order → Confirm → choose dealers
// → the sweep board → Result → place → undo → place again → the confirm call → placed. DEMO dealers only; no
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
  await expect(page.locator("main").getByText("DEMO", { exact: true }).filter({ visible: true }).first()).toBeVisible();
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
  // R38: a real dealer's card has a one-tap call link; demo dealers are fictional, so their cards say so instead.
  await expect(notes.getByText(L("डेमो dealer · असली नंबर नहीं", "Demo dealer · no real number")).first()).toBeVisible();
  await expect(notes.locator('a[href^="tel:"]')).toHaveCount(0);
  if (process.env.E2E_SHOTS) await notes.screenshot({ path: `${process.env.E2E_SHOTS}/notes-${lang}.png` });

  // Place, then undo inside the window: no call is made and the order is back at Result.
  const confirmWinner = page.getByRole("button", { name: L("अग्रवाल स्टील्स को confirm कीजिए", "Confirm Agarwal Steels") }).last();
  await confirmWinner.click();
  await page.waitForURL(/\/placed$/);
  await page.getByRole("button", { name: L("रद्द करना है?", "Cancel?") }).click();
  await page.waitForURL(/\/result$/);
  await expect(main).toContainText("1,98,830");

  // Place again and let the window pass: the confirm call runs and the order is placed.
  await confirmWinner.click();
  await page.waitForURL(/\/placed$/);
  await expect(page.getByRole("heading", { name: L("ऑर्डर पक्का", "Order confirmed") })).toBeVisible({ timeout: 120_000 });
  await expect(main).toContainText(L("अग्रवाल स्टील्स", "Agarwal Steels"));
  await expect(page.getByRole("button", { name: L("पर्ची भेजिए", "Share the parchi") })).toBeVisible();
  await expectNoHorizontalScroll(page);

  expect(errors).toEqual([]);
});
