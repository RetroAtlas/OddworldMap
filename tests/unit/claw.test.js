import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord } from "../../public/js/engine/motion.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { data, sheets } from "./spriterecords.js";

// a security claw of the Stock Yards Return and the two detectors of its screen
const place = (g, short, id) => {
  const lvl = data[g].levels.find((l) => l.short === short);
  const path = lvl.paths.find((p) => p.id === id);
  return { g, lvl, path, of: (name) => path.tlvs.filter((t) => t.name === name) };
};
const YARDS = place("AO", "E2", 2);
const [claw] = YARDS.of("SecurityClaw");
const detectors = YARDS.of("MotionDetector");

// the pictures of a type on a path holding the objects given, each with the whole units its point
// lies from a corner, the lasers left out
function shown(tlvs, name, tick = 0, { g, lvl, path } = YARDS) {
  return tlvs
    .filter((t) => t.name === name)
    .flatMap((t) => spriteDraws(data[g], lvl, { ...path, tlvs }, t, sheets[g]))
    .map((r) => resolveRecord(r, sheets[g], tick))
    .filter((p) => p.name !== "MotionDetector_Laser")
    .map((p) => [p.name, Math.trunc(p.x) - claw.x1, Math.trunc(p.y) - claw.y1]);
}
const LOWER = "Security_Claw_Lower_Idle";
const UPPER = "Security_Claw_Upper_Rotating";
const HELD = "Security_Claw_Upper_NoRotation";
const FLARE = "MotionDetector_Flare";

// [scale, tick, the claw's place, its flares'], as the disc's update leaves them (E2.OVL
// 0x800a6390, in tools/oddmap/r3000.py), the claw drawn five units under its own
const SWAY = [
  [0, 1, [1, 5], [0, -11]],
  [0, 9, [1, 1], [0, -15]],
  [0, 33, [0, -3], [-1, -19]],
  [0, 48, [-2, -1], [-3, -17]],
  [0, 65, [-2, 5], [-3, -11]],
  [0, 97, [0, 12], [-1, -4]],
  [1, 1, [0, 5], [-1, -11]],
  [1, 33, [0, 1], [-1, -15]],
  [1, 65, [-1, 5], [-2, -11]],
  [1, 97, [0, 8], [-1, -8]],
];
test("claw: its two parts sway as one about their record's corner, half as far behind, and the flares of its screen's detectors with them, built where its first update puts them", () => {
  const at = (scale, tick) => {
    const tlvs = [{ ...claw, fields: { ...claw.fields, scale } }, ...detectors];
    return [shown(tlvs, "SecurityClaw", tick), shown(tlvs, "MotionDetector", tick)];
  };
  for (const [scale, tick, body, flare] of SWAY)
    assert.deepEqual(
      at(scale, tick),
      [
        [
          [LOWER, ...body],
          [HELD, ...body],
        ],
        detectors.map(() => [FLARE, ...flare]),
      ],
      `scale ${scale}, tick ${tick}`,
    );
  assert.deepEqual([at(0, 0), at(1, 0)], [at(0, 1), at(1, 1)]);
});

test("claw: it turns while its screen has no detector, whose flare then keeps to its device, and the last of two takes the flares", () => {
  const { device_x, device_y } = detectors[0].fields;
  const device = [FLARE, device_x - claw.x1, device_y - claw.y1];
  const far = (t) => ({ ...t, x1: t.x1 + 1024, x2: t.x2 + 1024 });
  const alone = [
    [LOWER, 1, 5],
    [UPPER, 1, 5],
  ];
  assert.deepEqual(shown([claw], "SecurityClaw"), alone);
  assert.deepEqual(shown([claw, ...detectors.map(far)], "SecurityClaw"), alone, "a screen away");
  assert.deepEqual(shown([far(claw), detectors[0]], "MotionDetector"), [device]);
  const second = { ...claw, x1: claw.x1 + 40, x2: claw.x2 + 40 };
  const two = [claw, second, detectors[0]];
  assert.deepEqual(shown(two, "MotionDetector"), [[FLARE, 40, -11]]);
  assert.deepEqual(
    shown(two, "SecurityClaw").map(([name]) => name),
    [LOWER, HELD, LOWER, HELD],
  );
});

test("claw: its lower part hangs a layer in front of its upper at either scale", () => {
  const { lvl, path } = YARDS;
  for (const scale of [0, 1]) {
    const t = { ...claw, fields: { ...claw.fields, scale } };
    const layers = spriteDraws(data.AO, lvl, { ...path, tlvs: [t] }, t, sheets.AO).map((r) => [
      r.anim,
      r.layer,
      r.scale,
    ]);
    assert.deepEqual(layers, [
      [LOWER, 28, scale ? 0.5 : 1],
      [UPPER, 27, scale ? 0.5 : 1],
    ]);
  }
});

test("claw: Exoddus's, which it builds as an orb, takes no flare", () => {
  const mines = place("AE", "MI", 5);
  const [detector] = mines.of("MotionDetector").filter((t) => t.fields.draw_flare === 1);
  const beside = { ...detector, name: "SecurityClaw", fields: { scale: 0 } };
  const flare = (tlvs) => shown(tlvs, "MotionDetector", 9, mines);
  assert.equal(flare([detector]).length, 1);
  assert.deepEqual(flare([beside, detector]), flare([detector]));
});
