import { test } from "node:test";
import assert from "node:assert/strict";
import { catOf } from "../../public/js/config.js";
import { drawList } from "../../public/js/painter/draworder.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { data, sheets } from "./spriterecords.js";

// what is painted of a map of objects to their records at a tick
const listed = (sprites, set, tick = 0) =>
  drawList({ scene: { sprites, set, tick, patrolAt: tick }, held: null });

// what is painted of the first object of a type on a path whose records are the ones wanted
function standing(g, short, id, name, wanted, tick = 0) {
  const lvl = data[g].levels.find((l) => l.short === short);
  const path = lvl.paths.find((p) => p.id === id);
  for (const t of path.tlvs.filter((o) => o.name === name)) {
    const recs = spriteDraws(data[g], lvl, path, t, sheets[g]);
    if (wanted(recs)) return listed(new Map([[t, recs]]), sheets[g], tick);
  }
  return [];
}
const given = (g, short, id, name, brain, tick) =>
  standing(g, short, id, name, (recs) => recs[0]?.cycle?.brain === brain, tick);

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
  "AE BR 15 TorturedMudokon": ["Tortured_Mudokon", "Tortured_Mudokon_Tears"],
  "AE MI 1 LiftPoint": ["LiftPlatform_Mines", "LiftTopWheel_Mines", "LiftBottomWheel_Mines"],
  "AE NE 3 LiftPoint": ["LiftBottomWheel_Necrum", "LiftPlatform_Necrum", "LiftTopWheel_Necrum"],
};
test("drawList: an object's pictures on one layer lie as the game adds them to its draw list, the first on top", () => {
  for (const [place, stack] of Object.entries(STACKS)) {
    const [g, short, id, name] = place.split(" ");
    const drawn = standing(g, short, +id, name, (recs) => recs.length >= stack.length)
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

test("drawList: what a brain gives off stands among the records, a strip under the one that holds it", () => {
  const kinds = given("AE", "NE", 1, "Fleech", "fleechHang", 30).map(({ picture, effect }) => [
    picture.kind ?? picture.anim,
    !!effect,
  ]);
  assert.deepEqual(kinds, [
    ["strip", true],
    ["Fleech_SleepingWithTongue", false],
    ["z", true],
  ]);
});

test("drawList: an object is pointed at by what its brain gives off where its record draws nothing, but for what flies free of it", () => {
  const bodies = (...at) => new Set(given(...at).flatMap((e) => (e.effect ? [e.body] : [])));
  assert.deepEqual(bodies("AO", "E1", 1, "HintFly", "hintfly", 30), new Set([true]));
  assert.deepEqual(bodies("AE", "MI", 1, "WellExpress", "well", 30), new Set([false]));
  assert.deepEqual(bodies("AE", "MI", 1, "Slig", "sligSleep", 30), new Set([false]));
});
