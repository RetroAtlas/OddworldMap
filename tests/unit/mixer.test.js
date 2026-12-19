import { test } from "node:test";
import assert from "node:assert/strict";
import { mixer } from "../../public/js/ui/audio.js";

const flush = async () => {
  for (let k = 0; k < 12; k++) await Promise.resolve();
};

// a context in a stand-in, its nodes joined to nothing, the sources and the gains it has made, each
// with what it was connected to and a source with the times it was stopped at, a gain with the
// curves it was set to follow and the ramps it was given, and every curve a gain was set to follow
function standIn() {
  const sources = [],
    gains = [],
    curves = [];
  const node = () => {
    const made = {
      to: [],
      followed: [],
      ramped: [],
      gain: {
        value: 1,
        setValueAtTime() {},
        linearRampToValueAtTime: (...args) => made.ramped.push(args),
        setValueCurveAtTime: (...args) => {
          curves.push(args);
          made.followed.push(args);
        },
      },
      connect: (to) => (made.to.push(to), to),
      disconnect() {},
    };
    return made;
  };
  const context = {
    currentTime: 0,
    destination: {},
    createGain() {
      gains.push(node());
      return gains.at(-1);
    },
    createWaveShaper: node,
    createBufferSource() {
      const [to, stops] = [[], []];
      const source = {
        playbackRate: {},
        to,
        stops,
        connect: (node) => to.push(node),
        start() {},
        stop: (at) => stops.push(at),
      };
      sources.push(source);
      return source;
    },
  };
  return { context, sources, gains, curves };
}

test("mixer: a bus counts a voice as ended once, though its source, cut as it plays out, says twice that it has", async () => {
  const { context, sources } = standIn();
  const bus = mixer(context).bus("effects");
  const voice = { buffer: { length: 1, sampleRate: 44100 }, rate: 1, left: 1, right: 1 };
  const [played, cut] = [bus.play(voice), bus.play(voice)];
  const over = [];
  played.ended.then(() => over.push("played"));
  cut.ended.then(() => over.push("cut"));
  cut.stop();
  sources[0].onended();
  sources[1].onended();
  sources[1].onended();
  await flush();
  assert.deepEqual(bus.counts(), { started: 2, cut: 1, ended: 2, sounding: 0 });
  assert.deepEqual(over, ["played", "cut"]);
});

test("mixer: a voice handed a rise sounds through one gain more, set to follow its curve over its seconds from its start or, where that is past, from the clock's time, and a voice handed none makes no such gain", () => {
  const { context, gains, curves } = standIn();
  const bus = mixer(context).bus("effects");
  const voice = { buffer: { length: 1, sampleRate: 44100 }, rate: 1, left: 1, right: 1 };
  const made = (play) => {
    const before = gains.length;
    bus.play(play);
    return gains.length - before;
  };
  const rise = { curve: Float32Array.of(0, 0.5, 1), seconds: 0.25 };
  context.currentTime = 2;
  assert.deepEqual(
    [made(voice), made({ ...voice, rise }), made({ ...voice, rise, when: 3 })],
    [1, 2, 2],
  );
  assert.deepEqual(curves, [
    [rise.curve, 2, 0.25],
    [rise.curve, 3, 0.25],
  ]);
});

test("mixer: a voice handed a loop goes round between its two frames, told as seconds of its buffer's own rate, and is stopped where a rise that ends at nothing ends, from its start or the clock's time, as no other voice is", () => {
  const { context, sources } = standIn();
  const bus = mixer(context).bus("effects");
  const voice = { buffer: { length: 8822, sampleRate: 44100 }, rate: 1, left: 1, right: 1 };
  const loop = [2205, 8820];
  const ends = { curve: Float32Array.of(1, 0.5, 0), seconds: 0.5 };
  const holds = { curve: Float32Array.of(1, 0.5), seconds: 0.5 };
  context.currentTime = 2;
  bus.play(voice);
  bus.play({ ...voice, rise: ends });
  bus.play({ ...voice, loop });
  bus.play({ ...voice, loop, rise: holds });
  bus.play({ ...voice, loop, rise: ends });
  bus.play({ ...voice, loop, rise: ends, when: 3 });
  bus.play({ ...voice, buffer: { length: 8822, sampleRate: 22050 }, loop });
  const none = [undefined, undefined, undefined];
  assert.deepEqual(
    sources.map((source) => [source.loop, source.loopStart, source.loopEnd]),
    [none, none, ...new Array(4).fill([true, 0.05, 0.2]), [true, 0.1, 0.4]],
  );
  assert.deepEqual(
    sources.map(({ stops }) => stops),
    [[], [], [], [], [2.5], [3.5], []],
  );
});

test("mixer: a voice kept sounds through one gain more, which a release sets once to follow its curve, stopping the source where it ends at nothing", () => {
  const { context, sources, gains } = standIn();
  const bus = mixer(context).bus("effects");
  const voice = { buffer: { length: 1, sampleRate: 44100 }, rate: 1, left: 1, right: 1 };
  const rise = { curve: Float32Array.of(0, 1), seconds: 0.25 };
  const before = gains.length;
  bus.play({ ...voice, key: 0 });
  bus.play({ ...voice, key: 1, kept: true });
  bus.play({ ...voice, key: 2, kept: true, rise });
  bus.play({ ...voice, key: 2, kept: true });
  bus.play({ ...voice, key: 3, kept: true });
  const made = gains.slice(before);
  const [side0, eased1, side1, risen2, eased2, side2, eased2b, , eased3] = made;
  assert.equal(made.length, 10);
  assert.deepEqual([sources[0].to, sources[1].to, eased1.to], [[side0], [eased1], [side1]]);
  assert.deepEqual([sources[2].to, risen2.to, eased2.to], [[risen2], [eased2], [side2]]);
  const ends = { curve: Float32Array.of(1, 0.5, 0), seconds: 0.5 };
  const holds = { curve: Float32Array.of(1, 1), seconds: 0.5 };
  context.currentTime = 2;
  bus.release(2, ends, 3);
  bus.release(2, ends, 4);
  assert.deepEqual(
    [eased2.followed, eased2b.followed],
    [[[ends.curve, 3, 0.5]], [[ends.curve, 3, 0.5]]],
  );
  assert.deepEqual([sources[2].stops, sources[3].stops], [[3.5], [3.5]]);
  assert.deepEqual(risen2.followed, [[rise.curve, 0, 0.25]]);
  bus.release(1, holds, 1);
  assert.deepEqual([eased1.followed, sources[1].stops], [[[holds.curve, 2, 0.5]], []]);
  bus.release(0, ends, 3);
  assert.deepEqual([side0.followed, sources[0].stops], [[], []]);
  bus.cut(3, 3);
  bus.release(3, ends, 3);
  assert.deepEqual([eased3.followed, sources[4].stops], [[], [3 + 0.005]]);
  bus.cut(2, 3.25);
  assert.deepEqual([side2.ramped, sources[2].stops], [[[0, 3.25 + 0.005]], [3.5, 3.25 + 0.005]]);
  assert.deepEqual(bus.counts(), { started: 5, cut: 3, ended: 0, sounding: 2 });
  // a release at no time is from the clock's
  bus.play({ ...voice, key: 4, kept: true });
  bus.release(4, ends);
  assert.deepEqual([gains.at(-2).followed, sources[5].stops], [[[ends.curve, 2, 0.5]], [2.5]]);
});
