import { expect, test } from "@playwright/test";
import { ALL_CATS, seedView, settle, settleArtwork, trackErrors } from "./helpers.js";

// a Fleech that hangs in Necrum, whose brain can be made to give off anything
const HANGER = { game: "AE", level: "NE", path: 1, x1: 425, y1: 619 };
// a meter of Bonewerkz's that starts full
const METER = { game: "AE", level: "BW", path: 4, x1: 2432, y1: 311 };

test("a ring lights its band and nothing inside it or out", async ({ page }) => {
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seedView(page, { show: { objects: true }, cats: ALL_CATS });
  await page.goto("/#AE/NE/1");
  await settle(page, HANGER);
  await settleArtwork(page);
  // a ring as wide across as it is tall, its band from twenty units to thirty of its point: the point,
  // the band's middle four ways, and as far out again
  const read = await page.evaluate(async (w) => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const st = await import(u("data/state.js"));
    const model = await import(u("model/model.js"));
    const motion = await import(u("engine/motion.js"));
    const render = await import(u("painter/render.js"));
    const spriteart = await import(u("painter/spriteart.js"));
    const { data, lvl, path, cam } = st.state;
    const set = spriteart.setOf(data);
    const t = path.tlvs.find((o) => o.name === "Fleech" && o.x1 === w.x1 && o.y1 === w.y1);
    const [r] = spriteart.spriteRecords(data, lvl, path, set).get(t);
    const brain = motion.brainAt(r, set, 0).state;
    const [x, y] = [Math.trunc(r.x), Math.trunc(r.y)];
    const cv = document.getElementById("cv");
    const pixels = () =>
      [
        [0, 0],
        [25, 0],
        [-25, 0],
        [0, 25],
        [0, -25],
        [35, 0],
        [0, -35],
      ].map(([across, down]) => {
        const at = { x: st.dX(x + across) + 0.5, y: st.dY(y + down) + 0.5, z: 4 };
        Object.assign(cam, model.centerCam(at, cv.clientWidth, cv.clientHeight));
        render.draw();
        const [px, py] = [Math.floor(cv.width / 2), Math.floor(cv.height / 2)];
        return [...cv.getContext("2d").getImageData(px, py, 1, 1).data];
      });
    const bare = pixels();
    const held = brain.fx;
    const band = { outer: 30 * 65536, inner: 20 * 65536 };
    const anywhere = [-1e6, -1e6, 1e6, 1e6];
    const on = { cam: { x, y }, win: anywhere, born: 0 };
    brain.fx = [...held, { kind: "ring", x, y, rgb: [0, 60, 0], ...band, ...on }];
    const drawn = pixels();
    brain.fx = held;
    return { bare, drawn };
  }, HANGER);
  const lit = read.bare.map(([red, green, ...rest], i) => [
    red,
    i > 0 && i < 5 ? Math.min(255, green + 60) : green,
    ...rest,
  ]);
  expect(read.drawn).toEqual(lit);
  expect(errors).toEqual([]);
});

test("a brain's polygons stand over what is behind them, a pixel a unit of the screen's art, and over nothing beside them", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seedView(page, { show: { objects: true }, cats: ALL_CATS });
  await page.goto("/#AE/NE/1");
  await settle(page, HANGER);
  await settleArtwork(page);
  // a square of four units shaded from its left to its right, and another across it that goes down
  // under it: the middle of each pixel of its second row, and of the one before it and after it
  const read = await page.evaluate(async (w) => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const st = await import(u("data/state.js"));
    const model = await import(u("model/model.js"));
    const motion = await import(u("engine/motion.js"));
    const render = await import(u("painter/render.js"));
    const spriteart = await import(u("painter/spriteart.js"));
    const { data, lvl, path, cam } = st.state;
    const set = spriteart.setOf(data);
    const t = path.tlvs.find((o) => o.name === "Fleech" && o.x1 === w.x1 && o.y1 === w.y1);
    const [r] = spriteart.spriteRecords(data, lvl, path, set).get(t);
    const brain = motion.brainAt(r, set, 0).state;
    const [x, y] = [Math.trunc(r.x), Math.trunc(r.y) + 30];
    const cv = document.getElementById("cv");
    const row = () =>
      [-1, 0, 1, 2, 3, 4, 5].map((across) => {
        const at = { x: st.dX(x + across) + 0.5, y: st.dY(y + 1) + 0.5, z: 8 };
        Object.assign(cam, model.centerCam(at, cv.clientWidth, cv.clientHeight));
        render.draw();
        const [px, py] = [Math.floor(cv.width / 2), Math.floor(cv.height / 2)];
        return [...cv.getContext("2d").getImageData(px, py, 1, 1).data];
      });
    const square = (left, from, to) =>
      [
        [0, 0, from],
        [0, 4, from],
        [4, 0, to],
        [4, 4, to],
      ].map(([across, down, red]) => ({ x: left + across, y: y + down, rgb: [red, 127, 0] }));
    const bare = row();
    brain.faces = { x, y, faces: [square(x, 0, 40), square(x + 1, 200, 200)] };
    const drawn = row();
    delete brain.faces;
    return { bare, drawn };
  }, HANGER);
  const shades = [0, 10, 20, 30, 200].map((red) => [red, 127, 0, 255]);
  expect(read.drawn).toEqual([read.bare[0], ...shades, read.bare[6]]);
  expect(errors).toEqual([]);
});

test("a meter is pointed at where its dial stands, over its marker", async ({ page }) => {
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seedView(page, { show: { objects: true }, cats: ALL_CATS });
  await page.goto(`/#AE/BW/4/${METER.x1}/${METER.y1}/2.00`);
  await settle(page, METER);
  await settleArtwork(page);
  const boxes = await page.evaluate(async (w) => {
    const u = (m) => new URL("js/" + m, location.href).href;
    const st = await import(u("data/state.js"));
    const render = await import(u("painter/render.js"));
    const spritepaint = await import(u("painter/spritepaint.js"));
    const t = st.state.path.tlvs.find((o) => o.x1 === w.x1 && o.y1 === w.y1);
    render.draw();
    return spritepaint
      .hitBoxes(t, st.LAYOUT)
      .map(({ x, y, w, h, drawn }) => [x - st.dX(t.x1), y - st.dY(t.y1), w, h, drawn]);
  }, METER);
  expect(boxes).toEqual([
    [0, 0, 24, 24, false],
    [-4, -24, 42, 15, true],
  ]);
  expect(errors).toEqual([]);
});
