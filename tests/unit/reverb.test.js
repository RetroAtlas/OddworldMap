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

// the SHA-1 of samples as 32 bits each, the low byte first
const digest = (samples) =>
  createHash("sha1")
    .update(new Uint8Array(Int32Array.from(samples).buffer))
    .digest("hex");
// samples by how many, their digest, the place of the first that sounds and the most of any
const told = (samples) => [
  samples.length,
  digest(samples),
  samples.findIndex((sample) => sample !== 0),
  samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0),
];

// a level's depth and the output volume it sets
const DEPTHS = [
  [16, 4128],
  [23, 5934],
  [24, 6192],
  [32, 8256],
  [0, 0],
  [1, 258],
  [64, 16512],
  [-64, 49024],
  [127, 32767],
  [128, 33025],
  [255, 256],
  [-1, 65278],
  [32767, 0],
  [65552, 4128],
];

test("reverb: a level's depth sets the output volume by the library's law, of its low sixteen bits signed", () => {
  for (const [word, volume] of DEPTHS) assert.equal(depth(word), volume, `${word}`);
});

test("reverb: the port names the registers as each game's index carries them", () => {
  for (const [game, index] of Object.entries(INDEXES))
    assert.deepEqual(Object.keys(index.reverb.registers), REVERB, game);
});

// an input the test makes up, the left and the right: a sample on one side on the first frame, a
// square wave on the left with the right its negated half a run of frames later, or noise of an
// amplitude on both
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

// runs of the test's own, a rule each that Studio Large cannot show beside Studio Large's own:
// [title, the words of the registers, none else, or the game's preset, the work area's start, the
// input, the output volume's two words, the frames, the parity of the left's turns, the left told,
// the right told]
// prettier-ignore
const RUNS = [
  ["Studio Large's answer to a sample on the left, on the left's turn", "LARGE", "LARGE", ["impulse", 0, 32767], [32767, 32767], 6000, 0, [6000, "de17fcb0bf8be33401c33d60925485db001f3d07", 1900, 3409], [6000, "ed5238191a97949220cd5b1aebdeb50ff407e130", -1, 0]],
  ["Studio Large's answer to a sample on the left, on the right's turn", "LARGE", "LARGE", ["impulse", 0, 32767], [32767, 32767], 6000, 1, [6000, "473c11532ad6fe63e10d29f23b60afd065fa6745", 1917, 3877], [6000, "ed5238191a97949220cd5b1aebdeb50ff407e130", -1, 0]],
  ["Studio Large's answer to a sample on the right", "LARGE", "LARGE", ["impulse", 1, 32767], [32767, 32767], 6000, 0, [6000, "ed5238191a97949220cd5b1aebdeb50ff407e130", -1, 0], [6000, "ae0db1ace53fe97e4431ebc24808b6e3022e4e1b", 2293, 3877]],
  ["Studio Large over a loud low square at the deepest depth", "LARGE", "LARGE", ["square", 24576, 200, 2000, 100], [8256, 8256], 12000, 0, [12000, "9a34dae1cf63b8f62aa06e849d5473e52bad2238", 1904, 8273], [12000, "7cfc2a768a0e1785e64f613a6697284de327b437", 2279, 5505]],
  ["Studio Large over noise on both sides, the right's output volume negative", "LARGE", "LARGE", ["noise", 3000, 3000, 7], [8256, 49152], 9000, 1, [9000, "c400b1f7c1e23d27e3e1c0aa601225ae8d167244", 1907, 645], [9000, "9cb5e8f1521b5159135b383c987145ce967f44ad", 2280, 1363]],
  ["reflections and filters a loud square holds to sixteen bits", {"vLIN": 32767, "vRIN": 32767, "vIIR": 32767, "vWALL": 32767, "vCOMB1": 32767, "vCOMB3": 16384, "vAPF1": 16384, "vAPF2": 57344, "mLSAME": 64, "mRSAME": 192, "dLSAME": 60, "dRSAME": 188, "mLCOMB1": 48, "mRCOMB1": 176, "mLCOMB3": 68, "mRCOMB3": 196, "mLDIFF": 80, "mRDIFF": 208, "dLDIFF": 204, "dRDIFF": 76, "mLAPF1": 16, "mRAPF1": 144, "mLAPF2": 24, "mRAPF2": 152, "dAPF1": 4, "dAPF2": 2}, 65280, ["square", 32767, 50, 600, 0], [32767, 32767], 3000, 0, [3000, "44704958936003e7b98004e937e9e093dbe5c042", 104, 37995], [3000, "3ab83eaf13645b590e79d76d17cfc7afbd34104f", 107, 36902]],
  ["echoes of the places their turn writes before them, a filter's back of the place the other filter writes after it", {"vLIN": 32767, "vRIN": 32767, "vIIR": 16384, "vWALL": 8192, "vCOMB1": 32767, "vCOMB3": 0, "vAPF1": 16384, "vAPF2": 57344, "mLSAME": 64, "mRSAME": 192, "dLSAME": 60, "dRSAME": 188, "mLCOMB1": 64, "mRCOMB1": 192, "mLCOMB3": 68, "mRCOMB3": 196, "mLDIFF": 80, "mRDIFF": 208, "dLDIFF": 204, "dRDIFF": 76, "mLAPF1": 16, "mRAPF1": 144, "mLAPF2": 18, "mRAPF2": 146, "dAPF1": 4, "dAPF2": 2, "vCOMB2": 16384, "mLCOMB2": 80, "mRCOMB2": 208}, 65280, ["square", 12288, 40, 400, 20], [32767, 32767], 3000, 1, [3000, "471041941a5dd231ce63927fe58bdafc75ab1e7d", 9, 23705], [3000, "130d35f2836a9ba552f8820b01aba67fef4f2599", 10, 11703]],
  ["the other side's displacement read before the same side's reflection is written, where each side's two coincide", {"vLIN": 32767, "vRIN": 32767, "vIIR": 16384, "vWALL": 8192, "vCOMB1": 32767, "vCOMB2": 16384, "vCOMB3": 12000, "vCOMB4": 9000, "vAPF1": 16384, "vAPF2": 57344, "mLSAME": 64, "mRSAME": 192, "dLSAME": 60, "dRSAME": 188, "mLCOMB1": 48, "mRCOMB1": 176, "mLCOMB2": 52, "mRCOMB2": 180, "mLCOMB3": 68, "mRCOMB3": 196, "mLCOMB4": 72, "mRCOMB4": 200, "mLDIFF": 80, "mRDIFF": 208, "dLDIFF": 192, "dRDIFF": 64, "mLAPF1": 16, "mRAPF1": 144, "mLAPF2": 24, "mRAPF2": 152, "dAPF1": 4, "dAPF2": 2}, 65280, ["square", 12288, 50, 600, 0], [32767, 32767], 3000, 0, [3000, "c2be5e5cbff57876e52f137fa0c114ae7659f09a", 76, 23876], [3000, "921f13be6439b0f7a837a37075ffaa6dbb2f5d5e", 79, 12005]],
  ["the first echo read before the other side's reflection is written, where the two coincide", {"vLIN": 32767, "vRIN": 32767, "vIIR": 16384, "vWALL": 8192, "vCOMB1": 32767, "vCOMB2": 16384, "vCOMB3": 12000, "vCOMB4": 9000, "vAPF1": 16384, "vAPF2": 57344, "mLSAME": 64, "mRSAME": 192, "dLSAME": 60, "dRSAME": 188, "mLCOMB1": 80, "mRCOMB1": 176, "mLCOMB2": 52, "mRCOMB2": 180, "mLCOMB3": 68, "mRCOMB3": 196, "mLCOMB4": 72, "mRCOMB4": 200, "mLDIFF": 80, "mRDIFF": 208, "dLDIFF": 204, "dRDIFF": 76, "mLAPF1": 16, "mRAPF1": 144, "mLAPF2": 24, "mRAPF2": 152, "dAPF1": 4, "dAPF2": 2}, 65280, ["square", 12288, 50, 600, 0], [32767, 32767], 3000, 0, [3000, "7242485d778018c5a5fbccbed623411f3f1941ba", 76, 22429], [3000, "f6e64c1578491ee2a67b64c18c15a3b440283d7b", 79, 12350]],
  ["the third echo read after the other side's reflection is written, where the two coincide", {"vLIN": 32767, "vRIN": 32767, "vIIR": 16384, "vWALL": 8192, "vCOMB1": 32767, "vCOMB2": 16384, "vCOMB3": 12000, "vCOMB4": 9000, "vAPF1": 16384, "vAPF2": 57344, "mLSAME": 64, "mRSAME": 192, "dLSAME": 60, "dRSAME": 188, "mLCOMB1": 48, "mRCOMB1": 176, "mLCOMB2": 52, "mRCOMB2": 180, "mLCOMB3": 80, "mRCOMB3": 196, "mLCOMB4": 72, "mRCOMB4": 200, "mLDIFF": 80, "mRDIFF": 208, "dLDIFF": 204, "dRDIFF": 76, "mLAPF1": 16, "mRAPF1": 144, "mLAPF2": 24, "mRAPF2": 152, "dAPF1": 4, "dAPF2": 2}, 65280, ["square", 12288, 50, 600, 0], [32767, 32767], 3000, 0, [3000, "42f60d01ff5c9ec32f0f9a93ba7ca50a0a61ba5b", 12, 22709], [3000, "f6e64c1578491ee2a67b64c18c15a3b440283d7b", 79, 12350]],
  ["the fourth echo read after the other side's reflection is written, where the two coincide", {"vLIN": 32767, "vRIN": 32767, "vIIR": 16384, "vWALL": 8192, "vCOMB1": 32767, "vCOMB2": 16384, "vCOMB3": 12000, "vCOMB4": 9000, "vAPF1": 16384, "vAPF2": 57344, "mLSAME": 64, "mRSAME": 192, "dLSAME": 60, "dRSAME": 188, "mLCOMB1": 48, "mRCOMB1": 176, "mLCOMB2": 52, "mRCOMB2": 180, "mLCOMB3": 68, "mRCOMB3": 196, "mLCOMB4": 80, "mRCOMB4": 200, "mLDIFF": 80, "mRDIFF": 208, "dLDIFF": 204, "dRDIFF": 76, "mLAPF1": 16, "mRAPF1": 144, "mLAPF2": 24, "mRAPF2": 152, "dAPF1": 4, "dAPF2": 2}, 65280, ["square", 12288, 50, 600, 0], [32767, 32767], 3000, 0, [3000, "5dfad7765bad803f46affe5e34088ed7daac0cbc", 12, 27707], [3000, "f6e64c1578491ee2a67b64c18c15a3b440283d7b", 79, 12350]],
  ["an address past a whole ring, which goes round it again", {"vLIN": 32767, "vRIN": 32767, "vIIR": 32767, "vWALL": 32767, "vCOMB1": 32767, "vCOMB3": 16384, "vAPF1": 16384, "vAPF2": 57344, "mLSAME": 384, "mRSAME": 192, "dLSAME": 60, "dRSAME": 188, "mLCOMB1": 48, "mRCOMB1": 176, "mLCOMB3": 68, "mRCOMB3": 196, "mLDIFF": 80, "mRDIFF": 464, "dLDIFF": 204, "dRDIFF": 76, "mLAPF1": 16, "mRAPF1": 144, "mLAPF2": 24, "mRAPF2": 152, "dAPF1": 4, "dAPF2": 2}, 65280, ["square", 8192, 60, 600, 30], [32767, 32767], 3000, 0, [3000, "33921b6fe1c3adc5ecd1aa6286feaf61932a81fc", 104, 29837], [3000, "bf32fc2d876633e947158644c4e20754f905697e", 107, 18346]],
  ["a filter's back before the buffer's place", {"vLIN": 32767, "vRIN": 32767, "vIIR": 32767, "vWALL": 32767, "vCOMB1": 32767, "vCOMB3": 16384, "vAPF1": 16384, "vAPF2": 57344, "mLSAME": 64, "mRSAME": 192, "dLSAME": 60, "dRSAME": 188, "mLCOMB1": 48, "mRCOMB1": 176, "mLCOMB3": 68, "mRCOMB3": 196, "mLDIFF": 80, "mRDIFF": 208, "dLDIFF": 204, "dRDIFF": 76, "mLAPF1": 2, "mRAPF1": 144, "mLAPF2": 24, "mRAPF2": 152, "dAPF1": 32, "dAPF2": 2}, 65280, ["square", 8192, 60, 600, 30], [32767, 32767], 3000, 0, [3000, "9b3026d1e46cfd58b8997db532809255f9f255cb", 104, 32080], [3000, "54528cb4fffd89282c91fd839468cb0932cca36e", 107, 23487]],
  ["input volumes of -0x8000, which turn the wet over", {"vLIN": 32768, "vRIN": 32768, "vIIR": 32767, "vWALL": 32767, "vCOMB1": 32767, "vCOMB3": 16384, "vAPF1": 16384, "vAPF2": 57344, "mLSAME": 64, "mRSAME": 192, "dLSAME": 60, "dRSAME": 188, "mLCOMB1": 48, "mRCOMB1": 176, "mLCOMB3": 68, "mRCOMB3": 196, "mLDIFF": 80, "mRDIFF": 208, "dLDIFF": 204, "dRDIFF": 76, "mLAPF1": 16, "mRAPF1": 144, "mLAPF2": 24, "mRAPF2": 152, "dAPF1": 4, "dAPF2": 2}, 65280, ["square", 8192, 60, 600, 30], [32767, 32767], 3000, 0, [3000, "f9379ff2fa7417100b9823a496749a445c7543f5", 106, 29597], [3000, "94bce8ddf088b9f6bb8a24d38c9d7180c8440463", 109, 18425]],
  ["a vIIR of -0x7FFF, the least the model takes", {"vLIN": 32767, "vRIN": 32767, "vIIR": 32769, "vWALL": 32767, "vCOMB1": 32767, "vCOMB3": 16384, "vAPF1": 16384, "vAPF2": 57344, "mLSAME": 64, "mRSAME": 192, "dLSAME": 60, "dRSAME": 188, "mLCOMB1": 48, "mRCOMB1": 176, "mLCOMB3": 68, "mRCOMB3": 196, "mLDIFF": 80, "mRDIFF": 208, "dLDIFF": 204, "dRDIFF": 76, "mLAPF1": 16, "mRAPF1": 144, "mLAPF2": 24, "mRAPF2": 152, "dAPF1": 4, "dAPF2": 2}, 65280, ["square", 8192, 60, 600, 30], [16384, 16384], 3000, 1, [3000, "bda55f38e0b1f7dbf3923daff3a1c453b8953e08", 107, 16945], [3000, "71c89e067b8d39255908acb460c44d62dae02433", 108, 17367]],
  ["an input past sixteen bits, held after the taps", {"vLIN": 32767, "vRIN": 32767, "vIIR": 32767, "vWALL": 32767, "vCOMB1": 32767, "vCOMB3": 16384, "vAPF1": 16384, "vAPF2": 57344, "mLSAME": 64, "mRSAME": 192, "dLSAME": 60, "dRSAME": 188, "mLCOMB1": 48, "mRCOMB1": 176, "mLCOMB3": 68, "mRCOMB3": 196, "mLDIFF": 80, "mRDIFF": 208, "dLDIFF": 204, "dRDIFF": 76, "mLAPF1": 16, "mRAPF1": 144, "mLAPF2": 24, "mRAPF2": 152, "dAPF1": 4, "dAPF2": 2}, 65280, ["impulse", 0, 131072], [32767, 32767], 3000, 0, [3000, "27765caeefcc42e6961de67db33b05b4fdd98322", 100, 47311], [3000, "7c400c3bcab607a35f48f4a64076e23e0fb71846", -1, 0]],
];

test("reverb: the network runs as the model does, a rule at a time and over Studio Large", () => {
  const { registers: large, start: own } = INDEXES.AO.reverb;
  const none = Object.fromEntries(REVERB.map((name) => [name, 0]));
  for (const [title, words, start, input, volumes, frames, phase, left, right] of RUNS) {
    const registers = words === "LARGE" ? large : { ...none, ...words };
    const run = reverbed(
      registers,
      start === "LARGE" ? own : start,
      made(...input),
      volumes,
      frames,
      phase,
    );
    assert.deepEqual(run.map(told), [left, right], title);
  }
});

// a voice drawn to its body's end or, where it would sound past FRAMES, keyed off at OFF and drawn
// for FRAMES, and the reverb's run TAIL frames past its input
const FRAMES = 110250,
  OFF = 66150,
  TAIL = 44100;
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

// the reverb's run over the site's voices, the loudest that pass sixteen bits in it among them, at
// the depth of their bank's levels: [game, effect, bank, the parity of the left's turns, the left
// told, the right told]
// prettier-ignore
const VOICES = [
  ["AE", "FallingItemLand", "BONEWERK", 0, [154350, "9319a24a52a9868a0b273e18b1876036c9c1806e", 1968, 8331], [154350, "255acd6a8b13984fb711846f8cab246d082736d4", 2347, 8340]],
  ["AE", "FallingItemLand", "BONEWERK", 1, [154350, "90e2bdaf12f6cfccb98653345cd99b663b860c7a", 1971, 8355], [154350, "c683b90dbb1f027ffa7d86603e6b852c28426484", 2344, 8341]],
  ["AO", "FallingItemLand", "D2ENDER", 0, [154350, "1d1001da43ff3783030884f95c774b06db21783a", 1974, 5969], [154350, "92d026a8f9a635974024c8cb931b7df74735dd58", 2349, 5946]],
  ["AO", "FallingItemLand", "D2ENDER", 1, [154350, "bc0b3dc19ed6659567529de6964e1ff8540b5f5e", 1973, 5964], [154350, "8b1981c9e769490d2a23f28c7ea7218fcf6d65a4", 2350, 5954]],
  ["AE", "FallingItemHit", "BAENDER", 1, [68339, "389cdcdc0e60d1bec8edde3cce806eef0cfac126", 1965, 6305], [68339, "1fcdbaed17141f752f1aaba63fe8d40f681e317a", 2340, 6270]],
  ["AO", "RingBellHammer", "D1SNDFX", 0, [154350, "2959e1f182d99b70f58288006e7fff87afe15210", 2240, 4132], [154350, "2169ef092b4d3a42c81464a8186d24b743bf0a30", 2615, 3821]],
  ["AE", "LCDScreen", "BONEWERK", 1, [49325, "83441800ce96e928b7c306b8ae426c86a8d57179", 1959, 84], [49325, "07b47842c53789591559286e5608f2a05821b978", 2336, 93]],
  ["AO", "HintFly", "E1SNDFX", 0, [59845, "f13e8848d72f1a474502f0d230838ae8b78f1c4a", 2032, 719], [59845, "25c90ff75bf53c6ba26e518f538cb4f92e9fede9", 2407, 657]],
];

test("reverb: the network runs as the model does over the site's voices at the depth of their bank's levels", () => {
  for (const [game, effect, bank, phase, left, right] of VOICES) {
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
  assert.ok(DORMANT > 111764);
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
