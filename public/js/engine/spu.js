// What the SPU makes of a sample body and a pitch, how each game voices an effect's row, and which
// voice of the library's a tone is given.

import { SOUND_GRID } from "../config.js";

const BLOCK = 16; // the bytes of a body's block
const SAMPLES = 28; // the samples a block holds
// a block's flags: a voice ends on it, goes round from it, is to come back to it
const END = 1,
  REPEAT = 2,
  START = 4;
// what a filter takes of the sample before and of the one before that, in 64ths
const FILTERS = [
  [0, 0],
  [60, 0],
  [115, -52],
  [98, -55],
  [122, -60],
];
const DEEPEST = 12; // the greatest shift a nibble is moved down whole by
const FASTEST = 0x3fff; // the step a pitch is held to
const SHORT = 12; // how many samples before a body's last a voice's end is taken up
const PAD = 2; // the frames of silence a grid ends on, past which a browser's line reads none
export const HERTZ = 44100; // the frames a second the SPU gives, and a grid is to be played at

// the interpolator's table, by which a frame's four samples are weighed
const GAUSS = [
  -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1,
  2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 7, 7, 8, 9, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22,
  24, 25, 27, 28, 30, 32, 33, 35, 37, 39, 41, 44, 46, 48, 51, 53, 56, 58, 61, 64, 67, 70, 73, 77,
  80, 84, 87, 91, 95, 99, 103, 107, 111, 116, 120, 125, 130, 135, 140, 145, 150, 156, 161, 167, 173,
  179, 186, 192, 199, 205, 212, 219, 227, 234, 242, 250, 257, 266, 274, 283, 291, 300, 309, 319,
  328, 338, 348, 358, 369, 379, 390, 401, 412, 424, 436, 448, 460, 473, 485, 498, 512, 525, 539,
  553, 567, 582, 597, 612, 627, 643, 659, 675, 692, 708, 726, 743, 761, 779, 797, 816, 835, 854,
  874, 894, 914, 935, 956, 977, 999, 1020, 1043, 1066, 1089, 1112, 1136, 1160, 1184, 1209, 1234,
  1260, 1286, 1312, 1339, 1366, 1394, 1422, 1450, 1479, 1508, 1537, 1567, 1598, 1628, 1660, 1691,
  1723, 1756, 1789, 1822, 1856, 1890, 1924, 1959, 1995, 2031, 2067, 2104, 2141, 2179, 2217, 2256,
  2295, 2334, 2374, 2415, 2456, 2497, 2539, 2582, 2624, 2668, 2712, 2756, 2801, 2846, 2892, 2938,
  2985, 3032, 3079, 3128, 3176, 3225, 3275, 3325, 3376, 3427, 3479, 3531, 3584, 3637, 3691, 3745,
  3799, 3855, 3910, 3967, 4023, 4081, 4138, 4197, 4255, 4315, 4374, 4435, 4495, 4557, 4619, 4681,
  4744, 4807, 4871, 4935, 5000, 5065, 5131, 5197, 5264, 5332, 5399, 5468, 5536, 5606, 5676, 5746,
  5817, 5888, 5959, 6032, 6104, 6177, 6251, 6325, 6400, 6475, 6550, 6626, 6702, 6779, 6856, 6934,
  7012, 7091, 7170, 7249, 7329, 7409, 7490, 7571, 7653, 7735, 7817, 7900, 7983, 8066, 8150, 8234,
  8319, 8404, 8489, 8575, 8661, 8748, 8834, 8922, 9009, 9097, 9185, 9273, 9362, 9451, 9541, 9630,
  9720, 9811, 9901, 9992, 10083, 10174, 10266, 10358, 10450, 10542, 10635, 10727, 10820, 10913,
  11007, 11100, 11194, 11288, 11382, 11476, 11571, 11665, 11760, 11855, 11950, 12045, 12140, 12236,
  12331, 12427, 12522, 12618, 12714, 12809, 12905, 13001, 13097, 13193, 13289, 13385, 13481, 13577,
  13673, 13769, 13865, 13961, 14056, 14152, 14248, 14343, 14439, 14534, 14630, 14725, 14820, 14915,
  15010, 15104, 15199, 15293, 15387, 15481, 15575, 15669, 15762, 15855, 15948, 16041, 16133, 16226,
  16317, 16409, 16500, 16592, 16682, 16773, 16863, 16953, 17042, 17131, 17220, 17308, 17396, 17484,
  17571, 17658, 17744, 17830, 17916, 18001, 18086, 18170, 18254, 18337, 18420, 18502, 18584, 18665,
  18746, 18826, 18905, 18985, 19063, 19141, 19219, 19295, 19372, 19447, 19522, 19597, 19671, 19744,
  19816, 19888, 19959, 20030, 20100, 20169, 20238, 20306, 20373, 20439, 20505, 20570, 20634, 20698,
  20760, 20822, 20884, 20944, 21004, 21063, 21121, 21178, 21235, 21290, 21345, 21399, 21452, 21505,
  21556, 21607, 21657, 21706, 21754, 21801, 21848, 21893, 21938, 21982, 22025, 22066, 22107, 22148,
  22187, 22225, 22262, 22299, 22334, 22369, 22402, 22435, 22467, 22498, 22527, 22556, 22584, 22611,
  22637, 22662, 22686, 22709, 22731, 22752, 22772, 22791, 22809, 22826, 22842, 22857, 22872, 22885,
  22897, 22908, 22918, 22927, 22935, 22942, 22948, 22953, 22957, 22960, 22962, 22963,
];

const held = (sample) => Math.max(-0x8000, Math.min(0x7fff, sample));

// the 28 samples of the block at a place in a body, after the two before it, the later first
function block(body, at, old, older) {
  const shift = body[at] & 15;
  const [near, far] = FILTERS[body[at] >> 4] ?? FILTERS[0];
  const out = [];
  for (let n = 0; n < SAMPLES; n++) {
    const nibble = (body[at + 2 + (n >> 1)] >> (4 * (n & 1))) & 15;
    const signed = nibble & 8 ? nibble - 16 : nibble;
    // past the deepest shift a nibble's top bit alone is read, moved down eight
    const sample = shift > DEEPEST ? (nibble & 8 ? -0x80 : 0) : (signed << 12) >> shift;
    // a bit is kept under each of the filter's products and dropped from their sum
    out.push(held(sample + ((((old * near) >> 5) + ((older * far) >> 5)) >> 1)));
    older = old;
    old = out[n];
  }
  return out;
}

// the block a voice ends a body on, whether it goes round from there, and the block it goes back to
export function shape(body) {
  let start = null;
  for (let at = 0; at < Math.floor(body.length / BLOCK); at++) {
    const flags = body[BLOCK * at + 1];
    if (flags & ~(END | REPEAT | START))
      throw new Error(`a block flagged ${flags}, of which only the low three bits are known`);
    if (flags & START) start = at;
    if (!(flags & END)) continue;
    if (flags & REPEAT && start === null)
      throw new Error("a body that goes round to no block of its own");
    return { end: at, repeat: (flags & REPEAT) !== 0, start };
  }
  throw new Error("a body with no end, past which a voice plays whatever lies after it");
}

// a body's samples as a voice decodes them from a still filter, round its loop without end
export function* stream(body) {
  const form = shape(body);
  let old = 0,
    older = 0;
  for (let at = 0; ;) {
    const samples = block(body, BLOCK * at, old, older);
    old = samples[SAMPLES - 1];
    older = samples[SAMPLES - 2];
    yield* samples;
    if (at !== form.end) at++;
    else if (form.repeat) at = form.start;
    else return;
  }
}

// a body's samples through the block it ends on, and the sample a loop goes back to, or null
export function decode(body) {
  const form = shape(body);
  const samples = new Int16Array(SAMPLES * (form.end + 1));
  const source = stream(body);
  for (let at = 0; at < samples.length; at++) samples[at] = source.next().value;
  return { samples, loop: form.repeat ? SAMPLES * form.start : null };
}

// the interpolator's sample of four of a body's, the oldest first, at an index of 256 to a sample
export const gauss = (oldest, older, old, newest, index) =>
  (((GAUSS[0xff - index] * oldest) >> 14) +
    ((GAUSS[0x1ff - index] * older) >> 14) +
    ((GAUSS[0x100 + index] * old) >> 14) +
    ((GAUSS[index] * newest) >> 14)) >>
  1;

// what a pitch adds to a voice's counter a frame, 0x1000 being a sample
export const step = (pitch) => Math.min(pitch & 0xffff, FASTEST);

// [the last of the four samples a frame is drawn from, the frame's index into the table]
export function place(frame, pitch) {
  const counter = frame * step(pitch);
  return [3 + Math.floor(counter / 0x1000), Math.floor(counter / 16) & 0xff];
}

// the frame a voice is silent from where its body ends on the last of so many samples
export function ends(samples, pitch) {
  const by = step(pitch);
  return by ? Math.ceil(((samples - SHORT) * 0x1000) / by) + 1 : null;
}

// a voice's frames at a pitch, before its level: as far as its end, or as many as asked
export function voice(body, pitch, frames = null) {
  const form = shape(body);
  const last = form.repeat ? null : ends(SAMPLES * (form.end + 1), pitch);
  if (frames === null) {
    if (last === null) throw new Error("a voice that never ends, asked for all its frames");
    frames = last;
  }
  const source = stream(body),
    decoded = [],
    out = new Int16Array(frames);
  for (let frame = 0; frame < (last === null ? frames : Math.min(frames, last)); frame++) {
    const [newest, index] = place(frame, pitch);
    while (decoded.length <= newest) decoded.push(source.next().value);
    const [oldest, older, old] = [decoded[newest - 3], decoded[newest - 2], decoded[newest - 1]];
    out[frame] = gauss(oldest, older, old, decoded[newest], index);
  }
  return out;
}

// a body's voice at so many frames to a sample, as parts of one: what a browser plays along a line
export function grid(body, finer = SOUND_GRID) {
  if (!(Number.isInteger(finer) && finer > 0 && Number.isInteger(0x1000 / finer)))
    throw new Error(`${finer} frames to a sample is no pitch a voice is drawn at`);
  const frames = voice(body, 0x1000 / finer);
  const out = new Float32Array(frames.length + PAD);
  for (let at = 0; at < frames.length; at++) out[at] = frames[at] / 0x8000;
  return out;
}

// what a player holds a side between
const QUIET = 10,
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
  AO: { signed: false, least: QUIET, given: false, squared: true },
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
export const clamp = (volume, least = QUIET) =>
  volume < least ? least : volume >= LOUD ? LOUD : volume;

// two thirds of a volume, cut toward zero
export const thirds = (volume) => ((2 * volume) / 3) | 0;

// [the volume, the pan] the library makes of two sides
export function balance(left, right) {
  if (left === right) return [left, CENTRE];
  if (right < left) return [left, Math.floor((right * 64) / left)];
  return [right, 127 - Math.floor((left * 64) / right)];
}

// off the table the console reads what its executable holds there, which no index carries
function half(place) {
  if (!(place >= 0 && place < PITCHES.length))
    throw new Error(`a pitch read ${place} halves off its table`);
  return PITCHES[place];
}

const whole = (steps) => Math.trunc(steps / 12);

// a half moved from the table's octave, the fifth, to the one a count of semitones lies in
function raised(word, steps) {
  const by = whole(steps) - 5;
  // the processor takes a shift's count by its low five bits, as the shifts here do
  return by > 0 ? (word << by) & 0xffff : word >> -by;
}

// the pitch a game keys a tone at
export function pitch(game, note, tone) {
  const steps = signed(game, note) + MIDDLE - signed(game, tone.centre);
  const shift = signed(game, tone.shift);
  const sixteenths = Math.min(((shift < 0 ? shift + 7 : shift) >>> 3) & 0xffff, STEPS - 1);
  return raised(half((steps - 12 * whole(steps)) * STEPS + sixteenths), steps);
}

// the pitch a voice of a tone is changed to: a note and 128ths of a semitone above it
export function repitch(note, fine, tone) {
  const sixteenths = ((fine & 0xffff) + tone.shift) >> 3;
  const carry = sixteenths >= STEPS ? 1 : 0;
  const steps = s16(note + MIDDLE - tone.centre + carry);
  return raised(half((steps - 12 * whole(steps)) * STEPS + sixteenths - STEPS * carry), steps);
}

// [the semitones, the 128ths of one above them] of a pitch in 128ths of a semitone
export const bend = (to) => (to >= 0 ? [to >> 7, to & 127] : [~(-to >> 7), (to - 1) & 127]);

// [the left, the right] a game keys a tone's voice at, its bank and program whole and centred
export function sides(game, volume, pan, tone) {
  // whole, the fullest being 127 times 129
  const level = (signed(game, volume) * FULL) / WHOLE;
  const through = level * WHOLE * signed(game, tone.volume);
  let left = Math.floor((through >>> 0) / (WHOLE * WHOLE)),
    right = left;
  for (const across of [tone.pan, pan]) {
    if (across < CENTRE) right = Math.floor((right * across) / (CENTRE - 1));
    else left = Math.floor(((left * (127 - across)) >>> 0) / (CENTRE - 1));
  }
  const kept = build(game).squared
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
function voiced(game, row, bank, [loud, pan], to) {
  const [semitones, fine] = to === null ? [0, 0] : bend(s16(to));
  return tones(row, bank).map((tone) => {
    const [left, right] = sides(game, loud, pan, tone);
    const struck = pitch(game, row.note, tone);
    return {
      file: tone.file,
      pitch: to === null ? struck : repitch(row.note + semitones, fine, tone),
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
  return voiced(game, row, bank, balance(side, side), to);
}

// the voices the player at two sides of an index's game keys of a sound in a bank, by the bank's
// file, each side held between 10 and 127 in either game, and changed to a pitch, or none
export function keyedSides(sounds, effect, bank, left, right, to = null) {
  const { game } = sounds;
  build(game);
  if (!Object.hasOwn(sounds.sounds, effect)) return [];
  const held = balance(clamp(s16(left)), clamp(s16(right)));
  return voiced(game, sounds.sounds[effect], bank, held, to);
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

const idle = () => ({ on: false, level: 0, priority: 0, age: VOICES });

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

// the place of the voice a pool gives a tone of a priority, keyed on, or null: the first off and
// silent, else of those that rank no higher the lowest in priority, then in level, then the oldest
export function allot(kept, priority) {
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
  Object.assign(given, { on: true, level: SOUNDING, priority: read, age: 0 });
  const place = kept.voices.indexOf(given);
  kept.silent = kept.silent.map((seen) => seen & ~(1 << place));
  return place;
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
