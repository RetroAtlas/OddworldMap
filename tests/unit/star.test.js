import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord } from "../../public/js/engine/motion.js";
import { cameraOf, frameRect } from "../../public/js/painter/placement.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { swapped } from "./madeup.js";
import { data, sheets } from "./spriterecords.js";

const levels = data.AO.levels;
const find = (short, id) => {
  const lvl = levels.find((l) => l.short === short);
  return { lvl, path: lvl.paths.find((p) => p.id === id) };
};
// what is drawn of a placed light with fields of its own
function light(short, id, place, fields = {}, set = sheets.AO) {
  const { lvl, path } = find(short, id);
  const t = path.tlvs[place];
  const made = { ...t, fields: { ...t.fields, ...fields } };
  return spriteDraws(data.AO, lvl, swapped(path, t, made), made, set);
}
const loaded = (byte) => ({ ...sheets.AO, dice: new Array(256).fill(byte) });
// how bright it is on each tick from the first, in all three channels alike
function shades([r], ticks, set = sheets.AO) {
  return Array.from({ length: ticks }, (_, i) => {
    const { rgb } = resolveRecord(r, set, i + 1);
    assert.equal(new Set(rgb).size, 1);
    return rgb[0];
  });
}
const low = (n) => new Array(n).fill(96);

test("star: it burns low and flares, each for as long and the flare as bright as it rolls, where the disc's update has it", () => {
  assert.deepEqual(shades(light("E1", 1, 7), 42), [
    ...[105, 105, 105, 105, 105, 98, 250, 255, 246, 98], // as built, then the first flare
    ...[...low(7), 98, 198, 255, 255, 198, 98],
    ...[...low(7), 98, 180, 241, 255, 241, 180, 98],
    ...[...low(4), 98],
  ]);
  const [short, long] = [0, 255].map((b) => shades(light("E1", 1, 7), 25, loaded(b)));
  const quick = [...low(4), 203, 245, 200];
  assert.deepEqual(short, [105, 96, 232, 255, 228, ...quick, ...quick, ...quick.slice(0, 6)]);
  assert.deepEqual(long, [
    ...[105, 105, 105, 105, 120, 255, 255, 255, 120],
    ...[...low(5), 120, 232, 255, 229, 120, ...low(5), 120],
  ]);
});

test("star: it is three pixels by four of its first frame from its record's corner, half clear, whatever its type, size or way", () => {
  for (const fields of [{}, { size: 12 }, { direction: 0 }, { type: 2 }, { type: 7 }]) {
    const [r] = light("E1", 1, 7, fields);
    const where = JSON.stringify(fields);
    assert.deepEqual([r.anim, r.layer, r.blend, r.semi], ["Star", 17, 0, true], where);
    const { frame, flip } = resolveRecord(r, sheets.AO, 20);
    const rect = frameRect(sheets.AO.anims.Star.frames[frame], r, flip);
    assert.deepEqual([r.x, r.y, rect, frame], [2466, 234, { x: 0, y: 0, w: 3, h: 4 }, 0], where);
    const { wx, wy } = cameraOf(r, r, data.AO.geometry);
    assert.deepEqual([wx, wy], [2304, 120], where);
  }
});

test("star: each light over the Stockyards' first four paths and its Return's is one, and a lamp of the Stockyards' sixth or the farms glows", () => {
  const seen = new Map();
  for (const lvl of levels)
    for (const path of lvl.paths)
      for (const t of path.tlvs) {
        if (t.name !== "LightEffect") continue;
        const [r] = spriteDraws(data.AO, lvl, path, t, sheets.AO);
        const key = `${lvl.short} ${path.id}`;
        if (!seen.has(key)) seen.set(key, { stars: 0, lamps: 0 });
        seen.get(key)[r.anim === "Star" ? "stars" : "lamps"]++;
      }
  const starlit = [...seen].filter(([, { stars }]) => stars);
  assert.deepEqual(Object.fromEntries(starlit), {
    "E1 1": { stars: 10, lamps: 0 },
    "E1 2": { stars: 16, lamps: 0 },
    "E1 4": { stars: 9, lamps: 0 },
    "E2 2": { stars: 2, lamps: 0 },
    "E2 4": { stars: 2, lamps: 0 },
  });
  assert.deepEqual(seen.get("E1 6"), { stars: 0, lamps: 55 });
  // a star set where the door lights are built is drawn as nothing
  const { path } = find("R1", 15);
  const lamp = path.tlvs.findIndex((t) => t.name === "LightEffect");
  assert.deepEqual(light("R1", 15, lamp, { type: 0 }), []);
});
