import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeSoundCards } from "../../public/js/model/soundcatalogue.js";
import {
  cardsOf,
  entriesFor,
  makersOf,
  nameOf,
  setSoundCards,
  standsOf,
} from "../../public/js/model/soundcards.js";

const CALL = { call: "f@8", routine: "plain", effect: "Tick", volume: 35, pitch: 0 };
const ENTRY = { id: "tick", label: "As it ticks", group: "Ticking", map: true, calls: [CALL] };
const kept = (...sounds) => ({ AO: { UXB: { sounds } } });

test("soundcards: the catalogue's sanitizer keeps an entry whole or drops it, in its type's order", () => {
  const rolled = { ...CALL, before: [[0, 3]], volume: [18, 24], pitch: [-5, 5] };
  const unpitched = { call: "f@9", routine: "plain", effect: "Tock#7", volume: 0 };
  const unmarked = { id: "tick", label: ENTRY.label, group: ENTRY.group, calls: [CALL] };
  const pieces = { ...unpitched, call: "f@12", tick: 4, pieces: 3 };
  const two = { ...ENTRY, id: "two-calls", label: "Two", calls: [rolled, unpitched, pieces] };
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
  const quiet = { ...ENTRY, id: "quiet", label: "Quiet", quiet: true };
  const whole = {
    AO: { UXB: { sounds: [ENTRY, two, made, pending, elsewhere, like, quiet] } },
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
    [{ ...ENTRY, calls: [{ ...pieces, pieces: 1 }] }, "a call made in one piece"],
    [{ ...ENTRY, calls: [{ ...pieces, pieces: 2.5 }] }, "pieces no whole number"],
    [
      { ...ENTRY, calls: [{ ...CALL, routine: "voice", word: 3, pieces: 2 }] },
      "a class's call in pieces",
    ],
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
    [{ ...quiet, quiet: false }, "a sound said not quiet"],
    [{ ...quiet, quiet: 1 }, "a quiet no truth"],
    [{ ...pending, quiet: true }, "a milestone's sound said quiet"],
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

test("soundcards: the sanitizer keeps an entry made by some of the types its maker stands by, and on paths of its own, or drops it, and a card lists of a maker standing by its type the entries its type makes", () => {
  const fired = { ...ENTRY, id: "fired", label: "As a Slig fires", from: ["Slig"] };
  const shot = { stands: { from: ["Slig", "SlingMudokon"] }, sounds: [ENTRY, fired] };
  const whole = { AO: { bullet: shot, Slig: { sounds: [ENTRY] } } };
  assert.deepEqual(sanitizeSoundCards(whole), whole);
  const along = { ...fired, paths: { L1: [3, 5] } };
  const both = { AO: { ...whole.AO, bullet: { ...shot, sounds: [ENTRY, along] } } };
  assert.deepEqual(sanitizeSoundCards(both), both, "an entry made on paths of its own too");
  for (const [paths, why] of [
    [{}, "on no level's paths"],
    [{ L1: [] }, "a level of no path"],
    [{ L1: [3, 3] }, "a path named twice"],
    [{ "L1 ender": [3] }, "paths by a part of a level"],
  ]) {
    const held = sanitizeSoundCards({
      AO: { bullet: { ...shot, sounds: [ENTRY, { ...along, paths }] } },
    });
    assert.deepEqual(held.AO.bullet.sounds, [ENTRY], why);
  }
  for (const [from, why] of [
    [["Mudokon"], "a type its maker stands by none of"],
    [[], "made by no type"],
    [["Slig", "Slig"], "a type named twice"],
    [["Slig", 3], "a type no word"],
    ["Slig", "types no list"],
  ]) {
    const held = sanitizeSoundCards({
      AO: { bullet: { ...shot, sounds: [ENTRY, { ...fired, from }] } },
    });
    assert.deepEqual(held.AO.bullet.sounds, [ENTRY], why);
  }
  assert.deepEqual(
    sanitizeSoundCards({ AO: { Slig: { sounds: [fired] } } }),
    {},
    "standing by none",
  );
  setSoundCards(whole);
  assert.deepEqual(
    ["Slig", "SlingMudokon", "bullet"].map((type) => entriesFor("AO", "bullet", type)),
    [[ENTRY, fired], [ENTRY], [ENTRY, fired]],
  );
  setSoundCards(null);
});

test("soundcards: the sanitizer keeps a call by the camera from the sides a byte picks whole, or drops the entry", () => {
  const bounce = {
    ...{ call: "f@8", routine: "camera", effect: "Tick", volume: [15, 35], pitch: [-1, 1] },
    direction: { of: [3, 0, 4], parted: [43, 85] },
  };
  const entry = (call) => kept({ ...ENTRY, calls: [call] });
  assert.deepEqual(sanitizeSoundCards(entry(bounce)), entry(bounce));
  for (const [direction, why, routine = "camera"] of [
    [bounce.direction, "a call by another routine", "plain"],
    [{ of: [3, 0, 4], parted: [85, 43] }, "parts out of order"],
    [{ of: [3, 0, 4], parted: [43, 256] }, "a part past a byte"],
    [{ of: [3, 0, 4], parted: [43] }, "a side no part leads to"],
    [{ of: [3, 1, 4], parted: [43, 85] }, "a side above or below"],
    [{ of: [3], parted: [] }, "one side"],
    [[3, 0, 4], "sides no record"],
  ])
    assert.deepEqual(sanitizeSoundCards(entry({ ...bounce, routine, direction })), {}, why);
  assert.deepEqual(sanitizeSoundCards(entry({ ...bounce, picked: true })), {}, "a byte for both");
});

test("soundcards: the sanitizer keeps an effect the dice pick among several, one a record's field names, a hold, a re-keying, its cadence, the frame a call is made on, what its loads hold and an object drawn at half scale whole, each within its bounds, or drops the entry", () => {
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
  const halved = { ...rekeyed, call: "f@9", volume: 35, pitch: 720, half: true };
  const entry = (id, calls, more = {}) => ({ ...ENTRY, id, label: id, ...more, calls });
  const whole = {
    AO: {
      UXB: {
        sounds: [
          entry("rolled", [rolled, bytes, parted]),
          entry("named", [named], { record: { sound_effect: 1 } }),
          entry("held", [held, placed, stroke, rekeyed, paced, longest, later, counted]),
          entry("halved", [halved], { record: { scale: 1 } }),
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
    [[{ ...halved, half: false }], "a full scale said"],
    [[{ ...halved, half: 1 }], "a half scale no truth"],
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
  const whirred = {
    ...sided,
    routine: "sligmove",
    word: { of: [9, 10, 11] },
    effect: { of: ["sligmove/9", "sligmove/10", "sligmove/11"] },
  };
  const stepped = {
    ...sided,
    routine: "scrab",
    word: 6,
    effect: "scrab/6",
    given: { volume: [40, 50] },
    left: [40, 50],
    right: [40, 50],
  };
  const answered = { ...spoken, pitch: { field: "voice_pitch", else: 222 } };
  const risen = { from: [800, 1000], up: 100 };
  const rising = {
    ...spoken,
    before: [[0, 3]],
    given: { volume: 127, pitch: risen },
    pitch: risen,
  };
  const made = { ...spoken, routine: "sligspeak", pitch: { of: [-90, -45, 0, 45, 90] } };
  const sick = { roll: [-5, 0], times: 100, less: "voice_pitch", else: 222 };
  const retched = { ...spoken, word: 24, effect: "voice/24", pitch: sick };
  const negated = {
    ...spoken,
    word: 28,
    effect: "voice/28",
    pitch: { less: "voice_pitch", else: 222 },
  };
  const plain = { ...spoken, routine: "move", word: 9, effect: "AbeGenericMovement", volume: 35 };
  const entry = (id, calls) => ({ ...ENTRY, id, label: id, calls });
  const whole = {
    AO: {
      UXB: {
        sounds: [
          entry("spoken", [
            spoken,
            walked,
            sided,
            handed,
            flown,
            whirred,
            answered,
            made,
            plain,
            stepped,
            rising,
            retched,
            negated,
          ]),
        ],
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
    [{ ...whirred, word: { of: [9, 300] } }, "a word a byte picks past a byte"],
    [{ ...whirred, word: { of: [9] } }, "one word a byte picks"],
    [{ ...whirred, word: { of: [9, 9] } }, "a word a byte picks twice"],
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
    [{ ...stepped, right: [40, 49] }, "two sides rolled apart"],
    [{ ...stepped, left: 40 }, "one side rolled and one not"],
    [
      { call: "s@4", routine: "sided", effect: "Door", left: [40, 50], right: [40, 50], pitch: 0 },
      "a main table's two sides rolled",
    ],
    [{ ...sided, left: undefined }, "one side"],
    [{ ...answered, pitch: { field: "voice_pitch" } }, "a field with no default"],
    [{ ...rising, pitch: { from: [800], up: 100 } }, "a pitch risen from a roll of one end"],
    [{ ...rising, pitch: { from: [800, 1000], up: 0 } }, "a pitch risen by none"],
    [{ ...rising, pitch: { from: [800, 1000] } }, "a pitch risen by nothing said"],
    [{ ...rising, pitch: { from: [800, 1000], up: 100, by: 1 } }, "a pitch risen with more"],
    [
      { ...rising, given: { pitch: { from: [800, 1000], up: 1.5 } } },
      "a pitch handed risen by no whole number",
    ],
    [
      { ...rising, routine: "plain", word: undefined, given: undefined },
      "a main table's call at a risen pitch",
    ],
    [{ ...answered, pitch: { field: "voice_pitch", else: "222" } }, "a default no number"],
    [{ ...answered, pitch: { field: 3, else: 222 } }, "a field no word"],
    [{ ...answered, pitch: { field: "voice_pitch", else: 222, by: 1 } }, "a field with more"],
    [{ ...retched, pitch: { ...sick, roll: [-5] } }, "a pitch stepped from a roll of one end"],
    [{ ...retched, pitch: { ...sick, times: 0 } }, "a pitch stepped by none"],
    [{ ...retched, pitch: { ...sick, times: 1.5 } }, "a pitch stepped by no whole number"],
    [{ ...retched, pitch: { ...sick, less: 3 } }, "a pitch less a field no word"],
    [{ ...retched, pitch: { ...sick, else: undefined } }, "a pitch less a field with no default"],
    [{ ...retched, pitch: { ...sick, by: 1 } }, "a stepped pitch with more"],
    [{ ...negated, pitch: { ...negated.pitch, times: 100 } }, "a pitch stepped from no roll"],
    [
      { ...negated, pitch: { ...negated.pitch, roll: [-5, 0] } },
      "a pitch rolled and stepped by nothing",
    ],
    [
      { ...retched, routine: "plain", word: undefined, effect: "Hum" },
      "a main table's call at a stepped pitch",
    ],
    [{ ...spoken, half: true }, "a class's call at half scale"],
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
  const other = { ...answered, call: "f@9", pitch: { field: "voice_pitch", else: 0 } };
  assert.deepEqual(
    sanitizeSoundCards(kept(entry("two", [answered, other]), ENTRY)),
    kept(ENTRY),
    "two calls at a record's field, each at a default of its own",
  );
  const sighed = { ...retched, call: "f@9", word: 28, effect: "voice/28" };
  assert.deepEqual(
    sanitizeSoundCards(kept(entry("sick", [retched, sighed]))),
    kept(entry("sick", [retched, sighed])),
    "two calls stepped less one field, at one default",
  );
  for (const [call, why] of [
    [{ ...sighed, pitch: { ...sick, less: "pitch" } }, "less another field"],
    [{ ...sighed, pitch: { ...sick, else: 0 } }, "at another default"],
    [other, "a field's call at another default"],
  ])
    assert.deepEqual(
      sanitizeSoundCards(kept(entry("sick", [retched, call]), ENTRY)),
      kept(ENTRY),
      `a call stepped less a field and another ${why}`,
    );
});

test("soundcards: the sanitizer keeps a call of a player whole, the row it plays, its sides or volume and its pitch, or drops the entry", () => {
  const stereo = {
    call: "f@8",
    routine: "stereo",
    effect: "scrab/8",
    left: 110,
    right: 110,
    pitch: -1791,
  };
  const mono = { call: "f@9", routine: "mono", effect: "scrab/4", volume: 60, pitch: [-127, 127] };
  const entry = (id, calls) => ({ ...ENTRY, id, label: id, calls });
  const whole = { AO: { UXB: { sounds: [entry("played", [stereo, mono])] } } };
  assert.deepEqual(sanitizeSoundCards(whole), whole);
  const one = (call) => kept(entry("one", [call]), ENTRY);
  for (const [call, why] of [
    [{ ...stereo, word: 8 }, "a player handed a word"],
    [{ ...stereo, given: { volume: 110 } }, "a player given"],
    [{ ...stereo, left: undefined }, "one side"],
    [{ ...stereo, volume: 110 }, "two sides and a volume"],
    [{ ...stereo, left: [100, 110], right: [100, 110] }, "two sides rolled"],
    [{ ...mono, volume: undefined }, "no volume"],
    [{ ...mono, left: 60, right: 60 }, "the mono player at two sides"],
    [{ ...stereo, pitch: { field: "voice_pitch", else: 0 } }, "a pitch a record's field holds"],
    [{ ...stereo, half: true }, "at half scale"],
    [{ ...mono, half: true }, "the mono player at half scale"],
    [{ ...stereo, pitch: { from: [800, 1000], up: 100 } }, "a pitch rolled from its object's"],
    [{ ...stereo, left: undefined, right: undefined, volume: 110 }, "a volume and no sides"],
    [{ ...stereo, effect: "Scrab 8" }, "a row no sound's id"],
  ])
    assert.deepEqual(sanitizeSoundCards(one(call)), kept(ENTRY), why);
});

test("soundcards: the sanitizer keeps a call of a sequence's player whole, its sequence, the times it plays, a hold where it plays for good and its sides, and a class's call of a sequence with its times, or drops the entry", () => {
  const played = { call: "f@8", routine: "seq", effect: "seq/GUN", repeat: 1 };
  const looped = {
    call: "f@9",
    routine: "seqsides",
    effect: "seq/PATROL",
    repeat: 0,
    left: 55,
    right: 55,
    hold: 300,
  };
  const rolled = {
    call: "f@9",
    routine: "seqsides",
    effect: "seq/WHEEL",
    repeat: 1,
    left: [97, 127],
    right: [97, 127],
  };
  const ticked = { ...played, tick: 4 };
  const sung = { call: "f@10", routine: "voice", word: 1, effect: "seq/WHISTLE1", repeat: 1 };
  Object.assign(sung, { left: 127, right: 127 });
  const entry = (id, calls) => ({ ...ENTRY, id, label: id, calls });
  const whole = kept(
    entry("one", [played]),
    entry("two", [looped]),
    entry("three", [rolled]),
    entry("four", [ticked]),
    entry("five", [sung]),
  );
  assert.deepEqual(sanitizeSoundCards(whole), whole);
  for (const [why, call] of [
    ["no times", { ...played, repeat: undefined }],
    ["times past a byte", { ...played, repeat: 256 }],
    ["times under none", { ...played, repeat: -1 }],
    ["played for good with no hold", { ...looped, hold: undefined }],
    ["a hold of none", { ...looped, hold: 0 }],
    ["a hold of none, played once", { ...played, hold: 0 }],
    ["a hold past the most", { ...looped, hold: 1501 }],
    ["held, played once", { ...rolled, hold: 300 }],
    ["sides at the table's volume", { ...played, left: 55, right: 55 }],
    ["a volume at the table's", { ...played, volume: 40 }],
    ["no sides at two sides", { ...looped, left: undefined, right: undefined }],
    ["one side", { ...looped, right: undefined }],
    ["two rolls", { ...rolled, right: [96, 127] }],
    ["a row of the main table", { ...played, effect: "SligShoot" }],
    ["a sequence's lower name", { ...played, effect: "seq/gun" }],
    ["a turn of two", { ...played, effect: { turn: ["seq/SLIGBOM2", "seq/SLIGBOMB"] } }],
    ["a roll of sequences", { ...played, effect: { roll: ["seq/SLIGBOMB", "seq/SLIGBOM2"] } }],
    ["a tick of none", { ...ticked, tick: 0 }],
    ["a pitch", { ...played, pitch: 0 }],
    ["a word", { ...played, word: 1 }],
    ["no call", { ...played, call: undefined }],
    ["a class's sequence played no times", { ...sung, repeat: 0 }],
    ["a class's sequence with no times", { ...sung, repeat: undefined }],
    ["times of a row", { ...sung, effect: "voice/1" }],
    ["times of a main table's call", { ...CALL, repeat: 1 }],
  ])
    assert.equal(
      sanitizeSoundCards(kept(entry("one", [call]))).AO,
      undefined,
      `a call of ${why} drops its entry`,
    );
});

test("soundcards: the sanitizer keeps a call of the player of a note with no row whole, its note, the volume it is handed, the pitch it rolls to, a hold and its frame, or drops the entry, one keying a note's id through another routine and one calling its player beside another among them", () => {
  const hummed = { call: "f@8", routine: "note", effect: "note/hum", volume: 90, hold: 60 };
  const rolled = { call: "f@9", routine: "note", effect: "note/hum", volume: [60, 80] };
  Object.assign(rolled, { pitch: [-5, 5], tick: 4 });
  const bare = { call: "f@10", routine: "note", effect: "note/level-change", volume: 70 };
  const classed = { call: "f@11", routine: "voice", word: 1, volume: 127, pitch: 0 };
  const entry = (id, calls) => ({ ...ENTRY, id, label: id, calls });
  const whole = kept(
    entry("one", [hummed]),
    entry("two", [rolled]),
    entry("three", [bare, hummed]),
  );
  assert.deepEqual(sanitizeSoundCards(whole), whole);
  for (const [why, calls] of [
    ["no volume", [{ ...hummed, volume: undefined }]],
    ["a volume of words", [{ ...hummed, volume: "loud" }]],
    ["a pitch picked by a byte", [{ ...hummed, pitch: { of: [1, 2] } }]],
    ["a hold of none", [{ ...hummed, hold: 0 }]],
    ["a hold past the most", [{ ...hummed, hold: 1501 }]],
    ["a tick of none", [{ ...hummed, tick: 0 }]],
    ["sides", [{ ...hummed, left: 90, right: 90 }]],
    ["times", [{ ...hummed, repeat: 1 }]],
    ["a word", [{ ...hummed, word: 1 }]],
    ["no call", [{ ...hummed, call: undefined }]],
    ["a row of the main table", [{ ...hummed, effect: "SligShoot" }]],
    ["a sequence", [{ ...hummed, effect: "seq/GUN" }]],
    ["a note's name in capitals", [{ ...hummed, effect: "note/Hum" }]],
    ["a roll of notes", [{ ...hummed, effect: { roll: ["note/hum", "note/level-change"] } }]],
    ["a note's id keyed by the mono player", [{ ...CALL, effect: "note/hum" }]],
    ["a roll of a note and a row", [{ ...CALL, effect: { roll: ["Tick", "note/hum"] } }]],
    ["a note's id handed a class's routine", [{ ...classed, effect: "note/hum" }]],
    ["its player beside another's", [hummed, CALL]],
  ])
    assert.equal(
      sanitizeSoundCards(kept(entry("one", calls))).AO,
      undefined,
      `a call of ${why} drops its entry`,
    );
});

test("soundcards: the sanitizer keeps a pending entry's wait, the milestone that brings it or what the census or the emit is yet to read, with the calls it waits on by their rows alone, or drops the entry", () => {
  const waiting = {
    id: "waiting",
    label: "Waiting",
    group: "Ticking",
    pending: "computed",
    calls: [
      { call: "f@8", routine: "voice" },
      { call: "f@9", routine: "seq" },
      { call: "f@8", routine: "voice", word: 16 },
    ],
  };
  const waits = ["M6", "computed", "table", "made", "note"];
  const whole = kept(
    ENTRY,
    ...waits.map((pending, n) => ({ ...waiting, id: `wait-${"abcde"[n]}`, pending })),
  );
  assert.deepEqual(sanitizeSoundCards(whole), whole);
  for (const [bad, why] of [
    [{ ...waiting, pending: "later" }, "a wait by no word the catalogue knows"],
    [{ ...waiting, pending: "offtable" }, "a pitch read before the table, which the emit carries"],
    [{ ...waiting, pending: undefined }, "calls by their rows alone in an entry that plays"],
    [{ ...waiting, calls: [{ call: "f@8", routine: "voice", word: 300 }] }, "a word past a byte"],
    [
      { ...waiting, calls: [{ call: "f@8", routine: "voice", volume: 3 }] },
      "more than a row and a word",
    ],
    [{ ...waiting, calls: [{ call: "f@8" }] }, "no routine"],
    [{ ...waiting, calls: [{ call: "f@8", routine: "Voice" }] }, "a routine by no short name"],
  ])
    assert.deepEqual(sanitizeSoundCards(kept(bad, ENTRY)), kept(ENTRY), why);
});
