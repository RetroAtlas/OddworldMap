import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveRecord, resolveSounds } from "../../public/js/engine/motion.js";
import { armFieldData } from "../../public/js/model/fields.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { anim, cycled } from "./creatures.js";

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

test("sounds: a bomb that hums for its camera's and runs no brain asks on every update that finds its animation on its first frame or its eighth, Exoddus's at half scale by its statement there", () => {
  const said = (g, scale) =>
    askings(g, { scale, cycle: { kind: "hum", game: g } }, 20)
      .map((s) => `${s.tick}:${s.volume}${s.half ? " behind" : ""}`)
      .join(" ");
  assert.equal(said("AO", 1), "2:80 3:80 16:80 17:80");
  assert.equal(said("AO", 0.5), said("AO", 1));
  assert.equal(said("AE", 1), said("AO", 1));
  assert.equal(said("AE", 0.5), "2:80 behind 3:80 behind 16:80 behind 17:80 behind");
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

// a set whose dice hold the bytes given from a place on, the rest none
const rolls = (from, bytes) => {
  const dice = new Array(256).fill(0);
  bytes.forEach((byte, n) => (dice[(from + n) & 255] = byte));
  return { anims: {}, dice };
};

test("sounds: a waiting portal coos on its second update and then as its timer runs out, set 24 updates on and a byte's remainder by seventeen each time, the bytes from its record's place in the dice, at 35 and no pitch, one of Exoddus's in the background as one at half scale", () => {
  const portal = (game, seed, half = false) => ({
    anim: null,
    cycle: { kind: "coo", game, seed, half },
  });
  // remainders of 16, 0, 0, 5, 0 and 15 from place 250, round the table's end to 3 and 9
  const set = rolls(250, [16, 17, 0, 5, 255, 100, 3, 9]);
  const TICKS = [2, 42, 66, 90, 119, 143, 182, 209, 242];
  const cooed = (r, ticks = 242) => {
    const out = [];
    for (let tick = 0; tick <= ticks; tick++)
      for (const s of resolveSounds(r, set, tick).shots) if (s.tick === tick) out.push(s);
    return out;
  };
  for (const game of ["AO", "AE"]) {
    const asked = cooed(portal(game, 250));
    assert.deepEqual(
      asked.map((s) => s.tick),
      TICKS,
      game,
    );
    assert.deepEqual(asked[1], { effect: "Dove", tick: 42, volume: 35, pitch: null }, game);
  }
  assert.deepEqual(cooed(portal("AE", 250, true), 2), [
    { effect: "Dove", tick: 2, volume: 35, pitch: null, half: true },
  ]);
  assert.deepEqual(cooed(portal("AO", 250, true), 2), [
    { effect: "Dove", tick: 2, volume: 35, pitch: null },
  ]);
  // a tick asked behind one asked answers as it did, and a frame come late hears a coo two ticks on
  const r = portal("AO", 250);
  const late = (tick) => resolveSounds(r, set, tick).shots.map((s) => s.tick);
  assert.deepEqual([late(150), late(44), late(45), late(1)], [[], [42], [], []]);
  const other = resolveSounds(r, rolls(250, []), 26).shots.map((s) => s.tick);
  assert.deepEqual(other, [26], "under other dice");
  assert.deepEqual(
    cooed(portal("AO", 3), 60).map((s) => s.tick),
    [2, 26, 50],
    "another place of the dice",
  );
});

test("sounds: an electric wall sparks on its first update and then as its timer runs out, set 24 updates on and a byte's remainder by seventeen each time, each call's pitch a byte's remainder by three less one, taken ahead of the timer's, the bytes from its record's place in the dice, by the camera's call at 45, one of Exoddus's at half scale saying so", () => {
  const wall = (game, seed, half = false) => ({
    anim: null,
    cycle: { kind: "wall", game, seed, half },
  });
  // from place 250 round the table's end, a pitch's byte and then a timer's: remainders of 0 and 16, 1 and 0, 0 and 5, 2 and 15, 1 and 3
  const set = rolls(250, [0, 16, 4, 17, 255, 5, 200, 100, 7, 3]);
  const sparked = (r, ticks = 160) => {
    const out = [];
    for (let tick = 0; tick <= ticks; tick++)
      for (const s of resolveSounds(r, set, tick).shots) if (s.tick === tick) out.push(s);
    return out;
  };
  const rolled = (shots) => shots.map((s) => [s.tick, s.pitch]);
  for (const game of ["AO", "AE"]) {
    const asked = sparked(wall(game, 250));
    assert.deepEqual(
      rolled(asked),
      [
        [1, -1],
        [41, 0],
        [65, -1],
        [94, 1],
        [133, 0],
        [160, -1],
      ],
      game,
    );
    assert.deepEqual(asked[1], { effect: "BirdPortalSpark", tick: 41, volume: 45, pitch: 0 }, game);
  }
  assert.deepEqual(sparked(wall("AE", 250, true), 1), [
    { effect: "BirdPortalSpark", tick: 1, volume: 45, pitch: -1, half: true },
  ]);
  assert.deepEqual(sparked(wall("AO", 250, true), 1), [
    { effect: "BirdPortalSpark", tick: 1, volume: 45, pitch: -1 },
  ]);
  // a tick asked behind one asked answers as it did, and a frame come late hears a spark two ticks on
  const r = wall("AO", 250);
  const late = (tick) => rolled(resolveSounds(r, set, tick).shots);
  assert.deepEqual([late(150), late(43), late(44), late(0)], [[], [[41, 0]], [], []]);
  assert.deepEqual(rolled(resolveSounds(r, rolls(250, []), 25).shots), [[25, -1]], "other dice");
  assert.deepEqual(
    rolled(sparked(wall("AO", 2), 60)),
    [
      [1, 0],
      [28, -1],
      [52, -1],
    ],
    "another place of the dice",
  );
});

test("sounds: a placed electric wall that is on is one record that sparks by its place in the dice, at half scale too, and one that is off is none", () => {
  for (const [g, short, id, place, half, sparks] of [
    ["AO", "R1", 15, 91, false, [1, 1, 28, -1, 61, -1, 98, 0]],
    ["AO", "E2", 4, 5, false, [1, -1, 27, 1, 62, 1, 86, -1]],
    ["AE", "MI", 3, 11, false, [1, -1, 39, 1, 63, -1, 97, 0]],
    ["AE", "BW", 3, 3, true, [1, 0, 39, -1, 65, 1, 100, 1]],
  ]) {
    const where = `${g} ${short} P${id} #${place}`;
    const [wall, ...more] = placed(g, short, id, place);
    assert.deepEqual([wall.anim, more], ["Electric_Wall", []], where);
    assert.deepEqual(wall.cycle, { kind: "wall", game: g, seed: place, half }, where);
    const asked = askings(g, wall, 100);
    assert.deepEqual(
      asked.flatMap((s) => [s.tick, s.pitch]),
      sparks,
      where,
    );
    const said = { effect: "BirdPortalSpark", tick: 1, volume: 45, pitch: sparks[1] };
    assert.deepEqual(asked[0], half ? { ...said, half } : said, where);
  }
  assert.deepEqual(placed("AO", "R2", 18, 19), []);
  assert.deepEqual(placed("AE", "MI", 3, 46), []);
});

test("sounds: a portal's dove asks for its flock's cooing on every update from the one that builds it, the sequence for good under the game's flag, and a placed portal is its six doves and a record that draws nothing, which coos", () => {
  for (const [g, short, id, place, half, ticks] of [
    ["AO", "E1", 1, 84, false, [2, 40, 68, 98, 125]],
    ["AO", "E1", 6, 30, true, [2, 32, 68, 98, 135]],
    ["AE", "MI", 1, 55, false, [2, 36, 64, 101, 141]],
    ["AE", "MI", 1, 152, true, [2, 27, 51, 88, 127]],
  ]) {
    const [portal, ...doves] = placed(g, short, id, place);
    const where = `${g} ${short} P${id} #${place}`;
    assert.deepEqual([portal.anim, doves.map((r) => r.anim)], [null, Array(6).fill("Dove_Flying")]);
    assert.deepEqual(portal.cycle, { kind: "coo", game: g, seed: place, half }, where);
    const asked = askings(g, portal, 143);
    assert.deepEqual(
      asked.map((s) => s.tick),
      ticks,
      where,
    );
    const said = { effect: "Dove", tick: 2, volume: 35, pitch: null };
    assert.deepEqual(asked[0], g === "AE" && half ? { ...said, half: true } : said, where);
    for (const dove of doves)
      assert.deepEqual(
        askings(g, dove, 3),
        [1, 2, 3].map((tick) => ({
          effect: "seq/PIGEONS",
          tick,
          repeat: 0,
          restart: 1,
          flagged: true,
        })),
        where,
      );
  }
});
