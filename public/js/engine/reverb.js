// What the SPU's reverb makes of the voices sent to it, in the integers it keeps, a level's depth as its output
// volume, and in a worklet's scope the network as a processor.

// the 32 registers in the order the SPU has them from 0x1F801DC0, by the published description's names
export const REVERB = [
  "dAPF1",
  "dAPF2",
  "vIIR",
  "vCOMB1",
  "vCOMB2",
  "vCOMB3",
  "vCOMB4",
  "vWALL",
  "vAPF1",
  "vAPF2",
  "mLSAME",
  "mRSAME",
  "mLCOMB1",
  "mRCOMB1",
  "mLCOMB2",
  "mRCOMB2",
  "dLSAME",
  "dRSAME",
  "mLDIFF",
  "mRDIFF",
  "mLCOMB3",
  "mRCOMB3",
  "mLCOMB4",
  "mRCOMB4",
  "dLDIFF",
  "dRDIFF",
  "mLAPF1",
  "mRAPF1",
  "mLAPF2",
  "mRAPF2",
  "vLIN",
  "vRIN",
];
// the 39 taps the input and the output are resampled by, each a part of 0x8000
// prettier-ignore
export const FIR = [
  -0x0001, 0, 0x0002, 0, -0x000a, 0, 0x0023, 0, -0x0067, 0, 0x010a, 0, -0x0268, 0, 0x0534, 0, -0x0b90, 0, 0x2806,
  0x4000, 0x2806, 0, -0x0b90, 0, 0x0534, 0, -0x0268, 0, 0x010a, 0, -0x0067, 0, 0x0023, 0, -0x000a, 0, 0x0002, 0,
  -0x0001,
];
export const PROCESSOR = "reverb"; // the name a worklet runs the network under
export const MODULE = import.meta.url; // where a worklet loads it from
const MEMORY = 0x80000; // the bytes of the SPU's memory, at whose end a work area ends
const PLACES = FIR.flatMap((tap, place) => (tap ? [place] : []));
const TAPS = PLACES.map((place) => FIR[place]);
// a side holds a sample on its own turns alone, which the even taps meet and, off its turn, the middle one
const EVEN = PLACES.filter((place) => place % 2 === 0);
const MIDDLE = FIR.length >> 1;
// the frames the taps reach back over, a power of two: even, so a side's output stands at its turns' places alone
const RING = 64;
const signed = (word) => ((word & 0xffff) ^ 0x8000) - 0x8000;
const held = (s) => (s > 0x7fff ? 0x7fff : s < -0x8000 ? -0x8000 : s);
// a product over 0x8000 cut down, which a sum held whole may pass 32 bits for
const times = (a, b) => Math.floor((a * b) / 0x8000);

// a level's depth as the output volume: its low sixteen bits signed, times 0x7FFF over 127, cut toward zero
export const depth = (word) => Math.trunc((signed(word) * 0x7fff) / 127) & 0xffff;

// the network over its work area: a side's turn at a sample of its input, the left 0, and the buffer a sample on
export function network(registers, start) {
  const v = (name) => signed(registers[name]);
  const m = (name) => 4 * (registers[name] & 0xffff);
  if (v("vIIR") === -0x8000)
    throw new Error("a vIIR of -0x8000, whose writes the published description has negated");
  if (!(start >= 0 && 8 * start < MEMORY))
    throw new Error(`a work area from ${start}, off the SPU's memory`);
  const size = (MEMORY - 8 * start) / 2;
  const ring = new Int32Array(size);
  // a place of halves on from the buffer's, within one ring
  const on = (half) => ((half % size) + size) % size;
  const sides = [
    ["L", "R"],
    ["R", "L"],
  ].map(([own, other]) => ({
    in: v(`v${own}IN`),
    wall: on(m(`d${own}SAME`)),
    before: on(m(`m${own}SAME`) - 1),
    across: on(m(`d${other}DIFF`)),
    same: on(m(`m${own}SAME`)),
    diffBefore: on(m(`m${own}DIFF`) - 1),
    comb1: on(m(`m${own}COMB1`)),
    diff: on(m(`m${own}DIFF`)),
    comb2: on(m(`m${own}COMB2`)),
    comb3: on(m(`m${own}COMB3`)),
    comb4: on(m(`m${own}COMB4`)),
    back1: on(m(`m${own}APF1`) - m("dAPF1")),
    back2: on(m(`m${own}APF2`) - m("dAPF2")),
    apf1: on(m(`m${own}APF1`)),
    apf2: on(m(`m${own}APF2`)),
  }));
  const [comb1, comb2, comb3, comb4] = [1, 2, 3, 4].map((k) => v(`vCOMB${k}`));
  const [apf1, apf2] = [v("vAPF1"), v("vAPF2")];
  const wall = v("vWALL"),
    iir = v("vIIR");
  let at = 0;
  const of = (place) => (at + place < size ? at + place : at + place - size);
  return {
    size,
    // each read and write in the order the published description has the SPU's memory see them
    tick(side, sample) {
      const s = sides[side];
      const heard = times(s.in, sample);
      const own = ring[of(s.wall)],
        before = ring[of(s.before)],
        other = ring[of(s.across)];
      ring[of(s.same)] = held(times(heard + times(own, wall) - before, iir) + before);
      const beside = ring[of(s.diffBefore)],
        echo = ring[of(s.comb1)];
      ring[of(s.diff)] = held(times(heard + times(other, wall) - beside, iir) + beside);
      let out =
        times(comb1, echo) +
        times(comb2, ring[of(s.comb2)]) +
        times(comb3, ring[of(s.comb3)]) +
        times(comb4, ring[of(s.comb4)]);
      const back1 = ring[of(s.back1)],
        back2 = ring[of(s.back2)];
      out -= times(apf1, back1);
      ring[of(s.apf1)] = held(out);
      out = times(out, apf1) + back1;
      out -= times(apf2, back2);
      ring[of(s.apf2)] = held(out);
      out = times(out, apf2) + back2;
      return held(out);
    },
    step() {
      at = at + 1 === size ? 0 : at + 1;
    },
  };
}

// the unit at 44,100 Hz a frame at a time, two samples of input in and the array of two of output out, its left's
// turns on the frames of the parity given
export function unit(registers, start, volumes, phase = 0) {
  const net = network(registers, start);
  const gains = volumes.map(signed);
  const heard = [new Float64Array(RING), new Float64Array(RING)];
  const late = [new Float64Array(RING), new Float64Array(RING)];
  const out = [0, 0];
  let t = phase & 1;
  return (left, right) => {
    const now = t & (RING - 1);
    heard[0][now] = left;
    heard[1][now] = right;
    const side = t & 1;
    const own = heard[side];
    let sum = 0;
    for (let k = 0; k < PLACES.length; k++) sum += TAPS[k] * own[(t - PLACES[k]) & (RING - 1)];
    const given = net.tick(side, held(Math.floor(sum / 0x8000)));
    if (side) net.step();
    late[side][now] = 2 * times(given, gains[side]);
    const mine = late[side];
    let back = 0;
    for (const place of EVEN) back += FIR[place] * mine[(t - place) & (RING - 1)];
    out[side] = Math.floor(back / 0x8000);
    out[1 - side] = Math.floor((FIR[MIDDLE] * late[1 - side][(t - MIDDLE) & (RING - 1)]) / 0x8000);
    t++;
    return out;
  };
}

// [the left, the right] the unit gives of two inputs at 44,100 Hz, past their ends none, for so many frames
export function reverbed(registers, start, inputs, volumes, frames, phase = 0) {
  const turn = unit(registers, start, volumes, phase);
  const out = [new Array(frames), new Array(frames)];
  for (let frame = 0; frame < frames; frame++) {
    const [left, right] = turn(inputs[0][frame] ?? 0, inputs[1][frame] ?? 0);
    out[0][frame] = left;
    out[1][frame] = right;
  }
  return out;
}

// the frames of silence in past which the network stands still until its input comes back: four seconds, past the
// discs' preset's linear response, the integer network's own tail resting at its last bit, which standing still leaves
export const DORMANT = 4 * 44100;

// a channel that brings nothing in: none handed or, as a browser hands an input no voice has joined, one of zeros
function silent(side) {
  if (side) for (let at = 0; at < side.length; at++) if (side[at] !== 0) return false;
  return true;
}

// the voices a bus sends, which carry the main volume's gain, a block at a time through the unit as a worklet hands
// them, none, one channel for both sides or a channel a side: each sample taken back over that gain and rounded, a
// unit off the SPU's own where a bus multiplies a voice's side in floats that the SPU cuts down, and what the unit
// gives handed back under it, and nothing run or written once none has come past DORMANT
export function sends(registers, start, volumes, main) {
  const turn = unit(registers, start, volumes);
  const into = 0x8000 / main,
    back = main / 0x8000;
  let quiet = 0;
  return ([left, right = left], [outLeft, outRight]) => {
    quiet = silent(left) && silent(right) ? quiet + outLeft.length : 0;
    if (quiet > DORMANT) return;
    for (let at = 0; at < outLeft.length; at++) {
      const out = turn(
        left ? Math.round(left[at] * into) : 0,
        right ? Math.round(right[at] * into) : 0,
      );
      outLeft[at] = out[0] * back;
      outRight[at] = out[1] * back;
    }
  };
}

// in a worklet's scope, a bus's voices through the network, which says through its port that it runs once made and
// stops at the context's time a word through its port names
if (typeof globalThis.registerProcessor === "function")
  globalThis.registerProcessor(
    PROCESSOR,
    class extends globalThis.AudioWorkletProcessor {
      constructor({ processorOptions: { registers, start, volumes, main } }) {
        super();
        this.block = sends(registers, start, volumes, main);
        this.until = Infinity;
        this.port.onmessage = ({ data }) => (this.until = data);
        this.port.postMessage("running");
      }

      process([input], [output]) {
        if (globalThis.currentTime >= this.until) return false;
        this.block(input, output);
        return true;
      }
    },
  );
