import { test } from "node:test";
import assert from "node:assert/strict";
import { cardList, cardSounds } from "../../public/js/model/soundcards.js";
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
