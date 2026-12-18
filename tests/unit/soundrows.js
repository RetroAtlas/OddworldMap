// Whether a sound stated in the terms of a game's call is a row of the census of its calls for one.

import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { fpDiv } from "../../public/js/engine/patrolkit.js";
import { soundId } from "../../public/js/model/soundid.js";
import { CARDS } from "./soundfiles.js";

// what a row has for an argument: a number, words, or the several it is one of
export const oneOf = (held) => (Array.isArray(held) ? held : [held]);
// whether a call is handed its object's scale, or in Oddysee its object, which its player asks two
// thirds of a volume of where the object stands at half scale
export const scaled = (row) =>
  oneOf(row.scale ?? 65536).some((v) => v !== 65536) || oneOf(row.object ?? 0).some((v) => v !== 0);
const roll = ([low, high]) => `roll(${low}, ${high})`;
const ROLL = /^roll\(-?\d+, -?\d+\)$/;
// a statement's number or roll is among them; one left to the brain is neither
const says = (held, s) =>
  s === undefined
    ? oneOf(held).some((v) => typeof v === "string" && !ROLL.test(v))
    : oneOf(held).includes(Array.isArray(s) ? roll(s) : s);

// a quotient cut toward zero, or NaN for a divisor of none, which the console traps
const quotient = (a, b) => (b ? Math.trunc(a / b) | 0 : NaN);

// arithmetic as the census writes it, worked at a byte and at the values its loads are said to hold,
// and NaN for what it writes otherwise
const TERM = /^(byte|0x[0-9a-f]+|-?\d+|([su])(8|16)\(|\()\s*/;
const OPERATOR = /^(>>>|>>|<<|\/u|%u|\/\.|\*\.|[-+&|^*/%])\s*/;
const APPLY = {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "&": (a, b) => a & b,
  "|": (a, b) => a | b,
  "^": (a, b) => a ^ b,
  "*": (a, b) => Math.imul(a, b),
  "<<": (a, b) => a << b,
  ">>": (a, b) => a >> b,
  ">>>": (a, b) => a >>> b,
  "/": quotient,
  "%": (a, b) => (b ? (a % b) | 0 : NaN),
  "/u": (a, b) => quotient(a >>> 0, b >>> 0),
  "%u": (a, b) => (b ? ((a >>> 0) % (b >>> 0)) | 0 : NaN),
  "/.": (a, b) => (b ? fpDiv(a, b) | 0 : NaN),
  "*.": (a, b) => Number((BigInt(a) * BigInt(b)) >> 16n) | 0,
};
// where a load the census writes with its brackets ends, loads within it among them
function loadEnd(text, from) {
  let depth = 0;
  for (let at = from; at < text.length; at++) {
    if (text[at] === "[") depth++;
    else if (text[at] === "]" && --depth === 0) return at + 1;
  }
  return -1;
}
function worked(text, byte, reads = {}) {
  let at = 0;
  const take = (pattern) => {
    const found = text.slice(at).match(pattern);
    if (found) at += found[0].length;
    return found;
  };
  function term() {
    const load = /^[a-z]+\[/.exec(text.slice(at));
    if (load) {
      const end = loadEnd(text, at);
      if (end < 0) return NaN;
      const key = text.slice(at, end);
      at = end;
      take(/^\s*/);
      return reads[key] ?? NaN;
    }
    const found = take(TERM);
    if (!found) return NaN;
    if (found[1] === "byte") return byte;
    if (found[2]) {
      const v = term();
      if (!take(/^\)\s*/) || Number.isNaN(v)) return NaN;
      const bits = Number(found[3]);
      const low = v & ((1 << bits) - 1);
      return found[2] === "s" && low >> (bits - 1) ? low - (1 << bits) : low;
    }
    if (found[1] !== "(") return Number(found[1]);
    const a = term();
    const op = take(OPERATOR);
    const b = term();
    return op && take(/^\)\s*/) && !Number.isNaN(a + b) ? APPLY[op[1]](a, b) : NaN;
  }
  const v = term();
  return at === text.length ? v : NaN;
}

// a pitch picked by a byte: the row's words at each byte name the values in turn
const picks = (held, s) =>
  Array.isArray(s?.of) &&
  oneOf(held).some(
    (v) =>
      typeof v === "string" &&
      v.includes("byte") &&
      Array.from({ length: 256 }, (_, b) => worked(v, b) === s.of[b % s.of.length]).every(Boolean),
  );

// whether a statement's number, roll or pick is one value a row lists
export const plays = (held, s) => s !== undefined && (says(held, s) || picks(held, s));

// whether a statement's roll is what a row's arithmetic of one roll works out to at the roll's ends
export const rollsTo = (held, s) => oneOf(held).some((v) => isDeepStrictEqual(rolled(v), s));

// whether a statement's number is one the row works out of what its loads hold as the call is made
export const reckons = (held, s, reads) =>
  Number.isInteger(s) &&
  oneOf(held).some((v) => typeof v === "string" && worked(v, NaN, reads) === s);

// the bytes of an overlay's table a call reads its word out of, by the census's words for the load:
// where it is read, the first byte's index and the bytes each overlay linking the call holds there
export const OVERLAID = {
  AE: {
    "bu[overlay + s16(hu[arg0+0x108])]": {
      index: "s16(hu[arg0+0x108])",
      from: 20,
      bytes: [1, 0, 8, 2, 3, 5, 6, 7, 10, 9, 8, 11],
    },
  },
};
// the words a class's call reads off its object, by the census's words for the load and the words every
// store of the field in its object's code writes, but a saved game's restore and a store no way to the
// call passes, a possessed creature's game speak buttons among them, read off the decomp and the discs'
// stores
export const SET_TO = {
  AO: {
    // Abe.cpp:1347, 1784, 2225, 2565 and 3551
    "c83a8013a4a1@1532": { load: "bu[arg0+0x128]", words: [5, 8, 16] },
  },
  AE: {
    // Abe.cpp:1705 to 1719, 1815, 1859 and 2318, Mudokon.cpp:5460
    "5c5a2b779055@1564": { load: "u8(h[arg0+0x13c])", words: [3, 5, 8, 14, 28] },
    // CrawlingSlig.cpp:969, 1076 and 1874 to 1908
    "58422f6c544c@128": { load: "bu[arg0+0x1c0]", words: [0, 1, 2, 3, 5, 6, 7, 8, 9, 10] },
    // FlyingSlig.cpp:2095, handed 12, 9, 0, 3, 8 and 10 by its callers, and 2555 to 2583
    "02b8b6047f58@364": { load: "bu[arg0+0x17d]", words: [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 12] },
    // Glukkon.cpp:2291 to 2323, handed 0, 5, 6 and 7 by its brains, and 2339 to 2371
    "47f241a1f6d6@224": { load: "bu[arg0+0x1ea]", words: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
    // Mudokon.cpp:5178, 5245 and 5343, an angry worker's answer by what it heard (B2.OVL 0x800db684)
    "c41b2b4505d4@596": { load: "u8(h[arg0+0x160])", words: [5, 18, 21] },
  },
};
// the words a class's call reads through a pointer its object keeps, by the census's words for the load: the
// table it points into as tools/sound_calls.py --table prints it, a row at each value of the field `index`
export const POINTED = {
  AE: {
    // a Mudokon's answer by its mood, its pointer at 0x188 made at B2.OVL 0x800b2908 (Mudokon.cpp:255 to 399)
    "c41b2b4505d4@596": {
      load: "u8(h[overlay + computed])",
      index: "h[arg0+0x180]",
      rows: [
        [3, 12, 12, 12, -1, 5, 23, 5, -1, 22, 10, 5, 10, 28, 22, 22, 22],
        [18, 21, -1, 21, -1, 5, 5, 5, 12, 22, 10, 5, -1, 5, 22, 22, 5],
        [18, 21, -1, 21, 5, 5, 5, 5, 12, 22, 10, 5, -1, 5, 22, 22, 5],
        [20, 22, -1, 22, -1, 5, 22, 22, 12, 22, -1, 22, 22, 22, 22, 22, 22],
        [20, 22, -1, 22, 28, 5, -1, 22, 22, 22, -1, 22, -1, -1, -1, -1, -1],
        [19, 10, 12, 12, 13, 5, 10, 12, -1, 22, -1, 10, 10, 10, 22, 22, 10],
        [19, 10, 12, 12, 13, 5, 10, 12, -1, -1, -1, 10, 10, 10, 22, 22, 10],
        [24, 24, 24, 24, 24, -1, -1, 28, -1, -1, -1, -1, -1, -1, -1, 24, 24],
      ],
    },
  },
};
// the row of its table of responses an Exoddus Mudokon's record starts it in: its emotion's, by the table
// its constructor reads, alike in all 35 overlays that link it (MI.OVL 0x800dc9d4,
// TLV_Emo_To_Internal_Emo in the decomp), but an angry worker's, which starts angry whatever its
// emotion (MI.OVL 0x800b3a40)
export const MOOD = { AE: ({ emotion, state }) => (state === 2 ? 1 : [0, 1, 3, 6, 7][emotion]) };
// the words a row's word stands for: a field's load the words its object stores there, and a pointer's the
// words of the table it points into, cut as the load is
export const wordsOf = (game, key, held) => [
  ...new Set(
    oneOf(held).flatMap((v) => {
      const set = SET_TO[game]?.[key];
      const pointed = POINTED[game]?.[key];
      if (set && v === set.load) return set.words;
      if (pointed && v === pointed.load) return pointed.rows.flat().map((w) => w & 0xff);
      return [v];
    }),
  ),
];
// whether a statement's word is the byte a row reads out of an overlay's table at what its loads hold
const looks = (held, s, game, reads) =>
  oneOf(held).some((v) => {
    const table = OVERLAID[game]?.[v];
    return !!table && table.bytes[worked(table.index, NaN, reads) - table.from] === s;
  });

// each game's main table as the decomp's cache has it, by place: each row's id, its word and its
// place after it where rows share the word, and the two ends of its own pitch
const TABLES = Object.fromEntries(
  ["AO", "AE"].map((game) => {
    const file = new URL(`../../tools/data/effects_${game.toLowerCase()}.json`, import.meta.url);
    const rows = JSON.parse(readFileSync(file, "utf8")).SoundEffect;
    const shared = (word) => rows.filter((other) => other.name === word).length > 1;
    const ids = rows.map(({ name }, place) => (shared(name) ? `${name}#${place}` : name));
    return [game, { ids, pitch: rows.map((row) => [row.pitch_min, row.pitch_max]) }];
  }),
);
// a census row's effect where the dice pick it among several, as a call states them: the rows a
// roll lands between, or the several it is one of
const picking = (s, row) => {
  const { effect } = s;
  if (effect.roll) {
    const [, low, high] = /^roll\((\d+), (\d+)\)$/.exec(row.effect) ?? [];
    const rows = low === undefined ? [] : TABLES[s.game].ids.slice(Number(low), Number(high) + 1);
    return isDeepStrictEqual(rows, effect.roll);
  }
  const listed = oneOf(row.effect);
  return listed.length === effect.of.length && effect.of.every((id) => listed.includes(id));
};
// a census row's effect where a record's field names it: a load, which the census writes by the
// address it is made at
const loaded = (row) => typeof row.effect === "string" && row.effect.includes("[");
// whether a statement's effect is its row's
const named = (s, row) =>
  typeof s.effect !== "string"
    ? picking(s, row)
    : s.named
      ? loaded(row)
      : oneOf(row.effect).includes(s.effect);
// whether a statement gives, of the arguments a row reads together, the values one way to the call hands,
// each effect the dice pick among on a way of its own with the statement's other values
const together = (s, row) =>
  !row.joint ||
  oneOf(s.effect?.of ?? s.effect).every((effect) =>
    row.joint.values.some((values) =>
      row.joint.of.every((what, k) => (what === "effect" ? effect : s[what]) === values[k]),
    ),
  );

// the types each unit of a game's code builds, as the census of its calls has them, a unit of classes
// building what the factories loaded with it on a path build
const BUILDS = Object.fromEntries(
  ["AO", "AE"].map((game) => {
    const file = new URL(
      `../../tools/data/sound_calls_${game.toLowerCase()}.json`,
      import.meta.url,
    );
    const { builds, paths } = JSON.parse(readFileSync(file, "utf8"));
    const units = Object.fromEntries(Object.entries(builds).map(([u, made]) => [u, new Set(made)]));
    for (const level of Object.values(paths))
      for (const { classes, factories } of Object.values(level))
        for (const type of builds[factories] ?? []) (units[classes] ??= new Set()).add(type);
    return [game, units];
  }),
);
// the functions no object owns in the census, by the type of the card their calls' moments stand on
export const OWNED = {
  AO: {
    c6343e59e663: "BellSongStone", // the song a whistling stone plays, BellSong.cpp
    b5188667208e: "BellSongStone", // the song a chiming stone plays
    "23d3aaab39f2": "MenuController", // a page the menu sets as its update, MainMenu.cpp
    "33d2da5df321": "MenuController", // a page the menu sets as its update
    "3be01de5ca1f": "MenuController", // a page the menu sets as its update
    "728a3b5ead03": "MenuController", // a page the menu sets as its update
    "96a1a101489f": "MenuController", // a page the menu sets as its update
    a010bf79bb93: "MenuController", // a page the menu sets as its update
    d5904df290b4: "MenuController", // a page the menu sets as its update
    ade6b527b49f: "LiftPoint", // LiftPoint::StayOnFloor, made inline and called by nothing
    b05734127571: "elum", // Elum::ToKnockback, made inline and called by nothing
    e14e82ac34fe: "UXB", // its tick in view, linked with its routines and called by nothing
    d88a7582c072: "Slig", // its shot, a frame of its animation, Animation.cpp
    fe753ae41ae3: "Slig", // the shell its shot drops, BulletShell.cpp
    "5e0046628cd5": "Slog", // its bite, a frame of its animation, Animation.cpp
    dcd633c6be31: "HoneySack", // the drip a hanging sack lets fall, HoneyDrip.cpp
    "59d8e883ed87": "camera swapper", // its box-out, CameraSwapper.cpp
    ce7befe146bd: "AbeStart", // the purple light of a change through a movie, Map.cpp
    "8dc5185cd509": "AbeStart", // the hum the disc's map code keys at a change of level or through a movie
  },
  AE: {
    a4a8c7077288: "grenade", // its bounces
    ccb0c5fcd282: "grenade", // its bounce off a bomb
    "25d21b7466cb": "grenade", // its countdown, made inline and called by nothing
    d5b65a6287bf: "grenade", // its update, its countdown made inline
    a456c0284881: "MainMenuController", // the chant on its game speak page, MainMenu.cpp
    "32b279fac3da": "MainMenuController", // a page of its table of pages, MainMenu.cpp
    "74413b141926": "MainMenuController", // a page of its table of pages
    a6be52a494d1: "MainMenuController", // a page of its table of pages
    b456012f031f: "MainMenuController", // a page of its table of pages
    "13b3b83c9087": "MovingBomb", // MovingBomb::BlowUp, made inline and called by nothing
    c40601e950b4: "FlyingSlig", // FlyingSlig::ToSpottedEnemy, made inline and called by nothing
    dcdd3d1d57ee: "Door", // Door::PlaySound, made inline and called by nothing
    "5b4eb0bbcfbd": "UXB", // UXB::PlaySFX, made inline and called by nothing
    "41d211c2b879": "Slig", // its shot, a frame of its animation, Slig.cpp
    "67b70c80a9b3": "Slig", // the shell its shot drops, BulletShell.cpp
    "0d3800ac0577": "Slog", // its bite, a frame of its animation, Animation.cpp
    bf74f871faad: "camera swapper", // its box-out, CameraSwapper.cpp
    a86da87872a3: "AbeStart", // the purple light of a change through a movie, Map.cpp
    "40cecfd6a551": "AbeStart", // the hum the disc's map code keys at a change of level or through a movie
    ea7bf4534ed2: "AbeStart", // the hum the disc's map code keys at a change of level or through a movie
  },
};
// the types whose records the routine that starts the next screens' sounds hands each game's call of
// their loops by its type, which the census's rule of the nearest routine gives the Slig alone: the
// decomp's Start_Sounds_for_TLV
export const NEXT = {
  AO: { "c6a4ff84034e@476": ["Slig", "Slog", "Paramite", "MeatSaw"] },
  AE: { "854f307c83cb@476": ["Slig", "Slog", "Paramite", "Fleech"] },
};
// the calls of the objects a record's object lets go, which each type their maker's card stands by is
// taken to make: a sleeper's Z's as it pops and a piece of a burst's as it bounces
export const LET_GO = {
  AO: ["318b072e73f2@192", "617e3504a580@596", "617e3504a580@804"],
  AE: ["fa250e076f33@192", "837953e82adf@748"],
};
// the calls of an object a record's object builds and carries with it, each by the types that carry
// it, which are taken to make them
export const CARRIED = {
  AO: { "2558b36b7a0a@88": ["BirdPortal"] }, // its six doves: BirdPortal.cpp:313
  AE: {
    "2b89eab36686@1496": ["Greeter"], // its own motion detector: Greeter.cpp:81
    "31dbeed3fbab@84": ["BirdPortal"], // its six doves: BirdPortal.cpp:1117
  },
};
const letGo = (s, row) =>
  LET_GO[s.game]?.includes(`${row.function}@${row.at}`) &&
  row.owners.some((owner) => CARDS[s.game][owner.split(": ")[0]]?.stands?.from?.includes(s.object));
// whether a statement's object makes a row's call: one of its owners, a type the next screens' loops
// are started for, one whose records let go what makes it or one that carries what makes it, or for
// a call no object owns, the type the decomp names its function's or a type every unit linking the
// call builds
export const makes = (s, row) =>
  NEXT[s.game]?.[`${row.function}@${row.at}`]?.includes(s.object) ||
  letGo(s, row) ||
  CARRIED[s.game]?.[`${row.function}@${row.at}`]?.includes(s.object) ||
  (row.owners.length
    ? row.owners.some((owner) => owner.split(": ")[0] === s.object)
    : OWNED[s.game]?.[row.function] === s.object ||
      (row.linked.length > 0 && row.linked.every((unit) => BUILDS[s.game]?.[unit]?.has(s.object))));

// the sequences each game's bomb plays in turn, by its call, which the census writes as the count the
// executable keeps from none, stepped ahead of each call, picking the table's place 22 or 21 in
// Oddysee and 15 or 14 in Exoddus (EXE 0x8001f3cc and 0x80025434), two sequences of the same bytes
export const TURNS = {
  AO: { "a6b6e0903c26@620": ["SLIGBOM2", "SLIGBOMB"] },
  AE: { "00eca9aa2750@664": ["SLIGBOM2", "SLIGBOMB"] },
};
// a census row's argument worked at the ends of the one roll it is arithmetic of and what its loads hold
function rolled(held, reads = {}) {
  const [roll, low, high] = /roll\((-?\d+), (-?\d+)\)/.exec(held) ?? [];
  if (typeof held !== "string" || !roll) return null;
  const at = (end) => worked(held.replace(roll, end), NaN, reads);
  return [at(low), at(high)];
}
// the first roll the census writes in words from a place on: where it lies and the words of its ends
function rollIn(text, from) {
  const at = text.indexOf("roll(", from);
  let depth = 0;
  let comma = -1;
  for (let i = at + 4; at >= 0 && i < text.length; i++) {
    if ("([".includes(text[i])) depth++;
    else if (")]".includes(text[i]) && --depth === 0)
      return comma < 0
        ? null
        : { at, end: i + 1, ends: [text.slice(at + 5, comma), text.slice(comma + 2, i)] };
    else if (text[i] === "," && depth === 1 && comma < 0) comma = i;
  }
  return null;
}
const WHOLE = { s8: [-128, 127], u8: [0, 255], s16: [-32768, 32767], u16: [0, 65535] };
// a row as a statement's loads leave it, each roll whose ends come to numbers written by them
function settled(row, reads) {
  const settle = (held) => {
    if (typeof held !== "string") return held;
    let out = held;
    for (let roll = rollIn(out, 0); roll;) {
      const ends = roll.ends.map((end) => worked(end, NaN, reads));
      const words = ends.every(Number.isInteger) ? `roll(${ends.join(", ")})` : null;
      if (words) out = out.slice(0, roll.at) + words + out.slice(roll.end);
      roll = rollIn(out, roll.at + (words ?? out.slice(roll.at, roll.end)).length);
    }
    const [, cut, low, high] = /^([su](?:8|16))\(roll\((-?\d+), (-?\d+)\)\)$/.exec(out) ?? [];
    if (!cut) return out;
    const [from, to] = [Number(low), Number(high)].sort((a, b) => a - b);
    const span = to - from >= 256 ? to - from : 0;
    return from - span >= WHOLE[cut][0] && to + span <= WHOLE[cut][1]
      ? out.slice(cut.length + 1, -1)
      : out;
  };
  const out = { ...row };
  for (const f of ["effect", "word", "volume", "pitch", "left", "right", "low", "high", "sequence"])
    if (f in row) out[f] = Array.isArray(row[f]) ? row[f].map(settle) : settle(row[f]);
  if (Array.isArray(row.dice)) out.dice = row.dice.map((order) => order.map(settle));
  return out;
}
// whether a statement of a sequence's player is a row's call: its sequence, either of the two the bomb
// takes in turn, the times it plays, whether it starts one still playing over where the statement
// says, its two sides, each a number of the row's or the ends of a roll the row works both out of,
// and its dice
function sequenced(s, row, untold) {
  const name = soundId(s.effect)?.name;
  const turned = TURNS[s.game]?.[`${row.function}@${row.at}`] ?? [];
  if (!oneOf(row.sequence).includes(name) && !turned.includes(name)) return false;
  if (!says(row.repeat, s.repeat)) return false;
  if (s.restart !== undefined && !says(row.restart, s.restart)) return false;
  const sided = row.routine === "seqsides";
  const side = (what) => says(row[what], s[what]) || isDeepStrictEqual(rolled(row[what]), s[what]);
  if (sided && !(side("left") && side("right"))) return false;
  if (
    row.joint &&
    !row.joint.values.some((values) =>
      row.joint.of.every((what, k) => (what === "sequence" ? name : s[what]) === values[k]),
    )
  )
    return false;
  const roll =
    sided && Array.isArray(s.left)
      ? [rolled(row.left) ? /roll\(-?\d+, -?\d+\)/.exec(row.left)[0] : s.left]
      : [];
  const order = ordered(roll);
  const orders = "dice" in row ? row.dice : [[]];
  if (orders === null) return untold && own(order, [row.left, row.right]);
  return orders.some((taken) => isDeepStrictEqual(taken, order));
}

// whether a statement of the player of a note with no row is a row's call: the volume it is handed
// and the ends of the pitch it rolls to, both none where it rolls none, each the row's, and its dice,
// a pitch at both ends rolling none; every roll it takes is the row's own, so a row whose dice the
// census cannot tell fits it where `untold`
function noted(s, row, untold) {
  const [low, high] = Array.isArray(s.pitch) ? s.pitch : [s.pitch ?? 0, s.pitch ?? 0];
  if (!says(row.volume, s.volume) || !says(row.low, low) || !says(row.high, high)) return false;
  const orders = "dice" in row ? row.dice : [[]];
  if (orders === null) return untold;
  const order = ordered([s.volume, ...(low === high ? [] : [[low, high]])]);
  return orders.some((taken) => isDeepStrictEqual(taken, order));
}

// the classes' tables, by game and short name, each row's volume and the two ends of its own pitch
const CLASSES = Object.fromEntries(
  ["AO", "AE"].map((game) => [
    game,
    JSON.parse(
      readFileSync(
        new URL(`../../tools/data/sound_calls_${game.toLowerCase()}.json`, import.meta.url),
        "utf8",
      ),
    ).classes,
  ]),
);
const OWN = 32767; // an end of the pitch a player is handed that asks for its row's own end
// a row by its id, its volume and the two ends of its own pitch: a class's row by its short name and place,
// or the main table's by its word
const rowOf = (game, id, effects) => {
  const [, short, place] = /^([a-z]+)\/(\d+)$/.exec(id) ?? [];
  return short ? CLASSES[game]?.[short]?.[Number(place)] : effects[id];
};
// whether a statement of a player's call is a row's: the row it is handed by its id, its volume or two
// sides, one of 0 the row's own, and the ends of the pitch it rolls between, one of 32767 the row's own,
// one way's values together where the row gives what its ways hand together, and its dice
function played(s, row, effects, untold) {
  const mine = rowOf(s.game, s.effect, effects);
  if (!mine) return false;
  // the mono player takes a volume of none for its row's own, and the player at two sides holds each
  // side between 10 and 127
  const loud = (v) =>
    row.routine === "stereo" ? Math.min(Math.max(v, 10), 127) : v === 0 ? mine.volume : v;
  const ends = (low, high) => [
    low === OWN ? mine.pitch[0] : low,
    high === OWN ? mine.pitch[1] : high,
  ];
  const pitched = ([low, high]) => (low === high ? low : [low, high]);
  const sides = row.routine === "stereo" ? ["left", "right"] : ["volume"];
  const ways = row.joint
    ? row.joint.values.map((values) =>
        Object.fromEntries(row.joint.of.map((w, k) => [w, values[k]])),
      )
    : [{}];
  const fit = ways.some((way) => {
    const at = (what) => oneOf(way[what] ?? row[what]);
    return (
      at("row").includes(s.effect) &&
      sides.every((what) => at(what).some((v) => loud(v) === s[what])) &&
      at("low").some((low) =>
        at("high").some((high) => isDeepStrictEqual(pitched(ends(low, high)), s.pitch)),
      )
    );
  });
  if (!fit) return false;
  const order = ordered(s.before ?? []);
  const orders = "dice" in row ? row.dice : [[]];
  if (orders === null) return untold && own(order, [row.row, row.volume, row.low, row.high]);
  return orders.some((taken) => isDeepStrictEqual(taken, order));
}

// the calls that hand the player no pitch, which is then the effect's own row's
const UNPITCHED = ["plain", "camera", "sided"];
// the routines a brain's statement can be made through
export const ROUTINES = ["plain", "camera", "pitched"];
// where each game's object keeps a record's field a class's routine is handed, as made, on the discs
export const FIELDS = {
  AO: { voice_pitch: "h[arg0+0x11c]" },
  AE: { voice_pitch: "h[arg0+0x13c]" },
};
// the census's words for a pitch a row rolls and steps, or takes none of, less what a field of its
// object holds
export const lessOf = (game, { roll, times, less }) =>
  `s16((${roll ? `(roll(${roll[0]}, ${roll[1]}) * ${times})` : 0} - hu${FIELDS[game]?.[less]?.slice(1)}))`;
// the pitch each game's object is made with, where it holds it: the values a byte of the dice picks
// among, in the order the byte's remainder by their count names them, or the ends of the roll it is
// made with
export const MADE = {
  AO: { "h[arg0+0x108]": [-90, -45, 0, 45, 90] }, // a Slig's: 45 * (the byte's remainder by five, less two)
  AE: {
    "h[arg0+0x11e]": [-90, -45, 0, 45, 90], // a Slig's, as Oddysee's
    "h[arg0+0x15c]": [-90, -45, 0, 45, 90], // a flying Slig's, as Oddysee's Slig's
    "h[arg0+0x240]": { roll: [800, 1000] }, // a tortured Mudokon's (BG.OVL 0x800b70fc)
  },
};
// the roll a row makes of a pitch from one its object is made with, itself rolled, to so much above it
const rises = (held, game, { from, up }) =>
  oneOf(held)
    .map((v) => typeof v === "string" && /^s16\((roll\((.+), s16\(\(\2 \+ (\d+)\)\)\))\)$/.exec(v))
    .find(
      (hit) => hit && +hit[3] === up && isDeepStrictEqual(MADE[game]?.[hit[2]], { roll: from }),
    )?.[1];
// whether a row's value is one the object holds, which a statement takes as the object's own, and
// not one an overlay's table holds at a place the object's value points to, but for a pointer's whose
// table's words a row's word stands for
const ownOf = (held, game, key) =>
  oneOf(held).some(
    (v) =>
      typeof v === "string" &&
      ((v.includes("arg0") && !v.includes("overlay")) || v === POINTED[game]?.[key]?.load),
  );
// whether a statement of a class's routine is a row's call by its word, all else it is handed and its dice
function classed(s, row, untold) {
  const reads = s.reads ?? {};
  const read = (held, v) => !!s.reads && reckons(held, v, reads);
  const word =
    says(row.word, s.word) ||
    read(row.word, s.word) ||
    looks(row.word, s.word, s.game, reads) ||
    picks(row.word, s.word);
  const key = `${row.function}@${row.at}`;
  if (!word && (Array.isArray(s.word) || s.word?.of || s.reads || !ownOf(row.word, s.game, key)))
    return false;
  const readOff = [SET_TO, POINTED].some((held) =>
    oneOf(row.word).includes(held[s.game]?.[key]?.load),
  );
  if (readOff && !wordsOf(s.game, key, row.word).includes(s.word)) return false;
  const given = s.given ?? {};
  const field = s.pitch?.field;
  const stepped = s.pitch?.less !== undefined;
  const made =
    s.pitch?.of !== undefined &&
    oneOf(row.pitch).some((v) => isDeepStrictEqual(MADE[s.game]?.[v], s.pitch.of));
  const byte = s.pitch?.of !== undefined && picks(row.pitch, s.pitch);
  const risen =
    given.pitch?.from &&
    isDeepStrictEqual(s.pitch, given.pitch) &&
    rises(row.pitch, s.game, given.pitch);
  const takes = (what) =>
    what in row
      ? says(row[what], given[what] ?? 0) || read(row[what], given[what] ?? 0)
      : given[what] === undefined;
  if (!takes("volume")) return false;
  const pitch = field
    ? oneOf(row.pitch).includes(FIELDS[s.game]?.[field])
    : stepped
      ? oneOf(row.pitch).includes(lessOf(s.game, s.pitch))
      : s.pitch?.of
        ? made || byte
        : given.pitch?.from
          ? !!risen
          : takes("pitch");
  if (!pitch) return false;
  if (row.joint) {
    const of = (what) => (what === "word" ? s.word : (given[what] ?? 0));
    if (
      !row.joint.values.some((values) => row.joint.of.every((what, k) => says(values[k], of(what))))
    )
      return false;
  }
  const rolled = [s.word, given.volume, given.pitch, stepped && s.pitch.roll].filter(Array.isArray);
  const order = [
    ...ordered([
      ...(s.before ?? []),
      ...(s.word?.of ? ["byte"] : []),
      ...rolled,
      ...(byte ? ["byte"] : []),
    ]),
    ...(risen ? [risen] : []),
  ];
  const orders = "dice" in row ? row.dice : [[]];
  if (orders === null) return untold && own(order, [row.word, row.volume, row.pitch]);
  return orders.some((taken) => isDeepStrictEqual(taken, order));
}
// whether every roll a statement takes is one its row makes among its own arguments, a byte one an
// argument reads, each of the row's taken once
const own = (order, made) => {
  const rolls = made
    .flatMap(oneOf)
    .filter((v) => typeof v === "string")
    .map((v) => (v.includes("byte") && !ROLL.test(v) ? "byte" : v));
  return order.every((taken) => rolls.includes(taken) && !!rolls.splice(rolls.indexOf(taken), 1));
};
// the dice's order a statement takes them in: its rolls by their ends and each byte it reads
const ordered = (dice) =>
  dice.flatMap((d) =>
    Array.isArray(d) ? [roll(d)] : d === "byte" || d?.of ? ["byte"] : ROLL.test(d) ? [d] : [],
  );
// whether a statement is a row's call in everything it says, a number the row's own, or worked out of
// what the statement says its loads hold, or else as made; a row whose dice the census cannot tell
// holds none, or where `untold` one that rolls only what the row makes among its own arguments, and
// each of those once
export function fits(s, given, effects, untold = false) {
  const row = s.reads ? settled(given, s.reads) : given;
  if (!makes(s, row)) return false;
  if (s.half && !scaled(row)) return false;
  if (s.word !== undefined) return row.routine === s.routine && classed(s, row, untold);
  if (["seq", "seqsides"].includes(s.routine))
    return row.routine === s.routine && sequenced(s, row, untold);
  if (s.routine === "seqstop")
    return (
      row.routine === "seqstop" &&
      oneOf(row.sequence).includes(soundId(s.effect)?.name) &&
      !!s.destructor === row.owners.some((owner) => owner.endsWith(": destructor"))
    );
  if (s.routine === "note") return row.routine === "note" && noted(s, row, untold);
  if (["mono", "stereo"].includes(s.routine))
    return row.routine === s.routine && played(s, row, effects, untold);
  if (row.routine !== s.routine || !named(s, row)) return false;
  // a row's arithmetic of one roll, where a statement's roll is what it works out to at the roll's ends
  const reckoned = (what) =>
    oneOf(row[what]).find((v) => isDeepStrictEqual(rolled(v, s.reads), s[what]));
  const has = (what) =>
    says(row[what], s[what]) ||
    reckoned(what) !== undefined ||
    (s.reads
      ? reckons(row[what], s[what], s.reads)
      : row.constructed?.[what] !== undefined && says(row.constructed[what], s[what]));
  const sided = row.routine === "sided";
  if (sided ? !has("left") || !has("right") : !has("volume")) return false;
  const pitched = row.routine === "pitched";
  if (pitched ? !has("pitch") && !picks(row.pitch, s.pitch) : !UNPITCHED.includes(row.routine))
    return false;
  const ids = typeof s.effect === "string" ? [s.effect] : (s.effect.roll ?? s.effect.of);
  for (const id of ids) {
    const own = effects[id]?.pitch ?? TABLES[s.game]?.pitch[TABLES[s.game].ids.indexOf(id)];
    if (!own) return false;
    if (!pitched && !isDeepStrictEqual(s.pitch, own[0] === own[1] ? own[0] : own)) return false;
  }
  if (!together(s, row)) return false;
  // a call by the camera from sides a byte picks, the row's every one
  const sides = Array.isArray(row.direction) ? [...row.direction].sort() : undefined;
  if (!isDeepStrictEqual(s.direction && [...s.direction.of].sort(), sides)) return false;
  const byte = s.picked || s.direction || (s.effect.of && s.effect.parted === undefined);
  // a volume left to the brain takes the roll its row works it out of
  const worked =
    reckoned("volume") ??
    (s.volume === undefined ? oneOf(row.volume).find((v) => typeof v === "string") : undefined);
  const dice = [
    ...(s.before ?? []),
    ...(s.effect.roll ? [row.effect] : []),
    ...(sided ? [] : [worked?.match(/roll\(-?\d+, -?\d+\)/)?.[0] ?? s.volume]),
    ...(byte ? ["byte"] : []),
    ...(pitched ? [s.pitch] : []),
  ];
  const order = ordered(dice);
  const orders = "dice" in row ? row.dice : [[]];
  if (orders === null) return untold && own(order, [row.effect, row.volume, row.pitch]);
  return orders.some((taken) => isDeepStrictEqual(taken, order));
}
