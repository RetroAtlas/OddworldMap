import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  pressed,
  pressFrames,
  pressSequence,
  pressTold,
  pressVoices,
} from "../../public/js/chrome/press.js";
import { LOGIC_FPS } from "../../public/js/config.js";
import { HERTZ, lasting, voice } from "../../public/js/engine/spu.js";
import { FILES, INDEXES } from "./soundfiles.js";

// a shipped body's bytes
const bytesOf = (file) =>
  new Uint8Array(readFileSync(new URL(`../../public/${file}`, import.meta.url)));
// the frames of the minute a press follows a sequence through, and of a tick of the engine's
const MINUTE = 60 * HERTZ;
const TICK = HERTZ / LOGIC_FPS;

// a bank made up for the rules of a press's pool that no shipped bank shows, a sequence a rule: the
// bodies, [blocks, whether it goes round]; a plain tone and each tone's body and what sets it apart
// from the plain one; the tones each program and note keys, a tone and how many of it; and each
// sequence's events, [the blank of the chunk's, the channel, what, its byte], 16 ticks a blank
// prettier-ignore
const MADE = {
  "bodies": {
    "short": [4, false],
    "round": [4, true],
    "long": [105, false],
    "fit": [56, false]
  },
  "plain": {"priority": 0, "mode": 0, "volume": 127, "pan": 64, "centre": 60, "shift": 0, "adsr1": 15, "adsr2": 8138},
  "tones": {
    "holder": ["round", {"priority": 40}],
    "filler": ["round", {"priority": 50}],
    "low": ["short", {"priority": 20}],
    "high": ["short", {"priority": 30}],
    "brief": ["short", {"priority": 30}],
    "ending": ["long", {"priority": 60, "adsr2": 8148}],
    "fitted": ["fit", {"priority": 60, "adsr2": 8148}],
    "taker": ["short", {"priority": 45}],
    "falling": ["round", {"priority": 30, "adsr1": 16}],
    "rising": ["round", {"priority": 30, "adsr1": 12815, "adsr2": 8128}],
    "chooser": ["short", {"priority": 35}]
  },
  "keys": {
    "0/60": [["holder", 22]],
    "1/60": [["filler", 1]],
    "2/60": [["low", 1], ["high", 1]],
    "3/60": [["brief", 1]],
    "4/60": [["brief", 1]],
    "5/60": [["ending", 1]],
    "6/60": [["taker", 1]],
    "7/61": [["fitted", 1]],
    "8/60": [["falling", 1]],
    "9/60": [["rising", 1]],
    "10/60": [["chooser", 1]]
  },
  "sequences": {
    "cut": [[0, 0, "program", 0], [0, 1, "program", 1], [0, 2, "program", 2], [0, 0, "on", 60], [0, 1, "on", 60], [2, 2, "on", 60], [3, 2, "off", 60], [5, 0, "off", 60]],
    "unkeyed": [[0, 0, "program", 0], [0, 1, "program", 1], [0, 2, "program", 3], [0, 3, "program", 4], [0, 0, "on", 60], [0, 1, "on", 60], [2, 2, "on", 60], [3, 2, "off", 60], [10, 3, "on", 60], [10, 3, "off", 60], [12, 3, "on", 60], [14, 3, "off", 60], [16, 0, "off", 60]],
    "late": [[0, 0, "program", 0], [0, 1, "program", 1], [0, 2, "program", 5], [0, 3, "program", 6], [0, 0, "on", 60], [0, 1, "on", 60], [2, 2, "on", 60], [3, 2, "off", 60], [6, 3, "on", 60], [7, 3, "off", 60], [9, 0, "off", 60]],
    "end": [[0, 0, "program", 0], [0, 1, "program", 1], [0, 2, "program", 7], [0, 3, "program", 6], [0, 0, "on", 60], [0, 1, "on", 60], [2, 2, "on", 61], [3, 2, "off", 61], [5, 3, "on", 60], [6, 3, "off", 60], [8, 0, "off", 60]],
    "release": [[0, 0, "program", 0], [0, 2, "program", 8], [0, 3, "program", 9], [0, 4, "program", 10], [0, 0, "on", 60], [2, 2, "on", 60], [2, 3, "on", 60], [3, 2, "off", 60], [4, 4, "on", 60], [5, 4, "off", 60], [7, 0, "off", 60]]
  }
};
// [how many voices a press of each plays, the digest of a line a voice]
const EDGED = {
  cut: [24, "8d5b206025470b30d87a6780519645dc7f3e8983"],
  unkeyed: [25, "04abcec6474d884cd72a3d553feef77201a5c5e5"],
  late: [25, "daf7c4cf7b26984a65a5fa2b86e569ac9c4d7945"],
  end: [25, "dae0ad8d78a67befae3d6117d21cd03de8e500c2"],
  release: [25, "ab7c6a847325b2bec0196305682f77ef9004a680"],
};

const vlq = (n) => {
  const out = [n & 0x7f];
  for (n >>= 7; n; n >>= 7) out.unshift(0x80 | (n & 0x7f));
  return out;
};
// a body made up of blocks of the same fourteen bytes, ending, or going round to its first
const madeBody = ([blocks, round]) =>
  Uint8Array.from({ length: blocks * 16 }, (_, at) => {
    const [n, k] = [Math.floor(at / 16), at % 16];
    if (k > 1) return k - 1;
    if (k === 0) return 0;
    return (n === 0 && round ? 4 : 0) | (n === blocks - 1 ? (round ? 3 : 1) : 0);
  });
// a sequence's chunk at a resolution of 480 and 120 beats a minute, each event's delta after it
const madeChunk = (events) =>
  Uint8Array.from([
    ...Buffer.from("pQES"),
    ...[0, 0, 0, 1, 0x01, 0xe0, 0x07, 0xa1, 0x20, 4, 2, 0],
    ...events.flatMap(([blank, channel, what, byte], at) => [
      ...(what === "program"
        ? [0xc0 | channel, byte]
        : [0x90 | channel, byte, what === "on" ? 100 : 0]),
      ...vlq(at + 1 < events.length ? (events[at + 1][0] - blank) * 16 : 0),
    ]),
    ...[0xff, 0x2f, 0, 0],
  ]);

test("soundmix: in a press of a sequence a tone cut where it is keyed is left out, a note never keyed on leaves the voice it would have taken uncut for the next tone of its place to cut, and a place is told free or taken by the level the SPU reports a blank behind, to its body's end and from its key-off's two frames", () => {
  const names = Object.keys(MADE.tones);
  const bank = {
    tones: names.map((name) => {
      const [body, apart] = MADE.tones[name];
      return { ...MADE.plain, ...apart, file: `made/${body}.vb` };
    }),
    keys: Object.fromEntries(
      Object.entries(MADE.keys).map(([key, held]) => [
        key,
        held.flatMap(([name, count]) => Array(count).fill(names.indexOf(name))),
      ]),
    ),
  };
  const held = new Map(
    Object.entries(MADE.bodies).map(([name, body]) => [`made/${name}.vb`, madeBody(body)]),
  );
  for (const [name, events] of Object.entries(MADE.sequences)) {
    const call = { sides: [127, 127], repeat: 1 };
    const lines = pressSequence(INDEXES.AO, bank, madeChunk(events), call, held).map((v) =>
      JSON.stringify([...Object.values(v), pressFrames(v, held.get(v.file)).length]),
    );
    const sha = createHash("sha1").update(lines.join("\n")).digest("hex");
    assert.deepEqual([lines.length, sha], EDGED[name], name);
  }
});

test("soundmix: a press asks for the bodies of both laps of a sequence the emit keys where its call plays it more than once or for good, and of its first alone where once", async () => {
  const sounds = {
    ...INDEXES.AO,
    sounds: { "seq/LAPS": { file: "made/laps.seq", volume: 127, in: ["E1SNDFX"], silent: [] } },
  };
  const bank = {
    ...FILES.AO.E1SNDFX,
    tones: [
      { ...MADE.plain, file: "made/short.vb" },
      { ...MADE.plain, file: "made/long.vb" },
    ],
    keys: { "0/60": [0], "1/60": [1] },
  };
  // a note of the channel's first program, 0, and then a change to program 1, which stands into the
  // second lap
  const laps = madeChunk([
    [0, 0, "on", 60],
    [1, 0, "off", 60],
    [1, 0, "program", 1],
  ]);
  const files = new Map([
    ["made/laps.seq", laps],
    ["made/short.vb", madeBody(MADE.bodies.short)],
    ["made/long.vb", madeBody(MADE.bodies.long)],
  ]);
  for (const [repeat, bodies] of [
    [1, ["made/short.vb"]],
    [2, ["made/short.vb", "made/long.vb"]],
    [0, ["made/short.vb", "made/long.vb"]],
  ]) {
    const asks = [];
    const load = (file) => (asks.push(file), Promise.resolve(files.get(file)));
    const call = { routine: "seq", effect: "seq/LAPS", repeat, ...(repeat === 0 && { hold: 30 }) };
    await pressTold({ sounds, bank, calls: [call] }, () => 0, load);
    assert.deepEqual(asks, ["made/laps.seq", ...bodies], `${repeat}`);
  }
});

test("soundmix: a press plays nothing of a voice keyed at a pitch of none, whose counter stands on its body's first samples, silent in every body the site ships, nor of a sequence's too slow to fall silent within the press's minute, though each holds its place in the press's pool", () => {
  for (const game of ["AO", "AE"])
    for (const bank of Object.values(FILES[game]))
      for (const { file } of bank.tones)
        assert.ok(
          voice(bytesOf(file), 0, 8).every((frame) => frame === 0),
          file,
        );
  // note 9 keys the second tone and the third five octaves and a semitone under their centre, at
  // their thirteenth and twelfth sixteenths: the words three and four places before the table, none
  // and 64, which is a pitch of 2, at which the third's long body and slow release outlast a minute
  const sounds = {
    ...INDEXES.AO,
    around: { "-4": 64, "-3": 0 },
    sounds: {
      "seq/MADE": { file: "made.seq", volume: 127, in: ["E1SNDFX"], silent: [] },
      Made: { ...INDEXES.AO.sounds.HintFly, program: 0, note: 9, in: ["E1SNDFX"], silent: [] },
    },
  };
  const bank = {
    ...FILES.AO.E1SNDFX,
    tones: [
      { ...MADE.plain, file: "made/short.vb" },
      { ...MADE.plain, centre: 70, shift: 104, file: "made/short.vb" },
      { ...MADE.plain, centre: 70, shift: 96, adsr2: 8158, file: "made/long.vb" },
    ],
    keys: { "0/60": [0], "0/9": [1], "1/9": [2] },
  };
  const tune = madeChunk([
    [0, 0, "program", 0],
    [0, 1, "program", 1],
    [0, 0, "on", 9],
    [1, 0, "on", 60],
    [1, 1, "on", 9],
    [3, 0, "off", 9],
    [4, 0, "off", 60],
    [4, 1, "off", 9],
  ]);
  const held = new Map([
    ["made.seq", tune],
    ["made/short.vb", madeBody(MADE.bodies.short)],
    ["made/long.vb", madeBody(MADE.bodies.long)],
  ]);
  const schedule = pressSequence(sounds, bank, tune, { sides: [127, 127], repeat: 1 }, held);
  const call = { routine: "seq", effect: "seq/MADE", repeat: 1 };
  const { voices: played } = pressVoices({ sounds, bank, calls: [call] }, () => 0, held);
  const timed = (v) => [v.file, v.pitch, v.start, v.off, v.cut];
  assert.deepEqual(
    schedule.map((v) => v.pitch),
    [0, 0x1000, 2],
  );
  assert.ok(lasting(held.get("made/long.vb"), 2, 15, 8158, schedule[2].off) > MINUTE);
  assert.deepEqual(played.map(timed), [timed(schedule[1])]);
  const row = { routine: "plain", effect: "Made", volume: 127, pitch: 0 };
  assert.deepEqual(pressVoices({ sounds, bank, calls: [row] }, () => 0).voices, []);
});

test("soundmix: a press plays a voice that falls silent by the end of its minute, counted from the press's start, and leaves out one started a tick later", () => {
  const sounds = {
    ...INDEXES.AO,
    sounds: {
      Made: { ...INDEXES.AO.sounds.HintFly, program: 0, note: 60, in: ["E1SNDFX"], silent: [] },
    },
  };
  const bank = {
    ...FILES.AO.E1SNDFX,
    tones: [{ ...MADE.plain, file: "made/long.vb" }],
    keys: { "0/60": [0] },
  };
  const held = new Map([["made/long.vb", madeBody(MADE.bodies.long)]]);
  const ends = lasting(held.get("made/long.vb"), 0x1000, MADE.plain.adsr1, MADE.plain.adsr2, null);
  const last = Math.floor((MINUTE - ends) / TICK);
  const started = (tick) =>
    pressVoices(
      { sounds, bank, calls: [{ routine: "plain", effect: "Made", volume: 127, pitch: 0, tick }] },
      () => 0,
      held,
    ).voices.map((v) => v.start);
  assert.deepEqual(started(last), [last * TICK]);
  assert.deepEqual(started(last + 1), []);
});

test("soundmix: a press plays a voice too slow to fall silent within its minute to the cut a later tone gives it there", () => {
  const sounds = {
    ...INDEXES.AO,
    around: { "-4": 64 },
    sounds: { "seq/MADE": { file: "made.seq", volume: 127, in: ["E1SNDFX"], silent: [] } },
  };
  // the slow tone of the lowest priority, then the pool filled and a tone more, which takes its place
  const bank = {
    ...FILES.AO.E1SNDFX,
    tones: [
      { ...MADE.plain, centre: 70, shift: 96, adsr2: 8158, file: "made/long.vb" },
      { ...MADE.plain, priority: 40, file: "made/round.vb" },
    ],
    keys: { "1/9": [0], "0/60": Array(23).fill(1), "2/60": [1] },
  };
  const tune = madeChunk([
    [0, 0, "program", 1],
    [0, 1, "program", 0],
    [0, 2, "program", 2],
    [0, 0, "on", 9],
    [1, 1, "on", 60],
    [2, 2, "on", 60],
    [3, 1, "off", 60],
    [3, 2, "off", 60],
  ]);
  const held = new Map([
    ["made.seq", tune],
    ["made/long.vb", madeBody(MADE.bodies.long)],
    ["made/round.vb", madeBody(MADE.bodies.round)],
  ]);
  const call = { routine: "seq", effect: "seq/MADE", repeat: 1 };
  const [slow] = pressSequence(sounds, bank, tune, { sides: [127, 127], repeat: 1 }, held);
  assert.ok(lasting(held.get("made/long.vb"), slow.pitch, 15, 8158, slow.off) > MINUTE);
  const { voices: played } = pressVoices({ sounds, bank, calls: [call] }, () => 0, held);
  assert.deepEqual(
    played.filter((v) => v.pitch === 2).map((v) => [v.start, v.cut]),
    [[0, TICK]],
  );
});

test("soundmix: a press of a call by the camera plays it from the side of the screen the byte after its volume's roll picks, a side's at two thirds and two ninths of its volume at its two sides and the middle's at the whole", () => {
  const bounce = {
    routine: "camera",
    effect: "ParticleBurst",
    before: [[-64, 46]],
    direction: { of: [3, 0, 4], parted: [43, 85] },
    volume: [15, 35],
    pitch: [-1, 1],
  };
  const heard = (byte) => {
    const dice = [20, byte, 1];
    return pressed([bounce], () => dice.shift())[0];
  };
  const left = { effect: "ParticleBurst", tick: 0, volume: 0, pitch: 0, sides: [23, 7] };
  const middle = { effect: "ParticleBurst", tick: 0, volume: 35, pitch: 0 };
  assert.deepEqual([42, 43, 84, 85].map(heard), [
    left,
    middle,
    middle,
    { ...left, sides: [7, 23] },
  ]);
});

test("soundmix: a press hands a pitch less a field's value with no roll as the value's negative, in sixteen bits, rolling none of the dice", () => {
  const sigh = { routine: "voice", word: 28, effect: "voice/28", volume: 90 };
  const none = () => assert.fail("a roll of the dice");
  assert.deepEqual(
    [450, 0, -32768].map((less) => pressed([{ ...sigh, pitch: { less } }], none)[0].pitch),
    [-450, null, -32768],
  );
});
