import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord } from "../../public/js/engine/motion.js";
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
