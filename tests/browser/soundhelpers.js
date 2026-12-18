// What the specs of the map's sound share: the places they stand at, a visit opened there with the
// settings it kept, and the page's clock, context and Sound row read.

import { POLL, seedView, settle, settleArtwork } from "./helpers.js";

// the Free-Fire Zone hint fly, on E1P01C01, whose level's bank holds the hum's tone
export const HINT = { game: "AO", level: "E1", path: 1, x1: 5464, y1: 174 };
// Exoddus's Barracks: Block 2 Worker Camps, five UXBs on one screen
export const CAMPS = { game: "AE", level: "BA", path: 5 };
// a spot of the map clear of the swarm, which a pointer resting on it would set chanting
export const ASIDE = [420, 560];
// the Displays alone, so a click on the map follows nothing
const CATS = { screen: true };

export const hintLink = (zoom = "1.00") => `/#AO/E1/1/${HINT.x1}/${HINT.y1}/${zoom}`;
export const EMBED = `/?embed=1${hintLink().slice(1)}`,
  EUROPE = `${hintLink()}/eu`;

// a visit's kept settings and its view, seeded ahead of the page
export async function seeded(page, kept = {}, cats = CATS, show = {}) {
  await seedView(page, { show: { objects: true, ...show }, cats });
  await page.addInitScript((kept) => localStorage.setItem("owm:settings", JSON.stringify(kept)), {
    sound: true,
    ...kept,
  });
}

// a place opened with its objects shown and the settings a visit kept
export async function opened(page, link, place, kept, cats, show) {
  await seeded(page, kept, cats, show);
  await page.goto(link);
  await settle(page, place);
}

// that place with its sprites moving, the page's own audio and motion modules in reach
export async function at(page, link, place, kept, cats, show) {
  await opened(page, link, place, kept, cats, show);
  await settleArtwork(page);
  await page.evaluate(async () => {
    const u = (m) => new URL("js/" + m, location.href).href;
    window.__audio = await import(u("ui/audio.js"));
    window.__motion = await import(u("engine/motion.js"));
  });
}
export const atHint = (page, kept) => at(page, hintLink(), HINT, kept);

export const ticksOn = async (page, ticks) => {
  const from = await page.evaluate(() => window.__motion.sceneTick());
  await page.waitForFunction(
    ([from, ticks]) => window.__motion.sceneTick() >= from + ticks,
    [from, ticks],
    POLL,
  );
};
export const audioState = (page) => page.evaluate(() => window.__audio.audioState());
export const effects = (page) =>
  page.evaluate(() => window.__audio.voiceCounts().effects ?? { started: 0, cut: 0, sounding: 0 });
export const started = async (page) => (await effects(page)).started;

// the Settings dialog opened and closed by its own handlers, with no event for the page to hear
export const openSettings = (page) =>
  page.evaluate(() => document.getElementById("settingsBtn").onclick());
export const closeSettings = (page) =>
  page.evaluate(() => document.getElementById("settingsClose").onclick());
export const why = (page) => page.locator("#soundWhy");
