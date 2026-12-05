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
  voices,
} from "../../public/js/chrome/soundmix.js";
import { LOGIC_FPS, PREVIEW_GAIN, REVERB_GAIN } from "../../public/js/config.js";
import { HERTZ, heard, lasting } from "../../public/js/engine/spu.js";
import { keyedSides, sounded, tones } from "../../public/js/engine/voice.js";
import { isDemoPath } from "../../public/js/model/demo.js";
import { bankOf, effectsOf } from "../../public/js/model/soundcards.js";

const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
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
// an effect, and the pitch's, a span past a byte taking two, the signed number of the span below and
// above, and a pick of values the byte naming the last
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
const ends = ({ effect, before, volume, left, pitch }) => [
  ...(effect.parted === undefined ? [] : [spanned(before.at(-1))]),
  ...(effect.roll ? [picks(effect.roll)] : []),
  ...[volume ?? left].filter(ranged).map(spanned),
  ...(effect.of && effect.parted === undefined ? [picks(effect.of)] : []),
  ...[pitch].filter(ranged).map(spanned),
  ...(pitch?.of ? [picks(pitch.of)] : []),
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
// played through the bank, a median stroke its number, and a pitch a record's field holds at the
// default a card opened from no record voices it at
function heldThrough(game, entry, bank) {
  const keys = data[game].levels.flatMap((lvl) =>
    lvl.paths
      .filter((path) => !isDemoPath(path) && bankOf(INDEXES[game], lvl, path) === bank)
      .map((path) => (path.section ? `${lvl.short} ender` : lvl.short)),
  );
  return (made) => {
    const call = made.pitch?.field ? { ...made, pitch: made.pitch.else } : made;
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
        const rolled = entry.calls.flatMap(ends);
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
            assert.ok(atOnce(spans) <= VOICES, `${where}: more voices at once than the library's`);
            lines.push(JSON.stringify([game, type, id, bank, dice, asked, voiced]));
          }
      }
  return lines;
}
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
const PRESSED = "c5736981bead1c9829d35f8abf54cda73c5ec2e9";
// presses chosen for what they exercise, each told as a line above: the hum at either end of its
// rolls, in a bank that plays the long body and in the one that plays the short, a tick sent to the
// reverb and one kept dry, Exoddus's blip, which asks for its row's own volume, a fire held for its
// hold and its release, and Exoddus's claw's hum keyed off at the orb's interval
// prettier-ignore
const PRESSES = [
  ["AO", "HintFly", "circling", "E1SNDFX", [0, 0], [[18, -127]], [["sounds/ao/e65f2a6fe42f.vb", 966, 33023, 57312, null, 16691, "31b1a57031413f9f6d997fb3ab9ad864af14028b", 0.020079340785741806, 0.020079340785741806, true]]],
  ["AO", "HintFly", "circling", "E1SNDFX", [6, 254], [[24, 127]], [["sounds/ao/e65f2a6fe42f.vb", 1080, 33023, 57312, null, 14929, "4e4abe28de65c9df0f7baeaf7152deb0b1f58dd1", 0.0357033871114254, 0.0357033871114254, true]]],
  ["AO", "HintFly", "spelling", "MLSNDFX", [6], [[30, null]], [["sounds/ao/70dce2fd71b6.vb", 1024, 33023, 57312, null, 15521, "890c0580b5abbe2c6abd46a2f7d34ac1bce80ae9", 0.055782727897167206, 0.055782727897167206, true]]],
  ["AO", "UXB", "red", "RFSNDFX", [0], [[35, null]], [["sounds/ao/c26623e8284f.vb", 4096, 33023, 24574, null, 5477, "f123361c2296514dd9911abe2ddb9c52e4333966", 0.047055233269929886, 0.047055233269929886, true]]],
  ["AO", "UXB", "green", "E1SNDFX", [0], [[35, null]], [["sounds/ao/98d040cbc914.vb", 8192, 33023, 24547, null, 3117, "601bc0018401d9da1e07041add0869041c447b27", 0.07592310011386871, 0.07592310011386871, false]]],
  ["AE", "MotionDetector", "laser-stop", "MINES", [0], [[0, null]], [["sounds/ae/546ddd396871.vb", 525, 33023, 24523, null, 28744, "dbd565fa7b4c36179cab738b15334fcb15c10b9d", 0.15498138964176178, 0.15498138964176178, true]]],
  ["AO", "BackgroundAnimation", "its-fires-roar", "E1SNDFX", [0], [[0, -1]], [["sounds/ao/6838df052829.vb", 1020, 33023, 57328, 441000, 797186, "057484ef9d125e404bcbe561f32d65b5a66eb1ef", 0.2618858702480793, 0.2618858702480793, false]]],
  ["AE", "SecurityClaw", "as-it-hums", "BONEWERK", [0], [[55, 700]], [["sounds/ae/bd716604cb49.vb", 262, 33023, 52907, 19110, 28426, "dcd43fd062054c99983e2613b2de3843c056198f", 0.3409590572118759, 0.3409590572118759, true]]],
];

test("soundmix: a press plays each sound of the catalogue in every bank that keys it as the voice law has the call it rolls, its bus at the card's level, as a digest of a line a press", () => {
  const lines = pressLines(pub("soundcards.json"));
  assert.equal(createHash("sha1").update(lines.join("\n")).digest("hex"), PRESSED);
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

// the output volume a press in each of a game's banks is heard through the reverb at
const DEPTHS = {
  AO: {
    D1SNDFX: 0x1020,
    D2ENDER: 0x172e,
    D2SNDFX: 0x172e,
    E1SNDFX: 0x1020,
    E2SNDFX: 0x172e,
    F1SNDFX: 0x1020,
    F2ENDER: 0x172e,
    F2SNDFX: 0x172e,
    MLSNDFX: 0x172e,
    OPTSNDFX: 0x1020,
    RFENDER: 0x1020,
    RFSNDFX: 0x1020,
  },
  AE: {
    BAENDER: 0x1830,
    BARRACKS: 0x1830,
    BONEWERK: 0x2040,
    BRENDER: 0x1020,
    BREWERY: 0x2040,
    BWENDER: 0x2040,
    FEECO: 0x2040,
    FEENDER: 0x2040,
    MINES: 0x2040,
    NECRUM: 0x1830,
    OPTION: 0x1020,
    PARVAULT: 0x2040,
    PVENDER: 0x2040,
    SCRVAULT: 0x2040,
    SVENDER: 0x2040,
  },
};
const MAINS = { AO: 0x3fff / 0x4000, AE: 0x3264 / 0x4000 };

test("soundmix: a press is heard through its game's preset at the depth the levels that load its bank name, under the main volume its voices carry, at its share and kept under its game and bank", () => {
  for (const [game, sounds] of Object.entries(INDEXES)) {
    const heardAt = Object.fromEntries(
      Object.keys(BANKS[game]).map((bank) => {
        const reverb = pressReverb(sounds, bank, 0.5);
        assert.deepEqual(
          [reverb.key, reverb.registers, reverb.start, reverb.main, reverb.share],
          [`${game}/${bank}`, sounds.reverb.registers, sounds.reverb.start, MAINS[game], 0.5],
          bank,
        );
        assert.equal(reverb.volumes[0], reverb.volumes[1], bank);
        return [bank, reverb.volumes[0]];
      }),
    );
    assert.deepEqual(heardAt, DEPTHS[game], game);
  }
});

test("soundmix: a card's sound is heard at the game's own share of the reverb, as shipped", () => {
  assert.equal(REVERB_GAIN, 1);
});

test("soundmix: a press is heard through its reverb at the shipped share, in every bank of both games", () => {
  for (const [game, sounds] of Object.entries(INDEXES))
    for (const [bank, file] of Object.entries(BANKS[game]))
      assert.deepEqual(
        pressVoices({ sounds, bank: file, calls: [] }, rolls([0])).reverb,
        pressReverb(sounds, bank, REVERB_GAIN),
        bank,
      );
});

test("soundmix: a press is heard through no reverb at a share of none, nor where the index carries no preset or the levels that load its bank name no one depth", () => {
  for (const [game, sounds] of Object.entries(INDEXES))
    for (const bank of Object.keys(BANKS[game]))
      assert.equal(pressReverb(sounds, bank, 0), null, bank);
  const sounds = INDEXES.AO;
  assert.equal(pressReverb({ ...sounds, reverb: undefined }, "E1SNDFX", 1), null);
  assert.equal(pressReverb(sounds, undefined, 1), null, "a bank's file of no bank");
  const levels = { ...sounds.levels, R1: { ...sounds.levels.R1, bank: "E1SNDFX", reverb: 23 } };
  assert.equal(pressReverb({ ...sounds, levels }, "E1SNDFX", 1), null, "two depths for one bank");
  assert.equal(pressReverb(sounds, "E1SNDFX", 1).key, "AO/E1SNDFX");
});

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
    "AO Paramite turns 2",
    "AO Slig falls-to-its-death 8",
    "AO Slig knocked-back-in-rupture-farms 11",
    "AO Slig hits-the-floor-knocked-back 11",
    "AO Slig cries-help-taken-over 8",
    "AO Slog growls-over-its-food 5",
    "AO Slog barks-angrily 5",
    "AO Slog raises-its-head 5",
    "AO bullet hits-from-behind 10",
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
      return { file, pitch, adsr1, adsr2, off, cut, start, rate: 1, left, right, wet: v.reverb };
    }),
  );
  const ml = { sounds, bank: BANKS.AO.MLSNDFX, calls: [call] };
  assert.deepEqual(pressVoices(ml, () => 0, held).voices, []);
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

test("soundmix: a press asks a loader for the file of each sequence it plays in its bank, once, two sequences each its own, then for the bodies it keys there, its sequences' notes' and its rows', and plays nothing where one does not come, a press of no sequence told at once", async () => {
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
  const told = pressTold({ sounds, bank, calls: plain }, () => 0, load);
  assert.deepEqual(
    told,
    pressVoices({ sounds, bank, calls: plain }, () => 0),
  );
  assert.deepEqual(asks, [], "a press of no sequence is told at once, asking for nothing");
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

test("soundmix: a press asks for the bodies of both laps of a sequence the emit keys where its call plays it more than once or for good, and of its first alone where once", async () => {
  const sounds = {
    ...INDEXES.AO,
    sounds: { "seq/LAPS": { file: "made/laps.seq", volume: 127, in: ["E1SNDFX"], silent: [] } },
  };
  const bank = {
    ...BANKS.AO.E1SNDFX,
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
  const sounds = sequenced({});
  const bank = BANKS.AO.E1SNDFX;
  const calls = [{ routine: "seq", effect: "seq/TUNE", repeat: 1 }];
  const renamed = {
    ...sounds,
    banks: { ...sounds.banks, E1SNDFX: "sounds/ao/banks/E1SNDFX.new.json" },
  };
  const tune = Buffer.from(TUNES.tune, "hex");
  for (const [fresh, told] of [
    [renamed, { why: "updated" }],
    [sounds, null],
    [null, null],
  ]) {
    const asked = [];
    const refresh = (held) => (asked.push(held), Promise.resolve(fresh));
    const load = (file) => Promise.resolve(file === "made/tune.seq" ? tune : null);
    assert.deepEqual(await pressTold({ sounds, bank, calls }, () => 0, load, refresh), told);
    assert.deepEqual(asked, [sounds]);
  }
});
