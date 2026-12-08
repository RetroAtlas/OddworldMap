import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  pressFrames,
  pressReverb,
  pressSequence,
  pressTold,
  pressVoices,
  pressed,
} from "../../public/js/chrome/press.js";
import { voices } from "../../public/js/chrome/soundmix.js";
import { LOGIC_FPS, PREVIEW_GAIN } from "../../public/js/config.js";
import { HERTZ, heard, lasting } from "../../public/js/engine/spu.js";
import {
  asked,
  askedSides,
  keyed,
  keyedLone,
  keyedSides,
  sounded,
  tones,
} from "../../public/js/engine/voice.js";
import { isDemoPath } from "../../public/js/model/demo.js";
import { bankOf, effectsOf } from "../../public/js/model/soundcards.js";

const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
const ENTRIES_OF = (cards) =>
  Object.entries(cards).flatMap(([game, types]) =>
    Object.entries(types).flatMap(([type, { sounds }]) =>
      sounds.map((entry) => ({ game, type, entry })),
    ),
  );
const data = { AO: pub("map_data_ao.json"), AE: pub("map_data_ae.json") };

test("soundmix: a press asks of a card's calls as their brains would, each volume rolled where it is a roll and then its pitch as the player settles it, on dice of its own", () => {
  const dice =
    (...bytes) =>
    () => {
      assert.ok(bytes.length, "no roll past the press's own");
      return bytes.shift();
    };
  const hum = { effect: "HintFly", before: [[0, 100]] };
  const circling = { ...hum, routine: "plain", volume: [18, 24], pitch: [-127, 127] };
  const spelling = { ...hum, routine: "pitched", volume: [24, 30], pitch: 0 };
  const tick = { routine: "plain", effect: "RedTick", volume: 35, pitch: 0 };
  assert.deepEqual(pressed([circling], dice(3, 200)), [
    { effect: "HintFly", tick: 0, volume: 21, pitch: 73 },
  ]);
  assert.deepEqual(pressed([tick], dice()), [
    { effect: "RedTick", tick: 0, volume: 35, pitch: null },
  ]);
  assert.deepEqual(
    pressed([spelling, circling], dice(10, 1, 254)),
    [
      { effect: "HintFly", tick: 0, volume: 27, pitch: null },
      { effect: "HintFly", tick: 0, volume: 19, pitch: 127 },
    ],
    "a moment of two calls rolls each in turn, the one at a pitch of none changing no voice",
  );
  const sick = { roll: [-5, 0], times: 100, less: 222 };
  const retch = { routine: "voice", word: 24, effect: "voice/24", volume: [55, 90], pitch: sick };
  assert.deepEqual(
    [dice(35, 2), dice(0, 5)].map((rolled) => pressed([retch], rolled)[0]),
    [
      { effect: "voice/24", tick: 0, volume: 90, pitch: -522 },
      { effect: "voice/24", tick: 0, volume: 55, pitch: -222 },
    ],
    "a pitch rolled after the volume, stepped and less a field's value",
  );
  assert.deepEqual(
    [222, 0, 32767].map((less) => pressed([{ ...retch, pitch: { ...sick, less } }], dice(0, 5))),
    [-222, null, -32767].map((pitch) => [{ effect: "voice/24", tick: 0, volume: 55, pitch }]),
    "each less the value it is handed, one of none changing no voice",
  );
  assert.equal(
    pressed([{ ...retch, pitch: { ...sick, less: 32767 } }], dice(0, 0))[0].pitch,
    32269,
    "in sixteen bits",
  );
});

test("soundmix: a press picks an effect the dice pick among several, by the engine's roll ahead of the volume's, a byte after it or the roll before the call, ahead of the pitch's roll", () => {
  const dice =
    (...bytes) =>
    () => {
      assert.ok(bytes.length, "no roll past the press's own");
      return bytes.shift();
    };
  const flap = { routine: "plain", effect: { roll: ["Bat1", "Bat2"] }, volume: [20, 26], pitch: 0 };
  assert.deepEqual(pressed([flap], dice(1, 6)), [
    { effect: "Bat2", tick: 0, volume: 26, pitch: null },
  ]);
  assert.deepEqual(pressed([flap], dice(2, 3)), [
    { effect: "Bat1", tick: 0, volume: 23, pitch: null },
  ]);
  const bite = { ...flap, effect: { of: ["Eating1", "Eating2"] } };
  assert.deepEqual(pressed([bite], dice(3, 5)), [
    { effect: "Eating2", tick: 0, volume: 23, pitch: null },
  ]);
  assert.deepEqual(pressed([{ ...bite, volume: 0, pitch: [-255, 127] }], dice(1, 0, 5)), [
    { effect: "Eating2", tick: 0, volume: 0, pitch: -250 },
  ]);
  const fed = { ...bite, effect: { of: ["Eating1", "Eating2"], parted: 50 }, before: [[0, 100]] };
  assert.deepEqual(
    [49, 50, 100, 150].map((byte) => pressed([fed], dice(byte, 0))[0].effect),
    ["Eating1", "Eating2", "Eating2", "Eating1"],
  );
});

test("soundmix: a press rolls a class's call's two sides once where they are one roll, as the routine keys the volume it is handed at both", () => {
  const step = { routine: "scrab", word: 6, effect: "scrab/6", left: [40, 50], right: [40, 50] };
  const dice =
    (...bytes) =>
    () =>
      bytes.shift();
  assert.deepEqual(pressed([{ ...step, pitch: 0 }], dice(7)), [
    { effect: "scrab/6", tick: 0, volume: 0, pitch: null, sides: [47, 47] },
  ]);
});

// dice that answer a press's rolls in turn, round and round
const rolls = (dice) => {
  let n = 0;
  return () => dice[n++ % dice.length];
};
// the bytes that bring each roll of a call's to its low end and to its high, in the order its rolls
// take them: the roll that parts two effects and the one between rows, the volume's, a byte naming
// an effect, the byte sending a call by the camera to its first side and to the next, the quieter
// and the louder, and the pitch's, a span past a byte taking two, the signed number of the span below
// and above, a pick of values the byte naming the last, and the roll a pitch is stepped from
const spanned = ([a, b]) => {
  const span = Math.abs(b - a);
  if (span < 256) return [[0], [span]];
  return [
    [(-span >> 8) & 255, -span & 255],
    [span >> 8, span & 255],
  ];
};
const ranged = (v) => Array.isArray(v) && v[0] !== v[1];
const picks = (values) => [[0], [values.length - 1]];
const ends = ({ effect, before, volume, left, pitch, direction }) => [
  ...(effect.parted === undefined ? [] : [spanned(before.at(-1))]),
  ...(effect.roll ? [picks(effect.roll)] : []),
  ...[volume ?? left].filter(ranged).map(spanned),
  ...(effect.of && effect.parted === undefined ? [picks(effect.of)] : []),
  ...(direction ? [[[0], [direction.parted[0]]]] : []),
  ...[pitch].filter(ranged).map(spanned),
  ...(pitch?.of ? [picks(pitch.of)] : []),
  ...(pitch?.from ? [spanned([0, pitch.up])] : []),
  ...(pitch?.roll === undefined ? [] : [spanned(pitch.roll)]),
];
// a shipped body's bytes, each read once
const bodies = new Map();
const bytesOf = (file) => {
  if (!bodies.has(file))
    bodies.set(
      file,
      new Uint8Array(readFileSync(new URL(`../../public/${file}`, import.meta.url))),
    );
  return bodies.get(file);
};
// the SHA-1 of frames as sixteen bits each, the low byte first
const digest = (frames) =>
  createHash("sha1")
    .update(new Uint8Array(frames.buffer, frames.byteOffset, frames.byteLength))
    .digest("hex");
// a voice a press draws: as many frames as it sounds or to its cut and their digest, each voice drawn
// once, or none for a voice that never ends
const drawnOnce = new Map();
function drawnOf(v) {
  const key = JSON.stringify([v.file, v.pitch, v.adsr1, v.adsr2, v.off, v.cut]);
  if (!drawnOnce.has(key)) {
    const bytes = bytesOf(v.file);
    const ends = lasting(bytes, v.pitch, v.adsr1, v.adsr2, v.off) !== null || v.cut != null;
    const frames = ends ? pressFrames(v, bytes) : null;
    drawnOnce.set(key, frames ? [frames.length, digest(frames)] : [null, null]);
  }
  return drawnOnce.get(key);
}
// each game's index and its banks' files, by the bank
const INDEXES = { AO: pub("sounds_ao.json"), AE: pub("sounds_ae.json") };
const BANKS = Object.fromEntries(
  Object.entries(INDEXES).map(([game, { banks }]) => [
    game,
    Object.fromEntries(Object.entries(banks).map(([bank, file]) => [bank, pub(file)])),
  ]),
);
// what a press plays of every sound of the catalogue in every bank whose file keys one of its calls,
// at the low end of its rolls and, where it rolls, at the high, a line each: its game, type, id and
// bank, the dice, the volume and the pitch each call asks, and the body, rate, sides and send of each
// voice
// a call as a press in a bank holds it: a hold of each place the one number it names for the places
// played through the bank, a median stroke its number, and a pitch a record's field holds, or one
// stepped less what it holds, at the default a card opened from no record voices it at
function heldThrough(game, entry, bank) {
  const keys = data[game].levels.flatMap((lvl) =>
    lvl.paths
      .filter((path) => !isDemoPath(path) && bankOf(INDEXES[game], lvl, path) === bank)
      .map((path) => (path.section ? `${lvl.short} ender` : lvl.short)),
  );
  return (made) => {
    const { field, less, roll, times, else: common } = made.pitch ?? {};
    const call = field
      ? { ...made, pitch: common }
      : less
        ? { ...made, pitch: { ...(roll && { roll, times }), less: common } }
        : made;
    const { hold } = call;
    if (hold === undefined || Number.isInteger(hold)) return call;
    if (Object.hasOwn(hold, "stroke")) return { ...call, hold: hold.stroke };
    const values = new Set(keys.filter((key) => Object.hasOwn(hold, key)).map((key) => hold[key]));
    assert.equal(values.size, 1, `${game} ${entry.id} ${bank}`);
    return { ...call, hold: [...values][0] };
  };
}

// the files a press of a sequence in a bank is to have in: every sequence the index names and every
// body the bank's file lists, each read once
const heldIn = new Map();
function heldFor(sounds, bank) {
  const key = `${sounds.game} ${bank}`;
  if (!heldIn.has(key))
    heldIn.set(
      key,
      new Map([
        ...Object.values(sounds.sounds).flatMap(({ file }) =>
          file ? [[file, bytesOf(file)]] : [],
        ),
        ...BANKS[sounds.game][bank].tones.map(({ file }) => [file, bytesOf(file)]),
      ]),
    );
  return heldIn.get(key);
}

function pressLines(cards) {
  const lines = [];
  for (const [game, types] of Object.entries(cards))
    for (const [type, { sounds: entries }] of Object.entries(types))
      for (const whole of entries) {
        const { id } = whole;
        // a call waited on by its row alone presses as nothing
        const entry = { ...whole, calls: whole.calls.filter((call) => call.effect !== undefined) };
        const sounds = INDEXES[game];
        const banks = new Set(
          entry.calls.flatMap(effectsOf).flatMap((effect) => sounds.sounds[effect]?.in ?? []),
        );
        const risen = entry.calls.find(({ pitch }) => pitch?.from)?.pitch.from;
        const rolled = [...(risen ? [spanned(risen)] : []), ...entry.calls.flatMap(ends)];
        const [low, high] = [0, 1].map((end) => rolled.flatMap((both) => both[end]));
        for (const bank of [...banks].sort())
          for (const dice of rolled.length ? [low, high] : [[0]]) {
            const calls = entry.calls.map(heldThrough(game, entry, bank));
            const asked = pressed(calls, rolls(dice)).map((call) => [
              call.sides ?? call.volume,
              call.pitch,
            ]);
            const request = { sounds, bank: BANKS[game][bank], calls };
            const held = heldFor(sounds, bank);
            const { level, voices: started } = pressVoices(request, rolls(dice), held);
            assert.equal(level, PREVIEW_GAIN);
            const voiced = started.map((v) => [
              v.file,
              v.pitch,
              v.adsr1,
              v.adsr2,
              v.off,
              ...drawnOf(v),
              v.left,
              v.right,
              v.wet,
              ...(v.start ? [v.start] : []),
              ...(v.cut === undefined ? [] : [v.cut]),
            ]);
            const where = `${game} ${type} ${id} ${bank}`;
            assert.ok(
              voiced.every((v) => v[5] !== null),
              `${where}: a voice that never ends`,
            );
            const spans = started.map((v, n) => [v.start ?? 0, (v.start ?? 0) + voiced[n][5]]);
            assert.ok(
              spans.every(([, end]) => end <= MINUTE),
              `${where}: a press past its minute`,
            );
            assert.ok(atOnce(spans) <= VOICES, `${where}: more voices at once than the library's`);
            lines.push(JSON.stringify([game, type, id, bank, dice, asked, voiced]));
          }
      }
  return lines;
}
// the frames of the minute a press follows a sequence through
const MINUTE = 60 * HERTZ;
const VOICES = 24; // the voices the library is set up with
// the most of some spans of frames that stand at once, one that ends where another starts not with it
function atOnce(spans) {
  const edges = spans.flatMap(([start, end]) => [
    [start, 1],
    [end, -1],
  ]);
  edges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let most = 0;
  edges.reduce((now, [, step]) => ((most = Math.max(most, now + step)), now + step), 0);
  return most;
}
// a line a press as its schedule alone, each voice without the frames drawn of it
function scheduleOf(line) {
  const [game, type, id, bank, dice, asked, voiced] = JSON.parse(line);
  const schedule = voiced.map((v) => [...v.slice(0, 5), ...v.slice(7)]);
  return JSON.stringify([game, type, id, bank, dice, asked, schedule]);
}
const SCHEDULED = "ce122c1ca8079167f465dd5d4cf7d1f9dff4b253";
const PRESSED = "ecbb611f7c3df92b9699bacd2f2a752b12aabd3e";
// presses chosen for what they exercise, each told as a line above: the hum at either end of its
// rolls, in a bank that plays the long body and in the one that plays the short, a tick sent to the
// reverb and one kept dry, Exoddus's blip, which asks for its row's own volume, a fire held for its
// hold and its release, Exoddus's claw's hum, at half scale as every claw stands, keyed off at the
// orb's interval, and Oddysee's hum of a change of level, a note keyed in the bank the loader opens
// first, whose body goes round until its hold keys it off
// prettier-ignore
const PRESSES = [
  ["AO", "HintFly", "circling", "E1SNDFX", [0, 0], [[18, -127]], [["sounds/ao/e65f2a6fe42f.vb", 966, 33023, 57312, null, 16691, "31b1a57031413f9f6d997fb3ab9ad864af14028b", 0.020079340785741806, 0.020079340785741806, true]]],
  ["AO", "HintFly", "circling", "E1SNDFX", [6, 254], [[24, 127]], [["sounds/ao/e65f2a6fe42f.vb", 1080, 33023, 57312, null, 14929, "4e4abe28de65c9df0f7baeaf7152deb0b1f58dd1", 0.0357033871114254, 0.0357033871114254, true]]],
  ["AO", "HintFly", "spelling", "MLSNDFX", [6], [[30, null]], [["sounds/ao/70dce2fd71b6.vb", 1024, 33023, 57312, null, 15521, "890c0580b5abbe2c6abd46a2f7d34ac1bce80ae9", 0.055782727897167206, 0.055782727897167206, true]]],
  ["AO", "UXB", "red", "RFSNDFX", [0], [[35, null]], [["sounds/ao/c26623e8284f.vb", 4096, 33023, 24574, null, 5477, "f123361c2296514dd9911abe2ddb9c52e4333966", 0.047055233269929886, 0.047055233269929886, true]]],
  ["AO", "UXB", "green", "E1SNDFX", [0], [[35, null]], [["sounds/ao/98d040cbc914.vb", 8192, 33023, 24547, null, 3117, "601bc0018401d9da1e07041add0869041c447b27", 0.07592310011386871, 0.07592310011386871, false]]],
  ["AE", "MotionDetector", "laser-stop", "MINES", [0], [[0, null]], [["sounds/ae/546ddd396871.vb", 525, 33023, 24523, null, 28744, "dbd565fa7b4c36179cab738b15334fcb15c10b9d", 0.15498138964176178, 0.15498138964176178, true]]],
  ["AO", "BackgroundAnimation", "its-fires-roar", "E1SNDFX", [0], [[0, -1]], [["sounds/ao/6838df052829.vb", 1020, 33023, 57328, 441000, 797186, "057484ef9d125e404bcbe561f32d65b5a66eb1ef", 0.2618858702480793, 0.2618858702480793, false]]],
  ["AE", "SecurityClaw", "as-it-hums-in-the-background", "BONEWERK", [0], [[35, 720]], [["sounds/ae/bd716604cb49.vb", 265, 33023, 52907, 19110, 28426, "5d1182e593d655cfd16652cbe531fc6d37c3412f", 0.14258287847042084, 0.14258287847042084, true]]],
  ["AO", "AbeStart", "hum", "MONK", [0], [[90, null]], [["sounds/ao/689dc036b3ed.vb", 256, 48639, 57328, 88200, 419042, "152eb9d0d48d1fb729db9dec9b3b92bcfb619241", 0.5021055825054646, 0.5021055825054646, true]]],
];

test("soundmix: a press plays each sound of the catalogue in every bank that keys it as the voice law has the call it rolls, its bus at the card's level, as a digest of a line a press", () => {
  const lines = pressLines(pub("soundcards.json"));
  const digest = (held) => createHash("sha1").update(held.join("\n")).digest("hex");
  assert.equal(digest(lines.map(scheduleOf)), SCHEDULED, "the schedules of the presses");
  assert.equal(digest(lines), PRESSED, "the presses with each voice drawn");
  for (const press of PRESSES) assert.ok(lines.includes(JSON.stringify(press)), press.join(" "));
  // a tone panned off the middle, which no shipped tone is, keeps its two sides apart in a press
  const row = INDEXES.AO.sounds.RedTick;
  const [tone] = tones(row, BANKS.AO.E1SNDFX);
  const bank = {
    bank: "E1SNDFX",
    tones: [{ ...tone, pan: 30 }],
    keys: { [`${row.program}/${row.note}`]: [0] },
  };
  const calls = [{ routine: "plain", effect: "RedTick", volume: 35, pitch: 0 }];
  const [voice] = voices(pressed(calls, rolls([0])), INDEXES.AO, bank);
  assert.ok(voice.left > voice.right);
  const { file, pitch, adsr1, adsr2, left, right, reverb } = voice;
  assert.deepEqual(pressVoices({ sounds: INDEXES.AO, bank, calls }, rolls([0])).voices, [
    { file, pitch, adsr1, adsr2, off: null, rate: 1, left, right, wet: reverb },
  ]);
  // a call whose effect the index carries nowhere voices nothing, whatever the bank's file keys
  const uncarried = {
    ...INDEXES.AO,
    sounds: { ...INDEXES.AO.sounds, RedTick: { ...row, in: [] } },
  };
  assert.deepEqual(pressVoices({ sounds: uncarried, bank, calls }, rolls([0])).voices, []);
});

// the line a press is very quiet under: 9.5 dB, a third of the amplitude, under the loudest 50 ms
// of Oddysee's UXB's green tick in the Stock Yards, the quietest sound a visitor hears as one, where
// no press stands within a decibel of it, the reverb's ring adding less than that to any press under
// the tick
const QUIET_UNDER = 9.5;
const WINDOW = HERTZ / 20;
// the loudest 50 ms of a press's voices summed dry at their sides, as dB of a full-scale side
const loudestOnce = new Map();
function loudest(voices) {
  const key = JSON.stringify(voices);
  if (loudestOnce.has(key)) return loudestOnce.get(key);
  const drawn = voices.map((v) => pressFrames(v, bytesOf(v.file)));
  const length = Math.max(0, ...voices.map((v, n) => (v.start ?? 0) + drawn[n].length));
  let most = 0;
  for (const side of ["left", "right"]) {
    const sum = new Float64Array(length);
    voices.forEach((v, n) =>
      drawn[n].forEach((frame, k) => (sum[(v.start ?? 0) + k] += (frame / 0x8000) * v[side])),
    );
    let power = 0;
    sum.forEach((at, k) => {
      power += at * at - (k >= WINDOW ? sum[k - WINDOW] ** 2 : 0);
      most = Math.max(most, power / WINDOW);
    });
  }
  loudestOnce.set(key, 10 * Math.log10(most));
  return loudestOnce.get(key);
}

test("soundmix: a press the cards call very quiet stays 9.5 dB under the UXB's tick at its loudest 50 ms in every bank and at both ends of its rolls, every press that does is called so, and none stands within a decibel of the line", () => {
  const levels = new Map();
  for (const [game, types] of Object.entries(pub("soundcards.json")))
    for (const [type, { sounds: entries }] of Object.entries(types))
      for (const entry of entries.filter((one) => !one.pending)) {
        const sounds = INDEXES[game];
        const banks = new Set(
          entry.calls.flatMap(effectsOf).flatMap((effect) => sounds.sounds[effect]?.in ?? []),
        );
        const risen = entry.calls.find(({ pitch }) => pitch?.from)?.pitch.from;
        const rolled = [...(risen ? [spanned(risen)] : []), ...entry.calls.flatMap(ends)];
        const [low, high] = [0, 1].map((end) => rolled.flatMap((both) => both[end]));
        for (const bank of banks)
          for (const dice of rolled.length ? [low, high] : [[0]]) {
            const stated = entry.calls.map(heldThrough(game, entry, bank));
            const request = { sounds, bank: BANKS[game][bank], calls: stated };
            const { voices: started } = pressVoices(request, rolls(dice), heldFor(sounds, bank));
            const key = `${game} ${type} ${entry.id}`;
            const at = `${key} ${bank}`;
            const level = loudest(started);
            levels.set(at, Math.max(levels.get(at) ?? -Infinity, level));
          }
      }
  const line = levels.get("AO UXB green E1SNDFX") - QUIET_UNDER;
  const near = [...levels].filter(([, level]) => Math.abs(level - line) < 1);
  assert.deepEqual(near, [], "a press within a decibel of the line");
  const entryOf = (at) => at.split(" ").slice(0, -1).join(" ");
  const under = [...levels].filter(([, level]) => level < line).map(([at]) => entryOf(at));
  const over = new Set([...levels].filter(([, level]) => level >= line).map(([at]) => entryOf(at)));
  const quiet = [...new Set(under)].filter((key) => !over.has(key)).sort();
  assert.deepEqual(
    [...new Set(under)].filter((key) => over.has(key)),
    [],
    "quiet in some banks",
  );
  const called = ENTRIES_OF(pub("soundcards.json"))
    .filter(({ entry }) => entry.quiet)
    .map(({ game, type, entry }) => `${game} ${type} ${entry.id}`)
    .sort();
  assert.deepEqual(called, quiet);
});

// the output volume a press in each of a game's banks is heard through the reverb at
test("soundmix: a sound the catalogue says the game makes as it makes another presses as that one does, in every bank both are voiced in", () => {
  const banksOf = (game, entry) =>
    new Set(
      entry.calls.flatMap(effectsOf).flatMap((effect) => INDEXES[game].sounds[effect]?.in ?? []),
    );
  const pressOf = (game, entry, bank) =>
    pressVoices(
      {
        sounds: INDEXES[game],
        bank: BANKS[game][bank],
        calls: entry.calls.map(heldThrough(game, entry, bank)),
      },
      rolls([0]),
      heldFor(INDEXES[game], bank),
    ).voices.map((v) => [...drawnOf(v), v.left, v.right, v.wet]);
  const alike = [];
  for (const [game, types] of Object.entries(pub("soundcards.json")))
    for (const [type, { sounds: entries }] of Object.entries(types))
      for (const entry of entries.filter((e) => e.alike)) {
        const other = entries.find((e) => e.id === entry.alike);
        const both = [...banksOf(game, entry)].filter((bank) => banksOf(game, other).has(bank));
        for (const bank of both)
          assert.deepEqual(pressOf(game, entry, bank), pressOf(game, other, bank), bank);
        alike.push(`${game} ${type} ${entry.id} ${both.length}`);
      }
  assert.deepEqual(alike, [
    "AO AbeStart falls-to-his-death 11",
    "AO AbeStart leaps 11",
    "AO AbeStart lands 11",
    "AO AbeStart teeters 11",
    "AO AbeStart climbs-up 11",
    "AO AbeStart pushes-a-wall 11",
    "AO AbeStart heaves-onto-the-elum 11",
    "AO AbeStart heaves-off-the-elum 11",
    "AO AbeStart drops-off-the-elum 2",
    "AO BirdPortal as-it-opens-to-let-abe-out 11",
    "AO Mudokon falls-dead 9",
    "AO Mudokon falls-dead-in-rupture-farms 11",
    "AO Mudokon hits-the-floor-dead 11",
    "AO Mudokon leaps 11",
    "AO Mudokon knocked-back-in-rupture-farms 11",
    "AO Mudokon says-hello-back 12",
    "AO Mudokon chants-again-crouched 5",
    "AO Paramite turns 2",
    "AO Slig falls-to-its-death 8",
    "AO Slig knocked-back-in-rupture-farms 11",
    "AO Slig hits-the-floor-knocked-back 11",
    "AO Slig cries-help-taken-over 8",
    "AO Slog growls-over-its-food 5",
    "AO Slog barks-angrily 5",
    "AO Slog raises-its-head 5",
    "AO bullet hits-from-behind 10",
    "AO pause menu goes-on 11",
    "AO shrykull roars-over 3",
    "AO elum falls-to-its-death 2",
    "AE AbeStart screams-shot 14",
    "AE AbeStart leaps 14",
    "AE AbeStart lands 14",
    "AE AbeStart teeters 14",
    "AE AbeStart climbs-up 14",
    "AE AbeStart pushes-a-wall 0",
    "AE BirdPortal as-it-opens-to-let-abe-out 13",
    "AE Mudokon leaps 14",
    "AE Paramite turns 2",
    "AE Slig falls-to-its-death 11",
    "AE Slog growls-over-its-food 6",
    "AE Slog barks-angrily 6",
    "AE Slog raises-its-head 6",
    "AE Slog growls-giving-chase 6",
    "AE Slog wakes-up 6",
    "AE pause menu goes-on 14",
    "AE shrykull roars-over 4",
    "AE Fleech climbs 6",
    "AE Fleech snores-in-hanging 5",
    "AE Fleech snores-out-hanging 5",
  ]);
});

test("soundmix: a press keys a held call's voices off at its hold and a re-keyed one's at its interval, starts a call's made frames into its moment that many in, each voice drawn at its own pitch with its envelope as far as it sounds", () => {
  const sounds = INDEXES.AO,
    bank = BANKS.AO.E1SNDFX;
  const held = { routine: "plain", effect: "HintFly", volume: 30, pitch: 0, hold: 300 };
  const [voice] = pressVoices({ sounds, bank, calls: [held] }, rolls([0])).voices;
  const [rekeyed] = pressVoices(
    { sounds, bank, calls: [{ ...held, hold: undefined, rekey: 5 }] },
    rolls([0]),
  ).voices;
  const [plain] = pressVoices(
    { sounds, bank, calls: [{ ...held, hold: undefined, tick: 4 }] },
    rolls([0]),
  ).voices;
  assert.deepEqual(
    [voice.off, rekeyed.off, plain.off, voice.rate, plain.start, voice.start ?? null],
    [441000, 7350, null, 1, 5880, null],
  );
  const bytes = bytesOf(voice.file);
  const { pitch, adsr1, adsr2, off } = rekeyed;
  assert.deepEqual(
    [...pressFrames(rekeyed, bytes)],
    [...heard(bytes, pitch, adsr1, adsr2, lasting(bytes, pitch, adsr1, adsr2, off), 0, off)],
  );
  assert.equal(pressFrames(voice, bytes).length, lasting(bytes, pitch, adsr1, adsr2));
  // a body that goes round, which only a key-off ends
  const round = new Uint8Array([0, 6, ...new Array(14).fill(0), 0, 3, ...new Array(14).fill(0)]);
  const looped = { ...voice, pitch: 0x1000, off: null };
  assert.throws(() => pressFrames(looped, round), /never ends/);
  assert.equal(pressFrames({ ...looped, off: 1470 }, round).length, 1484);
  // the longest hold a card may carry, keyed off on every shipped tone that goes round, dies away
  // within the minute a voice is followed for
  const looping = Object.values(BANKS).flatMap((files) =>
    Object.values(files).flatMap(({ tones }) => tones.filter((tone) => tone.repeat)),
  );
  assert.ok(looping.length > 0);
  for (const { adsr1, adsr2 } of looping)
    assert.notEqual(lasting(round, 0x1000, adsr1, adsr2, 1500 * 1470), null, `${adsr1} ${adsr2}`);
});

test("soundmix: a press of a call at two sides plays what the player at two sides keys, a class's routine's among them, and a pitch picked by a byte the value the byte names after the volume's roll", () => {
  const bank = BANKS.AO.E1SNDFX;
  const sided = [{ routine: "sided", effect: "RedTick", left: 90, right: 15, pitch: 0 }];
  assert.deepEqual(pressed(sided, rolls([0])), [
    { effect: "RedTick", tick: 0, volume: 0, pitch: null, sides: [90, 15] },
  ]);
  const growl = { routine: "slog", word: 2, effect: "slog/2", left: 90, right: 15, pitch: -4 };
  const speech = { routine: "voice", word: 3, effect: "voice/3", volume: 127, pitch: 300 };
  assert.deepEqual(pressed([growl, speech], rolls([0])), [
    { effect: "slog/2", tick: 0, volume: 0, pitch: -4, sides: [90, 15] },
    { effect: "voice/3", tick: 0, volume: 127, pitch: 300 },
  ]);
  const [voice] = voices(pressed(sided, rolls([0])), INDEXES.AO, bank);
  const [want] = keyedSides(INDEXES.AO, "RedTick", bank, 90, 15);
  const { rate, left, right } = sounded(want, INDEXES.AO.volume);
  assert.deepEqual(
    [voice.file, voice.rate, voice.left, voice.right],
    [want.file, rate, left, right],
  );
  assert.ok(voice.left > voice.right);
  const said = [
    {
      routine: "pitched",
      effect: "RedTick",
      volume: [110, 127],
      pitch: { of: [200, 328, 456, 584] },
    },
  ];
  assert.deepEqual(
    [
      [5, 6],
      [17, 3],
      [0, 4],
    ].map((dice) => pressed(said, rolls(dice)).map((c) => [c.volume, c.pitch])),
    [[[115, 456]], [[127, 584]], [[110, 200]]],
  );
});

test("soundmix: a press of a call of the player of a note with no row plays what that player keys of its note in the bank its record names and in no other, its volume held from 10 where Exoddus's mono player holds one from 1, keyed off at its hold and heard at the depth of the bank it sounds through", () => {
  const bank = BANKS.AE.MINES;
  const { program, note } = INDEXES.AE.sounds.LCDScreen;
  const hum = { bank: "MINES", program, note, in: ["MINES"], silent: [], recordings: [["MINES"]] };
  const sounds = { ...INDEXES.AE, sounds: { ...INDEXES.AE.sounds, "note/hum": hum } };
  const call = { call: "f@8", routine: "note", effect: "note/hum", volume: 3, hold: 60 };
  assert.deepEqual(pressed([call], rolls([0])), [
    { effect: "note/hum", tick: 0, volume: 3, pitch: null },
  ]);
  const request = { sounds, bank, calls: [call], through: "BARRACKS" };
  const press = pressVoices(request, rolls([0]));
  const want = keyedLone(sounds, bank, hum, 3);
  assert.ok(want.length > 0);
  assert.deepEqual(
    press.voices.map((v) => [v.file, v.pitch, v.left, v.right, v.off]),
    want.map((v) => {
      const { left, right } = sounded(v, sounds.volume);
      return [v.file, v.pitch, left, right, (60 * HERTZ) / LOGIC_FPS];
    }),
  );
  const [mono] = keyed(sounds, "LCDScreen", bank, 3);
  assert.ok(press.voices[0].left > sounded(mono, sounds.volume).left, "the mono player's at 3");
  const unheld = { effect: "note/none", volume: 90, pitch: null };
  assert.deepEqual(voices([unheld], sounds, bank), [], "a note the index does not carry");
  const heard = { effect: "note/hum", volume: 3, pitch: null };
  assert.deepEqual(
    voices([heard], sounds, BANKS.AE.FEECO),
    [],
    "in a bank keying its note, not its own",
  );
  assert.deepEqual(press.reverb, pressReverb(sounds, "BARRACKS"));
  assert.notDeepEqual(press.reverb, pressReverb(sounds, "MINES"));
  assert.deepEqual(
    pressVoices({ ...request, through: undefined }, rolls([0])).reverb,
    pressReverb(sounds, "MINES"),
    "its own bank's, where it sounds through no other",
  );
});

test("soundmix: a press asks a call made for an object drawn at half scale as the game's player asks it of such an object", () => {
  const voiced = (game, bank, call) =>
    pressVoices(
      { sounds: INDEXES[game], bank: BANKS[game][bank], calls: [call] },
      rolls([0]),
    ).voices.map((v) => [v.file, v.left, v.right]);
  for (const [game, bank, effect, volume] of [
    ["AE", "MINES", "SecurityOrb", 35],
    ["AE", "MINES", "SecurityOrb", 0],
    ["AO", "E1SNDFX", "RedTick", 35],
    ["AO", "E1SNDFX", "RedTick", 0],
  ]) {
    const call = { call: "f@8", routine: "pitched", effect, volume, pitch: 720 };
    const halved = asked(INDEXES[game], effect, volume, true);
    const said = `${game} ${effect} at ${volume}`;
    assert.deepEqual(
      voiced(game, bank, { ...call, half: true }),
      voiced(game, bank, { ...call, volume: halved }),
      said,
    );
  }
  const sided = {
    call: "f@9",
    routine: "sided",
    effect: "SecurityOrb",
    left: 90,
    right: 30,
    pitch: 0,
  };
  const [left, right] = askedSides(90, 30, true);
  assert.deepEqual(
    voiced("AE", "MINES", { ...sided, half: true }),
    voiced("AE", "MINES", { ...sided, left, right }),
  );
});

test("soundmix: a press of a sound at a record's field takes the default a card opened from no record voices it at", () => {
  const hum = { call: "f@8", routine: "voice", word: 3, effect: "HintFly", volume: 127 };
  const pitch = { field: "voice_pitch", else: 222 };
  const entry = { id: "hums", label: "As it hums", group: "Humming", calls: [{ ...hum, pitch }] };
  const lines = pressLines({ AO: { HintFly: { sounds: [entry] } } }).map(JSON.parse);
  assert.ok(lines.length);
  for (const line of lines) assert.deepEqual(line[5], [[127, 222]], line[3]);
});

// sequences made up, played in Oddysee's Stock Yards bank: a note of four tones, two of one tone
// sharing a body, one keyed off in the blank it is keyed in, one of a body that goes round and a burst
// of 26 more that fills the pool, keyed off a blank after its last, then two more once the pool has let
// its voices go; a loop of two notes; and the burst keyed off in the blank its last note took a
// sounding voice's place in
const TUNES = {
  tune: "705145530000000101e007a120040200c00200c10400c20900c30d00c40c00903c641091247010912570109227500092270010933c7f1094285a0494295b04942a5c04942c5d0494285e0494295f04942a6004942c61049428620494296304942a6404942c65049428660494296704942a6804942c690494286a0494296b04942a6c04942c6d0494286e0494296f04942a7004942c71049428720494297310903c00009124000091250000933c00029428000294290002942a0002942c00029428000294290002942a0002942c00029428000294290002942a0002942c00029428000294290002942a0002942c00029428000294290002942a0002942c00029428000294290002942a0002942c000294280002942900836091246410912664409124000091260000ff2f0000",
  loop: "705145530000000101e007a120040200c10400912464289124000091265a2891260000ff2f0000",
  refused:
    "705145530000000101e007a120040200c00200c10400c20900c30d00c40c00903c641091247010912570109227500092270010933c7f1094285a0494295b04942a5c04942c5d0494285e0494295f04942a6004942c61049428620494296304942a6404942c65049428660494296704942a6804942c690494286a0494296b04942a6c04942c6d0494286e0494296f04942a7004942c71049428720494297304903c00009124000091250000933c00029428000294290002942a0002942c00029428000294290002942a0002942c00029428000294290002942a0002942c00029428000294290002942a0002942c00029428000294290002942a0002942c00029428000294290002942a0002942c000294280002942900836091246410912664409124000091260000ff2f0000",
};
// [how many voices a press of each plays, the digest of a line a voice]
const SEQUENCED = {
  tune: [35, "10aa9d4e32e581783afdd02685b5d7a9cfc91a39"],
  loop: [13, "839a639c42f36bcce33afaebfab65f3b73cb10f5"],
};

test("soundmix: a press of a sequence keys each tone of each note in the place a pool of its own gives it at the blank the sequencer keys it at, keyed off at its note's key-off or the sequence's and cut where a later tone takes its place, as the console does", () => {
  const bank = BANKS.AO.E1SNDFX;
  const held = new Map(bank.tones.map(({ file }) => [file, bytesOf(file)]));
  const played = (name, call) =>
    pressSequence(INDEXES.AO, bank, Buffer.from(TUNES[name], "hex"), call, held).map((v) =>
      JSON.stringify([...Object.values(v), pressFrames(v, held.get(v.file)).length]),
    );
  for (const [name, call] of [
    ["tune", { sides: [127, 127], repeat: 1 }],
    ["loop", { sides: [5, 200], repeat: 0, hold: 15 }],
  ]) {
    const lines = played(name, call);
    const sha = createHash("sha1").update(lines.join("\n")).digest("hex");
    assert.deepEqual([lines.length, sha], SEQUENCED[name], name);
  }
  assert.throws(
    () => played("refused", { sides: [127, 127], repeat: 1 }),
    /a note keyed off in the blank it took a sounding voice's place in/,
  );
});

test("soundmix: a press refuses a sequence played past the minute it follows a sequence through, and plays one stopped at its end", () => {
  const bank = BANKS.AO.E1SNDFX;
  const held = new Map(bank.tones.map(({ file }) => [file, bytesOf(file)]));
  const loop = Buffer.from(TUNES.loop, "hex");
  const ticks = 60 * LOGIC_FPS;
  const held_ = (hold) => ({ sides: [127, 127], repeat: 0, hold });
  assert.ok(pressSequence(INDEXES.AO, bank, loop, held_(ticks), held).length > 0);
  assert.throws(
    () => pressSequence(INDEXES.AO, bank, loop, held_(ticks + 1), held),
    /a sequence that plays past a minute/,
  );
});

test("soundmix: a press asks of a call of a sequence's player its sequence, its sides, rolled once for both where they are a roll, or none for its table's volume, its times and its hold", () => {
  const dice =
    (...bytes) =>
    () => {
      assert.ok(bytes.length, "no roll past the press's own");
      return bytes.shift();
    };
  const plain = { routine: "seq", effect: "seq/TUNE", repeat: 1 };
  const asked = { effect: "seq/TUNE", tick: 0, sides: null, repeat: 1, hold: null };
  assert.deepEqual(pressed([plain], dice()), [asked]);
  assert.deepEqual(pressed([{ ...plain, repeat: 0, hold: 300 }], dice()), [
    { ...asked, repeat: 0, hold: 300 },
  ]);
  const sided = { ...plain, routine: "seqsides", left: 90, right: 60 };
  assert.deepEqual(pressed([sided], dice()), [{ ...asked, sides: [90, 60] }]);
  const rolled = { ...sided, left: [80, 100], right: [80, 100] };
  assert.deepEqual(pressed([rolled], dice(7)), [{ ...asked, sides: [87, 87] }]);
  const classed = { routine: "voice", word: 1, effect: "seq/TUNE", repeat: 1, volume: 127 };
  assert.deepEqual(pressed([classed], dice()), [{ ...asked, sides: [127, 127] }]);
});

// an index with sequences of its own, a sequence of the test's own keyed in Oddysee's Stock Yards bank
const sequenced = (more) => ({
  ...INDEXES.AO,
  sounds: {
    ...INDEXES.AO.sounds,
    "seq/TUNE": { file: "made/tune.seq", volume: 100, in: ["E1SNDFX"], silent: [], recordings: [] },
    ...more,
  },
});

test("soundmix: a press of a call of a sequence's player plays its schedule in the bank it is voiced in, at its table's volume where the call gives no sides, each voice drawn at its own pitch at the gains of its sides under the game's main volume and started from its call's frame, and nothing in a bank its index says nothing of", () => {
  const sounds = { ...sequenced({}), volume: 100 };
  const bank = BANKS.AO.E1SNDFX;
  const tune = Buffer.from(TUNES.tune, "hex");
  const held = new Map([
    ["made/tune.seq", tune],
    ...bank.tones.map(({ file }) => [file, bytesOf(file)]),
  ]);
  const call = { routine: "seq", effect: "seq/TUNE", repeat: 1, tick: 3 };
  const { voices: played } = pressVoices({ sounds, bank, calls: [call] }, () => 0, held);
  const schedule = pressSequence(sounds, bank, tune, { sides: [100, 100], repeat: 1 }, held);
  assert.ok(schedule.length > 20);
  assert.deepEqual(
    played,
    schedule.map((v) => {
      const { file, pitch, adsr1, adsr2, off, cut } = v;
      const { left, right } = sounded(v, sounds.volume);
      const start = v.start + (3 * HERTZ) / LOGIC_FPS;
      const lasts = lasting(held.get(file), pitch, adsr1, adsr2, off);
      const frames = lasts === null ? cut : cut === null ? lasts : Math.min(lasts, cut);
      return {
        file,
        pitch,
        adsr1,
        adsr2,
        off,
        cut,
        start,
        frames,
        rate: 1,
        left,
        right,
        wet: v.reverb,
      };
    }),
  );
  const ml = { sounds, bank: BANKS.AO.MLSNDFX, calls: [call] };
  assert.deepEqual(pressVoices(ml, () => 0, held).voices, []);
});

test("soundmix: a press's voice is drawn for the frames its press found it sounds for, its envelope run once for the draw", () => {
  const bank = BANKS.AO.E1SNDFX;
  const held = new Map(bank.tones.map(({ file }) => [file, bytesOf(file)]));
  const calls = [{ routine: "plain", effect: "HintFly", volume: 50, pitch: 0 }];
  const [voice] = pressVoices({ sounds: INDEXES.AO, bank, calls }, () => 0, held).voices;
  const bytes = held.get(voice.file);
  assert.equal(voice.frames, lasting(bytes, voice.pitch, voice.adsr1, voice.adsr2, voice.off));
  assert.equal(pressFrames(voice, bytes).length, voice.frames);
  assert.equal(pressFrames({ ...voice, frames: 100 }, bytes).length, 100);
  const { frames, ...told } = voice;
  assert.equal(pressFrames(told, bytes).length, frames, "a voice its press found nothing of");
});

test("soundmix: a press's schedule is worked out a slice of the clock at a time at the pace it is handed, and given up once its press no longer stands", async () => {
  const sounds = INDEXES.AO;
  const bank = BANKS.AO.F2SNDFX;
  const [hubs] = pub("soundcards.json").AO.Door.sounds.filter((e) => e.id === "opens-for-its-hubs");
  const request = { sounds, bank, calls: hubs.calls };
  const files = new Map();
  const load = (file) => {
    if (!files.has(file)) files.set(file, bytesOf(file));
    return Promise.resolve(files.get(file));
  };
  const whole = await pressTold(request, () => 0, load);
  let now = 0;
  let turns = 0;
  const pace = (live) => ({
    turn: () => (turns++, Promise.resolve()),
    clock: () => now++,
    live,
  });
  assert.deepEqual(
    await pressTold(
      request,
      () => 0,
      load,
      null,
      pace(() => true),
    ),
    whole,
  );
  assert.ok(whole.voices.length > 100 && turns > 30, `${turns} turns`);
  const ran = now;
  turns = 0;
  assert.equal(
    await pressTold(
      request,
      () => 0,
      load,
      null,
      pace(() => turns < 3),
    ),
    null,
  );
  assert.equal(turns, 3);
  assert.ok(now - ran < 40, "work given up at its third turn");
});

test("soundmix: a press keys its calls' rows and its sequences' notes in one pool of the library's 24 voices, a row's voice taking a place a note would have", () => {
  const sounds = sequenced({});
  const bank = BANKS.AO.E1SNDFX;
  const tune = Buffer.from(TUNES.tune, "hex");
  const held = new Map([
    ["made/tune.seq", tune],
    ...bank.tones.map(({ file }) => [file, bytesOf(file)]),
  ]);
  const tick = { routine: "plain", effect: "RedTick", volume: 35, pitch: 0 };
  const tune_ = { routine: "seq", effect: "seq/TUNE", repeat: 1 };
  const { voices: both } = pressVoices({ sounds, bank, calls: [tick, tune_] }, () => 0, held);
  const { voices: alone } = pressVoices({ sounds, bank, calls: [tune_] }, () => 0, held);
  const spans = both.map((v) => [
    v.start ?? 0,
    (v.start ?? 0) + pressFrames(v, held.get(v.file)).length,
  ]);
  assert.ok(atOnce(spans) <= VOICES);
  assert.notDeepEqual(
    both.slice(1),
    alone,
    "the tick's voice holds a place the tune's notes take alone",
  );
});

test("soundmix: a press asks a loader for the file of each sequence it plays in its bank, once, two sequences each its own, then for the bodies it keys there, its sequences' notes' and its rows', and plays nothing where one does not come", async () => {
  const sounds = sequenced({
    "seq/LOOP": { file: "made/loop.seq", volume: 90, in: ["E1SNDFX"], silent: [], recordings: [] },
    "seq/NONE": { file: null, volume: 90, in: [], silent: ["E1SNDFX"], recordings: [] },
    "seq/AWAY": { file: "made/away.seq", volume: 90, in: ["MLSNDFX"], silent: [], recordings: [] },
  });
  const bank = BANKS.AO.E1SNDFX;
  const tune = Buffer.from(TUNES.tune, "hex");
  const calls = [
    { routine: "seq", effect: "seq/TUNE", repeat: 1 },
    { routine: "seq", effect: "seq/TUNE", repeat: 1, tick: 300 },
    { routine: "seq", effect: "seq/LOOP", repeat: 1, tick: 600 },
    { routine: "seq", effect: "seq/NONE", repeat: 1 },
    { routine: "seq", effect: "seq/AWAY", repeat: 1 },
    { routine: "plain", effect: "HintFly", volume: 50, pitch: 0 },
  ];
  const files = new Map([
    ["made/tune.seq", tune],
    ["made/loop.seq", Buffer.from(TUNES.loop, "hex")],
  ]);
  for (const { file } of bank.tones) files.set(file, bytesOf(file));
  const loader = (lacking = null) => {
    const asks = [];
    const load = (file) => (
      asks.push(file),
      Promise.resolve(file === lacking ? null : files.get(file))
    );
    return { asks, load };
  };
  const keyed = [
    "2/60",
    "4/36",
    "4/37",
    "9/39",
    "13/60",
    "12/40",
    "12/41",
    "12/42",
    "12/44",
    "4/38",
  ];
  const hum = INDEXES.AO.sounds.HintFly;
  const bodies = new Set(
    [...keyed, `${hum.program}/${hum.note}`].flatMap((key) =>
      bank.keys[key].map((at) => bank.tones[at].file),
    ),
  );
  {
    const { asks, load } = loader();
    const told = await pressTold({ sounds, bank, calls }, () => 0, load);
    const held = new Map(asks.map((file) => [file, files.get(file)]));
    assert.deepEqual(
      told,
      pressVoices({ sounds, bank, calls }, () => 0, held),
    );
    assert.deepEqual(asks.slice(0, 2), ["made/tune.seq", "made/loop.seq"]);
    assert.deepEqual(new Set(asks.slice(2)), bodies);
    assert.equal(asks.length, new Set(asks).size);
  }
  const { asks, load } = loader();
  const plain = [calls.at(-1)];
  const told = await pressTold({ sounds, bank, calls: plain }, () => 0, load);
  const held = new Map(asks.map((file) => [file, files.get(file)]));
  assert.deepEqual(
    told,
    pressVoices({ sounds, bank, calls: plain }, () => 0, held),
  );
  const hummed = bank.keys[`${hum.program}/${hum.note}`].map((at) => bank.tones[at].file);
  assert.deepEqual(
    new Set(asks),
    new Set(hummed),
    "a press of no sequence asks for its rows' alone",
  );
  const body = [...bodies][3];
  for (const [lacking, asked] of [
    ["made/tune.seq", 2],
    [body, 2 + bodies.size],
  ]) {
    const { asks, load } = loader(lacking);
    assert.equal(await pressTold({ sounds, bank, calls }, () => 0, load), null, lacking);
    assert.equal(asks.length, asked, lacking);
  }
});

test("soundmix: a press whose sequence's file did not come asks for the index again and is told the map has been updated where the new index names another file for it, and nothing where it names the same or none comes", async () => {
  const sounds = sequenced({});
  const bank = BANKS.AO.E1SNDFX;
  const calls = [{ routine: "seq", effect: "seq/TUNE", repeat: 1 }];
  const renamed = sequenced({
    "seq/TUNE": { ...sounds.sounds["seq/TUNE"], file: "made/tune2.seq" },
  });
  for (const [fresh, told] of [
    [renamed, { why: "updated" }],
    [sounds, null],
    [null, null],
  ]) {
    const asked = [];
    const refresh = (held) => (asked.push(held), Promise.resolve(fresh));
    const load = () => Promise.resolve(null);
    assert.deepEqual(await pressTold({ sounds, bank, calls }, () => 0, load, refresh), told);
    assert.deepEqual(asked, [sounds]);
  }
});

test("soundmix: a press whose body did not come asks for the index again and is told the map has been updated where the new index names another file for its bank, and nothing where it names the same or none comes", async () => {
  const sounds = INDEXES.AO;
  const bank = BANKS.AO.E1SNDFX;
  const calls = [{ routine: "plain", effect: "HintFly", volume: 50, pitch: 0 }];
  const renamed = {
    ...sounds,
    banks: { ...sounds.banks, E1SNDFX: "sounds/ao/banks/E1SNDFX.new.json" },
  };
  for (const [fresh, told] of [
    [renamed, { why: "updated" }],
    [sounds, null],
    [null, null],
  ]) {
    const asked = [];
    const refresh = (held) => (asked.push(held), Promise.resolve(fresh));
    const load = () => Promise.resolve(null);
    assert.deepEqual(await pressTold({ sounds, bank, calls }, () => 0, load, refresh), told);
    assert.deepEqual(asked, [sounds]);
  }
});
