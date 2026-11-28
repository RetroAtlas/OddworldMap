import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { SOUND_GRID } from "../../public/js/config.js";
import {
  decode,
  ends,
  gauss,
  grid,
  place,
  shape,
  step,
  stream,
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

// every body the site ships: [file, the block it ends on, the block flagged as a start, its samples,
// their digest], and its grid: [file, its frames, their digest]
const BODIES = [
  ["sounds/ao/53dadcc3cf51.vb", 131, 1, 3696, "37e94dd27ba3b0ea8d9b8aceebe68e8d03ac60cd"],
  ["sounds/ao/70dce2fd71b6.vb", 138, 1, 3892, "a02efb3cfe52325ac4fc930c98eb6a211ab02572"],
  ["sounds/ao/98d040cbc914.vb", 222, 1, 6244, "4c4ee069c348a084e6934e569f3f16786543dd3c"],
  ["sounds/ao/ace85db58d6d.vb", 186, 1, 5236, "8032c10de62fa8f58c8de88bd170fbf70286bae5"],
  ["sounds/ao/c26623e8284f.vb", 195, 1, 5488, "f58aba25ac03d64ff3225fd4b4170974b2b16a0d"],
  ["sounds/ao/e65f2a6fe42f.vb", 140, 1, 3948, "504a9fc3445dc38ed98436690635241d23c12f5a"],
  ["sounds/ae/2af77889bef7.vb", 195, 1, 5488, "f58aba25ac03d64ff3225fd4b4170974b2b16a0d"],
  ["sounds/ae/546ddd396871.vb", 131, 1, 3696, "37e94dd27ba3b0ea8d9b8aceebe68e8d03ac60cd"],
  ["sounds/ae/8ce23076abc3.vb", 186, 1, 5236, "8032c10de62fa8f58c8de88bd170fbf70286bae5"],
  ["sounds/ae/e8ae0d059b73.vb", 222, 1, 6244, "4c4ee069c348a084e6934e569f3f16786543dd3c"],
];
const DRAWN = [
  ["sounds/ao/53dadcc3cf51.vb", 14737, "03e68fb1e69fa89db10fe63357e269c9520de17a"],
  ["sounds/ao/70dce2fd71b6.vb", 15521, "6a6ead18b5cdfaeb6ff72a0852db18cb21ea8e85"],
  ["sounds/ao/98d040cbc914.vb", 24929, "65ed05cb1561132b6dab2bc7fd44eb46d102e9de"],
  ["sounds/ao/ace85db58d6d.vb", 20897, "277914ce04d83c3dfe83cec83b8505ef273b9172"],
  ["sounds/ao/c26623e8284f.vb", 21905, "28d9b9bfc6ac8cbbbb1ed048736684f3704ce29e"],
  ["sounds/ao/e65f2a6fe42f.vb", 15745, "30f21cc526ec326050f38b2819e9c0ac9adafdeb"],
  ["sounds/ae/2af77889bef7.vb", 21905, "28d9b9bfc6ac8cbbbb1ed048736684f3704ce29e"],
  ["sounds/ae/546ddd396871.vb", 14737, "03e68fb1e69fa89db10fe63357e269c9520de17a"],
  ["sounds/ae/8ce23076abc3.vb", 20897, "277914ce04d83c3dfe83cec83b8505ef273b9172"],
  ["sounds/ae/e8ae0d059b73.vb", 24929, "65ed05cb1561132b6dab2bc7fd44eb46d102e9de"],
];

test("spu: every body the site ships decodes to the model's samples and is drawn onto the model's grid", () => {
  for (const [file, end, start, count, sha] of BODIES) {
    const held = shipped(file);
    assert.deepEqual(shape(held), { end, repeat: false, start }, file);
    const { samples, loop } = decode(held);
    assert.deepEqual([samples.length, loop, digest(samples)], [count, null, sha], file);
  }
  for (const [file, count, sha] of DRAWN) {
    const frames = grid(shipped(file)).subarray(0, -2);
    assert.deepEqual(
      [frames.length, digest(frames.map((part) => part * 0x8000))],
      [count, sha],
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
