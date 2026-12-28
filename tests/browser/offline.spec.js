import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { DEFAULT_CATS, POLL, seedView, settle, settleArtwork, trackErrors } from "./helpers.js";
import { camFiles } from "../../public/js/model/model.js";
import { soundFiles } from "../../public/js/model/soundkeep.js";

const pub = (name) => readFileSync(new URL(`../../public/${name}`, import.meta.url), "utf8");
const CACHE_NAME = /^const CACHE_NAME = "([^"]+)";$/m.exec(pub("sw.js"))[1];
const SHEETS = Object.values(JSON.parse(pub("sprites_ao.json")).sheets);

const VIEW = { game: "AO", level: "R1", path: 15 };
// an Oddysee screen the view never shows, a stale Slig sheet of the other game,
// stale sheets of a family no sidecar names and of one the view may not draw, an
// Oddysee file that is no family's sheet, and a stale Oddysee Slig sheet
const CAMERA = "cams/ao/F1/F1P01C01.png";
const OLD_AE = "cams/ae/sprites/Slig.000000000000.png";
const OLD_GONE = "cams/ao/sprites/Gone.000000000000.png";
const OLD_SCRAB = "cams/ao/sprites/Scrab.000000000000.png";
const STRAY = "cams/ao/sprites/000000000000/0.png";
const OLD_AO = "cams/ao/sprites/Slig.000000000000.png";

test("storing a family's sprite sheet retires that family's other sheets and what is no sheet, and nothing else", async ({
  page,
}) => {
  const errors = trackErrors(page);
  const requested = new Set();
  page.on("request", (q) => {
    const p = new URL(q.url()).pathname.slice(1);
    if (p.startsWith("cams/ao/sprites/")) requested.add(p);
  });
  await seedView(page, { cats: DEFAULT_CATS });
  await page.goto("/#AO/R1/15/9781/786/1.00");
  await settle(page, VIEW);
  await page.click("#settingsBtn");
  await page.check("#sCacheMap");
  await page.click("#settingsClose");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);

  // the worker walks the cache in insertion order, so seeded ahead of the two it
  // must take, the camera and the others have been passed by the time those are gone
  await page.evaluate(
    async ({ name, sheets, seeded }) => {
      const cache = await caches.open(name);
      for (const f of sheets) await cache.delete(new URL(f, location.href).href);
      for (const f of seeded) await cache.put(new URL(f, location.href).href, new Response(f));
    },
    {
      name: CACHE_NAME,
      sheets: SHEETS,
      seeded: [CAMERA, OLD_AE, OLD_GONE, OLD_SCRAB, STRAY, OLD_AO],
    },
  );
  // the sheets the page asks for pass through the worker, and land before the read
  await page.evaluate(async () => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const sidebar = await import(u("chrome/sidebar.js"));
    sidebar.toggleShow("objects");
  });
  await settleArtwork(page);
  const families = new Set([...requested].map((p) => p.split("/")[3].split(".")[0]));
  expect(families.has("Slig")).toBe(true);

  const stored = () =>
    page.evaluate(
      async ({ name, camera }) => {
        const keys = await (await caches.open(name)).keys();
        return keys
          .map((k) => new URL(k.url).pathname.slice(1))
          .filter((p) => p === camera || /^cams\/[^/]+\/sprites\//.test(p))
          .sort();
      },
      { name: CACHE_NAME, camera: CAMERA },
    );
  const kept = [CAMERA, OLD_AE, OLD_GONE, ...(families.has("Scrab") ? [] : [OLD_SCRAB])];
  await expect.poll(stored, POLL).toEqual([...kept, ...requested].sort());
  expect(errors).toEqual([]);
});

test("storing a release's file retires that file's earlier copies, and nothing else", async ({
  page,
}) => {
  const errors = trackErrors(page);
  const [[x, y, own]] = JSON.parse(pub("release_ao_jp.json")).paths["R1/15"].cams.R1P15C02.patches;
  // the same patch at another place, a file never asked for, the base's screen, and a stale copy
  const PLACE = `cams/ao/jp/R1/R1P15C02_${x + 16}_${y}.000000000000.png`;
  const OTHER = "cams/ao/jp/R2/R2P01C01_fg37.000000000000.png";
  const BASE = "cams/ao/R1/R1P15C02.png";
  const OLD = `cams/ao/jp/R1/R1P15C02_${x}_${y}.000000000000.png`;
  await page.goto("/#AO/R1/15/2470/180/3.00/jp");
  await settle(page, VIEW);
  // seeded before the setting goes on, which fetches the patch again, and the stale copy last
  await page.evaluate(
    async ({ name, seeded }) => {
      const cache = await caches.open(name);
      for (const f of seeded) await cache.put(new URL(f, location.href).href, new Response(f));
    },
    { name: CACHE_NAME, seeded: [PLACE, OTHER, BASE, OLD] },
  );
  await page.click("#settingsBtn");
  await page.check("#sCacheMap");
  await page.click("#settingsClose");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.evaluate(async (own) => {
    await (await fetch(own)).blob();
  }, own);
  const stored = () =>
    page.evaluate(
      async ({ name, files }) => {
        const keys = await (await caches.open(name)).keys();
        return keys
          .map((k) => new URL(k.url).pathname.slice(1))
          .filter((p) => files.includes(p))
          .sort();
      },
      { name: CACHE_NAME, files: [own, OLD, PLACE, OTHER, BASE] },
    );
  await expect.poll(stored, POLL).toEqual([BASE, OTHER, PLACE, own].sort());
  expect(errors).toEqual([]);
});

// the bucket the worker keeps the sound files in, by its own name for it
const SOUNDS = /^const SOUNDS = "([^"]+)";$/m.exec(pub("sw.js"))[1];
const E1 = JSON.parse(pub("sounds_ao.json")).banks.E1SNDFX;
const HUM = "sounds/ao/e65f2a6fe42f.vb";

// the setting on over a view, with the worker controlling the page
async function keeping(page) {
  await page.goto("/#AO/R1/15/9781/786/1.00");
  await settle(page, VIEW);
  await page.click("#settingsBtn");
  await page.check("#sCacheMap");
  await page.click("#settingsClose");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
}

test("storing a bank's file retires that game's other files of the bank, and nothing else", async ({
  page,
}) => {
  const errors = trackErrors(page);
  // a file of another bank, the other game's file of a bank of the name, a body and a stale copy
  const OTHER = "sounds/ao/banks/E2SNDFX.000000000000.json";
  const THEIRS = "sounds/ae/banks/E1SNDFX.000000000000.json";
  const BODY = "sounds/ao/000000000000.vb";
  const OLD = "sounds/ao/banks/E1SNDFX.000000000000.json";
  await keeping(page);
  await page.evaluate(
    async ({ name, seeded }) => {
      const cache = await caches.open(name);
      for (const f of seeded) await cache.put(new URL(f, location.href).href, new Response(f));
    },
    { name: SOUNDS, seeded: [OTHER, THEIRS, BODY, OLD] },
  );
  await page.evaluate(
    async (files) => {
      for (const f of files) await (await fetch(f)).blob();
    },
    [E1, HUM],
  );
  const stored = () =>
    page.evaluate(async (name) => {
      const keys = await (await caches.open(name)).keys();
      return keys.map((k) => new URL(k.url).pathname.slice(1)).sort();
    }, SOUNDS);
  await expect.poll(stored, POLL).toEqual([BODY, OTHER, THEIRS, E1, HUM].sort());
  expect(errors).toEqual([]);
});

test("a sound file the worker keeps is answered from its bucket ahead of the network", async ({
  page,
}) => {
  await keeping(page);
  await page.evaluate(
    async ({ name, files }) => {
      const cache = await caches.open(name);
      for (const f of files)
        await cache.put(new URL(f, location.href).href, new Response(`kept ${f}`));
    },
    { name: SOUNDS, files: [E1, HUM] },
  );
  const read = await page.evaluate(
    async (files) => Promise.all(files.map(async (f) => (await fetch(f)).text())),
    [E1, HUM],
  );
  expect(read).toEqual([`kept ${E1}`, `kept ${HUM}`]);
});

// the sound files the worker's bucket holds, by their paths
const kept = (page) =>
  page.evaluate(async (name) => {
    if (!(await caches.has(name))) return [];
    const keys = await (await caches.open(name)).keys();
    return keys.map((k) => new URL(k.url).pathname.slice(1)).sort();
  }, SOUNDS);

test("a sound file the network answers with an error is not stored, and the next ask goes to the network", async ({
  page,
}) => {
  const GONE = "sounds/ao/000000000001.vb";
  await keeping(page);
  const answered = await page.evaluate(
    async (files) => {
      const statuses = [];
      for (const f of files) statuses.push((await fetch(f)).status);
      return statuses;
    },
    [GONE, HUM, GONE],
  );
  expect(answered).toEqual([404, 200, 404]);
  await expect.poll(() => kept(page), POLL).toEqual([HUM]);
});

test("with the setting switched off, a sound file the worker still answers for is not stored", async ({
  page,
}) => {
  await keeping(page);
  await page.click("#settingsBtn");
  await page.uncheck("#sCacheMap");
  await page.click("#settingsClose");
  const buckets = async () =>
    (await page.evaluate(() => caches.keys())).filter((n) => /^(cams|shell|sounds)-/.test(n));
  await expect.poll(buckets, POLL).toEqual([]);
  await page.evaluate(async (file) => {
    await (await fetch(file)).blob();
  }, HUM);
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  expect(await kept(page)).toEqual([]);
});

// every file of Oddysee's sound the lister names, its index's banks' files and their bodies
const AO_SOUND = (() => {
  const index = JSON.parse(pub("sounds_ao.json"));
  const banks = Object.entries(index.banks).map(([bank, file]) => [bank, JSON.parse(pub(file))]);
  return soundFiles(index, Object.fromEntries(banks));
})();

test("a game's download stores its sounds beside its artwork", async ({ page }) => {
  test.slow(); // waits on the download of every file of a game's sound
  await keeping(page);
  // the artwork stored already, as files of no bytes, so the download fetches the sounds alone
  const art = [...camFiles(JSON.parse(pub("map_data_ao.json"))), ...SHEETS];
  await page.evaluate(
    async ({ name, files }) => {
      const cache = await caches.open(name);
      await Promise.all(
        files.map((f) => cache.put(new URL(f, location.href).href, new Response(""))),
      );
    },
    { name: CACHE_NAME, files: art },
  );
  await page.click("#settingsBtn");
  const row = page.locator(".ofl-row", { hasText: "Abe's Oddysee" });
  // the sound left, its banks' files at the typical size of a sound file, is under a megabyte
  await expect(row.locator(".ofl-stat")).toHaveText(/% stored, under 1 MB left$/);
  await row.locator(".ofl-go").click();
  await expect(row.locator(".ofl-stat")).toHaveText("Stored on this device", POLL);
  expect(await kept(page)).toEqual(expect.arrayContaining(AO_SOUND));
});

// the bucket the worker keeps the page's own files in, by its own name for it
const SHELL = /^const SHELL = "([^"]+)";$/m.exec(pub("sw.js"))[1];
const ART = [...camFiles(JSON.parse(pub("map_data_ao.json"))), ...SHEETS];
const BANKS = Object.values(JSON.parse(pub("sounds_ao.json")).banks);

// files stored in a bucket as files of no bytes, so a download fetches the rest alone
const seed = (page, name, files) =>
  page.evaluate(
    async ({ name, files }) => {
      const cache = await caches.open(name);
      await Promise.all(
        files.map((f) => cache.put(new URL(f, location.href).href, new Response(""))),
      );
    },
    { name, files },
  );
const ofl = (page) => page.locator(".ofl-row", { hasText: "Abe's Oddysee" });

test("switching the setting on keeps both games' sound indexes and the sounds' catalogue, though the page's record of what it fetched was full", async ({
  page,
}) => {
  await page.addInitScript(() => performance.setResourceTimingBufferSize(0));
  await page.goto("/#AO/R1/15/9781/786/1.00");
  await settle(page, VIEW);
  await page.evaluate(async () => {
    await (await import(new URL("js/data/data.js", location.href).href)).loadSounds("AO");
  });
  await page.click("#settingsBtn");
  await page.check("#sCacheMap");
  await page.click("#settingsClose");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const indexes = () =>
    page.evaluate(async (name) => {
      if (!(await caches.has(name))) return [];
      const keys = await (await caches.open(name)).keys();
      return keys.map((k) => new URL(k.url).pathname.slice(1)).filter((f) => /^sound/.test(f));
    }, SHELL);
  await expect
    .poll(async () => (await indexes()).sort(), POLL)
    .toEqual(["soundcards.json", "sounds_ae.json", "sounds_ao.json"]);
});

test("what a row says is left counts the files it misses wherever they stand in its list", async ({
  page,
}) => {
  await keeping(page);
  await seed(page, CACHE_NAME, ART.slice(200));
  await seed(page, SOUNDS, AO_SOUND);
  await page.click("#settingsBtn");
  await expect(ofl(page).locator(".ofl-stat")).toHaveText(/% stored, about [1-9]\d* MB left$/);
});

test("a row counts the bodies the banks' files the device keeps name", async ({ page }) => {
  await page.goto("/#AO/R1/15/9781/786/1.00");
  await settle(page, VIEW);
  // kept before the setting is on, so the rows' first listing of the game's sound reads them
  await seed(page, CACHE_NAME, ART);
  await page.evaluate(
    async ({ name, files }) => {
      const cache = await caches.open(name);
      for (const f of files) await cache.put(new URL(f, location.href).href, await fetch(f));
    },
    { name: SOUNDS, files: BANKS },
  );
  await page.click("#settingsBtn");
  await page.check("#sCacheMap");
  await expect(ofl(page).locator(".ofl-stat")).toHaveText(/^\d+% stored, /);
});

test("a release's row lists none of the base's sounds", async ({ page }) => {
  await page.goto("/#AO/R1/15/2470/180/3.00/jp");
  await settle(page, VIEW);
  await page.click("#settingsBtn");
  await page.check("#sCacheMap");
  await page.click("#settingsClose");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const files = await page.evaluate(async () => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const { state } = await import(u("data/state.js"));
    const { camFiles } = await import(u("model/model.js"));
    const { loadSprites } = await import(u("data/data.js"));
    const { releaseSprites } = await import(u("data/release.js"));
    const set = releaseSprites(await loadSprites("AO"), state.data);
    return [...camFiles(state.data), ...Object.values(set.sheets)];
  });
  await seed(page, CACHE_NAME, files);
  await page.click("#settingsBtn");
  const row = page.locator(".ofl-row", { hasText: "AO —" });
  await expect(row.locator(".ofl-stat")).toHaveText("Stored on this device");
});

test("a download whose sounds cannot be listed stores its artwork all the same and says so", async ({
  page,
  context,
}) => {
  await context.route(`**/${BANKS[0]}`, (route) => route.fulfill({ status: 503, body: "" }));
  await keeping(page);
  await seed(
    page,
    CACHE_NAME,
    ART.filter((f) => f !== CAMERA),
  );
  await page.click("#settingsBtn");
  await ofl(page).locator(".ofl-go").click();
  await expect(ofl(page).locator(".ofl-stat")).toHaveText(
    "The sounds could not be listed: press Download to try again",
  );
  const stored = await page.evaluate(
    async ({ name, file }) =>
      !!(await (await caches.open(name)).match(new URL(file, location.href).href)),
    { name: CACHE_NAME, file: CAMERA },
  );
  expect(stored).toBe(true);
});

test("a download after a deploy renamed the banks' files stores the files the new index names", async ({
  page,
  context,
}) => {
  test.slow(); // waits on the download of every file of a game's sound
  const index = JSON.parse(pub("sounds_ao.json"));
  const name = (file) => file.replace(/\.[0-9a-f]{12}\.json$/, ".000000000001.json");
  const renamed = {
    ...index,
    banks: Object.fromEntries(Object.entries(index.banks).map(([b, f]) => [b, name(f)])),
  };
  const was = Object.fromEntries(Object.values(index.banks).map((f) => [name(f), f]));
  let deployed = false;
  await context.route("**/sounds_ao.json", (route) =>
    deployed ? route.fulfill({ json: renamed }) : route.continue(),
  );
  await context.route("**/sounds/ao/banks/*.json", (route) => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (was[file]) return route.fulfill({ body: pub(was[file]), contentType: "application/json" });
    return deployed ? route.fulfill({ status: 404, body: "" }) : route.continue();
  });
  await keeping(page);
  await seed(page, CACHE_NAME, ART);
  await page.click("#settingsBtn");
  await expect(ofl(page).locator(".ofl-stat")).toHaveText(/% stored/);
  deployed = true;
  await ofl(page).locator(".ofl-go").click();
  await expect(ofl(page).locator(".ofl-stat")).toHaveText("Stored on this device", POLL);
  expect(await kept(page)).toEqual(expect.arrayContaining(Object.values(renamed.banks)));
});

test("the worker's sound bucket, past its cap, lets go of the files it stored first", async ({
  page,
}) => {
  const MAX = Number(/^const MAX_SOUNDS = (\d+);/m.exec(pub("sw.js"))[1]);
  const SLACK = Number(/^const TRIM_SLACK = (\d+);/m.exec(pub("sw.js"))[1]);
  await keeping(page);
  const old = Array.from(
    { length: MAX + SLACK },
    (_, n) => `sounds/ao/${String(n).padStart(12, "0")}.vb`,
  );
  // stored one after another, so the first stand oldest
  await page.evaluate(
    async ({ name, files }) => {
      const cache = await caches.open(name);
      for (const f of files) await cache.put(new URL(f, location.href).href, new Response(""));
    },
    { name: SOUNDS, files: old },
  );
  await page.evaluate(async (file) => {
    await (await fetch(file)).blob();
  }, HUM);
  await expect.poll(async () => (await kept(page)).length, POLL).toBe(MAX);
  const held = await kept(page);
  expect(held).toContain(HUM);
  expect(held).not.toContain(old[0]);
});
