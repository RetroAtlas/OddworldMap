import { test } from "node:test";
import assert from "node:assert/strict";
import { mixer } from "../../public/js/ui/audio.js";

const flush = async () => {
  for (let k = 0; k < 12; k++) await Promise.resolve();
};

// a context in a stand-in, its nodes joined to nothing, the sources and the gains it has made and
// the curves its gains were set to follow
function standIn() {
  const sources = [],
    gains = [],
    curves = [];
  const node = () => ({
    gain: {
      value: 1,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      setValueCurveAtTime: (...args) => curves.push(args),
    },
    connect: (to) => to,
    disconnect() {},
  });
  const context = {
    currentTime: 0,
    destination: {},
    createGain() {
      gains.push(node());
      return gains.at(-1);
    },
    createWaveShaper: node,
    createBufferSource() {
      const source = { playbackRate: {}, connect() {}, start() {}, stop() {} };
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
