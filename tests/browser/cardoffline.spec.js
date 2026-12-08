import { expect, test } from "@playwright/test";
import { RED_TICK, ZONE, card, line, opened, sound } from "./cardhelpers.js";
import { settle } from "./helpers.js";

// what an offline line says with the device keeping no sound
const UNKEPT = "“Keep the map on this device” in Settings keeps the sounds you play.";

test("offline, a press of a sound not on the device says it plays once back online", async ({
  page,
  context,
}) => {
  await card(page, "UXB", { folds: { sounds: true } });
  await expect(sound(page, RED_TICK)).toBeVisible();
  await context.setOffline(true);
  await sound(page, RED_TICK).click();
  await expect(line(page)).toHaveText(
    `This sound isn't on this device yet. It plays once you're back online. ${UNKEPT}`,
  );
});

test("offline with the device keeping sounds, a press of one not on it says the game's download keeps them", async ({
  page,
  context,
}) => {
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
  await expect(line(page)).toHaveText(
    "This sound isn't on this device yet. It plays once you're back online. Downloading the game in Settings keeps all its sounds.",
  );
});

test("offline with its game's index in hand and none of its banks' files, a card's Sounds say once that they are not on this device, opened again too", async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("owm:settings", JSON.stringify({ sound: false, cacheMap: true }));
    localStorage.setItem("owm:folds", JSON.stringify({ sounds: true }));
  });
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await page.evaluate(async () => {
    await (await import(new URL("js/data/data.js", location.href).href)).loadSounds("AO");
  });
  await expect
    .poll(() =>
      page.evaluate(
        async () =>
          (await import(new URL("js/data/state.js", location.href).href)).state.games.length,
      ),
    )
    .toBe(2);
  // offline, so nothing stores it again, and the device's copies of the index taken away
  await context.setOffline(true);
  await page.evaluate(async () => {
    const url = new URL("sounds_ao.json", location.href).href;
    for (const name of await caches.keys()) await (await caches.open(name)).delete(url);
  });
  await opened(page, "UXB");
  await expect(line(page)).toHaveText(
    "These sounds aren't on this device yet. They play once you're back online. Downloading the game in Settings keeps all its sounds.",
  );
  await expect(page.locator(".sl-unfiled")).toHaveCount(0);
  await expect(sound(page, RED_TICK)).toBeVisible();
  await page.keyboard.press("Escape");
  await opened(page, "UXB");
  await expect(line(page)).toHaveText(/^These sounds aren't on this device yet\. They play once/);
  await expect(sound(page, RED_TICK)).toBeVisible();
});

test("back online, a card listed offline with none of its banks' files lists each of its sounds once", async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("owm:settings", JSON.stringify({ sound: false }));
    localStorage.setItem("owm:folds", JSON.stringify({ sounds: true }));
  });
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await page.evaluate(async () => {
    await (await import(new URL("js/data/data.js", location.href).href)).loadSounds("AO");
  });
  await context.setOffline(true);
  await opened(page, "UXB");
  await expect(line(page)).toHaveText(/^These sounds aren't on this device yet\. They play once/);
  await context.setOffline(false);
  await expect(line(page)).toHaveText("");
  await expect(page.locator(".tc-sounds .sl-sound")).toHaveCount(4);
});

test("back online, a card that could not list its sounds lists them", async ({ page, context }) => {
  await page.addInitScript(() =>
    localStorage.setItem("owm:folds", JSON.stringify({ sounds: true })),
  );
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await context.setOffline(true);
  await opened(page, "UXB");
  await expect(line(page)).toHaveText(
    `These sounds aren't on this device yet. They list once you're back online. ${UNKEPT}`,
  );
  await context.setOffline(false);
  await expect(sound(page, RED_TICK)).toBeVisible();
  await expect(line(page)).toBeEmpty();
});

test("back online, a press's offline line clears", async ({ page, context }) => {
  await card(page, "UXB", { folds: { sounds: true } });
  await expect(sound(page, RED_TICK)).toBeVisible();
  await context.setOffline(true);
  await sound(page, RED_TICK).click();
  await expect(line(page)).not.toBeEmpty();
  await context.setOffline(false);
  await expect(line(page)).toBeEmpty();
});
