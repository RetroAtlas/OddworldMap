import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SOUND_GRID } from "../../public/js/config.js";
import {
  asking,
  bodyBuffer,
  bodyFiles,
  hear,
  listener,
  looping,
  moving,
  newMemo,
  onGrid,
  quietPass,
  rise,
  soundPass,
  stated,
  voices,
} from "../../public/js/chrome/soundmix.js";
import { SOUNDS as STATED } from "../../public/js/engine/brains.js";
import { audible } from "../../public/js/engine/hearing.js";
import { resetScene } from "../../public/js/engine/motion.js";
import { BRAINS, play } from "../../public/js/engine/patrolkit.js";
import { envelope, grid } from "../../public/js/engine/spu.js";
import { tones } from "../../public/js/engine/voice.js";
import { armFieldData } from "../../public/js/model/fields.js";
import { drawX, drawY } from "../../public/js/model/geometry.js";
import { centerCam, worldCam } from "../../public/js/model/model.js";
import { bankOf } from "../../public/js/model/soundcards.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { creature } from "./creatures.js";
import { pitches } from "./fixtures.js";

const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
const data = { AO: pub("map_data_ao.json") };
const sprites = pub("sprites_ao.json");
const SOUNDS = pub("sounds_ao.json");
const EXODDUS = pub("sounds_ae.json");
// each index's banks' files, by the bank
const filesOf = (index) =>
  Object.fromEntries(Object.entries(index.banks).map(([bank, file]) => [bank, pub(file)]));
const BANKS = { AO: filesOf(SOUNDS), AE: filesOf(EXODDUS) };
const INDEXES = { AO: SOUNDS, AE: EXODDUS };
// the models' runs the pass is held to, a file tools/pass_trace.py writes
const RUNS = JSON.parse(
  readFileSync(new URL("../fixtures/pass-runs.json", import.meta.url), "utf8"),
);
// the file of a bank keying a row the tones given
const filed = (row, held) => ({
  tones: held,
  keys: { [`${row.program}/${row.note}`]: held.map((_, n) => n) },
});
armFieldData("AO", pub("field_types_ao.json"), pub("enum_labels_ao.json"));
const place = (g, short, id) => {
  const lvl = data[g].levels.find((l) => l.short === short);
  return { lvl, path: lvl.paths.find((p) => p.id === id) };
};
const [PACKED] = pitches(data.AO.geometry);
const DESKTOP = [1030, 720];

// the camera of a canvas whose middle stands on a draw point, and the view a paint has of it
const camAt = (x, y, z, [cw, ch]) => centerCam({ x, y, z }, cw, ch);
const viewOf = (cam, [cw, ch]) => ({ x: cam.x, y: cam.y, w: cw / cam.z, h: ch / cam.z });
const told = (heard) => heard.map((asked) => [asked.tick, asked.volume, asked.pitch]);

// the bodies the hum, the green tick and the red tick play in the Stock Yards' bank
const { LONG, GREEN, RED } = RUNS.bodies;
// the swarm a path places, by its place in the path's list, as the rules make its record
const placed = (short, id, index) => {
  const { lvl, path } = place("AO", short, id);
  const [record] = spriteDraws(data.AO, lvl, path, path.tlvs[index], sprites);
  const cam = worldCam(Math.trunc(record.x), Math.trunc(record.y), path, data.AO.geometry);
  return { lvl, path, record, cam };
};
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
const [HUM] = tones(SOUNDS.sounds.HintFly, BANKS.AO.E1SNDFX);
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

test("soundmix: an asking at two sides is voiced by the player at two sides, in its path's bank, at the sides and the pitch it states where it is made for an object at half scale too, and the runs' askings at two sides are the brains' statements at two sides", () => {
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
  // a statement of an effect rolled among rows says each of them
  const stated = Object.values(STATED)
    .flatMap((held) => Object.values(held))
    .filter((s) => s.left !== undefined)
    .flatMap((s) => (s.effect.roll ?? [s.effect]).map((effect) => said({ ...s, effect })));
  const rows = RUNS.sided.map(([game, effect, , [left, right], half, pitch]) =>
    said({ game, effect, left, right, half, pitch }),
  );
  assert.deepEqual([...new Set(rows)].sort(), [...new Set(stated)].sort());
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

test("soundmix: the map plays no tone whose envelope moves once its attack has ended and before a key-off, or whose body goes round, a bank's file as it plays it keying no row that keys one, which leaves every sound a brain or a cycle states and none of the security orb's hum", () => {
  for (const [why, adsr1, adsr2, moves] of RUNS.moving)
    assert.equal(moving({ adsr1, adsr2 }), moves, why);
  assert.deepEqual(
    [looping({ repeat: true }), looping({ repeat: false }), looping({})],
    [true, false, false],
  );
  const [flat, fading, round] = [HUM, { ...HUM, adsr2: 0xdfa0 }, { ...HUM, repeat: true }];
  const rising = { ...HUM, adsr1: 0x84ff };
  const bank = {
    tones: [flat, fading, round, rising],
    keys: { "1/1": [0], "1/2": [0, 1], "1/3": [2], "1/4": [0, 0], "1/5": [3, 0] },
  };
  assert.deepEqual(onGrid(bank), {
    tones: bank.tones,
    keys: { "1/1": [0], "1/4": [0, 0], "1/5": [3, 0] },
  });
  for (const [index, banks] of [
    [SOUNDS, BANKS.AO],
    [EXODDUS, BANKS.AE],
  ])
    for (const [effect, { program, note, in: keyed }] of Object.entries(index.sounds))
      for (const bank of keyed.filter(() => audible(effect)))
        assert.ok(onGrid(banks[bank]).keys[`${program}/${note}`], `${effect} ${bank}`);
  const orb = `${SOUNDS.sounds.SecurityOrb.program}/${SOUNDS.sounds.SecurityOrb.note}`;
  assert.deepEqual(
    SOUNDS.sounds.SecurityOrb.in.filter((bank) => onGrid(BANKS.AO[bank]).keys[orb]),
    [],
  );
  const faded = onGrid(filed(SOUNDS.sounds.HintFly, [fading]));
  assert.deepEqual(
    bodyFiles({ sounds: { HintFly: SOUNDS.sounds.HintFly } }, faded, ["HintFly"]),
    [],
  );
  assert.deepEqual(asking(SOUNDS, "AO", "E1SNDFX", new Set(["HintFly"]), faded).files, []);
  const record = asker({ 1: 1 });
  assert.equal(passAt(mixer(), newMemo(), 1, "FADING", [record]).started, 1);
  assert.equal(passAt(mixer(), newMemo(), 1, onGrid(POOL.FADING), [record]).started, 0);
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
      .filter((tone) => !moving(tone) && !looping(tone) && rise(tone.adsr1))
      .map((tone) => tone.adsr1),
  );
  assert.equal(shipped.size, 12);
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
  // a pass hands its bus the rise of a voice's tone, and none with a tone of an attack at its fastest
  const record = asker({ 1: 1 });
  for (const [bank, handed] of [
    ["RISING", rise(0x34ff)],
    ["LOW", null],
  ]) {
    const mix = mixer();
    assert.equal(passAt(mix, newMemo(), 1, onGrid(POOL[bank]), [record]).started, 1, bank);
    const [, , voice] = mix.asked.find(([, what]) => what === "play");
    assert.equal(voice.rise, handed, bank);
    assert.equal(handed === null, bank === "LOW");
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
  ]);
  assert.deepEqual(stated("AO", new Set(["LCD", "Lever", "Door"])), []);
});

test("soundmix: a path asks for its bank's file only where a sound its records state keys there, and once it is in for the bodies it plays of those sounds", () => {
  const zone = new Set(["HintFly", "UXB", "Door"]);
  assert.deepEqual(asking(SOUNDS, "AO", "E1SNDFX", zone), {
    file: SOUNDS.banks.E1SNDFX,
    files: [],
  });
  assert.deepEqual(asking(SOUNDS, "AO", "E1SNDFX", zone, BANKS.AO.E1SNDFX).files, [
    LONG,
    GREEN,
    RED,
  ]);
  for (const [bank, types] of [
    ["E1SNDFX", new Set(["Door"])],
    ["E1SNDFX", new Set()],
    ["RFSNDFX", new Set(["HintFly"])],
  ])
    assert.deepEqual(asking(SOUNDS, "AO", bank, types, BANKS.AO[bank]), { file: null, files: [] });
  // a path an edit gives a UXB asks for its bank's file and the ticks' bodies
  const edited = new Set(["Door", "UXB"]);
  assert.deepEqual(asking(SOUNDS, "AO", "E1SNDFX", edited, BANKS.AO.E1SNDFX), {
    file: SOUNDS.banks.E1SNDFX,
    files: [GREEN, RED],
  });
});

// a mixer that keeps what is asked of its buses, in the order asked, and apart the main volumes they
// are given
const mixer = () => {
  const asked = [];
  const mains = [];
  const bus = (name) => ({
    cut: (...args) => asked.push([name, "cut", ...args]),
    level: (...args) => asked.push([name, "level", ...args]),
    main: (...args) => mains.push([name, ...args]),
    play: (voice) => asked.push([name, "play", voice]),
    send: (...args) => asked.push([name, "send", ...args]),
  });
  return { asked, mains, bus };
};
const PAD = 2; // the frames of silence a grid ends on
const BUFFER = { length: RUNS.buffer.frames + PAD };
// a pass's scene at a tick: a placed swarm as a paint leaves it, the view's middle on its point
const sceneOf = ({ path, record, cam }, tick, zoom = 1, buffers = new Map([[LONG, BUFFER]])) => {
  const at = camAt(drawX(record.x, PACKED), drawY(record.y, PACKED), zoom, DESKTOP);
  return {
    stepped: new Map([[record, { set: sprites, tick, patrolAt: tick, cam }]]),
    view: { ...viewOf(at, DESKTOP), z: zoom },
    path,
    layout: PACKED,
    sounds: SOUNDS,
    bank: BANKS.AO.E1SNDFX,
    buffers,
  };
};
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
      refused: 0,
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
  assert.deepEqual(said, { listener: null, gain: 0, heard: 0, started: 0, refused: 0 });
});

test("soundmix: a voice whose body's buffer is not in is not started, and is not heard again once it is", () => {
  resetScene();
  const stock = placed("E1", 1, 44);
  for (const held of [new Map(), new Map([[LONG, null]]), new Map([[LONG, false]])]) {
    const mix = mixer(),
      memo = newMemo();
    const said = soundPass(mix, memo, sceneOf(stock, 1, 1, held));
    assert.deepEqual(said, { listener: stock.cam, gain: 1, heard: 1, started: 0, refused: 0 });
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

test("soundmix: a body's bytes become a buffer of its grid, one channel at the SPU's own rate", () => {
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
  } finally {
    if (was === undefined) delete globalThis.AudioBuffer;
    else globalThis.AudioBuffer = was;
  }
});

// a record whose brain asks for the hum as often as its tick is listed for
BRAINS.asker = (st, now, rnd) => {
  for (let n = st.p[st.tick] ?? 0; n > 0; n--) play(st, rnd, "HintFly", 30);
};
const asker = (asks) => creature(null, "asker", asks);
// a tone of the hum's of a priority and a body, keyed at the hum's own pitch or an octave over it
const toned = (priority, file = "long", octave = 0) => ({
  ...HUM,
  priority,
  file,
  centre: HUM.centre - 12 * octave,
});
const row = (count, tone) => Array.from({ length: count }, () => tone);
// a game's index whose hum is the shipped row, and by name the files of the banks of the pool's
// tests, each keying the hum the tones given
const [OF_AO, OF_AE] = ["AO", "AE"].map((game) => ({ ...SOUNDS, game }));
const POOL = Object.fromEntries(
  Object.entries({
    LOW: [toned(0)],
    HIGH: [toned(127)],
    NINE: [toned(0, "nine")],
    UNDER_NINE: [toned(0, "under")],
    OVER_NINE: [toned(0, "over")],
    TEN: [toned(0, "ten")],
    NINETEEN: [toned(0, "nineteen")],
    OCTAVE: [toned(0, "eighteen", 1)],
    PAIR: [toned(5), toned(5)],
    UNLOADED: [toned(0, "missing"), toned(0)],
    FULL: row(24, toned(127)),
    SPENT: [...row(5, toned(0)), toned(0, "one"), ...row(18, toned(0))],
    OVER: [...row(7, toned(127)), toned(0), ...row(16, toned(127))],
    PAST: row(24, toned(200)),
    QUIETER: [...row(23, toned(127)), { ...toned(127), adsr1: 0x8037 }],
    RINGING: [...row(23, toned(127)), { ...toned(127), adsr2: 0xc000 }],
    RISING: [{ ...toned(0), adsr1: 0x34ff }],
    FADING: [{ ...toned(0), adsr2: 0xdfa0 }],
  }).map(([name, held]) => [name, filed(SOUNDS.sounds.HintFly, held)]),
);
// a body's buffer by the vertical blanks it lasts at its grid's own rate, 735 frames a blank, and
// two a frame under and over nine blanks
const BODIES = new Map([
  ...Object.entries({ long: 1000, one: 1, nine: 9, ten: 10, eighteen: 18, nineteen: 19 }).map(
    ([file, blanks]) => [file, { length: 735 * blanks }],
  ),
  ["under", { length: 735 * 9 - 1 }],
  ["over", { length: 735 * 9 + 1 }],
]);
// a pass over records that stand on the first swarm's screen with the view on it, through a bank of
// the pool's by its name or a bank's file
const STOOD = placed("E1", 1, 44);
const passAt = (mix, memo, tick, bank, records, sounds = OF_AO, when = 0) =>
  soundPass(
    mix,
    memo,
    {
      stepped: new Map(
        records.map((record) => [
          record,
          { set: { anims: {}, dice: [] }, tick, patrolAt: tick, cam: STOOD.cam },
        ]),
      ),
      view: sceneOf(STOOD, tick).view,
      path: STOOD.path,
      layout: PACKED,
      sounds,
      bank: POOL[bank] ?? bank,
      buffers: BODIES,
    },
    when,
  );
// what was asked of the mixer but its level, in order: +3 a voice played in place 3, -3 that place
// cut, -all every voice cut
const laid = (mix) =>
  mix.asked
    .filter(([, what]) => what !== "level")
    .map(([, what, of]) => (what === "play" ? `+${of.key}` : of === undefined ? "-all" : `-${of}`))
    .join(" ");
// the places the voices of an asking a tick are given through so many ticks, each tick's in a bank
const places = (banks, sounds = OF_AO) => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker(Object.fromEntries(Object.keys(banks).map((tick) => [tick, 1])));
  const last = Math.max(...Object.keys(banks));
  for (let tick = 1; tick <= last; tick++)
    passAt(mix, memo, tick, banks[tick] ?? "LOW", [record], sounds);
  return laid(mix);
};

test("soundmix: a voice holds its place through its body and the round of blanks that find it silent, two blanks a tick", () => {
  // nine blanks of body from tick 1, silent from the first blank of tick 6, let go by tick 13's
  assert.equal(places({ 1: "NINE", 12: "LOW", 13: "LOW" }), "+0 +1 +0");
  assert.equal(places({ 1: "NINE", 13: "LOW" }), "+0 +0");
  // a frame under nine blanks is silent at the same blank, and a frame over at the next
  assert.equal(places({ 1: "UNDER_NINE", 12: "LOW", 13: "LOW" }), "+0 +1 +0");
  assert.equal(places({ 1: "OVER_NINE", 13: "LOW", 14: "LOW" }), "+0 +1 +0");
  // ten, silent from the second blank of tick 6 and let go by tick 14's
  assert.equal(places({ 1: "TEN", 13: "LOW", 14: "LOW" }), "+0 +1 +0");
  // nineteen, silent from the first blank of tick 11 and let go by tick 18's
  assert.equal(places({ 1: "NINETEEN", 17: "LOW", 18: "LOW" }), "+0 +1 +0");
  // a body an octave up is spent in half its frames: eighteen blanks' in nine
  assert.equal(places({ 1: "OCTAVE", 12: "LOW", 13: "LOW" }), "+0 +1 +0");
  // keyed on a later tick, a body is counted from that tick
  assert.equal(places({ 3: "NINE", 14: "LOW", 15: "LOW" }), "+0 +1 +0");
});

test("soundmix: each tone of an asking is given the first place free, one whose body's buffer is not in taking none", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 2, 2: 1 });
  const said = passAt(mix, memo, 1, "PAIR", [record]);
  assert.deepEqual([said.heard, said.started, said.refused], [2, 4, 0]);
  assert.equal(laid(mix), "+0 +1 +2 +3");
  assert.equal(passAt(mix, memo, 2, "UNLOADED", [record]).started, 1);
  assert.equal(laid(mix), "+0 +1 +2 +3 +4");
});

test("soundmix: a tone no voice of a full pool ranks under is given no place, and is not played", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 1, 2: 1, 3: 2 });
  assert.equal(passAt(mix, memo, 1, "FULL", [record]).started, 24);
  const full = laid(mix);
  assert.equal(full, Array.from({ length: 24 }, (_, place) => `+${place}`).join(" "));
  const low = passAt(mix, memo, 2, "LOW", [record]);
  assert.deepEqual([low.heard, low.started, low.refused], [1, 0, 1]);
  assert.equal(laid(mix), full);
  const pair = passAt(mix, memo, 3, "PAIR", [record]);
  assert.deepEqual([pair.heard, pair.started, pair.refused], [2, 0, 4]);
  assert.equal(laid(mix), full);
});

test("soundmix: a tone takes the place of the voice keyed longest ago of those that rank no higher, which is cut", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 1, 2: 1, 3: 1 });
  passAt(mix, memo, 1, "FULL", [record]);
  mix.asked.length = 0;
  const said = passAt(mix, memo, 2, "HIGH", [record]);
  assert.deepEqual([said.started, said.refused], [1, 0]);
  assert.equal(laid(mix), "-0 +0");
  passAt(mix, memo, 3, "HIGH", [record], OF_AO, 2.5);
  assert.equal(laid(mix), "-0 +0 -1 +1");
  assert.deepEqual(
    mix.asked.filter(([, what]) => what === "cut"),
    [
      ["effects", "cut", 0, undefined],
      ["effects", "cut", 1, 2.5],
    ],
  );
});

test("soundmix: a pass's later tone takes the voice keyed longest ago, not the one the pass keyed", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 1, 2: 2 });
  passAt(mix, memo, 1, "FULL", [record]);
  mix.asked.length = 0;
  passAt(mix, memo, 2, "HIGH", [record]);
  assert.equal(laid(mix), "-0 +0 -1 +1");
});

test("soundmix: a voice whose body has ended is taken ahead of the sounding ones of its priority", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 1, 3: 1 });
  passAt(mix, memo, 1, "SPENT", [record]);
  passAt(mix, memo, 2, "LOW", [record]);
  mix.asked.length = 0;
  passAt(mix, memo, 3, "LOW", [record]);
  assert.equal(laid(mix), "-5 +5");
});

test("soundmix: a voice stands at a blank where its envelope does, the quietest of a priority taken first and one rung out let go", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 1, 2: 1 });
  passAt(mix, memo, 1, "QUIETER", [record]);
  mix.asked.length = 0;
  passAt(mix, memo, 2, "HIGH", [record]);
  assert.equal(laid(mix), "-23 +23");
  // a tone of no priority takes a voice its envelope has let go, all the rest ranking higher
  const later = mixer(),
    kept = newMemo(),
    rung = asker({ 1: 1, 10: 1 });
  passAt(later, kept, 1, "RINGING", [rung]);
  later.asked.length = 0;
  const said = passAt(later, kept, 10, "LOW", [rung]);
  assert.deepEqual([said.started, said.refused, laid(later)], [1, 0, "+23"]);
});

test("soundmix: a voice's level at a blank is its envelope's after the frames since its key-on, on the clock its pool keeps", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 3: 1 });
  for (let tick = 1; tick <= 5; tick++) passAt(mix, memo, tick, "RISING", [record]);
  // a slow attack keyed at the sixth blank of a pool begun at the second, read at the tenth
  const frames = (10 - 6) * 735;
  const levels = envelope(0x34ff, 0xdfe0, frames, (6 - 2) * 735 + 2);
  assert.equal(memo.kept.pool.voices[0].level, levels[frames - 1]);
});

test("soundmix: a later tone of an asking takes the voice an earlier one was just given, where it alone ranks no higher", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 1: 1, 2: 1 });
  passAt(mix, memo, 1, "OVER", [record]);
  mix.asked.length = 0;
  const said = passAt(mix, memo, 2, "PAIR", [record]);
  assert.deepEqual([said.started, said.refused], [2, 0]);
  assert.equal(laid(mix), "-7 +7 -7 +7");
});

test("soundmix: a record cut has its voices cut by their places, which the blanks let go as of the cut", () => {
  const mix = mixer(),
    memo = newMemo(),
    gone = asker({ 1: 2 }),
    stays = asker({ 1: 1, 3: 1, 10: 1, 11: 1 });
  passAt(mix, memo, 1, "LOW", [gone, stays]);
  passAt(mix, memo, 2, "LOW", [gone, stays]);
  assert.equal(laid(mix), "+0 +1 +2");
  for (let tick = 3; tick <= 11; tick++) passAt(mix, memo, tick, "LOW", [stays]);
  assert.equal(laid(mix), "+0 +1 +2 -0 -1 +3 +4 +0");
});

test("soundmix: the pool starts over where the scene's ticks began again, its voices cut", () => {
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
});

test("soundmix: a paint that stepped no record leaves the pool where it stood", () => {
  const mix = mixer(),
    memo = newMemo(),
    record = asker({ 5: 1, 6: 1 });
  for (let tick = 1; tick <= 5; tick++) passAt(mix, memo, tick, "LOW", [record]);
  passAt(mix, memo, 5, "LOW", []);
  passAt(mix, memo, 6, "LOW", [record]);
  assert.equal(laid(mix), "+0 -0 +1");
});

test("soundmix: the pool starts over after a quiet pass, and with an index of another game", () => {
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

test("soundmix: a pass gives its bus the gain of the main volume its voices carry as its pool starts, and again with an index of another game", () => {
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

test("soundmix: the pool is the library's of the game its index says, which reads a tone's priority its own way", () => {
  for (const [sounds, after, refused] of [
    [OF_AO, "", 1],
    [OF_AE, " -23 +23", 0],
  ]) {
    const mix = mixer(),
      memo = newMemo(),
      record = asker({ 1: 1, 2: 1 });
    passAt(mix, memo, 1, "PAST", [record], sounds);
    const full = laid(mix);
    assert.equal(passAt(mix, memo, 2, "HIGH", [record], sounds).refused, refused, sounds.game);
    assert.equal(laid(mix), full + after, sounds.game);
  }
});
