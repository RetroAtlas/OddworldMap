import { test } from "node:test";
import assert from "node:assert/strict";
import { brainAt } from "../../public/js/engine/motion.js";
import { filedCell } from "../../public/js/model/model.js";
import { ownSheet, spriteDraws } from "../../public/js/rules/sprites.js";
import { pictures } from "../../tools/objects.js";
import { data, sheets } from "./spriterecords.js";

const level = (g, short) => data[g].levels.find((l) => l.short === short);
const pathOf = (g, short, id) => level(g, short).paths.find((p) => p.id === id);
const rolling = (g, dice) => ({ ...sheets[g], dice: sheets[g].dice.map(() => dice) });
// a placed hoist's pictures at each tick, in the order the game draws them, and a rock told by the number
// of its animation, its frame past the first and its corner on the screen
function run(g, short, id, place, dice, ticks, object = {}) {
  const path = pathOf(g, short, id);
  const cell = filedCell(path.tlvs[place], path, data[g].geometry, g);
  const asked = { short, path: id, place, cell, object, beside: [place], dice, ticks };
  return pictures(data[g], sheets[g], asked).map((drawn) => [...drawn].reverse());
}
const told = ({ art, frame, at: [x, y] }) => `${art.at(-1)}${frame ? `.${frame}` : ""}@${x},${y}`;
const line = (drawn) => drawn.map(told).join(" ");

// each read off a run of the disc's own code, a tick between the bars, with every roll one byte or off the
// place's own dice
const RUNS = {
  "AO E1 2 11 1":
    "1@179,200|1@179,200|1@179,201|1@179,203|1@179,205|1@179,208|1@179,211|1@179,215|" +
    "1@179,220|1@179,225|1@179,231|1@179,237|1@179,244 1@179,200|1@179,200|1@179,201",
  "AO E1 2 11 -":
    "2@191,203|2@191,204|2@191,206|2@191,208|2@191,211|2@191,215|2@191,219|2@191,224|" +
    "2@191,229|2@191,235|2@191,242||",
  "AO R1 15 11 2":
    "2@271,193|2.1@278,199|2@271,194|2.1@278,202|2@271,198|2.1@278,207|2@271,204|2.1@278,214|" +
    "2@271,213|2.1@278,224|2@271,224|2.1@278,236||",
  "AO D2 9 25 1":
    "|||1@252,6|1@252,9|1@252,13|1@252,17|1@252,22|1@252,27|1@252,33|1@252,40|1@252,47|" +
    "1@252,55|1@252,63|1@252,72|1@252,82 1@252,6|1@252,92 1@252,9|1@252,99 1@252,13|" +
    "1@252,97 1@252,17|1@252,95 1@252,22|1@252,94 1@252,27|1@252,93 1@252,33|" +
    "1@252,93 1@252,40|1@252,94 1@252,47",
  "AE MI 1 7 0":
    "1@179,196|1@179,197|1@179,199|1@179,199|1@179,199|1@179,200 1@179,196|" +
    "1@179,201 1@179,197|1@179,203 1@179,199|1@179,205 1@179,199|1@179,208 1@179,199|" +
    "1@179,211 1@179,200 1@179,196|1@179,215 1@179,201 1@179,197|" +
    "1@179,220 1@179,203 1@179,199|1@179,225 1@179,205 1@179,199|" +
    "1@179,231 1@179,208 1@179,199|1@179,238 1@179,211 1@179,200 1@179,196|" +
    "1@179,245 1@179,215 1@179,201 1@179,197|1@179,252 1@179,220 1@179,203 1@179,199|" +
    "1@179,261 1@179,225 1@179,205 1@179,199|1@179,270 1@179,231 1@179,208 1@179,199|" +
    "1@179,279 1@179,238 1@179,211 1@179,200|1@179,289 1@179,245 1@179,215 1@179,201|" +
    "1@179,252 1@179,220 1@179,203|1@179,196 1@179,261 1@179,225 1@179,205|" +
    "1@179,197 1@179,270 1@179,231 1@179,208",
  "AE MI 1 7 -":
    "1@190,196|1@190,197|1@190,199|1@190,199|1@190,199|1@190,200|1@190,201|1@190,203|" +
    "1@190,205|1@190,208|1@190,211 1@180,200|1@190,215 1@180,200|1@190,220 1@180,201|" +
    "1@190,225 1@180,203|1@190,231 1@180,205|1@190,238 1@180,208|" +
    "1@190,245 1@180,211 1@182,202|1@190,252 1@180,215 1@182,203|" +
    "1@190,261 1@180,220 1@182,205|1@190,270 1@180,225 1@182,207|" +
    "1@190,279 1@180,231 1@182,210|1@190,289 1@180,237 1@182,214|" +
    "1@180,244 1@182,218 3@182,200|1@180,252 1@182,223 3@182,201",
  "AE MI 10 20 2":
    "3@229,197|3@229,198|3@229,198|3@229,199|3@229,199|3@229,200|3@229,202|3@229,205|" +
    "3@229,208|3@229,212|3@229,216|3@229,221|3@229,226|3@229,232|3@229,239|3@229,246|" +
    "3@229,254|3@229,262|3@229,271|3@229,281|3@229,291||||||||||||3@229,197",
};

test("hoist rocks: each falls faster by six tenths of a unit an update, bounces once off what is under it and falls on until it has left the screen, where the disc's does", () => {
  for (const [where, want] of Object.entries(RUNS)) {
    const [g, short, id, place, dice] = where.split(" ");
    const ticks = want.split("|");
    const roll = dice === "-" ? null : +dice;
    assert.deepEqual(run(g, short, +id, +place, roll, ticks.length).map(line), ticks, where);
  }
});

test("hoist rocks: each game's are in its own colour, on the layer behind the creatures of their plane", () => {
  const look = (...at) => {
    const [[{ layer, rgb, blend, at: corners }]] = run(...at);
    return [layer, rgb, blend, corners[2] - corners[0]];
  };
  assert.deepEqual(look("AO", "E1", 2, 11, 1, 1), [25, [105, 105, 105], 0, 2]);
  assert.deepEqual(look("AE", "MI", 1, 7, 2, 1), [25, [255, 255, 255], 0, 3]);
  assert.deepEqual(look("AE", "MI", 10, 20, 2, 1), [6, [255, 255, 255], 0, 1]);
});

// the updates a hoist lets its first rocks fall on, and which
function falls(g, short, id, place, dice, ticks) {
  const path = pathOf(g, short, id);
  const set = rolling(g, dice);
  const [r] = spriteDraws(data[g], level(g, short), path, path.tlvs[place], set);
  const born = new Map();
  for (let tick = 1; tick <= ticks; tick++)
    for (const q of brainAt(r, set, tick).state.fx) born.set(q.born, q.anim);
  return [...born.keys()].concat(new Set(born.values()).size === 1 ? [...born.values()][0] : []);
}

test("hoist rocks: a roll picks which falls and another how long until the next, Exoddus letting none fall while four are in the air", () => {
  const ao = (dice) => falls("AO", "E1", 2, 11, dice, 40);
  assert.deepEqual(ao(0), [1, 7, 13, 19, 25, 31, 37, "HoistRock3"]);
  assert.deepEqual(ao(1), [1, 13, 25, 37, "HoistRock1"]);
  assert.deepEqual(ao(2), [1, 34, "HoistRock2"]);
  assert.deepEqual(ao(3), [1, 10, 19, 28, 37, "HoistRock3"]);
  const ae = (dice) => falls("AE", "MI", 1, 7, dice, 40);
  assert.deepEqual(ae(0), [1, 6, 11, 16, 24, 29, 34, 39, "HoistRock1"]);
  assert.deepEqual(ae(1), [1, 12, 23, 34, "HoistRock2"]);
  assert.deepEqual(ae(2), [1, 33, "HoistRock3"]);
  assert.deepEqual(ae(3), [1, 9, 17, 25, 33, "HoistRock1"]);
  // from the top of a screen, whose fourth slot is free once the first rock has left by its foot
  assert.deepEqual(falls("AE", "MI", 1, 14, 0, 60), [1, 6, 11, 16, 49, 54, 59, "HoistRock1"]);
  // one of Oddysee's stood at the top of its screen has seven in the air at once, as on the disc
  const high = { x1: 1480, y1: 120, x2: 1504, y2: 163 };
  assert.equal(
    line(run("AO", "E1", 2, 11, 0, 40, high)[39]),
    "3@204,177 3@204,129 3@204,102 3@204,97 3@204,82 3@204,33 3@204,6",
  );
});

test("hoist rocks: where each starts is rolled across its hoist's top, half as far in the background", () => {
  const starts = (...at) =>
    [0, 255].map((dice) => {
      const [[{ at: corners }]] = run(...at, dice, 1);
      return corners.slice(0, 2);
    });
  // a byte of none and the last byte, of 17 places across and 9 down, or of 9 each way
  assert.deepEqual(starts("AO", "E1", 2, 11), [
    [178, 199],
    [178, 202],
  ]);
  assert.deepEqual(starts("AE", "MI", 1, 7), [
    [179, 196],
    [179, 199],
  ]);
  assert.deepEqual(starts("AE", "MI", 10, 20), [
    [227, 196],
    [230, 199],
  ]);
});

test("hoist rocks: over the top of its screen Oddysee's are drawn by their frames' bounding rect, and Exoddus's wherever they are", () => {
  const over = { x1: 1480, y1: 112, x2: 1504, y2: 155 };
  const ticks = (drawn) => drawn.map(line).join("|");
  assert.equal(ticks(run("AO", "E1", 2, 11, 0, 8, over)), "|||||3@204,5|3@204,9|3@204,14");
  const top = "1@179,-3|1@179,-2|1@179,0|1@179,1|1@179,4";
  assert.equal(ticks(run("AE", "MI", 1, 14, 0, 5)), top);
});

// whether a hoist's first rock bounces within a dozen updates of the one line of its path
function bounces(g, short, id, place, dice, line) {
  const path = pathOf(g, short, id);
  const set = rolling(g, dice);
  const only = { ...path, lines: [line(path.tlvs[place])] };
  const [r] = spriteDraws(data[g], level(g, short), only, path.tlvs[place], set);
  return [...Array(12).keys()].some((k) => brainAt(r, set, k + 1).state.rocks[0].bounced);
}

test("hoist rocks: Oddysee's bounce off a sloped wall as off a floor, and Exoddus's off the floors of their plane alone", () => {
  const sloped = (type) => (t) => [t.x1 - 40, t.y1 + 20, t.x2 + 40, t.y1 + 30, type];
  const off = (...hoist) => [0, 1, 2, 3, 4, 5].filter((type) => bounces(...hoist, 2, sloped(type)));
  assert.deepEqual(off("AO", "E1", 2, 11), [0, 1, 2]);
  assert.deepEqual(off("AE", "MI", 1, 7), [0]);
  assert.deepEqual(off("AE", "MI", 10, 20), [4]);
});

test("hoist rocks: one bounces off a floor that reaches under it from either side and by one that stops short falls", () => {
  // the byte that lets a rock fall eight units left of its hoist's middle, and the one for eight right
  const from = (dice, left, right) =>
    bounces("AO", "E1", 2, 11, dice, (t) => [
      t.x1 + 12 + left,
      t.y1 + 20,
      t.x1 + 12 + right,
      t.y1 + 20,
      0,
    ]);
  assert.deepEqual([from(0, -40, -8), from(0, -40, -9)], [true, false]);
  assert.deepEqual([from(16, 8, 40), from(16, 9, 40)], [true, false]);
});

test("hoist rocks: they fall from every hoist that leads off its screen and from no other, as sparks in Rupture Farms and not at all in the Board Room", () => {
  const counts = {};
  for (const [g, { levels }] of Object.entries(data))
    for (const lvl of levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs.filter((o) => o.name === "Hoist")) {
          const [r] = spriteDraws(data[g], lvl, path, t, sheets[g]);
          const leads = t.fields.hoist_type === 2;
          assert.equal(!!r, leads && lvl.short !== "R6", `${g} ${lvl.short}`);
          if (!r) continue;
          const what = `${g} ${r.cycle.p.art || "rocks"}`;
          (counts[what] ??= { hoists: 0, levels: new Set() }).hoists++;
          counts[what].levels.add(lvl.short);
          assert.equal(ownSheet(sheets[g], r), "Particles");
        }
  assert.deepEqual(
    Object.entries(counts).map(([what, { hoists, levels }]) => [what, hoists, levels.size]),
    [
      ["AO RuptureFarms_", 62, 2],
      ["AO rocks", 91, 9],
      ["AE rocks", 247, 8],
    ],
  );
  const [lvl, path] = [level("AE", "MI"), pathOf("AE", "MI", 1)];
  const of = (fields) =>
    spriteDraws(data.AE, lvl, path, { ...path.tlvs[7], fields }, sheets.AE).length;
  assert.deepEqual(
    [0, 1, 2, 3, -1].map((hoist_type) => of({ hoist_type })),
    [0, 0, 1, 0, 0],
  );
});
