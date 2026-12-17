import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ASKS,
  advance,
  brainAt,
  frameAt,
  motionTick,
  patrolTick,
  poseAt,
  resetScene,
  resolveRecord,
  resolveSounds,
  sceneTick,
  setChanted,
  setMotionRunning,
  setPatrolsRunning,
} from "../../public/js/engine/motion.js";
import { BRAINS, STARTS } from "../../public/js/engine/brains.js";
import { keep, play, sound, stop } from "../../public/js/engine/patrolkit.js";
import { armFieldData } from "../../public/js/model/fields.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { PATROL_ANIMS, anim, creature, tlv, walker, world } from "./creatures.js";

test("frameAt: frame 0 stands at construction and the first tick decodes it again", () => {
  const a = anim(4, 2, true);
  assert.equal(frameAt(a, 0), 0);
  assert.equal(frameAt(a, 1), 0);
  assert.equal(frameAt(a, 2), 0);
  assert.equal(frameAt(a, 3), 1);
});

test("frameAt: every frame is held fps ticks", () => {
  const a = anim(3, 3, true);
  // frame k shows from tick 1 + 3k
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => frameAt(a, t)),
    [0, 0, 0, 1, 1, 1, 2, 2, 2, 0],
  );
});

test("frameAt: a looping animation returns to its loop start, a parking one holds its last frame", () => {
  const loop = anim(5, 1, true, 2);
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map((t) => frameAt(loop, t)),
    [0, 1, 2, 3, 4, 2, 3, 4, 2],
  );
  const park = anim(3, 1, false);
  assert.deepEqual(
    [1, 2, 3, 4, 50].map((t) => frameAt(park, t)),
    [0, 1, 2, 2, 2],
  );
});

test("frameAt: a start frame shifts the sequence and a single frame never moves", () => {
  assert.equal(frameAt(anim(4, 1, true), 1, 2), 2);
  assert.equal(frameAt(anim(4, 1, true), 3, 2), 0);
  assert.equal(frameAt(anim(1, 1, true), 999), 0);
});

test("clock: a frame advances the ticks its lateness holds and keeps the remainder", () => {
  const queue = new Map();
  let id = 0;
  globalThis.requestAnimationFrame = (cb) => (queue.set(++id, cb), id);
  globalThis.cancelAnimationFrame = (h) => queue.delete(h);
  try {
    setMotionRunning(true, () => {});
    const t0 = motionTick();
    const now = performance.now();
    assert.equal(advance(now + 1000 / 30), 1, "one tick per 33.3 ms frame");
    assert.equal(advance(now + 1000 / 30 + 100), 3, "a 100 ms frame holds three");
    assert.equal(motionTick(), t0 + 4);
    assert.equal(
      advance(now + 1000 / 30 + 100 + 1),
      0,
      "the remainder carries, a millisecond is not a tick",
    );
    assert.equal(advance(now + 1000 / 30 + 100 + 1000 / 30), 1, "and completes the next");
    setMotionRunning(false);
  } finally {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  }
});

test("clock: the scene starts over at the tick it is reset on, and the patrols count from their toggle", () => {
  const queue = new Map();
  let id = 0;
  globalThis.requestAnimationFrame = (cb) => (queue.set(++id, cb), id);
  globalThis.cancelAnimationFrame = (h) => queue.delete(h);
  try {
    setMotionRunning(true, () => {});
    const now = performance.now();
    advance(now + 10 * (1000 / 30) + 1);
    resetScene();
    assert.equal(sceneTick(), 0);
    setPatrolsRunning(false);
    assert.equal(patrolTick(), null, "null while the patrols are off");
    advance(now + 15 * (1000 / 30) + 1);
    assert.equal(sceneTick(), 5);
    setPatrolsRunning(true);
    assert.equal(patrolTick(), 0, "the patrols count from the tick their toggle came on");
    advance(now + 17 * (1000 / 30) + 1);
    assert.equal(patrolTick(), 2);
    assert.equal(sceneTick(), 7);
    resetScene();
    assert.equal(sceneTick(), 0);
    assert.equal(patrolTick(), 0, "a scene reset sends the patrols back to their marks");
    setMotionRunning(false);
  } finally {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  }
});

const CYCLE_ANIMS = {
  Bomb_Flash: anim(2, 1, true),
  Bomb_RedGreenTick: anim(10, 1, true),
  "Bomb_RedGreenTick@GreenFlash": anim(10, 1, true),
  MotionDetector_Laser: anim(1, 1, true),
  ElectricWall_Idle: anim(2, 4, true),
  ChimeLock_Ball: anim(1, 1, true),
  Dove_Flying: anim(6, 2, true),
};
const cycleSet = { anims: CYCLE_ANIMS, dice: new Array(256).fill(0) };
const cycled = (animName, cycle) => ({
  anim: animName,
  x: 100,
  y: 200,
  scale: 1,
  layer: 20,
  flip: false,
  frame: 0,
  cycle,
});

test("cycle: a UXB flashes on the first two updates of twelve, lights on the third and spells its pattern, so many red cycles then a green", () => {
  const r = cycled("Bomb_RedGreenTick", { kind: "uxb", digits: [2] });
  const at = (t) => resolveRecord(r, cycleSet, t);
  const shown = (t) => [at(t).name, at(t).frame];
  assert.deepEqual(shown(0), ["Bomb_RedGreenTick", 0], "the light as built, before any update");
  assert.deepEqual(shown(1), ["Bomb_Flash", 0]);
  assert.deepEqual(shown(2), ["Bomb_Flash", 1], "the flash a frame on at its second tick");
  assert.deepEqual(shown(3), ["Bomb_RedGreenTick", 0], "the tick light from the third update");
  assert.equal(at(4).frame, 1);
  assert.deepEqual(shown(12), ["Bomb_RedGreenTick", 9]);
  assert.deepEqual(shown(13), ["Bomb_Flash", 0]);
  assert.deepEqual(shown(14), ["Bomb_Flash", 1]);
  assert.equal(
    at(15).name,
    "Bomb_RedGreenTick@GreenFlash",
    "the second cycle of a 2 is the green one",
  );
  assert.equal(at(24).name, "Bomb_RedGreenTick@GreenFlash");
  assert.equal(
    at(27).name,
    "Bomb_RedGreenTick",
    "the cycle after the green loads the digit red again",
  );
  assert.equal(at(39).name, "Bomb_RedGreenTick");
  assert.equal(
    at(51).name,
    "Bomb_RedGreenTick@GreenFlash",
    "and the pattern repeats three cycles on",
  );
  const two = cycled("Bomb_RedGreenTick", { kind: "uxb", digits: [1, 3] });
  const names = [3, 15, 27, 39, 51, 63, 75, 87].map((t) =>
    resolveRecord(two, cycleSet, t).name.endsWith("@GreenFlash") ? "G" : "r",
  );
  assert.deepEqual(names, ["G", "r", "r", "r", "G", "r", "G", "r"], "1 then 3: the digits in turn");
  const none = cycled("Bomb_RedGreenTick", { kind: "uxb", digits: [1, 0] });
  const reds = [3, 15, 27, 39].map((t) =>
    resolveRecord(none, cycleSet, t).name.endsWith("@GreenFlash") ? "G" : "r",
  );
  assert.deepEqual(reds, ["G", "r", "r", "G"], "a digit of none is one red cycle");
});

test("cycle: two UXBs the games place flash and light on the ticks their discs' own update leaves them so", () => {
  // a tick's light: r or G for the tick light, F and f for the flash's two frames
  const blink = (digits, ticks) => {
    const r = cycled("Bomb_RedGreenTick", { kind: "uxb", digits });
    let out = "";
    for (let t = 0; t <= ticks; t++) {
      const s = resolveRecord(r, cycleSet, t);
      out += s.name === "Bomb_Flash" ? "Ff"[s.frame] : s.name.endsWith("@GreenFlash") ? "G" : "r";
    }
    return out;
  };
  assert.equal(
    blink([2, 1], 27),
    "rFfrrrrrrrrrrFfGGGGGGGGGGFfr",
    "one of Necrum Mines P1, its pattern 21",
  );
  const boardRoom = blink([3, 1, 3], 150);
  assert.deepEqual(
    [...boardRoom].flatMap((c, t) => (c === "G" && boardRoom[t - 1] !== "G" ? [t] : [])),
    [27, 51, 99, 147],
    "one of the Board Room's P6, its pattern 313, comes on green",
  );
});

test("cycle: a motion detector's laser sweeps to the far edge, stands eighteen ticks there, and comes back", () => {
  const r = cycled("MotionDetector_Laser", {
    kind: "laser",
    x1: 100,
    x2: 150,
    speed: 10,
    left: false,
  });
  const x = (t) => resolveRecord(r, cycleSet, t).x;
  assert.equal(x(0), 100);
  assert.equal(x(3), 130);
  assert.equal(x(5), 150, "five ticks out at ten a tick");
  assert.equal(x(21), 150);
  assert.equal(x(22), 150, "eighteen ticks at the far edge");
  assert.equal(x(23), 140, "back at the same pace");
  assert.equal(x(27), 100);
  assert.equal(x(43), 100);
  assert.equal(x(44), 100, "eighteen ticks at the near edge");
  assert.equal(x(45), 110, "and the next sweep begins");
  const left = cycled("MotionDetector_Laser", {
    kind: "laser",
    x1: 100,
    x2: 150,
    speed: 10,
    left: true,
  });
  assert.equal(resolveRecord(left, cycleSet, 0).x, 150, "a leftward one starts at the right edge");
  assert.equal(resolveRecord(left, cycleSet, 3).x, 120);
  const past = cycled("MotionDetector_Laser", {
    kind: "laser",
    x1: 100,
    x2: 150,
    speed: 15,
    left: false,
  });
  assert.equal(resolveRecord(past, cycleSet, 4).x, 160, "a last step carries it past the edge");
  assert.equal(resolveRecord(past, cycleSet, 21).x, 160);
  assert.equal(resolveRecord(past, cycleSet, 25).x, 100, "and as many steps bring it back");
});

test("cycle: two lasers the games place stand at their ends on the ticks their discs' own update leaves them there", () => {
  // each stand of a sweep: the tick it comes to rest on, the last it stands there, and where
  const stands = (cycle, ticks) => {
    const r = cycled("MotionDetector_Laser", { kind: "laser", ...cycle });
    const x = (t) => resolveRecord(r, cycleSet, t).x;
    const out = [];
    for (let t = 1; t <= ticks; t++)
      if (x(t) !== x(t - 1) && x(t + 1) === x(t)) out.push([t]);
      else if (x(t) === x(t - 1) && x(t + 1) !== x(t)) out.at(-1).push(t, x(t));
    return out;
  };
  assert.deepEqual(
    stands({ x1: 1305, x2: 1618, speed: 812 / 256, left: false }, 464),
    [
      [99, 116, 1619.015625],
      [215, 232, 1305],
      [331, 348, 1619.015625],
      [447, 464, 1305],
    ],
    "one of Stock Yards P6, rightward at 812 256ths a tick",
  );
  assert.deepEqual(
    stands({ x1: 2300, x2: 2527, speed: 4, left: true }, 296),
    [
      [57, 74, 2299],
      [131, 148, 2527],
      [205, 222, 2299],
      [279, 296, 2527],
    ],
    "one of Necrum Mines P5, leftward at four a tick",
  );
});

test("cycle: an electric wall flips every eight ticks, the pose it stands in facing one way", () => {
  const r = cycled("ElectricWall_Idle", { kind: "flip8" });
  const ticks = [0, 7, 8, 15, 16, 23, 24];
  const flip = (t) => resolveRecord(r, cycleSet, t).flip;
  assert.deepEqual(ticks.map(flip), [false, false, true, true, false, false, true]);
  assert.deepEqual(
    ticks.map((t) => poseAt(r, cycleSet, t).flip),
    ticks.map(() => false),
  );
});

test("poseAt: what a record stands in and where, the frame it has come to left to resolveRecord", () => {
  const chime = cycled("ChimeLock_Ball", { kind: "chime", x: 100, y: 200 });
  const pose = poseAt(chime, cycleSet, 48),
    { frame, ...shown } = resolveRecord(chime, cycleSet, 48);
  assert.deepEqual(
    [pose.name, pose.x, pose.y],
    ["ChimeLock_Ball", 100 + 327675 / 65536, 200 + 4773 / 4096],
  );
  assert.equal(frame, 0);
  for (const k in shown) assert.deepEqual(pose[k], shown[k], k);
  assert.equal(poseAt({ ...chime, anim: null }, cycleSet, 0), null);
});

test("poseAt: a creature on patrol stands where the patrols' own clock has it and is said to move, or on its spawn with none", () => {
  const p = { pauseTime: 10, zone: { x: 200, w: 500 } };
  const w = world("AE", [[0, 100, 1000, 100, 0]], [], { x: 312, y: 90 });
  const r = walker("Slig_Idle", "slig", p, w, 312, 100);
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  const at = (patrolAt) => {
    const { name, x, moved } = poseAt(r, set, 500, patrolAt);
    assert.equal(resolveRecord(r, set, 500, patrolAt).x, x, "and is shown there");
    return [name, x > 312, moved];
  };
  assert.deepEqual(at(null), ["Slig_Idle", false, false]);
  assert.deepEqual(at(9), ["Slig_Idle", false, true]);
  assert.deepEqual(at(20), ["Slig_Walking", true, true]);
  const dog = creature("Slog_Idle", "slog");
  dog.cycle.game = "AO";
  assert.equal(poseAt(dog, set, 20).moved, false, "one at its post");
});

test("cycle: the chime lock's ball bobs about its point by minus the engine's sine, five wide at four steps a tick and three high at three", () => {
  const r = cycled("ChimeLock_Ball", { kind: "chime", x: 100, y: 200 });
  const at = (t) => [resolveRecord(r, cycleSet, t).x, resolveRecord(r, cycleSet, t).y];
  assert.deepEqual(at(0), [100, 200]);
  assert.deepEqual(at(1), [100 - 32625 / 65536, 200 - 14691 / 65536]);
  assert.deepEqual(at(16), [100 - 327675 / 65536, 200 - 45753 / 16384], "furthest left at tick 16");
  assert.deepEqual(at(32), [100, 200 - 68637 / 32768], "over its point again at 32");
  assert.deepEqual(at(48), [100 + 327675 / 65536, 200 + 4773 / 4096], "and furthest right at 48");
  assert.deepEqual(at(64), [100, 200 + 196605 / 65536], "x round in 64 ticks, y furthest down");
});

test("cycle: the portal doves circle at four angle steps a tick, by the engine's cosine across and minus its sine down, cut down at half scale, an Abe portal's ring breathing its width", () => {
  const dove = (more) =>
    cycled("Dove_Flying", { kind: "orbit", cx: 100, cy: 200, rx: 30, ry: 35, phase: 0, ...more });
  const at = (r, t) => [resolveRecord(r, cycleSet, t).x, resolveRecord(r, cycleSet, t).y];
  const r = dove();
  assert.deepEqual(at(r, 1), [100 + 978135 / 32768, 200 - 228375 / 65536]);
  assert.deepEqual(at(r, 16), [100, 200 - 2293725 / 65536], "over the centre after 16 ticks");
  assert.deepEqual(at(r, 32), [100 - 983025 / 32768, 200], "half round at 32, to its left");
  assert.deepEqual(at(r, 48), [100, 200 + 2293725 / 65536]);
  assert.deepEqual(at(r, 64), [100 + 983025 / 32768, 200], "sixty-four ticks a revolution");
  assert.deepEqual(at(dove({ phase: 64 }), 0), at(r, 16), "a dove's phase is its start angle");
  assert.deepEqual(at(dove({ rx: 15, ry: 17.5 }), 16), [100, 200 - 1146863 / 65536]);
  const narrow = dove({ rx: 15, ry: 17.5, abe: { width: 30, dir: -1 } });
  assert.deepEqual(at(narrow, 17), [100 - 42413 / 65536, 200 - 570579 / 32768]);
  // the ring's width walks between 30 and 0 a unit a tick, turning at each end; a dove starting at
  // angle 0 is at the ring's full width every 32 ticks, so the width reads off its x there
  const ring = (width, dir) => dove({ abe: { width, dir } });
  const widthAt = (rec, t) =>
    Math.round(Math.abs(resolveRecord(rec, cycleSet, t).x - 100) * 1e6) / 1e6;
  const sides = [32, 64, 96];
  assert.deepEqual(
    sides.map((t) => widthAt(ring(0, 1), t)),
    [27.999573, 3.999939, 23.999634],
    "opening from closed",
  );
  assert.deepEqual(
    sides.map((t) => widthAt(ring(30, -1), t)),
    [1.999969, 25.999603, 5.999908],
    "closing from open",
  );
  assert.deepEqual(
    sides.map((t) => widthAt(ring(12, -1), t)),
    [19.999695, 7.999878, 23.999634],
    "closing from 12 wide",
  );
});

test("pulse: the door lights rest dim, then breathe up and back over the windows the dice set", () => {
  const set = { anims: { GoldGlow: anim(1, 15, true) }, dice: new Array(256).fill(0) };
  const r = {
    anim: "GoldGlow",
    x: 0,
    y: 0,
    scale: 1,
    layer: 17,
    flip: false,
    frame: 0,
    cycle: { kind: "pulse" },
  };
  const level = (t) => Math.round(resolveRecord(r, set, t).bright * 255);
  // zero dice: a first window of 30 ticks from tick 0, then rests of 6 and windows of 30
  assert.equal(level(0), 32);
  assert.equal(level(1), 57);
  assert.equal(level(3), 107, "four angle steps a tick up the half sine");
  assert.equal(level(15), 255);
  assert.equal(level(29), 57);
  assert.equal(level(30), 32, "the window's last tick is back at rest");
  assert.equal(level(36), 32, "the six-tick rest");
  assert.equal(level(37), 32, "the second window opens at angle zero");
  assert.equal(level(38), 57);
  assert.equal(level(42), 159, "mid-ramp");
  assert.equal(level(52), 255);
  assert.equal(level(66), 57);
  assert.equal(level(67), 32, "and closes");
  assert.equal(level(68), 32);
  assert.equal(level(3), 107, "a tick already passed reads the same");
  assert.equal(level(1), 57, "asking back behind the cursor answers from the record");
});

test("clock: stopping cancels the queued frame, so a restart stacks no second callback", () => {
  const queue = new Map();
  let id = 0;
  globalThis.requestAnimationFrame = (cb) => (queue.set(++id, cb), id);
  globalThis.cancelAnimationFrame = (h) => queue.delete(h);
  try {
    for (let i = 0; i < 3; i++) {
      setMotionRunning(true, () => {});
      setMotionRunning(false);
    }
    setMotionRunning(true, () => {});
    assert.equal(queue.size, 1);
    const [h, cb] = [...queue][0];
    queue.delete(h);
    cb(performance.now() + 40);
    assert.equal(queue.size, 1, "one frame re-queues exactly one");
    setMotionRunning(false);
    assert.equal(queue.size, 0);
  } finally {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  }
});

test("brainAt: a new clock generation replaces a cached state, and a tick behind it is answered from a throwaway", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const bounds = [
    tlv("SligBoundLeft", 100, 76, 124, 100),
    tlv("SligBoundRight", 700, 76, 724, 100),
  ];
  const w = world("AE", floor, bounds, { x: 400, y: 90 });
  const p = {
    pauseTime: 10,
    leftMin: 30,
    leftMax: 60,
    rightMin: 30,
    rightMax: 60,
    zone: { x: 100, w: 724 },
  };
  const r = walker("Slig_Idle", "slig", p, w, 400, 100);
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  const far = brainAt(r, set, 300).state;
  assert.equal(brainAt(r, set, 300).state, far, "the same ask reuses the state");
  assert.notEqual(brainAt(r, set, 5).state, far, "a tick behind is a throwaway");
  assert.equal(brainAt(r, set, 301).state, far, "and the kept state was not replaced by it");
  // the patrols' toggle turning on is a new generation for a patrol
  setPatrolsRunning(false);
  setPatrolsRunning(true);
  const fresh = brainAt(r, set, 5).state;
  assert.notEqual(fresh, far);
  assert.equal(
    brainAt(r, set, 6).state,
    fresh,
    "a new patrol generation starts the brain over and keeps the new state",
  );
  // a scene reset is one for a standing brain and for a patrol alike
  const idle = { ...r, cycle: { ...r.cycle, patrol: false } };
  const stood = brainAt(idle, set, 100).state;
  assert.equal(brainAt(idle, set, 100).state, stood);
  resetScene();
  const again = brainAt(idle, set, 5).state;
  assert.notEqual(again, stood);
  assert.equal(
    brainAt(idle, set, 6).state,
    again,
    "the scene reset starts a standing brain over and keeps the new state",
  );
  const walked = brainAt(r, set, 5).state;
  assert.notEqual(walked, fresh);
  assert.equal(
    brainAt(r, set, 6).state,
    walked,
    "and a patrol too, its clock restarting with the scene",
  );
});

// a brain that keeps what it hears of the chant, a character a step
STARTS.ear = (st) => {
  st.heard = "";
};
BRAINS.ear = (st) => {
  st.heard += st.chant ? "o" : ".";
};
const earSet = { anims: {}, dice: new Array(256).fill(0) };
const heard = (r, tick) => brainAt(r, earSet, tick).state.heard;
// a clock of the test's own, past any the tests above ran the engine's to
let wall = 0;
function pass(ticks) {
  const to = motionTick() + ticks;
  while (motionTick() < to) advance((wall += 1));
}
function quiet() {
  if (!wall) advance((wall = performance.now() + 1e6));
  setChanted([]);
  resetScene();
  return creature(null, "ear");
}

test("chant: a brain hears it from the step after it came on, and a replay hears what the run heard", () => {
  const r = quiet();
  pass(3);
  setChanted([r]);
  pass(1);
  setChanted([r]);
  pass(2);
  setChanted([]);
  pass(2);
  assert.equal(heard(r, 8), "...ooo..", "handed over again while held, it stays on");
  assert.equal(heard(r, 5), "...oo", "a tick behind is replayed, and hears the same");
  assert.equal(heard(creature(null, "ear"), 8), "........", "a record not handed over hears none");
});

test("chant: flips within one tick are heard as they stand at its end", () => {
  const r = quiet();
  setChanted([r]);
  pass(2);
  assert.equal(
    heard(r, 2),
    ".o",
    "one held from the scene's first tick is heard from its second step",
  );
  setChanted([]);
  setChanted([r]);
  pass(2);
  assert.equal(heard(r, 4), ".ooo", "off and on again is never let go");
  setChanted([]);
  setChanted([r]);
  setChanted([]);
  pass(2);
  assert.equal(heard(r, 6), ".ooo..");
});

test("chant: a scene that starts over keeps the chant still held and drops one let go", () => {
  const r = quiet();
  pass(5);
  setChanted([r]);
  pass(2);
  resetScene();
  pass(3);
  assert.equal(heard(r, 3), ".oo");
  setChanted([r]);
  pass(2);
  assert.equal(
    heard(r, 5),
    ".oooo",
    "handed over again in the new scene, it is still the one chant",
  );
  setChanted([]);
  resetScene();
  pass(3);
  assert.equal(heard(r, 3), "...");
});

test("chant: handed from one record to another, the first is let go", () => {
  const a = quiet(),
    b = creature(null, "ear");
  pass(1);
  setChanted([a]);
  pass(2);
  setChanted([b]);
  pass(2);
  assert.equal(heard(a, 5), ".oo..");
  assert.equal(heard(b, 5), "...oo");
});

test("chant: a brain on patrol hears none", () => {
  const r = quiet();
  r.cycle.patrol = true;
  setPatrolsRunning(true);
  setChanted([r]);
  pass(3);
  assert.equal(heard(r, 3), "...");
});

// a brain that asks the engine's player for a sound a tick, as loud as the
// tick, at a pitch between the ends its record gives
BRAINS.bell = (st, now, rnd) => {
  play(st, rnd, "Bell", st.tick, ...st.p.ends);
};
const bells = { anims: {}, dice: new Array(256).fill(127) };
const bell = (...ends) => creature(null, "bell", { ends });
const rung = (r, tick, patrolAt) =>
  resolveSounds(r, bells, tick, patrolAt).shots.map((s) => s.tick);

test("sounds: an asking stands for its tick and the two after, so a frame come late answers three", () => {
  const r = bell(0, 0);
  assert.deepEqual(rung(r, 0), [], "a stopped clock's tick, before the first step, answers none");
  assert.deepEqual(rung(r, 1), [1]);
  assert.deepEqual(rung(r, 3), [1, 2, 3]);
  assert.deepEqual(rung(r, 4), [2, 3, 4], "the first is dropped three ticks on");
  assert.deepEqual(rung(r, 64), [62, 63, 64], "sixty ticks at once leave the last three");
  assert.deepEqual(resolveSounds(r, bells, 64).shots[2], {
    effect: "Bell",
    tick: 64,
    volume: 64,
    pitch: null,
  });
});

test("sounds: a tick asked behind the run is replayed and stamps the same ticks again", () => {
  const r = bell(0, 0);
  rung(r, 64);
  assert.deepEqual(
    resolveSounds(r, bells, 5).shots,
    [3, 4, 5].map((tick) => ({ effect: "Bell", tick, volume: tick, pitch: null })),
  );
  assert.deepEqual(rung(r, 65), [63, 64, 65], "and the run goes on from where it stood");
});

// a brain that stops the name its record gives a tick and then asks for a bell where it gives the
// tick a name to keep it under
BRAINS.ringer = (st, now, rnd) => {
  const { asks = {}, stops = {} } = st.p;
  if (stops[st.tick]) stop(st, stops[st.tick]);
  if (asks[st.tick]) {
    play(st, rnd, "Bell", 1);
    keep(st, asks[st.tick]);
  }
};

test("sounds: an asking a brain keeps says its name, and a stop stands beside the askings as one does, for its tick and the two after", () => {
  const r = creature(null, "ringer", { asks: { 2: "toll" }, stops: { 1: "peal", 5: "toll" } });
  const said = (tick) => {
    const { shots, stops } = resolveSounds(r, bells, tick);
    return [shots, stops];
  };
  const [asked, peal, toll] = [
    { effect: "Bell", tick: 2, volume: 1, pitch: null, kept: "toll" },
    { name: "peal", tick: 1 },
    { name: "toll", tick: 5 },
  ];
  assert.deepEqual([0, 1, 2, 3, 4, 5, 7, 8, 64, 6].map(said), [
    [[], []],
    [[], [peal]],
    [[asked], [peal]],
    [[asked], [peal]],
    [[asked], []],
    [[], [toll]],
    [[], [toll]],
    [[], []],
    [[], []],
    [[], [toll]],
  ]);
  assert.deepEqual(
    resolveSounds(gong(), cycleSet, 3).stops,
    [],
    "a record with no brain makes none",
  );
});

test("sounds: a record's ticks count in its generation, the scene's or the patrols'", () => {
  const stood = bell(0, 0),
    walked = bell(0, 0);
  walked.cycle.patrol = true;
  setPatrolsRunning(false);
  assert.equal(
    resolveSounds(walked, bells, 9, patrolTick()),
    null,
    "a patrol sounds nothing while the patrols are off",
  );
  setPatrolsRunning(true);
  const scene = resolveSounds(stood, bells, 9).gen,
    patrols = resolveSounds(walked, bells, 9, 4).gen;
  assert.deepEqual(rung(walked, 9, 4), [2, 3, 4], "a patrol's ticks are the patrols'");
  setPatrolsRunning(false);
  setPatrolsRunning(true);
  assert.equal(resolveSounds(stood, bells, 10).gen, scene, "the patrols' toggle leaves the scene");
  const turned = resolveSounds(walked, bells, 10, 1).gen;
  assert.notEqual(turned, patrols, "and starts the patrols a new generation");
  assert.deepEqual(rung(walked, 10, 1), [1], "in which a patrol's ticks start over");
  resetScene();
  assert.notEqual(
    resolveSounds(stood, bells, 2).gen,
    scene,
    "a scene that starts over is a new one",
  );
  assert.notEqual(resolveSounds(walked, bells, 2, 2).gen, turned, "for the patrols too");
  assert.deepEqual(rung(stood, 2), [1, 2], "stamped from the first tick again");
});

test("sounds: a record whose cycle asks for nothing sounds nothing, nor one with no cycle, and a brain that asks for none answers none", () => {
  assert.equal(resolveSounds(cycled("ElectricWall_Idle", { kind: "flip8" }), cycleSet, 5), null);
  assert.equal(resolveSounds(cycled("ElectricWall_Idle"), cycleSet, 5), null);
  const mute = resolveSounds(creature(null, "ear"), earSet, 5);
  assert.deepEqual(mute.shots, []);
  assert.equal(mute.gen, resolveSounds(bell(0, 0), bells, 5).gen, "in the scene's generation");
});

// a record with no brain whose update asks for the sound its cycle states, on
// every tick the cycle counts to
ASKS.gong = (r, set, T) => (set === cycleSet && T % r.cycle.every === 0 ? r.cycle.stated : null);
const GONG = { effect: "Gong", volume: 40, pitch: 0 };
const gong = (every = 1, stated = GONG) =>
  cycled("ElectricWall_Idle", { kind: "gong", every, stated });
const struck = (r, tick) => resolveSounds(r, cycleSet, tick).shots.map((s) => s.tick);

test("sounds: a record with no brain is answered what its update asks on the tick and the two before it", () => {
  const r = gong();
  assert.deepEqual(struck(r, 0), [], "a stopped clock's tick, before the first update");
  assert.deepEqual(struck(r, 1), [1]);
  assert.deepEqual(struck(r, 2), [1, 2]);
  assert.deepEqual(struck(r, 3), [1, 2, 3]);
  assert.deepEqual(struck(r, 4), [2, 3, 4], "the first is dropped three ticks on");
  assert.deepEqual(struck(r, 64), [62, 63, 64], "sixty ticks at once leave the last three");
  assert.deepEqual(struck(r, 5), [3, 4, 5], "a tick asked behind is answered the same again");
  const third = gong(3);
  assert.deepEqual(
    [2, 3, 4, 5, 6, 7, 8, 9].map((tick) => struck(third, tick)),
    [[], [3], [3], [3], [6], [6], [6], [9]],
    "an asking stands for its tick and the two after, and none stands ahead of the tick asked",
  );
});

test("sounds: a record with no brain asks as its statement says, through the engine's player", () => {
  assert.deepEqual(resolveSounds(gong(), cycleSet, 64).shots[2], {
    effect: "Gong",
    tick: 64,
    volume: 40,
    pitch: null,
  });
  const said = (stated) => resolveSounds(gong(1, stated), cycleSet, 1).shots[0];
  assert.equal(said({ ...GONG, volume: 0 }).volume, 0, "a volume of none is handed on as none");
  assert.equal(said({ ...GONG, pitch: 7 }).pitch, 7);
  assert.equal(said({ ...GONG, effect: "Bell" }).effect, "Bell");
});

test("sounds: a record with no brain counts its ticks in the scene's generation, the patrols on or off", () => {
  const r = gong();
  setPatrolsRunning(false);
  const scene = resolveSounds(bell(0, 0), bells, 5).gen;
  const off = resolveSounds(r, cycleSet, 5, patrolTick());
  assert.equal(off.gen, scene, "as a standing brain's");
  assert.equal(off.shots.length, 3, "and answered while the patrols are off");
  setPatrolsRunning(true);
  assert.equal(resolveSounds(r, cycleSet, 6, 1).gen, scene, "the patrols' toggle leaves it");
  resetScene();
  const again = resolveSounds(r, cycleSet, 2);
  assert.notEqual(again.gen, scene, "a scene that starts over is a new one");
  assert.equal(again.gen, resolveSounds(bell(0, 0), bells, 2).gen, "the one its brains are in");
});

// the shipped records, for what the placed objects with no brain ask
const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
const shipped = {};
for (const g of ["AO", "AE"]) {
  const lg = g.toLowerCase();
  armFieldData(g, pub(`field_types_${lg}.json`), pub(`enum_labels_${lg}.json`));
  shipped[g] = { data: pub(`map_data_${lg}.json`), set: pub(`sprites_${lg}.json`) };
}
// the records of the object a path lists at a place
function placed(g, short, id, place) {
  const { data, set } = shipped[g];
  const lvl = data.levels.find((l) => l.short === short);
  const path = lvl.paths.find((p) => p.id === id);
  return spriteDraws(data, lvl, path, path.tlvs[place], set);
}
// every asking of a record through so many ticks, read a tick at a time
function askings(g, r, ticks) {
  const out = [];
  for (let tick = 0; tick <= ticks; tick++)
    for (const s of resolveSounds(r, shipped[g].set, tick).shots) if (s.tick === tick) out.push(s);
  return out;
}
// each asking's tick with the first letter of its effect
const lettered = (shots) => shots.map((s) => s.tick + s.effect[0]).join(" ");

test("sounds: a UXB asks for the tick of the light its update sets, on the third update of every twelve", () => {
  const light = (...at) => placed(...at)[0];
  // Block 2 Worker Camps' five on one screen, each a pattern of 2
  for (const place of [178, 179, 180, 181, 182]) {
    const asked = askings("AE", light("AE", "BA", 5, place), 63);
    assert.equal(lettered(asked), "3R 15G 27R 39R 51G 63R", `the UXB at ${place}`);
    assert.deepEqual(asked.slice(0, 2), [
      { effect: "RedTick", tick: 3, volume: 35, pitch: null },
      { effect: "GreenTick", tick: 15, volume: 35, pitch: null },
    ]);
  }
  // one of To the Board Room, 313, and one of the Trial of the Swinging Boulder, 123
  const boardRoom = askings("AO", light("AO", "R6", 6, 80), 111);
  assert.equal(lettered(boardRoom), "3R 15R 27G 39R 51G 63R 75R 87R 99G 111R");
  assert.deepEqual(boardRoom.slice(1, 3), [
    { effect: "RedTick", tick: 15, volume: 35, pitch: null },
    { effect: "GreenTick", tick: 27, volume: 35, pitch: null },
  ]);
  const trial = askings("AO", light("AO", "F2", 3, 14), 111);
  assert.equal(lettered(trial), "3G 15R 27R 39G 51R 63R 75R 87G 99R 111G");
  // one of Tunnel 1's pair, 21
  assert.equal(lettered(askings("AE", light("AE", "MI", 1, 169), 63)), "3R 15G 27R 39G 51R 63R");
});

test("sounds: a UXB placed switched off asks for nothing, nor does an armed one's body", () => {
  const [light, body] = placed("AO", "E1", 2, 5);
  assert.deepEqual([light.anim, body.anim], ["Bomb_RedGreenTick@GreenFlash", "UXB_Disabled"]);
  assert.equal(resolveSounds(light, shipped.AO.set, 3), null);
  assert.equal(resolveSounds(placed("AE", "BA", 5, 178)[1], shipped.AE.set, 3), null);
});

test("sounds: a Mine asks for its tick on every update that finds its body on its loop's second frame, four running of every eight", () => {
  const TICKS = [6, 7, 8, 9, 14, 15, 16, 17, 22, 23, 24, 25, 30, 31, 32, 33];
  // of each game one of a screen's many, one of the background's and one of a level of its own tint or bank
  for (const [g, short, id, place] of [
    ["AO", "R1", 15, 52],
    ["AO", "L1", 6, 20],
    ["AO", "E1", 1, 3],
    ["AE", "BR", 20, 8],
    ["AE", "BW", 3, 42],
    ["AE", "FD", 2, 96],
  ]) {
    const [flash, body] = placed(g, short, id, place);
    const asked = askings(g, body, 33);
    const where = `${g} ${short} P${id} #${place}`;
    assert.deepEqual(
      asked.map((s) => s.tick),
      TICKS,
      where,
    );
    assert.deepEqual(asked[0], { effect: "RedTick", tick: 6, volume: 35, pitch: null }, where);
    assert.ok(
      asked.every((s) => s.effect === "RedTick" && s.volume === 35 && s.pitch === null),
      where,
    );
    assert.equal(resolveSounds(flash, shipped[g].set, 6), null, `${where}: its flash asks nothing`);
    // the update finds the frame the tick before left the body on
    const frames = TICKS.map((tick) => resolveRecord(body, shipped[g].set, tick - 1).frame);
    assert.ok(
      frames.every((frame) => frame === 1),
      where,
    );
  }
  assert.deepEqual(
    [placed("AO", "L1", 6, 20)[1].scale, placed("AE", "BW", 3, 42)[1].scale],
    [0.5, 0.5],
    "a Mine at half scale asks at the same volume",
  );
});

test("sounds: a Mine asks by its body's frame, whatever its loop, and its body is drawn as its loop stands", () => {
  const set = { anims: { Mine: anim(3, 2, true) }, dice: [] };
  const mine = cycled("Mine", { kind: "mine", game: "AO" });
  const ticks = [];
  for (let tick = 0; tick <= 13; tick++)
    for (const s of resolveSounds(mine, set, tick).shots) if (s.tick === tick) ticks.push(tick);
  assert.deepEqual(ticks, [4, 5, 10, 11], "the ticks after a loop of three frames, two ticks each");
  const loop = { ...mine, cycle: null };
  for (let tick = 0; tick <= 13; tick++)
    assert.deepEqual(
      resolveRecord(mine, set, tick),
      resolveRecord(loop, set, tick),
      `tick ${tick}`,
    );
  assert.deepEqual(
    resolveSounds(mine, { anims: {}, dice: [] }, 9).shots,
    [],
    "one whose animation is not in asks nothing",
  );
});

test("sounds: a motion detector asks for its blip on the update after its laser comes to rest, at either end", () => {
  const laser = (g, ...at) => placed(g, ...at).find((r) => r.anim === "MotionDetector_Laser");
  // each game's detectors by their own sweeps: a level's path, the detector's place and its askings
  for (const [g, short, id, place, ticks] of [
    ["AO", "E2", 4, 3, [20, 56, 92, 128, 164, 200]],
    ["AO", "E2", 4, 4, [55, 126, 197]],
    ["AO", "E2", 4, 9, [59, 134, 209]],
    ["AO", "E2", 4, 23, [33, 82, 131, 180]],
    ["AO", "E2", 4, 24, [21, 58, 95, 132, 169, 206]],
    ["AO", "E2", 4, 32, [15, 46, 77, 108, 139, 170, 201]],
    ["AO", "E1", 6, 24, [100, 216]],
    ["AE", "MI", 5, 78, [20, 56, 92, 128, 164, 200]],
    ["AE", "MI", 5, 65, [139]],
    ["AE", "MI", 5, 29, [49, 114, 179]],
    ["AE", "BW", 2, 163, [115]],
    ["AE", "BR", 3, 14, [139]],
  ]) {
    const r = laser(g, short, id, place);
    const asked = askings(g, r, 216);
    const where = `${g} ${short} P${id} #${place}`;
    assert.deepEqual(
      asked.map((s) => s.tick),
      ticks,
      where,
    );
    assert.deepEqual(
      asked[0],
      { effect: "MenuNavigation", tick: ticks[0], volume: 0, pitch: null },
      where,
    );
    const x = (tick) => resolveRecord(r, shipped[g].set, tick).x;
    for (const [k, tick] of ticks.entries()) {
      assert.ok(x(tick - 2) !== x(tick - 1) && x(tick - 1) === x(tick), `${where} at ${tick}`);
      assert.equal(x(tick) === r.x, k % 2 === 1, `${where}: the far end and then the near`);
    }
  }
});

test("sounds: a motion detector with no speed asks for nothing, nor does a detector's flare", () => {
  for (const place of [9, 17]) {
    const [still] = placed("AE", "BW", 14, place);
    assert.equal(still.anim, "MotionDetector_Laser");
    assert.equal(resolveSounds(still, shipped.AE.set, 1), null);
  }
  const [flare] = placed("AO", "E2", 4, 32);
  assert.equal(flare.anim, "MotionDetector_Flare");
  assert.equal(resolveSounds(flare, shipped.AO.set, 15), null);
});

test("sounds: the engine's player rolls a pitch between the ends its call gives, and changes none where both are zero", () => {
  // dice of 127, the byte that rolls the middle of 255
  const pitch = (...ends) => resolveSounds(bell(...ends), bells, 1).shots[0].pitch;
  assert.equal(pitch(0, 0), null);
  assert.equal(pitch(-127, 127), 0, "a pitch rolled as none is a pitch all the same");
  assert.equal(pitch(5, 5), 5, "ends that meet are the pitch");
  assert.equal(pitch(-3), -3, "as is one given alone");
  assert.equal(pitch(0, 7), 7);
  assert.equal(pitch(7, 0), 7, "the ends either way round");
  assert.equal(pitch(-100, 0), -74);
  // a roll takes a byte of the dice a tick, a pitch given takes none
  const cursor = (...ends) => brainAt(bell(...ends), bells, 9).state.seed;
  assert.deepEqual([cursor(0, 0), cursor(5, 5), cursor(-127, 127)], [0, 0, 9]);
});

// a brain that asks for the sound its record states, with a pitch of its own
BRAINS.chime = (st, now, rnd) => {
  sound(st, rnd, st.p.stated, st.p.own);
};

test("sounds: a stated sound is asked at its statement's volume and pitch, a volume's roll taken ahead of the player's", () => {
  const dice = [3, 200, ...new Array(254).fill(127)];
  const said = (stated, own) =>
    resolveSounds(creature(null, "chime", { stated, own }), { anims: {}, dice }, 1).shots[0];
  const chime = { effect: "Chime", volume: 40 };
  assert.deepEqual(said({ ...chime, pitch: 5 }), {
    effect: "Chime",
    tick: 1,
    volume: 40,
    pitch: 5,
  });
  assert.equal(said({ ...chime, pitch: 5 }, 9).pitch, 5, "a pitch stated stands over the brain's");
  assert.equal(said(chime, 9).pitch, 9, "which is taken where the statement leaves it out");
  assert.equal(said(chime).pitch, null, "and none where neither gives one");
  // a byte of 3 rolls 21 of 18 to 24, and one of 200 rolls 73 of -127 to 127
  const rolled = { effect: "Chime", tick: 1, volume: 21, pitch: 73 };
  assert.deepEqual(said({ ...chime, volume: [18, 24], pitch: [-127, 127] }), rolled);
  assert.deepEqual(said({ ...chime, volume: [18, 24] }, [-127, 127]), rolled, "the brain's ends");
});

test("peer: a copy of a brain stepped beside another knows the state that steps it as its host, and a brain stepped for itself knows none", () => {
  const seen = [];
  BRAINS.hosted = (st) => {
    seen.push([st.p.name, st.host?.p.name ?? null, st.tick]);
    if (st.p.beside) st.peer(st.p.beside, st.tick, true);
  };
  try {
    const inner = creature(null, "hosted", { name: "inner" });
    const outer = creature(null, "hosted", { name: "outer", beside: inner });
    const set = { anims: {}, dice: new Array(256).fill(0) };
    brainAt(outer, set, 2);
    assert.deepEqual(seen, [
      ["outer", null, 1],
      ["inner", "outer", 1],
      ["outer", null, 2],
      ["inner", "outer", 2],
    ]);
  } finally {
    delete BRAINS.hosted;
  }
});
