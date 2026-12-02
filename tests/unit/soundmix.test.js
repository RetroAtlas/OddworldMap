import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  elect,
  hear,
  listener,
  newMemo,
  pressFrames,
  pressVoices,
  pressed,
  silence,
  voices,
  zoomGain,
} from "../../public/js/chrome/soundmix.js";
import { PREVIEW_GAIN, SPRITE_ZOOM } from "../../public/js/config.js";
import { ASKS, resetScene } from "../../public/js/engine/motion.js";
import { BRAINS, play } from "../../public/js/engine/patrolkit.js";
import { heard, lasting } from "../../public/js/engine/spu.js";
import { keyedSides, sounded, tones } from "../../public/js/engine/voice.js";
import { armFieldData } from "../../public/js/model/fields.js";
import { drawX, drawY, worldX, worldY } from "../../public/js/model/geometry.js";
import { setMessages } from "../../public/js/model/messages.js";
import { camCenter, cellAt, centerCam, worldCam } from "../../public/js/model/model.js";
import { isDemoPath } from "../../public/js/model/demo.js";
import { bankOf, effectsOf } from "../../public/js/model/soundcards.js";
import { showing } from "../../public/js/painter/artorder.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { creature } from "./creatures.js";
import { SYNTH_GEOMETRY, pitches } from "./fixtures.js";

const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
const data = { AO: pub("map_data_ao.json"), AE: pub("map_data_ae.json") };
const sprites = pub("sprites_ao.json");
const place = (g, short, id) => {
  const lvl = data[g].levels.find((l) => l.short === short);
  return { lvl, path: lvl.paths.find((p) => p.id === id) };
};
const [PACKED, SPACED] = pitches(data.AO.geometry);
const PHONE = [390, 664],
  DESKTOP = [1030, 720];

// the camera of a canvas whose middle stands on a draw point, and the view a paint has of it
const camAt = (x, y, z, [cw, ch]) => centerCam({ x, y, z }, cw, ch);
const viewOf = (cam, [cw, ch]) => ({ x: cam.x, y: cam.y, w: cw / cam.z, h: ch / cam.z });
// a camera carried across the Gaps toggle as setPitch carries it, by its middle's world point
const flipped = (cam, [cw, ch], from, to) => {
  const c = camCenter(cam, cw, ch);
  const [x, y] = [drawX(worldX(c.x, from), to), drawY(worldY(c.y, from), to)];
  return centerCam({ x, y, z: cam.z }, cw, ch);
};
const middle = (view) => [view.x + view.w / 2, view.y + view.h / 2];

test("soundmix: a view's middle over a screen elects it, at either pitch and whatever the view's size", () => {
  const { path } = place("AO", "E1", 1);
  assert.equal(elect({ x: 1829, y: -180.5, w: 390, h: 664 }, path, PACKED).name, "E1P01C01");
  assert.equal(elect({ x: 5109, y: -189, w: 390, h: 664 }, path, SPACED).name, "E1P01C01");
  assert.equal(elect({ x: 2019, y: 144.5, w: 10, h: 14 }, path, PACKED).name, "E1P01C01");
  assert.equal(elect({ x: -7976, y: -9848.5, w: 20000, h: 20000 }, path, PACKED).name, "E1P01C01");
});

test("soundmix: a middle over no screen elects the screen whose rect lies nearest", () => {
  const { path } = place("AO", "E1", 1);
  const whole = { x: -100, y: -481.63106796116506, w: 2408, h: 1683.2621359223301 };
  assert.deepEqual(middle(whole), [1104, 360]);
  assert.equal(cellAt(1104, 360, path, PACKED), 9);
  assert.equal(elect(whole, path, PACKED).name, "E1P01C05");
  assert.equal(elect({ x: 1180, y: 420, w: 200, h: 100 }, path, PACKED).name, "E1P01C05");
  assert.equal(elect({ x: -900, y: 600, w: 200, h: 100 }, path, PACKED).name, "E1P01C07");
  assert.equal(elect({ x: 300, y: 50, w: 200, h: 100 }, path, PACKED).name, "E1P01C06");
  assert.equal(elect({ x: 4000, y: -900, w: 200, h: 100 }, path, PACKED).name, "E1P01C01");
});

test("soundmix: an edge is the screen's it opens, and of screens as near the first of the path's is elected", () => {
  const e1 = place("AO", "E1", 1).path;
  assert.equal(elect({ x: 1422, y: 100, w: 100, h: 40 }, e1, PACKED).name, "E1P01C02");
  assert.equal(elect({ x: 1421.99, y: 100, w: 100, h: 40 }, e1, PACKED).name, "E1P01C03");
  const f2 = place("AO", "F2", 6).path;
  const whole = { x: -805.0555555555557, y: -100, w: 2346.1111111111113, h: 1640 };
  assert.deepEqual(middle(whole), [368, 720]);
  assert.deepEqual(
    [4, 6].map((cell) => f2.cams.find((c) => c.cell === cell).name),
    ["F2P06C05", "F2P06C04"],
  );
  assert.equal(elect(whole, f2, PACKED).name, "F2P06C05");
});

test("soundmix: a middle within a 512th of a line reads as on it", () => {
  const { path } = place("AO", "E1", 1);
  const at = (short) => elect({ x: 1422 - short, y: 100, w: 100, h: 40 }, path, PACKED).name;
  assert.deepEqual([1e-9, 1 / 512, 1 / 500].map(at), ["E1P01C02", "E1P01C02", "E1P01C03"]);
});

test("soundmix: a middle is held where the screens are judged, not as the world point it is carried by", () => {
  const { path } = place("AO", "E1", 1);
  const short = { x: 767.9999999999999, y: 120, w: 0, h: 0 };
  assert.equal(worldX(short.x, SPACED), 1023.9999999999999);
  assert.equal(elect(short, path, SPACED).name, "E1P01C04");
  assert.equal(elect({ ...short, x: 768 }, path, SPACED).name, "E1P01C07");
  const above = { x: 2232, y: 359.99999999999994, w: 0, h: 0 };
  assert.equal(worldY(above.y, SPACED), 479.99999999999994);
  assert.equal(elect(above, path, SPACED).name, "E1P01C05");
  assert.equal(elect({ ...above, y: 360 }, path, SPACED).name, "E1P01C04");
});

test("soundmix: the Gaps toggle elects no other, a middle in the slack judged where the packing folds it", () => {
  const { path } = place("AO", "E1", 1);
  const spaced = camAt(3940, 120, 1, PHONE);
  const packed = flipped(spaced, PHONE, SPACED, PACKED);
  assert.deepEqual(middle(viewOf(packed, PHONE)), [1316, 120]);
  assert.equal(elect(viewOf(spaced, PHONE), path, SPACED).name, "E1P01C03");
  assert.equal(elect(viewOf(packed, PHONE), path, PACKED).name, "E1P01C03");
});

test("soundmix: the elected screen is the listener only while it shows in the view", () => {
  const { path } = place("AO", "E1", 1);
  const spaced = camAt(3940, 120, 1, PHONE);
  const packed = viewOf(flipped(spaced, PHONE, SPACED, PACKED), PHONE);
  assert.equal(listener(viewOf(spaced, PHONE), path, SPACED), null);
  assert.equal(listener(packed, path, PACKED).name, "E1P01C03");
  const wide = viewOf(camAt(3940, 120, 0.43, DESKTOP), DESKTOP);
  assert.equal(listener(wide, path, SPACED).name, "E1P01C03");
  assert.equal(listener(packed, { ...path, cams: [] }, PACKED), null);
});

test("soundmix: a middle carried there and back an ulp off a tie is read as on it", () => {
  const { path } = place("AO", "L1", 5);
  const canvas = [1715, 601];
  const first = camAt(2816, -600, 0.0402653184, canvas);
  const there = flipped(first, canvas, SPACED, PACKED);
  const back = flipped(there, canvas, PACKED, SPACED);
  assert.equal(middle(viewOf(back, canvas))[1], -839.9999999999991);
  assert.deepEqual(
    [
      [first, SPACED],
      [there, PACKED],
      [back, SPACED],
    ].map(([cam, layout]) => elect(viewOf(cam, canvas), path, layout).name),
    ["L1P05C01", "L1P05C01", "L1P05C01"],
  );
});

test("soundmix: edge to edge is by the screens' own size, whatever pitch a dataset packs them at", () => {
  const path = { w: 2, h: 1, cams: [{ cell: 0 }, { cell: 1 }] };
  for (const layout of pitches(SYNTH_GEOMETRY)) {
    const x = drawX(290, layout),
      y = drawY(70, layout);
    assert.equal(elect({ x: x - 50, y: y - 20, w: 100, h: 40 }, path, layout).cell, 1);
    assert.equal(listener({ x: x - 50, y: y - 20, w: 100, h: 40 }, path, layout), null);
    assert.equal(listener({ x: x - 200, y: y - 20, w: 400, h: 40 }, path, layout).cell, 1);
  }
});

test("soundmix: no flip of the Gaps toggle elects another screen, over every path from both pitches", () => {
  const STEP = {
    AO: [
      [61.03, 53.07],
      [97.03, 89.07],
    ],
    AE: [
      [61.03, 53.07],
      [37.03, 41.07],
    ],
  };
  let views = 0,
    over = 0;
  for (const g of ["AO", "AE"]) {
    const layouts = pitches(data[g].geometry);
    for (const from of layouts) {
      const to = layouts[from === layouts[0] ? 1 : 0];
      const [sx, sy] = STEP[g][layouts.indexOf(from)];
      const [ox, oy] = from === layouts[0] ? [0, 0] : [-from.winX, -from.winY];
      for (const lvl of data[g].levels)
        for (const path of lvl.paths)
          for (let my = oy - 359.39; my < oy + path.h * from.cellH + 360; my += sy)
            for (let mx = ox - 551.63; mx < ox + path.w * from.cellW + 552; mx += sx) {
              const first = camAt(mx, my, 0.43, DESKTOP);
              const there = flipped(first, DESKTOP, from, to);
              const back = flipped(there, DESKTOP, to, from);
              const view = viewOf(first, DESKTOP);
              const cam = elect(view, path, from);
              views++;
              assert.equal(elect(viewOf(there, DESKTOP), path, to), cam);
              assert.equal(elect(viewOf(back, DESKTOP), path, from), cam);
              const under = cellAt(...middle(view), path, from);
              if (path.cams.some((c) => c.cell === under)) {
                over++;
                assert.equal(cam.cell, under);
              }
              assert.equal(
                listener(view, path, from),
                showing(cam.cell, path, from, view) ? cam : null,
              );
            }
    }
  }
  assert.ok(views > 1000000 && over > 100000, `${views} views, ${over} over a screen`);
});

test("soundmix: the zoom is the effects' gain, whole from the art's own size up and none under the sprites' zoom", () => {
  assert.equal(SPRITE_ZOOM, 0.12);
  assert.deepEqual(
    [0.02, 0.1199, 0.12, 0.25, 0.43, 0.999, 1, 1.25, 4].map(zoomGain),
    [0, 0, 0.12, 0.25, 0.43, 0.999, 1, 1, 1],
  );
});

// a page that plays its sounds, and each thing that stops it with the line said of it, the
// first that holds being the one said
const PLAYING = {
  embedded: false,
  release: false,
  failed: false,
  outdated: false,
  graph: false,
  edit: false,
  objects: true,
  reduced: false,
  animate: true,
  zoom: 1,
};
const LASTING = [
  [{ embedded: true }, "Not played in an embedded map."],
  [{ release: true }, "Only the release the map is built on plays sound."],
];
const PASSING = [
  [
    { failed: true, outdated: true },
    "The map has been updated. Reload the page to hear its sounds.",
  ],
  [{ failed: true }, "A sound file did not load. Switch this off and on to try again."],
  [{ graph: true }, "Silent while the world graph is up."],
  [{ edit: true }, "Silent in edit mode."],
  [{ objects: false }, "Silent while “Objects as themselves” is off."],
  [{ reduced: true }, "Silent while motion is reduced."],
  [{ animate: false }, "Silent while “Animate the objects” is off."],
  [{ zoom: 0.1199 }, "Silent this far zoomed out."],
];

test("soundmix: a page that plays its sounds is given no reason for silence, down to the sprites' zoom and with a file of another format come", () => {
  assert.equal(silence(PLAYING), null);
  assert.equal(silence({ ...PLAYING, outdated: true }), null);
  for (const zoom of [SPRITE_ZOOM, 0.43, 4]) assert.equal(silence({ ...PLAYING, zoom }), null);
});

test("soundmix: an embed and a release are silent, each saying why", () => {
  for (const [stop, line] of LASTING) assert.equal(silence({ ...PLAYING, ...stop }), line);
});

test("soundmix: what stills a page's sounds as it stands says why", () => {
  for (const [stop, line] of PASSING) assert.equal(silence({ ...PLAYING, ...stop }), line);
});

test("soundmix: a press asks of a card's calls as their brains would, each volume rolled where it is a roll and then its pitch as the player settles it, on dice of its own", () => {
  const dice =
    (...bytes) =>
    () => {
      assert.ok(bytes.length, "no roll past the press's own");
      return bytes.shift();
    };
  const hum = { effect: "HintFly", before: [[0, 100]] };
  const circling = { ...hum, routine: "plain", volume: [18, 24], pitch: [-127, 127] };
  const spelling = { ...hum, routine: "pitched", volume: [24, 30], pitch: 0 };
  const tick = { routine: "plain", effect: "RedTick", volume: 35, pitch: 0 };
  assert.deepEqual(pressed([circling], dice(3, 200)), [
    { effect: "HintFly", tick: 0, volume: 21, pitch: 73 },
  ]);
  assert.deepEqual(pressed([tick], dice()), [
    { effect: "RedTick", tick: 0, volume: 35, pitch: null },
  ]);
  assert.deepEqual(
    pressed([spelling, circling], dice(10, 1, 254)),
    [
      { effect: "HintFly", tick: 0, volume: 27, pitch: null },
      { effect: "HintFly", tick: 0, volume: 19, pitch: 127 },
    ],
    "a moment of two calls rolls each in turn, the one at a pitch of none changing no voice",
  );
});

test("soundmix: a press picks an effect the dice pick among several, by the engine's roll ahead of the volume's, a byte after it or the roll before the call, ahead of the pitch's roll", () => {
  const dice =
    (...bytes) =>
    () => {
      assert.ok(bytes.length, "no roll past the press's own");
      return bytes.shift();
    };
  const flap = { routine: "plain", effect: { roll: ["Bat1", "Bat2"] }, volume: [20, 26], pitch: 0 };
  assert.deepEqual(pressed([flap], dice(1, 6)), [
    { effect: "Bat2", tick: 0, volume: 26, pitch: null },
  ]);
  assert.deepEqual(pressed([flap], dice(2, 3)), [
    { effect: "Bat1", tick: 0, volume: 23, pitch: null },
  ]);
  const bite = { ...flap, effect: { of: ["Eating1", "Eating2"] } };
  assert.deepEqual(pressed([bite], dice(3, 5)), [
    { effect: "Eating2", tick: 0, volume: 23, pitch: null },
  ]);
  assert.deepEqual(pressed([{ ...bite, volume: 0, pitch: [-255, 127] }], dice(1, 0, 5)), [
    { effect: "Eating2", tick: 0, volume: 0, pitch: -250 },
  ]);
  const fed = { ...bite, effect: { of: ["Eating1", "Eating2"], parted: 50 }, before: [[0, 100]] };
  assert.deepEqual(
    [49, 50, 100, 150].map((byte) => pressed([fed], dice(byte, 0))[0].effect),
    ["Eating1", "Eating2", "Eating2", "Eating1"],
  );
});

// dice that answer a press's rolls in turn, round and round
const rolls = (dice) => {
  let n = 0;
  return () => dice[n++ % dice.length];
};
// the bytes that bring each roll of a call's to its low end and to its high, in the order its rolls
// take them: the roll that parts two effects and the one between rows, the volume's, a byte naming
// an effect, and the pitch's, a span past a byte taking two, the signed number of the span below and
// above, and a pick of values the byte naming the last
const spanned = ([a, b]) => {
  const span = Math.abs(b - a);
  if (span < 256) return [[0], [span]];
  return [
    [(-span >> 8) & 255, -span & 255],
    [span >> 8, span & 255],
  ];
};
const ranged = (v) => Array.isArray(v) && v[0] !== v[1];
const picks = (values) => [[0], [values.length - 1]];
const ends = ({ effect, before, volume, pitch }) => [
  ...(effect.parted === undefined ? [] : [spanned(before.at(-1))]),
  ...(effect.roll ? [picks(effect.roll)] : []),
  ...[volume].filter(ranged).map(spanned),
  ...(effect.of && effect.parted === undefined ? [picks(effect.of)] : []),
  ...[pitch].filter(ranged).map(spanned),
  ...(pitch?.of ? [picks(pitch.of)] : []),
];
// a shipped body's bytes, each read once
const bodies = new Map();
const bytesOf = (file) => {
  if (!bodies.has(file))
    bodies.set(
      file,
      new Uint8Array(readFileSync(new URL(`../../public/${file}`, import.meta.url))),
    );
  return bodies.get(file);
};
// the SHA-1 of frames as sixteen bits each, the low byte first
const digest = (frames) =>
  createHash("sha1")
    .update(new Uint8Array(frames.buffer, frames.byteOffset, frames.byteLength))
    .digest("hex");
// a voice a press draws: as many frames as it sounds and their digest, each voice drawn once, or none
// for a voice that never ends
const drawnOnce = new Map();
function drawnOf(v) {
  const key = JSON.stringify([v.file, v.pitch, v.adsr1, v.adsr2, v.off]);
  if (!drawnOnce.has(key)) {
    const bytes = bytesOf(v.file);
    const ends = lasting(bytes, v.pitch, v.adsr1, v.adsr2, v.off) !== null;
    const frames = ends ? pressFrames(v, bytes) : null;
    drawnOnce.set(key, frames ? [frames.length, digest(frames)] : [null, null]);
  }
  return drawnOnce.get(key);
}
// each game's index and its banks' files, by the bank
const INDEXES = { AO: pub("sounds_ao.json"), AE: pub("sounds_ae.json") };
const BANKS = Object.fromEntries(
  Object.entries(INDEXES).map(([game, { banks }]) => [
    game,
    Object.fromEntries(Object.entries(banks).map(([bank, file]) => [bank, pub(file)])),
  ]),
);
// what a press plays of every sound of the catalogue in every bank whose file keys one of its calls,
// at the low end of its rolls and, where it rolls, at the high, a line each: its game, type, id and
// bank, the dice, the volume and the pitch each call asks, and the body, rate, sides and send of each
// voice
// a call's hold as a press in a bank holds it: a hold of each place the one number it names for the
// places played through the bank, and a median stroke its number
function heldThrough(game, entry, bank) {
  const keys = data[game].levels.flatMap((lvl) =>
    lvl.paths
      .filter((path) => !isDemoPath(path) && bankOf(INDEXES[game], lvl, path) === bank)
      .map((path) => (path.section ? `${lvl.short} ender` : lvl.short)),
  );
  return (call) => {
    const { hold } = call;
    if (hold === undefined || Number.isInteger(hold)) return call;
    if (Object.hasOwn(hold, "stroke")) return { ...call, hold: hold.stroke };
    const values = new Set(keys.filter((key) => Object.hasOwn(hold, key)).map((key) => hold[key]));
    assert.equal(values.size, 1, `${game} ${entry.id} ${bank}`);
    return { ...call, hold: [...values][0] };
  };
}

function pressLines(cards) {
  const lines = [];
  for (const [game, types] of Object.entries(cards))
    for (const [type, { sounds: entries }] of Object.entries(types))
      for (const entry of entries) {
        const { id } = entry;
        const sounds = INDEXES[game];
        const banks = new Set(
          entry.calls.flatMap(effectsOf).flatMap((effect) => sounds.sounds[effect]?.in ?? []),
        );
        const rolled = entry.calls.flatMap(ends);
        const [low, high] = [0, 1].map((end) => rolled.flatMap((both) => both[end]));
        for (const bank of [...banks].sort())
          for (const dice of rolled.length ? [low, high] : [[0]]) {
            const calls = entry.calls.map(heldThrough(game, entry, bank));
            const asked = pressed(calls, rolls(dice)).map((call) => [
              call.sides ?? call.volume,
              call.pitch,
            ]);
            const request = { sounds, bank: BANKS[game][bank], calls };
            const { level, voices: started } = pressVoices(request, rolls(dice));
            assert.equal(level, PREVIEW_GAIN);
            const voiced = started.map((v) => [
              v.file,
              v.pitch,
              v.adsr1,
              v.adsr2,
              v.off,
              ...drawnOf(v),
              v.left,
              v.right,
              v.wet,
              ...(v.start ? [v.start] : []),
            ]);
            assert.ok(
              voiced.every((v) => v[5] !== null),
              `${game} ${type} ${id} ${bank}: a voice that never ends`,
            );
            lines.push(JSON.stringify([game, type, id, bank, dice, asked, voiced]));
          }
      }
  return lines;
}
const PRESSED = "0df3695fe3e3455db73872ba3423d426863fd054";
// presses chosen for what they exercise, each told as a line above: the hum at either end of its
// rolls, in a bank that plays the long body and in the one that plays the short, a tick sent to the
// reverb and one kept dry, Exoddus's blip, which asks for its row's own volume, a fire held for its
// hold and its release, and Exoddus's claw's hum keyed off at the orb's interval
// prettier-ignore
const PRESSES = [
  ["AO", "HintFly", "circling", "E1SNDFX", [0, 0], [[18, -127]], [["sounds/ao/e65f2a6fe42f.vb", 966, 33023, 57312, null, 16691, "31b1a57031413f9f6d997fb3ab9ad864af14028b", 0.020079340785741806, 0.020079340785741806, true]]],
  ["AO", "HintFly", "circling", "E1SNDFX", [6, 254], [[24, 127]], [["sounds/ao/e65f2a6fe42f.vb", 1080, 33023, 57312, null, 14929, "4e4abe28de65c9df0f7baeaf7152deb0b1f58dd1", 0.0357033871114254, 0.0357033871114254, true]]],
  ["AO", "HintFly", "spelling", "MLSNDFX", [6], [[30, null]], [["sounds/ao/70dce2fd71b6.vb", 1024, 33023, 57312, null, 15521, "890c0580b5abbe2c6abd46a2f7d34ac1bce80ae9", 0.055782727897167206, 0.055782727897167206, true]]],
  ["AO", "UXB", "red", "RFSNDFX", [0], [[35, null]], [["sounds/ao/c26623e8284f.vb", 4096, 33023, 24574, null, 5477, "f123361c2296514dd9911abe2ddb9c52e4333966", 0.047055233269929886, 0.047055233269929886, true]]],
  ["AO", "UXB", "green", "E1SNDFX", [0], [[35, null]], [["sounds/ao/98d040cbc914.vb", 8192, 33023, 24547, null, 3117, "601bc0018401d9da1e07041add0869041c447b27", 0.07592310011386871, 0.07592310011386871, false]]],
  ["AE", "MotionDetector", "laser-stop", "MINES", [0], [[0, null]], [["sounds/ae/546ddd396871.vb", 525, 33023, 24523, null, 28744, "dbd565fa7b4c36179cab738b15334fcb15c10b9d", 0.15498138964176178, 0.15498138964176178, true]]],
  ["AO", "BackgroundAnimation", "its-fires-roar", "E1SNDFX", [0], [[0, -1]], [["sounds/ao/6838df052829.vb", 1020, 33023, 57328, 441000, 797186, "057484ef9d125e404bcbe561f32d65b5a66eb1ef", 0.2618858702480793, 0.2618858702480793, false]]],
  ["AE", "SecurityClaw", "as-it-hums", "BONEWERK", [0], [[55, 700]], [["sounds/ae/bd716604cb49.vb", 262, 33023, 52907, 19110, 28426, "dcd43fd062054c99983e2613b2de3843c056198f", 0.3409590572118759, 0.3409590572118759, true]]],
];

test("soundmix: a press plays each sound of the catalogue in every bank that keys it as the voice law has the call it rolls, its bus at the card's level, as a digest of a line a press", () => {
  const lines = pressLines(pub("soundcards.json"));
  assert.equal(createHash("sha1").update(lines.join("\n")).digest("hex"), PRESSED);
  for (const press of PRESSES) assert.ok(lines.includes(JSON.stringify(press)), press.join(" "));
  // a tone panned off the middle, which no shipped tone is, keeps its two sides apart in a press
  const row = INDEXES.AO.sounds.RedTick;
  const [tone] = tones(row, BANKS.AO.E1SNDFX);
  const bank = {
    bank: "E1SNDFX",
    tones: [{ ...tone, pan: 30 }],
    keys: { [`${row.program}/${row.note}`]: [0] },
  };
  const calls = [{ routine: "plain", effect: "RedTick", volume: 35, pitch: 0 }];
  const [voice] = voices(pressed(calls, rolls([0])), INDEXES.AO, bank);
  assert.ok(voice.left > voice.right);
  const { file, pitch, adsr1, adsr2, left, right, reverb } = voice;
  assert.deepEqual(pressVoices({ sounds: INDEXES.AO, bank, calls }, rolls([0])).voices, [
    { file, pitch, adsr1, adsr2, off: null, rate: 1, left, right, wet: reverb },
  ]);
  // a call whose effect the index carries nowhere voices nothing, whatever the bank's file keys
  const uncarried = {
    ...INDEXES.AO,
    sounds: { ...INDEXES.AO.sounds, RedTick: { ...row, in: [] } },
  };
  assert.deepEqual(pressVoices({ sounds: uncarried, bank, calls }, rolls([0])).voices, []);
});

test("soundmix: a sound the catalogue says the game makes as it makes another presses as that one does, in every bank both are voiced in", () => {
  const banksOf = (game, entry) =>
    new Set(
      entry.calls.flatMap(effectsOf).flatMap((effect) => INDEXES[game].sounds[effect]?.in ?? []),
    );
  const pressOf = (game, entry, bank) =>
    pressVoices(
      {
        sounds: INDEXES[game],
        bank: BANKS[game][bank],
        calls: entry.calls.map(heldThrough(game, entry, bank)),
      },
      rolls([0]),
    ).voices.map((v) => [...drawnOf(v), v.left, v.right, v.wet]);
  const alike = [];
  for (const [game, types] of Object.entries(pub("soundcards.json")))
    for (const [type, { sounds: entries }] of Object.entries(types))
      for (const entry of entries.filter((e) => e.alike)) {
        const other = entries.find((e) => e.id === entry.alike);
        const both = [...banksOf(game, entry)].filter((bank) => banksOf(game, other).has(bank));
        for (const bank of both)
          assert.deepEqual(pressOf(game, entry, bank), pressOf(game, other, bank), bank);
        alike.push(`${game} ${type} ${entry.id} ${both.length}`);
      }
  assert.deepEqual(alike, [
    "AO BirdPortal as-it-opens-to-let-abe-out 11",
    "AO bullet hits-from-behind 10",
    "AO shrykull roars-over 3",
    "AE BirdPortal as-it-opens-to-let-abe-out 13",
    "AE shrykull roars-over 4",
  ]);
});

test("soundmix: a press keys a held call's voices off at its hold and a re-keyed one's at its interval, starts a call's made frames into its moment that many in, each voice drawn at its own pitch with its envelope as far as it sounds", () => {
  const sounds = INDEXES.AO,
    bank = BANKS.AO.E1SNDFX;
  const held = { routine: "plain", effect: "HintFly", volume: 30, pitch: 0, hold: 300 };
  const [voice] = pressVoices({ sounds, bank, calls: [held] }, rolls([0])).voices;
  const [rekeyed] = pressVoices(
    { sounds, bank, calls: [{ ...held, hold: undefined, rekey: 5 }] },
    rolls([0]),
  ).voices;
  const [plain] = pressVoices(
    { sounds, bank, calls: [{ ...held, hold: undefined, tick: 4 }] },
    rolls([0]),
  ).voices;
  assert.deepEqual(
    [voice.off, rekeyed.off, plain.off, voice.rate, plain.start, voice.start ?? null],
    [441000, 7350, null, 1, 5880, null],
  );
  const bytes = bytesOf(voice.file);
  const { pitch, adsr1, adsr2, off } = rekeyed;
  assert.deepEqual(
    [...pressFrames(rekeyed, bytes)],
    [...heard(bytes, pitch, adsr1, adsr2, lasting(bytes, pitch, adsr1, adsr2, off), 0, off)],
  );
  assert.equal(pressFrames(voice, bytes).length, lasting(bytes, pitch, adsr1, adsr2));
  // a body that goes round, which only a key-off ends
  const round = new Uint8Array([0, 6, ...new Array(14).fill(0), 0, 3, ...new Array(14).fill(0)]);
  const looped = { ...voice, pitch: 0x1000, off: null };
  assert.throws(() => pressFrames(looped, round), /never ends/);
  assert.equal(pressFrames({ ...looped, off: 1470 }, round).length, 1484);
  // the longest hold a card may carry, keyed off on every shipped tone that goes round, dies away
  // within the minute a voice is followed for
  const looping = Object.values(BANKS).flatMap((files) =>
    Object.values(files).flatMap(({ tones }) => tones.filter((tone) => tone.repeat)),
  );
  assert.ok(looping.length > 0);
  for (const { adsr1, adsr2 } of looping)
    assert.notEqual(lasting(round, 0x1000, adsr1, adsr2, 1500 * 1470), null, `${adsr1} ${adsr2}`);
});

test("soundmix: a press of a call at two sides plays what the player at two sides keys, and a pitch picked by a byte the value the byte names after the volume's roll", () => {
  const bank = BANKS.AO.E1SNDFX;
  const sided = [{ routine: "sided", effect: "RedTick", left: 90, right: 15, pitch: 0 }];
  assert.deepEqual(pressed(sided, rolls([0])), [
    { effect: "RedTick", tick: 0, volume: 0, pitch: null, sides: [90, 15] },
  ]);
  const [voice] = voices(pressed(sided, rolls([0])), INDEXES.AO, bank);
  const [want] = keyedSides(INDEXES.AO, "RedTick", bank, 90, 15);
  const { rate, left, right } = sounded(want, INDEXES.AO.volume);
  assert.deepEqual(
    [voice.file, voice.rate, voice.left, voice.right],
    [want.file, rate, left, right],
  );
  assert.ok(voice.left > voice.right);
  const said = [
    {
      routine: "pitched",
      effect: "RedTick",
      volume: [110, 127],
      pitch: { of: [200, 328, 456, 584] },
    },
  ];
  assert.deepEqual(
    [
      [5, 6],
      [17, 3],
      [0, 4],
    ].map((dice) => pressed(said, rolls(dice)).map((c) => [c.volume, c.pitch])),
    [[[115, 456]], [[127, 584]], [[110, 200]]],
  );
});

test("soundmix: of several reasons for silence the first is said, the lasting ahead of the passing", () => {
  const reasons = [...LASTING, ...PASSING];
  reasons.forEach(([, line], first) => {
    const page = Object.assign({}, PLAYING, ...reasons.slice(first).map(([stop]) => stop));
    assert.equal(silence(page), line);
  });
});

const set = { anims: { HintFly: sprites.anims.HintFly }, dice: sprites.dice };
const swarm = (seed = 37) => ({
  ...creature(null, "hintfly", { screen: [0, 0], words: [] }, seed),
  x: 180,
  y: 120,
});
// what a frame of the running clock leaves at a tick, of records each with its screen's cell
const frame = (tick, ...held) =>
  new Map(
    held.map(([record, cell]) => [
      record,
      { set, tick, patrolAt: tick, cam: cell === null ? null : { cell } },
    ]),
  );
const HERE = { cell: 5 };
const told = (heard) => heard.map((asked) => [asked.tick, asked.volume, asked.pitch]);
// a swarm at rest through eighty ticks: [tick, volume, pitch] of each asking
const ASKINGS = [
  [1, 18, -107],
  [6, 18, 90],
  [10, 22, -122],
  [15, 18, 123],
  [18, 22, -89],
  [19, 23, 59],
  [21, 18, 30],
  [24, 18, 110],
  [38, 24, -90],
  [39, 23, 113],
  [45, 23, 91],
  [54, 20, 47],
  [57, 20, -2],
  [58, 23, -120],
  [78, 20, -10],
  [80, 19, -85],
];

test("soundmix: each asking is heard once, by a listener on its screen, whatever the passes a tick", () => {
  for (const passes of [1, 2, 3]) {
    const here = swarm(),
      there = swarm(136),
      memo = newMemo(),
      got = [];
    for (let tick = 1; tick <= 80; tick++)
      for (let pass = 0; pass < passes; pass++) {
        const { heard, cut } = hear(frame(tick, [here, 5], [there, 6]), HERE, memo);
        assert.deepEqual(cut, []);
        got.push(...heard);
      }
    assert.deepEqual(told(got), ASKINGS, `${passes} a tick`);
    const [tick, volume, pitch] = ASKINGS[0];
    assert.deepEqual(got[0], { record: here, effect: "HintFly", tick, pitch, volume });
    assert.ok(got.every((asked) => asked.record === here));
  }
});

test("soundmix: a listener on another screen, or none, hears nothing, nor is a record on no screen heard", () => {
  for (const [cell, cam] of [
    [5, { cell: 6 }],
    [5, null],
    [0, null],
    [null, HERE],
    [null, { cell: 0 }],
    [null, null],
  ]) {
    const here = swarm(),
      memo = newMemo();
    for (let tick = 1; tick <= 80; tick++)
      assert.deepEqual(hear(frame(tick, [here, cell]), cam, memo), { heard: [], cut: [] });
  }
});

// the askings heard by passes so many ticks apart, pass by pass
const every = (ticks, upTo = 80) => {
  const here = swarm(),
    memo = newMemo(),
    got = [];
  for (let tick = ticks; tick <= upTo; tick += ticks) {
    const { heard } = hear(frame(tick, [here, 5]), HERE, memo);
    if (heard.length) got.push(heard.map((asked) => asked.tick));
  }
  return got;
};

test("soundmix: a frame come late hears what its brain still holds, the askings of three ticks at most", () => {
  const ticks = ASKINGS.map(([tick]) => tick);
  assert.deepEqual(every(2).flat(), ticks);
  assert.deepEqual(every(3, 81).flat(), ticks);
  assert.deepEqual(
    every(3, 81).filter((heard) => heard.length > 1),
    [
      [19, 21],
      [38, 39],
    ],
  );
  assert.deepEqual(
    every(4).flat(),
    ticks.filter((tick) => tick % 4 !== 1),
  );
  assert.deepEqual(every(40), [
    [38, 39],
    [78, 80],
  ]);
});

test("soundmix: a record new to the pass is heard from every asking its brain still holds", () => {
  const here = swarm(),
    memo = newMemo();
  assert.deepEqual(
    told(hear(frame(19, [here, 5]), HERE, memo).heard),
    ASKINGS.filter(([tick]) => tick === 18 || tick === 19),
  );
  assert.deepEqual(hear(frame(19, [here, 5]), HERE, memo), { heard: [], cut: [] });
});

test("soundmix: a listener that arrives hears nothing an earlier pass passed over", () => {
  const here = swarm(),
    memo = newMemo();
  for (let tick = 1; tick <= 18; tick++)
    assert.deepEqual(hear(frame(tick, [here, 5]), tick % 2 ? null : { cell: 6 }, memo).heard, []);
  assert.deepEqual(told(hear(frame(19, [here, 5]), HERE, memo).heard), [ASKINGS[5]]);
  assert.equal(ASKINGS[5][0], 19);
});

test("soundmix: a record whose generation moved is cut and heard afresh", () => {
  const here = swarm(),
    there = swarm(136),
    memo = newMemo();
  for (let tick = 1; tick <= 30; tick++) hear(frame(tick, [here, 5], [there, 6]), HERE, memo);
  resetScene();
  const first = hear(frame(19, [here, 5], [there, 6]), HERE, memo);
  assert.deepEqual(first.cut, [here, there]);
  assert.deepEqual(
    told(first.heard),
    ASKINGS.filter(([tick]) => tick === 18 || tick === 19),
  );
  assert.deepEqual(hear(frame(19, [here, 5], [there, 6]), HERE, memo), { heard: [], cut: [] });
  assert.deepEqual(told(hear(frame(21, [here, 5], [there, 6]), HERE, memo).heard), [ASKINGS[6]]);
});

test("soundmix: a record the paint no longer steps is cut once, and back is heard from what it still holds", () => {
  const here = swarm(),
    there = swarm(136),
    memo = newMemo();
  for (let tick = 1; tick <= 17; tick++) hear(frame(tick, [here, 5], [there, 6]), HERE, memo);
  assert.deepEqual(hear(frame(18, [there, 6]), HERE, memo), { heard: [], cut: [here] });
  assert.deepEqual(hear(frame(19, [there, 6]), HERE, memo), { heard: [], cut: [] });
  const back = hear(frame(20, [here, 5], [there, 6]), HERE, memo);
  assert.deepEqual(back.cut, []);
  assert.deepEqual(told(back.heard), [ASKINGS[4], ASKINGS[5]]);
  for (let tick = 21; tick <= 30; tick++) hear(frame(tick, [there, 6]), HERE, memo);
  assert.deepEqual(told(hear(frame(40, [here, 5], [there, 6]), HERE, memo).heard), [
    ASKINGS[8],
    ASKINGS[9],
  ]);
});

test("soundmix: a clock stopped and started again replays nothing", () => {
  const here = swarm(),
    memo = newMemo();
  for (let tick = 1; tick <= 19; tick++) hear(frame(tick, [here, 5]), HERE, memo);
  assert.deepEqual(hear(frame(19, [here, 5]), HERE, memo), { heard: [], cut: [] });
  assert.deepEqual(hear(new Map(), HERE, memo), { heard: [], cut: [here] });
  assert.deepEqual(hear(new Map(), HERE, memo), { heard: [], cut: [] });
  assert.deepEqual(hear(frame(19, [here, 5]), HERE, memo), { heard: [], cut: [] });
  assert.deepEqual(hear(frame(20, [here, 5]), HERE, memo), { heard: [], cut: [] });
  assert.deepEqual(told(hear(frame(21, [here, 5]), HERE, memo).heard), [ASKINGS[6]]);
  assert.deepEqual(told(hear(frame(19, [swarm(), 5]), HERE, newMemo()).heard), [
    ASKINGS[4],
    ASKINGS[5],
  ]);
});

test("soundmix: a tick asked behind the run replays nothing", () => {
  const here = swarm(),
    memo = newMemo();
  for (let tick = 1; tick <= 24; tick++) hear(frame(tick, [here, 5]), HERE, memo);
  assert.deepEqual(hear(frame(19, [here, 5]), HERE, memo), { heard: [], cut: [] });
  assert.deepEqual(hear(frame(24, [here, 5]), HERE, memo), { heard: [], cut: [] });
});

test("soundmix: a record that sounds nothing is neither heard nor cut, and a patrol is asked at the patrols' tick", () => {
  const plain = { anim: "HintFly", x: 0, y: 0 },
    walker = swarm(),
    memo = newMemo();
  walker.cycle.patrol = true;
  const asked = (patrolAt) =>
    new Map([
      [plain, { set, tick: 50, patrolAt, cam: HERE }],
      [walker, { set, tick: 50, patrolAt, cam: HERE }],
    ]);
  const first = hear(asked(10), HERE, memo);
  assert.deepEqual([told(first.heard), first.cut], [[ASKINGS[2]], []]);
  assert.equal(ASKINGS[2][0], 10);
  assert.deepEqual(hear(asked(null), HERE, memo), { heard: [], cut: [walker] });
  assert.deepEqual(hear(new Map(), HERE, memo), { heard: [], cut: [] });
});

// a record with no brain whose update asks for the hum on every third tick, louder by the tick
ASKS.toll = (r, set, T) => (T % 3 ? null : { effect: "HintFly", volume: 20 + T, pitch: 0 });
const toll = () => ({ anim: "HintFly", x: 0, y: 0, cycle: { kind: "toll" } });

test("soundmix: a record with no brain is heard and cut as a brain's is", () => {
  const here = toll(),
    memo = newMemo();
  const pass = (tick) => hear(frame(tick, [here, 5]), HERE, memo);
  assert.deepEqual(pass(2), { heard: [], cut: [] });
  assert.deepEqual(pass(4).heard, [
    { record: here, effect: "HintFly", tick: 3, pitch: null, volume: 23 },
  ]);
  assert.deepEqual(pass(5), { heard: [], cut: [] }, "an asking that still stands is heard once");
  assert.deepEqual(told(pass(13).heard), [[12, 32, null]], "a frame come late hears three ticks");
  resetScene();
  const again = pass(4);
  assert.deepEqual(
    [again.cut, told(again.heard)],
    [[here], [[3, 23, null]]],
    "a scene started over",
  );
  assert.deepEqual(hear(new Map(), HERE, memo), { heard: [], cut: [here] }, "no longer stepped");
  assert.deepEqual(hear(frame(6, [toll(), 6]), HERE, newMemo()).heard, [], "on another screen");
});

// a brain that asks the player for what its record lists under each tick: [effect, volume, pitch]
BRAINS.script = (st, now, rnd) => {
  for (const [effect, volume, to] of st.p[st.tick] ?? []) play(st, rnd, effect, volume, to ?? 0);
};

test("soundmix: the askings of one tick are heard in their order, those of an effect with no test left out", () => {
  const script = creature(null, "script", {
    2: [
      ["HintFly", 30, 7],
      ["Bell", 99, 5],
      ["HintFly", 0, null],
    ],
    3: [["HintFly", 127, -3]],
  });
  const memo = newMemo();
  const asked = (tick) =>
    new Map([[script, { set: { anims: {}, dice: [] }, tick, patrolAt: tick, cam: HERE }]]);
  assert.deepEqual(hear(asked(1), HERE, memo).heard, []);
  assert.deepEqual(hear(asked(3), HERE, memo).heard, [
    { record: script, effect: "HintFly", tick: 2, pitch: 7, volume: 30 },
    { record: script, effect: "HintFly", tick: 2, pitch: null, volume: 0 },
    { record: script, effect: "HintFly", tick: 3, pitch: -3, volume: 127 },
  ]);
});

const SETS = { AO: sprites, AE: pub("sprites_ae.json") };
for (const g of ["AO", "AE"]) {
  const lg = g.toLowerCase();
  armFieldData(g, pub(`field_types_${lg}.json`), pub(`enum_labels_${lg}.json`));
}
setMessages({ AO: pub("messages_ao.json"), AE: pub("messages_ae.json") });
// a path as a frame of the running clock leaves it: every record its objects are drawn as, in the
// path's order, each with its object's place in the path and the camera its anchor lies on
function shipped(g, short, id) {
  const { lvl, path } = place(g, short, id);
  const records = path.tlvs.flatMap((t, at) =>
    spriteDraws(data[g], lvl, path, t, SETS[g]).map((record) => ({
      record,
      at,
      cam: worldCam(Math.trunc(record.x), Math.trunc(record.y), path, data[g].geometry),
    })),
  );
  const frame = (tick, left = () => true) =>
    new Map(
      records
        .filter(left)
        .map(({ record, cam }) => [record, { set: SETS[g], tick, patrolAt: tick, cam }]),
    );
  return { records, frame, cam: (name) => path.cams.find((c) => c.name === name) };
}
// what a listener on a screen hears of such a path through so many ticks, a pass a tick: each
// asking as its tick, its effect's first letter and its object's place, in the order heard
function heardOn(way, name, ticks, left) {
  const memo = newMemo(),
    out = [];
  for (let tick = 1; tick <= ticks; tick++)
    for (const asked of hear(way.frame(tick, left), way.cam(name), memo).heard) {
      const { at } = way.records.find(({ record }) => record === asked.record);
      out.push(`${asked.tick}${asked.effect[0]}${at}`);
    }
  return out.join(" ");
}

test("soundmix: of the Mines a screen holds the first the path lists alone is heard, four ticks running of every eight", () => {
  // To the Board Room: a UXB at 80 and ten Mines from 81 on one screen, six from 58 on the next
  const boardRoom = shipped("AO", "R6", 6);
  assert.equal(
    heardOn(boardRoom, "R6P06C04", 25),
    "3R80 6R81 7R81 8R81 9R81 14R81 15R80 15R81 16R81 17R81 22R81 23R81 24R81 25R81",
  );
  assert.equal(heardOn(boardRoom, "R6P06C05", 17), "6R58 7R58 8R58 9R58 14R58 15R58 16R58 17R58");
  // Zulag 13's seventeen on one screen, from 8
  const zulag = shipped("AE", "BR", 20);
  assert.equal(heardOn(zulag, "BRP20C12", 17), "6R8 7R8 8R8 9R8 14R8 15R8 16R8 17R8");
  // with the first of a screen's not among what a paint stepped, the next is its first
  const less = ({ at }) => at !== 81 && at !== 82;
  assert.equal(heardOn(boardRoom, "R6P06C04", 9, less), "3R80 6R83 7R83 8R83 9R83");
});

test("soundmix: a Mine is the first of its own screen wherever the path lists it, one on no screen is none's, and what a Mine asked unheard is not heard once it is the first", () => {
  const mines = { anims: { Mine: sprites.anims.Mine }, dice: [] };
  const mine = () => ({ anim: "Mine", x: 0, y: 0, frame: 0, cycle: { kind: "mine", game: "AO" } });
  const [off, a, b, c] = [mine(), mine(), mine(), mine()];
  const names = new Map([off, a, b, c].map((record, n) => [record, "oabc"[n]]));
  const stood = (tick, ...held) =>
    new Map(
      held.map(([record, cell]) => [
        record,
        { set: mines, tick, patrolAt: tick, cam: cell === null ? null : { cell } },
      ]),
    );
  const through = (from, to, cell, memo, ...held) => {
    const out = [];
    for (let tick = from; tick <= to; tick++) {
      const { heard, cut } = hear(stood(tick, ...held), { cell }, memo);
      out.push(...heard.map((asked) => `${asked.tick}${names.get(asked.record)}`));
      out.push(...cut.map((record) => `cut ${names.get(record)}`));
    }
    return out.join(" ");
  };
  const all = [
    [off, null],
    [a, 5],
    [b, 5],
    [c, 6],
  ];
  assert.equal(through(1, 9, 5, newMemo(), ...all), "6a 7a 8a 9a");
  assert.equal(through(1, 9, 6, newMemo(), ...all), "6c 7c 8c 9c");
  assert.equal(through(1, 9, 7, newMemo(), ...all), "");
  const memo = newMemo();
  assert.equal(through(1, 9, 5, memo, ...all), "6a 7a 8a 9a");
  assert.equal(through(10, 17, 5, memo, [off, null], [b, 5], [c, 6]), "cut a 14b 15b 16b 17b");
});

test("soundmix: a UXB's tick is heard on its own screen, the tick of the light coming on", () => {
  // Block 2 Worker Camps' five on one screen, each a pattern of 2, and three two screens along
  const camps = shipped("AE", "BA", 5);
  assert.equal(
    heardOn(camps, "BAP05C08", 27),
    "3R178 3R179 3R180 3R181 3R182 15G178 15G179 15G180 15G181 15G182 27R178 27R179 27R180 27R181 27R182",
  );
  assert.equal(heardOn(camps, "BAP05C10", 15), "3R139 3R140 3R141 15G139 15G140 15G141");
  // the Trial of the Swinging Boulder's three, each a pattern of 123
  const trial = shipped("AO", "F2", 3);
  assert.equal(
    heardOn(trial, "F2P03C05", 39),
    "3G14 3G15 3G16 15R14 15R15 15R16 27R14 27R15 27R16 39G14 39G15 39G16",
  );
  const [heard] = hear(trial.frame(3), trial.cam("F2P03C05"), newMemo()).heard;
  assert.deepEqual(
    { ...heard, record: null },
    { record: null, effect: "GreenTick", tick: 3, pitch: null, volume: 35 },
  );
});

test("soundmix: an LCD screen's ticks are heard on its own screen, at no volume, which asks for its row's own", () => {
  // a screen's level, path, place and camera, the ticks heard and the last they are heard through
  for (const [g, short, id, at, name, ticks, last] of [
    ["AO", "R1", 15, 3, "R1P15C01", "12 17 27 32 38 43 51 56", 60],
    ["AE", "MI", 1, 19, "MIP01C09", "33 46 53 66 73 80 86 93 100", 100],
  ]) {
    const way = shipped(g, short, id);
    const want = ticks
      .split(" ")
      .map((tick) => `${tick}L${at}`)
      .join(" ");
    assert.equal(heardOn(way, name, last), want, name);
    const memo = newMemo();
    const heard = [];
    for (let tick = 1; tick <= last; tick++)
      heard.push(...hear(way.frame(tick), way.cam(name), memo).heard);
    assert.ok(
      heard.every((asked) => asked.volume === 0 && asked.pitch === null),
      name,
    );
  }
});

test("soundmix: a motion detector's blip is heard on its own screen, at no volume, as its laser comes to rest", () => {
  // the Stockyards' one of a screen and three of another, sweeps of 99, 127, 128 and 58 steps
  const yards = shipped("AO", "E1", 6);
  assert.equal(heardOn(yards, "E1P06C04", 216), "100M24 216M24");
  assert.equal(heardOn(yards, "E1P06C01", 134), "59M73 128M71 129M72 134M73");
  // the Brewery's one, of 138
  const brewery = shipped("AE", "BR", 3);
  assert.equal(heardOn(brewery, "BRP03C10", 139), "139M14");
  const [heard] = hear(brewery.frame(139), brewery.cam("BRP03C10"), newMemo()).heard;
  assert.deepEqual(
    { ...heard, record: null },
    { record: null, effect: "MenuNavigation", tick: 139, pitch: null, volume: 0 },
  );
});

test("soundmix: each screen of a path hears what ticks on it and nothing of another's", () => {
  // Free-Fire Zone IV Revisited: three detectors on one screen, three and two Mines on another,
  // and a hint fly on a third
  const zone = shipped("AO", "E2", 4);
  assert.equal(heardOn(zone, "E2P04C06", 60), "20M3 55M4 56M3 59M9");
  assert.equal(
    heardOn(zone, "E2P04C03", 33),
    "6R30 7R30 8R30 9R30 14R30 15R30 15M32 16R30 17R30 21M24 22R30 23R30 24R30 25R30 30R30 31R30 32R30 33M23 33R30",
  );
  assert.match(heardOn(zone, "E2P04C02", 60), /^(\d+H53 )+\d+H53$/);
});
