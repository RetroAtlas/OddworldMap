import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord, resolveSounds } from "../../public/js/engine/motion.js";
import { ROAMER_ANIMS, tlv, walker, world } from "./creatures.js";

// forties never roll under five, so no word breaks a walk
const set = { anims: ROAMER_ANIMS, dice: new Array(256).fill(40) };
const glukkon = (x, flip = false, half = false, right = 400) => {
  const bounds = [
    tlv("ScrabLeftBound", 100, 76, 124, 100),
    tlv("ScrabRightBound", right, 76, right + 24, 100),
  ];
  const w = world("AE", [[0, 100, 1000, 100, half ? 4 : 0]], bounds, { x, y: 90 }, half);
  return walker(
    "Glukkon_Normal_Idle",
    "glukkon",
    { type: "Normal", checkWalls: true },
    w,
    x,
    100,
    flip,
  );
};
const xs = (r, ...ticks) => ticks.map((t) => resolveRecord(r, set, t).x);
const asked = (r, through) => {
  const out = [];
  for (let t = 1; t <= through; t++)
    out.push(...(resolveSounds(r, set, t)?.shots ?? []).filter((shot) => shot.tick === t));
  return out;
};

test("glukkon: its walk strides by the console's table and is snapped to the grid on its first and tenth frames, so a loop covers two grids", () => {
  const r = glukkon(312);
  const ticks = Array.from({ length: 19 }, (_, at) => 5 + at);
  assert.deepEqual(
    xs(r, ...ticks).map((x) => (x - 312) * 65536),
    [
      0, 138441, 395543, 533984, 587506, 914274, 1308652, 1500207, 1638646, 1638400, 1776839,
      1830361, 2157131, 2551508, 2743063, 2881502, 3138606, 3277045, 3276800,
    ],
  );
  assert.deepEqual(
    xs(glukkon(312, true), 13, 14, 22, 23),
    [286.9962463378906, 287, 261.9962615966797, 262],
  );
  assert.deepEqual(
    xs(glukkon(305, false, true), 13, 14, 22, 23),
    [317.5018768310547, 318, 330.50186920166016, 331],
  );
});

test("glukkon: it is snapped to the grid as it stands, from its first update on and where its walk ends", () => {
  assert.deepEqual(xs(glukkon(299), 1), [287]);
  assert.deepEqual(xs(glukkon(300), 1), [312]);
  assert.deepEqual(xs(glukkon(300, false, true), 1), [305]);
  const r = glukkon(312);
  assert.deepEqual(
    [31, 33, 34].map((t) => resolveRecord(r, set, t).name),
    ["Glukkon_Normal_EndSingleStep", "Glukkon_Normal_EndSingleStep", "Glukkon_Normal_Speak1"],
  );
  assert.deepEqual(xs(r, 31, 33, 34), [387.0037536621094, 387.0037536621094, 387]);
});

test("glukkon: it says the word its frame count's parity picked on the update that finds the word's motion on its third frame, its chuckle or its laugh, at its row's own volume whatever its scale", () => {
  const word = (effect, tick) => [{ effect, tick, volume: 127, pitch: null }];
  assert.deepEqual(asked(glukkon(312), 60), word("glukspeak/5", 37));
  assert.deepEqual(asked(glukkon(312, false, false, 401), 60), word("glukspeak/7", 37));
  assert.deepEqual(asked(glukkon(370, false, true), 60), word("glukspeak/5", 28));
  assert.deepEqual(asked(glukkon(370, false, true, 401), 60), word("glukspeak/7", 28));
  assert.deepEqual(
    [34, 37].map((t) => resolveRecord(glukkon(312, false, false, 401), set, t).name),
    ["Glukkon_Normal_LongLaugh", "Glukkon_Normal_LongLaugh"],
  );
});
