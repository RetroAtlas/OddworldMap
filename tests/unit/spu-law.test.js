import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { HERTZ } from "../../public/js/engine/spu.js";
import {
  asked,
  askedSides,
  balance,
  bend,
  clamp,
  gain,
  keyed,
  keyedLone,
  keyedNote,
  keyedSides,
  main,
  pitch,
  rate,
  repitch,
  sides,
  sounded,
  thirds,
  tones,
} from "../../public/js/engine/voice.js";

const site = new URL("../../public/", import.meta.url);
const load = (file) => JSON.parse(readFileSync(new URL(file, site), "utf8"));
// the model's runs the port is held to, a file tools/law_trace.py writes
const RUNS = JSON.parse(
  readFileSync(new URL("../fixtures/law-runs.json", import.meta.url), "utf8"),
);
const [AO, AE] = ["ao", "ae"].map((game) => load(`sounds_${game}.json`));
const SOUNDS = { AO, AE };
// each game's banks' files, by the bank
const BANKS = Object.fromEntries(
  [AO, AE].map(({ game, banks }) => [
    game,
    Object.fromEntries(Object.entries(banks).map(([bank, file]) => [bank, load(file)])),
  ]),
);
const [E1, MINES] = [BANKS.AO.E1SNDFX, BANKS.AE.MINES];
const ROW = AO.sounds.HintFly;
// an index of a game whose one sound is a row made up, and the file of a bank keying the row the
// tones given
const made = (game, row) => ({ game, sounds: { Row: row } });
const filed = (row, tones) => ({
  tones,
  keys: { [`${row.program}/${row.note}`]: tones.map((_, n) => n) },
});
// the SHA-1 of samples as sixteen bits each, the low byte first
const digest = (samples) =>
  createHash("sha1")
    .update(new Uint8Array(Int16Array.from(samples).buffer))
    .digest("hex");
// the SHA-1 of lines joined by a newline
const lined = (lines) => createHash("sha1").update(lines.join("\n")).digest("hex");

const tone = (centre = 60, shift = 0, volume = 127, pan = 64) => ({ centre, shift, volume, pan });

// [the game, a note, a tone's centre and its shift, the pitch keyed]
test("spu: the pitch table is the model's in either game, a sixteenth of a semitone a half", () => {
  for (const [game, note, centre, shift, word] of RUNS.table)
    assert.equal(
      pitch(game, note, tone(centre, shift)),
      word,
      `${game}: ${note} of ${centre} and ${shift}`,
    );
});

// [a note, a tone's centre and its shift, the pitch keyed, none where it reads before the table]
test("spu: Oddysee's keyed pitch counts semitones from the tone's centre, kept in sixteen bits, or reads before the table", () => {
  for (const [note, centre, shift, word] of RUNS.pitches)
    if (word === null) assert.throws(() => pitch("AO", note, tone(centre, shift)), /off its table/);
    else
      assert.equal(
        pitch("AO", note, tone(centre, shift)),
        word,
        `${note} of ${centre} and ${shift}`,
      );
});

// [a note, a tone's centre and its shift, the pitch Exoddus keys, the pitch Oddysee keys]
test("spu: Exoddus's keyed pitch reads the note, the centre and the shift signed, where Oddysee's reads each as it is", () => {
  for (const [note, centre, shift, ...words] of RUNS.apart)
    ["AE", "AO"].forEach((game, at) => {
      const [word, said] = [words[at], `${game}: ${note} of ${centre} and ${shift}`];
      if (word === null)
        assert.throws(() => pitch(game, note, tone(centre, shift)), /off its table/, said);
      else assert.equal(pitch(game, note, tone(centre, shift)), word, said);
    });
});

// [a note, the 128ths above it, a tone's centre and its shift, the pitch a voice is changed to]
test("spu: a changed pitch counts 128ths with the tone's shift, sixteen sixteenths carrying, or reads off the table", () => {
  for (const [note, fine, centre, shift, word] of RUNS.repitched)
    if (word === null)
      assert.throws(() => repitch(note, fine, tone(centre, shift)), /off its table/);
    else
      assert.equal(
        repitch(note, fine, tone(centre, shift)),
        word,
        `${note} and ${fine} of ${centre} and ${shift}`,
      );
});

// [a pitch a player is handed, its semitones, the 128ths above them]
test("spu: a player's pitch is semitones and 128ths above them, one under zero a 128th low", () => {
  for (const [to, semitones, fine] of RUNS.bends)
    assert.deepEqual(bend(to), [semitones, fine], `${to}`);
});

// [a volume, held from 10, held from Exoddus's least], and [two sides, the volume and the pan they come to]
test("spu: a player holds a volume between 10 and 127, or from the least it is given, and two sides come to the larger and a pan", () => {
  for (const [volume, held, low] of RUNS.clamped) {
    assert.equal(clamp(volume), held, `${volume}`);
    assert.equal(clamp(volume, RUNS.least), low, `${volume} from ${RUNS.least}`);
  }
  for (const [left, right, volume, pan] of RUNS.balanced)
    assert.deepEqual(balance(left, right), [volume, pan], `${left} and ${right}`);
});

// [a volume, two thirds of it]
test("spu: two thirds of a volume are cut toward zero", () => {
  for (const [volume, part] of RUNS.thirds) assert.equal(thirds(volume), part, `${volume}`);
});

// [a volume, a pan, a tone's volume and its pan, the two sides keyed]
test("spu: Oddysee's sides pass a tone's volume and pan and the caller's pan and are squared, a product in 32 bits and a side in 16", () => {
  for (const [volume, pan, loud, across, left, right] of RUNS.sides_ao)
    assert.deepEqual(
      sides("AO", volume, pan, tone(60, 0, loud, across)),
      [left, right],
      `${volume} at ${pan} of ${loud} and ${across}`,
    );
});

test("spu: Exoddus's sides are not squared, its volume and its tone's read signed and their product by its low 32 bits", () => {
  for (const [volume, pan, loud, across, left, right] of RUNS.sides_ae)
    assert.deepEqual(
      sides("AE", volume, pan, tone(60, 0, loud, across)),
      [left, right],
      `${volume} at ${pan} of ${loud} and ${across}`,
    );
});

// [a main volume, its word], [a pitch, its rate] and [a side's word, its gain]
test("spu: the main volume's word, a pitch's rate and a word's gain are the model's", () => {
  for (const [volume, word] of RUNS.mains) assert.equal(main(volume), word, `${volume}`);
  assert.equal(HERTZ, RUNS.hertz);
  for (const [word, hertz] of RUNS.rates) assert.equal(rate(word), hertz, `${word}`);
  for (const [word, part] of RUNS.gains) assert.equal(gain(word), part, `${word}`);
  for (const word of [...RUNS.ungained, NaN]) assert.throws(() => gain(word), /no fixed volume/);
});

// a voice and what a browser plays of it, in the order a line takes them
const told = (sounds, voice) => [
  voice.file,
  voice.pitch,
  voice.left,
  voice.right,
  voice.adsr1,
  voice.adsr2,
  voice.reverb,
  voice.priority,
  ...Object.values(sounded(voice, sounds.volume)),
];
// the banks an index asks for a sound under, those whose file keys it and those it is silent in
const under = (row) => [...row.in, ...row.silent].sort();
// an index's sounds that are rows, a sequence and a note with no row being none
const rows = (sounds) => Object.entries(sounds.sounds).filter(([id]) => !/^(seq|note)\//.test(id));

// [the game, a sound, a bank, the voices of the row's own call there, each told as above]
test("spu: every sound an index carries keys the model's voice in every bank it is asked for under, by its own game's law, a line a pair, the model's file leaving none out", () => {
  for (const [game, effect, bank, voices] of RUNS.swept) {
    const sounds = SOUNDS[game];
    assert.deepEqual(
      keyed(sounds, effect, BANKS[game][bank], 0).map((v) => told(sounds, v)),
      voices,
      `${game} ${effect} ${bank}`,
    );
  }
  assert.deepEqual(
    RUNS.swept.map(([game, effect, bank]) => [game, effect, bank]),
    [AO, AE].flatMap((sounds) =>
      rows(sounds).flatMap(([effect, row]) =>
        under(row).map((bank) => [sounds.game, effect, bank]),
      ),
    ),
  );
});

// every bank of the two games, each game's in its index's order
const banked = [AO, AE].flatMap(({ game }) => Object.keys(BANKS[game]).map((bank) => [game, bank]));
// a line a call of each program and note a bank's file keys: the bank, the key, which call, its voices
const lines = (sounds, bank, calls, voiced) => {
  const held = BANKS[sounds.game][bank];
  return Object.keys(held.keys).flatMap((key) => {
    const [program, note] = key.split("/").map(Number);
    return calls.map((call, n) =>
      JSON.stringify([bank, key, n, voiced(held, program, note, call).map((v) => told(sounds, v))]),
    );
  });
};

// [the game, a bank, its lines, their digest], over notes of [velocity, pan, channel, left, right]
test("spu: every program and note a bank's file keys is keyed as a sequence's note by its own game's law, at five notes, a volume the key-on cuts to none and one it keeps in a byte among them, as a digest a bank of a line a note", () => {
  for (const [game, bank, count, sha] of RUNS.noted) {
    const sounds = SOUNDS[game];
    const held = lines(sounds, bank, RUNS.notes, (file, program, note, call) => {
      const [velocity, pan, channel, left, right] = call;
      return keyedNote(sounds, file, { program, note, velocity, pan, channel, left, right });
    });
    assert.deepEqual([held.length, lined(held)], [count, sha], `${game} ${bank}`);
  }
  assert.deepEqual(
    RUNS.noted.map(([game, bank]) => [game, bank]),
    banked,
  );
});

// [the game, a bank, its lines, their digest], over calls of [the volume handed, the pitch changed to]
test("spu: every program and note a bank's file keys is keyed as a note with no row by its own game's law, its volume held from 10 in both and read by its low sixteen bits, as a digest a bank of a line a call", () => {
  for (const [game, bank, count, sha] of RUNS.lone) {
    const sounds = SOUNDS[game];
    const held = lines(sounds, bank, RUNS.lones, (file, program, note, [volume, to]) =>
      keyedLone(sounds, file, { program, note }, volume, to),
    );
    assert.deepEqual([held.length, lined(held)], [count, sha], `${game} ${bank}`);
  }
  assert.deepEqual(
    RUNS.lone.map(([game, bank]) => [game, bank]),
    banked,
  );
});

// [a note's velocity, its channel's pan and volume, the sequence's two volumes, each voice's two sides]
test("spu: a sequence's note of no velocity keys nothing, and one at a channel's or a sequence's volume of none keys voices of no side there", () => {
  const { program, note } = AO.sounds.HintFly;
  for (const [velocity, pan, channel, left, right, held] of RUNS.muted)
    assert.deepEqual(
      keyedNote(AO, E1, { program, note, velocity, pan, channel, left, right }).map((v) => [
        v.left,
        v.right,
      ]),
      held,
      `${velocity} at ${channel}, ${left} and ${right}`,
    );
  assert.deepEqual(keyedNote(AO, E1, { ...RUNS.unkeyed, velocity: 100, pan: 64 }), []);
});

// [the game, a sound, a bank, then the one voice keyed, told as above, or none]
test("spu: a pair keys the voices it is chosen for, and the row's own call keys them alike whether a pitch of none is handed or left out", () => {
  for (const [game, effect, bank, ...voice] of RUNS.pairs) {
    const sounds = SOUNDS[game];
    const said = `${game} ${effect} ${bank}`;
    const held = BANKS[game][bank] ?? null;
    const voices = keyed(sounds, effect, held, 0);
    assert.deepEqual(keyed(sounds, effect, held, 0, null), voices, said);
    assert.deepEqual(
      voices.map((v) => told(sounds, v)),
      voice.length ? [voice] : [],
      said,
    );
    const row = sounds.sounds[effect];
    assert.equal(tones(row, held).length, row.in.includes(bank) ? 1 : 0, said);
  }
});

test("spu: a bank of no file or a sound an index does not carry keys nothing", () => {
  const NOWHERE = null;
  assert.deepEqual(tones(ROW, NOWHERE), []);
  assert.deepEqual(keyed(AO, "HintFly", NOWHERE, 50, 7), []);
  assert.deepEqual(keyed(AE, "RedTick", NOWHERE, 50, 7), []);
  for (const effect of ["Bell", "constructor"])
    assert.deepEqual(keyed(AO, effect, E1, 50, 7), [], effect);
  assert.deepEqual(keyed(AE, "HintFly", MINES, 50, 7), []);
});

const [HUM] = tones(ROW, E1);
// a tone the model's file makes of the hum's, by its name
const toned = (name) => ({ ...HUM, ...RUNS.tones[name] });

// [a voice's file, its pitch, its two sides, its two envelope words, its send to the reverb, its priority]
test("spu: a voice carries its tone's file, envelope words, reverb bit and priority, in the tones' order", () => {
  const { tones: names, volume, to } = RUNS.order;
  assert.deepEqual(
    keyed(made("AO", ROW), "Row", filed(ROW, names.map(toned)), volume, to),
    RUNS.ordered.map(([file, word, left, right, adsr1, adsr2, reverb, priority]) => ({
      file,
      pitch: word,
      left,
      right,
      adsr1,
      adsr2,
      reverb,
      priority,
    })),
  );
});

// [a volume the hum's call is handed, the side keyed]
test("spu: the player takes no volume for the row's own and holds one it is handed, read by its low sixteen bits", () => {
  for (const [volume, side] of RUNS.volumes) {
    const [held] = keyed(AO, "HintFly", E1, volume);
    assert.deepEqual([held.left, held.right], [side, side], `${volume}`);
  }
});

// [the first pitch of a run of pitches that key one word, the word]
test("spu: a changed pitch moves the hum in sixteenths of a semitone", () => {
  const { volume, low, high } = RUNS.moved;
  const runs = [];
  for (let to = low; to <= high; to++) {
    if (to === 0) continue;
    const [{ pitch: word }] = keyed(AO, "HintFly", E1, volume, to);
    if (runs.at(-1)?.[1] !== word) runs.push([to, word]);
  }
  assert.deepEqual(runs, RUNS.runs);
});

// [a tone, a volume, a pitch or none, the word keyed]
test("spu: a pitch of zero changes a voice like any other, where none leaves it as keyed", () => {
  for (const [name, volume, to, word] of RUNS.zero)
    assert.equal(
      keyed(made("AO", ROW), "Row", filed(ROW, [toned(name)]), volume, to)[0].pitch,
      word,
      `${name} to ${to}`,
    );
});

// [a volume, a pitch, the word keyed, none where it reads off the table]
test("spu: a pitch far from the row's own reads off the table, cuts to nothing or wraps", () => {
  for (const [volume, to, word] of RUNS.far)
    if (word === null)
      assert.throws(() => keyed(AO, "HintFly", E1, volume, to), /off its table/, `${to}`);
    else assert.equal(keyed(AO, "HintFly", E1, volume, to)[0].pitch, word, `${to}`);
});

// [a bank, a volume, the two ends of the pitches, the digest of the words keyed]
test("spu: the hum's tone reads its table at every pitch from -4607 up, and its words are the model's", () => {
  for (const [bank, volume, low, high, sha] of RUNS.reads) {
    const words = [];
    for (let to = low; to <= high; to++) {
      const [{ pitch: word }] = keyed(AO, "HintFly", BANKS.AO[bank], volume, to);
      assert.ok(Number.isInteger(word) && word >= 0 && word <= 0xffff, `${bank} at ${to}: ${word}`);
      words.push(word);
    }
    assert.equal(digest(words), sha, bank);
  }
});

test("spu: a voice is keyed at its tone's pitch before it is changed, so a tone that reads off the table is refused", () => {
  const { tone: name, note, volume, to, changed } = RUNS.below;
  const below = toned(name);
  const row = { ...ROW, note };
  const bank = filed(row, [below]);
  const [semitones, fine, word] = changed;
  assert.equal(repitch(semitones, fine, below), word);
  assert.throws(() => keyed(made("AO", row), "Row", bank, volume, to), /off its table/);
  assert.throws(() => keyed(made("AO", row), "Row", bank, volume), /off its table/);
});

// the words an index carries of the executable's around its pitch table, by place
const AROUND = RUNS.around;

// [a note, a tone's centre and shift, the pitch keyed], and the same with the 128ths above the note
test("spu: a pitch read off the table is the word the index carries at its place, raised to its octave as a half of the table is, and refused where it carries none", () => {
  for (const [note, centre, shift, word] of RUNS.read_keyed)
    assert.equal(
      pitch("AO", note, tone(centre, shift), AROUND),
      word,
      `${note} of ${centre} and ${shift}`,
    );
  for (const [note, fine, centre, shift, word] of RUNS.read_changed)
    assert.equal(
      repitch(note, fine, tone(centre, shift), AROUND),
      word,
      `${note} and ${fine} of ${centre} and ${shift}`,
    );
  const unread = RUNS.unread;
  assert.throws(
    () => pitch("AO", unread.note, tone(unread.centre, unread.shift), unread.around),
    new RegExp(unread.refused),
  );
  const { tone: name, note, volume, sequenced, word } = RUNS.carried;
  const low = { ...ROW, note };
  const held = filed(low, [toned(name)]);
  const carried = { ...made("AO", low), around: AROUND };
  assert.equal(keyed(carried, "Row", held, volume)[0].pitch, word);
  assert.equal(
    keyed(carried, "Row", held, volume, 0)[0].pitch,
    word,
    "changed to the pitch of none",
  );
  const asking = { program: low.program, note, ...sequenced };
  assert.equal(keyedNote(carried, held, asking)[0].pitch, word);
  assert.throws(() => keyedNote(made("AO", low), held, asking), /off its table/);
});

// [what is altered of the voice, a main volume or none for the index's, its grid, the rate, the two gains]
test("spu: a browser plays a voice's grid at its pitch over the grid's own, each side by its gain and the main volume's", () => {
  const { volume, to, pitch: word, side, unchanged } = RUNS.played;
  const [held] = keyed(AO, "HintFly", E1, volume, to);
  assert.deepEqual([held.pitch, held.left, held.right], [word, side, side]);
  for (const [altered, over, finer, speed, left, right] of RUNS.sounded)
    assert.deepEqual(
      sounded({ ...held, ...altered }, over ?? AO.volume, finer),
      { rate: speed, left, right },
      `${JSON.stringify(altered)} at ${over} and ${finer}`,
    );
  assert.deepEqual(sounded(held, AO.volume), sounded(held, AO.volume, RUNS.grid));
  assert.equal(sounded(keyed(AO, "HintFly", E1, volume)[0], AO.volume).rate, unchanged);
  for (const altered of RUNS.unsounded)
    assert.throws(() => sounded({ ...held, ...altered }, AO.volume), /no fixed volume/);
});

// [the game, a sound, a bank, the volume handed, whether at half scale, the volume asked, the side keyed]
test("spu: a call asks its player for a volume by its game's law, and the player keys the model's sides of it", () => {
  for (const [game, effect, bank, volume, half, handed, side] of RUNS.calls) {
    const sounds = SOUNDS[game];
    const said = `${game} ${effect} ${bank} at ${volume}, half scale ${half}`;
    assert.equal(asked(sounds, effect, volume, half), handed, said);
    const [voice] = keyed(sounds, effect, BANKS[game][bank], handed);
    assert.deepEqual([voice.left, voice.right], [side, side], said);
  }
  assert.equal(asked(AE, "Bell", 30, true), 30);
});

// [the game, a sound, a bank, two sides, whether at half scale, the pitch, the voice's pitch and sides]
test("spu: a call at two sides asks two thirds of each for an object at half scale, and its player holds each from 10 in either game and keys the pan the two come to", () => {
  for (const [game, effect, bank, left, right, half, to, ...voice] of RUNS.sided) {
    const sounds = SOUNDS[game];
    const said = `${game} ${effect} ${bank} at ${left} and ${right}, half scale ${half}`;
    const handed = askedSides(left, right, half);
    const voices = keyedSides(sounds, effect, BANKS[game][bank], ...handed, to);
    assert.deepEqual(
      voices.map((v) => [v.pitch, v.left, v.right]),
      [voice],
      said,
    );
  }
  assert.notDeepEqual(
    keyedSides(AE, "LCDScreen", MINES, 1, 1).map((v) => v.left),
    keyed(AE, "LCDScreen", MINES, 1).map((v) => v.left),
  );
  assert.deepEqual(keyedSides(AO, "HintFly", E1, 50, 50, 7), keyed(AO, "HintFly", E1, 50, 7));
  for (const [left, right, half, ...held] of RUNS.asked_sides)
    assert.deepEqual(askedSides(left, right, half), held, `${left} and ${right}`);
  assert.deepEqual(keyedSides(AO, "Bell", E1, 90, 90), []);
  assert.deepEqual(keyedSides(AO, "HintFly", null, 90, 90), []);
});

// [a row's own volume, the volume handed, whether at half scale, the volume Oddysee asks, Exoddus's]
test("spu: a call of no volume asks for the row's own, and for an object at half scale Oddysee's lowers the row's alone where Exoddus's lowers a volume it is given too", () => {
  for (const [own, volume, half, ...handed] of RUNS.asked)
    ["AO", "AE"].forEach((game, at) =>
      assert.equal(
        asked(made(game, { ...ROW, volume: own }), "Row", volume, half),
        handed[at],
        `${game}: a row of ${own} at ${volume}, half scale ${half}`,
      ),
    );
});

// [a volume Exoddus's red tick is called at, the side keyed, the side keyed by Oddysee's law]
test("spu: an index is voiced by the law of the game it says it is, and one that names no game the port knows is refused", () => {
  const theirs = { ...AE, game: "AO" };
  for (const [volume, side, other] of RUNS.theirs) {
    const [own] = keyed(AE, "RedTick", MINES, volume);
    assert.deepEqual([own.left, own.right], [side, side], `${volume}`);
    const [told] = keyed(theirs, "RedTick", MINES, volume);
    assert.deepEqual([told.left, told.right], [other, other], `${volume} by Oddysee's law`);
  }
  for (const game of [undefined, ...RUNS.unbuilt]) {
    const none = { ...AE, game };
    assert.throws(() => keyed(none, "RedTick", MINES, 35), /no build of the library/, `${game}`);
    assert.throws(() => keyed(none, "Bell", MINES, 35), /no build of the library/, `${game}`);
    assert.throws(
      () => keyedSides(none, "Bell", MINES, 35, 35),
      /no build of the library/,
      `${game}`,
    );
    assert.throws(() => asked(none, "RedTick", 35, false), /no build of the library/, `${game}`);
    assert.throws(() => asked(none, "Bell", 35, false), /no build of the library/, `${game}`);
    assert.throws(() => pitch(game, 60, tone()), /no build of the library/, `${game}`);
    assert.throws(() => sides(game, 50, 64, tone()), /no build of the library/, `${game}`);
  }
});

// [the game, the row's own volume, a call's volume and pitch, then each voice's pitch and two sides]
test("spu: a row of tones the builds read apart is voiced by its index's game, Exoddus's taking the row's volume signed", () => {
  const { note, tones: names } = RUNS.signed;
  const row = (volume) => ({ ...ROW, note, volume });
  const bank = filed(row(0), names.map(toned));
  for (const [game, own, volume, to, ...words] of RUNS.built)
    assert.deepEqual(
      keyed(made(game, row(own)), "Row", bank, volume, to).flatMap((voice) => [
        voice.pitch,
        voice.left,
        voice.right,
      ]),
      words,
      `${game}: a row of ${own} at ${volume} to ${to}`,
    );
  const halved = RUNS.halved;
  const theirs = made(halved.game, row(halved.own));
  assert.deepEqual(
    keyed(theirs, "Row", bank, asked(theirs, "Row", halved.volume, true)).map(
      (voice) => voice.left,
    ),
    halved.lefts,
  );
});

// [a pitch or none, the pitch and the two sides keyed, the rate and the two gains a browser plays]
test("spu: a voice keyed at a pitch of none is answered like any other, at a rate of none, and a changed pitch moves it", () => {
  const { game, note, tone: name, volume, main: over } = RUNS.none;
  const sounds = made(game, { ...ROW, note });
  const bank = filed(sounds.sounds.Row, [toned(name)]);
  for (const [to, word, left, right, ...played] of RUNS.still) {
    const [voice] = keyed(sounds, "Row", bank, volume, to);
    assert.deepEqual([voice.pitch, voice.left, voice.right], [word, left, right], `${to}`);
    assert.deepEqual(Object.values(sounded(voice, over)), played, `${to}`);
  }
});
