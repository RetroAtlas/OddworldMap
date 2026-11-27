import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { SOUND_GRID } from "../../public/js/config.js";
import {
  HERTZ,
  balance,
  bend,
  clamp,
  decode,
  ends,
  gain,
  gauss,
  grid,
  keyed,
  main,
  pitch,
  place,
  rate,
  repitch,
  shape,
  sides,
  sounded,
  step,
  stream,
  tones,
  voice,
} from "../../public/js/engine/spu.js";

const site = new URL("../../public/", import.meta.url);
const SOUNDS = JSON.parse(readFileSync(new URL("sounds_ao.json", site), "utf8"));
const ROW = SOUNDS.effects.HintFly;
const shipped = (file) => new Uint8Array(readFileSync(new URL(file, site)));
// the SHA-1 of samples as sixteen bits each, the low byte first
const digest = (samples) =>
  createHash("sha1")
    .update(new Uint8Array(Int16Array.from(samples).buffer))
    .digest("hex");

// a body of blocks, each its header, its flags and its fourteen bytes, in hexadecimal
const body = (...blocks) =>
  new Uint8Array(
    blocks.flatMap(([header, flags, nibbles]) => [header, flags, ...Buffer.from(nibbles, "hex")]),
  );
// nibbles 0 to 7 and -8 to -1, low first, then round again as far as a block goes; and mixed ones
const RAMP = "1032547698badcfe1032547698ba";
const ODD = "5a3c9e1f70b2d4865a3c9e1f70b2";
const [SEVENS, EIGHTS, ONES, NONE] = ["77", "88", "11", "00"].map((byte) => byte.repeat(14));
const flagged = (...flags) => body(...flags.map((flag) => [0, flag, NONE]));
const taken = (held, count) => {
  const source = stream(held);
  return Array.from({ length: count }, () => source.next().value);
};

// every filter, the five and then three past the fifth, over shifts either side of the deepest
const FILTERS = body(
  [0x04, 0, RAMP],
  [0x14, 0, ODD],
  [0x23, 0, RAMP],
  [0x32, 0, ODD],
  [0x41, 0, RAMP],
  [0x50, 0, ODD],
  [0x96, 0, RAMP],
  [0xc5, 0, ODD],
  [0x1c, 0, ODD],
  [0x2d, 0, RAMP],
  [0x3f, 0, ODD],
  [0x40, 1, RAMP],
);
// samples driven past both ends of sixteen bits, and on from the held ones
const HELD = body(
  [0x00, 0, SEVENS],
  [0x10, 0, SEVENS],
  [0x40, 0, EIGHTS],
  [0x10, 0, EIGHTS],
  [0x4c, 1, ONES],
);
// a loop back to its first block, past a block flagged to repeat and not to end
const WAVE = body([0x04, 6, RAMP], [0x14, 0, ODD], [0x23, 2, RAMP], [0x02, 3, ODD]);
// a loop back to the later of two blocks flagged as a start, which a filter opens
const LATER = body([0x03, 4, ODD], [0x14, 4, RAMP], [0x12, 3, ODD]);
// a body that ends, with a block of sound after its end
const ONCE = body([0x04, 4, RAMP], [0x14, 1, ODD], [0x00, 0, SEVENS]);
// a body whose first block a filter opens
const OPENS = body([0x24, 1, RAMP]);

// [file, end, start, samples, digest, first to sound, its twelve, peak's place, peak, last four]
const DECODED = [
  [
    "sounds/ao/e65f2a6fe42f.vb",
    140,
    1,
    3948,
    "504a9fc3445dc38ed98436690635241d23c12f5a",
    30,
    [32, 61, 118, 103, 85, 33, -50, -127, -228, -284, -264, -206],
    2567,
    30893,
    [-4, -4, -4, -4],
  ],
  [
    "sounds/ao/70dce2fd71b6.vb",
    138,
    1,
    3892,
    "a02efb3cfe52325ac4fc930c98eb6a211ab02572",
    28,
    [64, 226, 483, 737, 649, 168, -301, -606, -734, -796, -781, -512],
    2520,
    30889,
    [0, -4, 1, -4],
  ],
];

test("spu: the hint fly's two bodies decode to the model's samples", () => {
  for (const [file, end, start, count, sha, sounds, first, peak, loudest, last] of DECODED) {
    const held = shipped(file);
    assert.deepEqual(shape(held), { end, repeat: false, start }, file);
    const { samples, loop } = decode(held);
    assert.deepEqual([samples.length, loop, digest(samples)], [count, null, sha], file);
    assert.equal(
      samples.findIndex((sample) => sample !== 0),
      sounds,
      file,
    );
    assert.deepEqual([...samples.subarray(sounds, sounds + 12)], first, file);
    assert.deepEqual(
      [samples[peak], Math.max(...[...samples].map(Math.abs))],
      [loudest, loudest],
      file,
    );
    assert.deepEqual([...samples.subarray(-4)], last, file);
    assert.deepEqual(taken(held, count), [...samples], file);
  }
});

// [file, frames four to a sample, digest, first to sound, its twelve, last four, at two, digest]
const GRIDS = [
  [
    "sounds/ao/e65f2a6fe42f.vb",
    15745,
    "30f21cc526ec326050f38b2819e9c0ac9adafdeb",
    108,
    [-1, 0, 0, 1, 4, 9, 16, 23, 30, 38, 46, 54],
    [-6, -5, -6, -5],
    7873,
    "d003f8dffdd6835948fda12a10273f1dcfa7b5a5",
  ],
  [
    "sounds/ao/70dce2fd71b6.vb",
    15521,
    "6a6ead18b5cdfaeb6ff72a0852db18cb21ea8e85",
    100,
    [-1, 0, 0, 3, 9, 19, 33, 53, 77, 109, 146, 189],
    [-3, -3, -4, -4],
    7761,
    "3ef65b9ba25cac407756de1890f75e2144f86176",
  ],
];

test("spu: a body's grid is the model's voice of it at the pitch its fineness gives, as parts of one", () => {
  assert.equal(SOUND_GRID, 4);
  for (const [file, count, sha, sounds, first, last, fewer, coarser] of GRIDS) {
    const held = shipped(file);
    const drawn = grid(held);
    assert.ok(drawn instanceof Float32Array, file);
    const frames = drawn.subarray(0, count).map((part) => part * 0x8000);
    assert.ok(frames.every(Number.isInteger), file);
    assert.equal(digest(frames), sha, file);
    assert.equal(
      frames.findIndex((frame) => frame !== 0),
      sounds,
      file,
    );
    assert.deepEqual([...frames.subarray(sounds, sounds + 12)], first, file);
    assert.deepEqual([...frames.subarray(-4)], last, file);
    assert.deepEqual([...grid(held, 4)], [...drawn], file);
    const half = grid(held, 2);
    assert.equal(digest(half.subarray(0, fewer).map((part) => part * 0x8000)), coarser, file);
    assert.equal(half.length, fewer + 2, file);
  }
});

test("spu: a grid ends on two frames of silence", () => {
  for (const [file, count] of GRIDS) {
    const drawn = grid(shipped(file));
    assert.equal(drawn.length, count + 2, file);
    assert.deepEqual([...drawn.subarray(count)], [0, 0], file);
  }
});

test("spu: a grid is refused where its fineness gives no pitch, and of a body that goes round", () => {
  for (const finer of [3, 0, -4, 0.5, 8192, NaN])
    assert.throws(() => grid(ONCE, finer), /no pitch a voice is drawn at/, `${finer}`);
  assert.throws(() => grid(WAVE), /never ends/);
});

test("spu: a voice asked for by its frames is given so many, silent past its end", () => {
  for (const [file, count, sha] of GRIDS) {
    const held = shipped(file);
    const whole = voice(held, 0x400);
    assert.deepEqual([whole.length, digest(whole)], [count, sha], file);
    assert.deepEqual([...voice(held, 0x400, 200)], [...whole.subarray(0, 200)], file);
    const longer = voice(held, 0x400, count + 255);
    assert.equal(longer.length, count + 255, file);
    assert.equal(digest(longer.subarray(0, count)), sha, file);
    assert.ok(
      longer.subarray(count).every((frame) => frame === 0),
      file,
    );
  }
});

// [file, pitch, frames of its voice there, their digest]
const VOICES = [
  ["sounds/ao/e65f2a6fe42f.vb", 966, 16691, "f00e23b8841ab3be8ea90ebf7a23ed7c082ed8f9"],
  ["sounds/ao/e65f2a6fe42f.vb", 1080, 14929, "ec21d8708895b2e79b8bf2158ce59bd6ca61ad23"],
  ["sounds/ao/e65f2a6fe42f.vb", 4096, 3937, "3430d743e1658ed1896511673d93b11380df6b34"],
  ["sounds/ao/e65f2a6fe42f.vb", 16383, 986, "c8f0adbd6f81f22ebf64a080afdc8ebc978484ea"],
  ["sounds/ao/70dce2fd71b6.vb", 966, 16453, "54d5f4ffb730065366b8978f4583ec78011d6ca6"],
  ["sounds/ao/70dce2fd71b6.vb", 1080, 14717, "8d2f7fe36c7ce3deb4ef1d0c5aad2ae6dcaf903c"],
  ["sounds/ao/70dce2fd71b6.vb", 4096, 3881, "87b7e5417bdedd67638876c44df304194cc3d327"],
  ["sounds/ao/70dce2fd71b6.vb", 16383, 972, "bb51ae44617aec1aee72f9a7b891b416eb26ffd7"],
];

test("spu: a voice of a shipped body is the model's at the ends of the hum's range and faster", () => {
  for (const [file, at, count, sha] of VOICES) {
    const held = shipped(file);
    const frames = voice(held, at);
    assert.ok(frames instanceof Int16Array);
    assert.deepEqual([frames.length, digest(frames)], [count, sha], `${file} at ${at}`);
    assert.equal(ends(decode(held).samples.length, at), count, `${file} at ${at}`);
  }
});

test("spu: a pitch past the fastest plays as the fastest, and one past sixteen bits by its low sixteen", () => {
  for (const [file, at, , sha] of VOICES.filter(([, at]) => at === 0x3fff))
    for (const faster of [0x4000, 0xffff, 0x13fff])
      assert.equal(digest(voice(shipped(file), faster)), sha, `${file} at ${faster} for ${at}`);
  for (const [file, , sha] of GRIDS) assert.equal(digest(voice(shipped(file), 0x10400)), sha, file);
});

test("spu: a voice that ends is silent from a frame its pitch sets, and at no pitch never ends", () => {
  assert.equal(ends(3948, 1), 16121857);
  assert.equal(ends(12, 0x1000), 1);
  assert.equal(ends(3948, 0), null);
  assert.throws(() => voice(ONCE, 0), /never ends/);
  assert.deepEqual([...voice(ONCE, 0, 3)], [254, 254, 254]);
});

test("spu: a nibble is moved down by its block's shift and a filter adds its share of the two samples before", () => {
  const [count, sha, opens] = [
    336,
    "0b1631247714b8f24e97e4bb2461eea0e0844fb7",
    [
      [0, 256, 512, 768],
      [-2736, -1285, -2229, -1322],
      [-2705, -2957, -2092, 179],
      [-12484, -12009, -11757, -4611],
      [5432, 4627, 7823, 16718],
      [-24576, 20480, -16384, 12288],
      [0, 64, 128, 192],
      [-768, 640, -512, 384],
      [-606, -564, -533, -497],
      [-113, -110, -107, -104],
      [-2651, -1021, 586, 1774],
      [-74, 3805, 15514, 32767],
    ],
  ];
  const { samples, loop } = decode(FILTERS);
  assert.deepEqual([samples.length, loop, digest(samples)], [count, null, sha]);
  assert.deepEqual(
    opens.map((_, block) => [...samples.subarray(28 * block, 28 * block + 4)]),
    opens,
  );
});

test("spu: a filter that has decoded nothing adds its share of two samples of silence", () => {
  assert.deepEqual([...decode(OPENS).samples.subarray(0, 6)], [0, 256, 972, 2306, 4377, 7270]);
});

test("spu: a sample is held to sixteen bits, and the held one is what the next two read", () => {
  const [count, sha, around] = [
    140,
    "34f20c63734d44bc68f1e0f9735be32eacdb0fea",
    [
      [26, [28672, 28672, 32767]],
      [54, [32767, 32767, -1026]],
      [82, [-32768, -32768, -32768]],
      [110, [-32768, -32768, -31743]],
      [137, [2876, 366, -1998]],
    ],
  ];
  const { samples } = decode(HELD);
  assert.deepEqual([samples.length, digest(samples)], [count, sha]);
  assert.deepEqual(
    around.map(([at]) => [at, [...samples.subarray(at, at + 3)]]),
    around,
  );
  assert.deepEqual(
    [...voice(HELD, 0x3fff)],
    [
      28559, 28559, 28559, 28559, 28559, 28559, 28559, 32638, 32638, 32638, 32638, 32638, 32638,
      32638, -27924, -32640, -32640, -32640, -32640, -32640, -32640, -32640, -32640, -32640, -32640,
      -32640, -32640, -32640, -29569, -15250, 2478, 15094, 18250, 12726,
    ],
  );
});

test("spu: a voice ends on the first block flagged to and goes back to the last flagged as a start", () => {
  for (const [flags, end, repeat, start] of [
    [[0, 4, 0, 1, 7], 3, false, 1],
    [[4, 0, 4, 3, 3], 3, true, 2],
    [[6, 2, 0, 3], 3, true, 0],
    [[7], 0, true, 0],
    [[4, 7], 1, true, 1],
    [[0, 1], 1, false, null],
    [[0, 5, 0], 1, false, 1],
  ])
    assert.deepEqual(shape(flagged(...flags)), { end, repeat, start }, `${flags}`);
});

test("spu: a body with no end, one that goes round to no block of its own and a flag unknown are refused", () => {
  for (const [flags, why] of [
    [[4, 0, 2], /no end/],
    [[0, 0, 3], /no block of its own/],
    [[4, 8, 3], /flagged 8/],
    [[0x84], /flagged 132/],
    [[], /no end/],
  ]) {
    assert.throws(() => shape(flagged(...flags)), why, `${flags}`);
    assert.throws(() => decode(flagged(...flags)), why, `${flags}`);
    assert.throws(() => voice(flagged(...flags), 0x1000), why, `${flags}`);
    assert.throws(() => stream(flagged(...flags)).next(), why, `${flags}`);
  }
});

test("spu: a part of a block after a body's last whole one is not read", () => {
  assert.throws(() => shape(new Uint8Array([...flagged(0), 0, 1, 0, 0, 0])), /no end/);
  assert.deepEqual(shape(new Uint8Array([...flagged(0, 1), 0, 3, 0])), {
    end: 1,
    repeat: false,
    start: null,
  });
});

test("spu: a body is decoded through the block it ends on, and its voice drawn as far as its end", () => {
  const [count, sha, joined] = [
    56,
    "0346ae97dbddb1a869617a11fe18a9d0f9299b57",
    [-1536, -1280, -2736, -1285],
  ];
  const { samples, loop } = decode(ONCE);
  assert.deepEqual([samples.length, loop, digest(samples)], [count, null, sha]);
  assert.deepEqual([...samples.subarray(26, 30)], joined);
  assert.deepEqual(taken(ONCE, count + 2).slice(count), [undefined, undefined]);
  for (const [at, frames] of [
    [
      8192,
      [
        254, 764, 1274, 1176, -1785, -1275, -766, -256, 254, 764, 1274, 1176, -1785, -1530, -1634,
        -1514, -3182, -3035, -1051, -1190, -818, -1539, -1947,
      ],
    ],
    [16383, [254, 1273, -1787, -767, 254, 1273, -1787, -1635, -3179, -1056, -819, -1948, -3422]],
  ]) {
    assert.deepEqual([...voice(ONCE, at)], frames, `at ${at}`);
    assert.deepEqual([...voice(ONCE, at, frames.length + 3)], [...frames, 0, 0, 0], `at ${at}`);
  }
});

// [a looping body, [samples, loop's first, digest, more round it, digest, each lap's first four]]
const ROUND = [
  [
    WAVE,
    [
      112,
      0,
      "67c872318e69e5a5ef58f25540f6de5921e54a2a",
      448,
      "6c1761421701ce6189b6803beea7cd90eab26f54",
      [
        [0, 256, 512, 768],
        [0, 256, 512, 768],
        [0, 256, 512, 768],
        [0, 256, 512, 768],
      ],
    ],
  ],
  [
    LATER,
    [
      84,
      28,
      "c65a950feb41c03bac7eb315faead551e90e41ec",
      252,
      "e1c6fe26832771f4e664a6cef84c9be5496150c2",
      [
        [-2400, -1994, -1358, -506],
        [-6066, -5431, -4580, -3526],
        [-6166, -5525, -4668, -3609],
        [-6167, -5526, -4669, -3610],
      ],
    ],
  ],
];

test("spu: a loop goes back to its start with the filter's two samples carried over the jump", () => {
  for (const [held, [count, back, sha, more, round, laps]] of ROUND) {
    const { samples, loop } = decode(held);
    assert.deepEqual([samples.length, loop, digest(samples)], [count, back, sha]);
    const on = taken(held, more);
    assert.equal(digest(on), round);
    const lap = count - back;
    assert.deepEqual(
      laps.map((_, n) => on.slice(back + n * lap, back + n * lap + 4)),
      laps,
    );
  }
});

test("spu: a voice goes round a loop for as many frames as it is asked", () => {
  for (const [at, frames] of [
    [4096, [254, 509, 764, 1019, 1274, 1529, 1176, -1440, -1785, -1530, -1275, -1021]],
    [1024, [254, 318, 382, 446, 509, 573, 637, 700, 764, 828, 892, 955]],
    [
      16383,
      [
        254, 1273, -1787, -767, 254, 1273, -1787, -1635, -3179, -1056, -819, -1948, -3422, -1245,
        -2782, 9948, 27720, 1064, -21251, -13528, 6423, 2069, -5481, 5318, -647, 2069, -5481, 5318,
        253, 1272, -1788, -768, 253, 1271, -1789, -1637, -3172, -1066, -823, -1950,
      ],
    ],
    [
      679,
      [
        254, 296, 338, 381, 423, 466, 508, 550, 591, 634, 677, 719, 761, 803, 846, 888, 931, 972,
        1014, 1057, 1099, 1142, 1183, 1226, 1268, 1310, 1353, 1395, 1438, 1480,
      ],
    ],
  ])
    assert.deepEqual([...voice(WAVE, at, frames.length)], frames, `at ${at}`);
  for (const [at, frames] of [
    [4096, [1037, -832, 623, -1026, -2740, -809, 282, 607, 2663, 861, -1340, 830]],
    [1024, [1037, 853, 222, -467, -832, -710, -225, 317, 623, 557, 172, -396]],
    [
      16383,
      [
        1037, -2741, 2661, -322, 1036, -2741, 2661, -1954, 1810, 568, -3667, -3225, 829, -189,
        -4627, -11230, -3073, -2385, -7097, -13122, -4564, -5384, -842, -1469, -5244, -4447, -119,
        -911, -5193, -11651, -3428, -2645, -7299, -13266, -4707, -5480, -921, -1519, -5287, -4484,
      ],
    ],
    [
      679,
      [
        1037, 982, 689, 233, -240, -629, -828, -808, -592, -252, 128, 436, 616, 627, 476, 203, -161,
        -561, -976, -1404, -1808, -2188, -2491, -2690, -2744, -2646, -2400, -2055, -1647, -1243,
      ],
    ],
  ])
    assert.deepEqual([...voice(LATER, at, frames.length)], frames, `at ${at}`);
  assert.equal(digest(voice(WAVE, 0x3fff, 300)), "1975922f0c498a79c7c28031ca3a45eb7766351d");
  assert.equal(digest(voice(LATER, 0x3fff, 300)), "e51eff1e71c0f6a14441f9c9e6e2c4476f6c4ee7");
  assert.throws(() => voice(WAVE, 0x400), /never ends/);
});

test("spu: the interpolator weighs four samples by four words of its table, a bit kept under each product", () => {
  for (const [oldest, older, old, newest, index, sample] of [
    [0, 32767, 0, 0, 0, 22962],
    [0, 0, 32767, 0, 0, 4870],
    [0, 0, 32767, 0, 255, 22962],
    [32767, 0, 0, 0, 0, 4806],
    [0, 0, 0, 32767, 255, 4806],
    [-32768, 32767, -32768, 32767, 0, 13283],
    [-32768, 32767, -32768, 32767, 128, -82],
    [1000, -2000, 3000, -4000, 1, -806],
    [1000, -2000, 3000, -4000, 77, -179],
    [-1, -1, -1, -1, 200, -3],
    [32767, 32767, 32767, 32767, 128, 32637],
    [-32768, -32768, -32768, -32768, 37, -32640],
  ])
    assert.equal(
      gauss(oldest, older, old, newest, index),
      sample,
      `${[oldest, older, old, newest]} at ${index}`,
    );
});

test("spu: a voice's counter steps by its pitch, held at the fastest, past thirty-two bits", () => {
  for (const [at, by] of [
    [0, 0],
    [1, 1],
    [1024, 1024],
    [16383, 16383],
    [16384, 16383],
    [33792, 16383],
    [65535, 16383],
    [66560, 1024],
  ])
    assert.equal(step(at), by, `${at}`);
  for (const [frame, at, newest, index] of [
    [0, 1024, 3, 0],
    [5, 1024, 4, 64],
    [4, 4096, 7, 0],
    [7, 679, 4, 41],
    [131073, 16383, 524262, 255],
    [300000, 16383, 1199929, 194],
    [300000, 65535, 1199929, 194],
    [9, 66560, 5, 64],
  ])
    assert.deepEqual(place(frame, at), [newest, index], `frame ${frame} at ${at}`);
});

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

test("spu: the hint fly's row keys one voice in eight banks and none in four, a browser's rate and gains with it", () => {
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
    ["D1SNDFX", "D2SNDFX", "E1SNDFX", "E2SNDFX", "F1SNDFX", "F2SNDFX", "MLSNDFX", "RFSNDFX"],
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
