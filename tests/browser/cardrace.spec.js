import { expect, test } from "@playwright/test";
import { settle } from "./helpers.js";

// The other game's dataset landing at the moment each test holds it to, a card's or a library's
// Sounds offline.

const ZONE = { game: "AO", level: "E1", path: 1 };
const RED_TICK = "AO UXB red E1SNDFX";
const UNKEPT = "“Keep the map on this device” in Settings keeps the sounds you play.";
const KEPT =
  "This sound isn't on this device yet. It plays once you're back online. Downloading the game in Settings keeps all its sounds.";

const sound = (page, key) => page.locator(`[data-sound="${key}"]`);
const line = (page) => page.locator(".sl-why");

async function opened(page, type) {
  await page.evaluate((type) => {
    window.dispatchEvent(new CustomEvent("typecard-open", { detail: { type } }));
  }, type);
  await expect(page.locator("#typeCardOverlay")).toHaveClass(/open/);
}

// the first request a glob matches, held until let go and then failed as offline, the rest let through
async function holdFirst(context, glob) {
  let release;
  const held = new Promise((r) => (release = r));
  let first = true;
  await context.route(glob, async (route) => {
    if (!first) return route.fallback();
    first = false;
    await held;
    await route.abort("internetdisconnected");
  });
  return () => release();
}

// the sounds' catalogue in, so a card opened offline has its Sounds to list
const catalogued = (page) =>
  expect
    .poll(() =>
      page.evaluate(async () =>
        (await import(new URL("js/model/soundcards.js", location.href).href)).soundCardsIn(),
      ),
    )
    .toBe(true);

// the page's next games-changed, listened for before the test lets the other game's dataset go
async function changed(page) {
  await page.evaluate(() => {
    window.__changed = new Promise((r) =>
      window.addEventListener("games-changed", () => r(), { once: true }),
    );
  });
  return () => page.evaluate(() => window.__changed);
}

test("offline, a press's line stands as the other game's dataset settles", async ({
  page,
  context,
}) => {
  const other = await holdFirst(context, "**/map_data_ae.json");
  await page.addInitScript(() => {
    localStorage.setItem("owm:settings", JSON.stringify({ sound: false, cacheMap: true }));
    localStorage.setItem("owm:folds", JSON.stringify({ sounds: true }));
  });
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await opened(page, "UXB");
  await expect(sound(page, RED_TICK)).toBeVisible();
  await context.setOffline(true);
  await sound(page, RED_TICK).click();
  await expect(line(page)).toHaveText(KEPT);
  const rebuilt = await changed(page);
  other();
  await rebuilt();
  await expect(line(page)).toHaveText(KEPT);
});

test("back online, a card that waited offline as the other game's dataset settled lists its sounds", async ({
  page,
  context,
}) => {
  const other = await holdFirst(context, "**/map_data_ae.json");
  await page.addInitScript(() =>
    localStorage.setItem("owm:folds", JSON.stringify({ sounds: true })),
  );
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await catalogued(page);
  await context.setOffline(true);
  await opened(page, "UXB");
  await expect(line(page)).toHaveText(
    `These sounds aren't on this device yet. They list once you're back online. ${UNKEPT}`,
  );
  // the rebuild's own asking of the index still out as the connection comes back
  const index = await holdFirst(context, "**/sounds_ao.json");
  const rebuilt = await changed(page);
  other();
  await rebuilt();
  await context.setOffline(false);
  index();
  await expect(sound(page, RED_TICK)).toBeVisible();
  await expect(line(page)).toBeEmpty();
});

test("offline, a press's line in the library stands as the other game's dataset settles", async ({
  page,
  context,
}) => {
  const other = await holdFirst(context, "**/map_data_ae.json");
  await page.addInitScript(() =>
    localStorage.setItem("owm:settings", JSON.stringify({ sound: false, cacheMap: true })),
  );
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent("soundlibrary-open", { detail: { game: "AO", maker: "UXB" } }),
    ),
  );
  await expect(page.locator("#soundLibraryOverlay")).toHaveClass(/open/);
  await expect(sound(page, RED_TICK)).toBeVisible();
  await context.setOffline(true);
  await sound(page, RED_TICK).click();
  const why = page.locator('.lib-maker[data-maker="UXB"] .sl-why');
  await expect(why).toHaveText(KEPT);
  const rebuilt = await changed(page);
  other();
  await rebuilt();
  await expect(why).toHaveText(KEPT);
});
