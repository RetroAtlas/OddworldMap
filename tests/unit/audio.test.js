import { test } from "node:test";
import assert from "node:assert/strict";

const defer = () => {
  let settle, reject;
  const promise = new Promise((done, fail) => ((settle = done), (reject = fail)));
  return { promise, settle, reject };
};
const flush = async () => {
  for (let k = 0; k < 12; k++) await Promise.resolve();
};

// the page's own context in a stand-in: one that rests until its resume is told to settle, each
// worklet's add answered when the test says
const made = [];
const node = () => ({ gain: { value: 1 }, connect: (to) => to });
globalThis.window = { addEventListener() {} };
globalThis.document = { addEventListener() {}, hidden: false };
globalThis.AudioContext = class {
  constructor({ sampleRate }) {
    Object.assign(this, { sampleRate, state: "suspended", currentTime: 0, destination: {} });
    this.adds = [];
    this.waking = defer();
    this.audioWorklet = {
      addModule: (url) => {
        const added = defer();
        this.adds.push({ url, ...added });
        return added.promise;
      },
    };
    made.push(this);
  }
  resume() {
    return this.waking.promise.then(() => (this.state = "running"));
  }
  createGain() {
    return node();
  }
  createWaveShaper() {
    return node();
  }
};
const { armAudio, ready, worklets } = await import("../../public/js/ui/audio.js");

test("audio: ready answers a resting context once it has resumed, its worklets added as it is made and waited on by none, and an add that failed asked again", async () => {
  armAudio(() => false, { level: 1, hertz: 44100, worklets: ["reverb.js"] });
  let answered = null;
  ready().then((mix) => (answered = mix));
  await flush();
  const [context] = made;
  assert.deepEqual(
    [context.sampleRate, context.adds.map(({ url }) => url)],
    [44100, ["reverb.js"]],
  );
  assert.equal(answered, null, "no answer while the context rests");
  context.waking.settle();
  await flush();
  assert.equal(answered?.context, context, "an answer once it runs, the worklet's add still out");
  const first = worklets();
  context.adds[0].reject(new Error("the module did not load"));
  assert.equal(await first, false);
  const again = worklets();
  await flush();
  assert.equal(context.adds.length, 2, "an add that failed asked again");
  context.adds[1].settle();
  assert.equal(await again, true);
  assert.equal(await worklets(), true);
  assert.equal(context.adds.length, 2, "an add that came in kept");
});
