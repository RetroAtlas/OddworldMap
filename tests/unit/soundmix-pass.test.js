import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SOUND_GRID } from "../../public/js/config.js";
import {
  asking,
  bodyBuffer,
  bodyFiles,
  bodyLoop,
  endless,
  hear,
  listener,
  moving,
  newMemo,
  onGrid,
  quietPass,
  rise,
  soundPass,
  stated,
  sustained,
  voices,
} from "../../public/js/chrome/soundmix.js";
import { SOUNDS as STATED } from "../../public/js/engine/brains.js";
import { audible } from "../../public/js/engine/hearing.js";
import { resetScene } from "../../public/js/engine/motion.js";
import { envelope, grid } from "../../public/js/engine/spu.js";
import { tones } from "../../public/js/engine/voice.js";
import { drawX, drawY } from "../../public/js/model/geometry.js";
import { bankOf } from "../../public/js/model/soundcards.js";
import {
  BUFFER,
  DESKTOP,
  HUM,
  LONG,
  MADE,
  PACKED,
  PAD,
  RUNS,
  SOUNDS,
  asker,
  camAt,
  filed,
  mixer,
  passAt,
  placed,
  pub,
  sceneOf,
  sprites,
  viewOf,
} from "./passes.js";

const EXODDUS = pub("sounds_ae.json");
// each index's banks' files, by the bank
const filesOf = (index) =>
  Object.fromEntries(Object.entries(index.banks).map(([bank, file]) => [bank, pub(file)]));
const BANKS = { AO: filesOf(SOUNDS), AE: filesOf(EXODDUS) };
const INDEXES = { AO: SOUNDS, AE: EXODDUS };
const told = (heard) => heard.map((asked) => [asked.tick, asked.volume, asked.pitch]);

// the bodies the green tick and the red tick play in the Stock Yards' bank
const { GREEN, RED } = RUNS.bodies;
// what a pass a tick hears of a placed swarm through a tick, the view's middle on the swarm's point
const heardOf = ({ path, record, cam }, through) => {
  const view = viewOf(camAt(drawX(record.x, PACKED), drawY(record.y, PACKED), 1, DESKTOP), DESKTOP);
  const memo = newMemo(),
    got = [];
  for (let tick = 1; tick <= through; tick++)
    got.push(
      ...hear(
        new Map([[record, { set: sprites, tick, patrolAt: tick, cam }]]),
        listener(view, path, PACKED),
        memo,
      ).heard,
    );
  return got;
};
// a tone the models' file makes of the hum's, by its name, or the hum's own
const toneOf = (name) => ({ ...HUM, ...RUNS.tones[name] });
// a record's voices as the models' file tells each: [body, pitch, rate, gains, send, priority, words]
const voiced = (record, rows) =>
  rows.map(([file, pitch, rate, left, right, reverb, priority, adsr1, adsr2]) => ({
    record,
    file,
    pitch,
    rate,
    left,
    right,
    reverb,
    priority,
    adsr1,
    adsr2,
  }));
// a swarm a path places: [its level, path and place, its level's bank, ticks, askings, voices]
const [STOCK, ESCAPE] = RUNS.swarms;
// what a browser plays of each asking of Stock Yards' first swarm: [rate, gain]
const SOUNDING = STOCK[6].map(([, , rate, gain]) => [rate, gain]);
// askings of a sound at a volume, each voiced in a bank: [game, sound, bank, volume, voices]
function asked(rows, scale = {}) {
  const record = {};
  for (const [game, effect, bank, volume, started] of rows)
    assert.deepEqual(
      voices(
        [{ record, effect, tick: 1, pitch: null, volume, ...scale }],
        INDEXES[game],
        BANKS[game][bank],
      ),
      voiced(record, started),
      `${game} ${effect} ${bank}`,
    );
}

test("soundmix: a swarm's askings come to voices in the bank its level loads, from what a paint leaves", () => {
  resetScene();
  const [short, id, at, bank, through, askings, started] = STOCK;
  const stock = placed(short, id, at);
  assert.deepEqual([stock.cam.name, bankOf(SOUNDS, stock.lvl, stock.path)], ["E1P01C01", bank]);
  const heard = heardOf(stock, through);
  assert.deepEqual(told(heard), askings);
  assert.deepEqual(voices(heard, SOUNDS, BANKS.AO[bank]), voiced(stock.record, started));
});

test("soundmix: a voice plays its bank's own body and carries its tone's envelope words", () => {
  asked(RUNS.own);
  const { tones: names, volume, voices: started } = RUNS.marked;
  const record = {};
  const heard = [{ record, effect: "HintFly", tick: 1, pitch: null, volume }];
  const bank = filed(SOUNDS.sounds.HintFly, names.map(toneOf));
  assert.deepEqual(voices(heard, SOUNDS, bank), voiced(record, started));
});

// [the volume and the pitch asked, the voices it comes to]
test("soundmix: an asking is voiced by its own effect's row, at its volume and its pitch, none left as none", () => {
  const { tone: name, own } = RUNS.bell;
  const bell = { ...SOUNDS.sounds.HintFly, volume: own };
  const sounds = { ...SOUNDS, sounds: { ...SOUNDS.sounds, Bell: bell } };
  const bank = filed(bell, [toneOf(name)]);
  const record = {};
  for (const [volume, pitch, started] of RUNS.belled)
    assert.deepEqual(
      voices([{ record, effect: "Bell", tick: 1, pitch, volume }], sounds, bank),
      voiced(record, started),
      `${volume} to ${pitch}`,
    );
});

test("soundmix: a voice's sides are its tone's own, each by its gain and the index's main volume", () => {
  const { tone: name, main, volume, pitch, voice } = RUNS.panned;
  const sounds = { ...SOUNDS, volume: main };
  const bank = filed(SOUNDS.sounds.HintFly, [toneOf(name)]);
  const record = {};
  assert.deepEqual(
    voices([{ record, effect: "HintFly", tick: 1, pitch, volume }], sounds, bank),
    voiced(record, [voice]),
  );
});

test("soundmix: an asking is voiced by the law of the game its index says it is", () => {
  asked(RUNS.laws);
});

test("soundmix: what ticks is voiced by its own row in its path's bank, a tick at its call's volume and a screen's effect and a detector's at their rows' own", () => {
  asked(RUNS.ticked);
});

test("soundmix: an asking made for an object at half scale is voiced at what its game's call asks its player for then", () => {
  asked(RUNS.halved, { half: true });
  assert.notDeepEqual(RUNS.halved, RUNS.ticked.slice(0, RUNS.halved.length));
});

test("soundmix: a class's call asked at one volume for an object at half scale is voiced at the volume it states, which its routine has lowered already", () => {
  const asking = { record: {}, effect: "glukspeak/5", tick: 1, pitch: null, volume: 85 };
  const stated = voices([asking], EXODDUS, BANKS.AE.BREWERY);
  assert.equal(stated.length, 1);
  assert.deepEqual(voices([{ ...asking, half: true }], EXODDUS, BANKS.AE.BREWERY), stated);
});

test("soundmix: an asking at two sides is voiced by the player at two sides, in its path's bank, at the sides and the pitch it states where it is made for an object at half scale too, and the runs' askings at two sides are the brains' statements at two sides, or of a call by the camera from each side of it", () => {
  const record = {};
  for (const [game, effect, bank, sides, half, pitch, started] of RUNS.sided) {
    const asking = { record, effect, tick: 1, pitch, sides, ...(half && { half }) };
    assert.deepEqual(
      voices([asking], INDEXES[game], BANKS[game][bank]),
      voiced(record, started),
      `${game} ${effect} ${bank}`,
    );
  }
  // a roll by its low end
  const low = (held) => [held].flat()[0];
  const said = ({ game, effect, left, right, half = false, pitch }) =>
    JSON.stringify([game, effect, [low(left), low(right)], half, low(pitch) || null]);
  const all = Object.values(STATED).flatMap((held) => Object.values(held));
  // a call by the camera from a side is asked at two thirds of a volume there and two ninths across
  const camera = all.filter((s) => s.direction);
  const sideways = (game, effect) => camera.find((s) => s.game === game && s.effect === effect);
  const thirds = Array.from({ length: 128 }, (_, v) =>
    JSON.stringify([Math.trunc((2 * v) / 3), Math.trunc((2 * v) / 9)]),
  );
  for (const s of camera) {
    const made = RUNS.sided.filter(([game, effect]) => sideways(game, effect) === s);
    const nearer = made.map(([, , , [left, right]]) => (left > right ? "left" : "right"));
    assert.deepEqual([...new Set(nearer)].sort(), ["left", "right"], `${s.game} ${s.effect}`);
    for (const [, , bank, sides, half, pitch] of made) {
      const way = JSON.stringify([...sides].sort((a, b) => b - a));
      assert.ok(thirds.includes(way) && !half && pitch === low(s.pitch), `${s.effect} ${bank}`);
    }
  }
  // a statement of an effect rolled or picked among rows says each of them
  const stated = all
    .filter((s) => s.left !== undefined && s.repeat === undefined)
    .flatMap((s) =>
      (s.effect.roll ?? s.effect.of ?? [s.effect]).map((effect) => said({ ...s, effect })),
    );
  const rows = RUNS.sided
    .filter(([game, effect]) => !sideways(game, effect))
    .map(([game, effect, , [left, right], half, pitch]) =>
      said({ game, effect, left, right, half, pitch }),
    );
  assert.deepEqual([...new Set(rows)].sort(), [...new Set(stated)].sort());
});

test("soundmix: the runs name as asked in front alone each sound a brain or a cycle states at two sides, or by the camera from a side, with no statement of it for an object at half scale, and as unasked each sound that can be heard which a game's index carries and none of its game's statements states", () => {
  const all = Object.values(STATED).flatMap((held) => Object.values(held));
  const rowsOf = (s) => s.effect.roll ?? s.effect.of ?? [s.effect];
  const named = (s) => rowsOf(s).map((effect) => `${s.game} ${effect}`);
  const sided = all.filter((s) => (s.left !== undefined || s.direction) && s.repeat === undefined);
  const behind = new Set(sided.filter((s) => s.half).flatMap(named));
  assert.deepEqual(
    RUNS.alone.map((row) => row.join(" ")),
    [...new Set(sided.flatMap(named))].filter((key) => !behind.has(key)).sort(),
  );
  const said = new Set(all.flatMap(named));
  assert.deepEqual(
    RUNS.unasked.map((row) => row.join(" ")),
    Object.entries(INDEXES)
      .flatMap(([game, index]) =>
        HEARD.filter((effect) => effect !== "HintFly" && !effect.startsWith("seq/"))
          .filter((effect) => effect in index.sounds && !said.has(`${game} ${effect}`))
          .map((effect) => `${game} ${effect}`),
      )
      .sort(),
  );
});

test("soundmix: a swarm whose level's bank keys nothing of the row asks all the same, and is silence", () => {
  resetScene();
  const [short, id, at, bank, through, askings, started] = ESCAPE;
  const escape = placed(short, id, at);
  assert.deepEqual([escape.cam.name, bankOf(SOUNDS, escape.lvl, escape.path)], ["D7P11C01", bank]);
  const heard = heardOf(escape, through);
  assert.deepEqual(told(heard), askings);
  assert.deepEqual(voices(heard, SOUNDS, BANKS.AO[bank] ?? null), voiced(escape.record, started));
  assert.deepEqual(started, []);
});

test("soundmix: a sound the index does not carry, a bank of no file and one whose file keys nothing are silence", () => {
  const heard = [{ record: {}, effect: "HintFly", tick: 1, pitch: 5, volume: 24 }];
  assert.equal(voices(heard, SOUNDS, BANKS.AO.E1SNDFX).length, 1);
  assert.deepEqual(voices(heard, SOUNDS, { tones: [], keys: {} }), []);
  assert.deepEqual(voices(heard, SOUNDS, null), []);
  for (const effect of ["Bell", "constructor"])
    assert.deepEqual(voices([{ ...heard[0], effect }], SOUNDS, BANKS.AO.E1SNDFX), [], effect);
});

// the effects whose calls have a test of who hears them
const HEARD = RUNS.heard;

// [the game, a bank, the sounds asked of it, none for those heard, the bodies it plays of them]
test("soundmix: a bank's files are the bodies the tones of the effects given that can be heard and that the index carries there play, each once", () => {
  const carried = [SOUNDS, EXODDUS].flatMap((index) => Object.keys(index.sounds));
  assert.deepEqual([...new Set(carried)].filter(audible).sort(), HEARD);
  for (const [game, bank, effects, files] of RUNS.files) {
    const there = (effects ?? HEARD).filter((effect) =>
      INDEXES[game].sounds[effect]?.in.includes(bank),
    );
    assert.deepEqual(
      bodyFiles(INDEXES[game], BANKS[game][bank], there),
      files,
      `${game} ${bank} of ${effects}`,
    );
  }
  assert.deepEqual(bodyFiles(SOUNDS, null, HEARD), []);
  const index = {
    sounds: {
      Bell: { program: 1, note: 1 },
      HintFly: { program: 1, note: 2 },
      constructor: { program: 1, note: 3 },
    },
  };
  const bank = {
    tones: ["x", "a", "b", "y"].map((file) => ({ file })),
    keys: { "1/1": [0, 1], "1/2": [1, 2, 1], "1/3": [3] },
  };
  assert.deepEqual(bodyFiles(index, bank, ["Bell", "HintFly", "constructor"]), ["a", "b"]);
  assert.deepEqual(bodyFiles(index, { tones: [], keys: {} }, ["HintFly"]), []);
});

test("soundmix: the map plays no tone whose attack never ends or rises ahead of a level that moves once it has ended, nor one whose body goes round under a release that brings the top to none within no minute, a bank's file as it plays it keying no row that keys one, which leaves every sound a brain or a cycle states and the security orb's hum wherever it is keyed, and of the two games' rows a hand stone's, a bell's hammer and a flint alone", () => {
  for (const [why, adsr1, adsr2, moves] of RUNS.moving)
    assert.equal(moving({ adsr1, adsr2 }), moves, why);
  for (const [why, adsr2, never] of RUNS.unending)
    assert.deepEqual(
      [true, false, undefined].map((repeat) => endless({ repeat, adsr2 })),
      [never, false, false],
      why,
    );
  const [flat, fading, round] = [HUM, { ...HUM, adsr1: 0x81af }, { ...HUM, repeat: true }];
  const rising = { ...HUM, adsr1: 0x84ff };
  const stuck = { ...round, adsr2: 0xdfff };
  const bank = {
    tones: [flat, fading, round, rising, stuck],
    keys: { "1/1": [0], "1/2": [0, 1], "1/3": [2], "1/4": [0, 0], "1/5": [3, 0], "1/6": [0, 4] },
  };
  assert.deepEqual(onGrid(bank), {
    tones: bank.tones,
    keys: { "1/1": [0], "1/3": [2], "1/4": [0, 0], "1/5": [3, 0] },
  });
  for (const [index, banks] of [
    [SOUNDS, BANKS.AO],
    [EXODDUS, BANKS.AE],
  ])
    for (const [effect, { program, note, file, in: keyed }] of Object.entries(index.sounds))
      for (const bank of keyed.filter(() => audible(effect) && !file))
        assert.ok(onGrid(banks[bank]).keys[`${program}/${note}`], `${effect} ${bank}`);
  const orb = `${SOUNDS.sounds.SecurityOrb.program}/${SOUNDS.sounds.SecurityOrb.note}`;
  const hums = SOUNDS.sounds.SecurityOrb.in.filter((bank) => onGrid(BANKS.AO[bank]).keys[orb]);
  assert.deepEqual([hums, hums.length], [SOUNDS.sounds.SecurityOrb.in, 8]);
  // the rows the map keys nothing of, by the banks that hold each
  const unkeyed = {};
  for (const [game, banks] of Object.entries(BANKS))
    for (const [name, held] of Object.entries(banks))
      for (const key of Object.keys(held.keys))
        if (!onGrid(held).keys[key]) (unkeyed[`${game} ${key}`] ??= []).push(name);
  assert.deepEqual(
    Object.fromEntries(Object.entries(unkeyed).map(([key, names]) => [key, names.length])),
    { "AO 6/48": 6, "AO 6/60": 4, "AO 34/62": 3, "AE 6/48": 7 },
  );
  assert.deepEqual(
    ["HandstoneTransition", "SwitchBellHammer", "PostFlint"].map(
      (effect) => `${SOUNDS.sounds[effect].program}/${SOUNDS.sounds[effect].note}`,
    ),
    ["6/48", "6/60", "34/62"],
  );
  const faded = onGrid(filed(SOUNDS.sounds.HintFly, [fading]));
  assert.deepEqual(
    bodyFiles({ sounds: { HintFly: SOUNDS.sounds.HintFly } }, faded, ["HintFly"]),
    [],
  );
  assert.deepEqual(asking(SOUNDS, "AO", "E1SNDFX", new Set(["HintFly"]), faded).files, []);
  const record = asker({ 1: 1 });
  assert.equal(passAt(mixer(), newMemo(), 1, "FADING", [record]).started, 1);
  assert.equal(passAt(mixer(), newMemo(), 1, onGrid(MADE.FADING), [record]).started, 0);
});

test("soundmix: a tone whose attack rises is played under a gain that follows the model's envelope from its key-on to the frame its attack ends, drawn in 256 steps at the most, the line between two points within 0.0015 of the envelope's own level over the top for every such tone of the shipped banks, and one whose attack is at its fastest or never ends under none", () => {
  // how far the line a browser draws between a curve's points lies from the envelope's own level
  const off = (adsr1) => {
    const { curve, seconds } = rise(adsr1);
    const top = Math.round(seconds * 44100);
    const step = top / (curve.length - 1);
    const drawn = envelope(adsr1, 0xdfe0, top);
    let most = 0;
    for (let frame = 0; frame < top; frame++) {
      const [at, part] = [Math.floor(frame / step), (frame % step) / step];
      const line = curve[at] + (curve[at + 1] - curve[at]) * part;
      most = Math.max(most, Math.abs(line - drawn[frame] / 0x7fff));
    }
    return most;
  };
  for (const [why, adsr1, top, step, levels] of RUNS.rising) {
    const { curve, seconds } = rise(adsr1);
    assert.deepEqual(
      Array.from(curve, (v) => Math.round(v * 0x7fff)),
      levels,
      why,
    );
    assert.equal(seconds, ((levels.length - 1) * step) / 44100, why);
    assert.ok(levels.length <= 257 && top <= (levels.length - 1) * step, why);
    assert.ok(off(adsr1) < 0.0015, `${why}: ${off(adsr1)}`);
  }
  const shipped = new Set(
    Object.values(BANKS)
      .flatMap((banks) => Object.values(banks))
      .flatMap((bank) => bank.tones)
      .filter((tone) => !moving(tone) && !endless(tone) && rise(tone.adsr1))
      .map((tone) => tone.adsr1),
  );
  assert.equal(shipped.size, 13);
  for (const adsr1 of shipped) assert.ok(off(adsr1) < 0.0015, `${adsr1}: ${off(adsr1)}`);
  assert.deepEqual([rise(0x80ff), rise(0x00ff), rise(0xffff)], [null, null, null]);
  // the Bat's second call rises in four of its five banks, and its first in none
  const risen = (effect) =>
    SOUNDS.sounds[effect].in.map((bank) => {
      const [tone] = tones(SOUNDS.sounds[effect], onGrid(BANKS.AO[bank]));
      return `${bank} ${Math.round((rise(tone.adsr1)?.seconds ?? 0) * 1000)}`;
    });
  assert.deepEqual(risen("Bat1"), [
    "D1SNDFX 0",
    "D2SNDFX 0",
    "E1SNDFX 0",
    "E2SNDFX 0",
    "F2SNDFX 0",
  ]);
  assert.deepEqual(risen("Bat2"), [
    "D1SNDFX 0",
    "D2SNDFX 130",
    "E1SNDFX 325",
    "E2SNDFX 325",
    "F2SNDFX 130",
  ]);
  // a pass hands its bus the rise of a voice's tone, the fall of its sustain over the frames its
  // body lasts at its rate, and none with a tone at rest from an attack at its fastest
  const record = asker({ 1: 1 });
  for (const [bank, handed] of [
    ["RISING", () => rise(0x34ff)],
    ["LOW", () => null],
    ["FALLING", ({ buffer, rate }) => sustained(HUM.adsr1, 0xdfa0, buffer.length / rate)],
  ]) {
    const mix = mixer();
    assert.equal(passAt(mix, newMemo(), 1, onGrid(MADE[bank]), [record]).started, 1, bank);
    const [, , voice] = mix.asked.find(([, what]) => what === "play");
    assert.deepEqual(voice.rise, handed(voice), bank);
    assert.equal(voice.rise === null, bank === "LOW");
  }
});

test("soundmix: what records of a game's types ask for is what the brains and cycles state for them, each once, an effect stated as a roll among rows being each of its rows", () => {
  assert.deepEqual(stated("AO", new Set(["HintFly"])), ["HintFly"]);
  assert.deepEqual(stated("AO", new Set(["UXB", "Mine"])), ["GreenTick", "RedTick"]);
  assert.deepEqual(stated("AE", new Set(["UXB", "LCD", "MotionDetector", "HintFly"])), [
    "LCDScreen",
    "GreenTick",
    "RedTick",
    "MenuNavigation",
  ]);
  assert.deepEqual(stated("AO", new Set(["Slig"])), [
    "sligmove/4",
    "sligmove/5",
    "ZPop",
    "sligmove/2",
    "sligmove/1",
  ]);
  assert.deepEqual(stated("AE", new Set(["Fleech"])), [
    "fleech/3",
    "fleech/4",
    "ZPop",
    "fleech/14",
    "fleech/15",
    "fleech/16",
    "fleech/0",
    "fleech/9",
    "fleech/11",
  ]);
  assert.deepEqual(stated("AO", new Set(["LCD", "Lever", "Door"])), []);
});

test("soundmix: a path asks for its bank's file only where a sound its records state keys there, and once it is in for the bodies it plays of those sounds", () => {
  const zone = new Set(["HintFly", "UXB", "Door"]);
  const none = { sequences: [], files: [] };
  assert.deepEqual(asking(SOUNDS, "AO", "E1SNDFX", zone), { file: SOUNDS.banks.E1SNDFX, ...none });
  assert.deepEqual(asking(SOUNDS, "AO", "E1SNDFX", zone, BANKS.AO.E1SNDFX).files, [
    LONG,
    GREEN,
    RED,
  ]);
  for (const [bank, types] of [
    ["E1SNDFX", new Set(["Door"])],
    ["E1SNDFX", new Set()],
    ["RFSNDFX", new Set(["HintFly"])],
    ["RFENDER", new Set(["HintFly"])],
  ])
    assert.deepEqual(asking(SOUNDS, "AO", bank, types, BANKS.AO[bank]), { file: null, ...none });
  // a path an edit gives a UXB asks for its bank's file and the ticks' bodies
  const edited = new Set(["Door", "UXB"]);
  assert.deepEqual(asking(SOUNDS, "AO", "E1SNDFX", edited, BANKS.AO.E1SNDFX), {
    file: SOUNDS.banks.E1SNDFX,
    sequences: [],
    files: [GREEN, RED],
  });
  // and one it gives a hint fly in a level that places none and builds them on another path, the
  // hum's body as that bank holds it
  assert.deepEqual(asking(SOUNDS, "AO", "D2SNDFX", new Set(["HintFly"]), BANKS.AO.D2SNDFX), {
    file: SOUNDS.banks.D2SNDFX,
    sequences: [],
    files: ["sounds/ao/70dce2fd71b6.vb"],
  });
});

// a voice asked of the mixer, by the place of the pool it is keyed in
const played = (place, rate, gain, when = 0) => [
  "effects",
  "play",
  { buffer: BUFFER, rate, left: gain, right: gain, wet: true, key: place, when, rise: null },
];

test("soundmix: a pass sets the effects' level by the zoom and starts each voice it hears with its body's buffer, in a place of its own", () => {
  resetScene();
  const stock = placed("E1", 1, 44);
  const mix = mixer(),
    memo = newMemo();
  const said = [];
  for (let tick = 1; tick <= 5; tick++) said.push(soundPass(mix, memo, sceneOf(stock, tick)));
  assert.deepEqual(mix.asked, [
    ["effects", "level", 1, undefined],
    played(0, ...SOUNDING[0]),
    ...[2, 3, 4, 5].map(() => ["effects", "level", 1, undefined]),
    played(1, ...SOUNDING[1]),
  ]);
  assert.deepEqual(
    said,
    [1, 0, 0, 0, 1].map((n) => ({
      listener: stock.cam,
      gain: 1,
      heard: n,
      started: n,
    })),
  );
});

test("soundmix: a pass at a time of the mixer's clock cuts, sets the level and starts its voices at that time", () => {
  resetScene();
  const stock = placed("E1", 1, 44);
  const mix = mixer(),
    memo = newMemo();
  soundPass(mix, memo, sceneOf(stock, 1), 0.5);
  resetScene();
  soundPass(mix, memo, sceneOf(stock, 1, 0.5), 1.5);
  assert.deepEqual(mix.asked, [
    ["effects", "level", 1, 0.5],
    played(0, ...SOUNDING[0], 0.5),
    ["effects", "cut", 0, 1.5],
    ["effects", "level", 0.5, 1.5],
    played(1, ...SOUNDING[0], 1.5),
  ]);
});

test("soundmix: a pass under the sprites' zoom elects no listener, sets the level to nothing and starts no voice", () => {
  resetScene();
  const stock = placed("E1", 1, 44);
  const mix = mixer();
  const said = soundPass(mix, newMemo(), sceneOf(stock, 1, 0.1199));
  assert.deepEqual(mix.asked, [["effects", "level", 0, undefined]]);
  assert.deepEqual(said, { listener: null, gain: 0, heard: 0, started: 0 });
});

test("soundmix: a voice whose body's buffer is not in is not started, and is not heard again once it is", () => {
  resetScene();
  const stock = placed("E1", 1, 44);
  for (const held of [new Map(), new Map([[LONG, null]]), new Map([[LONG, false]])]) {
    const mix = mixer(),
      memo = newMemo();
    const said = soundPass(mix, memo, sceneOf(stock, 1, 1, held));
    assert.deepEqual(said, { listener: stock.cam, gain: 1, heard: 1, started: 0 });
    soundPass(mix, memo, sceneOf(stock, 1));
    assert.deepEqual(
      mix.asked,
      [1, 2].map(() => ["effects", "level", 1, undefined]),
    );
  }
});

test("soundmix: a quiet pass cuts every voice and passes over what the paint stepped, with a mixer or none", () => {
  resetScene();
  const stock = placed("E1", 1, 44);
  for (const mix of [mixer(), null]) {
    const memo = newMemo();
    quietPass(mix, memo, sceneOf(stock, 1).stepped);
    if (mix) assert.deepEqual(mix.asked, [["effects", "cut"]]);
    const after = mixer();
    for (let tick = 1; tick <= 5; tick++) soundPass(after, memo, sceneOf(stock, tick));
    assert.deepEqual(
      after.asked.filter(([, what]) => what !== "level"),
      [played(0, ...SOUNDING[1])],
    );
  }
});

test("soundmix: a quiet pass over no record lets go of the last pass's, which the next pass has not to cut", () => {
  resetScene();
  const stock = placed("E1", 1, 44);
  const mix = mixer(),
    memo = newMemo();
  soundPass(mix, memo, sceneOf(stock, 1));
  quietPass(mix, memo, new Map());
  soundPass(mix, memo, sceneOf(stock, 2));
  assert.deepEqual(mix.asked.slice(2), [
    ["effects", "cut"],
    ["effects", "level", 1, undefined],
  ]);
});

test("soundmix: a pass at no time cuts and sets the level from now", () => {
  resetScene();
  const stock = placed("E1", 1, 44);
  const mix = mixer(),
    memo = newMemo();
  soundPass(mix, memo, sceneOf(stock, 1));
  resetScene();
  soundPass(mix, memo, sceneOf(stock, 1));
  assert.deepEqual(mix.asked.slice(2, 4), [
    ["effects", "cut", 0, undefined],
    ["effects", "level", 1, undefined],
  ]);
});

test("soundmix: a body's bytes become a buffer of its grid, one channel at the SPU's own rate, with the two frames of it a body that goes round comes again between, the later two short of its last", () => {
  const was = globalThis.AudioBuffer;
  globalThis.AudioBuffer = class {
    constructor(shape) {
      this.shape = shape;
    }
    copyToChannel(...copied) {
      this.copied = copied;
    }
  };
  try {
    const { file, frames, rate } = RUNS.buffer;
    const bytes = new Uint8Array(readFileSync(new URL(`../../public/${file}`, import.meta.url)));
    const made = bodyBuffer(bytes);
    assert.deepEqual(made.shape, { length: frames + PAD, sampleRate: rate });
    assert.deepEqual(made.copied, [grid(bytes, SOUND_GRID), 0]);
    assert.equal(bodyLoop(bytes), null);
    const { round } = RUNS;
    const lapped = new Uint8Array(
      readFileSync(new URL(`../../public/${round.file}`, import.meta.url)),
    );
    assert.deepEqual(bodyBuffer(lapped).shape, { length: round.frames, sampleRate: rate });
    assert.deepEqual(bodyLoop(lapped), round.loop);
    assert.equal(round.loop[1] + PAD, round.frames);
  } finally {
    if (was === undefined) delete globalThis.AudioBuffer;
    else globalThis.AudioBuffer = was;
  }
});
