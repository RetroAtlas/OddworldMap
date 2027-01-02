import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveEffects } from "../../public/js/engine/givenoff.js";
import { brainAt, resolveRecord } from "../../public/js/engine/motion.js";
import { filedCell } from "../../public/js/model/model.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { pictures } from "../../tools/objects.js";
import { data, sheets } from "./spriterecords.js";

const G = data.AO;
const set = sheets.AO;
const TEMPLE = G.levels.find((l) => l.short === "F2");
const HIVE = TEMPLE.paths.find((p) => p.id === 2);
const [HOLE] = HIVE.tlvs.filter((t) => t.name === "BeeSwarmHole");
const [SACK] = HIVE.tlvs.filter((t) => t.name === "HoneySack");
const [BALL] = HIVE.tlvs.filter((t) => t.name === "RollingBall");

// the hole's own screen with these objects alone on it, each record of theirs
const CELL = filedCell(HOLE, HIVE, G.geometry, "AO");
const LEFT = (CELL % HIVE.w) * G.geometry.worldW + G.geometry.winX;
const TOP = Math.floor(CELL / HIVE.w) * G.geometry.worldH + G.geometry.winY;
const GONE = { name: "none", x1: -9e5, y1: -9e5, x2: -9e5, y2: -9e5 };
const at = (t, wx, wy, fields = {}) => ({
  ...t,
  x1: LEFT + wx,
  y1: TOP + wy,
  x2: LEFT + wx + t.x2 - t.x1,
  y2: TOP + wy + t.y2 - t.y1,
  fields: { ...t.fields, ...fields },
});
const hole = (fields) => at(HOLE, 207, 190, fields);
const target = (wx, wy) => at({ ...SACK, name: "HoneyDripTarget" }, wx, wy);
function screen(made, track = null) {
  const tlvs = HIVE.tlvs.map((t) => (filedCell(t, HIVE, G.geometry, "AO") === CELL ? GONE : t));
  const lines = track ? [...HIVE.lines, [...track, 8]] : HIVE.lines;
  const path = { ...HIVE, lines, tlvs: [...tlvs, ...made] };
  return made.map((t) => spriteDraws(G, TEMPLE, path, t, set)[0]);
}
const swarmsAt = (r, tick) => brainAt(r, set, tick).state.swarms;
const beesOf = (r, tick) => resolveEffects(r, set, tick).filter((e) => e.name === "Bee_Swarm");
const raw = ({ x, y, angle }) => [x, y, angle];

test("bees: the five about a honey sack and the fifteen out of a hole fly as the disc's own code flies them", () => {
  // [level, path, place, [tick, each swarm's bees, the first of them, the last and the sum of
  // where they all are]...], run from each object's place in the dice, the sounds' rolls left out
  for (const [short, id, place, ...states] of [
    [
      "F1",
      2,
      3,
      [1, [1, [96206848, 14811136, 226], [96206848, 14811136, 226], 111017984]],
      [7, [5, [98201740, 16206143, 205], [95487172, 14822559, 121], 560067807]],
      [60, [5, [95169127, 15479471, 192], [96907721, 14140105, 148], 555845575]],
      [1200, [5, [95135783, 15407279, 190], [95395581, 15907229, 88], 556676437]],
    ],
    [
      "F2",
      2,
      76,
      [2, [2, [164797072, 83429758, 244], [164560896, 83230720, 148], 496018446]],
      [
        159,
        [15, [161458028, 65668990, 52], [161947651, 67030333, 107], 3420536501],
        [15, [163571373, 79130497, 31], [162940352, 79448244, 255], 3633826331],
      ],
      [160, [15, [163805943, 78855949, 47], [163202492, 79448244, 15], 3631655618]],
      [
        1101,
        [15, [163733731, 73388260, 225], [163937838, 74952827, 41], 3571506736],
        [1, [164560896, 83230720, 27], [164560896, 83230720, 27], 247791616],
      ],
    ],
  ]) {
    const lvl = G.levels.find((l) => l.short === short);
    const path = lvl.paths.find((p) => p.id === id);
    const [r] = spriteDraws(G, lvl, path, path.tlvs[place], set);
    for (const [tick, ...want] of states) {
      const got = swarmsAt(r, tick).map(({ bees }) => [
        bees.length,
        raw(bees[0]),
        raw(bees.at(-1)),
        bees.reduce((n, b) => n + b.x + b.y, 0),
      ]);
      assert.deepEqual(got, want, `${short} P${id} at ${tick}`);
    }
  }
});

test("bees: a nest has as many about its corner from the first tick as its record says, and its switch sends none after Abe", () => {
  // [level, path, place, what every roll comes to, the tick, where each bee is drawn on its
  // screen], as the disc's own code has them
  for (const [short, id, place, dice, ticks, ...want] of [
    ["F1", 5, 50, 128, 1, "170,78"],
    ["F1", 5, 50, 128, 40, "174,86", "176,83", "177,71", "178,75", "178,79"],
    ["D1", 4, 26, 77, 60, "190,162"],
    ["L1", 2, 48, 3, 90, "101,23", "74,33", "80,29", "86,25", "93,23"],
  ]) {
    const path = G.levels.find((l) => l.short === short).paths.find((p) => p.id === id);
    const cell = filedCell(path.tlvs[place], path, G.geometry, "AO");
    const nest = { short, path: id, place, cell, object: {}, beside: [place], dice, ticks };
    const corners = pictures(G, set, nest)
      .at(-1)
      .map((p) => `${p.at.slice(0, 2)}`);
    assert.deepEqual(corners.sort(), want, `${short} P${id} at ${ticks}`);
  }
  const nest = { name: "Bees", x1: LEFT + 200, y1: TOP + 60, x2: LEFT + 224, y2: TOP + 84 };
  const made = (fields) =>
    screen([{ ...nest, fields: { switch_id: 0, swarm_size: 20, ...fields } }])[0];
  for (const [amount, want] of [
    [0, 0],
    [3, 3],
    [40, 15],
    [-1, 0],
  ])
    assert.equal(beesOf(made({ amount_of_bees: amount }), 60).length, want, `${amount}`);
  const r = made({ amount_of_bees: 5, switch_id: 1 });
  assert.equal(swarmsAt(r, 60).length, 1);
  assert.deepEqual([r.anim, r.cycle.free], [null, true]);
});

test("bees: one dead level with its point and to its right turns down for it, as on the disc", () => {
  const [r] = screen([at(SACK, 200, 60)]);
  const level = { ...set, dice: Array.from({ length: 256 }, (_, i) => (i % 2 ? 0 : 128)) };
  const first = (tick) => raw(brainAt(r, level, tick).state.swarms[0].bees[0]);
  assert.deepEqual(first(6), [165412844, 74711040, 0]);
  assert.deepEqual(first(7), [165674984, 74711040, 228]);
});

test("bees: a hole's record sets how many it sends, how fast and where to, its counts and its speed read as the disc reads them", () => {
  // [the fields set, its first swarm's bees at tick 40, the first of them, where they make for]
  for (const [fields, want] of [
    [{ bees_amount: 16 }, [15, [163673975, 79358987, 109], [163121485, 79790887]]],
    [{ bees_amount: -1 }, [0, null, [163121485, 79790887]]],
    [{ movement_type: 0 }, [15, [164106314, 82853124, 45], [164560896, 83230720]]],
    [{ movement_type: 3 }, [15, [164106314, 82853124, 45], [164560896, 83230720]]],
    [{ speed: 0 }, [15, [163324483, 83182277, 205], [163680135, 82211026]]],
    [{ speed: -100 }, [15, [164576098, 84152122, 45], [165416992, 84603364]]],
  ]) {
    const [r] = screen([hole(fields)]);
    const [{ bees, tx, ty }] = swarmsAt(r, 40);
    const got = [bees.length, bees.length ? raw(bees[0]) : null, [tx, ty]];
    assert.deepEqual(got, want, JSON.stringify(fields));
  }
  // one fast enough to pass its track's end on its first tick is gone with it
  assert.equal(swarmsAt(screen([hole({ speed: 30000 })])[0], 1).length, 0);
  // and one sent after Abe goes nowhere with nobody to chase
  const [after] = screen([hole({ movement_type: 1 })]);
  for (const tick of [1, 101]) assert.equal(swarmsAt(after, tick).length, 0);
});

test("bees: a screen keeps four swarms alive at once, one made past them dead as it is made", () => {
  const counts = (r, ...ticks) => ticks.map((tick) => swarmsAt(r, tick).length);
  // a swarm is 159 ticks on the hole's track, and one waits for the tick after it has gone
  const [quick] = screen([hole({ start_interval: 10 })]);
  const ticks = [1, 10, 11, 21, 31, 41, 159, 160, 161, 169, 170, 171];
  assert.deepEqual(counts(quick, ...ticks), [1, 1, 2, 3, 4, 4, 4, 3, 4, 4, 3, 4]);
  const sacks = screen([50, 100, 150, 200, 250].map((wx) => at(SACK, wx, 50)));
  assert.deepEqual(
    sacks.map((r) => beesOf(r, 9).length),
    [5, 5, 5, 5, 0],
  );
  assert.ok(sacks.every((r) => resolveRecord(r, set, 9)));
  // two sacks leave a hole beside them two, wherever it stands among them
  const sent = screen([at(SACK, 50, 50), hole({ start_interval: 30 }), at(SACK, 100, 50)]);
  assert.deepEqual(
    [1, 31, 61, 91].map((tick) => new Set(swarmsAt(sent[1], tick)).size),
    [3, 4, 4, 4],
  );
  assert.deepEqual([5, 5], [beesOf(sent[0], 91).length, beesOf(sent[2], 91).length]);
});

test("bees: a swarm that hovers is gone as its first bee leaves its screen, and its honey sack hangs on", () => {
  // [the sack's corner from its screen's, its scale, the last tick of its bees on the disc]
  for (const [wx, wy, scale, last] of [
    [3, 100, 0, 2],
    [100, 2, 0, 21],
    [366, 100, 0, 17],
    [100, 238, 0, 3],
    [0, 0, 0, 2],
    [368, 100, 0, 17],
    [100, 240, 1, 2],
  ]) {
    const [r] = screen([at(SACK, wx, wy, { scale })]);
    const alive = [last, last + 1, 300].map((tick) => swarmsAt(r, tick).length);
    assert.deepEqual(alive, [1, 0, 0], `${wx}, ${wy}`);
  }
  for (const corner of [
    [-1, 100],
    [369, 100],
    [100, -1],
    [100, 241],
  ])
    assert.deepEqual(screen([at(SACK, ...corner)]), [undefined], `${corner}`);
});

test("bees: a hole whose rect lies off its screen sends one swarm and no other, and one a ball lies over none", () => {
  const across = [LEFT - 40, TOP + 120, LEFT + 60, TOP + 100];
  const sent = (wx) => {
    const [r] = screen([at(HOLE, wx, 100)], across);
    return [1, 31, 101].map((tick) => swarmsAt(r, tick).length);
  };
  assert.deepEqual(sent(-30), [1, 1, 0]);
  assert.deepEqual(sent(-20), [1, 0, 1]);
  const over = (wy, first) => {
    const made = [at(BALL, 200, wy), hole()];
    const r = screen(first ? made : made.toReversed())[first ? 1 : 0];
    return swarmsAt(r, 1).length;
  };
  assert.deepEqual([over(205, true), over(210, true), over(210, false)], [1, 0, 0]);
});

test("bees: each on its screen is drawn in the frame its swarm stands in, over the scenery, the first whole and the rest its copies", () => {
  const [r] = screen([hole({ start_interval: 10 })]);
  // as its render draws the four swarms: how many of each, each one's frame and its first two's places
  const drawn = beesOf(r, 136);
  const heads = drawn.flatMap((b, k) => (b.copy ? [] : [k]));
  assert.deepEqual(heads, [0, 8, 22, 37]);
  assert.equal(drawn.length, 52);
  const placed = ({ x, y }) => [Math.trunc(x) - LEFT, Math.trunc(y) - TOP];
  assert.deepEqual(
    heads.map((k) => drawn[k].frame),
    [1, 0, 1, 0],
  );
  assert.deepEqual(
    [0, 1, 8, 9].map((k) => placed(drawn[k])),
    [
      [194, 4],
      [192, 2],
      [147, 13],
      [139, 9],
    ],
  );
  for (const rec of [r, screen([at(SACK, 200, 60)])[0]])
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((tick) => beesOf(rec, tick)[0].frame),
      [0, 0, 1, 1, 0],
    );
  for (const b of drawn)
    assert.deepEqual([b.layer, b.scale, b.blend, b.rgb], [38, 1, 0, [105, 105, 105]]);
  // a sack's are as old as the sack, a hole's as old as their swarm
  const [beside] = screen([at(SACK, 200, 60)]);
  assert.deepEqual([beesOf(beside, 5)[0].age, beesOf(r, 5)[0].age], [null, 4]);
  // a sack's at the sack's scale, a hole's at full
  for (const scale of [0, 1]) {
    const drawn = screen([at(SACK, 200, 60, { scale }), at(HOLE, 20, 100, { scale })]);
    assert.deepEqual(
      drawn.map((rec) => beesOf(rec, 1)[0].scale),
      [scale ? 0.5 : 1, 1],
    );
  }
});

test("honey sack: a drip falls from the first target its screen lists, on the ninety-first tick and every ninety-one after, and is drawn in the frames that reach the screen", () => {
  const drips = (r, tick) => resolveEffects(r, set, tick).filter((e) => e.name === "Honey_Drip");
  const [r] = screen([at(SACK, 200, 60), target(190, 180), target(90, 170)]);
  const frames = (...ticks) => ticks.map((tick) => drips(r, tick).map((d) => d.frame));
  assert.deepEqual(frames(90, 91, 92, 93, 111, 112), [[], [0], [0], [1], [10], []]);
  assert.deepEqual(frames(181, 182, 273), [[], [0], [0]]);
  const [d] = drips(r, 91);
  assert.deepEqual(
    [d.x, d.y, d.layer, d.scale, d.semi, d.blend, d.rgb],
    [LEFT + 190, TOP + 185, 22, 1, undefined, 0, [128, 128, 128]],
  );
  assert.deepEqual(drips(screen([at(SACK, 200, 60)])[0], 91), []);
  // [the target from its screen's corner, whether the disc's render draws the drip's first frame]
  for (const [corner, drawn] of [
    [[-10, 100], true],
    [[-13, 100], false],
    [[379, 100], true],
    [[381, 100], false],
    [[190, -2], false],
    [[190, 300], true],
  ])
    assert.equal(drips(screen([at(SACK, 200, 60), target(...corner)])[0], 91).length, +drawn);
});

test("honey sack: it hangs on one layer at either scale and sways by its animation, its bees no part of it", () => {
  for (const scale of [0, 1]) {
    const [r] = screen([at(SACK, 200, 60, { scale })]);
    assert.deepEqual([r.anim, r.layer, r.scale], ["HoneySack_Hanging", 33, scale ? 0.5 : 1]);
    assert.deepEqual(
      [1, 4, 5, 9, 13, 17].map((t) => resolveRecord(r, set, t).frame),
      [0, 0, 1, 2, 3, 0],
    );
  }
  const [r] = screen([hole()]);
  assert.deepEqual([r.anim, r.cycle.free], [null, true]);
});
