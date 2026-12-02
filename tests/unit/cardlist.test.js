import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ON_THE_WAY,
  UNPLACED,
  cardList,
  cardLists,
  cardSounds,
  libraryAt,
  libraryOf,
  makerSummary,
  setSoundCards,
} from "../../public/js/model/soundcards.js";
import { CARDS, INDEXES, data, place } from "./soundfiles.js";

const CALL = { call: "f@8", routine: "plain", effect: "Tick", volume: 35, pitch: 0 };

// what a type's card offers of its sounds seen from a path
const offered = (game, type, short, id) => {
  const { lvl, path } = place(game, short, id);
  return cardSounds(CARDS[game][type].sounds, INDEXES[game], data[game].levels, type, lvl, path);
};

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

test("soundcards: a card of several makers lists each one's groups in turn and every sound on its way after the rest, a silence a group shares kept under its heading", () => {
  const group = (name, ...keys) => ({
    name,
    note: name === "Ticking" ? "silent in Level A, as in the game" : null,
    sounds: keys.map((key) => ({ key })),
  });
  const own = [group("Ticking", "own-1", "own-2"), group(ON_THE_WAY, "own-3")];
  const shot = [group("Its shots", "shot-1"), group(ON_THE_WAY, "shot-2", "shot-3")];
  const rock = [group("Its rocks", "rock-1")];
  assert.deepEqual(cardLists([own, shot, rock]), [
    group("Ticking", "own-1", "own-2"),
    group("Its shots", "shot-1"),
    group("Its rocks", "rock-1"),
    group(ON_THE_WAY, "own-3", "shot-2", "shot-3"),
  ]);
  assert.deepEqual(cardLists([own]), own);
  assert.deepEqual(cardLists([rock, []]), rock, "a maker with nothing to list adds nothing");
  assert.deepEqual(cardLists([[group(ON_THE_WAY, "one")], [group(ON_THE_WAY, "two")]]), [
    group(ON_THE_WAY, "one", "two"),
  ]);
});

// an entry of a made-up catalogue, and one a milestone is to bring
const sound = (id) => ({ id, label: `As ${id}`, group: "Sounding", calls: [CALL] });
const later = (id) => ({ id, label: `As ${id}`, group: "Sounding", pending: "M5", calls: [] });

test("soundcards: a game's library lists Abe first, then the types the map places by the sidebar's categories, each by name, then the makers no record places by name, an article aside, each with how many sounds it lists and how many are on their way", () => {
  setSoundCards({
    AO: {
      UXB: { sounds: [sound("ticks")] },
      bullet: { name: "Bullets", stands: { from: ["Slig"] }, sounds: [sound("hits")] },
      Slig: { sounds: [sound("shoots"), later("speaks")] },
      AbeStart: {
        name: "Abe",
        stands: { except: ["S1"] },
        sounds: [sound("throws"), later("speaks")],
      },
      "death bird": {
        name: "The death bird",
        stands: { except: ["S1"] },
        sounds: [sound("rises")],
      },
      "zz alarm": { name: "Alarms", stands: { from: ["Slig"] }, sounds: [sound("sounds")] },
      rock: { name: "Rocks", stands: { from: ["Slig"] }, sounds: [sound("lands")] },
      Mine: { sounds: [sound("flashes")] },
      Door: { sounds: [sound("opens")] },
    },
  });
  const maker = (type, name, count, later = 0) => ({ maker: type, name, count, later });
  assert.deepEqual(libraryOf("AO"), [
    { heading: null, makers: [maker("AbeStart", "Abe", 2, 1)] },
    { heading: "Doors / Transitions", makers: [maker("Door", "Door", 1)] },
    { heading: "Hazards", makers: [maker("Mine", "Mine", 1), maker("UXB", "UXB", 1)] },
    { heading: "Enemies / spawners", makers: [maker("Slig", "Slig", 2, 1)] },
    {
      heading: UNPLACED,
      makers: [
        maker("zz alarm", "Alarms", 1),
        maker("bullet", "Bullets", 1),
        maker("death bird", "The death bird", 1),
        maker("rock", "Rocks", 1),
      ],
    },
  ]);
  assert.deepEqual(libraryOf("AE"), [], "a game the catalogue holds nothing of");
  assert.equal(makerSummary(maker("AbeStart", "Abe", 28, 13)), "Abe · 28, 13 on the way");
  assert.equal(makerSummary(maker("bullet", "Bullets", 4)), "Bullets · 4");
  assert.equal(makerSummary(maker("AbeStart", "Abe", 28, 13), 3), "Abe · 3 of 28", "filtered");
  assert.equal(makerSummary(maker("AbeStart", "Abe", 28, 13), 0), "Abe · 0 of 28");
  assert.equal(UNPLACED, "Not placed on the map");
  setSoundCards(CARDS);
  for (const game of ["AO", "AE"]) {
    const listed = libraryOf(game).flatMap((group) => group.makers.map((one) => one.maker));
    assert.deepEqual([...listed].sort(), Object.keys(CARDS[game]).sort(), game);
    assert.equal(listed[0], "AbeStart", game);
  }
  setSoundCards(null);
});

test("soundcards: a card's link opens its game's library at its type's own fold, or where the type has no sounds of its own at the first maker standing where its records do", () => {
  setSoundCards({
    AO: {
      Slig: { sounds: [sound("shoots")] },
      bullet: { name: "Bullets", stands: { from: ["Slig"] }, sounds: [sound("hits")] },
      shrykull: {
        name: "The Shrykull",
        stands: { from: ["BirdPortal"] },
        sounds: [sound("roars")],
      },
    },
  });
  assert.equal(libraryAt("AO", "Slig"), "Slig");
  assert.equal(libraryAt("AO", "BirdPortal"), "shrykull");
  assert.equal(libraryAt("AO", "Door"), null);
  setSoundCards(null);
});

test("soundcards: a sound the game makes as it makes another says so, by the other's label", () => {
  const sound = (id, label, alike = null) => ({
    ...{ id, label, group: "Portal", map: false, alike, calls: [CALL], bank: "BA" },
    ...{ as: null, silent: null, also: [], unplayed: null },
  });
  const [{ sounds }] = cardList("AO", "Box", [
    sound("open", "While it stands open"),
    sound("out", "As it opens", "open"),
  ]);
  assert.deepEqual(
    sounds.map(({ notes }) => notes),
    [[], ["sounds as “While it stands open” does"]],
  );
  for (const game of ["AO", "AE"]) {
    const lvl = data[game].levels.find((l) =>
      l.paths.some((p) => p.tlvs.some((t) => t.name === "BirdPortal")),
    );
    const path = lvl.paths.find((p) => p.tlvs.some((t) => t.name === "BirdPortal"));
    const out = cardList(game, "BirdPortal", offered(game, "BirdPortal", lvl.short, path.id))
      .flatMap((group) => group.sounds)
      .find(({ label }) => label === "As it opens to let Abe out");
    assert.ok(out.notes.includes("sounds as “While it stands open” does"), game);
  }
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

test("soundcards: a card says how long the game holds a sound and how long the card does, the longest of its calls', how often the game keys one again and that the card plays one start, and another recording's press asks for its own place's hold", () => {
  const listed = (calls, also = []) =>
    cardList("AO", "Box", [
      {
        id: "tick",
        label: "As it ticks",
        group: "Ticking",
        map: false,
        calls: calls.map((call) => ({ ...CALL, ...call })),
        bank: "BA",
        as: null,
        silent: null,
        also,
        unplayed: null,
      },
    ])[0].sounds[0];
  const held = { ...CALL, hold: 236, of: "place" };
  const { notes, also } = listed(
    [{ hold: 144, of: "place" }],
    [{ bank: "BB", name: "Level B", calls: [held] }],
  );
  assert.deepEqual([notes, also[0].request.calls], [["the game holds it 4.8 seconds"], [held]]);
  assert.deepEqual(listed([{ hold: 56, of: "stroke" }]).notes, [
    "the game holds it for its stroke; the card holds the median stroke, 1.9 seconds",
  ]);
  assert.deepEqual(listed([{ hold: 300 }, { rekey: 13, every: 16 }]).notes, [
    "the game holds it until it stops; the card holds it 10 seconds",
    "the game starts it again every 0.5 seconds; the card plays one start, as the game ends it",
  ]);
  assert.deepEqual(listed([{ rekey: 20 }]).notes, [
    "the game starts it again every 0.7 seconds; the card plays one start, as the game ends it",
  ]);
  assert.deepEqual(
    listed([{ hold: 6 }, { hold: 30 }]).notes,
    ["the game holds it until it stops; the card holds it 1 second"],
    "the longest",
  );
  assert.deepEqual(listed([{}]).notes, []);
});
