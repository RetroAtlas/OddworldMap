import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { BRAINS, SOUNDS } from "../../public/js/engine/brains.js";
import { ASKS, DICE, resolveSounds, statedAt } from "../../public/js/engine/motion.js";
import { setMessages } from "../../public/js/model/messages.js";
import { soundId } from "../../public/js/model/soundid.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { everyPath, recordsOf, reshaped, swapped } from "./madeup.js";
import {
  CARRIED,
  FIELDS,
  NEXT,
  ROUTINES,
  TURNS,
  fits,
  makes as madeBy,
  scaled,
} from "./soundrows.js";
import { GAMES, data, sheets } from "./spriterecords.js";

// every sound a brain or a cycle states, held to the table of the game's own calls for one

const root = new URL("../../", import.meta.url);
const json = (f) => JSON.parse(readFileSync(new URL(f, root), "utf8"));
const calls = {};
for (const g of GAMES) calls[g] = json(`tools/data/sound_calls_${g.toLowerCase()}.json`);
setMessages({ AO: json("public/messages_ao.json"), AE: json("public/messages_ae.json") });

// the rows a statement's effect is one of
const rowsOf = ({ effect }) => effect.roll ?? effect.of ?? [effect];

// the class whose routine works the row it plays out of its word, as its card's call says it
const WORKED = ["move"];
// what a statement of each routine of a sequence says past its game, object, routine and effect, and
// the guard it may say
const SEQUENCED = {
  seq: [["repeat", "restart"], "flagged"],
  seqsides: [["repeat", "left", "right"], "ended"],
  seqstop: [[], "destructor"],
};

const stated = (g) =>
  Object.entries(SOUNDS).flatMap(([by, held]) =>
    Object.entries(held)
      .filter(([, s]) => s.game === g)
      .map(([name, s]) => ({ by, name, ...s })),
  );

test("soundcalls: a statement names a game's record, a routine and an effect by its id, and gives numbers and rolls' ends, a main table's call's volume left to its brain by the key alone, or of an effect a byte picks the values a byte picks its pitch among, or of a call by the camera the sides a byte picks among, or of a class's call the field of its record that holds its pitch or the words a byte picks among with their rows, a call of the movement routine's the row its word plays, or of a sequence's player a sequence the census names, the times it plays and whether one still playing is started over, or of the game's stop of a sequence one its object states a call for and nothing more", () => {
  const ends = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isInteger);
  const given = (v) => v === undefined || Number.isInteger(v) || ends(v);
  const several = (v) =>
    isDeepStrictEqual(Object.keys(v ?? {}), ["of"]) &&
    v.of.length > 1 &&
    new Set(v.of).size === v.of.length &&
    v.of.every(Number.isInteger);
  // the sides of the screen a byte picks among, each once, under each part's end the one before
  const sidelong = (v) =>
    isDeepStrictEqual(Object.keys(v ?? {}), ["of", "parted"]) &&
    v.of.length === v.parted.length + 1 &&
    new Set(v.of).size === v.of.length &&
    v.of.every((side) => [0, 3, 4].includes(side)) &&
    v.parted.every((end, k) => Number.isInteger(end) && end > (v.parted[k - 1] ?? 0) && end < 256);
  // a field its game's object keeps where a class's routine is handed it, which a shipped record holds
  const kept = (v, game, object) =>
    isDeepStrictEqual(Object.keys(v ?? {}), ["field", "else"]) &&
    Number.isInteger(v.else) &&
    v.field in (FIELDS[game] ?? {}) &&
    data[game].levels.some((l) =>
      l.paths.some((p) =>
        p.tlvs.some((t) => t.name === object && Number.isInteger(t.fields?.[v.field])),
      ),
    );
  assert.ok(GAMES.some((g) => stated(g).length));
  for (const kind of Object.keys(ASKS))
    assert.ok(kind in SOUNDS, `${kind} asks and states nothing`);
  for (const [by, held] of Object.entries(SOUNDS)) {
    assert.ok(by in BRAINS !== by in ASKS, `${by} is a brain or a cycle that asks`);
    for (const [name, s] of Object.entries(held)) {
      const where = `${by} ${name}`;
      const { game, object, routine, effect, before = [], volume, pitch, half = true, ...all } = s;
      const { picked, direction, ...more } = all;
      const { word, left, right, given: handed, reads = {}, ...rest } = more;
      assert.ok(GAMES.includes(game), where);
      assert.ok(
        data[game].levels.some((l) => l.paths.some((p) => p.tlvs.some((t) => t.name === object))),
        where,
      );
      // a call of a sequence's player says nothing else but its guard, a flag at the table's volume
      // and the sequence's end at two sides, and a stop the sequence alone, or that a destructor makes it
      if (routine in SEQUENCED) {
        const [more, guard] = SEQUENCED[routine];
        const { [guard]: guarded, ...told } = s;
        assert.deepEqual(
          Object.keys(told),
          ["game", "object", "routine", "effect", ...more],
          where,
        );
        assert.ok([undefined, true].includes(guarded), where);
        const id = soundId(effect);
        assert.ok(id?.kind === "seq" && id.name in calls[game].sequences, where);
        const called = (o) => o.object === object && o.effect === effect && o.repeat !== undefined;
        if (routine === "seqstop") assert.ok(stated(game).some(called), where);
        else assert.ok(Number.isInteger(s.repeat) && s.repeat >= 0, where);
        if (routine === "seq") assert.ok([0, 1].includes(s.restart), where);
        if (routine === "seqsides") assert.ok([left, right].every(Number.isInteger), where);
        continue;
      }
      assert.deepEqual([rest, half], [{}, true], where);
      // an effect is a row by its id, or the rows a roll lands among, or of a class's call the rows of
      // the words a byte picks among
      const among = typeof effect !== "string";
      const rows = among ? (effect.roll ?? effect.of) : [effect];
      assert.ok(!among || (Object.keys(effect).length === 1 && rows.length > 1), where);
      assert.ok(!effect.of || (several(word) && word.of.length === rows.length), where);
      if (word === undefined) {
        assert.ok(ROUTINES.includes(routine) && isDeepStrictEqual(more, {}), where);
        // the census lists a row a call names outright, and the fit holds a roll's rows to the table's
        for (const id of rows)
          assert.ok(soundId(id)?.kind === "row" && (among || id in calls[game].effects), where);
        // a volume is given, or left to the brain by its key alone
        assert.ok("volume" in s && given(volume), where);
      } else {
        // a call of a class's routine: its word's row of the class's table, or the rows from it on that the
        // routine rolls among, the volume and the pitch it hands the routine, what its loads hold, and the
        // two sides it is played at, a roll being one side for both, or the one volume
        const table = calls[game].classes[routine];
        for (const [k, id] of rows.entries()) {
          const at = effect.of ? word.of[k] : word + k;
          const row = soundId(id);
          if (WORKED.includes(routine))
            assert.ok(Number.isInteger(at) && row?.table === routine && table?.[row.place], where);
          else assert.ok(table?.[at] && id === `${routine}/${at}`, where);
        }
        const { volume: loud, pitch: to, ...other } = handed ?? { volume: 0 };
        assert.ok(isDeepStrictEqual(other, {}) && given(loud) && given(to), where);
        assert.ok(loud !== undefined || to !== undefined, where);
        assert.ok(Object.values(reads).every(Number.isInteger), where);
        const rolled = ends(left) && isDeepStrictEqual(left, right);
        const sided = [left, right].every(Number.isInteger) || rolled;
        const mono = Number.isInteger(volume) && [left, right].every((side) => side === undefined);
        assert.ok(mono || (sided && volume === undefined), where);
      }
      const camera = routine === "camera" && word === undefined && picked === undefined;
      assert.ok(direction === undefined || (camera && sidelong(direction)), where);
      // an effect a byte picks is one row of a main table's, at a pitch the byte before it picks
      const one = picked === true && word === undefined && !among && several(pitch);
      const own = word !== undefined && kept(pitch, game, object);
      assert.ok(before.every(ends) && (picked === undefined ? given(pitch) || own : one), where);
      // a record with no brain has no brain to give a pitch, and dice only where its kind names them
      const told = (v) => Number.isInteger(v) || (by in DICE && ends(v));
      if (by in ASKS)
        assert.ok(!before.length && (by in DICE || !among) && [volume, pitch].every(told), where);
    }
  }
});

// the calls whose order of dice the census cannot tell that a type's brain states all the same
const READ = {
  AO: {
    "51fb8fa59c58@96": "Slog", // its head-raise makes it where a roll of 0 to 100 comes under 30 (D3.OVL 0x800b7644)
  },
  AE: {
    "dbf303598b4c@2356": "FlyingSlig", // its move rolls nothing ahead of the byte unless it throws (BA.OVL 0x800af7a0)
  },
};
const fit = (g, s, row, effects) =>
  fits(s, row, effects, READ[g]?.[`${row.function}@${row.at}`] === s.object);

// the records the levels place where the console builds none, their path's factories making no
// object for their type: drawn and heard all the same until backlog item 108 is decided
const UNBUILT = {
  "AO HintFly D1 P1": 1,
  "AO HintFly D1 P2": 1,
  "AO HintFly D1 P3": 1,
  "AO HintFly D1 P4": 2,
  "AO HintFly D1 P7": 1,
  "AO HintFly D1 P8": 2,
  "AO HintFly F1 P1": 1,
  "AO HintFly F1 P2": 1,
  "AO HintFly F1 P5": 1,
  "AO HintFly L1 P2": 2,
  "AO Bat E1 P4": 4,
};
// the types that sound whose building the census cannot tell, each built on every path that places it
const UNTOLD = {
  AO: ["SlogHut"], // it owns no call of the census's; its paths' factories build it, read off the disc
  AE: ["ZzzSpawner"], // it owns no call of the census's; its paths' factories build it, read off the discs
};
// the statements no call of which the code of a path that builds their object makes, its overlay
// holding the motion that would as a bare return, as tools/disc_code.py's --motions tells of each
// table named here: by game, paths, brain and name
const SCRABANIA = ["D1 P1", "D1 P2", "D1 P3", "D1 P4", "D1 P6", "D1 P7", "D1 P8", "D1 P9"];
const STUBBED = [
  // the Slig's motions 32 and 33, its sleep and its waking, B4.OVL 0x800dcdd0 and BH.OVL 0x800d81f4
  ["AE", ["BR P4", "BR P14"], "sligSleep", ["AE in", "AE in behind", "AE out", "AE out behind"]],
  ["AE", ["BR P4"], "sligSleep", ["AE pop"]], // and B4.OVL links no Z
  // the Mudokon's motions 16 to 50 and 54 to 62, D1.OVL 0x800d1d88 and D3.OVL 0x800bffb8
  ["AO", SCRABANIA, "standscrub", ["one", "other"]],
  ["AO", SCRABANIA, "crouchscrub", ["one", "other"]],
  ["AO", SCRABANIA, "chant", ["chant behind"]],
];
// the records that sound, by game and type
const SOUNDING = {
  AO: {
    HintFly: 28,
    UXB: 16,
    Mine: 152,
    MotionDetector: 12,
    MovingBomb: 34,
    LCDScreen: 25,
    Mudokon: 110,
    Slig: 129,
    Slog: 24,
    SlogHut: 10,
    Paramite: 43,
    Scrab: 28,
    Bat: 51,
    Glukkon: 6,
    WellLocal: 16,
    WellExpress: 33,
    FallingItem: 21,
    MeatSaw: 19,
    Dove: 20,
    BirdPortal: 80,
    ElectricWall: 27,
  },
  AE: {
    UXB: 62,
    Mine: 233,
    MotionDetector: 18,
    MovingBomb: 24,
    LCD: 60,
    Mudokon: 326,
    Slig: 255,
    Slog: 72,
    CrawlingSlig: 23,
    FlyingSlig: 37,
    Fleech: 189,
    ZzzSpawner: 7,
    Paramite: 84,
    Slurg: 122,
    Scrab: 35,
    Greeter: 21,
    Glukkon: 6,
    LocalWell: 48,
    WellExpress: 122,
    FallingItem: 93,
    Drill: 181,
    Dove: 9,
    BirdPortal: 127,
    ElectricWall: 73,
  },
};

test("soundcalls: the next screens' loops are one call of each game's that the Slig owns, started for types its map places, and its bomb's turn the census's remainder by two of the count it steps, the two in the order the count takes them", () => {
  for (const g of GAMES) {
    const rows = new Map(calls[g].calls.map((row) => [`${row.function}@${row.at}`, row]));
    for (const [call, makers] of Object.entries(NEXT[g])) {
      const row = rows.get(call);
      assert.deepEqual(
        [...new Set(row.owners.map((owner) => owner.split(": ")[0]))],
        ["Slig", "SligBoundLeft", "SligBoundRight"],
        call,
      );
      assert.ok(["PATROL", "SLEEPING", "PARAPANT"].every((name) => row.sequence.includes(name)));
      assert.ok(makers.includes("Slig") && !makers.includes("SligBoundLeft"), call);
      for (const maker of makers)
        assert.ok(
          data[g].levels.some((lvl) =>
            lvl.paths.some((path) => path.tlvs.some((t) => t.name === maker)),
          ),
          `${g} ${maker}`,
        );
    }
    for (const [call, names] of Object.entries(TURNS[g])) {
      const row = rows.get(call);
      assert.deepEqual([row.routine, row.owners], ["seq", ["base bomb: constructor"]]);
      const [, base] =
        /^u16\(\(\(\(h\[0x[0-9a-f]+\] \+ 1\) % 2\) \+ (\d+)\)\)$/.exec(row.sequence) ?? [];
      assert.ok(base, `${g} ${call}: ${row.sequence}`);
      // the count stepped from none to one, then two, names a place in the table each time
      const places = names.map((_, k) => ((k + 1) % 2) + Number(base));
      const listed = names.filter((name) => name in calls[g].sequences);
      assert.ok(names.length === 2 && listed.length > 0, `${g} ${names}`);
      for (const name of listed)
        assert.equal(calls[g].sequences[name].place, places[names.indexOf(name)], `${g} ${name}`);
    }
  }
});

test("soundcalls: every sound a type states is a call of its object's in the code of each path whose factories build the type, whatever the levels place there, but where the path's overlay holds the motion that makes it as a bare return", () => {
  const stubbed = [];
  for (const g of GAMES) {
    const { paths, builds, effects, calls: rows } = calls[g];
    for (const key of Object.keys(READ[g] ?? {}))
      assert.equal(rows.find((row) => `${row.function}@${row.at}` === key)?.dice, null, key);
    for (const s of stated(g)) {
      // what a cycle asks for is its object's update's own to call, or the update's of an
      // object its own carries, and a stop it states its destructor's where it says so
      const owner = `${s.object}: ${s.destructor ? "destructor" : "update"}`;
      const carried = (row) => CARRIED[g]?.[`${row.function}@${row.at}`]?.includes(s.object);
      const held = rows.filter(
        (row) =>
          fit(g, s, row, effects) && (s.by in BRAINS || row.owners.includes(owner) || carried(row)),
      );
      assert.ok(held.length, `${g} ${s.by} ${s.name}: no call`);
      for (const [short, ids] of Object.entries(paths))
        for (const [id, place] of Object.entries(ids)) {
          if (!builds[place.factories].includes(s.object)) continue;
          const linked = (row) => row.linked.includes("EXE") || row.linked.includes(place.classes);
          if (!held.some(linked)) stubbed.push(`${g} ${short} P${id}: ${s.by} ${s.name}`);
        }
    }
  }
  assert.deepEqual(
    stubbed.sort(),
    STUBBED.flatMap(([g, where, by, names]) =>
      where.flatMap((at) => names.map((name) => `${g} ${at}: ${by} ${name}`)),
    ).sort(),
  );
});

test("soundcalls: the records the levels place that sound are counted by type, each on a path whose factories build its type but those listed, and a type whose building the census cannot tell named", () => {
  const unbuilt = {};
  for (const g of GAMES) {
    const { paths, builds } = calls[g];
    // the types whose building the census tells; another is taken as built wherever it is placed
    const told = new Set(Object.values(builds).flat());
    const sounding = {};
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs) {
          const by = new Set(
            spriteDraws(data[g], lvl, path, t, sheets[g])
              .filter((r) => r.cycle)
              .map(runs),
          );
          const made = stated(g).filter((s) => by.has(s.by));
          if (!made.length) continue;
          const where = `${g} ${t.name} ${lvl.short} P${path.id}`;
          sounding[t.name] = (sounding[t.name] ?? 0) + 1;
          // a brain that records of several types run states for each of them
          assert.ok(
            made.some((s) => s.object === t.name),
            `${where}: its brain states of other objects alone`,
          );
          const place = paths[lvl.short]?.[path.id];
          assert.ok(place, `${where}: no record of the path in the table`);
          if (told.has(t.name) && !builds[place.factories].includes(t.name))
            unbuilt[where] = (unbuilt[where] ?? 0) + 1;
        }
    assert.deepEqual(sounding, SOUNDING[g], g);
    assert.deepEqual(
      Object.keys(sounding).filter((name) => !told.has(name)),
      UNTOLD[g],
      g,
    );
  }
  assert.deepEqual(unbuilt, UNBUILT);
});

// the brain a record runs, or the kind its cycle is of
const runs = (r) => (r.cycle.kind === "brain" ? r.cycle.brain : r.cycle.kind);

// the statements no record asks by with nobody at the map
const WAITING = [
  "AO hintfly dotted", // a hint's flies spell while Abe chants
];

test("soundcalls: every statement but a stop of a sequence is asked within the span by a record of its object, as placed, with its path set on the other plane, or with one of its fields set to another value its game labels or a switch of its own to the always-on id, but one that waits on a chant", () => {
  const unasked = [];
  for (const g of GAMES) {
    // the statements yet to be asked, by who states them and of what
    const left = new Map();
    for (const s of stated(g).filter((s) => s.routine !== "seqstop")) {
      const key = `${s.by} ${s.object}`;
      left.set(key, [...(left.get(key) ?? []), s]);
    }
    const waited = (name) =>
      [...left].some(([key, held]) => held.length && key.endsWith(` ${name}`));
    const run = (t, r) => {
      const key = r.cycle && `${runs(r)} ${t.name}`;
      for (let T = 1; T <= SPAN && left.get(key)?.length; T++)
        for (const shot of resolveSounds(r, sheets[g], T)?.shots ?? [])
          if (shot.tick === T)
            left.set(
              key,
              left.get(key).filter((s) => !makes(s, shot, t.fields ?? {})),
            );
    };
    for (const { lvl, path } of everyPath(g))
      for (const { t, r } of recordsOf(g, lvl, path)) run(t, r);
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs.filter((t) => waited(t.name)))
          for (const other of reshaped(g, t))
            for (const r of spriteDraws(data[g], lvl, swapped(path, t, other), other, sheets[g]))
              run(other, r);
    unasked.push(...[...left.values()].flat().map((s) => `${g} ${s.by} ${s.name}`));
  }
  assert.deepEqual(unasked, WAITING);
});

// the sounds whose call is handed a scale that is not its record's
const OTHER_SCALE = [
  "AE ZPop", // the particle's own, grown from four tenths of its maker's and a half at no pop (MI.OVL 0x800c3064, 0x800c3338)
];

// the classes whose routine is handed its object and reads no scale, which the classes' model plays
// alike at either
const UNSCALED = ["AO slog", "AO paramite"];
// whether a statement is of a call handed its object's scale, and of one that reads it as its record's
const scales = (g, s) =>
  calls[g].calls.some((row) => scaled(row) && fit(g, s, row, calls[g].effects));
const reads = (g, s) =>
  scales(g, s) &&
  !OTHER_SCALE.includes(`${g} ${s.effect}`) &&
  !UNSCALED.includes(`${g} ${s.routine}`);

test("soundcalls: every statement of a call that reads its object's scale stands beside one of its brain's or its kind's for an object at half scale, whatever the levels place", () => {
  const unread = new Set();
  for (const g of GAMES)
    for (const s of stated(g).filter((s) => !s.half && !(s.routine in SEQUENCED) && scales(g, s))) {
      const twin = stated(g).some(
        (o) =>
          o.half &&
          o.by === s.by &&
          o.object === s.object &&
          rowsOf(o).some((id) => rowsOf(s).includes(id)),
      );
      assert.equal(twin, reads(g, s), `${s.by} ${s.name}`);
      if (!twin)
        unread.add(OTHER_SCALE.find((key) => key === `${g} ${s.effect}`) ?? `${g} ${s.routine}`);
    }
  assert.deepEqual([...unread].sort(), [...OTHER_SCALE, ...UNSCALED].sort());
});

test("soundcalls: a record's asking of a call that reads its object's scale says half where the record stands at half scale, and nowhere else, over every placed path and each set on the other plane, the object of every such statement met at either scale", () => {
  for (const g of GAMES) {
    const handed = (s) => reads(g, s);
    for (const key of OTHER_SCALE.filter((key) => key.startsWith(g)))
      assert.ok(
        stated(g).some((s) => key === `${g} ${s.effect}` && scales(g, s)),
        key,
      );
    for (const s of stated(g))
      assert.ok(
        !s.half || !OTHER_SCALE.includes(`${g} ${s.effect}`),
        `${s.by} ${s.name} says half`,
      );
    const met = { front: new Set(), half: new Set() };
    for (const { lvl, path } of everyPath(g))
      for (const { t, r } of recordsOf(g, lvl, path)) {
        if (!r.cycle) continue;
        const own = stated(g).filter((s) => s.by === runs(r) && s.object === t.name && handed(s));
        if (!own.length) continue;
        met[r.scale < 1 ? "half" : "front"].add(t.name);
        for (let T = 1; T <= SPAN; T++)
          for (const shot of resolveSounds(r, sheets[g], T)?.shots ?? [])
            if (own.some((s) => rowsOf(s).includes(shot.effect)))
              assert.equal(
                shot.half ?? false,
                r.scale < 1,
                `${g} ${t.name} at ${r.scale}, ${lvl.short} P${path.id} at ${T}`,
              );
      }
    const objects = [
      ...new Set(
        stated(g)
          .filter(handed)
          .map((s) => s.object),
      ),
    ].sort();
    assert.deepEqual([[...met.front].sort(), [...met.half].sort()], [objects, objects], g);
  }
});

// the updates a record is asked of here
const SPAN = 240;

test("soundcalls: a record with no brain asks by statements of its own kind and game, and each but a stop, which none asks, is asked by a placed record or by one of a path set on the other plane", () => {
  const asked = new Set();
  for (const g of GAMES)
    for (const { lvl, path } of everyPath(g))
      for (const { t, r } of recordsOf(g, lvl, path))
        for (let T = 1; r.cycle?.kind in ASKS && T <= SPAN; T++)
          for (const s of statedAt(r, sheets[g], T)) {
            const where = `${g} ${t.name} ${lvl.short} P${path.id} at ${T}`;
            assert.ok(Object.values(SOUNDS[r.cycle.kind]).includes(s), `${where}: no statement`);
            assert.equal(s.game, g, `${where}: another game's statement`);
            asked.add(s);
          }
  for (const kind of Object.keys(ASKS))
    for (const [name, s] of Object.entries(SOUNDS[kind]))
      assert.ok(
        s.routine === "seqstop" || asked.has(s),
        `no record asks by ${kind} ${name} in ${SPAN} updates`,
      );
});

// whether a value is a number held or one a roll between two ends lands on, which over a span past a
// byte is as far under its low end as above it
const gives = (held, v) => {
  const [low, high = low] = [held].flat().sort((a, b) => a - b);
  const under = high - low < 256 ? 0 : high - low;
  return Number.isInteger(v) && v >= low - under && v <= high;
};
// whether an asking is one a statement makes, an effect it states as a roll being one of its rows, a
// pitch it leaves out the brain's to give, one a byte picks one of its values, one a field of the
// record holds what the record holds there, sides it states as a roll one side for both, and a call
// by the camera from a side two thirds and two ninths of a volume it gives
const sided = (s, [left, right]) =>
  Array.isArray(s.left)
    ? left === right && gives(s.left, left)
    : isDeepStrictEqual([left, right], [s.left, s.right]);
// the volumes whose two thirds and two ninths, each cut whole, are two sides, either way round
const fromSide = ([left, right]) =>
  Array.from({ length: 128 }, (_, v) => v).filter((v) => {
    const pair = [Math.trunc((2 * v) / 3), Math.trunc((2 * v) / 9)];
    return isDeepStrictEqual(pair, [left, right]) || isDeepStrictEqual(pair, [right, left]);
  });
// a volume a statement leaves to its brain is any the brain gives
const handed = (s, v) => (s.volume === undefined ? Number.isInteger(v) : gives(s.volume, v));
const loud = (s, shot) =>
  s.left !== undefined
    ? shot.volume === undefined && sided(s, shot.sides)
    : shot.sides === undefined
      ? handed(s, shot.volume)
      : !!s.direction && fromSide(shot.sides).some((v) => handed(s, v));
const pitched = (s, to, fields) =>
  s.pitch.of
    ? s.pitch.of.includes(to ?? 0)
    : s.pitch.field
      ? to === ((fields[s.pitch.field] ?? s.pitch.else) || null)
      : [s.pitch].flat().some(Boolean)
        ? gives(s.pitch, to)
        : to === null;
// an asking of a sequence's player is its statement's sequence, times, start over or sides and
// guard, and no more
const played = ({ effect, repeat, restart, left, right, flagged, ended }, shot) =>
  isDeepStrictEqual(shot, {
    effect,
    tick: shot.tick,
    repeat,
    ...(left === undefined ? { restart } : { sides: [left, right] }),
    ...(flagged && { flagged }),
    ...(ended && { ended }),
  });
const makes = (s, shot, fields) =>
  s.repeat !== undefined
    ? played(s, shot)
    : rowsOf(s).includes(shot.effect) &&
      (s.half ?? false) === (shot.half ?? false) &&
      loud(s, shot) &&
      (s.pitch === undefined || pitched(s, shot.pitch, fields));

test("soundcalls: every sound a record asks for is one its own statements make, over every placed path and each set on the other plane", () => {
  for (const g of GAMES)
    for (const { lvl, path } of everyPath(g))
      for (const { t, r } of recordsOf(g, lvl, path)) {
        if (!r.cycle) continue;
        const by = runs(r);
        const own = Object.values(SOUNDS[by] ?? {}).filter(
          (s) => s.game === g && s.object === t.name,
        );
        for (let T = 1; T <= SPAN; T++)
          for (const shot of resolveSounds(r, sheets[g], T)?.shots ?? [])
            assert.ok(
              shot.tick !== T || own.some((s) => makes(s, shot, t.fields ?? {})),
              `${g} ${t.name} ${lvl.short} P${path.id} at ${T}: ${by} asks ${JSON.stringify(shot)}`,
            );
      }
});

// what a module takes from the brain kit, by name, and `*` for all of it
const TAKEN =
  /\b(?:import|export)\s*(\{[^}]*\}|\*(?:\s*as\s+\w+)?)\s*from\s*["'][^"']*patrolkit\.js["']/g;
const takes = (src) =>
  [...src.matchAll(TAKEN)].flatMap((m) =>
    m[1].startsWith("*")
      ? ["*"]
      : [...m[1].matchAll(/\b(\w+)\b(?:\s+as\s+\w+)?\s*(?:,|\})/g)].map((n) => n[1]),
  );

test("soundcalls: the sweep of what a module takes from the kit reads each form", () => {
  const src = [
    'import { BRAINS, play, sound as said } from "./patrolkit.js";',
    "import {",
    "  STARTS,",
    "  randomRange,",
    '} from "../engine/patrolkit.js";',
    'export { SOUNDS } from "./patrolkit.js";',
    'import * as kit from "./patrolkit.js";',
    'export * from "./patrolkit.js";',
    'import { play } from "./other.js";',
  ].join("\n");
  assert.deepEqual(takes(src), [
    "BRAINS",
    "play",
    "sound",
    "STARTS",
    "randomRange",
    "SOUNDS",
    "*",
    "*",
  ]);
});

test("soundcalls: no module but the kit reaches the engine's player", () => {
  const dir = new URL("public/js/", root);
  const modules = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".js"));
  assert.ok(modules.includes("engine/hintfly.js"));
  for (const f of modules) {
    const took = takes(readFileSync(new URL(f, dir), "utf8"));
    assert.ok(!took.includes("play") && !took.includes("*"), f);
  }
});

test("soundcalls: a call no object owns fits a type that every unit linking it builds", () => {
  const row = { owners: [], linked: ["S1.OVL"], routine: "voice", word: 12, volume: 0, pitch: 0 };
  const s = { game: "AO", routine: "voice", word: 12, effect: "voice/12", volume: 127, pitch: 0 };
  assert.ok(fits({ ...s, object: "MenuController" }, row, {}), "a type its unit builds");
  assert.ok(!fits({ ...s, object: "Slig" }, row, {}), "one it builds not");
  const wider = { ...row, linked: ["S1.OVL", "EXE"] };
  assert.ok(!fits({ ...s, object: "MenuController" }, wider, {}), "linked where none is built");
  const nozzle = { ...row, linked: ["BA.OVL", "BB.OVL", "BD.OVL"], function: "1a5df9266587" };
  assert.ok(
    madeBy({ game: "AE", object: "BoomMachine" }, nozzle),
    "a type its paths' factories build",
  );
  assert.ok(!madeBy({ game: "AE", object: "Fleech" }, nozzle), "one they build not");
  const bounce = { ...row, linked: ["BA.OVL", "M2.OVL"], function: "a4a8c7077288" };
  assert.ok(madeBy({ game: "AE", object: "grenade" }, bounce), "the type the decomp names its own");
  assert.ok(!madeBy({ game: "AE", object: "BoomMachine" }, bounce), "and no other");
  assert.ok(!madeBy({ game: "AO", object: "grenade" }, bounce), "in its own game alone");
});

test("soundcalls: a call of an object another's builds and carries is one that object's update makes, linked in the executable or in every unit that links the carrier's own update, and fits the carrier's type and no type that carries none", () => {
  for (const g of GAMES)
    for (const [call, carriers] of Object.entries(CARRIED[g] ?? {})) {
      const rows = calls[g].calls;
      const row = rows.find((r) => `${r.function}@${r.at}` === call);
      assert.ok(row?.owners.length > 0, call);
      assert.ok(
        row.owners.every((owner) => owner.endsWith(": update")),
        call,
      );
      for (const type of carriers) {
        const own = rows.filter((r) => r.owners.includes(`${type}: update`));
        assert.ok(own.length > 0, `${g} ${type}`);
        for (const r of own)
          assert.ok(
            row.linked.includes("EXE") || r.linked.every((unit) => row.linked.includes(unit)),
            `${call}: ${type} in ${r.linked}`,
          );
        assert.ok(madeBy({ game: g, object: type }, row), `${call}: ${type}`);
      }
      assert.ok(!madeBy({ game: g, object: "Slig" }, row), `${call}: a type that carries none`);
    }
});

test("soundcalls: a stop of a sequence fits a row of the game's stop of that sequence that its object owns, a destructor's where it says so and no destructor's where it does not, and no row of its player's", () => {
  const row = { owners: ["Paramite: update"], routine: "seqstop", sequence: "PARAPANT" };
  const s = { game: "AO", object: "Paramite", routine: "seqstop", effect: "seq/PARAPANT" };
  assert.ok(fits(s, row, {}));
  const dying = { ...row, owners: ["Paramite: destructor"] };
  assert.ok(fits({ ...s, destructor: true }, dying, {}));
  assert.ok(!fits(s, dying, {}), "a destructor's stop no statement says is one");
  assert.ok(
    !fits({ ...s, destructor: true }, row, {}),
    "an update's stop said to be a destructor's",
  );
  assert.ok(!fits({ ...s, effect: "seq/PANTING" }, row, {}), "another sequence");
  assert.ok(!fits({ ...s, object: "Slog" }, row, {}), "another object's");
  assert.ok(!fits(s, { ...row, routine: "seq", repeat: 1, restart: 0 }, {}), "the player's call");
  const call = { ...s, routine: "seq", repeat: 1, restart: 0 };
  assert.ok(!fits(call, row, {}), "a call of the player's held to a stop");
});

test("soundcalls: a call of a class's routine fits a row that reads its word out of an overlay's table by the byte the table holds where its loads point", () => {
  const row = {
    owners: ["Slig: under update"],
    routine: "sligspeak",
    word: "bu[overlay + s16(hu[arg0+0x108])]",
    volume: 0,
    pitch: 0,
  };
  const s = {
    game: "AE",
    object: "Slig",
    routine: "sligspeak",
    effect: "sligspeak/8",
    volume: 127,
  };
  const at = (motion) => ({ "hu[arg0+0x108]": motion });
  assert.ok(fits({ ...s, word: 8, reads: at(30) }, row, {}), "the byte the table holds there");
  assert.ok(
    fits({ ...s, word: 1, effect: "sligspeak/1", reads: at(20) }, row, {}),
    "the first byte",
  );
  assert.ok(fits({ ...s, word: 0, effect: "sligspeak/0", reads: at(21) }, row, {}), "the second");
  assert.ok(!fits({ ...s, word: 8, reads: at(29) }, row, {}), "a byte it holds elsewhere");
  assert.ok(!fits({ ...s, word: 8, reads: at(40) }, row, {}), "past the bytes read");
  assert.ok(!fits({ ...s, word: 8 }, row, {}), "nothing said of where it is read");
  assert.ok(!fits({ ...s, game: "AO", word: 8, reads: at(30) }, row, {}), "a game's table unread");
});
