import { test } from "node:test";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { SOUNDS } from "../../public/js/engine/brains.js";
import { effectsOf, placesOf } from "../../public/js/model/soundcards.js";
import { CARDS, CENSUS, ENTRIES, INDEXES, data, holds, json } from "./soundfiles.js";
import {
  FIELDS,
  MOOD,
  OWNED,
  POINTED,
  SET_TO,
  fits,
  lessOf,
  oneOf,
  plays,
  reckons,
  rollsTo,
  scaled,
  wordsOf,
} from "./soundrows.js";

// the census's rows that no entry names, each by why or by the same call elsewhere in its code that one
// names
const OUT = json("tools/data/soundcards_out.json");
// the routines a main table's row is called through
const MAIN = ["plain", "pitched", "camera", "sided"];
// why no entry names a call: it stops a sequence, which sounds nothing; what it plays rests on memory
// no constructor sets; it plays the level's own music or changes its volumes, a sequence the census
// leaves computed; no placed record's fields choose it; it is made for its object on another screen
// than the camera's, beside the call its routine makes on the camera's own; it hands a class's
// routine a word the routine plays nothing for; it lies in a routine no code of the game reaches; or its
// maker is a type of record the factories build and no level of its game places
const STOP = "stop";
const UNDEFINED = "undefined";
const MUSIC = "music";
const UNSET = "unset";
const OFFSCREEN = "offscreen";
const SILENT = "silent";
const UNCALLED = "uncalled";
const UNPLACED = "unplaced";
const music = (row) =>
  ["seq", "seqsides", "seqvolume"].includes(row.routine) &&
  oneOf(row.sequence).every((s) => !/^[A-Z]/.test(s));
const uncalled = (row) => row.unreached === true;
const placed = (game, type) =>
  data[game].levels.some((l) => l.paths.some((p) => p.tlvs.some((t) => t.name === type)));
const built = (game, type) =>
  Object.values(CENSUS[game].builds).some((made) => made.includes(type));
// why a row no card's type owns stands out
const LONE = {
  [STOP]: (row) => row.routine === "seqstop",
  [MUSIC]: music,
  [UNCALLED]: uncalled,
  [UNPLACED]: (row, game) =>
    row.owners.length > 0 &&
    row.owners.every((o) => {
      const type = o.split(": ")[0];
      return built(game, type) && !placed(game, type);
    }),
  [UNDEFINED]: () => true,
  [UNSET]: () => true,
};
// why no entry names a main table's row: the movement routine every walker shares
const WHY = ["movement"];
// why no entry plays a value a row it names lists: numbers made for a record's field no placed record
// holds, for an object whose own routine never makes the call or for an object off the camera's
// screen
const UNPLAYED_VALUES = ["unset", "unheard", "offscreen"];
// a value its object works out as it moves, which a brain of the live map gives where its statement
// of the call leaves it the brain's
const BRAIN = "map";
const brained = (game, row, f) =>
  Object.values(SOUNDS)
    .flatMap((held) => Object.values(held))
    .some((s) => s.game === game && s[f] === undefined && fits(s, row, CENSUS[game].effects));

test("soundcards.json: every row of either game's census, whatever owns it, is an entry's call, the same call elsewhere in its code or out with why", () => {
  for (const game of Object.keys(CARDS)) {
    const types = new Set(Object.keys(CARDS[game]));
    const named = new Map();
    for (const { type, entry } of ENTRIES.filter((e) => e.game === game))
      for (const { call } of entry.calls) named.set(call, [...(named.get(call) ?? []), type]);
    const rows = new Map(CENSUS[game].calls.map((r) => [`${r.function}@${r.at}`, r]));
    // a call no object owns is held to the type the decomp names its routine's and to the types whose
    // entries name a call of its routine
    const theirs = new Map();
    for (const [key, held] of named)
      if (rows.has(key) && !rows.get(key).owners.length) {
        const { function: routine } = rows.get(key);
        theirs.set(routine, [...new Set([...(theirs.get(routine) ?? []), ...held])]);
      }
    const owned = (row) =>
      row.owners.length
        ? row.owners.map((o) => o.split(": ")[0]).filter((t) => types.has(t))
        : [...new Set([OWNED[game]?.[row.function], ...(theirs.get(row.function) ?? [])])].filter(
            (t) => types.has(t),
          );
    // the code a class's routine is called from, each owner as the code beneath it is owned
    const beneath = (owner) => owner.replace(": under ", ": ");
    const callers = (table) =>
      new Set(
        CENSUS[game].calls.filter((r) => r.routine === table).flatMap((r) => r.owners.map(beneath)),
      );
    const inside = new Map();
    for (const [key, row] of rows) {
      const why = OUT[game][key];
      const where = `${game} ${key} of ${owned(row).join(", ") || row.owners.join(", ") || "none"}`;
      if (named.has(key)) {
        assert.equal(why, undefined, `${where}: an entry's call, and out`);
        continue;
      }
      assert.ok(why, `${where}: in no entry, and not out`);
      if (!owned(row).length) {
        assert.ok(
          LONE[why]?.(row, game),
          `${where}: out as ${why}, which a card's type alone takes`,
        );
        continue;
      }
      if (MAIN.includes(row.routine) && WHY.includes(why)) continue;
      if (row.routine === "seqstop" && why === STOP) continue;
      if (why === UNDEFINED || why === UNSET) continue;
      if (why === UNCALLED && uncalled(row)) continue;
      if (why === SILENT && Object.hasOwn(CENSUS[game].classes, row.routine)) continue;
      if (why === OFFSCREEN) {
        const own = [...named.keys()].map((k) => rows.get(k));
        assert.ok(
          own.some(
            (r) =>
              r?.function === row.function &&
              r.routine === row.routine &&
              isDeepStrictEqual(r.sequence ?? r.effect, row.sequence ?? row.effect),
          ),
          `${where}: no call of the camera's own screen beside it`,
        );
        continue;
      }
      if (why === MUSIC && music(row)) continue;
      if (Object.hasOwn(CENSUS[game].classes, why)) {
        const made = callers(why);
        assert.ok(
          row.owners.every((owner) => made.has(beneath(owner))),
          `${where}: no call inside ${why}'s routine`,
        );
        inside.set(why, new Set([...(inside.get(why) ?? []), row.function]));
        continue;
      }
      const twins = [why].flat().map((k) => [k, rows.get(k)]);
      for (const [k, twin] of twins) {
        assert.ok(
          twin && owned(row).some((t) => named.get(k)?.includes(t)),
          `${where}: ${k} is no call of its type's entries`,
        );
        for (const f of [
          "routine",
          "sequence",
          "volume",
          "pitch",
          "left",
          "right",
          "bank",
          "program",
          "note",
          "low",
          "high",
        ])
          assert.ok(isDeepStrictEqual(row[f], twin[f]), `${where}: its ${f} is not ${k}'s`);
      }
      for (const f of ["effect", "word"]) {
        const theirs = twins.flatMap(([, twin]) => oneOf(twin[f]));
        assert.ok(
          oneOf(row[f]).every((v) => theirs.some((u) => isDeepStrictEqual(u, v))),
          `${where}: its ${f} is not its twins'`,
        );
      }
    }
    for (const [table, functions] of inside)
      assert.equal(
        functions.size,
        1,
        `${game}: calls inside ${table}'s routine lie in ${functions.size}`,
      );
    for (const key of Object.keys(OUT[game]).filter((k) => !k.includes(" "))) {
      const row = rows.get(key);
      assert.ok(row, `${game} ${key}: out, and no row`);
    }
  }
});

test("soundcards.json: every value a census row an entry names lists, as its object is made, is an entry's or out with why", () => {
  for (const game of ["AO", "AE"]) {
    const rows = new Map(CENSUS[game].calls.map((r) => [`${r.function}@${r.at}`, r]));
    const made = new Map();
    for (const { entry } of ENTRIES.filter((e) => e.game === game))
      for (const call of entry.calls) made.set(call.call, [...(made.get(call.call) ?? []), call]);
    const excused = new Set();
    for (const [key, calls] of made) {
      const row = rows.get(key);
      for (const f of ["effect", "word", "volume", "pitch", "left", "right"]) {
        const words = f === "word" && row.word !== undefined && wordsOf(game, key, row.word);
        const listed =
          words && (Array.isArray(row.word) || words.length > 1)
            ? words
            : (row.constructed?.[f] ?? row[f]);
        if (!Array.isArray(listed)) continue;
        for (const v of listed) {
          // a class's routine is handed its word, volume and pitch, a record's field where its object
          // keeps it, and plays what it makes of them
          const handed = (c) =>
            c.word === undefined || f === "word"
              ? c[f]
              : f === "pitch" && c.pitch?.field
                ? FIELDS[game][c.pitch.field]
                : f === "pitch" && c.pitch?.less
                  ? lessOf(game, c.pitch)
                  : (c.given?.[f] ?? 0);
          const played = (c) =>
            f === "effect"
              ? effectsOf(c).includes(v)
              : plays(v, handed(c)) ||
                rollsTo(v, handed(c)) ||
                (!!c.reads && reckons(v, handed(c), c.reads));
          if (calls.some(played)) continue;
          const why = OUT[game][`${key} ${f} ${v}`];
          const twin = rows.get(why);
          assert.ok(
            !UNPLAYED_VALUES.includes(why) || !brained(game, row, f),
            `${game} ${key}: its ${f} ${v} out as ${why}, though a brain gives it`,
          );
          assert.ok(
            UNPLAYED_VALUES.includes(why) ||
              (why === BRAIN && brained(game, row, f)) ||
              (twin &&
                (made.get(why) ?? []).some((c) => (f === "word" ? c.word : handed(c)) === v) &&
                ["routine", "volume", "pitch", "left", "right"].every((g) =>
                  isDeepStrictEqual(row[g], twin[g]),
                )),
            `${game} ${key}: its ${f} ${v} played by no entry`,
          );
          excused.add(`${key} ${f} ${v}`);
        }
      }
    }
    assert.deepEqual(
      Object.keys(OUT[game]).filter((k) => k.includes(" ")),
      [...excused].sort(),
      `${game}: out, a value some entry plays or no row lists`,
    );
  }
});

test("soundcards.json: a value is out as a brain's only where a brain's statement fits its row and leaves the value to the brain", () => {
  const row = CENSUS.AO.calls.find((r) => `${r.function}@${r.at}` === "30c696f0842a@1012");
  assert.ok(brained("AO", row, "pitch"), "the hint fly's pitch");
  assert.ok(!brained("AO", row, "volume"), "the hint fly's volume, which its statements give");
  assert.ok(!brained("AO", { ...row, volume: "roll(31, 40)" }, "pitch"), "a row no brain states");
});

test("soundcards.json: every word a census row of a class's call reads off its object is set to the words its object's code stores there", () => {
  for (const game of ["AO", "AE"]) {
    const own = CENSUS[game].calls.filter((row) =>
      oneOf(row.word).some(
        (v) => typeof v === "string" && v.includes("arg0") && !v.includes("overlay"),
      ),
    );
    assert.deepEqual(
      own.map((row) => `${row.function}@${row.at}`).sort(),
      Object.keys(SET_TO[game]).sort(),
      game,
    );
    for (const row of own)
      assert.ok(
        oneOf(row.word).includes(SET_TO[game][`${row.function}@${row.at}`].load),
        row.function,
      );
  }
});

test("soundcards.json: a class's call fits a row that reads its word off its object only at a word its object's code stores there", () => {
  const row = CENSUS.AE.calls.find((r) => `${r.function}@${r.at}` === "47f241a1f6d6@224");
  const s = { game: "AE", object: "Glukkon", routine: "glukspeak", volume: 127, pitch: 0 };
  const said = (word) => ({ ...s, word, effect: `glukspeak/${word}`, reads: { [row.word]: word } });
  assert.ok(fits(said(3), row, CENSUS.AE.effects), "a word its possession sets");
  assert.ok(!fits(said(9), row, CENSUS.AE.effects), "a word nothing stores there");
});

// the place of a table of responses' rows an entry playing a word only that table hands answers by, the
// answer its label names
const ANSWERING = {
  AE: {
    "Mudokon greets-wired": 0, // a greeting (MudAction eHelloOrAllYa_0 in the decomp)
    "Mudokon answers-a-fart": 6, // a fart (eFart_6)
  },
};

test("soundcards.json: an entry playing a word only the table a pointer points into hands plays one a row of the table holds at the answer its label names", () => {
  const held = [];
  for (const { game, type, entry } of ENTRIES)
    for (const call of entry.calls) {
      const pointed = POINTED[game]?.[call.call];
      if (!pointed || call.word === undefined) continue;
      const row = CENSUS[game].calls.find((r) => `${r.function}@${r.at}` === call.call);
      const own = [...oneOf(row.word), ...(SET_TO[game]?.[call.call]?.words ?? [])];
      if (own.includes(call.word)) continue;
      const where = `${game} ${type} ${entry.id}`;
      held.push(where);
      const at = ANSWERING[game]?.[`${type} ${entry.id}`];
      assert.ok(
        pointed.rows.some((answers) => (answers[at] & 0xff) === call.word),
        `${where}: its word at answer ${at} of no row`,
      );
    }
  assert.deepEqual(held, ["AE Mudokon greets-wired", "AE Mudokon answers-a-fart"]);
});

test("soundcards.json: an Exoddus Mudokon's wired greeting is made in the places where a record or laughing gas wires one", () => {
  const wired = new Set();
  for (const lvl of data.AE.levels)
    for (const path of lvl.paths)
      if (
        path.tlvs.some(
          (t) => t.name === "LaughingGas" || (t.name === "Mudokon" && t.fields.emotion === 3),
        )
      )
        wired.add(path.section ? `${lvl.short} ender` : lvl.short);
  const entry = CARDS.AE.Mudokon.sounds.find((e) => e.id === "greets-wired");
  assert.deepEqual(entry.levels, [...wired]);
});

// the calls an Exoddus Mudokon's sound routine makes of its own in one mood, by the call, the mood
// and the word it is handed or the pitch it voices any word at there (Mudokon.cpp:7095 to 7136, MI.OVL
// 0x800b4b60): its retch as it answers sick, and on its own screen every other word sick, at its
// voice's pitch's negative
const OWN_MOOD = {
  AE: [
    { call: "c41b2b4505d4@456", mood: 7, word: 24 },
    { call: "c41b2b4505d4@596", mood: 7, pitch: "s16((0 - hu[arg0+0x13c]))" },
  ],
};

test("soundcards.json: an entry stating a call a Mudokon's sound routine makes of its own in one mood holds its records to those that start it in that mood, the one whose row of its table hands the word or in which the routine voices the pitch", () => {
  for (const [game, made] of Object.entries(OWN_MOOD))
    for (const { call, mood, word, pitch } of made) {
      const { rows } = POINTED[game]["c41b2b4505d4@596"];
      assert.ok(
        word === undefined || rows.every((row, n) => (n === mood) === row.includes(word)),
        `${call}: ${word} in a row other than the mood's`,
      );
      const states = (one) =>
        one.call === call &&
        (pitch === undefined ||
          (one.pitch?.less !== undefined && lessOf(game, one.pitch) === pitch));
      const stating = ENTRIES.filter((e) => e.game === game && e.entry.calls.some(states));
      assert.ok(stating.length, call);
      for (const { type, entry } of stating) {
        const records = data[game].levels.flatMap((lvl) =>
          lvl.paths.flatMap((path) => path.tlvs.filter((t) => t.name === type)),
        );
        const held = records.filter((t) => holds(entry, t));
        assert.ok(held.length, `${type} ${entry.id}: no record`);
        assert.deepEqual(
          held,
          records.filter((t) => MOOD[game](t.fields) === mood),
          `${type} ${entry.id}: its records those that start it in mood ${mood}`,
        );
      }
    }
});

test("soundcards.json: an entry naming a call the census reads as made under a condition on its object's record holds its records to it", () => {
  const meets = { is: (v, n) => v === n, not: (v, n) => v !== n };
  for (const game of ["AO", "AE"]) {
    const under = new Map(
      CENSUS[game].calls
        .filter((row) => row.under)
        .map((row) => [`${row.function}@${row.at}`, row.under]),
    );
    assert.ok(under.size > 0, game);
    for (const { type, entry } of ENTRIES.filter((e) => e.game === game))
      for (const { call } of entry.calls)
        for (const [field, how, n] of under.get(call) ?? [])
          assert.ok(
            [entry.record ?? {}]
              .flat()
              .every((set) => field in set && [set[field]].flat().every((v) => meets[how](v, n))),
            `${game} ${type} ${entry.id}: ${call} is made where ${field} ${how} ${n}`,
          );
  }
});

test("soundcards.json: a call stated for an object at half scale is made by the records at half scale alone, and every call such an entry makes that is handed its object's scale is stated so", () => {
  const halves = [];
  for (const game of ["AO", "AE"]) {
    const rows = new Map(CENSUS[game].calls.map((r) => [`${r.function}@${r.at}`, r]));
    for (const { type, entry } of ENTRIES.filter((e) => e.game === game)) {
      const where = `${game} ${type} ${entry.id}`;
      const sets = [entry.record ?? []].flat();
      const half = sets.length > 0 && sets.every((set) => set.scale === 1);
      for (const call of entry.calls) {
        if (call.half) assert.ok(half, `${where}: ${call.call} at half scale`);
        if (half && scaled(rows.get(call.call)))
          assert.equal(call.half, true, `${where}: ${call.call}`);
        if (call.half) halves.push(`${where} ${call.call}`);
      }
    }
  }
  assert.ok(halves.length > 0);
});

// the entries a record at half scale makes whose call is handed a scale that is not that record's
const NOT_ITS_RECORDS = [
  "AE BirdPortal as-it-opens-to-let-abe-out", // its exit's, and every placed exit is at full scale (BirdPortal.cpp:950)
  "AE Teleporter as-abe-steps-in", // a local its update fills only as Abe steps out (EXE 0x8005e4ec)
  "AE snooze particle pops", // the particle's own, grown from four tenths of its maker's and a half at no pop (SnoozeParticle.cpp:93, 149)
];
// an entry as its records at half scale alone make it, no path standing in for one
const atHalfScale = (entry) => ({
  ...entry,
  record: [entry.record ?? {}]
    .flat()
    .filter((set) => [set.scale ?? 1].flat().includes(1))
    .map((set) => ({ ...set, scale: 1 })),
  paths: {},
});
// whether an entry states at full scale a main table's call that is handed its object's scale
const handedFull = (rows, entry) =>
  entry.calls.some(
    (call) => !call.half && MAIN.includes(call.routine) && scaled(rows.get(call.call)),
  );

test("soundcards.json: a main table's call that is handed its object's scale is stated at full scale by no entry a record at half scale makes, but where the scale it is handed is not that record's", () => {
  const unhalved = [];
  const excused = [];
  for (const game of ["AO", "AE"]) {
    const rows = new Map(CENSUS[game].calls.map((r) => [`${r.function}@${r.at}`, r]));
    for (const { type, entry } of ENTRIES.filter((e) => e.game === game)) {
      const halved = atHalfScale(entry);
      const { stands } = CARDS[game][type];
      const made = () => placesOf(data[game].levels, INDEXES[game], type, halved, stands);
      if (!handedFull(rows, entry) || !made().length) continue;
      const where = `${game} ${type} ${entry.id}`;
      (NOT_ITS_RECORDS.includes(where) ? excused : unhalved).push(where);
    }
  }
  assert.deepEqual(unhalved, []);
  assert.deepEqual(excused, NOT_ITS_RECORDS);
});

test("soundcards.json: an entry held to full scale that states a call handed its object's scale stands beside its entry in the background, which states the same calls for its records at half scale", () => {
  const pairs = [];
  for (const game of ["AO", "AE"]) {
    const rows = new Map(CENSUS[game].calls.map((r) => [`${r.function}@${r.at}`, r]));
    const handed = (entry) => entry.calls.some((call) => !call.half && scaled(rows.get(call.call)));
    for (const { type, entry } of ENTRIES.filter((e) => e.game === game)) {
      const sets = [entry.record ?? []].flat();
      if (!handed(entry) || !sets.some((set) => set.scale === 0)) continue;
      const where = `${game} ${type} ${entry.id}`;
      const twin = CARDS[game][type].sounds.find((e) => e.id === `${entry.id}-in-the-background`);
      assert.ok(twin, `${where}: no entry in the background`);
      assert.deepEqual(
        [twin.record].flat(),
        sets.map((set) => ({ ...set, scale: 1 })),
        `${where}: its records at half scale`,
      );
      const named = (one) => one.calls.map(({ call }) => call);
      assert.deepEqual(named(twin), named(entry), `${where}: its calls`);
      pairs.push(where);
    }
  }
  assert.ok(pairs.length > 0);
});

// the types with a call in their code and no sound on the map, by why: every call of theirs waits on
// Abe or another object, one that works their switch among them; one of theirs at least is made by
// itself, which the map is yet to make; or no card has them. The first two are read in the decomp
// alone, of the records the levels place
const UNSOUNDED = {
  AO: {
    waits: [
      "BellHammer",
      "ChimeLock",
      "Door",
      "DoorFlame",
      "FlintLockFire",
      "FootSwitch",
      "LiftPoint",
      "LightEffect",
      "PullRingRope",
      "RollingBall",
      "RollingBallStopper",
      "SecurityDoor",
      "Switch",
      "TimedMine",
      "TrapDoor",
    ],
    alone: [
      "AbeStart",
      "BackgroundAnimation",
      "BoomMachine",
      "DeathClock",
      "GasEmitter",
      "HoneySack",
      "LiftMudokon",
      "MeatSack",
      "MenuController",
      "RingMudokon",
      "RockSack",
      "SecurityClaw",
      "SecurityOrb",
      "SlingMudokon",
      "ZBall",
    ],
    uncarded: ["SligBoundLeft", "SligBoundRight"],
  },
  AE: {
    waits: [
      "CrawlingSligButton",
      "Door",
      "DoorBlocker",
      "DoorFlame",
      "FlyingSligSpawner",
      "FootSwitch",
      "GasCountdown",
      "GasEmitter",
      "GlukkonSwitch",
      "Lever",
      "LiftPoint",
      "MineCar",
      "PullRingRope",
      "ScrabSpawner",
      "SecurityDoor",
      "SlamDoor",
      "SligGetPants",
      "SligGetWings",
      "SligSpawner",
      "SlogSpawner",
      "Teleporter",
      "TrapDoor",
      "Water",
      "WorkWheel",
    ],
    alone: [
      "AbeStart",
      "Alarm",
      "BoneBag",
      "BoomMachine",
      "MainMenuController",
      "MeatSack",
      "ParamiteWebLine",
      "RockSack",
      "SecurityClaw",
      "SecurityOrb",
      "SlapLock",
      "TorturedMudokon",
    ],
    uncarded: ["RollingRock", "SligBoundLeft", "SligBoundRight"],
  },
};

test("soundcards.json: a type some path's factories build and that owns a row of the census has an entry on the map or is listed as having none, by why, and never both", () => {
  for (const [game, { calls }] of Object.entries(CENSUS)) {
    const owners = new Set(calls.flatMap((row) => row.owners.map((o) => o.split(": ")[0])));
    const none = [...owners]
      .filter((type) => built(game, type) && !CARDS[game][type]?.sounds.some(({ map }) => map))
      .sort();
    const { waits, alone, uncarded } = UNSOUNDED[game];
    const named = (types) => types.map((type) => `${game} ${type}`);
    assert.deepEqual(named([...waits, ...alone, ...uncarded].sort()), named(none));
    assert.deepEqual(named(uncarded), named(none.filter((type) => !CARDS[game][type])));
  }
});
