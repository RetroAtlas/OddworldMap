// What the SPU makes of a sample body and a pitch, in the integers it keeps, and what a browser
// plays of a body along a line.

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
export const FASTEST = 0x3fff; // the step a pitch is held to
const SHORT = 12; // how many samples before a body's last a voice's end is taken up
// the frames a grid holds past its last, of silence or of the lap a loop goes on with, which are all
// a browser's line reads past it
const PAD = 2;
const LAPS = 8; // the laps a body that goes round is decoded through for one that comes again
export const HERTZ = 44100; // the frames a second the SPU gives, and a grid is to be played at
// an envelope's phases
export const ATTACK = 0,
  DECAY = 1,
  SUSTAIN = 2,
  RELEASE = 3;
export const LOUDEST = 0x7fff; // the level an envelope rises to
const SLOWED = 0x6000; // the level past which an exponential rise slows
const COUNTED = 0x8000; // what a step's counter comes to, by its gain a sample
export const QUIET = 2; // the frames a voice is drawn at no level before its envelope's first step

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

// the samples a body that goes round comes again between, as a voice decodes it: the first of the
// earliest lap a later one is, sample for sample, and that later one's first; null for one that ends
export function again(body) {
  const form = shape(body);
  if (!form.repeat) return null;
  const back = SAMPLES * form.start,
    lap = SAMPLES * (form.end + 1) - back;
  const source = stream(body);
  for (let at = 0; at < back; at++) source.next();
  const laps = [];
  for (let later = 0; later < LAPS; later++) {
    const drawn = Int16Array.from({ length: lap }, () => source.next().value);
    const earlier = laps.findIndex((held) => held.every((sample, at) => sample === drawn[at]));
    if (earlier >= 0) return [back + earlier * lap, back + later * lap];
    laps.push(drawn);
  }
  throw new Error(`a body that goes round and comes again within no ${LAPS} laps`);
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

// the frame a voice of a body at a pitch is silent from, or null where the body goes round
export function silentFrom(body, pitch) {
  const form = shape(body);
  return form.repeat ? null : ends(SAMPLES * (form.end + 1), pitch);
}

// a voice's frames at a pitch, before its level: as far as its end, or as many as asked
export function voice(body, pitch, frames = null) {
  const last = silentFrom(body, pitch);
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

// a body's voice at so many frames to a sample, as parts of one: what a browser plays along a line,
// to its end or, of one that goes round, to the sample it comes again at
export function grid(body, finer) {
  if (!(Number.isInteger(finer) && finer > 0 && Number.isInteger(0x1000 / finer)))
    throw new Error(`${finer} frames to a sample is no pitch a voice is drawn at`);
  const round = again(body);
  const frames = voice(body, 0x1000 / finer, round && finer * round[1] + PAD);
  const out = new Float32Array(frames.length + (round ? 0 : PAD));
  for (let at = 0; at < frames.length; at++) out[at] = frames[at] / 0x8000;
  return out;
}

// [what a step of a phase adds to the level, the samples between steps], or null for all ones
export function rate(adsr1, adsr2, phase, level) {
  let shift, field, exponential, falls;
  if (phase === ATTACK)
    [shift, field, exponential, falls] = [adsr1 >> 10, adsr1 >> 8, adsr1 >> 15, 0];
  else if (phase === DECAY) [shift, field, exponential, falls] = [(adsr1 >> 4) & 15, 0, 1, 1];
  else if (phase === SUSTAIN)
    [shift, field, exponential, falls] = [adsr2 >> 8, adsr2 >> 6, adsr2 >> 15, adsr2 >> 14];
  else [shift, field, exponential, falls] = [adsr2, 0, adsr2 >> 5, 1];
  [shift, field, exponential, falls] = [shift & 31, field & 3, exponential & 1, falls & 1];
  if (shift === 31 && (field === 3 || phase === RELEASE)) return null;
  let by = (falls ? field - 8 : 7 - field) << Math.max(0, 11 - shift);
  let gain = COUNTED >> Math.max(0, shift - 11);
  if (exponential && !falls && level > SLOWED) {
    if (shift < 10) by >>= 2;
    else if (shift > 10) gain >>= 2;
    else [by, gain] = [by >> 1, gain >> 1];
  } else if (exponential && falls) by = (by * level) >> 15;
  return [by, Math.floor(COUNTED / Math.max(gain, 1))];
}

// a voice's envelope as a key-on leaves it, the clock every voice's steps fall by at `clock`
export const newEnvelope = (adsr1, adsr2, clock = 0) => ({
  adsr1,
  adsr2,
  clock,
  phase: ATTACK,
  level: 0,
});

// the release from the next sample, whatever the phase
export function keyOff(held) {
  held.phase = RELEASE;
}

// a body's end without repeat: the level none, and the release
export function mute(held) {
  held.phase = RELEASE;
  held.level = 0;
}

// so many samples on, as many single ones come to: [samples run, level] at each step that moves it
export function run(held, samples) {
  const out = [];
  let done = 0;
  while (done < samples) {
    if (held.phase === ATTACK && held.level === LOUDEST) held.phase = DECAY;
    const stepped = rate(held.adsr1, held.adsr2, held.phase, held.level);
    if (stepped === null) break;
    const [by, period] = stepped;
    const ahead = (((-held.clock % period) + period) % period) + 1;
    if (done + ahead > samples) break;
    done += ahead;
    held.clock += ahead;
    const [phase, level] = [held.phase, held.level];
    held.level = Math.max(0, Math.min(LOUDEST, held.level + by));
    if (held.phase === DECAY && held.level < ((held.adsr1 & 15) + 1) << 11) held.phase = SUSTAIN;
    if (held.phase === phase && held.level === level) break;
    if (held.level !== level) out.push([done, held.level]);
  }
  held.clock += samples - done;
  return out;
}

// a sample on: the level after it
export function tick(held) {
  run(held, 1);
  return held.level;
}

// the level each of a voice's frames is drawn at; a key-off at `off` and a mute at `end` precede it
export function envelope(adsr1, adsr2, frames, clock = 0, off = null, end = null) {
  const held = newEnvelope(adsr1, adsr2, clock);
  const out = new Uint16Array(frames);
  const marks = [...new Set([off, end])].filter((at) => at !== null && at >= 0 && at < frames);
  let frame = 0;
  for (const until of [...marks.sort((a, b) => a - b), frames]) {
    const from = Math.max(frame, QUIET);
    if (until > from) {
      let level = held.level,
        filled = from;
      for (const [done, next] of run(held, until - from)) {
        out.fill(level, filled, from + done - 1);
        [filled, level] = [from + done - 1, next];
      }
      out.fill(level, filled, until);
    }
    frame = until;
    if (frame === end) mute(held);
    else if (frame === off) keyOff(held);
  }
  return out;
}

// a frame's sample at the level its voice's envelope stands at, of 0x8000
export const levelled = (sample, level) => (sample * level) >> 15;

export const LONGEST = 60 * HERTZ; // the frames a voice that goes round is followed for to its none

// the frames a voice sounds until its body ends or its envelope comes to none, or null for neither
export function lasting(body, pitch, adsr1, adsr2, off = null) {
  const end = silentFrom(body, pitch);
  const last = end ?? LONGEST;
  const held = newEnvelope(adsr1, adsr2);
  if (off !== null && off < QUIET) keyOff(held);
  let frame = QUIET,
    level = 0;
  for (const until of off === null || off < QUIET || off >= last ? [last] : [off, last]) {
    for (const [done, next] of run(held, until - frame)) {
      if (!next && level) return frame + done - 1;
      level = next;
    }
    frame = until;
    if (frame === off) keyOff(held);
  }
  return end;
}

// a voice's frames at a pitch at its envelope's levels, muted on the frame a voice that ends goes silent
export function heard(body, pitch, adsr1, adsr2, frames = null, clock = 0, off = null) {
  const drawn = voice(body, pitch, frames);
  const end = silentFrom(body, pitch);
  const levels = envelope(adsr1, adsr2, drawn.length, clock, off, end);
  return drawn.map((sample, at) => levelled(sample, levels[at]));
}
