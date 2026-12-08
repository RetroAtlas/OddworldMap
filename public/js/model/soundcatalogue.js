// The shape the curated soundcards.json, the catalogue of the sounds a type's card offers, is kept
// to: each type's record, its entries and their calls kept whole or dropped, so that a missing or
// garbage file never breaks a card. Importable in bare Node.

import { soundId } from "./soundid.js";

const ends = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isInteger);
const given = (v) => Number.isInteger(v) || ends(v);
const word = (v) => typeof v === "string" && v !== "";
const record = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const some = (v, each) => Array.isArray(v) && v.length > 0 && v.every(each);
const ID = /^[a-z]+(-[a-z]+)*$/;
// what a pending entry waits for: the milestone that brings it, or what the census or the emit is yet
// to read, a number the census leaves computed, a word or row read out of a table, a pitch rolled
// about one its object rolls as it is made, or a note keyed with no row
const WAITS = /^(M[1-9]|computed|table|made|note)$/;
const PLACE = /^[A-Z0-9]{2}( ender)?$/;
const LEVEL = /^[A-Z0-9]{2}$/;

// a pitch picked from several by a byte of the dice, the byte's remainder by their count naming one
const pick = (v) =>
  record(v) &&
  Object.keys(v).length === 1 &&
  some(v.of, Number.isInteger) &&
  new Set(v.of).size === v.of.length &&
  v.of.length > 1;

// a roll made before a call, by its ends, or a byte of the dice read inline
const taken = (v) => ends(v) || v === "byte";

// effects the dice pick among: rolled between their rows, a byte's remainder, or parted by a roll
function among(v, before) {
  if (!record(v)) return false;
  const { roll, of, parted, ...rest } = v;
  const ids = roll ?? of;
  if (Object.keys(rest).length || (roll && of) || !some(ids, soundId)) return false;
  if (new Set(ids).size !== ids.length || ids.length < 2) return false;
  if (parted === undefined) return true;
  return !!of && ids.length === 2 && Number.isInteger(parted) && ends(before?.at(-1));
}

// the most frames a hold or an interval runs: a voice that goes round, keyed off at the last of them,
// dies away within the minute a press follows it at the longest release a bank ships
const TOP = 1500;
const span = (v) => Number.isInteger(v) && v > 0 && v <= TOP;

// a held sound's frames of the game until its key-off: the card's own, the median stroke of its
// type's records, or the game's own run in each place it is made in
const holds = (v) =>
  span(v) ||
  (record(v) && Object.keys(v).length === 1 && span(v.stroke)) ||
  (record(v) &&
    Object.keys(v).length > 0 &&
    Object.entries(v).every(([key, n]) => PLACE.test(key) && span(n)));

// what the fields a call's numbers are worked out of hold as it is made, by the census's words for
// each load
const LOAD = /^[a-z]+\[([a-z]+\[[^\]]+\])?[^\]]+\]$/;
const loads = (v) =>
  record(v) &&
  Object.keys(v).length > 0 &&
  Object.entries(v).every(([load, n]) => LOAD.test(load) && Number.isInteger(n));

// the main table's calls for an effect, a sequence's players and the player of a note with no row;
// else a row's player or a class's
const MAIN = ["plain", "pitched", "sided", "camera"];
const SEQUENCED = ["seq", "seqsides"];
const NOTED = "note";
const sequence = (v) => soundId(v)?.kind === "seq";
const note = (v) => soundId(v)?.kind === "note";
const times = (v) => Number.isInteger(v) && v >= 0 && v < 256;
const CLASS = /^[a-z][a-z0-9]*$/;
const byte = (v) => Number.isInteger(v) && v >= 0 && v < 256;
// a pitch rolled from one its object is made with, itself a roll between two ends, up to so much above it
const rising = (v) =>
  record(v) && Object.keys(v).length === 2 && ends(v.from) && Number.isInteger(v.up) && v.up > 0;
// what a class's routine is handed and reads of the game beside its word, each where it is not none
const GIVEN = {
  volume: given,
  pitch: (v) => given(v) || rising(v),
  hero: (v) => v === true,
  controlled: (v) => v === true,
  invisible: (v) => v === true,
  speed: (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isInteger),
  steps: (v) => Number.isInteger(v) && v > 0,
};
const handed = (v) =>
  record(v) &&
  Object.keys(v).length > 0 &&
  Object.entries(v).every(([key, held]) => GIVEN[key]?.(held));
// a pitch the record a card is opened from holds in a field, else one a placed record holds
const fielded = (v) =>
  record(v) && Object.keys(v).length === 2 && word(v.field) && Number.isInteger(v.else);
// a pitch rolled between two ends and stepped by a number, or none, less what such a field holds
const lessened = (v) =>
  record(v) &&
  (Object.keys(v).length === 2 ||
    (Object.keys(v).length === 4 && ends(v.roll) && Number.isInteger(v.times) && v.times > 0)) &&
  word(v.less) &&
  Number.isInteger(v.else);
// the sides of the screen a byte picks for a call by the camera, under each part's end the one before
const sideways = (v) =>
  some(v?.of, (side) => [0, 3, 4].includes(side)) &&
  some(v.parted, (end, k) => Number.isInteger(end) && end > (v.parted[k - 1] ?? 0) && end < 256) &&
  v.parted.length === v.of.length - 1;

// a sequence player's call, its sequence, its times, a loop's hold and its sides
function sanitizeSequenced(c) {
  const { call, routine, effect, repeat, left, right, hold, tick, ...rest } = c;
  if (Object.keys(rest).length || !word(call) || !sequence(effect)) return null;
  if (!times(repeat) || (repeat === 0) !== span(hold) || (hold !== undefined && repeat))
    return null;
  if (tick !== undefined && !span(tick)) return null;
  const sided = routine === "seqsides";
  const both = ends(left) && ends(right) && left.every((v, k) => v === right[k]);
  const unsided = left === undefined && right === undefined;
  if (sided ? !([left, right].every(Number.isInteger) || both) : !unsided) return null;
  return {
    call,
    routine,
    effect,
    repeat,
    ...(sided && { left, right }),
    ...(hold !== undefined && { hold }),
    ...(tick !== undefined && { tick }),
  };
}

// a call of the player of a note with no row, its note, the volume it is handed and the pitch it
// rolls to, a hold and the frame of its moment it is made on
function sanitizeNoted(c) {
  const { call, routine, effect, volume, pitch, hold, tick, ...rest } = c;
  if (Object.keys(rest).length || !word(call) || !note(effect) || !given(volume)) return null;
  if (pitch !== undefined && !given(pitch)) return null;
  if ((hold !== undefined && !holds(hold)) || (tick !== undefined && !span(tick))) return null;
  return {
    call,
    routine,
    effect,
    volume,
    ...(pitch !== undefined && { pitch }),
    ...(hold !== undefined && { hold }),
    ...(tick !== undefined && { tick }),
  };
}

// a call as a brain states one, naming the census's row it is, with a held voice's time, the frame of
// its moment it is made on, what the fields its numbers are worked out of hold and whether its object
// is drawn at half scale: or null
function sanitizeCall(c) {
  if (!c || typeof c !== "object") return null;
  if (SEQUENCED.includes(c.routine)) return sanitizeSequenced(c);
  if (c.routine === NOTED) return sanitizeNoted(c);
  const { call, routine, effect, picked, named, before, volume, left, right, pitch, direction } = c;
  const { hold, rekey, every, tick, reads, word: said, given: also, repeat, half, pieces } = c;
  if (before !== undefined && !(Array.isArray(before) && before.every(taken))) return null;
  const one = typeof effect === "string";
  if (![call, routine].every(word) || !(one ? soundId(effect) : among(effect, before))) return null;
  // a note keyed with no row is its own player's alone
  if ((one ? [effect] : (effect.roll ?? effect.of)).some(note)) return null;
  if (picked !== undefined && !(picked === true && one && direction === undefined)) return null;
  if (direction !== undefined && !(routine === "camera" && sideways(direction))) return null;
  if (named !== undefined && !(word(named) && one)) return null;
  // a class's routine is handed a word, a roll of words or one a byte picks, and plays its rows through
  // a player, at two sides that are one roll where its volume is rolled; a player is handed its row
  const classed = !MAIN.includes(routine) && !["mono", "stereo"].includes(routine);
  const listed = ends(said) ? said : pick(said) ? said.of : null;
  const words = byte(said) || (!!listed && listed.every(byte));
  if (classed ? !(CLASS.test(routine) && words) : said !== undefined) return null;
  if (also !== undefined && !(classed && handed(also))) return null;
  if (classed && sequence(effect) ? !times(repeat) || !repeat : repeat !== undefined) return null;
  const sided = ["sided", "stereo"].includes(routine) || (classed && left !== undefined);
  const both = classed && ends(left) && ends(right) && left.every((v, k) => v === right[k]);
  if (
    sided
      ? volume !== undefined || !([left, right].every(Number.isInteger) || both)
      : !given(volume)
  )
    return null;
  if (!sided && (left !== undefined || right !== undefined)) return null;
  const made = classed && (fielded(pitch) || rising(pitch) || lessened(pitch));
  if (pitch !== undefined && !given(pitch) && !pick(pitch) && !made) return null;
  if ((hold !== undefined && !holds(hold)) || (rekey !== undefined && !span(rekey))) return null;
  if (every !== undefined && !(span(every) && rekey !== undefined && every >= rekey)) return null;
  if (hold !== undefined && rekey !== undefined) return null;
  if (tick !== undefined && !span(tick)) return null;
  if (reads !== undefined && !loads(reads)) return null;
  if (half !== undefined && !(half === true && MAIN.includes(routine))) return null;
  if (pieces !== undefined && !(Number.isInteger(pieces) && pieces > 1 && !classed)) return null;
  return {
    call,
    routine,
    ...(classed && { word: said }),
    ...(also && { given: also }),
    effect,
    ...(repeat !== undefined && { repeat }),
    ...(picked && { picked }),
    ...(direction && { direction }),
    ...(named && { named }),
    ...(before && { before }),
    ...(sided ? { left, right } : { volume }),
    ...(pitch !== undefined && { pitch }),
    ...(hold !== undefined && { hold }),
    ...(rekey !== undefined && { rekey }),
    ...(every !== undefined && { every }),
    ...(tick !== undefined && { tick }),
    ...(reads && { reads }),
    ...(half && { half }),
    ...(pieces && { pieces }),
  };
}

// a call an entry waits on, by its row and routine alone, with the word it is handed where it names one
const waits = (c) =>
  record(c) &&
  Object.keys(c).every((k) => ["call", "routine", "word"].includes(k)) &&
  [c.call, c.routine].every(word) &&
  CLASS.test(c.routine) &&
  (c.word === undefined || byte(c.word));

// a field's value a record is to hold, or one of several; a set of them, every one to be held; and
// a record's condition, one set or any of several
const holding = (v) => Number.isInteger(v) || some(v, Number.isInteger);
const fields = (v) => record(v) && Object.entries(v).length > 0 && Object.values(v).every(holding);
const condition = (v) => fields(v) || some(v, fields);

// an entry, one moment of the game with the calls its routine makes there, the records and places
// it is made in where those are some, and the milestone that brings it where the port plays none
// of it yet: kept whole, or null
function sanitizeEntry(e) {
  if (!e || typeof e !== "object") return null;
  const { id, label, group, map, pending, record: made, levels, except, alike, quiet, calls } = e;
  if (!(typeof id === "string" && ID.test(id))) return null;
  if (quiet !== undefined && !(quiet === true && !pending)) return null;
  if (alike !== undefined && !(typeof alike === "string" && ID.test(alike) && alike !== id))
    return null;
  if (!word(label) || !word(group) || (map !== undefined && typeof map !== "boolean")) return null;
  if (pending !== undefined && !(typeof pending === "string" && WAITS.test(pending))) return null;
  if ((pending && map) || (levels && except) || (made !== undefined && !condition(made)))
    return null;
  if ([levels, except].some((v) => v !== undefined && !some(v, (k) => PLACE.test(k)))) return null;
  if (e.from !== undefined && !(some(e.from, word) && new Set(e.from).size === e.from.length))
    return null;
  if (e.paths !== undefined && !onPaths(e.paths)) return null;
  if (!Array.isArray(calls)) return null;
  const kept = calls.map((c) =>
    pending && waits(c)
      ? { call: c.call, routine: c.routine, ...(c.word !== undefined && { word: c.word }) }
      : sanitizeCall(c),
  );
  if (kept.includes(null) || (!kept.length && !pending)) return null;
  // a note keys in a bank of its own, so an entry that calls its player calls no other
  const noted = kept.filter((one) => one.routine === NOTED).length;
  if (noted && noted !== kept.length) return null;
  // the calls that take a record's field take one field, with one default
  const fields = kept
    .filter((one) => one.pitch?.field ?? one.pitch?.less)
    .map(({ pitch }) => JSON.stringify([pitch.field ?? pitch.less, pitch.else]));
  if (new Set(fields).size > 1) return null;
  // a field that names an effect is one the entry's records are held to
  for (const { named } of kept.filter((one) => one.named))
    if (![made ?? null].flat().every((set) => set && Object.hasOwn(set, named))) return null;
  return {
    id,
    label,
    group,
    ...(map !== undefined && { map }),
    ...(pending && { pending }),
    ...(made !== undefined && { record: made }),
    ...(levels && { levels }),
    ...(except && { except }),
    ...(e.from && { from: e.from }),
    ...(e.paths && { paths: e.paths }),
    ...(alike && { alike }),
    ...(quiet && { quiet }),
    calls: kept,
  };
}

// the paths of a level whose own code makes a maker, by level, each once
const onPaths = (v) =>
  record(v) &&
  Object.keys(v).length > 0 &&
  Object.entries(v).every(
    ([short, ids]) =>
      LEVEL.test(short) &&
      some(ids, (id) => Number.isInteger(id) && id > 0) &&
      new Set(ids).size === ids.length,
  );

// where a maker no record places stands: every place but some, or where other types' records do,
// on the paths a level's own code makes it on, or both
const stands = (v) =>
  record(v) &&
  (v.except
    ? Object.keys(v).length === 1 &&
      some(v.except, (k) => PLACE.test(k)) &&
      new Set(v.except).size === v.except.length
    : Object.keys(v).length > 0 &&
      Object.keys(v).every((k) => k === "from" || k === "paths") &&
      (v.from === undefined || (some(v.from, word) && new Set(v.from).size === v.from.length)) &&
      (v.paths === undefined || onPaths(v.paths)));

// a type's record, its sounds each once, none alike with no other and none made by a type it stands
// by none of, or null where it has none or its name or stand is garbage
function sanitizeType(t) {
  if (!record(t)) return null;
  if ((t.name !== undefined && !word(t.name)) || (t.stands !== undefined && !stands(t.stands)))
    return null;
  const sounds = (
    Array.isArray(t.sounds) ? t.sounds.map(sanitizeEntry).filter(Boolean) : []
  ).filter(({ from }) => !from || from.every((type) => t.stands?.from?.includes(type)));
  const once = sounds.filter((e, n) => sounds.findIndex((other) => other.id === e.id) === n);
  const kept = once.filter(({ alike }) => !alike || once.some((other) => other.id === alike));
  if (!kept.length) return null;
  return { ...(t.name && { name: t.name }), ...(t.stands && { stands: t.stands }), sounds: kept };
}

// by game and type, each type's record, so a missing or garbage file never breaks a card
export function sanitizeSoundCards(raw) {
  const out = {};
  if (!record(raw)) return out;
  for (const [game, types] of Object.entries(raw)) {
    if (!record(types)) continue;
    for (const [type, held] of Object.entries(types)) {
      const kept = sanitizeType(held);
      if (kept) (out[game] ??= {})[type] = kept;
    }
  }
  return out;
}
