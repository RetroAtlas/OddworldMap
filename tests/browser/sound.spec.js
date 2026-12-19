import { expect, test } from "@playwright/test";
import { ALL_CATS, POLL, settleArtwork, trackErrors } from "./helpers.js";
import {
  ASIDE,
  CAMPS,
  EMBED,
  EUROPE,
  HINT,
  at,
  atHint,
  audioState,
  effects,
  hintLink,
  opened,
  openSettings,
  seeded,
  started,
  ticksOn,
  why,
} from "./soundhelpers.js";

// the Displays and the hazards, a UXB among them
const TICKING = { screen: true, hazard: true };
// a view four times its canvas's size, which read as the canvas's own puts another screen in its middle
const FAR = hintLink("0.25");

// a click on the map, which wakes a kept setting's sound, and a first voice of the hum
async function woken(page) {
  await page.mouse.click(...ASIDE);
  await expect.poll(() => started(page), POLL).toBeGreaterThan(0);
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

// the reverbs the effects' bus has made and holds, with its share of them
const sending = (page) => page.evaluate(() => window.__audio.reverbCounts().effects);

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
// clicked, or edit mode entered or the hint fly moved a unit and the next frames' passes let by
const acted = (page, act) =>
  page.evaluate(async (act) => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const counts = () => window.__audio.voiceCounts().effects;
    const frame = () => new Promise(requestAnimationFrame);
    const edit = await import(u("panels/editpanel.js"));
    const { state } = await import(u("data/state.js"));
    const edits = await import(u("data/edits.js"));
    const deadline = Date.now() + 4000;
    for (const was = counts().started; counts().started === was; await frame())
      if (Date.now() > deadline) throw new Error("no voice started");
    const before = counts();
    if (act === "edit") await edit.setEditMode(true);
    else if (act === "nudge") {
      const t = state.path.tlvs.find((o) => o.name === "HintFly");
      edits.applyRectEdit(t, [t.x1 + 1, t.y1, t.x2 + 1, t.y2]);
    } else document.getElementById(act).click();
    if (act === "edit" || act === "nudge") {
      await frame();
      await frame();
    }
    return { before, after: counts() };
  }, act);

test("on Exoddus a key wakes a kept setting's sound, and the UXBs' ticks start voices", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await at(page, "/#AE/BA/5/3559/1420/1.00", CAMPS, {}, TICKING);
  await page.keyboard.press("g");
  await expect.poll(() => started(page), POLL).toBeGreaterThanOrEqual(5);
  expect(errors).toEqual([]);
});

test("a Bat's squeak plays on the map, a note of a tick's second blank started a sixtieth of a second on", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    window.__late = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when = 0, ...rest) {
      if (when > 0) window.__late.push(when - this.context.currentTime);
      return start.call(this, when, ...rest);
    };
  });
  const yards = { game: "AO", level: "E1", path: 2 };
  await at(page, "/#AO/E1/2/1464/240/1.00", yards, {}, ALL_CATS, { patrols: true });
  await page.keyboard.press("g");
  await expect.poll(() => page.evaluate(() => window.__late.length), POLL).toBeGreaterThan(0);
  const [late] = await page.evaluate(() => window.__late);
  expect(late).toBeCloseTo(1 / 60, 2);
  expect(errors).toEqual([]);
});

test("a drill's hum plays on the map round the part of its body that comes again, to two frames short of its buffer's end", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    window.__round = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const { length, sampleRate } = this.buffer;
      if (this.loop)
        window.__round.push([this.loopStart * sampleRate, this.loopEnd * sampleRate, length]);
      return start.apply(this, args);
    };
  });
  const mines = { game: "AE", level: "MI", path: 4 };
  await at(page, "/#AE/MI/4/1687/1170/1.00", mines, {}, ALL_CATS);
  await page.keyboard.press("g");
  await expect.poll(() => page.evaluate(() => window.__round.length), POLL).toBeGreaterThan(0);
  const [[from, to, frames]] = await page.evaluate(() => window.__round);
  expect([Math.round(from), Math.round(to), frames]).toEqual([42000, 83888, 83890]);
  expect(errors).toEqual([]);
});

test("the map sends its voices to a reverb the page makes of its level's depth once the reverb's worklet is in", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    window.__networks = [];
    const add = AudioWorklet.prototype.addModule;
    const held = new Promise((come) => (window.__come = come));
    AudioWorklet.prototype.addModule = function (url) {
      return held.then(() => add.call(this, url));
    };
    const Made = window.AudioWorkletNode;
    window.AudioWorkletNode = class extends Made {
      constructor(context, name, options) {
        window.__networks.push(structuredClone(options.processorOptions));
        super(context, name, options);
      }
    };
  });
  await atHint(page);
  await woken(page);
  await ticksOn(page, 5);
  expect(await sending(page)).toEqual({ made: 0, share: 0, live: 0 });
  await page.evaluate(() => window.__come());
  await expect.poll(() => sending(page), POLL).toEqual({ made: 1, share: 1, live: 1 });
  const { registers, start } = await page.evaluate(
    async () => (await (await fetch("sounds_ao.json")).json()).reverb,
  );
  expect(await page.evaluate(() => window.__networks)).toEqual([
    { registers, start, volumes: [0x1020, 0x1020], main: 0x3fff / 0x4000 },
  ]);
  expect(errors).toEqual([]);
});

test("the setting switched off lets the map's reverb go", async ({ page }) => {
  await atHint(page);
  await woken(page);
  await expect.poll(() => sending(page), POLL).toMatchObject({ live: 1 });
  await page.evaluate(() => document.getElementById("sSound").click());
  await expect.poll(() => sending(page), POLL).toEqual({ made: 1, share: 0, live: 0 });
});

test("a visit that kept Reverb off makes the map no reverb, and the switch makes one", async ({
  page,
}) => {
  await atHint(page, { reverb: false });
  await woken(page);
  await ticksOn(page, 5);
  expect(await sending(page)).toEqual({ made: 0, share: 0, live: 0 });
  await page.evaluate(() => document.getElementById("sReverb").click());
  await expect.poll(() => sending(page), POLL).toEqual({ made: 1, share: 1, live: 1 });
});

test("Reverb switched off lets the map's reverb go and its voices sound on", async ({ page }) => {
  await atHint(page);
  await woken(page);
  await expect.poll(() => sending(page), POLL).toMatchObject({ live: 1 });
  await page.evaluate(() => document.getElementById("sReverb").click());
  await expect.poll(() => sending(page), POLL).toEqual({ made: 1, share: 0, live: 0 });
  const before = await started(page);
  await expect.poll(() => started(page), POLL).toBeGreaterThan(before);
});

test("a map whose reverb's worklet did not come sounds dry, and through its reverb once the setting is switched on again", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__lost = true;
    const add = AudioWorklet.prototype.addModule;
    AudioWorklet.prototype.addModule = function (url) {
      return window.__lost ? Promise.reject(new Error("no module")) : add.call(this, url);
    };
  });
  await atHint(page);
  await woken(page);
  await ticksOn(page, 5);
  expect(await sending(page)).toEqual({ made: 0, share: 0, live: 0 });
  await page.evaluate(() => {
    window.__lost = false;
    document.getElementById("sSound").click();
    document.getElementById("sSound").click();
  });
  await expect.poll(() => sending(page), POLL).toMatchObject({ made: 1, live: 1 });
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

// a visit that keeps the edit setting, in edit mode with the hum sounding
async function editing(page) {
  await atHint(page, { editObjects: true });
  await armed(page);
  await woken(page);
  return acted(page, "edit");
}

test("in edit mode the voices sounding play on and more start", async ({ page }) => {
  const { before, after } = await editing(page);
  await page.waitForSelector("body.editing");
  expect(after.cut).toBe(before.cut);
  await expect.poll(() => started(page), POLL).toBeGreaterThan(after.started);
});

test("an edit cuts every voice sounding as it starts the scene over, and the scene sounds again", async ({
  page,
}) => {
  await editing(page);
  const { before, after } = await acted(page, "nudge");
  expect(before.sounding).toBeGreaterThan(0);
  expect(after.cut - before.cut).toBe(before.sounding);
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
