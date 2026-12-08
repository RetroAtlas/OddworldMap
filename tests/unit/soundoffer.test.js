import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ON_THE_WAY,
  UNPLAYED,
  cardList,
  cardSounds,
  heldIn,
  offerBanks,
  placesOf,
} from "../../public/js/model/soundcards.js";
import { CARDS, CENSUS, INDEXES, data, place, told } from "./soundfiles.js";

const { AO: SOUNDS } = INDEXES;
const CALL = { call: "f@8", routine: "plain", effect: "Tick", volume: 35, pitch: 0 };

// what a type's card offers seen from a path
const offered = (game, type, short, id) => {
  const { lvl, path } = place(game, short, id);
  return cardSounds(CARDS[game][type].sounds, INDEXES[game], data[game].levels, type, lvl, path);
};

test("soundcards: the paths an index says the console builds none of a type on are, for every type whose records the catalogue asks a sound by, every path whose factories the census says make none of it, and none of a type it cannot tell", () => {
  for (const [game, types] of Object.entries(CARDS)) {
    const { paths, builds } = CENSUS[game];
    const told = new Set(Object.values(builds).flat());
    const asking = Object.entries(types)
      .filter(([, { sounds: entries }]) => !entries.every((e) => e.pending))
      .flatMap(([type, { stands }]) => (stands?.except ? [] : (stands?.from ?? [type])));
    for (const type of new Set(asking)) {
      const unbuilt = INDEXES[game].unbuilt[type] ?? {};
      const never = {};
      for (const lvl of data[game].levels)
        for (const path of lvl.paths) {
          if (!path.tlvs.some((t) => t.name === type)) continue;
          const at = paths[lvl.short]?.[path.id];
          assert.ok(at, `${game} ${lvl.short} P${path.id} is in the census`);
          if (told.has(type) && !builds[at.factories].includes(type))
            (never[lvl.short] ??= []).push(path.id);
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

test("soundcards: a maker that stands in every place but some stands once in each other, one that stands where other types' records do counts theirs the console builds, of an entry made by some of them theirs alone, and one its level's code makes on a path one there, an entry's own paths in place of its maker's, each in the places it is made in", () => {
  const box = (fields) => ({ name: "Box", ...(fields && { fields }) });
  const levels = [
    {
      short: "A",
      name: "Level A",
      paths: [{ id: 1, tlvs: [box(), box({ size: 2 }), { name: "Maker" }] }],
    },
    {
      short: "B",
      name: "Level B",
      paths: [
        { id: 1, tlvs: [box(), { name: "Crate" }] },
        { id: 2, tlvs: [box()] },
        { id: 3, section: "Level B Ender", tlvs: [{ name: "Crate" }] },
      ],
    },
    { short: "C", name: "Level C", paths: [{ id: 1, tlvs: [] }] },
    { short: "D", name: "Level D", paths: [{ id: 1, tlvs: [{ name: "DemoSpawnPoint" }, box()] }] },
  ];
  const where = (stand, entry = null, sounds = MADE) =>
    placesOf(levels, sounds, "Maker", entry, stand).map((p) => [p.key, p.bank, p.count]);
  const everywhere = { except: ["C"] };
  assert.deepEqual(where(everywhere), [
    ["A", "BA", 1],
    ["B", "BB", 1],
    ["B ender", null, 1],
  ]);
  assert.deepEqual(where({ except: ["C", "B ender"] }), [
    ["A", "BA", 1],
    ["B", "BB", 1],
  ]);
  assert.deepEqual(where(everywhere, { levels: ["B"] }), [["B", "BB", 1]]);
  assert.deepEqual(where(everywhere, { except: ["A", "B"] }), [["B ender", null, 1]]);
  assert.deepEqual(where(everywhere, { record: { size: 2 } }), [], "a field held of no record");
  const from = { from: ["Box", "Crate"] };
  assert.deepEqual(where(from), [
    ["A", "BA", 2],
    ["B", "BB", 3],
    ["B ender", null, 1],
  ]);
  assert.deepEqual(where({ from: ["Crate"] }), [
    ["B", "BB", 1],
    ["B ender", null, 1],
  ]);
  assert.deepEqual(where(from, { record: { size: 2 } }), [["A", "BA", 1]]);
  assert.deepEqual(where(from, { except: ["B ender"] }), [
    ["A", "BA", 2],
    ["B", "BB", 3],
  ]);
  assert.deepEqual(where(from, { from: ["Crate"] }), where({ from: ["Crate"] }), "made by some");
  assert.deepEqual(
    where(from, null, { ...MADE, unbuilt: { Box: { B: [1] }, Maker: { A: [1] } } }),
    [
      ["A", "BA", 2],
      ["B", "BB", 2],
      ["B ender", null, 1],
    ],
    "a record of a type its path builds none of standing for none, the maker's own unbuilt nothing",
  );
  assert.deepEqual(where(null), [["A", "BA", 1]], "a maker with no stand by its own records");
  assert.deepEqual(
    where({ paths: { B: [2] } }),
    [["B", "BB", 1]],
    "on a path its level makes it on",
  );
  assert.deepEqual(
    where({ from: ["Crate"], paths: { A: [1], B: [1, 2] } }, { record: { size: 9 } }),
    [
      ["A", "BA", 1],
      ["B", "BB", 2],
    ],
    "one on each such path whatever the condition holds, beside the records meeting it",
  );
  assert.deepEqual(where({ paths: { B: [1, 3] } }, { except: ["B ender"] }), [["B", "BB", 1]]);
  assert.deepEqual(
    where(from, { from: ["Crate"], paths: { A: [1] } }),
    [["A", "BA", 1], ...where({ from: ["Crate"] })],
    "an entry's own paths beside the records of the types it is made by",
  );
  assert.deepEqual(
    where({ ...from, paths: { C: [1] } }, { from: ["Crate"], paths: { A: [1] } }),
    [["A", "BA", 1], ...where({ from: ["Crate"] })],
    "in place of its maker's",
  );
});

test("soundcards: a maker's sound is voiced in the level in view where it stands there and the bank keys it, else where most of it stand, and with no level of its game in view where most stand, never silent", () => {
  const levels = [level("A", 1), level("B", 3), level("C", 2), level("D", 2)];
  const voiced = (stand, short) => {
    const lvl = levels.find((l) => l.short === short) ?? null;
    return told(cardSounds(TICK, MADE, levels, "Maker", lvl, lvl?.paths[0] ?? null, stand));
  };
  const everywhere = { except: ["C"] };
  assert.deepEqual(voiced(everywhere, "B"), [["tick", "BB", null, null]]);
  assert.deepEqual(
    voiced(everywhere, "C"),
    [["tick", "BA", "Level A", null]],
    "where it stands not",
  );
  assert.deepEqual(
    voiced(everywhere, "D"),
    [["tick", "BA", "Level A", "Level D"]],
    "silent in view",
  );
  assert.deepEqual(
    voiced(everywhere, null),
    [["tick", "BA", "Level A", null]],
    "the first, all tied",
  );
  const from = { from: ["Box"] };
  assert.deepEqual(voiced(from, "C"), [["tick", "BC", null, null]]);
  assert.deepEqual(voiced(from, null), [["tick", "BB", "Level B", null]], "where most stand");
  assert.deepEqual(
    told(cardSounds(TICK, MADE, levels, "Box", null, null)),
    [["tick", "BB", "Level B", null]],
    "a type of its own records, with no level in view",
  );
});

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
            entry: "Box tock",
            label: "As it ticks",
            as: null,
            title: "Tock",
            voiced: null,
            notes: ["Called for, but no level's sounds hold it"],
            request: null,
            also: [],
          },
        ],
      },
    ],
    "a sound on no level's sounds listed with no request",
  );
  const unsaid = {
    ...MADE,
    sounds: { ...MADE.sounds, Tock: { volume: 35, in: [], silent: ["BA"], recordings: [] } },
  };
  assert.deepEqual(
    cardSounds(tock, unsaid, [level("A", 3), level("B", 1)], "Box", { short: "A" }, {}).map(
      (s) => s.unplayed,
    ),
    ["later"],
    "a sound the index says nothing of in a bank of its places, and none keys, is on its way",
  );
});

test("soundcards: a sound a milestone is to bring, or one its own records' banks key nowhere and the index says nothing of in one, is on its way, listed after the rest with no button", () => {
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
      Tick: { ...MADE.sounds.Tick, in: ["BA"] },
    },
  };
  const unplayed = (entry) =>
    cardSounds([{ ...TICK[0], ...entry }], sounds, levels, "Box", { short: "A" }, {})[0].unplayed;
  assert.equal(unplayed({}), null, "keyed where one of its records stands");
  assert.equal(
    unplayed({ record: { size: 1 } }),
    null,
    "its records clear of the bank the index says nothing of it in",
  );
  assert.equal(
    unplayed({ record: { size: 2 } }),
    "later",
    "said nothing of where its records stand",
  );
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
    cardSounds(card, sounds, levels, "Box", { short }, {}).map((s) => [
      s.bank,
      s.also.map(({ bank, name }) => ({ bank, name })),
    ]);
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
  const [{ bank, name }] = offered(keyed("BA", "BB"), 2).also;
  assert.deepEqual([bank, name], ["BA", "the rest of Level E"]);
});

test("soundcards: a hold of each place is its number where the card voices the sound and in each other recording's, a place it names none for is not voiced, and a median stroke is its number, each saying what it is of", () => {
  const card = (hold) => [{ ...TICK[0], calls: [{ ...CALL, hold }] }];
  const each = card({ A: 90, B: 120, C: 60 });
  assert.deepEqual(heldIn(each[0], "B"), [{ ...CALL, hold: 120, of: "place" }]);
  assert.deepEqual(heldIn(each[0], "D"), [{ ...CALL, hold: null, of: "place" }]);
  assert.deepEqual(heldIn(card({ stroke: 56 })[0], "D"), [{ ...CALL, hold: 56, of: "stroke" }]);
  assert.deepEqual(heldIn(card(300)[0], "D"), [{ ...CALL, hold: 300 }]);
  assert.deepEqual(heldIn(TICK[0], "D"), [CALL]);
  const levels = [level("A", 2), level("B", 1), level("C", 3)];
  const recordings = [["BA"], ["BB", "BC"]];
  const sounds = { ...MADE, sounds: { Tick: { ...MADE.sounds.Tick, recordings } } };
  const offer = (hold) => cardSounds(card(hold), sounds, levels, "Box", { short: "A" }, {})[0];
  const also = ({ calls, also }) => [calls[0].hold, also.map((o) => [o.bank, o.calls[0].hold])];
  assert.deepEqual(also(offer({ A: 90, B: 120, C: 60 })), [90, [["BC", 60]]]);
  assert.deepEqual(
    also(offer({ A: 90, B: 120 })),
    [90, [["BB", 120]]],
    "the place of most unnamed",
  );
  assert.equal(offer({ D: 30 }).unplayed, "later");
});

test("soundcards: a path the console builds none of a type on stands for none of it, the level in view among them", () => {
  const levels = [level("A", 3, 1), level("B", 2)];
  assert.deepEqual(offer(levels, "C"), [["tick", "BA", "Level A", null]]);
  assert.deepEqual(offer(levels, "C", { unbuilt: { A: [1] } }), [["tick", "BB", "Level B", null]]);
  const silent = [level("D", 3), level("B", 2)];
  assert.deepEqual(offer(silent, "D"), [["tick", "BB", "Level B", "Level D"]]);
  assert.deepEqual(offer(silent, "D", { unbuilt: { D: [1] } }), [["tick", "BB", "Level B", null]]);
});

test("soundcards: a sound of several calls or effects is offered where one of them keys a tone and the index says of each whether it keys there", () => {
  const card = [{ ...TICK[0], calls: [{ ...CALL, effect: "Tock" }, ...TICK[0].calls] }];
  assert.deepEqual(offer([level("A", 3)], "A", { card }), [["tick", "BA", null, null]]);
  assert.deepEqual(offer([level("D", 3), level("B", 1)], "D", { card }), [
    ["tick", "BB", "Level B", "Level D"],
  ]);
  const tock = { ...MADE.sounds.Tock, silent: ["BB", "BC", "BD"] };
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

test("soundcards: a note with no row is voiced in the bank its call names from every place its type stands, heard through the bank of the place it is voiced as in, the level in view where it stands and else where most stand, and offered as no other recording", () => {
  const hum = { bank: "BM", program: 0, note: 36, in: ["BM"], silent: [], recordings: [["BM"]] };
  const sounds = { ...MADE, sounds: { ...MADE.sounds, "note/hum": hum }, unbuilt: {} };
  const call = { call: "f@9", routine: "note", effect: "note/hum", volume: 90, hold: 60 };
  const card = [{ id: "hum", label: "The hum", group: "Changing", calls: [call] }];
  const levels = [level("A", 3), level("B", 1), level("D", 2)];
  const voiced = (short) => cardSounds(card, sounds, levels, "Box", { short }, {});
  assert.deepEqual(told(voiced("B")), [["hum", "BM", null, null]]);
  assert.deepEqual(
    voiced("B").map(({ through, also }) => [through, also]),
    [["BB", []]],
  );
  assert.deepEqual(told(voiced("C")), [["hum", "BM", "Level A", null]], "where most stand");
  assert.equal(voiced("C")[0].through, "BA");
  assert.deepEqual(told(voiced("D")), [["hum", "BM", null, null]], "where its rows key nothing");
  const [
    {
      sounds: [noted],
    },
  ] = cardList("AO", "Box", voiced("D"));
  assert.deepEqual(noted.request, { bank: "BM", calls: [call], through: "BD" });
  const [
    {
      sounds: [ticked],
    },
  ] = cardList("AO", "Box", cardSounds(TICK, sounds, levels, "Box", { short: "A" }, {}));
  assert.deepEqual(
    ticked.request,
    { bank: "BA", calls: TICK[0].calls },
    "a row's, through its own",
  );
});

test("soundcards: a sound with a call whose effect the index carries nothing of is said to want the page reloaded, an index older than the catalogue, with no button", () => {
  const sounds = {
    levels: { AA: { bank: "BA" } },
    unbuilt: {},
    sounds: { Tick: { in: ["BA"], silent: [], recordings: [["BA"]] } },
  };
  const world = [{ short: "AA", name: "Level A", paths: [{ id: 1, tlvs: [{ name: "Box" }] }] }];
  const entries = [
    { id: "ticks", label: "As it ticks", group: "Ticking", calls: [CALL] },
    {
      id: "tocks",
      label: "As it tocks",
      group: "Ticking",
      calls: [CALL, { ...CALL, effect: "Tock" }],
    },
  ];
  const offer = cardSounds(entries, sounds, world, "Box", world[0], world[0].paths[0]);
  assert.deepEqual(
    offer.map((sound) => sound.unplayed),
    [null, "updated"],
  );
  const [{ sounds: rows }] = cardList("AO", "Box", offer);
  assert.deepEqual(rows[1].notes, [UNPLAYED.updated]);
  assert.equal(rows[1].request, null);
});
