import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  HERTZ,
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
  tones,
} from "../../public/js/engine/spu.js";

const site = new URL("../../public/", import.meta.url);
const SOUNDS = JSON.parse(readFileSync(new URL("sounds_ao.json", site), "utf8"));
const ROW = SOUNDS.effects.HintFly;
// the SHA-1 of samples as sixteen bits each, the low byte first
const digest = (samples) =>
  createHash("sha1")
    .update(new Uint8Array(Int16Array.from(samples).buffer))
    .digest("hex");

const tone = (centre = 60, shift = 0, volume = 127, pan = 64) => ({ centre, shift, volume, pan });

test("spu: the pitch table is the model's, a sixteenth of a semitone a half", () => {
  const [sha, first, second, last] = ["2889c76ee1b457b926bd400cca2013ee34139dfc", 4096, 4110, 8162];
  const table = [];
  for (let note = 60; note < 72; note++)
    for (let shift = 0; shift < 128; shift += 8) table.push(pitch(note, tone(60, shift)));
  assert.equal(digest(table), sha);
  assert.deepEqual([table[0], table[1], table[191]], [first, second, last]);
});

test("spu: a keyed pitch counts semitones from the tone's centre, kept in sixteen bits, or reads before the table", () => {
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
    if (word === null) assert.throws(() => pitch(note, tone(centre, shift)), /off its table/);
    else assert.equal(pitch(note, tone(centre, shift)), word, `${note} of ${centre} and ${shift}`);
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

test("spu: a player holds a volume between 10 and 127, and two sides come to the larger and a pan", () => {
  for (const [volume, held] of [
    [-3, 10],
    [0, 10],
    [9, 10],
    [10, 10],
    [11, 11],
    [126, 126],
    [127, 127],
    [128, 127],
    [200, 127],
  ])
    assert.equal(clamp(volume), held, `${volume}`);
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

test("spu: a voice's sides pass its tone's volume and pan and the caller's pan, a product in 32 bits and a side in 16", () => {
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
      sides(volume, pan, tone(60, 0, loud, across)),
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

test("spu: the hint fly's row keys one voice in six banks and none in one, a browser's rate and gains with it", () => {
  const [word, left, right, adsr1, adsr2, reverb, priority] = [
    1024,
    2539,
    2539,
    33023,
    57312,
    true,
    0,
  ];
  const [speed, part] = [1, 0.1549588032066822];
  assert.deepEqual(
    Object.keys(ROW.tones).filter((bank) => tones(ROW, bank).length),
    ["D1SNDFX", "E1SNDFX", "E2SNDFX", "F1SNDFX", "F2SNDFX", "MLSNDFX"],
  );
  for (const [bank, held] of Object.entries(ROW.tones)) {
    assert.equal(tones(ROW, bank), held, bank);
    const second = bank === "D1SNDFX" ? 57315 : adsr2;
    const voices = held.map(({ file }) => ({
      file,
      pitch: word,
      left,
      right,
      adsr1,
      adsr2: second,
      reverb,
      priority,
    }));
    assert.equal(voices.length, held.length ? 1 : 0, bank);
    assert.deepEqual(keyed(ROW, bank, 0), voices, bank);
    assert.deepEqual(keyed(ROW, bank, 0, null), voices, bank);
    assert.deepEqual(
      keyed(ROW, bank, 0).map((voice) => sounded(voice, SOUNDS.volume)),
      held.map(() => ({ rate: speed, left: part, right: part })),
      bank,
    );
  }
  assert.deepEqual(tones(ROW, "NOWHERE"), []);
  assert.deepEqual(keyed(ROW, "NOWHERE", 50, 7), []);
});

const HUM = ROW.tones.E1SNDFX[0];

test("spu: a voice carries its tone's file, envelope words, reverb bit and priority, in the tones' order", () => {
  const one = { ...HUM, file: "a", adsr1: 0x1234, adsr2: 0xfedc, mode: 0xfb, priority: 9 };
  const two = { ...HUM, file: "b", centre: 72, volume: 100, pan: 20 };
  const row = { ...ROW, tones: { BANK: [one, two] } };
  assert.deepEqual(keyed(row, "BANK", 50, 16), [
    {
      file: "a",
      pitch: repitch(60, 16, one),
      left: sides(50, 64, one)[0],
      right: sides(50, 64, one)[1],
      adsr1: 0x1234,
      adsr2: 0xfedc,
      reverb: false,
      priority: 9,
    },
    {
      file: "b",
      pitch: repitch(60, 16, two),
      left: sides(50, 64, two)[0],
      right: sides(50, 64, two)[1],
      adsr1: HUM.adsr1,
      adsr2: HUM.adsr2,
      reverb: true,
      priority: 0,
    },
  ]);
  assert.notDeepEqual(sides(50, 64, two), sides(50, 64, one));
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
    const [held] = keyed(ROW, "E1SNDFX", volume);
    assert.deepEqual([held.left, held.right], [side, side], `${volume}`);
  }
});

test("spu: a changed pitch moves the hum in sixteenths of a semitone", () => {
  const runs = [];
  for (let to = -260; to <= 260; to++) {
    if (to === 0) continue;
    const [{ pitch: word }] = keyed(ROW, "E1SNDFX", 24, to);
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
  assert.equal(keyed(row, "BANK", 24, 0)[0].pitch, repitch(60, 0, shifted));
  assert.equal(keyed(row, "BANK", 24)[0].pitch, pitch(60, shifted));
  assert.notEqual(repitch(60, 0, shifted), pitch(60, shifted));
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
    if (word === null) assert.throws(() => keyed(ROW, "E1SNDFX", 24, to), /off its table/, `${to}`);
    else assert.equal(keyed(ROW, "E1SNDFX", 24, to)[0].pitch, word, `${to}`);
});

test("spu: the hum's tone reads its table at every pitch from -4607 up, and its words are the model's", () => {
  const sha = "f2ebe161d4b0ab78cdabdcc2e0fa9bad113a06d4";
  for (const bank of ["E1SNDFX", "MLSNDFX", "D1SNDFX"]) {
    const words = [];
    for (let to = -4607; to <= 0x7fff; to++) {
      const [{ pitch: word }] = keyed(ROW, bank, 24, to);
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
  assert.throws(() => keyed(row, "BANK", 24, 67 * 128), /off its table/);
  assert.throws(() => keyed(row, "BANK", 24), /off its table/);
});

test("spu: a browser plays a voice's grid at its pitch over the grid's own, each side by its gain and the main volume's", () => {
  const [volume, to, word, side, speed, part] = [
    22, -122, 966, 491, 0.943359375, 0.029966432601213455,
  ];
  const [held] = keyed(ROW, "E1SNDFX", volume, to);
  assert.deepEqual([held.pitch, held.left, held.right], [word, side, side]);
  assert.deepEqual(sounded(held, SOUNDS.volume), { rate: speed, left: part, right: part });
  assert.deepEqual(sounded(held, SOUNDS.volume, 4), sounded(held, SOUNDS.volume));
  assert.equal(sounded(held, SOUNDS.volume, 2).rate, 0.4716796875);
  assert.deepEqual(sounded({ ...held, right: 0 }, 100), {
    rate: speed,
    left: 0.023595616221427917,
    right: 0,
  });
  assert.equal(sounded(keyed(ROW, "E1SNDFX", volume)[0], SOUNDS.volume).rate, 1);
  assert.equal(sounded({ ...held, pitch: 0x8000 }, SOUNDS.volume).rate, 15.9990234375);
  assert.throws(() => sounded({ ...held, left: 0x4000 }, SOUNDS.volume), /no fixed volume/);
  assert.throws(() => sounded({ ...held, right: 0x4000 }, SOUNDS.volume), /no fixed volume/);
});
