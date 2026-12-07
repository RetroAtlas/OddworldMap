// How each game voices an effect's row, a note with no row and a sequence's note, which voice of the
// library's a tone is given, and what a browser plays of a voice.

import { SOUND_GRID } from "../config.js";
import { FASTEST, HERTZ } from "./spu.js";

// what a player holds a side between
const SOFT = 10,
  LOUD = 127;
const WHOLE = 127; // a volume that lowers nothing
const CENTRE = 64; // the pan of two sides alike, from the left's 0 to the right's 127
const FULL = 0x3fff; // a side at its fullest
const MIDDLE = 60; // the note a tone sounds its centre at
const STEPS = 16; // the halves of the pitch table to a semitone
const REVERB = 4; // the bit of a tone's mode that sends its voice to the reverb

// the pitch a note sounds at over an octave, a sixteenth of a semitone a half
const PITCHES = Array.from({ length: 12 * STEPS }, (_, place) =>
  Math.floor(0x1000 * 2 ** (place / (12 * STEPS))),
);

// what a game's build of the sound library has apart from the other's
const BUILDS = {
  AO: { signed: false, least: SOFT, given: false, squared: true },
  AE: { signed: true, least: 1, given: true, squared: false },
};

function build(game) {
  if (!Object.hasOwn(BUILDS, game))
    throw new Error(`${game}'s is no build of the library the port knows`);
  return BUILDS[game];
}

const s16 = (value) => (value << 16) >> 16;

// a byte where the builds part in reading it
const signed = (game, byte) => (build(game).signed ? (byte << 24) >> 24 : byte & 0xff);

// a volume as a player hands it on, held from the least it takes
export const clamp = (volume, least = SOFT) =>
  volume < least ? least : volume >= LOUD ? LOUD : volume;

// two thirds of a volume, cut toward zero
export const thirds = (volume) => ((2 * volume) / 3) | 0;

// [the volume, the pan] the library makes of two sides
export function balance(left, right) {
  if (left === right) return [left, CENTRE];
  if (right < left) return [left, Math.floor((right * 64) / left)];
  return [right, 127 - Math.floor((left * 64) / right)];
}

// off the table the console reads what its executable holds there, as an index carries it by place
function half(place, around) {
  if (place >= 0 && place < PITCHES.length) return PITCHES[place];
  const word = around?.[place];
  if (word === undefined) throw new Error(`a pitch read ${place} halves off its table`);
  return word;
}

const whole = (steps) => Math.trunc(steps / 12);

// a half moved from the table's octave, the fifth, to the one a count of semitones lies in
function raised(word, steps) {
  const by = whole(steps) - 5;
  // the processor takes a shift's count by its low five bits, as the shifts here do
  return by > 0 ? (word << by) & 0xffff : word >> -by;
}

// the pitch a game keys a tone at, off the table reading the executable's words around it
export function pitch(game, note, tone, around = null) {
  const steps = signed(game, note) + MIDDLE - signed(game, tone.centre);
  const shift = signed(game, tone.shift);
  const sixteenths = Math.min(((shift < 0 ? shift + 7 : shift) >>> 3) & 0xffff, STEPS - 1);
  return raised(half((steps - 12 * whole(steps)) * STEPS + sixteenths, around), steps);
}

// the pitch a voice of a tone is changed to: a note and 128ths of a semitone above it
export function repitch(note, fine, tone, around = null) {
  const sixteenths = ((fine & 0xffff) + tone.shift) >> 3;
  const carry = sixteenths >= STEPS ? 1 : 0;
  const steps = s16(note + MIDDLE - tone.centre + carry);
  return raised(
    half((steps - 12 * whole(steps)) * STEPS + sixteenths - STEPS * carry, around),
    steps,
  );
}

// [the semitones, the 128ths of one above them] of a pitch in 128ths of a semitone
export const bend = (to) => (to >= 0 ? [to >> 7, to & 127] : [~(-to >> 7), (to - 1) & 127]);

// [the left, the right] a game keys a tone's voice at, its bank and program whole and centred, a
// sequence's note through the sequence's two volumes and squared in either game
export function sides(game, volume, pan, tone, two = null) {
  // whole, the fullest being 127 times 129
  const level = (signed(game, volume) * FULL) / WHOLE;
  const through = level * WHOLE * signed(game, tone.volume);
  const own = Math.floor((through >>> 0) / (WHOLE * WHOLE));
  let [left, right] = two
    ? two.map((side) => Math.floor(((own * side) >>> 0) / WHOLE))
    : [own, own];
  for (const across of [tone.pan, pan]) {
    if (across < CENTRE) right = Math.floor((right * across) / (CENTRE - 1));
    else left = Math.floor(((left * (127 - across)) >>> 0) / (CENTRE - 1));
  }
  const kept =
    build(game).squared || two
      ? (side) => Math.floor(((side * side) >>> 0) / FULL) & 0xffff
      : (side) => side & 0xffff;
  return [kept(left), kept(right)];
}

// the word the SPU's main volume is set to by the volume the game hands the library
export const main = (volume) => (volume * 129) & 0x7fff;

// the samples a second a voice is played at, by its pitch
export const rate = (word) => (Math.min(word, FASTEST) * HERTZ) / 0x1000;

// what a side or a main volume multiplies a sample by
export function gain(word) {
  if (!(word >= 0 && word <= FULL)) throw new Error(`${word} is no fixed volume`);
  return word / 0x4000;
}

// the tones a row keys in a bank, by its file, in the key-on's order
export const tones = (row, bank) =>
  bank?.keys[`${row.program}/${row.note}`]?.map((at) => bank.tones[at]) ?? [];

// a row's own volume, as its game's build reads it
const own = (game, row) => (build(game).signed ? signed(game, row.volume) : row.volume);

// the volume a call of an index's game asks its player for of a sound, for an object drawn at half
// scale or not
export function asked(sounds, effect, volume, half) {
  const { game } = sounds;
  const { given } = build(game);
  if (!Object.hasOwn(sounds.sounds, effect)) return volume;
  const row = sounds.sounds[effect];
  // a call lowers the row's own volume alone, or a volume it is given too
  if (!given) return !(volume & 0xffff) && half ? thirds(own(game, row)) : volume;
  const stands = volume & 0xffff ? volume : own(game, row);
  return half ? thirds(s16(stands)) : stands;
}

// two thirds of each side the game's call at two sides is handed, for an object drawn at half scale
export const askedSides = (left, right, half) =>
  half ? [thirds(s16(left)), thirds(s16(right))] : [left, right];

// the voices a player of an index's game keys of a row in a bank, by the bank's file, at the volume
// and the pan two sides come to and changed to a pitch, or none
function voiced({ game, around }, row, bank, [loud, pan], to) {
  const [semitones, fine] = to === null ? [0, 0] : bend(s16(to));
  return tones(row, bank).map((tone) => {
    const [left, right] = sides(game, loud, pan, tone);
    const struck = pitch(game, row.note, tone, around);
    return {
      file: tone.file,
      pitch: to === null ? struck : repitch(row.note + semitones, fine, tone, around),
      left,
      right,
      adsr1: tone.adsr1,
      adsr2: tone.adsr2,
      reverb: (tone.mode & REVERB) !== 0,
      priority: tone.priority,
    };
  });
}

// the voices the mono player of an index's game keys of a sound in a bank, by the bank's file, at a
// volume and changed to a pitch, or none
export function keyed(sounds, effect, bank, volume, to = null) {
  const { game } = sounds;
  const { least } = build(game);
  if (!Object.hasOwn(sounds.sounds, effect)) return [];
  const row = sounds.sounds[effect];
  const side = clamp(s16(volume & 0xffff ? volume : own(game, row)), least);
  return voiced(sounds, row, bank, balance(side, side), to);
}

// the voices the player at two sides of an index's game keys of a sound in a bank, by the bank's
// file, each side held between 10 and 127 in either game, and changed to a pitch, or none
export function keyedSides(sounds, effect, bank, left, right, to = null) {
  const { game } = sounds;
  build(game);
  if (!Object.hasOwn(sounds.sounds, effect)) return [];
  const held = balance(clamp(s16(left)), clamp(s16(right)));
  return voiced(sounds, sounds.sounds[effect], bank, held, to);
}

// the voices the player of a note with no row keys of it in a bank, its volume held from 10 in both
export function keyedLone(sounds, bank, { program, note }, volume, to = null) {
  build(sounds.game);
  const side = clamp(s16(volume));
  return voiced(sounds, { program, note }, bank, balance(side, side), to);
}

// the voices the library's key-on of a sequence's note keys in a bank of an index's game, by the
// bank's file, at its velocity times its channel's volume and its channel's pan, none at no velocity
export function keyedNote(sounds, bank, { program, note, velocity, pan, channel, left, right }) {
  const { game } = sounds;
  build(game);
  if (!(velocity & 0xffff)) return [];
  const volume = Math.trunc(((velocity & 0xffff) * s16(channel)) / WHOLE) & 0xff;
  const two = [left & 0xffff, right & 0xffff];
  return tones({ program, note }, bank).map((tone) => {
    const [l, r] = sides(game, volume, pan & 0xff, tone, two);
    return {
      file: tone.file,
      pitch: pitch(game, note, tone, sounds.around),
      left: l,
      right: r,
      adsr1: tone.adsr1,
      adsr2: tone.adsr2,
      reverb: (tone.mode & REVERB) !== 0,
      priority: tone.priority,
    };
  });
}

// what a browser plays of a voice: its grid's speed and each side's gain, the game's main volume in
export function sounded(voice, volume, finer = SOUND_GRID) {
  const over = gain(main(volume));
  return {
    rate: rate(voice.pitch) / rate(0x1000 / finer),
    left: gain(voice.left) * over,
    right: gain(voice.right) * over,
  };
}

const VOICES = 24; // the voices the library is set up with
const ROUND = 16; // the blanks the library counts to a round
export const SOUNDING = 0x7fff; // the level a voice is taken to stand at as it is keyed
export const EFFECT = 0x21; // the kind of voice the library's own key-on keys, an effect's
const UNKEYED = -1; // the kind of voice the voices' set-up leaves

const idle = () => ({
  on: false,
  level: 0,
  priority: 0,
  age: VOICES,
  kind: UNKEYED,
  program: 0,
  note: 0,
});

// the voices of an index's game as the library's set-up leaves them, for a caller to keep
export function pool(sounds) {
  build(sounds.game);
  return {
    game: sounds.game,
    reserved: 0, // the voices kept from the library, a bit each
    turn: 1, // the place of the round the last blank fell at
    silent: new Array(ROUND).fill(0), // the voices found silent at each blank of the round
    voices: Array.from({ length: VOICES }, idle),
  };
}

// the place of the voice a pool gives a tone of a priority, keyed on under a kind, a program and a
// note, or null: the first off and silent, else of those that rank no higher the lowest in priority,
// then in level, then the oldest
export function allot(kept, priority, keyed = { kind: EFFECT }) {
  const read = signed(kept.game, priority);
  const free = kept.voices.filter((_, place) => !((kept.reserved >> place) & 1));
  let given = null,
    bar = read & 0xffff,
    low = 0xffff,
    oldest = 0;
  for (const voice of free) {
    if (!voice.on && !voice.level) {
      given = voice;
      break;
    }
    if (voice.priority < bar)
      [given, bar, low, oldest] = [voice, voice.priority & 0xffff, voice.level, voice.age];
    else if (voice.priority === bar) {
      if (voice.level < low) [given, low, oldest] = [voice, voice.level, voice.age];
      else if (voice.level === low && oldest < s16(voice.age))
        [given, oldest] = [voice, s16(voice.age)];
    }
  }
  if (!given) return null;
  for (const voice of free) voice.age = (voice.age + 1) & 0xffff;
  const { kind, program = 0, note = 0 } = keyed;
  Object.assign(given, { on: true, level: SOUNDING, priority: read, age: 0, kind: s16(kind) });
  Object.assign(given, { program: s16(program), note });
  const place = kept.voices.indexOf(given);
  kept.silent = kept.silent.map((seen) => seen & ~(1 << place));
  return place;
}

// the library's key-off of a voice by its place, which the blanks let go once silent, or -1 past them
export function off(kept, place) {
  if ((place & 0xffff) >= VOICES) return -1;
  kept.voices[place & 0xffff].on = false;
  return 0;
}

// the library's key-off of a note, every voice keyed under its kind, program and note: the places
export function offNote(kept, kind, program, note) {
  const keyed = (voice) =>
    voice.kind === s16(kind) && voice.program === s16(program) && voice.note === (note & 0xffff);
  return offEvery(kept, keyed);
}

// the library's key-off of a sequence's voices, every voice keyed under its kind: the places
export const offKind = (kept, kind) => offEvery(kept, (voice) => voice.kind === s16(kind));

function offEvery(kept, keyed) {
  const out = [];
  kept.voices.forEach((voice, place) => {
    if (!((kept.reserved >> place) & 1) && keyed(voice)) {
      voice.on = false;
      out.push(place);
    }
  });
  return out;
}

// the game's stop of the voices of a mask, each keyed off by its place
export function stop(kept, mask) {
  for (let place = 0; place < VOICES; place++) if ((mask >> place) & 1) off(kept, place);
}

// a vertical blank of a pool's, handed the level each voice stands at: a voice found silent at each
// of a round's places but its last is let go
export function blank(kept, levels) {
  kept.turn = (kept.turn + 1) % ROUND;
  kept.silent[kept.turn] = 0;
  kept.voices.forEach((voice, place) => {
    voice.level = levels[place];
    if (!voice.level) kept.silent[kept.turn] |= 1 << place;
  });
  const spent = kept.silent.slice(0, ROUND - 1).reduce((all, seen) => all & seen);
  kept.voices.forEach((voice, place) => {
    if ((spent >> place) & 1) voice.on = false;
  });
}
