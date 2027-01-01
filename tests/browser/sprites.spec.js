import { expect, test } from "@playwright/test";
import { CONN_COLORS, WIRE_COLOR } from "../../public/js/config.js";
import {
  ALL_CATS,
  BOUND,
  POLL,
  WELL,
  pixels,
  seedView,
  settle,
  settleArtwork,
  spotOf,
  trackErrors,
} from "./helpers.js";

// a Paramonian rolling ball, drawn far larger than the rectangle that places it
const BALL = { game: "AO", level: "F2", path: 4, x1: 284, y1: 696, x2: 308, y2: 720 };

// a Rupture Farms light effect under the Before Packaging walkway
const LIGHT = { game: "AO", level: "R1", path: 15, x1: 4405, y1: 233, x2: 4429, y2: 257 };

// a Stock Yards UXB, whose light is on at a fresh start
const BOMB = { game: "AO", level: "E1", path: 2, x1: 455, y1: 293 };

// the pulley of the Mines' first lift, three screens above the lift's rect, and a band
// of the top wheel's frame between the two ropes
const PULLEY = { game: "AE", level: "MI", path: 1, x1: 4025, y1: 925, x2: 4049, y2: 949 };
const WHEEL = { x1: 4032, y1: 900, x2: 4046, y2: 920 };

// a Fleech that hangs in Necrum
const HANGER = { game: "AE", level: "NE", path: 1, x1: 425, y1: 619 };

// a Bonewerkz crate that falls through the foot of BWP01C01, the camera that builds it: its
// eighteenth move, on scene tick 31, takes its anchor into the cell below with its rect
// still on its own screen; a band of its frame at that screen's foot, and the band at the
// head of BWP01C02 its foot reaches from that anchor
const CRATE = { game: "AE", level: "BW", path: 1, x1: 1007, y1: 261, x2: 1032, y2: 281 };
const CRATE_TICK = 31;
const CRATE_TOP = { x1: 990, y1: 487, x2: 1015, y2: 499 };
const UNDER_SCREEN = { x1: 990, y1: 520, x2: 1015, y2: 531 };

// two Mines doors shut at a fresh start that lead to each other, the switch controller one of
// them answers, which has no sprite, and a FeeCo Glukkon on switches, pacing from its first second
const DOOR = { game: "AE", level: "MI", path: 1, name: "Door", x1: 3925, y1: 960 };
const PARTNER = { name: "Door", x1: 3925, y1: 860 };
const CONTROLLER = { name: "MultiSwitchController", x1: 4025, y1: 860 };
const GLUKKON = { game: "AE", level: "FD", path: 11, name: "Glukkon", x1: 2475, y1: 1480 };

// the two ends of every line one paint strokes in a colour, in draw space, and the boxes the
// sprites and the markers of some objects stand in
const strokes = (page, colour, objs) =>
  page.evaluate(
    async ([colour, objs]) => {
      const u = (m) => new URL("js/" + m, location.href).href;
      const st = await import(u("data/state.js"));
      const model = await import(u("model/model.js"));
      const render = await import(u("painter/render.js"));
      const spritepaint = await import(u("painter/spritepaint.js"));
      const proto = CanvasRenderingContext2D.prototype;
      const calls = ["beginPath", "moveTo", "lineTo", "quadraticCurveTo", "stroke"];
      const own = Object.fromEntries(calls.map((k) => [k, proto[k]]));
      const lines = [];
      let points = [];
      for (const k of calls)
        proto[k] = function (...args) {
          if (k === "beginPath") points = [];
          else if (k !== "stroke") points.push(args.slice(-2));
          else if (this.strokeStyle === colour) lines.push([points[0], points.at(-1)]);
          own[k].apply(this, args);
        };
      render.draw();
      Object.assign(proto, own);
      const boxes = objs.map((o) => {
        const t = st.state.path.tlvs.find(
          (t) => t.name === o.name && t.x1 === o.x1 && t.y1 === o.y1,
        );
        return { sprite: spritepaint.spriteBoxes.get(t), marker: model.drawBox(t, st.LAYOUT) };
      });
      return { lines, boxes };
    },
    [colour, objs],
  );
const middle = (b) => [b.x + b.w / 2, b.y + b.h / 2];
const within = (b, [x, y]) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h;

test("the patrol pens draw their posts with the markers off", async ({ page }) => {
  const errors = trackErrors(page);
  await seedView(page, { show: { objects: true, markers: false, pens: true }, cats: ALL_CATS });
  await page.goto(`/?embed=1#AE/MI/1/${BOUND.x1 + 12}/${BOUND.y1 - 10}/1.00`);
  await settle(page, BOUND);
  await settleArtwork(page);
  // a post is drawn in the enemies' purple, which the mine's artwork does not carry
  const purple = (px) => {
    let n = 0;
    for (let i = 0; i < px.length; i += 4)
      if (px[i] > 150 && px[i] < 230 && px[i + 1] < 140 && px[i + 2] > 200) n++;
    return n;
  };
  const post = { x1: BOUND.x1 - 2, y1: BOUND.y1 - 30, x2: BOUND.x1 + 2, y2: BOUND.y2 };
  expect(purple(await pixels(page, post))).toBeGreaterThan(0);
  await page.evaluate(async () => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const sidebar = await import(u("chrome/sidebar.js"));
    sidebar.toggleShow("pens");
  });
  expect(purple(await pixels(page, post))).toBe(0);
  expect(errors).toEqual([]);
});

test("a lift's top wheel is drawn at its pulley, screens above the lift's own rect", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await seedView(page, { show: { objects: true }, cats: ALL_CATS });
  await page.goto(`/?embed=1#AE/MI/1/${PULLEY.x1 + 12}/${PULLEY.y1 + 12}/1.00`);
  await settle(page, PULLEY);
  await settleArtwork(page);
  const withWheel = await pixels(page, WHEEL);
  await page.evaluate(async () => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const sidebar = await import(u("chrome/sidebar.js"));
    sidebar.toggleShow("objects");
  });
  expect(await pixels(page, WHEEL)).not.toEqual(withWheel);
  expect(errors).toEqual([]);
});

test("a falling item is drawn on the screen of the camera that builds it, not the one its anchor lies in", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await seedView(page, { show: { objects: true }, cats: ALL_CATS });
  await page.goto(`/?embed=1#AE/BW/1/${CRATE.x1 + 12}/510/1.00`);
  await settle(page, CRATE);
  await settleArtwork(page);
  // both bands at the crate's tick, as painted and with the hazards hidden, read in the one
  // task that paints them; a frame that ran past the tick starts the scene over
  const [top, under] = await page.evaluate(
    async ([tick, bands, ms]) => {
      const u = (m) => new URL("js/" + m, location.href).href;
      const st = await import(u("data/state.js"));
      const config = await import(u("config.js"));
      const motion = await import(u("engine/motion.js"));
      const render = await import(u("painter/render.js"));
      const sidebar = await import(u("chrome/sidebar.js"));
      const ctx = document.getElementById("cv").getContext("2d");
      const read = (r) => {
        const z = st.state.cam.z;
        const at = (x, y) => [(st.dX(x) - st.state.cam.x) * z, (st.dY(y) - st.state.cam.y) * z];
        const [x1, y1] = at(r.x1, r.y1),
          [x2, y2] = at(r.x2, r.y2);
        return [
          ...ctx.getImageData(
            Math.round(x1),
            Math.round(y1),
            Math.round(x2 - x1),
            Math.round(y2 - y1),
          ).data,
        ];
      };
      const deadline = Date.now() + ms;
      while (motion.sceneTick() !== tick) {
        if (Date.now() > deadline) throw new Error(`no frame at scene tick ${tick}`);
        if (motion.sceneTick() > tick) {
          sidebar.toggleShow("objects");
          sidebar.toggleShow("objects");
        }
        await new Promise(requestAnimationFrame);
      }
      const hazard = config.CATS.find((c) => c.key === "hazard");
      render.draw();
      const shown = bands.map(read);
      hazard.on = false;
      render.draw();
      const bare = bands.map(read);
      hazard.on = true;
      return shown.map((px, i) => px.filter((v, k) => v !== bare[i][k]).length);
    },
    [CRATE_TICK, [CRATE_TOP, UNDER_SCREEN], POLL.timeout],
  );
  expect(top).toBeGreaterThan(0);
  expect(under).toBe(0);
  expect(errors).toEqual([]);
});

// where on the page a point of the world stands
const clientOf = (page, world) =>
  page.evaluate(async (w) => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const st = await import(u("data/state.js"));
    const r = document.getElementById("cv").getBoundingClientRect();
    return {
      x: r.left + (st.dX(w.x) - st.state.cam.x) * st.state.cam.z,
      y: r.top + (st.dY(w.y) - st.state.cam.y) * st.state.cam.z,
    };
  }, world);

test("over a sprite's image, the hover names what the eye sees before an unseen rectangle beneath", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await seedView(page, { show: { objects: true, markers: false }, cats: ALL_CATS });
  // the lift's rope runs over a lift stop two screens up, whose rectangle draws nothing
  const spot = { x: 4038, y: 992 };
  await page.goto(`/?embed=1#AE/MI/1/${spot.x}/${spot.y}/1.00`);
  await settle(page, PULLEY);
  await settleArtwork(page);
  const client = await clientOf(page, spot);
  await page.mouse.move(client.x, client.y);
  const tip = page.locator("#tip");
  await expect(tip).toContainText("LiftPoint (4000,980)");
  await expect(tip).toContainText("LiftPoint (4000,1500)");
  expect((await tip.textContent()).indexOf("LiftPoint (4000,1500)")).toBeLessThan(
    (await tip.textContent()).indexOf("LiftPoint (4000,980)"),
  );
  expect(errors).toEqual([]);
});

test("where two sprites as large overlap, the hover names the one that lies on top first", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await seedView(page, { show: { objects: true, markers: false }, cats: ALL_CATS });
  // the edge a shut trap door has over the one placed after it, beside it
  const spot = { x: 449, y: 891 };
  await page.goto(`/?embed=1#AE/BA/3/${spot.x}/${spot.y}/1.00`);
  await settle(page, { game: "AE", level: "BA", path: 3 });
  await settleArtwork(page);
  const client = await clientOf(page, spot);
  await page.mouse.move(client.x, client.y);
  const tip = page.locator("#tip");
  await expect(tip).toContainText("TrapDoor (425,880)");
  await expect(tip).toContainText("TrapDoor (450,880)");
  const said = await tip.textContent();
  expect(said.indexOf("TrapDoor (425,880)")).toBeLessThan(said.indexOf("TrapDoor (450,880)"));
  expect(errors).toEqual([]);
});

// where on the page a leaf of the well stands, the clock held on a tick that has one well clear
// of the well's rectangle
const leafHeld = (page) =>
  page.evaluate(
    async ([w, ms]) => {
      const u = (m) => new URL("js/" + m, location.href).href;
      const st = await import(u("data/state.js"));
      const render = await import(u("painter/render.js"));
      const spriteart = await import(u("painter/spriteart.js"));
      const motion = await import(u("engine/motion.js"));
      const t = st.state.path.tlvs.find((o) => o.name === "WellExpress" && o.x1 === w.x1);
      const set = spriteart.setOf(st.state.data);
      const [r] = spriteart.paintedSprites.get(t);
      const flying = () =>
        motion.brainAt(r, set, motion.sceneTick()).state.fx.find((q) => q.y / 65536 < w.y1 - 20);
      const deadline = Date.now() + ms;
      while (!flying()) {
        if (Date.now() > deadline) throw new Error(`no leaf by scene tick ${motion.sceneTick()}`);
        await new Promise(requestAnimationFrame);
      }
      motion.setTickRate(1e-6);
      render.draw();
      const q = flying();
      const box = document.getElementById("cv").getBoundingClientRect();
      const { cam } = st.state;
      return {
        x: box.left + (st.dX(q.x / 65536 - 7) - cam.x) * cam.z,
        y: box.top + (st.dY(q.y / 65536 - 14) - cam.y) * cam.z,
      };
    },
    [WELL, POLL.timeout],
  );

test("a well is pointed at over its rectangle, and not over a leaf it has let go", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await seedView(page, { show: { objects: true, markers: false }, cats: { door: true } });
  await page.goto(`/?embed=1#AE/MI/1/${WELL.x1 + 12}/${WELL.y1 - 30}/2.00`);
  await settle(page, WELL);
  const leaf = await leafHeld(page);
  const tip = page.locator("#tip");
  const rect = await spotOf(page, { name: "WellExpress", world: [WELL.x1, WELL.y1] });
  await page.mouse.move(rect.x, rect.y);
  await expect(tip).toContainText("WellExpress (875,940)");
  await page.mouse.move(leaf.x, leaf.y);
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const el = document.getElementById("tip");
          return el.style.display === "none" || !el.textContent.includes("WellExpress");
        }),
      POLL,
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test("a sprite larger than its rectangle is hovered over its whole image", async ({ page }) => {
  const errors = trackErrors(page);
  await seedView(page, { show: { objects: true }, cats: ALL_CATS });
  await page.goto(`/?embed=1#AO/F2/4/${BALL.x1 + 12}/${BALL.y1 + 12}/1.60`);
  await settle(page, BALL);
  await settleArtwork(page);
  // a point inside the drawn sprite but clear of the placed rectangle
  const spot = await page.evaluate(async (b) => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const st = await import(u("data/state.js"));
    const spritepaint = await import(u("painter/spritepaint.js"));
    const model = await import(u("model/model.js"));
    const t = st.state.path.tlvs.find((o) => o.name === "RollingBall" && o.x1 === b.x1);
    const [marker, sprite] = spritepaint.hitBoxes(t, st.LAYOUT);
    if (!sprite) return null;
    const r = document.getElementById("cv").getBoundingClientRect();
    const client = (x, y) => ({
      x: r.left + (x - st.state.cam.x) * st.state.cam.z,
      y: r.top + (y - st.state.cam.y) * st.state.cam.z,
    });
    const outside = (x, y) =>
      x < marker.x - 6 || x > marker.x + Math.max(marker.w, 10) + 6 || y < marker.y - 6;
    for (const [x, y] of [
      [sprite.x + 3, sprite.y + 3],
      [sprite.x + sprite.w - 3, sprite.y + 3],
      [sprite.x + 3, sprite.y + sprite.h - 3],
    ])
      if (outside(x, y))
        return {
          ...client(x, y),
          area: sprite.w * sprite.h,
          placed: model.drawBox(t, st.LAYOUT).w,
        };
    return null;
  }, BALL);
  expect(spot).not.toBeNull();
  await page.mouse.move(spot.x, spot.y);
  await expect(page.locator("#tip")).toContainText(`RollingBall (${BALL.x1},${BALL.y1})`);
  expect(errors).toEqual([]);
});

test("the scenery carries no label until the setting asks, then it does", async ({ page }) => {
  const errors = trackErrors(page);
  await seedView(page, { show: { objects: true, labels: true }, cats: ALL_CATS });
  await page.goto(`/#AO/R1/15/${LIGHT.x1 + 30}/${LIGHT.y1}/2.00`);
  await settle(page, LIGHT);
  await settleArtwork(page);
  // the label's colour is the Scenery filter's own, nowhere in the artwork above the light
  const pink = (px) => {
    let n = 0;
    for (let i = 0; i < px.length; i += 4)
      if (px[i] > 220 && px[i + 1] > 150 && px[i + 1] < 200 && px[i + 2] > 170) n++;
    return n;
  };
  const band = { x1: LIGHT.x1, y1: LIGHT.y1 - 8, x2: LIGHT.x1 + 60, y2: LIGHT.y1 - 1 };
  expect(pink(await pixels(page, band))).toBe(0);
  await page.click("#settingsBtn");
  await page.check("#sLabelScenery");
  await page.click("#settingsClose");
  await page.evaluate(async () => {
    const render = await import(new URL("js/painter/render.js", location.href).href);
    render.draw();
  });
  expect(pink(await pixels(page, band))).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("a hint fly's label stands above the cell its letters take", async ({ page }) => {
  const errors = trackErrors(page);
  await seedView(page, { show: { objects: true, labels: true }, cats: { screen: true } });
  await page.goto("/?embed=1#AO/E1/1/5464/174/2.00");
  await settle(page, { game: "AO", level: "E1", path: 1 });
  await settleArtwork(page);
  // every label one paint writes, read off the canvas's own text call
  const drawn = await page.evaluate(async () => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const st = await import(u("data/state.js"));
    const render = await import(u("painter/render.js"));
    const model = await import(u("model/model.js"));
    const t = st.state.path.tlvs.find((o) => o.name === "HintFly" && o.x1 === 5464);
    const box = model.drawBox(t, st.LAYOUT);
    const written = [];
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y) {
      written.push({ text, x, y });
      fillText.call(this, text, x, y);
    };
    render.draw();
    CanvasRenderingContext2D.prototype.fillText = fillText;
    return { labels: written.filter((w) => w.text === "HintFly" && w.x === box.x), box };
  });
  // the letters stand from eight units above the hint's point, the rect's corner
  expect(drawn.labels).toEqual([{ text: "HintFly", x: drawn.box.x, y: drawn.box.y - 9 - 3 / 2 }]);
  expect(errors).toEqual([]);
});

test("a hanging Fleech's tongue is painted between its mouth and its hoist", async ({ page }) => {
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seedView(page, { show: { objects: true }, cats: ALL_CATS });
  await page.goto("/#AE/NE/1");
  await settle(page, HANGER);
  await settleArtwork(page);
  // the pixel midway along the tongue's second stretch, with the tongue and with its brain made to
  // let it go
  const read = await page.evaluate(async (w) => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const st = await import(u("data/state.js"));
    const model = await import(u("model/model.js"));
    const motion = await import(u("engine/motion.js"));
    const render = await import(u("painter/render.js"));
    const spriteart = await import(u("painter/spriteart.js"));
    const { data, lvl, path } = st.state;
    const set = spriteart.setOf(data);
    const t = path.tlvs.find((o) => o.name === "Fleech" && o.x1 === w.x1 && o.y1 === w.y1);
    const [r] = spriteart.spriteRecords(data, lvl, path, set).get(t);
    const brain = motion.brainAt(r, set, 0).state;
    const [[ax, ay], [bx, by]] = brain.strip.pts.slice(1, 3);
    const at = { x: st.dX((ax + bx) / 2), y: st.dY((ay + by) / 2), z: 2 };
    const cv = document.getElementById("cv");
    Object.assign(st.state.cam, model.centerCam(at, cv.clientWidth, cv.clientHeight));
    const pixel = () => {
      render.draw();
      const [x, y] = [Math.round(cv.width / 2), Math.round(cv.height / 2)];
      return [...cv.getContext("2d").getImageData(x, y, 1, 1).data];
    };
    const held = brain.strip;
    const drawn = pixel();
    brain.strip = null;
    const bare = pixel();
    brain.strip = held;
    return { drawn, bare };
  }, HANGER);
  expect(read.drawn).not.toEqual(read.bare);
  expect(errors).toEqual([]);
});

test("a UXB's light is added in full to the bomb under it", async ({ page }) => {
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seedView(page, { show: { objects: true }, cats: ALL_CATS });
  await page.goto(`/#AO/E1/2/${BOMB.x1}/${BOMB.y1}/1.00`);
  await settle(page, BOMB);
  await settleArtwork(page);
  const { art, bare, lit } = await page.evaluate(async (w) => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const { state } = await import(u("data/state.js"));
    const motion = await import(u("engine/motion.js"));
    const render = await import(u("painter/render.js"));
    const screens = await import(u("painter/screens.js"));
    const spriteart = await import(u("painter/spriteart.js"));
    const spritepaint = await import(u("painter/spritepaint.js"));
    const t = state.path.tlvs.find((o) => o.name === "UXB" && o.x1 === w.x1 && o.y1 === w.y1);
    // the view on whole pixels, so a texel is a pixel
    state.cam.x = Math.round(state.cam.x);
    state.cam.y = Math.round(state.cam.y);
    const recs = spriteart.paintedSprites.get(t);
    const [light, bomb] = recs;
    const paint = (...only) => {
      recs.splice(0, recs.length, ...only);
      render.draw();
    };
    paint(light);
    const { x, y, w: across, h: down } = spritepaint.spriteBoxes.get(t);
    const read = () =>
      document
        .getElementById("cv")
        .getContext("2d")
        .getImageData(x - state.cam.x, y - state.cam.y, across, down).data;
    paint(bomb);
    const bare = [...read()];
    paint(light, bomb);
    const lit = [...read()];
    const set = spriteart.setOf(state.data);
    const { anim, frame } = motion.resolveRecord(light, set, 0);
    const [sheet, fx, fy, fw, fh] = anim.frames[frame];
    const cut = new OffscreenCanvas(fw, fh).getContext("2d");
    cut.drawImage(screens.img(set.sheets[sheet]), -fx, -fy);
    return { art: [...cut.getImageData(0, 0, across, down).data], bare, lit };
  }, BOMB);
  const added = bare.map((v, i) => (i % 4 < 3 && art[i | 3] ? Math.min(255, v + art[i]) : v));
  expect(added).not.toEqual(bare);
  expect(lit).toEqual(added);
  expect(errors).toEqual([]);
});

test("a strip's half-clear quad is painted skewed across its opaque one, the way its lean says", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seedView(page, { show: { objects: true }, cats: ALL_CATS });
  await page.goto("/#AE/NE/1");
  await settle(page, HANGER);
  await settleArtwork(page);
  // a strip made to run forty units across and thirty up from the tongue's hold point, each way: a
  // point a unit and a half over its middle, which its half-clear quad alone covers, and one three over
  const read = await page.evaluate(async (w) => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const st = await import(u("data/state.js"));
    const model = await import(u("model/model.js"));
    const motion = await import(u("engine/motion.js"));
    const render = await import(u("painter/render.js"));
    const spriteart = await import(u("painter/spriteart.js"));
    const { data, lvl, path } = st.state;
    const set = spriteart.setOf(data);
    const t = path.tlvs.find((o) => o.name === "Fleech" && o.x1 === w.x1 && o.y1 === w.y1);
    const [r] = spriteart.spriteRecords(data, lvl, path, set).get(t);
    const brain = motion.brainAt(r, set, 0).state;
    const cv = document.getElementById("cv");
    const pixel = (x, y) => {
      const at = { x: st.dX(x), y: st.dY(y), z: 6 };
      Object.assign(st.state.cam, model.centerCam(at, cv.clientWidth, cv.clientHeight));
      render.draw();
      const [px, py] = [Math.round(cv.width / 2), Math.round(cv.height / 2)];
      return [...cv.getContext("2d").getImageData(px, py, 1, 1).data];
    };
    const held = brain.strip;
    const [x, y] = held.pts[4];
    const out = [];
    for (const way of [1, -1]) {
      const spots = [
        [x + 20 * way, y - 16.4],
        [x + 20 * way, y - 18],
      ];
      brain.strip = {
        ...held,
        pts: [
          [x, y],
          [x + 40 * way, y - 30],
        ],
      };
      const drawn = spots.map((spot) => pixel(...spot));
      brain.strip = null;
      out.push({ drawn, bare: spots.map((spot) => pixel(...spot)) });
    }
    brain.strip = held;
    return out;
  }, HANGER);
  for (const { drawn, bare } of read) {
    expect(drawn[0]).not.toEqual(bare[0]);
    expect(drawn[1]).toEqual(bare[1]);
  }
  expect(errors).toEqual([]);
});

test("a tint is added over the whole of the screen it names and nothing of the next", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seedView(page, { show: { objects: true }, cats: ALL_CATS });
  await page.goto("/#AE/NE/1");
  await settle(page, HANGER);
  await settleArtwork(page);
  // a tint made for a hanging Fleech's brain to hold: the corners of its screen, a pixel in from each,
  // and the pixel past its right edge and past its foot
  const read = await page.evaluate(async (w) => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const st = await import(u("data/state.js"));
    const model = await import(u("model/model.js"));
    const motion = await import(u("engine/motion.js"));
    const placement = await import(u("painter/placement.js"));
    const render = await import(u("painter/render.js"));
    const spriteart = await import(u("painter/spriteart.js"));
    const { data, lvl, path, cam } = st.state;
    const set = spriteart.setOf(data);
    const t = path.tlvs.find((o) => o.name === "Fleech" && o.x1 === w.x1 && o.y1 === w.y1);
    const [r] = spriteart.spriteRecords(data, lvl, path, set).get(t);
    const brain = motion.brainAt(r, set, 0).state;
    const { dx, dy } = placement.cameraAt(st.LAYOUT, r.x, r.y);
    const { visW, visH } = st.LAYOUT;
    const cv = document.getElementById("cv");
    const pixels = () =>
      [
        [1, 1],
        [visW - 2, 1],
        [1, visH - 2],
        [visW - 2, visH - 2],
        [visW + 1, 90],
        [90, visH + 1],
      ].map(([x, y]) => {
        const at = { x: dx + x + 0.5, y: dy + y + 0.5, z: 4 };
        Object.assign(cam, model.centerCam(at, cv.clientWidth, cv.clientHeight));
        render.draw();
        const [px, py] = [Math.floor(cv.width / 2), Math.floor(cv.height / 2)];
        return [...cv.getContext("2d").getImageData(px, py, 1, 1).data];
      });
    const bare = pixels();
    brain.tint = { rgb: [100, 0, 0], blend: 3, layer: 39, cam: { x: r.x, y: r.y } };
    const drawn = pixels();
    brain.tint = null;
    return { bare, drawn };
  }, HANGER);
  const lit = read.bare.map(([red, ...rest], i) => [
    i < 4 ? Math.min(255, red + 25) : red,
    ...rest,
  ]);
  expect(read.drawn).toEqual(lit);
  expect(errors).toEqual([]);
});

test("a Z lights the pixels of its lines alone, each by the whole of what it adds", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seedView(page, { show: { objects: true }, cats: ALL_CATS });
  await page.goto(`/#AE/NE/1/${HANGER.x1}/${HANGER.y1}/1.00`);
  await settle(page, HANGER);
  await settleArtwork(page);
  const { bare, drawn, lit } = await page.evaluate(async (w) => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const st = await import(u("data/state.js"));
    const lines = await import(u("painter/lines.js"));
    const motion = await import(u("engine/motion.js"));
    const render = await import(u("painter/render.js"));
    const spriteart = await import(u("painter/spriteart.js"));
    const { cam, data, lvl, path } = st.state;
    const set = spriteart.setOf(data);
    const t = path.tlvs.find((o) => o.name === "Fleech" && o.x1 === w.x1 && o.y1 === w.y1);
    const [r] = spriteart.spriteRecords(data, lvl, path, set).get(t);
    const { fx } = motion.brainAt(r, set, 0).state;
    // the view on whole pixels, and the Z's point between two, beside the Fleech
    cam.x = Math.round(cam.x);
    cam.y = Math.round(cam.y);
    const z = { kind: "z", x: w.x1 - 59.3, y: w.y1 + 0.7, scale: 0.7, rgb: [70, 70, 20] };
    const read = () => {
      render.draw();
      const [x, y] = [st.dX(Math.trunc(z.x)) - cam.x, st.dY(Math.trunc(z.y)) - cam.y];
      const ctx = document.getElementById("cv").getContext("2d");
      return [...ctx.getImageData(x - 4, y - 4, 9, 9).data];
    };
    const bare = read();
    fx.push({ ...z, layer: r.layer, born: 0 });
    const drawn = read();
    fx.pop();
    return { bare, drawn, lit: lines.litPixels(z) };
  }, HANGER);
  const added = [...bare];
  for (const { x, y, rgb } of lit)
    rgb.forEach((v, c) => (added[4 * (9 * (y + 4) + x + 4) + c] += v));
  expect(added).not.toEqual(bare);
  expect(drawn).toEqual(added);
  expect(errors).toEqual([]);
});

test("Dim backgrounds dims the foreground masks drawn over the sprites too", async ({ page }) => {
  const errors = trackErrors(page);
  // no categories on: with the objects off every marker draws, and one could cover the pixel
  await seedView(page, {
    show: { objects: true, dim: true, labels: false, grid: false },
  });
  await page.goto("/?embed=1#AO/R1/15");
  await settle(page, { game: "AO", level: "R1", path: 15 });
  // a point inside a piece of foreground: the first opaque pixel of the first mask
  const at = await page.evaluate(async () => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const st = await import(u("data/state.js"));
    const { path } = st.state;
    const c = path.cams.find((c) => c.masks);
    const im = new Image();
    im.src = new URL(c.masks[0][1], location.href).href;
    await im.decode();
    const oc = document.createElement("canvas");
    oc.width = im.naturalWidth;
    oc.height = im.naturalHeight;
    const octx = oc.getContext("2d");
    octx.drawImage(im, 0, 0);
    const px = octx.getImageData(0, 0, oc.width, oc.height).data;
    let i = 0;
    while (i < px.length && px[i + 3] === 0) i += 4;
    const p = i / 4;
    const L = st.LAYOUT;
    const x = (c.cell % path.w) * L.worldW + L.winX + ((p % oc.width) * L.visW) / oc.width;
    const y =
      Math.floor(c.cell / path.w) * L.worldH +
      L.winY +
      (Math.floor(p / oc.width) * L.visH) / oc.height;
    return { x, y };
  });
  await page.evaluate((p) => {
    location.hash = `#AO/R1/15/${p.x}/${p.y}/1.00`;
  }, at);
  await settle(page, { game: "AO", level: "R1", path: 15 });
  const read = () =>
    page.evaluate(async (p) => {
      const u = (m) => new URL("js/" + m, location.href).href;
      const st = await import(u("data/state.js"));
      const render = await import(u("painter/render.js"));
      const spriteart = await import(u("painter/spriteart.js"));
      await spriteart.preloadPath(st.state.path);
      render.draw();
      const z = st.state.cam.z;
      const x = Math.round((st.dX(p.x) - st.state.cam.x) * z),
        y = Math.round((st.dY(p.y) - st.state.cam.y) * z);
      return [...document.getElementById("cv").getContext("2d").getImageData(x, y, 1, 1).data];
    }, at);
  const toggle = (key) =>
    page.evaluate(async (k) => {
      const sidebar = await import(new URL("js/chrome/sidebar.js", location.href).href);
      sidebar.toggleShow(k);
    }, key);
  // the foreground is the same art as the screen beneath it, so a dimmed mask
  // reads as the dimmed screen does, give or take the compositing's rounding
  const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 3);
  const dimmedOverSprites = await read();
  await toggle("objects");
  const dimmedScreen = await read();
  expect(close(dimmedOverSprites, dimmedScreen), `${dimmedOverSprites} vs ${dimmedScreen}`).toBe(
    true,
  );
  await toggle("dim");
  expect(close(await read(), dimmedScreen)).toBe(false);
  expect(errors).toEqual([]);
});

test("an arrow runs between the middles of its objects' sprites", async ({ page }) => {
  const errors = trackErrors(page);
  await seedView(page, { show: { objects: true, conn: true }, cats: ALL_CATS });
  await page.goto(`/?embed=1#AE/MI/1/${DOOR.x1}/${DOOR.y1}/1.00`);
  await settle(page, DOOR);
  await settleArtwork(page);
  const { lines, boxes } = await strokes(page, CONN_COLORS.Door, [DOOR, PARTNER]);
  const [from, to] = boxes;
  expect(lines).toContainEqual([middle(from.sprite), middle(to.sprite)]);
  expect(errors).toEqual([]);
});

test("a wire runs from the middle of a marker to the middle of a sprite", async ({ page }) => {
  const errors = trackErrors(page);
  await seedView(page, { show: { objects: true, wires: true }, cats: ALL_CATS });
  await page.goto(`/?embed=1#AE/MI/1/${DOOR.x1}/${DOOR.y1}/1.00`);
  await settle(page, DOOR);
  await settleArtwork(page);
  const { lines, boxes } = await strokes(page, WIRE_COLOR, [CONTROLLER, DOOR]);
  const [from, to] = boxes;
  expect(lines).toContainEqual([middle(from.marker), middle(to.sprite)]);
  expect(errors).toEqual([]);
});

test("a wire goes where a creature on patrol walks", async ({ page }) => {
  const errors = trackErrors(page);
  await seedView(page, { show: { objects: true, patrols: true, wires: true }, cats: ALL_CATS });
  await page.goto(`/?embed=1#AE/FD/11/${GLUKKON.x1}/${GLUKKON.y1}/1.00`);
  await settle(page, GLUKKON);
  await settleArtwork(page);
  await page.evaluate(async () => {
    window.__motion = await import(new URL("js/engine/motion.js", location.href).href);
  });
  // far enough for it to stand clear of its marker
  await page.waitForFunction(() => window.__motion.patrolTick() > 30, null, POLL);
  const { lines, boxes } = await strokes(page, WIRE_COLOR, [GLUKKON]);
  const [{ sprite, marker }] = boxes;
  expect(sprite.x).toBeGreaterThan(marker.x + marker.w);
  const points = lines.flat();
  expect(points.filter((p) => within(sprite, p)).length).toBeGreaterThan(0);
  expect(points.filter((p) => within(marker, p))).toEqual([]);
  expect(errors).toEqual([]);
});
