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
  cardsOf,
  effectsOf,
  makersOf,
  nameOf,
  placesOf,
  sanitizeSoundCards,
  setSoundCards,
  soundless,
  soundsSummary,
  standsOf,
  unlisted,
} from "../../public/js/model/soundcards.js";
import { isDemoPath } from "../../public/js/model/demo.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { CARDS, CENSUS, INDEXES, data, holds, json } from "./soundfiles.js";
import { fits, plays } from "./soundrows.js";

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
// why no entry names a row: a class table's row or a sequence in its moment, the movement routine
// every walker shares, numbers for an object at half scale, a number the census leaves computed,
// a call whose rolls the census cannot tell the dice of, and a sound no placed record sets
const WHY = ["class", "sequence", "movement", "halfscale", "computed", "untold", "unset"];
// why no entry plays a value a row it names lists: numbers made for an object at half scale, for a
// record's field no placed record holds or for an object whose own routine never makes the call, and
// a number the census leaves computed
const UNPLAYED_VALUES = ["halfscale", "unset", "unheard", "computed"];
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

const CALL = { call: "f@8", routine: "plain", effect: "Tick", volume: 35, pitch: 0 };
const ENTRY = { id: "tick", label: "As it ticks", group: "Ticking", map: true, calls: [CALL] };
const kept = (...sounds) => ({ AO: { UXB: { sounds } } });

test("soundcards: the catalogue's sanitizer keeps an entry whole or drops it, in its type's order", () => {
  const rolled = { ...CALL, before: [[0, 3]], volume: [18, 24], pitch: [-5, 5] };
  const unpitched = { call: "f@9", routine: "plain", effect: "Tock#7", volume: 0 };
  const unmarked = { id: "tick", label: ENTRY.label, group: ENTRY.group, calls: [CALL] };
  const two = { ...ENTRY, id: "two-calls", label: "Two", calls: [rolled, unpitched] };
  const sided = { call: "s@4", routine: "sided", effect: "Door", left: 90, right: 15, pitch: 0 };
  const picked = {
    ...CALL,
    routine: "pitched",
    effect: "Laugh",
    picked: true,
    before: ["byte", [0, 3]],
    volume: [110, 127],
    pitch: { of: [200, 328] },
  };
  const made = {
    ...ENTRY,
    id: "made",
    label: "Made",
    map: false,
    record: [{ sound: 3, side: [1, 2] }, { job: 0 }],
    levels: ["R1", "BA ender"],
    calls: [sided, picked],
  };
  const pending = { id: "pending", label: "Later", group: "Ticking", pending: "M5", calls: [] };
  const elsewhere = { ...ENTRY, id: "elsewhere", label: "Elsewhere", except: ["D2"] };
  const like = { ...ENTRY, id: "like", label: "Like", alike: "tick" };
  const whole = {
    AO: { UXB: { sounds: [ENTRY, two, made, pending, elsewhere, like] } },
    AE: { Mine: { sounds: [unmarked] } },
  };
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
    [{ ...ENTRY, calls: [{ ...picked, picked: false }] }, "a pick of the effect not true"],
    [{ ...ENTRY, calls: [{ ...picked, before: ["bytes"] }] }, "a word before that is no byte"],
    [{ ...ENTRY, calls: [{ ...sided, volume: 35 }] }, "a call at two sides with a volume"],
    [{ ...ENTRY, calls: [{ ...sided, right: undefined }] }, "a call at two sides with one side"],
    [{ ...ENTRY, calls: [{ ...sided, left: "90" }] }, "a side no whole number"],
    [{ ...ENTRY, calls: [{ ...CALL, left: 90 }] }, "a side of a call at one volume"],
    [{ ...ENTRY, calls: [{ ...picked, pitch: { of: [200] } }] }, "a pick of one"],
    [{ ...ENTRY, calls: [{ ...picked, pitch: { of: [200, 200] } }] }, "a pick of one twice"],
    [{ ...ENTRY, calls: [{ ...picked, pitch: { of: [200, 1.5] } }] }, "a pick of no whole number"],
    [{ ...ENTRY, calls: [{ ...picked, pitch: { of: [200, 328], by: 3 } }] }, "a pick of more"],
    [{ ...pending, pending: "M10" }, "a milestone past nine"],
    [{ ...pending, pending: "m5" }, "a milestone in lower case"],
    [{ ...pending, pending: 5 }, "a milestone no word"],
    [{ ...pending, map: true }, "a milestone's sound the map plays"],
    [{ ...pending, calls: undefined }, "no list of calls"],
    [{ ...made, levels: ["R1"], except: ["D2"] }, "the places it is made in and is not"],
    [{ ...made, levels: [] }, "no place"],
    [{ ...made, levels: ["R1+"] }, "a place by no level's key"],
    [{ ...elsewhere, except: "D2" }, "places no list"],
    [{ ...made, record: {} }, "a condition of no field"],
    [{ ...made, record: { sound: "3" } }, "a field's value no whole number"],
    [{ ...made, record: { sound: [] } }, "a field of no value"],
    [{ ...made, record: [] }, "no condition among several"],
    [{ ...made, record: [{ sound: 3 }, 4] }, "a condition among several that is none"],
    [{ ...ENTRY, alike: "tick" }, "a sound alike with itself"],
    [{ ...like, alike: "Tick" }, "a sound alike with no id"],
    [{ ...like, alike: "tock" }, "a sound alike with none of its type's"],
  ])
    assert.deepEqual(sanitizeSoundCards(kept(bad, ENTRY)), kept(ENTRY), why);
  assert.deepEqual(
    sanitizeSoundCards(kept({ ...ENTRY, id: "lone", calls: [{ ...CALL, left: 90, right: 15 }] })),
    {},
    "sides of a call at one volume",
  );
  assert.deepEqual(
    sanitizeSoundCards(kept({ ...ENTRY, more: 1, calls: [{ ...CALL, row: 3 }] })),
    kept(ENTRY),
    "what an entry or a call is not made of is left behind",
  );
  assert.deepEqual(
    sanitizeSoundCards({ AO: { UXB: { sounds: [ENTRY], more: 1, unbuilt: { D1: [1] } } } }),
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

test("soundcards: the sanitizer keeps a maker's name and where it stands whole, or drops its type, and a card lists the sounds of the makers that stand where its records do", () => {
  const abe = { name: "Abe", stands: { except: ["C1", "S1"] }, sounds: [ENTRY] };
  const shot = { name: "Bullets", stands: { from: ["Slig", "SlingMudokon"] }, sounds: [ENTRY] };
  const rock = { stands: { from: ["RockSack"] }, sounds: [ENTRY] };
  const face = {
    stands: { from: ["BirdPortal"], paths: { L1: [3, 5], R2: [1] } },
    sounds: [ENTRY],
  };
  const lines = { stands: { paths: { L1: [3] } }, sounds: [ENTRY] };
  const whole = {
    AO: { AbeStart: abe, bullet: shot, rock, face, lines, Slig: { sounds: [ENTRY] } },
  };
  assert.deepEqual(sanitizeSoundCards(whole), whole);
  for (const [bad, why] of [
    [{ ...abe, name: "" }, "no name"],
    [{ ...abe, name: 3 }, "a name no word"],
    [{ ...abe, stands: "everywhere" }, "a stand no record"],
    [{ ...abe, stands: {} }, "a stand of nothing"],
    [{ ...abe, stands: { except: [] } }, "a stand everywhere but nowhere"],
    [{ ...abe, stands: { except: ["C1", "C1"] } }, "a place named twice"],
    [{ ...abe, stands: { except: ["c1"] } }, "a place by no level's key"],
    [{ ...abe, stands: { except: "C1" } }, "places no list"],
    [{ ...shot, stands: { from: [] } }, "a stand where no type stands"],
    [{ ...shot, stands: { from: ["Slig", "Slig"] } }, "a type named twice"],
    [{ ...shot, stands: { from: ["Slig", 3] } }, "a type no word"],
    [{ ...shot, stands: { from: ["Slig"], except: ["C1"] } }, "both stands at once"],
    [{ ...shot, stands: { from: ["Slig"], by: 1 } }, "a stand of more"],
    [{ ...face, stands: { paths: {} } }, "paths of no level"],
    [{ ...face, stands: { paths: { l1: [3] } } }, "paths by no level's key"],
    [{ ...face, stands: { paths: { "L1 ender": [3] } } }, "paths by a part of a level"],
    [{ ...face, stands: { paths: { L1: [] } } }, "a level of no path"],
    [{ ...face, stands: { paths: { L1: [3, 3] } } }, "a path named twice"],
    [{ ...face, stands: { paths: { L1: ["3"] } } }, "a path by no number"],
    [{ ...face, stands: { paths: { L1: [0] } } }, "a path by no path's number"],
    [{ ...face, stands: { paths: { L1: [3] }, except: ["C1"] } }, "paths and everywhere at once"],
  ])
    assert.deepEqual(
      sanitizeSoundCards({ AO: { AbeStart: bad, Slig: whole.AO.Slig } }),
      {
        AO: { Slig: whole.AO.Slig },
      },
      why,
    );
  setSoundCards(whole);
  assert.deepEqual(
    [standsOf("AO", "AbeStart"), standsOf("AO", "rock"), standsOf("AO", "Slig")],
    [abe.stands, rock.stands, null],
  );
  assert.deepEqual(
    [nameOf("AO", "AbeStart"), nameOf("AO", "rock"), nameOf("AO", "Slig"), nameOf("AE", "Abe")],
    ["Abe", "rock", "Slig", "Abe"],
  );
  assert.deepEqual(makersOf("AO", "Slig"), ["Slig", "bullet"]);
  assert.deepEqual(makersOf("AO", "SlingMudokon"), ["SlingMudokon", "bullet"]);
  assert.deepEqual(makersOf("AO", "RockSack"), ["RockSack", "rock"]);
  assert.deepEqual(makersOf("AO", "AbeStart"), ["AbeStart"]);
  assert.deepEqual(makersOf("AE", "Slig"), ["Slig"]);
  setSoundCards(null);
  assert.deepEqual([standsOf("AO", "AbeStart"), makersOf("AO", "Slig")], [null, ["Slig"]]);
});

test("soundcards: the sanitizer keeps an effect the dice pick among several, one a record's field names, a hold, a re-keying, its cadence, the frame a call is made on and what its loads hold whole, each within its bounds, or drops the entry", () => {
  const rolled = { ...CALL, effect: { roll: ["Bat1", "Bat2"] }, volume: [20, 26], pitch: 0 };
  const bytes = { ...CALL, effect: { of: ["Eating1", "Eating2"] }, volume: 0, pitch: [-5, 5] };
  const parted = {
    ...bytes,
    effect: { of: ["Eating1", "Eating2"], parted: 50 },
    before: [[0, 100]],
  };
  const named = { ...CALL, effect: "LoudFire", named: "sound_effect", volume: 0 };
  const held = { ...CALL, effect: "Fire", hold: 300 };
  const placed = { ...CALL, effect: "WaterFall", hold: { MI: 144, "BR ender": 236 } };
  const stroke = { ...CALL, effect: "DrillMovement", hold: { stroke: 56 } };
  const rekeyed = { ...CALL, routine: "pitched", effect: "SecurityOrb", rekey: 13, pitch: 700 };
  const paced = { ...rekeyed, every: 16 };
  const longest = { ...held, hold: 1500 };
  const later = { ...CALL, effect: "Fire", tick: 4 };
  const counted = { ...CALL, effect: "Fire", reads: { "b[arg0+0xe8]": 1, "h[arg0+0x10]": -2 } };
  const entry = (id, calls, more = {}) => ({ ...ENTRY, id, label: id, ...more, calls });
  const whole = {
    AO: {
      UXB: {
        sounds: [
          entry("rolled", [rolled, bytes, parted]),
          entry("named", [named], { record: { sound_effect: 1 } }),
          entry("held", [held, placed, stroke, rekeyed, paced, longest, later, counted]),
        ],
      },
    },
  };
  assert.deepEqual(sanitizeSoundCards(whole), whole);
  const one = (calls, more) => kept(entry("one", calls, more), ENTRY);
  for (const [calls, why, more] of [
    [[{ ...rolled, effect: { roll: ["Bat1"] } }], "a roll between one row"],
    [[{ ...rolled, effect: { roll: ["Bat1", "Bat1"] } }], "a roll between a row twice"],
    [[{ ...rolled, effect: { roll: ["Bat1", "Bat#07"] } }], "a roll to no sound's id"],
    [
      [{ ...rolled, effect: { roll: ["Bat1", "Bat2"], of: ["Bat1", "Bat2"] } }],
      "a roll and a byte",
    ],
    [[{ ...bytes, effect: { of: ["Eating1", "Eating2"], by: 2 } }], "a pick of more"],
    [[{ ...bytes, effect: ["Eating1", "Eating2"] }], "effects no pick"],
    [[{ ...parted, before: undefined }], "a parting with no roll before it"],
    [[{ ...parted, before: ["byte"] }], "a parting by a byte"],
    [[{ ...parted, effect: { of: ["Eating1", "Eating2", "Bat1"], parted: 50 } }], "three parted"],
    [[{ ...parted, effect: { roll: ["Eating1", "Eating2"], parted: 50 } }], "a roll parted"],
    [[{ ...parted, effect: { of: ["Eating1", "Eating2"], parted: "50" } }], "a parting no number"],
    [[{ ...bytes, picked: true }], "a byte picking among several picked again"],
    [[named], "a field that names an effect no condition holds", {}],
    [[named], "one some condition does not hold", { record: [{ sound_effect: 1 }, { x: 2 }] }],
    [[{ ...named, effect: { roll: ["Bat1", "Bat2"] } }], "a field naming effects the dice pick"],
    [[{ ...named, named: 3 }], "a field no word"],
    [[{ ...held, hold: 0 }], "a hold of none"],
    [[{ ...held, hold: -30 }], "a hold under none"],
    [[{ ...held, hold: 1.5 }], "a hold no whole number"],
    [[{ ...held, hold: 1501 }], "a hold past the most a voice is followed for"],
    [[{ ...held, hold: "water_duration" }], "a hold by a field's name"],
    [[{ ...placed, hold: {} }], "a hold of no place"],
    [[{ ...placed, hold: { mi: 144 } }], "a hold of no place's name"],
    [[{ ...placed, hold: { MI: 0 } }], "a place's hold of none"],
    [[{ ...stroke, hold: { stroke: 1501 } }], "a stroke past the most"],
    [[{ ...stroke, hold: { stroke: 56, MI: 144 } }], "a stroke beside a place"],
    [[{ ...rekeyed, rekey: "interval" }], "a re-keying by a field"],
    [[{ ...rekeyed, rekey: 0 }], "a re-keying of none"],
    [[{ ...rekeyed, rekey: 1501 }], "a re-keying past the most"],
    [[{ ...paced, every: 12 }], "a cadence under its re-keying"],
    [[{ ...held, every: 16 }], "a cadence with no re-keying"],
    [[{ ...rekeyed, hold: 300 }], "a hold and a re-keying"],
    [[{ ...later, tick: 0 }], "a call made on the frame its moment is"],
    [[{ ...later, tick: 1.5 }], "a call made between frames"],
    [[{ ...later, tick: 1501 }], "a call made past the most"],
    [[{ ...later, tick: "4" }], "a frame no number"],
    [[{ ...counted, reads: {} }], "reads of no load"],
    [[{ ...counted, reads: { count: 1 } }], "a load by no census's word for one"],
    [[{ ...counted, reads: { "b[arg0+0xe8]": "1" } }], "a load holding no number"],
    [[{ ...counted, reads: { "b[arg0+0xe8]": 1.5 } }], "a load holding no whole number"],
  ])
    assert.deepEqual(sanitizeSoundCards(one(calls, more ?? {})), kept(ENTRY), why);
});

test("soundcards: the sanitizer keeps a call of a class's routine whole, its word, what else it is handed, the row its routine plays and a pitch a record's field holds, or drops the entry", () => {
  const spoken = {
    call: "f@8",
    routine: "voice",
    word: 3,
    effect: "voice/3",
    volume: 127,
    pitch: 0,
  };
  const walked = {
    ...spoken,
    routine: "move",
    word: 1,
    effect: { roll: ["move/10", "move/11", "move/12"] },
    volume: [54, 58],
    pitch: [0, 1],
  };
  const sided = { call: "f@9", routine: "slog", word: 2, effect: "slog/2", left: 90, right: 90 };
  const handed = {
    ...spoken,
    word: [13, 14],
    effect: { roll: ["voice/13", "voice/14"] },
    given: { volume: [20, 50], pitch: -300, hero: true, controlled: true, invisible: true },
  };
  const flown = { ...sided, routine: "sligmove", given: { speed: [3, 4], steps: 13 } };
  const answered = { ...spoken, pitch: { field: "voice_pitch", else: 222 } };
  const made = { ...spoken, routine: "sligspeak", pitch: { of: [-90, -45, 0, 45, 90] } };
  const plain = { ...spoken, routine: "move", word: 9, effect: "AbeGenericMovement", volume: 35 };
  const entry = (id, calls) => ({ ...ENTRY, id, label: id, calls });
  const whole = {
    AO: {
      UXB: {
        sounds: [entry("spoken", [spoken, walked, sided, handed, flown, answered, made, plain])],
      },
    },
  };
  assert.deepEqual(sanitizeSoundCards(whole), whole);
  const one = (call) => kept(entry("one", [call]), ENTRY);
  for (const [call, why] of [
    [{ ...spoken, word: undefined }, "a class's routine handed no word"],
    [{ ...spoken, word: 256 }, "a word past a byte"],
    [{ ...spoken, word: -1 }, "a word under none"],
    [{ ...spoken, word: "3" }, "a word no number"],
    [{ ...spoken, word: [3] }, "a roll of one end"],
    [{ ...spoken, word: [3, 300] }, "a roll past a byte"],
    [{ ...spoken, routine: "Voice" }, "a routine no class's short name"],
    [{ ...spoken, routine: "plain", effect: "Hum" }, "a main table's call handed a word"],
    [{ ...spoken, given: {} }, "nothing given"],
    [{ ...spoken, given: { scale: 1 } }, "a scale, which a card always takes whole"],
    [{ ...spoken, given: { hero: false } }, "the hero said as not"],
    [{ ...spoken, given: { volume: "loud" } }, "a volume no number or roll"],
    [{ ...spoken, given: { speed: [3] } }, "a speed of one part"],
    [{ ...spoken, given: { steps: 0 } }, "steps of none"],
    [
      { ...spoken, routine: "plain", word: undefined, given: { hero: true } },
      "a main table's call given",
    ],
    [{ ...sided, volume: 90 }, "two sides and a volume"],
    [{ ...sided, left: undefined }, "one side"],
    [{ ...answered, pitch: { field: "voice_pitch" } }, "a field with no default"],
    [{ ...answered, pitch: { field: "voice_pitch", else: "222" } }, "a default no number"],
    [{ ...answered, pitch: { field: 3, else: 222 } }, "a field no word"],
    [{ ...answered, pitch: { field: "voice_pitch", else: 222, by: 1 } }, "a field with more"],
    [
      {
        call: "f@8",
        routine: "plain",
        effect: "Hum",
        volume: 0,
        pitch: { field: "voice_pitch", else: 0 },
      },
      "a main table's call at a record's field",
    ],
  ])
    assert.deepEqual(sanitizeSoundCards(one(call)), kept(ENTRY), why);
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
  assert.equal(ENTRIES.length, 415);
});

test("soundcards.json: every call of an entry is the census's row it names, every number that row's", () => {
  for (const { game, type, entry } of ENTRIES)
    for (const call of entry.calls) {
      const where = `${game} ${type} "${entry.label}"`;
      const [at, offset] = call.call.split("@");
      const row = CENSUS[game].calls.find((r) => r.function === at && r.at === Number(offset));
      assert.ok(row, `${where}: no row ${call.call}`);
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
    for (const { entry } of ENTRIES.filter((e) => e.game === game))
      for (const call of entry.calls) made.set(call.call, [...(made.get(call.call) ?? []), call]);
    const excused = new Set();
    for (const [key, calls] of made) {
      const row = rows.get(key);
      for (const f of ["effect", "volume", "pitch", "left", "right"]) {
        const listed = row.constructed?.[f] ?? row[f];
        if (!Array.isArray(listed)) continue;
        for (const v of listed) {
          if (calls.some((c) => (f === "effect" ? effectsOf(c).includes(v) : plays(v, c[f]))))
            continue;
          const why = OUT[game][`${key} ${f} ${v}`];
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
};

test("soundcards.json: a sound Abe makes with an object is made in the places where the console builds one", () => {
  const made = [];
  for (const [game, { AbeStart }] of Object.entries(CARDS))
    for (const entry of AbeStart?.sounds ?? []) {
      const beside = BESIDE[`${game} ${entry.id}`];
      if (!beside) {
        assert.equal(entry.levels, undefined, `${game} ${entry.id} is made with no object`);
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
      assert.deepEqual(new Set(entry.levels), keys, `${game} ${entry.id}`);
      made.push(`${game} ${entry.id}`);
    }
  assert.deepEqual(made.sort(), Object.keys(BESIDE).sort());
});

// the moments a type's routine makes for its records of one kind alone, by a field the census does not
// read, each by the record and the decomp's test of it
const KIND = {
  "AE Glukkon as-it-appears-with-a-laugh": { spawn_switch_id: 153, spawn_type: [0, 1, 2] }, // Glukkon.cpp:2042, 1979
  "AE Paramite as-it-appears": { entrance_type: [2, 3, 4] }, // Paramite.cpp:152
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
    const made = entry.calls.map(({ call, tick = 0 }) => `${call} ${tick}`);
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

test("soundcards.json: a moment of Abe's whose routine cries his ouch, a row of his voice table, waits on the milestone that plays such rows", () => {
  const waiting = [];
  for (const [game, { AbeStart }] of Object.entries(CARDS))
    for (const entry of AbeStart?.sounds ?? []) {
      const made = new Set(entry.calls.map(({ call }) => call.split("@")[0]));
      const cries = CENSUS[game].calls.some(
        (row) =>
          made.has(row.function) &&
          row.routine === "voice" &&
          [row.word].flat().includes(OUCH[game]),
      );
      if (!cries) continue;
      assert.equal(entry.pending, "M5", `${game} ${entry.id}`);
      waiting.push(`${game} ${entry.id}`);
    }
  assert.deepEqual(waiting, ["AO crushed", "AO mauled", "AO shot", "AE shot"]);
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

test("soundcards.json: labels, groups and makers' names read as plain words with no game's word, a type's labels and ids each its own", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { name, sounds }] of Object.entries(types)) {
      for (const { label, group } of [...sounds, ...(name ? [{ label: name, group: name }] : [])])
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
