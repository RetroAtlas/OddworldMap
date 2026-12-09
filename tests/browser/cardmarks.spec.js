import { expect, test } from "@playwright/test";
import { card, sound } from "./cardhelpers.js";

// A sound's notes as the marks after its button on a card's list, over the Free-Fire Zone's hint
// fly, and the tooltip a mark says its note in.

const CIRCLING = "AO HintFly circling E1SNDFX";
const NOTE = "heard on the map";

const row = (page) => page.locator(".sl-sound", { has: sound(page, CIRCLING) });
const mark = (page) => row(page).locator(".sl-mark");
const note = (page) => row(page).locator(".sl-note");
const tip = (page) => page.locator("#anchorTip");

// the hint fly's card with its Sounds listed, the circling hum's mark in
async function listed(page) {
  await card(page, "HintFly", { folds: { sounds: true } });
  await expect(mark(page)).toHaveText("map");
}

// whether the tooltip is what stands at its own middle, asked with it taking the pointer it never takes
const onTop = (page) =>
  tip(page).evaluate((el) => {
    el.style.pointerEvents = "auto";
    const { x, y, width, height } = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  });

test("a note's mark says its note over the card while the pointer rests on it", async ({
  page,
}) => {
  await listed(page);
  await mark(page).hover();
  await expect(tip(page)).toHaveText(NOTE);
  expect(await onTop(page)).toBe(true);
});

test("a sound's notes describe its button to a screen reader while its marks stand for them", async ({
  page,
}) => {
  await listed(page);
  await expect(note(page)).toBeHidden();
  await expect(sound(page, CIRCLING)).toHaveAccessibleDescription(NOTE);
});

test("a sound's notes stand in words beside it while the keyboard is on its button", async ({
  page,
}) => {
  await listed(page);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(sound(page, CIRCLING)).toBeFocused();
  await expect(note(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(note(page)).toBeHidden();
});

test("a mark's tooltip goes with its card as Escape closes it", async ({ page }) => {
  await listed(page);
  await mark(page).hover();
  await expect(tip(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tip(page)).toBeHidden();
});

test.describe("on a touch screen", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a tapped mark says its note and presses nothing", async ({ page }) => {
    await listed(page);
    await page.evaluate(() => {
      const landed = (e) => (window.__tapped = e.target.closest(".sl-play") ? "button" : "mark");
      document.addEventListener("click", landed, { once: true });
    });
    await mark(page).tap();
    await expect(tip(page)).toHaveText(NOTE);
    await expect.poll(() => page.evaluate(() => window.__tapped)).toBe("mark");
    await expect(sound(page, CIRCLING)).toHaveAttribute("aria-pressed", "false");
  });
});
