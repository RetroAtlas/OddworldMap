import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord } from "../../public/js/engine/motion.js";
import { frameRect } from "../../public/js/painter/placement.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { swapped } from "./madeup.js";
import { data, sheets } from "./spriterecords.js";

const lvl = data.AO.levels.find((l) => l.short === "R1");
const path = lvl.paths.find((p) => p.id === 15);
const placed = path.tlvs.find((t) => t.name === "LightEffect");

// what is drawn of a light with some of its fields set another way
function lit(fields) {
  const t = { ...placed, fields: { ...placed.fields, ...fields } };
  return spriteDraws(data.AO, lvl, swapped(path, placed, t), t, sheets.AO);
}

test("lights: the flint glow pulses in its red alone, and every other light in all three channels", () => {
  const pulse = (type) => {
    const [r] = lit({ type });
    const shades = Array.from({ length: 30 }, (_, tick) => resolveRecord(r, sheets.AO, tick).rgb);
    return [0, 1, 2].map((c) => new Set(shades.map((rgb) => rgb[c])).size > 1);
  };
  const [flint, others] = [[3], [1, 2, 4, 5]].map((types) => types.map(pulse));
  assert.deepEqual(flint, [[true, false, false]]);
  assert.deepEqual(others, new Array(4).fill([true, true, true]));
});

test("lights: a glow is as wide and as high as its record's size about the record's corner, and a door's light and a hub's their art's from it, a door's six units on", () => {
  const corners = (fields) => {
    const [r] = lit(fields);
    const { x, y, w, h } = frameRect(sheets.AO.anims[r.anim].frames[0], r, r.flip);
    const [left, top] = [r.x - placed.x1 + x, r.y - placed.y1 + y];
    return [left, top, left + w, top + h];
  };
  const [LEFT, RIGHT] = [0, 1];
  assert.deepEqual(corners({ type: 1, size: 12, direction: RIGHT }), [-6, -6, 5, 5]);
  assert.deepEqual(corners({ type: 1, size: 9, direction: RIGHT }), [-4, -4, 4, 4]);
  assert.deepEqual(corners({ type: 2, size: 7, direction: RIGHT }), [-3, -3, 3, 3]);
  assert.deepEqual(corners({ type: 3, size: 75, direction: RIGHT }), [-37, -37, 37, 37]);
  assert.deepEqual(corners({ type: 2, size: 7, direction: LEFT }), [-10, -3, -4, 3]);
  assert.deepEqual(corners({ type: 1, size: 0, direction: RIGHT }), [0, 0, 18, 14]);
  assert.deepEqual(corners({ type: 4, size: 7, direction: RIGHT }), [6, 0, 14, 7]);
  assert.deepEqual(corners({ type: 4, size: 0, direction: LEFT }), [-15, 0, -7, 7]);
  assert.deepEqual(corners({ type: 5, size: 7, direction: RIGHT }), [0, 0, 6, 9]);
  assert.deepEqual(corners({ type: 5, size: 0, direction: LEFT }), [-7, 0, -1, 9]);
});
