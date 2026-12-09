import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  DORMANT,
  PROCESSOR,
  REVERB,
  depth,
  network,
  reverbed,
  sends,
  unit,
} from "../../public/js/engine/reverb.js";
import { decode, ends, heard, shape } from "../../public/js/engine/spu.js";
import { keyed } from "../../public/js/engine/voice.js";

const read = (f) => readFileSync(new URL(`../../public/${f}`, import.meta.url));
const pub = (f) => JSON.parse(read(f).toString("utf8"));
const INDEXES = { AO: pub("sounds_ao.json"), AE: pub("sounds_ae.json") };
// the model's runs the port is held to, a file tools/reverb_trace.py writes
const RUNS = JSON.parse(
  readFileSync(new URL("../fixtures/reverb-runs.json", import.meta.url), "utf8"),
);

// the SHA-1 of samples as 32 bits each, the low byte first
const digest = (samples) =>
  createHash("sha1")
    .update(new Uint8Array(Int32Array.from(samples).buffer))
    .digest("hex");
// samples by how many, their digest, the place of the first that sounds, none where none does, and
// the most of any
function told(samples) {
  const sounds = samples.findIndex((sample) => sample !== 0);
  return {
    count: samples.length,
    digest: digest(samples),
    sounds: sounds < 0 ? null : sounds,
    peak: samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0),
  };
}

test("reverb: a level's depth sets the output volume by the library's law, of its low sixteen bits signed", () => {
  for (const { word, volume } of RUNS.depths) assert.equal(depth(word), volume, `${word}`);
});

test("reverb: the port names the registers as each game's index carries them", () => {
  for (const [game, index] of Object.entries(INDEXES))
    assert.deepEqual(Object.keys(index.reverb.registers), REVERB, game);
});

// an input a run makes up, as the trace makes it, the left and the right: a sample on one side on
// the first frame, a square wave on the left with the right its negated half a run of frames later,
// or noise of an amplitude on both
const made = (kind, ...args) =>
  kind === "impulse"
    ? [args[0] ? [0] : [args[1]], args[0] ? [args[1]] : [0]]
    : kind === "square"
      ? squared(...args)
      : noise(...args);
function squared(level, half, count, late) {
  const left = Array.from({ length: count }, (_, frame) =>
    Math.floor(frame / half) % 2 ? -level : level,
  );
  return [left, left.slice(late).map((sample) => Math.floor(-sample / 2))];
}
function noise(level, count, seed) {
  const out = [[], []];
  for (let frame = 0; frame < count; frame++)
    for (const side of [0, 1]) {
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
      out[side].push((seed % (2 * level + 1)) - level);
    }
  return out;
}

test("reverb: the network runs as the model does, a rule at a time and over Studio Large", () => {
  const { registers: large, start: own } = INDEXES.AO.reverb;
  const none = Object.fromEntries(REVERB.map((name) => [name, 0]));
  for (const row of RUNS.own) {
    const { registers: words, start, input, volumes, frames, phase, left, right } = row;
    const registers = words === "LARGE" ? large : { ...none, ...words };
    const run = reverbed(
      registers,
      start === "LARGE" ? own : start,
      made(...input),
      volumes,
      frames,
      phase,
    );
    assert.deepEqual(run.map(told), [left, right], row.for);
  }
});

// a voice drawn to its body's end or, where it would sound past FRAMES, keyed off at OFF and drawn
// for FRAMES, and the reverb's run TAIL frames past its input
const { frames: FRAMES, off: OFF, tail: TAIL } = RUNS.drawn;
// the input the reverb is sent of the voices a call keys at its row's own volume in a bank, the left
// and the right, each side as the SPU's voice volume takes it
function sent(sounds, effect, bank) {
  const inputs = [[], []];
  for (const voice of keyed(sounds, effect, bank, 0).filter((voiced) => voiced.reverb)) {
    const bytes = new Uint8Array(read(voice.file));
    const end = shape(bytes).repeat ? null : ends(decode(bytes).samples.length, voice.pitch);
    const [count, off] = end !== null && end <= FRAMES ? [end, null] : [FRAMES, OFF];
    const frames = heard(bytes, voice.pitch, voice.adsr1, voice.adsr2, count, 0, off);
    [voice.left, voice.right].forEach((side, n) =>
      frames.forEach((sample, at) => {
        inputs[n][at] = (inputs[n][at] ?? 0) + Math.floor((sample * side) / 0x4000);
      }),
    );
  }
  return inputs;
}
// the depth the levels that load a bank name
const depthOf = (sounds, bank) =>
  Object.values(sounds.levels)
    .flatMap((level) => (level ? [level, level.ender] : []))
    .find((held) => held?.bank === bank).reverb;

test("reverb: the network runs as the model does over the site's voices at the depth of their bank's levels", () => {
  for (const { game, effect, bank, phase, left, right } of RUNS.voices) {
    const sounds = INDEXES[game];
    const inputs = sent(sounds, effect, pub(sounds.banks[bank]));
    const word = depth(depthOf(sounds, bank));
    const { registers, start } = sounds.reverb;
    const run = reverbed(registers, start, inputs, [word, word], inputs[0].length + TAIL, phase);
    assert.deepEqual(run.map(told), [left, right], `${game} ${effect} ${bank} ${phase}`);
  }
});

// a bus's voices a block of 128 at a time through what a worklet runs, each sample as the page plays
// it, carrying the main volume's gain, none coming in each block the test names, handed as it says:
// [left, right] of what it hands back, each sample written or as it stood
function blocks(registers, start, volumes, main, inputs, count, missing = new Set(), none = []) {
  const block = sends(registers, start, volumes, main);
  const out = [new Array(128 * count).fill(9), new Array(128 * count).fill(9)];
  for (let n = 0; n < count; n++) {
    const sides = inputs.map((side) =>
      Float32Array.from({ length: 128 }, (_, at) => ((side[128 * n + at] ?? 0) * main) / 0x8000),
    );
    const given = [new Float32Array(128).fill(9), new Float32Array(128).fill(9)];
    block(missing.has(n) ? none : sides, given);
    given.forEach((side, c) => side.forEach((sample, at) => (out[c][128 * n + at] = sample)));
  }
  return out;
}
// the unit's run a frame at a time over two inputs, past their ends none
function stepped(registers, start, volumes, inputs, frames) {
  const turn = unit(registers, start, volumes);
  const out = [[], []];
  for (let frame = 0; frame < frames; frame++) {
    const [left, right] = turn(inputs[0][frame] ?? 0, inputs[1][frame] ?? 0);
    out[0].push(left);
    out[1].push(right);
  }
  return out;
}

test("reverb: a bus's voices run through the unit a block at a time, taken back to the SPU's integers over the main volume's gain and handed back under it", () => {
  const { registers, start } = INDEXES.AE.reverb;
  const main = 0x3264 / 0x4000;
  const inputs = made("noise", 9000, 4096, 3);
  const got = blocks(registers, start, [0x2040, 0x2040], main, inputs, 32);
  const want = stepped(registers, start, [0x2040, 0x2040], inputs, 4096);
  assert.ok(want.every((side) => side.some((sample) => sample !== 0)));
  for (const c of [0, 1])
    assert.deepEqual(
      got[c].map((sample) => Math.round((sample * 0x8000) / main)),
      want[c],
    );
  const both = blocks(registers, start, [0x7fff, 0x7fff], 1, [inputs[0]], 32);
  assert.deepEqual(
    both.map((side) => side.map((sample) => sample * 0x8000)),
    stepped(registers, start, [0x7fff, 0x7fff], [inputs[0], inputs[0]], 4096),
    "one channel for both sides",
  );
});

test("reverb: a bus's network writes nothing once none of its input has come for four seconds, no channel or channels of zeros, past Studio Large's response, and runs on from where it stood as it comes back", () => {
  // the frames the model's linear response of Studio Large to a sample on either side lasts
  assert.ok(DORMANT > RUNS.response);
  assert.equal(DORMANT, 4 * 44100);
  const { registers, start } = INDEXES.AO.reverb;
  const quiet = Math.floor(DORMANT / 128);
  const back = quiet + 23; // the block the input comes back in, past 22 blocks of none standing still
  const count = back + 33;
  const loud = made("noise", 20000, 128, 5);
  const zeros = new Float32Array(128);
  const missing = new Set(
    Array.from({ length: count }, (_, n) => n).filter((n) => n && n !== back),
  );
  const written = 128 * (quiet + 1);
  // [a block of none as it is handed, the one side a lone last sample comes back on, else noise]
  for (const [none, side] of [
    [[], null],
    [[zeros], null],
    [[zeros, zeros], 0],
    [[zeros, zeros], 1],
  ]) {
    const inputs = loud.map((noise, c) => {
      const out = new Array(128 * count).fill(0);
      noise.forEach((sample, at) => {
        out[at] = sample;
        if (side === null) out[128 * back + at] = sample;
      });
      if (side === c) out[128 * back + 127] = side ? -20000 : 20000;
      return out;
    });
    const got = blocks(registers, start, [0x7fff, 0x7fff], 1, inputs, count, missing, none);
    assert.deepEqual(
      got[0].slice(written, 128 * back),
      new Array(128 * (back - quiet - 1)).fill(9),
    );
    const ran = inputs.map((held) => [...held.slice(0, written), ...held.slice(128 * back)]);
    const want = stepped(registers, start, [0x7fff, 0x7fff], ran, written + 128 * 33);
    for (const c of side === null ? [0, 1] : [side])
      assert.ok(want[c].slice(written).some((sample) => sample !== 0));
    for (const c of [0, 1])
      assert.deepEqual(
        [...got[c].slice(0, written), ...got[c].slice(128 * back)].map((sample) => sample * 0x8000),
        want[c],
        `${none.length} ${side}`,
      );
  }
});

// the processor the port registers in a worklet's scope, registered as that scope would, with the words it says
async function registered() {
  const said = [];
  let held = null;
  globalThis.AudioWorkletProcessor = class {
    constructor() {
      this.port = { postMessage: (data) => said.push(data) };
    }
  };
  globalThis.registerProcessor = (name, kind) => (held = { name, kind });
  await import("../../public/js/engine/reverb.js?worklet");
  delete globalThis.registerProcessor;
  delete globalThis.AudioWorkletProcessor;
  return { ...held, said };
}

test("reverb: in a worklet's scope the port is a processor, which says it runs once made and nothing where its network is refused, runs a bus's blocks through the unit and stops at the time it is told", async () => {
  const { name, kind, said } = await registered();
  assert.equal(name, PROCESSOR);
  const { registers, start } = INDEXES.AO.reverb;
  const processor = new kind({
    processorOptions: { registers, start, volumes: [0x7fff, 0x7fff], main: 1 },
  });
  assert.deepEqual(said, ["running"]);
  const refused = {
    registers: { ...registers, vIIR: 0x8000 },
    start,
    volumes: [0x7fff, 0x7fff],
    main: 1,
  };
  assert.throws(() => new kind({ processorOptions: refused }), /a vIIR of -0x8000/);
  assert.deepEqual(said, ["running"], "a processor whose network is refused says nothing");
  const inputs = made("noise", 9000, 512, 11);
  const block = (n) =>
    inputs.map((side) => Float32Array.from(side.slice(128 * n, 128 * (n + 1)), (s) => s / 0x8000));
  const given = [[], []];
  globalThis.currentTime = 0;
  for (let n = 0; n < 4; n++) {
    const output = [new Float32Array(128), new Float32Array(128)];
    assert.equal(processor.process([block(n)], [output]), true);
    output.forEach((side, c) => given[c].push(...side.map((sample) => sample * 0x8000)));
  }
  assert.deepEqual(given, stepped(registers, start, [0x7fff, 0x7fff], inputs, 512));
  processor.port.onmessage({ data: 0.5 });
  const output = [new Float32Array(128), new Float32Array(128)];
  globalThis.currentTime = 0.49;
  assert.equal(processor.process([block(0)], [output]), true);
  globalThis.currentTime = 0.5;
  assert.equal(processor.process([block(1)], [output]), false);
  delete globalThis.currentTime;
});

test("reverb: a vIIR of -0x8000 and a work area off the SPU's memory are refused, as the model refuses them", () => {
  const { registers, start } = INDEXES.AO.reverb;
  assert.throws(() => network({ ...registers, vIIR: 0x8000 }, start), /a vIIR of -0x8000/);
  assert.throws(() => network(registers, 0x10000), /off the SPU's memory/);
});
