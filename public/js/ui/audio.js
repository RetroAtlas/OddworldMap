// The page's sound: a graph of buses on any context it is handed, the page's own context, and a
// sound pressed and played one at a time over what it is handed, which runs in bare Node too.

const CUT = 0.005; // the seconds a cut voice falls to nothing over
const EASE = 0.01; // the seconds' constant a bus's level comes to a new one by
const REST = 0.02; // the seconds a hidden tab's cut voices fall in before its context rests
export const SLICE = 8; // the milliseconds a press draws its voices for between turns
export const LEAD = 0.025; // the seconds past the clock a press starts its voices at, past a slow device's callback
const GESTURES = ["pointerdown", "pointerup", "touchend", "click", "keydown"];
export const PREVIEW = "preview"; // the one bus a duck leaves sounding

// samples as a buffer of one channel at their own rate, which a context of any rate plays
export function buffer(samples, hertz) {
  const held = new AudioBuffer({ length: samples.length, sampleRate: hertz });
  held.copyToChannel(samples, 0);
  return held;
}

// a voice into its bus's dry or wet input, each bus's voices and its reverb's output held at full scale
// ahead of its game's main volume, every bus under the master and a clip at full scale, every bus but the
// preview's with a duck that eases its voices to silence and back, and a bus's wet input sent to a
// reverb its caller makes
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
    // the console's mix as read: what the voices and the reverb give, which carry the main volume's
    // gain, taken back over it, held at full scale and given it again, under the bus's level
    const summed = context.createGain(),
      held = context.createWaveShaper(),
      given = context.createGain();
    held.curve = Float32Array.of(-1, 1);
    summed.connect(held).connect(given).connect(gain).connect(master);
    // a bus's duck stands on its voices, ahead of the sum its reverb's output joins
    const under = name === PREVIEW ? null : context.createGain();
    if (under) {
      under.gain.value = ducked ? 0 : 1;
      ducks.add(under);
      under.connect(summed);
    }
    dry.connect(under ?? summed);
    wet.connect(under ?? summed);
    const sounding = new Set();
    let started = 0,
      ended = 0,
      cuts = 0,
      stands = null,
      mained = 1,
      last = null;
    // the reverb the bus sends to, the share of it the bus hears, how many the bus has made and how
    // many it holds, one let go among them until its cut is over
    let reverb = null,
      share = 0,
      reverbs = 0,
      live = 0;

    function play(asked) {
      const { buffer, rate, left, right, wet: sent = false, key = null, when = 0, rise } = asked;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      // a voice handed a loop goes round between two frames of its buffer
      if (asked.loop) {
        source.loop = true;
        [source.loopStart, source.loopEnd] = asked.loop.map((frame) => frame / buffer.sampleRate);
      }
      // a voice handed a rise sounds under a gain that follows its curve from its start
      const risen = rise ? context.createGain() : null;
      if (risen) {
        const from = Math.max(when, context.currentTime);
        risen.gain.setValueCurveAtTime(rise.curve, from, rise.seconds);
        source.connect(risen);
      }
      // and a voice kept under a gain a release sets to follow its own
      const eased = asked.kept ? context.createGain() : null;
      if (eased) (risen ?? source).connect(eased);
      const sides = left === right ? [left] : [left, right];
      const merger = sides.length > 1 ? context.createChannelMerger(2) : null;
      const gains = sides.map((side, channel) => {
        const made = context.createGain();
        made.gain.value = side;
        (eased ?? risen ?? source).connect(made);
        if (merger) made.connect(merger, 0, channel);
        return made;
      });
      const out = merger ?? gains[0];
      out.connect(sent ? wet : dry);
      const voice = { source, gains, key, cut: false, eased };
      const over = new Promise((settle) => {
        source.onended = () => {
          if (!sounding.delete(voice)) return; // a source can say twice that it has ended
          ended++;
          out.disconnect();
          settle();
        };
      });
      source.start(when);
      // and ends by no body, so it is stopped where its rise ends at nothing
      if (asked.loop && rise?.curve.at(-1) === 0)
        source.stop(Math.max(when, context.currentTime) + rise.seconds);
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

    // the voices kept under a key let fall along a curve over its seconds, each once, and stopped
    // where the curve ends at nothing
    function release(key, { curve, seconds }, at = context.currentTime) {
      for (const voice of sounding) {
        if (voice.key !== key || voice.cut || !voice.eased) continue;
        const from = Math.max(at, context.currentTime);
        voice.eased.gain.setValueCurveAtTime(curve, from, seconds);
        if (curve.at(-1) === 0) voice.source.stop(from + seconds);
        voice.eased = null;
      }
    }

    function setLevel(value, at = context.currentTime) {
      if (value === stands) return;
      if (stands === null) gain.gain.setValueAtTime(value, at);
      else gain.gain.setTargetAtTime(value, at, EASE);
      stands = value;
    }

    // the gain of the game's main volume its voices carry
    function setMain(value, at = context.currentTime) {
      if (value === mained) return;
      summed.gain.setValueAtTime(1 / value, at);
      given.gain.setValueAtTime(value, at);
      mained = value;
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
    // one under another let go, and what it gives joined to the voices' sum at a share; at none, or
    // with nothing to make one of, none. The bus's level stands after the sum, so the reverb hears the
    // voices as their sides alone have them. It answers whether the reverb runs: once its network
    // says so through its port, at once for one that has none, and no where none is made or it is
    // let go first
    function send(value, key = null, make = null, at = context.currentTime) {
      if (reverb && !(value > 0 && make && reverb.key === key)) letGo(at);
      share = value > 0 && make ? value : 0;
      if (!share) return Promise.resolve(false);
      if (reverb) {
        reverb.out.gain.setTargetAtTime(share, at, EASE);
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
      out.gain.setValueAtTime(share, at);
      network.connect(out).connect(summed);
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
      release,
      level: setLevel,
      main: setMain,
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
let added = null; // the worklets the page's context runs, added as it is made and again after a failure

// the page's mixer while its context runs, else none: no voice starts on a context at rest
export const audio = () => (page?.context.state === "running" ? page : null);
// the state of the page's context, none before it is made, its voices by bus, the reverbs each bus
// has made and holds and its share of them, the last a bus played at its level, and its duck
export const audioState = () => page?.context.state ?? "none";
export const voiceCounts = () => page?.counts() ?? {};
export const reverbCounts = () => page?.sending() ?? {};
export const playedOn = (name) => page?.played(name) ?? null;
export const ducked = () => page?.ducked() ?? false;

// whether the worklets the page is armed with are in its context, added once it is made and asked
// again at the next ask after an add that failed
export function worklets() {
  if (!page || !armed.worklets.length) return Promise.resolve(false);
  added ??= Promise.resolve()
    .then(() => Promise.all(armed.worklets.map((url) => page.context.audioWorklet.addModule(url))))
    .then(
      () => true,
      () => ((added = null), false),
    );
  return added;
}

// the page's mixer once its context runs, the context made, once, its worklets added as it is and
// waited on by none, and set running: a gesture's own handler calls it ahead of anything it awaits,
// and none answers where the browser plays no sound
export function ready() {
  try {
    page ??= mixer(new AudioContext({ sampleRate: armed.hertz }), { level: armed.level });
  } catch {
    return Promise.resolve(null);
  }
  worklets();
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
export function armAudio(wanted, { level, hertz, worklets = [] }) {
  armed = { wanted, level, hertz, worklets };
  for (const type of GESTURES)
    window.addEventListener(type, gesture, { capture: true, passive: true });
  document.addEventListener("visibilitychange", shown);
}

let asked = 0; // the requests made on the page, by the last one's id

// what a list asks of a player, send saying whether one heard it, the sound it holds ahead of a request
// a file is still to bring, and the answers it takes
export function pressList(send) {
  let held = null;
  // whatever is in hand let go, and whatever it left ringing with it
  function stop() {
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
const after = (ms) => new Promise((go) => setTimeout(go, ms));
const now = () => performance.now();

// a list's player, over the page's mixer and whether its worklets are in, each voice's bytes and its
// buffer drawn of them, what a request plays, the reverb made of what it is heard through, the audio
// session, the turn waited ahead of a voice's draw once its draws have run a slice of the clock in
// milliseconds since the last, and a wait of milliseconds: the most a press waits for its reverb past
// its own draws, and how long a reverb rings on past a press's voices
export function pressPlayer({
  ready,
  worklets = () => Promise.resolve(false),
  bodies,
  drawn,
  voicesOf,
  reverb = null,
  session,
  online,
  said,
  turn = later,
  clock = now,
  wait = after,
  bound = 0,
  tail = 0,
}) {
  let current = 0;
  let voices = null;
  let ducking = null;
  let sent = null; // the mixer a request's reverb stands on and the key it stands under there
  let ringing = null; // the tail a press's reverb rings on with past its voices
  let was = null; // the session's type before a press set it, while one is in hand

  // so that a press plays through a phone's silent switch, from the first request to the last and
  // through the tail the last leaves ringing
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
    if (!ringing) hearable(false);
  }

  // a reverb's tail cut, nothing sounding once let go
  function quiet() {
    sent?.mix.bus(PREVIEW).send(0);
    sent = null;
    ringing = null;
  }

  // the session kept through the tail a press's reverb rings on with, until it has rung out
  function ringOut() {
    const held = (ringing = {});
    wait(tail).then(() => {
      if (ringing !== held) return;
      ringing = null;
      if (!current) hearable(false);
    });
  }

  function fail(id, why) {
    if (id !== current) return;
    current = 0;
    cut();
    rest();
    said(id, "failed", why);
  }

  // the context woken and its worklets asked for ahead of any wait, while the gesture that made the
  // request still stands, its voices told at once or, where they wait on files, once those are in,
  // none where one did not come, and the reverb sent to once the worklets are in, ahead of the bodies'
  // wait and the draws, so that its network runs by the time the voices start or the press plays dry
  async function sound(id, request) {
    const woken = ready();
    const arming = worklets();
    let asking;
    try {
      asking = voicesOf(request, { turn, clock, live: () => id === current });
      if (typeof asking?.then === "function") asking = await asking;
    } catch {
      return fail(id, "undrawable");
    }
    if (id !== current) return;
    if (!asking) return fail(id, online() ? "unloaded" : "offline");
    if (asking.why) return fail(id, asking.why);
    const landing = asking.voices.map((voice) => bodies(voice));
    const mix = await woken;
    if (!mix) return fail(id, "mute");
    const bus = mix.bus(PREVIEW);
    bus.level(asking.level);
    bus.main(asking.main);
    const through = reverb && asking.reverb;
    const fed = asking.voices.some((voice) => voice.wet);
    let waited = false;
    const hearing =
      fed &&
      through &&
      arming.then((armed) => {
        if (!armed || waited || id !== current) return false;
        sent = { mix, key: through.key };
        return bus.send(through.share, through.key, (context) => reverb(context, through));
      });
    const buffers = [];
    let since = clock();
    for (const [n, voice] of asking.voices.entries()) {
      const bytes = await landing[n];
      if (clock() - since >= SLICE) {
        await turn();
        since = clock();
      }
      if (id !== current) return;
      if (!bytes) return fail(id, online() ? "unloaded" : "offline");
      try {
        buffers.push(drawn(voice, bytes));
      } catch {
        return fail(id, "undrawable");
      }
    }
    // a press that sends its reverb no voice makes none and leaves its bank's own to ring
    const wet = hearing
      ? await Promise.race([hearing, wait(bound).then(() => false)])
      : through && sent?.key === through.key;
    waited = true;
    if (id !== current) return;
    if (!wet) {
      bus.send(0);
      sent = null;
      ringing = null;
    }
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
    if (wet) ringOut();
    rest();
  }

  // a request takes the place of whatever was in hand, the session and the duck standing as they are
  function heard(detail) {
    letGo();
    if (detail.stop) return (quiet(), rest());
    const id = (current = detail.id);
    hearable(true);
    sound(id, detail).catch(() => fail(id, "unloaded"));
  }

  function hush() {
    letGo();
    quiet();
    rest();
  }

  return { heard, hush, inHand: () => current };
}
