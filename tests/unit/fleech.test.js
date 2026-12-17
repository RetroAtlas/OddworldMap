import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord } from "../../public/js/engine/motion.js";
import { PATROL_ANIMS, anim, cries, tlv, trail, walker, world } from "./creatures.js";

test("patrol: a sleepy fleech's anger counts down from its field, and it dozes off once it is spent", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const w = world("AE", floor, [], { x: 500, y: 90 });
  const anims = { ...PATROL_ANIMS, Fleech_Sleeping: anim(9, 4, true) };
  const set = { anims, dice: new Array(256).fill(7) };
  // anger starts at 2 + (increaser - 2) / 2 and drops one every 32 ticks; at 1 the fleech sleeps
  const dozes = (increaser) => {
    const r = walker(
      "Fleech_Idle",
      "fleech",
      { goesToSleep: true, increaser, range: 0 },
      w,
      500,
      100,
    );
    for (let t = 1; t < 600; t++) if (resolveRecord(r, set, t).name === "Fleech_Sleeping") return t;
    return null;
  };
  assert.equal(dozes(4), 56);
  assert.equal(dozes(8), 120);
});

test("patrol: a fleech facing left asks for a stopper at its own x, one facing right a grid ahead", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const stopper = (x1, x2, dir) =>
    tlv("EnemyStopper", x1, 76, x2, 100, { stop_direction: dir, switch_id: 1 });
  const table = Array.from({ length: 256 }, (_, i) => (i * 200 + 13) & 255);
  const span = (s, flip) => {
    const w = world("AE", floor, [s], { x: 500, y: 90 });
    const r = walker(
      "Fleech_Idle",
      "fleech",
      { goesToSleep: false, increaser: 4, range: 300 },
      w,
      500,
      100,
      flip,
    );
    const xs = trail(r, { anims: PATROL_ANIMS, dice: table }, 1, 1500).map(
      (q) => +q.split("@")[1].slice(0, -1),
    );
    return [Math.min(...xs), Math.max(...xs)];
  };
  // facing left it crawls left: a stopper under it holds it, one a grid to its left is not asked about
  assert.equal(span(stopper(495, 505, 0), true)[0], 500);
  assert.ok(span(stopper(468, 482, 0), true)[0] < 450);
  // facing right it crawls right: one under it is not asked about, one a grid ahead holds it
  assert.ok(span(stopper(495, 505, 1), false)[1] > 550);
  assert.equal(span(stopper(518, 532, 1), false)[1], 500);
});

test("patrol: an awake fleech turns on the spot, cries, and crawls within its range", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const w = world("AE", floor, [], { x: 500, y: 90 });
  const p = { goesToSleep: false, increaser: 4, range: 75 };
  const r = walker("Fleech_Idle", "fleech", p, w, 500, 100);
  const table = Array.from({ length: 256 }, (_, i) => (i * 97 + 13) & 255);
  const set = { anims: PATROL_ANIMS, dice: table };
  const steps = trail(r, set, 1, 4000);
  const names = new Set(steps.map((s) => s.split(":")[1].split("@")[0]));
  assert.ok(
    names.has("Crawl") && names.has("Knockback") && names.has("PatrolCry"),
    [...names].join(),
  );
  const xs = steps.map((s) => +s.split("@")[1].slice(0, -1));
  // a crawl stops at its loop's last frame, so it overruns its target by a few strides
  assert.ok(
    Math.min(...xs) >= 500 - 75 - 30 && Math.max(...xs) <= 500 + 75 + 30,
    `${Math.min(...xs)}..${Math.max(...xs)}`,
  );
  assert.ok(new Set(xs).size > 10, "it does wander");
});

// a fleech on a floor to as far as is given, with a wall where one is
const crawler = ({ range = 0, half = false, floor = 1000, wall = 0 } = {}) => {
  const lines = [[0, 100, floor, 100, half ? 4 : 0]];
  if (wall) lines.push([wall, 40, wall, 100, half ? 5 : 1]);
  const p = { goesToSleep: false, increaser: 4, range };
  return walker(
    "Fleech_Idle",
    "fleech",
    p,
    world("AE", lines, [], { x: 500, y: 90 }, half),
    500,
    100,
  );
};
// sevens, which start no turn and no cry, but for the dice given by their places
const sevens = (at = {}) => ({
  anims: PATROL_ANIMS,
  dice: Object.assign(new Array(256).fill(7), at),
});
// a crawl set off at tick 3 for a far target, whose loops find frame 4 at ticks 8, 15 and 22
const FAR = { 0: 2, 1: 45, 2: 200, 3: 9, 4: 250, 5: 40 };

test("patrol: a fleech sounds a crawl on the update that finds its crawl on frame 4, once a loop, its row rolled among three, then one roll about the row's volume for both sides, then the player's pitch, and at half scale two thirds of the volume, cut whole, each asking saying so", () => {
  assert.equal(
    cries(crawler({ range: 300 }), sevens(FAR), 22, "fleech"),
    "8:16:63/63@73 15:14:79/79@-87 22:15:67/67@-120",
  );
  assert.equal(
    cries(crawler({ range: 300, half: true }), sevens(FAR), 22, "fleech"),
    "8:16:42/42@73h 15:14:52/52@-87h 22:15:44/44@-120h",
  );
});

test("patrol: a fleech sounds no crawl on an update that stops it, at a wall its probe meets ahead of the stride or at its floor's end under the stride", () => {
  const stands = (r, at) => resolveRecord(r, sevens(FAR), at).name === "Fleech_Idle";
  // the stride of frame 4 carries it from 516.88 to 519.46
  const on = crawler({ range: 300, floor: 520 });
  assert.equal(cries(on, sevens(FAR), 8, "fleech"), "8:16:63/63@73");
  assert.ok(!stands(on, 8) && stands(on, 9));
  for (const stopped of [{ floor: 518 }, { wall: 540 }]) {
    const r = crawler({ range: 300, ...stopped });
    assert.equal(cries(r, sevens(FAR), 22, "fleech"), "", JSON.stringify(stopped));
    assert.ok(!stands(r, 7) && stands(r, 8), JSON.stringify(stopped));
  }
});

test("patrol: a fleech cries on every update that finds its cry on frame 0, the two its first frame stands and, ahead of them, the update that starts it where the idle it replaces stood on its own first frame, each at a pitch rolled anew, a cry started on the idle's last frame is cut at once and never sounds, and one at half scale cries at two thirds of the row's volume", () => {
  // the cry's roll of tick T reads the dice at 2T - 2, and the idle stands on frame T - 2 of its nine
  const started = (T, half) =>
    cries(crawler({ half }), sevens({ 0: 10, 1: 20, 2: 30, [2 * T - 2]: 64 }), T + 8, "fleech");
  assert.equal(started(5), "6:0:30/30@-117 7:0:30/30@-107");
  assert.equal(started(11), "11:0:30/30@-117 12:0:30/30@-107 13:0:30/30@-97");
  assert.equal(started(10), "");
  assert.equal(started(5, true), "6:0:20/20@-117h 7:0:20/20@-107h");
});
