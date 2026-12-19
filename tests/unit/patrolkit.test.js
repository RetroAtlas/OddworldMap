import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord, resolveSounds } from "../../public/js/engine/motion.js";
import { PATROL_ANIMS, ROAMER_ANIMS, anim, cries, tlv, trail, walker, world } from "./creatures.js";

// a walker's changes of motion and facing, each by its tick and where it stands, and what it asks
const turns = (r, set, to) => {
  const out = [];
  let was = null;
  for (let t = 1; t <= to; t++) {
    const s = resolveRecord(r, set, t);
    const now = `${s.name}${s.flip}`;
    const x = Math.round(s.x * 100) / 100;
    if (now !== was)
      out.push(`${t}:${s.name.replace(/^[A-Za-z]+_/, "")}@${x}${s.flip ? "<" : ">"}`);
    was = now;
  }
  return out.join(" ");
};
const asks = (r, set, to) => {
  const out = [];
  for (let t = 1; t <= to; t++)
    for (const shot of resolveSounds(r, set, t).shots)
      if (shot.tick === t) out.push(`${t}:${shot.effect.split("/")[1]}`);
  return out.join(" ");
};
const PAUSES = { leftMin: 30, leftMax: 60, rightMin: 30, rightMax: 60 };

test("patrol: a slig walks to its zone's edge, waits the rolled pause, turns and walks back", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const w = world("AE", floor, [], { x: 312, y: 90 });
  const p = { pauseTime: 10, ...PAUSES, zone: { x: 200, w: 500 } };
  const r = walker("Slig_Idle", "slig", p, w, 312, 100);
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  // the pause_time wait, then the walk starts: three transition frames, then the loop
  assert.equal(resolveRecord(r, set, 9).name, "Slig_Idle");
  assert.equal(resolveRecord(r, set, 9).x, 312);
  assert.equal(resolveRecord(r, set, 10).name, "Slig_StandToWalk");
  // a ninth of a grid a tick: 25/9 a tick once walking
  const dx = resolveRecord(r, set, 40).x - resolveRecord(r, set, 39).x;
  assert.ok(Math.abs(dx - 25 / 9) < 1e-9, `stride ${dx}`);
  // the zone's edge is read two grids ahead and a walk ends at its eleventh frame, so it stands
  // on the grid short of the edge; the pause is armed as the edge is read, so the standing part
  // of it is shorter than the field. The ticks are the console's, by a model of its routines
  assert.equal(
    turns(r, set, 222),
    "1:Idle@312> 10:StandToWalk@312> 13:Walking@320.33> 61:WalkToStand@453.67> 64:Idle@462> " +
      "91:TurnAroundStanding@462> 100:Idle@462< 101:StandToWalk@462< 104:Walking@453.67< " +
      "188:WalkToStand@220.33< 191:Idle@212< 209:TurnAroundStanding@212< 218:Idle@212> " +
      "219:StandToWalk@212> 222:Walking@220.33>",
  );
  // a step on the walk's sixth and fifteenth frames, a turn on every update of the turn
  assert.equal(
    asks(r, set, 120),
    "19:2 28:2 37:2 46:2 55:2 92:1 93:1 94:1 95:1 96:1 97:1 98:1 99:1 100:1 110:2 119:2",
  );
  // and keeps patrolling: it is somewhere inside the zone much later, still moving
  const late = trail(r, set, 3000, 3600, 100);
  assert.ok(new Set(late.map((s) => s.split("@")[1])).size > 1, late.join(" "));
});

test("patrol: a slig stands again at the end of the walk that brings it to a stand, each stand a roll of the dice", () => {
  const w = world("AE", [[0, 100, 1000, 100, 0]], [], { x: 312, y: 90 });
  const p = { pauseTime: 10, ...PAUSES, zone: { x: 200, w: 500 } };
  const r = walker("Slig_Idle", "slig", p, w, 312, 100);
  const dice = Array.from({ length: 256 }, (_, k) => (k * 7 + 3) & 255);
  // the second pause's roll reads the byte the stands before it leave it
  assert.equal(
    turns(r, { anims: PATROL_ANIMS, dice }, 264),
    "1:Idle@312> 10:StandToWalk@312> 13:Walking@320.33> 61:WalkToStand@453.67> 64:Idle@462> " +
      "108:TurnAroundStanding@462> 117:Idle@462< 118:StandToWalk@462< 121:Walking@453.67< " +
      "205:WalkToStand@220.33< 208:Idle@212< 251:TurnAroundStanding@212< 260:Idle@212> " +
      "261:StandToWalk@212> 264:Walking@220.33>",
  );
});

test("patrol: a walking slig follows the camera once on each visit of its step's frames, however many updates the frame stands, and steps on every one of them", () => {
  const w = world("AE", [[0, 100, 1000, 100, 0]], [], { x: 312, y: 90 });
  const p = { pauseTime: 10, ...PAUSES, zone: { x: 200, w: 500 } };
  const r = walker("Slig_Idle", "slig", p, w, 312, 100);
  const held = { ...PATROL_ANIMS, Slig_Walking: anim(18, 2, true) };
  const set = { anims: held, dice: new Array(256).fill(0) };
  // a snap on the frame's second update would take back the stride between the two
  assert.equal(
    turns(r, set, 198),
    "1:Idle@312> 10:StandToWalk@312> 13:Walking@320.33> 72:WalkToStand@495.33> 75:Idle@512> " +
      "87:TurnAroundStanding@512> 96:Idle@512< 97:StandToWalk@512< 100:Walking@503.67< " +
      "195:WalkToStand@228.67< 198:Idle@212<",
  );
  assert.equal(asks(r, set, 61), "24:2 25:2 42:2 43:2 60:2 61:2");
});

test("patrol: a slig at its bound pauses in place, turns, and walks the open way", () => {
  const floor = [[0, 100, 1000, 100, 0]];
  const w = world("AO", floor, [], { x: 315, y: 90 });
  // placed facing left within two grids of its left bound
  const p = {
    pauseTime: 0,
    leftMin: 20,
    leftMax: 20,
    rightMin: 20,
    rightMax: 20,
    zone: { x: 280, w: 700 },
  };
  const r = walker("Slig_Idle", "slig", p, w, 315, 100, true);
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
    resolveRecord(r, set, 100).x > 315 && !resolveRecord(r, set, 100).flip,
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
  const reach = (game, x) => {
    const w = world(game, lines, [], { x, y: 90 });
    const r = walker("Slig_Idle", "slig", p, w, x, 100);
    return Math.max(...trail(r, set, 1, 300).map((s) => +s.split("@")[1].slice(0, -1)));
  };
  // Exoddus probes 45 up and meets the wall two and a half grids ahead on its walk's twelfth
  // frame; Oddysee probes 35 up and walks under it to its zone's edge
  assert.equal(reach("AE", 312), 362);
  assert.equal(reach("AO", 315), 465);
  // a grid short of the wall the stand-to-walk probe is the one that answers
  assert.equal(reach("AE", 387), 387, "Exoddus never sets off");
  assert.equal(reach("AO", 390), 490);
});

test("patrol: a slig that comes on a wall in its stride stands at once, snapped back to its grid, in either game", () => {
  const p = {
    pauseTime: 0,
    leftMin: 20,
    leftMax: 20,
    rightMin: 20,
    rightMax: 20,
    zone: { x: 100, w: 900 },
  };
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  const walked = (game, x, wall, top) => {
    const lines = [
      [0, 100, 1000, 100, 0],
      [wall, top, wall, 70, 1],
    ];
    return turns(
      walker("Slig_Idle", "slig", p, world(game, lines, [], { x, y: 90 }), x, 100),
      set,
      47,
    );
  };
  // a wall past the grid the walk's start probes: the walk's own probe, two strides ahead,
  // meets it eleven strides on, where it stands on its seventh frame
  assert.equal(
    walked("AO", 315, 350, 50),
    "1:StandToWalk@315> 4:Walking@323.33> 13:Idle@340> 34:TurnAroundStanding@340> 43:Idle@340< " +
      "44:StandToWalk@340< 47:Walking@331.67<",
  );
  assert.equal(
    walked("AE", 312, 347, 40),
    "1:StandToWalk@312> 4:Walking@320.33> 13:Idle@337> 34:TurnAroundStanding@337> 43:Idle@337< " +
      "44:StandToWalk@337< 47:Walking@328.67<",
  );
});

test("patrol: an Exoddus slig that would walk into a wall a grid ahead reloads once its stand's timer is past, sounding the reload on the two updates its second frame stands and its gun's cock on the two its fifth does, at two thirds of the sides at half scale, and an Oddysee one reloads in silence", () => {
  const p = {
    pauseTime: 0,
    leftMin: 20,
    leftMax: 20,
    rightMin: 20,
    rightMax: 20,
    zone: { x: 200, w: 500 },
  };
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  const stood = (game, x, floor, wall, half) =>
    walker("Slig_Idle", "slig", p, world(game, [floor, wall], [], { x, y: 90 }, half), x, 100);
  const front = stood("AE", 387, [0, 100, 1000, 100, 0], [400, 50, 400, 64, 1]);
  assert.equal(
    turns(front, set, 155),
    "1:ReloadGun@387> 18:Idle@387> 138:ReloadGun@387> 155:Idle@387>",
  );
  assert.equal(
    cries(front, set, 150, "sligmove"),
    "4:6:60/60@null 5:6:60/60@null 10:7:60/60@null 11:7:60/60@null " +
      "141:6:60/60@null 142:6:60/60@null 147:7:60/60@null 148:7:60/60@null",
  );
  const behind = stood("AE", 266, [0, 100, 1000, 100, 4], [275, 60, 275, 90, 5], true);
  assert.equal(
    cries(behind, set, 20, "sligmove"),
    "4:6:40/40@nullh 5:6:40/40@nullh 10:7:40/40@nullh 11:7:40/40@nullh",
  );
  const oddysee = stood("AO", 390, [0, 100, 1000, 100, 0], [400, 50, 400, 70, 1]);
  assert.equal(turns(oddysee, set, 20), "1:ReloadGun@390> 18:Idle@390>");
  assert.equal(cries(oddysee, set, 150, "sligmove"), "");
});

test("patrol: a slam door the switches hold shut turns a scrab, a Glukkon and a fleech by its marker alone, where no wall of their plane stands with it", () => {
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
  // asked to turn a grid short of the door, the scrab ends its walk under the marker
  assert.equal(far(door(580, 1, 7)), 587, "a door shut until its switch is thrown turns the scrab");
  assert.equal(far(door(580, 0, 7)), 712, "and it walks through one open until then");
  assert.equal(far(door(580, 0, 1)), 587, "a door the always-on switch shuts turns it too");
  assert.equal(far(door(580, 1, 1)), 712, "and one that switch opens is walked through");
  const gluk = { type: "Normal", checkWalls: true };
  const gfar = (d) => spanOf(steps(d, "Glukkon_Normal_Idle", "glukkon", gluk, 400, forties))[1];
  assert.ok(gfar(door(580, 1, 7)) < 580, "the Glukkon turns at it");
  assert.ok(gfar(door(580, 0, 7)) > 650);
  // a fleech probes the door only as a crawl starts, over the grid ahead: with these dice
  // every crawl would head right into it, so it stands all the while
  const fleech = { goesToSleep: false, increaser: 4, range: 300 };
  const table = Array.from({ length: 256 }, (_, i) => (i * 200 + 13) & 255);
  const shut = steps(door(520, 1, 7), "Fleech_Idle", "fleech", fleech, 512, table);
  assert.deepEqual([...kinds(shut)], ["Idle"], "it never sets off into the door");
  assert.deepEqual(spanOf(shut), [512, 512]);
  const open = steps(door(520, 0, 7), "Fleech_Idle", "fleech", fleech, 512, table);
  assert.ok(spanOf(open)[1] > 600, "an open door is crawled through");
});

test("patrol: an Oddysee slig whose bounds sit on two screens is carried over the gap on a frame its walk follows the camera, a column further from outside the cell of the camera that builds it", () => {
  // two screens' floors each run some way into the gap, with nothing between, the second lower
  const floors = (type) => [
    [452, 215, 770, 215, type],
    [1129, 250, 1816, 250, type],
  ];
  const p = { pauseTime: 10, ...PAUSES, zone: { x: 478, w: 1428 } };
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  const crossings = (half, cam, x, flip) => {
    const w = world("AO", floors(half ? 4 : 0), [], { x, y: cam ? 230 : 194 }, half, cam);
    const r = walker("Slig_Idle", "slig", p, w, x, cam ? 250 : 215, flip);
    const out = [];
    let was = resolveRecord(r, set, 1);
    for (let t = 2; t <= 500 && out.length < 2; t++) {
      const now = resolveRecord(r, set, t);
      if (Math.abs(now.x - was.x) > 60)
        out.push(`${t}:${Math.round(was.x * 100) / 100}/${was.y} to ${now.x}/${now.y}`);
      was = now;
    }
    return out.join(" ");
  };
  // built by the first screen: over on its walk's sixth frame to a grid short of the second
  // screen's second column, and back from there, outside its camera's cell, a column further
  assert.equal(
    crossings(false, 0, 515, false),
    "55:637.22/215 to 1264/250 201:1266.78/250 to 665/215",
  );
  // built by the second: back a grid past the first screen's last column, then a column short
  assert.equal(
    crossings(false, 1024, 1415, true),
    "64:1266.78/250 to 640/215 200:637.22/215 to 1239/250",
  );
  // at half scale the columns are thirteen apart
  assert.equal(
    crossings(true, 0, 518, false),
    "91:633.56/215 to 1269/250 324:1270.44/250 to 648/215",
  );
  assert.equal(
    crossings(true, 1024, 1412, true),
    "109:1270.44/250 to 635/215 340:633.56/215 to 1256/250",
  );
});

test("patrol: an Oddysee slig whose walk ends past its screen's side is carried as the walk ends, ahead of its stand", () => {
  const floors = [
    [452, 215, 770, 215, 0],
    [1129, 250, 1816, 250, 0],
  ];
  const p = { pauseTime: 10, ...PAUSES, zone: { x: 478, w: 660 } };
  const r = walker("Slig_Idle", "slig", p, world("AO", floors, [], { x: 540, y: 194 }), 540, 215);
  // the walk's last snap stands on the screen's last column, and its end a grid past it
  assert.equal(
    turns(r, { anims: PATROL_ANIMS, dice: new Array(256).fill(0) }, 149),
    "1:Idle@540> 10:StandToWalk@540> 13:Walking@548.33> 43:WalkToStand@631.67> 46:Idle@1264> " +
      "67:TurnAroundStanding@1264> 76:Idle@1264< 77:StandToWalk@1264< 80:Walking@1255.67< " +
      "146:WalkToStand@498.33< 149:Idle@490<",
  );
});

test("patrol: a slig that walks off its floor's end stands idle short of it, where the game would have it fall, and asks for nothing more", () => {
  const w = world("AE", [[0, 100, 400, 100, 0]], [], { x: 312, y: 90 });
  const p = { pauseTime: 10, ...PAUSES, zone: { x: 200, w: 900 } };
  const r = walker("Slig_Idle", "slig", p, w, 312, 100);
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  assert.equal(
    turns(r, set, 400),
    "1:Idle@312> 10:StandToWalk@312> 13:Walking@320.33> 42:Idle@398.11>",
  );
  assert.equal(asks(r, set, 400), "19:2 28:2 37:2");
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

// what a bomb asks through an update, each asking as its tick and volume, and the ticks it stops on
const hummed = (r, set, to) => {
  const said = [],
    stops = [];
  for (let T = 1; T <= to; T++) {
    const got = resolveSounds(r, set, T);
    for (const s of got.shots.filter((shot) => shot.tick === T)) {
      const { volume, half } = s;
      const made = { effect: "SecurityOrb", tick: T, volume, pitch: null, kept: "hum" };
      assert.deepEqual(s, { ...made, ...(half && { half }) });
      said.push(`${T}:${volume}${half ? " behind" : ""}`);
    }
    for (const s of got.stops.filter((made) => made.tick === T)) {
      assert.equal(s.name, "hum");
      stops.push(T);
    }
  }
  return [said.join(" "), stops.join(" ")];
};

test("patrol: the bomb that hums for its camera's keys its hum anew on each update that finds its animation on its first frame or its eighth, none on its first update, stopping what it kept ahead of each, at 80 and at 55 on an update that finds it in its wait at a stopper, Exoddus's at half scale by its statement there, and a bomb that hums for none asks nothing", () => {
  const track = [[100, 200, 900, 200, 8]];
  const stopper = tlv("MovingBombStopper", 470, 190, 494, 214, { min_delay: 15, max_delay: 30 });
  const w = world("AO", track, [stopper], { x: 290, y: 190 });
  const p = { speed: 2048 / 256, startSpeed: 0, switchId: 1, hums: true };
  const set = { anims: PATROL_ANIMS, dice: new Array(256).fill(0) };
  // its update 47 brings it to its wait and its update 62 ends it
  const ticks = "2 3 16 17 32 33 46 47 62 63 76 77";
  assert.deepEqual(hummed(walker("MovingBomb", "bomb", p, w, 300, 200), set, 80), [
    "2:80 3:80 16:80 17:80 32:80 33:80 46:80 47:80 62:55 63:80 76:80 77:80",
    ticks,
  ]);
  // Exoddus's, one that waits on its switch
  const ae = world("AE", track, [], { x: 290, y: 190 });
  const waits = walker("MovingBomb", "bomb", { ...p, switchId: 41 }, ae, 300, 200);
  assert.deepEqual(hummed(waits, set, 40), [
    "2:80 3:80 16:80 17:80 32:80 33:80",
    "2 3 16 17 32 33",
  ]);
  // at half scale, where Exoddus's call is handed the bomb's scale and Oddysee's none
  const back = (game) =>
    walker(
      "MovingBomb",
      "bomb",
      { ...p, switchId: 41 },
      world(game, track, [], w.spawn, true),
      300,
      200,
    );
  assert.equal(hummed(back("AE"), set, 20)[0], "2:80 behind 3:80 behind 16:80 behind 17:80 behind");
  assert.equal(hummed(back("AO"), set, 20)[0], "2:80 3:80 16:80 17:80");
  const mute = walker("MovingBomb", "bomb", { ...p, hums: false }, w, 300, 200);
  assert.deepEqual(hummed(mute, set, 80), ["", ""]);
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
  // through a word both stay lit, and the laser sweeps on by the body standing
  const flare = walker("MotionDetector_Flare", "greeter", part("flare"), w, 500, 100, false);
  assert.equal(resolveRecord(flare, set, speak + 2).name, "MotionDetector_Flare");
  assert.equal(resolveRecord(laser, set, speak + 2).name, "MotionDetector_Laser");
  assert.equal(resolveRecord(laser, set, speak + 3).x - resolveRecord(laser, set, speak + 2).x, -2);
  // each loops on from the Greeter's first tick, through its word at 71 and its turn at 98
  const looped = {
    ...set,
    anims: {
      ...ROAMER_ANIMS,
      MotionDetector_Flare: anim(4, 4, true),
      MotionDetector_Laser: anim(12, 1, true),
    },
  };
  for (const tick of [1, 12, 13, 70, 71, 72, 80, 98, 99, 105])
    assert.deepEqual(
      [laser, flare].map((r) => resolveRecord(r, looped, tick).frame),
      [(tick - 1) % 12, Math.floor((tick - 1) / 4) % 4],
      `${tick}`,
    );
  // with no floor in reach its parts stand where they were placed, each as itself
  const floorless = world("AE", [[0, 300, 1000, 300, 0]], bounds, { x: 500, y: 90 });
  for (const [name, own] of [
    ["flare", "MotionDetector_Flare"],
    ["laser", "MotionDetector_Laser"],
  ]) {
    const stood = resolveRecord(walker(own, "greeter", part(name), floorless, 500, 100), set, 5);
    assert.deepEqual([stood.name, stood.x], [own, 500]);
  }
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
  // each word's tick, its word, its sides and its pitch, with an h where it is said at half scale
  const said = (r, set) => {
    const out = [];
    for (let T = 1; T <= 580; T++)
      for (const s of resolveSounds(r, set, T).shots)
        if (s.tick === T && s.effect.startsWith("sligspeak/"))
          out.push(`${T}:${s.effect.at(-1)}:${s.sides.join("/")}@${s.pitch}${s.half ? "h" : ""}`);
    return out.join(" ");
  };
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

test("roam: a greeter's wheel squeaks on each update of its patrol whose frame count less the frame of its last turn divides by fourteen, counted from none until it first turns and through a word it stops for, at 10 and a pitch rolled on the dice of its sounds, as one at half scale in the background, its body alone asking", () => {
  const bounds = [
    tlv("ScrabLeftBound", 200, 76, 224, 100),
    tlv("ScrabRightBound", 800, 76, 824, 100),
  ];
  const greeter = (part, half = false) => {
    const w = world("AE", [[0, 100, 1000, 100, half ? 4 : 0]], bounds, { x: 500, y: 90 }, half);
    return walker("Greeter_Moving", "greeter", { part, flip: false }, w, 500, 100, false);
  };
  const squeaks = (r, set, to) => {
    const out = [];
    for (let T = 1; T <= to; T++)
      for (const s of resolveSounds(r, set, T).shots)
        if (s.tick === T && s.effect === "WheelSqueak")
          out.push(`${T}:${s.volume}@${s.pitch}${s.half ? "h" : ""}`);
    return out.join(" ");
  };
  // the timer of 70 stops it for a word from 71 to 79, where frame 1078 passes unsqueaked, and it
  // turns at its bound on frame 1098, which its beat counts from once the turn is over
  const dice = { anims: ROAMER_ANIMS, dice: Array.from({ length: 256 }, (_, k) => k) };
  assert.equal(
    squeaks(greeter("body"), dice, 145),
    "8:10@-1 22:10@0 36:10@1 50:10@-1 64:10@0 92:10@1 112:10@-1 126:10@0 140:10@1",
  );
  assert.equal(
    squeaks(greeter("body", true), dice, 70),
    "8:10@-1h 22:10@0h 36:10@1h 50:10@-1h 64:10@0h",
  );
  for (const part of ["flare", "laser"]) assert.equal(squeaks(greeter(part), dice, 145), "", part);
  // a timer of 77 runs out on frame 1078, which squeaks ahead of the word
  assert.deepEqual(
    resolveSounds(greeter("body"), roamSet(7), 78)
      .shots.filter((s) => s.tick === 78)
      .map((s) => s.effect),
    ["WheelSqueak", "sligspeak/2"],
  );
});

test("roam: a greeter's detector blips on each update that finds its laser at an end of its sweep, 93 updates apart and 55 at half scale, whatever its Greeter does, by the camera's call at none, as one at half scale in the background, the record its flare is drawn as alone asking", () => {
  const bounds = [
    tlv("ScrabLeftBound", 200, 76, 224, 100),
    tlv("ScrabRightBound", 800, 76, 824, 100),
  ];
  const greeter = (part, half = false) => {
    const w = world("AE", [[0, 100, 1000, 100, half ? 4 : 0]], bounds, { x: 500, y: 90 }, half);
    const own = part === "body" ? "Greeter_Moving" : "MotionDetector_Flare";
    return walker(own, "greeter", { part, flip: false }, w, 500, 100, false);
  };
  const blips = (r, to) => {
    const out = [];
    for (let T = 1; T <= to; T++)
      for (const s of resolveSounds(r, roamSet(0), T).shots)
        if (s.tick === T && s.effect === "MenuNavigation")
          out.push(`${T}:${s.volume}@${s.pitch}${s.half ? "h" : ""}`);
    return out.join(" ");
  };
  // the laser gains two units an update on its Greeter and stops past 75, through the word at 71 and
  // the turn at 98, waits fifteen frames and comes back
  assert.equal(blips(greeter("flare"), 230), "39:0@null 132:0@null 225:0@null");
  assert.equal(blips(greeter("flare", true), 135), "20:0@nullh 75:0@nullh 130:0@nullh");
  for (const part of ["body", "laser"]) assert.equal(blips(greeter(part), 230), "", part);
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
        if (s.tick === T && s.volume !== undefined)
          out.push(`${T}:${s.effect}:${s.volume}@${s.pitch}`);
    return [out.join(" "), resolveRecord(r, set, 60).name];
  };
  const calls = "30:Bat1:21@-125 33:Bat2:24@-122 36:Bat1:20@-119 39:Bat2:23@-116";
  // its flight begins at tick 30: it leaves a line that ends at 195 on tick 42, the flight's frame
  // 12, and one that ends at 190 on tick 41, its frame 11
  assert.deepEqual(flown(195), [`${calls} 42:Bat1:26@-113`, "Bat"]);
  assert.deepEqual(flown(190), [calls, "Bat"]);
});

test("roam: a bat squeaks on each update of its flight that finds the frame count past its timer, set none to ninety frames on as its take-off ends and a hundred and twenty to two hundred and forty at each squeak, after its call and ahead of its move, by a call of the sequence's player that starts a squeak still playing over", () => {
  const dice = Array.from({ length: 256 }, (_, k) => [30, 200, 5][k] ?? 0);
  const set = { anims: ROAMER_ANIMS, dice };
  // the ticks a bat on a line to as far as is given squeaks on, with a + where a call comes first
  const squeaks = (end, through) => {
    const w = world("AO", [[100, 50, end, 50, 8]], [], { x1: 90, y1: 40, x2: 114, y2: 64 });
    const r = walker("Bat", "bat", { wait: 20, speed: 1280 / 256 }, w, 100, 55);
    const out = [];
    for (let T = 1; T <= through; T++) {
      const shots = (resolveSounds(r, set, T)?.shots ?? []).filter((s) => s.tick === T);
      const at = shots.findIndex((s) => s.repeat !== undefined);
      if (at < 0) continue;
      assert.deepEqual(shots[at], { effect: "seq/BATSQUEK", tick: T, repeat: 1, restart: 1 });
      out.push(`${T}${at ? "+" : ""}`);
    }
    return out.join(" ");
  };
  // its flight begins at tick 30 with the timer at 59; a line that ends at 281 carries it off on
  // tick 60, and one that ends at 280 a tick sooner, its timer gone with the flight
  assert.equal(squeaks(3000, 400), "60+ 260 386");
  assert.equal(squeaks(281, 150), "60+ 95 150+");
  assert.equal(squeaks(280, 150), "107+ 148+");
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
