import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveRecord, resolveSounds } from "../../public/js/engine/motion.js";
import { ROAMER_ANIMS, tlv, walker, world } from "./creatures.js";

const FP = 65536;
const set = (byte = 47) => ({ anims: ROAMER_ANIMS, dice: new Array(256).fill(byte) });
const flies = { left: true, delayed: false, delay: 0, pauseMin: 30, pauseMax: 60, maxSpeed: 6 };
const TRACK = [[100, 300, 900, 300, 8]];
const PAIR = [
  [100, 300, 300, 300, 8],
  [300, 300, 500, 300, 8],
];
// a flying Slig at the start of a world's first line, drawn twenty units under it
const slig = (lines, { tlvs = [], half = false, links = null, flip = false, ...p } = {}) => {
  const [x, y] = lines[0];
  const w = {
    ...world("AE", lines, tlvs, { x1: x - 10, y1: y - 20, x2: x + 10, y2: y + 20 }, half),
  };
  return walker("FlyingSlig_Idle", "flyslig", { ...flies, ...p }, { ...w, links }, x, y + 20, flip);
};
const at = (r, t, byte) => resolveRecord(r, set(byte), t);
// its point over ticks, in 16.16 from its line's start
const xsOf = (r, from, to, axis = "x") =>
  Array.from({ length: to - from + 1 }, (_, k) => at(r, from + k)[axis]);
const xs = (r, from, to) => xsOf(r, from, to).map((x) => Math.round((x - r.x) * FP));
const farthest = (r, through) =>
  Math.max(...Array.from({ length: through }, (_, k) => at(r, k + 1).x));
// the x it flies out to, and the x it comes back to after
const beat = (r, through = 400) => {
  const run = Array.from({ length: through }, (_, k) => at(r, k + 1).x);
  const out = run.reduce((far, x) => (Math.abs(x - r.x) > Math.abs(far - r.x) ? x : far), r.x);
  const back = run.slice(run.indexOf(out));
  return [
    out,
    back.reduce((near, x) => (Math.abs(x - r.x) < Math.abs(near - r.x) ? x : near), out),
  ];
};
const name = (r, t) => at(r, t).name.replace("FlyingSlig_", "");

test("flying slig: its speed gains 0x6666 a tick from the update after its timer's, so five pushes fall short of two units and a top speed of six comes on the sixteenth", () => {
  assert.deepEqual(
    xs(slig(TRACK), 1, 18),
    [
      0, 26214, 78642, 157284, 262140, 393210, 550494, 733992, 943704, 1179630, 1441770, 1730124,
      2044692, 2385474, 2752470, 3145680, 3538896, 3932112,
    ],
  );
  assert.deepEqual(
    xs(slig(TRACK, { delayed: true, delay: 5 }), 5, 7),
    [0, 26214, 78642],
    "a spawn delay of five",
  );
});

test("flying slig: it lets the push off as its braking length reaches what is left of its last line, stands at the end while its speed runs out, turns the update after, and turns where it stands on a line shorter than its top speed", () => {
  const r = slig(TRACK);
  assert.deepEqual(
    xs(r, 134, 153),
    [
      49545168, 49912170, 50252958, 50567532, 50855892, 51118038, 51406398, 51668544, 51904476,
      52114194, 52297698, 52428800, 52428800, 52428800, 52428800, 52428800, 52428800, 52428800,
      52428800, 52428800,
    ],
  );
  assert.deepEqual(
    xs(r, 199, 203),
    [52428800, 52428800, 52402586, 52350158, 52271516],
    "turned at 153, a pause of 30 and 47 % 30",
  );
  assert.deepEqual(xs(r, 216, 219), [48889904, 48496688, 48103472, 47710256], "six a tick back");
  const lone = [[-1, -1]];
  const six = slig([[100, 300, 106, 300, 8]], { links: lone });
  assert.deepEqual(xs(six, 2, 3), [26214, 78642], "a line of its top speed");
  const short = slig([[100, 300, 105, 300, 8]], { links: lone });
  assert.deepEqual(beat(short), [100, 100], "a shorter one is never flown");
});

test("flying slig: a pause runs its low end and a byte's remainder by the span to its high end, and the low end alone where the high end is no higher", () => {
  const SHORT = [[100, 300, 160, 300, 8]];
  const sets = (r, byte) => {
    for (let t = 29; t < 200; t++) if (at(r, t, byte).x !== at(r, 28, byte).x) return t;
  };
  assert.equal(sets(slig(SHORT), 47), 76);
  assert.equal(sets(slig(SHORT), 29), 88);
  assert.equal(sets(slig(SHORT), 30), 59);
  assert.equal(sets(slig(SHORT, { pauseMin: 10, pauseMax: 10 }), 47), 39);
  assert.equal(sets(slig(SHORT, { pauseMin: 20, pauseMax: 5 }), 47), 49);
});

test("flying slig: a line is as long as the whole units the path stores for it, and its point the console's quotient of the line's reach by that length times its way along", () => {
  const r = slig([
    [100, 300, 150, 320, 8],
    [150, 320, 400, 320, 8],
  ]);
  const ys = (from, to) =>
    Array.from({ length: to - from + 1 }, (_, k) => Math.round((at(r, from + k).y - r.y) * FP));
  assert.deepEqual(
    xs(r, 2, 16),
    [
      24730, 74190, 148380, 247300, 370950, 519330, 692440, 890280, 1112851, 1360151, 1632181,
      1928941, 2250432, 2596652, 2967602,
    ],
  );
  assert.deepEqual(ys(12, 16), [652862, 771564, 900158, 1038644, 1187021], "no bob in its turn");
  assert.deepEqual(xs(r, 17, 19), [3342288, 3735504, 4128720], "handed on past 53 units");
  const back = slig([
    [400, 320, 350, 300, 8],
    [350, 300, 100, 300, 8],
  ]);
  assert.deepEqual(
    xs(back, 2, 9),
    [-24731, -74191, -148381, -247301, -370951, -519331, -692441, -890281],
    "a product under nothing is cut down",
  );
});

test("flying slig: a bound within a grid of its line's end stops it there unless it is the side it flies from or its line is upright with a line on from it, a left bound found first", () => {
  const bound = (kind, x) => [tlv(kind, x, 290, x + 24, 314)];
  assert.equal(farthest(slig(PAIR), 200), 500);
  assert.equal(farthest(slig(PAIR, { tlvs: bound("SligBoundRight", 310) }), 200), 300);
  assert.equal(farthest(slig(PAIR, { tlvs: bound("SligBoundLeft", 310) }), 200), 500);
  assert.equal(farthest(slig(PAIR, { tlvs: bound("SligBoundRight", 325) }), 200), 300);
  assert.equal(farthest(slig(PAIR, { tlvs: bound("SligBoundRight", 326) }), 200), 500);
  assert.equal(farthest(slig(PAIR, { tlvs: bound("SligBoundRight", 313), half: true }), 200), 300);
  assert.equal(farthest(slig(PAIR, { tlvs: bound("SligBoundRight", 314), half: true }), 200), 500);
  const upright = [
    [100, 300, 100, 500, 8],
    [100, 500, 300, 500, 8],
  ];
  const corner = [tlv("SligBoundRight", 90, 490, 114, 514)];
  assert.equal(farthest(slig(upright, { tlvs: corner }), 200), 300, "no side to an upright line");
  const alone = slig([upright[0]], { links: [[-1, -1]] });
  const low = (from, to) => Math.min(...xsOf(alone, from, to, "y"));
  assert.ok(low(50, 60) > 515 && low(100, 400) < 325, "and turns at its end with none");
  const joint = bound("SligBoundLeft", 310);
  assert.deepEqual(
    beat(slig(PAIR, { tlvs: joint })),
    [500, 300],
    "the left side stops it flying left",
  );
  const both = [...joint, ...bound("SligBoundRight", 310)];
  assert.deepEqual(beat(slig(PAIR, { tlvs: both })), [500, 300], "a left bound is found first");
  const leftward = [
    [500, 300, 300, 300, 8],
    [300, 300, 100, 300, 8],
  ];
  const passed = slig(leftward, { tlvs: bound("SligBoundRight", 290) });
  assert.deepEqual(beat(passed), [100, 300], "a side is the way it flies, not its line's");
});

test("flying slig: its line's neighbours are the path's links where it has them, whatever lies near its ends", () => {
  const apart = [
    [-1, -1],
    [-1, -1],
  ];
  const joined = [
    [-1, 1],
    [0, -1],
  ];
  assert.equal(farthest(slig(PAIR, { links: apart }), 200), 300);
  assert.equal(farthest(slig(PAIR, { links: joined }), 200), 500);
  const oneWay = [
    [-1, 1],
    [-1, -1],
  ];
  assert.deepEqual(beat(slig(PAIR, { links: oneWay })), [500, 300]);
  assert.deepEqual(beat(slig(PAIR, { links: joined })), [500, 100]);
});

test("flying slig: an update is its brain's, then its motion's, then its move, so a motion sees the push its update makes and the move plays the bob its motion arms", () => {
  const r = slig(TRACK);
  assert.deepEqual([name(r, 1), name(r, 2)], ["Idle", "IdleToHorizontal"]);
  assert.deepEqual(
    [1, 2, 3, 4].map((t) => Math.round((at(r, t).y - r.y) * FP)),
    [74785, -163840, -245760, -286720],
  );
  const turns = slig(TRACK, { flip: true });
  assert.deepEqual(
    [name(turns, 2), name(turns, 11), name(turns, 12)],
    ["IdleTurnAround", "IdleTurnAround", "MoveHorizontal"],
  );
  assert.deepEqual(xs(turns, 1, 18), xs(r, 1, 18));
  assert.deepEqual(
    [name(r, 134), name(r, 135), name(r, 201), at(r, 212).flip],
    ["MoveHorizontal", "MoveHorizontalEnd", "IdleTurnAround", true],
    "its heading is its push's: none as it brakes, and its line's backwards as it flies back",
  );
});

test("flying slig: placed to fly toward its line's start, it turns where it stands and waits its pause first", () => {
  const r = slig(TRACK, { left: false });
  assert.deepEqual(xs(r, 48, 51), [0, 0, 26214, 78642]);
  assert.equal(farthest(r, 400), 900);
});

const DICE = Array.from({ length: 256 }, (_, at) => (at * 37 + 5) & 255);
const asked = (r, from, to, dice = DICE) => {
  const out = [];
  for (let t = from; t <= to; t++)
    for (const shot of resolveSounds(r, { anims: ROAMER_ANIMS, dice }, t)?.shots ?? [])
      if (shot.tick === t) out.push(shot);
  return out;
};
// each asking as its tick, its word and its pitch
const whirs = (...of) =>
  asked(...of).map(({ tick, effect, pitch }) => [tick, Number(effect.split("/")[1]), pitch]);

test("flying slig: its propeller whirs on every third update, and on every other once the size of its speed is its top speed's, a byte's remainder by three picking the word and the next its pitch, 96 up for each whole unit of the size", () => {
  assert.deepEqual(whirs(slig(TRACK), 1, 26), [
    [2, 11, 427],
    [5, 10, 597],
    [8, 9, 767],
    [11, 11, 681],
    [14, 9, 947],
    [18, 11, 1117],
    [20, 10, 1191],
    [22, 11, 1009],
    [24, 10, 1083],
    [26, 9, 1157],
  ]);
  assert.deepEqual(
    whirs(slig(TRACK), 140, 155),
    [
      [140, 9, 1013],
      [143, 10, 735],
      [146, 9, 521],
      [149, 11, 595],
      [152, 10, 413],
      [155, 11, 487],
    ],
    "standing at its line's end, it hovers",
  );
  assert.deepEqual(
    whirs(slig(TRACK), 1, 5, new Array(256).fill(254)),
    [
      [2, 11, 639],
      [5, 11, 735],
    ],
    "a byte of 254 is the top of the 127 either way",
  );
});

test("flying slig: the size of its speed is the larger of its two whole parts, each cut toward nothing, and half the smaller, and its pitch rises no further past a size of eight", () => {
  assert.deepEqual(
    whirs(slig([[100, 300, 400, 700, 8]], { links: [[-1, -1]] }), 1, 32),
    [
      [2, 11, 427],
      [5, 10, 597],
      [8, 9, 767],
      [11, 11, 777],
      [14, 9, 947],
      [17, 11, 1021],
      [20, 10, 1095],
      [23, 11, 913],
      [26, 10, 987],
      [29, 9, 1061],
      [32, 11, 879],
    ],
    "three across and four down at a top speed of six is five",
  );
  const back = slig([[900, 300, 100, 300, 8]]);
  assert.deepEqual(whirs(back, 1, 11), whirs(slig(TRACK), 1, 11), "flown leftward");
  assert.deepEqual(whirs(slig(TRACK, { maxSpeed: 10 }), 20, 40), [
    [20, 10, 1287],
    [23, 11, 1201],
    [26, 10, 1275],
    [28, 9, 1349],
    [30, 11, 1167],
    [32, 9, 1241],
    [34, 11, 1315],
    [36, 10, 1389],
    [38, 11, 1207],
    [40, 10, 1281],
  ]);
});

test("flying slig: its propeller is asked at 90 a side, and at 60 of one at half scale, which its asking says, on dice of its sounds' own", () => {
  const r = slig(TRACK);
  const [front] = asked(r, 1, 2);
  const [behind] = asked(slig(TRACK, { half: true }), 1, 2);
  assert.deepEqual(front, { effect: "sligmove/11", tick: 2, pitch: 427, sides: [90, 90] });
  assert.deepEqual(behind, { ...front, sides: [60, 60], half: true });
  const set = { anims: ROAMER_ANIMS, dice: DICE };
  assert.deepEqual(
    [188, 189].map((t) => Math.round((resolveRecord(r, set, t).x - r.x) * FP)),
    [52428800, 52402586],
    "its pause is 30 and the remainder by 30 of the first byte, 5",
  );
});

test("flying slig: every track line's stored length is the whole part of its measure", () => {
  const json = (f) => JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), "utf8"));
  const { columns, paths } = json("tools/data/lines_ae.json");
  const stored = columns.indexOf("length");
  let tracks = 0;
  for (const lvl of json("public/map_data_ae.json").levels)
    for (const path of lvl.paths)
      for (const [i, [x1, y1, x2, y2, type]] of path.lines.entries()) {
        if (type !== 8) continue;
        tracks++;
        assert.equal(
          paths[lvl.short][path.id][i][stored],
          Math.floor(Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)),
          `${lvl.short} P${path.id} line ${i}`,
        );
      }
  assert.equal(tracks, 529);
});
