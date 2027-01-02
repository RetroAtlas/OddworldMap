import { test } from "node:test";
import assert from "node:assert/strict";
import { catOf } from "../../public/js/config.js";
import { resolveRecord } from "../../public/js/engine/motion.js";
import { frameRect } from "../../public/js/painter/placement.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { data, sheets } from "./spriterecords.js";

const set = sheets.AE;
const DOORS = data.AE.levels.flatMap((lvl) =>
  lvl.paths.flatMap((path) =>
    path.tlvs.filter((t) => t.name === "TrainDoor").map((t) => ({ lvl, path, t })),
  ),
);
const drawn = ({ lvl, path, t }) => spriteDraws(data.AE, lvl, path, t, set);
// the first door's screen, and doors stood on it so far from its corner, each by its direction
const CORNER = [750, 260];
const screen = (...made) => {
  const [{ lvl, path, t }] = DOORS;
  const tlvs = made.map(([x, y, direction]) => {
    const [x1, y1] = [CORNER[0] + x, CORNER[1] + y];
    return { ...t, x1, y1, x2: x1 + 24, y2: y1 + 24, fields: { direction } };
  });
  return tlvs.map((one) => ({ lvl, path: { ...path, tlvs }, t: one }));
};

test("train door: each of the three slides shut over seven updates from its first and stays so, where the disc's stands", () => {
  // [its level, its screen's corner, whether it is mirrored, its corners at each frame]
  const BARRACKS = ["BA", CORNER, false, 175, 98, 199, [105, 124, 143, 153]];
  const BONEWERKZ = ["BW", [375, 260], true, 177, 99, 201, [106, 125, 144, 154]];
  for (const [short, [left, top], flip, x1, y1, x2, feet] of [BARRACKS, BONEWERKZ]) {
    const [r, ...rest] = drawn(DOORS.find(({ lvl }) => lvl.short === short));
    assert.deepEqual(rest, []);
    const frames = [1, 2, 3, 4, 5, 6, 7, 8, 400].map((tick) => resolveRecord(r, set, tick));
    assert.deepEqual(
      frames.map((shown) => shown.frame),
      [0, 0, 1, 1, 2, 2, 3, 3, 3],
    );
    feet.forEach((foot, k) => {
      const { anim, frame, x, y, flip: mirrored } = frames[2 * k];
      const rect = frameRect(anim.frames[frame], r, mirrored);
      const corner = [x - left + rect.x, y - top + rect.y];
      assert.deepEqual([...corner, corner[0] + rect.w, corner[1] + rect.h], [x1, y1, x2, foot]);
      assert.equal(mirrored, flip);
    });
    assert.deepEqual(
      [r.anim, r.layer, r.rgb, r.blend],
      ["Door_Train_Closing", 27, [127, 127, 127], 0],
    );
  }
  assert.deepEqual(
    DOORS.map(({ lvl, t }) => [
      lvl.short,
      drawn({ lvl, path: { ...DOORS[0].path, tlvs: [t] }, t })[0].flip,
    ]),
    [
      ["BA", false],
      ["BW", true],
      ["BR", false],
    ],
  );
});

test("train door: it is mirrored by the lowest bit of its direction, and those of a screen all stand where the last of them is", () => {
  const facing = (direction) => drawn(screen([100, 60, direction])[0])[0].flip;
  assert.deepEqual([-2, -1, 0, 1, 2, 3, 256, 257].map(facing), [
    false,
    true,
    false,
    true,
    false,
    true,
    false,
    true,
  ]);
  const placed = screen([100, 60, 0], [230, 90, 1]).map((d) => drawn(d)[0]);
  assert.deepEqual(
    placed.map((r) => [r.x - CORNER[0], r.y - CORNER[1], r.flip]),
    [
      [242, 114, false],
      [242, 114, true],
    ],
  );
  // one a screen on keeps its own place
  const [here] = screen([100, 60, 0], [375 + 20, 90, 1]).map((d) => drawn(d)[0]);
  assert.deepEqual([here.x - CORNER[0], here.y - CORNER[1]], [112, 84]);
});

test("train door: it is drawn in the frames whose bounding rect meets its screen", () => {
  const shows = (x, y) => {
    const [r] = drawn(screen([x, y, 0])[0]);
    return [1, 3, 5, 7].map((tick) => !!resolveRecord(r, set, tick));
  };
  assert.deepEqual(shows(100, 60), [true, true, true, true]);
  // its first frame reaches from 19 units left of its point to 5 right of it, and from 66 above to 60
  assert.deepEqual(shows(0, 35), [false, true, true, true]);
  assert.deepEqual(shows(0, 36), [true, true, true, true]);
  assert.deepEqual(shows(367, 60), [true, true, true, true]);
});

test("train door: it goes with the doors, whose filter is on", () => {
  assert.deepEqual([catOf(DOORS[0].t).key, catOf(DOORS[0].t).on], ["door", true]);
});
