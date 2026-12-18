import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  angleOf,
  follow,
  followMe,
  followOverVoid,
  pick,
  randomRange,
  sound,
  voiced,
} from "../../public/js/engine/patrolkit.js";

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

test("angle: the engine's angle of a way is an eighth of a turn by the lesser side's share of the greater, on or back from the quarter it lies by, cut to whole steps", () => {
  const FP = 65536;
  for (const [up, across, turn] of [
    [3, 4, 24],
    [5, 5, 32],
    [1, 3, 10],
    [9, 0, 64],
    [33, -1, 64],
    [32, -1, 65],
    [5, -5, 96],
    [3, -4, 104],
    [0, -1, 128],
    [-5, -5, 160],
    [-9, -1, 188],
    [-9, 0, 192],
    [-9, 1, 195],
    [-3, 1, 202],
    [-5, 5, 224],
    [-1, 3, 245],
    [0, 1, 0],
    [0, 0, 0],
  ])
    assert.equal(angleOf(up * FP, across * FP), turn, `${up} up, ${across} across`);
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

test("sound: an effect stated as the rows a byte picks among is the one the byte's remainder by their count names, taken ahead of the pitch's roll, between the statement's ends or the brain's own", () => {
  const st = { tick: 3, seed: 0, sounds: [], dice: [200, 20, 7, 254] };
  const rnd = () => st.dice[st.seed++];
  const whir = {
    effect: { of: ["sligmove/9", "sligmove/10", "sligmove/11"] },
    left: 90,
    right: 90,
  };
  sound(st, rnd, { ...whir, pitch: [385, 639] });
  sound(st, rnd, whir, [481, 735]);
  assert.deepEqual(st.sounds, [
    { effect: "sligmove/11", tick: 3, pitch: 405, sides: [90, 90] },
    { effect: "sligmove/10", tick: 3, pitch: 735, sides: [90, 90] },
  ]);
  assert.equal(st.seed, 4);
});

test("sound: a call by the camera takes the side a byte picks after its volume's roll and ahead of the player's pitch, its asking the volume on the camera's own screen and, from its left or its right, two thirds of it on that side and two ninths on the other, each cut whole", () => {
  const st = { tick: 7, seed: 0, sounds: [], dice: [5, 42, 2, 5, 43, 0, 5, 84, 1, 5, 85, 2] };
  const rnd = () => st.dice[st.seed++];
  const bounce = {
    effect: "ParticleBurst",
    direction: { of: [3, 0, 4], parted: [43, 85] },
    volume: [47, 67],
    pitch: [-1, 1],
  };
  for (let asked = 0; asked < 4; asked++) sound(st, rnd, bounce);
  assert.deepEqual(st.sounds, [
    { effect: "ParticleBurst", tick: 7, pitch: 1, sides: [34, 11] },
    { effect: "ParticleBurst", tick: 7, volume: 52, pitch: -1 },
    { effect: "ParticleBurst", tick: 7, volume: 52, pitch: 0 },
    { effect: "ParticleBurst", tick: 7, pitch: 1, sides: [11, 34] },
  ]);
  assert.equal(st.seed, 12);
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

test("sound: a call of a sequence's player leaves its asking the sequence, the times it is to play, whether one still playing is started over, or of the player at two sides the sides, and, where a flag or the sequence's end guards it, that one does, and rolls nothing", () => {
  const st = { tick: 9, seed: 4, sounds: [] };
  const rnd = () => st.seed++;
  sound(st, rnd, { effect: "seq/BATSQUEK", repeat: 1, restart: 1 });
  sound(st, rnd, { effect: "seq/PANTING", repeat: 0, restart: 0 });
  sound(st, rnd, { effect: "seq/PIGEONS", repeat: 0, restart: 1, flagged: true });
  sound(st, rnd, { effect: "seq/MUDOHM", repeat: 1, left: 50, right: 30 });
  sound(st, rnd, { effect: "seq/MUDOHM", repeat: 2, left: 30, right: 30, ended: true });
  assert.deepEqual(st.sounds, [
    { effect: "seq/BATSQUEK", tick: 9, repeat: 1, restart: 1 },
    { effect: "seq/PANTING", tick: 9, repeat: 0, restart: 0 },
    { effect: "seq/PIGEONS", tick: 9, repeat: 0, restart: 1, flagged: true },
    { effect: "seq/MUDOHM", tick: 9, repeat: 1, sides: [50, 30] },
    { effect: "seq/MUDOHM", tick: 9, repeat: 2, sides: [30, 30], ended: true },
  ]);
  assert.equal(st.seed, 4);
});

// a walker's state as the kit reads it: a place on a line of a world made up
const walking = (game, lines, at, more = {}) => ({
  w: { game, half: false, lines, links: null, cam: 0, width: 4096, ...more.w },
  line: 0,
  x: at[0],
  y: at[1],
  x0: at[0],
  y0: at[1],
  velx: 0,
  dx: 0,
  dy: 0,
  ...more.st,
});

test("followMe: Exoddus snaps the whole units of x to its grid where the call asks and leaves it where it does not, and says how far the object stands from its spawn", () => {
  const floor = [[0, 200, 900, 200, 0]];
  const st = walking("AE", floor, [130.7, 200]);
  followMe(st, false);
  assert.deepEqual([st.x, st.dx], [130.7, 0]);
  followMe(st, true);
  assert.deepEqual([st.x, st.dx], [137, 137 - 130.7]);
  const low = walking("AE", floor, [124.9, 200]);
  followMe(low, true);
  assert.equal(low.x, 112);
  const half = walking("AE", floor, [388.2, 200], { w: { half: true } });
  followMe(half, true);
  assert.equal(half.x, 394);
});

test("followMe: an Oddysee object carried over the gap takes the nearest line of its plane a probe finds within forty units above or below it, and keeps its line and height where there is none", () => {
  const lines = [
    [0, 200, 700, 200, 0],
    [1200, 240, 1900, 240, 0],
    [1200, 190, 1900, 190, 4],
    [1200, 159, 1900, 159, 0],
    [600, 180, 700, 180, 0],
  ];
  const st = walking("AO", lines, [654, 200], { st: { velx: 2.7 } });
  followMe(st, true);
  assert.deepEqual([st.x, st.y, st.line, st.dx, st.dy], [1264, 240, 1, 610, 40]);
  const short = walking("AO", [lines[0], [1200, 241, 1900, 241, 0]], [654, 200], {
    st: { velx: 2.7 },
  });
  followMe(short, true);
  assert.deepEqual([short.x, short.y, short.line], [1264, 200, 0]);
  const behind = walking("AO", lines, [654, 200], { w: { half: true }, st: { velx: 1.4 } });
  followMe(behind, true);
  assert.deepEqual([behind.x, behind.y, behind.line], [1269, 190, 2]);
  // a line of the plane's third type is taken and one of its fourth is not
  for (const [type, line] of [
    [2, 1],
    [3, 0],
  ]) {
    const on = walking("AO", [lines[0], [1200, 210, 1900, 210, type]], [654, 200], {
      st: { velx: 2.7 },
    });
    followMe(on, true);
    assert.equal(on.line, line, `type ${type}`);
  }
  // one that stands is snapped and keeps its line, as one that holds no line keeps none
  const stood = walking("AO", lines, [650, 200]);
  followMe(stood, false);
  assert.equal(stood.x, 650);
  followMe(stood, true);
  assert.deepEqual([stood.x, stood.line, stood.y], [640, 0, 200]);
  // the cell in view is its world's camera's: from the second cell the carry is a grid short
  const beside = walking("AO", [[0, 200, 4000, 200, 0]], [1678, 200], {
    w: { cam: 1024 },
    st: { velx: 2.7 },
  });
  followMe(beside, true);
  assert.equal(beside.x, 2288);
  const fallen = walking("AO", lines, [654, 200], { st: { velx: 2.7, line: null } });
  followMe(fallen, true);
  assert.deepEqual([fallen.x, fallen.line, fallen.y], [1264, null, 200]);
});

test("follow: a step along the line carries nothing over Oddysee's gap, which the step of an object the engine carries as it carries Abe does, twelve units into the next screen", () => {
  const lines = [[0, 200, 2000, 200, 0]];
  const plain = walking("AO", lines, [638, 200], { st: { velx: 5 } });
  follow(plain);
  assert.equal(plain.x, 643);
  const carried = walking("AO", lines, [638, 200], { st: { velx: 5, placedInVoid: false } });
  followOverVoid(carried);
  assert.equal(carried.x, 1268);
  const placed = walking("AO", lines, [638, 200], { st: { velx: 5, placedInVoid: true } });
  followOverVoid(placed);
  assert.equal(placed.x, 643);
  const exoddus = walking("AE", lines, [638, 200], { st: { velx: 5 } });
  followOverVoid(exoddus);
  assert.equal(exoddus.x, 643);
});
