import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fall,
  hear,
  newMemo,
  quietPass,
  rise,
  sustained,
  voices,
} from "../../public/js/chrome/soundmix.js";
import { resetScene } from "../../public/js/engine/motion.js";
import { BRAINS, keep, play, stop } from "../../public/js/engine/patrolkit.js";
import { creature } from "./creatures.js";
import {
  AWAY,
  BODIES,
  FAR,
  HUM,
  LOOPS,
  OF_AE,
  OF_AO,
  RUNS,
  SOUNDS,
  STOOD,
  asker,
  filed,
  laid,
  mixer,
  passAt,
} from "./passes.js";

// the voices a pass keeps: each in a place of its own, cut with its record, started over, and let
// fall where its record's brain stops it

test("soundmix: a pass starts every tone it hears in a place of its own beside whatever sounds, however many do, a tone's priority playing no part, cutting none and refusing none", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 1, 2: 1, 3: 2 });
  const full = passAt(mix, memo, 1, "FULL", [record]);
  assert.deepEqual([full.heard, full.started], [1, 24]);
  // a tone of no priority beside 24 voices of the highest, then two askings of two tones each
  assert.equal(passAt(mix, memo, 2, "LOW", [record]).started, 1);
  const pairs = passAt(mix, memo, 3, "PAIR", [record]);
  assert.deepEqual(Object.keys(pairs), ["listener", "gain", "heard", "started"]);
  assert.deepEqual([pairs.heard, pairs.started], [2, 4]);
  assert.equal(laid(mix), Array.from({ length: 29 }, (_, place) => `+${place}`).join(" "));
});

test("soundmix: a tone whose body's buffer is not in is given no place", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 2, 2: 1 });
  assert.equal(passAt(mix, memo, 1, "PAIR", [record]).started, 4);
  assert.equal(passAt(mix, memo, 2, "UNLOADED", [record]).started, 1);
  assert.equal(laid(mix), "+0 +1 +2 +3 +4");
});

test("soundmix: a tone keyed at a pitch of none, as one that reads off the pitch table where the index carries no word is, is given no place", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 1 });
  // a centre a semitone over five octaves above the hum's note reads before the table
  const { note } = SOUNDS.sounds.HintFly;
  const hum = { ...HUM, file: "long" };
  const still = filed(SOUNDS.sounds.HintFly, [{ ...hum, centre: note + 61 }, hum]);
  const bare = { ...OF_AO, around: {} };
  assert.deepEqual(
    voices([{ record, effect: "HintFly", volume: 24, pitch: null }], bare, still).map(
      (v) => v.rate > 0,
    ),
    [false, true],
  );
  assert.equal(passAt(mix, memo, 1, still, [record], bare).started, 1);
  assert.equal(laid(mix), "+0");
  assert.equal(memo.kept.held.size, 1);
});

test("soundmix: a record cut has its voices cut by their places, and a voice that has played out, its body over at its rate two blanks a tick, is cut no more and held no longer", () => {
  // nine blanks of body from tick 1 are over by tick 6, as are eighteen an octave up, and nineteen
  // by tick 11
  for (const [bank, over] of [
    ["NINE", 6],
    ["OCTAVE", 6],
    ["NINETEEN", 11],
  ])
    for (const [left, cuts] of [
      [over - 1, " -0"],
      [over, ""],
    ]) {
      const mix = mixer(),
        memo = newMemo(),
        gone = asker({ 1: 1 }),
        stays = asker({});
      for (let tick = 1; tick < left; tick++) passAt(mix, memo, tick, bank, [gone, stays]);
      passAt(mix, memo, left, bank, [stays]);
      assert.equal(laid(mix), `+0${cuts}`, `${bank}, its record gone at ${left}`);
      // and one played out is held no longer, its record gone or not
      passAt(mix, memo, over, bank, [stays]);
      assert.equal(memo.kept.held.size, 0, bank);
    }
  // two voices of a record gone and one of a record that stays
  const mix = mixer(),
    memo = newMemo(),
    gone = asker({ 1: 2 }),
    stays = asker({ 1: 1, 3: 1 });
  passAt(mix, memo, 1, "LOW", [gone, stays]);
  passAt(mix, memo, 2, "LOW", [gone, stays]);
  passAt(mix, memo, 3, "LOW", [stays], OF_AO, 2.5);
  assert.equal(laid(mix), "+0 +1 +2 -0 -1 +3");
  assert.deepEqual(
    mix.asked.filter(([, what]) => what === "cut"),
    [0, 1].map((place) => ["effects", "cut", place, 2.5]),
  );
  // a voice cut is held no longer: the ticks beginning again cut the two that stayed alone
  passAt(mix, memo, 1, "LOW", [stays]);
  assert.equal(laid(mix), "+0 +1 +2 -0 -1 +3 -2 -3");
});

test("soundmix: the voices start over where the scene's ticks began again, every voice still held cut", () => {
  resetScene();
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 1, 5: 2 });
  for (let tick = 1; tick <= 5; tick++) passAt(mix, memo, tick, "LOW", [record]);
  assert.equal(laid(mix), "+0 +1 +2");
  resetScene();
  passAt(mix, memo, 1, "LOW", [record], OF_AO, 4.5);
  assert.equal(laid(mix), "+0 +1 +2 -0 -1 -2 +0");
  assert.deepEqual(
    mix.asked.filter(([, what]) => what === "cut"),
    [0, 1, 2].map((place) => ["effects", "cut", place, 4.5]),
  );
  // a voice in the last tick of its body is still held, and one a tick on is not: nine blanks from
  // tick 1 are over by tick 6
  for (const [through, after] of [
    [5, "+0 -0 +0"],
    [6, "+0 +0"],
  ]) {
    resetScene();
    const short = mixer(),
      kept = newMemo(),
      once = asker({ 1: 1 });
    for (let tick = 1; tick <= through; tick++) passAt(short, kept, tick, "NINE", [once]);
    resetScene();
    passAt(short, kept, 1, "NINE", [once]);
    assert.equal(laid(short), after, `${through}`);
  }
});

test("soundmix: a paint that stepped no record leaves the voices where they stood", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 5: 1, 6: 1 });
  for (let tick = 1; tick <= 5; tick++) passAt(mix, memo, tick, "LOW", [record]);
  passAt(mix, memo, 5, "LOW", []);
  passAt(mix, memo, 6, "LOW", [record]);
  assert.equal(laid(mix), "+0 -0 +1");
});

test("soundmix: the voices start over after a quiet pass, and with an index of another game", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 2, 2: 1, 3: 1 });
  passAt(mix, memo, 1, "LOW", [record]);
  quietPass(mix, memo, new Map());
  passAt(mix, memo, 2, "LOW", [record]);
  assert.equal(laid(mix), "+0 +1 -all +0");
  passAt(mix, memo, 3, "LOW", [record], OF_AE);
  assert.equal(laid(mix), "+0 +1 -all +0 -0 +0");
});

test("soundmix: a pass gives its bus the gain of the main volume its voices carry as its voices start, and again with an index of another game", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 2, 2: 1, 3: 1 });
  passAt(mix, memo, 1, "LOW", [record]);
  passAt(mix, memo, 2, "LOW", [record]);
  passAt(mix, memo, 3, "LOW", [record], { ...OF_AE, volume: 100 });
  assert.deepEqual(
    mix.mains.map(([name, value]) => [name, value]),
    [
      ["effects", 0x3fff / 0x4000],
      ["effects", 0x3264 / 0x4000],
    ],
  );
});

// a record whose brain stops the names its record lists for a tick and then asks for the hum once
// for each entry listed for it, keeping the asking under an entry that is a name, as spare where
// the name ends in a question mark
BRAINS.keeper = (st, now, rnd) => {
  for (const name of st.p.stops[st.tick] ?? []) stop(st, name);
  for (const name of st.p.asks[st.tick] ?? []) {
    play(st, rnd, "HintFly", 30);
    if (name) keep(st, name.replace("?", ""), name.endsWith("?"));
  }
};
const keeper = (asks, stops = {}) => creature(null, "keeper", { asks, stops });
const TICK = 1470; // the frames the SPU gives to a tick

test("soundmix: a voice keyed off falls under a gain that follows the model's release over its level unstopped, to the release's end or the last frame left", () => {
  for (const [why, adsr1, adsr2, frames, left, step, levels] of RUNS.falling) {
    const { curve, seconds } = fall(adsr1, adsr2, frames, left);
    assert.deepEqual(
      Array.from(curve),
      levels.map(([off, on]) => Math.fround(on ? off / on : 0)),
      why,
    );
    assert.equal(seconds, ((levels.length - 1) * step) / 44100, why);
  }
  // Exoddus's air stream is brought to none in 781 frames, and Oddysee's not at all
  const air = fall(0x80ff, 0xdfe6, 11 * TICK, 30000);
  assert.deepEqual([air.curve.length, air.curve[0], air.curve.at(-1)], [197, 1, 0]);
  assert.equal(air.seconds, 784 / 44100);
  const held = fall(0x80ff, 0xdffe, 23 * TICK, 3675);
  assert.ok(held.curve.every((level) => level === 1));
  assert.equal(held.seconds, 3675 / 44100);
  assert.deepEqual([fall(0x80ff, 0xdfe6, TICK, 0), fall(0x80ff, 0xdfe6, TICK, 0.5)], [null, null]);
  // a release is followed for a minute at the most
  const [minute, longer] = [60, 61].map((seconds) => fall(0x80ff, 0xdffe, TICK, seconds * 44100));
  assert.deepEqual(longer, minute);
  assert.equal(Math.round(minute.seconds), 60);
});

test("soundmix: a stop a brain makes of what it keeps is passed once, with a listener or none, and an asking kept is heard with its name", () => {
  const record = keeper({ 1: ["fall", null, "hum"] }, { 3: ["fall"] });
  const frame = (tick) =>
    new Map([[record, { set: { anims: {}, dice: [] }, tick, patrolAt: tick, cam: STOOD.cam }]]);
  const memo = newMemo();
  const first = hear(frame(1), STOOD.cam, memo);
  assert.deepEqual(
    first.heard.map((asked) => [asked.kept, "kept" in asked]),
    [
      ["fall", true],
      [undefined, false],
      ["hum", true],
    ],
  );
  assert.equal("stops" in first, false);
  assert.deepEqual(hear(frame(2), STOOD.cam, memo), { heard: [], cut: [] });
  const stopped = [{ record, name: "fall", tick: 3 }];
  assert.deepEqual(hear(frame(3), null, memo), { heard: [], cut: [], stops: stopped });
  assert.deepEqual(hear(frame(4), STOOD.cam, memo), { heard: [], cut: [] });
  // a record new to a pass is handed the stops its brain still holds, three ticks' at most
  assert.deepEqual(hear(frame(5), STOOD.cam, newMemo()).stops, stopped);
  assert.equal(hear(frame(6), STOOD.cam, newMemo()).stops, undefined);
});

test("soundmix: a pass lets fall each voice a stop's record keeps under its name from an asking before it, by the model's release, and leaves every other", () => {
  for (const [asks, stops, after, why, bank = "LOW"] of [
    [{ 1: ["fall"] }, { 4: ["fall"] }, "+0 ~0", "kept and stopped"],
    [{ 1: [null] }, { 4: ["fall"] }, "+0", "not kept"],
    [{ 1: ["fall"] }, { 4: ["hum"] }, "+0", "kept under another name"],
    [{ 1: ["fall"] }, { 1: ["fall"] }, "+0", "asked on the stop's own tick"],
    [{ 1: ["fall"], 4: ["fall"] }, { 4: ["fall"], 6: ["fall"] }, "+0 +1 ~0 ~1", "a stop a call"],
    [{ 1: ["fall", "hum"] }, { 3: ["hum"], 5: ["fall"] }, "+0 +1 ~1 ~0", "two names"],
    [{ 1: ["fall"], 2: ["fall"] }, { 4: ["fall"] }, "+0 +1 ~0 ~1", "two calls under a name"],
    [
      { 1: ["fall"] },
      { 3: ["fall"], 5: ["fall"] },
      "+0 ~0",
      "stopped once, its release not over",
      "UNEASED",
    ],
  ]) {
    const mix = mixer(),
      memo = newMemo(),
      record = keeper(asks, stops);
    for (let tick = 1; tick <= 7; tick++) passAt(mix, memo, tick, bank, [record]);
    assert.equal(laid(mix), after, why);
  }
  // a stop of one record's leaves another's, and two tones of one asking fall together
  const mix = mixer(),
    memo = newMemo(),
    [stops, stays] = [keeper({ 1: ["fall"] }, { 4: ["fall"] }), keeper({ 1: ["fall"] })];
  for (let tick = 1; tick <= 3; tick++) passAt(mix, memo, tick, "PAIR", [stays, stops]);
  passAt(mix, memo, 4, "PAIR", [stays, stops], OF_AO, 2.5);
  assert.equal(laid(mix), "+0 +1 +2 +3 ~2 ~3");
  // the voice is played as one kept, and let fall at the pass's time by its tone's words, three
  // ticks after its asking with 497 of its body's 500 left
  const plays = mix.asked.filter(([, what]) => what === "play").map(([, , voice]) => voice.kept);
  assert.deepEqual(plays, [true, true, true, true]);
  const under = fall(HUM.adsr1, HUM.adsr2, 3 * TICK, 497 * TICK);
  assert.deepEqual(
    mix.asked.filter(([, what]) => what === "release"),
    [2, 3].map((place) => ["effects", "release", place, under, 2.5]),
  );
  const plain = mixer();
  passAt(plain, newMemo(), 1, "LOW", [keeper({ 1: [null] })]);
  assert.equal("kept" in plain.asked.find(([, what]) => what === "play")[2], false);
  // a stop heard late lets fall by the pass's own tick, from a voice's rise and its body as they
  // stand then, and one heard with its asking a voice that has yet to sound
  for (const [asked, through, frames, left] of [
    [1, [1, 2, 5], 4, 496],
    [3, [1, 5], 0, 500],
  ]) {
    const late = mixer(),
      behind = newMemo(),
      record = keeper({ [asked]: ["fall"] }, { 4: ["fall"] });
    for (const tick of through) passAt(late, behind, tick, "DRAWN", [record]);
    assert.equal(laid(late), "+0 ~0");
    assert.deepEqual(late.asked.at(-1)[3], fall(0xc0ff, 0xdffe, frames * TICK, left * TICK));
  }
  assert.deepEqual(Array.from(fall(0xc0ff, 0xdffe, 0, 500 * TICK).curve), [0, 0]);
});

test("soundmix: a voice let fall is held until its release ends, or to its body's end, and one that has played out is let fall no more", () => {
  // the eased tone's release takes 7.6 ticks from the stop at tick 4, and the uneased one's never
  // brings it to none
  for (const [bank, gone, cuts] of [
    ["EASED", 11, " -0"],
    ["EASED", 12, ""],
    ["UNEASED", 12, " -0"],
    ["UNEASED", 500, " -0"],
    ["UNEASED", 501, ""],
  ]) {
    const mix = mixer(),
      memo = newMemo(),
      record = keeper({ 1: ["fall"] }, { 4: ["fall"] }),
      stays = keeper({});
    for (let tick = 1; tick < gone; tick++) passAt(mix, memo, tick, bank, [record, stays]);
    passAt(mix, memo, gone, bank, [stays]);
    assert.equal(laid(mix), `+0 ~0${cuts}`, `${bank}, its record gone at ${gone}`);
  }
  // nine blanks of body from tick 1 are over by tick 6
  for (const [at, after] of [
    [5, "+0 ~0"],
    [6, "+0"],
  ]) {
    const mix = mixer(),
      memo = newMemo(),
      record = keeper({ 1: ["fall"] }, { [at]: ["fall"] });
    for (let tick = 1; tick <= 7; tick++) passAt(mix, memo, tick, "NINE", [record]);
    assert.equal(laid(mix), after, `stopped at ${at}`);
  }
});

const played = (mix) => mix.asked.filter(([, what]) => what === "play").map(([, , voice]) => voice);
const released = (mix) => mix.asked.filter(([, what]) => what === "release");

test("soundmix: a voice of a body that goes round is played as one kept, round the two frames its scene names for its body, and held with no end to its body: until it is let go, or where its envelope brings it to none to that tick, whatever its rate", () => {
  // a level at rest by the top, cut with its record a thousand ticks on
  const mix = mixer(),
    memo = newMemo(),
    [record, stays] = [asker({ 1: 1 }), asker({})];
  for (const tick of [1, 2, 1000]) passAt(mix, memo, tick, "ROUND", [record, stays]);
  passAt(mix, memo, 1001, "ROUND", [stays]);
  assert.equal(laid(mix), "+0 -0");
  const plain = mixer();
  passAt(plain, newMemo(), 1, "LOW", [asker({ 1: 1 })]);
  assert.deepEqual(played(mix), [
    { ...played(plain)[0], buffer: BODIES.get("round"), kept: true, loop: LOOPS.get("round") },
  ]);
  assert.deepEqual(["kept" in played(plain)[0], "loop" in played(plain)[0]], [false, false]);
  // a rise that ends at the top ends no voice
  const swell = mixer(),
    risen = newMemo();
  for (const tick of [1, 2, 1000]) passAt(swell, risen, tick, "SWELLING", [record, stays]);
  passAt(swell, risen, 1001, "SWELLING", [stays]);
  assert.equal(laid(swell), "+0 -0");
  assert.equal(played(swell)[0].rise, rise(0x34ff));
  // the orb's envelope comes to none 72.97 ticks on, an octave up as at its body's own rate
  for (const [gone, cuts] of [
    [73, " -0"],
    [74, ""],
  ]) {
    const rung = mixer(),
      kept = newMemo();
    for (let tick = 1; tick < gone; tick++) passAt(rung, kept, tick, "RINGING", [record, stays]);
    passAt(rung, kept, gone, "RINGING", [stays]);
    assert.equal(laid(rung), `+0${cuts}`, `its record gone at ${gone}`);
    const [voice] = played(rung);
    assert.deepEqual([voice.rate, voice.kept, voice.loop], [2, true, LOOPS.get("round")]);
    assert.deepEqual(voice.rise, sustained(HUM.adsr1, 0xceab, 60 * 44100));
    assert.equal(voice.rise.curve.at(-1), 0);
  }
});

test("soundmix: a pass lets fall by its release each voice that goes round that it holds as its listener moves to another screen or to none, once, on the first tick heard from there, and no voice that ends nor one started on that tick", () => {
  for (const [why, away] of [
    ["another screen", AWAY],
    ["none", FAR],
  ]) {
    // a tone that goes round and one that ends, of one asking
    for (const [gone, cuts] of [
      [34, " -0 -1"],
      [35, " -1"],
    ]) {
      const mix = mixer(),
        memo = newMemo(),
        [record, stays] = [asker({ 1: 1 }), asker({})];
      const pass = (tick, when, view) =>
        passAt(mix, memo, tick, "BOTH", tick < gone ? [record, stays] : [stays], OF_AO, when, view);
      for (let tick = 1; tick <= 3; tick++) pass(tick);
      pass(4, 2.5, away);
      pass(5, 0, away);
      pass(6);
      for (let tick = 7; tick <= gone; tick++) pass(tick, 0, away);
      assert.equal(laid(mix), `+0 +1 ~0${cuts}`, `${why}, its record gone at ${gone}`);
      // three ticks after its asking, by the tone's words, to its release's end 30.3 ticks on
      assert.deepEqual(
        released(mix),
        [["effects", "release", 0, fall(HUM.adsr1, 0xdfed, 3 * TICK, Infinity), 2.5]],
        why,
      );
    }
    // a listener that arrives as a voice starts leaves it sounding
    const mix = mixer(),
      memo = newMemo(),
      record = asker({ 2: 1, 4: 1 });
    for (let tick = 1; tick <= 3; tick++)
      passAt(mix, memo, tick, "ROUND", [record], OF_AO, 0, away);
    passAt(mix, memo, 4, "ROUND", [record]);
    passAt(mix, memo, 5, "ROUND", [record]);
    assert.equal(laid(mix), "+0", why);
  }
  // a pass that steps no tick on tells no move: the voice falls on the first tick heard from there
  const still = mixer(),
    memo = newMemo(),
    record = asker({ 1: 1 });
  passAt(still, memo, 1, "ROUND", [record]);
  passAt(still, memo, 1, "ROUND", [record], OF_AO, 0, AWAY);
  assert.equal(laid(still), "+0");
  passAt(still, memo, 2, "ROUND", [record], OF_AO, 0, AWAY);
  assert.equal(laid(still), "+0 ~0");
  assert.deepEqual(released(still)[0][3], fall(HUM.adsr1, 0xdfed, TICK, Infinity));
});

test("soundmix: a voice that goes round is let fall once, by its brain's stop or its listener's move, whichever comes first", () => {
  for (const [why, stops, moves] of [
    ["stopped and then left", 3, 5],
    ["left and then stopped", 5, 3],
    ["stopped as it is left", 4, 4],
  ]) {
    const mix = mixer(),
      memo = newMemo(),
      record = keeper({ 1: ["hum"] }, { [stops]: ["hum"] });
    for (let tick = 1; tick <= 7; tick++)
      passAt(mix, memo, tick, "ROUND", [record], OF_AO, 0, tick >= moves ? AWAY : undefined);
    assert.equal(laid(mix), "+0 ~0", why);
    const first = Math.min(stops, moves) - 1;
    assert.deepEqual(released(mix)[0][3], fall(HUM.adsr1, 0xdfed, first * TICK, Infinity), why);
  }
});

test("soundmix: a call its object makes only where it keeps none is heard as spare and passed over while its record keeps a voice under its name, and made where it keeps none: none heard, one let fall or played out, another name's or another record's", () => {
  for (const [why, asks, stops, after, bank = "LOW"] of [
    ["kept and sounding", { 1: ["hum"], 2: ["hum?"], 3: ["hum?"] }, {}, "+0"],
    ["nothing kept", { 2: ["hum?"], 3: ["hum?"] }, {}, "+0"],
    ["kept under another name", { 1: ["fall"], 2: ["hum?"] }, {}, "+0 +1"],
    ["not kept", { 1: [null], 2: ["hum?"] }, {}, "+0 +1"],
    ["let fall by a stop", { 1: ["hum"], 3: ["hum?"], 4: ["hum?"] }, { 2: ["hum"] }, "+0 ~0 +1"],
    ["played out", { 1: ["hum"], 5: ["hum?"], 6: ["hum?"], 7: ["hum?"] }, {}, "+0 +1", "NINE"],
  ]) {
    const mix = mixer(),
      memo = newMemo(),
      record = keeper(asks, stops);
    for (let tick = 1; tick <= 7; tick++) passAt(mix, memo, tick, bank, [record]);
    assert.equal(laid(mix), after, why);
  }
  // another record's voice under the name leaves it to be made
  const mix = mixer(),
    memo = newMemo(),
    both = [keeper({ 1: ["hum"] }), keeper({ 2: ["hum?"] })];
  for (let tick = 1; tick <= 3; tick++) passAt(mix, memo, tick, "LOW", both);
  assert.equal(laid(mix), "+0 +1");
  // a record first heard three ticks into its askings is given one voice
  const late = mixer();
  passAt(late, newMemo(), 3, "LOW", [keeper({ 1: ["hum?"], 2: ["hum?"], 3: ["hum?"] })]);
  assert.equal(laid(late), "+0");
  assert.equal(played(late)[0].kept, true);
  // a listener that comes back to a voice its move let fall hears the call made again
  const left = mixer(),
    kept = newMemo(),
    record = keeper({ 1: ["hum"], 2: ["hum?"], 3: ["hum?"], 4: ["hum?"], 5: ["hum?"] });
  for (const [tick, view] of [[1], [2, AWAY], [3, AWAY], [4], [5]])
    passAt(left, kept, tick, "ROUND", [record], OF_AO, 0, view);
  assert.equal(laid(left), "+0 ~0 +1");
  const frame = new Map([
    [record, { set: { anims: {}, dice: [] }, tick: 2, patrolAt: 2, cam: STOOD.cam }],
  ]);
  assert.deepEqual(
    hear(frame, STOOD.cam, newMemo()).heard.map((asked) => [asked.tick, asked.kept, asked.spare]),
    [
      [1, "hum", undefined],
      [2, "hum", true],
    ],
  );
});
