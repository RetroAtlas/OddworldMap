import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { POLL, seedView, settle, settleArtwork, trackErrors } from "./helpers.js";

// the file of a bank a game's committed index names, by its path on the site
const bankFile = (game, bank) =>
  "/" +
  JSON.parse(readFileSync(new URL(`../../public/sounds_${game}.json`, import.meta.url), "utf8"))
    .banks[bank];
// the Free-Fire Zone hint fly, on E1P01C01, whose level's bank holds the hum's tone
const HINT = { game: "AO", level: "E1", path: 1, x1: 5464, y1: 174 };
const INDEX = "/sounds_ao.json",
  BANK = bankFile("ao", "E1SNDFX"),
  BODY = "/sounds/ao/e65f2a6fe42f.vb";
// the bodies that bank plays of what the path's records ask for, in the order the path asks for
// them: the sleeping Sligs' two snores and their Zs' pop, the scrubbers' two strokes, the Sligs'
// step and turn, the Bats' call, the hum's, then the UXBs' and the Mines' ticks, and the Scrabs' step
// and howl and the motion detector's blip of the level's sixth path, which the path asks for besides
const SLEEPS = [
    "/sounds/ao/d8c303adc159.vb",
    "/sounds/ao/75128317266f.vb",
    "/sounds/ao/a4af74202e97.vb",
  ],
  STROKES = ["/sounds/ao/200da8a7f69b.vb", "/sounds/ao/83b7c4d0fca9.vb"],
  STEPS = ["/sounds/ao/e316226b5ae8.vb", "/sounds/ao/2ddd2323c62e.vb"],
  CALL = "/sounds/ao/346c7aed69aa.vb",
  TICKS = ["/sounds/ao/98d040cbc914.vb", "/sounds/ao/c26623e8284f.vb"];
const BODIES = [...SLEEPS, ...STROKES, ...STEPS, CALL, BODY, ...TICKS],
  CRIES = ["/sounds/ao/26b73cf99a36.vb", "/sounds/ao/e86d0498dadd.vb"],
  BLIP = "/sounds/ao/53dadcc3cf51.vb";
// a Monsaic Lines hint fly, whose level's bank plays the other body
const OTHER = { game: "AO", level: "L1", path: 5, x1: 2478, y1: 722 };
const OTHER_BANK = bankFile("ao", "MLSNDFX"),
  OTHER_BODY = "/sounds/ao/70dce2fd71b6.vb";
// Exoddus's Barracks: Block 2 Worker Camps, five UXBs on one screen, and a path of its ender's
const CAMPS = { game: "AE", level: "BA", path: 5 },
  ENDER = { game: "AE", level: "BA", path: 11 };
const EXODDUS_INDEX = "/sounds_ae.json",
  CAMPS_BANK = bankFile("ae", "BARRACKS"),
  ENDER_BANK = bankFile("ae", "BAENDER"),
  GREEN_TICK = "/sounds/ae/e8ae0d059b73.vb",
  RED_TICK = "/sounds/ae/2af77889bef7.vb",
  CAMPS_STROKES = ["/sounds/ae/3bb4b43bf0f9.vb", "/sounds/ae/8fe6a1510192.vb"],
  EXODDUS_SLEEPS = [
    "/sounds/ae/298ccf385403.vb",
    "/sounds/ae/d352169d86a8.vb",
    "/sounds/ae/6af48d4205f1.vb",
  ],
  EXODDUS_STEPS = ["/sounds/ae/7a41749c0bcc.vb", "/sounds/ae/80679c47f01e.vb"],
  EXODDUS_WORDS = [
    "/sounds/ae/f7f8c6254e6f.vb",
    "/sounds/ae/d91988ca3ccd.vb",
    "/sounds/ae/d14b14e704ee.vb",
    "/sounds/ae/34a2ada89c28.vb",
  ],
  EXODDUS_CHUCKLES = ["/sounds/ae/4a8c320e9740.vb", "/sounds/ae/b99d531e4aaa.vb"],
  EXODDUS_PACE = "/sounds/ae/ff355794729a.vb";
// the Displays and the hazards, a UXB among them
const TICKING = { screen: true, hazard: true };
// a spot of the map clear of the swarm, which a pointer resting on it would set chanting
const ASIDE = [420, 560];
// the Displays alone, so a click on the map follows nothing
const CATS = { screen: true };
const FAILED = "A sound file did not load. Switch this off and on to try again.";
const UPDATED = "The map has been updated. Reload the page to hear its sounds.";

const hintLink = (zoom = "1.00") => `/#AO/E1/1/${HINT.x1}/${HINT.y1}/${zoom}`;
const EMBED = `/?embed=1${hintLink().slice(1)}`,
  EUROPE = `${hintLink()}/eu`;
// a view four times its canvas's size, which read as the canvas's own puts another screen in its middle
const FAR = hintLink("0.25");

// every sound file a page asks for, by its path, from before it is opened
function soundFiles(page) {
  const asked = [];
  page.on("request", (r) => {
    const { pathname } = new URL(r.url());
    if (/^\/sounds[_/]/.test(pathname)) asked.push(pathname);
  });
  return asked;
}

// a file of a kind that fails the first time it is asked for, or comes as bytes that are none of its
async function failingOnce(page, glob, garbled = false) {
  let failed = false;
  await page.route(glob, (route) => {
    if (failed) return route.continue();
    failed = true;
    return garbled ? route.fulfill({ body: "no sample body" }) : route.abort();
  });
}

// a visit's kept settings and its view, seeded ahead of the page
async function seeded(page, kept = {}, cats = CATS) {
  await seedView(page, { show: { objects: true }, cats });
  await page.addInitScript((kept) => localStorage.setItem("owm:settings", JSON.stringify(kept)), {
    sound: true,
    ...kept,
  });
}

// a place opened with its objects shown and the settings a visit kept
async function opened(page, link, place, kept, cats) {
  await seeded(page, kept, cats);
  await page.goto(link);
  await settle(page, place);
}

// that place with its sprites moving, the page's own audio and motion modules in reach
async function at(page, link, place, kept, cats) {
  await opened(page, link, place, kept, cats);
  await settleArtwork(page);
  await page.evaluate(async () => {
    const u = (m) => new URL("js/" + m, location.href).href;
    window.__audio = await import(u("ui/audio.js"));
    window.__motion = await import(u("engine/motion.js"));
  });
}
const atHint = (page, kept) => at(page, hintLink(), HINT, kept);

const ticksOn = async (page, ticks) => {
  const from = await page.evaluate(() => window.__motion.sceneTick());
  await page.waitForFunction(
    ([from, ticks]) => window.__motion.sceneTick() >= from + ticks,
    [from, ticks],
    POLL,
  );
};
const audioState = (page) => page.evaluate(() => window.__audio.audioState());
const effects = (page) =>
  page.evaluate(() => window.__audio.voiceCounts().effects ?? { started: 0, cut: 0, sounding: 0 });
const started = async (page) => (await effects(page)).started;

// a click on the map, which wakes a kept setting's sound, and a first voice of the hum
async function woken(page) {
  await page.mouse.click(...ASIDE);
  await expect.poll(() => started(page), POLL).toBeGreaterThan(0);
}

// the Settings dialog opened and closed by its own handlers, with no event for the page to hear
const openSettings = (page) =>
  page.evaluate(() => document.getElementById("settingsBtn").onclick());
const closeSettings = (page) =>
  page.evaluate(() => document.getElementById("settingsClose").onclick());
const why = (page) => page.locator("#soundWhy");

// a path left and come back to, the view where it was
async function awayAndBack(page) {
  await page.evaluate(() => {
    location.hash = "#AO/E1/6";
  });
  await settle(page, { ...HINT, path: 6 });
  await page.goBack();
  await settle(page, HINT);
}

// an expression's value read over the protocol: an evaluate of Playwright's is a gesture, and
// would lend the page its leave to play
async function bare(page) {
  const session = await page.context().newCDPSession(page);
  return async (expression) =>
    (
      await session.send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
      })
    ).result.value;
}

// edit mode entered and left, so that it is entered again with nothing to fetch
async function armed(page) {
  await page.keyboard.press("e");
  await page.waitForSelector("body.editing");
  await page.keyboard.press("e");
}

// the tab hidden and shown, in turn and in one task, as far as the page can tell: a stub is all
// that hides a page in this browser
const seen = (page, ...hides) =>
  page.evaluate((hides) => {
    for (const hide of hides) {
      for (const [key, value] of Object.entries({ hidden: true, visibilityState: "hidden" }))
        if (hide) Object.defineProperty(document, key, { configurable: true, get: () => value });
        else delete document[key];
      document.dispatchEvent(new Event("visibilitychange"));
    }
  }, hides);

// a wait past the rest a hidden tab's context is given, in which nothing is to happen
const rested = (page) => page.evaluate(() => new Promise((done) => setTimeout(done, 80)));

// the effects' counts on either side of an act made in the frame a voice starts in: a checkbox
// clicked, or edit mode entered and the next frames' passes let by
const acted = (page, act) =>
  page.evaluate(async (act) => {
    const counts = () => window.__audio.voiceCounts().effects;
    const frame = () => new Promise(requestAnimationFrame);
    const edit = await import(new URL("js/panels/editpanel.js", location.href).href);
    const deadline = Date.now() + 4000;
    for (const was = counts().started; counts().started === was; await frame())
      if (Date.now() > deadline) throw new Error("no voice started");
    const before = counts();
    if (act !== "edit") document.getElementById(act).click();
    else {
      await edit.setEditMode(true);
      await frame();
      await frame();
    }
    return { before, after: counts() };
  }, act);

test("with the setting off, a path whose hint fly hums asks for no sound file", async ({
  page,
}) => {
  const asked = soundFiles(page);
  await atHint(page, { sound: false });
  await page.mouse.click(...ASIDE);
  await ticksOn(page, 10);
  expect(asked).toEqual([]);
  expect(await audioState(page)).toBe("none");
});

test("in a browser with no sound, the setting on, a path whose hint fly hums asks for no sound file", async ({
  page,
}) => {
  await page.addInitScript(() => delete window.AudioContext);
  const asked = soundFiles(page);
  await atHint(page);
  await page.mouse.click(...ASIDE);
  await ticksOn(page, 10);
  expect(asked).toEqual([]);
});

test("with the setting on, a path asks once for its game's index, its bank's file and the bodies the bank plays of what its records ask for, though selected again while one is coming", async ({
  page,
}) => {
  const errors = trackErrors(page);
  const asked = soundFiles(page);
  let land;
  const landed = new Promise((done) => (land = done));
  await page.route(`**${BODY}`, async (route) => {
    await landed;
    await route.continue();
  });
  await atHint(page);
  await expect.poll(() => asked, POLL).toContain(BODY);
  await awayAndBack(page);
  land();
  await page.evaluate((o) => {
    location.hash = `#AO/${o.level}/${o.path}/${o.x1}/${o.y1}/1.00`;
  }, OTHER);
  await expect.poll(() => asked, POLL).toContain(OTHER_BODY);
  await page.goBack();
  await settle(page, HINT);
  await ticksOn(page, 5);
  expect(asked).toEqual([INDEX, BANK, ...BODIES, ...CRIES, BLIP, OTHER_BANK, OTHER_BODY]);
  expect(errors).toEqual([]);
});

test("an object an edit adds, of a type its path holds none of, asks for the bodies of the sounds it states", async ({
  page,
}) => {
  const asked = soundFiles(page);
  const place = { game: "AO", level: "E1", path: 3 };
  await at(page, "/#AO/E1/3", place);
  await expect.poll(() => asked, POLL).toContain(TICKS[1]);
  expect(asked).not.toContain(TICKS[0]);
  await page.evaluate(async () => {
    const at = (m) => import(new URL(`js/${m}`, location.href).href);
    const [{ state }, edits, { loadEditorData }] = await Promise.all(
      ["data/state.js", "data/edits.js", "data/data.js"].map(at),
    );
    edits.setLevelShort(state.data.id, (await loadEditorData(state.data.id)).level_short);
    edits.addObject("UXB", edits.freeSpot(state.path, state.data.geometry, [0, 0, 25, 25]));
  });
  await expect.poll(() => asked, POLL).toContain(TICKS[0]);
});

test("a path that carries a section asks for its level's ender's bank's file and the bodies it plays, and a path of the level's own then for its bank's file and what that plays besides", async ({
  page,
}) => {
  const asked = soundFiles(page);
  await opened(page, "/#AE/BA/11", ENDER);
  await expect
    .poll(() => asked, POLL)
    .toEqual([
      EXODDUS_INDEX,
      ENDER_BANK,
      ...EXODDUS_SLEEPS,
      ...EXODDUS_STEPS,
      ...EXODDUS_WORDS,
      ...EXODDUS_CHUCKLES,
      EXODDUS_PACE,
      RED_TICK,
    ]);
  await page.evaluate(() => {
    location.hash = "#AE/BA/5";
  });
  await settle(page, CAMPS);
  await expect
    .poll(() => asked, POLL)
    .toEqual([
      EXODDUS_INDEX,
      ENDER_BANK,
      ...EXODDUS_SLEEPS,
      ...EXODDUS_STEPS,
      ...EXODDUS_WORDS,
      ...EXODDUS_CHUCKLES,
      EXODDUS_PACE,
      RED_TICK,
      CAMPS_BANK,
      ...CAMPS_STROKES,
      GREEN_TICK,
    ]);
});

test("on Exoddus a key wakes a kept setting's sound, and the UXBs' ticks start voices", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await at(page, "/#AE/BA/5/3559/1420/1.00", CAMPS, {}, TICKING);
  await page.keyboard.press("g");
  await expect.poll(() => started(page), POLL).toBeGreaterThanOrEqual(5);
  expect(errors).toEqual([]);
});

test("the map sends its voices to no reverb", async ({ page }) => {
  await atHint(page);
  await woken(page);
  expect(await page.evaluate(() => window.__audio.reverbCounts())).toEqual({
    effects: { made: 0, share: 0, live: 0 },
  });
});

for (const [where, link, place] of [
  ["an embed", EMBED, HINT],
  ["a release other than the one the map is built on", EUROPE, HINT],
])
  test(`${where} asks for no sound file and starts no voice though the setting is kept on`, async ({
    page,
  }) => {
    const errors = trackErrors(page);
    const asked = soundFiles(page);
    await at(page, link, place);
    await page.mouse.click(...ASIDE);
    await ticksOn(page, 10);
    expect(asked).toEqual([]);
    expect(await started(page)).toBe(0);
    expect(errors).toEqual([]);
  });

test("an embed makes no context, at a click or as the setting is switched off and on", async ({
  page,
}) => {
  await at(page, EMBED, HINT);
  await page.mouse.click(...ASIDE);
  await openSettings(page);
  await page.uncheck("#sSound");
  await page.check("#sSound");
  await ticksOn(page, 5);
  expect(await audioState(page)).toBe("none");
});

for (const [what, glob, file, garbled] of [
  ["the index that fails", "**/sounds_ao.json", INDEX, false],
  ["a bank's file that fails", `**${BANK}`, BANK, false],
  ["a bank's file that comes as no bank's", `**${BANK}`, BANK, true],
  ["a body that fails", `**${BODY}`, BODY, false],
  ["a body that comes as no body", `**${BODY}`, BODY, true],
])
  test(`${what} is said by the row as it fails, and asked for again only as the setting is switched off and on`, async ({
    page,
  }) => {
    const errors = garbled ? trackErrors(page) : [];
    const asked = soundFiles(page);
    const asks = () => asked.filter((f) => f === file);
    await failingOnce(page, glob, garbled);
    await atHint(page, { sound: false });
    await page.click("#settingsBtn");
    await page.check("#sSound");
    await expect(why(page)).toHaveText(FAILED);
    await page.uncheck("#sAnimate");
    await page.check("#sAnimate");
    await closeSettings(page);
    await awayAndBack(page);
    await ticksOn(page, 5);
    expect(asks()).toEqual([file]);
    await page.click("#settingsBtn");
    await page.uncheck("#sSound");
    await page.check("#sSound");
    await expect(why(page)).toBeHidden();
    await expect.poll(asks, POLL).toEqual([file, file]);
    await closeSettings(page);
    await expect.poll(() => started(page), POLL).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

test("a sound whose tone the map cannot play has none of its bodies asked for, and the row says nothing of it", async ({
  page,
}) => {
  await page.route(`**${BANK}`, async (route) => {
    const response = await route.fetch();
    const held = await response.json();
    held.tones = held.tones.map((tone) =>
      `/${tone.file}` === BODY ? { ...tone, adsr2: 0xdfa0 } : tone,
    );
    await route.fulfill({ response, json: held });
  });
  const asked = soundFiles(page);
  await atHint(page);
  await ticksOn(page, 5);
  await expect
    .poll(() => asked.filter((f) => f.endsWith(".vb")), POLL)
    .toEqual([...SLEEPS, ...STROKES, ...STEPS, CALL, ...TICKS]);
  await page.click("#settingsBtn");
  await expect(why(page)).toBeHidden();
});

test("an index of a format other than the page's has the row say the map has been updated", async ({
  page,
}) => {
  await page.route(`**${INDEX}`, async (route) => {
    const response = await route.fetch();
    const index = await response.json();
    await route.fulfill({ response, json: { ...index, format: index.format + 1 } });
  });
  await opened(page, hintLink(), HINT);
  await openSettings(page);
  await expect(why(page)).toHaveText(UPDATED);
});

test("the connection coming back asks again for a sound file that failed", async ({ page }) => {
  const asked = soundFiles(page);
  await failingOnce(page, `**${BODY}`);
  await atHint(page);
  await openSettings(page);
  await expect(why(page)).toHaveText(FAILED);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(why(page)).toBeHidden();
  await expect.poll(() => asked, POLL).toEqual([INDEX, BANK, ...BODIES, INDEX, BODY]);
});

test("a body gone missing has the game's index asked for again, and the body the new index names is asked for", async ({
  page,
}) => {
  const asked = soundFiles(page);
  const site = (file) => new URL(`../../public${file}`, import.meta.url);
  const index = JSON.parse(readFileSync(site(INDEX), "utf8"));
  const [renamed, moved] = [
    "/sounds/ao/banks/E1SNDFX.ffffffffffff.json",
    "/sounds/ao/ffffffffffff.vb",
  ];
  let indexes = 0;
  await page.route(`**${INDEX}`, (route) =>
    ++indexes === 1
      ? route.continue()
      : route.fulfill({ json: { ...index, banks: { ...index.banks, E1SNDFX: renamed.slice(1) } } }),
  );
  await page.route(`**${renamed}`, (route) =>
    route.fulfill({
      contentType: "application/json",
      body: readFileSync(site(BANK), "utf8").replaceAll(BODY.slice(1), moved.slice(1)),
    }),
  );
  await page.route(`**${BODY}`, (route) => route.abort());
  await page.route(`**${moved}`, (route) => route.fulfill({ body: readFileSync(site(BODY)) }));
  await atHint(page);
  await expect.poll(() => asked, POLL).toEqual([INDEX, BANK, ...BODIES, INDEX, renamed, moved]);
});

test("a kept setting makes no context until the page hears a press, and a voice starts after it", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await at(page, FAR, HINT);
  await ticksOn(page, 10);
  expect(await audioState(page)).toBe("none");
  expect(await page.evaluate(() => window.__audio.voiceCounts())).toEqual({});
  await page.mouse.move(...ASIDE);
  await page.mouse.down();
  const made = () => [window.__audio.audioState(), window.__audio.audio()?.context.sampleRate];
  expect(await page.evaluate(made)).toEqual(["running", 44100]);
  await page.mouse.up();
  await expect.poll(() => started(page), POLL).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("a press of Escape, which carries no leave to play, makes no context, and the next key makes one", async ({
  page,
}) => {
  const read = await bare(page);
  const state = () => read(`import("/js/ui/audio.js").then((audio) => audio.audioState())`);
  await seeded(page);
  await page.goto(hintLink());
  await expect
    .poll(() => read(`document.querySelectorAll("#pathBtns button").length`), POLL)
    .toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  expect(await state()).toBe("none");
  await page.keyboard.press("g");
  expect(await state()).toBe("running");
});

test("a key pressed in an open dialog wakes a kept setting's sound", async ({ page }) => {
  await atHint(page);
  await openSettings(page);
  await expect(page.locator("#settingsOverlay")).toHaveClass(/open/);
  expect(await audioState(page)).toBe("none");
  await page.keyboard.press("a");
  expect(await audioState(page)).toBe("running");
});

test("the setting switched on in its row wakes the sound and asks for its files, with no press after it", async ({
  page,
}) => {
  const asked = soundFiles(page);
  await atHint(page, { sound: false });
  await page.click("#settingsBtn");
  expect(await audioState(page)).toBe("none");
  await page.check("#sSound");
  expect(await audioState(page)).toBe("running");
  await expect.poll(() => asked, POLL).toEqual([INDEX, BANK, ...BODIES]);
  await closeSettings(page);
  await expect.poll(() => started(page), POLL).toBeGreaterThan(0);
});

test("the setting switched off cuts what sounds and starts no more", async ({ page }) => {
  await atHint(page);
  await woken(page);
  const { before, after } = await acted(page, "sSound");
  expect(before.sounding).toBeGreaterThan(0);
  expect(after.sounding).toBe(0);
  expect(after.cut - before.cut).toBe(before.sounding);
  await ticksOn(page, 30);
  expect(await started(page)).toBe(after.started);
});

test("the effects' voices are cut as the Objects toggle stops the clock", async ({ page }) => {
  await atHint(page);
  await woken(page);
  const { before, after } = await acted(page, "tObjects");
  expect(await page.evaluate(() => window.__motion.motionRunning())).toBe(false);
  expect(before.sounding).toBeGreaterThan(0);
  expect(after.sounding).toBe(0);
  expect(after.cut - before.cut).toBe(before.sounding);
});

test("in edit mode the voices sounding are cut and none starts, until it is left", async ({
  page,
}) => {
  await atHint(page, { editObjects: true });
  await armed(page);
  await woken(page);
  const { before, after } = await acted(page, "edit");
  expect(after.sounding).toBe(0);
  expect(after.cut).toBeGreaterThan(before.cut);
  await ticksOn(page, 30);
  expect(await started(page)).toBe(after.started);
  await page.keyboard.press("e");
  await expect.poll(() => started(page), POLL).toBeGreaterThan(after.started);
});

test("no voice is started on a context at rest", async ({ page }) => {
  await atHint(page);
  await woken(page);
  await page.evaluate(() => window.__audio.audio().context.suspend());
  const before = await started(page);
  await ticksOn(page, 30);
  expect(await started(page)).toBe(before);
  expect(await audioState(page)).toBe("suspended");
});

test("a hidden tab leaves the context suspended, and a return resumes it", async ({ page }) => {
  await atHint(page);
  await woken(page);
  await page.evaluate(() => {
    window.__woken = window.__audio.audio();
  });
  await seen(page, true);
  expect((await effects(page)).sounding).toBe(0);
  await page.waitForFunction(() => window.__audio.audioState() === "suspended", null, POLL);
  const before = await started(page);
  await seen(page, false);
  await page.waitForFunction(() => window.__audio.audioState() === "running", null, POLL);
  expect(await page.evaluate(() => window.__audio.audio() === window.__woken)).toBe(true);
  await expect.poll(() => started(page), POLL).toBeGreaterThan(before);
});

test("a tab hidden and shown again before its context rests is left running", async ({ page }) => {
  await atHint(page);
  await woken(page);
  await seen(page, true, false);
  await rested(page);
  expect(await audioState(page)).toBe("running");
});

test("a tab shown again leaves at rest a context whose setting is off, and the setting's switch wakes it", async ({
  page,
}) => {
  await atHint(page);
  await woken(page);
  await acted(page, "sSound");
  await seen(page, true);
  await page.waitForFunction(() => window.__audio.audioState() === "suspended", null, POLL);
  await seen(page, false);
  await rested(page);
  expect(await audioState(page)).toBe("suspended");
  await page.evaluate(() => document.getElementById("sSound").click());
  await page.waitForFunction(() => window.__audio.audioState() === "running", null, POLL);
});

test("a tab hidden and shown where no context was made makes none, and is no error", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await atHint(page);
  await seen(page, true);
  await rested(page);
  await seen(page, false);
  await ticksOn(page, 2);
  expect(await audioState(page)).toBe("none");
  expect(errors).toEqual([]);
});

// each state the row gives a reason for, with what a visit kept, the key that brings the state
// about and what then stands
const STATES = [
  { state: "an embed", link: EMBED, line: "Not played in an embedded map." },
  { state: "a release", link: EUROPE, line: "Only the release the map is built on plays sound." },
  { state: "a browser with no sound", unheard: true, line: "This browser plays no sound." },
  {
    state: "the world graph",
    key: "v",
    stands: "body.graph",
    line: "Silent while the world graph is up.",
  },
  {
    state: "edit mode",
    kept: { editObjects: true },
    key: "e",
    stands: "body.editing",
    line: "Silent in edit mode.",
  },
  { state: "a map of markers", key: "o", line: "Silent while “Objects as themselves” is off." },
  {
    state: "reduced motion",
    kept: { reduceMotion: true },
    line: "Silent while motion is reduced.",
  },
  {
    state: "a still map",
    kept: { animate: false },
    line: "Silent while “Animate the objects” is off.",
  },
  { state: "a view zoomed far out", link: hintLink("0.10"), line: "Silent this far zoomed out." },
];
for (const { state, link = hintLink(), place = HINT, kept, unheard, key, stands, line } of STATES)
  test(`the setting's row says why nothing sounds in ${state}`, async ({ page }) => {
    if (unheard) await page.addInitScript(() => delete window.AudioContext);
    await opened(page, link, place, kept);
    if (key) await page.keyboard.press(key);
    if (stands) await page.waitForSelector(stands);
    await openSettings(page);
    await expect(why(page)).toHaveText(line);
  });

test("the setting's row gives no reason where the hum can be heard, nor with the setting off", async ({
  page,
}) => {
  await opened(page, hintLink(), HINT, { animate: false });
  await page.click("#settingsBtn");
  await expect(why(page)).not.toBeHidden();
  await page.check("#sAnimate");
  await expect(why(page)).toBeHidden();
  await page.uncheck("#sAnimate");
  await expect(why(page)).not.toBeHidden();
  await page.uncheck("#sSound");
  await expect(why(page)).toBeHidden();
});

test("the row's line follows the clock as the system's answer on motion stops it under the open dialog", async ({
  page,
}) => {
  await atHint(page);
  await page.click("#settingsBtn");
  await expect(why(page)).toBeHidden();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(why(page)).toHaveText("Silent while motion is reduced.");
});

// the rate the hum is rendered at
const RATE = 44100;

test("the hum a pass hears of a hint fly reaches the destination as its body along a line, by each voice's rate and gain and the zoom's", async ({
  page,
}) => {
  await opened(page, hintLink("0.50"), HINT, { sound: false });
  await settleArtwork(page);
  const got = await page.evaluate(
    async ([hint, RATE]) => {
      const u = (m) => new URL("js/" + m, location.href).href;
      const st = await import(u("data/state.js"));
      const audio = await import(u("ui/audio.js"));
      const mixed = await import(u("chrome/soundmix.js"));
      const { bankOf } = await import(u("model/soundcards.js"));
      const spu = await import(u("engine/spu.js"));
      const { SOUND_GRID } = await import(u("config.js"));
      const render = await import(u("painter/render.js"));
      const spriteart = await import(u("painter/spriteart.js"));
      const { stepped } = await import(u("painter/spritepaint.js"));
      const sounds = await (await fetch("sounds_ao.json")).json();
      const named = bankOf(sounds, st.state.lvl, st.state.path);
      const bank = await (await fetch(sounds.banks[named])).json();
      const grids = new Map(),
        buffers = new Map();
      for (const file of mixed.bodyFiles(sounds, bank, ["HintFly"])) {
        const bytes = new Uint8Array(await (await fetch(file)).arrayBuffer());
        grids.set(file, spu.grid(bytes, SOUND_GRID));
        buffers.set(file, mixed.bodyBuffer(bytes));
      }
      const deadline = Date.now() + 4000;
      const t = st.state.path.tlvs.find(
        (o) => o.name === "HintFly" && o.x1 === hint.x1 && o.y1 === hint.y1,
      );
      let was;
      for (;;) {
        render.draw();
        was = stepped.get(spriteart.paintedSprites.get(t)[0]);
        if (was) break;
        if (Date.now() > deadline) throw new Error("no frame of the running clock");
        await new Promise(requestAnimationFrame);
      }
      const [record] = spriteart.paintedSprites.get(t);
      const cv = document.getElementById("cv");
      const { x, y, z } = st.state.cam;
      const scene = {
        view: { x, y, w: cv.clientWidth / z, h: cv.clientHeight / z, z },
        path: st.state.path,
        layout: st.LAYOUT,
        sounds,
        bank,
        buffers,
      };
      const context = new OfflineAudioContext(2, RATE, RATE);
      const mix = audio.mixer(context, { level: 1 });
      const memo = mixed.newMemo(),
        twin = mixed.newMemo();
      const line = new Float32Array(RATE);
      let voices = 0,
        started = 0;
      for (let tick = 1; tick <= 8; tick++) {
        const frame = new Map([[record, { ...was, tick }]]);
        for (const v of mixed.voices(mixed.hear(frame, was.cam, twin).heard, sounds, bank)) {
          const grid = grids.get(v.file);
          const from = (tick * RATE) / 30;
          for (let n = 0; Math.floor(n * v.rate) + 1 < grid.length; n++) {
            const at = n * v.rate,
              whole = Math.floor(at);
            line[from + n] +=
              z * v.left * (grid[whole] + (at - whole) * (grid[whole + 1] - grid[whole]));
          }
          voices++;
        }
        started += mixed.soundPass(mix, memo, { ...scene, stepped: frame }, tick / 30).started;
      }
      const out = await context.startRendering();
      const [left, right] = [out.getChannelData(0), out.getChannelData(1)];
      let off = 0,
        apart = 0,
        peak = 0;
      for (let n = 0; n < RATE; n++) {
        off = Math.max(off, Math.abs(left[n] - line[n]));
        apart = Math.max(apart, Math.abs(left[n] - right[n]));
        peak = Math.max(peak, Math.abs(line[n]));
      }
      return { z, voices, started, off, apart, peak, counts: mix.counts().effects };
    },
    [HINT, RATE],
  );
  expect(got.z).toBe(0.5);
  expect(got.voices).toBeGreaterThan(1);
  expect(got.started).toBe(got.voices);
  expect(got.counts.started).toBe(got.voices);
  expect(got.peak).toBeGreaterThan(0.01);
  expect(got.off).toBeLessThan(1e-6);
  expect(got.apart).toBe(0);
});
