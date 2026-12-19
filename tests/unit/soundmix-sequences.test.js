import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  asking,
  fall,
  listener,
  newMemo,
  noteFiles,
  onGrid,
  quietPass,
  rise,
  soundPass,
  sustained,
} from "../../public/js/chrome/soundmix.js";
import { SOUNDS as STATED } from "../../public/js/engine/brains.js";
import { resetScene, resolveSounds } from "../../public/js/engine/motion.js";
import { BRAINS, sound } from "../../public/js/engine/patrolkit.js";
import { worldCam } from "../../public/js/model/model.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { creature } from "./creatures.js";
import { pitches } from "./fixtures.js";

// the sequences a pass plays, held on a mixer that keeps what is asked of it

const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
const raw = (f) => new Uint8Array(readFileSync(new URL(`../../public/${f}`, import.meta.url)));
const data = pub("map_data_ao.json");
const SOUNDS = pub("sounds_ao.json");
const [PACKED] = pitches(data.geometry);
// the models' press of every card's sound, a file tools/press_trace.py writes
const { pressed: PRESSED } = JSON.parse(
  readFileSync(new URL("../fixtures/press-runs.json", import.meta.url), "utf8"),
);

// the Bat's squeak, a sequence the index carries in five banks, and its bytes
const SQUEAK = SOUNDS.sounds["seq/BATSQUEK"];
const CHUNK = raw(SQUEAK.file);
// a word a listener hears, which an index made up carries a sequence under
const WORD = "HintFly";
const indexed = (entry) => ({ ...SOUNDS, sounds: { ...SOUNDS.sounds, [WORD]: entry } });
const INDEX = indexed(SQUEAK);
const BANKS = Object.fromEntries(SQUEAK.in.map((bank) => [bank, pub(SOUNDS.banks[bank])]));
const BANK = BANKS.D1SNDFX;
const [SHORT, LONG] = ["sounds/ao/5c287a9a625e.vb", "sounds/ao/1aea1d2b3812.vb"];
const call = (restart, repeat = 1) => ({ effect: WORD, repeat, restart });
BRAINS.caller = (st, now, rnd) => {
  for (const stated of st.p[st.tick] ?? []) sound(st, rnd, stated);
};
const caller = (calls) => creature(null, "caller", calls);

const BLANK = 735; // the frames the SPU gives from one blank to the next
const LAST = 200; // the blanks a body made up lasts at a pitch of 0x1000
const GRID = 4; // the frames of a grid to a sample, the rate a voice at that pitch plays it at
const BODY = { length: BLANK * GRID * LAST };
const BUFFERS = new Map([SHORT, LONG].map((file) => [file, BODY]));
const NOW = 7; // the mixer's clock as a pass reads it
const mixer = () => {
  const asked = [];
  const bus = (name) => ({
    cut: (...args) => asked.push([name, "cut", ...args]),
    level() {},
    main() {},
    send() {},
    play: (voice) => asked.push([name, "play", voice]),
    release: (...args) => asked.push([name, "release", ...args]),
  });
  return { asked, bus, context: { currentTime: NOW } };
};
const path = data.levels.find((l) => l.short === "E1").paths.find((p) => p.id === 1);
const VIEW = { x: 0, y: 0, w: 640, h: 480, z: 1 };
const CAM = listener(VIEW, path, PACKED);
// a pass at a tick over records on one screen of the Stock Yards' first path, the view on it, a
// record given with a screen standing on that one
const passAt = (mix, memo, tick, records, more = {}, when = 0) =>
  soundPass(
    mix,
    memo,
    {
      stepped: new Map(
        records.map((held) => {
          const [record, cam = CAM] = [held].flat();
          return [record, { set: { anims: {}, dice: [] }, tick, patrolAt: tick, cam }];
        }),
      ),
      view: VIEW,
      path,
      layout: PACKED,
      sounds: INDEX,
      bank: BANK,
      buffers: BUFFERS,
      sequences: new Map([[SQUEAK.file, CHUNK]]),
      ...more,
    },
    when,
  );
// what was asked of the mixer: +3 a voice in place 3, ~3 it let fall, -3 it cut, '1 a blank on
const laid = (mix, when = 0) =>
  mix.asked
    .map(([, what, of, , at]) => {
      const [sign, place, time] =
        what === "play"
          ? ["+", of.key, of.when]
          : what === "release"
            ? ["~", of, at ?? 0]
            : ["-", of ?? "all", 0];
      const after = time ? Math.round((time - (when || NOW)) * 60) : 0;
      return `${sign}${place}${after ? `'${after}` : ""}`;
    })
    .join(" ");
const plays = (mix) => mix.asked.filter(([, what]) => what === "play").map(([, , voice]) => voice);
// the passes of the ticks from one through another over a record that calls for the squeak at tick 2
const through = (last, more, from = 1, mix = mixer(), memo = newMemo()) => {
  if (from === 1) resetScene();
  const record = more?.record ?? caller({ 2: [call(1)] });
  for (let tick = from; tick <= last; tick++) passAt(mix, memo, tick, [record], more?.scene);
  return { mix, memo, record };
};

// a view whose listener is a screen of a path, and a screen the records do not stand on
const over = ({ cell }, on = path, layout = PACKED) => ({
  ...VIEW,
  x: ((cell % on.w) + 0.5) * layout.cellW - VIEW.w / 2,
  y: (Math.floor(cell / on.w) + 0.5) * layout.cellH - VIEW.h / 2,
});
const FAR = path.cams.find((cam) => cam !== CAM);
const AWAY = { view: over(FAR) };
// the statement of a stop of the sequence the word stands for, stated while a case runs
const stopping = (run, game = "AO", more = {}) => {
  try {
    const stop = { game, object: "Caller", routine: "seqstop", effect: WORD, ...more };
    STATED.caller = { stop };
    return run();
  } finally {
    delete STATED.caller;
  }
};
// passes over a record that calls at tick 2, the listener moved to the other screen from a tick on
const left = (from, last, scene = AWAY, record = caller({ 2: [call(0)] })) => {
  const { mix, memo } = through(from - 1, { record });
  through(last, { record, scene }, from, mix, memo);
  return { mix, memo, record };
};
// a call under a flag that asks to start its sequence over, and one on each tick from one to another
const flagged = (repeat = 1) => ({ ...call(1, repeat), flagged: true });
const each = (from, last, made = flagged(0)) =>
  Object.fromEntries(Array.from({ length: last - from + 1 }, (_, n) => [from + n, [made]]));
// what is laid after the passes of each tick from 7 to 9 over a record that calls so for good, the
// listener moved at 7, a tick passed twice, each tick's scene given or one for the three
const moving = (scene, records = [], calls = each(2, 9)) => {
  const { mix, memo, record } = through(6, { record: caller(calls) });
  const told = [];
  for (let tick = 7; tick <= 9; tick++) {
    const at = Array.isArray(scene) ? scene[tick - 7] : scene;
    passAt(mix, memo, tick, [record, ...records], at);
    if (tick === 7) passAt(mix, memo, tick, [record, ...records], at);
    told.push(laid(mix));
  }
  return told;
};

// a chunk made up of events a blank apart, or none where a delta is none
const bytes = (hex) => Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16));
const chunk = (events) => bytes(`534551700000000101e007a1200402${events.replace(/ /g, "")}`);
// a chord, a note of it keyed off, a note on and off in one blank, one keyed off unkeyed, a program
const CHORD = chunk(
  "00 903064 00 3264 00 913064 10 903000 10 903064 00 3000 10 3400 00 c001 10 ff2f00",
);
// three notes and the key-off of one in one blank, then a note in the blank the sequence ends in
const BURST = chunk("00 903064 00 3264 00 913064 00 903000 10 903064 00 ff2f00");
const toned = (file, centre) => ({ ...BANK.tones[BANK.keys["14/36"][0]], file, centre });
// a bank made up that keys the chord's notes, the one its second lap alone keys and one never keyed
const MADE = {
  bank: "MADE",
  tones: [toned("a", 48), toned("b", 50), toned("c", 48), toned("d", 50), toned("e", 52)],
  keys: { "0/48": [0], "0/50": [1], "1/48": [2], "1/50": [3], "0/52": [4] },
};
const CHORDED = {
  ...indexed({ file: "made.seq", volume: 55, in: ["MADE"] }),
  banks: { ...SOUNDS.banks, MADE: "made.json" },
};
const chorded = {
  sounds: CHORDED,
  bank: MADE,
  buffers: new Map(["a", "b", "c", "d", "e"].map((file) => [file, BODY])),
  sequences: new Map([["made.seq", CHORD]]),
};

test("soundmix: the bodies a sequence's notes key in a bank are each tone's its notes key there, each once, over the laps it plays, and none in a bank that keys none of them", () => {
  for (const [bank, file] of Object.entries(BANKS))
    for (const laps of [1, 2]) assert.equal(noteFiles(SOUNDS, file, CHUNK, laps).length, 2, bank);
  assert.deepEqual(noteFiles(SOUNDS, BANK, CHUNK, 1), [SHORT, LONG]);
  assert.deepEqual(noteFiles(SOUNDS, { ...BANK, keys: {} }, CHUNK, 1), []);
  const one = { ...BANK, keys: { "14/37": BANK.keys["14/37"] } };
  assert.deepEqual(noteFiles(SOUNDS, one, CHUNK, 1), [LONG]);
  assert.deepEqual(noteFiles(SOUNDS, MADE, CHORD, 1), ["a", "b", "c"]);
  assert.deepEqual(noteFiles(SOUNDS, MADE, CHORD, 2), ["a", "b", "c", "d"]);
});

test("soundmix: a path asks for the file of a sequence its records state where its bank carries it, and once its bytes and the bank's file are in for the bodies its notes key, over one lap of a sequence it plays once and two of any other", () => {
  const says = (...calls) =>
    Object.fromEntries(
      calls.map((made, n) => [n, { game: "AO", object: "Caller", routine: "seq", ...made }]),
    );
  const types = new Set(["Caller"]);
  try {
    STATED.caller = says(call(1));
    const file = SOUNDS.banks.D1SNDFX;
    const chunks = new Map([[SQUEAK.file, CHUNK]]);
    const ask = (...held) => asking(INDEX, "AO", "D1SNDFX", types, ...held);
    assert.deepEqual(ask(), { file, sequences: [SQUEAK.file], files: [] });
    assert.deepEqual(ask(BANK).files, []);
    assert.deepEqual(ask(BANK, new Map([[SQUEAK.file, false]])).files, []);
    assert.deepEqual(ask(null, chunks).files, []);
    assert.deepEqual(ask(BANK, chunks), { file, sequences: [SQUEAK.file], files: [SHORT, LONG] });
    const none = { file: null, sequences: [], files: [] };
    assert.deepEqual(asking(INDEX, "AO", "RFSNDFX", types, BANK, chunks), none);
    assert.deepEqual(asking(INDEX, "AO", "D1SNDFX", new Set(["Door"]), BANK, chunks), none);
    const ticking = asking(INDEX, "AO", "RFSNDFX", new Set(["Caller", "UXB"]), BANK, chunks);
    assert.deepEqual([ticking.file, ticking.sequences], [SOUNDS.banks.RFSNDFX, []]);
    for (const [stated, files] of [
      [says(call(1)), ["a", "b", "c"]],
      [says(call(1, 2)), ["a", "b", "c", "d"]],
      [says(call(1, 0)), ["a", "b", "c", "d"]],
      [says(call(1), call(0, 0)), ["a", "b", "c", "d"]],
      [says(call(0, 0), call(1)), ["a", "b", "c", "d"]],
    ]) {
      STATED.caller = stated;
      assert.deepEqual(asking(CHORDED, "AO", "MADE", types, MADE, chorded.sequences), {
        file: "made.json",
        sequences: ["made.seq"],
        files,
      });
    }
  } finally {
    delete STATED.caller;
  }
});

test("soundmix: a path of Bats asks for the squeak's file and, behind its call's bodies, the two its notes key, and every note of a sequence a brain states is one the grid plays in every bank the index carries it in, so none plays in part", () => {
  const bats = new Set(["Bat"]);
  const chunks = new Map([[SQUEAK.file, CHUNK]]);
  const asked = asking(SOUNDS, "AO", "D1SNDFX", bats, onGrid(BANK), chunks);
  assert.deepEqual([asked.sequences, asked.files.slice(-2)], [[SQUEAK.file], [SHORT, LONG]]);
  assert.ok(asked.files.length > 2);
  const sequences = Object.values(STATED)
    .flatMap((held) => Object.values(held))
    .filter(({ repeat }) => repeat !== undefined);
  assert.ok(sequences.some(({ effect }) => effect === "seq/BATSQUEK"));
  for (const { game, effect } of sequences) {
    const index = pub(`sounds_${game.toLowerCase()}.json`);
    const { file, in: carried } = index.sounds[effect];
    for (const bank of carried) {
      const held = pub(index.banks[bank]);
      const keyed = noteFiles(index, held, raw(file), 2);
      assert.ok(keyed.length, `${effect} ${bank}`);
      assert.deepEqual(noteFiles(index, onGrid(held), raw(file), 2), keyed, `${effect} ${bank}`);
    }
  }
});

// the models' press of the squeak in a bank, each voice with the blanks it is keyed on and off at
const pressOf = (bank, game = "AO", type = "Bat", id = "as-it-squeaks") => {
  const [, , , , , , voices] = PRESSED.find(
    (row) => row[0] === game && row[1] === type && row[2] === id && row[3].includes(bank),
  );
  return voices.map(([file, , adsr1, adsr2, off, , left, right, wet, ...timed]) => {
    const start = timed.length > 1 ? timed[0] : 0;
    const [on, over] = [start / BLANK, (start + off) / BLANK];
    return { file, adsr1, adsr2, on, off: over, left, right, wet };
  });
};
const SQUEAKED = "+0 ~0 +1'1 ~1'1 +2'1 ~2 +3 ~3'1 +4'1 ~4'1 +5'1 ~5";

test("soundmix: a pass plays a sequence a record asks for as the models' press of it has it, two blanks a tick from the tick it is heard on, each tone of each note in a place of its own, the second blank's a sixtieth of a second on, and each note keyed off let fall by its tone's release", () => {
  for (const bank of ["D1SNDFX", "D2SNDFX"]) {
    const press = pressOf(bank);
    assert.deepEqual(
      press.map(({ on, off }) => [on, off]),
      [
        [0, 4],
        [9, 13],
        [13, 18],
        [18, 29],
        [29, 35],
        [35, 38],
      ],
    );
    assert.equal(press[0].wet, bank === "D2SNDFX");
    resetScene();
    const mix = mixer(),
      memo = newMemo(),
      record = caller({ 2: [call(1)] });
    const starts = [];
    for (let tick = 1; tick <= 24; tick++)
      starts.push(passAt(mix, memo, tick, [record], { bank: BANKS[bank] }).started);
    assert.deepEqual(starts.slice(0, 4), [0, 1, 0, 0]);
    assert.equal(
      starts.reduce((sum, n) => sum + n),
      press.length,
    );
    const at = (blank) => (blank % 2 ? NOW + 1 / 60 : 0);
    assert.deepEqual(
      plays(mix),
      press.map(({ file, on, left, right, wet }, place) => ({
        buffer: BUFFERS.get(file),
        rate: GRID,
        left,
        right,
        wet,
        key: place,
        when: at(on),
        rise: null,
        kept: true,
      })),
    );
    const falls = mix.asked.filter(([, what]) => what === "release").map(([, , ...of]) => of);
    assert.deepEqual(
      falls,
      press.map(({ adsr1, adsr2, on, off }, place) => [
        place,
        fall(adsr1, adsr2, (off - on) * BLANK, (LAST - (off - on)) * BLANK),
        at(off) || undefined,
      ]),
    );
    assert.equal(laid(mix), SQUEAKED);
    assert.equal(memo.kept.held.size, 0);
  }
});

test("soundmix: a pass at a time of the mixer's clock lays a tick's first blank at it and its second a sixtieth of a second past it", () => {
  const when = 2.5;
  resetScene();
  const mix = mixer(),
    memo = newMemo(),
    record = caller({ 2: [call(1)] });
  for (let tick = 1; tick <= 8; tick++) passAt(mix, memo, tick, [record], {}, when);
  assert.equal(laid(mix, when), "+0 ~0 +1'1 ~1'1 +2'1");
  const times = mix.asked.map(([, what, of, , at]) => (what === "play" ? of.when : at));
  assert.deepEqual(times, [when, when, when + 1 / 60, when + 1 / 60, when + 1 / 60]);
});

test("soundmix: a call for a sequence still playing starts it over where it says so, every voice it keyed let fall, and is let be where it does not; one that has played out plays again, and a pass at the tick of the last steps nothing", () => {
  for (const [restart, told] of [
    [1, "+0 ~0 +1'1 ~1 +2 ~2 +3'1"],
    [0, "+0 ~0 +1'1 ~1'1 +2'1 ~2 +3"],
  ]) {
    const record = caller({ 2: [call(1)], 8: [call(restart)] });
    const { mix, memo } = through(10, { record });
    passAt(mix, memo, 10, [record]);
    through(13, { record }, 11, mix, memo);
    assert.equal(laid(mix), told, `restart ${restart}`);
  }
  const { mix } = through(32, { record: caller({ 2: [call(0)], 30: [call(0)] }) });
  assert.equal(laid(mix), `${SQUEAKED} +6 ~6`);
});

test("soundmix: a call made under a flag of the game's is passed over while its sequence plays, though it asks to start one over, and made once the sequence has played out", () => {
  const record = caller({ 2: [flagged()], 8: [flagged()] });
  const { mix } = through(13, { record });
  assert.equal(laid(mix), "+0 ~0 +1'1 ~1'1 +2'1 ~2 +3");
  const every = caller(each(2, 24, flagged()));
  assert.equal(laid(through(24, { record: every }).mix), `${SQUEAKED} +6 ~6`);
});

test("soundmix: a call of another record's starts a sequence over as its own would, and the voices are then that record's to be cut with", () => {
  resetScene();
  const mix = mixer(),
    memo = newMemo(),
    first = caller({ 2: [call(1)] }),
    second = caller({ 8: [call(1)] });
  for (let tick = 1; tick <= 8; tick++) passAt(mix, memo, tick, [first, second]);
  assert.equal(laid(mix), "+0 ~0 +1'1 ~1 +2");
  for (let tick = 9; tick <= 12; tick++) passAt(mix, memo, tick, [second]);
  assert.equal(laid(mix), "+0 ~0 +1'1 ~1 +2 ~2 +3'1");
  for (let tick = 13; tick <= 24; tick++) passAt(mix, memo, tick, [first]);
  assert.equal(laid(mix), "+0 ~0 +1'1 ~1 +2 ~2 +3'1 -3");
});

test("soundmix: a frame come late steps a sequence through every tick it missed, sounding the notes of its own tick and the two before it and no earlier one, each at once, and letting fall what the missed blanks keyed off", () => {
  const { mix, memo, record } = through(3);
  assert.equal(passAt(mix, memo, 9, [record]).started, 1);
  assert.equal(laid(mix), "+0 ~0 +1");
  assert.equal(passAt(mix, memo, 13, [record]).started, 1);
  assert.equal(laid(mix), "+0 ~0 +1 ~1 +2");
  through(16, { record }, 14, mix, memo);
  assert.equal(laid(mix), "+0 ~0 +1 ~1 +2 ~2'1 +3'1");
});

test("soundmix: a sequence whose bytes are not in, or that the index does not carry in the bank, plays nothing, and is not heard again once they are; a note whose body's buffer is not in is given no place", () => {
  for (const scene of [
    { sequences: new Map() },
    { sequences: new Map([[SQUEAK.file, false]]) },
    { sequences: undefined },
    { bank: { ...BANK, bank: "RFSNDFX" } },
    { bank: null },
  ]) {
    const { mix, memo, record } = through(3, { scene });
    through(12, { record }, 4, mix, memo);
    assert.equal(laid(mix), "", JSON.stringify(Object.keys(scene)));
  }
  const short = { buffers: new Map([[LONG, BODY]]) };
  assert.equal(laid(through(14, { scene: short }).mix), "+0");
});

test("soundmix: a quiet pass and a scene whose ticks begin again let a sequence go with its voices", () => {
  for (const [again, cut] of [
    [(mix, memo) => quietPass(mix, memo, new Map()), "-all"],
    [(mix, memo, record) => passAt(mix, memo, 1, [record]), "-1 -2"],
  ]) {
    const { mix, memo, record } = through(8);
    assert.equal(laid(mix), "+0 ~0 +1'1 ~1'1 +2'1");
    again(mix, memo, record);
    for (let tick = 2; tick <= 20; tick++) passAt(mix, memo, tick, [caller({})]);
    assert.equal(laid(mix), `+0 ~0 +1'1 ~1'1 +2'1 ${cut}`);
  }
});

test("soundmix: a note's key-off lets fall the voices of its program and note alone, a note keyed off in the blank it is keyed in is never keyed on, a sequence's end lets fall every voice it still keys, and one played twice goes round with the programs its first lap left", () => {
  const once = through(8, { scene: chorded }).mix;
  assert.equal(laid(once), "+0 +1 +2 ~0'1 ~1 ~2");
  assert.deepEqual(
    plays(once).map(({ buffer, rate, wet }) => [buffer, rate, wet]),
    [0, 1, 2].map(() => [BODY, GRID, false]),
  );
  const record = caller({ 2: [call(1, 2)] });
  const twice = through(12, { record, scene: chorded }).mix;
  assert.equal(laid(twice), "+0 +1 +2 ~0'1 +3 +4 +5 ~2'1 ~3'1 ~5'1 ~1 ~4");
  const burst = { ...chorded, sequences: new Map([["made.seq", BURST]]) };
  assert.equal(laid(through(8, { scene: burst }).mix), "+0 +1 ~0'1 ~1'1");
});

test("soundmix: a note of a tone whose attack rises is played under its rise, and a voice let fall is let fall once, from the level its rise has brought it to, to its release's end or its body's", () => {
  const [adsr1, adsr2, last] = [0x34ff, 0xdfeb, 12];
  const slow = BANK.tones.map((tone) => ({ ...tone, adsr1, adsr2 }));
  const body = { length: BLANK * GRID * last };
  const buffers = new Map([SHORT, LONG].map((file) => [file, body]));
  const { mix } = through(24, { scene: { bank: { ...BANK, tones: slow }, buffers } });
  assert.equal(laid(mix), SQUEAKED);
  assert.ok(rise(adsr1));
  for (const voice of plays(mix)) assert.equal(voice.rise, rise(adsr1));
  const falls = mix.asked.filter(([, what]) => what === "release").map(([, , , under]) => under);
  const held = pressOf("D1SNDFX").map(({ on, off }) => off - on);
  assert.deepEqual(
    falls,
    held.map((blanks) => fall(adsr1, adsr2, blanks * BLANK, (last - blanks) * BLANK)),
  );
});

test("soundmix: a note of a tone whose body goes round is played round its loop as one kept and held with no end to its body, until its key-off lets it fall", () => {
  const [adsr1, adsr2] = [0x80ff, 0xdfed];
  const round = BANK.tones.map((tone) => ({ ...tone, adsr1, adsr2, repeat: true }));
  // a lap of two blanks, over at its rate well ahead of any note's key-off
  const loop = [BLANK, 2 * BLANK];
  const body = { length: 2 * BLANK + 2 };
  const [buffers, loops] = [body, loop].map(
    (held) => new Map([SHORT, LONG].map((file) => [file, held])),
  );
  const { mix } = through(24, { scene: { bank: { ...BANK, tones: round }, buffers, loops } });
  assert.equal(laid(mix), SQUEAKED);
  for (const voice of plays(mix))
    assert.deepEqual([voice.buffer, voice.loop, voice.kept, voice.rise], [body, loop, true, null]);
  const falls = mix.asked.filter(([, what]) => what === "release").map(([, , , under]) => under);
  const held = pressOf("D1SNDFX").map(({ on, off }) => off - on);
  assert.deepEqual(
    falls,
    held.map((blanks) => fall(adsr1, adsr2, blanks * BLANK, Infinity)),
  );
  const ended = through(24, { scene: { bank: { ...BANK, tones: round }, buffers } }).mix;
  assert.notEqual(laid(ended), SQUEAKED);
});

test("soundmix: a note of a tone whose sustain falls after an attack at its fastest is played under the fall over the frames its body lasts at its rate, and a voice let fall then falls from the level its sustain has brought it to", () => {
  const [adsr1, adsr2, last] = [0x80ff, 0xceab, 12];
  const sinking = BANK.tones.map((tone) => ({ ...tone, adsr1, adsr2 }));
  const body = { length: BLANK * GRID * last };
  const buffers = new Map([SHORT, LONG].map((file) => [file, body]));
  const { mix } = through(24, { scene: { bank: { ...BANK, tones: sinking }, buffers } });
  assert.equal(laid(mix), SQUEAKED);
  for (const { rate, rise: under } of plays(mix)) {
    assert.deepEqual(under, sustained(adsr1, adsr2, body.length / rate));
    // the twelve blanks its body lasts, by whose end the level has come to four fifths of the top
    assert.equal(Math.round(under.seconds * 44100), last * BLANK);
    assert.equal(Math.round(under.curve.at(-1) * 1000), 804);
  }
  const falls = mix.asked.filter(([, what]) => what === "release").map(([, , , under]) => under);
  const held = pressOf("D1SNDFX").map(({ on, off }) => off - on);
  assert.deepEqual(
    falls,
    held.map((blanks) => fall(adsr1, adsr2, blanks * BLANK, (last - blanks) * BLANK)),
  );
});

test("soundmix: a sequence is played at the volume its table gives it, held between 10 and 127 as the game's player holds it, Oddysee's reading a half unsigned and Exoddus's a byte signed", () => {
  const gains = (game, volume) => {
    const scene = { sounds: { ...indexed({ ...SQUEAK, volume }), game } };
    return plays(through(8, { scene }).mix).map(({ left, right }) => [left, right]);
  };
  for (const [game, held] of [
    ["AO", { 3: 10, 300: 127, 65531: 127, 65591: 55 }],
    ["AE", { 3: 10, 200: 10, 256: 10, 311: 55 }],
  ]) {
    const [own, least, most] = [55, 10, 127].map((volume) => gains(game, volume));
    assert.equal(new Set([own, least, most].map((sides) => sides[0][0])).size, 3, game);
    for (const [volume, as] of Object.entries(held))
      assert.deepEqual(gains(game, Number(volume)), gains(game, as), `${game} ${volume}`);
  }
});

test("soundmix: where the listener moves to a screen that hears no call of a sequence an object of the game states a stop of, the game's stop lets fall every voice it keys and it keys no more, a listener none among them; one no object of the game states a stop of plays on, as does one whose listener never moved, from its first tick", () => {
  assert.deepEqual(
    [listener(over(CAM), path, PACKED), listener(AWAY.view, path, PACKED)],
    [CAM, FAR],
  );
  assert.equal(laid(left(7, 24).mix), SQUEAKED);
  assert.equal(laid(stopping(() => left(7, 24)).mix), "+0 ~0 +1'1 ~1");
  const none = { view: { ...VIEW, z: 0.01 } };
  assert.equal(laid(stopping(() => left(7, 24, none)).mix), "+0 ~0 +1'1 ~1");
  assert.equal(laid(stopping(() => left(7, 24), "AE").mix), SQUEAKED);
  const first = caller({ 1: [call(0)] });
  assert.equal(laid(stopping(() => through(24, { record: first })).mix), SQUEAKED);
});

test("soundmix: a sequence stopped as its listener moved plays again from its start at a later call the listener hears, one the screen moved to calls for on that tick is let be, and the stop waits for the first tick heard from the new screen", () => {
  const far = (calls) => [caller(calls), FAR];
  const again = stopping(() => {
    const { mix, memo, record } = left(7, 11);
    const other = far({ 14: [call(0)] });
    for (let tick = 12; tick <= 36; tick++) passAt(mix, memo, tick, [record, other], AWAY);
    return laid(mix);
  });
  const shifted = SQUEAKED.replace(
    /([+~])(\d+)/g,
    (_, sign, place) => `${sign}${Number(place) + 2}`,
  );
  assert.equal(again, `+0 ~0 +1'1 ~1 ${shifted}`);
  const letBe = stopping(() => {
    const { mix, memo, record } = through(6, { record: caller({ 2: [call(0)] }) });
    const other = far({ 7: [call(0)] });
    for (let tick = 7; tick <= 24; tick++) passAt(mix, memo, tick, [record, other], AWAY);
    return laid(mix);
  });
  assert.equal(letBe, SQUEAKED);
  const waited = stopping(() => {
    const { mix, memo, record } = through(7, { record: caller({ 2: [call(0)] }) });
    passAt(mix, memo, 7, [record], AWAY);
    const untold = laid(mix);
    through(24, { record }, 8, mix, memo);
    return [untold, laid(mix)];
  });
  assert.deepEqual(waited, ["+0 ~0 +1'1", SQUEAKED]);
});

test("soundmix: the stop an object of the game makes as it is destroyed is made on the tick after the first heard from a screen the listener has moved to, or from none, of a sequence that played as it moved, ahead of that tick's calls and whatever the screen calls for, so that a call under a flag heard there starts the sequence over, where an update's stop lets it play on", () => {
  const dying = (run) => stopping(run, "AO", { destructor: true });
  const [ON, OFF] = ["+0 ~0 +1'1", "+0 ~0 +1'1 ~1"];
  assert.deepEqual(
    dying(() => moving(AWAY)),
    [ON, OFF, OFF],
  );
  assert.deepEqual(
    dying(() => moving({ view: { ...VIEW, z: 0.01 } })),
    [ON, OFF, OFF],
  );
  assert.deepEqual(
    stopping(() => moving(AWAY)),
    [OFF, OFF, OFF],
  );
  assert.deepEqual(moving(AWAY), [ON, `${ON} ~1'1 +2'1`, `${ON} ~1'1 +2'1`]);
  const there = [[caller(each(2, 9)), FAR]];
  assert.deepEqual(
    dying(() => moving(AWAY, there)),
    [ON, `${OFF} +2`, `${OFF} +2`],
  );
  assert.deepEqual(
    stopping(() => moving(AWAY, there)),
    [ON, `${ON} ~1'1 +2'1`, `${ON} ~1'1 +2'1`],
  );
  assert.deepEqual(
    stopping(() => moving(AWAY, there), "AE", { destructor: true })[2],
    `${ON} ~1'1 +2'1`,
  );
  const first = caller({ 1: [call(0)] });
  assert.equal(laid(dying(() => through(24, { record: first })).mix), SQUEAKED);
  // a listener back a tick on, and one come to a screen that starts the sequence as it comes
  assert.deepEqual(
    dying(() => moving([AWAY, {}, {}])),
    [ON, `${OFF} +2`, `${OFF} +2`],
  );
  assert.deepEqual(
    dying(() => moving(AWAY, [[caller(each(7, 9)), FAR]], {})),
    ["+0", "+0", "+0 ~0"],
  );
});

test("soundmix: a call of the player at two sides plays a sequence at the two sides it hands, each held between 10 and 127 as a half signed in either game, and starts one still playing over, every voice it keyed let fall; one its object makes only at its sequence's end is passed over while the sequence plays and made once it has played out", () => {
  const sided = (left, right, more) => ({ effect: WORD, repeat: 1, left, right, ...more });
  const gains = (game, made, volume = 55) => {
    const scene = { sounds: { ...indexed({ ...SQUEAK, volume }), game } };
    const { mix } = through(8, { record: caller({ 2: [made] }), scene });
    return plays(mix).map(({ left, right }) => [left, right]);
  };
  for (const game of ["AO", "AE"]) {
    const tabled = (volume) => gains(game, call(1), volume);
    const [lefts, rights] = [0, 1].map((side) => (sides) => sides.map((pair) => pair[side]));
    const leant = gains(game, sided(90, 20));
    assert.deepEqual(lefts(leant), lefts(tabled(90)), game);
    assert.deepEqual(rights(leant), rights(tabled(20)), game);
    assert.notDeepEqual(lefts(leant), rights(leant), game);
    for (const [side, as] of [
      [3, 10],
      [300, 127],
      [65531, 10],
      [65591, 55],
    ])
      assert.deepEqual(gains(game, sided(side, side)), tabled(as), `${game} ${side}`);
  }
  for (const [more, told] of [
    [{}, "+0 ~0 +1'1 ~1 +2 ~2 +3'1"],
    [{ ended: true }, "+0 ~0 +1'1 ~1'1 +2'1 ~2 +3"],
  ]) {
    const record = caller({ 2: [sided(55, 55, more)], 8: [sided(55, 55, more)] });
    const { mix, memo } = through(10, { record });
    passAt(mix, memo, 10, [record]);
    through(13, { record }, 11, mix, memo);
    assert.equal(laid(mix), told, JSON.stringify(more));
  }
  const every = caller(each(2, 24, sided(55, 55, { ended: true })));
  assert.equal(laid(through(24, { record: every }).mix), `${SQUEAKED} +6 ~6`);
});

// a shipped path's records of a type as the rules draw them, each with its screen, heard on a mixer
// from a screen at a time through the path's own bank, a sequence's bytes in and every body as long
// as the one made up
function shipped(type, word, game, short, id, bank) {
  const lg = game.toLowerCase();
  const [held, index, set] = ["map_data", "sounds", "sprites"].map((f) => pub(`${f}_${lg}.json`));
  const lvl = held.levels.find((l) => l.short === short);
  const on = lvl.paths.find((p) => p.id === id);
  const [layout] = pitches(held.geometry);
  const records = on.tlvs
    .filter((t) => t.name === type)
    .flatMap((t) => spriteDraws(held, lvl, on, t, set))
    .map((r) => [r, worldCam(Math.trunc(r.x), Math.trunc(r.y), on, held.geometry)]);
  const file = index.sounds[word]?.file;
  const scene = {
    path: on,
    layout,
    sounds: index,
    bank: pub(index.banks[bank]),
    buffers: { get: (file) => ({ ...BODY, file }) },
    sequences: new Map(file ? [[file, raw(file)]] : []),
  };
  const mix = mixer(),
    memo = newMemo();
  resetScene();
  const pass = (tick, name) => {
    const stepped = records.map(([r, cam]) => [r, { set, tick, patrolAt: tick, cam }]);
    const view = over(
      on.cams.find((cam) => cam.name === name),
      on,
      layout,
    );
    soundPass(mix, memo, { ...scene, stepped: new Map(stepped), view });
  };
  return { mix, pass };
}

test("soundmix: a screen's Paramites' panting plays while their screen is listened from, is stopped on the first tick heard from a screen that holds none in its camera, the voice it keys let fall, and plays again from its start once such a screen is listened from, one hidden alone on its screen's among them", () => {
  // the sequence's voices alone, a turn's sound left out
  const panted = ({ asked }) =>
    laid({ asked: asked.filter(([, what, voice]) => what !== "play" || voice.kept) });
  const FIRST = "+0 ~0'1 +1'1 ~1'1 +2'1 ~2 +3 ~3'1 +4'1 ~4'1 +5'1 ~5'1 +6'1 ~6 +7";
  const AGAIN = "+8 ~8'1 +9'1 ~9'1 +10'1 ~10 +11 ~11'1 +12'1";
  for (const [game, short, id, bank, here, none] of [
    ["AO", "F2", 2, "F2SNDFX", "F2P02C08", "F2P02C10"],
    ["AO", "F2", 2, "F2SNDFX", "F2P02C08", "F2P02C14"],
    ["AE", "PV", 1, "PARVAULT", "PVP01C16", "PVP01C01"],
    ["AE", "PV", 6, "PARVAULT", "PVP06C08", "PVP06C06"],
  ]) {
    const { mix, pass } = shipped("Paramite", "seq/PARAPANT", game, short, id, bank);
    for (let tick = 1; tick <= 20; tick++) pass(tick, here);
    assert.equal(panted(mix), FIRST, here);
    for (let tick = 21; tick <= 60; tick++) pass(tick, none);
    assert.equal(panted(mix), `${FIRST} ~7`, none);
    for (let tick = 61; tick <= 70; tick++) pass(tick, here);
    assert.equal(panted(mix), `${FIRST} ~7 ${AGAIN}`, here);
    pass(71, none);
    assert.equal(panted(mix), `${FIRST} ~7 ${AGAIN} ~12`, none);
  }
});

test("sound: a dove in its camera asks for its flock's cooing on every update, the sequence for good under the game's flag, and one out of it for nothing, the camera's window to its last unit; every shipped dove stands in its own", () => {
  for (const [game, count] of [
    ["AO", 20],
    ["AE", 9],
  ]) {
    const asked = (seen, tick) =>
      resolveSounds({ cycle: { kind: "flock", game, seen } }, null, tick).shots;
    const coo = (tick) => ({ effect: "seq/PIGEONS", tick, repeat: 0, restart: 1, flagged: true });
    assert.deepEqual(asked(true, 1), [coo(1)]);
    assert.deepEqual(asked(true, 9), [coo(7), coo(8), coo(9)]);
    assert.deepEqual(asked(false, 9), []);
    const [held, set] = ["map_data", "sprites"].map((f) => pub(`${f}_${game.toLowerCase()}.json`));
    const doves = held.levels.flatMap((lvl) =>
      lvl.paths.flatMap((on) => on.tlvs.filter((o) => o.name === "Dove").map((o) => [lvl, on, o])),
    );
    const cycles = (lvl, on, o) => spriteDraws(held, lvl, on, o, set).map((r) => r.cycle);
    assert.deepEqual(
      doves.flatMap((dove) => cycles(...dove)),
      Array(count).fill({ kind: "flock", game, seen: true }),
    );
    const [lvl, on, dove] = doves[0];
    const { worldW, worldH, winX, winY, visW, visH } = held.geometry;
    const edge = Math.floor(dove.x1 / worldW) * worldW + winX + visW;
    const foot = Math.floor(dove.y1 / worldH) * worldH + winY + visH;
    const at = (x, y = dove.y1) => cycles(lvl, on, { ...dove, x1: x, x2: x, y1: y, y2: y })[0].seen;
    assert.deepEqual([at(edge), at(edge + 1)], [true, false]);
    // a dove's point is ten units under its record's
    assert.deepEqual([at(dove.x1, foot - 10), at(dove.x1, foot - 9)], [true, false]);
  }
});

test("soundmix: a screen's doves' cooing plays from the first tick their screen is listened from, its notes the models' press of the flock's sequence, and on while it is; a tick after another screen is first listened from it is stopped, its voice let fall, a flock of that screen's starting it over there and then, and a screen with no dove leaving it stopped", () => {
  const FIRST = "+0 ~0'1 +1'1 ~1 +2";
  const AGAIN = "~3 +4 ~4'1 +5'1 ~5";
  for (const [game, short, id, bank, here, there, none] of [
    ["AO", "L1", 1, "MLSNDFX", "L1P01C03", "L1P01C04", "L1P01C01"],
    ["AO", "D1", 1, "D1SNDFX", "D1P01C05", "D1P01C04", "D1P01C03"],
    ["AO", "F1", 1, "F1SNDFX", "F1P01C01", "F1P01C02", "F1P01C04"],
    ["AE", "NE", 2, "NECRUM", "NEP02C05", "NEP02C04", "NEP02C10"],
  ]) {
    const press = pressOf(bank, game, "Dove", "as-its-flock-coos").slice(0, 4);
    assert.deepEqual(
      press.map(({ on, off }) => [on, off]),
      [
        [0, 7],
        [7, 10],
        [14, 22],
        [22, 41],
      ],
    );
    const { mix, pass } = shipped("Dove", "seq/PIGEONS", game, short, id, bank);
    for (let tick = 1; tick <= 12; tick++) pass(tick, here);
    assert.equal(laid(mix), FIRST, here);
    pass(13, there);
    assert.equal(laid(mix), `${FIRST} ~2 +3`, there);
    assert.deepEqual(
      plays(mix).map(({ buffer, left, right, wet }) => [buffer.file, left, right, wet]),
      press.map(({ file, left, right, wet }) => [file, left, right, wet]),
    );
    for (let tick = 14; tick <= 20; tick++) pass(tick, there);
    assert.equal(laid(mix), `${FIRST} ~2 +3 ${AGAIN}`, there);
    assert.equal(plays(mix)[4].buffer.file, press[0].file);
    pass(21, none);
    assert.equal(laid(mix), `${FIRST} ~2 +3 ${AGAIN} +6`, none);
    for (let tick = 22; tick <= 60; tick++) pass(tick, none);
    assert.equal(laid(mix), `${FIRST} ~2 +3 ${AGAIN} +6 ~6`, none);
  }
});

test("soundmix: a waiting portal's doves' cooing plays from the first tick its screen is listened from, its notes the models' press of the flock's sequence, the six doves' calls starting it once; a tick after a screen with no dove is first listened from it is stopped and stays so, and a portal of a screen moved to starts it over there", () => {
  // the sequence's voices alone, the portal's own coo left out
  const cooed = ({ asked }) =>
    laid({ asked: asked.filter(([, what, voice]) => what !== "play" || voice.kept) });
  const FIRST = "+1 ~1'1 +2'1 ~2 +3";
  for (const [game, short, id, bank, here, none, there] of [
    ["AO", "L1", 2, "MLSNDFX", "L1P02C01", "L1P02C02"],
    ["AO", "D1", 9, "D1SNDFX", "D1P09C07", "D1P09C06"],
    ["AO", "F1", 9, "F1SNDFX", "F1P09C02", "F1P09C01"],
    ["AE", "NE", 5, "NECRUM", "NEP05C10", "NEP05C01", "NEP05C12"],
  ]) {
    const press = pressOf(bank, game, "BirdPortal", "as-its-flock-coos").slice(0, 3);
    const { mix, pass } = shipped("BirdPortal", "seq/PIGEONS", game, short, id, bank);
    for (let tick = 1; tick <= 12; tick++) pass(tick, here);
    assert.equal(cooed(mix), FIRST, here);
    assert.deepEqual(
      plays(mix)
        .filter((voice) => voice.kept)
        .map(({ buffer, left, right, wet }) => [buffer.file, left, right, wet]),
      press.map(({ file, left, right, wet }) => [file, left, right, wet]),
      here,
    );
    pass(13, none);
    assert.equal(cooed(mix), `${FIRST} ~3 +4`, none);
    for (let tick = 14; tick <= 40; tick++) pass(tick, none);
    assert.equal(cooed(mix), `${FIRST} ~3 +4 ~4`, none);
    if (!there) continue;
    pass(41, there);
    assert.equal(cooed(mix), `${FIRST} ~3 +4 ~4 +5`, there);
    assert.equal(plays(mix).at(-1).buffer.file, press[0].file, there);
  }
});

test("soundmix: a screen's sit-chanting Mudokons' chant plays from the first tick their screen is listened from, its notes the models' press of the chant at their scale's sides, the three's calls starting it once; a tick after another chanter's screen is first listened from it is stopped and that screen's starts it over at its own sides, a screen with none leaves it stopped, and one that has played out starts again", () => {
  // the sequence's voices alone, a scrubber's strokes left out
  const chanted = ({ asked }) =>
    laid({ asked: asked.filter(([, what, voice]) => what !== "play" || voice.kept) });
  const notes = (mix) =>
    plays(mix)
      .filter((voice) => voice.kept)
      .map(({ buffer, left, right, wet }) => [buffer.file, left, right, wet]);
  const pressed = (id, from, to) =>
    pressOf("MLSNDFX", "AO", "Mudokon", id)
      .slice(from, to)
      .map(({ file, left, right, wet }) => [file, left, right, wet]);
  const [BEHIND, FRONT] = ["chants-again-crouched-in-the-background", "chants-again-crouched"];
  const { mix, pass } = shipped("Mudokon", "seq/MUDOHM", "AO", "L1", 2, "MLSNDFX");
  for (let tick = 1; tick <= 12; tick++) pass(tick, "L1P02C10");
  assert.equal(chanted(mix), "+0 +1");
  assert.deepEqual(notes(mix), pressed(BEHIND, 0, 2));
  pass(13, "L1P02C07");
  assert.equal(chanted(mix), "+0 +1");
  for (let tick = 14; tick <= 40; tick++) pass(tick, "L1P02C07");
  assert.equal(chanted(mix), "+0 +1 ~0 ~1 +2 +3 ~2'1 ~3'1 +4'1 +5'1 +6'1");
  assert.deepEqual(notes(mix).slice(2), pressed(FRONT, 0, 5));
  for (let tick = 41; tick <= 60; tick++) pass(tick, "L1P02C12");
  const HUSHED = "+0 +1 ~0 ~1 +2 +3 ~2'1 ~3'1 +4'1 +5'1 +6'1 ~4 ~5 ~6";
  assert.equal(chanted(mix), HUSHED);
  for (let tick = 61; tick <= 243; tick++) pass(tick, "L1P02C10");
  assert.equal(chanted(mix).slice(0, HUSHED.length + 6), `${HUSHED} +7 +8`);
  assert.deepEqual(notes(mix).slice(7), pressed(BEHIND, 0, 22));
  pass(244, "L1P02C10");
  assert.deepEqual(notes(mix).slice(29), pressed(BEHIND, 0, 2));
});

test("soundmix: a farms' falling item's smash out of its camera's sight plays on its own screen as the models' press of the card's entry has it, its three effects and each tone of each note of the chipper's sequence in a place of its own, the low layer of each of its three low notes under its sustain's fall, and so again at the next smash", () => {
  const press = pressOf("RFSNDFX", "AO", "FallingItem", "as-it-smashes-out-of-view");
  const files = new Set(press.map(({ file }) => file));
  const { mix, pass } = shipped("FallingItem", "seq/CHIPPER", "AO", "R2", 7, "RFSNDFX");
  // the voices of the ticks from one through another but the fall's air, a hum's tick left out
  const through = (from, to) => {
    const before = plays(mix).length;
    for (let tick = from; tick <= to; tick++) pass(tick, "R2P07C05");
    return plays(mix)
      .slice(before)
      .filter(({ buffer }) => files.has(buffer.file));
  };
  const told = (voices) =>
    voices.map(({ buffer, left, right, wet }) => [buffer.file, left, right, wet]);
  assert.equal(press.length, 27);
  assert.equal(through(1, 24).length, 0);
  through(25, 25);
  const first = through(26, 26);
  const smash = [...first, ...through(27, 40)];
  assert.deepEqual(
    told(smash),
    press.map(({ file, left, right, wet }) => [file, left, right, wet]),
  );
  const low = smash.filter(({ rise: under }) => under);
  assert.deepEqual(
    low.map(({ buffer }) => buffer.file),
    new Array(3).fill("sounds/ao/dde1a099674e.vb"),
  );
  for (const { rise: under } of low) assert.ok(under.curve.at(-1) < 1);
  // the next smash's first tick, its three effects and the notes of its first two blanks
  through(41, 51);
  assert.equal(first.length, 6);
  assert.deepEqual(told(through(52, 52)), told(first));
});

test("soundmix: an Exoddus falling item's landing plays on its own screen as the models' press of the card's entry has it, its landing's four tones and its thud, the two tones whose decay ends in a fall each under its envelope to none, and one in the background's as its own entry has it", () => {
  for (const [short, id, bank, cam, tick, entry] of [
    ["BW", 1, "BONEWERK", "BWP01C01", 53, "as-it-lands"],
    ["PV", 5, "PARVAULT", "PVP05C03", 37, "as-it-lands-in-the-background"],
  ]) {
    const press = pressOf(bank, "AE", "FallingItem", entry);
    const files = new Set(press.map(({ file }) => file));
    const { mix, pass } = shipped("FallingItem", null, "AE", short, id, bank);
    for (let before = 1; before < tick; before++) pass(before, cam);
    const earlier = plays(mix).length;
    pass(tick, cam);
    const landed = plays(mix)
      .slice(earlier)
      .filter(({ buffer }) => files.has(buffer.file));
    assert.equal(press.length, 5, entry);
    assert.deepEqual(
      landed.map(({ buffer, left, right, wet }) => [buffer.file, left, right, wet]),
      press.map(({ file, left, right, wet }) => [file, left, right, wet]),
      entry,
    );
    const words = (n) => [press[n].adsr1, press[n].adsr2];
    assert.deepEqual(
      landed.flatMap(({ rise: under }, n) => (under ? [[...words(n), under.curve.at(-1)]] : [])),
      [
        [0x80c0, 0xc026, 0],
        [0x80e3, 0xc9a6, 0],
      ],
      entry,
    );
  }
});
