import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  elect,
  hear,
  listener,
  newMemo,
  silence,
  soundless,
  zoomGain,
} from "../../public/js/chrome/soundmix.js";
import { SPRITE_ZOOM } from "../../public/js/config.js";
import { ASKS, resetScene } from "../../public/js/engine/motion.js";
import { BRAINS, play } from "../../public/js/engine/patrolkit.js";
import { drawX, drawY, worldX, worldY } from "../../public/js/model/geometry.js";
import { camCenter, cellAt, centerCam } from "../../public/js/model/model.js";
import { showing } from "../../public/js/painter/artorder.js";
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
  unsounded: null,
  release: false,
  failed: false,
  graph: false,
  edit: false,
  objects: true,
  reduced: false,
  animate: true,
  zoom: 1,
};
const LASTING = [
  [{ embedded: true }, "Not played in an embedded map."],
  [{ unsounded: "Abe's Exoddus" }, "Nothing of Abe's Exoddus sounds yet."],
  [{ release: true }, "Only the release the map is built on plays sound."],
];
const PASSING = [
  [{ failed: true }, "A sound file did not load. Switch this off and on to try again."],
  [{ graph: true }, "Silent while the world graph is up."],
  [{ edit: true }, "Silent in edit mode."],
  [{ objects: false }, "Silent while “Objects as themselves” is off."],
  [{ reduced: true }, "Silent while motion is reduced."],
  [{ animate: false }, "Silent while “Animate the objects” is off."],
  [{ zoom: 0.1199 }, "Silent this far zoomed out."],
];

test("soundmix: a page that plays its sounds is given no reason for silence, down to the sprites' zoom", () => {
  assert.equal(soundless(PLAYING), null);
  assert.equal(silence(PLAYING), null);
  for (const zoom of [SPRITE_ZOOM, 0.43, 4]) assert.equal(silence({ ...PLAYING, zoom }), null);
});

test("soundmix: an embed, a game with no sound yet and a release ask for no file, each saying why", () => {
  for (const [stop, line] of LASTING) {
    assert.equal(soundless({ ...PLAYING, ...stop }), line);
    assert.equal(silence({ ...PLAYING, ...stop }), line);
  }
});

test("soundmix: what stills a page's sounds as it stands says why, and asks for its files all the same", () => {
  for (const [stop, line] of PASSING) {
    assert.equal(silence({ ...PLAYING, ...stop }), line);
    assert.equal(soundless({ ...PLAYING, ...stop }), null);
  }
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
