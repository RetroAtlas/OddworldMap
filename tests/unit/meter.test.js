import { test } from "node:test";
import assert from "node:assert/strict";
import { codeGlyph } from "../../public/js/engine/lcd.js";
import { resolveEffects } from "../../public/js/engine/givenoff.js";
import { ownSheet, spriteDraws } from "../../public/js/rules/sprites.js";
import { data, sheets } from "./spriterecords.js";

const set = sheets.AE;
const METERS = data.AE.levels.flatMap((lvl) =>
  lvl.paths.flatMap((path) =>
    path.tlvs.filter((t) => t.name === "ColourfulMeter").map((t) => ({ lvl, path, t })),
  ),
);
const drawn = ({ lvl, path, t }, tick) =>
  spriteDraws(data.AE, lvl, path, t, set).flatMap((r) => resolveEffects(r, set, tick));
// the first of a level as the only ones of their screen, each with what else its fields are to be
const screen = (short, ...made) => {
  const { lvl, path, t } = METERS.find((m) => m.lvl.short === short);
  const tlvs = made.map((fields) => ({ ...t, fields: { ...t.fields, ...fields } }));
  return tlvs.map((one) => ({ lvl, path: { ...path, tlvs }, t: one }));
};
const dials = (screened) => screened.map((m) => drawn(m, 1).filter((e) => e.kind === "faces"));

test("meter: the six that start full stand whole from their first update, and the seven that start empty are not drawn", () => {
  const kinds = METERS.map((m) => [m.lvl.short, ...drawn(m, 1).map((e) => `${e.kind} ${e.layer}`)]);
  const [mines, bonewerkz] = [["MI"], ["BW", "faces 23"]];
  assert.deepEqual(kinds, [...new Array(7).fill(mines), ...new Array(6).fill(bonewerkz)]);
});

// the rim and the shades of BW P4's first by its screen, as the disc's render lays them
const RIM =
  "178,36 180,34 182,32 184,31 186,30 188,29 191,28 193,28 195,27 198,27 " +
  "200,27 203,27 205,28 207,28 210,29 212,30 214,31 216,32 218,34 220,36";
const GREENS = [0, 12, 24, 36, 48, 60, 72, 84, 96, 108, 120].map((red) => `${red},127,0`);
const REDS = [120, 108, 96, 84, 72, 60, 48, 36, 24, 12].map((green) => `127,${green},0`);

test("meter: a dial is nineteen polygons side by side over its record's corner, from green to yellow and from there to red", () => {
  const first = METERS.find((m) => m.lvl.short === "BW");
  for (const tick of [1, 400]) {
    const [{ faces }] = drawn(first, tick);
    const [left, top] = [2250, 260];
    const at = ({ x, y }) => `${x - left},${y - top}`;
    const rims = RIM.split(" ");
    faces.forEach(([rim, foot, nextRim, nextFoot], k) => {
      assert.deepEqual([at(rim), at(nextRim)], [rims[k], rims[k + 1]], `${k}`);
      assert.deepEqual([at(foot), at(nextFoot)], [`${180 + 2 * k},42`, `${182 + 2 * k},42`]);
      const [near, far] = k < 10 ? [GREENS[k], GREENS[k + 1]] : [REDS[k - 10], REDS[k - 9]];
      const shades = [rim, foot, nextRim, nextFoot].map((corner) => `${corner.rgb}`);
      assert.deepEqual(shades, [near, near, far, far], `${k}`);
    });
    assert.equal(faces.length, 19);
  }
});

test("meter: one is drawn full whatever it holds where its record starts it so, but for one whose switch is the always-on one", () => {
  const full = (fields) => dials(screen("MI", { start_filled: 1, ...fields }))[0].length;
  for (const start_filled of [1, 2, -1]) assert.equal(full({ start_filled }), 1);
  for (const switch_id of [-1, 0, 2, 165, 255, 256, 300]) assert.equal(full({ switch_id }), 1);
  for (const number_of_meter_bars of [-1, 1, 40]) assert.equal(full({ number_of_meter_bars }), 1);
  assert.equal(full({ switch_id: 1 }), 0);
  assert.equal(full({ start_filled: 0 }), 0);
  assert.deepEqual(drawn(screen("MI", { start_filled: 0, switch_id: 1 })[0], 1), []);
});

const GLYPHS = new Map([..."0123456789:"].map((ch) => [codeGlyph(set.font, ch.charCodeAt(0)), ch]));
const written = (m, tick) =>
  drawn(m, tick)
    .filter((e) => e.kind === "text")
    .map((e) => e.run.map(({ g }) => GLYPHS.get(g)).join(""));
// a meter by its bars, whether it starts full and its seconds
const meter = (number_of_meter_bars, start_filled, mines_alarm_countdown) => ({
  number_of_meter_bars,
  start_filled,
  mines_alarm_countdown,
});

test("meter: one of fewer bars than none runs the mine's alarm from its first update, which every meter of its screen writes where the last of them is one", () => {
  // [the meters of a screen, what each writes at the ticks above], as on the disc
  const TICKS = [1, 30, 31, 61, 300];
  for (const [made, want] of [
    [[meter(-1, 0, 10)], ["0:09", "0:09", "0:08", "0:07", "0:00"]],
    [[meter(-1, 0, 90)], ["1:29", "1:29", "1:28", "1:27", "1:20"]],
    [[meter(-3, 0, 1000)], ["16:39", "16:39", "16:38", "16:37", "16:30"]],
    [[meter(-1, 0, 0)], new Array(5).fill("0:00")],
    [
      [meter(-1, 0, 2), meter(-1, 0, 10)],
      ["0:01", "0:01", "0:00", "0:00", "0:00"],
    ],
    [
      [meter(1, 1, 5), meter(-1, 0, 10)],
      ["0:09", "0:09", "0:08", "0:07", "0:00"],
    ],
    // where others come between them each of them sets off an alarm an update, and they share the time
    [
      [meter(-1, 0, 2), meter(3, 0, 5), meter(-1, 0, 10)],
      ["0:09", "0:08", "0:08", "0:07", "0:00"],
    ],
    [
      [meter(3, 0, 5), meter(-1, 0, 4), meter(3, 0, 5), meter(-1, 0, 10)],
      ["0:09", "0:08", "0:07", "0:05", "0:00"],
    ],
    [[meter(-1, 0, 2), meter(3, 0, 5)], null],
    [[meter(-1, 0, 2), meter(1, 1, 5)], null],
    [[meter(-1, 1, 5)], null],
    [[meter(0, 0, 5)], null],
  ])
    for (const m of screen("MI", ...made))
      TICKS.forEach((tick, k) =>
        assert.deepEqual(
          written(m, tick),
          want ? [want[k]] : [],
          `${JSON.stringify(made)} ${tick}`,
        ),
      );
  // its timer is a word with no sign
  assert.deepEqual(written(screen("MI", meter(-1, 0, -1))[0], 1), ["2386092:55"]);
});

test("meter: the alarm's time is written a unit right of its record's corner and five above it in the tally boards' letters, on the layer under the dial's", () => {
  const [full] = screen("MI", meter(1, 1, 5), meter(-1, 0, 10));
  const [dial, text] = spriteDraws(data.AE, full.lvl, full.path, full.t, set);
  assert.deepEqual(
    [dial, text].map((r) => r.layer),
    [23, 22],
  );
  assert.deepEqual(
    [dial, text].map((r) => ownSheet(set, r)),
    [null, set.font.sheet],
  );
  const [{ x, y, run }] = resolveEffects(text, set, 1);
  const { x1, y1 } = full.t;
  assert.deepEqual([x, y, run.map((g) => g.x - x1)], [x1 + 1, y1 - 5, [1, 11, 17, 27]]);
  // a path whose game's letters have not come yet
  const bare = spriteDraws(data.AE, full.lvl, full.path, full.t, { ...set, font: null });
  assert.deepEqual(
    bare.map((r) => r.cycle.brain),
    ["meter"],
  );
});
