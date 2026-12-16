import { expect, test } from "@playwright/test";
import { ALL_CATS, POLL, SLIG, seedView, settle, settleArtwork, trackErrors } from "./helpers.js";

// the sleeping slig at the mouth of the Mines, on MIP01C09, and one placed to patrol MIP01C03
const SLEEPER = { ...SLIG, name: "Slig" };
const PATROL = { game: "AE", level: "MI", path: 1, name: "Slig", x1: 800, y1: 1120 };

// the Mines' first lift, its ropes tiled from MIP01C18 down to MIP01C16 over a cell with no screen
const LIFT = { game: "AE", level: "MI", path: 1, name: "LiftPoint", x1: 4000, y1: 1500 };

// a Stockyards Scrab placed on E1P06C08, which is carried onto E1P06C09 on scene tick 22 and stays
const SCRAB = { game: "AO", level: "E1", path: 6, name: "Scrab", x1: 2551, y1: 1260 };

// a Brewery flying Slig placed on BRP09C03, over BRP09C04 beneath it from scene tick 17 to 77
const FLYER = { game: "AE", level: "BR", path: 9, name: "FlyingSlig", x1: 1185, y1: 681 };
const FLYER_BELOW = [17, 78];

// a Bonewerkz crate BWP04C06 builds, waiting undrawn on BWP04C03's cell on its scene's first tick
const CRATE = { game: "AE", level: "BW", path: 4, name: "FallingItem", x1: 611, y1: 1039 };
const CRATE_WAITS = [0, 1];

// the Free-Fire Zone hint fly, on E1P01C01
const HINT = { game: "AO", level: "E1", path: 1, name: "HintFly", x1: 5464, y1: 174 };

// an object's place with the objects shown, the patrols on and the clock run to a scene tick
async function at(page, { game, level, path, x1, y1 }, tick, show = {}, cats = ALL_CATS) {
  await seedView(page, { show: { objects: true, patrols: true, ...show }, cats });
  await page.goto(`/#${game}/${level}/${path}/${x1}/${y1}/1.00`);
  await settle(page, { game, level, path });
  await settleArtwork(page);
  await page.evaluate(async () => {
    window.__motion = await import(new URL("js/engine/motion.js", location.href).href);
  });
  await page.waitForFunction((tick) => window.__motion.sceneTick() >= tick, tick, POLL);
}

// what a paint left stepped, read in the task that painted, the scene first started over and run
// to a tick within a span where one is given
const left = (page, obj = null, within = null) =>
  page.evaluate(
    async ([obj, within, ms]) => {
      const u = (m) => new URL("js/" + m, location.href).href;
      const st = await import(u("data/state.js"));
      const config = await import(u("config.js"));
      const motion = await import(u("engine/motion.js"));
      const render = await import(u("painter/render.js"));
      const sidebar = await import(u("chrome/sidebar.js"));
      const spriteart = await import(u("painter/spriteart.js"));
      const { stepped } = await import(u("painter/spritepaint.js"));
      const restart = () => {
        sidebar.toggleShow("objects");
        sidebar.toggleShow("objects");
      };
      const deadline = Date.now() + ms;
      if (within) restart();
      while (within && motion.sceneTick() < within[0]) {
        if (Date.now() > deadline) throw new Error(`no frame from scene tick ${within[0]}`);
        await new Promise(requestAnimationFrame);
        if (motion.sceneTick() >= within[1]) restart();
      }
      render.draw();
      const standing = [...(spriteart.paintedSprites ?? [])];
      const shown = standing.filter(([t]) => config.markerShown(t)).flatMap(([, recs]) => recs);
      const asked = [...stepped.values()];
      const t =
        obj &&
        st.state.path.tlvs.find((o) => o.name === obj.name && o.x1 === obj.x1 && o.y1 === obj.y1);
      return {
        records: stepped.size,
        shown: shown.length,
        inOrder:
          stepped.size === shown.length && [...stepped.keys()].every((r, i) => r === shown[i]),
        ownSet: asked.every((s) => s.set === spriteart.setOf(st.state.data)),
        ticks: [...new Set(asked.map((s) => s.tick))],
        patrolTicks: [...new Set(asked.map((s) => s.patrolAt))],
        clock: {
          running: motion.motionRunning(),
          scene: motion.sceneTick(),
          patrol: motion.patrolTick(),
        },
        screens: t
          ? spriteart.paintedSprites
              .get(t)
              .map((r) => (stepped.has(r) ? (stepped.get(r).cam?.name ?? null) : "none left"))
          : null,
      };
    },
    [obj, within, POLL.timeout],
  );

// the patrols started over, which sets their tick apart from the scene's
const patrolsOver = (page) =>
  page.evaluate(async () => {
    const sidebar = await import(new URL("js/chrome/sidebar.js", location.href).href);
    sidebar.toggleShow("patrols");
    sidebar.toggleShow("patrols");
  });

test("a live paint leaves every shown record in the path's order, with the set and the ticks it asked them at", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await at(page, SLEEPER, 6);
  await patrolsOver(page);
  const got = await left(page);
  expect(got.shown).toBeGreaterThan(100);
  expect(got.inOrder).toBe(true);
  expect(got.ownSet).toBe(true);
  expect(got.ticks).toEqual([got.clock.scene]);
  expect(got.patrolTicks).toEqual([got.clock.patrol]);
  expect(got.clock.patrol).toBeLessThan(got.clock.scene);
  expect(errors).toEqual([]);
});

test("with the patrols off, a live paint leaves its records, a creature's among them, no tick of the patrols'", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await at(page, PATROL, 3, { patrols: false });
  const got = await left(page, PATROL);
  expect(got.patrolTicks).toEqual([null]);
  expect(got.screens).toEqual(["MIP01C03"]);
  expect(errors).toEqual([]);
});

test("a paint with the clock stopped leaves no record stepped", async ({ page }) => {
  const errors = trackErrors(page);
  await at(page, SLEEPER, 3);
  expect((await left(page)).records).toBeGreaterThan(100);
  await page.click("#settingsBtn");
  await page.uncheck("#sAnimate");
  const got = await left(page);
  expect(got.clock.running).toBe(false);
  expect(got.records).toBe(0);
  expect(errors).toEqual([]);
});

test("an export's paint leaves what the last frame stepped as it was", async ({ page }) => {
  const errors = trackErrors(page);
  await at(page, SLEEPER, 3);
  const got = await page.evaluate(async () => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const render = await import(u("painter/render.js"));
    const { stepped } = await import(u("painter/spritepaint.js"));
    render.draw();
    const frame = [...stepped];
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    render.paint(canvas.getContext("2d"), { x: 0, y: 0, z: 1 }, 64, 64, 1, false);
    const after = [...stepped];
    return {
      records: frame.length,
      same:
        after.length === frame.length &&
        after.every(([r, asked], i) => r === frame[i][0] && asked === frame[i][1]),
    };
  });
  expect(got.records).toBeGreaterThan(100);
  expect(got.same).toBe(true);
  expect(errors).toEqual([]);
});

test("a hidden category's records are not among what a live paint leaves", async ({ page }) => {
  const errors = trackErrors(page);
  await at(page, SLEEPER, 3);
  expect((await left(page, SLEEPER)).screens).toEqual(["MIP01C09"]);
  await page.evaluate(async () => {
    const { CATS } = await import(new URL("js/config.js", location.href).href);
    CATS.find((c) => c.key === "enemy").on = false;
  });
  const got = await left(page, SLEEPER);
  expect(got.screens).toEqual(["none left"]);
  expect(got.shown).toBeGreaterThan(100);
  expect(got.inOrder).toBe(true);
  expect(errors).toEqual([]);
});

test("the carried object's records, and those of the copy carried, are not among what a live paint leaves", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await at(page, SLEEPER, 3);
  await page.evaluate(async (s) => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const st = await import(u("data/state.js"));
    const render = await import(u("painter/render.js"));
    const t = st.state.path.tlvs.find((o) => o.name === s.name && o.x1 === s.x1 && o.y1 === s.y1);
    st.state.sel = t;
    render.setCarried([t.x1 + 30, t.y1, t.x2 + 30, t.y2]);
  }, SLEEPER);
  const got = await left(page, SLEEPER);
  expect(got.screens).toEqual(["none left"]);
  expect(got.records).toBe(got.shown - 1);
  expect(errors).toEqual([]);
});

test("a paint that draws no sprites leaves no record stepped", async ({ page }) => {
  const errors = trackErrors(page);
  await at(page, SLEEPER, 3);
  expect((await left(page)).records).toBeGreaterThan(100);
  await page.keyboard.press("o");
  await expect(page.locator("#tObjects")).not.toBeChecked();
  expect((await left(page)).records).toBe(0);
  expect(errors).toEqual([]);
});

test("a creature on patrol is left with the screen it has walked onto", async ({ page }) => {
  const errors = trackErrors(page);
  await at(page, SCRAB, 22);
  expect((await left(page, SCRAB)).screens).toEqual(["E1P06C09"]);
  expect(errors).toEqual([]);
});

test("a creature on patrol is left with the screen beneath its own while it flies over it", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await at(page, FLYER, 0);
  expect((await left(page, FLYER, FLYER_BELOW)).screens).toEqual(["BRP09C04"]);
  expect(errors).toEqual([]);
});

test("a falling item is left with the screen of the camera that builds it, not the one its rect's top lies on", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await at(page, CRATE, 0);
  expect((await left(page, CRATE, CRATE_WAITS)).screens).toEqual(["BWP04C06"]);
  expect(errors).toEqual([]);
});

test("a rope tiled across screens is left with the screen its foot hangs on", async ({ page }) => {
  const errors = trackErrors(page);
  await at(page, LIFT, 1);
  const [, , , ...ropes] = (await left(page, LIFT)).screens;
  expect(ropes).toEqual(["MIP01C16", "MIP01C16"]);
  expect(errors).toEqual([]);
});

test("a hint fly, which draws nothing itself, is left with the screen its point lies on", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await at(page, HINT, 1, {}, { screen: true });
  expect((await left(page, HINT)).screens).toEqual(["E1P01C01"]);
  expect(errors).toEqual([]);
});

test("a hint fly's hum is read through what a live paint leaves of it", async ({ page }) => {
  const errors = trackErrors(page);
  await at(page, HINT, 1, {}, { screen: true });
  const heard = await page.evaluate(
    async ([h, ms]) => {
      const u = (m) => new URL("js/" + m, location.href).href;
      const st = await import(u("data/state.js"));
      const motion = await import(u("engine/motion.js"));
      const render = await import(u("painter/render.js"));
      const spriteart = await import(u("painter/spriteart.js"));
      const { stepped } = await import(u("painter/spritepaint.js"));
      const t = st.state.path.tlvs.find((o) => o.name === h.name && o.x1 === h.x1);
      const [r] = spriteart.paintedSprites.get(t);
      const deadline = Date.now() + ms;
      for (;;) {
        render.draw();
        const asked = stepped.get(r);
        const { shots } = motion.resolveSounds(r, asked.set, asked.tick, asked.patrolAt);
        if (shots.length) return { tick: asked.tick, shot: shots[0] };
        if (Date.now() > deadline) throw new Error(`no hum by scene tick ${motion.sceneTick()}`);
        await new Promise(requestAnimationFrame);
      }
    },
    [HINT, POLL.timeout],
  );
  expect(heard.shot.effect).toBe("HintFly");
  expect(heard.tick - heard.shot.tick).toBeGreaterThanOrEqual(0);
  expect(heard.tick - heard.shot.tick).toBeLessThan(3);
  expect(errors).toEqual([]);
});
