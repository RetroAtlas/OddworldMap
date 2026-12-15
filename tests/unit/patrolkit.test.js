import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveRecord, resolveSounds } from "../../public/js/engine/motion.js";
import { pick, randomRange, sound, voiced } from "../../public/js/engine/patrolkit.js";
import { PATROL_ANIMS, ROAMER_ANIMS, anim, tlv, walker, world } from "./creatures.js";

// the engine's roll as the model has it, each by its ends and the dice from the cursor on, a file
// tools/voice_trace.py writes
const { rolls: ROLLS } = JSON.parse(
  readFileSync(new URL("../fixtures/roll-runs.json", import.meta.url), "utf8"),
);

test("roll: a span past a byte takes two bytes, read as one signed number whose remainder keeps its sign", () => {
  for (const { low, high, dice: taken, rolled, moved } of ROLLS) {
    const st = { seed: 0, dice: [...taken, ...new Array(256 - taken.length).fill(0)] };
    const got = randomRange(st, () => st.dice[st.seed++ & 255], low, high);
    assert.deepEqual([got, st.seed], [rolled, moved], `${low}..${high} on ${taken}`);
  }
});

test("roll: a brain's sounds roll the dice at a cursor of their own, which moves no roll of the brain's", () => {
  const st = { seed: 7, voice: 254, dice: Array.from({ length: 256 }, (_, at) => (at * 37) & 255) };
  const rnd = voiced(st);
  assert.deepEqual([rnd(), rnd(), rnd()], [st.dice[254], st.dice[255], st.dice[0]]);
  assert.deepEqual([st.seed, st.voice], [7, 257]);
  assert.equal(randomRange(st, voiced(st), -127, 127), -127 + (st.dice[1] % 255));
  assert.equal(st.seed, 7);
});

test("sound: a call stated for an object at half scale leaves its asking saying so, and another's says nothing of it", () => {
  const st = { tick: 3, sounds: [] };
  const stated = { effect: "Chisel", volume: 0, pitch: 0 };
  sound(st, null, stated);
  sound(st, null, { ...stated, half: true });
  assert.deepEqual(st.sounds, [
    { effect: "Chisel", tick: 3, volume: 0, pitch: null },
    { effect: "Chisel", tick: 3, volume: 0, pitch: null, half: true },
  ]);
});

test("sound: a call stated at two sides leaves its asking the sides and no volume, and one whose sides are stated as a roll the one side its brain gives, for both", () => {
  const st = { tick: 5, sounds: [] };
  sound(st, null, { effect: "sligmove/2", left: 60, right: 55, pitch: 0 });
  sound(st, null, { effect: "sligmove/2", left: 0, right: 30, pitch: 0, half: true });
  const side = () => 47;
  sound(
    st,
    null,
    { effect: "scrab/6", left: [40, 50], right: [40, 50], pitch: 0 },
    undefined,
    side,
  );
  assert.deepEqual(st.sounds, [
    { effect: "sligmove/2", tick: 5, pitch: null, sides: [60, 55] },
    { effect: "sligmove/2", tick: 5, pitch: null, half: true, sides: [0, 30] },
    { effect: "scrab/6", tick: 5, pitch: null, sides: [47, 47] },
  ]);
});

test("sound: an effect stated as a roll among rows is rolled first, then a volume stated as a roll or the side its brain is asked for, then the player's pitch", () => {
  const st = { tick: 2, seed: 0, sounds: [], dice: [4, 30, 100, 5, 9, 0] };
  const rnd = () => st.dice[st.seed++];
  const rows = { roll: ["fleech/14", "fleech/15", "fleech/16"] };
  const sided = { effect: rows, left: [60, 80], right: [60, 80], pitch: [-127, 127] };
  sound(st, rnd, sided, undefined, () => 60 + (rnd() % 21));
  sound(st, rnd, { effect: { roll: ["Bat1", "Bat2"] }, volume: [20, 26], pitch: 0 });
  assert.deepEqual(st.sounds, [
    { effect: "fleech/15", tick: 2, pitch: -27, sides: [69, 69] },
    { effect: "Bat2", tick: 2, volume: 22, pitch: null },
  ]);
  assert.equal(st.seed, 5);
});

test("sound: of the statements a byte picks among, the volume is rolled first, then a byte names the pitch and the next the statement, a place of none asking for nothing, and the place is answered", () => {
  const st = { tick: 4, seed: 0, sounds: [], dice: [5, 6, 7, 9, 3, 5, 0, 1, 9, 2, 4] };
  const rnd = () => st.dice[st.seed++];
  const line = (effect, volume) => ({
    effect,
    picked: true,
    volume,
    pitch: { of: [200, 328, 456] },
  });
  const rolled = [line("GlukkonKillHim1", [110, 127]), line("GlukkonKillHim2", [110, 127]), null];
  assert.deepEqual(
    [pick(st, rnd, rolled), pick(st, rnd, rolled), pick(st, rnd, rolled)],
    [1, 2, 0],
  );
  // a volume that is no roll takes no byte
  assert.equal(pick(st, rnd, [line("Empty#105", 90), line("Empty#106", 90)]), 0);
  assert.deepEqual(st.sounds, [
    { effect: "GlukkonKillHim2", tick: 4, volume: 115, pitch: 200 },
    { effect: "GlukkonKillHim1", tick: 4, volume: 110, pitch: 328 },
    { effect: "Empty#105", tick: 4, volume: 90, pitch: 456 },
  ]);
  assert.equal(st.seed, 11);
});

test("sound: a pitch stated as the field of its record that holds it is the one its brain gives, the statement's default where it gives none, and one of none, or of the word a player takes for none, changes no voice", () => {
  const st = { tick: 6, sounds: [] };
  const stated = { effect: "voice/28", volume: 90, pitch: { field: "voice_pitch", else: 222 } };
  for (const own of [666, -600, undefined, 0, 0x7fff, 0x7ffe, -0x8000])
    sound(st, null, stated, own);
  assert.deepEqual(
    st.sounds.map((asked) => [asked.volume, asked.pitch]),
    [
      [90, 666],
      [90, -600],
      [90, 222],
      [90, null],
      [90, null],
      [90, 0x7ffe],
      [90, -0x8000],
    ],
  );
});

const trail = (r, set, from, to, step = 1) => {
  const out = [];
  for (let t = from; t <= to; t += step) {
    const s = resolveRecord(r, set, t);
    out.push(`${t}:${s.name.replace(/^[A-Za-z]+_/, "")}@${Math.round(s.x)}${s.flip ? "<" : ">"}`);
  }
  return out;
};

test("patrol: a slig walks to its zone's edge, waits the rolled pause, turns and walks back", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const w = world("AE", floor, [], { x: 300, y: 90 });
  const p = {
    pauseTime: 10,
    leftMin: 30,
    leftMax: 60,
    rightMin: 30,
    rightMax: 60,
    zone: { x: 200, w: 500 },
  };
  const r = walker("Slig_Idle", "slig", p, w, 300, 100);
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  // the pause_time wait, then the walk starts: three transition frames, then the loop
  assert.equal(resolveRecord(r, set, 9).name, "Slig_Idle");
  assert.equal(resolveRecord(r, set, 9).x, 300);
  assert.equal(resolveRecord(r, set, 10).name, "Slig_StandToWalk");
  assert.ok(resolveRecord(r, set, 20).x > 300, "it has moved right");
  assert.equal(resolveRecord(r, set, 20).name, "Slig_Walking");
  // a ninth of a grid a tick: 25/9 a tick once walking
  const dx = resolveRecord(r, set, 40).x - resolveRecord(r, set, 39).x;
  assert.ok(Math.abs(dx - 25 / 9) < 1e-9, `stride ${dx}`);
  // the zone's edge is read two grids ahead, but a walk ends only at its eleventh
  // frame, so it stops about at the edge; it idles the 30-tick pause, turns and heads left
  let stopT = null,
    turnT = null,
    backT = null;
  for (let t = 20; t < 600; t++) {
    const s = resolveRecord(r, set, t);
    if (stopT === null && s.name === "Slig_Idle") stopT = t;
    if (stopT !== null && turnT === null && s.name === "Slig_TurnAroundStanding") turnT = t;
    if (turnT !== null && s.name === "Slig_Walking" && s.flip) {
      backT = t;
      break;
    }
  }
  // the pause is armed when the edge is read, while the walk still has up to
  // twenty ticks to run, so the standing part of it is shorter than the field;
  // the ticks are a trace pinned from the port, not derived from the fields
  assert.deepEqual([stopT, turnT, backT], [82, 96, 109]);
  const atStop = resolveRecord(r, set, stopT);
  assert.ok(Math.abs(atStop.x - 500) < 1e-9, `stops at the edge: ${atStop.x}`);
  assert.equal(resolveRecord(r, set, turnT).flip, false);
  assert.equal(
    resolveRecord(r, set, turnT + 9).flip,
    true,
    "the facing flips at the turn's last frame",
  );
  assert.ok(resolveRecord(r, set, backT + 30).x < atStop.x, "it walks back left");
  // and keeps patrolling: it is somewhere inside the zone much later, still moving
  const late = trail(r, set, 3000, 3600, 100);
  assert.ok(new Set(late.map((s) => s.split("@")[1])).size > 1, late.join(" "));
});

test("patrol: a slig at its bound pauses in place, turns, and walks the open way", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const w = world("AO", floor, [], { x: 300, y: 90 });
  // Oddysee's unset zone reads 12809..6405: facing left it is always at the bound
  const p = {
    pauseTime: 0,
    leftMin: 20,
    leftMax: 20,
    rightMin: 20,
    rightMax: 20,
    zone: { x: 12809, w: 6405 },
  };
  const r = walker("Slig_Idle", "slig", p, w, 300, 100, true);
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  const steps = trail(r, set, 1, 400);
  const names = steps.map((s) => s.split(":")[1].split("@")[0]);
  const turn = names.indexOf("TurnAroundStanding"),
    walk = names.indexOf("Walking");
  assert.ok(turn > 0 && walk > turn, `turns before it walks: ${turn} ${walk}`);
  assert.ok(
    names.slice(0, turn).every((n) => n === "Idle"),
    "stands until the turn",
  );
  assert.ok(
    resolveRecord(r, set, 400).x > 300 && !resolveRecord(r, set, 400).flip,
    "then walks right",
  );
});

test("patrol: an Oddysee slig walks under a wall an Exoddus one stops at, its probe ten units lower", () => {
  const lines = [
    [0, 100, 1000, 100, 0],
    [400, 50, 400, 64, 1],
  ];
  const p = {
    pauseTime: 0,
    leftMin: 20,
    leftMax: 20,
    rightMin: 20,
    rightMax: 20,
    zone: { x: 200, w: 500 },
  };
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  const reach = (game, x = 300) => {
    const w = world(game, lines, [], { x, y: 90 });
    const r = walker("Slig_Idle", "slig", p, w, x, 100);
    return Math.max(...trail(r, set, 1, 300).map((s) => +s.split("@")[1].slice(0, -1)));
  };
  assert.ok(reach("AE") < 400, `Exoddus probes 45 up and meets the wall: ${reach("AE")}`);
  assert.ok(reach("AO") >= 490, `Oddysee probes 35 up and walks under it: ${reach("AO")}`);
  // a grid short of the wall the stand-to-walk probe is the one that answers
  assert.equal(reach("AE", 375), 375, "Exoddus never sets off");
  assert.ok(reach("AO", 375) > 450, `Oddysee walks to its zone's edge: ${reach("AO", 375)}`);
});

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

// what a record asks its class's routine for through so many ticks, a scrab's but where another's is
// named: each asking's tick, its word, its two sides and its pitch, with an h where it is made for
// one at half scale
const cries = (r, set, to, routine = "scrab") => {
  const out = [];
  for (let T = 1; T <= to; T++)
    for (const s of resolveSounds(r, set, T)?.shots ?? []) {
      if (s.tick !== T) continue;
      const [of, word] = s.effect.split("/");
      assert.equal(of, routine);
      out.push(`${T}:${word}:${s.sides.join("/")}@${s.pitch}${s.half ? "h" : ""}`);
    }
  return out.join(" ");
};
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

test("patrol: a slam door the switches hold shut turns a scrab, a Glukkon and a fleech as a wall would", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const bounds = [
    tlv("ScrabLeftBound", 100, 76, 124, 100),
    tlv("ScrabRightBound", 700, 76, 724, 100),
  ];
  const door = (x, start_shut, switch_id) =>
    tlv("SlamDoor", x, 76, x + 24, 100, { start_shut, switch_id });
  const anims = { ...PATROL_ANIMS, ...ROAMER_ANIMS };
  const steps = (door, animName, brain, p, x, dice) => {
    const w = world("AE", floor, [...bounds, door], { x, y: 90 });
    return trail(walker(animName, brain, p, w, x, 100), { anims, dice }, 1, 1500);
  };
  const forties = new Array(256).fill(40);
  const scrab = { chance: 0, leftMin: 20, leftMax: 40, rightMin: 20, rightMax: 40 };
  const far = (d) => spanOf(steps(d, "Scrab_Idle", "scrab", scrab, 400, forties))[1];
  assert.ok(
    far(door(580, 1, 7)) < 580,
    "the scrab turns short of a door shut until its switch is thrown",
  );
  assert.ok(far(door(580, 0, 7)) > 650, "and walks through one open until then");
  assert.ok(far(door(580, 0, 1)) < 580, "a door the always-on switch shuts turns it too");
  assert.ok(far(door(580, 1, 1)) > 650, "and one that switch opens is walked through");
  const gluk = { type: "Normal", checkWalls: true };
  const gfar = (d) => spanOf(steps(d, "Glukkon_Normal_Idle", "glukkon", gluk, 400, forties))[1];
  assert.ok(gfar(door(580, 1, 7)) < 580, "the Glukkon turns at it");
  assert.ok(gfar(door(580, 0, 7)) > 650);
  // a fleech probes the door only as a crawl starts, a grid ahead: with these dice
  // every crawl would head right into it, so it stands all the while
  const fleech = { goesToSleep: false, increaser: 4, range: 300 };
  const table = Array.from({ length: 256 }, (_, i) => (i * 200 + 13) & 255);
  const shut = steps(door(520, 1, 7), "Fleech_Idle", "fleech", fleech, 500, table);
  assert.deepEqual([...kinds(shut)], ["Idle"], "it never sets off into the door");
  assert.deepEqual(spanOf(shut), [500, 500]);
  const open = steps(door(520, 0, 7), "Fleech_Idle", "fleech", fleech, 500, table);
  assert.ok(spanOf(open)[1] > 600, "an open door is crawled through");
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

test("patrol: an Oddysee slig whose bounds sit on two screens crosses the gap between them and comes back", () => {
  // two screens' floors each run some way into the gap, with nothing between
  const floors = [
    [452, 215, 770, 215, 0],
    [1129, 215, 1816, 215, 0],
  ];
  const bounds = [
    tlv("SligBoundLeft", 478, 195, 502, 219),
    tlv("SligBoundRight", 1428, 192, 1452, 216),
  ];
  const w = world("AO", floors, bounds, { x: 503, y: 194 });
  const p = {
    pauseTime: 10,
    leftMin: 30,
    leftMax: 60,
    rightMin: 30,
    rightMax: 60,
    zone: { x: 478, w: 1428 },
  };
  const r = walker("Slig_Idle", "slig", p, w, 503, 215);
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  const steps = trail(r, set, 1, 2000);
  const xs = steps.map((s) => +s.split("@")[1].slice(0, -1));
  // the step that lands in the gap is the one carried across, so no tick stands deep in it
  assert.ok(
    !xs.some((x) => x > 660 && x < 1250),
    `never stands in the gap: ${xs.filter((x) => x > 660 && x < 1250)[0]}`,
  );
  assert.ok(Math.max(...xs) > 1300, `reaches the second screen: ${Math.max(...xs)}`);
  const back = xs.findIndex((x, i) => i > 0 && xs[i - 1] > 1250 && x < 660);
  assert.ok(back > 0, "and steps back across");
  assert.ok(Math.min(...xs.slice(back)) < 540, "to walk its first screen again");
  assert.ok(
    steps.every((s) => !s.includes("@NaN")),
    "stays on its floor throughout",
  );
});

test("patrol: an Oddysee slig placed in the void walks it uncarried, between its own bounds", () => {
  // a floor from beside the first screen far into the void, the zone across the screen's edge
  const floor = [[127, 317, 894, 317, 4]];
  const w = world("AO", floor, [], { x: 661, y: 294 }, true);
  const p = {
    pauseTime: 10,
    leftMin: 30,
    leftMax: 60,
    rightMin: 30,
    rightMax: 60,
    zone: { x: 565, w: 673 },
  };
  const r = walker("Slig_Idle", "slig", p, w, 661, 317, true);
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  const xs = trail(r, set, 1, 1800).map((s) => +s.split("@")[1].slice(0, -1));
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
  assert.ok(lo >= 565 && hi <= 673, `paces between its bounds: ${lo}..${hi}`);
  // the screen counts to 636 with the skippers' margin
  const out = xs.findIndex((x, i) => i > 0 && xs[i - 1] <= 636 && x > 636);
  assert.ok(lo < 636 && out > 0, "walks onto its screen and back out into the void");
});

test("patrol: a moving bomb follows its track, pauses at a stopper and carries on", () => {
  const track = [[100, 200, 900, 200, 8]];
  const stopper = tlv("MovingBombStopper", 500, 190, 524, 214, { min_delay: 10, max_delay: 30 });
  const w = world("AO", track, [stopper], { x: 290, y: 190 });
  const p = { speed: 2048 / 256, startSpeed: 0, switchId: 1 };
  const r = walker("MovingBomb", "bomb", p, w, 300, 200);
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  assert.equal(resolveRecord(r, set, 1).x, 300, "the switch is read before the first move");
  assert.equal(resolveRecord(r, set, 2).x, 300.5, "half a unit of speed on its first moving tick");
  assert.ok(resolveRecord(r, set, 60).x > 450);
  // it brakes inside the stopper, waits ten ticks past braking, then pulls away
  let stopT = null;
  // braking passes through a tick of zero speed and half a step back before the wait
  for (let t = 1; t < 600; t++) {
    const a = resolveRecord(r, set, t).x,
      b = resolveRecord(r, set, t + 1).x,
      c = resolveRecord(r, set, t + 2).x;
    if (a === b && b === c) {
      stopT = t;
      break;
    }
  }
  // a trace pinned from the port, not derived
  assert.equal(stopT, 51, "it stops");
  const xStop = resolveRecord(r, set, stopT).x;
  assert.equal(xStop, 563.5, "past the stopper's edge by its braking distance");
  assert.equal(resolveRecord(r, set, stopT + 8).x, xStop, "the ten-tick wait holds");
  assert.ok(resolveRecord(r, set, stopT + 40).x > xStop, "it moves on");
  // the track's end leaves it standing
  assert.equal(resolveRecord(r, set, 2000).x, resolveRecord(r, set, 3000).x);
  // and a switch that is off at a fresh start never moves it
  const still = walker("MovingBomb", "bomb", { ...p, switchId: 41 }, w, 300, 200);
  assert.equal(resolveRecord(still, set, 500).x, 300);
});

const roamSet = (v) => ({ anims: ROAMER_ANIMS, dice: new Array(256).fill(v) });
const spanOf = (steps) => {
  const xs = steps.map((s) => +s.split("@")[1].slice(0, -1));
  return [Math.min(...xs), Math.max(...xs)];
};
const kinds = (steps) => new Set(steps.map((s) => s.split(":")[1].split("@")[0]));

test("roam: a slurg creeps half a unit a tick, pauses on its timer, and turns at a bound", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const bounds = [
    tlv("ScrabLeftBound", 300, 76, 324, 100),
    tlv("ScrabRightBound", 700, 76, 724, 100),
  ];
  const w = world("AE", floor, bounds, { x: 500, y: 90 });
  // a right-starting slurg moves toward -x first, unflipped, and turns flipped
  const r = walker("Slurg_Move", "slurg", { delay: 40, right: true }, w, 500, 100);
  const set = roamSet(0);
  assert.equal(resolveRecord(r, set, 1).x, 499, "one unit every other tick");
  assert.equal(resolveRecord(r, set, 2).x, 499);
  assert.equal(resolveRecord(r, set, 3).x, 498);
  const steps = trail(r, set, 1, 1500);
  const names = kinds(steps);
  assert.ok(names.has("Turn_Around"), "it pauses or turns");
  assert.deepEqual(
    spanOf(steps),
    [324, 700],
    "turns at the left bound and stays under the right one",
  );
  // the first pause comes when the 40-tick timer runs out, direction kept; the
  // span is a trace pinned from the port, not derived
  const pause = steps.findIndex((s) => s.includes("Turn_Around"));
  assert.equal(pause, 40, `first pause at ${pause}`);
  assert.equal(resolveRecord(r, set, pause + 1).flip, false, "a pause keeps the facing");
});

test("roam: a slurg whose timer runs out pauses for its turning art's whole length, whatever frame its crawl stood on, and one whose timer runs out again starts the art over", () => {
  const w = world("AE", [[0, 100, 1000, 100, 0]], [], { x: 500, y: 90 });
  const set = roamSet(0);
  // the crawl stands on its last frame as a timer of 11 or 12 runs out, and midway as one of 40 does
  for (const delay of [11, 12, 40]) {
    const r = walker("Slurg_Move", "slurg", { delay, right: true }, w, 500, 100);
    const names = trail(r, set, delay, delay + 12).map((s) => s.split(":")[1].split("@")[0]);
    assert.deepEqual(names, ["Move", ...new Array(11).fill("Turn_Around"), "Move"], `${delay}`);
  }
  // zero dice roll a timer of none again at every update
  const held = walker("Slurg_Move", "slurg", { delay: 0, right: true }, w, 500, 100);
  for (const tick of [1, 2, 13, 60])
    assert.deepEqual(
      [resolveRecord(held, set, tick).name, resolveRecord(held, set, tick).frame],
      ["Slurg_Turn_Around", 0],
      `${tick}`,
    );
});

test("roam: a slurg sounds its stop on the two updates that find its turning art on its first frame and on none that sets the art, at the row's own volume and a pitch rolled on the dice of its sounds, which over the row's span lands under its low end too", () => {
  const w = world("AE", [[0, 100, 1000, 100, 0]], [], { x: 500, y: 90 });
  const asked = (set, to, delay = 40) => {
    const r = walker("Slurg_Move", "slurg", { delay, right: true }, w, 500, 100);
    const out = [];
    for (let T = 1; T <= to; T++)
      for (const s of resolveSounds(r, set, T)?.shots ?? [])
        if (s.tick === T) out.push(`${T}:${s.effect}:${s.volume}:${s.pitch}`);
    return out.join(" ");
  };
  assert.equal(asked(roamSet(0), 60), "42:SlurgStop:0:2667 43:SlurgStop:0:2667");
  // a timer of 13 runs out as the crawl stands on its first frame
  assert.equal(asked(roamSet(0), 20, 13), "15:SlurgStop:0:2667 16:SlurgStop:0:2667");
  // two bytes of 200 read as one number of sixteen bits are under none
  assert.equal(asked(roamSet(200), 60), "42:SlurgStop:0:2274 43:SlurgStop:0:2274");
  // a byte to a place: the timer's rolls stand where they stood with no sound rolled between them
  const counted = { anims: ROAMER_ANIMS, dice: Array.from({ length: 256 }, (_, k) => k) };
  assert.equal(
    asked(counted, 150),
    "42:SlurgStop:0:2668 43:SlurgStop:0:2673 94:SlurgStop:0:2678 95:SlurgStop:0:2683 " +
      "147:SlurgStop:0:2688 148:SlurgStop:0:2693",
  );
});

test("roam: a greeter rolls three units a tick, turns at bounds, stops to speak and sweeps its laser", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const bounds = [
    tlv("ScrabLeftBound", 200, 76, 224, 100),
    tlv("ScrabRightBound", 800, 76, 824, 100),
  ];
  const w = world("AE", floor, bounds, { x: 500, y: 90 });
  // facing right (start_direction Right_1) it moves toward -x
  const part = (name) => ({ part: name, flip: false });
  const body = walker("Greeter_Moving", "greeter", part("body"), w, 500, 100, false);
  const laser = walker("MotionDetector_Laser", "greeter", part("laser"), w, 500, 100, false);
  const set = roamSet(0);
  assert.equal(resolveRecord(body, set, 1).x, 497);
  assert.equal(resolveRecord(body, set, 2).x, 494);
  const steps = trail(body, set, 1, 2000);
  const names = kinds(steps);
  assert.ok(names.has("Turn") && names.has("Speak"), [...names].join());
  // a trace pinned from the port, not derived
  assert.deepEqual(spanOf(steps), [236, 788], "turns four strides short of either bound");
  // the first speech comes at the 70-tick timer, standing still
  const speak = steps.findIndex((s) => s.includes("Speak"));
  assert.equal(speak, 70, `speaks at ${speak}`);
  assert.equal(resolveRecord(body, set, speak + 2).x, resolveRecord(body, set, speak + 5).x);
  // the laser rides along and sweeps two units a tick past the body
  const dl = resolveRecord(laser, set, 10).x - resolveRecord(laser, set, 9).x;
  assert.equal(dl, -3 + 2, "the body's stride plus the sweep's own");
  assert.equal(resolveRecord(laser, set, speak + 2), null, "hidden while it speaks");
});

test("roam: a greeter says the word its frame count's remainder by four names on the update its timer runs out on, at the two sides the Slig's speech routine plays it at and two thirds of them at half scale, its body alone asking", () => {
  const bounds = [
    tlv("ScrabLeftBound", 200, 76, 224, 100),
    tlv("ScrabRightBound", 800, 76, 824, 100),
  ];
  const greeter = (part, half = false) => {
    const w = world("AE", [[0, 100, 1000, 100, half ? 4 : 0]], bounds, { x: 500, y: 90 }, half);
    return walker("Greeter_Moving", "greeter", { part, flip: false }, w, 500, 100, false);
  };
  const said = (...of) => cries(...of, 580, "sligspeak");
  // zero dice: the timer runs out at frame counts of 1071, 1240, 1409 and 1578
  assert.equal(
    said(greeter("body"), roamSet(0)),
    "71:3:100/100@700 240:0:100/100@700 409:1:100/100@700 578:2:100/100@700",
  );
  assert.equal(
    said(greeter("body", true), roamSet(0)),
    "71:3:66/66@700h 240:0:66/66@700h 409:1:66/66@700h 578:2:66/66@700h",
  );
  for (const part of ["flare", "laser"]) assert.equal(said(greeter(part), roamSet(0)), "", part);
});

test("roam: a bat hangs its while, takes off along its line and returns to its perch at the chain's end", () => {
  const track = [[100, 50, 700, 50, 8]];
  const w = world("AO", track, [], { x1: 90, y1: 40, x2: 114, y2: 64 });
  const r = walker("Bat", "bat", { wait: 20, speed: 1280 / 256 }, w, 100, 55);
  const set = roamSet(0);
  assert.equal(resolveRecord(r, set, 21).name, "Bat");
  assert.equal(resolveRecord(r, set, 22).name, "Bat_Unknown", "takes off the tick after the wait");
  assert.ok(Math.abs(resolveRecord(r, set, 23).x - 101.8) < 1e-9, "accelerating 1.8 a tick");
  assert.equal(resolveRecord(r, set, 29).name, "Bat_Flying");
  const steps = trail(r, set, 1, 400);
  const back = steps.findIndex((s, i) => i > 30 && s.includes(":Bat@100"));
  assert.ok(back > 100, `returns to its perch after the line's end: ${back}`);
  assert.equal(resolveRecord(r, set, back + 5).name, "Bat");
});

test("roam: a bat calls on every update of its flight that finds it on a frame that is a multiple of three, its first among them, ahead of its move and so on the update that carries it off its line's end too, each call an effect rolled between two, then its volume, then the player's pitch", () => {
  const set = { anims: ROAMER_ANIMS, dice: Array.from({ length: 256 }, (_, k) => k) };
  // what a bat on a line to as far as is given calls through sixty ticks, and where it then is
  const flown = (end) => {
    const w = world("AO", [[100, 50, end, 50, 8]], [], { x1: 90, y1: 40, x2: 114, y2: 64 });
    const r = walker("Bat", "bat", { wait: 20, speed: 1280 / 256 }, w, 100, 55);
    const out = [];
    for (let T = 1; T <= 60; T++)
      for (const s of resolveSounds(r, set, T)?.shots ?? [])
        if (s.tick === T) out.push(`${T}:${s.effect}:${s.volume}@${s.pitch}`);
    return [out.join(" "), resolveRecord(r, set, 60).name];
  };
  const calls = "30:Bat1:21@-125 33:Bat2:24@-122 36:Bat1:20@-119 39:Bat2:23@-116";
  // its flight begins at tick 30: it leaves a line that ends at 195 on tick 42, the flight's frame
  // 12, and one that ends at 190 on tick 41, its frame 11
  assert.deepEqual(flown(195), [`${calls} 42:Bat1:26@-113`, "Bat"]);
  assert.deepEqual(flown(190), [calls, "Bat"]);
});

test("roam: a wall-checking Glukkon paces to its bound, pauses, turns, and has a word", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const bounds = [
    tlv("ScrabLeftBound", 100, 76, 124, 100),
    tlv("ScrabRightBound", 600, 76, 624, 100),
  ];
  const w = world("AE", floor, bounds, { x: 300, y: 90 });
  const r = walker(
    "Glukkon_Normal_Idle",
    "glukkon",
    { type: "Normal", checkWalls: true },
    w,
    300,
    100,
  );
  // forties never roll under five, so the walk is unbroken by speech
  const set = roamSet(40);
  assert.equal(resolveRecord(r, set, 2).name, "Glukkon_Normal_BeginWalk");
  assert.equal(resolveRecord(r, set, 5).name, "Glukkon_Normal_Walk");
  assert.ok(resolveRecord(r, set, 30).x > 300, "it strides right");
  const steps = trail(r, set, 1, 3000);
  const names = kinds(steps);
  const has = (set, end) => [...set].some((n) => n.endsWith(end));
  assert.ok(
    has(names, "Turn") && (has(names, "Speak1") || has(names, "LongLaugh")),
    [...names].join(),
  );
  const [lo, hi] = spanOf(steps);
  assert.ok(hi <= 630 && lo >= 95, `between its bounds: ${lo}..${hi}`);
  // the standing Glukkon never walks
  const stand = walker(
    "Glukkon_Normal_Idle",
    "glukkon",
    { type: "Normal", checkWalls: false },
    w,
    300,
    100,
  );
  const still = trail(stand, set, 1, 1000);
  assert.ok(!has(kinds(still), "Walk"));
  assert.equal(spanOf(still)[0], spanOf(still)[1]);
});

test("roam: a flying slig waits its delay, flies its track to the end, pauses and flies back", () => {
  const track = [[100, 300, 900, 300, 8]];
  const w = world("AE", track, [], { x1: 400, y1: 280, x2: 424, y2: 320 });
  const p = { left: false, delayed: false, delay: 0, pauseMin: 30, pauseMax: 60, maxSpeed: 6 };
  const r = walker("FlyingSlig_Idle", "flyslig", p, w, 100, 320, false);
  const set = roamSet(0);
  // facing right and travelling toward the line's start, it turns about first
  const steps = trail(r, set, 1, 1500);
  const names = kinds(steps);
  assert.ok(
    names.has("MoveHorizontal") && names.has("Idle") && names.has("IdleTurnAround"),
    [...names].join(),
  );
  assert.deepEqual(spanOf(steps), [100, 900], "flies the whole track");
  // the push is let off short of the end, so the flight reads as ended while it
  // coasts in, pushes once more for the last stretch, and rests the rolled delay;
  // the ticks and places are a trace pinned from the port, not derived
  const changes = [];
  for (let i = 1; i < steps.length; i++) {
    const [was, now] = [steps[i - 1], steps[i]].map((s) => s.split(":")[1].split("@")[0]);
    if (now !== was) changes.push(`${i + 1}:${now}@${steps[i].split("@")[1]}`);
  }
  assert.deepEqual(changes.slice(0, 10), [
    "31:IdleToHorizontal@100>",
    "35:MoveHorizontal@106>",
    "164:MoveHorizontalEnd@862>",
    "168:Idle@880>",
    "169:IdleToHorizontal@884>",
    "173:MoveHorizontalEnd@898>",
    "177:Idle@900>",
    "211:IdleTurnAround@900>",
    "221:MoveHorizontal@874<",
    "344:MoveHorizontalEnd@138<",
  ]);
  // it tops out at its max velocity
  let fastest = 0;
  for (let t = 2; t < 400; t++)
    fastest = Math.max(
      fastest,
      Math.abs(resolveRecord(r, set, t).x - resolveRecord(r, set, t - 1).x),
    );
  assert.ok(Math.abs(fastest - 6) < 1e-9, `top speed ${fastest}`);
  // and bobs about its hanging height
  const ys = new Set(
    trail(r, set, 1, 60).map((_, i) => Math.round(resolveRecord(r, set, i + 1).y * 1000)),
  );
  assert.ok(ys.size > 3, "the bob moves it");
});
