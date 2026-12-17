import { expect, test } from "@playwright/test";
import { POLL, settle } from "./helpers.js";

// the Free-Fire Zone, whose hint flies hum through the Stock Yards' bank, its tones sent to the reverb
const ZONE = { game: "AO", level: "E1", path: 1 };
const HUM = "/sounds/ao/e65f2a6fe42f.vb";
const CIRCLING = "AO HintFly circling E1SNDFX",
  SPELLING = "AO HintFly spelling E1SNDFX";

// a body of silence that keeps a voice sounding for the five seconds the hum's rate plays it in,
// its last block ending the voice
const BLOCKS = 1969;
const LONG = Buffer.alloc(16 * BLOCKS);
LONG[16 * (BLOCKS - 1) + 1] = 1;

// the page served with a card's sound at a share of the reverb
const sharing = (page, share) =>
  page.route("**/js/config.js", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /REVERB_GAIN = [\d.]+;/,
      `REVERB_GAIN = ${share};`,
    );
    await route.fulfill({ response, body });
  });

// the worklets the page's audio adds and the networks it asks for, recorded as it asks
async function recording(page) {
  await page.addInitScript(() => {
    window.__modules = [];
    window.__networks = [];
    const add = AudioWorklet.prototype.addModule;
    AudioWorklet.prototype.addModule = function (url) {
      window.__modules.push(String(url));
      return add.call(this, url);
    };
    const Made = window.AudioWorkletNode;
    window.AudioWorkletNode = class extends Made {
      constructor(context, name, options) {
        window.__networks.push({ name, options: structuredClone(options) });
        super(context, name, options);
      }
    };
  });
}

// the hint fly's card open in the Free-Fire Zone with its Sounds, Sound effects off beside the
// settings a visit kept, and the page's audio module in reach
async function card(page, kept = {}) {
  await page.addInitScript((kept) => {
    localStorage.setItem("owm:settings", JSON.stringify({ sound: false, ...kept }));
    localStorage.setItem("owm:folds", JSON.stringify({ sounds: true }));
  }, kept);
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  await page.evaluate(async () => {
    window.__audio = await import(new URL("js/ui/audio.js", location.href).href);
    window.dispatchEvent(new CustomEvent("typecard-open", { detail: { type: "HintFly" } }));
  });
  await expect(page.locator("#typeCardOverlay")).toHaveClass(/open/);
}
const sound = (page, key) => page.locator(`[data-sound="${key}"]`);
const preview = (page) =>
  page.evaluate(
    () => window.__audio.voiceCounts().preview ?? { started: 0, cut: 0, ended: 0, sounding: 0 },
  );
const reverbs = (page) => page.evaluate(() => window.__audio.reverbCounts().preview);
const reverbed = (page) =>
  page.evaluate(() => ({
    sent: window.__audio.reverbCounts().preview,
    modules: window.__modules,
    networks: window.__networks,
  }));

// the circling hum pressed on its card, its body one that holds its voice sounding
async function humming(page, kept) {
  await page.route(`**${HUM}`, (route) => route.fulfill({ body: LONG }));
  await card(page, kept);
  await sound(page, CIRCLING).click();
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(1);
}

// the hum the flies spell a word to pressed on its card and played out
async function spelled(page) {
  await card(page);
  await sound(page, SPELLING).click();
  await expect.poll(async () => (await preview(page)).ended, POLL).toBe(1);
}

test("a press with a share of the reverb asks for the network of its level's depth, two channels in and two out", async ({
  page,
}) => {
  await recording(page);
  await sharing(page, 1);
  await humming(page);
  const { registers, start } = await page.evaluate(
    async () => (await (await fetch("sounds_ao.json")).json()).reverb,
  );
  const { sent, networks } = await reverbed(page);
  expect(sent).toEqual({ made: 1, share: 1, live: 1 });
  expect(networks).toEqual([
    {
      name: "reverb",
      options: {
        outputChannelCount: [2],
        channelCount: 2,
        channelCountMode: "explicit",
        channelInterpretation: "speakers",
        processorOptions: { registers, start, volumes: [0x1020, 0x1020], main: 0x3fff / 0x4000 },
      },
    },
  ]);
});

test("a press with a share of the reverb has the page's context add the reverb's worklet, once", async ({
  page,
}) => {
  await recording(page);
  await sharing(page, 1);
  await humming(page);
  expect((await reverbed(page)).modules).toEqual([
    new URL("/js/engine/reverb.js", page.url()).href,
  ]);
});

test("a press at a share of none of the reverb makes none and adds no worklet to the page's audio", async ({
  page,
}) => {
  await recording(page);
  await sharing(page, 0);
  await humming(page);
  expect(await reverbed(page)).toEqual({
    sent: { made: 0, share: 0, live: 0 },
    modules: [],
    networks: [],
  });
});

test("a press in a context the browser made at another rate than the game's is heard dry, asking for no network", async ({
  page,
}) => {
  await recording(page);
  await sharing(page, 1);
  await page.addInitScript(() => {
    const Made = window.AudioContext;
    window.AudioContext = class extends Made {
      constructor(options) {
        super({ ...options, sampleRate: 48000 });
      }
    };
  });
  await humming(page);
  expect(await reverbed(page)).toMatchObject({ sent: { made: 0, share: 0 }, networks: [] });
});

test("a press in a browser with no worklets is heard dry", async ({ page }) => {
  await sharing(page, 1);
  await page.addInitScript(() => {
    Object.defineProperty(BaseAudioContext.prototype, "audioWorklet", { get: () => undefined });
    delete window.AudioWorkletNode;
  });
  await humming(page);
  expect(await reverbs(page)).toEqual({ made: 0, share: 0, live: 0 });
});

test("a press's network, as a card makes it, gives a mono voice's wet on both channels as the port runs it", async ({
  page,
}) => {
  await page.goto("/#AO/E1/1");
  await settle(page, ZONE);
  const got = await page.evaluate(async () => {
    const at = (file) => import(new URL(`js/${file}`, location.href).href);
    const [{ network }, reverb] = await Promise.all([
      at("chrome/sound.js"),
      at("engine/reverb.js"),
    ]);
    const { registers, start } = (await (await fetch("sounds_ao.json")).json()).reverb;
    const context = new OfflineAudioContext(2, 22050, 44100);
    await context.audioWorklet.addModule(reverb.MODULE);
    const made = network(context, { registers, start, volumes: [0x7fff, 0x7fff], main: 1 });
    const errors = [];
    made.onprocessorerror = (event) => errors.push(event.type);
    const pulse = new AudioBuffer({ length: 1, sampleRate: 44100 });
    pulse.getChannelData(0)[0] = 0.5;
    const source = new AudioBufferSourceNode(context, { buffer: pulse });
    source.connect(made).connect(context.destination);
    source.start();
    const out = await context.startRendering();
    const run = reverb.reverbed(registers, start, [[0x4000], [0x4000]], [0x7fff, 0x7fff], 22050);
    const side = (c) => out.getChannelData(c);
    return {
      errors,
      apart: [0, 1].map((c) =>
        side(c).reduce((most, s, t) => Math.max(most, Math.abs(s - run[c][t] / 0x8000)), 0),
      ),
      loud: [0, 1].map((c) => side(c).reduce((most, s) => Math.max(most, Math.abs(s)), 0)),
    };
  });
  expect(got.errors).toEqual([]);
  for (const apart of got.apart) expect(apart).toBeLessThan(1e-6);
  for (const loud of got.loud) expect(loud).toBeGreaterThan(0.001);
});

test("closing a card once its press has played out cuts the press's echo", async ({ page }) => {
  await sharing(page, 1);
  await spelled(page);
  expect(await reverbs(page)).toMatchObject({ made: 1, share: 1 });
  await page.keyboard.press("Escape");
  await expect(page.locator("#typeCardOverlay")).not.toHaveClass(/open/);
  await expect.poll(() => reverbs(page), POLL).toEqual({ made: 1, share: 0, live: 0 });
});

test("closing a card's Sounds once its press has played out cuts the press's echo", async ({
  page,
}) => {
  await sharing(page, 1);
  await spelled(page);
  await page.locator(".tc-sounds > summary").click();
  await expect(page.locator(".tc-sounds")).toHaveJSProperty("open", false);
  await expect.poll(() => reverbs(page), POLL).toEqual({ made: 1, share: 0, live: 0 });
});

test("a press with Reverb off asks for no network and is heard dry", async ({ page }) => {
  await recording(page);
  await sharing(page, 1);
  await humming(page, { reverb: false });
  const { sent, networks } = await reverbed(page);
  expect(sent).toEqual({ made: 0, share: 0, live: 0 });
  expect(networks).toEqual([]);
});

test("another setting's switch with Reverb off, and Reverb switched on, leave a press in hand playing", async ({
  page,
}) => {
  await humming(page, { reverb: false });
  for (const id of ["sFullNames", "sReverb"]) {
    const was = await page.evaluate((id) => document.getElementById(id).checked, id);
    await page.evaluate((id) => document.getElementById(id).click(), id);
    expect(await page.evaluate((id) => document.getElementById(id).checked, id)).toBe(!was);
    expect((await preview(page)).sounding).toBe(1);
  }
});

test("Reverb switched off lets go of a press and cuts its reverb", async ({ page }) => {
  await sharing(page, 1);
  await humming(page);
  await expect.poll(() => reverbs(page), POLL).toMatchObject({ made: 1, live: 1 });
  await page.evaluate(() => document.getElementById("sReverb").click());
  await expect.poll(async () => (await preview(page)).sounding, POLL).toBe(0);
  await expect.poll(() => reverbs(page), POLL).toEqual({ made: 1, share: 0, live: 0 });
});

test("a press whose reverb's worklet does not come plays dry once it has waited its bound", async ({
  page,
}) => {
  await sharing(page, 1);
  await page.addInitScript(() => {
    AudioWorklet.prototype.addModule = () => new Promise(() => {});
  });
  await humming(page);
  expect(await reverbs(page)).toEqual({ made: 0, share: 0, live: 0 });
});

test("a press after the reverb's worklet failed to come asks for it again and is heard through its network", async ({
  page,
}) => {
  await sharing(page, 1);
  await page.addInitScript(() => {
    const add = AudioWorklet.prototype.addModule;
    let failed = false;
    AudioWorklet.prototype.addModule = function (url) {
      if (failed) return add.call(this, url);
      failed = true;
      return Promise.reject(new Error("the module did not come"));
    };
  });
  await humming(page);
  expect(await reverbs(page)).toMatchObject({ made: 0 });
  await sound(page, CIRCLING).click();
  await sound(page, CIRCLING).click();
  await expect.poll(() => reverbs(page), POLL).toMatchObject({ made: 1, share: 1 });
});

test("a press heard through its reverb keeps the audio session at playback while the echo rings on", async ({
  page,
}) => {
  await sharing(page, 1);
  await page.addInitScript(() => {
    const kept = { type: "auto" };
    Object.defineProperty(navigator, "audioSession", { configurable: true, value: kept });
  });
  await spelled(page);
  expect(await page.evaluate(() => navigator.audioSession.type)).toBe("playback");
});
