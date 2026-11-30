import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { decode } from "../../public/js/engine/spu.js";
import { keyed, tones } from "../../public/js/engine/voice.js";
import {
  ON_THE_WAY,
  bankOf,
  cardList,
  cardSounds,
  effectsOf,
  offerBanks,
  placesOf,
} from "../../public/js/model/soundcards.js";
import { CARDS, CENSUS, FILES, INDEXES, data, place } from "./soundfiles.js";

const { AO: SOUNDS, AE: EXODDUS } = INDEXES;
const CALL = { call: "f@8", routine: "plain", effect: "Tick", volume: 35, pitch: 0 };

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

// what a type's card offers seen from a path, each sound by its id, its bank, the level it is voiced
// as in and the level in view it is silent in
const offered = (game, type, short, id) => {
  const { lvl, path } = place(game, short, id);
  return cardSounds(CARDS[game][type].sounds, INDEXES[game], data[game].levels, type, lvl, path);
};
const told = (offer) => offer.map(({ id, bank, as, silent }) => [id, bank, as, silent]);

test("soundcards: the paths an index says the console builds none of a type on are, for every type of the catalogue that asks for a sound, every path whose factories the census says make none of it", () => {
  for (const [game, types] of Object.entries(CARDS)) {
    const { paths, builds } = CENSUS[game];
    for (const [type, { sounds: entries }] of Object.entries(types)) {
      if (entries.every((e) => e.pending)) continue;
      const unbuilt = INDEXES[game].unbuilt[type] ?? {};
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

test("soundcards: a type stands where its levels place a record the console builds, by level or its ender's part, in their order, with each bank and count, no demo's copy of a path among them", () => {
  const where = (game, type) =>
    placesOf(data[game].levels, INDEXES[game], type).map((p) => [p.key, p.name, p.bank, p.count]);
  assert.deepEqual(where("AO", "HintFly"), [
    ["E1", "Stock Yards", "E1SNDFX", 7],
    ["L1", "Monsaic Lines", "MLSNDFX", 2],
    ["F2", "Paramonian Temple", "F2SNDFX", 4],
    ["D7", "Scrabania Escape", "D2ENDER", 1],
    ["E2", "Stock Yards Return", "E2SNDFX", 1],
  ]);
  assert.deepEqual(
    placesOf(data.AO.levels, { ...SOUNDS, unbuilt: {} }, "HintFly").map((p) => [p.key, p.count]),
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
    ["MI", "Necrum Mines", "MINES", 45],
    ["FD", "FeeCo Depot", "FEECO", 39],
    ["BA ender", "Barracks Ender", "BAENDER", 7],
    ["BA", "Slig Barracks", "BARRACKS", 1],
    ["BW", "Bonewerkz", "BONEWERK", 62],
    ["BW ender", "Bonewerkz Ender", "BWENDER", 2],
    ["BR", "SoulStorm Brewery", "BREWERY", 34],
  ]);
  const copied = [
    level("A", 1),
    {
      ...level("B", 3),
      paths: [{ id: 1, tlvs: [...level("B", 3).paths[0].tlvs, { name: "DemoSpawnPoint" }] }],
    },
  ];
  assert.deepEqual(
    placesOf(copied, MADE, "Box").map((p) => [p.key, p.count]),
    [["A", 1]],
    "a demo's copy of a path counting for none",
  );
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

// an index of one sound keyed in three of four banks and of one keyed in none, the levels a type
// stands on through them, and a card of the one sound and of the two
const MADE = {
  game: "AO",
  volume: 127,
  levels: { A: { bank: "BA" }, B: { bank: "BB" }, C: { bank: "BC" }, D: { bank: "BD" } },
  banks: {},
  sounds: {
    Tick: { volume: 35, in: ["BA", "BB", "BC"], silent: ["BD"], recordings: [["BA", "BB", "BC"]] },
    Tock: { volume: 35, in: [], silent: ["BA", "BB", "BC", "BD"], recordings: [] },
  },
  unbuilt: {},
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
  told(cardSounds(card, { ...sounds, unbuilt: { Box: unbuilt } }, levels, "Box", { short }, {}));

test("soundcards: a sound every bank where its type stands is silent in is offered on no level's sounds, and a tie goes to the first", () => {
  const [none] = cardSounds(TICK, MADE, [level("D", 4)], "Box", { short: "D" }, {});
  assert.deepEqual(
    [none.bank, none.as, none.silent, none.also, none.unplayed],
    [null, null, null, [], "nowhere"],
  );
  assert.deepEqual(offer([level("D", 4), level("B", 2), level("A", 2)], "D"), [
    ["tick", "BB", "Level B", "Level D"],
  ]);
  const [crate] = cardSounds(TICK, MADE, [level("A", 3)], "Crate", { short: "A" }, {});
  assert.equal(crate.unplayed, "nowhere", "a type that stands nowhere");
  const [unmarked] = cardSounds(TICK, MADE, [level("A", 3)], "Box", { short: "A" }, {});
  assert.equal(unmarked.map, false, "a sound with no mark is none the map plays");
  assert.equal(unmarked.unplayed, null);
  const tock = [{ ...TICK[0], id: "tock", calls: [{ ...CALL, effect: "Tock" }] }];
  assert.deepEqual(
    cardList("AO", "Box", cardSounds(tock, MADE, [level("A", 3)], "Box", { short: "A" }, {})),
    [
      {
        name: "Ticking",
        note: null,
        sounds: [
          {
            key: "AO Box tock",
            label: "As it ticks",
            as: null,
            title: "Tock",
            notes: ["Called for, but no level's sounds hold it"],
            request: null,
            also: [],
          },
        ],
      },
    ],
    "a sound on no level's sounds listed with no request",
  );
  const refused = {
    ...MADE,
    sounds: {
      ...MADE.sounds,
      Tock: {
        volume: 35,
        in: [],
        silent: ["BA"],
        refused: { BB: "a body that goes round" },
        recordings: [],
      },
    },
  };
  assert.deepEqual(
    cardSounds(tock, refused, [level("A", 3), level("B", 1)], "Box", { short: "A" }, {}).map(
      (s) => s.unplayed,
    ),
    ["later"],
    "a sound a bank of its places refuses and none keys is on its way",
  );
});

test("soundcards: a sound a milestone is to bring, or one its own records' banks key nowhere and refuse somewhere, is on its way, listed after the rest with no button", () => {
  const boxes = (short, size) => ({
    short,
    name: `Level ${short}`,
    paths: [{ id: 1, tlvs: [{ name: "Box", fields: { size } }] }],
  });
  const levels = [boxes("A", 1), boxes("B", 2)];
  const sounds = {
    ...MADE,
    sounds: {
      ...MADE.sounds,
      Tick: { ...MADE.sounds.Tick, in: ["BA"], refused: { BB: "an envelope that moves" } },
    },
  };
  const unplayed = (entry) =>
    cardSounds([{ ...TICK[0], ...entry }], sounds, levels, "Box", { short: "A" }, {})[0].unplayed;
  assert.equal(unplayed({}), null, "keyed where one of its records stands");
  assert.equal(
    unplayed({ record: { size: 1 } }),
    null,
    "its records clear of the bank refusing it",
  );
  assert.equal(unplayed({ record: { size: 2 } }), "later", "refused where its records stand");
  assert.equal(unplayed({ pending: "M5", calls: [] }), "later", "a milestone's");
  const later = { ...TICK[0], id: "later", label: "As it waits", group: "Waiting", pending: "M5" };
  const offer = cardSounds([later, ...TICK], sounds, levels, "Box", { short: "A" }, {});
  assert.deepEqual(
    cardList("AO", "Box", offer).map(({ name, sounds }) => [
      name,
      sounds.map(({ key, notes, request }) => [key, notes, request]),
    ]),
    [
      ["Ticking", [["AO Box tick BA", [], { bank: "BA", calls: TICK[0].calls }]]],
      [ON_THE_WAY, [["AO Box later", [], null]]],
    ],
  );
  assert.equal(ON_THE_WAY, "On the way");
});

test("soundcards: a sound is voiced where the records it is made by stand, by their fields and the places it is made in, and one a milestone is to bring is voiced nowhere", () => {
  const boxes = (short, ...sizes) => ({
    short,
    name: `Level ${short}`,
    paths: [{ id: 1, tlvs: sizes.map((size) => ({ name: "Box", fields: { size } })) }],
  });
  const ender = {
    short: "E",
    name: "Level E",
    paths: [
      { id: 1, tlvs: [{ name: "Box", fields: { size: 1 } }] },
      { id: 2, section: "Level E Ender", tlvs: [{ name: "Box", fields: { size: 1 } }] },
    ],
  };
  const levels = [boxes("A", 1, 1, 2), boxes("B", 2, 2), boxes("C", 3), boxes("D", 2, 9), ender];
  const sounds = { ...MADE, levels: { ...MADE.levels, E: { bank: "BD", ender: { bank: "BB" } } } };
  const at = (entry, short = "D") =>
    told(cardSounds([{ ...TICK[0], ...entry }], sounds, levels, "Box", { short }, {}));
  assert.deepEqual(at({}), [["tick", "BA", "Level A", "Level D"]]);
  assert.deepEqual(at({ record: { size: 2 } }), [["tick", "BB", "Level B", "Level D"]]);
  assert.deepEqual(at({ record: { size: [1, 3] } }), [["tick", "BA", "Level A", null]]);
  assert.deepEqual(at({ record: [{ size: 3 }, { size: 9 }] }), [
    ["tick", "BC", "Level C", "Level D"],
  ]);
  assert.deepEqual(
    at({ record: { kind: 1 } }),
    [["tick", null, null, null]],
    "a field no record holds",
  );
  assert.deepEqual(at({ levels: ["B", "C"] }), [["tick", "BB", "Level B", null]]);
  assert.deepEqual(at({ except: ["A"] }), [["tick", "BB", "Level B", "Level D"]]);
  assert.deepEqual(at({ levels: ["E ender"] }), [["tick", "BB", "Level E Ender", null]]);
  assert.deepEqual(at({ pending: "M5", calls: [] }), [["tick", null, null, null]]);
  assert.deepEqual(
    at({ pending: "M5" }),
    [["tick", null, null, null]],
    "though calls of its moment key a tone",
  );
  assert.deepEqual(
    placesOf(levels, sounds, "Box", { record: { size: 2 } }).map((p) => [p.key, p.count]),
    [
      ["A", 1],
      ["B", 2],
      ["D", 1],
    ],
  );
});

test("soundcards: a sound is voiced as the recording the bank it is voiced in holds, and each other recording its places hold is offered as where most of its records stand, under a name that says its sound", () => {
  const split = (...recordings) => ({
    ...MADE,
    sounds: { ...MADE.sounds, Tick: { ...MADE.sounds.Tick, recordings } },
  });
  const levels = [level("A", 2), level("B", 1), level("C", 3), level("D", 1)];
  const also = (sounds, short, card = TICK) =>
    cardSounds(card, sounds, levels, "Box", { short }, {}).map((s) => [s.bank, s.also]);
  const two = split(["BA", "BC"], ["BB"]);
  assert.deepEqual(also(two, "A"), [["BA", [{ bank: "BB", name: "Level B" }]]]);
  assert.deepEqual(also(two, "B"), [["BB", [{ bank: "BC", name: "Level C" }]]], "where most stand");
  assert.deepEqual(also(two, "D"), [["BC", [{ bank: "BB", name: "Level B" }]]]);
  assert.deepEqual(also(split(["BA", "BB", "BC"]), "A"), [["BA", []]], "one recording");
  assert.deepEqual(also(split(["BA"], ["BB"], ["BC"]), "B"), [
    [
      "BB",
      [
        { bank: "BA", name: "Level A" },
        { bank: "BC", name: "Level C" },
      ],
    ],
  ]);
  const both = [{ ...TICK[0], calls: [TICK[0].calls[0], { ...CALL, effect: "Tock" }] }];
  const tock = {
    ...two,
    sounds: {
      ...two.sounds,
      Tock: { volume: 35, in: ["BA", "BB"], silent: ["BC", "BD"], recordings: [["BA"], ["BB"]] },
    },
  };
  assert.deepEqual(
    also(tock, "A", both),
    [
      [
        "BA",
        [
          { bank: "BB", name: "Level B" },
          { bank: "BC", name: "Level C" },
        ],
      ],
    ],
    "a sound of two calls as the recordings of both",
  );
  const rolled = [{ ...TICK[0], calls: [{ ...CALL, effect: { roll: ["Tick", "Tock"] } }] }];
  assert.deepEqual(
    also(tock, "A", rolled),
    also(tock, "A", both),
    "a call the dice pick among two effects as the recordings of both",
  );
  const [listed] = cardList("AO", "Box", cardSounds(TICK, two, levels, "Box", { short: "A" }, {}));
  assert.deepEqual(listed.sounds[0].also, [
    {
      key: "AO Box tick BB",
      label: "Also as in Level B",
      named: "As it ticks, also as in Level B",
      title: "Tick",
      request: { bank: "BB", calls: TICK[0].calls },
    },
  ]);
});

test("soundcards: a card's list asks for the file of each bank its sounds and their other recordings are voiced in, once", () => {
  const offer = [
    { bank: "S1SNDFX", also: [{ bank: "E1SNDFX" }, { bank: "R1SNDFX" }] },
    { bank: "E1SNDFX", also: [] },
    { bank: "S1SNDFX", also: [{ bank: "D1SNDFX" }] },
    { bank: null, also: [] },
  ];
  assert.deepEqual(offerBanks(offer), ["S1SNDFX", "E1SNDFX", "R1SNDFX", "D1SNDFX"]);
});

test("soundcards: from an ender's path a sound voiced in its level's own part is named as the rest of the level, and from the level's own the ender by its name", () => {
  const ender = {
    short: "E",
    name: "Level E",
    paths: [
      { id: 1, tlvs: [{ name: "Box" }] },
      { id: 2, section: "Level E Ender", tlvs: [{ name: "Box" }] },
    ],
  };
  const keyed = (...banks) => ({
    ...MADE,
    levels: { E: { bank: "BA", ender: { bank: "BB" } } },
    sounds: {
      ...MADE.sounds,
      Tick: {
        volume: 35,
        in: banks,
        silent: ["BA", "BB"].filter((b) => !banks.includes(b)),
        recordings: banks.map((b) => [b]),
      },
    },
  });
  const offered = (sounds, id) =>
    cardSounds(TICK, sounds, [ender], "Box", ender, ender.paths[id - 1])[0];
  assert.equal(offered(keyed("BA"), 2).as, "the rest of Level E");
  assert.equal(offered(keyed("BB"), 1).as, "Level E Ender");
  assert.equal(offered(keyed("BA"), 1).as, null);
  assert.deepEqual(offered(keyed("BA", "BB"), 2).also, [
    { bank: "BA", name: "the rest of Level E" },
  ]);
});

test("soundcards: a path the console builds none of a type on stands for none of it, the level in view among them", () => {
  const levels = [level("A", 3, 1), level("B", 2)];
  assert.deepEqual(offer(levels, "C"), [["tick", "BA", "Level A", null]]);
  assert.deepEqual(offer(levels, "C", { unbuilt: { A: [1] } }), [["tick", "BB", "Level B", null]]);
  const silent = [level("D", 3), level("B", 2)];
  assert.deepEqual(offer(silent, "D"), [["tick", "BB", "Level B", "Level D"]]);
  assert.deepEqual(offer(silent, "D", { unbuilt: { D: [1] } }), [["tick", "BB", "Level B", null]]);
});

test("soundcards: a sound of several calls or effects is offered where one of them keys a tone and the bank refuses none of them", () => {
  const card = [{ ...TICK[0], calls: [{ ...CALL, effect: "Tock" }, ...TICK[0].calls] }];
  assert.deepEqual(offer([level("A", 3)], "A", { card }), [["tick", "BA", null, null]]);
  assert.deepEqual(offer([level("D", 3), level("B", 1)], "D", { card }), [
    ["tick", "BB", "Level B", "Level D"],
  ]);
  const tock = {
    ...MADE.sounds.Tock,
    silent: ["BB", "BC", "BD"],
    refused: { BA: "a body that goes round" },
  };
  const sounds = { ...MADE, sounds: { ...MADE.sounds, Tock: tock } };
  assert.deepEqual(offer([level("A", 3), level("B", 1)], "A", { card, sounds }), [
    ["tick", "BB", "Level B", null],
  ]);
  const rolled = [{ ...TICK[0], calls: [{ ...CALL, effect: { roll: ["Tick", "Tock"] } }] }];
  assert.deepEqual(offer([level("A", 3), level("B", 1)], "A", { card: rolled, sounds }), [
    ["tick", "BB", "Level B", null],
  ]);
});

test("soundcards: a bank the index says nothing of for a sound's call says nothing of the game, so the level in view is named silent only where the index says it is", () => {
  const sounds = {
    ...MADE,
    sounds: {
      ...MADE.sounds,
      Tick: { ...MADE.sounds.Tick, in: ["BB"], silent: ["BD"], recordings: [["BB"]] },
    },
  };
  assert.deepEqual(offer([level("A", 3), level("B", 2)], "A", { sounds }), [
    ["tick", "BB", "Level B", null],
  ]);
  assert.deepEqual(offer([level("D", 3), level("B", 2)], "D", { sounds }), [
    ["tick", "BB", "Level B", "Level D"],
  ]);
  assert.deepEqual(
    offer([level("A", 3)], "A", { sounds }),
    [["tick", null, null, null]],
    "keyed in no bank it carries, and named silent in none",
  );
});

test("soundcards: the indexes ask for every sound of the catalogue under each bank the records it is made by stand under", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries }] of Object.entries(types))
      for (const entry of entries.filter((e) => !e.pending))
        for (const { bank, key } of placesOf(data[game].levels, INDEXES[game], type, entry))
          for (const effect of entry.calls.flatMap(effectsOf)) {
            const sound = INDEXES[game].sounds[effect];
            const asked = [
              ...(sound?.in ?? []),
              ...(sound?.silent ?? []),
              ...Object.keys(sound?.refused ?? {}),
            ];
            assert.ok(asked.includes(bank), `${game} ${type} ${key} ${effect} ${bank}`);
          }
});

// whether a record holds what an entry's condition asks of it, and whether an entry is made in a
// level or its ender's part, as the catalogue says them
const holds = (entry, t) =>
  [entry.record ?? {}]
    .flat()
    .some((set) => Object.entries(set).every(([f, v]) => [v].flat().includes(t.fields[f])));
const madeIn = (entry, key) =>
  (entry.levels ?? [key]).includes(key) && !(entry.except ?? []).includes(key);

test("soundcards: every entry but a pending one is made by a record the console builds in a place it is made in", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries }] of Object.entries(types))
      for (const entry of entries.filter((e) => !e.pending))
        assert.ok(
          placesOf(data[game].levels, INDEXES[game], type, entry).length,
          `${game} ${type} "${entry.label}"`,
        );
});

test("soundcards: a type's entries of the same calls are made in places apart, so no level offers one moment twice", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries }] of Object.entries(types))
      entries.forEach((a, n) => {
        for (const b of entries.slice(n + 1)) {
          if (!a.calls.length || !isDeepStrictEqual(a.calls, b.calls)) continue;
          // a pending entry stands nowhere yet, so each is placed as if made
          const keys = (entry) =>
            placesOf(data[game].levels, INDEXES[game], type, { ...entry, pending: null }).map(
              (p) => p.key,
            );
          const both = keys(a).filter((key) => keys(b).includes(key));
          assert.deepEqual(both, [], `${game} ${type} "${a.label}" and "${b.label}"`);
        }
      });
});

// what a type's card voices each sound as from a path, counted again from the census's built records
// meeting the sound's condition in the places it is made in, each level's bank as the table above
// names it and the port's own law of what a bank keys
function recounted(game, type, lvl, path) {
  const { paths, builds } = CENSUS[game];
  const placed = (entry) => {
    const places = new Map();
    for (const l of data[game].levels)
      for (const p of l.paths) {
        const made = builds[paths[l.short]?.[p.id]?.factories] ?? [];
        const key = p.section ? `${l.short} ender` : l.short;
        const demo = p.tlvs.some((t) => t.name === "DemoSpawnPoint");
        const n =
          made.includes(type) && madeIn(entry, key) && !demo
            ? p.tlvs.filter((t) => t.name === type && holds(entry, t)).length
            : 0;
        if (!n) continue;
        const bank = BANKS[game][l.short].split(" ")[p.section ? 1 : 0];
        const was = places.get(key) ?? { key, name: p.section || l.name, bank, n: 0 };
        places.set(key, { ...was, n: was.n + n });
      }
    return places;
  };
  // a sound's calls in a bank: none where the index refuses one of their effects there, and else
  // whether one keys
  const sounds = (entry, bank) => {
    const effects = entry.calls.flatMap(effectsOf);
    if (effects.some((effect) => Object.hasOwn(INDEXES[game].sounds[effect].refused, bank)))
      return null;
    return effects.some((effect) => keyed(INDEXES[game], effect, FILES[game][bank], 0).length > 0);
  };
  return CARDS[game][type].sounds.map((entry) => {
    const places = entry.pending ? new Map() : placed(entry);
    const here = places.get(path.section ? `${lvl.short} ender` : lvl.short) ?? null;
    const heard = [...places.values()].filter((p) => sounds(entry, p.bank));
    if (!heard.length) return [entry.id, null, null, null];
    const most = Math.max(...heard.map((p) => p.n));
    const at = heard.includes(here) ? here : heard.find((p) => p.n === most);
    const silent = here && at !== here && sounds(entry, here.bank) === false ? here.name : null;
    const rest = path.section && at.key === lvl.short;
    return [
      entry.id,
      at.bank,
      at === here ? null : rest ? `the rest of ${lvl.name}` : at.name,
      silent,
    ];
  });
}

test("soundcards: from every path of both games a card voices each sound as a count of the census's built records and the port's law of the voice have it", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries }] of Object.entries(types))
      for (const lvl of data[game].levels)
        for (const path of lvl.paths) {
          const sounds = INDEXES[game];
          const offer = cardSounds(entries, sounds, data[game].levels, type, lvl, path);
          const where = `${game} ${type} ${lvl.short} P${path.id}`;
          assert.deepEqual(told(offer), recounted(game, type, lvl, path), where);
        }
});

test("soundcards: from every path of both games a card lists a row for each of its type's sounds, so that its summary counts the rows it shows", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries }] of Object.entries(types))
      for (const lvl of data[game].levels)
        for (const path of lvl.paths) {
          const offer = cardSounds(entries, INDEXES[game], data[game].levels, type, lvl, path);
          const rows = cardList(game, type, offer).flatMap((group) => group.sounds);
          assert.equal(rows.length, entries.length, `${game} ${type} ${lvl.short} P${path.id}`);
        }
});

// a body's decoded samples, and the most two runs correlate, one shifted against the other by up to
// so many samples, over what they share where that is half the shorter: the emit's verdict on two
// bodies reached another way than its sums
const samples = (file) =>
  decode(new Uint8Array(readFileSync(new URL(`../../public/${file}`, import.meta.url)))).samples;
function alike(a, b, lag = 300) {
  let best = -1;
  for (let shift = -lag; shift <= lag; shift++) {
    const low = Math.max(0, -shift);
    const high = Math.min(a.length, b.length - shift);
    if (2 * (high - low) < Math.min(a.length, b.length)) continue;
    let ab = 0,
      aa = 0,
      bb = 0;
    for (let i = low; i < high; i++) {
      ab += a[i] * b[i + shift];
      aa += a[i] * a[i];
      bb += b[i + shift] * b[i + shift];
    }
    if (aa && bb) best = Math.max(best, ab / Math.sqrt(aa * bb));
  }
  return best;
}
const ONE = 0.85; // the least two bodies' samples correlate at to be one recording

test("soundcards: a sound's recordings are the banks that key it, each with the first before it whose tones it keys at the same pitch with bodies the same or whose decoded samples correlate", () => {
  for (const [game, index] of Object.entries(INDEXES))
    for (const [id, sound] of Object.entries(index.sounds)) {
      const groups = [];
      for (const bank of sound.in) {
        const held = tones(sound, FILES[game][bank]);
        const one = (t, n) =>
          t.centre === held[n].centre &&
          t.shift === held[n].shift &&
          (t.file === held[n].file || alike(samples(t.file), samples(held[n].file)) >= ONE);
        const group = groups.find(([, first]) => first.length === held.length && first.every(one));
        if (group) group[0].push(bank);
        else groups.push([[bank], held]);
      }
      assert.deepEqual(
        sound.recordings,
        groups.map(([banks]) => banks),
        `${game} ${id}`,
      );
    }
  const [hum, trimmed, tick, bell, later] = [
    "sounds/ao/e65f2a6fe42f.vb",
    "sounds/ao/70dce2fd71b6.vb",
    "sounds/ao/c26623e8284f.vb",
    "sounds/ao/a2b60f993065.vb",
    "sounds/ao/c9055511fc5f.vb",
  ].map(samples);
  assert.ok(
    alike(hum, trimmed) >= ONE,
    "the hint fly's hum trimmed and encoded again is one recording",
  );
  assert.ok(alike(hum, tick) < ONE, "a hum and a tick are two recordings");
  assert.ok(
    alike(bell, later) >= ONE,
    "the bell hammer's two takes, one a lag after the other that is no multiple of four, are one recording",
  );
  assert.deepEqual(SOUNDS.sounds.RingBellHammer.recordings, [["D1SNDFX", "F1SNDFX"]]);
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
        also: [],
      },
    ])[0].sounds[0].title;
  assert.equal(title("KillEffect", "FallingItemHit", "KillEffect"), "KillEffect, FallingItemHit");
  assert.equal(title("PossessEffect#17", "PossessEffect#21"), "PossessEffect");
  assert.equal(title("Empty#105", "KillEffect"), "KillEffect");
  assert.equal(title("Empty#105"), "");
  assert.equal(
    title({ roll: ["Bat1", "Bat2"] }, "Bat2"),
    "Bat1, Bat2",
    "each effect the dice pick",
  );
});

test("soundcards: from every path of both games a card lists each sound it offers once, under a key of its own, the request a press makes its offer's", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries }] of Object.entries(types))
      for (const lvl of data[game].levels)
        for (const path of lvl.paths) {
          const sounds = INDEXES[game];
          const offer = cardSounds(entries, sounds, data[game].levels, type, lvl, path);
          const rows = cardList(game, type, offer).flatMap((group) => group.sounds);
          const where = `${game} ${type} ${lvl.short} P${path.id}`;
          const later = offer.filter((sound) => sound.unplayed === "later");
          const listed = [...offer.filter((sound) => !later.includes(sound)), ...later];
          assert.equal(new Set(rows.map((sound) => sound.key)).size, offer.length, where);
          assert.deepEqual(
            rows.map((sound) => sound.request),
            listed.map(({ bank, calls, unplayed }) => (unplayed ? null : { bank, calls })),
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
    also: [],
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
