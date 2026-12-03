import { test, expect } from "@playwright/test";
import { POLL, trackErrors, settle } from "./helpers.js";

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

// the Free-Fire Zone, where Abe picks things up as the Stock Yards' bank voices it
const ZONE = { game: "AO", level: "E1", path: 1 };

// a body of silence that keeps a voice sounding for some seconds, its last block ending the voice
const BLOCKS = 1969;
const LONG = Buffer.alloc(16 * BLOCKS);
LONG[16 * (BLOCKS - 1) + 1] = 1;

const preview = (page) =>
  page.evaluate(
    () => window.__audio.voiceCounts().preview ?? { started: 0, cut: 0, ended: 0, sounding: 0 },
  );

// a dataset held back until the hold is let go
function hold(page, file) {
  let land;
  const landed = new Promise((done) => (land = done));
  page.route(`**/${file}`, async (route) => {
    await landed;
    await route.continue();
  });
  return land;
}

// the requests and the stops the lists send the player from here on, counted in the page
const count = (page) =>
  page.evaluate(() => {
    window.__sent = { asked: 0, stopped: 0 };
    window.addEventListener("sound-preview", (e) => {
      if (e.detail.id) window.__sent.asked++;
      if (e.detail.stop) window.__sent.stopped++;
    });
  });

// what they sent, once the Stock Yards' bank's file has landed and whatever waited on it has run
const sentOnce = (page) =>
  page.evaluate(async () => {
    const data = await import(new URL("js/data/data.js", location.href).href);
    await data.loadBank(await data.loadSounds("AO"), "E1SNDFX");
    return window.__sent;
  });

const games = (page) =>
  page.evaluate(
    async () => (await import(new URL("js/data/state.js", location.href).href)).state.games.length,
  );

// a visit with Sound effects on the map off and long bodies, a query typed once the page stands
async function search(page, query, { hash = "/#AO/E1/1", at = ZONE, both = true } = {}) {
  await page.addInitScript(() =>
    localStorage.setItem("owm:settings", JSON.stringify({ sound: false })),
  );
  await page.route("**/sounds/ao/*.vb", (route) => route.fulfill({ body: LONG }));
  await page.goto(hash);
  await settle(page, at);
  await page.evaluate(async () => {
    window.__audio = await import(new URL("js/ui/audio.js", location.href).href);
  });
  // both games in where no landing is to run the search again behind the test
  if (both) await expect.poll(() => games(page), POLL).toBe(2);
  await page.locator("#searchInput").fill(query);
  await expect(page.locator("#searchResults .sh-sound").first()).toBeVisible();
}

const hit = (page, text) => page.locator("#searchResults .sh-sound .hit", { hasText: text });
const press = (page, text) =>
  page.locator("#searchResults .sh-sound", { hasText: text }).first().locator(".sl-play");
const line = (page) => page.locator("#searchResults .sh-why");

test("search lists the sounds a query matches under the places and the objects", async ({
  page,
}) => {
  await search(page, "mine");
  const heads = await page.locator("#searchResults .shead > span:first-child").allTextContents();
  expect(heads[0]).toBe("Places");
  expect(heads.at(-1)).toBe("Sounds");
  expect(heads.length).toBeGreaterThan(2);
  await expect(page.locator("#searchResults .more + .shead")).toHaveText(/^Sounds/);
});

test("a search only sounds answer says over them that it has no object hits", async ({ page }) => {
  await search(page, "picks up");
  await expect(page.locator("#searchResults > :first-child")).toHaveText(/^no object hits/);
});

test("a search objects answer says first how many sounds stand under them, and its press takes the keyboard to the first", async ({
  page,
}) => {
  await search(page, "mine");
  const below = page.locator("#searchResults > :first-child");
  await expect(below).toHaveText(/^\d+ sounds below$/);
  await below.click();
  await expect(page.locator("#searchResults .sh-sound .hit").first()).toBeFocused();
});

test("a sound's hit of a type the map places opens its card with the keyboard on the sound", async ({
  page,
}) => {
  await search(page, "ticks down");
  await hit(page, "As it ticks down").first().click();
  await expect(page.locator("#typeCardOverlay")).toHaveClass(/open/);
  await expect(
    page.locator('#typeCard [data-sound^="AO TimedMine as-it-ticks-down"]'),
  ).toBeFocused();
});

test("Enter on a sound's hit opens its card at the sound and plays nothing", async ({ page }) => {
  await search(page, "ticks down");
  await expect(press(page, "As it ticks down")).toBeVisible();
  await page.locator("#searchInput").press("Enter");
  await expect(
    page.locator('#typeCard [data-sound^="AO TimedMine as-it-ticks-down"]'),
  ).toBeFocused();
  await expect(page.locator(".tc-sounds")).toHaveJSProperty("open", true);
  expect((await preview(page)).started).toBe(0);
});

test("a card a sound's hit opens keeps its Sounds closed for its next showing", async ({
  page,
}) => {
  await search(page, "ticks down");
  await hit(page, "As it ticks down").first().click();
  await expect(
    page.locator('#typeCard [data-sound^="AO TimedMine as-it-ticks-down"]'),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent("typecard-open", { detail: { type: "TimedMine" } })),
  );
  await expect(page.locator(".tc-sounds")).toHaveJSProperty("open", false);
});

test("a card a sound's hit opens keeps its Sounds open and the keyboard on the sound as a game lands behind it", async ({
  page,
}) => {
  const land = hold(page, "map_data_ae.json");
  await search(page, "ticks down", { both: false });
  await hit(page, "As it ticks down").first().click();
  const sound = page.locator('#typeCard [data-sound^="AO TimedMine as-it-ticks-down"]');
  await expect(sound).toBeFocused();
  land();
  await expect.poll(() => games(page), POLL).toBe(2);
  await expect(page.locator(".tc-sounds")).toHaveJSProperty("open", true);
  await expect(sound).toBeFocused();
});

test("a card's press plays on as search runs again behind it", async ({ page }) => {
  const land = hold(page, "map_data_ae.json");
  await search(page, "ticks down", { both: false });
  await hit(page, "As it ticks down").first().click();
  // a sound of the card's that no row of the results is the press of
  await page.locator('#typeCard [data-sound^="AO TimedMine as-it-is-armed"]').click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  land();
  await expect.poll(() => games(page), POLL).toBe(2);
  await expect(press(page, "As it ticks down")).toBeVisible();
  expect(await preview(page)).toMatchObject({ cut: 0, sounding: 1 });
});

test("a card a sound's hit opens keeps its Sounds as the visitor left them as a game lands behind it", async ({
  page,
}) => {
  const land = hold(page, "map_data_ae.json");
  await search(page, "ticks down", { both: false });
  await hit(page, "As it ticks down").first().click();
  await expect(page.locator(".tc-sounds")).toHaveJSProperty("open", true);
  await page.locator(".tc-sounds > summary").click();
  await expect(page.locator(".tc-sounds")).toHaveJSProperty("open", false);
  land();
  await expect.poll(() => games(page), POLL).toBe(2);
  await expect(page.locator(".tc-sounds")).toHaveJSProperty("open", false);
});

test("closing a card a sound's hit opened puts the keyboard back on the hit, though search ran again behind it", async ({
  page,
}) => {
  const land = hold(page, "map_data_ae.json");
  await search(page, "ticks down", { both: false });
  await hit(page, "As it ticks down").first().click();
  await expect(page.locator("#typeCardOverlay")).toHaveClass(/open/);
  land();
  await expect.poll(() => games(page), POLL).toBe(2);
  await page.keyboard.press("Escape");
  await expect(hit(page, "As it ticks down").first()).toBeFocused();
});

test("a card a sound's hit opens leaves the keyboard where the visitor took it as its list is built again", async ({
  page,
}) => {
  const land = hold(page, "map_data_ae.json");
  await search(page, "ticks down", { both: false });
  await hit(page, "As it ticks down").first().click();
  await expect(
    page.locator('#typeCard [data-sound^="AO TimedMine as-it-ticks-down"]'),
  ).toBeFocused();
  await page.locator("#typeCardClose").focus();
  land();
  await expect.poll(() => games(page), POLL).toBe(2);
  await expect(page.locator("#typeCardClose")).toBeFocused();
});

test("closing a library a sound's hit opened puts the keyboard back on the hit, though search ran again behind it", async ({
  page,
}) => {
  const land = hold(page, "map_data_ae.json");
  await search(page, "shrykull", { both: false });
  await hit(page, "As the Shrykull zaps a foe").first().click();
  await expect(page.locator("#soundLibraryOverlay")).toHaveClass(/open/);
  land();
  await expect.poll(() => games(page), POLL).toBe(2);
  await page.keyboard.press("Escape");
  await expect(hit(page, "As the Shrykull zaps a foe").first()).toBeFocused();
});

test("closing a card whose hit search no longer lists puts the keyboard in the search box", async ({
  page,
}) => {
  await search(page, "ticks down");
  await hit(page, "As it ticks down").first().click();
  await expect(page.locator("#typeCardOverlay")).toHaveClass(/open/);
  await page.evaluate(() => {
    const box = document.getElementById("searchInput");
    box.value = "lcdstatusboard";
    box.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(page.locator("#searchResults .sh-sound")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#searchInput")).toBeFocused();
});

test("a sound's hit of a maker no record places opens the library with the keyboard on the sound", async ({
  page,
}) => {
  await search(page, "shrykull");
  await hit(page, "As the Shrykull zaps a foe").first().click();
  await expect(page.locator("#soundLibraryOverlay")).toHaveClass(/open/);
  await expect(page.locator('.lib-maker[data-maker="shrykull"]')).toHaveJSProperty("open", true);
  await expect(page.locator('#soundLibrary [data-sound^="AO shrykull zaps"]')).toBeFocused();
});

test("a sound's hit of the other game opens that game's library, though the game in hand places its maker", async ({
  page,
}) => {
  await search(page, "for a task");
  await hit(page, "AE · Door").first().click();
  await expect(page.locator("#soundLibraryOverlay")).toHaveClass(/open/);
  await expect(page.locator("#typeCardOverlay")).not.toHaveClass(/open/);
  await expect(page.locator("#soundLibraryTitle")).toHaveText("Sounds of Abe's Exoddus");
});

test("a sound's hit of a game still loading says so and opens its library once the game lands", async ({
  page,
}) => {
  const land = hold(page, "map_data_ae.json");
  await search(page, "brew machine serves", { both: false });
  await hit(page, "AE · Abe").first().click();
  await expect(line(page)).toHaveText("AE is still loading; this sound opens as soon as it lands.");
  await expect(page.locator("#soundLibraryOverlay")).not.toHaveClass(/open/);
  land();
  await expect(page.locator("#soundLibraryOverlay")).toHaveClass(/open/);
  await expect(page.locator("#soundLibraryTitle")).toHaveText("Sounds of Abe's Exoddus");
});

test("a sound's hit of a game that did not load says so", async ({ page }) => {
  await page.route("**/map_data_ae.json", (route) => route.fulfill({ status: 404, body: "" }));
  await search(page, "brew machine serves", { both: false });
  await hit(page, "AE · Abe").first().click();
  await expect(line(page)).toHaveText("AE did not load. Reload the page to try again.");
  await expect(page.locator("#soundLibraryOverlay")).not.toHaveClass(/open/);
});

test("a sound's hit plays in place with the setting off", async ({ page }) => {
  await search(page, "picks up");
  await expect(press(page, "AO · Abe")).toHaveText("\u25B6");
  await press(page, "AO · Abe").click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
});

test("a sound's hit wakes the page's sound in its press, ahead of the file the press waits for", async ({
  page,
}) => {
  await search(page, "picks up");
  const land = hold(page, "sounds/ao/banks/*.json");
  await press(page, "AO · Abe").click();
  await expect.poll(() => page.evaluate(() => window.__audio.audioState()), POLL).toBe("running");
  expect((await preview(page)).started).toBe(0);
  land();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("the rows a group's button brings have their presses named", async ({ page }) => {
  await search(page, "slig");
  await page.locator("#searchResults .sh-sound ~ .showmore").click();
  await expect(page.locator("#searchResults .sh-sound .sl-play")).not.toHaveCount(8);
  await expect(page.locator("#searchResults .sh-sound .sl-press:empty")).toHaveCount(0);
});

test("a press shows pressed while its file is still coming", async ({ page }) => {
  await search(page, "picks up");
  const land = hold(page, "sounds/ao/banks/*.json");
  await press(page, "AO · Abe").click();
  await expect(press(page, "AO · Abe")).toHaveAttribute("aria-pressed", "true");
  expect((await preview(page)).started).toBe(0);
  land();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("a second press of a sound whose file is still coming lets it go", async ({ page }) => {
  await search(page, "picks up");
  await count(page);
  const land = hold(page, "sounds/ao/banks/*.json");
  await press(page, "AO · Abe").click();
  await press(page, "AO · Abe").click();
  await expect(press(page, "AO · Abe")).toHaveAttribute("aria-pressed", "false");
  land();
  expect((await sentOnce(page)).asked).toBe(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("a press whose bank's file did not come says so and is let go", async ({ page }) => {
  await search(page, "picks up");
  await page.route("**/sounds/ao/banks/*.json", (route) => route.abort());
  await press(page, "AO · Abe").click();
  await expect(line(page)).toHaveText("This sound did not load. Press it to try again.");
  await expect(press(page, "AO · Abe")).toHaveAttribute("aria-pressed", "false");
});

test("a press taking another's place sends the player no stop between the two", async ({
  page,
}) => {
  await search(page, "picks up");
  await press(page, "AO · Abe").click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await count(page);
  await press(page, "AE · Abe").click();
  await expect.poll(async () => (await preview(page)).started, POLL).toBe(2);
  expect(await page.evaluate(() => window.__sent)).toEqual({ asked: 1, stopped: 0 });
});

test("a press is let go as the level in hand changes under it", async ({ page }) => {
  await search(page, "picks up");
  await press(page, "AO · Abe").click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await page.evaluate(() => (location.hash = "#AO/R1/15"));
  await settle(page, { game: "AO", level: "R1", path: 15 });
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(0);
  await expect(press(page, "AO · Abe")).toHaveAttribute("aria-pressed", "false");
});

test("a press whose row leaves the results while its file is still coming plays nothing", async ({
  page,
}) => {
  await search(page, "picks up");
  await count(page);
  const land = hold(page, "sounds/ao/banks/*.json");
  await press(page, "AO · Abe").click();
  await page.locator("#searchInput").press("Escape");
  await expect(page.locator("#searchResults .sh-sound")).toHaveCount(0);
  land();
  expect((await sentOnce(page)).asked).toBe(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("a press from search stops once its row leaves the results", async ({ page }) => {
  await search(page, "picks up");
  await press(page, "AO · Abe").click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await page.locator("#searchInput").press("Escape");
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(0);
  expect((await preview(page)).cut).toBe(1);
});

test("a row's press plays from where the map stands as it is pressed, naming the level it plays as in", async ({
  page,
}) => {
  await search(page, "picks up");
  await expect(press(page, "AO · Abe")).toHaveAttribute(
    "data-sound",
    "AO AbeStart picks-up E1SNDFX",
  );
  await expect(press(page, "AE · Abe")).toHaveText("\u25B6");
  await expect(press(page, "AE · Abe")).toHaveAccessibleName(/ \(as in .+\)$/);
  await expect(press(page, "AE · Abe")).toHaveAttribute("title", /^Play as in [^·]+ · /);
  await page.evaluate(() => (location.hash = "#AO/R1/15"));
  await settle(page, { game: "AO", level: "R1", path: 15 });
  await expect(press(page, "AO · Abe")).toHaveAttribute(
    "data-sound",
    "AO AbeStart picks-up RFSNDFX",
  );
  await press(page, "AO · Abe").click();
  await expect(press(page, "AO · Abe")).toHaveAttribute(
    "data-sound",
    "AO AbeStart picks-up RFSNDFX",
  );
  await expect(press(page, "AO · Abe")).toHaveAttribute("aria-pressed", "true");
});

test("a press from search plays on through a run of search that keeps its row", async ({
  page,
}) => {
  const land = hold(page, "map_data_ae.json");
  await search(page, "picks up", { both: false });
  await press(page, "AO · Abe").click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  land();
  await expect.poll(() => games(page), POLL).toBe(2);
  await expect(press(page, "AE · Abe")).toBeVisible();
  expect(await preview(page)).toMatchObject({ cut: 0, sounding: 1 });
});

test("on a release a sound's hit offers nothing to play", async ({ page }) => {
  await search(page, "picks up", {
    hash: "/#AO/R1/15/9781/786/1.00/jp",
    at: { game: "AO", level: "R1", path: 15 },
  });
  await expect(hit(page, "As he picks something up").first()).toBeVisible();
  await expect(
    page.locator("#searchResults .sh-sound", { hasText: "AO · Abe" }).locator(".sl-press"),
  ).toHaveCount(0);
});

test("a search the scope bar narrows lists the sounds of the game in hand alone", async ({
  page,
}) => {
  await search(page, "picks up");
  await expect(page.locator("#searchResults .sh-sound .loc", { hasText: "AE" })).not.toHaveCount(0);
  await page.locator("#scopeBar button:nth-child(2)").click();
  await expect(page.locator("#searchResults .sh-sound .loc", { hasText: "AO" })).not.toHaveCount(0);
  await expect(page.locator("#searchResults .sh-sound .loc", { hasText: "AE" })).toHaveCount(0);
});

test("a search narrowed to the path in view still lists the game in hand's sounds", async ({
  page,
}) => {
  await search(page, "picks up");
  await page.locator("#scopeBar button:nth-child(4)").click();
  await expect(page.locator("#scopeBar button.on")).toHaveText("P1");
  await expect(page.locator("#searchResults .sh-sound .loc", { hasText: "AO" })).not.toHaveCount(0);
});

test("a query typed before the sounds' catalogue lands says the sounds are loading, and lists them as it does", async ({
  page,
}) => {
  const land = hold(page, "soundcards.json");
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await expect.poll(() => games(page), POLL).toBe(2);
  await page.locator("#searchInput").fill("picks up");
  await expect(line(page)).toHaveText("Loading sounds…");
  await expect(page.locator("#searchResults .more + .sh-why")).toHaveCount(1);
  await expect(page.locator("#searchResults .more")).toHaveText(/^no object hits/);
  land();
  await expect(page.locator("#searchResults .sh-sound").first()).toBeVisible();
});

test("a query typed where the sounds' catalogue did not load says to search again", async ({
  page,
}) => {
  await page.route("**/soundcards.json", (route) => route.fulfill({ status: 503, body: "" }));
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await expect.poll(() => games(page), POLL).toBe(2);
  await page.locator("#searchInput").fill("picks up");
  await expect(line(page)).toHaveText("These sounds did not load. Search again to try again.");
});

test("a sound's hit shows the sound alone, with none of the notes its card gives it", async ({
  page,
}) => {
  await search(page, "while it circles");
  const row = page.locator("#searchResults .sh-sound").first();
  await expect(row.locator(".sl-play")).toHaveCount(1);
  await expect(row.locator(".sl-note")).toHaveCount(0);
});

test("a sound no level's sounds hold is listed once in search, with why none plays", async ({
  page,
}) => {
  await search(page, "draws its sling");
  const row = page.locator("#searchResults .sh-sound").first();
  await expect(row.locator(".sl-note")).toHaveText("Called for, but no level's sounds hold it");
  await expect(row.locator(".sl-play")).toHaveCount(0);
  expect((await row.textContent()).split("As it draws its sling").length).toBe(2);
});

test("offline, search's sounds say once that they are not on this device", async ({ page }) => {
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await expect
    .poll(() =>
      page.evaluate(async () =>
        (await import(new URL("js/model/soundcards.js", location.href).href)).soundCardsIn(),
      ),
    )
    .toBe(true);
  await page.context().setOffline(true);
  await page.locator("#searchInput").fill("picks up");
  await expect(line(page)).toHaveText(
    "These sounds aren't on this device yet. They play once you're back online. “Keep the map on this device” in Settings keeps the sounds you play.",
  );
  await expect(page.locator("#searchResults .sh-sound .sl-why")).toHaveCount(0);
});

test("search's sounds whose index did not load say once to search again", async ({ page }) => {
  await page.route("**/sounds_ao.json", (route) => route.fulfill({ status: 503, body: "" }));
  await search(page, "picks up");
  await expect(line(page)).toHaveText("These sounds did not load. Search again to try again.");
});

test("a card a hit opens before its sounds are in puts the keyboard on the sound once they are", async ({
  page,
}) => {
  let land;
  const landed = new Promise((done) => (land = done));
  await page.route("**/sounds/ao/banks/*.json", async (route) => {
    await landed;
    await route.continue();
  });
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await page.locator("#searchInput").fill("ticks down");
  await hit(page, "As it ticks down").first().click();
  await expect(page.locator(".tc-sounds > summary")).toBeFocused();
  land();
  await expect(
    page.locator('#typeCard [data-sound^="AO TimedMine as-it-ticks-down"]'),
  ).toBeFocused();
});

test("a library a hit opens before its sounds are in puts the keyboard on the sound once they are", async ({
  page,
}) => {
  let land;
  const landed = new Promise((done) => (land = done));
  await page.route("**/sounds/ao/banks/*.json", async (route) => {
    await landed;
    await route.continue();
  });
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await page.locator("#searchInput").fill("shrykull");
  await hit(page, "As the Shrykull zaps a foe").first().click();
  await expect(page.locator("#soundLibraryOverlay")).toHaveClass(/open/);
  land();
  await expect(page.locator('#soundLibrary [data-sound^="AO shrykull zaps"]')).toBeFocused();
});
