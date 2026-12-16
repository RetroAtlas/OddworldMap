import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveRecord, resolveSounds } from "../../public/js/engine/motion.js";
import { filedBy, firstWords } from "../../public/js/rules/spritekit.js";
import { PATROL_ANIMS, cries, tlv, trail, walker, world } from "./creatures.js";

// a scrab four grids short of its right bound, or as it is given: its bounds or the objects in their
// place, a wall and its span, where it is placed and which way it faces, and how far its floor runs
const crier = (
  game,
  {
    chance = 0,
    half = false,
    wall = 0,
    span = [40, 100],
    left = 100,
    right = half ? 450 : 500,
    spawn = 400,
    flip = false,
    end = 1000,
    objects,
  } = {},
) => {
  const lines = [[0, 100, end, 100, half ? 4 : 0]];
  if (wall) lines.push([wall, span[0], wall, span[1], half ? 5 : 1]);
  const bounds = objects ?? [
    tlv("ScrabLeftBound", left, 76, left + 24, 100),
    tlv("ScrabRightBound", right, 76, right + 24, 100),
  ];
  const p = { chance, leftMin: 20, leftMax: 20, rightMin: 20, rightMax: 20 };
  const w = world(game, lines, bounds, { x: spawn, y: 90 }, half);
  return walker("Scrab_Idle", "scrab", p, w, spawn, 100, flip);
};
const filled = (v) => ({ anims: PATROL_ANIMS, dice: new Array(256).fill(v) });
// askings at the same numbers, by their ticks
const each = (ticks, said) => ticks.map((T) => `${T}:${said}`).join(" ");
// a walker's changes of motion and facing through so many ticks, each by its tick and where it
// stands to six places; forties never shriek nor howl
const walk = (r, to, set = filled(40)) => {
  const out = [];
  let was = null;
  for (let t = 1; t <= to; t++) {
    const s = resolveRecord(r, set, t);
    const now = `${s.name}${s.flip}`;
    const x = Math.round(s.x * 1e6) / 1e6;
    if (now !== was)
      out.push(`${t}:${s.name.replace(/^[A-Za-z]+_/, "")}@${x}${s.flip ? "<" : ">"}`);
    was = now;
  }
  return out.join(" ");
};
const at = (r, t) => Math.round(resolveRecord(r, filled(40), t).x * 1e6) / 1e6;

test("patrol: a scrab stands on its game's grid on its first update and at each stop, and follows the camera on frames 7 and 18 of its walk, on frames 3 and 10 of its run and as its run ends, waiting its side's delay at a bound", () => {
  assert.equal(
    walk(crier("AE", { right: 700 }), 220),
    "1:StandToWalk@412> 4:Walk@418.69632> 130:WalkToStand@705.86525> 133:Turn@712> " +
      "145:Idle@712< 167:StandToWalk@712< 170:Walk@705.30368<",
  );
  assert.equal(
    walk(crier("AE", { chance: 4, right: 700 }), 120),
    "1:StandToRun@412> 4:Run@420.873505> 36:RunToStand@662> 46:Turn@687> 58:Idle@687< " +
      "80:StandToRun@687< 83:Run@678.126495<",
  );
  assert.equal(
    walk(crier("AO", { right: 600 }), 200),
    "1:StandToWalk@390> 4:Walk@396.69632> 86:WalkToStand@583.86525> 89:Turn@590> " +
      "101:Idle@590< 121:StandToWalk@590< 124:Walk@583.30368<",
  );
  assert.equal(
    walk(crier("AO", { chance: 4, right: 600 }), 120),
    "1:StandToRun@390> 4:Run@398.873505> 29:RunToStand@590> 39:Turn@615> 51:Idle@615< " +
      "71:StandToRun@615< 74:Run@606.126495<",
  );
  // between two of a run's snaps
  assert.equal(at(crier("AE", { chance: 4, right: 700 }), 12), 498.657043);
  assert.equal(at(crier("AO", { chance: 4, right: 600 }), 12), 476.657043);
});

test("patrol: an Exoddus scrab turns at once from a wall a grid and a half ahead, ends its walk for one as near on frames 5 and 15, and is knocked back off one half a grid ahead of its walk or its run, or within the last stride of its run's end, six updates at half a run's first stride to a stand on its grid", () => {
  const far = { spawn: 412, right: 900 };
  assert.equal(
    walk(crier("AE", { ...far, wall: 445 }), 40),
    "1:Turn@412> 13:Idle@412< 35:StandToWalk@412< 38:Walk@405.30368<",
  );
  for (const wall of [452, 466])
    assert.equal(
      walk(crier("AE", { ...far, wall }), 40),
      "1:StandToWalk@412> 4:Walk@418.69632> 10:WalkToStand@430.226532> 13:Turn@437> 25:Idle@437<",
      `a wall at ${wall}`,
    );
  assert.equal(
    walk(crier("AE", { ...far, wall: 468 }), 70),
    "1:StandToWalk@412> 4:Walk@418.69632> 20:Knockback@462> 26:Idle@437> 27:Turn@437> " +
      "39:Idle@437< 61:StandToWalk@437< 64:Walk@430.30368<",
  );
  assert.equal(at(crier("AE", { ...far, wall: 468 }), 24), 447.714294);
  assert.equal(
    walk(crier("AE", { ...far, chance: 4, wall: 451 }), 60),
    "1:StandToRun@412> 4:Run@420.873505> 7:Knockback@437> 13:Idle@412> 14:Turn@412> " +
      "26:Idle@412< 48:StandToRun@412< 51:Run@403.126495<",
  );
  assert.equal(
    walk(crier("AE", { ...far, chance: 4, wall: 487 }), 60),
    "1:StandToRun@412> 4:Run@420.873505> 8:RunToStand@462> 18:Knockback@487> 24:Idle@462> " +
      "25:Turn@462> 37:Idle@462< 59:StandToRun@462<",
  );
});

test("patrol: an Oddysee scrab stands at a wall that its stride and half as much again would reach in its walk, or its stride in its run or as its walk ends", () => {
  const far = { spawn: 390, right: 900 };
  assert.equal(
    walk(crier("AO", { ...far, wall: 421 }), 40),
    "1:StandToWalk@390> 4:Walk@396.69632> 14:Idle@415>",
  );
  assert.equal(
    walk(crier("AO", { ...far, chance: 4, wall: 446 }), 40),
    "1:StandToRun@390> 4:Run@398.873505> 9:Idle@440>",
  );
  assert.equal(
    walk(crier("AO", { spawn: 390, right: 600, wall: 587 }), 110),
    "1:StandToWalk@390> 4:Walk@396.69632> 86:WalkToStand@583.86525> 88:Idle@590> " +
      "89:Turn@590> 101:Idle@590<",
  );
});

test("patrol: a scrab probes for a wall thirty units above its feet in Oddysee and forty-five in Exoddus", () => {
  const low = [60, 100],
    high = [40, 60];
  const ao = { spawn: 390, right: 900, wall: 421 };
  assert.equal(
    walk(crier("AO", { ...ao, span: low }), 40),
    "1:StandToWalk@390> 4:Walk@396.69632> 14:Idle@415>",
  );
  assert.equal(
    walk(crier("AO", { ...ao, span: high }), 40),
    "1:StandToWalk@390> 4:Walk@396.69632>",
  );
  const ae = { spawn: 412, right: 900, wall: 445 };
  assert.equal(
    walk(crier("AE", { ...ae, span: high }), 40),
    "1:Turn@412> 13:Idle@412< 35:StandToWalk@412< 38:Walk@405.30368<",
  );
  assert.equal(walk(crier("AE", { ...ae, span: low }), 40), "1:StandToWalk@412> 4:Walk@418.69632>");
});

test("patrol: a scrab that walks off its floor's end stands idle short of it, unsnapped, where the game would have it fall, and asks for nothing more", () => {
  const r = crier("AO", { spawn: 390, right: 900, end: 500 });
  assert.equal(walk(r, 80), "1:StandToWalk@390> 4:Walk@396.69632> 52:Idle@499.592697>");
  assert.equal(at(r, 80), 499.592697);
  assert.equal(cries(r, filled(40), 80), each([8, 13, 18, 23, 30, 35, 40, 45, 52], "6:47/47@-471"));
});

test("patrol: an Oddysee scrab whose howl ends on a wall in the way of its walk holds the howl's last frame", () => {
  const objects = [
    tlv("ScrabLeftBound", 100, 76, 124, 100),
    tlv("ScrabRightBound", 380, 76, 404, 100),
  ];
  // sevens howl at the bound it is placed on, a wall eighteen units behind it
  assert.equal(
    walk(crier("AO", { spawn: 390, wall: 372, objects }), 160, filled(7)),
    "1:Turn@390> 13:Idle@390< 33:HowlBegin@390< 63:HowlEnd@390<",
  );
});

test("patrol: an Oddysee scrab whose bounds sit on two screens is carried over the gap on a frame its walk follows the camera, a column further from outside the cell of the camera that builds it, where nothing snaps it", () => {
  const r = crier("AO", { spawn: 590, left: 500, right: 1400, end: 2000 });
  assert.equal(
    walk(r, 420),
    "1:StandToWalk@590> 4:Walk@596.69632> 76:WalkToStand@1380.456009> 79:Turn@1387.650009> " +
      "91:Idle@1387.650009< 111:StandToWalk@1387.650009< 114:Walk@1380.95369< " +
      "218:WalkToStand@546.13475< 221:Turn@540< 233:Idle@540> 253:StandToWalk@540> " +
      "256:Walk@546.69632> 350:WalkToStand@1380.456009> 353:Turn@1387.650009> " +
      "365:Idle@1387.650009< 385:StandToWalk@1387.650009< 388:Walk@1380.95369<",
  );
  const at = (t) => Math.round(resolveRecord(r, filled(40), t).x * 1e6) / 1e6;
  assert.deepEqual([22, 23, 165, 166].map(at), [639.229416, 1264, 1265.458588, 665]);
});

test("patrol: a scrab at half scale strides half its table's stride, cut down, Oddysee's signed before the cut and Exoddus's after", () => {
  const left = { half: true, flip: true, right: 700 };
  assert.equal(
    walk(crier("AE", { ...left, spawn: 407 }), 40),
    "1:StandToWalk@407< 4:Walk@403.651855<",
  );
  assert.equal(
    walk(crier("AO", { ...left, spawn: 401 }), 40),
    "1:StandToWalk@401< 4:Walk@397.651825<",
  );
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

test("patrol: an Oddysee scrab rolls for the three mixed types alone", () => {
  const p = { chance: 0, leftMin: 20, leftMax: 20, rightMin: 20, rightMax: 20 };
  const w = crier("AO", { right: 600 }).cycle.world;
  // a type the engine never rolls for walks whatever the dice say
  const five = walker("Scrab_Idle", "scrab", { ...p, chance: 5 }, w, 400, 100);
  assert.equal(resolveRecord(five, filled(40), 2).name, "Scrab_StandToWalk");
  // type 4 runs rolled or not, so the type-5 line is the one that tells the branch
  const four = walker("Scrab_Idle", "scrab", { ...p, chance: 4 }, w, 400, 100);
  assert.equal(resolveRecord(four, filled(40), 2).name, "Scrab_StandToRun");
});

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
  const named = (r, at) => resolveRecord(r, filled(40), at).name.slice(6);
  // the wall stops the walk at tick 18, on frame 13, and the run at tick 10, on frame 5
  const walked = crier("AO", { right: 900, wall: 428 });
  assert.equal(cries(walked, filled(40), 19), each([8, 13, 18], step));
  assert.deepEqual([named(walked, 17), named(walked, 18)], ["Walk", "Idle"]);
  const ran = crier("AO", { chance: 4, right: 900, wall: 452 });
  assert.equal(cries(ran, filled(40), 11), each([5, 10], step));
  assert.deepEqual([named(ran, 9), named(ran, 10)], ["Run", "Idle"]);
  // an Exoddus run at half scale is knocked back at tick 12, on frame 7
  const run = crier("AE", { chance: 4, half: true, right: 900, wall: 438 });
  assert.equal(cries(run, filled(40), 12), each([5, 10], "6:23/23@-471h"));
  assert.deepEqual([named(run, 11), named(run, 12)], ["Run", "Knockback"]);
});

test("patrol: an Exoddus scrab knocked back sounds the movement routine's thud on the update that finds its knockback on its first frame, at the one volume it is handed and a pitch rolled between its two ends, and its own hit on its third, at the row's two sides and a pitch rolled over the row's range, and at half scale two thirds of the thud and half the hit, each asking saying so", () => {
  // dice that differ: a thud takes two of them and a hit one, after a step's three
  const set = {
    anims: PATROL_ANIMS,
    dice: Array.from({ length: 256 }, (_, n) => (n * 37 + 11) & 255),
  };
  const knocks = (r, to) => {
    const out = [];
    for (let T = 1; T <= to; T++)
      for (const s of resolveSounds(r, set, T).shots)
        if (s.tick === T && s.effect !== "scrab/6")
          out.push(
            `${T}:${s.effect}:${s.sides?.join("/") ?? s.volume}@${s.pitch}${s.half ? "h" : ""}`,
          );
    return out.join(" ");
  };
  // a walk knocked back at tick 20, and a run in the background at tick 12
  assert.equal(
    knocks(crier("AE", { spawn: 412, right: 900, wall: 468 }), 30),
    "21:move/2:80@254 23:scrab/4:60/60@35",
  );
  assert.equal(
    knocks(crier("AE", { chance: 4, half: true, right: 900, wall: 438 }), 20),
    "13:move/2:53@-273h 15:scrab/4:30/30@-76h",
  );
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

test("patrol: an Exoddus scrab a motion carries into an enemy stopper is put back across by its update, by the first two words of the first object its point's camera lists at its point: a stopper set against its way whose switch reads on, as one knocked back into one behind it is held short of it, and another object's words where that one stands first in the list; Oddysee's makes no such test", () => {
  const far = tlv("ScrabRightBound", 900, 76, 924, 100);
  const xs = (r, ticks) => ticks.map((t) => at(r, t));
  // knocked back from 462 at tick 20 toward 437, a stopper from 430 to 450 behind it
  const behind = (dir, id) =>
    tlv("EnemyStopper", 430, 76, 450, 100, { stop_direction: dir, switch_id: id });
  const knocked = (...objects) =>
    xs(crier("AE", { spawn: 412, wall: 468, objects: [far, ...objects] }), [23, 24, 25, 26, 27]);
  const free = [451.285721, 447.714294, 444.142868, 437, 437];
  assert.deepEqual(knocked(), free);
  assert.deepEqual(
    knocked(behind(0, 1)),
    [451.285721, 451.285721, 451.285721, 451.285721, 462],
    "held short of a stopper set against the left, and stood on its grid from there",
  );
  assert.deepEqual(knocked(behind(0, 5)), free, "its switch off");
  // a walk to the right into two objects from 440 to 460, a stopper set against the left alone,
  // which its patrol passes, and another whose two words are a way and a switch
  const stop = tlv("EnemyStopper", 440, 76, 460, 100, { stop_direction: 0, switch_id: 7 });
  const other = (a, b, name = "LiftMover") =>
    tlv(name, 440, 76, 460, 100, { lift_mover_switch_id: a, target_lift_point_id: b });
  const walked = (game, ...objects) =>
    xs(crier(game, { spawn: 412, objects: [far, ...objects] }), [13, 19, 31, 40]);
  const through = [440.307327, 453.179428, 474.754471, 500.537567];
  // put back each time a stride would bring its whole units to 440, and stood on its grid at 437
  // on the frames its walk follows the camera
  const held = [437, 439.629669, 439.753708, 439.629669];
  assert.deepEqual(walked("AE", stop), through);
  assert.deepEqual(walked("AE", other(1, 1), stop), held, "the right and the always-on id");
  assert.deepEqual(walked("AE", other(2, 1), stop), held, "either way");
  assert.deepEqual(walked("AE", stop, other(1, 1)), through, "the stopper first");
  assert.deepEqual(walked("AE", other(0, 1), stop), through, "the left, on a walk to the right");
  assert.deepEqual(walked("AE", other(1, 5), stop), through, "a switch that reads off");
  assert.deepEqual(walked("AE", other(1, 1)), through, "no stopper at its point");
  const bare = tlv("ScrabLeftBound", 440, 76, 460, 100);
  assert.deepEqual(walked("AE", bare, stop), through, "a first object of no words");
  // a claw's scale is four bytes, so its second word is no field of its own
  const claw = tlv("SecurityClaw", 440, 76, 460, 100, { scale: 1, disabled_resources: 1 });
  assert.deepEqual(walked("AE", claw, stop), through, "a first field of four bytes");
  // an object the camera of the screen before lists, whose rect reaches the point
  const before = tlv("LiftMover", 300, 76, 445, 100, other(1, 1).fields);
  const listed = (...objects) => {
    const r = crier("AE", { spawn: 412, objects: [far, ...objects] });
    const path = { w: 4, tlvs: r.cycle.world.tlvs };
    r.cycle.world.filed = filedBy({ path, geo: { worldW: 375, worldH: 260 }, game: "AE" });
    return xs(r, [13, 19, 31, 40]);
  };
  assert.deepEqual(listed(before, stop), through, "another camera's object");
  assert.deepEqual(listed(other(1, 1), stop), held, "its own camera's");
  assert.notDeepEqual(walked("AO", other(1, 1), stop), walked("AE", other(1, 1), stop));
  assert.deepEqual(walked("AO", other(1, 1), stop), walked("AO", stop));
});

test("patrol: the objects at a point are those the camera of its cell lists, in the list's order, and an object's first two words are its first two fields, the word after a first field of four bytes or an only field none, the types of a first field so wide held to the committed field types", () => {
  const geo = { worldW: 375, worldH: 260 };
  const a = tlv("LiftMover", 300, 76, 445, 100);
  const b = tlv("EnemyStopper", 440, 76, 460, 100);
  const c = tlv("Slig", 380, 300, 400, 320);
  const d = tlv("Edge", 400, 76, 420, 100);
  const e = tlv("Hoist", 10, 300, 30, 320);
  const filed = filedBy({ path: { w: 2, tlvs: [a, b, c, d, e] }, geo, game: "AE" });
  assert.deepEqual(
    [filed(440, 90), filed(374, 90), filed(390, 310), filed(0, 310)],
    [[b, d], [a], [c], [e]],
  );
  assert.deepEqual([filed(-1, 310), filed(750, 90), filed(390, 600)], [[], [], []], "off the path");
  const words = (name, fields) => firstWords("AE", { name, fields });
  assert.deepEqual(words("LiftMover", { a: 3, b: 4, c: 5 }), [3, 4]);
  assert.deepEqual(words("SecurityClaw", { scale: 1, disabled_resources: 1 }), [1, 0]);
  assert.deepEqual(words("SoftLanding", { switch_id: 7 }), [7, 0]);
  assert.deepEqual(
    [words("ScrabLeftBound"), words("ScrabLeftBound", {})],
    [
      [0, 0],
      [0, 0],
    ],
  );
  const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url)));
  const types = pub("field_types_ae.json");
  const first = new Map();
  for (const lvl of pub("map_data_ae.json").levels)
    for (const path of lvl.paths)
      for (const t of path.tlvs)
        if (t.fields && !first.has(t.name)) first.set(t.name, Object.keys(t.fields)[0]);
  const wide = [...first].filter(([name, key]) => types[name]?.[key]?.endsWith("_int"));
  assert.deepEqual(wide.map(([name]) => name).sort(), ["SecurityClaw", "TrainDoor"]);
  for (const [name, key] of first)
    assert.equal(
      words(name, { [key]: 5, next: 6 })[1],
      wide.some(([w]) => w === name) ? 0 : 6,
      name,
    );
});
