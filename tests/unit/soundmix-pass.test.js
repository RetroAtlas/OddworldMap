import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  bankOf,
  bodyBuffer,
  bodyFiles,
  hear,
  listener,
  newMemo,
  quietPass,
  soundPass,
  voices,
} from "../../public/js/chrome/soundmix.js";
import { resetScene } from "../../public/js/engine/motion.js";
import { grid, keyed, sounded } from "../../public/js/engine/spu.js";
import { armFieldData } from "../../public/js/model/fields.js";
import { drawX, drawY } from "../../public/js/model/geometry.js";
import { centerCam, worldCam } from "../../public/js/model/model.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { pitches } from "./fixtures.js";

const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
const data = { AO: pub("map_data_ao.json") };
const sprites = pub("sprites_ao.json");
const SOUNDS = pub("sounds_ao.json");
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

const LONG = "sounds/ao/e65f2a6fe42f.vb",
  SHORT = "sounds/ao/70dce2fd71b6.vb";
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
const HUM = SOUNDS.effects.HintFly.tones.E1SNDFX[0];
const voiced = (record, file, rate, gain, tone = HUM) => ({
  record,
  file,
  rate,
  left: gain,
  right: gain,
  reverb: true,
  priority: tone.priority,
  adsr1: tone.adsr1,
  adsr2: tone.adsr2,
});
// what a browser plays of each asking of Stock Yards' first swarm through twenty ticks: [rate, gain]
const SOUNDING = [
  [1.0400390625, 0.020079340785741806],
  [0.943359375, 0.029966432601213455],
  [1.0546875, 0.020079340785741806],
  [0.95703125, 0.029966432601213455],
  [1.025390625, 0.032773878425359726],
  [1.0107421875, 0.020079340785741806],
  [1.0478515625, 0.020079340785741806],
];

test("soundmix: a swarm's askings come to voices in the bank its level loads, from what a paint leaves", () => {
  resetScene();
  const stock = placed("E1", 1, 44);
  assert.deepEqual([stock.cam.name, bankOf(SOUNDS, stock.lvl)], ["E1P01C01", "E1SNDFX"]);
  const heard = heardOf(stock, 20);
  assert.deepEqual(told(heard), [
    [1, 18, 90],
    [5, 22, -122],
    [10, 18, 123],
    [13, 22, -89],
    [14, 23, 59],
    [16, 18, 30],
    [19, 18, 110],
  ]);
  assert.deepEqual(
    voices(heard, SOUNDS, "E1SNDFX"),
    SOUNDING.map(([rate, gain]) => voiced(stock.record, LONG, rate, gain)),
  );
});

test("soundmix: a voice plays its bank's own body and carries its tone's envelope words", () => {
  const [record, effect] = [{}, "HintFly"];
  const [rate, gain] = [1, 0.055782727897167206];
  const heard = [{ record, effect, tick: 1, pitch: null, volume: 30 }];
  assert.deepEqual(voices(heard, SOUNDS, "MLSNDFX"), [voiced(record, SHORT, rate, gain)]);
  const d1 = SOUNDS.effects.HintFly.tones.D1SNDFX[0];
  assert.notEqual(d1.adsr2, HUM.adsr2);
  assert.deepEqual(voices(heard, SOUNDS, "D1SNDFX"), [voiced(record, LONG, rate, gain, d1)]);
  const marked = { ...HUM, mode: 0, priority: 7, adsr1: 1, adsr2: 2, file: "x" };
  const sounds = {
    ...SOUNDS,
    effects: { HintFly: { ...SOUNDS.effects.HintFly, tones: { BANK: [marked, HUM] } } },
  };
  assert.deepEqual(voices(heard, sounds, "BANK"), [
    { ...voiced(record, "x", rate, gain, marked), reverb: false },
    voiced(record, LONG, rate, gain),
  ]);
});

test("soundmix: an asking is voiced by its own effect's row, at its volume and its pitch, none left as none", () => {
  const shifted = { ...HUM, centre: 60, shift: 255, file: "bell" };
  const bell = { ...SOUNDS.effects.HintFly, volume: 90, tones: { BANK: [shifted] } };
  const sounds = { ...SOUNDS, effects: { ...SOUNDS.effects, Bell: bell } };
  const asked = (volume, pitch) =>
    voices([{ record: {}, effect: "Bell", tick: 1, pitch, volume }], sounds, "BANK");
  const want = (volume, pitch) =>
    keyed(sounds, "Bell", "BANK", volume, pitch).map((word) => sounded(word, sounds.volume));
  for (const [volume, pitch] of [
    [30, null],
    [30, 0],
    [30, 77],
    [0, null],
  ]) {
    const [voice] = asked(volume, pitch);
    assert.equal(voice.file, "bell");
    assert.deepEqual(
      [{ rate: voice.rate, left: voice.left, right: voice.right }],
      want(volume, pitch),
    );
  }
  assert.equal(
    new Set(
      [30, 0].flatMap((volume) =>
        [null, 0, 77].map((pitch) => JSON.stringify(want(volume, pitch))),
      ),
    ).size,
    6,
  );
});

test("soundmix: a voice's sides are its tone's own, each by its gain and the sidecar's main volume", () => {
  const panned = { ...HUM, pan: 20 };
  const row = { ...SOUNDS.effects.HintFly, tones: { BANK: [panned] } };
  const sounds = { ...SOUNDS, volume: 100, effects: { HintFly: row } };
  const [voice] = voices(
    [{ record: {}, effect: "HintFly", tick: 1, pitch: -40, volume: 24 }],
    sounds,
    "BANK",
  );
  const [word] = keyed(sounds, "HintFly", "BANK", 24, -40);
  assert.deepEqual([voice.rate, voice.left, voice.right], Object.values(sounded(word, 100)));
  assert.ok(voice.left > voice.right && voice.right > 0);
  assert.notDeepEqual(sounded(word, 100), sounded(word, SOUNDS.volume));
  assert.notEqual(word.pitch, keyed(sounds, "HintFly", "BANK", 24)[0].pitch);
  assert.notEqual(word.left, keyed(sounds, "HintFly", "BANK", 25, -40)[0].left);
});

test("soundmix: an asking is voiced by the law of the game its sidecar says it is", () => {
  const record = {};
  const heard = [{ record, effect: "RedTick", tick: 1, pitch: null, volume: 35 }];
  for (const [file, bank, rate, gain] of [
    ["sounds_ae.json", "MINES", 4, 0.17083995044231415],
    ["sounds_ao.json", "RFSNDFX", 4, 0.047055233269929886],
  ]) {
    const sounds = pub(file);
    const [tick] = sounds.effects.RedTick.tones[bank];
    assert.deepEqual(
      voices(heard, sounds, bank),
      [voiced(record, tick.file, rate, gain, tick)],
      file,
    );
  }
});

test("soundmix: a swarm whose level's bank keys nothing of the row asks all the same, and is silence", () => {
  resetScene();
  const escape = placed("D7", 11, 113);
  assert.deepEqual([escape.cam.name, bankOf(SOUNDS, escape.lvl)], ["D7P11C01", "D2ENDER"]);
  const heard = heardOf(escape, 20);
  assert.deepEqual(told(heard), [
    [5, 20, -2],
    [6, 23, -120],
  ]);
  assert.deepEqual(voices(heard, SOUNDS, "D2ENDER"), []);
});

test("soundmix: an effect or a bank the sidecar does not hold is silence", () => {
  const heard = [{ record: {}, effect: "HintFly", tick: 1, pitch: 5, volume: 24 }];
  assert.equal(voices(heard, SOUNDS, "E1SNDFX").length, 1);
  assert.deepEqual(voices(heard, SOUNDS, "NOWHERE"), []);
  assert.deepEqual(voices(heard, SOUNDS, null), []);
  for (const effect of ["Bell", "constructor"])
    assert.deepEqual(voices([{ ...heard[0], effect }], SOUNDS, "E1SNDFX"), [], effect);
});

test("soundmix: a level sounds through the bank its record names, or through none", () => {
  assert.deepEqual(
    ["R1", "L1", "D7", "S1"].map((short) => bankOf(SOUNDS, { short })),
    ["RFSNDFX", "MLSNDFX", "D2ENDER", "OPTSNDFX"],
  );
  assert.equal(bankOf(SOUNDS, { short: "ZZ" }), null);
  assert.equal(bankOf({ ...SOUNDS, levels: { R1: null } }, { short: "R1" }), null);
});

test("soundmix: a bank's files are the bodies the tones of its effects that can be heard play, each once", () => {
  assert.deepEqual(bodyFiles(SOUNDS, "E1SNDFX"), [LONG]);
  assert.deepEqual(bodyFiles(SOUNDS, "MLSNDFX"), [SHORT]);
  assert.deepEqual(bodyFiles(SOUNDS, "D2ENDER"), []);
  assert.deepEqual(bodyFiles(SOUNDS, "NOWHERE"), []);
  const row = (...files) => ({ tones: { BANK: files.map((file) => ({ file })) } });
  const sounds = {
    effects: { Bell: row("x", "a"), HintFly: row("a", "b", "a"), constructor: row("y") },
  };
  assert.deepEqual(bodyFiles(sounds, "BANK"), ["a", "b"]);
  assert.deepEqual(bodyFiles({ effects: { HintFly: { tones: {} } } }, "BANK"), []);
});

// a mixer that keeps what is asked of its buses, in the order asked
const mixer = () => {
  const asked = [];
  const bus = (name) => ({
    cut: (...args) => asked.push([name, "cut", ...args]),
    level: (...args) => asked.push([name, "level", ...args]),
    play: (voice) => asked.push([name, "play", voice]),
  });
  return { asked, bus };
};
const BUFFER = { length: 15747 };
// a pass's scene at a tick: a placed swarm as a paint leaves it, the view's middle on its point
const sceneOf = ({ path, record, cam }, tick, zoom = 1, buffers = new Map([[LONG, BUFFER]])) => {
  const at = camAt(drawX(record.x, PACKED), drawY(record.y, PACKED), zoom, DESKTOP);
  return {
    stepped: new Map([[record, { set: sprites, tick, patrolAt: tick, cam }]]),
    view: { ...viewOf(at, DESKTOP), z: zoom },
    path,
    layout: PACKED,
    sounds: SOUNDS,
    bank: "E1SNDFX",
    buffers,
  };
};
const played = (record, rate, gain, when = 0) => [
  "effects",
  "play",
  { buffer: BUFFER, rate, left: gain, right: gain, wet: true, key: record, when },
];

test("soundmix: a pass sets the effects' level by the zoom and starts each voice it hears with its body's buffer", () => {
  resetScene();
  const stock = placed("E1", 1, 44);
  const mix = mixer(),
    memo = newMemo();
  const said = [];
  for (let tick = 1; tick <= 5; tick++) said.push(soundPass(mix, memo, sceneOf(stock, tick)));
  assert.deepEqual(mix.asked, [
    ["effects", "level", 1, undefined],
    played(stock.record, ...SOUNDING[0]),
    ...[2, 3, 4, 5].map(() => ["effects", "level", 1, undefined]),
    played(stock.record, ...SOUNDING[1]),
  ]);
  assert.deepEqual(
    said,
    [1, 0, 0, 0, 1].map((n) => ({ listener: stock.cam, gain: 1, heard: n, started: n })),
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
    played(stock.record, ...SOUNDING[0], 0.5),
    ["effects", "cut", stock.record, 1.5],
    ["effects", "level", 0.5, 1.5],
    played(stock.record, ...SOUNDING[0], 1.5),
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
      [played(stock.record, ...SOUNDING[1])],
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
    ["effects", "cut", stock.record, undefined],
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
    const bytes = new Uint8Array(readFileSync(new URL(`../../public/${LONG}`, import.meta.url)));
    const made = bodyBuffer(bytes);
    assert.deepEqual(made.shape, { length: 15747, sampleRate: 44100 });
    assert.deepEqual(made.copied, [grid(bytes), 0]);
  } finally {
    if (was === undefined) delete globalThis.AudioBuffer;
    else globalThis.AudioBuffer = was;
  }
});
