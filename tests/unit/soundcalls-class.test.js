import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIELDS, fits, oneOf, wordsOf } from "./soundrows.js";

// how a call of a class's routine, stated in the terms of a game's call, fits a row of the table of the
// game's own calls

const json = (f) => JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), "utf8"));
const GAMES = ["AO", "AE"];
const calls = Object.fromEntries(
  GAMES.map((g) => [g, json(`tools/data/sound_calls_${g.toLowerCase()}.json`)]),
);

test("soundcalls: a call of a class's routine fits a row by its word, all else it is handed and the dice its caller takes before it, a word or a pitch the object holds read off it", () => {
  const row = {
    owners: ["Mudokon: update"],
    routine: "voice",
    word: [3, 8],
    volume: 0,
    pitch: 0,
    object: "arg0",
    dice: null,
  };
  const s = {
    game: "AO",
    object: "Mudokon",
    routine: "voice",
    word: 3,
    effect: "voice/3",
    volume: 127,
    pitch: 0,
  };
  const is = (statement, held, why) => assert.ok(fits(statement, held, {}, true), why);
  const not = (statement, held, why) => assert.ok(!fits(statement, held, {}, true), why);
  is(s, row, "a word the row lists");
  is({ ...s, word: 8, effect: "voice/8" }, row, "another it lists");
  not({ ...s, word: 4 }, row, "a word it lists not");
  not({ ...s, routine: "move" }, row, "another class's routine");
  not({ ...s, object: "Slig" }, row, "another object");
  not({ ...s, word: undefined, routine: "plain", effect: "Hum" }, row, "a main table's call");
  not({ ...s, given: { volume: 80 } }, row, "a volume handed that the row hands not");
  is({ ...s, given: { volume: 80 } }, { ...row, volume: [0, 80] }, "one it hands");
  not({ ...s, given: { pitch: 300 } }, row, "a pitch handed that the row hands not");
  const moves = { ...row, routine: "sligmove", word: 6, volume: undefined, pitch: undefined };
  delete moves.volume;
  delete moves.pitch;
  is({ ...s, routine: "sligmove", word: 6 }, moves, "a routine handed neither");
  not(
    { ...s, routine: "sligmove", word: 6, given: { volume: 10 } },
    moves,
    "a volume it takes not",
  );
  const own = { ...row, word: "bu[arg0+0x128]" };
  is({ ...s, word: 5 }, own, "a word the object holds");
  not({ ...s, word: [3, 4] }, own, "a roll of words where the object holds one");
  not({ ...s, word: [3, 4] }, { ...own, dice: [["roll(3, 4)"]] }, "though its caller rolls so");
  not({ ...s, word: 5 }, { ...row, word: "w[0x8007e3f8]" }, "a word the object holds not");
  const rolled = { ...row, word: "roll(13, 14)", dice: [["roll(13, 14)"]] };
  is({ ...s, word: [13, 14] }, rolled, "a roll of words its caller takes");
  not({ ...s, word: 13 }, rolled, "one word where its caller rolls them");
  const answer = { ...row, pitch: "h[arg0+0x11c]" };
  const field = { ...s, pitch: { field: "voice_pitch", else: 222 } };
  is(field, answer, "a pitch a record's field holds, where its object keeps the field");
  not({ ...field, game: "AE" }, answer, "where the other game's keeps it not");
  not({ ...field, pitch: { field: "pitch", else: 0 } }, answer, "another field");
  not(field, row, "a field where the row hands a number");
  const speech = { ...row, routine: "sligspeak", word: 10, pitch: "h[arg0+0x108]" };
  const voices = { of: [-90, -45, 0, 45, 90] };
  const made = { ...s, routine: "sligspeak", word: 10, effect: "sligspeak/10", pitch: voices };
  is(made, speech, "a pitch picked as its object is made, which the object holds");
  not({ ...made, pitch: { of: [-90, -45, 0, 45, 91] } }, speech, "voices its maker picks not");
  not({ ...made, pitch: { of: [90, 45, 0, -45, -90] } }, speech, "or in another order");
  not({ ...made, game: "AE" }, speech, "where the other game's object holds no pick");
  not(made, { ...speech, pitch: 0 }, "picked where the row hands a number");
  const bytewise = { ...speech, pitch: "((byte + -128) << 1)", dice: [["byte"]] };
  not(made, bytewise, "picked as made where its caller picks by a byte");
  not(made, { ...speech, pitch: "w[0x8007e3f8]", dice: [[]] }, "or reads it off no object");
  const torment = {
    ...row,
    word: [9, 16],
    volume: 127,
    pitch: "s16(roll(h[arg0+0x240], s16((h[arg0+0x240] + 100))))",
    dice: [["roll(0, 3)", "roll(h[arg0+0x240], s16((h[arg0+0x240] + 100)))"]],
  };
  const risen = { from: [800, 1000], up: 100 };
  const zapped = {
    ...s,
    game: "AE",
    word: 9,
    before: [[0, 3]],
    given: { volume: 127, pitch: risen },
  };
  is(
    { ...zapped, pitch: risen },
    torment,
    "a pitch rolled from one its object is made with, rolled first",
  );
  not(
    { ...zapped, pitch: { from: [800, 999], up: 100 } },
    torment,
    "a made roll its maker rolls not",
  );
  for (const other of [
    { from: [800, 999], up: 100 },
    { from: [800, 1000], up: 99 },
  ])
    not(
      { ...zapped, given: { volume: 127, pitch: other }, pitch: other },
      torment,
      "nor handed so",
    );
  not(
    { ...zapped, game: "AO", pitch: risen },
    torment,
    "where the other game's object is made so not",
  );
  not({ ...zapped, before: [], pitch: risen }, torment, "the roll before it left out");
  const doubled = Array.from({ length: 256 }, (_, b) => (b - 128) * 2);
  const picked = { ...row, pitch: "((byte + -128) << 1)", dice: [["roll(0, 127)", "byte"]] };
  const pick = { ...s, before: [[0, 127]], pitch: { of: doubled } };
  is(pick, picked, "a pitch its caller picks by a byte, in its order among the dice");
  not({ ...pick, before: [] }, picked, "the roll before it left out");
  not({ ...pick, pitch: { of: doubled.slice(1) } }, picked, "values the byte names not");
  const gasps = {
    ...row,
    routine: "move",
    word: 6,
    volume: [50, 80, 100],
    pitch: [-200, 0],
    joint: {
      of: ["volume", "pitch"],
      values: [
        [50, -200],
        [80, 0],
        [100, -200],
      ],
    },
  };
  const gasp = { ...s, routine: "move", word: 6, effect: "move/2" };
  is({ ...gasp, given: { volume: 50, pitch: -200 } }, gasps, "what the row hands together");
  not({ ...gasp, given: { volume: 50 } }, gasps, "one way's volume with another's pitch");
  const scrab = {
    ...row,
    routine: "scrab",
    word: 6,
    volume: "roll(40, 50)",
    pitch: 32767,
    dice: [["roll(40, 50)"]],
  };
  const stamp = { ...s, routine: "scrab", word: 6, effect: "scrab/6" };
  is({ ...stamp, given: { volume: [40, 50], pitch: 32767 } }, scrab, "a roll its caller hands");
  not({ ...stamp, given: { volume: 40, pitch: 32767 } }, scrab, "a number where it rolls");
  is(
    { ...stamp, given: { volume: [40, 50], pitch: 32767 } },
    { ...scrab, dice: null },
    "a roll the row makes among its arguments, where the census cannot tell the caller's dice",
  );
  not(
    { ...stamp, before: [[0, 100]], given: { volume: [40, 50], pitch: 32767 } },
    { ...scrab, dice: null },
    "a roll before the call, where it cannot tell them",
  );
  not(
    { ...stamp, before: [[40, 50]], given: { volume: [40, 50], pitch: 32767 } },
    { ...scrab, dice: null },
    "a roll before the call of ends the row rolls once",
  );
  const framed = { ...row, routine: "sligspeak", word: "((w[0x8007e3f8] & 1) + 13)" };
  const cries = { ...s, routine: "sligspeak", effect: "sligspeak/14" };
  is({ ...cries, word: 14, reads: { "w[0x8007e3f8]": 1 } }, framed, "a word its loads work out to");
  not({ ...cries, word: 13, reads: { "w[0x8007e3f8]": 1 } }, framed, "one they work out to not");
  not({ ...cries, word: 14 }, framed, "nothing said of its loads");
  const voiced = { ...row, routine: "sligspeak", word: 3, pitch: "h[arg0+0x160]" };
  const laugh = { ...s, routine: "sligspeak", word: 3, effect: "sligspeak/3" };
  is(
    { ...laugh, reads: { "h[arg0+0x160]": 0 } },
    voiced,
    "a pitch the object holds, as it holds it",
  );
  not({ ...laugh, reads: { "h[arg0+0x160]": 45 } }, voiced, "a pitch it holds not");
  not({ ...s, word: 5, reads: { "bu[arg0+0x128]": 4 } }, own, "a word the object holds not");
  const shifted = {
    ...row,
    routine: "sligspeak",
    word: 3,
    pitch: "((h[arg0+0x10] + h[arg0+0x12]) >> 1)",
  };
  const halved = { ...laugh, given: { pitch: -45 } };
  is({ ...halved, reads: { "h[arg0+0x10]": -90, "h[arg0+0x12]": 0 } }, shifted, "its sign kept");
  not({ ...halved, reads: { "h[arg0+0x10]": -90 } }, shifted, "a load it reads unsaid");
  is(
    { ...s, word: [13, 14] },
    { ...rolled, dice: null },
    "a roll of words the row makes, where it cannot tell them",
  );
  for (const g of GAMES)
    assert.ok(
      calls[g].calls.some(
        (r) =>
          r.routine === "voice" &&
          r.owners.includes("Mudokon: under update") &&
          oneOf(r.pitch).includes(FIELDS[g].voice_pitch),
      ),
      `${g}: a Mudokon answers at its voice pitch, read where the census reads it`,
    );
});

test("soundcalls: a call of a class's routine fits a row some of whose words its object holds or reads through a pointer it keeps only at a word the row stands for", () => {
  const row = {
    owners: ["Mudokon: under update"],
    routine: "voice",
    word: [3, 7, "u8(h[arg0+0x160])", "u8(h[overlay + computed])"],
    volume: 0,
    pitch: 0,
    object: "arg0",
    function: "c41b2b4505d4",
    at: 596,
  };
  const said = (word) => ({
    game: "AE",
    object: "Mudokon",
    routine: "voice",
    word,
    volume: 127,
    pitch: 0,
  });
  assert.ok(fits(said(3), row, {}, true), "a word the row lists");
  assert.ok(fits(said(18), row, {}, true), "one its object's code stores in the field it reads");
  assert.ok(fits(said(19), row, {}, true), "one of the table its pointer points into");
  assert.ok(!fits(said(9), row, {}, true), "one of none of those");
  assert.ok(
    !fits(said(19), { ...row, word: row.word.slice(0, 3) }, {}, true),
    "the table's where none is read",
  );
  const alone = { ...row, word: [3, "u8(h[overlay + computed])"] };
  assert.ok(fits(said(19), alone, {}, true), "one of the table where the row reads it alone");
  assert.ok(!fits(said(9), alone, {}, true), "not one of none of those where it does");
  assert.deepEqual(
    wordsOf("AE", "c41b2b4505d4@596", row.word).sort((a, b) => a - b),
    [3, 5, 7, 10, 12, 13, 18, 19, 20, 21, 22, 23, 24, 28, 255],
    "the words it lists, the field's and the table's, none's -1 cut to a byte as the load is",
  );
});

test("soundcalls: a call of a class's routine fits a row that rolls a pitch, steps it and takes from it what a field of its object holds, by the roll, the step and the field, its roll after the volume's, or that takes the field from none", () => {
  const row = {
    owners: ["Mudokon: under update"],
    routine: "voice",
    word: 24,
    volume: "roll(55, 90)",
    pitch: "s16(((roll(-5, 0) * 100) - hu[arg0+0x13c]))",
    object: "arg0",
    dice: [["roll(55, 90)", "roll(-5, 0)"]],
  };
  const sick = { roll: [-5, 0], times: 100, less: "voice_pitch", else: 0 };
  const s = {
    game: "AE",
    object: "Mudokon",
    routine: "voice",
    word: 24,
    given: { volume: [55, 90] },
    effect: "voice/24",
    volume: [55, 90],
    pitch: sick,
  };
  const is = (statement, held, why) => assert.ok(fits(statement, held, {}), why);
  const not = (statement, held, why) => assert.ok(!fits(statement, held, {}), why);
  is(s, row, "the pitch the row works out of a roll and the field");
  not({ ...s, game: "AO" }, row, "where the other game's object keeps the field elsewhere");
  for (const [pitch, why] of [
    [{ ...sick, roll: [-4, 0] }, "another roll"],
    [{ ...sick, times: 10 }, "another step"],
    [{ ...sick, less: "pitch" }, "another field"],
    [{ field: "voice_pitch", else: 0 }, "the field alone"],
  ])
    not({ ...s, pitch }, row, why);
  not({ ...s, given: undefined }, row, "the volume it is handed unsaid");
  not(s, { ...row, dice: [["roll(-5, 0)", "roll(55, 90)"]] }, "its roll ahead of the volume's");
  const sigh = {
    ...row,
    word: [3, 28],
    volume: [0, "roll(60, 110)"],
    pitch: ["h[arg0+0x13c]", row.pitch],
    dice: [[], ["roll(55, 90)", "roll(-5, 0)", "roll(60, 110)", "roll(-5, 0)"]],
  };
  const after = { ...s, word: 28, given: { volume: [60, 110] }, volume: [60, 110] };
  const before = [
    [55, 90],
    [-5, 0],
  ];
  is({ ...after, effect: "voice/28", before }, sigh, "a call after it, its rolls taken first");
  not({ ...after, effect: "voice/28" }, sigh, "the rolls before it left out");
  assert.ok(
    calls.AE.calls.some(
      (r) => r.function === "c41b2b4505d4" && r.at === 456 && r.pitch === row.pitch,
    ),
    "an Exoddus Mudokon's retch as it answers sick, read where the census reads it",
  );
  const negated = { ...sigh, pitch: [...sigh.pitch, "s16((0 - hu[arg0+0x13c]))"] };
  const sighs = { ...after, effect: "voice/28", given: undefined, volume: 90 };
  const less = { less: "voice_pitch", else: 0 };
  is({ ...sighs, pitch: less }, negated, "a pitch of no roll, the field's negative");
  not({ ...sighs, pitch: less }, sigh, "where the row voices none");
  not({ ...sighs, pitch: { ...sick, roll: [0, 0] } }, negated, "a roll of none stated");
});
