import { expect, expectNoHorizontalScroll, test } from "./fixtures";

// The landing hero board (DESIGN §21.1; audit of 20 Nov 2026): when the loop reaches the result, the saving
// ("₹5,470 कम" and what it is measured against) is inside the board's frame, at 360 px (phone-en) and 1440 px
// (desk-hi). Still with reduced motion (the finished result at once) and live (after the ~20 s loop). The language
// comes from a `?lang=` link, as the founders send it. No backend: the board runs on server-side fixtures.
for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`landing hero: the saving stays inside the frame (${reducedMotion} motion)`, async ({ page, lang, errors }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto(`/?home&lang=${lang}`);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);

    // On phones the board sits under the hero text (R31) and only runs while on screen: scroll to it, as a visitor does.
    // The still frame is swapped for the live board after load (same size, same place), so scroll the page itself.
    await page.locator("figure").first().waitFor();
    await page.evaluate(() => document.querySelector("figure")?.scrollIntoView({ block: "center" }));
    const saving = page.getByTestId("hero-saving");
    await expect(saving).toBeVisible({ timeout: reducedMotion === "reduce" ? 30_000 : 60_000 });
    // The frame is aria-hidden (a picture of the flow), so the tally is found by its role attribute, not by role.
    await expect(saving.locator("[role=img]")).toHaveAttribute("aria-label", "₹5,470");

    const frame = await page.locator("figure > div[aria-hidden=true]").boundingBox();
    const box = await saving.boundingBox();
    expect(frame).not.toBeNull();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(frame!.y);
    expect(box!.y + box!.height).toBeLessThanOrEqual(frame!.y + frame!.height);
    expect(box!.x).toBeGreaterThanOrEqual(frame!.x);
    expect(box!.x + box!.width).toBeLessThanOrEqual(frame!.x + frame!.width);

    // The hero's main button opens the demo, not the app's sign-up.
    await expect(page.getByRole("link", { name: lang === "hi" ? "खुद बोलके देखिए" : "Try it with your voice" })).toHaveAttribute("href", "/try");
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });
}
