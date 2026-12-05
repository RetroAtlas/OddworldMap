import { test } from "node:test";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { SOUNDS as STATED } from "../../public/js/engine/brains.js";
import "../../public/js/engine/motion.js"; // the cycles' statements
import {
  KEEP,
  LOADING,
  STORE,
  UNPLAYED,
  effectsOf,
  placesOf,
  sanitizeSoundCards,
  soundless,
  soundsSummary,
  unlisted,
} from "../../public/js/model/soundcards.js";
import { isDemoPath } from "../../public/js/model/demo.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { CARDS, CENSUS, INDEXES, data, holds, json } from "./soundfiles.js";
import { FIELDS, fits, makes, oneOf, plays } from "./soundrows.js";

// every entry of the shipped catalogue, with its game and type
const ENTRIES = Object.entries(CARDS).flatMap(([game, types]) =>
  Object.entries(types).flatMap(([type, { sounds }]) =>
    sounds.map((entry) => ({ game, type, entry })),
  ),
);
// the census's rows of a card's type that no entry names, each by why or by the same call elsewhere in
// its code that one names
const OUT = json("tools/data/soundcards_out.json");
// the routines a main table's row is called through, the players' own calls keying none
const MAIN = ["plain", "pitched", "camera", "sided"];
// why no entry names a row: a sequence in its moment, the movement routine every walker shares,
// numbers for an object at half scale, a number the census leaves computed, a call whose rolls the
// census cannot tell the dice of, a call keyed at a pitch read before its pitch table, and a sound
// no placed record sets
const WHY = ["sequence", "movement", "halfscale", "computed", "untold", "offtable", "unset"];
// the words a row of a game's speech says, by the decomp's name for the row
const SPOKEN = {
  AO: {
    "voice/3": "Hello",
    "voice/4": "Follow me",
    "voice/6": "Wait",
    "voice/12": "Goodbye",
    "voice/13": "Okay",
    "sligspeak/0": "Hi",
    "sligspeak/1": "Here boy",
    "sligspeak/2": "Get him",
    "sligspeak/3": "Stay",
    "sligspeak/5": "Look out",
    "sligspeak/8": "Freeze",
    "sligspeak/9": "What",
    "sligspeak/10": "Help",
  },
  AE: {
    "voice/3": "Hello",
    "voice/4": "Follow me",
    "voice/6": "Wait",
    "voice/11": "Goodbye",
    "voice/12": "Okay",
    "voice/14": "Oops",
    "voice/19": "Hi",
    "voice/20": "Hi",
    "voice/25": "Work",
    "voice/26": "Stop it",
    "voice/27": "Sorry",
    "sligspeak/0": "Hi",
    "sligspeak/1": "Here boy",
    "sligspeak/2": "Get him",
    "sligspeak/4": "Stay",
    "sligspeak/6": "Look out",
    "sligspeak/8": "Freeze",
    "sligspeak/9": "What",
    "sligspeak/10": "Help",
    "sligspeak/12": "Got ya",
    "glukspeak/0": "Hey",
    "glukspeak/1": "Do it",
    "glukspeak/2": "Stay here",
    "glukspeak/3": "Commere",
    "glukspeak/6": "Help",
    "glukspeak/8": "Kill 'em",
    "glukspeak/11": "What",
  },
};
// why no entry plays a value a row it names lists: numbers made for an object at half scale, for a
// record's field no placed record holds, for an object whose own routine never makes the call or for
// an object off the camera's screen, and a number the census leaves computed
const UNPLAYED_VALUES = ["halfscale", "unset", "unheard", "offscreen", "computed"];
// every sound a brain or a cycle states
const statements = Object.values(STATED).flatMap((held) => Object.values(held));
// a card's call as a brain would state it
const stating = (game, type, call) => ({
  game,
  object: type,
  ...Object.fromEntries(Object.entries(call).filter(([k]) => k !== "call")),
});

// a page that plays its sounds, the two lasting silences with their lines, and the passing ones
const PLAYING = {
  embedded: false,
  release: false,
  unheard: false,
  failed: false,
  graph: false,
  edit: false,
  objects: true,
  reduced: false,
  animate: true,
  zoom: 1,
};
const LASTING = [
  [{ embedded: true }, "Not played in an embedded map."],
  [{ release: true }, "Only the release the map is built on plays sound."],
  [{ unheard: true }, "This browser plays no sound."],
];
const PASSING = [
  { failed: true },
  { graph: true },
  { edit: true },
  { objects: false },
  { reduced: true },
  { animate: false },
  { zoom: 0.1199 },
];

test("soundcards: an embed, a release and a browser with no sound ask for none of a dataset's sound, each saying why, and what stills a page as it stands asks all the same", () => {
  assert.equal(soundless(PLAYING), null);
  for (const [stop, line] of LASTING) assert.equal(soundless({ ...PLAYING, ...stop }), line);
  assert.equal(soundless({ ...PLAYING, embedded: true, release: true }), LASTING[0][1]);
  for (const stop of PASSING) assert.equal(soundless({ ...PLAYING, ...stop }), null);
});

test("soundcards.json: the sanitizer keeps it whole, it names the types its game places or the makers that stand where they do or in every level but some, and every type a brain or a cycle sounds has its sounds there", () => {
  assert.deepEqual(sanitizeSoundCards(CARDS), CARDS);
  const placed = (game, type) =>
    data[game].levels.some((l) => l.paths.some((p) => p.tlvs.some((t) => t.name === type)));
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { stands }] of Object.entries(types)) {
      for (const other of stands?.from ?? [])
        assert.ok(
          placed(game, other) && !types[other]?.stands,
          `${game} ${type} stands by ${other}`,
        );
      for (const key of stands?.except ?? [])
        assert.ok(
          data[game].levels.some((l) => key.split(" ")[0] === l.short),
          `${game} ${type} stands everywhere but ${key}`,
        );
      for (const [short, ids] of Object.entries(stands?.paths ?? {}))
        for (const id of ids)
          assert.ok(
            data[game].levels.some((l) => l.short === short && l.paths.some((p) => p.id === id)),
            `${game} ${type} stands on ${short} P${id}`,
          );
      if (!stands) assert.ok(placed(game, type), `${game} ${type} is placed`);
      else if (type !== "AbeStart") assert.ok(!placed(game, type), `${game} ${type} is placed`);
    }
  for (const s of statements) assert.ok(CARDS[s.game]?.[s.object], `${s.game} ${s.object}`);
  assert.equal(ENTRIES.length, 900);
});

test("soundcards.json: every call of an entry is the census's row it names, every number that row's", () => {
  for (const { game, type, entry } of ENTRIES)
    for (const call of entry.calls) {
      const where = `${game} ${type} "${entry.label}"`;
      const [at, offset] = call.call.split("@");
      const row = CENSUS[game].calls.find((r) => r.function === at && r.at === Number(offset));
      assert.ok(row, `${where}: no row ${call.call}`);
      if (call.effect === undefined) {
        assert.ok(
          entry.pending &&
            call.routine === row.routine &&
            makes({ game, object: type }, row) &&
            (call.word === undefined ||
              oneOf(row.word).some((v) => v === call.word || typeof v === "string")),
          `${where}: waits on ${call.call}`,
        );
        continue;
      }
      assert.ok(
        fits({ ...call, object: type, game }, row, CENSUS[game].effects, true),
        `${where}: ${call.call}`,
      );
      // a sound the map plays is asked for by its object's update, as the brains and cycles ask
      if (entry.map)
        assert.ok(
          row.owners.some((owner) => [`${type}: update`, `${type}: under update`].includes(owner)),
          `${where}: ${call.call} is no call of its update's`,
        );
    }
});

test("soundcards.json: every census row a card's type owns through a main table's routine is an entry's call, the same call elsewhere in its code or out with why", () => {
  for (const game of Object.keys(CARDS)) {
    const types = new Set(Object.keys(CARDS[game]));
    const named = new Map();
    for (const { type, entry } of ENTRIES.filter((e) => e.game === game))
      for (const { call } of entry.calls) named.set(call, [...(named.get(call) ?? []), type]);
    const rows = new Map(CENSUS[game].calls.map((r) => [`${r.function}@${r.at}`, r]));
    const owned = (row) => row.owners.map((o) => o.split(": ")[0]).filter((t) => types.has(t));
    for (const [key, row] of rows) {
      if (!MAIN.includes(row.routine) || !owned(row).length) continue;
      const why = OUT[game][key];
      const where = `${game} ${key} of ${owned(row)}`;
      if (named.has(key)) {
        assert.equal(why, undefined, `${where}: an entry's call, and out`);
        continue;
      }
      assert.ok(why, `${where}: in no entry, and not out`);
      if (WHY.includes(why)) continue;
      const twin = rows.get(why);
      assert.ok(
        twin && owned(row).some((t) => named.get(why)?.includes(t)),
        `${where}: ${why} is no call of its type's entries`,
      );
      for (const f of ["routine", "effect", "volume", "pitch", "left", "right"])
        assert.ok(
          isDeepStrictEqual(row[f], twin[f]) ||
            (f === "effect" && [twin[f]].flat().includes(row[f])),
          `${where}: its ${f} is not ${why}'s`,
        );
    }
    for (const key of Object.keys(OUT[game]).filter((k) => !k.includes(" "))) {
      const row = rows.get(key);
      assert.ok(
        row && MAIN.includes(row.routine) && owned(row).length,
        `${game} ${key}: out, of no card's type`,
      );
    }
  }
});

test("soundcards.json: every value a census row an entry names lists, as its object is made, is an entry's or out with why", () => {
  for (const game of ["AO", "AE"]) {
    const rows = new Map(CENSUS[game].calls.map((r) => [`${r.function}@${r.at}`, r]));
    const made = new Map();
    const waiting = new Map();
    for (const { entry } of ENTRIES.filter((e) => e.game === game))
      for (const call of entry.calls) {
        const held = call.effect === undefined ? waiting : made;
        held.set(call.call, [...(held.get(call.call) ?? []), call]);
      }
    const excused = new Set();
    for (const [key, calls] of made) {
      const row = rows.get(key);
      for (const f of ["effect", "volume", "pitch", "left", "right"]) {
        const listed = row.constructed?.[f] ?? row[f];
        if (!Array.isArray(listed)) continue;
        for (const v of listed) {
          // a class's routine is handed its volume and pitch, a record's field where its object keeps it,
          // and plays what it makes of them
          const handed = (c) =>
            c.word === undefined
              ? c[f]
              : f === "pitch" && c.pitch?.field
                ? FIELDS[game][c.pitch.field]
                : (c.given?.[f] ?? 0);
          if (calls.some((c) => (f === "effect" ? effectsOf(c).includes(v) : plays(v, handed(c)))))
            continue;
          const why = OUT[game][`${key} ${f} ${v}`];
          // a value the file gives no reason waits with a pending entry that names its row, but a word
          // other than the one the entry names
          const waits = (c) => f !== "word" || c.word === undefined || c.word === v;
          if (why === undefined && (waiting.get(key) ?? []).some(waits)) continue;
          assert.ok(
            UNPLAYED_VALUES.includes(why),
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

// what each reason a pending entry gives shows in the census's rows of the calls it names: a sequence
// player, or a class's word the model plays as a sequence, which tools/tests holds; a number left
// computed or worked out of what its object holds as it moves; a row read out of a table, or a word
// its routine is handed by a caller reading it out of one;
// a pitch rolled between ends its object holds as it is made; and a pitch keyed, the console reading
// it before its pitch table, which no file the site ships holds
const SEQUENCED = ["seq", "seqsides", "seqvolume"];
const values = (row) =>
  ["effect", "word", "volume", "pitch", "row", "left", "right"].flatMap((f) => oneOf(row[f]));
const made = (v) => typeof v === "string" && /^s16\(roll\([^)]*arg0/.test(v);
const SHOWN = {
  M6: (call, row, game) =>
    SEQUENCED.includes(row.routine) || Object.hasOwn(CENSUS[game].classes, row.routine),
  computed: (call, row) =>
    values(row).some((v) => typeof v === "string" && /computed|\[/.test(v) && !made(v)),
  table: (call, row) =>
    values(row).some((v) => typeof v === "string" && v.includes("overlay")) ||
    oneOf(row.word).some((v) => typeof v === "string" && v.includes("arg1")),
  made: (call, row) => oneOf(row.pitch).some(made),
  offtable: (call, row) => row.routine === "pitched",
};

test("soundcards.json: a pending entry waits for what the census writes of a call it names", () => {
  for (const { game, type, entry } of ENTRIES.filter(({ entry }) => entry.pending)) {
    const rows = new Map(CENSUS[game].calls.map((r) => [`${r.function}@${r.at}`, r]));
    const shown = SHOWN[entry.pending];
    assert.ok(shown, `${game} ${type} ${entry.id}: waits for ${entry.pending}`);
    assert.ok(
      entry.calls.some((call) => shown(call, rows.get(call.call), game)),
      `${game} ${type} ${entry.id}: no call of it shows ${entry.pending}`,
    );
  }
});

test("soundcards.json: an entry is marked as the map's where a brain or a cycle states each of its calls, and every sound one states is a call of its card's", () => {
  const said = (s) => statements.some((t) => isDeepStrictEqual(t, s));
  for (const { game, type, entry } of ENTRIES)
    assert.equal(
      entry.map ?? false,
      entry.calls.length > 0 && entry.calls.every((call) => said(stating(game, type, call))),
      `${game} ${type} "${entry.label}"`,
    );
  // a pitch a brain leaves out is its own to give, of a call the card gives one
  for (const s of statements)
    assert.ok(
      (CARDS[s.game]?.[s.object]?.sounds ?? []).some((entry) =>
        entry.calls.some((call) => {
          const card = stating(s.game, s.object, call);
          return isDeepStrictEqual(s.pitch === undefined ? { ...card, pitch: undefined } : card, s);
        }),
      ),
      `${s.game} ${s.object} ${s.effect}`,
    );
});

// a label and a group are plain words, capitalized and closing on no stop, with no game's word in
// them: no name of a type either game places, no effect's word of either census, and no word whose
// letters join a capital in the game's way
// plain words, speech in curly quotes
const PLAIN = /^[A-Z][A-Za-z' ,“”]*[a-z”]$/;
const LABEL_MAX = 40;
const GAME_WORDS = new Set(
  [
    ...Object.values(data).flatMap((G) =>
      G.levels.flatMap((l) => l.paths.flatMap((p) => p.tlvs.map((t) => t.name))),
    ),
    ...Object.values(CENSUS).flatMap((census) => Object.keys(census.effects)),
  ].map((w) => w.toLowerCase()),
);

// each record of a type on a path the game plays, as a card counts them, by the place it stands in
const standing = (game, type) =>
  data[game].levels.flatMap((lvl) =>
    lvl.paths
      .filter((path) => !isDemoPath(path))
      .flatMap((path) =>
        path.tlvs
          .filter((tlv) => tlv.name === type)
          .map((tlv) => [path.section ? `${lvl.short} ender` : lvl.short, tlv]),
      ),
  );
// a drill's step a tick in sixteen bits of a fraction, a speed of 250 read as 0.2, as its
// constructor reads it on the disc (MI.OVL 0x800a6ba4)
const step = (speed) => (speed === 250 ? 0x3333 : speed * 0x10000);
// a waterfall's run from its sound's key-on to its stop on the disc (MI.OVL 0x800d9440): a drop a
// fourth tick, the sound keyed at four drops, the flow from max_drops >> 5 of them for its
// water_duration, and the stop once those drops have gone, a fourth tick each; one that flows until
// it is switched off held for the card's own ten seconds
function run({ max_drops: most, water_duration: flows }) {
  const drops = most >> 5;
  assert.ok(drops >= 4, `${drops} drops`);
  return flows ? 4 * (drops - 4) + 4 * Math.floor(flows / 4) + 4 * drops : 300;
}

test("soundcards.json: a drill is held for the median stroke of the drills a card counts, down and back along its way as the console steps it, and a waterfall for the run the console gives it in each place, every place a hold names a number for one it is made in", () => {
  const strokes = standing("AE", "Drill")
    .map(([, { x1, y1, x2, y2, fields }]) => {
      const way = fields.start_direction === 0 ? y2 - y1 : x2 - x1;
      return 2 * Math.ceil((way * 0x10000) / step(fields.speed));
    })
    .sort((a, b) => a - b);
  assert.equal(strokes.length % 2, 1);
  const [drill] = CARDS.AE.Drill.sounds.find((entry) => entry.id === "as-it-moves").calls;
  assert.deepEqual(drill.hold, { stroke: strokes[strokes.length >> 1] });
  const runs = new Map();
  for (const [key, tlv] of standing("AE", "Water"))
    runs.set(key, new Set([...(runs.get(key) ?? []), run(tlv.fields)]));
  const [water] = CARDS.AE.Water.sounds.find((entry) => entry.id === "while-it-falls").calls;
  assert.deepEqual(
    water.hold,
    Object.fromEntries(
      [...runs].map(([key, one]) => [key, one.size === 1 ? [...one][0] : [...one]]),
    ),
  );
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds }] of Object.entries(types))
      for (const entry of sounds)
        for (const { hold } of entry.calls.filter((call) => holdsByPlace(call.hold)))
          for (const [key, tlv] of standing(game, type).filter(([, t]) => holds(entry, t)))
            assert.ok(Object.hasOwn(hold, key), `${game} ${type} ${entry.id} ${key} ${tlv.x1}`);
});

const holdsByPlace = (hold) => !!hold && typeof hold === "object" && !Object.hasOwn(hold, "stroke");

// the places a sound is made in where the level decides it, Abe's by its id and a creature's by its
// type and id
const BY_LEVEL = {
  "AO laughs": ["R1", "E1", "L1", "F1", "F2", "F4", "D1", "D2", "D7", "E2"], // his routine's word by the level
  "AO laughs-back-home": ["R2", "R6"],
  "AO Mudokon knocked-back": ["E1", "L1", "F2", "D2"],
  "AO Mudokon knocked-back-in-rupture-farms": ["R1", "R2", "R6"],
  "AO Mudokon falls-dead": ["E1", "L1", "F2", "D2"],
  "AO Mudokon falls-dead-in-rupture-farms": ["R1", "R2", "R6"],
  "AO Mudokon lands-knocked-back": ["R1", "R2", "R6"], // its motion makes it there alone
  "AO Mudokon hits-the-floor-dead": ["R1", "R2", "R6"],
  "AO Slig knocked-back": ["E1", "L1", "F1", "F2", "D1", "D2", "E2"],
  "AO Slig knocked-back-in-rupture-farms": ["R1", "R2"],
  "AO Slig hits-the-floor-knocked-back": ["R1", "R2"],
  "AO elum skids-round": ["F1", "D1"],
  "AO elum knocked-back": ["F1", "D1"],
  "AO knocked-back": ["E1", "L1", "F1", "F2", "F4", "D1", "D2", "D7", "E2"],
  "AO knocked-back-in-the-factory": ["R1", "R2", "R6"],
  "AO lands-knocked-back": ["R1", "R2", "R6"],
  "AO crushed": ["L1", "F2", "D1", "D2", "D7"],
  "AO crushed-in-the-factory": ["R1", "R2"],
  "AO mauled": ["E1", "F2", "F4", "D1", "D2", "D7", "E2"],
  "AO mauled-in-the-factory": ["R2"],
  "AE knocked-back": ["MI", "FD", "BA", "BW", "BR"],
  "AE knocked-back-in-the-vaults": [
    "NE",
    "PV",
    "PV ender",
    "SV",
    "SV ender",
    "FD ender",
    "BA ender",
    "BW ender",
    "BM",
  ],
  "AE lands-knocked-back": ["MI", "FD", "BA", "BW", "BR"],
  "AE crushed": ["FD", "BW"],
  "AE crushed-in-a-vault": ["PV", "FD ender"],
  "AE mauled": ["MI", "FD", "BW", "BR"],
  "AE mauled-in-a-vault": ["PV", "PV ender", "SV", "SV ender", "BW ender"],
  "AE says-hello-in-the-mines": ["MI"],
  "AE killed-by-a-fleech": ["BR"],
  "AE killed-by-a-fleech-in-the-vaults": ["NE", "PV", "PV ender", "SV", "SV ender"],
  "AE slapped-to-death": ["MI", "FD", "BA", "BW", "BR"],
  "AE slapped-to-death-in-the-vaults": [
    "NE",
    "PV",
    "SV",
    "SV ender",
    "FD ender",
    "BA ender",
    "BW ender",
    "BM",
  ],
  "AE Mudokon knocked-back": ["MI", "FD", "BA", "BW", "BR"],
  "AE Mudokon knocked-back-in-the-vaults": [
    "NE",
    "PV",
    "SV",
    "SV ender",
    "FD ender",
    "BA ender",
    "BW ender",
    "BM",
  ],
  "AE Mudokon lands-knocked-back": ["MI", "FD", "BA", "BW", "BR"],
  "AE Mudokon knocked-forward": [
    "NE",
    "PV",
    "SV",
    "SV ender",
    "FD ender",
    "BA ender",
    "BW ender",
    "BM",
  ],
  "AE Mudokon knocked-forward-in-the-works": ["MI", "FD", "BA", "BW", "BR"],
  "AE Slig knocked-back": ["MI", "FD", "BA", "BW", "BR"],
  "AE Slig knocked-back-in-the-vaults": [
    "NE",
    "PV",
    "SV",
    "SV ender",
    "FD ender",
    "BA ender",
    "BW ender",
    "BM",
  ],
  "AE Slig killed-by-a-slog": ["MI", "FD", "BA", "BW", "BR"],
  "AE Slig killed-by-a-slog-in-a-vault": [
    "NE",
    "PV",
    "SV",
    "SV ender",
    "FD ender",
    "BA ender",
    "BW ender",
    "BM",
  ],
  "AE Glukkon killed-by-a-slog": ["MI", "FD", "BA", "BW", "BR"],
  "AE Glukkon killed-by-a-slog-outside-the-works": ["FD ender", "BA ender", "BW ender"],
};
// the objects a sound Abe makes with one is made beside, by type and the field a record of it holds,
// or the makers that give it him by where they stand
const BESIDE = {
  "AO picks-up": ["RockSack", "MeatSack", "BoomMachine"],
  "AO throws": ["RockSack", "MeatSack", "BoomMachine"],
  "AO into-a-well": ["WellLocal", "WellExpress"],
  "AO out-of-a-well": ["WellLocal", "WellExpress"],
  "AO touches-a-song-stone": ["BellSongStone"],
  "AO leaves-a-stone": ["HandStone"],
  "AO touches-a-hand-stone": ["HandStone", "MovieStone"],
  "AO chant-finds": ["Slig", "SligSpawner", "ChimeLock"],
  "AO takes-over": ["Slig", "SligSpawner", "ChimeLock"],
  "AO power-pulses": ["ability ring", "shrykull"],
  "AO grabs-a-ring": ["PullRingRope"],
  "AO gas-starts": ["DeathClock"],
  "AO gas-chokes": ["DeathClock"],
  "AO gas-last": ["DeathClock"],
  "AO gas-knees": ["DeathClock"],
  "AO gas-falls": ["DeathClock"],
  "AO gas-rests": ["DeathClock"],
  "AO killed-by-a-bat": ["Bat"],
  "AO stung-to-death": ["bee swarm"],
  "AO reaches-for-the-elum": ["elum"],
  "AO heaves-onto-the-elum": ["elum"],
  "AO onto-the-elum": ["elum"],
  "AO takes-his-seat": ["elum"],
  "AO settles-on-the-elum": ["elum"],
  "AO swings-off-the-elum": ["elum"],
  "AO heaves-off-the-elum": ["elum"],
  "AO drops-off-the-elum": ["elum"],
  "AO off-the-elum": ["elum"],
  "AE picks-up": ["RockSack", "MeatSack", "BoneBag", "BoomMachine"],
  "AE throws": ["RockSack", "MeatSack", "BoneBag", "BoomMachine"],
  "AE into-a-well": ["LocalWell", "WellExpress"],
  "AE out-of-a-well": ["LocalWell", "WellExpress"],
  "AE leaves-a-stone": ["HandStone"],
  "AE touches-a-hand-stone": ["HandStone", "MovieHandStone"],
  "AE brew-served": [["BrewMachine", { brew_count: [2, 3, 4, 5, 7, 9, 10] }]],
  "AE brew-empty": ["BrewMachine"],
  "AE drinks": [["BrewMachine", { brew_count: [2, 3, 4, 5, 7, 9, 10] }]],
  "AE power-pulses": [
    ["SlapLock", { give_invisibility_power_up: 1 }],
    ["BirdPortal", { portal_type: 2 }],
  ],
  "AE gas-starts": ["GasCountdown"],
  "AE gas-chokes": ["GasCountdown"],
  "AE gas-last": ["GasCountdown"],
  "AE gas-knees": ["GasCountdown"],
  "AE gas-falls": ["GasCountdown"],
  "AE gas-rests": ["GasCountdown"],
  "AE says-oops": ["ElectricWall"],
  "AE says-oops-as-another-dies": ["Mudokon", "Paramite", "Scrab", "ScrabSpawner"],
  "AE giggles-as-a-foe-dies": [
    "Slig",
    "SligSpawner",
    "CrawlingSlig",
    "FlyingSlig",
    "FlyingSligSpawner",
    "Glukkon",
  ],
  "AO says-oops-as-another-dies": ["Mudokon", "RingMudokon", "LiftMudokon"],
  "AE zapped": ["Greeter"],
  "AO hops-into-a-bell": ["BellHammer"],
  "AO leaps-into-a-bell": ["BellHammer"],
  "AE sighs-at-the-sick": [["Mudokon", { emotion: 4 }]],
  "AE Mudokon killed-by-a-rock-or-a-beast": ["FallingItem", "MineCar", "Paramite", "Scrab"],
};

test("soundcards.json: a sound Abe makes with an object is made in the places where the console builds one, and one a level decides in the levels it is made in", () => {
  const made = [];
  const levelledIn = [];
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds }] of Object.entries(types))
      for (const entry of sounds) {
        const key = type === "AbeStart" ? `${game} ${entry.id}` : `${game} ${type} ${entry.id}`;
        const beside = BESIDE[key];
        const levelled = BY_LEVEL[key];
        if (levelled) {
          assert.deepEqual(entry.levels, levelled, key);
          levelledIn.push(key);
        }
        if (!beside) {
          if (!levelled && type === "AbeStart")
            assert.equal(entry.levels, undefined, `${key} is made with no object`);
          continue;
        }
        const keys = new Set(
          beside.flatMap((one) => {
            const [type, record] = [one].flat();
            const maker = CARDS[game][type];
            const places = maker?.stands
              ? maker.sounds.flatMap((made) =>
                  placesOf(data[game].levels, INDEXES[game], type, made, maker.stands),
                )
              : placesOf(data[game].levels, INDEXES[game], type, record && { record });
            return places.map((p) => p.key);
          }),
        );
        assert.deepEqual(new Set(entry.levels), keys, key);
        made.push(key);
      }
  assert.deepEqual(made.sort(), Object.keys(BESIDE).sort());
  assert.deepEqual(levelledIn.sort(), Object.keys(BY_LEVEL).sort());
});

// the moments a type's routine makes for its records of one kind alone, by a field the census does not
// read, each by the record and the decomp's test of it
const KIND = {
  "AO Door opens-for-its-hubs": { start_state: 2 }, // Door.cpp:447
  "AE Door opens-for-its-hubs": { door_type: 2 }, // Door.cpp:414
  "AE Glukkon as-it-appears-with-a-laugh": { spawn_switch_id: 153, spawn_type: [0, 1, 2] }, // Glukkon.cpp:2042, 1979
  "AE Paramite as-it-appears": { entrance_type: [2, 3, 4] }, // Paramite.cpp:152
  "AE FlyingSlig says-freeze": { pre_chase_delay: 0 }, // FlyingSlig.cpp:2402
  "AO WellLocal leaves": { emit_leaves: 1 }, // Well.cpp:70
  "AO WellExpress leaves": { emit_leaves: 1 }, // Well.cpp:70
  "AE LocalWell leaves": { emit_leaves: 1 }, // Well.cpp:184
  "AE WellExpress leaves": { emit_leaves: 1 }, // Well.cpp:184
};

test("soundcards.json: a moment its routine makes for one kind of its type's records alone is offered for those records alone", () => {
  for (const [key, record] of Object.entries(KIND)) {
    const [game, type, id] = key.split(" ");
    assert.deepEqual(CARDS[game][type].sounds.find((e) => e.id === id).record, record, key);
  }
});

// each moment the level parts into entries by the knock it gives: its entries, and the types it is
// made beside where it is not made wherever its maker stands; between them they name every such place
const BEAST = ["Slog", "Scrab", "Paramite"];
const PARTED = [
  ["AO", "AbeStart", ["knocked-back", "knocked-back-in-the-factory"]],
  ["AO", "AbeStart", ["crushed", "crushed-in-the-factory"], ["FallingItem"]],
  ["AO", "AbeStart", ["mauled", "mauled-in-the-factory"], BEAST],
  ["AO", "Mudokon", ["knocked-back", "knocked-back-in-rupture-farms"]],
  ["AO", "Mudokon", ["falls-dead", "falls-dead-in-rupture-farms"]],
  ["AO", "Slig", ["knocked-back", "knocked-back-in-rupture-farms"]],
  ["AO", "elum", ["knocked-back"]],
  ["AE", "AbeStart", ["knocked-back", "knocked-back-in-the-vaults"]],
  ["AE", "AbeStart", ["crushed", "crushed-in-a-vault"], ["FallingItem"]],
  ["AE", "AbeStart", ["mauled", "mauled-in-a-vault"], BEAST],
  ["AE", "AbeStart", ["killed-by-a-fleech", "killed-by-a-fleech-in-the-vaults"], ["Fleech"]],
  ["AE", "AbeStart", ["slapped-to-death", "slapped-to-death-in-the-vaults"], ["Mudokon"]],
  ["AE", "Mudokon", ["knocked-back", "knocked-back-in-the-vaults"]],
  ["AE", "Mudokon", ["knocked-forward-in-the-works", "knocked-forward"]],
  ["AE", "Slig", ["knocked-back", "knocked-back-in-the-vaults"]],
  ["AE", "Slig", ["killed-by-a-slog", "killed-by-a-slog-in-a-vault"]],
  ["AE", "Glukkon", ["killed-by-a-slog", "killed-by-a-slog-outside-the-works"]],
];

test("soundcards.json: a moment the level parts by its knock names every place it is made in once between its entries, wherever its maker stands, or what it is made beside", () => {
  for (const [game, type, ids, beside] of PARTED) {
    const keys = (t) =>
      placesOf(data[game].levels, INDEXES[game], t, null, CARDS[game][t]?.stands).map((p) => p.key);
    const near = beside && new Set(beside.flatMap(keys));
    const due = keys(type).filter((k) => !near || near.has(k));
    const named = ids.flatMap((id) => CARDS[game][type].sounds.find((e) => e.id === id).levels);
    assert.equal(new Set(named).size, named.length, `${game} ${type} ${ids}: a place named twice`);
    for (const k of due) assert.ok(named.includes(k), `${game} ${type} ${ids}: ${k} named by none`);
  }
});

// the records whose sounds a maker no record places gives off, by type and the fields that give them:
// a ring Mudokon of Oddysee's whose action is 1, an Exoddus slap lock that gives invisibility or a
// Mudokon of the states that give healing rings, each sleeper as its record places it asleep, and
// what fires a bullet, which an Exoddus crawling Slig does only once a locker makes it a Slig
const GIVEN_BY = {
  "AO ability ring": [["RingMudokon", { action: 1 }]],
  "AO bullet": [["Slig"], ["SligSpawner"], ["SlingMudokon"]],
  "AO snooz particle": [
    ["Slig", { start_state: 2 }],
    ["Slog", { asleep: 1 }],
  ],
  "AE ability ring": [
    ["SlapLock", { give_invisibility_power_up: 1 }],
    ["Mudokon", { state: [3, 4] }],
  ],
  "AE bullet": [["Slig"], ["SligSpawner"]],
  "AE snooze particle": [
    ["Slig", { start_state: 2 }],
    ["Slog", { asleep: 1 }],
    ["Fleech", [{ asleep: 1 }, { hanging: 1 }, { goes_to_sleep: 1 }]],
    ["CrawlingSlig"],
    ["ZzzSpawner"],
  ],
};

test("soundcards.json: a maker's sounds are made where the records that give them stand, as many as stand there", () => {
  const counted = (places, into = new Map()) => {
    for (const { key, count } of places) into.set(key, (into.get(key) ?? 0) + count);
    return into;
  };
  for (const [named, given] of Object.entries(GIVEN_BY)) {
    const [game, ...words] = named.split(" ");
    const maker = words.join(" ");
    const giving = new Map();
    for (const [type, record] of given)
      counted(placesOf(data[game].levels, INDEXES[game], type, record && { record }), giving);
    const { sounds: entries, stands } = CARDS[game][maker];
    for (const entry of entries.filter((one) => !one.pending)) {
      const places = placesOf(data[game].levels, INDEXES[game], maker, entry, stands);
      assert.deepEqual(counted(places), giving, `${named} ${entry.id}`);
    }
  }
});

test("soundcards.json: an entry that plays names each call once a frame, its moment one of the game's", () => {
  for (const { game, type, entry } of ENTRIES.filter((one) => !one.entry.pending)) {
    // the calls of the players one call of a class's routine makes are that one call's
    const made = entry.calls
      .map(
        ({ call, tick = 0, word, effect }) => `${call} ${tick} ${JSON.stringify([word, effect])}`,
      )
      .filter((key, n, keys) => key !== keys[n - 1] || key.includes("[null,"));
    assert.equal(new Set(made).size, made.length, `${game} ${type} ${entry.id}`);
  }
});

// how many times an Oddysee bell rung strikes, as its ring sets its count (L1.OVL 0x800a57bc to
// 0x800a5828), and the frames between strikes, its update counting the count down before each
// (0x800a53e0, 0x800a542c)
const STRIKES = { low: 1, middle: 2, high: 3 };
const CADENCE = 4;

test("soundcards.json: a bell rung strikes as many times as its ring sets its count, its strikes apart by the update's cadence, the count down by one at each", () => {
  for (const [id, strikes] of Object.entries(STRIKES)) {
    const { calls } = CARDS.AO.bells.sounds.find((entry) => entry.id === id);
    assert.equal(calls.length, strikes, id);
    calls.forEach((call, n) => {
      assert.equal(call.tick ?? 0, n * CADENCE, `${id} ${n}`);
      if (strikes > 1) assert.deepEqual(call.reads, { "b[arg0+0xe8]": strikes - 1 - n }, id);
    });
  }
});

// the row of Abe's voice table he cries as he is knocked back, which his deaths cry too
const OUCH = { AO: 10, AE: 9 };

test("soundcards.json: a moment of Abe's made with a main table's call in a routine that cries his ouch, a row of his voice table, states the cry", () => {
  const crying = [];
  for (const [game, { AbeStart }] of Object.entries(CARDS))
    for (const entry of AbeStart?.sounds ?? []) {
      const main = entry.calls.filter((call) => call.word === undefined);
      const made = new Set(main.map(({ call }) => call.split("@")[0]));
      const cries = CENSUS[game].calls.some(
        (row) =>
          made.has(row.function) &&
          row.routine === "voice" &&
          [row.word].flat().includes(OUCH[game]),
      );
      if (!cries || entry.pending) continue;
      const cry = entry.calls.find((call) => call.routine === "voice" && call.word === OUCH[game]);
      assert.ok(cry, `${game} ${entry.id}`);
      crying.push(`${game} ${entry.id}`);
    }
  assert.deepEqual(crying, [
    "AO shot",
    "AO crushed",
    "AO crushed-in-the-factory",
    "AO mauled",
    "AO mauled-in-the-factory",
    "AE shot",
    "AE killed-by-a-fleech",
    "AE killed-by-a-fleech-in-the-vaults",
    "AE crushed",
    "AE crushed-in-a-vault",
    "AE mauled",
    "AE mauled-in-a-vault",
  ]);
});

test("soundcards.json: a falling item's scraps of meat bounce in the levels where it falls as meat", () => {
  const meat = new Set();
  for (const lvl of data.AO.levels)
    for (const path of lvl.paths)
      for (const t of path.tlvs.filter((one) => one.name === "FallingItem"))
        if (spriteDraws(data.AO, lvl, path, t, { anims: {} })[0]?.anim.startsWith("FallingMeat"))
          meat.add(lvl.short);
  const bounce = CARDS.AO["particle burst"].sounds.find((entry) => entry.id === "bounces");
  assert.deepEqual(bounce.levels, [...meat]);
});

// the frames of its animation an object keys its hum again on, read off its update's code
// (SecurityOrb.cpp, MovingBomb.cpp); Oddysee's claw keys it every 20 frames of the game's own count
const KEYED = {
  SecurityOrb: { anim: "Security_Orb", frames: [2, 6, 10] },
  MovingBomb: { anim: "MovingBomb", frames: [0, 7] },
};

test("soundcards.json: a hum the game keys again runs as long as its object's animation lets one keying sound and starts again as often as the animation keys it, Exoddus's claw keyed as the orb the game builds it as, and two entries making one call keyed alike", () => {
  const sprites = { AO: json("public/sprites_ao.json"), AE: json("public/sprites_ae.json") };
  const [hum] = CARDS.AE.SecurityClaw.sounds.find((entry) => entry.id === "as-it-hums").calls;
  const [row] = CENSUS.AE.calls.filter((r) => `${r.function}@${r.at}` === hum.call);
  assert.deepEqual(
    ["SecurityClaw", "SecurityOrb"].map((type) => row.owners.some((o) => o.startsWith(type))),
    [true, true],
  );
  const timed = new Map();
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds }] of Object.entries(types))
      for (const { id, calls } of sounds)
        for (const call of calls) {
          const { hold = null, rekey = null, every = rekey } = call;
          const said = JSON.stringify([hold, rekey, every]);
          const key = `${game} ${call.call}`;
          assert.equal(timed.get(key) ?? said, said, `${game} ${type} ${id}`);
          timed.set(key, said);
          if (rekey === null) continue;
          const object = game === "AE" && type === "SecurityClaw" ? "SecurityOrb" : type;
          if (object === "SecurityClaw") {
            assert.deepEqual([rekey, every], [20, 20], `${game} ${type} ${id}`);
            continue;
          }
          const { anim, frames } = KEYED[object];
          const { fps, frames: drawn } = sprites[game].anims[anim];
          const gaps = frames.map(
            (f, n) => ((frames[n + 1] ?? frames[0] + drawn.length) - f) * fps,
          );
          assert.deepEqual(
            [rekey, every],
            [Math.max(...gaps) - (fps - 1), (drawn.length * fps) / frames.length],
            `${game} ${type} ${id}`,
          );
        }
});

// the frames each word Abe says on a timer comes after its moment, as the game sets the timer, a timer
// it rolls at the roll's low end, by the call his update says it with and the entry (Oddysee's
// Abe.cpp:1785 and :2226, Exoddus's Abe.cpp:1706, :1816 and :1860 and Mudokon.cpp:5461)
const TIMED = {
  "AO c83a8013a4a1@1532": {
    "knocked-back": 27,
    "knocked-back-in-the-factory": 27,
    "hops-into-a-bell": 27,
    "leaps-into-a-bell": 27,
    farts: 15,
  },
  "AE 5c5a2b779055@1564": {
    "knocked-back": 27,
    "knocked-back-in-the-vaults": 27,
    "says-hello-in-the-mines": 35,
    "sighs-at-the-sick": 10,
    "giggles-as-a-foe-dies": 22,
  },
};

test("soundcards.json: a word Abe says on a timer comes as many frames after its moment as the game's timer counts", () => {
  for (const [said, ticks] of Object.entries(TIMED)) {
    const [game, call] = said.split(" ");
    const timed = ENTRIES.filter((e) => e.game === game && !e.entry.pending).flatMap(
      ({ type, entry }) =>
        entry.calls.filter((c) => c.call === call).map((c) => [`${type} ${entry.id}`, c.tick]),
    );
    const due = Object.entries(ticks).map(([id, frames]) => [`AbeStart ${id}`, frames]);
    assert.deepEqual(Object.fromEntries(timed), Object.fromEntries(due), said);
  }
});

test("soundcards.json: a pitch a record's field holds defaults to the value the most of the records the console builds of its type hold", () => {
  for (const { game, type, entry } of ENTRIES)
    for (const call of entry.calls.filter((one) => one.pitch?.field)) {
      const { field, else: common } = call.pitch;
      const counts = new Map();
      for (const lvl of data[game].levels)
        for (const path of lvl.paths.filter((p) => !isDemoPath(p)))
          for (const t of path.tlvs)
            if (
              t.name === type &&
              Number.isInteger(t.fields?.[field]) &&
              !INDEXES[game].unbuilt[type]?.[lvl.short]?.includes(path.id)
            )
              counts.set(t.fields[field], (counts.get(t.fields[field]) ?? 0) + 1);
      const most = Math.max(...counts.values());
      assert.equal(
        counts.get(common),
        most,
        `${game} ${type} "${entry.label}": ${field} ${common}`,
      );
    }
});

test("soundcards.json: labels, groups and makers' names read as plain words with no game's word, a type's labels and ids each its own", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { name, sounds }] of Object.entries(types)) {
      for (const { label, group } of [...sounds, ...(name ? [{ label: name, group: name }] : [])])
        for (const words of [label, group]) {
          const where = `${game} ${type} "${words}"`;
          assert.match(words, PLAIN, where);
          assert.match(
            words.replace(/“[^“”]+”/g, "speech"),
            /^[^“”]*$/,
            `${where}: quotes unpaired`,
          );
          assert.ok(!/ {2}/.test(words), `${where}: a double space`);
          for (const one of words.split(" "))
            assert.ok(
              !GAME_WORDS.has(one.toLowerCase()) && !/[a-z][A-Z]|[A-Z]{2}/.test(one),
              `${where}: ${one} is the game's word`,
            );
          assert.ok(words.length <= LABEL_MAX, where);
        }
      for (const key of ["label", "id"]) {
        const held = sounds.map((e) => e[key]);
        assert.equal(new Set(held).size, held.length, `${game} ${type} ${key}s`);
      }
    }
});

// the calls, each with its word, of every entry of a card that quotes the same words as another of
// the card, so that two such entries' calls swapped fail
const SAID_AT = {
  "AO Mudokon says-hello": ["0c407859eb77@208 3"],
  "AO Mudokon says-hello-back": ["0c407859eb77@2888 3"],
  "AO Slig falls-to-its-death": ["63b7433834e3@84 10"],
  "AO Slig cries-help": ["e4d3f290d589@1280 10"],
  "AO Slig cries-help-taken-over": ["3efb4228850b@72 10"],
  "AO Slig says-hi": ["e4d3f290d589@1004 0"],
  "AO Slig says-hi-taken-over": ["3efb4228850b@320 0"],
  "AO MenuController hello": ["013501a1f9d2@44 3"],
  "AO MenuController page-hello": ["e18b4f4d0a64@1208 3"],
  "AO MenuController follow-me": ["e509b0b80888@388 4"],
  "AO MenuController page-follow-me": ["e18b4f4d0a64@1040 4"],
  "AO RingMudokon says-okay-to-the-password": ["814ef93d9866@640 13"],
  "AO RingMudokon says-okay-to-the-song": ["ecea0e6ebb44@980 13"],
  "AE AbeStart says-hello": ["02c013e975b9@400 3"],
  "AE AbeStart says-hello-in-the-mines": ["5c5a2b779055@1564 3"],
  "AE AbeStart says-hello-happy": ["02c013e975b9@400 19"],
  "AE AbeStart says-hello-sad": ["02c013e975b9@400 20"],
  "AE CrawlingSlig cries-help": ["0e1ec0e363b9@628 10"],
  "AE FlyingSlig says-freeze": ["000a9fd02553@68 8"],
  "AE FlyingSlig says-freeze-and-waits": ["02b8b6047f58@364 8"],
  "AE FlyingSlig cries-help-panicking": ["02b8b6047f58@364 10"],
  "AE FlyingSlig cries-help-taken-over": ["eaffc84417f3@28 10"],
  "AE FlyingSlig says-hi-as-it-is-taken-over": ["02b8b6047f58@364 0"],
  "AE FlyingSlig says-hi-taken-over": ["02b8b6047f58@364 0"],
  "AE FlyingSlig says-here-boy": ["e49e3b2a9f74@692 1"],
  "AE FlyingSlig says-here-boy-taken-over": ["02b8b6047f58@364 1"],
  "AE CrawlingSlig cries-help-panicking": ["58422f6c544c@128 10"],
  "AE Glukkon says-hey-slapped": ["5dc7b228e15d@1448 0"],
  "AE Glukkon says-hey": ["47f241a1f6d6@224 0"],
  "AE Glukkon cries-help-slapped": ["4e35bdeccf06@848 6"],
  "AE Glukkon cries-help-panicking": ["47f241a1f6d6@224 6"],
  "AE Slig falls-to-its-death": ["8014bee635fc@84 10"],
  "AE Slig cries-help": ["ac25aec98bbc@520 10"],
  "AE Slig cries-help-taken-over": ["ee315a6ce01e@72 10"],
  "AE Slig says-hi": ["ac25aec98bbc@520 0"],
  "AE Slig says-hi-taken-over": ["ee315a6ce01e@320 0"],
};

test("soundcards.json: a sound that says words of the game's speech quotes them in its label, and quotes no others, two of a card that quote the same words each its own calls", () => {
  const alike = new Map();
  for (const { game, type, entry } of ENTRIES.filter(({ entry }) => !entry.pending)) {
    const said = entry.calls.flatMap(effectsOf).flatMap((effect) => SPOKEN[game][effect] ?? []);
    const quoted = [...entry.label.matchAll(/“([^“”]+)”/g)].map((match) => match[1]);
    assert.deepEqual(new Set(quoted), new Set(said), `${game} ${type} "${entry.label}"`);
    const words = `${game} ${type} ${[...new Set(quoted)].sort()}`;
    if (quoted.length)
      alike.set(words, [...(alike.get(words) ?? []), `${game} ${type} ${entry.id}`]);
  }
  const pinned = [...alike.values()].filter((keys) => keys.length > 1).flat();
  assert.deepEqual(pinned.sort(), Object.keys(SAID_AT).sort());
  for (const { game, type, entry } of ENTRIES) {
    const key = `${game} ${type} ${entry.id}`;
    if (!SAID_AT[key]) continue;
    const at = entry.calls.map(
      ({ call, word }) => call + (word === undefined ? "" : ` ${JSON.stringify(word)}`),
    );
    assert.deepEqual(at, SAID_AT[key], key);
  }
});

test("soundcards: a card's summary counts the type's sounds in the game in hand, or says none plays on a release, and its lines say why nothing plays and that its files are coming", () => {
  assert.equal(soundsSummary(2, "Oddysee"), "Sounds · 2 in Oddysee");
  assert.equal(soundsSummary(1, "Exoddus", null), "Sounds · 1 in Exoddus");
  assert.equal(soundsSummary(2, "Oddysee", "Europe"), "Sounds · none on Europe");
  assert.deepEqual(UNPLAYED, {
    mute: "This browser plays no sound.",
    offline: "This sound isn't on this device yet. It plays once you're back online.",
    away: "These sounds aren't on this device yet. They list once you're back online.",
    unheld: "These sounds aren't on this device yet. They play once you're back online.",
    unloaded: "This sound did not load. Press it again to try again.",
    unfiled: "This sound did not load. Press it to try again.",
    undrawable: "This sound cannot be played.",
    updated: "The map has been updated. Reload the page to hear its sounds.",
    released: "Sounds play on the release the map is built on.",
  });
  assert.equal(unlisted("card"), "These sounds did not load. Open the card again to try again.");
  assert.equal(unlisted("list"), "These sounds did not load. Open the list again to try again.");
  assert.equal(unlisted("search"), "These sounds did not load. Search again to try again.");
  assert.equal(LOADING, "Loading sounds…");
  assert.equal(KEEP, "“Keep the map on this device” in Settings keeps the sounds you play.");
  assert.equal(STORE, "Downloading the game in Settings keeps all its sounds.");
});
