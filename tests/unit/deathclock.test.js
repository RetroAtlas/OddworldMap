import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveEffects } from "../../public/js/engine/givenoff.js";
import { STATS_PALETTE, codeGlyph } from "../../public/js/engine/lcd.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { data, sheets } from "./spriterecords.js";

const set = sheets.AO;
const level = (short) => data.AO.levels.find((l) => l.short === short);
const PATH = level("R6").paths.find((p) => p.id === 6);
const CLOCKS = PATH.tlvs.filter((t) => t.name === "DeathClock");
const CLOCK = CLOCKS.find((t) => t.fields.start_switch_id === 1);

// the clocks of a screen on switches of their own, as another level's where named
const screen = (ids, lvl = level("R6")) => {
  const tlvs = ids.map((start_switch_id) => ({ ...CLOCK, fields: { start_switch_id } }));
  return tlvs.map((t) => spriteDraws(data.AO, lvl, { ...PATH, tlvs }, t, set)[0]);
};
const given = (r, tick, kind, of = set) => resolveEffects(r, of, tick).find((e) => e.kind === kind);
const GLYPHS = new Map([..."0123456789:"].map((ch) => [codeGlyph(set.font, ch.charCodeAt(0)), ch]));
const time = (r, tick, of = set) =>
  given(r, tick, "text", of)
    .run.map(({ g }) => GLYPHS.get(g))
    .join("");

test("death clock: on a switch that reads on it counts two minutes down from its first tick, stands at none and starts over where the disc's would have ended Abe", () => {
  const [r] = screen([1]);
  for (const [tick, want] of [
    [1, "02:00"],
    [30, "02:00"],
    [31, "01:59"],
    [1800, "01:01"],
    [1801, "01:00"],
    [1831, "00:59"],
    [3571, "00:01"],
    [3600, "00:01"],
    [3601, "00:00"],
    [3690, "00:00"],
    [3691, "02:00"],
    [3721, "01:59"],
  ])
    assert.equal(time(r, tick), want, `${tick}`);
  for (const id of [0, 2, 66])
    for (const tick of [1, 400]) assert.equal(time(screen([id])[0], tick), "02:00");
});

test("death clock: its alarm reddens its screen in rounds of forty ticks from the third, the red added whole, for its two minutes", () => {
  const [r] = screen([1]);
  const red = (tick) => given(r, tick, "tint")?.rgb[0] ?? 0;
  const at = (...ticks) => ticks.map(red);
  assert.deepEqual(at(1, 2, 3, 4, 5, 6, 22), [0, 0, 25, 50, 75, 100, 100]);
  assert.deepEqual(at(23, 24, 25, 26, 42, 43, 46), [75, 50, 25, 0, 0, 25, 100]);
  assert.deepEqual(at(3582, 3583, 3584, 3585, 3586), [100, 75, 50, 25, 0]);
  assert.deepEqual(at(3610, 3630, 3690), [0, 0, 0]);
  assert.deepEqual(at(3692, 3693), [0, 25]);
  const { blend, layer, cam } = given(r, 9, "tint");
  assert.deepEqual([blend, layer, cam], [1, 39, { x: CLOCK.x1, y: CLOCK.y1 }]);
  // one alarm at a time, none for a clock that waits, and none shown in the Stockyards
  const alarms = (...at) => screen(...at).map((rec) => !!given(rec, 9, "tint"));
  assert.deepEqual(alarms([1, 1]), [true, false]);
  assert.deepEqual(alarms([66, 1]), [false, true]);
  assert.deepEqual(alarms([66]), [false]);
  for (const short of ["E1", "E2"]) assert.deepEqual(alarms([1], level(short)), [false]);
  // a clock that waits beside one that runs runs with it, the time being the screen's
  const [waits] = screen([66, 1]);
  assert.equal(time(waits, 31), "01:59");
});

test("death clock: it writes from its record's corner in the tally boards' palette, each glyph's colour rolled fifty either way of 127", () => {
  const [r] = screen([1]);
  const text = given(r, 1, "text");
  assert.deepEqual([text.x, text.y, text.layer, text.clip], [CLOCK.x1, CLOCK.y1, 22, null]);
  assert.equal(r.y, CLOCK.y1);
  assert.equal(text.palette, STATS_PALETTE);
  assert.equal(text.run.length, 5);
  assert.equal(text.run[0].x, CLOCK.x1);
  for (const [k, { g, x, rgb }] of text.run.entries()) {
    const next = text.run[k + 1]?.x ?? text.box[2];
    assert.equal(next - x, set.font.glyphs[g][2] + set.font.glyphs[0][2]);
    for (const v of rgb) assert.ok(v >= 77 && v <= 177, `${v}`);
  }
  const running = CLOCKS.map((t) => time(spriteDraws(data.AO, level("R6"), PATH, t, set)[0], 61));
  assert.deepEqual(running, ["02:00", ...new Array(6).fill("01:58")]);
});

const gas = sheets.AE;
const DEPOT = data.AE.levels.find((l) => l.short === "FD");
const TUNNEL = DEPOT.paths.find((p) => p.id === 11);
const COUNTDOWN = TUNNEL.tlvs.find((t) => t.name === "GasCountdown");
// the countdowns of one screen, each by the switch that starts it, its time and the one that stops it
const counting = (...made) => {
  const tlvs = made.map(
    ([start_timer_switch_id, gas_countdown_time, stop_timer_switch_id = 0]) => ({
      ...COUNTDOWN,
      fields: { start_timer_switch_id, gas_countdown_time, stop_timer_switch_id },
    }),
  );
  return tlvs.map((t) => spriteDraws(data.AE, DEPOT, { ...TUNNEL, tlvs }, t, gas)[0]);
};
const red = (r, tick) => given(r, tick, "tint", gas)?.rgb[0] ?? 0;

test("gas countdown: it stands at the whole of its time until its switch starts it, in whole seconds of what is left from then on, and starts over three seconds past none", () => {
  const all = data.AE.levels.flatMap((l) =>
    l.paths.flatMap((p) =>
      p.tlvs
        .filter((t) => t.name === "GasCountdown")
        .map((t) => time(spriteDraws(data.AE, l, p, t, gas)[0], 400, gas)),
    ),
  );
  const standing = ["00:02", "00:02", "00:05", ...new Array(5).fill("00:30")];
  assert.deepEqual(all, [...standing, ...new Array(12).fill("04:00")]);
  const [r] = counting([1, 900]);
  for (const [tick, want] of [
    [1, "00:30"],
    [2, "00:29"],
    [31, "00:29"],
    [32, "00:28"],
    [871, "00:01"],
    [872, "00:00"],
    [990, "00:00"],
    [991, "00:30"],
    [992, "00:29"],
  ])
    assert.equal(time(r, tick, gas), want, `${tick}`);
  // a time past a word's half is read whole, what it has run for as one that turns over
  for (const [of, tick, want] of [
    [40000, 1, "22:13"],
    [40000, 30, "22:12"],
    [40000, 32769, "40:25"],
    [40000, 40092, "36:21"],
    [65535, 61, "36:22"],
    [-1, 61, "36:22"],
    [0, 1, "00:00"],
  ])
    assert.equal(time(counting([1, of])[0], tick, gas), want, `${of} at ${tick}`);
});

test("gas countdown: those of a screen run together, the first its switch starts setting off the alarm for its time, and one whose switch stops them has each stand", () => {
  // [each countdown, what each says at the sixty-second tick, the red each lays at the ninth], as on the disc
  for (const [made, says, reds] of [
    [
      [
        [1, 900],
        [60, 600],
      ],
      ["00:27", "00:17"],
      [100, 0],
    ],
    [
      [
        [60, 900],
        [1, 600],
      ],
      ["00:27", "00:17"],
      [0, 100],
    ],
    [
      [
        [1, 900],
        [1, 600],
      ],
      ["00:27", "00:17"],
      [100, 0],
    ],
    [
      [
        [60, 900],
        [60, 600],
      ],
      ["00:30", "00:20"],
      [0, 0],
    ],
    [
      [
        [1, 900],
        [60, 600, 1],
      ],
      ["00:30", "00:20"],
      [100, 0],
    ],
    [
      [
        [1, 900, 1],
        [60, 600],
      ],
      ["00:30", "00:20"],
      [0, 0],
    ],
  ]) {
    const rs = counting(...made);
    assert.deepEqual(
      [rs.map((r) => time(r, 62, gas)), rs.map((r) => red(r, 9))],
      [says, reds],
      `${made}`,
    );
  }
  const [r] = counting([1, 60]);
  const ticks = [1, 2, 3, 4, 5, 6, 22, 23, 26, 42, 43, 46, 61, 62, 151, 153];
  const reds = [0, 0, 25, 50, 75, 100, 100, 75, 0, 0, 25, 100, 100, 0, 0, 25];
  assert.deepEqual(
    ticks.map((tick) => red(r, tick)),
    reds,
  );
  const { blend, layer, cam } = given(r, 9, "tint", gas);
  assert.deepEqual([blend, layer, cam], [3, 39, { x: COUNTDOWN.x1 + 12, y: COUNTDOWN.y1 + 12 }]);
  for (const of of [0, -1, 40000]) assert.equal(red(counting([1, of])[0], 9), 0);
  const text = given(r, 1, "text", gas);
  assert.deepEqual([text.x, text.y, text.layer, text.clip], [COUNTDOWN.x1, COUNTDOWN.y1, 22, null]);
  assert.equal(text.palette, STATS_PALETTE);
});
