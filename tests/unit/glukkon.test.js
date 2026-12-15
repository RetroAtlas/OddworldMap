import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord, resolveSounds } from "../../public/js/engine/motion.js";
import { ROAMER_ANIMS, creature, segments, tlv, walker, world } from "./creatures.js";

// forties never roll under five, so no word breaks a walk
const set = { anims: ROAMER_ANIMS, dice: new Array(256).fill(40) };
const glukkon = (x, flip = false, half = false, right = 400) => {
  const bounds = [
    tlv("ScrabLeftBound", 100, 76, 124, 100),
    tlv("ScrabRightBound", right, 76, right + 24, 100),
  ];
  const w = world("AE", [[0, 100, 1000, 100, half ? 4 : 0]], bounds, { x, y: 90 }, half);
  return walker(
    "Glukkon_Normal_Idle",
    "glukkon",
    { type: "Normal", checkWalls: true },
    w,
    x,
    100,
    flip,
  );
};
const xs = (r, ...ticks) => ticks.map((t) => resolveRecord(r, set, t).x);
const asked = (r, through, of) => {
  const out = [];
  for (let t = 1; t <= through; t++)
    for (const shot of resolveSounds(r, set, t)?.shots ?? [])
      if (shot.tick === t && shot.effect.startsWith(of)) out.push(shot);
  return out;
};

test("glukkon: its walk strides by the console's table and is snapped to the grid on its first and tenth frames, so a loop covers two grids", () => {
  const r = glukkon(312);
  const ticks = Array.from({ length: 19 }, (_, at) => 5 + at);
  assert.deepEqual(
    xs(r, ...ticks).map((x) => (x - 312) * 65536),
    [
      0, 138441, 395543, 533984, 587506, 914274, 1308652, 1500207, 1638646, 1638400, 1776839,
      1830361, 2157131, 2551508, 2743063, 2881502, 3138606, 3277045, 3276800,
    ],
  );
  assert.deepEqual(
    xs(glukkon(312, true), 13, 14, 22, 23),
    [286.9962463378906, 287, 261.9962615966797, 262],
  );
  assert.deepEqual(
    xs(glukkon(305, false, true), 13, 14, 22, 23),
    [317.5018768310547, 318, 330.50186920166016, 331],
  );
});

test("glukkon: it is snapped to the grid as it stands, from its first update on and where its walk ends", () => {
  assert.deepEqual(xs(glukkon(299), 1), [287]);
  assert.deepEqual(xs(glukkon(300), 1), [312]);
  assert.deepEqual(xs(glukkon(300, false, true), 1), [305]);
  const r = glukkon(312);
  assert.deepEqual(
    [31, 33, 34].map((t) => resolveRecord(r, set, t).name),
    ["Glukkon_Normal_EndSingleStep", "Glukkon_Normal_EndSingleStep", "Glukkon_Normal_Speak1"],
  );
  assert.deepEqual(xs(r, 31, 33, 34), [387.0037536621094, 387.0037536621094, 387]);
});

test("glukkon: it says the word its frame count's parity picked on the update that finds the word's motion on its third frame, its chuckle or its laugh, at its row's own volume whatever its scale", () => {
  const word = (effect, tick) => [{ effect, tick, volume: 127, pitch: null }];
  assert.deepEqual(asked(glukkon(312), 60, "glukspeak"), word("glukspeak/5", 37));
  assert.deepEqual(
    asked(glukkon(312, false, false, 401), 60, "glukspeak"),
    word("glukspeak/7", 37),
  );
  assert.deepEqual(asked(glukkon(370, false, true), 60, "glukspeak"), word("glukspeak/5", 28));
  assert.deepEqual(asked(glukkon(370, false, true, 401), 60, "glukspeak"), word("glukspeak/7", 28));
  assert.deepEqual(
    [34, 37].map((t) => resolveRecord(glukkon(312, false, false, 401), set, t).name),
    ["Glukkon_Normal_LongLaugh", "Glukkon_Normal_LongLaugh"],
  );
});

test("glukkon: it steps on four frames of its walk at the two sides its routine plays a step at, the first of a walk at no pitch and each after it 127 higher, round the last four of them past the twelfth, a Glukkon in the background at the sides its routine lowers them to", () => {
  const steps = (r, through) =>
    asked(r, through, "glukstep")
      .map((s) => `${s.tick}:${s.sides}@${s.pitch}${s.half ? "h" : ""}`)
      .join(" ");
  assert.equal(
    steps(glukkon(312), 140),
    "7:25,25@null 11:25,25@127 15:25,25@254 19:25,25@381 25:25,25@508 29:25,25@635 135:25,25@null 139:25,25@127",
  );
  assert.equal(
    steps(glukkon(312, false, false, 900), 100)
      .split(" ")
      .slice(11)
      .join(" "),
    "55:25,25@1397 61:25,25@1524 65:25,25@1651 69:25,25@1778 73:25,25@1905 79:25,25@1524 83:25,25@1651 87:25,25@1778 91:25,25@1905 97:25,25@1524",
  );
  assert.equal(
    steps(glukkon(305, false, true), 20),
    "7:8,8@nullh 11:8,8@127h 15:8,8@254h 19:8,8@381h",
  );
});

// what a Board Room Glukkon shows through a tick, on dice a function gives byte by byte
const shown = (byte, through) =>
  segments(
    creature("Background_Glukkon_Idle", "glukkonAO"),
    { anims: ROAMER_ANIMS, dice: Array.from({ length: 256 }, byte) },
    1,
    through,
  );

test("glukkon: Oddysee's rolls on its first update, speaks a rolled line once its rolled pause is over and idles again once the line's animation has played through", () => {
  // zero dice: the pause is twelve ticks and the line is the first
  assert.deepEqual(
    shown(() => 0, 60),
    ["Glukkon_Idle 1-14", "Glukkon_KillHim1 15-37", "Glukkon_Idle 38-51", "Glukkon_KillHim1 52-60"],
  );
  // each byte nine past the last: the second rolls the pause round to twelve, and the fifth picks the line
  assert.deepEqual(
    shown((_, at) => (at * 9) % 256, 45),
    ["Glukkon_Idle 1-14", "Glukkon_KillHim2 15-37", "Glukkon_Idle 38-45"],
  );
  // a roll of four holds its tongue a tick longer each time
  assert.equal(shown(() => 4, 200).join(), "Glukkon_Idle 1-200");
});

// a first roll and a pause, then a line's three bytes, its volume's, its pitch's and its own, and a pause
const LINES = [0, 0, 5, 1, 0, 0, 9, 2, 1, 0, 17, 3, 2, 0, 0, 0, 3, 0, 4, 5, 4, 6, 7, 5];

test("glukkon: Oddysee's says the line a byte's remainder by five picks on the update that starts it, at the volume rolled first and the pitch the byte between picks, and nothing at a remainder of four", () => {
  const r = creature("Background_Glukkon_Idle", "glukkonAO");
  const diced = {
    anims: ROAMER_ANIMS,
    dice: Array.from({ length: 256 }, (_, at) => LINES[at] ?? 0),
  };
  const said = [];
  for (let t = 1; t <= 170; t++)
    for (const shot of resolveSounds(r, diced, t)?.shots ?? [])
      if (shot.tick === t) {
        const shows = resolveRecord(r, diced, t).name.replace("Background_Glukkon_", "");
        said.push(`${t}:${shot.effect}:${shot.volume}@${shot.pitch} ${shows}`);
      }
  assert.deepEqual(said, [
    "15:GlukkonKillHim1:115@328 KillHim1",
    "52:GlukkonKillHim2:119@456 KillHim2",
    "89:Empty#105:127@584 KillHim1",
    "126:Empty#106:110@200 KillHim2",
    "164:GlukkonKillHim1:116@584 KillHim1",
  ]);
});
