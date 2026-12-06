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
  soundPass,
  stated,
  voices,
} from "../../public/js/chrome/soundmix.js";
import { audible } from "../../public/js/engine/hearing.js";
import { resetScene } from "../../public/js/engine/motion.js";
import { BRAINS, play } from "../../public/js/engine/patrolkit.js";
import { envelope, grid } from "../../public/js/engine/spu.js";
import { keyed, sounded, tones } from "../../public/js/engine/voice.js";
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

const LONG = "sounds/ao/e65f2a6fe42f.vb",
  SHORT = "sounds/ao/70dce2fd71b6.vb";
// the bodies of what ticks: the green tick's, the screens', the detectors' and the red tick's
const GREEN = "sounds/ao/98d040cbc914.vb",
  SCREEN = "sounds/ao/ace85db58d6d.vb",
  BLIP = "sounds/ao/53dadcc3cf51.vb",
  RED = "sounds/ao/c26623e8284f.vb";
const AE_GREEN = "sounds/ae/e8ae0d059b73.vb",
  AE_SCREEN = "sounds/ae/8ce23076abc3.vb",
  AE_BLIP = "sounds/ae/546ddd396871.vb",
  AE_RED = "sounds/ae/2af77889bef7.vb";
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
const voiced = (record, file, rate, gain, tone = HUM) => ({
  record,
  file,
  pitch: rate * 0x400,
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
  assert.deepEqual(
    [stock.cam.name, bankOf(SOUNDS, stock.lvl, stock.path)],
    ["E1P01C01", "E1SNDFX"],
  );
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
    voices(heard, SOUNDS, BANKS.AO.E1SNDFX),
    SOUNDING.map(([rate, gain]) => voiced(stock.record, LONG, rate, gain)),
  );
});

test("soundmix: a voice plays its bank's own body and carries its tone's envelope words", () => {
  const [record, effect] = [{}, "HintFly"];
  const [rate, gain] = [1, 0.055782727897167206];
  const heard = [{ record, effect, tick: 1, pitch: null, volume: 30 }];
  assert.deepEqual(voices(heard, SOUNDS, BANKS.AO.MLSNDFX), [voiced(record, SHORT, rate, gain)]);
  const [d1] = tones(SOUNDS.sounds.HintFly, BANKS.AO.D1SNDFX);
  assert.notEqual(d1.adsr2, HUM.adsr2);
  assert.deepEqual(voices(heard, SOUNDS, BANKS.AO.D1SNDFX), [voiced(record, LONG, rate, gain, d1)]);
  const marked = { ...HUM, mode: 0, priority: 7, adsr1: 1, adsr2: 2, file: "x" };
  const bank = filed(SOUNDS.sounds.HintFly, [marked, HUM]);
  assert.deepEqual(voices(heard, SOUNDS, bank), [
    { ...voiced(record, "x", rate, gain, marked), reverb: false },
    voiced(record, LONG, rate, gain),
  ]);
});

test("soundmix: an asking is voiced by its own effect's row, at its volume and its pitch, none left as none", () => {
  const shifted = { ...HUM, centre: 60, shift: 255, file: "bell" };
  const bell = { ...SOUNDS.sounds.HintFly, volume: 90 };
  const sounds = { ...SOUNDS, sounds: { ...SOUNDS.sounds, Bell: bell } };
  const bank = filed(bell, [shifted]);
  const asked = (volume, pitch) =>
    voices([{ record: {}, effect: "Bell", tick: 1, pitch, volume }], sounds, bank);
  const want = (volume, pitch) =>
    keyed(sounds, "Bell", bank, volume, pitch).map((word) => sounded(word, sounds.volume));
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

test("soundmix: a voice's sides are its tone's own, each by its gain and the index's main volume", () => {
  const panned = { ...HUM, pan: 20 };
  const sounds = { ...SOUNDS, volume: 100 };
  const bank = filed(SOUNDS.sounds.HintFly, [panned]);
  const [voice] = voices(
    [{ record: {}, effect: "HintFly", tick: 1, pitch: -40, volume: 24 }],
    sounds,
    bank,
  );
  const [word] = keyed(sounds, "HintFly", bank, 24, -40);
  assert.deepEqual([voice.rate, voice.left, voice.right], Object.values(sounded(word, 100)));
  assert.ok(voice.left > voice.right && voice.right > 0);
  assert.notDeepEqual(sounded(word, 100), sounded(word, SOUNDS.volume));
  assert.notEqual(word.pitch, keyed(sounds, "HintFly", bank, 24)[0].pitch);
  assert.notEqual(word.left, keyed(sounds, "HintFly", bank, 25, -40)[0].left);
});

test("soundmix: an asking is voiced by the law of the game its index says it is", () => {
  const record = {};
  const heard = [{ record, effect: "RedTick", tick: 1, pitch: null, volume: 35 }];
  for (const [file, bank, rate, gain] of [
    ["sounds_ae.json", "MINES", 4, 0.17083995044231415],
    ["sounds_ao.json", "RFSNDFX", 4, 0.047055233269929886],
  ]) {
    const sounds = pub(file);
    const held = filesOf(sounds)[bank];
    const [tick] = tones(sounds.sounds.RedTick, held);
    assert.deepEqual(
      voices(heard, sounds, held),
      [voiced(record, tick.file, rate, gain, tick)],
      file,
    );
  }
});

test("soundmix: what ticks is voiced by its own row in its path's bank, a tick at its call's volume and a screen's effect and a detector's at their rows' own", () => {
  const record = {};
  // an index, a sound, a bank and the volume asked, then the rate and the gain a browser plays
  // and whether the voice is sent to the reverb
  for (const [file, effect, bank, volume, rate, gain, wet] of [
    ["sounds_ao.json", "RedTick", "RFSNDFX", 35, 4, 0.047055233269929886, true],
    ["sounds_ao.json", "RedTick", "E1SNDFX", 35, 4, 0.07592310011386871, false],
    ["sounds_ao.json", "GreenTick", "RFENDER", 35, 8, 0.047055233269929886, true],
    ["sounds_ao.json", "GreenTick", "F1SNDFX", 35, 8, 0.07592310011386871, false],
    ["sounds_ao.json", "LCDScreen", "RFSNDFX", 0, 4, 0.010436374694108963, true],
    ["sounds_ao.json", "MenuNavigation", "E2SNDFX", 0, 0.5146484375, 0.1549588032066822, true],
    ["sounds_ae.json", "RedTick", "BAENDER", 35, 4, 0.17083995044231415, true],
    ["sounds_ae.json", "GreenTick", "NECRUM", 35, 8, 0.17083995044231415, true],
    ["sounds_ae.json", "LCDScreen", "MINES", 0, 4, 0.009370967745780945, true],
    ["sounds_ae.json", "MenuNavigation", "BWENDER", 0, 0.5126953125, 0.15498138964176178, true],
  ]) {
    const sounds = pub(file);
    const held = filesOf(sounds)[bank];
    const [tone] = tones(sounds.sounds[effect], held);
    const ticked = [{ record, effect, tick: 1, pitch: null, volume }];
    assert.deepEqual(
      voices(ticked, sounds, held),
      [{ ...voiced(record, tone.file, rate, gain, tone), reverb: wet }],
      `${file} ${effect} ${bank}`,
    );
  }
});

test("soundmix: a swarm whose level's bank keys nothing of the row asks all the same, and is silence", () => {
  resetScene();
  const escape = placed("D7", 11, 113);
  assert.deepEqual(
    [escape.cam.name, bankOf(SOUNDS, escape.lvl, escape.path)],
    ["D7P11C01", "D2ENDER"],
  );
  const heard = heardOf(escape, 20);
  assert.deepEqual(told(heard), [
    [5, 20, -2],
    [6, 23, -120],
  ]);
  assert.deepEqual(voices(heard, SOUNDS, BANKS.AO.D2ENDER ?? null), []);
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
const HEARD = ["GreenTick", "HintFly", "LCDScreen", "MenuNavigation", "RedTick"];

test("soundmix: a bank's files are the bodies the tones of the effects given that can be heard play there, each once", () => {
  assert.deepEqual(bodyFiles(SOUNDS, BANKS.AO.E1SNDFX, HEARD), [GREEN, LONG, BLIP, RED]);
  assert.deepEqual(bodyFiles(SOUNDS, BANKS.AO.MLSNDFX, HEARD), [SHORT, BLIP, RED]);
  assert.deepEqual(bodyFiles(SOUNDS, BANKS.AO.RFSNDFX, HEARD), [GREEN, SCREEN, BLIP, RED]);
  assert.deepEqual(bodyFiles(EXODDUS, BANKS.AE.MINES, HEARD), [
    AE_GREEN,
    AE_SCREEN,
    AE_BLIP,
    AE_RED,
  ]);
  assert.deepEqual(bodyFiles(EXODDUS, BANKS.AE.BARRACKS, HEARD), [AE_GREEN, AE_BLIP, AE_RED]);
  assert.deepEqual(bodyFiles(EXODDUS, BANKS.AE.BAENDER, HEARD), [AE_BLIP, AE_RED]);
  assert.deepEqual(bodyFiles(SOUNDS, BANKS.AO.D2ENDER, HEARD), [BLIP]);
  assert.deepEqual(bodyFiles(SOUNDS, null, HEARD), []);
  assert.deepEqual(bodyFiles(SOUNDS, BANKS.AO.E1SNDFX, ["SligShoot", "RedTick"]), [RED]);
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

// [a tone's two envelope words, whether its level moves before a key-off]
const MOVING = [
  // a sustain that falls at the rate of all ones, which never steps
  [0x80ff, 0xdfe0, false],
  // the same, its step's field all ones
  [0x80ff, 0x5fe3, false],
  // a sustain that rises
  [0x80ff, 0x1fc0, false],
  // a decay at shift 11
  [0x80bf, 0xdfe0, false],
  // an attack at its fastest that rises in a line
  [0x00ff, 0xdfe0, false],
  // an attack a step slower
  [0x81ff, 0xdfe0, true],
  // an attack a shift slower
  [0x84ff, 0xdfe0, true],
  // an attack at shift 16, which takes seconds to rise
  [0xc0ff, 0xdfe0, true],
  // a decay at shift 10
  [0x80af, 0xdfe0, true],
  // a sustain level under the top
  [0x80fe, 0xdfe0, true],
  // a sustain that falls a step at a time
  [0x80ff, 0xdfa0, true],
  // the security orb's, which rings out
  [0x80ff, 0xceab, true],
  // a sustain that falls at its fastest
  [0x80ff, 0xc000, true],
];

test("soundmix: the map plays no tone whose envelope moves before a key-off or whose body goes round, a bank's file as it plays it keying no row that keys one, which leaves every sound a brain or a cycle states and none of the security orb's hum", () => {
  for (const [adsr1, adsr2, moves] of MOVING)
    assert.equal(moving({ adsr1, adsr2 }), moves, `${adsr1}/${adsr2}`);
  assert.deepEqual(
    [looping({ repeat: true }), looping({ repeat: false }), looping({})],
    [true, false, false],
  );
  const [flat, swell, round] = [HUM, { ...HUM, adsr1: 0x84ff }, { ...HUM, repeat: true }];
  const bank = {
    tones: [flat, swell, round],
    keys: { "1/1": [0], "1/2": [0, 1], "1/3": [2], "1/4": [0, 0] },
  };
  assert.deepEqual(onGrid(bank), { tones: bank.tones, keys: { "1/1": [0], "1/4": [0, 0] } });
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
  const swelling = onGrid(filed(SOUNDS.sounds.HintFly, [swell]));
  assert.deepEqual(
    bodyFiles({ sounds: { HintFly: SOUNDS.sounds.HintFly } }, swelling, ["HintFly"]),
    [],
  );
  assert.deepEqual(asking(SOUNDS, "AO", "E1SNDFX", new Set(["HintFly"]), swelling).files, []);
  const record = asker({ 1: 1 });
  assert.equal(passAt(mixer(), newMemo(), 1, "RISING", [record]).started, 1);
  assert.equal(passAt(mixer(), newMemo(), 1, onGrid(POOL.RISING), [record]).started, 0);
});

test("soundmix: what records of a game's types ask for is what the brains and cycles state for them, each once", () => {
  assert.deepEqual(stated("AO", new Set(["HintFly"])), ["HintFly"]);
  assert.deepEqual(stated("AO", new Set(["UXB", "Mine"])), ["GreenTick", "RedTick"]);
  assert.deepEqual(stated("AE", new Set(["UXB", "LCD", "MotionDetector", "HintFly"])), [
    "LCDScreen",
    "GreenTick",
    "RedTick",
    "MenuNavigation",
  ]);
  assert.deepEqual(stated("AO", new Set(["LCD", "Slig", "Door"])), []);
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
    bank: BANKS.AO.E1SNDFX,
    buffers,
  };
};
// a voice asked of the mixer, by the place of the pool it is keyed in
const played = (place, rate, gain, when = 0) => [
  "effects",
  "play",
  { buffer: BUFFER, rate, left: gain, right: gain, wet: true, key: place, when },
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
    const bytes = new Uint8Array(readFileSync(new URL(`../../public/${LONG}`, import.meta.url)));
    const made = bodyBuffer(bytes);
    assert.deepEqual(made.shape, { length: 15747, sampleRate: 44100 });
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
