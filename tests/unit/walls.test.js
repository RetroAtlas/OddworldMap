import { test } from "node:test";
import assert from "node:assert/strict";
import { BRAINS } from "../../public/js/engine/brains.js";
import { brainAt, resolveSounds } from "../../public/js/engine/motion.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { creature } from "./creatures.js";
import { GAMES, data, sheets } from "./spriterecords.js";

// a placed path, and the records of the object it lists at a place
const pathOf = (g, short, id) => {
  const lvl = data[g].levels.find((l) => l.short === short);
  return { lvl, path: lvl.paths.find((p) => p.id === id) };
};
function placed(g, short, id, place) {
  const { lvl, path } = pathOf(g, short, id);
  return spriteDraws(data[g], lvl, path, path.tlvs[place], sheets[g]);
}
// the ticks a wall buzzes on through so many, a tick once for each buzz, the patrols walking or held
function buzzed(r, set, ticks = 5, held = false) {
  const out = [];
  for (let tick = 1; tick <= ticks; tick++)
    for (const s of resolveSounds(r, set, tick, held ? null : tick).shots)
      if (s.tick === tick && s.effect === "ElectricGateLoud") out.push(tick);
  return out;
}

// a wall on at 500, 300 whose one frame's rect makes its update's rect 496, 238 to 504, 305, with what it looks at
const boxed = (n, fps, ...rects) => ({
  fps,
  loop: true,
  loop_start: 0,
  frames: Array.from({ length: n }, (_, i) => [0, i, 0, 1, 1, 0, 0, ...rects[i % rects.length]]),
});
const WALL = boxed(1, 1, [-13, -67, 10, 0]);
const guarded = (game, near, anims = {}, seed = 0, half = false) => [
  {
    anim: "Electric_Wall",
    x: 500,
    y: 300,
    scale: 1,
    flip: false,
    frame: 0,
    cycle: { kind: "wall", game, seed, half, at: { x: 500, y: 300 }, near },
  },
  { anims: { Electric_Wall: WALL, ...anims }, dice: new Array(256).fill(0) },
];
// a living object that answers a rect of its own, and one looked at by its body's record
const own = (rect) => ({ rec: { lives: { rect } }, first: false });
const bodied = (rec, off = [0, 0], first = false) => ({
  rec: { ...rec, lives: { off, half: false } },
  first,
});

test("walls: an electric wall buzzes on every third frame for each living object whose rect, fifty units wider to either side, meets its own and does not touch it, edges among them, as both discs' updates were run", () => {
  // each rect with whether the disc buzzed for it on frames 1002 and 1005, and for none on 1003 and 1004
  for (const [rect, buzzes] of [
    [[554, 218, 584, 238], true],
    [[555, 218, 585, 238], false],
    [[504, 218, 534, 238], false],
    [[505, 218, 535, 238], true],
    [[554, 217, 584, 237], false],
    [[554, 305, 584, 325], true],
    [[554, 306, 584, 326], false],
    [[416, 218, 446, 238], true],
    [[415, 218, 445, 238], false],
    [[466, 218, 496, 238], false],
    [[465, 218, 495, 238], true],
    [[416, 305, 446, 325], true],
    [[470, 150, 530, 237], false],
    [[470, 306, 530, 400], false],
  ])
    for (const game of GAMES)
      assert.deepEqual(
        buzzed(...guarded(game, [own(rect)])),
        buzzes ? [2, 5] : [],
        `${game} ${rect}`,
      );
  // one in reach, one that touches and one in reach again: the disc buzzed twice a frame
  const three = [
    [554, 218, 584, 238],
    [504, 218, 534, 238],
    [416, 305, 446, 325],
  ].map(own);
  assert.deepEqual(buzzed(...guarded("AE", three), 8), [2, 2, 5, 5, 8, 8]);
  assert.deepEqual(buzzed(...guarded("AO", []), 8), [], "a wall with nothing beside it");
});

test("walls: an electric wall's buzz is the camera's call for ElectricGateLoud at 45, asked after its spark, Exoddus's of the background saying so, its pitch's byte from the wall's place in the dice a tick on each tick", () => {
  const near = [own([554, 218, 584, 238]), own([416, 305, 446, 325])];
  for (const [game, half] of [
    ["AO", false],
    ["AE", false],
    ["AO", true],
    ["AE", true],
  ]) {
    const [r, set] = guarded(game, near, {}, 250, half);
    const behind = game === "AE" && half ? { half: true } : {};
    // a first timer of 25 brings the second spark onto a third frame; the buzzes of tick 26 read places 20 and 21
    Object.assign(set.dice, { 251: 1, 252: 2, 20: 4, 21: 3, 255: 1, 0: 5 });
    const { shots } = resolveSounds(r, set, 26);
    assert.deepEqual(
      shots,
      [
        { effect: "BirdPortalSpark", tick: 26, volume: 45, pitch: 1, ...behind },
        { effect: "ElectricGateLoud", tick: 26, volume: 45, pitch: 0, ...behind },
        { effect: "ElectricGateLoud", tick: 26, volume: 45, pitch: -1, ...behind },
      ],
      `${game} ${half}`,
    );
    const pitches = (tick) =>
      resolveSounds(r, set, tick)
        .shots.filter((s) => s.tick === tick)
        .map((s) => s.pitch);
    assert.deepEqual(
      [pitches(2), pitches(5)],
      [
        [1, -1],
        [0, 1],
      ],
      `${game}: round the table's end`,
    );
  }
});

test("walls: an electric wall takes its own rect from the frame its last animation step left it on, five units down", () => {
  // a second frame a unit shorter at each end: its rect 496, 239 to 504, 304
  const wall = { Electric_Wall: boxed(2, 1, [-13, -67, 10, 0], [-13, -66, 10, -1]) };
  const above = [own([554, 218, 584, 238])],
    below = [own([554, 305, 584, 325])];
  assert.deepEqual(
    buzzed(...guarded("AE", above, wall), 14),
    [2, 8, 14],
    "the frames topped at 238",
  );
  assert.deepEqual(buzzed(...guarded("AO", below, wall), 14), [2, 8, 14], "and footed at 305");
  const mid = [own([554, 239, 584, 304])];
  assert.deepEqual(buzzed(...guarded("AE", mid, wall), 14), [2, 5, 8, 11, 14]);
});

// a brain that goes two units a tick
BRAINS.strider = (st) => {
  st.dx += 2;
};

test("walls: an electric wall finds a living object's rect in its body's frame at its object's point, mirrored and upended with it and scaled, where its update leaves it or left it", () => {
  const Body = boxed(1, 1, [-6, -20, 24, 0]);
  const body = (x, y, o = {}) => ({ anim: "Body", x, y, scale: 1, flip: false, frame: 0, ...o });
  const reached = (rec, off) => buzzed(...guarded("AE", [bodied(rec, off)], { Body })).length > 0;
  assert.deepEqual([reached(body(560, 300)), reached(body(561, 300))], [true, false]);
  assert.deepEqual(
    [reached(body(563, 305), [3, 5]), reached(body(563, 305), [2, 5])],
    [true, false],
    "by its point, the record drawn off it",
  );
  assert.equal(reached(body(560, 239), [0, 1]), true, "its foot on the wall's top by its point");
  assert.equal(reached(body(560, 239), [0, 2]), false);
  assert.deepEqual(
    [reached(body(578, 300, { flip: true })), reached(body(578, 300))],
    [true, false],
    "mirrored",
  );
  assert.deepEqual(
    [reached(body(560, 218, { flipY: true })), reached(body(560, 218))],
    [true, false],
    "upended",
  );
  assert.deepEqual(
    [reached(body(557, 300, { scale: 0.5 })), reached(body(558, 300, { scale: 0.5 }))],
    [true, false],
    "at half scale",
  );
  assert.equal(reached(body(560, 300, { anim: "Gone" })), false, "one that shows nothing");
  // a body that shows nothing is found in the frame the animation its mark names has stepped to:
  // two frames of eight ticks, the second alone in reach, which stands through ticks 9 to 16 and
  // from 25, a tick behind the wall's update
  const Held = boxed(2, 8, [-5, -20, 24, 0], [-6, -20, 24, 0]);
  const unseen = { ...body(560, 300), anim: null };
  const held = {
    rec: { ...unseen, lives: { off: [0, 0], half: false, art: "Held" } },
    first: false,
  };
  assert.deepEqual(buzzed(...guarded("AE", [held], { Held }), 26), [11, 14, 17, 26]);
  // a walker from 396 comes in reach forty units on: by the update that comes first on tick 20, by one that comes after on 21
  const walker = (first) => {
    const rec = { ...creature("Walk", "strider"), x: 396, y: 300 };
    return guarded("AO", [bodied(rec, [0, 0], first)], { Walk: boxed(1, 1, [-10, -20, 10, 0]) });
  };
  assert.deepEqual(buzzed(...walker(true), 26), [20, 23, 26]);
  assert.deepEqual(buzzed(...walker(false), 26), [23, 26]);
  const patrol = walker(true);
  patrol[0].cycle.near[0].rec.cycle.patrol = true;
  assert.deepEqual(buzzed(...patrol, 26, true), [], "a patrol held where it is placed");
  assert.deepEqual(buzzed(...patrol, 26), [20, 23, 26], "and one that walks");
});

// a placed path with records of its own in place of its objects, each a placed one moved, as each is drawn
function laid(g, short, id, ...tlvs) {
  const { lvl, path } = pathOf(g, short, id);
  const made = { ...path, tlvs };
  return tlvs.map((t) => spriteDraws(data[g], lvl, made, t, sheets[g]));
}
const moved = (t, x, y, scale = 0) => ({
  ...t,
  x1: x,
  y1: y,
  x2: x + t.x2 - t.x1,
  y2: y + t.y2 - t.y1,
  fields: { ...t.fields, scale },
});
// the first object of a kind a game places, to move
const any = (g, name) => {
  for (const lvl of data[g].levels)
    for (const path of lvl.paths) for (const t of path.tlvs) if (t.name === name) return t;
  return null;
};
// what the last record laid looks at: each body's animation, where it is drawn, its scale and how its body stands to it
const near = (recs) => recs.at(-1)[0].cycle.near;
const seen = (recs) =>
  near(recs).map(({ rec, first }) => [rec.anim, rec.x, rec.scale, rec.lives.off, first]);

test("walls: an electric wall's rule hands it every body its path's rules mark as a living object's: Oddysee's of either scale, one that stays put within 200 units across and a patrol wherever it is built, each with whether its update comes first", () => {
  // the Stock Yards' wall at 574 with its Mine, one of the background and one 200 units off, two 201 off, and one listed after it
  const yards = pathOf("AO", "E2", 2).path.tlvs;
  const [mine, fence] = [yards[13], yards[20]];
  const stood = laid(
    "AO",
    "E2",
    2,
    mine,
    moved(mine, 520, 292, 1),
    moved(mine, 763, 292),
    moved(mine, 762, 292),
    moved(mine, 361, 292),
    fence,
  );
  assert.deepEqual(
    seen(stood),
    [
      ["Mine", 514, 1, [0, 5], true],
      ["Mine", 532, 0.5, [0, 5], true],
      ["Mine", 774, 1, [0, 5], true],
    ],
    "but the Mines at 775 and 373, 201 units off to either side",
  );
  const late = laid("AO", "E2", 2, fence, mine)[0][0].cycle.near;
  assert.deepEqual(
    late.map((o) => o.first),
    [false],
    "one the path lists after the wall",
  );
  // the Barracks' wall at 276 with two scrubbers of a screen, the second drawn three units off its point, and two Sligs that patrol 600 units off, the second stacked too
  const bunks = pathOf("AE", "BA", 13).path.tlvs;
  const [scrubber, wall] = [bunks[30], bunks[26]];
  const slig = pathOf("AE", "BA", 1).path.tlvs[30];
  const full = laid(
    "AE",
    "BA",
    13,
    scrubber,
    moved(scrubber, 251, 340),
    moved(slig, 876, 340),
    moved(slig, 901, 340),
    wall,
  );
  assert.deepEqual(seen(full), [
    ["Mudokon_CrouchScrub", 312, 1, [0, 0], true],
    ["Mudokon_CrouchScrub", 265, 1, [3, 0], true],
    ["Slig_Idle", 887, 1, [0, 0], true],
    ["Slig_Idle", 915, 1, [3, 0], true],
  ]);
});

test("walls: an electric wall is on where a fresh game's reading of its switch is another than its start state, the always-on id reading on and every other off, one off the games' table of them by the map's choice, as both discs' updates test it", () => {
  for (const [g, short, id] of [
    ["AO", "E2", 2],
    ["AE", "BA", 13],
  ]) {
    const wall = any(g, "ElectricWall");
    const on = (start_state, switch_id) =>
      laid(g, short, id, { ...wall, fields: { ...wall.fields, start_state, switch_id } })[0]
        .map((r) => r.cycle.kind)
        .join();
    assert.deepEqual(
      [on(1, 5), on(1, 0), on(0, 1), on(2, 1), on(2, 7), on(-1, 0), on(1, 256), on(1, -1)],
      Array(8).fill("wall"),
      `${g}: on`,
    );
    assert.deepEqual(
      [on(0, 5), on(0, 0), on(1, 1), on(0, 256), on(0, -1)],
      Array(5).fill(""),
      `${g}: off`,
    );
  }
});

test("walls: a wall looks at a living object that shows nothing by the animation it holds unseen, at its own point: a Glukkon that waits on its switch, built a full grid to the side it is to appear from, a bomb that waits on an alarm and a Paramite that waits to drop, twenty units up or a grid to a side", () => {
  const wall = pathOf("AE", "BA", 13).path.tlvs[26];
  const set = (t, x, y, fields) => ({ ...moved(t, x, y), fields: { ...t.fields, ...fields } });
  // what the wall at 276 looks at of one object laid beside it, and whether it buzzes for it
  const met = (t) => {
    const recs = laid("AE", "BA", 13, t, wall);
    const [{ rec }] = near(recs);
    const [guard] = recs.at(-1);
    const buzzes = buzzed(guard, sheets.AE, 2).length > 0;
    return [rec.anim, rec.lives.art, rec.x, rec.y, rec.flip, buzzes];
  };
  const glukkon = any("AE", "Glukkon");
  const waits = (spawn_type, more) =>
    met(set(glukkon, 226, 300, { spawn_switch_id: 5, spawn_type, glukkon_type: 1, ...more }));
  assert.deepEqual(waits(0), [null, "Glukkon_Aslik_Idle", 238, 360, false, true]);
  assert.deepEqual(waits(1), [null, "Glukkon_Aslik_Idle", 213, 300, false, true]);
  assert.deepEqual(
    waits(2, { glukkon_type: 2, scale: 0 }),
    [null, "Glukkon_Dripik_Idle", 263, 360, true, false],
    "one whose rect touches the wall",
  );
  assert.deepEqual(waits(0, { start_direction: 1 }).slice(2, 5), [238, 360, true]);
  // one of the background is built a full grid to its side all the same
  const small = set(glukkon, 226, 300, { spawn_switch_id: 5, spawn_type: 1, scale: 1 });
  const [[behind]] = laid("AE", "BA", 13, small);
  assert.deepEqual([behind.x, behind.scale, behind.lives.half], [213, 0.5, true]);
  assert.deepEqual(
    met(set(glukkon, 226, 300, { spawn_switch_id: 0, glukkon_type: 1 })).slice(0, 4),
    ["Glukkon_Aslik_Idle", undefined, 238, 360],
    "one that stands in sight",
  );
  const bomb = set(any("AE", "MovingBomb"), 240, 320, { triggered_by_alarm: 1 });
  assert.deepEqual(met(bomb), [null, "MovingBomb", 240, 320, false, true]);
  const drops = (entrance_type) => met(set(any("AE", "Paramite"), 240, 320, { entrance_type }));
  assert.deepEqual([2, 3, 4].map(drops), [
    [null, "Paramite_Idle", 262, 300, false, false],
    [null, "Paramite_Idle", 237, 320, false, true],
    [null, "Paramite_Idle", 287, 320, true, false],
  ]);
  // Oddysee's bomb that waits on an alarm, beside the Stock Yards' wall at 574
  const yards = pathOf("AO", "E2", 2).path.tlvs;
  const hidden = set(any("AO", "MovingBomb"), 520, 292, { triggered_by_alarm: 1 });
  const [{ rec }] = near(laid("AO", "E2", 2, hidden, yards[20]));
  assert.deepEqual([rec.anim, rec.lives.art, rec.x, rec.y], [null, "MovingBomb", 520, 292]);
});

test("walls: Exoddus's wall looks at the living objects whose scale's word is its own, a wall of the background at those of the background, and a Slog's and a slap lock's word is in front wherever they are placed", () => {
  const bunks = pathOf("AE", "BA", 13).path.tlvs;
  const [scrubber, wall] = [bunks[30], bunks[26]];
  const both = [scrubber, moved(scrubber, 226, 340, 1)];
  assert.deepEqual(
    seen(laid("AE", "BA", 13, ...both, wall)).map((o) => o[2]),
    [1],
    "a wall in front, of two scrubbers",
  );
  const behind = laid("AE", "BA", 13, ...both, moved(wall, 276, 360, 1));
  assert.deepEqual(
    seen(behind).map((o) => o[2]),
    [0.5],
    "a wall of the background",
  );
  const [guard] = behind.at(-1);
  const asked = resolveSounds(guard, sheets.AE, 2).shots.filter((s) => s.tick === 2);
  assert.deepEqual(
    asked.map((s) => [s.effect, s.volume, s.half]),
    [["ElectricGateLoud", 45, true]],
    "which buzzes for it, saying so",
  );
  // a Slog and a slap lock placed in the background beside the wall in front, and beside one of the background
  const [slog, lock] = [any("AE", "Slog"), any("AE", "SlapLock")];
  const pair = [moved(slog, 300, 340, 1), moved(lock, 320, 340, 1)];
  const planes = (recs) => near(recs).map(({ rec }) => [rec.anim.split("_")[0], rec.lives.half]);
  assert.deepEqual(planes(laid("AE", "BA", 13, ...pair, wall)), [
    ["Slog", false],
    ["SlapLock", false],
  ]);
  assert.deepEqual(planes(laid("AE", "BA", 13, ...pair, moved(wall, 276, 360, 1))), []);
  // Oddysee's wall makes no test of a scale
  const yards = pathOf("AO", "E2", 2).path.tlvs;
  const back = laid("AO", "E2", 2, moved(yards[13], 520, 292, 1), yards[20]);
  assert.deepEqual(
    near(back).map(({ rec }) => rec.lives.half),
    [true],
  );
});

test("walls: a Slig and a Scrab placed in the background beside the Bonewerkz's background wall set it buzzing, at two thirds", () => {
  const works = pathOf("AE", "BW", 3).path.tlvs;
  const fence = works[3];
  assert.deepEqual([fence.x1, fence.y1, fence.fields.scale], [1300, 200, 1]);
  const [slig, scrab] = [pathOf("AE", "BA", 1).path.tlvs[30], any("AE", "Scrab")];
  const recs = laid("AE", "BW", 3, moved(slig, 1260, 180, 1), moved(scrab, 1330, 170, 1), fence);
  assert.deepEqual(
    seen(recs).map((o) => o.slice(0, 3)),
    [
      ["Slig_Idle", 1261, 0.5],
      ["Scrab_Idle", 1339, 0.5],
    ],
  );
  const [guard] = recs.at(-1);
  for (const held of [true, false]) {
    const asked = resolveSounds(guard, sheets.AE, 2, held ? null : 2).shots.filter(
      (s) => s.tick === 2,
    );
    assert.deepEqual(
      asked.map((s) => [s.effect, s.volume, s.half]),
      Array(2).fill(["ElectricGateLoud", 45, true]),
      held ? "the patrols held" : "the patrols walking",
    );
  }
  assert.equal(
    buzzed(guard, sheets.AE, 60, true).length,
    2 * 20,
    "for as long as they stand there",
  );
});

// the kinds of record whose object each game builds on its living objects' constructor, but those its wall passes over and Abe
const LIVING = {
  AO: [
    "ChimeLock",
    "FallingItem",
    "Glukkon",
    "LiftMudokon",
    "LiftPoint",
    "MeatSack",
    "Mine",
    "MovingBomb",
    "Mudokon",
    "Paramite",
    "RingMudokon",
    "RockSack",
    "RollingBall",
    "RollingBallStopper",
    "Scrab",
    "SecurityClaw",
    "SecurityOrb",
    "Slig",
    "SlingMudokon",
    "Slog",
    "TimedMine",
    "TrapDoor",
    "UXB",
  ],
  AE: [
    "BoneBag",
    "CrawlingSlig",
    "DoorBlocker",
    "Fleech",
    "FlyingSlig",
    "Glukkon",
    "Greeter",
    "LiftPoint",
    "MeatSack",
    "Mine",
    "MineCar",
    "MovingBomb",
    "Mudokon",
    "Paramite",
    "RockSack",
    "Scrab",
    "SecurityClaw",
    "SecurityOrb",
    "SlamDoor",
    "SlapLock",
    "Slig",
    "Slog",
    "Slurg",
    "TrapDoor",
    "UXB",
  ],
};

test("walls: every kind of object a game keeps among the living marks one body among the records each placed one is drawn as, one that shows nothing naming the animation its object holds unseen, and no other kind marks any", () => {
  for (const g of GAMES) {
    const marked = new Set();
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs) {
          const recs = spriteDraws(data[g], lvl, path, t, sheets[g]);
          const bodies = recs.filter((r) => r.lives);
          const where = `${g} ${t.name} ${lvl.short} P${path.id} at ${t.x1},${t.y1}`;
          if (!LIVING[g].includes(t.name)) assert.equal(bodies.length, 0, where);
          else if (recs.length) assert.equal(bodies.length, 1, where);
          for (const { lives, anim } of bodies) {
            marked.add(t.name);
            assert.ok(lives.off.every(Number.isFinite), where);
            assert.equal(anim === null, lives.art in sheets[g].anims, `${where}: its art`);
            assert.equal(typeof lives.half, "boolean", where);
            if (t.name === "TrapDoor")
              assert.deepEqual(lives.rect, [t.x1, t.y1, t.x2, t.y2], `${where}: its record's rect`);
            else assert.equal(lives.rect, undefined, where);
          }
        }
    assert.deepEqual([...marked].sort(), LIVING[g], g);
  }
});

test("walls: a body's mark is how far its record is drawn from its object's point: a brain's own point for every placed walker, and the render's offsets for what stands still", () => {
  // each placed body whose brain keeps its object's point, a flying Slig's twenty by its scale under its track with its bob
  const FP = 65536;
  const kinds = new Set();
  for (const g of GAMES)
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs)
          for (const r of spriteDraws(data[g], lvl, path, t, sheets[g])) {
            if (!r.lives || r.cycle?.kind !== "brain") continue;
            const { state: st, dx, dy } = brainAt(r, sheets[g], 1);
            const point =
              st.px !== undefined
                ? [st.px / FP, (st.py + st.bob) / FP + 20 * r.scale]
                : st.x !== undefined && st.x0 !== undefined
                  ? [st.x, st.y]
                  : null;
            if (!point) continue;
            kinds.add(`${g} ${r.cycle.brain}`);
            const [ox, oy] = r.lives.off;
            const where = `${g} ${t.name} ${lvl.short} P${path.id} at ${t.x1},${t.y1}`;
            assert.ok(Math.abs(r.x + dx - ox - point[0]) < 1e-9, `${where} across`);
            assert.ok(Math.abs(r.y + dy - oy - point[1]) < 1e-9, `${where} down`);
          }
  assert.deepEqual([...kinds].sort(), [
    "AE bomb",
    "AE fleech",
    "AE flyslig",
    "AE glukkon",
    "AE greeter",
    "AE paramite",
    "AE scrab",
    "AE slig",
    "AE slurg",
    "AO bomb",
    "AO liftMudokon",
    "AO paramite",
    "AO scrab",
    "AO slig",
  ]);
  // two of a kind on one screen, the second stacked three units off its point; a Slog a unit down, and an upended slam door 68 up
  const offs = (g, short, id, ...tlvs) =>
    laid(g, short, id, ...tlvs).map((recs) => recs.find((r) => r.lives)?.lives.off);
  const bunks = pathOf("AE", "BA", 13).path.tlvs;
  const [slog, paramite, door] = ["Slog", "Paramite", "SlamDoor"].map((name) => any("AE", name));
  assert.deepEqual(offs("AE", "BA", 13, moved(slog, 300, 340), moved(slog, 320, 340)), [
    [0, 1],
    [3, 1],
  ]);
  assert.deepEqual(offs("AE", "BA", 13, moved(slog, 300, 340, 1)), [[0, 2]], "in the background");
  assert.deepEqual(offs("AE", "BA", 13, moved(paramite, 300, 340), moved(paramite, 320, 340)), [
    [0, 0],
    [3, 0],
  ]);
  const hung = {
    ...door,
    fields: { ...door.fields, start_shut: 1, switch_id: 0, flip_on_y_axis: 1 },
  };
  assert.deepEqual(offs("AE", "BA", 13, moved(hung, 300, 340), bunks[30]), [
    [0, -68],
    [0, 0],
  ]);
  const yards = pathOf("AO", "E2", 2).path.tlvs;
  const bomb = placed("AO", "R2", 5, 14).find((r) => r.lives);
  assert.deepEqual(
    [bomb.anim, bomb.lives.off],
    ["MovingBomb", [0, 0]],
    "a bomb's render adds none",
  );
  assert.deepEqual(offs("AO", "E2", 2, yards[13]), [[0, 5]], "Oddysee's five");
});

test("walls: no frame of any animation reaches further across from its point than a body in sight may stand short of a wall's reach", () => {
  for (const g of GAMES)
    for (const [name, a] of Object.entries(sheets[g].anims))
      for (const f of a.frames)
        assert.ok(Math.max(Math.abs(f[7]), Math.abs(f[9])) <= 200 - 50 - 4, `${g} ${name}`);
});

// what a placed wall looks at: each body's animation, a rect for an object that answers its own
const lookedAt = (wall) =>
  wall.cycle.near.map(({ rec }) => (rec.lives.rect ? rec.lives.rect.join() : rec.anim));

test("walls: a placed electric wall buzzes for the living objects in its reach: a Mudokon, a Slig that walks by, a flying one, a Mine, a UXB, a bomb, a lift's platform, a shut slam door and a trap door", () => {
  const wall = (g, ...at) => placed(g, ...at)[0];
  const first = (g, r, n, ticks = 60) => buzzed(r, sheets[g], ticks).slice(0, n);
  // Rupture Farms' scrubber, Zulag 2's lift, the Stock Yards' Mine and Rupture Farms' UXB and bomb
  const scrubbed = wall("AO", "R1", 15, 131);
  assert.deepEqual(first("AO", scrubbed, 4), [2, 5, 8, 11]);
  assert.deepEqual(scrubbed.cycle.at, { x: 1572, y: 798 });
  assert.equal(scrubbed.y, 803, "drawn five below its point");
  assert.deepEqual(first("AO", wall("AO", "R2", 13, 45), 5), [2, 8, 11, 14, 17]);
  assert.deepEqual(first("AO", wall("AO", "E2", 2, 20), 5), [8, 14, 17, 23, 32]);
  assert.deepEqual(first("AO", wall("AO", "R1", 16, 79), 4), [11, 14, 17, 20]);
  assert.deepEqual(first("AO", wall("AO", "R2", 5, 12), 3), [2, 5, 8]);
  // the Board Room's two Mines beside one wall
  assert.deepEqual(first("AO", wall("AO", "R6", 6, 73), 4), [2, 2, 5, 5]);
  // the Barracks: a trap door and a Slig that walks off, a shut slam door, a flying Slig, a Mudokon
  const trapped = wall("AE", "BA", 1, 21);
  assert.ok(lookedAt(trapped).includes("1900,320,1950,343"));
  assert.deepEqual(first("AE", trapped, 6), [2, 2, 5, 5, 8, 8]);
  assert.equal(first("AE", trapped, 80, 120).length, 16 + 40, "the Slig in reach for 47 ticks");
  assert.deepEqual(first("AE", wall("AE", "BA", 4, 101), 3), [2, 5, 8]);
  assert.deepEqual(
    [0, 4, 8].map((place) => first("AE", wall("AE", "BA", 14, place), 1)[0]),
    [29, 14, 29],
    "the flying Slig, where it is drawn",
  );
  assert.deepEqual(first("AE", wall("AE", "BA", 14, 4), 3), [14, 17, 20]);
  assert.deepEqual(first("AE", wall("AE", "SV", 11, 2), 4), [2, 2, 5, 5]);
  // FeeCo Depot's Slig comes by on its sixty-eighth tick, and held where it is placed never does
  const passed = wall("AE", "FD", 3, 78);
  assert.deepEqual(first("AE", passed, 2, 80), [68, 71]);
  assert.deepEqual(buzzed(passed, sheets.AE, 80, true), []);
  // a wall of the Brewery's background behind five Mudokons in front, and FeeCo's in front of two Sligs behind
  assert.deepEqual(buzzed(wall("AE", "BR", 5, 46), sheets.AE, 60), []);
  const front = wall("AE", "FD", 9, 54);
  assert.ok(front.cycle.near.length > 0 && front.cycle.near.every(({ rec }) => !rec.lives.half));
  // each record a wall looks at is one object's body, built once for the path's walls
  const [a, b] = [wall("AE", "BA", 13, 34), wall("AE", "BA", 13, 35)];
  const shared = a.cycle.near.filter((o) => b.cycle.near.some((p) => p.rec === o.rec));
  assert.ok(shared.length > 0);
});
