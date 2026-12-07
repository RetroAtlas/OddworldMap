import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SOUNDS } from "../../public/js/engine/brains.js";
import { FIELDS, fits, oneOf, wordsOf } from "./soundrows.js";

// how a sound stated in the terms of a game's call fits a row of the table of the game's own calls

const json = (f) => JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), "utf8"));
const GAMES = ["AO", "AE"];
const calls = Object.fromEntries(
  GAMES.map((g) => [g, json(`tools/data/sound_calls_${g.toLowerCase()}.json`)]),
);

// the rows of the hint fly's two calls, as the Oddysee table has them
const LOOPING = {
  owners: ["HintFly: under update"],
  routine: "plain",
  effect: "HintFly",
  volume: "roll(18, 24)",
  object: 0,
  dice: [["roll(0, 100)", "roll(18, 24)"]],
};
const BOUND = {
  owners: ["HintFly: under update"],
  routine: "pitched",
  effect: "HintFly",
  volume: "roll(24, 30)",
  pitch: [0, "computed"],
  object: 0,
  dice: [["roll(0, 100)", "roll(24, 30)"]],
};
const OWN = { HintFly: { volume: 50, pitch: [-127, 127] }, Tick: { volume: 35, pitch: [0, 0] } };

test("soundcalls: the hint fly's three sounds are its two calls in the table, by literal", () => {
  const rows = calls.AO.calls.filter((row) => row.owners.includes("HintFly: under update"));
  const bare = (row) =>
    Object.fromEntries(
      Object.entries(row).filter(([k]) => !["function", "at", "linked"].includes(k)),
    );
  assert.deepEqual(rows.map(bare), [LOOPING, BOUND]);
  assert.deepEqual(calls.AO.effects.HintFly, OWN.HintFly);
  const { looping, bound, dotted } = SOUNDS.hintfly;
  assert.deepEqual(
    [looping, bound, dotted].map((s) => rows.map((row) => fits(s, row, calls.AO.effects))),
    [
      [true, false],
      [false, true],
      [false, true],
    ],
  );
});

test("soundcalls: a statement fits a row by each thing it says", () => {
  const hum = { game: "AO", object: "HintFly", effect: "HintFly", before: [[0, 100]] };
  const looping = { ...hum, routine: "plain", volume: [18, 24], pitch: [-127, 127] };
  const bound = { ...hum, routine: "pitched", volume: [24, 30], pitch: undefined };
  assert.ok(fits(looping, LOOPING, OWN));
  assert.ok(fits(bound, BOUND, OWN));
  assert.ok(fits({ ...bound, pitch: 0 }, BOUND, OWN), "a number the row has among several");
  const not = (s, row, why) => assert.ok(!fits(s, row, OWN), why);
  not({ ...looping, object: "Bat" }, LOOPING, "another object");
  not({ ...looping, routine: "camera" }, LOOPING, "another routine");
  not({ ...bound, routine: "plain" }, BOUND, "the plain call where the row's is at a pitch");
  not({ ...looping, effect: "Tick" }, LOOPING, "another effect");
  not({ ...looping, volume: [18, 25] }, LOOPING, "a roll of other ends");
  not({ ...looping, volume: 18 }, LOOPING, "a number where the row has a roll");
  not(
    { ...looping, volume: undefined },
    LOOPING,
    "a volume left to the brain where the row has a roll",
  );
  not({ ...looping, pitch: [-127, 126] }, LOOPING, "other ends than the effect's own row has");
  not(
    { ...looping, pitch: undefined },
    LOOPING,
    "a pitch left to the brain where the call hands none",
  );
  not({ ...looping, before: [] }, LOOPING, "a roll not made");
  not({ ...looping, before: [[0, 99]] }, LOOPING, "a first roll of other ends");
  not(
    {
      ...looping,
      before: [
        [0, 100],
        [0, 3],
      ],
    },
    LOOPING,
    "a roll more",
  );
  not({ ...bound, pitch: 5 }, BOUND, "a number the row has not");
  not({ ...bound, pitch: [0, 9] }, BOUND, "a roll the row has not");
  not({ ...bound, volume: 24 }, BOUND, "a number where the row has a roll");
  not(bound, { ...BOUND, pitch: 0 }, "a pitch left to the brain where the row has a number");
  not(bound, { ...BOUND, pitch: "roll(0, 9)" }, "or a roll");
  const mono = { ...bound, routine: "mono" };
  not(mono, { ...BOUND, routine: "mono" }, "a routine the fit does not read");
  const tick = {
    game: "AO",
    object: "UXB",
    routine: "plain",
    effect: "Tick",
    volume: 35,
    pitch: 0,
  };
  const row = {
    owners: ["UXB: update", "Mine: slot 9"],
    routine: "plain",
    effect: ["Tick", "Tock"],
    volume: 35,
  };
  assert.ok(fits(tick, row, OWN));
  assert.ok(fits({ ...tick, object: "Mine" }, row, OWN));
  not({ ...tick, pitch: [0, 0] }, row, "ends where the row's own meet");
  not({ ...tick, volume: 36 }, row, "another number");
  not({ ...tick, before: [[0, 3]] }, row, "a roll where the row takes no dice");
  assert.ok(fits({ ...tick, before: [[0, 3]] }, { ...row, dice: [[], ["roll(0, 3)"]] }, OWN));
  assert.ok(fits(tick, { ...row, dice: [[], ["roll(0, 3)"]] }, OWN));
  not(tick, { ...row, dice: [["roll(0, 3)"]] }, "a roll the statement leaves out");
  not(tick, { ...row, dice: null }, "dice in more orders than the table keeps");
  assert.ok(fits(tick, { ...row, dice: null }, OWN, true), "unless asked of a call taking none");
  assert.ok(
    !fits({ ...tick, before: [[0, 3]] }, { ...row, dice: null }, OWN, true),
    "but one that takes some",
  );
  const sided = { ...row, routine: "camera", direction: "s16(call@8)" };
  assert.ok(fits({ ...tick, routine: "camera" }, sided, OWN), "a call by the camera");
  not(tick, sided, "the plain call where the row's is by the camera");
  not({ ...tick, routine: "camera", pitch: 5 }, sided, "which hands the player no pitch either");
});

test("soundcalls: a call by the camera from the sides a byte picks fits a row of those sides with the byte after its volume's roll, and none with sides of its own or with them left unsaid", () => {
  const row = calls.AE.calls.find((r) => `${r.function}@${r.at}` === "837953e82adf@748");
  const bounce = {
    object: "particle burst",
    game: "AE",
    routine: "camera",
    effect: "ParticleBurst",
    before: [[-64, 46]],
    direction: { of: [3, 0, 4], parted: [43, 85] },
    volume: [32, 52],
    pitch: [-1, 1],
    reads: { "w[arg0+0x100]": 91, "w[0x8007e3f8]": 52 },
  };
  const fit = (s) => fits(s, row, calls.AE.effects);
  assert.ok(fit(bounce));
  assert.ok(!fit({ ...bounce, direction: { of: [3, 4], parted: [43] } }), "sides of its own");
  assert.ok(!fit({ ...bounce, direction: undefined }), "its sides left unsaid");
  assert.ok(!fit({ ...bounce, direction: undefined, picked: true }), "its byte picking its effect");
});

test("soundcalls: a call at two sides fits a row by each side, a pitch picked by a byte by the row's words at every byte, and a number by what the row gives as its object is made", () => {
  const not = (s, row, why) => assert.ok(!fits(s, row, OWN), why);
  const lever = {
    owners: ["Switch: update"],
    routine: "sided",
    effect: "Tick",
    left: [25, 105],
    right: [25, 105],
  };
  const thrown = {
    object: "Switch",
    routine: "sided",
    effect: "Tick",
    left: 105,
    right: 25,
    pitch: 0,
  };
  assert.ok(fits(thrown, lever, OWN));
  not({ ...thrown, left: 90 }, lever, "a side the row has not");
  not({ ...thrown, right: 90 }, lever, "the other side");
  not({ ...thrown, pitch: 5 }, lever, "a pitch, where the call hands the player none");
  not(
    { ...thrown, routine: "plain", volume: 105 },
    lever,
    "the plain call where the row's is at two sides",
  );
  const line = {
    owners: ["Glukkon: update"],
    routine: "pitched",
    effect: "Tick",
    volume: "roll(110, 127)",
    pitch: ["(((byte & 3) << 7) + 200)", "computed"],
    dice: [["roll(110, 127)", "byte"]],
  };
  const says = { object: "Glukkon", routine: "pitched", effect: "Tick", volume: [110, 127] };
  assert.ok(fits({ ...says, pitch: { of: [200, 328, 456, 584] } }, line, OWN));
  const chosen = { ...line, dice: [["roll(110, 127)", "byte", "byte"]] };
  const line5 = { ...says, picked: true, pitch: { of: [200, 328, 456, 584] } };
  assert.ok(fits(line5, chosen, OWN), "its effect picked by a byte after the volume's roll");
  not({ ...line5, picked: undefined }, chosen, "the effect's byte left out");
  not(line5, line, "a byte the row does not take");
  const rolled = {
    ...line,
    pitch: "roll(-50, 50)",
    dice: [["roll(110, 127)", "byte", "roll(-50, 50)"]],
  };
  const line6 = { ...says, picked: true, pitch: [-50, 50] };
  assert.ok(fits(line6, rolled, OWN), "its byte before the pitch's roll");
  not(
    line6,
    { ...rolled, dice: [["roll(110, 127)", "roll(-50, 50)", "byte"]] },
    "its byte after the pitch's roll",
  );
  const wobble = {
    ...line,
    effect: "Tick",
    volume: 24,
    pitch: "roll(-2400, -2200)",
    dice: [["byte", "roll(-2400, -2200)"]],
  };
  const swung = {
    object: "Glukkon",
    routine: "pitched",
    effect: "Tick",
    volume: 24,
    pitch: [-2400, -2200],
  };
  assert.ok(
    fits({ ...swung, before: ["byte"] }, wobble, OWN),
    "a byte read inline before the call",
  );
  not(swung, wobble, "the byte before left out");
  not({ ...says, pitch: { of: [328, 200, 456, 584] } }, line, "the values in another order");
  not({ ...says, pitch: { of: [200, 328, 456] } }, line, "a value fewer");
  not(
    { ...says, pitch: { of: [200, 328, 456, 584] } },
    { ...line, pitch: "(((byte & 7) << 7) + 200)" },
    "words that part from the values past their fourth byte",
  );
  not(
    { ...says, pitch: { of: [200, 328] } },
    { ...line, pitch: "((byte & 1) << 7)" },
    "other words",
  );
  not({ ...says, pitch: { of: [200, 328, 456, 584] } }, { ...line, pitch: "computed" }, "no words");
  not(
    { ...says, pitch: { of: [200, 328, 456, 584] } },
    { ...line, dice: [["roll(110, 127)"]] },
    "no byte taken",
  );
  const cut = { ...line, pitch: "s16(((byte & 1) + -2))", dice: [["roll(110, 127)", "byte"]] };
  assert.ok(fits({ ...says, pitch: { of: [-2, -1] } }, cut, OWN), "a cut to a half");
  const smoke = {
    owners: ["Slig: under update"],
    routine: "pitched",
    effect: "Tick",
    volume: 25,
    pitch: ["((0x8980000 *. w[arg0+0xb4]) >> 16)"],
    constructed: { pitch: [1100, 2200] },
  };
  const puff = { object: "Slig", routine: "pitched", effect: "Tick", volume: 25, pitch: 2200 };
  assert.ok(fits(puff, smoke, OWN));
  not({ ...puff, pitch: 2201 }, smoke, "a number the row gives as made has not");
  not(
    puff,
    { ...smoke, constructed: { volume: [2200] } },
    "a number given as made of another argument",
  );
  assert.ok(
    fits(
      { ...puff, volume: 40 },
      { ...smoke, volume: "h[arg0+0x10]", constructed: { volume: 40, pitch: 2200 } },
      OWN,
    ),
  );
});

test("soundcalls: a number fits a row that works it out of a field its object sets before the call by the value the statement says the field then holds", () => {
  const count = "b[arg0+0xe8]";
  const ring = {
    owners: ["Bells: update"],
    routine: "pitched",
    effect: "Tick",
    volume: `(((((${count} << 1) + ${count}) << 4) - ((${count} << 1) + ${count})) + 45)`,
    pitch: `(128 - (${count} << 7))`,
    constructed: { volume: [45], pitch: [128] },
  };
  const struck = { object: "Bells", routine: "pitched", effect: "Tick", volume: 90, pitch: 0 };
  const not = (s, why) => assert.ok(!fits(s, ring, OWN), why);
  assert.ok(fits({ ...struck, reads: { [count]: 1 } }, ring, OWN), "its count at one");
  assert.ok(fits({ ...struck, volume: 45, pitch: 128, reads: { [count]: 0 } }, ring, OWN));
  assert.ok(fits({ ...struck, volume: 45, pitch: 128 }, ring, OWN), "the count as it is made");
  not(struck, "a strike its count as made works out not");
  not({ ...struck, reads: { [count]: 2 } }, "another count's volume");
  not({ ...struck, pitch: 128, reads: { [count]: 1 } }, "another count's pitch, as made");
  not({ ...struck, reads: { "b[arg0+0xe9]": 1 } }, "a field the row reads not");
});

test("soundcalls: a call for an object drawn at half scale fits a row only where the row is handed its object's scale, and a volume rolled fits a row that works it out of the roll by the roll's ends", () => {
  const row = (g, key) => calls[g].calls.find((r) => `${r.function}@${r.at}` === key);
  const hum = row("AE", "57d2fabb048a@276");
  const orb = { game: "AE", object: "SecurityOrb", routine: "pitched", effect: "SecurityOrb" };
  const humming = { ...orb, volume: 35, pitch: 720, half: true };
  assert.ok(fits(humming, hum, calls.AE.effects));
  assert.ok(
    !fits(humming, { ...hum, scale: 65536 }, calls.AE.effects),
    "a row handed a full scale",
  );
  const ao = row("AO", "25541747eaf0@276");
  const aoHum = { ...humming, game: "AO" };
  assert.ok(fits({ ...aoHum, half: undefined }, ao, calls.AO.effects));
  assert.ok(!fits(aoHum, ao, calls.AO.effects), "an Oddysee row handed no object");
  assert.ok(fits(aoHum, { ...ao, object: "arg0" }, calls.AO.effects));
  const leaves = row("AE", "146bf3d8b172@372");
  const leaf = { game: "AE", object: "LocalWell", routine: "pitched", effect: "Leaf" };
  const blown = { ...leaf, volume: [12, 17], pitch: [-900, -700] };
  assert.ok(fits(blown, leaves, calls.AE.effects), "the roll the row takes seven off");
  assert.ok(fits({ ...blown, volume: [19, 24] }, leaves, calls.AE.effects));
  assert.ok(!fits({ ...blown, volume: [13, 17] }, leaves, calls.AE.effects), "other ends");
  assert.ok(
    !fits(blown, { ...leaves, dice: [["roll(12, 17)", "roll(-900, -700)"]] }, calls.AE.effects),
    "dice that take a roll of the ends stated",
  );
});

test("soundcalls: a statement fits a row whose arguments the census reads together only by one way's values together", () => {
  const own = { ...OWN, Tock: { volume: 50, pitch: [0, 0] } };
  const not = (s, row, why) => assert.ok(!fits(s, row, own), why);
  const orb = {
    owners: ["SecurityOrb: update"],
    routine: "pitched",
    effect: "Tick",
    volume: [35, 55],
    pitch: [700, 720],
    joint: {
      of: ["volume", "pitch"],
      values: [
        [35, 720],
        [55, 700],
      ],
    },
  };
  const hum = { object: "SecurityOrb", routine: "pitched", effect: "Tick", volume: 55, pitch: 700 };
  assert.ok(fits(hum, orb, own));
  assert.ok(fits({ ...hum, volume: 35, pitch: 720 }, orb, own), "the other way's");
  not({ ...hum, volume: 35 }, orb, "a volume of one way with another's pitch");
  not({ ...hum, volume: [35, 55] }, orb, "a roll where the ways hand numbers");
  assert.ok(
    fits({ ...hum, volume: 35 }, { ...orb, joint: undefined }, own),
    "which a row read apart takes",
  );
  const ring = {
    owners: ["PullRingRope: update"],
    routine: "sided",
    effect: ["Tick", "Tock"],
    left: [15, 90],
    right: [15, 90],
    joint: {
      of: ["effect", "left", "right"],
      values: [
        ["Tick", 90, 15],
        ["Tock", 90, 90],
      ],
    },
  };
  const pulled = {
    object: "PullRingRope",
    routine: "sided",
    effect: "Tick",
    left: 90,
    right: 15,
    pitch: 0,
  };
  assert.ok(fits(pulled, ring, own));
  assert.ok(fits({ ...pulled, effect: "Tock", right: 90 }, ring, own));
  not({ ...pulled, effect: "Tock" }, ring, "an effect of one way with another's sides");
  not({ ...pulled, left: 15, right: 90 }, ring, "the sides turned");
  const turn = {
    owners: ["shrykull: update"],
    routine: "pitched",
    effect: ["Tick", "Tock"],
    volume: 127,
    pitch: [-512, 0],
    joint: {
      of: ["effect", "pitch"],
      values: [
        ["Tick", -512],
        ["Tock", -512],
        ["Tock", 0],
      ],
    },
    dice: [[], ["byte"]],
  };
  const picked = { object: "shrykull", routine: "pitched", effect: { of: ["Tick", "Tock"] } };
  const turned = { ...picked, volume: 127, pitch: -512 };
  assert.ok(fits(turned, turn, own), "each effect the dice pick among on a way at the pitch");
  not({ ...turned, pitch: 0 }, turn, "an effect the dice pick that no way hands at the pitch");
});

test("soundcalls: a call fits a row whose effect the dice pick by the rows the table holds between a roll's ends, by a byte or by a roll before it, and one a record's field names by a load", () => {
  const not = (s, row, why) => assert.ok(!fits(s, row, OWN), why);
  const flap = {
    owners: ["Bat: update"],
    routine: "plain",
    effect: "roll(41, 42)",
    volume: "roll(20, 26)",
    dice: [["roll(41, 42)", "roll(20, 26)"]],
  };
  const flies = {
    game: "AO",
    object: "Bat",
    routine: "plain",
    effect: { roll: ["Bat1", "Bat2"] },
    volume: [20, 26],
    pitch: [-127, 127],
  };
  assert.ok(fits(flies, flap, OWN), "its rows by their places in its game's table");
  not({ ...flies, game: "AE" }, flap, "the rows of another game's table");
  not({ ...flies, effect: { roll: ["Bat2", "Bat1"] } }, flap, "the rows out of their order");
  not(
    { ...flies, effect: { roll: ["Bat1", "Bat2"] } },
    { ...flap, effect: "roll(40, 42)" },
    "a row short",
  );
  not(
    flies,
    { ...flap, dice: [["roll(20, 26)", "roll(41, 42)"]] },
    "the effect's roll after the volume's",
  );
  not({ ...flies, pitch: 0 }, flap, "a pitch not the rows' own");
  assert.ok(
    fits(flies, { ...flap, dice: null }, OWN, true),
    "its rows and volume rolled among its own arguments, where the census cannot tell the dice",
  );
  const bite = {
    owners: ["Scrab: under update"],
    routine: "plain",
    effect: ["Eating1", "Eating2"],
    volume: 0,
    dice: [["byte"]],
  };
  const eats = {
    game: "AE",
    object: "Scrab",
    routine: "plain",
    effect: { of: ["Eating1", "Eating2"] },
    volume: 0,
    pitch: [-255, 127],
  };
  assert.ok(fits(eats, bite, OWN), "a byte naming one of the row's effects");
  assert.ok(fits({ ...eats, effect: { of: ["Eating2", "Eating1"] } }, bite, OWN), "in any order");
  not({ ...eats, effect: { of: ["Eating1", "Bat1"] } }, bite, "an effect the row has not");
  not(eats, { ...bite, effect: ["Eating1", "Eating2", "Bat1"] }, "fewer effects than the row's");
  not(eats, { ...bite, dice: [[]] }, "a byte the row does not take");
  const fed = { ...bite, dice: [["roll(0, 100)"]] };
  const parted = { ...eats, game: "AO", effect: { of: ["Eating1", "Eating2"], parted: 50 } };
  assert.ok(
    fits({ ...parted, before: [[0, 100]] }, fed, OWN),
    "parted by the roll before the call",
  );
  not(parted, fed, "the roll before left out");
  const roars = {
    owners: ["BackgroundAnimation: update"],
    routine: "plain",
    effect: "u8(h[arg0+0xf8])",
    volume: 0,
  };
  const fire = {
    game: "AO",
    object: "BackgroundAnimation",
    routine: "plain",
    effect: "LoudFire",
    volume: 0,
    pitch: [-1, 1],
  };
  assert.ok(
    fits({ ...fire, named: "sound_effect" }, roars, OWN),
    "an effect a record's field names",
  );
  not(fire, roars, "the field that names it left out");
  not(
    { ...fire, named: "sound_effect" },
    { ...roars, effect: "LoudFire" },
    "a row that names its effect by its word",
  );
});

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

test("soundcalls: a call of a player fits a row by the row it is handed, its sides or volume and the ends of the pitch it rolls between, each the row's own where handed so, by one way's values together", () => {
  const owners = ["MainMenuController: under update"];
  const horned = {
    owners,
    routine: "stereo",
    row: ["scrab/0", "scrab/8"],
    left: [55, 110],
    right: [55, 110],
    low: 32767,
    high: 32767,
    joint: {
      of: ["row", "left", "right"],
      values: [
        ["scrab/0", 55, 55],
        ["scrab/8", 110, 110],
      ],
    },
    dice: [[], ["roll(120, 450)"]],
  };
  const s = {
    game: "AE",
    object: "MainMenuController",
    routine: "stereo",
    effect: "scrab/8",
    left: 110,
    right: 110,
    pitch: -1791,
  };
  const is = (statement, row, why) => assert.ok(fits(statement, row, {}), why);
  const not = (statement, row, why) => assert.ok(!fits(statement, row, {}), why);
  is(s, horned, "a row at the sides its way hands and its own pitch");
  is({ ...s, effect: "scrab/0", left: 55, right: 55, pitch: 0 }, horned, "the other way's");
  not({ ...s, left: 55, right: 55 }, horned, "one way's row at another's sides");
  not({ ...s, pitch: 0 }, horned, "a pitch that is not the row's own");
  not({ ...s, effect: "scrab/5", left: 90, right: 90, pitch: 0 }, horned, "a row it is handed not");
  not({ ...s, routine: "mono" }, horned, "the other player");
  not({ ...s, object: "Scrab" }, horned, "another object");
  not({ ...s, before: [[0, 9]] }, horned, "dice its ways take not");
  const spider = {
    owners,
    routine: "stereo",
    row: ["paramite/0", "paramite/5"],
    left: 127,
    right: 127,
    low: [64, 32767],
    high: [64, 32767],
    joint: {
      of: ["row", "low", "high"],
      values: [
        ["paramite/0", 64, 64],
        ["paramite/0", 32767, 32767],
        ["paramite/5", 32767, 32767],
      ],
    },
  };
  const call = { ...s, effect: "paramite/0", left: 127, right: 127, pitch: 64 };
  is(call, spider, "a row at the pitch its way hands");
  is({ ...call, pitch: -520 }, spider, "and at its own");
  not({ ...call, effect: "paramite/5" }, spider, "a row at another way's pitch");
  const mono = { owners, routine: "mono", row: "scrab/4", volume: 0, low: 32767, high: 32767 };
  const plain = { ...s, routine: "mono", effect: "scrab/4", left: undefined, right: undefined };
  is(
    { ...plain, volume: 60, pitch: [-127, 127] },
    mono,
    "a volume of 0 its row's own, and both its pitch's ends",
  );
  not({ ...plain, volume: 0, pitch: [-127, 127] }, mono, "a volume of none");
  const apart = { ...horned, row: "scrab/8", left: 0, right: 90, joint: undefined, dice: [[]] };
  is({ ...s, left: 10, right: 90 }, apart, "a side of none held at 10, the other its own");
  not({ ...s, left: 10, right: 110 }, apart, "the other at the row's volume, which it reads not");
});

test("soundcalls: a call fits a row by the arithmetic it works out at what the statement's loads hold, the ends of a roll, quotients and remainders by numbers and the engine's 16.16 quotient and product among it, and a class's word a byte picks", () => {
  const health = "w[w[0x80082214]+0xf8]";
  const k = `(((0x10000 - ${health}) /. 9830) / 0x10000)`;
  const sting = {
    owners: ["bee swarm: update"],
    routine: "voice",
    word: [10, 18],
    volume: 0,
    pitch: `s16(roll(s16((${k} * 200)), s16(((${k} + 1) * 200))))`,
    object: "w[0x80082214]",
    dice: [["roll(0, 127)", `roll(s16((${k} * 200)), s16(((${k} + 1) * 200)))`]],
  };
  const cry = { game: "AO", object: "bee swarm", routine: "voice", word: 10, effect: "voice/10" };
  const stung = (pitch, held) => ({
    ...cry,
    before: [[0, 127]],
    given: { pitch },
    volume: 127,
    pitch,
    reads: { [health]: held },
  });
  const is = (s, row, why) => assert.ok(fits(s, row, OWN, true), why);
  const not = (s, row, why) => assert.ok(!fits(s, row, OWN, true), why);
  is(stung([200, 400], 0xd99a), sting, "the first sting's roll, its health a load through a load");
  is(stung([1200, 1400], 0x199c), sting, "the sixth's");
  not(stung([200, 400], 0xb334), sting, "another health's roll");
  is(stung([-400, -200], 0x10000 + 24575), sting, "a health past full, its quotient under none");
  const lifted = "roll(w[arg0+0x10], (w[arg0+0x10] + 100))";
  const rising = { ...sting, pitch: `s16(${lifted})`, dice: [["roll(0, 127)", lifted]] };
  const risen = (pitch, held) => ({ ...stung(pitch, 0), reads: { "w[arg0+0x10]": held } });
  is(risen([1000, 1100], 1000), rising, "a cut its roll stands within taken off");
  not(risen([32700, 32800], 32700), rising, "and one its roll passes kept");
  not({ ...stung([200, 400], 0xd99a), reads: undefined }, sting, "its health said not");
  const unrolled = { ...stung([200, 400], 0xd99a), before: undefined };
  is(unrolled, { ...sting, dice: null }, "dice it cannot tell, the roll its own");
  not(stung([200, 400], 0xd99a), { ...sting, dice: null }, "a roll before it none of its own");
  const age = "(w[0x8007e3f8] - w[arg0+0x40])";
  const whirl = {
    owners: ["whirl wind: update"],
    routine: "pitched",
    effect: "Tick",
    volume: `s16((127 - (${age} / 2)))`,
    pitch: `s16((${age} << 2))`,
  };
  const at = (frame) => ({ "w[0x8007e3f8]": frame, "w[arg0+0x40]": 0 });
  const whirled = { object: "whirl wind", routine: "pitched", effect: "Tick" };
  is({ ...whirled, volume: 115, pitch: 100, reads: at(25) }, whirl, "a quotient cut toward zero");
  is({ ...whirled, volume: 139, pitch: -100, reads: at(-25) }, whirl, "of a number under none");
  not({ ...whirled, volume: 114, pitch: 100, reads: at(25) }, whirl, "a quotient cut down");
  const mixed = {
    ...whirl,
    volume: "((((h[arg0+0x18] % 3) * 10) + (h[arg0+0x18] %u 3)) + ((h[arg0+0x18] /u 3) %u 2))",
    pitch: "s16(((((0 - w[arg0+0xc4]) *. 0xfa0000) >> 16) + -2000))",
  };
  const speed = (held) => ({ "h[arg0+0x18]": held, "w[arg0+0xc4]": 0x18000 });
  is(
    { ...whirled, volume: -9, pitch: -2375, reads: speed(-7) },
    mixed,
    "a remainder of the dividend's sign",
  );
  is(
    { ...whirled, volume: 22, pitch: -2375, reads: speed(8) },
    mixed,
    "an unsigned quotient and remainder",
  );
  const fall = { ...whirl, volume: "s16(((0x10000 /. h[arg0+0x18]) >> 16))", pitch: 0 };
  is({ ...whirled, volume: 2, pitch: 0, reads: { "h[arg0+0x18]": 0x8000 } }, fall);
  not({ ...whirled, volume: 0, pitch: 0, reads: { "h[arg0+0x18]": 0 } }, fall, "a divisor of none");
  const far = { ...whirl, volume: "(w[arg0+0x1c] /. 0x10000ff)", pitch: 0 };
  const wide = { ...whirled, pitch: 0, reads: { "w[arg0+0x1c]": 0x7fffffff } };
  is({ ...wide, volume: 8388481 }, far, "a divisor past 24 bits taken a byte at a time");
  not({ ...wide, volume: 8388480 }, far, "as a plain quotient");
  const burst = {
    owners: ["burst: update"],
    routine: "camera",
    effect: "Tick",
    volume: "s16(((((w[arg0+0xe8] - w[0x8008220c]) * 40) / 91) + (roll(-10, 10) + 25)))",
    dice: [["roll(-10, 10)"]],
  };
  const bounce = { object: "burst", routine: "camera", effect: "Tick", pitch: 0 };
  const left = (timer) => ({ "w[arg0+0xe8]": timer, "w[0x8008220c]": 0 });
  is(
    { ...bounce, volume: [95, 115], reads: left(182) },
    burst,
    "a roll worked into what its loads hold",
  );
  not({ ...bounce, volume: [95, 115], reads: left(91) }, burst, "another time left");
  const propeller = {
    owners: ["FlyingSlig: under update"],
    routine: "sligmove",
    word: "u8(((byte %u 3) + 9))",
    object: "arg0",
    dice: null,
  };
  const whirs = { game: "AE", object: "FlyingSlig", routine: "sligmove", effect: "sligmove/9" };
  is({ ...whirs, word: { of: [9, 10, 11] } }, propeller, "each word in turn as the byte comes");
  not({ ...whirs, word: { of: [10, 11, 9] } }, propeller, "the words out of the byte's order");
  not({ ...whirs, word: { of: [9, 10] } }, propeller, "two of them");
  not({ ...whirs, word: 9 }, propeller, "one word");
  const held = { ...propeller, word: "bu[arg0+0x17d]", dice: [["byte"]] };
  not({ ...whirs, word: { of: [9, 10, 11] } }, held, "a pick where the object holds its word");
  is(
    { ...whirs, word: { of: [9, 10, 11] } },
    { ...propeller, dice: [["byte"]] },
    "the byte it takes",
  );
  not(
    { ...whirs, word: { of: [9, 10, 11] } },
    { ...propeller, dice: [["roll(0, 3)"]] },
    "dice it takes otherwise",
  );
});

test("soundcalls: a call of a sequence's player fits a row by its sequence, the times it plays and its sides, one roll's ends its row works both out of among them, by one way's values together, a next screen's loop by its maker and the bomb's by either of the two its count takes in turn, and a row whose dice the census cannot tell where it rolls only its own", () => {
  const is = (statement, held, why) => assert.ok(fits(statement, held, {}), why);
  const not = (statement, held, why) => assert.ok(!fits(statement, held, {}), why);
  const scratch = { owners: ["Slog: update"], function: "f", at: 36, linked: ["EXE"] };
  Object.assign(scratch, { routine: "seq", sequence: "SSCRATCH", repeat: 1, restart: 1 });
  const s = { game: "AO", object: "Slog", routine: "seq", effect: "seq/SSCRATCH", repeat: 1 };
  is(s, scratch, "its sequence, played once");
  not({ ...s, effect: "seq/PANTING" }, scratch, "another sequence");
  not({ ...s, repeat: 0, hold: 300 }, scratch, "played for good");
  not({ ...s, object: "Paramite" }, scratch, "another object");
  not({ ...s, routine: "seqsides", left: 55, right: 55 }, scratch, "at two sides");
  is({ ...s, effect: "seq/WHISTLE2" }, { ...scratch, sequence: ["WHISTLE1", "WHISTLE2"] });
  not({ ...s, effect: "seq/OOPS" }, { ...scratch, sequence: ["WHISTLE1", "WHISTLE2"] });
  const chant = { owners: ["Mudokon: update"], function: "g", at: 8, linked: ["EXE"] };
  Object.assign(chant, { routine: "seqsides", sequence: "MUDOHM", repeat: 1, left: [30, 50] });
  Object.assign(chant, { right: [30, 50], dice: [[], ["byte", "byte"]] });
  chant.joint = {
    of: ["left", "right"],
    values: [
      [30, 30],
      [50, 50],
    ],
  };
  const sung = { game: "AO", object: "Mudokon", routine: "seqsides", effect: "seq/MUDOHM" };
  Object.assign(sung, { repeat: 1, left: 50, right: 50 });
  is(sung, chant, "its sides, one way's");
  not({ ...sung, left: 30 }, chant, "sides no one way hands together");
  not({ ...sung, left: 40, right: 40 }, chant, "sides the row hands not");
  not(
    { ...sung, left: 50, right: 50 },
    { ...chant, dice: [["byte", "byte"]] },
    "dice it takes not",
  );
  const wheel = { owners: ["WorkWheel: update"], function: "h", at: 216, linked: ["EXE"] };
  const worked = "s16((roll(-30, 0) + 127))";
  Object.assign(wheel, { routine: "seqsides", sequence: "WHEEL", repeat: 1, left: worked });
  Object.assign(wheel, { right: worked, dice: [["roll(-30, 0)"]] });
  const squeak = { game: "AE", object: "WorkWheel", routine: "seqsides", effect: "seq/WHEEL" };
  Object.assign(squeak, { repeat: 1, left: [97, 127], right: [97, 127] });
  is(squeak, wheel, "the ends of the roll its row works both sides out of");
  not({ ...squeak, left: [96, 127], right: [96, 127] }, wheel, "other ends");
  not({ ...squeak, left: 127, right: 127 }, wheel, "a number of the roll's");
  not({ ...squeak, right: 112 }, wheel, "a right side of none of them");
  const loops = { owners: ["Slig: under constructor"], function: "c6a4ff84034e", at: 476 };
  Object.assign(loops, { linked: ["EXE"], routine: "seqsides", sequence: ["ONCHAIN", "PATROL"] });
  Object.assign(loops, { repeat: 0, left: [15, 55, 65], right: [15, 55, 65] });
  loops.joint = { of: ["sequence", "left", "right"], values: [["ONCHAIN", 65, 65]] };
  loops.joint.values.push(["PATROL", 55, 55], ["PATROL", 15, 55]);
  const panted = { game: "AO", object: "Slog", routine: "seqsides", effect: "seq/ONCHAIN" };
  Object.assign(panted, { repeat: 0, left: 65, right: 65, hold: 300 });
  is(panted, loops, "a Slog, whose loop the next screens' sounds start");
  is({ ...panted, object: "Slig", effect: "seq/PATROL", left: 55, right: 55 }, loops);
  not({ ...panted, object: "Scrab" }, loops, "a type whose loop the routine starts not");
  not({ ...panted, effect: "seq/PATROL" }, loops, "a sequence at another's sides");
  not({ ...panted, game: "AE" }, loops, "a call of the other game's");
  const bomb = { owners: ["base bomb: constructor"], function: "a6b6e0903c26", at: 620 };
  Object.assign(bomb, { linked: ["EXE"], routine: "seq", sequence: "computed", repeat: 1 });
  const blast = { game: "AO", object: "base bomb", routine: "seq", repeat: 1 };
  blast.effect = "seq/SLIGBOMB";
  is(blast, bomb, "one of the two the bomb takes in turn");
  is({ ...blast, effect: "seq/SLIGBOM2" }, bomb, "the other");
  not({ ...blast, effect: "seq/PATROL" }, bomb, "a sequence its count never names");
  not({ ...blast, game: "AE" }, bomb, "a turn the other game takes elsewhere");
  const untold = (statement, held) => fits(statement, held, {}, true);
  not(blast, { ...bomb, dice: null }, "a row whose dice the census cannot tell");
  assert.ok(untold(blast, { ...bomb, dice: null }), "one it cannot tell, where none is rolled");
  assert.ok(!untold(squeak, { ...wheel, dice: null }), "a roll none of its row's own arguments is");
});

test("soundcalls: a call of the player of a note with no row fits a row by the volume it is handed, the ends of the pitch it rolls to, none where it rolls none, its maker and its dice, and a row whose dice the census cannot tell where it rolls only its own", () => {
  const is = (statement, held, why) => assert.ok(fits(statement, held, {}), why);
  const not = (statement, held, why) => assert.ok(!fits(statement, held, {}), why);
  const hum = { owners: [], function: "8dc5185cd509", at: 664, linked: ["EXE"], routine: "note" };
  Object.assign(hum, { bank: 0, program: 0, note: 36, volume: 90, low: 0, high: 0 });
  const s = { game: "AO", object: "AbeStart", routine: "note", effect: "note/hum", volume: 90 };
  is(s, hum, "its volume, rolling none, by the type its function is given to");
  is({ ...s, hold: 60 }, hum, "held");
  not({ ...s, volume: 70 }, hum, "another volume");
  not({ ...s, object: "Slig" }, hum, "another maker");
  not({ ...s, game: "AE" }, hum, "a call of the other game's");
  not({ ...s, routine: "plain" }, hum, "a call of the mono player");
  const mono = { ...hum, routine: "mono", row: "Hum" };
  not(s, mono, "a row of the mono player at its volume and ends");
  not({ ...s, pitch: [-5, 5] }, hum, "a pitch the row rolls not");
  not({ ...s, pitch: 5 }, hum, "a pitch the row hands not");
  not({ ...s, half: true }, hum, "an object at half scale, which the player is not handed");
  const owned = { ...hum, owners: ["AbeStart: update"], function: "f", at: 8 };
  const rolls = { ...owned, volume: "roll(60, 80)", low: -5, high: 5 };
  rolls.dice = [["roll(60, 80)", "roll(-5, 5)"]];
  const both = { ...s, volume: [60, 80], pitch: [-5, 5] };
  is(both, rolls, "a volume rolled and the pitch it rolls to, in their order");
  not(both, { ...rolls, dice: [["roll(-5, 5)", "roll(60, 80)"]] }, "dice in another order");
  not({ ...both, pitch: [-4, 5] }, rolls, "another low end");
  not({ ...both, pitch: [-5, 4] }, rolls, "another high end");
  not({ ...both, pitch: [5, -5] }, rolls, "its ends turned");
  const fixed = { ...owned, low: 7, high: 7 };
  is({ ...s, pitch: 7 }, fixed, "a pitch at both ends, which rolls nothing");
  is({ ...s, pitch: [7, 7] }, fixed, "the same, as its two ends");
  const untold = (statement, held) => fits(statement, held, {}, true);
  const unknown = { ...rolls, dice: null };
  not(both, unknown, "a row whose dice the census cannot tell");
  assert.ok(untold(both, unknown), "one it cannot tell, rolling only its own");
  assert.ok(!untold({ ...both, pitch: [-4, 5] }, unknown), "another low end, the dice untold");
  assert.ok(!untold({ ...both, pitch: [-5, 4] }, unknown), "another high end, the dice untold");
});
