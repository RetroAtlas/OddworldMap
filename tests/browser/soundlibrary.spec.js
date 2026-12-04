import { expect, test } from "@playwright/test";
import { POLL, settle } from "./helpers.js";
import { voiced } from "./cardhelpers.js";

// the Free-Fire Zone, where Abe picks things up as the Stock Yards' bank voices it
const ZONE = { game: "AO", level: "E1", path: 1 };
const PICKS_UP = "AO AbeStart picks-up E1SNDFX";

// a body of silence that keeps a voice sounding for some seconds, its last block ending the voice
const BLOCKS = 1969;
const LONG = Buffer.alloc(16 * BLOCKS);
LONG[16 * (BLOCKS - 1) + 1] = 1;

const preview = (page) =>
  page.evaluate(
    () => window.__audio.voiceCounts().preview ?? { started: 0, cut: 0, ended: 0, sounding: 0 },
  );

// a visit with Sound effects on the map off, every body one that sounds a while, and the library
// opened from Settings by its link
async function library(page, { hash = "/#AO/E1/1", at = ZONE } = {}) {
  await page.addInitScript(() =>
    localStorage.setItem("owm:settings", JSON.stringify({ sound: false })),
  );
  await page.route("**/sounds/ao/*.vb", (route) => route.fulfill({ body: LONG }));
  await page.goto(hash);
  await settle(page, at);
  await page.evaluate(async () => {
    window.__audio = await import(new URL("js/ui/audio.js", location.href).href);
  });
  await page.locator("#settingsBtn").click();
  await expect(page.locator("#settingsOverlay")).toHaveClass(/open/);
  await page.locator("#sLibrary").click();
  await expect(page.locator("#soundLibraryOverlay")).toHaveClass(/open/);
}

// the same visit with a type's card open where the page stands, its Sounds open, opened from what
// holds the keyboard
async function fromCard(page, type, { hash = "/#AO/E1/1", at = ZONE, from = null } = {}) {
  await page.addInitScript(() => {
    localStorage.setItem("owm:settings", JSON.stringify({ sound: false }));
    localStorage.setItem("owm:folds", JSON.stringify({ sounds: true }));
  });
  await page.route("**/sounds/ao/*.vb", (route) => route.fulfill({ body: LONG }));
  await page.goto(hash);
  await settle(page, at);
  if (from) await page.locator(from).focus();
  await page.evaluate(async (type) => {
    window.__audio = await import(new URL("js/ui/audio.js", location.href).href);
    window.dispatchEvent(new CustomEvent("typecard-open", { detail: { type } }));
  }, type);
  await expect(page.locator("#typeCardOverlay")).toHaveClass(/open/);
}

test("the library opens in Settings' place, its makers Abe first and open and the rest closed", async ({
  page,
}) => {
  await library(page);
  await expect(page.locator("#settingsOverlay")).not.toHaveClass(/open/);
  await expect(page.locator("#soundLibraryTitle")).toHaveText("Sounds of Abe's Oddysee");
  const folds = page.locator(".lib-maker");
  await expect(folds.first().locator("summary")).toHaveText(/^Abe · \d+, \d+ on the way$/);
  await expect(folds.first()).toHaveJSProperty("open", true);
  await expect(folds.nth(1)).toHaveJSProperty("open", false);
  await expect(page.locator(".lib-head").first()).toHaveText("Mudokons");
  await expect(page.locator(".lib-head").last()).toHaveText("Not placed on the map");
});

test("a press in the library plays on the preview bus with the setting off", async ({ page }) => {
  await library(page);
  await page.locator(`[data-sound="${PICKS_UP}"]`).click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await expect(page.locator(`[data-sound="${PICKS_UP}"]`)).toHaveAttribute("aria-pressed", "true");
});

test("closing the library cuts its sound", async ({ page }) => {
  await library(page);
  await page.locator(`[data-sound="${PICKS_UP}"]`).click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await page.keyboard.press("Escape");
  await expect(page.locator("#soundLibraryOverlay")).not.toHaveClass(/open/);
  expect(await preview(page)).toMatchObject({ cut: 1, sounding: 0 });
});

test("back after Settings' link closes the library alone, the view unmoved, no entry of Settings' left behind, and puts the keyboard on the gear", async ({
  page,
}) => {
  await library(page);
  const at = page.url();
  await page.goBack();
  await expect(page.locator("#soundLibraryOverlay")).not.toHaveClass(/open/);
  await expect(page.locator("#settingsOverlay")).not.toHaveClass(/open/);
  expect(page.url()).toBe(at);
  expect(await page.evaluate(() => history.state?.dialog ?? null)).toBeNull();
  await expect(page.locator("#settingsBtn")).toBeFocused();
});

test("Settings gives way to the library at once, the two never shown together", async ({
  page,
}) => {
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await page.locator("#settingsBtn").click();
  await expect(page.locator("#settingsOverlay")).toHaveCSS("opacity", "1");
  const settings = await page.evaluate(() => {
    document.getElementById("sLibrary").click();
    const { opacity, visibility } = getComputedStyle(document.getElementById("settingsOverlay"));
    return { opacity, visibility };
  });
  expect(settings).toEqual({ opacity: "0", visibility: "hidden" });
});

test("back online, every list of the library that could not list lists its sounds", async ({
  page,
  context,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("owm:settings", JSON.stringify({ sound: false })),
  );
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await expect
    .poll(() =>
      page.evaluate(async () =>
        (await import(new URL("js/model/soundcards.js", location.href).href)).soundCardsIn(),
      ),
    )
    .toBe(true);
  await context.setOffline(true);
  await page.locator("#settingsBtn").click();
  await page.locator("#sLibrary").click();
  await page.locator('.lib-maker[data-maker="Mine"] > summary').click();
  const away = page.locator(".lib-maker .sl-why", { hasText: "They list once you're back online" });
  await expect(away).toHaveCount(2);
  await context.setOffline(false);
  await expect(page.locator(`[data-sound="${PICKS_UP}"]`)).toBeVisible();
  await expect(page.locator('.lib-maker[data-maker="Mine"] [data-sound]').first()).toBeVisible();
  await expect(away).toHaveCount(0);
});

test("closing a fold of the library cuts its sound", async ({ page }) => {
  await library(page);
  await page.locator(`[data-sound="${PICKS_UP}"]`).click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await page.locator('.lib-maker[data-maker="AbeStart"] > summary').click();
  await expect.poll(async () => (await preview(page)).cut, POLL).toBe(1);
});

test("closing a fold of the library that plays nothing leaves another's sound playing", async ({
  page,
}) => {
  await library(page);
  await page.locator('.lib-maker[data-maker="Mine"] > summary').click();
  await page.locator(`[data-sound="${PICKS_UP}"]`).click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await page.locator('.lib-maker[data-maker="Mine"] > summary').click();
  await expect(page.locator('.lib-maker[data-maker="Mine"]')).toHaveJSProperty("open", false);
  expect(await preview(page)).toMatchObject({ cut: 0, sounding: 1 });
});

test("a library whose catalogue did not load says to open the list again", async ({ page }) => {
  await page.route("**/soundcards.json", (route) => route.fulfill({ status: 500 }));
  await library(page);
  await expect(page.locator("#soundLibraryBody")).toHaveText(
    "These sounds did not load. Open the list again to try again.",
  );
});

test("a fold of the library whose index did not load says to open the list again", async ({
  page,
}) => {
  await page.route("**/sounds_ao.json", (route) => route.fulfill({ status: 500 }));
  await library(page);
  await expect(page.locator('.lib-maker[data-maker="AbeStart"] .sl-why')).toHaveText(
    "These sounds did not load. Open the list again to try again.",
  );
});

test("on a release the library says none plays, and asks for no sound", async ({ page }) => {
  const asked = [];
  page.on("request", (r) => /\/sounds[_/]/.test(r.url()) && asked.push(r.url()));
  await library(page, {
    hash: "/#AO/R1/15/9781/786/1.00/jp",
    at: { game: "AO", level: "R1", path: 15 },
  });
  await expect(page.locator("#soundLibraryBody")).toHaveText(
    "Sounds play on the release the map is built on.",
  );
  await expect(page.locator("#soundLibraryFilter")).toBeHidden();
  expect(asked).toEqual([]);
});

test("a rebuild for a game landing keeps the library's folds as they stood", async ({ page }) => {
  await library(page);
  await page.locator('.lib-maker[data-maker="Mine"] > summary').click();
  await page.locator('.lib-maker[data-maker="AbeStart"] > summary').click();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("games-changed")));
  await expect(page.locator('.lib-maker[data-maker="Mine"]')).toHaveJSProperty("open", true);
  await expect(page.locator('.lib-maker[data-maker="AbeStart"]')).toHaveJSProperty("open", false);
});

test("a rebuild for a game landing keeps the keyboard on the library's sound it was on", async ({
  page,
}) => {
  await library(page);
  await page.locator(`[data-sound="${PICKS_UP}"]`).focus();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("games-changed")));
  await expect(page.locator(`[data-sound="${PICKS_UP}"]`)).toBeFocused();
});

test("a card's link opens the library in the card's place at the card's maker, Abe's fold open beside it", async ({
  page,
}) => {
  await fromCard(page, "UXB");
  await page.locator(".tc-library").click();
  await expect(page.locator("#soundLibraryOverlay")).toHaveClass(/open/);
  await expect(page.locator("#typeCardOverlay")).not.toHaveClass(/open/);
  await expect(page.locator('.lib-maker[data-maker="UXB"]')).toHaveJSProperty("open", true);
  await expect(page.locator('.lib-maker[data-maker="AbeStart"]')).toHaveJSProperty("open", true);
});

test("a card's link opens the library voicing the card's maker as the record the card was opened from", async ({
  page,
}) => {
  await voiced(page);
  await page.addInitScript(() => {
    localStorage.setItem("owm:settings", JSON.stringify({ sound: false }));
    localStorage.setItem("owm:folds", JSON.stringify({ sounds: true }));
  });
  await page.goto("/#AO/E1/1/5464/174/1.00");
  await settle(page, ZONE);
  await page.keyboard.press("l");
  await page.locator('#camPanel .rowtool[aria-label="About HintFly"]').first().click();
  await page.locator(".tc-library").click();
  await expect(page.locator("#soundLibraryOverlay")).toHaveClass(/open/);
  // the Free-Fire Zone's two hint flies show messages 5 and 13
  await expect(
    page.locator('.lib-maker[data-maker="HintFly"] [data-sound^="AO HintFly circling E1SNDFX "]'),
  ).toHaveAttribute("data-sound", /E1SNDFX (5|13)$/);
});

test("a card's link lands the library at the card's kind, in view once the lists above it fill", async ({
  page,
}) => {
  await fromCard(page, "Door");
  // with no scroll anchoring, which not every browser has, a list filling above pushes the fold away
  await page.addStyleTag({ content: "#soundLibraryBody { overflow-anchor: none; }" });
  await page.locator(".tc-library").click();
  await expect(page.locator('.lib-maker[data-maker="AbeStart"] .sl-sound').first()).toBeVisible();
  await expect(page.locator('.lib-maker[data-maker="Door"] .sl-sound').first()).toBeInViewport();
  await expect(page.locator('.lib-maker[data-maker="Door"] > summary')).toBeInViewport();
});

test("a library a card's link opened stays where the visitor scrolls it as more lists fill", async ({
  page,
}) => {
  await fromCard(page, "Door");
  await page.locator(".tc-library").click();
  await expect(page.locator('.lib-maker[data-maker="AbeStart"] .sl-sound').first()).toBeVisible();
  const body = page.locator("#soundLibraryBody");
  // the library opens scrolled to the card's kind, so the wheel's move is told from where it found the list
  await body.evaluate((b) => {
    window.__found = new Promise((at) =>
      b.addEventListener("wheel", () => at(b.scrollTop), { once: true }),
    );
  });
  await body.hover();
  await page.mouse.wheel(0, 400);
  const top = (await page.evaluate(() => window.__found)) + 400;
  await expect.poll(() => body.evaluate((b) => b.scrollTop), POLL).toBe(top);
  await page.locator('.lib-maker[data-maker="Mine"] > summary').evaluate((s) => s.click());
  await expect(page.locator('.lib-maker[data-maker="Mine"] .sl-sound').first()).toBeAttached();
  expect(await body.evaluate((b) => b.scrollTop)).toBe(top);
});

test("a library opened again at a card's kind lands there though the last was scrolled", async ({
  page,
}) => {
  await fromCard(page, "Door");
  await page.locator(".tc-library").click();
  await expect(page.locator('.lib-maker[data-maker="AbeStart"] .sl-sound').first()).toBeVisible();
  await page.locator("#soundLibraryBody").hover();
  await page.mouse.wheel(0, 400);
  await page.keyboard.press("Escape");
  await expect(page.locator("#soundLibraryOverlay")).not.toHaveClass(/open/);
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent("typecard-open", { detail: { type: "Door" } })),
  );
  await page.locator(".tc-library").click();
  await expect(page.locator('.lib-maker[data-maker="AbeStart"] .sl-sound').first()).toBeVisible();
  await expect(page.locator('.lib-maker[data-maker="Door"] > summary')).toBeInViewport();
});

test("back after a card's link closes the library alone, the view unmoved", async ({ page }) => {
  await fromCard(page, "UXB");
  const at = page.url();
  await page.locator(".tc-library").click();
  await expect(page.locator("#soundLibraryOverlay")).toHaveClass(/open/);
  await page.goBack();
  await expect(page.locator("#soundLibraryOverlay")).not.toHaveClass(/open/);
  await expect(page.locator("#typeCardOverlay")).not.toHaveClass(/open/);
  expect(page.url()).toBe(at);
});

test("following a card's link cuts the card's sound", async ({ page }) => {
  await fromCard(page, "UXB");
  await page.locator('[data-sound="AO UXB red E1SNDFX"]').click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await page.locator(".tc-library").click();
  await expect.poll(async () => (await preview(page)).cut, POLL).toBe(1);
});

test("closing a library opened from a card's link puts the keyboard back where the card's close would", async ({
  page,
}) => {
  await fromCard(page, "UXB", { from: "#settingsBtn" });
  await page.locator(".tc-library").click();
  await expect(page.locator("#soundLibraryOverlay")).toHaveClass(/open/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#settingsBtn")).toBeFocused();
});

test("on a release a card's Sounds offer no link to the library", async ({ page }) => {
  await fromCard(page, "UXB", {
    hash: "/#AO/R1/15/9781/786/1.00/jp",
    at: { game: "AO", level: "R1", path: 15 },
  });
  await expect(page.locator(".tc-sounds > summary")).toHaveText("Sounds · none on Japan");
  await expect(page.locator(".tc-library")).toBeHidden();
});

const fold = (page, maker) => page.locator(`.lib-maker[data-maker="${maker}"]`);

test("the library opens with the keyboard in its filter", async ({ page }) => {
  await library(page);
  await expect(page.locator("#soundLibraryFilter")).toBeFocused();
});

test("a filter hides the makers it keeps none of, and in a maker it keeps some of the sounds it does not", async ({
  page,
}) => {
  await library(page);
  await page.locator("#soundLibraryFilter").fill("picks");
  await expect(fold(page, "AbeStart").locator("summary")).toHaveText(/^Abe · 1 of \d+$/);
  await expect(fold(page, "AbeStart").locator(".sl-sound:not([hidden])")).toHaveCount(1);
  await expect(fold(page, "Mine")).toBeHidden();
  await expect(page.locator(".lib-head:not([hidden])")).toHaveCount(0);
});

test("a filter opens a fold it keeps a sound of, its other sounds hidden as its list fills", async ({
  page,
}) => {
  await library(page);
  await page.locator("#soundLibraryFilter").fill("ticks down");
  await expect(fold(page, "TimedMine")).toHaveJSProperty("open", true);
  await expect(
    fold(page, "TimedMine").locator(".sl-sound:not([hidden]) [data-sound]"),
  ).toBeVisible();
  await expect(fold(page, "TimedMine").locator(".sl-sound:not([hidden])")).toHaveCount(1);
});

test("a filter that hides a sound cuts it", async ({ page }) => {
  await library(page);
  await page.locator(`[data-sound="${PICKS_UP}"]`).click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await page.locator("#soundLibraryFilter").fill("zzz");
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(0);
});

test("a filter that keeps no sound says so", async ({ page }) => {
  await library(page);
  await page.locator("#soundLibraryFilter").fill("nothing of the kind");
  await expect(page.locator("#soundLibraryNone")).toHaveText("No sound by that name.");
  await expect(page.locator(".lib-maker:not([hidden])")).toHaveCount(0);
});

test("Escape in a filled filter clears it and closes nothing", async ({ page }) => {
  await library(page);
  await page.locator("#soundLibraryFilter").fill("picks");
  await page.keyboard.press("Escape");
  await expect(page.locator("#soundLibraryFilter")).toHaveValue("");
  await expect(page.locator("#soundLibraryOverlay")).toHaveClass(/open/);
});

test("Escape clearing the filter puts the folds back as they stood", async ({ page }) => {
  await library(page);
  await page.locator("#soundLibraryFilter").fill("ticks down");
  await expect(fold(page, "TimedMine")).toHaveJSProperty("open", true);
  await page.keyboard.press("Escape");
  await expect(fold(page, "TimedMine")).toHaveJSProperty("open", false);
  await expect(fold(page, "AbeStart")).toBeVisible();
  await expect(fold(page, "AbeStart")).toHaveJSProperty("open", true);
});

test("the library opens again with its filter empty", async ({ page }) => {
  await library(page);
  await page.locator("#soundLibraryFilter").fill("picks");
  await page.locator("#soundLibraryClose").click();
  await page.locator("#settingsBtn").click();
  await page.locator("#sLibrary").click();
  await expect(page.locator("#soundLibraryFilter")).toHaveValue("");
  await expect(fold(page, "Mine")).toBeVisible();
});

// the library with Abe's open fold scrolled some way under its summary
async function scrolled(page) {
  await library(page);
  await expect(fold(page, "AbeStart").locator(".sl-sound").first()).toBeVisible();
  await page.locator("#soundLibraryBody").evaluate((b) => (b.scrollTop = 900));
  return page.locator('.lib-maker[data-maker="AbeStart"] > summary');
}

test("an open fold's summary stands at the library's top edge as its sounds scroll under it", async ({
  page,
}) => {
  const head = await scrolled(page);
  // read in one frame, as the dialog may still be moving in
  const below = (summary) =>
    summary.getBoundingClientRect().top - summary.closest(".dlg-body").getBoundingClientRect().top;
  await expect.poll(() => head.evaluate(below)).toBe(0);
});

test("a sound the keyboard moves back to from under an open fold's summary scrolls clear of it", async ({
  page,
}) => {
  const head = await scrolled(page);
  const back = await head.evaluate((summary) => {
    const bottom = summary.getBoundingClientRect().bottom;
    const sounds = [...summary.parentElement.querySelectorAll("[data-sound]")];
    const at = sounds.findIndex((s) => s.getBoundingClientRect().top >= bottom);
    if (sounds[at - 1].getBoundingClientRect().top >= bottom) return null;
    sounds[at].focus({ preventScroll: true });
    return sounds[at - 1].dataset.sound;
  });
  expect(back, "the sound before the first in view lies under the summary").not.toBeNull();
  await page.keyboard.press("Shift+Tab");
  const sound = page.locator(`[data-sound="${back}"]`);
  await expect(sound).toBeFocused();
  const clear = (summary) =>
    document.activeElement.getBoundingClientRect().top - summary.getBoundingClientRect().bottom;
  await expect.poll(() => head.evaluate(clear)).toBeGreaterThanOrEqual(0);
});
