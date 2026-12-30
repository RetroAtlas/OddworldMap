import { test } from "node:test";
import assert from "node:assert/strict";
import { segmentsOn } from "../../public/js/painter/placement.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { swapped } from "./madeup.js";
import { GAMES, allRecords, data, sheets } from "./spriterecords.js";

// a rope's frame as a sheet holds it, and a window of a camera a hundred units down its path
const ROPE = ["Rope", 0, 0, 5, 16, -2, -15];
const WINDOW = { wx: 0, wy: 100 },
  SHOWN = { visW: 368, visH: 240 };
const rope = (top, bottom, half = false) => ({
  scale: half ? 0.5 : 1,
  copy: true,
  tile: { top, bottom, step: half ? 7 : 15 },
});
// the rows of the path each segment covers, with the texels it shows of the frame's
const rowsOf = (r, y) =>
  segmentsOn(ROPE, r, y, WINDOW, SHOWN).map(({ y: at, rect, cut }) => [
    [at + rect.y, at + rect.y + rect.h],
    [cut.y, cut.y + cut.h],
  ]);

test("segmentsOn: a rope hangs up from its foot, the segments its span ends within cut to it and the lowest underneath", () => {
  const hung = [
    [
      [150, 162],
      [3, 15],
    ],
    [
      [162, 177],
      [0, 15],
    ],
    [
      [177, 192],
      [0, 15],
    ],
    [
      [192, 200],
      [0, 8],
    ],
  ];
  assert.deepEqual(rowsOf(rope(150, 200), 207), hung);
  assert.deepEqual(rowsOf(rope(150, 200), 207.9), hung, "a foot is cut to whole units");
  assert.deepEqual(
    rowsOf(rope(150, 200), 252),
    hung,
    "whole segments past the bottom are left out",
  );
  // a foot short of the bottom leaves the rest of the span bare
  assert.deepEqual(rowsOf(rope(150, 200), 180), [
    [
      [150, 165],
      [0, 15],
    ],
    [
      [165, 180],
      [0, 15],
    ],
  ]);
});

test("segmentsOn: a camera shows the segments its own window cuts", () => {
  const rows = rowsOf(rope(0, 1000), 1010);
  assert.equal(rows.length, 17);
  assert.deepEqual(rows[0], [
    [100, 110],
    [5, 15],
  ]);
  assert.deepEqual(rows.at(-1), [
    [335, 340],
    [0, 5],
  ]);
  assert.deepEqual(rowsOf(rope(0, 90), 95), [], "a span above the window");
  assert.deepEqual(rowsOf(rope(350, 1000), 1010), [], "a span below it");
});

test("segmentsOn: a half-size rope is cut a texel for a row, as a full-size one is", () => {
  assert.deepEqual(rowsOf(rope(150, 165, true), 168), [
    [
      [150, 154],
      [3, 15],
    ],
    [
      [154, 161],
      [0, 15],
    ],
    [
      [161, 165],
      [0, 12],
    ],
  ]);
});

// [a game, a level, a path, a type and a place of its, the scale set of the object there, and each
// rope's column, foot, top and bottom]
const HUNG = [
  [
    "AO",
    "R1",
    20,
    "LiftPoint",
    454,
    1272,
    0,
    [
      [503, 1318, 142, 1297],
      [480, 1332, 142, 1297],
    ],
  ],
  [
    "AO",
    "D1",
    2,
    "LiftPoint",
    1478,
    321,
    0,
    [
      [1527, 346, 200, 346],
      [1504, 372, 200, 346],
    ],
  ],
  [
    "AO",
    "D1",
    2,
    "LiftPoint",
    1478,
    321,
    1,
    [
      [1522, 337, 209, 333],
      [1511, 341, 209, 333],
    ],
  ],
  [
    "AE",
    "FD",
    5,
    "LiftPoint",
    925,
    1160,
    0,
    [
      [975, 1257, 799, 1185],
      [952, 1275, 799, 1185],
    ],
  ],
  [
    "AE",
    "BW",
    3,
    "LiftPoint",
    2148,
    589,
    1,
    [
      [2173, 637, 336, 601],
      [2162, 645, 336, 601],
    ],
  ],
  ["AO", "R1", 15, "PullRingRope", 8522, 117, 0, [[8532, 210, 141, 226]]],
  ["AO", "F1", 1, "PullRingRope", 2476, 158, 0, [[2488, 219, 182, 235]]],
  ["AO", "F1", 1, "PullRingRope", 2476, 158, 1, [[2488, 219, 182, 235]]],
  ["AE", "PV", 1, "PullRingRope", 3175, 250, 0, [[3189, 278, 274, 294]]],
  ["AE", "PV", 1, "PullRingRope", 2860, 255, 1, [[2867, 288, 279, 296]]],
];

test("ropes: a lift's two and a pull ring's hang where each game hangs them, at either scale", () => {
  for (const [g, short, id, name, x1, y1, scale, hung] of HUNG) {
    const lvl = data[g].levels.find((l) => l.short === short);
    const path = lvl.paths.find((p) => p.id === id);
    const placed = path.tlvs.find((t) => t.name === name && t.x1 === x1 && t.y1 === y1);
    const t = { ...placed, fields: { ...placed.fields, scale } };
    const ropes = spriteDraws(data[g], lvl, swapped(path, placed, t), t, sheets[g]).filter(
      (r) => r.tile,
    );
    const where = `${g} ${short} P${id} (${x1},${y1}) at scale ${scale}`;
    assert.deepEqual(
      ropes.map(({ x, y, tile }) => [x, y, tile.top, tile.bottom]),
      hung,
      where,
    );
    for (const r of ropes)
      assert.deepEqual([r.scale, r.layer, r.tile.step], scale ? [0.5, 5, 7] : [1, 24, 15], where);
  }
});

// the pulleys over Oddysee's lift in Paramonia, by how many screens up each stands and how far
// right of the lift's left edge, seventy-six wide, and the one of them it hangs from
const COLUMN = [
  [[[0, 40]], 0],
  [[[1, 40]], 0],
  [[[4, 40]], 0],
  [
    [
      [3, 40],
      [1, 40],
      [2, 40],
    ],
    1,
  ],
  [
    [
      [2, 60],
      [2, 20],
    ],
    0,
  ],
  [[[1, 0]], 0],
  [[[1, 76]], 0],
  [[[1, -1]], null],
  [[[1, 77]], null],
  [[[-1, 40]], null],
  [[], null],
];
test("ropes: Oddysee's lift hangs from the first pulley over it in the nearest screen up its column that has one, and from none past its floor's ends or under it", () => {
  const lvl = data.AO.levels.find((l) => l.short === "F2");
  const path = lvl.paths.find((p) => p.id === 6);
  const lift = path.tlvs.find((t) => t.name === "LiftPoint" && t.y1 === 2445);
  assert.equal(lift.x2 - lift.x1, 76);
  for (const [column, of] of COLUMN) {
    const pulleys = column.map(([up, right], i) => {
      const [x1, y1] = [lift.x1 + right, 2400 - up * 480 + 200 + i];
      return { name: "Pulley", x1, y1, x2: x1 + 24, y2: y1 + 24, fields: { scale: 0 } };
    });
    const alone = { ...path, tlvs: [...pulleys, lift] };
    const recs = spriteDraws(data.AO, lvl, alone, lift, sheets.AO);
    const wheels = recs.filter((r) => /TopWheel/.test(r.anim)).map((r) => r.y);
    const tops = recs.filter((r) => r.tile).map((r) => r.tile.top);
    const y = of === null ? null : pulleys[of].y1;
    const where = JSON.stringify(column);
    assert.deepEqual(wheels, y === null ? [] : [y], where);
    assert.deepEqual(tops, y === null ? [0, 0] : [y - 19, y - 19], where);
  }
});

test("ropes: every rope and web line is hung of copies, see-through as the picture they are copied from, and a lift's reach its platform", () => {
  for (const g of GAMES)
    for (const { lvl, path, t, r } of allRecords(g).filter(({ r }) => r.tile)) {
      const where = `${g} ${lvl.short} P${path.id} ${t.name} (${t.x1},${t.y1})`;
      assert.deepEqual([r.copy, r.semi, r.blend], [true, true, 0], where);
      if (t.name === "LiftPoint") assert.ok(r.y >= r.tile.bottom, `${where} stops short`);
    }
});
