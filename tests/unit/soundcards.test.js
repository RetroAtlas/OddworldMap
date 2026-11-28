import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { SOUNDS as STATED } from "../../public/js/engine/brains.js";
import "../../public/js/engine/motion.js"; // the cycles' statements
import {
  bankOf,
  cardsOf,
  sanitizeSoundCards,
  setSoundCards,
  soundless,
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
  const unpitched = { call: "f@9", routine: "plain", effect: "Tock", volume: 0 };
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
