import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { POLL, settle, trackErrors } from "./helpers.js";
import {
  ASIDE,
  CAMPS,
  EMBED,
  EUROPE,
  HINT,
  at,
  atHint,
  audioState,
  closeSettings,
  hintLink,
  opened,
  openSettings,
  started,
  ticksOn,
  why,
} from "./soundhelpers.js";

// the file of a bank a game's committed index names, by its path on the site
const bankFile = (game, bank) =>
  "/" +
  JSON.parse(readFileSync(new URL(`../../public/sounds_${game}.json`, import.meta.url), "utf8"))
    .banks[bank];
// the Free-Fire Zone's index, its bank's file, the body of its hint fly's hum, its Mudokons' chant
// and its Bats' squeak
const INDEX = "/sounds_ao.json",
  BANK = bankFile("ao", "E1SNDFX"),
  BODY = "/sounds/ao/e65f2a6fe42f.vb",
  CHANT = "/sounds/ao/22c392494b91.seq",
  SQUEAK = "/sounds/ao/d7f697cb5a80.seq";
// the bodies that bank plays of what the path's records ask for, in the order the path asks for
// them: the sleeping Sligs' two snores and their Zs' pop, the scrubbers' two strokes, the Sligs'
// step and turn, the Bats' call, the hum's, then the UXBs' and the Mines' ticks, the portals' coo,
// the one the chant's notes key and the two the squeak's, and the Scrabs' step and howl, the bombs'
// hum and the motion detector's blip of the level's sixth path, which the path asks for besides
const SLEEPS = [
    "/sounds/ao/d8c303adc159.vb",
    "/sounds/ao/75128317266f.vb",
    "/sounds/ao/a4af74202e97.vb",
  ],
  STROKES = ["/sounds/ao/200da8a7f69b.vb", "/sounds/ao/83b7c4d0fca9.vb"],
  STEPS = ["/sounds/ao/e316226b5ae8.vb", "/sounds/ao/2ddd2323c62e.vb"],
  CALL = "/sounds/ao/346c7aed69aa.vb",
  TICKS = ["/sounds/ao/98d040cbc914.vb", "/sounds/ao/c26623e8284f.vb"],
  COO = "/sounds/ao/8e0773e51058.vb",
  OHM = "/sounds/ao/c02407b94567.vb",
  NOTES = ["/sounds/ao/5c287a9a625e.vb", "/sounds/ao/1aea1d2b3812.vb"];
const BODIES = [...SLEEPS, ...STROKES, ...STEPS, CALL, BODY, ...TICKS, COO, OHM, ...NOTES],
  CRIES = ["/sounds/ao/26b73cf99a36.vb", "/sounds/ao/e86d0498dadd.vb"],
  ORB = "/sounds/ao/bd716604cb49.vb",
  BLIP = "/sounds/ao/53dadcc3cf51.vb";
// a Monsaic Lines hint fly, whose level's bank plays the other body, and the cooing of its path's doves
const OTHER = { game: "AO", level: "L1", path: 5, x1: 2478, y1: 722 };
const OTHER_BANK = bankFile("ao", "MLSNDFX"),
  OTHER_BODY = "/sounds/ao/70dce2fd71b6.vb",
  COOING = "/sounds/ao/c7b24d034ac7.seq",
  COOS = [
    "/sounds/ao/3b07e6bc6393.vb",
    "/sounds/ao/8627010fc720.vb",
    "/sounds/ao/10c0aa090c07.vb",
    "/sounds/ao/9fbe4dad7aa7.vb",
    "/sounds/ao/fb360a9093df.vb",
    "/sounds/ao/2688508321f9.vb",
    "/sounds/ao/567dbe746694.vb",
    "/sounds/ao/8adcb8b478db.vb",
    "/sounds/ao/6646c7fb16ce.vb",
    "/sounds/ao/e0d8bee4e85f.vb",
  ];
// a path of the Barracks' ender's
const ENDER = { game: "AE", level: "BA", path: 11 };
const EXODDUS_INDEX = "/sounds_ae.json",
  CAMPS_BANK = bankFile("ae", "BARRACKS"),
  ENDER_BANK = bankFile("ae", "BAENDER"),
  GREEN_TICK = "/sounds/ae/e8ae0d059b73.vb",
  RED_TICK = "/sounds/ae/2af77889bef7.vb",
  CAMPS_STROKES = ["/sounds/ae/3bb4b43bf0f9.vb", "/sounds/ae/8fe6a1510192.vb"],
  CAMPS_LINES = ["/sounds/ae/6eac13be32b6.vb", "/sounds/ae/c739a80a5ec8.vb"],
  CAMPS_ORB = "/sounds/ae/bd716604cb49.vb",
  CAMPS_COO = "/sounds/ae/abc7219bd36a.vb",
  EXODDUS_SLEEPS = [
    "/sounds/ae/298ccf385403.vb",
    "/sounds/ae/d352169d86a8.vb",
    "/sounds/ae/6af48d4205f1.vb",
  ],
  EXODDUS_STEPS = ["/sounds/ae/7a41749c0bcc.vb", "/sounds/ae/80679c47f01e.vb"],
  EXODDUS_LOADS = ["/sounds/ae/5c890a2c7b4e.vb", "/sounds/ae/f953f5e5d9e4.vb"],
  EXODDUS_WORDS = [
    "/sounds/ae/f7f8c6254e6f.vb",
    "/sounds/ae/d91988ca3ccd.vb",
    "/sounds/ae/d14b14e704ee.vb",
    "/sounds/ae/34a2ada89c28.vb",
  ],
  EXODDUS_SQUEAK = "/sounds/ae/617e4d83830b.vb",
  EXODDUS_BLIP = "/sounds/ae/546ddd396871.vb",
  EXODDUS_CHUCKLES = ["/sounds/ae/4a8c320e9740.vb", "/sounds/ae/b99d531e4aaa.vb"],
  EXODDUS_PACE = "/sounds/ae/ff355794729a.vb",
  EXODDUS_LEAF = "/sounds/ae/31b520f5f90d.vb";
const FAILED = "A sound file did not load. Switch this off and on to try again.";
const UPDATED = "The map has been updated. Reload the page to hear its sounds.";

// every sound file a page asks for, by its path, from before it is opened
function soundFiles(page) {
  const asked = [];
  page.on("request", (r) => {
    const { pathname } = new URL(r.url());
    if (/^\/sounds[_/]/.test(pathname)) asked.push(pathname);
  });
  return asked;
}

// a file of a kind that fails the first time it is asked for, or comes as bytes that are none of its,
// once a request it is to fail after has been made
async function failingOnce(page, glob, garbled = false, after = null) {
  let failed = false;
  await page.route(glob, async (route) => {
    if (failed) return route.continue();
    failed = true;
    await after;
    return garbled ? route.fulfill({ body: "no sample body" }) : route.abort();
  });
}
// the request for the last file the hint fly's path asks for, the body of the squeak's second note
const lastAsked = (page) =>
  Promise.all([OHM, NOTES[1]].map((file) => page.waitForRequest(`**${file}`)));
// what was asked for, the bodies the path's two sequences' notes key, which are asked for as each
// sequence's bytes land, in the order the path names them, where the first of them was asked for
const KEYED = [OHM, ...NOTES];
function named(asked) {
  const at = asked.findIndex((file) => KEYED.includes(file));
  const rest = asked.filter((file) => !KEYED.includes(file));
  const keyed = asked
    .filter((file) => KEYED.includes(file))
    .sort((a, b) => KEYED.indexOf(a) - KEYED.indexOf(b));
  return at < 0 ? asked : [...rest.slice(0, at), ...keyed, ...rest.slice(at)];
}

// a path left and come back to, the view where it was
async function awayAndBack(page) {
  await page.evaluate(() => {
    location.hash = "#AO/E1/6";
  });
  await settle(page, { ...HINT, path: 6 });
  await page.goBack();
  await settle(page, HINT);
}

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
  await expect.poll(() => asked, POLL).toContain(COOS.at(-1));
  await page.goBack();
  await settle(page, HINT);
  await ticksOn(page, 5);
  expect(named(asked)).toEqual([
    INDEX,
    BANK,
    CHANT,
    SQUEAK,
    ...BODIES,
    ...CRIES,
    ORB,
    BLIP,
    OTHER_BANK,
    COOING,
    OTHER_BODY,
    ...COOS,
  ]);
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
      ...EXODDUS_LOADS,
      ...EXODDUS_WORDS,
      EXODDUS_SQUEAK,
      EXODDUS_BLIP,
      ...EXODDUS_CHUCKLES,
      EXODDUS_PACE,
      EXODDUS_LEAF,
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
      ...EXODDUS_LOADS,
      ...EXODDUS_WORDS,
      EXODDUS_SQUEAK,
      EXODDUS_BLIP,
      ...EXODDUS_CHUCKLES,
      EXODDUS_PACE,
      EXODDUS_LEAF,
      RED_TICK,
      CAMPS_BANK,
      ...CAMPS_STROKES,
      ...CAMPS_LINES,
      CAMPS_ORB,
      GREEN_TICK,
      CAMPS_COO,
    ]);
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

for (const [what, glob, file, garbled] of [
  ["the index that fails", "**/sounds_ao.json", INDEX, false],
  ["a bank's file that fails", `**${BANK}`, BANK, false],
  ["a bank's file that comes as no bank's", `**${BANK}`, BANK, true],
  ["a body that fails", `**${BODY}`, BODY, false],
  ["a body that comes as no body", `**${BODY}`, BODY, true],
  ["a sequence's file that fails", `**${SQUEAK}`, SQUEAK, false],
  ["a sequence's file that comes as no sequence", `**${SQUEAK}`, SQUEAK, true],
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
      `/${tone.file}` === BODY ? { ...tone, adsr1: 0x81af } : tone,
    );
    await route.fulfill({ response, json: held });
  });
  const asked = soundFiles(page);
  await atHint(page);
  await ticksOn(page, 5);
  await expect
    .poll(() => named(asked).filter((f) => f.endsWith(".vb")), POLL)
    .toEqual([...SLEEPS, ...STROKES, ...STEPS, CALL, ...TICKS, COO, OHM, ...NOTES]);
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
  await failingOnce(page, `**${BODY}`, false, lastAsked(page));
  await atHint(page);
  await openSettings(page);
  await expect(why(page)).toHaveText(FAILED);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(why(page)).toBeHidden();
  await expect
    .poll(() => named(asked), POLL)
    .toEqual([INDEX, BANK, CHANT, SQUEAK, ...BODIES, INDEX, BODY]);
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
  const last = lastAsked(page);
  await page.route(`**${BODY}`, async (route) => {
    await last;
    await route.abort();
  });
  await page.route(`**${moved}`, (route) => route.fulfill({ body: readFileSync(site(BODY)) }));
  await atHint(page);
  await expect
    .poll(() => named(asked), POLL)
    .toEqual([INDEX, BANK, CHANT, SQUEAK, ...BODIES, INDEX, renamed, moved]);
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
  await expect.poll(() => named(asked), POLL).toEqual([INDEX, BANK, CHANT, SQUEAK, ...BODIES]);
  await closeSettings(page);
  await expect.poll(() => started(page), POLL).toBeGreaterThan(0);
});
