// The page's sound: a graph of buses on any context it is handed, and the page's own context.

const CUT = 0.005; // the seconds a cut voice falls to nothing over
const EASE = 0.01; // the seconds' constant a bus's level comes to a new one by
const REST = 0.02; // the seconds a hidden tab's cut voices fall in before its context rests
const GESTURES = ["pointerdown", "pointerup", "touchend", "click", "keydown"];

// samples as a buffer of one channel at their own rate, which a context of any rate plays
export function buffer(samples, hertz) {
  const held = new AudioBuffer({ length: samples.length, sampleRate: hertz });
  held.copyToChannel(samples, 0);
  return held;
}

// a voice into its bus's dry or wet input, each bus under the master and a clip at full scale
export function mixer(context, { level = 1 } = {}) {
  const master = context.createGain();
  master.gain.value = level;
  const limiter = context.createWaveShaper();
  limiter.curve = Float32Array.of(-1, 1);
  master.connect(limiter).connect(context.destination);
  const buses = new Map();

  function bus(name) {
    if (buses.has(name)) return buses.get(name);
    const gain = context.createGain(),
      dry = context.createGain(),
      wet = context.createGain();
    dry.connect(gain);
    wet.connect(gain);
    gain.connect(master);
    const sounding = new Set();
    let started = 0,
      ended = 0,
      cuts = 0,
      stands = null;

    function play({ buffer, rate, left, right, wet: sent = false, key = null, when = 0 }) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      const sides = left === right ? [left] : [left, right];
      const merger = sides.length > 1 ? context.createChannelMerger(2) : null;
      const gains = sides.map((side, channel) => {
        const made = context.createGain();
        made.gain.value = side;
        source.connect(made);
        if (merger) made.connect(merger, 0, channel);
        return made;
      });
      const out = merger ?? gains[0];
      out.connect(sent ? wet : dry);
      const voice = { source, gains, key, cut: false };
      source.onended = () => {
        ended++;
        sounding.delete(voice);
        out.disconnect();
      };
      source.start(when);
      started++;
      sounding.add(voice);
    }

    function cut(key, at = context.currentTime) {
      for (const voice of sounding) {
        if (voice.cut || (key !== undefined && voice.key !== key)) continue;
        voice.cut = true;
        cuts++;
        for (const { gain } of voice.gains) {
          gain.setValueAtTime(gain.value, at);
          gain.linearRampToValueAtTime(0, at + CUT);
        }
        voice.source.stop(at + CUT);
      }
    }

    function setLevel(value, at = context.currentTime) {
      if (value === stands) return;
      if (stands === null) gain.gain.setValueAtTime(value, at);
      else gain.gain.setTargetAtTime(value, at, EASE);
      stands = value;
    }

    const counts = () => ({
      started,
      cut: cuts,
      ended,
      sounding: [...sounding].filter((voice) => !voice.cut).length,
    });

    const made = { play, cut, level: setLevel, counts };
    buses.set(name, made);
    return made;
  }

  return {
    context,
    bus,
    counts: () => Object.fromEntries([...buses].map(([name, made]) => [name, made.counts()])),
  };
}

let page = null; // the page's mixer, from the gesture that makes its context
let armed = null;

// the page's mixer while its context runs, else none: no voice starts on a context at rest
export const audio = () => (page?.context.state === "running" ? page : null);
// the state of the page's context, none before it is made, and its voices by bus
export const audioState = () => page?.context.state ?? "none";
export const voiceCounts = () => page?.counts() ?? {};

// the page's context made, once, and set running: for a gesture's own handler to call
export function wake() {
  page ??= mixer(new AudioContext({ sampleRate: armed.hertz }), { level: armed.level });
  if (page.context.state !== "running") page.context.resume().catch(() => {});
}

// a touch-down and Escape carry no leave to play, and a context woken on one stays pending
function gesture() {
  if (!armed.wanted() || audio()) return;
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  wake();
}

function shown() {
  if (!page) return;
  if (document.hidden) setTimeout(() => document.hidden && page.context.suspend(), 1000 * REST);
  else if (armed.wanted()) wake();
}

// wired in the capture phase, so ahead of whatever stops a key and is wired after this call
export function armAudio(wanted, { level, hertz }) {
  armed = { wanted, level, hertz };
  for (const type of GESTURES)
    window.addEventListener(type, gesture, { capture: true, passive: true });
  document.addEventListener("visibilitychange", shown);
}
