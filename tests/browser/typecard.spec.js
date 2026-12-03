import { expect, test } from "@playwright/test";
import { POLL, settle, trackErrors } from "./helpers.js";

// the Free-Fire Zone, whose hint flies hum and whose UXBs tick through the Stock Yards' bank
const ZONE = { game: "AO", level: "E1", path: 1 };
const HUM = "/sounds/ao/e65f2a6fe42f.vb",
  RED = "/sounds/ao/c26623e8284f.vb";
const CIRCLING = "AO HintFly circling E1SNDFX",
  SPELLING = "AO HintFly spelling E1SNDFX",
  RED_TICK = "AO UXB red E1SNDFX",
  GREEN_TICK = "AO UXB green E1SNDFX";

// a body of silence that keeps a voice sounding for the five seconds the hum's rate plays it in,
// its last block ending the voice
const BLOCKS = 1969;
const LONG = Buffer.alloc(16 * BLOCKS);
LONG[16 * (BLOCKS - 1) + 1] = 1;
// a body of silence that goes round, which only a key-off ends
const ROUND = Buffer.from([0, 6, ...Array(14).fill(0), 0, 3, ...Array(14).fill(0)]);

// the card of a type opened where the page stands, the page's audio module in reach
async function opened(page, type) {
  await page.evaluate(async (type) => {
    window.__audio = await import(new URL("js/ui/audio.js", location.href).href);
    window.dispatchEvent(new CustomEvent("typecard-open", { detail: { type } }));
  }, type);
  await expect(page.locator("#typeCardOverlay")).toHaveClass(/open/);
}

// a visit with Sound effects on the map off and the folds it kept, at a place with a card open
async function card(page, type, { folds = null, at = ZONE, hash = "/#AO/E1/1" } = {}) {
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

test("a card opened before the sounds' catalogue is in shows its Sounds as it lands", async ({
  page,
}) => {
  let land;
  const landed = new Promise((done) => (land = done));
  await page.route("**/soundcards.json", async (route) => {
    await landed;
    await route.continue();
  });
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await opened(page, "HintFly");
  await expect(page.locator("#typeCardOverlay .tc-sounds")).toHaveCount(0);
  land();
  await expect(page.locator(".tc-sounds summary")).toHaveText("Sounds · 2 in Oddysee");
});

const sound = (page, key) => page.locator(`[data-sound="${key}"]`);
const preview = (page) =>
  page.evaluate(
    () => window.__audio.voiceCounts().preview ?? { started: 0, cut: 0, ended: 0, sounding: 0 },
  );
const ducked = (page) => page.evaluate(() => window.__audio.ducked());
const hidden = (page, on) =>
  page.evaluate((on) => {
    for (const [key, value] of Object.entries({
      hidden: on,
      visibilityState: on ? "hidden" : "visible",
    }))
      Object.defineProperty(document, key, { configurable: true, get: () => value });
    document.dispatchEvent(new Event("visibilitychange"));
  }, on);
const line = (page) => page.locator(".sl-why");

// the circling hum pressed on its card, its body one that holds its voice sounding
async function humming(page) {
  await page.route(`**${HUM}`, (route) => route.fulfill({ body: LONG }));
  await card(page, "HintFly", { folds: { sounds: true } });
  await sound(page, CIRCLING).click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
}

test("a card's Sounds stand closed, and once opened stay open across a reload", async ({
  page,
}) => {
  await card(page, "UXB");
  const fold = page.locator(".tc-sounds");
  await expect(fold).toHaveJSProperty("open", false);
  await fold.locator("summary").click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("owm:folds")), POLL)
    .toBe('{"sounds":true}');
  await page.reload();
  await settle(page, ZONE);
  await opened(page, "UXB");
  await expect(page.locator(".tc-sounds")).toHaveJSProperty("open", true);
});

test("Tab reaches a card's Sounds from its close button", async ({ page }) => {
  await card(page, "UXB");
  await expect(page.locator("#typeCardClose")).toBeFocused();
  // the Sounds join the card as the catalogue lands, which may be after the card opens
  await expect(page.locator(".tc-sounds > summary")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.locator(".tc-sounds > summary")).toBeFocused();
});

test("a card's Sounds show the list its model says from the place in view", async ({ page }) => {
  await card(page, "HintFly", {
    folds: { sounds: true },
    at: { game: "AO", level: "D7", path: 11 },
    hash: "/#AO/D7/11",
  });
  await expect(sound(page, CIRCLING)).toBeVisible();
  const said = await page.evaluate(async () => {
    const at = (file) => import(new URL(`js/${file}`, location.href).href);
    const [m, { state }, { loadSounds }, { pristineLevels }] = await Promise.all(
      ["model/soundcards.js", "data/state.js", "data/data.js", "data/edits.js"].map(at),
    );
    const offer = m.cardSounds(
      m.cardsOf("AO", "HintFly"),
      await loadSounds("AO"),
      pristineLevels(state.data),
      "HintFly",
      state.lvl,
      state.path,
    );
    const want = m.cardList("AO", "HintFly", offer).map(({ name, note, sounds }) => ({
      name,
      note,
      sounds: sounds.map(({ key, label, as, title, notes }) => ({
        key,
        text: [label, as].filter(Boolean).join(" "),
        title,
        notes,
      })),
    }));
    const text = (id) => document.getElementById(id)?.textContent;
    const told = [];
    const got = [...document.querySelectorAll(".sl-group")].map((group) => ({
      name: text(group.getAttribute("aria-labelledby")),
      note: group.querySelector(":scope > .sl-note")?.textContent ?? null,
      sounds: [...group.querySelectorAll(".sl-play")].map((b) => {
        const shared = group.querySelector(":scope > .sl-note")?.textContent;
        const described = (b.getAttribute("aria-describedby") ?? "").split(" ").map(text);
        if (described.includes(shared)) told.push(b.dataset.sound);
        return {
          key: b.dataset.sound,
          text: b.textContent.slice(1),
          title: b.title,
          notes: described.filter((n) => n && n !== shared).flatMap((n) => n.split(" · ")),
        };
      }),
    }));
    return { want, got, told };
  });
  expect(said.got).toEqual(said.want);
  expect(said.told).toHaveLength(2);
});

test("a sound with no note is described by nothing, the game's word its title alone", async ({
  page,
}) => {
  await page.route("**/soundcards.json", async (route) => {
    const held = await (await route.fetch()).json();
    for (const entry of held.AO.HintFly.sounds) delete entry.map;
    await route.fulfill({ json: held });
  });
  await card(page, "HintFly", { folds: { sounds: true } });
  await expect(sound(page, CIRCLING)).toHaveAccessibleDescription("");
  const quiet = (b) => document.getElementById(b.getAttribute("aria-describedby"))?.textContent;
  await expect.poll(() => sound(page, CIRCLING).evaluate(quiet)).toBe("");
  await expect(sound(page, CIRCLING)).toHaveAttribute("title", "HintFly");
});

test("a card's list kept for a place is listed again from another place by that place's offer", async ({
  page,
}) => {
  await card(page, "HintFly", { folds: { sounds: true } });
  await expect(sound(page, CIRCLING)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.evaluate(() => (location.hash = "#AO/D7/11"));
  await settle(page, { game: "AO", level: "D7", path: 11 });
  await opened(page, "HintFly");
  await expect(page.locator(".sl-group > .sl-note")).toHaveText(
    "silent in Scrabania Escape, as in the game",
  );
});

test("a card's list kept for a place stands at once there after another place's has been listed", async ({
  page,
}) => {
  await card(page, "HintFly", { folds: { sounds: true } });
  await expect(sound(page, CIRCLING)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.evaluate(() => (location.hash = "#AO/D7/11"));
  await settle(page, { game: "AO", level: "D7", path: 11 });
  await opened(page, "HintFly");
  await expect(page.locator(".sl-group > .sl-note")).not.toBeEmpty();
  await page.keyboard.press("Escape");
  await page.evaluate(() => (location.hash = "#AO/E1/1"));
  await settle(page, ZONE);
  const buttons = await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("typecard-open", { detail: { type: "HintFly" } }));
    return document.querySelectorAll("#typeCardOverlay .sl-sound button").length;
  });
  expect(buttons).toBeGreaterThan(0);
});

test("a card's list kept for a place lists by its game's index once that is asked for again", async ({
  page,
}) => {
  let asked = 0;
  await page.route("**/sounds_ao.json", async (route) => {
    const response = await route.fetch();
    const index = await response.json();
    const { in: keyed, silent } = index.sounds.HintFly;
    if (asked++)
      index.sounds.HintFly = {
        ...index.sounds.HintFly,
        in: [],
        silent: [...keyed, ...silent].sort(),
      };
    await route.fulfill({ response, json: index });
  });
  await card(page, "HintFly", { folds: { sounds: true } });
  await expect(sound(page, CIRCLING)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.evaluate(async () => {
    const data = await import(new URL("js/data/data.js", location.href).href);
    await data.refreshSounds(await data.loadSounds("AO"));
  });
  await opened(page, "HintFly");
  await expect(
    page.locator(".sl-sound", { hasText: "While it circles" }).locator(".sl-note"),
  ).toHaveText("Called for, but no level's sounds hold it");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("a card's Sounds say they are loading until their files are in", async ({ page }) => {
  let land;
  const landed = new Promise((done) => (land = done));
  await page.route("**/sounds_ao.json", async (route) => {
    await landed;
    await route.continue();
  });
  await card(page, "HintFly", { folds: { sounds: true } });
  await expect(line(page)).toHaveText("Loading sounds…");
  land();
  await expect(sound(page, CIRCLING)).toBeVisible();
  await expect(line(page)).toHaveText("");
});

test("a card whose game's index is of a format other than the page's says the map has been updated", async ({
  page,
}) => {
  await page.route("**/sounds_ao.json", async (route) => {
    const response = await route.fetch();
    const index = await response.json();
    await route.fulfill({ response, json: { ...index, format: index.format + 1 } });
  });
  await card(page, "HintFly", { folds: { sounds: true } });
  await expect(line(page)).toHaveText(
    "The map has been updated. Reload the page to hear its sounds.",
  );
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("a bank's file that does not come leaves its sounds listed and marked, and a press asks for it again and plays", async ({
  page,
}) => {
  let failing = true;
  await page.route("**/sounds/ao/banks/E1SNDFX.*.json", (route) =>
    failing ? route.fulfill({ status: 500, body: "" }) : route.continue(),
  );
  await page.route(`**${HUM}`, (route) => route.fulfill({ body: LONG }));
  await card(page, "HintFly", { folds: { sounds: true } });
  const circling = sound(page, CIRCLING);
  await expect(circling).toHaveAccessibleDescription(
    /This sound did not load\. Press it to try again\./,
  );
  failing = false;
  await circling.click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await expect(circling).not.toHaveAccessibleDescription(/did not load/);
});

test("a press of a sound whose bank's file did not come wakes the page's sound ahead of asking for the file again", async ({
  page,
}) => {
  let failing = true;
  let land;
  const landed = new Promise((done) => (land = done));
  await page.route("**/sounds/ao/banks/E1SNDFX.*.json", async (route) => {
    if (failing) return route.fulfill({ status: 500, body: "" });
    await landed;
    await route.continue();
  });
  await page.route(`**${HUM}`, (route) => route.fulfill({ body: LONG }));
  await card(page, "HintFly", { folds: { sounds: true } });
  const circling = sound(page, CIRCLING);
  await expect(circling).toHaveAccessibleDescription(/did not load/);
  failing = false;
  await circling.click();
  await expect.poll(() => page.evaluate(() => window.__audio.audioState()), POLL).toBe("running");
  expect((await preview(page)).started).toBe(0);
  land();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("a card seen while the map holds an edit voices its sounds by the levels as they shipped", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "owm:edits",
      JSON.stringify({ AO: { "D7/11": { objects: { "HintFly@326,2161": { removed: true } } } } }),
    ),
  );
  await card(page, "HintFly", {
    folds: { sounds: true },
    at: { game: "AO", level: "D7", path: 11 },
    hash: "/#AO/D7/11",
  });
  await expect(page.locator(".sl-group > .sl-note")).toHaveText(
    "silent in Scrabania Escape, as in the game",
  );
});

test("on a release a card's Sounds say none plays, and ask for no sound", async ({ page }) => {
  const asked = [];
  page.on("request", (r) => /\/sounds[_/]/.test(r.url()) && asked.push(r.url()));
  await card(page, "UXB", {
    folds: { sounds: true },
    at: { game: "AO", level: "R1", path: 15 },
    hash: "/#AO/R1/15/9781/786/1.00/jp",
  });
  await expect(page.locator(".tc-sounds > summary")).toHaveText("Sounds · none on Japan");
  await expect(line(page)).toHaveText("Sounds play on the release the map is built on.");
  expect(await page.locator(".sl-play").count()).toBe(0);
  expect(asked).toEqual([]);
});

test("a press with Sound effects on the map off plays the sound on the preview bus", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await humming(page);
  await expect(sound(page, CIRCLING)).toHaveAttribute("aria-pressed", "true");
  await expect(sound(page, CIRCLING).locator(".sl-glyph")).toHaveText("\u25A0");
  expect(await page.evaluate(() => window.__audio.audioState())).toBe("running");
  expect(await preview(page)).toMatchObject({ started: 1, cut: 0 });
  expect(errors).toEqual([]);
});

test("a press ducks the map's effects beneath it", async ({ page }) => {
  await humming(page);
  expect(await ducked(page)).toBe(true);
});

test("a press plays on the preview bus the voice its bank gives, its frames at the card's level through the graph", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      (window.__started ??= []).push(this.buffer);
      return start.apply(this, args);
    };
  });
  await card(page, "UXB", {
    folds: { sounds: true },
    at: { game: "AO", level: "R1", path: 15 },
    hash: "/#AO/R1/15",
  });
  await sound(page, "AO UXB red RFSNDFX").click();
  await expect.poll(async () => (await preview(page)).started, POLL).toBe(1);
  const { played, want, drawn, heard } = await page.evaluate(async () => {
    const at = (file) => import(new URL(`js/${file}`, location.href).href);
    const [soundmix, data, { cardsOf }, { HERTZ }, { PREVIEW, mixer }, { SOUND_GAIN }] =
      await Promise.all(
        [
          "chrome/soundmix.js",
          "data/data.js",
          "model/soundcards.js",
          "engine/spu.js",
          "ui/audio.js",
          "config.js",
        ].map(at),
      );
    const [red] = cardsOf("AO", "UXB");
    const sounds = await data.loadSounds("AO");
    const request = { sounds, bank: await data.loadBank(sounds, "RFSNDFX"), calls: red.calls };
    const { level, voices } = soundmix.pressVoices(request, () => 0);
    const [voice] = voices;
    const { rate, left, right, wet } = voice;
    const frames = soundmix.pressFrames(voice, await data.loadBytes(voice.file));
    const buffer = window.__started.at(-1);
    const samples = buffer.getChannelData(0);
    const played = window.__audio.playedOn("preview");
    const context = new OfflineAudioContext(2, buffer.length, buffer.sampleRate);
    const bus = mixer(context, { level: SOUND_GAIN }).bus(PREVIEW);
    bus.level(played.level);
    bus.play({
      buffer,
      rate: played.rate,
      left: played.left,
      right: played.right,
      wet: played.wet,
    });
    const out = await context.startRendering();
    const gains = [played.left, played.right].map((side) => side * played.level * SOUND_GAIN);
    return {
      played,
      want: { rate, left, right, wet, frames: frames.length, hertz: HERTZ, level },
      drawn: frames.every((frame, n) => samples[n] === Math.fround(frame / 0x8000)),
      heard: gains.every((gain, channel) =>
        out
          .getChannelData(channel)
          .every((sample, n) => Math.abs(sample - (frames[n] / 0x8000) * gain) < 1e-6),
      ),
    };
  });
  expect(played).toMatchObject(want);
  expect({ drawn, heard }).toEqual({ drawn: true, heard: true });
});

test("a held press sounds its stated hold and its release, and ends", async ({ page }) => {
  await page.route("**/soundcards.json", async (route) => {
    const response = await route.fetch();
    const cards = await response.json();
    cards.AO.HintFly.sounds[0].calls[0].hold = 15;
    await route.fulfill({ response, json: cards });
  });
  await page.route(`**${HUM}`, (route) => route.fulfill({ body: ROUND }));
  await card(page, "HintFly", { folds: { sounds: true } });
  await sound(page, CIRCLING).click();
  await expect.poll(async () => (await preview(page)).ended, POLL).toBe(1);
  await expect(sound(page, CIRCLING)).toHaveAttribute("aria-pressed", "false");
  const { played, frames } = await page.evaluate(
    async (round) => {
      const at = (file) => import(new URL(`js/${file}`, location.href).href);
      const [{ pressVoices }, { loadBank, loadSounds }, { cardsOf }, { lasting }] =
        await Promise.all(
          ["chrome/soundmix.js", "data/data.js", "model/soundcards.js", "engine/spu.js"].map(at),
        );
      const [circling] = cardsOf("AO", "HintFly");
      const sounds = await loadSounds("AO");
      const request = { sounds, bank: await loadBank(sounds, "E1SNDFX"), calls: circling.calls };
      const [{ pitch, adsr1, adsr2, off }] = pressVoices(request, () => 0).voices;
      const frames = lasting(new Uint8Array(round), pitch, adsr1, adsr2, off);
      return { played: window.__audio.playedOn("preview"), frames };
    },
    [...ROUND],
  );
  expect(played.frames).toBe(frames);
});

test("a sound another level records apart has a button that plays that level's recording", async ({
  page,
}) => {
  await page.route("**/sounds_ao.json", async (route) => {
    const response = await route.fetch();
    const index = await response.json();
    const [banks] = index.sounds.HintFly.recordings;
    index.sounds.HintFly.recordings = [banks.filter((bank) => bank !== "MLSNDFX"), ["MLSNDFX"]];
    await route.fulfill({ response, json: index });
  });
  await card(page, "HintFly", { folds: { sounds: true } });
  const other = sound(page, "AO HintFly circling MLSNDFX");
  await expect(other).toContainText("Also as in Monsaic Lines");
  await expect(other).toHaveAccessibleName("While it circles, also as in Monsaic Lines");
  await expect(page.locator(".sl-unfiled")).toHaveCount(0);
  const asked = page.waitForRequest((request) =>
    request.url().endsWith("/sounds/ao/70dce2fd71b6.vb"),
  );
  await other.click();
  await asked;
  await expect.poll(async () => (await preview(page)).started, POLL).toBe(1);
});

// the hint fly's card with a sound added that no level's sounds hold and one a milestone is to bring
async function unplayed(page) {
  await page.route("**/soundcards.json", async (route) => {
    const response = await route.fetch();
    const cards = await response.json();
    const call = { call: "30c696f0842a@344", routine: "plain", volume: 10, pitch: 0 };
    cards.AO.HintFly.sounds.push(
      {
        id: "unheard",
        label: "As it waits",
        group: "Humming",
        calls: [{ ...call, effect: "Unheard" }],
      },
      { id: "later", label: "As it is to come", group: "Humming", pending: "M5", calls: [] },
    );
    await route.fulfill({ response, json: cards });
  });
  await page.route("**/sounds_ao.json", async (route) => {
    const response = await route.fetch();
    const index = await response.json();
    const { in: keyed, silent } = index.sounds.HintFly;
    const none = { in: [], silent: [...keyed, ...silent].sort(), refused: {}, recordings: [] };
    index.sounds.Unheard = { ...index.sounds.HintFly, ...none };
    await route.fulfill({ response, json: index });
  });
  await card(page, "HintFly", { folds: { sounds: true } });
}

test("a card lists the sounds of a maker that stands where its records do after its own, under the maker's keys, and theirs on the way last", async ({
  page,
}) => {
  await page.route("**/soundcards.json", async (route) => {
    const response = await route.fetch();
    const cards = await response.json();
    const [hum] = cards.AO.HintFly.sounds;
    cards.AO["fly swarm"] = {
      name: "The swarm",
      stands: { from: ["HintFly"] },
      sounds: [
        { ...hum, id: "hums", label: "As it hums", group: "Swarming", map: false },
        { id: "later", label: "As it is to come", group: "Swarming", pending: "M5", calls: [] },
      ],
    };
    await route.fulfill({ response, json: cards });
  });
  await card(page, "HintFly", { folds: { sounds: true } });
  await expect(page.locator(".tc-sounds summary")).toHaveText("Sounds · 4 in Oddysee");
  await expect(page.locator(".sl-ghead")).toHaveText(["Humming", "Swarming", "On the way"]);
  await expect(page.locator(".sl-play")).toHaveCount(3);
  await expect(page.locator(".sl-play").last()).toHaveAttribute(
    "data-sound",
    "AO fly swarm hums E1SNDFX",
  );
  await expect(page.locator(".sl-group").last().locator(".sl-unplayed")).toHaveText(
    "As it is to come",
  );
});

test("a sound on no level's sounds is listed by its label and its note, with no button", async ({
  page,
}) => {
  await unplayed(page);
  const unheard = page.locator(".sl-sound", { hasText: "As it waits" });
  await expect(unheard.locator(".sl-unplayed")).toHaveText("As it waits");
  await expect(unheard.locator(".sl-note")).toHaveText("Called for, but no level's sounds hold it");
  await expect(unheard.locator("button")).toHaveCount(0);
});

test("a sound on its way is listed by its label under On the way, last and with no button", async ({
  page,
}) => {
  await unplayed(page);
  const later = page.locator(".sl-group").last();
  await expect(later.locator(".sl-ghead")).toHaveText("On the way");
  await expect(later.locator(".sl-unplayed")).toHaveText("As it is to come");
  await expect(later.locator("button")).toHaveCount(0);
});

test("a press sets the browser's audio session to playback", async ({ page }) => {
  await page.addInitScript(() => {
    const kept = { type: "auto" };
    Object.defineProperty(navigator, "audioSession", { configurable: true, value: kept });
  });
  await humming(page);
  expect(await page.evaluate(() => navigator.audioSession.type)).toBe("playback");
});

test("a second press of the sound sounding stops it", async ({ page }) => {
  await humming(page);
  await sound(page, CIRCLING).click();
  await expect(sound(page, CIRCLING)).toHaveAttribute("aria-pressed", "false");
  expect(await preview(page)).toMatchObject({ started: 1, cut: 1, sounding: 0 });
});

test("closing the card cuts its sound", async ({ page }) => {
  await humming(page);
  await page.keyboard.press("Escape");
  await expect(page.locator("#typeCardOverlay")).not.toHaveClass(/open/);
  expect(await preview(page)).toMatchObject({ cut: 1, sounding: 0 });
});

test("closing the card's Sounds cuts its sound", async ({ page }) => {
  await humming(page);
  await page.locator(".tc-sounds > summary").click();
  await expect(page.locator(".tc-sounds")).toHaveJSProperty("open", false);
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(0);
  expect((await preview(page)).cut).toBe(1);
});

test("a hidden tab cuts a card's sound", async ({ page }) => {
  await humming(page);
  await hidden(page, true);
  expect(await preview(page)).toMatchObject({ cut: 1, sounding: 0 });
});

test("a page left cuts a card's sound", async ({ page }) => {
  await humming(page);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
  expect(await preview(page)).toMatchObject({ cut: 1, sounding: 0 });
});

test("a sound that plays out leaves its button unpressed", async ({ page }) => {
  await card(page, "HintFly", { folds: { sounds: true } });
  await sound(page, SPELLING).click();
  await expect.poll(async () => (await preview(page)).ended, POLL).toBe(1);
  await expect(sound(page, SPELLING)).toHaveAttribute("aria-pressed", "false");
});

test("a press after a hidden tab has rested the context plays", async ({ page }) => {
  await card(page, "UXB", { folds: { sounds: true } });
  await sound(page, RED_TICK).click();
  await expect.poll(async () => (await preview(page)).ended, POLL).toBe(1);
  await hidden(page, true);
  await expect.poll(() => page.evaluate(() => window.__audio.audioState()), POLL).toBe("suspended");
  await hidden(page, false);
  await sound(page, GREEN_TICK).click();
  await expect.poll(async () => (await preview(page)).started, POLL).toBe(2);
});

test("a press whose body fails says so in its list", async ({ page }) => {
  await page.route(`**${RED}`, (route) => route.fulfill({ status: 500, body: "" }));
  await card(page, "UXB", { folds: { sounds: true } });
  await sound(page, RED_TICK).click();
  await expect(line(page)).toHaveText("This sound did not load. Press it again to try again.");
});

test("a second press asks again for a body that failed", async ({ page }) => {
  let asked = 0;
  await page.route(`**${RED}`, (route) =>
    asked++ ? route.continue() : route.fulfill({ status: 500, body: "" }),
  );
  await card(page, "UXB", { folds: { sounds: true } });
  await sound(page, RED_TICK).click();
  await expect(line(page)).not.toBeEmpty();
  await sound(page, RED_TICK).click();
  await expect.poll(async () => (await preview(page)).started, POLL).toBe(1);
});

test("a press clears the line its sound's last failure left", async ({ page }) => {
  await page.route(`**${RED}`, (route) => route.fulfill({ status: 500, body: "" }));
  await card(page, "UXB", { folds: { sounds: true } });
  await sound(page, RED_TICK).click();
  await expect(line(page)).not.toBeEmpty();
  await page.route(`**${RED}`, (route) => new Promise(() => route));
  await sound(page, RED_TICK).click();
  await expect(line(page)).toBeEmpty();
});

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
  await expect(page.locator(".tc-sounds .sl-sound")).toHaveCount(2);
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

test("a rebuild for a game landing keeps the keyboard on the sound it was on", async ({ page }) => {
  await card(page, "UXB", { folds: { sounds: true } });
  await sound(page, GREEN_TICK).focus();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("games-changed")));
  await expect(sound(page, GREEN_TICK)).toBeFocused();
});

test("a rebuild while a sound plays keeps its button pressed", async ({ page }) => {
  await humming(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("games-changed")));
  await expect(sound(page, CIRCLING)).toHaveAttribute("aria-pressed", "true");
});
