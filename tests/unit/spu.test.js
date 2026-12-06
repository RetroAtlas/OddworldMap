import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { SOUND_GRID } from "../../public/js/config.js";
import {
  RELEASE,
  decode,
  ends,
  envelope,
  gauss,
  grid,
  heard,
  keyOff,
  lasting,
  levelled,
  mute,
  newEnvelope,
  place,
  rate,
  run,
  shape,
  step,
  stream,
  tick,
  voice,
} from "../../public/js/engine/spu.js";

const site = new URL("../../public/", import.meta.url);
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
    const drawn = grid(held, SOUND_GRID);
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
    const half = grid(held, 2);
    assert.equal(digest(half.subarray(0, fewer).map((part) => part * 0x8000)), coarser, file);
    assert.equal(half.length, fewer + 2, file);
  }
});

test("spu: a grid ends on two frames of silence", () => {
  for (const [file, count] of GRIDS) {
    const drawn = grid(shipped(file), SOUND_GRID);
    assert.equal(drawn.length, count + 2, file);
    assert.deepEqual([...drawn.subarray(count)], [0, 0], file);
  }
});

test("spu: a grid is refused where its fineness gives no pitch or none is handed, and of a body that goes round", () => {
  for (const finer of [3, 0, -4, 0.5, 8192, NaN, undefined])
    assert.throws(() => grid(ONCE, finer), /no pitch a voice is drawn at/, `${finer}`);
  assert.throws(() => grid(WAVE, SOUND_GRID), /never ends/);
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

// every body the two games' banks' files name, each game's in order, a line a body: [file, the block it
// ends on, the block flagged as a start, its samples, their digest, its grid's frames, their digest]
const opened = (file) => JSON.parse(readFileSync(new URL(file, site)));
const named = ["ao", "ae"].flatMap((game) => {
  const banks = Object.values(opened(`sounds_${game}.json`).banks).map(opened);
  return [...new Set(banks.flatMap((bank) => bank.tones.map((tone) => tone.file)))].sort();
});
const SHIPPED = "c83ceb1d017fe096b818ad48279986251db08bad";

test("spu: every body the site ships decodes to the model's samples and is drawn onto the model's grid, as a digest of a line a body", () => {
  const lines = named.map((file) => {
    const held = shipped(file);
    const { end, repeat, start } = shape(held);
    const { samples, loop } = decode(held);
    if (repeat) assert.throws(() => grid(held, SOUND_GRID), /never ends/, file);
    const frames = repeat ? null : grid(held, SOUND_GRID).subarray(0, -2);
    return JSON.stringify([
      file,
      end,
      repeat,
      start,
      loop,
      samples.length,
      digest(samples),
      frames && frames.length,
      frames && digest(frames.map((part) => part * 0x8000)),
    ]);
  });
  assert.equal(createHash("sha1").update(lines.join("\n")).digest("hex"), SHIPPED);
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

// the frames whose level is not the one before it, each with that level
const stepsOf = (levels) =>
  [...levels].flatMap((level, at) => (level === (at ? levels[at - 1] : 0) ? [] : [[at, level]]));

// [how many frames a pair the site ships is run for, the frame it is keyed off at], and a digest a
// game of a line a pair: [the words, the frames, the frame keyed off at, the digest of its levels]
const [RUN, OFF] = [0x4000, 0x2000];
const CARRIED = {
  AO: "a590b6efe89f220709bed433116417874d5fa082",
  AE: "52927eab0057cd79f3438143deb4f9b35825cc49",
};

test("spu: every pair of envelope words the site ships stands at the model's level each frame, keyed off halfway, as a digest of a line a pair", () => {
  for (const game of ["AO", "AE"]) {
    const banks = Object.values(opened(`sounds_${game.toLowerCase()}.json`).banks).map(opened);
    const words = banks.flatMap((bank) => bank.tones.map(({ adsr1, adsr2 }) => [adsr1, adsr2]));
    const pairs = [...new Map(words.map((pair) => [pair.join("/"), pair])).values()].sort(
      ([a, b], [c, d]) => a - c || b - d,
    );
    const lines = pairs.map(([adsr1, adsr2]) =>
      JSON.stringify([adsr1, adsr2, RUN, OFF, digest(envelope(adsr1, adsr2, RUN, 0, OFF))]),
    );
    assert.equal(createHash("sha1").update(lines.join("\n")).digest("hex"), CARRIED[game], game);
  }
});

// the courses of the pairs the cards' sounds that swell, ring out or are held take, from the clock's
// none: [the words, the frames, the frame keyed off at, how many steps, the digest of its levels, the
// first frame at the top, the first frame of none]
const COURSES = [
  [0x80ff, 0xdaeb, 145530, null, 9, "cf9d30bdbdc5cde74a9b4b717502ac6e35de7ef1", 5, null],
  [0x80ff, 0xceab, 110000, null, 13383, "4cbb7ddadb6a1afefd70d9d112de776ee34e37be", 5, 107042],
  [0x80ff, 0xceab, 30000, 19110, 11708, "2820ba0d246ca1b682facfe9212fd209d323d05e", 5, 28426],
  [0x80c0, 0xc020, 20000, null, 9100, "561088284cda0a60dc54110725acba2d83512298", 5, 18185],
  [0x80c0, 0xc026, 20000, null, 9100, "561088284cda0a60dc54110725acba2d83512298", 5, 18185],
  [0x80c0, 0xc0a3, 20000, null, 9104, "2633bee31617fb5f5f62c6ed99667d4b77b69ce7", 5, 18189],
  [0x80cf, 0xc020, 100, null, 20, "9dbd45ad8f557bb87ba7ac5bd69b45cce14e0028", 5, 21],
  [0x80e3, 0xc9a0, 45000, null, 8336, "69f675442db3f2cf29b6c8e2e7b9f0bd923c9158", 5, 43257],
  [0x80e3, 0xc9a3, 45000, null, 8336, "69f675442db3f2cf29b6c8e2e7b9f0bd923c9158", 5, 43257],
  [0x80e3, 0xc9a6, 45000, null, 8336, "69f675442db3f2cf29b6c8e2e7b9f0bd923c9158", 5, 43257],
  [0xaaff, 0xdfe6, 10000, null, 4097, "d8d9982820849de4ca43f543d53ed9c677e0f5de", 5734, null],
  [0xafff, 0xdfe6, 20000, null, 8193, "61f6880698c8b726da10e29f90bc507e9ebd2a87", 14334, null],
  [0xb0ff, 0xdfe6, 20000, null, 4682, "7c664afe82f60e5d190b8ddcce91f9c347260f76", 16378, null],
  [0xb477, 0xd16d, 640000, null, 14009, "d9b0359958a963113bb9208f9d12ee52d5a31845", 32754, 618562],
  [0xbebf, 0x5170, 500000, null, 11235, "a8c9d41a3a39e1afc668a6367e81ed92fbb567be", 183426, 482946],
  [0xbebf, 0x51f0, 620000, null, 13107, "b180d58c545188c15bb9af2fa56bdf77bb816cbc", 183426, 602754],
  [0xbebf, 0xd170, 980000, null, 18690, "e345b9d8ba7f36774da0b524973d892051559e76", 183426, 960066],
  [0x80ff, 0x5feb, 44768, 32768, 11136, "b2edc9d6a1b1620f2572d5753370bf6d20ae77cc", 5, 43898],
  [0x80ff, 0xdfeb, 44768, 32768, 11136, "b2edc9d6a1b1620f2572d5753370bf6d20ae77cc", 5, 43898],
  [0x80ff, 0xdff0, 394768, 32768, 11136, "ce727854046e144abeb0f8bc2854bd5e53590a74", 5, 388930],
  [0x80ff, 0x5fcb, 37768, 32768, 4100, "e9e690f107b9ca8e3cccdffad3f88eba423ac50b", 5, 36862],
  [0x80ff, 0xdfed, 78768, 32768, 11136, "8e1ddd646b625cbca20b26cc5b616642d7100732", 5, 77290],
  [0x80ff, 0x5fcd, 49768, 32768, 4100, "80b25e5795ac8abac3793b08422e0f4043ad839e", 5, 49146],
];

test("spu: a voice's envelope swells, rings out and releases as the model's at every pair of words such a sound takes", () => {
  for (const [adsr1, adsr2, frames, off, count, sha, top, none] of COURSES) {
    const levels = envelope(adsr1, adsr2, frames, 0, off);
    const steps = stepsOf(levels);
    const at = (level) => steps.find(([, held]) => held === level)?.[0] ?? null;
    assert.deepEqual(
      [levels.length, steps.length, digest(levels), at(0x7fff), at(0)],
      [frames, count, sha, top, none],
      `${adsr1.toString(16)}/${adsr2.toString(16)}`,
    );
  }
});

// pairs of the test's own, a rule each: [the words, the frames, the clock, the frame keyed off at,
// the frame muted at, how many steps, the digest of its levels]
const RULES = [
  // an exponential rise under shift 10
  [0xa0ff, 0x1fc0, 2000, 0, null, null, 1025, "a48e9532e0b87cbadae74619753092fc97c0bba0"],
  // an exponential rise that comes to 0x6000 goes on at its whole step
  [0x81ff, 0x1fc0, 40, 0, null, null, 4, "30581365881bbccff3d196fd8df7c138c99fd68a"],
  // an exponential rise at shift 10
  [0xa8ff, 0x1fc0, 4000, 0, null, null, 2877, "dc32f7afafff5e495bc6794825dae1fb66ea81c9"],
  // an exponential rise from shift 11
  [0xacff, 0x1fc0, 9000, 0, null, null, 4682, "fe3c2294679d112464a102a413c5cdbf6e168140"],
  // a linear rise at shift 0
  [0xff, 0x1fc0, 40, 0, null, null, 4, "5071a0764cd67a865e352908a7d1447e600b4d7e"],
  // a linear rise past shift 11
  [0x38ff, 0x1fc0, 40000, 0, null, null, 4682, "46166d26c7c11df437696be4066a15bb2f2da8fe"],
  // a rise of field 3
  [0x3ff, 0x1fc0, 20, 0, null, null, 5, "740348ff110d01a9a157232d63057cf698c82b7b"],
  // an attack of all ones
  [0x7fff, 0x1fc0, 100, 0, null, null, 0, "c45d01b195decd87a0bf097784fba6734005b8ea"],
  // shift 31 of a lesser field
  [0x7cff, 0x1fc0, 70000, 0, null, null, 3, "7f2a38198b80ff0c244eeaa3e86d6e24760c2153"],
  // an exponential fall cut down
  [0x8000, 0x1fc0, 60, 0, null, null, 8, "637dbbda6cce08a6f2aa9827f2928ec13b31b945"],
  // a decay under its sustain level
  [0x8037, 0x1fc0, 2000, 0, null, null, 15, "63a75856bc19019d57f5a4881fe57f655dcc56a9"],
  // a sustain rising linear
  [0x8000, 0xc00, 3000, 0, null, null, 1503, "72f49db2c8ce54caae9ddbc4e301343aea6713d4"],
  // a sustain rising exponential
  [0x8000, 0x8c00, 6000, 0, null, null, 3003, "cf5483098e77414891d5ba98a20a9298045995a8"],
  // a sustain falling linear
  [0x80ff, 0x4c00, 70000, 0, null, null, 4100, "80fe834a7312d322892a75a33bf81399d9302c1c"],
  // a sustain falling exponential
  [0x80ff, 0xcc00, 20000, 0, null, null, 9995, "2ee66bec3c12eaf840891c6a442c7157d733a106"],
  // a rate past shift 26
  [0x80ff, 0xdc00, 100000, 0, null, null, 8, "dc659fb1c10b59e8a9de8e0b778e24a8713c6d4c"],
  // a linear release
  [0x80ff, 0x1fc5, 700, 0, 100, null, 69, "f4a2d18cc00b067d3012de07b8bdf48bbeb912d2"],
  // an exponential release
  [0x80ff, 0x1fe5, 2000, 0, 100, null, 438, "d41f4ab1310bb1ff9845d3371fc45d5cb80d8f42"],
  // a release of shift 31
  [0x80ff, 0x1fdf, 400, 0, 100, null, 5, "53711e08b5949e7ffdbc640ebe9c27488dbf2ec4"],
  // a key-off in the attack
  [0xb0ff, 0x1fc5, 1000, 0, 300, null, 152, "f60824f711aa7799891e19b5730fce20356cb52e"],
  // a key-off in the decay
  [0x8070, 0x1fc5, 1000, 0, 30, null, 87, "cc7b36d23bd9d69165c0ff4a849eda3530ebae46"],
  // a key-off in the sustain
  [0x80ff, 0x4c05, 9000, 0, 5000, null, 2521, "420b5154ed61ffafec03ae0a314eca55e676fed9"],
  // a key-off before the first step
  [0x80ff, 0x1fc5, 20, 0, 0, null, 0, "b80de5d138758541c5f05265ad144ab9fa86d1db"],
  // the mute
  [0x80ff, 0x1fc0, 100, 0, null, 50, 6, "06083a41b9edc415b476cc5b5babc89e5ffa380b"],
  // a mute and a key-off on one frame, the mute
  [0x80ff, 0x1fc5, 100, 0, 50, 50, 6, "06083a41b9edc415b476cc5b5babc89e5ffa380b"],
  // a slow attack on the clock at none
  [0xb0ff, 0x1fc0, 500, 0, null, null, 249, "4d276a235a561bf424b99706e93517e886128da3"],
  // a slow attack on the clock a sample on
  [0xb0ff, 0x1fc0, 500, 1, null, null, 249, "de4110359aa48f41e1def604de2685a0344312fd"],
];

test("spu: an envelope steps as the model's by each of its rules", () => {
  for (const [adsr1, adsr2, frames, clock, off, end, count, sha] of RULES) {
    const levels = envelope(adsr1, adsr2, frames, clock, off, end);
    const said = `${adsr1.toString(16)}/${adsr2.toString(16)} from ${clock}, off ${off}, muted ${end}`;
    assert.deepEqual(
      [levels.length, stepsOf(levels).length, digest(levels)],
      [frames, count, sha],
      said,
    );
  }
});

test("spu: a run of samples is what as many single samples come to, and a key-off and a mute stand until a run", () => {
  for (const [adsr1, adsr2, frames, clock] of RULES) {
    const [whole, single] = [newEnvelope(adsr1, adsr2, clock), newEnvelope(adsr1, adsr2, clock)];
    run(whole, frames);
    for (let n = 0; n < frames; n++) tick(single);
    assert.deepEqual(whole, single, `${adsr1}/${adsr2} from ${clock}`);
  }
  const held = newEnvelope(0x80ff, 0x1fc0);
  run(held, 100);
  keyOff(held);
  assert.deepEqual([held.phase, held.level], [RELEASE, 0x7ff7]);
  mute(held);
  assert.deepEqual([held.phase, held.level, tick(held)], [RELEASE, 0, 0]);
});

test("spu: a phase steps by its words, its shift and the level, and never at all ones", () => {
  for (const [adsr1, adsr2, phase, level, stepped] of [
    [0x80ff, 0x1fc0, 0, 0x0, [14336, 1]],
    [0x80ff, 0x1fc0, 0, 0x7000, [3584, 1]],
    [0xa8ff, 0x1fc0, 0, 0x7000, [7, 2]],
    [0xacff, 0x1fc0, 0, 0x7000, [7, 4]],
    [0xb0ff, 0x1fc0, 0, 0x5000, [7, 2]],
    [0x80ff, 0x1fc0, 1, 0x7fff, [-8, 16]],
    [0x80ff, 0x1fc0, 1, 0x1, [-1, 16]],
    [0x80ff, 0x1fc0, 2, 0x7ff7, null],
    [0x80ff, 0x1fdf, 3, 0x7ff7, null],
    [0x80ff, 0x1fe5, 3, 0x4000, [-256, 1]],
    [0x80ff, 0x5f80, 2, 0x64, [-6, 32768]],
    [0x80ff, 0xdc00, 2, 0x7fff, [-8, 32768]],
    [0x7fff, 0x1fc0, 0, 0x0, null],
    [0x7cff, 0x1fc0, 0, 0x0, [7, 32768]],
  ])
    assert.deepEqual(rate(adsr1, adsr2, phase, level), stepped, `${[adsr1, adsr2, phase, level]}`);
});

test("spu: a level multiplies a frame's sample as a part of 0x8000, cut down", () => {
  for (const [sample, level, out] of [
    [32767, 0x7fff, 32766],
    [-32768, 0x7fff, -32767],
    [-1, 0x1, -1],
    [1000, 0x4000, 500],
    [12345, 0x7ff7, 12341],
    [-3, 0x5555, -2],
    [0, 0x7fff, 0],
  ])
    assert.equal(levelled(sample, level), out, `${sample} at ${level}`);
});

// [a shipped body, its tone's words, the frame keyed off at, the frames heard at the hum's pitch,
// their digest]
const HUMMED = 0x400;
const HEARD = [
  [
    "sounds/ao/e65f2a6fe42f.vb",
    0x80ff,
    0xdfe0,
    null,
    15745,
    "b608d55401d763e155f706530c6b47dff3b68b62",
  ],
  [
    "sounds/ao/e65f2a6fe42f.vb",
    0x80ff,
    0xdfe3,
    9000,
    15745,
    "7932cbd283e993ff0e2001b5b31b9f41a55566b3",
  ],
  [
    "sounds/ao/70dce2fd71b6.vb",
    0x80ff,
    0xdfe0,
    null,
    15521,
    "890c0580b5abbe2c6abd46a2f7d34ac1bce80ae9",
  ],
];

test("spu: a shipped body is heard at its tone's words as the model's voice of it at each frame's level", () => {
  for (const [file, adsr1, adsr2, off, count, sha] of HEARD) {
    const got = heard(shipped(file), HUMMED, adsr1, adsr2, null, 0, off);
    assert.ok(got instanceof Int16Array, file);
    assert.deepEqual([got.length, digest(got)], [count, sha], `${file} at ${adsr2}`);
  }
});

test("spu: a body of the test's own is heard as the model's, round its loop and muted at its end", () => {
  for (const [held, at, adsr1, adsr2, frames, clock, off, count, sha] of [
    [WAVE, 0x1000, 0xb0ff, 0x1fe5, 3000, 0, 2000, 3000, "60a5f0b1bf18e9af74a7b51af1030608278b9ff3"],
    [ONCE, 0x2000, 0x80ff, 0x1fc0, null, 0, null, 23, "44c8b9230c3a54351cc683cb94a0939c6647054c"],
    [ONCE, 0x2000, 0x80ff, 0x1fc0, 30, 0, null, 30, "c5476a2d2a7a6f10ca20734ecea753b6266605f4"],
    [LATER, 0x3fff, 0xb0ff, 0x1fc0, 400, 3, 300, 400, "666d3e5658ec0b0732029d0569d41f273a11e9d6"],
  ]) {
    const got = heard(held, at, adsr1, adsr2, frames, clock, off);
    assert.deepEqual([got.length, digest(got)], [count, sha], `${adsr1}/${adsr2} at ${at}`);
  }
  const ended = heard(ONCE, 0x2000, 0x80ff, 0x1fc0, 30);
  assert.deepEqual([...ended.subarray(23)], [0, 0, 0, 0, 0, 0, 0]);
  assert.notDeepEqual([...ended.subarray(2, 23)], new Array(21).fill(0));
  assert.throws(() => heard(WAVE, 0x1000, 0x80ff, 0x1fc0), /never ends/);
});

// [a body, shipped or the test's own, the pitch, its words, the frame keyed off at, the frames it
// sounds]
const LASTING = [
  ["sounds/ao/e65f2a6fe42f.vb", 0x400, 0x80ff, 0xdfe0, null, 15745],
  ["sounds/ao/e65f2a6fe42f.vb", 0x400, 0x80ff, 0xdfe3, 9000, 9127],
  [ONCE, 0x2000, 0x80ff, 0x1fc0, null, 23],
  [ONCE, 0x800, 0x80ff, 0xc000, null, 33],
  [ONCE, 0x800, 0x80ff, 0xc000, 1, 89],
  [WAVE, 0x1000, 0x80ff, 0xdfe0, null, null],
  [WAVE, 0x1000, 0x80ff, 0xdfe0, 100, 114],
  [WAVE, 0x1000, 0x80ff, 0xceab, null, 107042],
  [WAVE, 0x400, 0x80ff, 0x1fdf, 300, null],
  [LATER, 0x3fff, 0xbebf, 0xd170, null, 960066],
];

test("spu: a voice sounds to its body's end or to the step that brings its envelope to none, and one that goes round and keeps sounding for no count of frames", () => {
  for (const [held, at, adsr1, adsr2, off, frames] of LASTING) {
    const body = typeof held === "string" ? shipped(held) : held;
    assert.equal(lasting(body, at, adsr1, adsr2, off), frames, `${adsr1}/${adsr2} off ${off}`);
    if (frames !== null && frames < 20000)
      assert.deepEqual(
        [...heard(body, at, adsr1, adsr2, frames + 3, 0, off).subarray(frames)],
        [0, 0, 0],
        "silent from there",
      );
  }
});
