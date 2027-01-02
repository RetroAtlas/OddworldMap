import { test } from "node:test";
import assert from "node:assert/strict";
import { filedCell } from "../../public/js/model/model.js";
import { pictures } from "../../tools/objects.js";
import { data, sheets } from "./spriterecords.js";

// what the map draws of a placed object at a tick, as tools/object_verify.py is told it
function at(g, short, id, place, tick, more = {}) {
  const path = data[g].levels.find((l) => l.short === short).paths.find((p) => p.id === id);
  const cell = filedCell(path.tlvs[place], path, data[g].geometry, g);
  const asked = { short, path: id, place, cell, object: {}, beside: [place], dice: null, ...more };
  return pictures(data[g], sheets[g], { ...asked, ticks: tick })?.[tick - 1];
}
// one told by its kind, its animation, its frame, its layer, its colour, its blending, its corners
// and, of a glyph, its place in the font
const told = ({ kind, art, frame, layer, rgb, blend, at: corners, cut }) =>
  cut ? [kind, cut, layer, rgb, blend, corners] : [kind, art, frame, layer, rgb, blend, corners];

const WHITE = [128, 128, 128];
const Z = [
  [11, 11, 3],
  [14, 14, 4],
  [9, 9, 2],
  [7, 7, 2],
];
const TONGUE = [
  [0, 0, 0],
  [0, 0, 0],
  [37, 25, 25],
  [37, 25, 25],
];
const LEAF = [
  [0, 127, 0],
  [0, 127, 0],
  [12, 127, 0],
  [12, 127, 0],
];
// each read off a run of the disc's own code, by its game, level, path, place and tick
const DRAWN = [
  ["AO", "E1", 1, 21, 1, ["sprite", "Security_Orb", 0, 27, [105, 105, 105], 0, [46, 26, 75, 53]]],
  ["AO", "R1", 15, 99, 1, ["sprite", "Rope_R1", 0, 24, WHITE, 0, [82, 75, 85, 90]]],
  ["AO", "R1", 15, 99, 1, ["sprite", "Rope_R1", 0, 24, WHITE, 0, [82, 60, 85, 75]]],
  ["AO", "R6", 6, 39, 3, ["sprite", [43, 41], 22, [130, 106, 83], 1, [46, 161, 53, 175]]],
  ["AO", "R6", 6, 39, 3, ["tile", null, null, 39, [25, 0, 0], 1, [0, 0, 368, 240]]],
  ["AO", "D2", 1, 2, 1, ["line", null, null, 39, Z, 1, [347, 177, 349, 177, 347, 179, 349, 179]]],
  [
    "AE",
    "NE",
    4,
    5,
    1,
    ["face", null, null, 34, TONGUE, null, [209, 141, 209, 143, 209, 130, 209, 132]],
  ],
  [
    "AE",
    "BW",
    4,
    43,
    1,
    ["face", null, null, 23, LEAF, null, [178, 36, 180, 42, 180, 34, 182, 42]],
  ],
];
test("the map's side of the comparison: a frame, a rope's tiles, a clock's glyphs, a screen's tint, a sleeper's Z, a tongue's strip and a meter's dial are told as the disc's code hands them the GPU", () => {
  for (const [g, short, id, place, tick, want] of DRAWN) {
    const drawn = at(g, short, id, place, tick).map(told);
    const found = drawn.some((p) => JSON.stringify(p) === JSON.stringify(want));
    assert.ok(found, `${g} ${short} P${id} #${place} ${JSON.stringify(want)}\n${drawn.join("\n")}`);
  }
});

test("the map's side of the comparison: a ring is told as the sixteen quads between its edges", () => {
  const faces = at("AE", "NE", 4, 30, 24).filter((p) => p.kind === "face");
  assert.equal(faces.length, 16);
  for (const p of faces)
    assert.deepEqual([p.layer, p.rgb, p.blend, p.at.length], [39, [0, 190, 0], 1, 8]);
  const corners = (p) => [0, 2, 4, 6].map((k) => `${p.at.slice(k, k + 2)}`).sort();
  const want = ["315,43", "315,44", "320,41", "320,44"];
  assert.ok(faces.some((p) => `${corners(p)}` === `${want}`));
});

test("the map's side of the comparison: an object is told as it is to be, beside those it is drawn with, on the dice it is handed, and as nothing on a screen it is not filed under", () => {
  const [claw] = data.AO.levels.flatMap((l) =>
    l.paths.flatMap((p) =>
      p.tlvs.flatMap((t, place) => (t.name === "SecurityClaw" ? [[l.short, p.id, place, t]] : [])),
    ),
  );
  const [short, id, place, t] = claw;
  const moved = { x1: t.x1 + 30, x2: t.x2 + 30 };
  const [own, along] = [{}, { object: moved }].map((more) => at("AO", short, id, place, 1, more));
  assert.deepEqual(
    along.map((p) => p.at),
    own.map((p) => p.at.map((v, k) => (k % 2 ? v : v + 30))),
  );
  assert.equal(
    at("AO", short, id, place, 1, { object: { x1: 0, y1: 0, x2: 24, y2: 24 } }),
    undefined,
  );
  assert.deepEqual(at("AO", short, id, place, 1, { beside: [] }), []);
  const glyph = (dice) => at("AO", "R6", 6, 39, 3, { dice })[0].rgb;
  assert.notDeepEqual(glyph(0), glyph(255));
  assert.equal(new Set(glyph(0)).size, 1);
});
