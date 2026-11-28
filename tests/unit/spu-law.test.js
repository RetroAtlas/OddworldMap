import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  HERTZ,
  asked,
  balance,
  bend,
  clamp,
  gain,
  keyed,
  main,
  pitch,
  rate,
  repitch,
  sides,
  sounded,
  thirds,
  tones,
} from "../../public/js/engine/spu.js";

const site = new URL("../../public/", import.meta.url);
const sidecar = (game) => JSON.parse(readFileSync(new URL(`sounds_${game}.json`, site), "utf8"));
const [AO, AE] = ["ao", "ae"].map(sidecar);
const ROW = AO.effects.HintFly;
// a sidecar of a game whose one effect is a row made up
const made = (game, row) => ({ game, effects: { Row: row } });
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

// every effect a sidecar carries in every bank it lists, at its row's own volume: [effect, bank,
// pitch, side, second envelope word, reverb, priority, rate, gain], or the two alone where the row
// keys nothing there
const OWN_AO = [
  ["GreenTick", "D1SNDFX", 8192, 2660, 24547, false, 127, 8, 0.1623436063528061],
  ["GreenTick", "D2SNDFX", 8192, 2660, 57315, true, 127, 8, 0.1623436063528061],
  ["GreenTick", "E1SNDFX", 8192, 4291, 24547, false, 84, 8, 0.2618858702480793],
  ["GreenTick", "E2SNDFX", 8192, 4291, 24574, false, 84, 8, 0.2618858702480793],
  ["GreenTick", "F1SNDFX", 8192, 4291, 24574, false, 127, 8, 0.2618858702480793],
  ["GreenTick", "F2SNDFX", 8192, 4291, 57315, true, 127, 8, 0.2618858702480793],
  ["GreenTick", "RFENDER", 8192, 2660, 57341, true, 90, 8, 0.1623436063528061],
  ["GreenTick", "RFSNDFX", 8192, 2660, 24574, true, 127, 8, 0.1623436063528061],
  ["HintFly", "D1SNDFX", 1024, 2539, 57315, true, 0, 1, 0.1549588032066822],
  ["HintFly", "D2ENDER"],
  ["HintFly", "E1SNDFX", 1024, 2539, 57312, true, 0, 1, 0.1549588032066822],
  ["HintFly", "E2SNDFX", 1024, 2539, 57312, true, 0, 1, 0.1549588032066822],
  ["HintFly", "F1SNDFX", 1024, 2539, 57312, true, 0, 1, 0.1549588032066822],
  ["HintFly", "F2SNDFX", 1024, 2539, 57312, true, 0, 1, 0.1549588032066822],
  ["HintFly", "MLSNDFX", 1024, 2539, 57312, true, 0, 1, 0.1549588032066822],
  ["LCDScreen", "E1SNDFX"],
  ["LCDScreen", "RFSNDFX", 4096, 171, 57323, true, 0, 4, 0.010436374694108963],
  ["MenuNavigation", "E1SNDFX", 527, 2539, 57323, true, 127, 0.5146484375, 0.1549588032066822],
  ["MenuNavigation", "E2SNDFX", 527, 2539, 24574, true, 127, 0.5146484375, 0.1549588032066822],
  ["RedTick", "D1SNDFX", 4096, 2660, 24547, false, 127, 4, 0.1623436063528061],
  ["RedTick", "D2SNDFX", 4096, 2660, 57315, true, 127, 4, 0.1623436063528061],
  ["RedTick", "E1SNDFX", 4096, 4291, 24547, false, 84, 4, 0.2618858702480793],
  ["RedTick", "E2SNDFX", 4096, 4291, 24574, false, 84, 4, 0.2618858702480793],
  ["RedTick", "F1SNDFX", 4096, 4291, 24574, false, 127, 4, 0.2618858702480793],
  ["RedTick", "F2SNDFX", 4096, 4291, 57315, true, 127, 4, 0.2618858702480793],
  ["RedTick", "MLSNDFX", 4096, 4291, 24574, true, 127, 4, 0.2618858702480793],
  ["RedTick", "RFENDER", 4096, 2660, 57341, true, 90, 4, 0.1623436063528061],
  ["RedTick", "RFSNDFX", 4096, 2660, 24574, true, 127, 4, 0.1623436063528061],
];
const OWN_AE = [
  ["GreenTick", "BARRACKS", 8192, 5586, 24574, true, 127, 8, 0.26844218373298645],
  ["GreenTick", "BRENDER", 8192, 5586, 24574, true, 127, 8, 0.26844218373298645],
  ["GreenTick", "MINES", 8192, 5586, 24574, true, 127, 8, 0.26844218373298645],
  ["GreenTick", "NECRUM", 8192, 5586, 24574, true, 127, 8, 0.26844218373298645],
  ["LCDScreen", "BONEWERK", 4096, 195, 57322, true, 0, 4, 0.009370967745780945],
  ["LCDScreen", "BREWERY", 4096, 195, 57322, true, 0, 4, 0.009370967745780945],
  ["LCDScreen", "FEECO", 4096, 195, 57322, true, 0, 4, 0.009370967745780945],
  ["LCDScreen", "MINES", 4096, 195, 57322, true, 0, 4, 0.009370967745780945],
  ["MenuNavigation", "BONEWERK", 525, 3225, 57323, true, 127, 0.5126953125, 0.15498138964176178],
  ["MenuNavigation", "BREWERY", 525, 3225, 57323, true, 127, 0.5126953125, 0.15498138964176178],
  ["MenuNavigation", "BWENDER", 525, 3225, 57323, true, 127, 0.5126953125, 0.15498138964176178],
  ["MenuNavigation", "MINES", 525, 3225, 24523, true, 127, 0.5126953125, 0.15498138964176178],
  ["RedTick", "BAENDER", 4096, 5586, 24574, true, 127, 4, 0.26844218373298645],
  ["RedTick", "BARRACKS", 4096, 5586, 24574, true, 127, 4, 0.26844218373298645],
  ["RedTick", "BONEWERK", 4096, 5586, 24574, true, 127, 4, 0.26844218373298645],
  ["RedTick", "BRENDER", 4096, 5586, 24574, true, 127, 4, 0.26844218373298645],
  ["RedTick", "BREWERY", 4096, 5586, 24574, true, 127, 4, 0.26844218373298645],
  ["RedTick", "BWENDER", 4096, 5586, 24574, true, 127, 4, 0.26844218373298645],
  ["RedTick", "FEECO", 4096, 5586, 24574, true, 127, 4, 0.26844218373298645],
  ["RedTick", "MINES", 4096, 5586, 24574, true, 127, 4, 0.26844218373298645],
  ["RedTick", "NECRUM", 4096, 5586, 24574, true, 127, 4, 0.26844218373298645],
];

test("spu: every effect a sidecar carries keys the model's voice in every bank it lists, by its own game's law", () => {
  for (const [sounds, own] of [
    [AO, OWN_AO],
    [AE, OWN_AE],
  ]) {
    const listed = Object.entries(sounds.effects).flatMap(([effect, row]) =>
      Object.keys(row.tones).map((bank) => [effect, bank]),
    );
    assert.deepEqual(
      own.map(([effect, bank]) => [effect, bank]),
      listed,
      sounds.game,
    );
    for (const [effect, bank, word, side, adsr2, reverb, priority, speed, part] of own) {
      const said = `${sounds.game} ${effect} ${bank}`;
      const held = tones(sounds.effects[effect], bank);
      assert.equal(held.length, word === undefined ? 0 : 1, said);
      assert.equal(held, sounds.effects[effect].tones[bank], said);
      const voices = keyed(sounds, effect, bank, 0);
      assert.deepEqual(keyed(sounds, effect, bank, 0, null), voices, said);
      assert.deepEqual(
        voices,
        held.map(({ file }) => ({
          file,
          pitch: word,
          left: side,
          right: side,
          adsr1: 33023,
          adsr2,
          reverb,
          priority,
        })),
        said,
      );
      assert.deepEqual(
        voices.map((voice) => sounded(voice, sounds.volume)),
        held.map(() => ({ rate: speed, left: part, right: part })),
        said,
      );
    }
  }
});

test("spu: a bank or an effect a sidecar does not list keys nothing", () => {
  assert.deepEqual(tones(ROW, "NOWHERE"), []);
  assert.deepEqual(keyed(AO, "HintFly", "NOWHERE", 50, 7), []);
  assert.deepEqual(keyed(AE, "RedTick", "NOWHERE", 50, 7), []);
  for (const effect of ["Bell", "constructor"])
    assert.deepEqual(keyed(AO, effect, "E1SNDFX", 50, 7), [], effect);
  assert.deepEqual(keyed(AE, "HintFly", "MINES", 50, 7), []);
});

const HUM = ROW.tones.E1SNDFX[0];

test("spu: a voice carries its tone's file, envelope words, reverb bit and priority, in the tones' order", () => {
  const one = { ...HUM, file: "a", adsr1: 0x1234, adsr2: 0xfedc, mode: 0xfb, priority: 9 };
  const two = { ...HUM, file: "b", centre: 72, volume: 100, pan: 20 };
  const row = { ...ROW, tones: { BANK: [one, two] } };
  assert.deepEqual(keyed(made("AO", row), "Row", "BANK", 50, 16), [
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
    const [held] = keyed(AO, "HintFly", "E1SNDFX", volume);
    assert.deepEqual([held.left, held.right], [side, side], `${volume}`);
  }
});

test("spu: a changed pitch moves the hum in sixteenths of a semitone", () => {
  const runs = [];
  for (let to = -260; to <= 260; to++) {
    if (to === 0) continue;
    const [{ pitch: word }] = keyed(AO, "HintFly", "E1SNDFX", 24, to);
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
  const row = { ...ROW, tones: { BANK: [shifted] } };
  assert.equal(keyed(made("AO", row), "Row", "BANK", 24, 0)[0].pitch, repitch(60, 0, shifted));
  assert.equal(keyed(made("AO", row), "Row", "BANK", 24)[0].pitch, pitch("AO", 60, shifted));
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
      assert.throws(() => keyed(AO, "HintFly", "E1SNDFX", 24, to), /off its table/, `${to}`);
    else assert.equal(keyed(AO, "HintFly", "E1SNDFX", 24, to)[0].pitch, word, `${to}`);
});

test("spu: the hum's tone reads its table at every pitch from -4607 up, and its words are the model's", () => {
  const sha = "f2ebe161d4b0ab78cdabdcc2e0fa9bad113a06d4";
  for (const bank of ["E1SNDFX", "MLSNDFX", "D1SNDFX"]) {
    const words = [];
    for (let to = -4607; to <= 0x7fff; to++) {
      const [{ pitch: word }] = keyed(AO, "HintFly", bank, 24, to);
      assert.ok(Number.isInteger(word) && word >= 0 && word <= 0xffff, `${bank} at ${to}: ${word}`);
      words.push(word);
    }
    assert.equal(digest(words), sha, bank);
  }
});

test("spu: a voice is keyed at its tone's pitch before it is changed, so a tone that reads off the table is refused", () => {
  const under = { ...HUM, centre: 127 };
  const row = { ...ROW, note: 0, tones: { BANK: [under] } };
  assert.doesNotThrow(() => repitch(67, 0, under));
  assert.throws(() => keyed(made("AO", row), "Row", "BANK", 24, 67 * 128), /off its table/);
  assert.throws(() => keyed(made("AO", row), "Row", "BANK", 24), /off its table/);
});

test("spu: a browser plays a voice's grid at its pitch over the grid's own, each side by its gain and the main volume's", () => {
  const [volume, to, word, side, speed, part] = [
    22, -122, 966, 491, 0.943359375, 0.029966432601213455,
  ];
  const [held] = keyed(AO, "HintFly", "E1SNDFX", volume, to);
  assert.deepEqual([held.pitch, held.left, held.right], [word, side, side]);
  assert.deepEqual(sounded(held, AO.volume), { rate: speed, left: part, right: part });
  assert.deepEqual(sounded(held, AO.volume, 4), sounded(held, AO.volume));
  assert.equal(sounded(held, AO.volume, 2).rate, 0.4716796875);
  assert.deepEqual(sounded({ ...held, right: 0 }, 100), {
    rate: speed,
    left: 0.023595616221427917,
    right: 0,
  });
  assert.equal(sounded(keyed(AO, "HintFly", "E1SNDFX", volume)[0], AO.volume).rate, 1);
  assert.equal(sounded({ ...held, pitch: 0x8000 }, AO.volume).rate, 15.9990234375);
  assert.throws(() => sounded({ ...held, left: 0x4000 }, AO.volume), /no fixed volume/);
  assert.throws(() => sounded({ ...held, right: 0x4000 }, AO.volume), /no fixed volume/);
});

// calls for the effects a sidecar carries: [effect, bank, volume, an object at half scale, the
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
      const [voice] = keyed(sounds, effect, bank, handed);
      assert.deepEqual([voice.left, voice.right], [side, side], said);
    }
  assert.equal(asked(AE, "Bell", 30, true), 30);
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

test("spu: a sidecar is voiced by the law of the game it says it is, and one that names no game the port knows is refused", () => {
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
    const [own] = keyed(AE, "RedTick", "MINES", volume);
    assert.deepEqual([own.left, own.right], [side, side], `${volume}`);
    const [told] = keyed(theirs, "RedTick", "MINES", volume);
    assert.deepEqual([told.left, told.right], [other, other], `${volume} by Oddysee's law`);
  }
  for (const game of [undefined, "ae", "ZZ", "constructor"]) {
    const none = { ...AE, game };
    assert.throws(() => keyed(none, "RedTick", "MINES", 35), /no build of the library/, `${game}`);
    assert.throws(() => keyed(none, "Bell", "MINES", 35), /no build of the library/, `${game}`);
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

test("spu: a row of tones the builds read apart is voiced by its sidecar's game, Exoddus's taking the row's volume signed", () => {
  const row = (volume) => ({ ...ROW, note: 73, volume, tones: { BANK: [falls, sharp, loud] } });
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
      keyed(made(game, row(own)), "Row", "BANK", volume, to).flatMap((voice) => [
        voice.pitch,
        voice.left,
        voice.right,
      ]),
      words,
      `${game}: a row of ${own} at ${volume} to ${to}`,
    );
  const theirs = made("AE", row(200));
  assert.deepEqual(
    keyed(theirs, "Row", "BANK", asked(theirs, "Row", 1, true)).map((voice) => voice.left),
    [129, 129, 4143],
  );
});

test("spu: a voice keyed at a pitch of none is answered like any other, at a rate of none, and a changed pitch moves it", () => {
  const [side, part] = [6450, 0.30996277928352356];
  const sounds = made("AE", { ...ROW, note: 73, tones: { BANK: [falls] } });
  const [still] = keyed(sounds, "Row", "BANK", 0);
  assert.deepEqual([still.pitch, still.left, still.right], [0, side, side]);
  assert.deepEqual(sounded(still, 100), { rate: 0, left: part, right: part });
  const [moved] = keyed(sounds, "Row", "BANK", 0, 0);
  assert.deepEqual([moved.pitch, sounded(moved, 100).rate], [128, 0.125]);
});
