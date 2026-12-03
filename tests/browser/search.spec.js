import { test, expect } from "@playwright/test";
import { trackErrors, settle } from "./helpers.js";

// Rupture Farms' fifteenth path at a spot inside its window on both axes, so its view hash reproduces
const TRIP_HASH = "#AO/R1/15/9781/786/1.00";

test("search moves the view to what it finds", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto(`/${TRIP_HASH}`);
  await settle(page, { game: "AO", level: "R1", path: 15 });
  const before = await page.evaluate(async () => {
    const st = await import(new URL("js/data/state.js", location.href).href);
    return { hash: location.hash, cam: { ...st.state.cam } };
  });
  await page.fill("#searchInput", "lcdstatusboard");
  await page.waitForSelector("#searchResults .hit"); // results render on a debounce
  await page.press("#searchInput", "Enter");
  await page.waitForFunction((h) => location.hash !== h, before.hash);
  const after = await page.evaluate(async () => {
    const st = await import(new URL("js/data/state.js", location.href).href);
    return { ...st.state.cam };
  });
  expect(after).not.toEqual(before.cam);
  expect(errors).toEqual([]);
});

test("the box's clear button shows for as long as it holds text, and the keyboard reaches it", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto(`/${TRIP_HASH}`);
  await settle(page, { game: "AO", level: "R1", path: 15 });
  const box = page.locator("#searchInput");
  const clear = page.locator("#searchClear");
  await expect(clear).toBeHidden();
  await box.fill("mudokon");
  await expect(clear).toBeVisible();
  await page.waitForSelector("#searchResults .hit"); // results render on a debounce
  await box.blur();
  await expect(box).not.toBeFocused();
  await expect(clear).toBeVisible();
  await expect(clear).toHaveAccessibleName("Clear the search");
  // Tab reaches it from the box, and Enter empties the box and gives it the focus
  await box.focus();
  await page.keyboard.press("Tab");
  await expect(clear).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(box).toHaveValue("");
  await expect(box).toBeFocused();
  await expect(clear).toBeHidden();
  await expect(page.locator("#searchResults .hit")).toHaveCount(0);
  // a scope chosen goes with the text, as it does under Escape
  await box.fill("mudokon");
  await page.locator("#scopeBar button").nth(2).click();
  await clear.click();
  await box.fill("mudokon");
  await expect(page.locator("#scopeBar button.on")).toHaveText("All");
  // deleting the text by hand hides it too
  await box.fill("");
  await expect(clear).toBeHidden();
  await box.fill("mudokon");
  await box.press("Escape");
  await expect(clear).toBeHidden();
  await expect(box).not.toBeFocused();
  expect(errors).toEqual([]);
});

test("a scope button keeps the focus through the path change that rebuilds it", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto(`/${TRIP_HASH}`);
  await settle(page, { game: "AO", level: "R1", path: 15 });
  const game = page.locator("#scopeBar button").nth(1);
  await game.focus();
  await page.keyboard.press("]");
  await page.waitForFunction(() => location.hash.startsWith("#AO/R1/16"));
  await expect(page.locator("#scopeBar button").nth(1)).toBeFocused();
  await expect(page.locator("#scopeBar button").nth(3)).toHaveText("P16");
  expect(errors).toEqual([]);
});

test("a place found by search opens its path whole", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto(`/${TRIP_HASH}`);
  await settle(page, { game: "AO", level: "R1", path: 15 });
  await page.fill("#searchInput", "R1 P16");
  const place = page.locator("#searchResults .hit", {
    has: page.locator(".loc", { hasText: /^AO · R1 P16$/ }),
  });
  await place.first().click();
  await settle(page, { game: "AO", level: "R1", path: 16 });
  const zoom = await page.evaluate(async () => {
    const st = await import(new URL("js/data/state.js", location.href).href);
    return st.state.cam.z;
  });
  // ten screens in a row and the fit's margin, in a box 1030 wide
  expect(zoom).toBe(1030 / 3880);
  expect(errors).toEqual([]);
});

test("a camera name half typed labels a screen it finds with the name, what is typed marked", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto(`/${TRIP_HASH}`);
  await settle(page, { game: "AO", level: "R1", path: 15 });
  await page.fill("#searchInput", "r1p15c0");
  const place = page.locator("#searchResults .hit").first();
  await expect(place.locator(".loc")).toHaveText("AO · R1P15C01");
  await expect(place.locator("mark")).toHaveText("R1P15C0");
  expect(errors).toEqual([]);
});
