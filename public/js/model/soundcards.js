// What a type's card offers of its sounds, from the curated soundcards.json, the bank a path sounds
// through and why a page plays none of a dataset's sound. Importable in bare Node.

import { CATS, LOGIC_FPS, catOf } from "../config.js";
import { isDemoPath } from "./demo.js";
import { soundId } from "./soundid.js";

// the bank a path sounds through, its level's ender's where it carries a section and else its
// level's own, or null where an index names none for it
export const bankOf = (sounds, lvl, path) => {
  const level = sounds.levels[lvl.short];
  return (path.section ? level?.ender : level)?.bank ?? null;
};

// why a page asks for none of a dataset's sound, in the words of the setting's row, or null
export function soundless(page) {
  if (page.embedded) return "Not played in an embedded map.";
  if (page.release) return "Only the release the map is built on plays sound.";
  if (page.unheard) return UNPLAYED.mute;
  return null;
}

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

// the effects a call may key, none for a call that waits or that names them in no form it knows
export const effectsOf = ({ effect }) => {
  if (typeof effect === "string") return [effect];
  const ids = effect?.roll ?? effect?.of;
  return Array.isArray(ids) ? ids : [];
};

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

// the main table's calls for an effect and a sequence's players; any other routine is a class's
const MAIN = ["plain", "pitched", "sided", "camera"];
const SEQUENCED = ["seq", "seqsides"];
const sequence = (v) => soundId(v)?.kind === "seq";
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

// a call as a brain states one, naming the census's row it is, with a held voice's time, the frame of
// its moment it is made on, what the fields its numbers are worked out of hold and whether its object
// is drawn at half scale: or null
function sanitizeCall(c) {
  if (!c || typeof c !== "object") return null;
  if (SEQUENCED.includes(c.routine)) return sanitizeSequenced(c);
  const { call, routine, effect, picked, named, before, volume, left, right, pitch, direction } = c;
  const { hold, rekey, every, tick, reads, word: said, given: also, repeat, half, pieces } = c;
  if (before !== undefined && !(Array.isArray(before) && before.every(taken))) return null;
  const one = typeof effect === "string";
  if (![call, routine].every(word) || !(one ? soundId(effect) : among(effect, before))) return null;
  if (picked !== undefined && !(picked === true && one && direction === undefined)) return null;
  if (direction !== undefined && !(routine === "camera" && sideways(direction))) return null;
  if (named !== undefined && !(word(named) && one)) return null;
  // a class's routine is handed a word, a roll of words or one a byte picks, and plays its rows through
  // a player, at two sides that are one roll where its volume is rolled
  const classed = !MAIN.includes(routine);
  const listed = ends(said) ? said : pick(said) ? said.of : null;
  const words = byte(said) || (!!listed && listed.every(byte));
  if (classed ? !(CLASS.test(routine) && words) : said !== undefined) return null;
  if (also !== undefined && !(classed && handed(also))) return null;
  if (classed && sequence(effect) ? !times(repeat) || !repeat : repeat !== undefined) return null;
  const sided = routine === "sided" || (classed && left !== undefined);
  const both = classed && ends(left) && ends(right) && left.every((v, k) => v === right[k]);
  if (
    sided
      ? volume !== undefined || !([left, right].every(Number.isInteger) || both)
      : !given(volume)
  )
    return null;
  if (!sided && (left !== undefined || right !== undefined)) return null;
  const made = classed && (fielded(pitch) || rising(pitch));
  if (pitch !== undefined && !given(pitch) && !pick(pitch) && !made) return null;
  if ((hold !== undefined && !holds(hold)) || (rekey !== undefined && !span(rekey))) return null;
  if (every !== undefined && !(span(every) && rekey !== undefined && every >= rekey)) return null;
  if (hold !== undefined && rekey !== undefined) return null;
  if (tick !== undefined && !span(tick)) return null;
  if (reads !== undefined && !loads(reads)) return null;
  if (half !== undefined && !(half === true && !classed)) return null;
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
  if (!Array.isArray(calls)) return null;
  const kept = calls.map((c) =>
    pending && waits(c)
      ? { call: c.call, routine: c.routine, ...(c.word !== undefined && { word: c.word }) }
      : sanitizeCall(c),
  );
  if (kept.includes(null) || (!kept.length && !pending)) return null;
  // the calls that take a record's field take one field, with one default
  const fields = kept.filter((one) => one.pitch?.field).map(({ pitch }) => JSON.stringify(pitch));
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

let cards = null;

export function setSoundCards(raw) {
  cards = sanitizeSoundCards(raw);
}

// whether the catalogue is in
export const soundCardsIn = () => cards !== null;

// a type's entries in a game, in the order its card lists them
export const cardsOf = (game, type) => cards?.[game]?.[type]?.sounds ?? [];

// where a type's maker stands where no record of it is placed, or null where its records say it
export const standsOf = (game, type) => cards?.[game]?.[type]?.stands ?? null;

// the name a type's maker goes by, its type's own where the catalogue gives it none
export const nameOf = (game, type) => cards?.[game]?.[type]?.name ?? type;

// the makers whose sounds a type's card lists: its own, then each that stands where its records do,
// in the catalogue's order
export const makersOf = (game, type) => [
  type,
  ...Object.entries(cards?.[game] ?? {})
    .filter(([, held]) => held.stands?.from?.includes(type))
    .map(([maker]) => maker),
];

// the type Abe's sounds stand under, which a game's library lists first
export const ABE = "AbeStart";

// the heading a library lists the makers no record places under
export const UNPLACED = "Not placed on the map";

// a maker's name as a library orders it, its article aside
const ordered = (name) => name.replace(/^The /, "");

// a game's library: Abe, then the types the map places under the sidebar's categories, each by name,
// a maker that stands by the records of one type with no card of its own under that type's, then the
// makers no record places, each maker with its name and how many of its sounds are listed and on
// their way
export function libraryOf(game) {
  const types = Object.entries(cards?.[game] ?? {});
  const by = ([type, held]) => {
    const from = held.stands?.from;
    if (!held.stands) return type;
    return from?.length === 1 && !held.stands.paths && !cards[game][from[0]] ? from[0] : null;
  };
  const maker = ([type, held]) => ({
    maker: type,
    name: held.name ?? type,
    count: held.sounds.length,
    later: held.sounds.filter((entry) => entry.pending).length,
  });
  const sorted = (picked) =>
    picked.map(maker).sort((a, b) => ordered(a.name).localeCompare(ordered(b.name)));
  const placed = types.filter((one) => one[0] !== ABE && by(one));
  return [
    { heading: null, makers: types.filter(([type]) => type === ABE).map(maker) },
    ...CATS.map((cat) => ({
      heading: cat.label,
      makers: sorted(placed.filter((one) => catOf({ name: by(one) }) === cat)),
    })),
    {
      heading: UNPLACED,
      makers: sorted(types.filter((one) => one[0] !== ABE && !by(one))),
    },
  ].filter((group) => group.makers.length);
}

// the entries of a maker a type's card lists: all of its own, and of a maker standing where its
// records do those made by its type or by every type the maker stands by
export const entriesFor = (game, maker, type) =>
  cardsOf(game, maker).filter(
    (entry) => maker === type || !entry.from || entry.from.includes(type),
  );

// the fold a card's link opens a library at: its type's own, or the first maker standing where its
// records do with a sound on its card
export const libraryAt = (game, type) =>
  makersOf(game, type).find((maker) => entriesFor(game, maker, type).length) ?? null;

// a maker's fold in a library: its name and how many sounds it lists, and how many are on their way,
// or how many of them a filter keeps
export const makerSummary = ({ name, count, later }, kept = null) =>
  kept === null
    ? `${name} · ${count}${later ? `, ${later} on the way` : ""}`
    : `${name} · ${kept} of ${count}`;

const placeKey = (lvl, path) => (path.section ? `${lvl.short} ender` : lvl.short);

// whether a record meets an entry's condition, where it has one
const meets = (condition, tlv) =>
  [condition ?? {}]
    .flat()
    .some((set) =>
      Object.entries(set).every(([field, v]) => [v].flat().includes(tlv.fields?.[field])),
    );

// whether an entry is made in a place, by its levels or the ones it is not made in
const within = (entry, key) =>
  !entry || ((entry.levels?.includes(key) ?? true) && !entry.except?.includes(key));

// where levels place a type the console builds, or for an entry the records of it meeting its
// condition in the places it is made in: each level, or its ender's part where a path carries a
// section, in their order, with the bank it sounds through, its name and how many of the type stand
// there, a path the index says the console builds none of it on and a demo's copy standing for none;
// a maker that stands where other types' records do counts theirs, one a level's own code makes on
// some of its paths one on each of those whatever an entry's condition holds, and one that stands in
// every place but some stands once in each
export function placesOf(levels, sounds, type, entry = null, stand = null) {
  const out = new Map();
  for (const { key, lvl, path, records } of standing(levels, sounds, type, entry, stand)) {
    if (!out.has(key))
      out.set(key, {
        key,
        name: path.section || lvl.name,
        bank: bankOf(sounds, lvl, path),
        count: 0,
      });
    out.get(key).count += records.length;
  }
  return [...out.values()];
}

function* standing(levels, sounds, type, entry, stand) {
  const kinds = entry?.from ?? stand?.from ?? (stand?.paths ? [] : [type]);
  const built = (t, lvl, path) => !sounds.unbuilt[t.name]?.[lvl.short]?.includes(path.id);
  const once = new Set();
  for (const lvl of levels)
    for (const path of lvl.paths) {
      const key = placeKey(lvl, path);
      if (isDemoPath(path) || !within(entry, key)) continue;
      if (stand?.except) {
        // no record stands for such a maker, so no record's field can be held to a condition
        if (stand.except.includes(key) || entry?.record || once.has(key)) continue;
        once.add(key);
        yield { key, lvl, path, records: [null] };
        continue;
      }
      const records = path.tlvs.filter(
        (t) => kinds.includes(t.name) && built(t, lvl, path) && meets(entry?.record, t),
      );
      if (stand?.paths?.[lvl.short]?.includes(path.id)) records.push(null);
      if (records.length) yield { key, lvl, path, records };
    }
}

// the pitch a sound's calls take of a record's field: the opener's record's, else their default
const voicing = (calls, record) => {
  const { field, else: common } = calls.find((call) => call.pitch?.field)?.pitch ?? {};
  if (!field) return null;
  const own = record?.fields?.[field];
  return Number.isInteger(own) ? { by: "record", pitch: own } : { by: "default", pitch: common };
};

const voiced = (calls, voice) =>
  calls.map((call) => (call.pitch?.field ? { ...call, pitch: voice.pitch } : call));

// an entry's calls as a place holds them: a hold of each place its number there, none where it
// names no number for the place, and a median stroke its number, each saying what it is of
export const heldIn = (entry, key) =>
  entry.calls.map(({ hold, ...call }) =>
    hold === undefined || Number.isInteger(hold)
      ? { ...call, ...(hold !== undefined && { hold }) }
      : Object.hasOwn(hold, "stroke")
        ? { ...call, hold: hold.stroke, of: "stroke" }
        : { ...call, hold: hold[key] ?? null, of: "place" },
  );

// whether a sound sounds in a bank: null where the index says neither of the bank for a call, which
// says nothing of the game, and else true where a call of it keys a tone there and false where every
// call keys none
function keys(entry, sounds, bank) {
  const held = entry.calls.flatMap(effectsOf).map((effect) => {
    const one = sounds.sounds[effect];
    return one?.in.includes(bank) ? true : one?.silent.includes(bank) ? false : null;
  });
  return held.includes(null) ? null : held.includes(true);
}

const BYTES = Array.from({ length: 256 }, (_, b) => b);

// the dice's bytes landing a call's pick on an effect given, null for a wide roll
function landing(call, on) {
  const { effect } = call;
  const ids = effect.roll ?? effect.of;
  if (effect.parted === undefined) return BYTES.filter((b) => on(ids[b % ids.length])).length;
  const [low, high] = call.before.at(-1);
  const span = Math.abs(high - low);
  if (span >= 256) return null;
  const rolled = (b) => Math.min(low, high) + (b % (span + 1));
  return BYTES.filter((b) => on(ids[rolled(b) < effect.parted ? 0 : 1])).length;
}

// where every call of a sound can land on an effect a bank keys nothing of, the bytes that do for one
function hush(entry, sounds, bank) {
  const silent = (effect) => !!sounds.sounds[effect]?.silent.includes(bank);
  if (!entry.calls.every((call) => effectsOf(call).some(silent))) return null;
  const [one, ...rest] = entry.calls;
  const bytes = rest.length ? null : landing(one, silent);
  return bytes === 0 ? null : { bytes };
}

// the place where most of a sound's records stand among some, the first of those as many
const most = (places) => places.reduce((best, p) => (p.count > best.count ? p : best));

// the recording a sound is keyed as in a bank: each of its calls' among the index's recordings
const recording = (entry, sounds, bank) =>
  entry.calls
    .flatMap(effectsOf)
    .map((effect) => sounds.sounds[effect]?.recordings.findIndex((g) => g.includes(bank)))
    .join(" ");

// each of a type's sounds as its card offers it, where the records it is made by stand: voiced in
// the level in view where they stand and its bank keys it, else in the level where most of them
// stand among those whose bank does, which it names, with the level in view named where its bank
// keys none of it, and each other recording its places' banks hold as where most of those stand;
// never in a bank the index says nothing of for one of its calls, so that a sound no bank they stand
// under keys is unplayed: on no level's sounds where every one is silent in it, and else on its way,
// as one a milestone is to bring is; with no level of its game in view, where most of them stand; a
// pitch a record's field holds the record's it is opened from, else the default its calls state
export function cardSounds(entries, sounds, levels, type, lvl, path, stand = null, record = null) {
  const key = lvl ? placeKey(lvl, path) : null;
  return entries.map((entry) => {
    const { id, label, group, map = false, alike = null, calls } = entry;
    const none = {
      id,
      label,
      group,
      map,
      alike,
      calls,
      bank: null,
      as: null,
      silent: null,
      hushed: null,
      voice: null,
      also: [],
    };
    if (entry.pending) return { ...none, unplayed: "later" };
    if (entry.calls.flatMap(effectsOf).some((effect) => !sounds.sounds[effect]))
      return { ...none, unplayed: "updated" };
    const places = placesOf(levels, sounds, type, entry, stand);
    const here = places.find((p) => p.key === key) ?? null;
    const voice = voicing(entry.calls, record);
    const held = (p) => (voice ? voiced(heldIn(entry, p.key), voice) : heldIn(entry, p.key));
    const heard = places.filter(
      (p) => keys(entry, sounds, p.bank) && held(p).every((call) => call.hold !== null),
    );
    if (!heard.length) {
      const nowhere = places.every((p) => keys(entry, sounds, p.bank) === false);
      return { ...none, unplayed: nowhere ? "nowhere" : "later" };
    }
    const at = heard.includes(here) ? here : most(heard);
    const recorded = new Map();
    for (const p of heard) {
      const as = recording(entry, sounds, p.bank);
      recorded.set(as, [...(recorded.get(as) ?? []), p]);
    }
    recorded.delete(recording(entry, sounds, at.bank));
    // a place other than the one in view is the visitor's own level only from its ender's part
    const named = (p) => (p.key === lvl?.short ? `the rest of ${lvl.name}` : p.name);
    const silent = here && at !== here && keys(entry, sounds, here.bank) === false;
    const hushed = hush(entry, sounds, at.bank);
    return {
      id,
      label,
      group,
      map,
      alike,
      calls: held(at),
      bank: at.bank,
      as: at === here ? null : named(at),
      silent: silent ? here.name : null,
      hushed: hushed && { ...hushed, in: at === here ? here.name : named(at) },
      voice,
      also: [...recorded.values()]
        .map(most)
        .map((p) => ({ bank: p.bank, name: named(p), calls: held(p) })),
      unplayed: null,
      ...(entry.quiet && { quiet: true }),
    };
  });
}

// what a record holds of each field the makers' sounds take a pitch from, which voices their list
export const voiceOf = (game, makers, record) =>
  [
    ...new Set(
      makers.flatMap((maker) =>
        cardsOf(game, maker).flatMap((entry) =>
          entry.calls.flatMap((call) => (call.pitch?.field ? [call.pitch.field] : [])),
        ),
      ),
    ),
  ]
    .map((field) => record?.fields?.[field] ?? "")
    .join(",");

// the banks whose files an offer's buttons play from, its sounds' and each other recording's, once,
// and none of a sound it has no button for
export const offerBanks = (offer) => [
  ...new Set(offer.flatMap(({ bank, also }) => [bank, ...also.map((o) => o.bank)]).filter(Boolean)),
];

// the group a card lists its sounds on their way under, after the rest
export const ON_THE_WAY = "On the way";

const seconds = (frames) => {
  const s = +(frames / LOGIC_FPS).toFixed(1);
  return `${s} ${s === 1 ? "second" : "seconds"}`;
};

// what a card says of how long the game holds a sound and how long a press does, and of one the
// game keys again how often it does and what a press plays of it, by the longest of its calls'
function holdsOf(calls) {
  const longest = (of) =>
    calls.filter((call) => Number.isInteger(call[of])).sort((a, b) => b[of] - a[of])[0];
  const held = longest("hold");
  const keyed = longest("rekey");
  const said = {
    place: (s) => `the game holds it ${s}`,
    stroke: (s) => `the game holds it for its stroke; the card holds the median stroke, ${s}`,
  };
  return [
    held &&
      (said[held.of] ?? ((s) => `the game holds it until it stops; the card holds it ${s}`))(
        seconds(held.hold),
      ),
    keyed &&
      `the game starts it again every ${seconds(keyed.every ?? keyed.rekey)}; the card plays one start, as the game ends it`,
  ];
}
// the note of a sound on no level's sounds
const NOWHERE = "Called for, but no level's sounds hold it";
// the note of a sound too quiet at the game's own level to tell from a press that plays nothing
const VERY_QUIET = "very quiet, as in the game";

// why a card's list, or a press of it, plays nothing, in the list's words for each reason
export const UNPLAYED = {
  mute: "This browser plays no sound.",
  offline: "This sound isn't on this device yet. It plays once you're back online.",
  away: "These sounds aren't on this device yet. They list once you're back online.",
  unheld: "These sounds aren't on this device yet. They play once you're back online.",
  unloaded: "This sound did not load. Press it again to try again.",
  unfiled: "This sound did not load. Press it to try again.",
  undrawable: "This sound cannot be played.",
  updated: "The map has been updated. Reload the page to hear its sounds.",
  released: "Sounds play on the release the map is built on.",
};

// what a list says where its game's index did not load, by what holds it: a card, the list or search
export const unlisted = (host) =>
  `These sounds did not load. ${host === "search" ? "Search" : `Open the ${host}`} again to try again.`;

// what a library says where its filter keeps no sound
export const UNMATCHED = "No sound by that name.";

// what an offline line adds where the device keeps no sound
export const KEEP = "“Keep the map on this device” in Settings keeps the sounds you play.";

// what an offline line adds where the device keeps sounds
export const STORE = "Downloading the game in Settings keeps all its sounds.";

// what a list says while its files are coming
export const LOADING = "Loading sounds…";

// a card's Sounds summary: how many sounds the type has in the game in hand, or none on a release
export const soundsSummary = (count, game, release = null) =>
  release ? `Sounds · none on ${release}` : `Sounds · ${count} in ${game}`;

const silentIn = (place) => `silent in ${place}, as in the game`;

// whose voice a sound takes a record's field in, the record's named for the list that shows it
const voicedIn = ({ by }, name, host) =>
  by !== "record"
    ? `in the commonest ${name} voice`
    : host === "list"
      ? `in the voice of the ${name} the card was opened from`
      : `in this ${name}'s voice`;

// a label quoted in a note, its own quotes turned single where it quotes speech
const quoted = (label) => (label.includes("“") ? `‘${label}’` : `“${label}”`);

const COUNTED = ["", "one", "two", "three", "four", "five", "six", "seven", "eight"];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

// how often the dice leave a sound silent where it is voiced, a share of their bytes said where small
function hushedIn({ in: place, bytes }) {
  const of = bytes === null ? 0 : 256 / gcd(bytes, 256);
  if (!COUNTED[of]) return `now and then silent in ${place}, as in the game`;
  const n = (bytes * of) / 256;
  return `silent in ${place} ${COUNTED[n]} ${n === 1 ? "time" : "times"} in ${COUNTED[of]}, as in the game`;
}

// the game's word for each effect of a sound's calls, once: a main table's row by its word alone,
// none for a row the game leaves unnamed, and a sequence by its name
export const wordsOf = (calls) =>
  [
    ...new Set(
      calls
        .flatMap(effectsOf)
        .map((effect) => soundId(effect))
        .filter((id) => (id?.kind === "row" && id.word !== "Empty") || id?.kind === "seq")
        .map((id) => id.word ?? id.name),
    ),
  ].join(", ");

// what a card or the list `host` names lists of what it offers, group by group and the sounds on
// their way last: each sound's button by its key, its label, the level it is voiced as in, the game's
// words for its effects, whose voice it takes and the notes beside it, the request a press of it
// makes, none for a sound unplayed, and a button for each other recording; a silence or a voice every
// sound of a group shares is said once, under its heading
export function cardList(game, type, offer, host = "card") {
  const groups = new Map();
  const later = offer.filter((sound) => sound.unplayed === "later");
  for (const sound of offer.filter((s) => s.unplayed !== "later"))
    groups.set(sound.group, [...(groups.get(sound.group) ?? []), sound]);
  if (later.length) groups.set(ON_THE_WAY, later);
  return [...groups].map(([name, sounds]) => {
    const shared = sounds.every((s) => s.silent && s.silent === sounds[0].silent);
    const voiceOf = (sound) => sound.voice && voicedIn(sound.voice, nameOf(game, type), host);
    const voiced = sounds.every((s) => s.voice && voiceOf(s) === voiceOf(sounds[0]));
    const said = [shared && silentIn(sounds[0].silent), voiced && voiceOf(sounds[0])];
    return {
      name,
      note: said.filter(Boolean).join(" · ") || null,
      sounds: sounds.map((sound) => {
        const { id, label, as, silent, hushed, map, alike, quiet, calls, bank, also, unplayed } =
          sound;
        const { voice } = sound;
        const title = wordsOf(calls);
        const like = alike && offer.find((other) => other.id === alike)?.label;
        const heard = [
          map && "heard on the map",
          quiet && VERY_QUIET,
          !shared && silent && silentIn(silent),
          hushed && hushedIn(hushed),
          !voiced && voiceOf(sound),
          ...holdsOf(calls),
          like && `sounds as ${quoted(like)} does`,
        ];
        const at = (held) => `${game} ${type} ${id} ${held}${voice ? ` ${voice.pitch}` : ""}`;
        return {
          key: unplayed ? `${game} ${type} ${id}` : at(bank),
          entry: `${type} ${id}`,
          label,
          as: as && `(as in ${as})`,
          title,
          voiced: (!unplayed && voiceOf(sound)) || null,
          notes: (unplayed === "nowhere"
            ? [NOWHERE]
            : unplayed === "updated"
              ? [UNPLAYED.updated]
              : unplayed
                ? []
                : heard
          ).filter(Boolean),
          request: unplayed ? null : { bank, calls },
          also: also.map((other) => ({
            key: at(other.bank),
            label: `Also as in ${other.name}`,
            named: `${label}, also as in ${other.name}`,
            title,
            request: { bank: other.bank, calls: other.calls },
          })),
        };
      }),
    };
  });
}

// what a card lists of several makers' lists: each one's groups in turn, and all their sounds on
// their way after the rest
export function cardLists(lists) {
  const later = lists.flat().filter((group) => group.name === ON_THE_WAY);
  return [
    ...lists.flat().filter((group) => group.name !== ON_THE_WAY),
    ...(later.length
      ? [{ name: ON_THE_WAY, note: null, sounds: later.flatMap((group) => group.sounds) }]
      : []),
  ];
}
