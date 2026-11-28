import { expect, test } from "@playwright/test";
import { POLL, seedView, settle, settleArtwork, trackErrors } from "./helpers.js";

// the Free-Fire Zone hint fly, on E1P01C01, whose level's bank holds the hum's tone
const HINT = { game: "AO", level: "E1", path: 1, x1: 5464, y1: 174 };
const SIDECAR = "/sounds_ao.json",
  BODY = "/sounds/ao/e65f2a6fe42f.vb";
// the bodies that level's bank plays, in the order a path asks for them: the hum's among the ticks'
const BODIES = [
  "/sounds/ao/98d040cbc914.vb",
  BODY,
  "/sounds/ao/53dadcc3cf51.vb",
  "/sounds/ao/c26623e8284f.vb",
];
// a Monsaic Lines hint fly, whose level's bank plays the other body
const OTHER = { game: "AO", level: "L1", path: 5, x1: 2478, y1: 722 };
const OTHER_BODY = "/sounds/ao/70dce2fd71b6.vb";
// Exoddus's Barracks: Block 2 Worker Camps, five UXBs on one screen, and a path of its ender's
const CAMPS = { game: "AE", level: "BA", path: 5 },
  ENDER = { game: "AE", level: "BA", path: 11 };
const EXODDUS_SIDECAR = "/sounds_ae.json",
  GREEN_TICK = "/sounds/ae/e8ae0d059b73.vb",
  RED_TICK = "/sounds/ae/2af77889bef7.vb";
// the Displays and the hazards, a UXB among them
const TICKING = { screen: true, hazard: true };
// a spot of the map clear of the swarm, which a pointer resting on it would set chanting
const ASIDE = [420, 560];
// the Displays alone, so a click on the map follows nothing
const CATS = { screen: true };
const FAILED = "A sound file did not load. Switch this off and on to try again.";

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

test("with the setting on, a path asks once for its game's sidecar and for the bodies its bank plays, though selected again while one is coming", async ({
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
  expect(asked).toEqual([SIDECAR, ...BODIES, OTHER_BODY]);
  expect(errors).toEqual([]);
});

test("a path that carries a section asks for the bodies its level's ender's bank plays, and a path of the level's own then for what its bank plays besides", async ({
  page,
}) => {
  const asked = soundFiles(page);
  await opened(page, "/#AE/BA/11", ENDER);
  await expect.poll(() => asked, POLL).toEqual([EXODDUS_SIDECAR, RED_TICK]);
  await page.evaluate(() => {
    location.hash = "#AE/BA/5";
  });
  await settle(page, CAMPS);
  await expect.poll(() => asked, POLL).toEqual([EXODDUS_SIDECAR, RED_TICK, GREEN_TICK]);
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
  ["the sidecar that fails", "**/sounds_ao.json", SIDECAR, false],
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

test("the connection coming back asks again for a sound file that failed", async ({ page }) => {
  const asked = soundFiles(page);
  await failingOnce(page, `**${BODY}`);
  await atHint(page);
  await openSettings(page);
  await expect(why(page)).toHaveText(FAILED);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(why(page)).toBeHidden();
  await expect.poll(() => asked, POLL).toEqual([SIDECAR, ...BODIES, BODY]);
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
  await expect.poll(() => asked, POLL).toEqual([SIDECAR, ...BODIES]);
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
for (const { state, link = hintLink(), place = HINT, kept, key, stands, line } of STATES)
  test(`the setting's row says why nothing sounds in ${state}`, async ({ page }) => {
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

// a second rendered through the page's own graph, read on either side at a time of it
const RATE = 44100;
async function graph(page) {
  await page.goto("/robots.txt");
  await page.evaluate(async (RATE) => {
    const audio = await import(new URL("js/ui/audio.js", location.href).href);
    window.steady = (value, seconds = 1) =>
      audio.buffer(new Float32Array(seconds * RATE).fill(value), RATE);
    window.rendered = async (level, lay) => {
      const context = new OfflineAudioContext(2, RATE, RATE);
      const mix = audio.mixer(context, { level });
      lay(mix);
      const out = await context.startRendering();
      const read = (side) => (seconds) => out.getChannelData(side)[Math.round(seconds * RATE)];
      return { left: read(0), right: read(1), counts: mix.counts() };
    };
  }, RATE);
}

test("a voice reaches the destination by each side's gain under its bus's level and the master's, a wet one as a dry one", async ({
  page,
}) => {
  await graph(page);
  const got = await page.evaluate(async () => {
    const alike = await window.rendered(0.8, (mix) => {
      mix.bus("effects").level(0.5);
      mix.bus("effects").play({ buffer: window.steady(1), rate: 1, left: 0.25, right: 0.25 });
    });
    const apart = await window.rendered(1, (mix) =>
      mix
        .bus("effects")
        .play({ buffer: window.steady(1), rate: 1, left: 0.2, right: 0.6, wet: true }),
    );
    return {
      alike: [alike.left(0.001), alike.left(0.5), alike.right(0.5)],
      apart: [apart.left(0.5), apart.right(0.5)],
      counts: alike.counts,
    };
  });
  for (const side of got.alike) expect(side).toBeCloseTo(0.1, 6);
  expect(got.apart[0]).toBeCloseTo(0.2, 6);
  expect(got.apart[1]).toBeCloseTo(0.6, 6);
  expect(got.counts).toEqual({ effects: { started: 1, cut: 0, ended: 1, sounding: 0 } });
});

test("what the buses sum to is clipped at full scale, and left as it is under it", async ({
  page,
}) => {
  await graph(page);
  const sums = await page.evaluate(async () => {
    const out = [];
    for (const value of [1, -1, 0.3]) {
      const got = await window.rendered(1, (mix) => {
        for (const name of ["effects", "music", "effects"])
          mix.bus(name).play({ buffer: window.steady(value), rate: 1, left: 1, right: 1 });
      });
      out.push(got.left(0.5), got.right(0.5));
    }
    return out;
  });
  [1, 1, -1, -1, 0.9, 0.9].forEach((sum, n) => expect(sums[n]).toBeCloseTo(sum, 6));
});

test("a cut voice falls to nothing over its fade from the time it is cut at, one cut ahead of its start never sounding and the others playing on", async ({
  page,
}) => {
  await graph(page);
  const got = await page.evaluate(async () => {
    let asCut;
    const one = await window.rendered(1, (mix) => {
      const bus = mix.bus("effects");
      bus.play({ buffer: window.steady(1, 2), rate: 1, left: 0.5, right: 0.5, key: "cut" });
      bus.play({ buffer: window.steady(1), rate: 1, left: 0.25, right: 0.25, key: "kept" });
      bus.play({
        buffer: window.steady(1),
        rate: 1,
        left: 0.5,
        right: 0.5,
        key: "late",
        when: 0.5,
      });
      bus.cut("cut", 0.1);
      bus.cut("cut", 0.2);
      bus.cut("late", 0.3);
      asCut = mix.counts().effects;
    });
    const every = await window.rendered(1, (mix) => {
      const bus = mix.bus("effects");
      for (const key of ["one", "two"])
        bus.play({ buffer: window.steady(1), rate: 1, left: 0.5, right: 0.5, key });
      bus.cut();
    });
    return {
      before: one.left(0.0999),
      halfway: one.left(0.1025),
      faded: [0.1051, 0.15, 0.25, 0.6].map(one.left),
      asCut,
      ended: one.counts.effects.ended,
      everyHalfway: every.left(0.0025),
      everyFaded: every.left(0.0051),
    };
  });
  expect(got.before).toBeCloseTo(0.75, 6);
  expect(got.halfway).toBeCloseTo(0.5, 2);
  for (const sample of got.faded) expect(sample).toBeCloseTo(0.25, 6);
  expect(got.asCut).toEqual({ started: 3, cut: 2, ended: 0, sounding: 1 });
  expect(got.ended).toBe(3);
  expect(got.everyHalfway).toBeCloseTo(0.5, 2);
  expect(got.everyFaded).toBe(0);
});

test("a bus's level is set at its first and eased to from then on", async ({ page }) => {
  await graph(page);
  const got = await page.evaluate(async () => {
    const out = await window.rendered(1, (mix) => {
      const bus = mix.bus("effects");
      bus.level(1, 0);
      bus.play({ buffer: window.steady(1), rate: 1, left: 0.5, right: 0.5 });
      bus.level(0.5, 0.1);
    });
    return { before: out.left(0.0999), aConstantOn: out.left(0.11), settled: out.left(0.3) };
  });
  expect(got.before).toBeCloseTo(0.5, 6);
  expect(got.aConstantOn).toBeCloseTo(0.5 * (0.5 + 0.5 / Math.E), 4);
  expect(got.settled).toBeCloseTo(0.25, 6);
});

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
      const render = await import(u("painter/render.js"));
      const spriteart = await import(u("painter/spriteart.js"));
      const { stepped } = await import(u("painter/spritepaint.js"));
      const sounds = await (await fetch("sounds_ao.json")).json();
      const bank = bankOf(sounds, st.state.lvl, st.state.path);
      const grids = new Map(),
        buffers = new Map();
      for (const file of mixed.bodyFiles(sounds, bank)) {
        const bytes = new Uint8Array(await (await fetch(file)).arrayBuffer());
        grids.set(file, spu.grid(bytes));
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
