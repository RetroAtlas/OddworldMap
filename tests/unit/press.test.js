import { test } from "node:test";
import assert from "node:assert/strict";
import { LEAD, SLICE, pressList, pressPlayer } from "../../public/js/ui/audio.js";

const defer = () => {
  let settle;
  const promise = new Promise((done) => (settle = done));
  return { promise, settle };
};
const flush = async () => {
  for (let k = 0; k < 12; k++) await Promise.resolve();
};

// the milliseconds a press waits for its reverb past its draws and its reverb rings on past it
const BOUND = 250,
  TAIL = 4000,
  MANY = 120; // the voices of a long tune's press

// a page's sound in stand-ins that wait to be told, and a list, wired as the page wires them: the
// worklets in and each reverb running at once, or each when the test says, and every draw waiting its
// turn, or each taking the milliseconds of the clock the test says
function world({ session: refusing = false, arming = false, readying = false, drawing = 0 } = {}) {
  const w = { running: false, waking: [], bodies: new Map(), voices: [], ducked: false };
  Object.assign(w, { dry: false, bank: "here" });
  Object.assign(w, { online: true, errors: [], said: [], log: [], turns: [], drawn: [] });
  Object.assign(w, { sends: [], asked: new Map(), arms: [], readies: [], waits: [], telling: [] });
  const session = {
    kept: "auto",
    get type() {
      return this.kept;
    },
    set type(to) {
      if (refusing) throw new Error("the document is not fully active");
      w.log.push(to);
      this.kept = to;
    },
  };
  const mix = {
    duck: (on) => (w.ducked = on),
    bus: () => ({
      level() {},
      main() {},
      send(value, key, make) {
        const sent = { value, key, made: make ? make("context") : null };
        w.sends.push(sent);
        if (!(value > 0 && make)) return Promise.resolve(false);
        if (!readying) return Promise.resolve(true);
        const ready = defer();
        w.readies.push({ ...ready, sent });
        return ready.promise;
      },
      play({ buffer }) {
        const over = defer();
        const voice = { request: player.inHand(), file: buffer, cut: false, done: false, over };
        if (!voice.request) w.errors.push("a voice started with no request in hand");
        over.promise.then(() => (voice.done = true));
        w.voices.push(voice);
        return {
          ended: over.promise,
          stop() {
            if (voice.done) w.errors.push("a voice that had played out was cut");
            voice.cut = true;
          },
        };
      },
    }),
  };
  const worklets = () => {
    if (!arming) return Promise.resolve(true);
    const armed = defer();
    w.arms.push(armed);
    return armed.promise;
  };
  const wait = (ms) => {
    const waiting = { ...defer(), ms, done: false };
    waiting.promise.then(() => (waiting.done = true));
    w.waits.push(waiting);
    return waiting.promise;
  };
  const ready = () => {
    if (w.running) return Promise.resolve(mix);
    const waking = defer();
    w.waking.push(waking);
    return waking.promise;
  };
  const bodies = ({ file }) => {
    const had = w.bodies.get(file);
    if (had && had.state !== false) return had.promise;
    const coming = { ...defer(), state: null };
    w.bodies.set(file, coming);
    return coming.promise;
  };
  // the first press is heard through a reverb and the second through none, its voices told once a
  // step says what they wait on is in, or that it did not come
  const voicesOf = ({ calls, late }) => {
    if (!Array.isArray(calls)) throw new Error("a request of another shape");
    const request = player.inHand();
    const reverb = calls.length === 1 ? { key: w.bank, share: 0.5 } : null;
    w.asked.set(request, reverb);
    const asking = {
      level: 1,
      reverb,
      voices: calls.map((file) => ({ file, request, rate: 1, left: 1, right: 1, wet: !w.dry })),
    };
    if (!late) return asking;
    const told = defer();
    w.telling.push({ ...told, asking });
    return told.promise;
  };
  let turned = 0; // the voices drawn since the last turn
  let read = 0; // the clock's milliseconds
  const drawn = (voice, bytes) => {
    if (voice.request !== player.inHand()) w.errors.push("a voice drawn for a request let go");
    if (!drawing && turned++) w.errors.push("two voices drawn in one turn");
    read += drawing;
    w.drawn.push(voice.file);
    if (bytes === "broken") throw new Error("a voice that never ends");
    return bytes;
  };
  const turn = () => {
    const waiting = defer();
    w.turns.push(waiting);
    return waiting.promise;
  };
  const clock = () => (drawing ? read : (read += SLICE));
  let list = null;
  const player = pressPlayer({
    ready,
    worklets,
    bodies,
    drawn,
    turn,
    clock,
    wait,
    bound: BOUND,
    tail: TAIL,
    voicesOf,
    reverb: (context, through) => ({ context, through }),
    session,
    online: () => w.online,
    said: (id, state, why = null) => {
      w.said.push({ id, state, why });
      list.answer({ id, state, why });
    },
  });
  list = pressList((detail) => (player.heard(detail), true));
  const land = (file, held) => {
    const coming = w.bodies.get(file);
    if (!coming || coming.state !== null) return false;
    coming.state = held === "broken" ? held : held && file;
    coming.settle(coming.state);
  };
  const steps = {
    pressA: () => list.press("A", { calls: ["a"] }),
    pressB: () => list.press("B", { calls: ["b", "a"], late: true }),
    pressMany: () => list.press("M", { calls: Array(MANY).fill("a") }),
    close: () => list.stop(),
    hide: () => player.hush(),
    wake: () => {
      if (!w.waking.length) return false;
      w.running = true;
      for (const waking of w.waking.splice(0)) waking.settle(mix);
    },
    refuse: () => {
      if (!w.waking.length) return false;
      for (const waking of w.waking.splice(0)) waking.settle(null);
    },
    tell: () => {
      if (!w.telling.length) return false;
      for (const told of w.telling.splice(0)) told.settle(told.asking);
    },
    untell: () => {
      if (!w.telling.length) return false;
      for (const told of w.telling.splice(0)) told.settle(null);
    },
    outdate: () => {
      if (!w.telling.length) return false;
      for (const told of w.telling.splice(0)) told.settle({ why: "updated" });
    },
    landA: () => land("a", true),
    landB: () => land("b", true),
    failA: () => land("a", false),
    breakA: () => land("a", "broken"),
    turn: () => {
      if (!w.turns.length) return false;
      turned = 0;
      for (const waiting of w.turns.splice(0)) waiting.settle();
    },
    fade: () => {
      const cut = w.voices.filter((v) => v.cut && !v.done);
      if (!cut.length) return false;
      for (const v of cut) v.over.settle();
    },
    playOut: () => {
      const on = w.voices.filter((v) => !v.cut && !v.done);
      if (!on.length) return false;
      for (const v of on) v.over.settle();
    },
    ringOut: () => {
      const ringing = w.waits.filter((x) => x.ms === TAIL && !x.done);
      if (!ringing.length) return false;
      for (const x of ringing) x.settle();
    },
  };
  return { w, session, player, list, steps };
}

// what a step leaves that the press is never to: each the shortest sequence of steps found to leave it
function broken(W, was) {
  const { w, session, player, list } = W;
  const now = player.inHand();
  const bad = [...w.errors];
  const sounding = w.voices.filter((v) => !v.cut && !v.done);
  if (sounding.some((v) => v.request !== now)) bad.push("a voice sounds for a request not in hand");
  if (new Set(sounding.map((v) => v.request)).size > 1)
    bad.push("voices of two requests sound at once");
  if (sounding.length && !w.ducked) bad.push("a press sounds with the map's effects not ducked");
  if (w.ducked && !now) bad.push("the map's effects ducked with no request in hand");
  if (was.ducked && was.now && now && !w.ducked)
    bad.push("a request taking another's place lifted the duck");
  const [last] = w.sends.slice(-1);
  const ringing = !now && last?.value > 0 && w.waits.some((x) => x.ms === TAIL && !x.done);
  if ((session.kept === "playback") !== (!!now || ringing))
    bad.push("the session other than playback exactly while a request is in hand or a tail rings");
  const set = w.log.length - was.log;
  if (set > 1 || (set === 1 && was.now && now))
    bad.push("the session set again with a request still in hand");
  if ((list.held()?.id ?? 0) !== now) bad.push("the list holds another request than the player");
  const reverb = w.asked.get(now);
  const through = reverb
    ? last?.value === reverb.share && last.key === reverb.key && last.made?.through === reverb
    : last?.value === 0;
  if (sounding.length && !through) bad.push("a press sounds through another reverb than its own");
  if (["close", "hide"].includes(was.step) && last && last.value !== 0)
    bad.push("a stop or a hidden tab leaves a reverb ringing");
  if (was.step === "playOut" && w.sends.length !== was.sends) bad.push("a press played out sends");
  const over = new Map();
  for (const { id, state } of w.said)
    if (state !== "playing") over.set(id, (over.get(id) ?? 0) + 1);
  if ([...over.values()].some((n) => n > 1)) bad.push("a request answered over more than once");
  return bad;
}

async function explore(depth, names) {
  const found = new Map();
  let runs = 0;
  async function walk(prefix) {
    if (prefix.length === depth) return;
    for (const name of names) {
      const W = world();
      let applied = true;
      for (const [n, step] of [...prefix, name].entries()) {
        const was = { now: W.player.inHand(), ducked: W.w.ducked, log: W.w.log.length };
        Object.assign(was, { step, sends: W.w.sends.length });
        if (W.steps[step]() === false) {
          applied = false;
          break;
        }
        await flush();
        if (n === prefix.length)
          for (const why of broken(W, was)) if (!found.has(why)) found.set(why, [...prefix, name]);
      }
      if (!applied) continue;
      runs++;
      await walk([...prefix, name]);
    }
  }
  await walk([]);
  return { runs, found: Object.fromEntries([...found].map(([why, seq]) => [why, seq.join(" ")])) };
}

const STEPS = [
  "pressA",
  "pressB",
  "tell",
  "untell",
  "close",
  "hide",
  "wake",
  "refuse",
  "landA",
  "landB",
  "failA",
  "breakA",
  "turn",
  "fade",
  "playOut",
  "ringOut",
];

test("press: over every interleaving of two presses, the second's voices told late or not at all, a stop, a hidden tab, a context waking or refusing, bodies landing, failing or landing undrawable, the turns between draws, voices fading or playing out and a tail ringing out, one request sounds at a time and only the one in hand, no voice is drawn for a request let go nor two in a turn, the map's effects are ducked from its first sound until none is in hand, a press sounds through its own reverb, which a stop, a close once it has played out and a hidden tab cut and its playing out leaves ringing, the audio session stands at playback exactly while one is in hand or the tail it left rings, and the list holds what the player holds", async () => {
  const { runs, found } = await explore(6, STEPS);
  assert.deepEqual(found, {});
  assert.ok(runs > 80000, `${runs} sequences walked`);
});

test("press: a request answers its list once, playing and then over, or failed with why, a file its voices wait on that did not come among it, and a map updated under it", async () => {
  const W = world();
  W.steps.pressA();
  await flush();
  W.steps.wake();
  W.steps.landA();
  await flush();
  W.steps.turn();
  await flush();
  W.steps.playOut();
  await flush();
  W.steps.ringOut();
  await flush();
  const id = W.w.said[0].id;
  assert.deepEqual(W.w.said, [
    { id, state: "playing", why: null },
    { id, state: "ended", why: null },
  ]);
  assert.deepEqual(W.w.log, ["playback", "auto"]);
  for (const [why, steps] of [
    ["unloaded", ["pressA", "wake", "failA", "turn"]],
    ["offline", ["offline", "pressA", "wake", "failA", "turn"]],
    ["undrawable", ["pressA", "wake", "breakA", "turn"]],
    ["unloaded", ["pressB", "wake", "untell"]],
    ["offline", ["offline", "pressB", "untell"]],
    ["updated", ["pressB", "wake", "outdate"]],
  ]) {
    const F = world();
    for (const step of steps) {
      if (step === "offline") F.w.online = false;
      else F.steps[step]();
      await flush();
    }
    assert.equal(F.w.said.at(-1).why, why);
    assert.equal(F.player.inHand(), 0, why);
  }
});

test("press: a press draws a voice a turn once its bytes are in, and nothing once it is let go", async () => {
  const W = world();
  W.steps.pressB();
  await flush();
  W.steps.tell();
  await flush();
  W.steps.wake();
  W.steps.landA();
  W.steps.landB();
  await flush();
  assert.deepEqual([W.w.drawn, W.w.turns.length], [[], 1]);
  W.steps.turn();
  await flush();
  assert.deepEqual([W.w.drawn, W.w.voices.length], [["b"], 0]);
  W.steps.turn();
  await flush();
  assert.deepEqual([W.w.drawn, W.w.voices.length], [["b", "a"], 2]);
  const S = world();
  S.steps.pressB();
  await flush();
  S.steps.tell();
  await flush();
  S.steps.wake();
  S.steps.landA();
  S.steps.landB();
  await flush();
  S.steps.turn();
  await flush();
  S.steps.close();
  await flush();
  assert.equal(S.steps.turn(), undefined);
  await flush();
  assert.deepEqual([S.w.drawn, S.w.voices.length, S.w.turns.length], [["b"], 0, 0]);
  assert.deepEqual(S.w.errors, []);
});

test("press: a press draws its voices a slice of the clock at a time, waiting a turn between slices and not before each voice, and starts them once all are drawn", async () => {
  const W = world({ drawing: 1 });
  W.steps.pressMany();
  await flush();
  W.steps.wake();
  W.steps.landA();
  await flush();
  let turns = 0;
  while (W.steps.turn() !== false) {
    turns++;
    await flush();
  }
  assert.deepEqual(
    [W.w.drawn.length, turns, W.w.voices.length],
    [MANY, Math.floor((MANY - 1) / SLICE), MANY],
  );
  assert.deepEqual(W.w.errors, []);
});

// a press of A taken to its draws, the worklets and the reverb answering when the test says
async function drawnA(W) {
  W.steps.pressA();
  await flush();
  W.steps.wake();
  W.steps.landA();
  await flush();
  W.steps.turn();
  await flush();
}
const sounding = (W) => W.w.voices.filter((v) => !v.cut && !v.done).length;

test("press: a press starts no voice until its reverb's worklets are in and its network says it runs, plays dry once it has waited the bound past its draws, and asks for no reverb once let go", async () => {
  const late = world({ arming: true, readying: true });
  await drawnA(late);
  assert.equal(sounding(late), 0);
  late.w.arms[0].settle(true);
  await flush();
  assert.deepEqual([sounding(late), late.w.sends.at(-1).value], [0, 0.5]);
  late.w.readies[0].settle(true);
  await flush();
  assert.deepEqual([sounding(late), late.w.sends.at(-1).value], [1, 0.5]);
  const silent = world({ arming: true, readying: true });
  await drawnA(silent);
  silent.w.arms[0].settle(true);
  await flush();
  silent.w.waits.find((x) => x.ms === BOUND).settle();
  await flush();
  assert.deepEqual([sounding(silent), silent.w.sends.at(-1).value], [1, 0]);
  const stalled = world({ arming: true });
  await drawnA(stalled);
  stalled.w.waits.find((x) => x.ms === BOUND).settle();
  await flush();
  assert.deepEqual([sounding(stalled), stalled.w.sends.map((sent) => sent.value)], [1, [0]]);
  stalled.w.arms[0].settle(true);
  await flush();
  assert.deepEqual(
    stalled.w.sends.map((sent) => sent.value),
    [0],
    "a reverb asked for no more",
  );
  const gone = world({ arming: true });
  await drawnA(gone);
  gone.steps.close();
  await flush();
  gone.w.arms[0].settle(true);
  await flush();
  assert.deepEqual(gone.w.sends, [], "a press let go before its worklets came");
  assert.deepEqual(
    [late, silent, stalled, gone].flatMap((W) => W.w.errors),
    [],
  );
});

test("press: a press asks for its reverb's worklets as it starts, ahead of the wait for its files", async () => {
  const W = world({ arming: true });
  W.list.press("L", { calls: ["a"], late: true });
  await flush();
  assert.equal(W.w.arms.length, 1, "asked with its voices yet to be told");
  W.steps.tell();
  W.steps.wake();
  W.steps.landA();
  await flush();
  W.steps.turn();
  await flush();
  W.w.arms[0].settle(true);
  await flush();
  assert.deepEqual([W.w.arms.length, W.w.sends.at(-1).value], [1, 0.5]);
  assert.deepEqual(W.w.errors, []);
});

test("press: a press whose reverb's worklets fail to come plays dry, and the next press asks for them again", async () => {
  const W = world({ arming: true });
  await drawnA(W);
  W.w.arms[0].settle(false);
  await flush();
  assert.deepEqual([sounding(W), W.w.sends.map((sent) => sent.value)], [1, [0]]);
  W.steps.playOut();
  await flush();
  W.steps.pressA();
  await flush();
  W.steps.landA();
  await flush();
  W.steps.turn();
  await flush();
  assert.equal(W.w.arms.length, 2);
  W.w.arms[1].settle(true);
  await flush();
  assert.deepEqual([sounding(W), W.w.sends.at(-1).value], [1, 0.5]);
});

test("press: a press asks for its reverb where one of its voices is sent to it, and one whose voices are all dry asks for none and starts them as its draws are done, with no wait", async () => {
  const pressing = async (voices) => {
    const sends = [],
      waits = [];
    let started = 0;
    const running = new Promise(() => {});
    const mix = {
      duck() {},
      bus: () => ({
        level() {},
        main() {},
        send: (value) => (sends.push(value), value > 0 ? running : Promise.resolve(false)),
        play: () => (started++, { ended: new Promise(() => {}), stop() {} }),
      }),
    };
    const player = pressPlayer({
      ready: () => Promise.resolve(mix),
      worklets: () => Promise.resolve(true),
      bodies: () => Promise.resolve("bytes"),
      drawn: () => ({ sampleRate: 100 }),
      voicesOf: () => ({ level: 1, main: 1, reverb: { share: 0.5, key: "here" }, voices }),
      reverb: () => ({}),
      session: null,
      online: () => true,
      said() {},
      turn: () => Promise.resolve(),
      clock: () => 0,
      wait: (ms) => (waits.push(ms), new Promise(() => {})),
      bound: BOUND,
    });
    player.heard({ id: 1, calls: [] });
    await flush();
    return { started, sends, waits };
  };
  const dry = { rate: 1, left: 1, right: 1, wet: false },
    sent = { ...dry, wet: true };
  assert.deepEqual(await pressing([dry, dry]), { started: 2, sends: [0], waits: [] });
  for (const voices of [
    [dry, sent],
    [sent, dry],
  ])
    assert.deepEqual(await pressing(voices), { started: 0, sends: [0.5], waits: [BOUND] });
});

test("press: a press that sends its reverb no voice leaves one that stands under its bank's key ringing, the session at playback through its tail, lets go of one under another's, and finds none to leave where the last never ran", async () => {
  // a press of dry voices taking A's place as it sounds
  const dryOver = async (W) => {
    W.w.dry = true;
    W.list.press("D", { calls: ["a"] });
    await flush();
    W.steps.turn();
    await flush();
  };
  const own = world();
  await drawnA(own);
  await dryOver(own);
  assert.deepEqual([sounding(own), own.w.sends.map((sent) => sent.value)], [1, [0.5]]);
  own.steps.playOut();
  await flush();
  assert.deepEqual(own.w.log, ["playback"]);
  own.steps.ringOut();
  await flush();
  assert.deepEqual(own.w.log, ["playback", "auto"]);
  const other = world();
  await drawnA(other);
  other.w.bank = "there";
  await dryOver(other);
  assert.deepEqual([sounding(other), other.w.sends.map((sent) => sent.value)], [1, [0.5, 0]]);
  other.steps.playOut();
  await flush();
  assert.deepEqual(other.w.log, ["playback", "auto"]);
  const unrun = world({ readying: true });
  await drawnA(unrun);
  unrun.w.waits.find((x) => x.ms === BOUND).settle();
  await flush();
  await dryOver(unrun);
  unrun.steps.playOut();
  await flush();
  assert.deepEqual(
    [unrun.w.sends.map((sent) => sent.value), unrun.w.log],
    [
      [0.5, 0, 0],
      ["playback", "auto"],
    ],
  );
  assert.deepEqual(
    [own, other, unrun].flatMap((W) => W.w.errors),
    [],
  );
});

test("press: the session stands at playback through the tail a press leaves ringing, back once it has rung out, at once at a stop, and as a press heard through none that cut the tail ends", async () => {
  const W = world();
  await drawnA(W);
  W.steps.playOut();
  await flush();
  assert.deepEqual(W.w.log, ["playback"]);
  W.steps.ringOut();
  await flush();
  assert.deepEqual(W.w.log, ["playback", "auto"]);
  const S = world();
  await drawnA(S);
  S.steps.playOut();
  await flush();
  S.steps.close();
  await flush();
  assert.deepEqual([S.w.log, S.w.sends.at(-1).value], [["playback", "auto"], 0]);
  const D = world();
  D.steps.pressB();
  await flush();
  D.steps.tell();
  await flush();
  D.steps.wake();
  D.steps.landA();
  D.steps.landB();
  await flush();
  D.steps.turn();
  await flush();
  D.steps.turn();
  await flush();
  D.steps.playOut();
  await flush();
  assert.deepEqual(D.w.log, ["playback", "auto"], "a press heard through no reverb");
  const T = world();
  await drawnA(T);
  T.steps.playOut();
  await flush();
  T.steps.pressB();
  await flush();
  T.steps.tell();
  await flush();
  T.steps.landB();
  await flush();
  T.steps.turn();
  await flush();
  T.steps.turn();
  await flush();
  T.steps.playOut();
  await flush();
  assert.deepEqual(
    [T.w.log, T.w.sends.at(-1).value],
    [["playback", "auto"], 0],
    "a dry press after a tail",
  );
});

test("press: a context that refuses to run answers its request as mute", async () => {
  const W = world();
  W.steps.pressA();
  await flush();
  W.steps.refuse();
  await flush();
  assert.deepEqual(
    W.w.said.map(({ state, why }) => [state, why]),
    [["failed", "mute"]],
  );
  assert.equal(W.list.held(), null);
});

test("press: a request whose sound cannot be told fails and lets go of all it held", async () => {
  const W = world();
  assert.equal(W.list.press("C", { calls: "x" }), "pressed");
  await flush();
  assert.deepEqual(
    W.w.said.map(({ state, why }) => [state, why]),
    [["failed", "undrawable"]],
  );
  assert.equal(W.player.inHand(), 0);
  assert.equal(W.list.held(), null);
  assert.deepEqual(W.w.log, ["playback", "auto"]);
});

test("press: a session that refuses to be set leaves the press to play and to be let go", async () => {
  const W = world({ session: true });
  W.steps.pressA();
  await flush();
  W.steps.wake();
  W.steps.landA();
  await flush();
  W.steps.turn();
  await flush();
  assert.equal(W.w.voices.length, 1);
  W.steps.close();
  await flush();
  assert.equal(W.player.inHand(), 0);
  assert.equal(W.w.ducked, false);
});

test("press: a press starts each voice a lead past the clock as its draws are done, its start's frames at its body's rate after that, dry, through its reverb and once it has waited the bound, its bus given the main volume its voices carry", async () => {
  const mains = [];
  const pressing = async (reverb, runs, waited = false) => {
    const when = [];
    const context = { currentTime: 10 };
    const bound = defer();
    const mix = {
      context,
      duck() {},
      bus: () => ({
        level() {},
        main: (value) => mains.push(value),
        send: (value) => (value > 0 ? runs : Promise.resolve(false)),
        play(voice) {
          when.push(voice.when);
          return { ended: new Promise(() => {}), stop() {} };
        },
      }),
    };
    const voice = { rate: 1, left: 1, right: 1, wet: true };
    const player = pressPlayer({
      ready: () => Promise.resolve(mix),
      worklets: () => Promise.resolve(true),
      bodies: () => Promise.resolve("bytes"),
      drawn: () => ({ sampleRate: 100 }),
      voicesOf: () => ({ level: 1, main: 0.75, reverb, voices: [voice, { ...voice, start: 50 }] }),
      reverb: () => ({}),
      session: null,
      online: () => true,
      said() {},
      turn: () => Promise.resolve(),
      wait: () => bound.promise,
      bound: BOUND,
    });
    player.heard({ id: 1, calls: [] });
    await flush();
    if (waited) {
      context.currentTime += BOUND / 1000;
      bound.settle();
      await flush();
    }
    return when;
  };
  const through = { share: 1, key: "AO/S1" };
  assert.equal(LEAD, 0.025);
  assert.deepEqual(await pressing(null, null), [10 + LEAD, 10 + LEAD + 0.5]);
  assert.deepEqual(await pressing(through, Promise.resolve(true)), [10 + LEAD, 10 + LEAD + 0.5]);
  const late = 10 + BOUND / 1000 + LEAD;
  assert.deepEqual(await pressing(through, new Promise(() => {}), true), [late, late + 0.5]);
  assert.deepEqual(
    mains,
    [0.75, 0.75, 0.75],
    "its bus given the main volume's gain its voices carry",
  );
});

test("press: a player hands what works out a press's voices its own pace, which says the press no longer stands once another takes its place", async () => {
  const paces = [];
  const turn = () => Promise.resolve();
  const clock = () => 0;
  const player = pressPlayer({
    ready: () => new Promise(() => {}),
    bodies: () => Promise.resolve("bytes"),
    drawn: () => ({ sampleRate: 100 }),
    voicesOf: (request, pace) => (paces.push(pace), new Promise(() => {})),
    session: null,
    online: () => true,
    said() {},
    turn,
    clock,
  });
  player.heard({ id: 1, calls: [] });
  await flush();
  assert.equal(paces.length, 1);
  assert.equal(paces[0].turn, turn);
  assert.equal(paces[0].clock, clock);
  assert.equal(paces[0].live(), true);
  player.heard({ id: 2, calls: [] });
  await flush();
  assert.equal(paces[0].live(), false);
  assert.equal(paces[1].live(), true);
  player.heard({ stop: true });
  assert.equal(paces[1].live(), false);
});

test("press: a list's press of what it holds stops it, and one no player hears holds nothing", () => {
  const sent = [];
  const list = pressList((detail) => (sent.push(detail), true));
  assert.equal(list.press("A", { calls: [] }, "kept"), "pressed");
  const { id } = list.held();
  assert.deepEqual(list.held(), { id, key: "A", kept: "kept" });
  assert.equal(list.press("A", { calls: [] }), "stopped");
  assert.deepEqual(sent, [{ id, calls: [] }, { stop: true }]);
  assert.equal(list.held(), null);
  const deaf = pressList(() => false);
  assert.equal(deaf.press("A", { calls: [] }), "unheard");
  assert.equal(deaf.held(), null);
  assert.equal(list.press("B", { calls: [] }), "pressed");
  assert.ok(list.held().id > id, "ids made over the page, whatever list asks");
  assert.equal(list.answer({ id: list.held().id, state: "playing" }), null);
  assert.deepEqual(list.answer({ id: list.held().id, state: "failed", why: "mute" }), {
    id: id + 2,
    key: "B",
    kept: null,
    state: "failed",
    why: "mute",
  });
  assert.equal(list.answer({ id, state: "ended" }), null, "an answer to a request let go");
});

test("press: a list holds a sound whose request is still to come in the place of what it held, sending no stop, takes its request as its press, and lets it go where it is waited for again", () => {
  const sent = [];
  const list = pressList((detail) => (sent.push(detail), true));
  list.press("A", { calls: [] });
  const { id } = list.held();
  const coming = list.wait("B", "kept");
  assert.deepEqual(coming, { id: id + 1, key: "B", kept: "kept", coming: true });
  assert.equal(list.held(), coming);
  assert.deepEqual(
    sent,
    [{ id, calls: [] }],
    "what sounds is left to the request that takes its place",
  );
  assert.equal(list.press("B", { calls: [1] }, "kept"), "pressed", "its request, no second press");
  assert.deepEqual(list.held(), { id: id + 2, key: "B", kept: "kept" });
  assert.deepEqual(sent[1], { id: id + 2, calls: [1] });
  assert.equal(list.wait("B"), null, "a sound in hand waited for is let go");
  assert.equal(list.held(), null);
  assert.deepEqual(sent[2], { stop: true });
  assert.ok(list.wait("C"));
  assert.equal(list.wait("C"), null, "and so is one still to come");
  assert.equal(list.held(), null);
  assert.deepEqual(sent.slice(3), [{ stop: true }]);
  const other = (list.wait("C"), list.wait("D"));
  assert.equal(list.held(), other, "another's wait takes the place of one still to come");
  assert.equal(sent.length, 4);
});
