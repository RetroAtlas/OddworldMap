import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { HERTZ } from "../../public/js/engine/spu.js";
import {
  asked,
  askedSides,
  balance,
  bend,
  clamp,
  gain,
  keyed,
  keyedLone,
  keyedNote,
  keyedSides,
  main,
  pitch,
  rate,
  repitch,
  sides,
  sounded,
  thirds,
  tones,
} from "../../public/js/engine/voice.js";

const site = new URL("../../public/", import.meta.url);
const load = (file) => JSON.parse(readFileSync(new URL(file, site), "utf8"));
const [AO, AE] = ["ao", "ae"].map((game) => load(`sounds_${game}.json`));
// each game's banks' files, by the bank
const BANKS = Object.fromEntries(
  [AO, AE].map(({ game, banks }) => [
    game,
    Object.fromEntries(Object.entries(banks).map(([bank, file]) => [bank, load(file)])),
  ]),
);
const [E1, MINES] = [BANKS.AO.E1SNDFX, BANKS.AE.MINES];
const ROW = AO.sounds.HintFly;
// an index of a game whose one sound is a row made up, and the file of a bank keying the row the
// tones given
const made = (game, row) => ({ game, sounds: { Row: row } });
const filed = (row, tones) => ({
  tones,
  keys: { [`${row.program}/${row.note}`]: tones.map((_, n) => n) },
});
// the SHA-1 of samples as sixteen bits each, the low byte first
const digest = (samples) =>
  createHash("sha1")
    .update(new Uint8Array(Int16Array.from(samples).buffer))
    .digest("hex");

const tone = (centre = 60, shift = 0, volume = 127, pan = 64) => ({ centre, shift, volume, pan });

test("spu: the pitch table is the model's in either game, a sixteenth of a semitone a half", () => {
  const [sha, first, second, last] = ["2889c76ee1b457b926bd400cca2013ee34139dfc", 4096, 4110, 8162];
  for (const game of ["AO", "AE"]) {
    const table = [];
    for (let note = 60; note < 72; note++)
      for (let shift = 0; shift < 128; shift += 8) table.push(pitch(game, note, tone(60, shift)));
    assert.equal(digest(table), sha, game);
    assert.deepEqual([table[0], table[1], table[191]], [first, second, last], game);
  }
});

test("spu: Oddysee's keyed pitch counts semitones from the tone's centre, kept in sixteen bits, or reads before the table", () => {
  for (const [note, centre, shift, word] of [
    [60, 60, 0, 4096],
    [60, 84, 0, 1024],
    [61, 60, 0, 4339],
    [71, 60, 127, 8162],
    [60, 60, 8, 4110],
    [60, 60, 7, 4096],
    [60, 60, 255, 4323],
    [72, 60, 0, 8192],
    [127, 0, 0, 58368],
    [120, 0, 0, 0],
    [0, 60, 0, 128],
    [0, 120, 0, 4],
    [0, 127, 0, null],
    [59, 120, 0, null],
    [316, 84, 0, 1024],
    [60, 61, 0, 3866],
    [188, 127, 0, 7776],
    [444, 127, 0, 7776],
  ])
    if (word === null) assert.throws(() => pitch("AO", note, tone(centre, shift)), /off its table/);
    else
      assert.equal(
        pitch("AO", note, tone(centre, shift)),
        word,
        `${note} of ${centre} and ${shift}`,
      );
});

test("spu: Exoddus's keyed pitch reads the note, the centre and the shift signed, where Oddysee's reads each as it is", () => {
  for (const [note, centre, shift, ...words] of [
    [60, 60, 0, 4096, 4096],
    [60, 84, 0, 1024, 1024],
    [73, 133, 0, 0, 128],
    [72, 133, 0, 0, null],
    [74, 133, 0, 0, 135],
    [6, 250, 0, 8192, null],
    [0, 250, 0, 5792, null],
    [127, 128, 0, 0, 3866],
    [60, 255, 0, 7776, null],
    [60, 128, 0, 32768, null],
    [84, 84, 7, 4096, 4096],
    [84, 84, 8, 4110, 4110],
    [84, 84, 127, 4323, 4323],
    [84, 84, 128, 4323, 4323],
    [84, 84, 247, 4323, 4323],
    [84, 84, 248, 4323, 4323],
    [84, 84, 249, 4096, 4323],
    [84, 84, 255, 4096, 4323],
    [127, 0, 0, 58368, 58368],
    [128, 60, 0, null, 11424],
    [128, 0, 0, null, 37888],
    [200, 60, 0, null, 10240],
    [255, 60, 0, null, 0],
    [196, 0, 0, 128, 0],
    [316, 84, 0, 1024, 1024],
    [188, 127, 0, null, 7776],
    [0, 127, 0, null, null],
  ])
    ["AE", "AO"].forEach((game, at) => {
      const [word, said] = [words[at], `${game}: ${note} of ${centre} and ${shift}`];
      if (word === null)
        assert.throws(() => pitch(game, note, tone(centre, shift)), /off its table/, said);
      else assert.equal(pitch(game, note, tone(centre, shift)), word, said);
    });
});

test("spu: a changed pitch counts 128ths with the tone's shift, sixteen sixteenths carrying, or reads off the table", () => {
  for (const [note, fine, centre, shift, word] of [
    [60, 7, 84, 0, 1024],
    [60, 8, 84, 0, 1027],
    [60, 127, 84, 0, 1080],
    [59, 126, 84, 0, 1020],
    [60, 0, 60, 255, 4581],
    [60, 127, 60, 255, 4853],
    [71, 127, 60, 255, 9162],
    [70, 127, 60, 255, null],
    [70, 127, 60, 129, null],
    [60, 121, 60, 7, 4339],
    [71, 121, 60, 7, 8192],
    [100, 0, 0, 0, 10240],
    [-257, 127, 127, 0, 4323],
    [500, 0, 60, 0, 38480],
    [65596, 0, 84, 0, 1024],
    [60, 65536, 84, 0, 1024],
    [60, -1, 84, 0, null],
    [0, 0, 61, 0, null],
    [-300, 5, 60, 0, 0],
    [400, 5, 60, 0, 0],
  ])
    if (word === null)
      assert.throws(() => repitch(note, fine, tone(centre, shift)), /off its table/);
    else
      assert.equal(
        repitch(note, fine, tone(centre, shift)),
        word,
        `${note} and ${fine} of ${centre} and ${shift}`,
      );
});

test("spu: a player's pitch is semitones and 128ths above them, one under zero a 128th low", () => {
  for (const [to, semitones, fine] of [
    [0, 0, 0],
    [1, 0, 1],
    [127, 0, 127],
    [128, 1, 0],
    [239, 1, 111],
    [-1, -1, 126],
    [-127, -1, 0],
    [-128, -2, 127],
    [-129, -2, 126],
    [-251, -2, 4],
    [-32768, -257, 127],
    [32767, 255, 127],
  ])
    assert.deepEqual(bend(to), [semitones, fine], `${to}`);
});

test("spu: a player holds a volume between 10 and 127, or from the least it is given, and two sides come to the larger and a pan", () => {
  for (const [volume, held, low] of [
    [-3, 10, 1],
    [0, 10, 1],
    [1, 10, 1],
    [2, 10, 2],
    [9, 10, 9],
    [10, 10, 10],
    [11, 11, 11],
    [126, 126, 126],
    [127, 127, 127],
    [128, 127, 127],
    [200, 127, 127],
  ]) {
    assert.equal(clamp(volume), held, `${volume}`);
    assert.equal(clamp(volume, 1), low, `${volume} from 1`);
  }
  for (const [left, right, volume, pan] of [
    [127, 127, 127, 64],
    [127, 10, 127, 5],
    [10, 127, 127, 122],
    [64, 65, 65, 64],
    [65, 64, 65, 63],
    [0, 50, 50, 127],
    [50, 0, 50, 0],
    [300, 7, 300, 1],
    [7, 300, 300, 126],
    [1, 65535, 65535, 127],
  ])
    assert.deepEqual(balance(left, right), [volume, pan], `${left} and ${right}`);
});

test("spu: two thirds of a volume are cut toward zero", () => {
  for (const [volume, part] of [
    [0, 0],
    [1, 0],
    [2, 1],
    [3, 2],
    [4, 2],
    [5, 3],
    [50, 33],
    [127, 84],
    [-1, 0],
    [-2, -1],
    [-3, -2],
    [-4, -2],
    [-5, -3],
    [-128, -85],
    [32767, 21844],
    [-32768, -21845],
  ])
    assert.equal(thirds(volume), part, `${volume}`);
});

test("spu: Oddysee's sides pass a tone's volume and pan and the caller's pan and are squared, a product in 32 bits and a side in 16", () => {
  for (const [volume, pan, loud, across, left, right] of [
    [24, 64, 127, 64, 585, 585],
    [50, 64, 100, 64, 1573, 1573],
    [50, 64, 127, 0, 2539, 0],
    [50, 64, 127, 63, 2539, 2539],
    [50, 64, 127, 65, 2458, 2539],
    [50, 64, 127, 127, 0, 2539],
    [50, 0, 127, 64, 2539, 0],
    [50, 20, 127, 64, 2539, 255],
    [50, 100, 127, 64, 466, 2539],
    [50, 127, 127, 64, 0, 2539],
    [50, 5, 80, 100, 184, 6],
    [50, 122, 80, 20, 6, 101],
    [24, 40, 127, 40, 585, 94],
    [24, 20, 126, 64, 575, 57],
    [24, 90, 127, 100, 36, 585],
    [24, 100, 127, 90, 37, 585],
    [255, 64, 127, 64, 513, 513],
    [255, 64, 255, 64, 4120, 4120],
    [256, 64, 127, 64, 0, 0],
    [128, 64, 127, 64, 16642, 16642],
    [1, 0, 255, 200, 2874, 0],
    [50, 64, 255, 200, 62387, 10236],
    [127, 200, 127, 64, 61273, 16383],
    [200, 255, 127, 255, 38993, 40629],
  ])
    assert.deepEqual(
      sides("AO", volume, pan, tone(60, 0, loud, across)),
      [left, right],
      `${volume} at ${pan} of ${loud} and ${across}`,
    );
});

test("spu: Exoddus's sides are not squared, its volume and its tone's read signed and their product by its low 32 bits", () => {
  for (const [volume, pan, loud, across, left, right] of [
    [24, 64, 127, 64, 3096, 3096],
    [35, 64, 100, 64, 3555, 3555],
    [127, 64, 127, 64, 16383, 16383],
    [1, 64, 127, 64, 129, 129],
    [6, 64, 32, 64, 195, 195],
    [50, 64, 127, 0, 6450, 0],
    [50, 64, 127, 63, 6450, 6450],
    [50, 64, 127, 65, 6347, 6450],
    [50, 64, 127, 127, 0, 6450],
    [50, 0, 127, 64, 6450, 0],
    [50, 20, 127, 64, 6450, 2047],
    [50, 100, 127, 64, 2764, 6450],
    [50, 127, 127, 64, 0, 6450],
    [50, 5, 80, 100, 1740, 322],
    [50, 122, 80, 20, 322, 1289],
    [128, 64, 127, 64, 53168, 53168],
    [200, 64, 127, 64, 62456, 62456],
    [255, 64, 127, 64, 4015, 4015],
    [256, 64, 127, 64, 0, 0],
    [127, 64, 128, 64, 53168, 53168],
    [127, 64, 200, 64, 62456, 62456],
    [127, 64, 255, 64, 4015, 4015],
    [200, 64, 200, 64, 3185, 3185],
    [24, 64, 127, 200, 13056, 3096],
    [1, 0, 255, 200, 35769, 0],
    [127, 200, 127, 64, 63196, 16383],
    [200, 255, 127, 255, 35915, 62456],
    [50, 64, 255, 200, 35827, 4093],
  ])
    assert.deepEqual(
      sides("AE", volume, pan, tone(60, 0, loud, across)),
      [left, right],
      `${volume} at ${pan} of ${loud} and ${across}`,
    );
});

test("spu: the main volume's word, a pitch's rate and a word's gain are the model's", () => {
  for (const [volume, word] of [
    [127, 16383],
    [100, 12900],
    [0, 0],
    [128, 16512],
    [255, 127],
    [256, 256],
  ])
    assert.equal(main(volume), word, `${volume}`);
  assert.equal(HERTZ, 44100);
  for (const [word, hertz] of [
    [0, 0],
    [1024, 11025],
    [966, 10400.537109375],
    [4096, 44100],
    [16383, 176389.2333984375],
    [16384, 176389.2333984375],
    [65535, 176389.2333984375],
  ])
    assert.equal(rate(word), hertz, `${word}`);
  for (const [word, part] of [
    [0, 0],
    [329, 0.02008056640625],
    [16383, 0.99993896484375],
  ])
    assert.equal(gain(word), part, `${word}`);
  for (const word of [0x4000, 0xffff, -1, NaN]) assert.throws(() => gain(word), /no fixed volume/);
});

// a voice and what a browser plays of it, in the order a line of a digest takes them
const told = (sounds, voice) => [
  voice.file,
  voice.pitch,
  voice.left,
  voice.right,
  voice.adsr1,
  voice.adsr2,
  voice.reverb,
  voice.priority,
  ...Object.values(sounded(voice, sounds.volume)),
];
// the banks an index asks for a sound under, those whose file keys it and those it is silent in
const under = (row) => [...row.in, ...row.silent].sort();
// every sound an index carries in every bank it is asked for under, at its row's own volume, a line a
// pair: the sound, the bank and the voices of the row's own call there, each told as above
const swept = (sounds) =>
  rows(sounds).flatMap(([effect, row]) =>
    under(row).map((bank) => {
      const voices = keyed(sounds, effect, BANKS[sounds.game][bank], 0);
      return JSON.stringify([effect, bank, voices.map((v) => told(sounds, v))]);
    }),
  );
// an index's sounds that are rows, a sequence and a note with no row being none
const rows = (sounds) => Object.entries(sounds.sounds).filter(([id]) => !/^(seq|note)\//.test(id));
const LAW = {
  AO: "d56475e4928b1d75d0271c4b387a66779f3b14ce",
  AE: "72ae6124930fba5db6626c8311ec16635c225a45",
};
// pairs chosen for what they exercise, each told as above, or none where the row keys nothing: a hum
// two octaves under its tone's centre and sent to the reverb, a bank that keys none of it, a tick of
// a lower priority kept dry, Oddysee's blip keyed off its centre, and Exoddus's blip and screen tick,
// each side left unsquared and the second of a quiet tone
// prettier-ignore
const PAIRS = [
  [AO, "HintFly", "E1SNDFX", "sounds/ao/e65f2a6fe42f.vb", 1024, 2539, 2539, 33023, 57312, true, 0, 1, 0.1549588032066822, 0.1549588032066822],
  [AO, "HintFly", "D2ENDER"],
  [AO, "RedTick", "E1SNDFX", "sounds/ao/c26623e8284f.vb", 4096, 4291, 4291, 33023, 24547, false, 84, 4, 0.2618858702480793, 0.2618858702480793],
  [AO, "MenuNavigation", "E1SNDFX", "sounds/ao/53dadcc3cf51.vb", 527, 2539, 2539, 33023, 57323, true, 127, 0.5146484375, 0.1549588032066822, 0.1549588032066822],
  [AE, "MenuNavigation", "MINES", "sounds/ae/546ddd396871.vb", 525, 3225, 3225, 33023, 24523, true, 127, 0.5126953125, 0.15498138964176178, 0.15498138964176178],
  [AE, "LCDScreen", "MINES", "sounds/ae/8ce23076abc3.vb", 4096, 195, 195, 33023, 57322, true, 0, 4, 0.009370967745780945, 0.009370967745780945],
];

test("spu: every sound an index carries keys the model's voice in every bank it is asked for under, by its own game's law, as a digest of a line a pair", () => {
  for (const sounds of [AO, AE]) {
    const lines = swept(sounds);
    assert.equal(
      lines.length,
      rows(sounds).reduce((n, [, row]) => n + under(row).length, 0),
    );
    assert.equal(createHash("sha1").update(lines.join("\n")).digest("hex"), LAW[sounds.game]);
  }
});

// notes a sequence keys: [its velocity, its channel's pan and volume, the sequence's two volumes], the
// fourth's velocity times its channel's volume coming to a half and more of 127, which the key-on cuts
// to none, and the fifth's velocity past a byte, whose volume it keeps in one
const NOTES = [
  [100, 64, 127, 127, 127],
  [127, 20, 90, 60, 110],
  [1, 110, 127, 10, 127],
  [1, 64, 64, 127, 127],
  [256, 64, 127, 127, 127],
];
// every program and note a bank's file keys, in every bank of an index, at each of the notes above, a
// line each: the bank, the program and note, which note, and the voices its key-on keys, told as above
const noted = (sounds) =>
  Object.entries(BANKS[sounds.game]).flatMap(([bank, held]) =>
    Object.keys(held.keys).flatMap((key) => {
      const [program, note] = key.split("/").map(Number);
      return NOTES.map(([velocity, pan, channel, left, right], n) => {
        const voices = keyedNote(sounds, held, {
          program,
          note,
          velocity,
          pan,
          channel,
          left,
          right,
        });
        return JSON.stringify([bank, key, n, voices.map((v) => told(sounds, v))]);
      });
    }),
  );
const NOTED = {
  AO: "73cbba465c6271b55a844eb398bd2e71d17598bf",
  AE: "0ed22edcd84c03864f99e6f19688c284a890fbca",
};

test("spu: every program and note a bank's file keys is keyed as a sequence's note by its own game's law, at five notes, a volume the key-on cuts to none and one it keeps in a byte among them, as a digest of a line a note", () => {
  for (const sounds of [AO, AE]) {
    const lines = noted(sounds);
    assert.ok(lines.length > 100, sounds.game);
    assert.equal(createHash("sha1").update(lines.join("\n")).digest("hex"), NOTED[sounds.game]);
  }
});

// calls of the player of a note with no row: [the volume it is handed, the pitch its voices are
// changed to], a volume under the least it holds, one past sixteen bits and one under none among them,
// at no pitch, at one of 0 and three semitones and an octave up
const LONES = [
  [90, null],
  [70, 0],
  [3, null],
  [0x10050, 384],
  [-1, 1536],
];
// every program and note a bank's file keys, in every bank of an index, keyed by the player of a note
// with no row at each of the calls above, a line each: the bank, the program and note, which call, and
// the voices it keys, told as above
const lone = (sounds) =>
  Object.entries(BANKS[sounds.game]).flatMap(([bank, held]) =>
    Object.keys(held.keys).flatMap((key) => {
      const [program, note] = key.split("/").map(Number);
      return LONES.map(([volume, to], n) => {
        const voices = keyedLone(sounds, held, { program, note }, volume, to);
        return JSON.stringify([bank, key, n, voices.map((v) => told(sounds, v))]);
      });
    }),
  );
const LONE = {
  AO: "d865dc31f6d18aa88d93766f102fa6ed67ede58e",
  AE: "0cf8c4a8d368b3e67097a99acc35a7d7d051511a",
};

test("spu: every program and note a bank's file keys is keyed as a note with no row by its own game's law, its volume held from 10 in both and read by its low sixteen bits, as a digest of a line a call", () => {
  for (const sounds of [AO, AE]) {
    const lines = lone(sounds);
    assert.ok(lines.length > 100, sounds.game);
    assert.equal(createHash("sha1").update(lines.join("\n")).digest("hex"), LONE[sounds.game]);
  }
});

test("spu: a sequence's note of no velocity keys nothing, and one at a channel's or a sequence's volume of none keys voices of no side there", () => {
  const { program, note } = AO.sounds.HintFly;
  const at = (velocity, channel, left) =>
    keyedNote(AO, E1, { program, note, velocity, pan: 64, channel, left, right: 127 });
  assert.deepEqual(at(0, 127, 127), []);
  assert.ok(at(100, 127, 127).every((v) => v.left > 0 && v.right > 0));
  assert.ok(
    at(100, 0, 127).every((v) => !v.left && !v.right),
    "a channel at none",
  );
  assert.ok(
    at(100, 127, 0).every((v) => !v.left && v.right > 0),
    "the sequence's left at none",
  );
  assert.deepEqual(keyedNote(AO, E1, { program: 127, note: 0, velocity: 100, pan: 64 }), []);
});

test("spu: a pair keys the voices it is chosen for, and the row's own call keys them alike whether a pitch of none is handed or left out", () => {
  for (const [sounds, effect, bank, ...voice] of PAIRS) {
    const said = `${sounds.game} ${effect} ${bank}`;
    const held = BANKS[sounds.game][bank] ?? null;
    const voices = keyed(sounds, effect, held, 0);
    assert.deepEqual(keyed(sounds, effect, held, 0, null), voices, said);
    assert.deepEqual(
      voices.map((v) => told(sounds, v)),
      voice.length ? [voice] : [],
      said,
    );
    const row = sounds.sounds[effect];
    assert.equal(tones(row, held).length, row.in.includes(bank) ? 1 : 0, said);
  }
});

test("spu: a bank of no file or a sound an index does not carry keys nothing", () => {
  const NOWHERE = null;
  assert.deepEqual(tones(ROW, NOWHERE), []);
  assert.deepEqual(keyed(AO, "HintFly", NOWHERE, 50, 7), []);
  assert.deepEqual(keyed(AE, "RedTick", NOWHERE, 50, 7), []);
  for (const effect of ["Bell", "constructor"])
    assert.deepEqual(keyed(AO, effect, E1, 50, 7), [], effect);
  assert.deepEqual(keyed(AE, "HintFly", MINES, 50, 7), []);
});

const [HUM] = tones(ROW, E1);

test("spu: a voice carries its tone's file, envelope words, reverb bit and priority, in the tones' order", () => {
  const one = { ...HUM, file: "a", adsr1: 0x1234, adsr2: 0xfedc, mode: 0xfb, priority: 9 };
  const two = { ...HUM, file: "b", centre: 72, volume: 100, pan: 20 };
  assert.deepEqual(keyed(made("AO", ROW), "Row", filed(ROW, [one, two]), 50, 16), [
    {
      file: "a",
      pitch: repitch(60, 16, one),
      left: sides("AO", 50, 64, one)[0],
      right: sides("AO", 50, 64, one)[1],
      adsr1: 0x1234,
      adsr2: 0xfedc,
      reverb: false,
      priority: 9,
    },
    {
      file: "b",
      pitch: repitch(60, 16, two),
      left: sides("AO", 50, 64, two)[0],
      right: sides("AO", 50, 64, two)[1],
      adsr1: HUM.adsr1,
      adsr2: HUM.adsr2,
      reverb: true,
      priority: 0,
    },
  ]);
  assert.notDeepEqual(sides("AO", 50, 64, two), sides("AO", 50, 64, one));
  assert.notEqual(repitch(60, 16, two), repitch(60, 16, one));
});

test("spu: the player takes no volume for the row's own and holds one it is handed, read by its low sixteen bits", () => {
  for (const [volume, side] of [
    [18, 329],
    [19, 366],
    [20, 406],
    [21, 447],
    [22, 491],
    [23, 537],
    [24, 585],
    [25, 634],
    [26, 686],
    [27, 740],
    [28, 796],
    [29, 854],
    [30, 914],
    [1, 101],
    [9, 101],
    [10, 101],
    [11, 122],
    [126, 16126],
    [127, 16383],
    [128, 16383],
    [200, 16383],
    [256, 16383],
    [65536, 2539],
    [65586, 2539],
    [65533, 101],
  ]) {
    const [held] = keyed(AO, "HintFly", E1, volume);
    assert.deepEqual([held.left, held.right], [side, side], `${volume}`);
  }
});

test("spu: a changed pitch moves the hum in sixteenths of a semitone", () => {
  const runs = [];
  for (let to = -260; to <= 260; to++) {
    if (to === 0) continue;
    const [{ pitch: word }] = keyed(AO, "HintFly", E1, 24, to);
    if (runs.at(-1) !== word) runs.push(to, word);
  }
  assert.deepEqual(
    runs,
    [
      -260, 908, -255, 912, -247, 915, -239, 918, -231, 922, -223, 925, -215, 928, -207, 932, -199,
      935, -191, 939, -183, 942, -175, 945, -167, 949, -159, 952, -151, 956, -143, 959, -135, 963,
      -127, 966, -119, 970, -111, 973, -103, 977, -95, 980, -87, 984, -79, 987, -71, 991, -63, 994,
      -55, 998, -47, 1002, -39, 1005, -31, 1009, -23, 1012, -15, 1016, -7, 1020, 1, 1024, 8, 1027,
      16, 1031, 24, 1035, 32, 1038, 40, 1042, 48, 1046, 56, 1050, 64, 1054, 72, 1057, 80, 1061, 88,
      1065, 96, 1069, 104, 1073, 112, 1077, 120, 1080, 128, 1084, 136, 1088, 144, 1092, 152, 1096,
      160, 1100, 168, 1104, 176, 1108, 184, 1112, 192, 1116, 200, 1120, 208, 1124, 216, 1128, 224,
      1132, 232, 1137, 240, 1141, 248, 1145, 256, 1149,
    ],
  );
});

test("spu: a pitch of zero changes a voice like any other, where none leaves it as keyed", () => {
  const shifted = { ...HUM, centre: 60, shift: 255 };
  const bank = filed(ROW, [shifted]);
  assert.equal(keyed(made("AO", ROW), "Row", bank, 24, 0)[0].pitch, repitch(60, 0, shifted));
  assert.equal(keyed(made("AO", ROW), "Row", bank, 24)[0].pitch, pitch("AO", 60, shifted));
  assert.notEqual(repitch(60, 0, shifted), pitch("AO", 60, shifted));
});

test("spu: a pitch far from the row's own reads off the table, cuts to nothing or wraps", () => {
  for (const [to, word] of [
    [-32768, null],
    [-6144, null],
    [-6143, 64],
    [-6016, 67],
    [-6015, null],
    [-4608, null],
    [-4607, 128],
    [1536, 2048],
    [12800, 2560],
    [32766, 0],
    [65541, 1024],
  ])
    if (word === null)
      assert.throws(() => keyed(AO, "HintFly", E1, 24, to), /off its table/, `${to}`);
    else assert.equal(keyed(AO, "HintFly", E1, 24, to)[0].pitch, word, `${to}`);
});

test("spu: the hum's tone reads its table at every pitch from -4607 up, and its words are the model's", () => {
  const sha = "f2ebe161d4b0ab78cdabdcc2e0fa9bad113a06d4";
  for (const bank of ["E1SNDFX", "MLSNDFX", "D1SNDFX"]) {
    const words = [];
    for (let to = -4607; to <= 0x7fff; to++) {
      const [{ pitch: word }] = keyed(AO, "HintFly", BANKS.AO[bank], 24, to);
      assert.ok(Number.isInteger(word) && word >= 0 && word <= 0xffff, `${bank} at ${to}: ${word}`);
      words.push(word);
    }
    assert.equal(digest(words), sha, bank);
  }
});

test("spu: a voice is keyed at its tone's pitch before it is changed, so a tone that reads off the table is refused", () => {
  const below = { ...HUM, centre: 127 };
  const row = { ...ROW, note: 0 };
  const bank = filed(row, [below]);
  assert.doesNotThrow(() => repitch(67, 0, below));
  assert.throws(() => keyed(made("AO", row), "Row", bank, 24, 67 * 128), /off its table/);
  assert.throws(() => keyed(made("AO", row), "Row", bank, 24), /off its table/);
});

// the words an index carries of the executable's around its pitch table, by the place a pitch read off
// either end of the table reads, and the pitches four tones read there
const AROUND = { "-112": 0x1234, "-16": 0x4321, 192: 0x2468, 207: 0x0f0f };
const READ = [4, 537, 9320, 3855, 537];

test("spu: a pitch read off the table is the word the index carries at its place, raised to its octave as a half of the table is, and refused where it carries none", () => {
  const read = [
    pitch("AO", 0, tone(127, 0), AROUND),
    pitch("AO", 59, tone(120, 0), AROUND),
    repitch(70, 127, tone(60, 129), AROUND),
    repitch(70, 127, tone(60, 255), AROUND),
    repitch(0, 0, tone(61, 0), AROUND),
  ];
  assert.deepEqual(read, READ);
  assert.throws(() => pitch("AO", 0, tone(127, 0), { "-111": 1 }), /a pitch read -112 halves/);
  assert.equal(pitch("AO", 60, tone(60, 0), AROUND), 4096, "a pitch on the table reads the table");
  const low = { ...ROW, note: 0 };
  const held = filed(low, [{ ...HUM, centre: 127 }]);
  const carried = { ...made("AO", low), around: AROUND };
  assert.equal(keyed(carried, "Row", held, 24)[0].pitch, READ[0]);
  assert.equal(
    keyed(carried, "Row", held, 24, 0)[0].pitch,
    READ[0],
    "changed to the pitch of none",
  );
  const note = {
    program: low.program,
    note: 0,
    velocity: 100,
    pan: 64,
    channel: 127,
    left: 127,
    right: 127,
  };
  assert.equal(keyedNote(carried, held, note)[0].pitch, READ[0]);
  assert.throws(() => keyedNote(made("AO", low), held, note), /off its table/);
});

test("spu: a browser plays a voice's grid at its pitch over the grid's own, each side by its gain and the main volume's", () => {
  const [volume, to, word, side, speed, part] = [
    22, -122, 966, 491, 0.943359375, 0.029966432601213455,
  ];
  const [held] = keyed(AO, "HintFly", E1, volume, to);
  assert.deepEqual([held.pitch, held.left, held.right], [word, side, side]);
  assert.deepEqual(sounded(held, AO.volume), { rate: speed, left: part, right: part });
  assert.deepEqual(sounded(held, AO.volume, 4), sounded(held, AO.volume));
  assert.equal(sounded(held, AO.volume, 2).rate, 0.4716796875);
  assert.deepEqual(sounded({ ...held, right: 0 }, 100), {
    rate: speed,
    left: 0.023595616221427917,
    right: 0,
  });
  assert.equal(sounded(keyed(AO, "HintFly", E1, volume)[0], AO.volume).rate, 1);
  assert.equal(sounded({ ...held, pitch: 0x8000 }, AO.volume).rate, 15.9990234375);
  assert.throws(() => sounded({ ...held, left: 0x4000 }, AO.volume), /no fixed volume/);
  assert.throws(() => sounded({ ...held, right: 0x4000 }, AO.volume), /no fixed volume/);
});

// calls for the sounds an index carries: [sound, bank, volume, an object at half scale, the
// volume the call asks its player for, side]
const CALLS_AO = [
  ["RedTick", "RFSNDFX", 35, false, 35, 771],
  ["RedTick", "E1SNDFX", 35, false, 35, 1244],
  ["GreenTick", "RFSNDFX", 35, false, 35, 771],
  ["LCDScreen", "RFSNDFX", 0, false, 0, 171],
  ["MenuNavigation", "E1SNDFX", 0, false, 0, 2539],
  ["MenuNavigation", "E1SNDFX", 0, true, 33, 1106],
  ["RedTick", "RFSNDFX", 35, true, 35, 771],
];
const CALLS_AE = [
  ["RedTick", "MINES", 35, false, 35, 3555],
  ["GreenTick", "MINES", 35, false, 35, 3555],
  ["LCDScreen", "MINES", 0, false, 6, 195],
  ["MenuNavigation", "MINES", 0, false, 25, 3225],
  ["MenuNavigation", "MINES", 0, true, 16, 2064],
  ["RedTick", "MINES", 35, true, 23, 2336],
  ["RedTick", "MINES", 1, true, 0, 5586],
  ["RedTick", "MINES", 2, true, 1, 101],
];

test("spu: a call asks its player for a volume by its game's law, and the player keys the model's sides of it", () => {
  for (const [sounds, calls] of [
    [AO, CALLS_AO],
    [AE, CALLS_AE],
  ])
    for (const [effect, bank, volume, half, handed, side] of calls) {
      const said = `${sounds.game} ${effect} ${bank} at ${volume}, half scale ${half}`;
      assert.equal(asked(sounds, effect, volume, half), handed, said);
      const [voice] = keyed(sounds, effect, BANKS[sounds.game][bank], handed);
      assert.deepEqual([voice.left, voice.right], [side, side], said);
    }
  assert.equal(asked(AE, "Bell", 30, true), 30);
});

// calls at two sides: [index, sound, bank, left, right, an object at half scale, pitch, then the
// pitch and the two sides the SPU is handed of the one voice keyed]: a call heard from one side, the
// same with a side handed past sixteen bits, one at half scale, a side held from 10 under a pitch changed, and Exoddus's sides left unsquared, one
// held from 10 where its mono player holds a volume from 1, and one at half scale
const SIDED = [
  [AO, "RedTick", "E1SNDFX", 90, 15, false, null, 4096, 8227, 207],
  [AO, "RedTick", "E1SNDFX", 65626, 15, false, null, 4096, 8227, 207],
  [AO, "MenuNavigation", "E1SNDFX", 60, 60, true, null, 527, 1625, 1625],
  [AO, "HintFly", "E1SNDFX", 3, 127, false, 77, 1057, 103, 16383],
  [AE, "RedTick", "MINES", 105, 25, false, null, 4096, 10665, 2539],
  [AE, "LCDScreen", "MINES", 1, 1, false, null, 4096, 325, 325],
  [AE, "MenuNavigation", "MINES", 90, 15, true, null, 525, 7740, 1228],
];

test("spu: a call at two sides asks two thirds of each for an object at half scale, and its player holds each from 10 in either game and keys the pan the two come to", () => {
  for (const [sounds, effect, bank, left, right, half, to, ...voice] of SIDED) {
    const said = `${sounds.game} ${effect} ${bank} at ${left} and ${right}, half scale ${half}`;
    const handed = askedSides(left, right, half);
    const voices = keyedSides(sounds, effect, BANKS[sounds.game][bank], ...handed, to);
    assert.deepEqual(
      voices.map((v) => [v.pitch, v.left, v.right]),
      [voice],
      said,
    );
  }
  assert.notDeepEqual(
    keyedSides(AE, "LCDScreen", MINES, 1, 1).map((v) => v.left),
    keyed(AE, "LCDScreen", MINES, 1).map((v) => v.left),
  );
  assert.deepEqual(keyedSides(AO, "HintFly", E1, 50, 50, 7), keyed(AO, "HintFly", E1, 50, 7));
  for (const [left, right, half, ...held] of [
    [90, 15, true, 60, 10],
    [90, 15, false, 90, 15],
    [1, 2, true, 0, 1],
    [65626, 3, true, 60, 2],
  ])
    assert.deepEqual(askedSides(left, right, half), held, `${left} and ${right}`);
  assert.deepEqual(keyedSides(AO, "Bell", E1, 90, 90), []);
  assert.deepEqual(keyedSides(AO, "HintFly", null, 90, 90), []);
});

test("spu: a call of no volume asks for the row's own, and for an object at half scale Oddysee's lowers the row's alone where Exoddus's lowers a volume it is given too", () => {
  for (const [own, volume, half, ...handed] of [
    [50, 0, false, 0, 50],
    [50, 0, true, 33, 33],
    [50, 30, false, 30, 30],
    [50, 30, true, 30, 20],
    [50, 1, true, 1, 0],
    [50, 2, true, 2, 1],
    [50, 300, true, 300, 200],
    [50, 65536, false, 65536, 50],
    [50, 65536, true, 33, 33],
    [50, 65586, false, 65586, 65586],
    [50, 65586, true, 65586, 33],
    [50, 65533, false, 65533, 65533],
    [50, 65533, true, 65533, -2],
    [50, 65535, true, 65535, 0],
    [50, -3, true, -3, -2],
    [1, 0, true, 0, 0],
    [2, 0, true, 1, 1],
    [0, 0, false, 0, 0],
    [-56, 0, false, 0, -56],
    [-56, 0, true, -37, -37],
    [200, 0, false, 0, -56],
    [200, 0, true, 133, -37],
  ])
    ["AO", "AE"].forEach((game, at) =>
      assert.equal(
        asked(made(game, { ...ROW, volume: own }), "Row", volume, half),
        handed[at],
        `${game}: a row of ${own} at ${volume}, half scale ${half}`,
      ),
    );
});

test("spu: an index is voiced by the law of the game it says it is, and one that names no game the port knows is refused", () => {
  const theirs = { ...AE, game: "AO" };
  for (const [volume, side, other] of [
    [0, 5586, 1904],
    [1, 101, 62],
    [2, 203, 62],
    [9, 914, 62],
    [10, 1015, 62],
    [11, 1117, 76],
    [35, 3555, 771],
    [126, 12798, 9997],
    [127, 12900, 10157],
    [128, 12900, 10157],
    [200, 12900, 10157],
    [256, 12900, 10157],
    [65536, 5586, 1904],
    [65586, 5078, 1573],
    [65533, 101, 62],
  ]) {
    const [own] = keyed(AE, "RedTick", MINES, volume);
    assert.deepEqual([own.left, own.right], [side, side], `${volume}`);
    const [told] = keyed(theirs, "RedTick", MINES, volume);
    assert.deepEqual([told.left, told.right], [other, other], `${volume} by Oddysee's law`);
  }
  for (const game of [undefined, "ae", "ZZ", "constructor"]) {
    const none = { ...AE, game };
    assert.throws(() => keyed(none, "RedTick", MINES, 35), /no build of the library/, `${game}`);
    assert.throws(() => keyed(none, "Bell", MINES, 35), /no build of the library/, `${game}`);
    assert.throws(
      () => keyedSides(none, "Bell", MINES, 35, 35),
      /no build of the library/,
      `${game}`,
    );
    assert.throws(() => asked(none, "RedTick", 35, false), /no build of the library/, `${game}`);
    assert.throws(() => asked(none, "Bell", 35, false), /no build of the library/, `${game}`);
    assert.throws(() => pitch(game, 60, tone()), /no build of the library/, `${game}`);
    assert.throws(() => sides(game, 50, 64, tone()), /no build of the library/, `${game}`);
  }
});

// tones of what the builds read apart: a centre and a volume past 127, and a shift that signed is none
const falls = { ...HUM, centre: 133 };
const sharp = { ...HUM, shift: 249 };
const loud = { ...HUM, volume: 255 };

test("spu: a row of tones the builds read apart is voiced by its index's game, Exoddus's taking the row's volume signed", () => {
  const row = (volume) => ({ ...ROW, note: 73, volume });
  const bank = filed(row(0), [falls, sharp, loud]);
  for (const [game, own, volume, to, ...words] of [
    ["AE", 200, 0, null, 0, 129, 129, 2169, 129, 129, 2169, 4143, 4143],
    ["AE", -56, 0, null, 0, 129, 129, 2169, 129, 129, 2169, 4143, 4143],
    ["AO", 200, 0, null, 128, 16383, 16383, 2290, 16383, 16383, 2169, 513, 513],
    ["AE", 200, 50, null, 0, 6450, 6450, 2169, 6450, 6450, 2169, 4093, 4093],
    ["AO", 200, 50, null, 128, 2539, 2539, 2290, 2539, 2539, 2169, 10236, 10236],
    ["AE", 200, 50, 0, 128, 6450, 6450, 2426, 6450, 6450, 2169, 4093, 4093],
    ["AO", 200, 50, 0, 128, 2539, 2539, 2426, 2539, 2539, 2169, 10236, 10236],
    ["AE", 200, 50, 16, 128, 6450, 6450, 2444, 6450, 6450, 2185, 4093, 4093],
    ["AO", 200, 50, 16, 128, 2539, 2539, 2444, 2539, 2539, 2185, 10236, 10236],
    ["AE", 200, 300, null, 0, 16383, 16383, 2169, 16383, 16383, 2169, 4015, 4015],
    ["AE", 200, 65533, null, 0, 129, 129, 2169, 129, 129, 2169, 4143, 4143],
    ["AO", 200, 65533, null, 128, 101, 101, 2290, 101, 101, 2169, 409, 409],
  ])
    assert.deepEqual(
      keyed(made(game, row(own)), "Row", bank, volume, to).flatMap((voice) => [
        voice.pitch,
        voice.left,
        voice.right,
      ]),
      words,
      `${game}: a row of ${own} at ${volume} to ${to}`,
    );
  const theirs = made("AE", row(200));
  assert.deepEqual(
    keyed(theirs, "Row", bank, asked(theirs, "Row", 1, true)).map((voice) => voice.left),
    [129, 129, 4143],
  );
});

test("spu: a voice keyed at a pitch of none is answered like any other, at a rate of none, and a changed pitch moves it", () => {
  const [side, part] = [6450, 0.30996277928352356];
  const sounds = made("AE", { ...ROW, note: 73 });
  const bank = filed(sounds.sounds.Row, [falls]);
  const [still] = keyed(sounds, "Row", bank, 0);
  assert.deepEqual([still.pitch, still.left, still.right], [0, side, side]);
  assert.deepEqual(sounded(still, 100), { rate: 0, left: part, right: part });
  const [moved] = keyed(sounds, "Row", bank, 0, 0);
  assert.deepEqual([moved.pitch, sounded(moved, 100).rate], [128, 0.125]);
});
