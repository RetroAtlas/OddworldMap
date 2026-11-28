import { test } from "node:test";
import assert from "node:assert/strict";
import { mixer } from "../../public/js/ui/audio.js";

const flush = async () => {
  for (let k = 0; k < 12; k++) await Promise.resolve();
};

// a context in a stand-in, its nodes joined to nothing, and the sources it has made
function standIn() {
  const sources = [];
  const node = () => ({
    gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} },
    connect: (to) => to,
    disconnect() {},
  });
  const context = {
    currentTime: 0,
    destination: {},
    createGain: node,
    createWaveShaper: node,
    createBufferSource() {
      const source = { playbackRate: {}, connect() {}, start() {}, stop() {} };
      sources.push(source);
      return source;
    },
  };
  return { context, sources };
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
