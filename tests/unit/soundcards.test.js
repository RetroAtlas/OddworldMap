import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { SOUNDS as STATED } from "../../public/js/engine/brains.js";
import "../../public/js/engine/motion.js"; // the cycles' statements
import { decode, keyed } from "../../public/js/engine/spu.js";
import {
  UNPLAYED,
  bankOf,
  cardList,
  cardSounds,
  cardsOf,
  placesOf,
  sanitizeSoundCards,
  setSoundCards,
  soundless,
  soundsSummary,
  unbuiltOf,
} from "../../public/js/model/soundcards.js";
import { fits } from "./soundrows.js";

const json = (f) => JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), "utf8"));
const pub = (f) => json(`public/${f}`);
const data = { AO: pub("map_data_ao.json"), AE: pub("map_data_ae.json") };
const SOUNDS = pub("sounds_ao.json");
const EXODDUS = pub("sounds_ae.json");
const CARDS = pub("soundcards.json");
const CENSUS = {
  AO: json("tools/data/sound_calls_ao.json"),
  AE: json("tools/data/sound_calls_ae.json"),
};
const place = (g, short, id) => {
  const lvl = data[g].levels.find((l) => l.short === short);
  return { lvl, path: lvl.paths.find((p) => p.id === id) };
};
// every entry of the shipped catalogue, with its game and type
const ENTRIES = Object.entries(CARDS).flatMap(([game, types]) =>
  Object.entries(types).flatMap(([type, { sounds }]) =>
    sounds.map((entry) => ({ game, type, entry })),
  ),
);
// every sound a brain or a cycle states
const statements = Object.values(STATED).flatMap((held) => Object.values(held));
// a card's call as a brain would state it
const stating = (game, type, call) => ({
  game,
  object: type,
  ...Object.fromEntries(Object.entries(call).filter(([k]) => k !== "call")),
});

// each level's bank as its record names it, and its ender's after it where the level has one
const BANKS = {
  AO: {
    R1: "RFSNDFX",
    E1: "E1SNDFX",
    L1: "MLSNDFX",
    F1: "F1SNDFX",
    F2: "F2SNDFX",
    F4: "F2ENDER",
    D1: "D1SNDFX",
    D2: "D2SNDFX",
    D7: "D2ENDER",
    E2: "E2SNDFX",
    R2: "RFSNDFX",
    R6: "RFENDER",
    C1: "OPTSNDFX",
    S1: "OPTSNDFX",
  },
  AE: {
    MI: "MINES",
    NE: "NECRUM",
    PV: "PARVAULT PVENDER",
    SV: "SCRVAULT SVENDER",
    FD: "FEECO FEENDER",
    BA: "BARRACKS BAENDER",
    BW: "BONEWERK BWENDER",
    BR: "BREWERY",
    BM: "BRENDER",
    CR: "OPTION",
    ST: "OPTION",
  },
};
// how many of a game's paths sound through each bank, each path through the one its level names
function banked(game, sounds) {
  const paths = {};
  for (const lvl of data[game].levels)
    for (const path of lvl.paths) {
      const bank = bankOf(sounds, lvl, path);
      const named = BANKS[game][lvl.short].split(" ")[path.section ? 1 : 0];
      assert.equal(bank, named, `${game} ${lvl.short} P${path.id}`);
      paths[bank] = (paths[bank] ?? 0) + 1;
    }
  return paths;
}

test("soundcards: every Oddysee path sounds through the bank its level's record names, or through none", () => {
  assert.deepEqual(banked("AO", SOUNDS), {
    RFSNDFX: 23,
    E1SNDFX: 5,
    MLSNDFX: 5,
    F1SNDFX: 7,
    F2SNDFX: 8,
    F2ENDER: 1,
    D1SNDFX: 8,
    D2SNDFX: 10,
    D2ENDER: 1,
    E2SNDFX: 3,
    RFENDER: 1,
    OPTSNDFX: 2,
  });
  assert.equal(bankOf(SOUNDS, { short: "ZZ" }, {}), null);
  assert.equal(bankOf({ ...SOUNDS, levels: { R1: null } }, { short: "R1" }, {}), null);
});

test("soundcards: every Exoddus path sounds through its level's bank, or its ender's where it carries a section, or through none where the level has no ender", () => {
  const through = (short, id) => bankOf(EXODDUS, ...Object.values(place("AE", short, id)));
  assert.deepEqual(
    [through("BA", 11), through("BA", 5), through("BW", 14), through("BW", 2), through("PV", 13)],
    ["BAENDER", "BARRACKS", "BWENDER", "BONEWERK", "PVENDER"],
  );
  const section = { section: "Barracks Ender" };
  assert.equal(bankOf(EXODDUS, { short: "BA" }, section), "BAENDER");
  assert.equal(bankOf(EXODDUS, { short: "BA" }, { section: "" }), "BARRACKS");
  for (const short of ["MI", "ZZ"]) assert.equal(bankOf(EXODDUS, { short }, section), null, short);
  const levels = { BA: { bank: "BARRACKS", ender: null }, BW: null };
  for (const short of ["BA", "BW"])
    assert.equal(bankOf({ ...EXODDUS, levels }, { short }, section), null, short);
  assert.deepEqual(banked("AE", EXODDUS), {
    MINES: 12,
    NECRUM: 7,
    PARVAULT: 14,
    PVENDER: 1,
    SCRVAULT: 10,
    SVENDER: 4,
    FEECO: 11,
    FEENDER: 3,
    BARRACKS: 11,
    BAENDER: 2,
    BONEWERK: 7,
    BWENDER: 3,
    BREWERY: 28,
    BRENDER: 1,
    OPTION: 3,
  });
});

// a page that plays its sounds, the two lasting silences with their lines, and the passing ones
const PLAYING = {
  embedded: false,
  release: false,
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

test("soundcards: an embed and a release ask for none of a dataset's sound, each saying why, and what stills a page as it stands asks all the same", () => {
  assert.equal(soundless(PLAYING), null);
  for (const [stop, line] of LASTING) assert.equal(soundless({ ...PLAYING, ...stop }), line);
  assert.equal(soundless({ ...PLAYING, embedded: true, release: true }), LASTING[0][1]);
  for (const stop of PASSING) assert.equal(soundless({ ...PLAYING, ...stop }), null);
});

const CALL = { call: "f@8", routine: "plain", effect: "Tick", volume: 35, pitch: 0 };
const ENTRY = { id: "tick", label: "As it ticks", group: "Ticking", map: true, calls: [CALL] };
const kept = (...sounds) => ({ AO: { UXB: { sounds } } });

test("soundcards: the catalogue's sanitizer keeps an entry whole or drops it, in its type's order", () => {
  const rolled = { ...CALL, before: [[0, 3]], volume: [18, 24], pitch: [-5, 5] };
  const unpitched = { call: "f@9", routine: "plain", effect: "Tock#7", volume: 0 };
  const unmarked = { id: "tick", label: ENTRY.label, group: ENTRY.group, calls: [CALL] };
  const two = { ...ENTRY, id: "two-calls", label: "Two", calls: [rolled, unpitched] };
  const whole = { AO: { UXB: { sounds: [ENTRY, two] } }, AE: { Mine: { sounds: [unmarked] } } };
  assert.deepEqual(sanitizeSoundCards(whole), whole);
  for (const [bad, why] of [
    [null, "no entry"],
    [{ ...ENTRY, id: undefined }, "no id"],
    [{ ...ENTRY, id: "Tick" }, "an id with a capital"],
    [{ ...ENTRY, id: "two calls" }, "an id with a space"],
    [{ ...ENTRY, id: "-tick" }, "an id opening on a dash"],
    [{ ...ENTRY, id: 3 }, "an id no word"],
    [{ ...ENTRY, label: "" }, "no label"],
    [{ ...ENTRY, group: 3 }, "a group not of words"],
    [{ ...ENTRY, map: "yes" }, "a mark not true or false"],
    [{ ...ENTRY, calls: [] }, "no call"],
    [{ ...ENTRY, calls: "x" }, "calls not a list"],
    [{ ...ENTRY, calls: [CALL, { ...CALL, volume: [1] }] }, "a roll of one end among good calls"],
    [{ ...ENTRY, calls: [{ ...CALL, call: "" }] }, "a call naming no row"],
    [{ ...ENTRY, calls: [{ ...CALL, routine: 1 }] }, "a routine not of words"],
    [{ ...ENTRY, calls: [{ ...CALL, effect: null }] }, "no effect"],
    [{ ...ENTRY, calls: [{ ...CALL, effect: "Tick#07" }] }, "an effect by no sound's id"],
    [{ ...ENTRY, calls: [{ ...CALL, volume: 1.5 }] }, "a volume no whole number"],
    [{ ...ENTRY, calls: [{ ...CALL, pitch: "own" }] }, "a pitch of words"],
    [{ ...ENTRY, calls: [{ ...CALL, before: [[0]] }] }, "a roll before of one end"],
    [{ ...ENTRY, calls: [{ ...CALL, before: [0, 3] }] }, "a roll before that is no list of rolls"],
  ])
    assert.deepEqual(sanitizeSoundCards(kept(bad, ENTRY)), kept(ENTRY), why);
  assert.deepEqual(
    sanitizeSoundCards(kept({ ...ENTRY, more: 1, calls: [{ ...CALL, row: 3 }] })),
    kept(ENTRY),
    "what an entry or a call is not made of is left behind",
  );
  assert.deepEqual(
    sanitizeSoundCards({ AO: { UXB: { sounds: [ENTRY], more: 1 } } }),
    kept(ENTRY),
    "what a type's record is not made of is left behind",
  );
  assert.deepEqual(
    sanitizeSoundCards(kept(ENTRY, { ...two, id: "tick" })),
    kept(ENTRY),
    "an id named twice keeps its first entry",
  );
  for (const raw of [
    null,
    "x",
    [kept(ENTRY).AO],
    { AO: [] },
    { AO: { UXB: [ENTRY] } },
    { AO: { UXB: "x" } },
    { AO: { UXB: { sounds: "x" } } },
    { AO: { UXB: { sounds: [null] } } },
  ])
    assert.deepEqual(sanitizeSoundCards(raw), {}, JSON.stringify(raw));
  setSoundCards({ ...whole, AE: { Mine: { sounds: [unmarked, null] } } });
  assert.deepEqual(cardsOf("AO", "UXB"), whole.AO.UXB.sounds);
  assert.deepEqual(cardsOf("AE", "Mine"), [unmarked]);
  assert.deepEqual(
    [cardsOf("AE", "UXB"), cardsOf("AO", "Mine"), cardsOf("ZZ", "UXB")],
    [[], [], []],
  );
  setSoundCards(null);
  assert.deepEqual(cardsOf("AO", "UXB"), []);
});

test("soundcards.json: the sanitizer keeps it whole, it names the types its game places, and every type a brain or a cycle sounds has its sounds there", () => {
  assert.deepEqual(sanitizeSoundCards(CARDS), CARDS);
  for (const [game, types] of Object.entries(CARDS))
    for (const type of Object.keys(types))
      assert.ok(
        data[game].levels.some((l) => l.paths.some((p) => p.tlvs.some((t) => t.name === type))),
        `${game} ${type} is placed`,
      );
  for (const s of statements) assert.ok(CARDS[s.game]?.[s.object], `${s.game} ${s.object}`);
  assert.equal(ENTRIES.length, 12);
});

test("soundcards.json: every call of an entry is the census's row it names, every number that row's", () => {
  for (const { game, type, entry } of ENTRIES)
    for (const call of entry.calls) {
      const where = `${game} ${type} "${entry.label}"`;
      const [at, offset] = call.call.split("@");
      const row = CENSUS[game].calls.find((r) => r.function === at && r.at === Number(offset));
      assert.ok(row, `${where}: no row ${call.call}`);
      assert.ok(
        fits({ ...call, object: type }, row, CENSUS[game].effects),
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

test("soundcards.json: an entry is marked as the map's where a brain or a cycle states each of its calls, and every sound one states is a call of its card's", () => {
  const said = (s) => statements.some((t) => isDeepStrictEqual(t, s));
  for (const { game, type, entry } of ENTRIES)
    assert.equal(
      entry.map ?? false,
      entry.calls.every((call) => said(stating(game, type, call))),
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
const PLAIN = /^[A-Z][A-Za-z' ]*[a-z]$/;
const LABEL_MAX = 40;
const GAME_WORDS = new Set(
  [
    ...Object.values(data).flatMap((G) =>
      G.levels.flatMap((l) => l.paths.flatMap((p) => p.tlvs.map((t) => t.name))),
    ),
    ...Object.values(CENSUS).flatMap((census) => Object.keys(census.effects)),
  ].map((w) => w.toLowerCase()),
);

test("soundcards.json: labels and groups read as plain words with no game's word, a type's labels and ids each its own", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds }] of Object.entries(types)) {
      for (const { label, group } of sounds)
        for (const words of [label, group]) {
          const where = `${game} ${type} "${words}"`;
          assert.match(words, PLAIN, where);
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

test("soundcards: the catalogue's sanitizer keeps a type's paths the console builds none of on as lists of path ids by level, and drops what is none", () => {
  const unbuilt = { D1: [1, 4], F1: [2] };
  const whole = { AO: { UXB: { sounds: [ENTRY], unbuilt } } };
  assert.deepEqual(sanitizeSoundCards(whole), whole);
  for (const bad of [null, "x", [1], { D1: [] }, { D1: "1" }, { D1: [1.5] }, { D1: [1, "2"] }])
    assert.deepEqual(
      sanitizeSoundCards({ AO: { UXB: { sounds: [ENTRY], unbuilt: bad } } }),
      kept(ENTRY),
      JSON.stringify(bad),
    );
  assert.deepEqual(
    sanitizeSoundCards({ AO: { UXB: { sounds: [ENTRY], unbuilt: { ...unbuilt, E1: [] } } } }),
    whole,
    "a level of no path is left behind",
  );
  assert.deepEqual(sanitizeSoundCards({ AO: { UXB: { unbuilt } } }), {}, "a type of no sound");
  setSoundCards(whole);
  assert.deepEqual(
    [unbuiltOf("AO", "UXB"), unbuiltOf("AO", "Mine"), unbuiltOf("AE", "UXB")],
    [unbuilt, {}, {}],
  );
  setSoundCards(null);
  assert.deepEqual(unbuiltOf("AO", "UXB"), {});
});

const SIDECARS = { AO: SOUNDS, AE: EXODDUS };
// what a type's card offers seen from a path, each sound by its id, its bank, the level it is voiced
// as in and the level in view it is silent in
const offered = (game, type, short, id) => {
  const { lvl, path } = place(game, short, id);
  const { sounds, unbuilt } = CARDS[game][type];
  return cardSounds(sounds, SIDECARS[game], data[game].levels, type, lvl, path, unbuilt);
};
const told = (offer) => offer.map(({ id, bank, as, silent }) => [id, bank, as, silent]);

test("soundcards.json: the paths a type's record says the console builds none of it on are every path whose factories the census says make none of it", () => {
  for (const [game, types] of Object.entries(CARDS)) {
    const { paths, builds } = CENSUS[game];
    for (const [type, { unbuilt = {} }] of Object.entries(types)) {
      const never = {};
      for (const lvl of data[game].levels)
        for (const path of lvl.paths) {
          if (!path.tlvs.some((t) => t.name === type)) continue;
          const at = paths[lvl.short]?.[path.id];
          assert.ok(at, `${game} ${lvl.short} P${path.id} is in the census`);
          if (!builds[at.factories].includes(type)) (never[lvl.short] ??= []).push(path.id);
        }
      assert.deepEqual(unbuilt, never, `${game} ${type}`);
    }
  }
});

test("soundcards: a type stands where its levels place a record the console builds, by level or its ender's part, in their order, with each bank and count", () => {
  const where = (game, type) =>
    placesOf(data[game].levels, SIDECARS[game], type, CARDS[game][type].unbuilt).map((p) => [
      p.key,
      p.name,
      p.bank,
      p.count,
    ]);
  assert.deepEqual(where("AO", "HintFly"), [
    ["E1", "Stock Yards", "E1SNDFX", 7],
    ["L1", "Monsaic Lines", "MLSNDFX", 2],
    ["F2", "Paramonian Temple", "F2SNDFX", 4],
    ["D7", "Scrabania Escape", "D2ENDER", 1],
    ["E2", "Stock Yards Return", "E2SNDFX", 1],
  ]);
  assert.deepEqual(
    placesOf(data.AO.levels, SOUNDS, "HintFly").map((p) => [p.key, p.count]),
    [
      ["E1", 7],
      ["L1", 4],
      ["F1", 3],
      ["F2", 4],
      ["D1", 8],
      ["D7", 1],
      ["E2", 1],
    ],
    "with no path said unbuilt, every record a level places",
  );
  assert.deepEqual(where("AE", "Mine"), [
    ["MI", "Necrum Mines", "MINES", 50],
    ["FD", "FeeCo Depot", "FEECO", 60],
    ["BA ender", "Barracks Ender", "BAENDER", 7],
    ["BA", "Slig Barracks", "BARRACKS", 1],
    ["BW", "Bonewerkz", "BONEWERK", 62],
    ["BW ender", "Bonewerkz Ender", "BWENDER", 2],
    ["BR", "SoulStorm Brewery", "BREWERY", 51],
  ]);
});

test("soundcards: a card voices a sound in the level in view where its type stands and the bank keys it", () => {
  const own = (bank) => [
    ["circling", bank, null, null],
    ["spelling", bank, null, null],
  ];
  assert.deepEqual(told(offered("AO", "HintFly", "E1", 1)), own("E1SNDFX"));
  assert.deepEqual(told(offered("AO", "HintFly", "L1", 5)), own("MLSNDFX"));
  assert.deepEqual(told(offered("AE", "Mine", "BW", 14)), [["flashing", "BWENDER", null, null]]);
  assert.deepEqual(told(offered("AE", "Mine", "BA", 14)), [["flashing", "BARRACKS", null, null]]);
  assert.deepEqual(
    offered("AO", "HintFly", "E1", 1).map(({ id, label, group, map, calls }) => ({
      id,
      label,
      group,
      map,
      calls,
    })),
    CARDS.AO.HintFly.sounds,
  );
});

test("soundcards: where its type stands in the level in view and the bank keys none of a sound, the card names that level as silent and voices it where most of the type stand, named", () => {
  const away = (id) => [id, "E1SNDFX", "Stock Yards", "Scrabania Escape"];
  assert.deepEqual(told(offered("AO", "HintFly", "D7", 11)), [away("circling"), away("spelling")]);
  assert.deepEqual(told(offered("AO", "LCDScreen", "E1", 6)), [
    ["scrolling", "RFSNDFX", "Rupture Farms", "Stock Yards"],
  ]);
});

test("soundcards: a type the console builds nowhere in the level in view is voiced where most of it stand, named, the levels' order breaking a tie", () => {
  const away = (id) => [id, "E1SNDFX", "Stock Yards", null];
  for (const [short, id] of [
    ["R1", 15],
    ["D1", 1],
    ["F1", 1],
  ])
    assert.deepEqual(
      told(offered("AO", "HintFly", short, id)),
      [away("circling"), away("spelling")],
      short,
    );
  assert.deepEqual(told(offered("AO", "LCDScreen", "L1", 1)), [
    ["scrolling", "RFSNDFX", "Rupture Farms", null],
  ]);
  const mines = (id) => [id, "MINES", "Necrum Mines", null];
  assert.deepEqual(told(offered("AE", "UXB", "FD", 1)), [mines("red"), mines("green")]);
});

// a sidecar of one effect keyed in four banks and of one keyed in none, the levels a type stands
// on through them, and a card of the one sound and of the two
const TONE = { file: "a", volume: 127, pan: 64, centre: 60, shift: 0, priority: 127 };
const MADE = {
  game: "AO",
  volume: 127,
  levels: { A: { bank: "BA" }, B: { bank: "BB" }, C: { bank: "BC" }, D: { bank: "BD" } },
  effects: {
    Tick: {
      volume: 35,
      tones: {
        BA: [TONE],
        BB: [{ ...TONE, volume: 100, pan: 30, priority: 84 }],
        BC: [{ ...TONE, centre: 61 }],
        BD: [],
      },
    },
    Tock: { volume: 35, tones: { BA: [], BB: [], BC: [], BD: [] } },
  },
};
const level = (short, ...counts) => ({
  short,
  name: `Level ${short}`,
  paths: counts.map((n, k) => ({
    id: k + 1,
    tlvs: Array.from({ length: n }, () => ({ name: "Box" })),
  })),
});
const TICK = [
  { id: "tick", label: "As it ticks", group: "Ticking", calls: [{ ...CALL, effect: "Tick" }] },
];
const offer = (levels, short, { card = TICK, sounds = MADE, unbuilt } = {}) =>
  told(cardSounds(card, sounds, levels, "Box", { short }, {}, unbuilt));

test("soundcards: a sound keyed in no bank where its type stands is not offered, and a tie goes to the first", () => {
  assert.deepEqual(cardSounds(TICK, MADE, [level("D", 4)], "Box", { short: "D" }, {}), []);
  assert.deepEqual(offer([level("D", 4), level("B", 2), level("A", 2)], "D"), [
    ["tick", "BB", "Level B", "Level D"],
  ]);
  assert.deepEqual(cardSounds(TICK, MADE, [level("A", 3)], "Crate", { short: "A" }, {}), []);
  const [unmarked] = cardSounds(TICK, MADE, [level("A", 3)], "Box", { short: "A" }, {});
  assert.equal(unmarked.map, false, "a sound with no mark is none the map plays");
});

test("soundcards: a path the console builds none of a type on stands for none of it, the level in view among them", () => {
  const levels = [level("A", 3, 1), level("B", 2)];
  assert.deepEqual(offer(levels, "C"), [["tick", "BA", "Level A", null]]);
  assert.deepEqual(offer(levels, "C", { unbuilt: { A: [1] } }), [["tick", "BB", "Level B", null]]);
  const silent = [level("D", 3), level("B", 2)];
  assert.deepEqual(offer(silent, "D"), [["tick", "BB", "Level B", "Level D"]]);
  assert.deepEqual(offer(silent, "D", { unbuilt: { D: [1] } }), [["tick", "BB", "Level B", null]]);
});

test("soundcards: a sound of several calls is offered where one of them keys a tone", () => {
  const card = [{ ...TICK[0], calls: [{ ...CALL, effect: "Tock" }, ...TICK[0].calls] }];
  assert.deepEqual(offer([level("A", 3)], "A", { card }), [["tick", "BA", null, null]]);
  assert.deepEqual(offer([level("D", 3), level("B", 1)], "D", { card }), [
    ["tick", "BB", "Level B", "Level D"],
  ]);
});

test("soundcards: a bank the sidecar does not carry for a sound's call says nothing of the game, so the level in view is named silent only where its bank is carried and keys none", () => {
  const { BB, BD } = MADE.effects.Tick.tones;
  const sounds = {
    ...MADE,
    effects: { ...MADE.effects, Tick: { ...MADE.effects.Tick, tones: { BB, BD } } },
  };
  assert.deepEqual(offer([level("A", 3), level("B", 2)], "A", { sounds }), [
    ["tick", "BB", "Level B", null],
  ]);
  assert.deepEqual(offer([level("D", 3), level("B", 2)], "D", { sounds }), [
    ["tick", "BB", "Level B", "Level D"],
  ]);
  assert.deepEqual(offer([level("A", 3)], "A", { sounds }), [], "keyed in no bank it carries");
});

test("soundcards: the sidecars carry for every sound of the catalogue each bank its type stands under", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries, unbuilt }] of Object.entries(types))
      for (const { bank, key } of placesOf(data[game].levels, SIDECARS[game], type, unbuilt))
        for (const entry of entries)
          for (const { effect } of entry.calls)
            assert.ok(
              Object.hasOwn(SIDECARS[game].effects[effect]?.tones ?? {}, bank),
              `${game} ${type} ${key} ${effect} ${bank}`,
            );
});

// what a type's card voices each sound as from a path, counted again from the census's built records,
// each level's bank as the table above names it and the port's own law of what a bank keys
function recounted(game, type, lvl, path) {
  const { paths, builds } = CENSUS[game];
  const places = new Map();
  for (const l of data[game].levels)
    for (const p of l.paths) {
      const made = builds[paths[l.short]?.[p.id]?.factories] ?? [];
      const n = made.includes(type) ? p.tlvs.filter((t) => t.name === type).length : 0;
      if (!n) continue;
      const where = `${l.short}${p.section ? "+" : ""}`;
      const bank = BANKS[game][l.short].split(" ")[p.section ? 1 : 0];
      const was = places.get(where) ?? { name: p.section || l.name, bank, n: 0 };
      places.set(where, { ...was, n: was.n + n });
    }
  const here = places.get(`${lvl.short}${path.section ? "+" : ""}`) ?? null;
  const sounds = (entry, bank) =>
    entry.calls.some(({ effect }) => keyed(SIDECARS[game], effect, bank, 0).length > 0);
  return CARDS[game][type].sounds.flatMap((entry) => {
    const heard = [...places.values()].filter((p) => sounds(entry, p.bank));
    if (!heard.length) return [];
    const most = Math.max(...heard.map((p) => p.n));
    const at = heard.includes(here) ? here : heard.find((p) => p.n === most);
    const silent = here && at !== here && !sounds(entry, here.bank) ? here.name : null;
    return [[entry.id, at.bank, at === here ? null : at.name, silent]];
  });
}

test("soundcards: from every path of both games a card voices each sound as a count of the census's built records and the port's law of the voice have it", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries, unbuilt }] of Object.entries(types))
      for (const lvl of data[game].levels)
        for (const path of lvl.paths) {
          const sounds = SIDECARS[game];
          const offer = cardSounds(entries, sounds, data[game].levels, type, lvl, path, unbuilt);
          const where = `${game} ${type} ${lvl.short} P${path.id}`;
          assert.deepEqual(told(offer), recounted(game, type, lvl, path), where);
          assert.equal(offer.length, entries.length, `${where}: every sound offered`);
        }
});

// a body's decoded samples, and the most two bodies' correlate, one shifted against the other by up
// to so many samples, over what the two share at that shift
const samples = (file) =>
  decode(new Uint8Array(readFileSync(new URL(`../../public/${file}`, import.meta.url)))).samples;
function alike(a, b, lag = 300) {
  let best = -1;
  for (let shift = -lag; shift <= lag; shift++) {
    let ab = 0,
      aa = 0,
      bb = 0;
    for (let i = Math.max(0, -shift); i < a.length && i + shift < b.length; i++) {
      ab += a[i] * b[i + shift];
      aa += a[i] * a[i];
      bb += b[i + shift] * b[i + shift];
    }
    if (aa && bb) best = Math.max(best, ab / Math.sqrt(aa * bb));
  }
  return best;
}
const ONE = 0.85; // the least two bodies correlate at to be one recording

test("soundcards: each sound a card offers is one recording wherever its type stands, by its tones' pitch and their bodies' decoded samples", () => {
  const told = [];
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries, unbuilt }] of Object.entries(types)) {
      const places = placesOf(data[game].levels, SIDECARS[game], type, unbuilt);
      for (const entry of entries)
        for (const { effect } of entry.calls) {
          const keyed = places
            .map((p) => [p.key, SIDECARS[game].effects[effect].tones[p.bank]])
            .filter(([, tones]) => tones.length);
          const [[first, held], ...rest] = keyed;
          for (const [key, tones] of rest) {
            const where = `${game} ${type} ${entry.id} ${first} ${key}`;
            assert.equal(tones.length, held.length, where);
            tones.forEach((tone, n) => {
              const was = held[n];
              assert.deepEqual([tone.centre, tone.shift], [was.centre, was.shift], where);
              if (tone.file === was.file) return;
              const r = alike(samples(was.file), samples(tone.file));
              told.push([was.file, tone.file]);
              assert.ok(r >= ONE, `${where}: ${was.file} and ${tone.file} at ${r}`);
            });
          }
        }
    }
  assert.deepEqual(
    [...new Set(told.map((pair) => pair.join(" ")))],
    ["sounds/ao/e65f2a6fe42f.vb sounds/ao/70dce2fd71b6.vb"],
    "the hint fly's Monsaic Lines hum the one body apart, encoded again",
  );
  const [hum, tick] = ["sounds/ao/e65f2a6fe42f.vb", "sounds/ao/c26623e8284f.vb"].map(samples);
  assert.ok(alike(hum, tick) < ONE, "a hum and a tick are two recordings");
});

// what a card lists seen from a path, group by group, each sound by its key, label, level voiced as
// in, title, notes and the bank its press asks for
const listed = (game, type, short, id) =>
  cardList(game, type, offered(game, type, short, id)).map(({ name, note, sounds }) => [
    name,
    note,
    sounds.map(({ key, label, as, title, notes, request }) => [
      key,
      label,
      as,
      title,
      notes,
      request.bank,
    ]),
  ]);

test("soundcards: a card lists its sounds by group, each under a key of its game, type, id and bank, with its label, the level it is voiced as in, the game's words for it and its notes", () => {
  const hum = (id, label) => [
    `AO HintFly ${id} E1SNDFX`,
    label,
    "(as in Stock Yards)",
    "HintFly",
    ["heard on the map"],
    "E1SNDFX",
  ];
  assert.deepEqual(listed("AO", "HintFly", "D7", 11), [
    [
      "Humming",
      "silent in Scrabania Escape, as in the game",
      [hum("circling", "While it circles"), hum("spelling", "As it spells a word")],
    ],
  ]);
  assert.deepEqual(listed("AO", "LCDScreen", "E1", 6), [
    [
      "Ticking",
      "silent in Stock Yards, as in the game",
      [
        [
          "AO LCDScreen scrolling RFSNDFX",
          "As its message scrolls in",
          "(as in Rupture Farms)",
          "LCDScreen",
          ["heard on the map"],
          "RFSNDFX",
        ],
      ],
    ],
  ]);
  const tick = (id, light, effect) => [
    `AO UXB ${id} RFSNDFX`,
    `As its ${light} light comes on`,
    null,
    effect,
    ["heard on the map"],
    "RFSNDFX",
  ];
  assert.deepEqual(listed("AO", "UXB", "R1", 15), [
    ["Ticking", null, [tick("red", "red", "RedTick"), tick("green", "green", "GreenTick")]],
  ]);
});

test("soundcards: a sound's title gives the game's word for each of its effects once, without the place a shared word is told apart by, and none for a row the game leaves unnamed", () => {
  const title = (...effects) =>
    cardList("AO", "Box", [
      {
        id: "moment",
        label: "At a moment",
        group: "Moments",
        as: null,
        silent: null,
        map: false,
        bank: "BANK",
        calls: effects.map((effect) => ({ call: "f@8", routine: "plain", effect, volume: 0 })),
      },
    ])[0].sounds[0].title;
  assert.equal(title("KillEffect", "FallingItemHit", "KillEffect"), "KillEffect, FallingItemHit");
  assert.equal(title("PossessEffect#17", "PossessEffect#21"), "PossessEffect");
  assert.equal(title("Empty#105", "KillEffect"), "KillEffect");
  assert.equal(title("Empty#105"), "");
});

test("soundcards: from every path of both games a card lists each sound it offers once, under a key of its own, the request a press makes its offer's", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries, unbuilt }] of Object.entries(types))
      for (const lvl of data[game].levels)
        for (const path of lvl.paths) {
          const sounds = SIDECARS[game];
          const offer = cardSounds(entries, sounds, data[game].levels, type, lvl, path, unbuilt);
          const rows = cardList(game, type, offer).flatMap((group) => group.sounds);
          const where = `${game} ${type} ${lvl.short} P${path.id}`;
          assert.equal(new Set(rows.map((sound) => sound.key)).size, offer.length, where);
          assert.deepEqual(
            rows.map((sound) => sound.request),
            offer.map(({ bank, calls }) => ({ bank, calls })),
            where,
          );
        }
});

test("soundcards: a silence every sound of a group shares is said once under its heading, and one they part on beside each sound it is of, the groups and their sounds in the order offered", () => {
  const sound = (id, group, silent, map = false) => ({
    id,
    label: "As it ticks",
    group,
    map,
    calls: [CALL],
    bank: "BA",
    as: "Level A",
    silent,
  });
  const told = (offer) =>
    cardList("AO", "Box", offer).map(({ name, note, sounds }) => [
      name,
      note,
      sounds.map(({ key, notes }) => [key, notes]),
    ]);
  const silence = "silent in Level D, as in the game";
  assert.deepEqual(
    told([sound("tick", "Ticking", "Level D"), sound("tock", "Ticking", "Level D", true)]),
    [
      [
        "Ticking",
        silence,
        [
          ["AO Box tick BA", []],
          ["AO Box tock BA", ["heard on the map"]],
        ],
      ],
    ],
  );
  assert.deepEqual(told([sound("tick", "Ticking", "Level D"), sound("tock", "Ticking", null)]), [
    [
      "Ticking",
      null,
      [
        ["AO Box tick BA", [silence]],
        ["AO Box tock BA", []],
      ],
    ],
  ]);
  assert.deepEqual(
    told([sound("tick", "Ticking", "Level D"), sound("tock", "Ticking", "Level E")]),
    [
      [
        "Ticking",
        null,
        [
          ["AO Box tick BA", [silence]],
          ["AO Box tock BA", ["silent in Level E, as in the game"]],
        ],
      ],
    ],
  );
  assert.deepEqual(
    told([sound("a", "Ticking", null), sound("b", "Humming", null), sound("c", "Ticking", null)]),
    [
      [
        "Ticking",
        null,
        [
          ["AO Box a BA", []],
          ["AO Box c BA", []],
        ],
      ],
      ["Humming", null, [["AO Box b BA", []]]],
    ],
  );
  const [
    {
      sounds: [both],
    },
  ] = cardList("AO", "Box", [
    {
      ...sound("both", "Ticking", null),
      as: null,
      calls: [CALL, { ...CALL, effect: "Tock" }, CALL],
    },
  ]);
  assert.deepEqual([both.as, both.title], [null, "Tick, Tock"]);
});

test("soundcards: a card's summary counts the type's sounds in the game in hand, or says none plays on a release, and its lines say why nothing plays", () => {
  assert.equal(soundsSummary(2, "Oddysee"), "Sounds · 2 in Oddysee");
  assert.equal(soundsSummary(1, "Exoddus", null), "Sounds · 1 in Exoddus");
  assert.equal(soundsSummary(2, "Oddysee", "Europe"), "Sounds · none on Europe");
  assert.deepEqual(UNPLAYED, {
    mute: "This browser plays no sound.",
    offline: "Sounds aren't kept for offline use yet.",
    unloaded: "This sound did not load. Press it again to try again.",
    unlisted: "These sounds did not load. Open the card again to try again.",
    released: "A card's sounds play on the release the map is built on.",
  });
});
