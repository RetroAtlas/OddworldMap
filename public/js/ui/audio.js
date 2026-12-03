// The page's sound: a graph of buses on any context it is handed, the page's own context, and a
// sound pressed and played one at a time over what it is handed, which runs in bare Node too.

const CUT = 0.005; // the seconds a cut voice falls to nothing over
const EASE = 0.01; // the seconds' constant a bus's level comes to a new one by
const REST = 0.02; // the seconds a hidden tab's cut voices fall in before its context rests
export const LEAD = 0.025; // the seconds past the clock a press starts its voices at, past a slow device's callback
const GESTURES = ["pointerdown", "pointerup", "touchend", "click", "keydown"];
export const PREVIEW = "preview"; // the one bus a duck leaves sounding

// samples as a buffer of one channel at their own rate, which a context of any rate plays
export function buffer(samples, hertz) {
  const held = new AudioBuffer({ length: samples.length, sampleRate: hertz });
  held.copyToChannel(samples, 0);
  return held;
}

// a voice into its bus's dry or wet input, each bus under the master and a clip at full scale, every
// bus but the preview's with a duck that eases it to silence and back, and a bus's wet input sent to
// a reverb its caller makes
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
    // a bus's duck stands after its level, so that its voices are ducked with it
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
    // the reverb the bus sends to, the share of it the bus hears, how many the bus has made and how
    // many it holds, one let go among them until its cut is over
    let reverb = null,
      share = 0,
      reverbs = 0,
      live = 0;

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
      last = { rate, left, right, wet: sent, frames: buffer.length, hertz: buffer.sampleRate };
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
      reverb?.out.gain.setTargetAtTime(value * share, at, EASE);
      stands = value;
    }

    // a reverb let go: no more input, its output faded to nothing over a cut's time, its network told
    // the time to stop at, and nothing of it left connected once the cut is over, by the context's
    // own clock
    function letGo(at) {
      const { network, into, out, settle } = reverb;
      (into ?? wet).disconnect(network);
      if (into) {
        wet.disconnect(into);
        ducks.delete(into);
      }
      out.gain.setValueAtTime(out.gain.value, at);
      out.gain.linearRampToValueAtTime(0, at + CUT);
      network.port?.postMessage(at + CUT);
      settle(false);
      const over = context.createConstantSource();
      over.offset.value = 0;
      over.connect(out);
      over.onended = () => {
        over.disconnect();
        network.disconnect();
        out.disconnect();
        live--;
      };
      over.start(at);
      over.stop(at + CUT);
      reverb = null;
    }

    // the wet input sent, behind the bus's duck, to a reverb made of the context under a key, the
    // one under another let go, and what it gives heard at a share of the bus's level; at none, or
    // with nothing to make one of, none. The bus's level stands after the reverb, which so hears the
    // voices as their sides alone have them. It answers whether the reverb runs: once its network
    // says so through its port, at once for one that has none, and no where none is made or it is
    // let go first
    function send(value, key = null, make = null, at = context.currentTime) {
      if (reverb && !(value > 0 && make && reverb.key === key)) letGo(at);
      share = value > 0 && make ? value : 0;
      if (!share) return Promise.resolve(false);
      if (reverb) {
        reverb.out.gain.setTargetAtTime((stands ?? 1) * share, at, EASE);
        return reverb.ready;
      }
      const network = make(context);
      if (!network) {
        share = 0;
        return Promise.resolve(false);
      }
      const into = under && context.createGain();
      if (into) {
        into.gain.value = ducked ? 0 : 1;
        ducks.add(into);
        wet.connect(into).connect(network);
      } else wet.connect(network);
      const out = context.createGain();
      out.gain.setValueAtTime((stands ?? 1) * share, at);
      network.connect(out).connect(master);
      let settle = () => {};
      const ready = network.port
        ? new Promise((done) => {
            settle = done;
            network.port.onmessage = ({ data }) => data === "running" && done(true);
          })
        : Promise.resolve(true);
      reverb = { key, network, into, out, ready, settle };
      reverbs++;
      live++;
      return ready;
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
      send,
      counts,
      sending: () => ({ made: reverbs, share, live }),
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
    ducking: () => ducks.size,
    counts: () => Object.fromEntries([...buses].map(([name, made]) => [name, made.counts()])),
    sending: () => Object.fromEntries([...buses].map(([name, made]) => [name, made.sending()])),
    played: (name) => buses.get(name)?.played() ?? null,
  };
}

let page = null; // the page's mixer, from the gesture that makes its context
let armed = null;

// the page's mixer while its context runs, else none: no voice starts on a context at rest
export const audio = () => (page?.context.state === "running" ? page : null);
// the state of the page's context, none before it is made, its voices by bus, the reverbs each bus
// has made and holds and its share of them, the last a bus played at its level, and its duck
export const audioState = () => page?.context.state ?? "none";
export const voiceCounts = () => page?.counts() ?? {};
export const reverbCounts = () => page?.sending() ?? {};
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

let asked = 0; // the requests made on the page, by the last one's id

// what a list asks of a player, send saying whether one heard it, the sound it holds ahead of a request
// a file is still to bring, and the answers it takes
export function pressList(send) {
  let held = null;
  function stop() {
    if (!held) return;
    held = null;
    send({ stop: true });
  }
  return {
    held: () => held,
    stop,
    wait(key, kept = null) {
      if (held?.key === key) {
        stop();
        return null;
      }
      return (held = { id: ++asked, key, kept, coming: true });
    },
    press(key, request, kept = null) {
      if (held?.key === key && !held.coming) {
        stop();
        return "stopped";
      }
      held = { id: ++asked, key, kept };
      if (send({ id: held.id, ...request })) return "pressed";
      held = null;
      return "unheard";
    },
    answer({ id, state, why = null }) {
      if (id !== held?.id || state === "playing") return null;
      const over = { ...held, state, why };
      held = null;
      return over;
    },
  };
}

const later = () => new Promise((go) => setTimeout(go));

// a list's player, over the page's mixer, each voice's bytes and its buffer drawn of them, what a
// request plays, the audio session and the turn waited ahead of each voice's draw
export function pressPlayer({
  ready,
  bodies,
  drawn,
  voicesOf,
  session,
  online,
  said,
  turn = later,
}) {
  let current = 0;
  let voices = null;
  let ducking = null;
  let was = null; // the session's type before a press set it, while one is in hand

  // so that a press plays through a phone's silent switch, from the first request to the last
  function hearable(on) {
    if (!session || on === (was !== null)) return;
    const to = on ? "playback" : was;
    was = on ? session.type : null;
    try {
      session.type = to;
    } catch {
      /* a session that refuses the document */
    }
  }

  function cut() {
    for (const voice of voices ?? []) voice.stop();
    voices = null;
  }

  function letGo() {
    const id = current;
    current = 0;
    cut();
    if (id) said(id, "ended");
  }

  function rest() {
    ducking?.duck(false);
    ducking = null;
    hearable(false);
  }

  function fail(id, why) {
    if (id !== current) return;
    current = 0;
    cut();
    rest();
    said(id, "failed", why);
  }

  // the context woken ahead of any wait, while the gesture that made the request still stands
  async function sound(id, request) {
    const woken = ready();
    const asking = voicesOf(request);
    const landing = asking.voices.map((voice) => bodies(voice));
    const mix = await woken;
    if (!mix) return fail(id, "mute");
    const buffers = [];
    for (const [n, voice] of asking.voices.entries()) {
      const bytes = await landing[n];
      await turn();
      if (id !== current) return;
      if (!bytes) return fail(id, online() ? "unloaded" : "offline");
      try {
        buffers.push(drawn(voice, bytes));
      } catch {
        return fail(id, "undrawable");
      }
    }
    const bus = mix.bus(PREVIEW);
    bus.level(asking.level);
    // every voice pinned to one time, so that a callback falling among their starts parts none, and
    // a voice's start counted in frames at its body's rate from there
    const at = (mix.context?.currentTime ?? 0) + LEAD;
    voices = asking.voices.map(({ rate, left, right, wet, start = 0 }, n) =>
      bus.play({
        buffer: buffers[n],
        rate,
        left,
        right,
        wet,
        when: at + start / buffers[n].sampleRate,
      }),
    );
    mix.duck(true);
    ducking = mix;
    said(id, "playing");
    await Promise.all(voices.map((voice) => voice.ended));
    if (id !== current) return;
    voices = null;
    letGo();
    rest();
  }

  // a request takes the place of whatever was in hand, the session and the duck standing as they are
  function heard(detail) {
    letGo();
    if (detail.stop) return rest();
    const id = (current = detail.id);
    hearable(true);
    sound(id, detail).catch(() => fail(id, "unloaded"));
  }

  function hush() {
    letGo();
    rest();
  }

  return { heard, hush, inHand: () => current };
}
