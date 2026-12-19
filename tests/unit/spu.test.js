import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { SOUND_GRID } from "../../public/js/config.js";
import {
  RELEASE,
  again,
  decode,
  ends,
  envelope,
  gauss,
  grid,
  heard,
  keyOff,
  lasting,
  levelled,
  mute,
  newEnvelope,
  place,
  rate,
  run,
  shape,
  step,
  stream,
  tick,
  voice,
} from "../../public/js/engine/spu.js";

const site = new URL("../../public/", import.meta.url);
const shipped = (file) => new Uint8Array(readFileSync(new URL(file, site)));
// the model's runs the port is held to, a file tools/spu_trace.py writes
const RUNS = JSON.parse(
  readFileSync(new URL("../fixtures/spu-runs.json", import.meta.url), "utf8"),
);
// the SHA-1 of samples as sixteen bits each, the low byte first
const digest = (samples) =>
  createHash("sha1")
    .update(new Uint8Array(Int16Array.from(samples).buffer))
    .digest("hex");

// the bodies the model's file makes up, by name
const OWN = Object.fromEntries(
  Object.entries(RUNS.bodies).map(([name, hex]) => [name, new Uint8Array(Buffer.from(hex, "hex"))]),
);
const { FILTERS, HELD, WAVE, ONCE, OPENS } = OWN;
// a body of blocks of no sound, each flagged as given
const flagged = (...flags) =>
  new Uint8Array(flags.flatMap((flag) => [0, flag, ...new Array(14).fill(0)]));
const taken = (held, count) => {
  const source = stream(held);
  return Array.from({ length: count }, () => source.next().value);
};
// what the model's words for a voice asked whole that goes round hold
const NEVER = new RegExp(RUNS.never);

// [file, end, start, samples, digest, first to sound, its twelve, peak's place, peak, last four]
test("spu: the hint fly's two bodies decode to the model's samples", () => {
  for (const [file, end, start, count, sha, sounds, first, peak, loudest, last] of RUNS.decoded) {
    const held = shipped(file);
    assert.deepEqual(shape(held), { end, repeat: false, start }, file);
    const { samples, loop } = decode(held);
    assert.deepEqual([samples.length, loop, digest(samples)], [count, null, sha], file);
    assert.equal(
      samples.findIndex((sample) => sample !== 0),
      sounds,
      file,
    );
    assert.deepEqual([...samples.subarray(sounds, sounds + 12)], first, file);
    assert.deepEqual(
      [samples[peak], Math.max(...[...samples].map(Math.abs))],
      [loudest, loudest],
      file,
    );
    assert.deepEqual([...samples.subarray(-4)], last, file);
    assert.deepEqual(taken(held, count), [...samples], file);
  }
});

// [file, frames four to a sample, digest, first to sound, its twelve, last four, at two, digest]
test("spu: a body's grid is the model's voice of it at the pitch its fineness gives, as parts of one", () => {
  assert.equal(SOUND_GRID, RUNS.grid);
  for (const [file, count, sha, sounds, first, last, fewer, coarser] of RUNS.grids) {
    const held = shipped(file);
    const drawn = grid(held, SOUND_GRID);
    assert.ok(drawn instanceof Float32Array, file);
    const frames = drawn.subarray(0, count).map((part) => part * 0x8000);
    assert.ok(frames.every(Number.isInteger), file);
    assert.equal(digest(frames), sha, file);
    assert.equal(
      frames.findIndex((frame) => frame !== 0),
      sounds,
      file,
    );
    assert.deepEqual([...frames.subarray(sounds, sounds + 12)], first, file);
    assert.deepEqual([...frames.subarray(-4)], last, file);
    const half = grid(held, 2);
    assert.equal(digest(half.subarray(0, fewer).map((part) => part * 0x8000)), coarser, file);
    assert.equal(half.length, fewer + 2, file);
  }
});

test("spu: a grid ends on two frames of silence", () => {
  for (const [file, count] of RUNS.grids) {
    const drawn = grid(shipped(file), SOUND_GRID);
    assert.equal(drawn.length, count + 2, file);
    assert.deepEqual([...drawn.subarray(count)], [0, 0], file);
  }
});

test("spu: a grid is refused where its fineness gives no pitch or none is handed", () => {
  for (const finer of [3, 0, -4, 0.5, 8192, NaN, undefined])
    for (const held of [ONCE, WAVE])
      assert.throws(() => grid(held, finer), /no pitch a voice is drawn at/, `${finer}`);
});

// [a body made up, the samples it comes again between, its grid's frames, their digest], and [one no
// lap of which comes again, the laps it is decoded through]
test("spu: a body that goes round is drawn to the sample its laps come again at and two frames of the lap it goes on with, whichever earlier lap that is, and one whose laps never do is refused", () => {
  for (const [name, round, count, sha] of RUNS.again) {
    assert.deepEqual(again(OWN[name]), round, name);
    const drawn = grid(OWN[name], SOUND_GRID);
    assert.deepEqual(
      [drawn.length, digest(drawn.subarray(0, round ? count : -2).map((part) => part * 0x8000))],
      [round ? count : count + 2, sha],
      name,
    );
    if (!round) continue;
    const [from, to] = round.map((sample) => SOUND_GRID * sample);
    assert.equal(count, to + 2, name);
    // the frames between the two come again for as long as the voice is drawn
    const on = voice(OWN[name], 0x1000 / SOUND_GRID, 3 * to - 2 * from + 9);
    for (let at = to; at < on.length; at++)
      assert.equal(on[at], on[at - to + from], `${name} ${at}`);
    assert.deepEqual(
      [...on.subarray(0, count)].map((frame) => frame / 0x8000),
      [...drawn],
      name,
    );
  }
  const [name, laps] = RUNS.unsettled;
  for (const refused of [again, (held) => grid(held, SOUND_GRID)])
    assert.throws(() => refused(OWN[name]), new RegExp(`within no ${laps} laps`));
});

test("spu: a voice asked for by its frames is given so many, silent past its end", () => {
  for (const [file, count, sha] of RUNS.grids) {
    const held = shipped(file);
    const whole = voice(held, 0x400);
    assert.deepEqual([whole.length, digest(whole)], [count, sha], file);
    assert.deepEqual([...voice(held, 0x400, 200)], [...whole.subarray(0, 200)], file);
    const longer = voice(held, 0x400, count + 255);
    assert.equal(longer.length, count + 255, file);
    assert.equal(digest(longer.subarray(0, count)), sha, file);
    assert.ok(
      longer.subarray(count).every((frame) => frame === 0),
      file,
    );
  }
});

// every body the two games' banks' files name, each game's in order
const opened = (file) => JSON.parse(readFileSync(new URL(file, site)));
const named = ["ao", "ae"].flatMap((game) => {
  const banks = Object.values(opened(`sounds_${game}.json`).banks).map(opened);
  return [...new Set(banks.flatMap((bank) => bank.tones.map((tone) => tone.file)))].sort();
});

// [file, end, whether it goes round, start, its loop's sample, samples, digest, the samples it comes
// again between, grid's frames, digest]
test("spu: every body the site ships decodes to the model's samples and is drawn onto the model's grid, one that goes round to the sample it comes again at, a line a body, the model's file leaving none out", () => {
  for (const [file, ...made] of RUNS.shipped) {
    const held = shipped(file);
    const { end, repeat, start } = shape(held);
    const { samples, loop } = decode(held);
    const drawn = grid(held, SOUND_GRID);
    const frames = repeat ? drawn : drawn.subarray(0, -2);
    assert.deepEqual(
      [
        end,
        repeat,
        start,
        loop,
        samples.length,
        digest(samples),
        again(held),
        frames.length,
        digest(frames.map((part) => part * 0x8000)),
      ],
      made,
      file,
    );
  }
  assert.deepEqual(
    RUNS.shipped.map(([file]) => file),
    named,
  );
});

// [file, pitch, frames of its voice there, their digest]
test("spu: a voice of a shipped body is the model's at the ends of the hum's range and faster", () => {
  for (const [file, at, count, sha] of RUNS.voices) {
    const held = shipped(file);
    const frames = voice(held, at);
    assert.ok(frames instanceof Int16Array);
    assert.deepEqual([frames.length, digest(frames)], [count, sha], `${file} at ${at}`);
    assert.equal(ends(decode(held).samples.length, at), count, `${file} at ${at}`);
  }
});

// [file, a pitch, the pitch it plays as, the frames of its voice, their digest]
test("spu: a pitch past the fastest plays as the fastest, and one past sixteen bits by its low sixteen", () => {
  for (const [file, at, as, count, sha] of RUNS.past) {
    const frames = voice(shipped(file), at);
    assert.deepEqual([frames.length, digest(frames)], [count, sha], `${file} at ${at}`);
    assert.equal(digest(voice(shipped(file), as)), sha, `${file} at ${at} for ${as}`);
  }
});

// [samples, a pitch, the frame a voice of them ends at there]
test("spu: a voice that ends is silent from a frame its pitch sets, and at no pitch never ends", () => {
  for (const [samples, at, frame] of RUNS.ends)
    assert.equal(ends(samples, at), frame, `${samples} at ${at}`);
  assert.throws(() => voice(ONCE, 0), NEVER);
  assert.deepEqual([...voice(ONCE, 0, 3)], RUNS.once.still);
});

test("spu: a nibble is moved down by its block's shift and a filter adds its share of the two samples before", () => {
  const { count, digest: sha, opens } = RUNS.filters;
  const { samples, loop } = decode(FILTERS);
  assert.deepEqual([samples.length, loop, digest(samples)], [count, null, sha]);
  assert.deepEqual(
    opens.map((_, block) => [...samples.subarray(28 * block, 28 * block + 4)]),
    opens,
  );
});

test("spu: a filter that has decoded nothing adds its share of two samples of silence", () => {
  assert.deepEqual([...decode(OPENS).samples.subarray(0, 6)], RUNS.opens);
});

test("spu: a sample is held to sixteen bits, and the held one is what the next two read", () => {
  const { count, digest: sha, around, voice: fastest } = RUNS.held;
  const { samples } = decode(HELD);
  assert.deepEqual([samples.length, digest(samples)], [count, sha]);
  assert.deepEqual(
    around.map(([at]) => [at, [...samples.subarray(at, at + 3)]]),
    around,
  );
  assert.deepEqual([...voice(HELD, 0x3fff)], fastest);
});

// [the flags of a body's blocks, the block it ends on, whether it goes round, the block it goes back to]
test("spu: a voice ends on the first block flagged to and goes back to the last flagged as a start", () => {
  for (const [flags, end, repeat, start] of RUNS.shapes)
    assert.deepEqual(shape(flagged(...flags)), { end, repeat, start }, `${flags}`);
});

// [the flags of a body's blocks, what the words it is refused in hold, or the flag they name]
test("spu: a body with no end, one that goes round to no block of its own and a flag unknown are refused", () => {
  for (const [flags, held] of RUNS.refused) {
    const why = new RegExp(typeof held === "string" ? held : `flagged ${held}`);
    assert.throws(() => shape(flagged(...flags)), why, `${flags}`);
    assert.throws(() => decode(flagged(...flags)), why, `${flags}`);
    assert.throws(() => voice(flagged(...flags), 0x1000), why, `${flags}`);
    assert.throws(() => stream(flagged(...flags)).next(), why, `${flags}`);
  }
});

test("spu: a part of a block after a body's last whole one is not read", () => {
  const [short, tail, why] = RUNS.cut.refused;
  assert.throws(() => shape(new Uint8Array([...flagged(...short), ...tail])), new RegExp(why));
  const [flags, rest, end, repeat, start] = RUNS.cut.shape;
  assert.deepEqual(shape(new Uint8Array([...flagged(...flags), ...rest])), { end, repeat, start });
});

test("spu: a body is decoded through the block it ends on, and its voice drawn as far as its end", () => {
  const { count, digest: sha, joined, voices } = RUNS.once;
  const { samples, loop } = decode(ONCE);
  assert.deepEqual([samples.length, loop, digest(samples)], [count, null, sha]);
  assert.deepEqual([...samples.subarray(26, 30)], joined);
  assert.deepEqual(taken(ONCE, count + 2).slice(count), [undefined, undefined]);
  for (const [at, frames] of voices) {
    assert.deepEqual([...voice(ONCE, at)], frames, `at ${at}`);
    assert.deepEqual([...voice(ONCE, at, frames.length + 3)], [...frames, 0, 0, 0], `at ${at}`);
  }
});

// [a looping body, [samples, loop's first, digest, more round it, digest, each lap's first four]]
test("spu: a loop goes back to its start with the filter's two samples carried over the jump", () => {
  for (const [name, [count, back, sha, more, round, laps]] of RUNS.round) {
    const { samples, loop } = decode(OWN[name]);
    assert.deepEqual([samples.length, loop, digest(samples)], [count, back, sha]);
    const on = taken(OWN[name], more);
    assert.equal(digest(on), round);
    const lap = count - back;
    assert.deepEqual(
      laps.map((_, n) => on.slice(back + n * lap, back + n * lap + 4)),
      laps,
    );
  }
});

// [a looping body, a pitch, its voice's frames there], and [one, a pitch, a count of frames, their digest]
test("spu: a voice goes round a loop for as many frames as it is asked", () => {
  for (const [name, at, frames] of RUNS.looped)
    assert.deepEqual([...voice(OWN[name], at, frames.length)], frames, `${name} at ${at}`);
  for (const [name, at, count, sha] of RUNS.far)
    assert.equal(digest(voice(OWN[name], at, count)), sha, name);
  assert.throws(() => voice(WAVE, 0x400), NEVER);
});

// [four samples, the oldest first, the place between the middle two, the sample there]
test("spu: the interpolator weighs four samples by four words of its table, a bit kept under each product", () => {
  for (const [oldest, older, old, newest, index, sample] of RUNS.gauss)
    assert.equal(
      gauss(oldest, older, old, newest, index),
      sample,
      `${[oldest, older, old, newest]} at ${index}`,
    );
});

// [a pitch, what a voice's counter steps by], and [a frame, a pitch, the newest sample, the place past it]
test("spu: a voice's counter steps by its pitch, held at the fastest, past thirty-two bits", () => {
  for (const [at, by] of RUNS.steps) assert.equal(step(at), by, `${at}`);
  for (const [frame, at, newest, index] of RUNS.places)
    assert.deepEqual(place(frame, at), [newest, index], `frame ${frame} at ${at}`);
});

// the frames whose level is not the one before it, each with that level
const stepsOf = (levels) =>
  [...levels].flatMap((level, at) => (level === (at ? levels[at - 1] : 0) ? [] : [[at, level]]));

// how many frames a pair the site ships is run for, and the frame it is keyed off at
const [RUN, OFF] = RUNS.run;

// [the game, the words, the digest of its levels]
test("spu: every pair of envelope words the site ships stands at the model's level each frame, keyed off halfway, a line a pair, the model's file leaving none out", () => {
  for (const game of ["AO", "AE"]) {
    const banks = Object.values(opened(`sounds_${game.toLowerCase()}.json`).banks).map(opened);
    const words = banks.flatMap((bank) => bank.tones.map(({ adsr1, adsr2 }) => [adsr1, adsr2]));
    const pairs = [...new Map(words.map((pair) => [pair.join("/"), pair])).values()].sort(
      ([a, b], [c, d]) => a - c || b - d,
    );
    const made = RUNS.carried.filter(([of]) => of === game);
    assert.deepEqual(
      made.map(([, adsr1, adsr2]) => [adsr1, adsr2]),
      pairs,
      game,
    );
    for (const [, adsr1, adsr2, sha] of made)
      assert.equal(digest(envelope(adsr1, adsr2, RUN, 0, OFF)), sha, `${game} ${adsr1}/${adsr2}`);
  }
});

// the courses of the pairs the cards' sounds that swell, ring out or are held take, from the clock's
// none: [the words, the frames, the frame keyed off at, how many steps, the digest of its levels, the
// first frame at the top, the first frame of none]
test("spu: a voice's envelope swells, rings out and releases as the model's at every pair of words such a sound takes", () => {
  for (const [adsr1, adsr2, frames, off, count, sha, top, none] of RUNS.courses) {
    const levels = envelope(adsr1, adsr2, frames, 0, off);
    const steps = stepsOf(levels);
    const at = (level) => steps.find(([, held]) => held === level)?.[0] ?? null;
    assert.deepEqual(
      [levels.length, steps.length, digest(levels), at(0x7fff), at(0)],
      [frames, count, sha, top, none],
      `${adsr1.toString(16)}/${adsr2.toString(16)}`,
    );
  }
});

// pairs made up, a rule each: [the rule, the words, the frames, the clock, the frame keyed off at, the
// frame muted at, how many steps, the digest of its levels]
test("spu: an envelope steps as the model's by each of its rules", () => {
  for (const [why, adsr1, adsr2, frames, clock, off, end, count, sha] of RUNS.rules) {
    const levels = envelope(adsr1, adsr2, frames, clock, off, end);
    const said = `${why}: ${adsr1.toString(16)}/${adsr2.toString(16)} from ${clock}, off ${off}, muted ${end}`;
    assert.deepEqual(
      [levels.length, stepsOf(levels).length, digest(levels)],
      [frames, count, sha],
      said,
    );
  }
});

test("spu: a run of samples is what as many single samples come to, and a key-off and a mute stand until a run", () => {
  for (const [, adsr1, adsr2, frames, clock] of RUNS.rules) {
    const [whole, single] = [newEnvelope(adsr1, adsr2, clock), newEnvelope(adsr1, adsr2, clock)];
    run(whole, frames);
    for (let n = 0; n < frames; n++) tick(single);
    assert.deepEqual(whole, single, `${adsr1}/${adsr2} from ${clock}`);
  }
  const { words, ran, level } = RUNS.released;
  const held = newEnvelope(...words);
  run(held, ran);
  keyOff(held);
  assert.deepEqual([held.phase, held.level], [RELEASE, level]);
  mute(held);
  assert.deepEqual([held.phase, held.level, tick(held)], [RELEASE, 0, 0]);
});

// [the words, a phase, a level, the step the phase takes there and how often, or none]
test("spu: a phase steps by its words, its shift and the level, and never at all ones", () => {
  for (const [adsr1, adsr2, phase, level, stepped] of RUNS.rates)
    assert.deepEqual(rate(adsr1, adsr2, phase, level), stepped, `${[adsr1, adsr2, phase, level]}`);
});

// [a sample, a level, the sample at that level]
test("spu: a level multiplies a frame's sample as a part of 0x8000, cut down", () => {
  for (const [sample, level, out] of RUNS.levelled)
    assert.equal(levelled(sample, level), out, `${sample} at ${level}`);
});

// the pitch a body's grid is its voice at
const HUMMED = 0x1000 / RUNS.grid;

// [a shipped body, its tone's words, the frame keyed off at, the frames heard at the hum's pitch,
// their digest]
test("spu: a shipped body is heard at its tone's words as the model's voice of it at each frame's level", () => {
  for (const [file, adsr1, adsr2, off, count, sha] of RUNS.heard) {
    const got = heard(shipped(file), HUMMED, adsr1, adsr2, null, 0, off);
    assert.ok(got instanceof Int16Array, file);
    assert.deepEqual([got.length, digest(got)], [count, sha], `${file} at ${adsr2}`);
  }
});

// [a body made up, a pitch, its words, frames asked for, the clock, the key-off's frame, frames, digest]
test("spu: a body made up is heard as the model's, round its loop and muted at its end", () => {
  for (const [name, at, adsr1, adsr2, frames, clock, off, count, sha] of RUNS.heard_own) {
    const got = heard(OWN[name], at, adsr1, adsr2, frames, clock, off);
    assert.deepEqual([got.length, digest(got)], [count, sha], `${adsr1}/${adsr2} at ${at}`);
  }
  const { body, at, words, frames, silent } = RUNS.ended;
  const ended = heard(OWN[body], at, ...words, frames);
  assert.deepEqual([...ended.subarray(silent)], new Array(frames - silent).fill(0));
  assert.notEqual(ended[silent - 1], 0);
  assert.throws(() => heard(WAVE, 0x1000, 0x80ff, 0x1fc0), NEVER);
});

// [a body, shipped or made up, the pitch, its words, the frame keyed off at, the frames it sounds]
test("spu: a voice sounds to its body's end or to the step that brings its envelope to none, and one that goes round and keeps sounding for no count of frames", () => {
  for (const [held, at, adsr1, adsr2, off, frames] of RUNS.lasting) {
    const body = held in OWN ? OWN[held] : shipped(held);
    assert.equal(lasting(body, at, adsr1, adsr2, off), frames, `${adsr1}/${adsr2} off ${off}`);
    if (frames !== null && frames < 20000)
      assert.deepEqual(
        [...heard(body, at, adsr1, adsr2, frames + 3, 0, off).subarray(frames)],
        [0, 0, 0],
        "silent from there",
      );
  }
});
