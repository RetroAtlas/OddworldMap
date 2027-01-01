import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveEffects } from "../../public/js/engine/givenoff.js";
import {
  advance,
  brainAt,
  resetScene,
  resolveSounds,
  setChanted,
} from "../../public/js/engine/motion.js";
import { creature } from "./creatures.js";

const load = (name) =>
  JSON.parse(readFileSync(new URL(`../../public/${name}`, import.meta.url), "utf8"));

// the game's own dice and the flies' own animation, with the flies' cursor
// where the overlays start it, so a run is the PlayStation's own
const sprites = load("sprites_ao.json");
const set = { anims: { HintFly: sprites.anims.HintFly }, dice: sprites.dice };
const AT = [180, 120];
const AO = load("messages_ao.json");
// the model's runs, each by what it is for: a file tools/hintfly_trace.py writes
const RUNS = new Map(
  JSON.parse(
    readFileSync(new URL("../fixtures/hintfly-runs.json", import.meta.url), "utf8"),
  ).runs.map((made) => [made.for, made]),
);
const dotsOf = (tables, ch) =>
  tables.alphabet[ch.charCodeAt(0) - 0x41].match(/../g).map((dot) => parseInt(dot, 16));
const wordsOf = (tables, id) =>
  tables.hintfly[id].split(" ").map((word) => [...word].map((ch) => dotsOf(tables, ch)));
// a hint with a message's words, or none, at a point of the screen whose corner is given,
// its cursors from a seed, spelling by the tables it is given
const hint = (id = null, at = AT, screen = [0, 0], seed = 37, tables = AO) => ({
  ...creature(
    null,
    "hintfly",
    { screen, words: id === null ? [] : wordsOf(tables, id), spelling: tables.spelling },
    seed,
  ),
  x: at[0],
  y: at[1],
});
// each sprite's corner about the hint's point, in fly order
const corners = (r, tick) =>
  resolveEffects(r, set, tick)
    .map((f) => `${f.x - r.x},${f.y - r.y}`)
    .join(" ");

test("hintfly: twenty flies loop about the hint's point where the PlayStation puts them", () => {
  const r = hint();
  for (const [tick, at] of Object.entries(RUNS.get("a swarm at rest").shots))
    assert.equal(corners(r, +tick), at, `tick ${tick}`);
});

test("hintfly: a fly past its screen's left or top edge is cut toward the screen's corner", () => {
  // the hint six across and four down from the corner of a screen far into its path
  const made = RUNS.get("a swarm at rest by its screen's corner");
  const r = hint(null, [5120 + made.at[0], 960 + made.at[1]], [5120, 960]);
  for (const [tick, at] of Object.entries(made.shots))
    assert.equal(corners(r, +tick), at, `tick ${tick}`);
});

test("hintfly: every fly is a bare sprite on the frame its hint's animation stands on", () => {
  const r = hint();
  const frames = { 1: 0, 2: 0, 3: 1, 12: 5, 14: 6, 24: 11, 25: 0 };
  for (const [tick, frame] of Object.entries(frames)) {
    const flies = resolveEffects(r, set, +tick);
    assert.equal(flies.length, 20);
    for (const f of flies)
      assert.deepEqual(
        [f.name, f.frame, f.bare, f.layer, f.blend, f.scale, f.rgb, f.cam],
        ["HintFly", frame, true, 39, 1, 1, [128, 128, 128], null],
        `tick ${tick}`,
      );
  }
});

// a run of the scene's clock with the chant coming on and going off at the
// steps given: the hint's states and fly counts by the ticks each lasts, the
// steps its words form on, a sum over every corner of every tick, another over
// the two dice cursors after every tick, where they end, the corners at the
// ticks asked for, and every sound asked, with the askings of each effect by
// tick, volume and, where one reaches the voice, pitch
let clock = 0;
function run(r, ticks, flips, shots = []) {
  setChanted([]);
  resetScene();
  const out = { line: [], words: [], sum: 0, rolls: 0, shots: {}, asked: [], sounds: {} };
  let was = 1;
  for (let T = 1; T <= ticks; T++) {
    // a flip is heard from the step after its tick
    if (flips.includes(T)) setChanted(flips.indexOf(T) % 2 ? [] : [r]);
    assert.equal(advance(++clock * (1000 / 30) + 1), 1);
    const st = brainAt(r, set, T).state;
    const key = `${st.sub}:${st.count}`;
    if (out.line.at(-1)?.[0] === key) out.line.at(-1)[1]++;
    else out.line.push([key, 1]);
    if (st.sub === 4 && was === 2) out.words.push(T);
    was = st.sub;
    st.fx.forEach((f, i) => {
      const x = (f.x - r.x) & 0xffff,
        y = (f.y - r.y) & 0xffff;
      out.sum = (out.sum * 31 + x * 7 + y + i) % 2 ** 32;
    });
    out.rolls = (out.rolls * 31 + (st.seed2 & 255) * 256 + (st.seed & 255)) % 2 ** 32;
    if (shots.includes(T)) out.shots[T] = corners(r, T);
    for (const s of resolveSounds(r, set, T).shots) if (s.tick === T) out.asked.push(s);
    if (T === ticks) Object.assign(out, { own: st.seed2 & 255, dice: st.seed & 255 });
  }
  out.line = out.line.map(([key, n]) => `${key}x${n}`).join(" ");
  for (const s of out.asked) {
    const asking = [s.tick, s.volume, ...(s.pitch === null ? [] : [s.pitch])].join(":");
    out.sounds[s.effect] = out.sounds[s.effect] ? `${out.sounds[s.effect]} ${asking}` : asking;
  }
  return out;
}

// the port's run of one of the model's runs, held to it whole: the states it stands in, the ticks its
// words form on, its corners at the ticks read, its sums, where its cursors end and its sounds
function held(name) {
  const made = RUNS.get(name);
  // a release's tables by its code, or the base's spelled by numbers of the run's own
  const tables =
    made.by === null
      ? AO
      : typeof made.by === "string"
        ? load(`release_ao_${made.by}.json`).messages
        : { ...AO, spelling: made.by };
  const shots = Object.keys(made.shots).map(Number);
  const got = run(
    hint(made.message, made.at, [0, 0], made.seed, tables),
    made.ticks,
    made.flips,
    shots,
  );
  const told = ({ line, words, shots, sum, rolls, own, dice, sounds }) => ({
    line,
    words,
    shots,
    sum,
    rolls,
    own,
    dice,
    sounds,
  });
  assert.deepEqual(told(got), told(made), name);
  return got;
}

test("hintfly: a chant spells the message a word at a time, as the PlayStation steps it", () => {
  // DROP IN: sixteen ticks of pause, the swarm grown eight flies a tick to the
  // word's and twelve more, the word held thirty-one, and so to the next; at 54
  // DROP stands on its dots, and at 120 IN
  const got = held("DROP IN, spelled a word at a time");
  // the first fly's hum: looping at a pitch the engine's player rolls, bound
  // for its dot at its own, and on its dot at none
  assert.deepEqual(
    [1, 39, 57].map((T) => got.asked.find((s) => s.tick === T)),
    [
      { effect: "HintFly", tick: 1, volume: 18, pitch: -107 },
      { effect: "HintFly", tick: 39, volume: 25, pitch: 98 },
      { effect: "HintFly", tick: 57, volume: 24, pitch: null },
    ],
  );
});

test("hintfly: a chant that has spelled its message lets go, and is heard again from the swarm at rest", () => {
  held("DROP IN, three times round");
  held("YOU CAN HOIST WHERE YOU SEE FALLING DEBRIS, twice");
});

test("hintfly: a chant that breaks sends the word's flies circling and the swarm home", () => {
  // SNEAK has formed at 39; the chant is last heard at 69, and at 75 the flies
  // loop from where the word left them
  held("a chant that breaks");
});

test("hintfly: a chant that comes back is heard once the swarm has unwound to twenty", () => {
  held("a chant that comes back");
});

test("hintfly: a fly a whole pixel from its dot, across or down, has yet to arrive", () => {
  // RUN ELUM RUN sends flies that come to rest exactly a pixel short across
  held("flies a pixel short across");
  // and ABE WAS HERE, from another cursor, one a pixel short down
  held("flies a pixel short down");
});

test("hintfly: a chant that breaks on the tick its message is spelled is a broken one, heard again as one", () => {
  // DROP IN's last hold is over at 122, the tick the chant goes; back at 130,
  // it waits out the swarm at twenty for a tick as any chant does
  held("a chant that breaks on the tick its message is spelled");
});

test("hintfly: a hint with no message hears no chant", () => {
  const got = held("a hint with no message");
  assert.equal(got.line, "1:20x100", "and hums on at rest");
});

test("hintfly: over dice of the test's own, a pitch rolled as none is a pitch, one given as none is none, and each range ends on the dice's last byte", () => {
  // bytes of 50, which sound no fly, but for the ones given by their place
  const over = (bytes) => ({
    anims: set.anims,
    dice: Object.assign(new Array(256).fill(50), bytes),
  });
  // a looping fly's first tick: the roll that sounds it, its volume's, then
  // the one the engine's player makes for its pitch
  const looping = (byte) =>
    resolveSounds(hint(null, AT, [0, 0], 0), over({ 0: 5, 1: 0, 2: byte }), 1).shots;
  assert.deepEqual(looping(127), [{ effect: "HintFly", tick: 1, volume: 18, pitch: 0 }]);
  assert.deepEqual(looping(254), [{ effect: "HintFly", tick: 1, volume: 18, pitch: 127 }]);
  assert.deepEqual(looping(255), [{ effect: "HintFly", tick: 1, volume: 18, pitch: -127 }]);
  // a word of one dot forms on tick 19 of a chant heard from the second, its
  // fly sent at the pitch that tick's byte rolls, and sounds on its way at 20
  const bound = (byte) => {
    const r = {
      ...creature(null, "hintfly", { screen: [0, 0], words: [[[0]]] }, 0),
      x: 180,
      y: 120,
    };
    resetScene();
    setChanted([r]);
    return resolveSounds(r, over({ 19: byte, 20: 7 }), 20).shots;
  };
  assert.deepEqual(bound(254), [{ effect: "HintFly", tick: 20, volume: 25, pitch: 134 }]);
  assert.deepEqual(bound(255), [{ effect: "HintFly", tick: 20, volume: 25, pitch: -135 }]);
  assert.deepEqual(bound(127), [{ effect: "HintFly", tick: 20, volume: 25, pitch: null }]);
  setChanted([]);
});

test("hintfly: a release's own numbers lay its words out and hold them, as its disc steps them", () => {
  // また あおう: dots a pixel apart, letters nineteen and half the odd word's
  // cells cut toward zero, each word held seventy-six ticks; at 60 また stands
  // on its dots, and at 155 あおう
  held("a release's own numbers");
});

test("hintfly: a number a release leaves alone is the base's", () => {
  held("a number a release leaves alone");
});
