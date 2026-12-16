import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord } from "../../public/js/engine/motion.js";
import { PATROL_ANIMS, cries, tlv, trail, walker, world } from "./creatures.js";

test("patrol: an Exoddus scrab walks to its bound and turns, waiting the side's rolled delay", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const bounds = [
    tlv("ScrabLeftBound", 100, 76, 124, 100),
    tlv("ScrabRightBound", 700, 76, 724, 100),
  ];
  const w = world("AE", floor, bounds, { x: 400, y: 90 });
  const p = { chance: 0, leftMin: 20, leftMax: 40, rightMin: 20, rightMax: 40 };
  const r = walker("Scrab_Idle", "scrab", p, w, 400, 100);
  // forties never shriek (under 3) nor howl (under 30), and always walk at chance 0
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(40) };
  assert.equal(resolveRecord(r, set, 2).name, "Scrab_StandToWalk");
  assert.equal(resolveRecord(r, set, 10).name, "Scrab_Walk");
  let turnT = null;
  for (let t = 10; t < 2000 && turnT === null; t++)
    if (resolveRecord(r, set, t).name === "Scrab_Turn") turnT = t;
  // the bound is read a grid ahead and the walk ends at its next stop frame;
  // the tick and the place are a trace pinned from the port, not derived
  assert.equal(turnT, 133, "it turns at the right bound");
  const atTurn = resolveRecord(r, set, turnT);
  assert.ok(Math.abs(atTurn.x - 702.233417578125) < 1e-9, `turns beside the bound: ${atTurn.x}`);
  assert.equal(resolveRecord(r, set, turnT + 12).flip, true);
  assert.equal(resolveRecord(r, set, turnT + 12).name, "Scrab_Idle");
  assert.equal(resolveRecord(r, set, turnT + 30).name, "Scrab_Idle", "the 20-tick wait holds");
  assert.ok(resolveRecord(r, set, turnT + 60).x < atTurn.x, "then it walks back left");
  // chance 4 always runs
  const runner = walker("Scrab_Idle", "scrab", { ...p, chance: 4 }, w, 400, 100);
  assert.equal(resolveRecord(runner, set, 2).name, "Scrab_StandToRun");
  assert.equal(resolveRecord(runner, set, 8).name, "Scrab_Run");
});

test("patrol: a scrab whose walk meets a wall just before its bound still turns and walks back", () => {
  const floor = [
    [0, 100, 1000, 100, 0],
    [676, 40, 676, 100, 1],
  ];
  const bounds = [
    tlv("ScrabLeftBound", 100, 76, 124, 100),
    tlv("ScrabRightBound", 700, 76, 724, 100),
  ];
  const w = world("AE", floor, bounds, { x: 400, y: 90 });
  const p = { chance: 0, leftMin: 20, leftMax: 40, rightMin: 20, rightMax: 40 };
  const r = walker("Scrab_Idle", "scrab", p, w, 400, 100);
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(40) };
  let turnT = null;
  for (let t = 1; t < 3000 && turnT === null; t++)
    if (resolveRecord(r, set, t).name === "Scrab_Turn") turnT = t;
  // a trace pinned from the port, not derived
  assert.equal(turnT, 120, "the armed turn survives the wall's stand");
  const atTurn = resolveRecord(r, set, turnT).x;
  assert.ok(Math.abs(atTurn - 664.5510295166016) < 1e-9, `stood by the wall: ${atTurn}`);
  assert.ok(resolveRecord(r, set, turnT + 80).x < atTurn - 50, "and it walks back left afterwards");
});

test("patrol: an Oddysee scrab meets its bound at its own point and howls on a low roll", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const bounds = [
    tlv("ScrabLeftBound", 100, 76, 124, 100),
    tlv("ScrabRightBound", 600, 76, 624, 100),
  ];
  const w = world("AO", floor, bounds, { x: 400, y: 90 });
  const p = { chance: 0, leftMin: 20, leftMax: 20, rightMin: 20, rightMax: 20 };
  const r = walker("Scrab_Idle", "scrab", p, w, 400, 100);
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  const names = trail(r, set, 1, 1500).map((s) => s.split(":")[1].split("@")[0]);
  assert.ok(
    names.includes("Turn") && names.includes("HowlBegin") && names.includes("HowlEnd"),
    [...new Set(names)].join(),
  );
  assert.ok(!names.includes("Shriek"), "Oddysee's patrol never shrieks");
  const xs = trail(r, set, 1, 1500).map((s) => +s.split("@")[1].slice(0, -1));
  assert.ok(
    Math.max(...xs) <= 625 && Math.min(...xs) >= 99,
    `stays between its bounds: ${Math.min(...xs)}..${Math.max(...xs)}`,
  );
});

test("patrol: an Oddysee scrab rolls for the three mixed types alone, and probes the wall through its last strides", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const bounds = [
    tlv("ScrabLeftBound", 100, 76, 124, 100),
    tlv("ScrabRightBound", 600, 76, 624, 100),
  ];
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(40) };
  const w = world("AO", floor, bounds, { x: 400, y: 90 });
  const p = { chance: 0, leftMin: 20, leftMax: 20, rightMin: 20, rightMax: 20 };
  // a type the engine never rolls for walks whatever the dice say
  const five = walker("Scrab_Idle", "scrab", { ...p, chance: 5 }, w, 400, 100);
  assert.equal(resolveRecord(five, set, 2).name, "Scrab_StandToWalk");
  // type 4 runs rolled or not, so the type-5 line is the one that tells the branch
  const four = walker("Scrab_Idle", "scrab", { ...p, chance: 4 }, w, 400, 100);
  assert.equal(resolveRecord(four, set, 2).name, "Scrab_StandToRun");
  // a wall at the bound: the walk-to-stand strides probe it and stand short, where
  // without the probe the scrab would turn at 602.23; a trace pinned from the port
  const walled = world("AO", [...floor, [600, 60, 600, 100, 1]], bounds, { x: 400, y: 90 });
  const r = walker("Scrab_Idle", "scrab", p, walled, 400, 100);
  assert.equal(resolveRecord(r, set, 87).name, "Scrab_WalkToStand");
  const turn = resolveRecord(r, set, 91);
  assert.equal(turn.name, "Scrab_Turn");
  assert.equal(turn.x.toFixed(2), "599.37");
});

// a scrab four grids short of its right bound, or as far as one is given, with a wall where one is
const crier = (game, { chance = 0, half = false, wall = 0, right = half ? 450 : 500 } = {}) => {
  const lines = [[0, 100, 1000, 100, half ? 4 : 0]];
  if (wall) lines.push([wall, 40, wall, 100, half ? 5 : 1]);
  const bounds = [
    tlv("ScrabLeftBound", 100, 76, 124, 100),
    tlv("ScrabRightBound", right, 76, right + 24, 100),
  ];
  const p = { chance, leftMin: 20, leftMax: 20, rightMin: 20, rightMax: 20 };
  const w = world(game, lines, bounds, { x: 400, y: 90 }, half);
  return walker("Scrab_Idle", "scrab", p, w, 400, 100);
};
const filled = (v) => ({ anims: PATROL_ANIMS, dice: new Array(256).fill(v) });
// askings at the same numbers, by their ticks
const each = (ticks, said) => ticks.map((T) => `${T}:${said}`).join(" ");

test("patrol: an Oddysee scrab sounds a step on four frames of its walk and three of its turn, each at one roll of its volume for both sides and then the player's roll of its pitch, which lands as far under the row's low end as above it, and its howl on both updates that find the howl on frame 2, each at a pitch rolled anew", () => {
  // dice that differ, the first of them under thirty, which draws the howl
  const dice = Array.from({ length: 256 }, (_, at) => (at * 37 + 11) & 255);
  assert.equal(
    cries(crier("AO"), { anims: PATROL_ANIMS, dice }, 83),
    "8:6:40/40@-426 13:6:41/41@-571 18:6:42/42@-460 23:6:40/40@-93 30:6:41/41@-1006 " +
      "35:6:50/50@-127 40:6:40/40@-784 51:6:49/49@-161 55:6:50/50@-818 57:6:40/40@-195 " +
      "82:8:110/110@-1169 83:8:110/110@-2122",
  );
});

test("patrol: an Exoddus scrab steps on frames 3, 7, 13 and 18 of its walk where Oddysee's steps on 3, 8, 13 and 18, and either on four frames of its run and three of its turn", () => {
  const step = "6:47/47@-471";
  // the walk's frames from tick 5 and the turn's from 46, Oddysee's bound a grid nearer its point
  assert.equal(
    cries(crier("AE"), filled(40), 57),
    each([8, 12, 18, 23, 30, 34, 40, 51, 55, 57], step),
  );
  assert.equal(
    cries(crier("AO"), filled(40), 57),
    each([8, 13, 18, 23, 30, 35, 40, 51, 55, 57], step),
  );
  for (const game of ["AO", "AE"])
    assert.equal(
      cries(crier(game, { chance: 4, right: 600 }), filled(40), 19),
      each([5, 10, 12, 17, 19], step),
      game,
    );
});

test("patrol: an Oddysee scrab steps on the update a wall stops its stride on, its call coming ahead of its probe, and an Exoddus one, whose probe comes first, does not", () => {
  const step = "6:47/47@-471";
  const stands = (r, at) => resolveRecord(r, filled(40), at).name === "Scrab_Idle";
  // each wall stops the walk at tick 18, on frame 13, or the run at tick 10, on frame 5
  const walked = crier("AO", { wall: 439 });
  assert.equal(cries(walked, filled(40), 19), each([8, 13, 18], step));
  assert.ok(!stands(walked, 17) && stands(walked, 18));
  const ran = crier("AO", { chance: 4, wall: 456 });
  assert.equal(cries(ran, filled(40), 11), each([5, 10], step));
  assert.ok(!stands(ran, 9) && stands(ran, 10));
  const later = crier("AE", { wall: 451 });
  assert.equal(cries(later, filled(40), 18), each([8, 12], step));
  assert.ok(!stands(later, 17) && stands(later, 18));
  // at half scale an Exoddus run's stride is too short for its bound probe to reach two grids
  const run = crier("AE", { chance: 4, half: true, wall: 433 });
  assert.equal(cries(run, filled(40), 10), "5:6:23/23@-471h");
  assert.ok(!stands(run, 9) && stands(run, 10));
});

test("patrol: an Exoddus scrab sounds its howl and its shriek once each, on the update of the two its frame stands that finds the frame count odd", () => {
  // sevens howl at the bound, the howl's frame 2 standing ticks 83 and 84
  assert.equal(
    cries(crier("AE"), filled(7), 84),
    `${each([8, 12, 18, 23, 30, 34, 40, 51, 55, 57], "6:47/47@-248")} 83:8:110/110@-1203`,
  );
  // twos shriek on the way, the shriek's frame 4 standing ticks 22 and 23
  assert.equal(cries(crier("AE"), filled(2), 30), "8:6:42/42@-509 23:0:55/55@null");
});

test("patrol: a scrab at half scale sounds half its step's roll, cut whole, and its howl and its shriek at the sides its routine halves them to, each asking saying so", () => {
  assert.equal(
    cries(crier("AE", { half: true }), filled(7), 84),
    `${each([8, 12, 18, 23, 30, 34, 40, 51, 55, 57], "6:23/23@-248h")} 83:8:55/55@-1203h`,
  );
  assert.equal(
    cries(crier("AE", { half: true }), filled(2), 30),
    "8:6:21/21@-509h 23:0:27/27@nullh",
  );
  assert.equal(
    cries(crier("AO", { half: true }), filled(7), 83),
    `${each([8, 13, 18, 23, 30, 35, 40, 51, 55, 57], "6:23/23@-248h")} ${each([82, 83], "8:55/55@-1203h")}`,
  );
});
