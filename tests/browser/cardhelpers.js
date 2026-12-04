// What the specs of a type card's Sounds share: the place they stand at, a sound's key, and a card
// opened there.

import { expect } from "@playwright/test";
import { settle } from "./helpers.js";

// the Free-Fire Zone, whose hint flies hum and whose UXBs tick through the Stock Yards' bank
export const ZONE = { game: "AO", level: "E1", path: 1 };
export const RED_TICK = "AO UXB red E1SNDFX";

// the card of a type opened where the page stands, the page's audio module in reach
export async function opened(page, type) {
  await page.evaluate(async (type) => {
    window.__audio = await import(new URL("js/ui/audio.js", location.href).href);
    window.dispatchEvent(new CustomEvent("typecard-open", { detail: { type } }));
  }, type);
  await expect(page.locator("#typeCardOverlay")).toHaveClass(/open/);
}

// a visit with Sound effects on the map off and the folds it kept, at a place with a card open
export async function card(page, type, { folds = null, at = ZONE, hash = "/#AO/E1/1" } = {}) {
  await page.addInitScript(
    ({ folds }) => {
      localStorage.setItem("owm:settings", JSON.stringify({ sound: false }));
      if (folds) localStorage.setItem("owm:folds", JSON.stringify(folds));
    },
    { folds },
  );
  await page.goto(hash);
  await settle(page, at);
  await opened(page, type);
}

export const sound = (page, key) => page.locator(`[data-sound="${key}"]`);
export const line = (page) => page.locator(".sl-why");

// the circling hum taking a hint fly's message as its pitch, the default 7, which no record holds
export async function voiced(page) {
  await page.route("**/soundcards.json", async (route) => {
    const response = await route.fetch();
    const cards = await response.json();
    const [circling] = cards.AO.HintFly.sounds;
    const pitch = { field: "message_id", else: 7 };
    circling.calls = circling.calls.map((call) => ({ ...call, routine: "voice", word: 3, pitch }));
    await route.fulfill({ response, json: cards });
  });
}
