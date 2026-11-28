import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { BRAINS, SOUNDS } from "../../public/js/engine/brains.js";
import { ASKS, resolveSounds } from "../../public/js/engine/motion.js";
import { armFieldData } from "../../public/js/model/fields.js";
import { setMessages } from "../../public/js/model/messages.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";

// every sound a brain or a cycle states, held to the table of the game's own calls for one

const root = new URL("../../", import.meta.url);
const json = (f) => JSON.parse(readFileSync(new URL(f, root), "utf8"));
const GAMES = ["AO", "AE"];
const data = {},
  sheets = {},
  calls = {};
for (const g of GAMES) {
  const lg = g.toLowerCase();
  armFieldData(g, json(`public/field_types_${lg}.json`), json(`public/enum_labels_${lg}.json`));
  data[g] = json(`public/map_data_${lg}.json`);
  sheets[g] = json(`public/sprites_${lg}.json`);
  calls[g] = json(`tools/data/sound_calls_${lg}.json`);
}
setMessages({ AO: json("public/messages_ao.json"), AE: json("public/messages_ae.json") });

const stated = (g) =>
  Object.entries(SOUNDS).flatMap(([by, held]) =>
    Object.entries(held)
      .filter(([, s]) => s.game === g)
      .map(([name, s]) => ({ by, name, ...s })),
  );

// what a row has for an argument: a number, words, or the several it is one of
const oneOf = (held) => (Array.isArray(held) ? held : [held]);
const roll = ([low, high]) => `roll(${low}, ${high})`;
const ROLL = /^roll\(-?\d+, -?\d+\)$/;
// a statement's number or roll is among them; one left to the brain is neither
const says = (held, s) =>
  s === undefined
    ? oneOf(held).some((v) => typeof v === "string" && !ROLL.test(v))
    : oneOf(held).includes(Array.isArray(s) ? roll(s) : s);

// the calls that hand the player no pitch, which is then the effect's own row's
const UNPITCHED = ["plain", "camera"];
// the routines a statement's call can be made through
const ROUTINES = [...UNPITCHED, "pitched"];
// whether a statement is a row's call, in everything it says
function fits(s, row, effects) {
  if (!row.owners.some((owner) => owner.split(": ")[0] === s.object)) return false;
  if (row.routine !== s.routine) return false;
  if (!oneOf(row.effect).includes(s.effect) || !says(row.volume, s.volume)) return false;
  const pitched = row.routine === "pitched";
  if (pitched ? !says(row.pitch, s.pitch) : !UNPITCHED.includes(row.routine)) return false;
  const own = effects[s.effect].pitch;
  if (!pitched && !isDeepStrictEqual(s.pitch, own[0] === own[1] ? own[0] : own)) return false;
  const dice = [...(s.before ?? []), s.volume, ...(pitched ? [s.pitch] : [])];
  const order = dice.filter(Array.isArray).map(roll);
  const orders = "dice" in row ? row.dice : [[]];
  return orders !== null && orders.some((taken) => isDeepStrictEqual(taken, order));
}

test("soundcalls: a statement names a game's record, a routine and an effect's word, and gives numbers and rolls' ends", () => {
  const ends = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isInteger);
  const given = (v) => v === undefined || Number.isInteger(v) || ends(v);
  assert.ok(GAMES.some((g) => stated(g).length));
  for (const kind of Object.keys(ASKS))
    assert.ok(kind in SOUNDS, `${kind} asks and states nothing`);
  for (const [by, held] of Object.entries(SOUNDS)) {
    assert.ok(by in BRAINS !== by in ASKS, `${by} is a brain or a cycle that asks`);
    for (const [name, s] of Object.entries(held)) {
      const where = `${by} ${name}`;
      const { game, object, routine, effect, before = [], volume, pitch, ...rest } = s;
      assert.deepEqual(rest, {}, where);
      assert.ok(GAMES.includes(game) && ROUTINES.includes(routine), where);
      assert.ok(
        data[game].levels.some((l) => l.paths.some((p) => p.tlvs.some((t) => t.name === object))),
        where,
      );
      assert.ok(effect in calls[game].effects, where);
      assert.ok(before.every(ends) && volume !== undefined && given(volume) && given(pitch), where);
      // a record with no brain has no dice, and no brain to give a pitch
      if (by in ASKS) assert.ok(!before.length && [volume, pitch].every(Number.isInteger), where);
    }
  }
});

// the rows of the hint fly's two calls, as the Oddysee table has them
const LOOPING = {
  owners: ["HintFly: under update"],
  routine: "plain",
  effect: "HintFly",
  volume: "roll(18, 24)",
  object: 0,
  dice: [["roll(0, 100)", "roll(18, 24)"]],
};
const BOUND = {
  owners: ["HintFly: under update"],
  routine: "pitched",
  effect: "HintFly",
  volume: "roll(24, 30)",
  pitch: [0, "computed"],
  object: 0,
  dice: [["roll(0, 100)", "roll(24, 30)"]],
};
const OWN = { HintFly: { volume: 50, pitch: [-127, 127] }, Tick: { volume: 35, pitch: [0, 0] } };

test("soundcalls: the hint fly's three sounds are its two calls in the table, by literal", () => {
  const rows = calls.AO.calls.filter((row) => row.owners.includes("HintFly: under update"));
  const bare = (row) =>
    Object.fromEntries(
      Object.entries(row).filter(([k]) => !["function", "at", "linked"].includes(k)),
    );
  assert.deepEqual(rows.map(bare), [LOOPING, BOUND]);
  assert.deepEqual(calls.AO.effects.HintFly, OWN.HintFly);
  const { looping, bound, dotted } = SOUNDS.hintfly;
  assert.deepEqual(
    [looping, bound, dotted].map((s) => rows.map((row) => fits(s, row, calls.AO.effects))),
    [
      [true, false],
      [false, true],
      [false, true],
    ],
  );
});

test("soundcalls: a statement fits a row by each thing it says", () => {
  const hum = { game: "AO", object: "HintFly", effect: "HintFly", before: [[0, 100]] };
  const looping = { ...hum, routine: "plain", volume: [18, 24], pitch: [-127, 127] };
  const bound = { ...hum, routine: "pitched", volume: [24, 30], pitch: undefined };
  assert.ok(fits(looping, LOOPING, OWN));
  assert.ok(fits(bound, BOUND, OWN));
  assert.ok(fits({ ...bound, pitch: 0 }, BOUND, OWN), "a number the row has among several");
  const not = (s, row, why) => assert.ok(!fits(s, row, OWN), why);
  not({ ...looping, object: "Bat" }, LOOPING, "another object");
  not({ ...looping, routine: "camera" }, LOOPING, "another routine");
  not({ ...bound, routine: "plain" }, BOUND, "the plain call where the row's is at a pitch");
  not({ ...looping, effect: "Tick" }, LOOPING, "another effect");
  not({ ...looping, volume: [18, 25] }, LOOPING, "a roll of other ends");
  not({ ...looping, volume: 18 }, LOOPING, "a number where the row has a roll");
  not(
    { ...looping, volume: undefined },
    LOOPING,
    "a volume left to the brain where the row has a roll",
  );
  not({ ...looping, pitch: [-127, 126] }, LOOPING, "other ends than the effect's own row has");
  not(
    { ...looping, pitch: undefined },
    LOOPING,
    "a pitch left to the brain where the call hands none",
  );
  not({ ...looping, before: [] }, LOOPING, "a roll not made");
  not({ ...looping, before: [[0, 99]] }, LOOPING, "a first roll of other ends");
  not(
    {
      ...looping,
      before: [
        [0, 100],
        [0, 3],
      ],
    },
    LOOPING,
    "a roll more",
  );
  not({ ...bound, pitch: 5 }, BOUND, "a number the row has not");
  not({ ...bound, pitch: [0, 9] }, BOUND, "a roll the row has not");
  not({ ...bound, volume: 24 }, BOUND, "a number where the row has a roll");
  not(bound, { ...BOUND, pitch: 0 }, "a pitch left to the brain where the row has a number");
  not(bound, { ...BOUND, pitch: "roll(0, 9)" }, "or a roll");
  const mono = { ...bound, routine: "mono" };
  not(mono, { ...BOUND, routine: "mono" }, "a routine the fit does not read");
  const tick = {
    game: "AO",
    object: "UXB",
    routine: "plain",
    effect: "Tick",
    volume: 35,
    pitch: 0,
  };
  const row = {
    owners: ["UXB: update", "Mine: slot 9"],
    routine: "plain",
    effect: ["Tick", "Tock"],
    volume: 35,
  };
  assert.ok(fits(tick, row, OWN));
  assert.ok(fits({ ...tick, object: "Mine" }, row, OWN));
  not({ ...tick, pitch: [0, 0] }, row, "ends where the row's own meet");
  not({ ...tick, volume: 36 }, row, "another number");
  not({ ...tick, before: [[0, 3]] }, row, "a roll where the row takes no dice");
  assert.ok(fits({ ...tick, before: [[0, 3]] }, { ...row, dice: [[], ["roll(0, 3)"]] }, OWN));
  assert.ok(fits(tick, { ...row, dice: [[], ["roll(0, 3)"]] }, OWN));
  not(tick, { ...row, dice: [["roll(0, 3)"]] }, "a roll the statement leaves out");
  not(tick, { ...row, dice: null }, "dice in more orders than the table keeps");
  const sided = { ...row, routine: "camera", direction: "s16(call@8)" };
  assert.ok(fits({ ...tick, routine: "camera" }, sided, OWN), "a call by the camera");
  not(tick, sided, "the plain call where the row's is by the camera");
  not({ ...tick, routine: "camera", pitch: 5 }, sided, "which hands the player no pitch either");
});

// the records the console never makes, their path's factories building none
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
};
// the records that sound, by game and type
const SOUNDING = {
  AO: { HintFly: 28, UXB: 16, Mine: 152, MotionDetector: 12, LCDScreen: 25 },
  AE: { UXB: 62, Mine: 233, MotionDetector: 18, LCD: 60 },
};

test("soundcalls: every sound a shipped record states is a call of its object's, in code its path loads", () => {
  const unbuilt = {};
  for (const g of GAMES) {
    const { paths, builds, effects, calls: rows } = calls[g];
    const sounding = {};
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs) {
          const by = new Set(
            spriteDraws(data[g], lvl, path, t, sheets[g])
              .filter((r) => r.cycle)
              .map((r) => (r.cycle.kind === "brain" ? r.cycle.brain : r.cycle.kind)),
          );
          const sounds = stated(g).filter((s) => by.has(s.by));
          if (!sounds.length) continue;
          const where = `${g} ${t.name} ${lvl.short} P${path.id}`;
          sounding[t.name] = (sounding[t.name] ?? 0) + 1;
          const place = paths[lvl.short]?.[path.id];
          assert.ok(place, `${where}: no record of the path in the table`);
          if (!builds[place.factories].includes(t.name)) {
            unbuilt[where] = (unbuilt[where] ?? 0) + 1;
            continue;
          }
          for (const s of sounds) {
            assert.equal(
              s.object,
              t.name,
              `${where}: ${s.by} ${s.name} is stated of another object`,
            );
            // what a cycle asks for is its object's update's own to call
            const held = rows.filter(
              (row) =>
                fits(s, row, effects) &&
                (s.by in BRAINS || row.owners.includes(`${s.object}: update`)) &&
                (row.linked.includes("EXE") || row.linked.includes(place.classes)),
            );
            assert.ok(held.length, `${where}: no call for ${s.by} ${s.name} in ${place.classes}`);
          }
        }
    assert.deepEqual(sounding, SOUNDING[g], g);
  }
  assert.deepEqual(unbuilt, UNBUILT);
});

test("soundcalls: every statement is some shipped record's", () => {
  for (const g of GAMES) {
    const run = new Set();
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs)
          for (const r of spriteDraws(data[g], lvl, path, t, sheets[g]))
            if (r.cycle)
              run.add(`${r.cycle.kind === "brain" ? r.cycle.brain : r.cycle.kind} ${t.name}`);
    for (const s of stated(g)) assert.ok(run.has(`${s.by} ${s.object}`), `${g} ${s.by} ${s.name}`);
  }
});

// a call handed its object's scale, or in Oddysee its object, asks its player for two thirds of a
// volume where the object stands at half scale, which no asking carries
const scaled = (row) =>
  oneOf(row.scale ?? 65536).some((v) => v !== 65536) || oneOf(row.object ?? 0).some((v) => v !== 0);

test("soundcalls: a call that is handed its object's scale is stated by no shipped record at half scale", () => {
  const asked = {};
  for (const g of GAMES) {
    const { effects, calls: rows } = calls[g];
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs)
          for (const r of spriteDraws(data[g], lvl, path, t, sheets[g])) {
            if (!r.cycle) continue;
            const by = r.cycle.kind === "brain" ? r.cycle.brain : r.cycle.kind;
            const handed = stated(g).some(
              (s) =>
                s.by === by &&
                s.object === t.name &&
                rows.some((row) => scaled(row) && fits(s, row, effects)),
            );
            if (!handed) continue;
            asked[`${g} ${t.name}`] = (asked[`${g} ${t.name}`] ?? 0) + 1;
            assert.equal(r.scale, 1, `${g} ${t.name} ${lvl.short} P${path.id} at half scale`);
          }
  }
  assert.deepEqual(asked, { "AE MotionDetector": 18 });
});

// the updates a shipped record is asked of here
const SPAN = 240;

test("soundcalls: a shipped record with no brain asks by statements of its own kind and game, and each is asked by", () => {
  const asked = new Set();
  for (const g of GAMES)
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs)
          for (const r of spriteDraws(data[g], lvl, path, t, sheets[g])) {
            const asks = ASKS[r.cycle?.kind];
            for (let T = 1; asks && T <= SPAN; T++) {
              const s = asks(r, sheets[g], T);
              if (!s) continue;
              const where = `${g} ${t.name} ${lvl.short} P${path.id} at ${T}`;
              assert.ok(Object.values(SOUNDS[r.cycle.kind]).includes(s), `${where}: no statement`);
              assert.equal(s.game, g, `${where}: another game's statement`);
              asked.add(s);
            }
          }
  for (const kind of Object.keys(ASKS))
    for (const [name, s] of Object.entries(SOUNDS[kind]))
      assert.ok(asked.has(s), `no shipped record asks by ${kind} ${name} in ${SPAN} updates`);
});

// whether a value is a number held or between a roll's two ends
const gives = (held, v) => {
  const [low, high = low] = [held].flat();
  return typeof v === "number" && v >= Math.min(low, high) && v <= Math.max(low, high);
};
// whether an asking is one a statement makes, a pitch it leaves out being the brain's to give
const makes = (s, shot) =>
  s.effect === shot.effect &&
  gives(s.volume, shot.volume) &&
  (s.pitch === undefined ||
    ([s.pitch].flat().some(Boolean) ? gives(s.pitch, shot.pitch) : shot.pitch === null));

test("soundcalls: every sound a shipped record asks for is one its own statements make", () => {
  for (const g of GAMES)
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs)
          for (const r of spriteDraws(data[g], lvl, path, t, sheets[g])) {
            if (!r.cycle) continue;
            const by = r.cycle.kind === "brain" ? r.cycle.brain : r.cycle.kind;
            const own = Object.values(SOUNDS[by] ?? {}).filter((s) => s.game === g);
            for (let T = 1; T <= SPAN; T++)
              for (const shot of resolveSounds(r, sheets[g], T)?.shots ?? [])
                assert.ok(
                  shot.tick !== T || own.some((s) => makes(s, shot)),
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
