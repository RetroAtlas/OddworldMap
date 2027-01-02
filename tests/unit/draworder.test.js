import { test } from "node:test";
import assert from "node:assert/strict";
import { CATS, catOf } from "../../public/js/config.js";
import { drawList, meantFirst } from "../../public/js/painter/draworder.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { data, sheets } from "./spriterecords.js";

// what is painted of a map of objects to their records at a tick
const listed = (sprites, set, tick = 0) =>
  drawList({ scene: { sprites, set, tick, patrolAt: tick }, held: null });

// the objects of a type on a path whose records are the ones wanted, each with them
function placed(g, short, id, name, wanted) {
  const lvl = data[g].levels.find((l) => l.short === short);
  const path = lvl.paths.find((p) => p.id === id);
  return path.tlvs
    .filter((t) => t.name === name)
    .map((t) => [t, spriteDraws(data[g], lvl, path, t, sheets[g])])
    .filter(([, recs]) => wanted(recs));
}
const run = (brain) => (recs) => recs[0]?.cycle?.brain === brain;
// what is painted of the first of them alone
const given = (g, short, id, name, brain, tick) =>
  listed(new Map(placed(g, short, id, name, run(brain)).slice(0, 1)), sheets[g], tick);

test("drawList: back to front by layer, and within a layer a later object under an earlier", () => {
  const at = (anim, layer) => ({ anim, layer });
  const sprites = new Map([
    [{ name: "Mine" }, [at("mine", 25)]],
    [{ name: "UXB" }, [at("near", 36), at("bomb", 25), at("far", 6)]],
    [{ name: "TimedMine" }, [at("timed", 25)]],
  ]);
  assert.deepEqual(
    listed(sprites, { anims: {} }).map(({ picture, t }) => [picture.anim, t.name]),
    [
      ["far", "UXB"],
      ["timed", "TimedMine"],
      ["bomb", "UXB"],
      ["mine", "Mine"],
      ["near", "UXB"],
    ],
  );
});

test("drawList: a picture whose cycle moves it between layers lies on the one it has at the tick", () => {
  const ball = { anim: "ball", layer: 36, frame: 0, cycle: { kind: "swing", behind: 22 } };
  const sprites = new Map([
    [{ name: "ZBall" }, [ball]],
    [{ name: "Mine" }, [{ anim: "mine", layer: 30 }]],
  ]);
  const set = {
    anims: { ball: { fps: 2, loop: true, loop_start: 0, frames: Array(27).fill([]) } },
  };
  const pile = (tick) => listed(sprites, set, tick).map((e) => [e.picture.anim, e.layer]);
  const front = [
    ["mine", 30],
    ["ball", 36],
  ];
  const behind = [
    ["ball", 22],
    ["mine", 30],
  ];
  assert.deepEqual([pile(14), pile(15), pile(38), pile(39)], [front, behind, behind, front]);
});

test("meantFirst: what the eye sees, then the smaller, then of two as large the one painted over the other, a marker over any sprite", () => {
  // two shut trap doors side by side, the edge of the later under the earlier's
  const doors = placed("AE", "BA", 3, "TrapDoor", (recs) => recs.length);
  const boxes = listed(new Map(doors.filter(([t]) => t.y1 === 880)), sheets.AE).map((e) => ({
    of: e.t.x1,
    drawn: true,
    area: 390,
    over: e.over,
  }));
  assert.deepEqual(
    boxes.map((b) => b.of),
    [450, 425],
  );
  const box = (of, area, over, drawn = true) => ({ of, drawn, area, over });
  boxes.push(box("marker", 390, 0), box("later marker", 390, 1));
  boxes.push(box("wider", 900, 2), box("unseen", 100, 3, false));
  assert.deepEqual(
    boxes.sort(meantFirst).map((b) => b.of),
    ["later marker", "marker", 425, 450, "wider", "unseen"],
  );
});

// an object's pictures on one layer from the bottom up, by a path that places it
const STACKS = {
  "AO R1 15 Mine": ["Mine", "Mine_Flash"],
  "AO R1 16 UXB": ["UXB_Active", "Bomb_RedGreenTick"],
  "AO F1 1 TimedMine": ["TimedMine_Idle", "Bomb_RedGreenTick"],
  "AO R1 15 MeatSaw": ["MeatSawMotor", "MeatSaw_Idle"],
  "AO R1 15 BoomMachine": ["BoomMachine_Pipe_Idle", "BoomMachine_Button_On"],
  "AO L1 3 FlintLockFire": ["FlintLock_Gourd", "FlintLock_Hammers_Disabled"],
  "AO D1 2 LiftPoint": ["LiftTopWheel_Desert", "LiftBottomWheel_Desert", "LiftPlatform_Desert"],
  "AE MI 4 Mine": ["Mine", "Mine_Flash"],
  "AE MI 1 UXB": ["UXB_Active", "Bomb_RedGreenTick"],
  "AE MI 5 MineCar": ["Mine_Car_Open", "Mine_Car_Tread_Idle"],
  "AE BA 7 BoomMachine": ["BoomMachine_Pipe_Idle", "BoomMachine_Button_On"],
  "AE BR 15 TorturedMudokon": ["Electric_Wall", "Tortured_Mudokon", "Tortured_Mudokon_Tears"],
  "AE MI 1 LiftPoint": ["LiftPlatform_Mines", "LiftTopWheel_Mines", "LiftBottomWheel_Mines"],
  "AE NE 3 LiftPoint": ["LiftBottomWheel_Necrum", "LiftPlatform_Necrum", "LiftTopWheel_Necrum"],
};
test("drawList: an object's pictures on one layer lie as the game adds them to its draw list, the first on top", () => {
  for (const [place, stack] of Object.entries(STACKS)) {
    const [g, short, id, name] = place.split(" ");
    const [whole] = placed(g, short, +id, name, (recs) => recs.length >= stack.length);
    const drawn = listed(new Map([whole]), sheets[g])
      .filter(({ picture }) => !picture.tile)
      .map(({ picture }) => picture.anim);
    assert.deepEqual(drawn, stack, place);
  }
});

test("drawList: an object whose category is off gives no picture", () => {
  const [mine, door] = [{ name: "Mine" }, { name: "Door" }];
  const sprites = new Map([mine, door].map((t) => [t, [{ anim: "picture", layer: 25 }]]));
  const names = () => listed(sprites, { anims: {} }).map(({ t }) => t.name);
  assert.deepEqual(names(), ["Door", "Mine"]);
  const cat = catOf(mine);
  const was = cat.on;
  cat.on = false;
  try {
    assert.deepEqual(names(), ["Door"]);
  } finally {
    cat.on = was;
  }
});

test("drawList: a hoist's rocks show with the scenery or with the hoists, whose filter is off until asked for", () => {
  const [hoists, scenery] = ["nav", "scenery"].map((key) => CATS.find((c) => c.key === key));
  const was = [hoists.on, scenery.on];
  const rocks = (...on) => {
    [hoists.on, scenery.on] = on;
    return given("AE", "MI", 1, "Hoist", "hoistRocks", 12).filter((e) => e.effect).length;
  };
  try {
    assert.deepEqual(was, [false, true]);
    assert.deepEqual([rocks(...was), rocks(true, false), rocks(true, true)], [2, 2, 2]);
    assert.equal(rocks(false, false), 0);
  } finally {
    [hoists.on, scenery.on] = was;
  }
});

test("drawList: what brains give off lies under every object placed on its layer, the younger under the older", () => {
  // the two Sligs asleep on MIP05C03, each with a Z just out and one on its way up
  const sligs = placed("AE", "MI", 5, "Slig", run("sligSleep")).slice(1, 3);
  const who = (t) => sligs.findIndex(([slig]) => slig === t);
  assert.deepEqual(
    listed(new Map(sligs), sheets.AE, 61).map(({ picture, t }) => [
      picture.kind ?? picture.anim,
      who(t),
      picture.age,
    ]),
    [
      ["z", 1, 21],
      ["z", 0, 21],
      ["z", 1, 41],
      ["z", 0, 41],
      ["Slig_Sleeping", 1, undefined],
      ["Slig_Sleeping", 0, undefined],
    ],
  );
});

// [where a brain runs, the tick it is looked at, what it has given off by then, how many ticks old
// each of those is in the order they are painted]
const GIVEN_OFF = [
  ["AO", "L1", 1, "Mudokon", "chant", 20, "ChantOrb_Particle", [4, 12]],
  ["AE", "MI", 1, "WellExpress", "well", 30, "Well_Leaf", [5, 27]],
  ["AE", "PV", 5, "FallingItem", "fallingItem", 70, "Explosion_Rock", [14, 14, 14]],
  ["AE", "MI", 2, "Drill", "drill", 110, "lines", [1, 1, 2, 2]],
];
test("drawList: a puff, a leaf, a burst's pieces and a spark lie by their age, under an object placed after the one that gave them off", () => {
  for (const [g, short, id, name, brain, tick, what, ages] of GIVEN_OFF) {
    const [giver] = placed(g, short, id, name, run(brain));
    const given = (...more) =>
      listed(new Map([giver, ...more]), sheets[g], tick)
        .map(({ picture }) => picture)
        .filter((p) => (p.name ?? p.kind) === what || p.anim === "later");
    const [{ layer }] = given();
    const later = [{ name: "Mine" }, [{ anim: "later", layer }]];
    assert.deepEqual(
      given(later).map((p) => p.age),
      [...ages, undefined],
      what,
    );
  }
});

test("drawList: a strip lies under the record that holds it, over what its brain gives off, a burst's pieces under its first, and a hint's flies over an object placed after it", () => {
  assert.deepEqual(
    given("AE", "NE", 1, "Fleech", "fleechHang", 30).map((e) => e.picture.kind ?? e.picture.anim),
    ["z", "strip", "Fleech_SleepingWithTongue"],
  );
  const burst = given("AE", "BW", 4, "FallingItem", "fallingItem", 50)
    .filter(({ picture }) => picture.name === "Explosion_Stick")
    .map(({ picture }) => picture.copy);
  assert.deepEqual(burst, [true, true, true, false]);
  const [hint] = placed("AO", "E1", 1, "HintFly", run("hintfly"));
  const later = [{ name: "Mine" }, [{ anim: "later", layer: 39 }]];
  const overhead = listed(new Map([hint, later]), sheets.AO, 20).filter(
    (e) => e.picture.layer === 39,
  );
  assert.equal(overhead[0].picture.anim, "later");
});

test("drawList: an object is pointed at by what its brain gives off where its record draws nothing, but for what flies free of it", () => {
  const bodies = (...at) => new Set(given(...at).flatMap((e) => (e.effect ? [e.body] : [])));
  assert.deepEqual(bodies("AO", "E1", 1, "HintFly", "hintfly", 30), new Set([true]));
  assert.deepEqual(bodies("AE", "MI", 1, "WellExpress", "well", 30), new Set([false]));
  assert.deepEqual(bodies("AE", "MI", 1, "Slig", "sligSleep", 30), new Set([false]));
  assert.deepEqual(bodies("AE", "MI", 1, "Hoist", "hoistRocks", 30), new Set([false]));
});
