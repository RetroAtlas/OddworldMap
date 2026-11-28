// The page's sound: a graph of buses on any context it is handed, and the page's own context.

const CUT = 0.005; // the seconds a cut voice falls to nothing over
const EASE = 0.01; // the seconds' constant a bus's level comes to a new one by
const REST = 0.02; // the seconds a hidden tab's cut voices fall in before its context rests
const GESTURES = ["pointerdown", "pointerup", "touchend", "click", "keydown"];
export const PREVIEW = "preview"; // the one bus a duck leaves sounding

// samples as a buffer of one channel at their own rate, which a context of any rate plays
export function buffer(samples, hertz) {
  const held = new AudioBuffer({ length: samples.length, sampleRate: hertz });
  held.copyToChannel(samples, 0);
  return held;
}

// a voice into its bus's dry or wet input, each bus under the master and a clip at full scale, and
// every bus but the preview's with a duck that eases it to silence and back
export function mixer(context, { level = 1 } = {}) {
  const master = context.createGain();
  master.gain.value = level;
  const limiter = context.createWaveShaper();
  limiter.curve = Float32Array.of(-1, 1);
  master.connect(limiter).connect(context.destination);
  let ducked = false;
  const buses = new Map(),
    ducks = new Set();

  function duck(on, at = context.currentTime) {
    ducked = on;
    for (const under of ducks) under.gain.setTargetAtTime(on ? 0 : 1, at, EASE);
  }

  function bus(name) {
    if (buses.has(name)) return buses.get(name);
    const gain = context.createGain(),
      dry = context.createGain(),
      wet = context.createGain();
    dry.connect(gain);
    wet.connect(gain);
    // a bus's duck stands after its level, so that whatever it sends on is ducked with it
    const under = name === PREVIEW ? null : context.createGain();
    if (under) {
      under.gain.value = ducked ? 0 : 1;
      ducks.add(under);
      gain.connect(under).connect(master);
    } else gain.connect(master);
    const sounding = new Set();
    let started = 0,
      ended = 0,
      cuts = 0,
      stands = null,
      last = null;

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
      const over = new Promise((settle) => {
        source.onended = () => {
          if (!sounding.delete(voice)) return; // a source can say twice that it has ended
          ended++;
          out.disconnect();
          settle();
        };
      });
      source.start(when);
      started++;
      sounding.add(voice);
      last = { rate, left, right, wet: sent, frames: buffer.length };
      return { ended: over, stop: (at) => cutOne(voice, at) };
    }

    function cutOne(voice, at = context.currentTime) {
      if (voice.cut || !sounding.has(voice)) return;
      voice.cut = true;
      cuts++;
      for (const { gain } of voice.gains) {
        gain.setValueAtTime(gain.value, at);
        gain.linearRampToValueAtTime(0, at + CUT);
      }
      voice.source.stop(at + CUT);
    }

    function cut(key, at = context.currentTime) {
      for (const voice of sounding) if (key === undefined || voice.key === key) cutOne(voice, at);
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

    const made = {
      play,
      cut,
      level: setLevel,
      counts,
      played: () => last && { ...last, level: stands },
    };
    buses.set(name, made);
    return made;
  }

  return {
    context,
    bus,
    duck,
    ducked: () => ducked,
    counts: () => Object.fromEntries([...buses].map(([name, made]) => [name, made.counts()])),
    played: (name) => buses.get(name)?.played() ?? null,
  };
}

let page = null; // the page's mixer, from the gesture that makes its context
let armed = null;

// the page's mixer while its context runs, else none: no voice starts on a context at rest
export const audio = () => (page?.context.state === "running" ? page : null);
// the state of the page's context, none before it is made, its voices by bus, the last a bus played
// at its level, and its duck
export const audioState = () => page?.context.state ?? "none";
export const voiceCounts = () => page?.counts() ?? {};
export const playedOn = (name) => page?.played(name) ?? null;
export const ducked = () => page?.ducked() ?? false;

// the page's mixer once its context runs, the context made, once, and set running: a gesture's own
// handler calls it ahead of anything it awaits, and none answers where the browser plays no sound
export function ready() {
  try {
    page ??= mixer(new AudioContext({ sampleRate: armed.hertz }), { level: armed.level });
  } catch {
    return Promise.resolve(null);
  }
  if (page.context.state === "running") return Promise.resolve(page);
  return page.context.resume().then(audio, () => null);
}

// a touch-down and Escape carry no leave to play, and a context woken on one stays pending
function gesture() {
  if (!armed.wanted() || audio()) return;
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  ready();
}

function shown() {
  if (!page) return;
  if (document.hidden) setTimeout(() => document.hidden && page.context.suspend(), 1000 * REST);
  else if (armed.wanted()) ready();
}

// wired in the capture phase, so ahead of whatever stops a key and is wired after this call
export function armAudio(wanted, { level, hertz }) {
  armed = { wanted, level, hertz };
  for (const type of GESTURES)
    window.addEventListener(type, gesture, { capture: true, passive: true });
  document.addEventListener("visibilitychange", shown);
}
