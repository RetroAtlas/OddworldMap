import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { BRAINS, SOUNDS } from "../../public/js/engine/brains.js";
import { ASKS, resolveSounds } from "../../public/js/engine/motion.js";
import { armFieldData } from "../../public/js/model/fields.js";
import { setMessages } from "../../public/js/model/messages.js";
import { soundId } from "../../public/js/model/soundid.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { FIELDS, NEXT, ROUTINES, TURNS, fits, makes as madeBy, oneOf } from "./soundrows.js";

// every sound a brain or a cycle states, held to the table of the game's own calls for one

const root = new URL("../../", import.meta.url);
const json = (f) => JSON.parse(readFileSync(new URL(f, root), "utf8"));
const GAMES = ["AO", "AE"];
const data = {},
  sheets = {},
  calls = {};
for (const g of GAMES) {
  const lg = g.toLowerCase();
  armFieldData(g, json(`public/field_types_${lg}.json`), json(`public/enum_labels_${lg}.json`));
  data[g] = json(`public/map_data_${lg}.json`);
  sheets[g] = json(`public/sprites_${lg}.json`);
  calls[g] = json(`tools/data/sound_calls_${lg}.json`);
}
setMessages({ AO: json("public/messages_ao.json"), AE: json("public/messages_ae.json") });

const stated = (g) =>
  Object.entries(SOUNDS).flatMap(([by, held]) =>
    Object.entries(held)
      .filter(([, s]) => s.game === g)
      .map(([name, s]) => ({ by, name, ...s })),
  );

test("soundcalls: a statement names a game's record, a routine and an effect by its id, and gives numbers and rolls' ends", () => {
  const ends = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isInteger);
  const given = (v) => v === undefined || Number.isInteger(v) || ends(v);
  assert.ok(GAMES.some((g) => stated(g).length));
  for (const kind of Object.keys(ASKS))
    assert.ok(kind in SOUNDS, `${kind} asks and states nothing`);
  for (const [by, held] of Object.entries(SOUNDS)) {
    assert.ok(by in BRAINS !== by in ASKS, `${by} is a brain or a cycle that asks`);
    for (const [name, s] of Object.entries(held)) {
      const where = `${by} ${name}`;
      const { game, object, routine, effect, before = [], volume, pitch, ...rest } = s;
      assert.deepEqual(rest, {}, where);
      assert.ok(GAMES.includes(game) && ROUTINES.includes(routine), where);
      assert.ok(
        data[game].levels.some((l) => l.paths.some((p) => p.tlvs.some((t) => t.name === object))),
        where,
      );
      assert.ok(effect in calls[game].effects && soundId(effect)?.kind === "row", where);
      assert.ok(before.every(ends) && volume !== undefined && given(volume) && given(pitch), where);
      // a record with no brain has no dice, and no brain to give a pitch
      if (by in ASKS) assert.ok(!before.length && [volume, pitch].every(Number.isInteger), where);
    }
  }
});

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

// the records the console never makes, their path's factories building none
const UNBUILT = {
  "AO HintFly D1 P1": 1,
  "AO HintFly D1 P2": 1,
  "AO HintFly D1 P3": 1,
  "AO HintFly D1 P4": 2,
  "AO HintFly D1 P7": 1,
  "AO HintFly D1 P8": 2,
  "AO HintFly F1 P1": 1,
  "AO HintFly F1 P2": 1,
  "AO HintFly F1 P5": 1,
  "AO HintFly L1 P2": 2,
};
// the records that sound, by game and type
const SOUNDING = {
  AO: { HintFly: 28, UXB: 16, Mine: 152, MotionDetector: 12, LCDScreen: 25 },
  AE: { UXB: 62, Mine: 233, MotionDetector: 18, LCD: 60 },
};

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

test("soundcalls: the next screens' loops are one call of each game's that the Slig owns, started for types its map places, and its bomb's turn one the census leaves computed, one of the two a sequence the census names", () => {
  for (const g of GAMES) {
    const rows = new Map(calls[g].calls.map((row) => [`${row.function}@${row.at}`, row]));
    for (const [call, makers] of Object.entries(NEXT[g])) {
      const row = rows.get(call);
      assert.deepEqual(
        [...new Set(row.owners.map((owner) => owner.split(": ")[0]))],
        ["Slig", "SligBoundLeft", "SligBoundRight"],
        call,
      );
      assert.ok(["PATROL", "SLEEPING", "PARAPANT"].every((name) => row.sequence.includes(name)));
      assert.ok(makers.includes("Slig") && !makers.includes("SligBoundLeft"), call);
      for (const maker of makers)
        assert.ok(
          data[g].levels.some((lvl) =>
            lvl.paths.some((path) => path.tlvs.some((t) => t.name === maker)),
          ),
          `${g} ${maker}`,
        );
    }
    for (const [call, names] of Object.entries(TURNS[g])) {
      const row = rows.get(call);
      assert.deepEqual(
        [row.routine, row.sequence, row.owners],
        ["seq", "computed", ["base bomb: constructor"]],
      );
      assert.ok(
        names.length === 2 && names.some((name) => name in calls[g].sequences),
        `${g} ${names}`,
      );
    }
  }
});

test("soundcalls: every sound a shipped record states is a call of its object's, in code its path loads", () => {
  const unbuilt = {};
  for (const g of GAMES) {
    const { paths, builds, effects, calls: rows } = calls[g];
    const sounding = {};
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs) {
          const by = new Set(
            spriteDraws(data[g], lvl, path, t, sheets[g])
              .filter((r) => r.cycle)
              .map((r) => (r.cycle.kind === "brain" ? r.cycle.brain : r.cycle.kind)),
          );
          const sounds = stated(g).filter((s) => by.has(s.by));
          if (!sounds.length) continue;
          const where = `${g} ${t.name} ${lvl.short} P${path.id}`;
          sounding[t.name] = (sounding[t.name] ?? 0) + 1;
          const place = paths[lvl.short]?.[path.id];
          assert.ok(place, `${where}: no record of the path in the table`);
          if (!builds[place.factories].includes(t.name)) {
            unbuilt[where] = (unbuilt[where] ?? 0) + 1;
            continue;
          }
          for (const s of sounds) {
            assert.equal(
              s.object,
              t.name,
              `${where}: ${s.by} ${s.name} is stated of another object`,
            );
            // what a cycle asks for is its object's update's own to call
            const held = rows.filter(
              (row) =>
                fits(s, row, effects) &&
                (s.by in BRAINS || row.owners.includes(`${s.object}: update`)) &&
                (row.linked.includes("EXE") || row.linked.includes(place.classes)),
            );
            assert.ok(held.length, `${where}: no call for ${s.by} ${s.name} in ${place.classes}`);
          }
        }
    assert.deepEqual(sounding, SOUNDING[g], g);
  }
  assert.deepEqual(unbuilt, UNBUILT);
});

test("soundcalls: every statement is some shipped record's", () => {
  for (const g of GAMES) {
    const run = new Set();
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs)
          for (const r of spriteDraws(data[g], lvl, path, t, sheets[g]))
            if (r.cycle)
              run.add(`${r.cycle.kind === "brain" ? r.cycle.brain : r.cycle.kind} ${t.name}`);
    for (const s of stated(g)) assert.ok(run.has(`${s.by} ${s.object}`), `${g} ${s.by} ${s.name}`);
  }
});

// a call handed its object's scale, or in Oddysee its object, asks its player for two thirds of a
// volume where the object stands at half scale, which no asking carries
const scaled = (row) =>
  oneOf(row.scale ?? 65536).some((v) => v !== 65536) || oneOf(row.object ?? 0).some((v) => v !== 0);

test("soundcalls: a call that is handed its object's scale is stated by no shipped record at half scale", () => {
  const asked = {};
  for (const g of GAMES) {
    const { effects, calls: rows } = calls[g];
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs)
          for (const r of spriteDraws(data[g], lvl, path, t, sheets[g])) {
            if (!r.cycle) continue;
            const by = r.cycle.kind === "brain" ? r.cycle.brain : r.cycle.kind;
            const handed = stated(g).some(
              (s) =>
                s.by === by &&
                s.object === t.name &&
                rows.some((row) => scaled(row) && fits(s, row, effects)),
            );
            if (!handed) continue;
            asked[`${g} ${t.name}`] = (asked[`${g} ${t.name}`] ?? 0) + 1;
            assert.equal(r.scale, 1, `${g} ${t.name} ${lvl.short} P${path.id} at half scale`);
          }
  }
  assert.deepEqual(asked, { "AE MotionDetector": 18 });
});

// the updates a shipped record is asked of here
const SPAN = 240;

test("soundcalls: a shipped record with no brain asks by statements of its own kind and game, and each is asked by", () => {
  const asked = new Set();
  for (const g of GAMES)
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs)
          for (const r of spriteDraws(data[g], lvl, path, t, sheets[g])) {
            const asks = ASKS[r.cycle?.kind];
            for (let T = 1; asks && T <= SPAN; T++) {
              const s = asks(r, sheets[g], T);
              if (!s) continue;
              const where = `${g} ${t.name} ${lvl.short} P${path.id} at ${T}`;
              assert.ok(Object.values(SOUNDS[r.cycle.kind]).includes(s), `${where}: no statement`);
              assert.equal(s.game, g, `${where}: another game's statement`);
              asked.add(s);
            }
          }
  for (const kind of Object.keys(ASKS))
    for (const [name, s] of Object.entries(SOUNDS[kind]))
      assert.ok(asked.has(s), `no shipped record asks by ${kind} ${name} in ${SPAN} updates`);
});

// whether a value is a number held or between a roll's two ends
const gives = (held, v) => {
  const [low, high = low] = [held].flat();
  return typeof v === "number" && v >= Math.min(low, high) && v <= Math.max(low, high);
};
// whether an asking is one a statement makes, a pitch it leaves out being the brain's to give
const makes = (s, shot) =>
  s.effect === shot.effect &&
  gives(s.volume, shot.volume) &&
  (s.pitch === undefined ||
    ([s.pitch].flat().some(Boolean) ? gives(s.pitch, shot.pitch) : shot.pitch === null));

test("soundcalls: every sound a shipped record asks for is one its own statements make", () => {
  for (const g of GAMES)
    for (const lvl of data[g].levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs)
          for (const r of spriteDraws(data[g], lvl, path, t, sheets[g])) {
            if (!r.cycle) continue;
            const by = r.cycle.kind === "brain" ? r.cycle.brain : r.cycle.kind;
            const own = Object.values(SOUNDS[by] ?? {}).filter((s) => s.game === g);
            for (let T = 1; T <= SPAN; T++)
              for (const shot of resolveSounds(r, sheets[g], T)?.shots ?? [])
                assert.ok(
                  shot.tick !== T || own.some((s) => makes(s, shot)),
                  `${g} ${t.name} ${lvl.short} P${path.id} at ${T}: ${by} asks ${JSON.stringify(shot)}`,
                );
          }
});

// what a module takes from the brain kit, by name, and `*` for all of it
const TAKEN =
  /\b(?:import|export)\s*(\{[^}]*\}|\*(?:\s*as\s+\w+)?)\s*from\s*["'][^"']*patrolkit\.js["']/g;
const takes = (src) =>
  [...src.matchAll(TAKEN)].flatMap((m) =>
    m[1].startsWith("*")
      ? ["*"]
      : [...m[1].matchAll(/\b(\w+)\b(?:\s+as\s+\w+)?\s*(?:,|\})/g)].map((n) => n[1]),
  );

test("soundcalls: the sweep of what a module takes from the kit reads each form", () => {
  const src = [
    'import { BRAINS, play, sound as said } from "./patrolkit.js";',
    "import {",
    "  STARTS,",
    "  randomRange,",
    '} from "../engine/patrolkit.js";',
    'export { SOUNDS } from "./patrolkit.js";',
    'import * as kit from "./patrolkit.js";',
    'export * from "./patrolkit.js";',
    'import { play } from "./other.js";',
  ].join("\n");
  assert.deepEqual(takes(src), [
    "BRAINS",
    "play",
    "sound",
    "STARTS",
    "randomRange",
    "SOUNDS",
    "*",
    "*",
  ]);
});

test("soundcalls: no module but the kit reaches the engine's player", () => {
  const dir = new URL("public/js/", root);
  const modules = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".js"));
  assert.ok(modules.includes("engine/hintfly.js"));
  for (const f of modules) {
    const took = takes(readFileSync(new URL(f, dir), "utf8"));
    assert.ok(!took.includes("play") && !took.includes("*"), f);
  }
});

test("soundcalls: a call no object owns fits a type that every unit linking it builds", () => {
  const row = { owners: [], linked: ["S1.OVL"], routine: "voice", word: 12, volume: 0, pitch: 0 };
  const s = { game: "AO", routine: "voice", word: 12, effect: "voice/12", volume: 127, pitch: 0 };
  assert.ok(fits({ ...s, object: "MenuController" }, row, {}), "a type its unit builds");
  assert.ok(!fits({ ...s, object: "Slig" }, row, {}), "one it builds not");
  const wider = { ...row, linked: ["S1.OVL", "EXE"] };
  assert.ok(!fits({ ...s, object: "MenuController" }, wider, {}), "linked where none is built");
  const nozzle = { ...row, linked: ["BA.OVL", "BB.OVL", "BD.OVL"], function: "1a5df9266587" };
  assert.ok(
    madeBy({ game: "AE", object: "BoomMachine" }, nozzle),
    "a type its paths' factories build",
  );
  assert.ok(!madeBy({ game: "AE", object: "Fleech" }, nozzle), "one they build not");
  const bounce = { ...row, linked: ["BA.OVL", "M2.OVL"], function: "a4a8c7077288" };
  assert.ok(madeBy({ game: "AE", object: "grenade" }, bounce), "the type the decomp names its own");
  assert.ok(!madeBy({ game: "AE", object: "BoomMachine" }, bounce), "and no other");
  assert.ok(!madeBy({ game: "AO", object: "grenade" }, bounce), "in its own game alone");
});

test("soundcalls: a call of a class's routine fits a row that reads its word out of an overlay's table by the byte the table holds where its loads point", () => {
  const row = {
    owners: ["Slig: under update"],
    routine: "sligspeak",
    word: "bu[overlay + s16(hu[arg0+0x108])]",
    volume: 0,
    pitch: 0,
  };
  const s = {
    game: "AE",
    object: "Slig",
    routine: "sligspeak",
    effect: "sligspeak/8",
    volume: 127,
  };
  const at = (motion) => ({ "hu[arg0+0x108]": motion });
  assert.ok(fits({ ...s, word: 8, reads: at(30) }, row, {}), "the byte the table holds there");
  assert.ok(
    fits({ ...s, word: 1, effect: "sligspeak/1", reads: at(20) }, row, {}),
    "the first byte",
  );
  assert.ok(fits({ ...s, word: 0, effect: "sligspeak/0", reads: at(21) }, row, {}), "the second");
  assert.ok(!fits({ ...s, word: 8, reads: at(29) }, row, {}), "a byte it holds elsewhere");
  assert.ok(!fits({ ...s, word: 8, reads: at(40) }, row, {}), "past the bytes read");
  assert.ok(!fits({ ...s, word: 8 }, row, {}), "nothing said of where it is read");
  assert.ok(!fits({ ...s, game: "AO", word: 8, reads: at(30) }, row, {}), "a game's table unread");
});
