import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  elect,
  hear,
  listener,
  newMemo,
  silence,
  zoomGain,
} from "../../public/js/chrome/soundmix.js";
import { SPRITE_ZOOM } from "../../public/js/config.js";
import { ASKS, resetScene } from "../../public/js/engine/motion.js";
import { BRAINS, play } from "../../public/js/engine/patrolkit.js";
import { armFieldData } from "../../public/js/model/fields.js";
import { drawX, drawY, worldX, worldY } from "../../public/js/model/geometry.js";
import { setMessages } from "../../public/js/model/messages.js";
import { camCenter, cellAt, centerCam, worldCam } from "../../public/js/model/model.js";
import { showing } from "../../public/js/painter/artorder.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { creature } from "./creatures.js";
import { SYNTH_GEOMETRY, pitches } from "./fixtures.js";

const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
// the models' runs the pass is held to, a file tools/pass_trace.py writes
const RUNS = JSON.parse(
  readFileSync(new URL("../fixtures/pass-runs.json", import.meta.url), "utf8"),
);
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
  unheard: false,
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
  [{ unheard: true }, "This browser plays no sound."],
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

test("soundmix: an embed, a release and a browser with no sound are silent, each saying why", () => {
  for (const [stop, line] of LASTING) assert.equal(silence({ ...PLAYING, ...stop }), line);
});

test("soundmix: what stills a page's sounds as it stands says why", () => {
  for (const [stop, line] of PASSING) assert.equal(silence({ ...PLAYING, ...stop }), line);
});

test("soundmix: of several reasons for silence the first is said, the lasting ahead of the passing", () => {
  const reasons = [...LASTING, ...PASSING];
  reasons.forEach(([, line], first) => {
    const page = Object.assign({}, PLAYING, ...reasons.slice(first).map(([stop]) => stop));
    assert.equal(silence(page), line);
  });
});

const set = { anims: { HintFly: sprites.anims.HintFly }, dice: sprites.dice };
const swarm = (seed = RUNS.rest.seed) => ({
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
// a swarm at rest through its ticks: [tick, volume, pitch] of each asking
const ASKINGS = RUNS.askings;

test("soundmix: each asking is heard once, by a listener on its screen, whatever the passes a tick", () => {
  for (const passes of [1, 2, 3]) {
    const here = swarm(),
      there = swarm(136),
      memo = newMemo(),
      got = [];
    for (let tick = 1; tick <= RUNS.rest.ticks; tick++)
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
// the askings of such a list whose effects open on one of some letters
const only = (letters, heard) =>
  heard
    .split(" ")
    .filter((asked) => letters.includes(asked.replace(/\d/g, "")))
    .join(" ");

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
    only("RG", heardOn(camps, "BAP05C08", 27)),
    "3R178 3R179 3R180 3R181 3R182 15G178 15G179 15G180 15G181 15G182 27R178 27R179 27R180 27R181 27R182",
  );
  assert.equal(
    only("RG", heardOn(camps, "BAP05C10", 15)),
    "3R139 3R140 3R141 15G139 15G140 15G141",
  );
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

test("soundmix: a scrubber's two strokes are heard on its own screen, each on its frame of the scrubbing, at no volume and a pitch rolled on dice of the sounds' own", () => {
  // each asking as its tick, its stroke and its pitch
  const strokes = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (/^Clean[12]$/.test(asked.effect) && asked.volume === 0)
          out.push(`${asked.tick}:${asked.effect.at(-1)}:${asked.pitch}`);
    return out.join(" ");
  };
  // Rupture Farms' standing scrubber of a screen, and Block 2 Worker Camps' crouched one
  assert.equal(
    strokes(shipped("AO", "R1", 15), "R1P15C04", 30),
    "2:1:30 7:2:-127 12:1:-98 17:2:-121 22:1:69 27:2:110",
  );
  assert.equal(
    strokes(shipped("AE", "BA", 5), "BAP05C08", 27),
    "4:1:-31 8:2:86 15:1:-99 19:2:-108 26:1:-42",
  );
  // two of Rupture Farms' crouched ones on a screen
  assert.equal(
    strokes(shipped("AO", "R1", 15), "R1P15C11", 40),
    "4:1:61 4:1:-113 8:2:-25 8:2:-103",
  );
});

test("soundmix: a chiseller's stroke is heard on its own screen on the odd ticks of its chisel's last frame, as one at half scale where it works in the background", () => {
  // each asking as its tick and its pitch, with a mark where it is made at half scale
  const chips = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect === "Chisel" && asked.volume === 0)
          out.push(`${asked.tick}:${asked.pitch}${asked.half ? "h" : ""}`);
    return out.join(" ");
  };
  // the Mines' one of a screen, and two of another, one of them in the background
  const mines = shipped("AE", "MI", 1);
  assert.equal(chips(mines, "MIP01C08", 60), "13:-19 25:-14 37:-18 49:20");
  assert.equal(
    chips(mines, "MIP01C33", 60),
    "13:-7h 13:11 25:-47h 25:43 37:-7h 37:-1 49:17h 49:-50",
  );
});

// what a screen hears of some words of a class's routine through so many ticks: each asking as its
// tick, its word and its sides, with its pitch where it is changed to one and a mark where it is made
// at half scale
function routed(routine, words, way, name, ticks) {
  const memo = newMemo(),
    out = [];
  for (let tick = 1; tick <= ticks; tick++)
    for (const asked of hear(way.frame(tick), way.cam(name), memo).heard) {
      const [of, word] = asked.effect.split("/");
      if (of === routine && words.includes(Number(word)) && asked.volume === undefined)
        out.push(
          `${asked.tick}:${word}:${asked.sides.join("/")}${asked.pitch ? `@${asked.pitch}` : ""}${asked.half ? "h" : ""}`,
        );
    }
  return out.join(" ");
}

test("soundmix: a Slig's steps and its turn are heard on its own screen at the two sides its routine plays them at, a step on two frames of its walk and the turn on every tick of it, a Slig in the background's at the sides its routine lowers them to", () => {
  const moves = (...of) => routed("sligmove", [1, 2], ...of);
  // Rupture Farms' one of a screen and the Mines' one, then in the background the Scrabanian
  // Temple's one, one of Rupture Farms' and one of the Mines'
  assert.equal(
    moves(shipped("AO", "R1", 15), "R1P15C10", 170),
    "131:1:50/50 132:1:50/50 133:1:50/50 134:1:50/50 135:1:50/50 136:1:50/50 137:1:50/50 " +
      "138:1:50/50 139:1:50/50 149:2:60/60 158:2:60/60 167:2:60/60",
  );
  assert.equal(
    moves(shipped("AE", "MI", 1), "MIP01C03", 112),
    "92:1:35/35 93:1:35/35 94:1:35/35 95:1:35/35 96:1:35/35 97:1:35/35 98:1:35/35 99:1:35/35 " +
      "100:1:35/35 110:2:55/55",
  );
  assert.equal(
    moves(shipped("AO", "D2", 1), "D2P01C02", 60),
    "19:2:20/20h 28:2:20/20h 37:2:20/20h 46:2:20/20h 55:2:20/20h",
  );
  assert.equal(
    moves(shipped("AO", "R1", 18), "R1P18C10", 80),
    "19:2:20/20h 28:2:20/20h 37:2:20/20h 69:1:16/16h 70:1:16/16h 71:1:16/16h 72:1:16/16h " +
      "73:1:16/16h 74:1:16/16h 75:1:16/16h 76:1:16/16h 77:1:16/16h",
  );
  assert.equal(
    moves(shipped("AE", "MI", 2), "MIP02C21", 75),
    "46:1:23/23h 47:1:23/23h 48:1:23/23h 49:1:23/23h 50:1:23/23h 51:1:23/23h 52:1:23/23h " +
      "53:1:23/23h 54:1:23/23h 64:2:36/36h 73:2:36/36h",
  );
});

test("soundmix: a sleeping Slig's snore is heard on its own screen at the two sides its routine plays it at, in on the frame counter's multiples of sixty and out twenty frames on, a sleeper in the background's at the sides its routine lowers them to", () => {
  const snores = (...of) => routed("sligmove", [4, 5], ...of);
  // Rupture Farms' one of a screen and the Mines' one, then in the background one of the Mines' and
  // three of a screen
  const front = "20:4:60/60 40:5:60/60 80:4:60/60 100:5:60/60";
  assert.equal(snores(shipped("AO", "R1", 15), "R1P15C04", 110), front);
  assert.equal(snores(shipped("AE", "MI", 1), "MIP01C09", 110), front);
  const cells = shipped("AE", "MI", 10);
  assert.equal(snores(cells, "MIP10C19", 110), "20:4:40/40h 40:5:40/40h 80:4:40/40h 100:5:40/40h");
  assert.equal(
    snores(cells, "MIP10C21", 50),
    "20:4:40/40h 20:4:40/40h 20:4:40/40h 40:5:40/40h 40:5:40/40h 40:5:40/40h",
  );
});

test("soundmix: a sleeping crawling Slig's snore is heard on its own screen at the two sides the Slig's routine plays it at, out and then in, 32 frames apart", () => {
  const snores = (...of) => routed("sligmove", [4, 5], ...of);
  // two of a screen of the Barracks and three of another
  assert.equal(
    snores(shipped("AE", "BA", 11), "BAP11C02", 100),
    "24:5:60/60 24:5:60/60 56:4:60/60 56:4:60/60 88:5:60/60 88:5:60/60",
  );
  assert.equal(
    snores(shipped("AE", "BA", 4), "BAP04C08", 60),
    "24:5:60/60 24:5:60/60 24:5:60/60 56:4:60/60 56:4:60/60 56:4:60/60",
  );
});

test("soundmix: a Paramite's turn is heard on its own screen at the two sides and the pitch its routine plays it at, once a turn", () => {
  const turns = (...of) => routed("paramite", [4], ...of);
  // the Paramonian Temple's one of a screen, then three of a screen of Paramite Vault
  assert.equal(
    turns(shipped("AO", "F2", 4), "F2P04C04", 300),
    "71:4:40/40@-520 148:4:40/40@-520 272:4:40/40@-520",
  );
  assert.equal(
    turns(shipped("AE", "PV", 10), "PVP10C06", 200),
    "66:4:40/40@-520 128:4:40/40@-520 138:4:40/40@-520 189:4:40/40@-520 198:4:40/40@-520",
  );
});

test("soundmix: a Slurg's stop is heard on its own screen on the two ticks after it stops, as its timer runs out and as it turns at a bound", () => {
  const stops = (...of) => only("S", heardOn(...of));
  // two of a screen of Necrum that pause together, then two of Mudanchee Vault that turn first
  assert.equal(stops(shipped("AE", "NE", 6), "NEP06C04", 110), "102S78 102S79 103S78 103S79");
  assert.equal(
    stops(shipped("AE", "SV", 3), "SVP03C01", 100),
    "26S14 27S14 30S13 31S13 89S14 90S14 93S13 94S13",
  );
});

test("soundmix: a Scrab's steps, its howl and its shriek are heard on its own screen at the two sides its routine plays them at, a step's one roll for both, Oddysee's howl twice running and Exoddus's once, and a Scrab in the background's at half of them", () => {
  const cries = (...of) => routed("scrab", [0, 6, 8], ...of);
  // the Stockyards' one of a screen, which steps, turns and howls, and the Scrabanian Temple's one
  // in the background
  assert.equal(
    cries(shipped("AO", "E1", 6), "E1P06C04", 67),
    "8:6:41/41@-742 19:6:44/44@-237 23:6:45/45@-444 25:6:41/41@-1002 66:8:110/110@-1925 " +
      "67:8:110/110@-1620",
  );
  assert.equal(
    cries(shipped("AO", "D2", 9), "D2P09C01", 23),
    "8:6:22/22@-237h 13:6:22/22@-444h 18:6:20/20@-1002h 23:6:25/25@-335h",
  );
  // Mudanchee Vault's: one that howls, one that shrieks, and one in the background that howls
  assert.equal(
    cries(shipped("AE", "SV", 14), "SVP14C03", 71),
    "8:6:43/43@-398 19:6:47/47@-687 23:6:41/41@-351 25:6:50/50@-733 71:8:110/110@-1620",
  );
  assert.equal(cries(shipped("AE", "SV", 6), "SVP06C10", 23), "8:6:49/49@-887 23:0:55/55");
  assert.equal(
    cries(shipped("AE", "SV", 6), "SVP06C02", 75),
    "8:6:24/24@-348h 12:6:21/21@-398h 18:6:23/23@-687h 29:6:20/20@-351h 33:6:25/25@-733h " +
      "35:6:20/20@-710h 75:8:55/55@-2150h",
  );
});

test("soundmix: a Greeter's words are heard on its own screen at the two sides the Slig's speech routine plays them at, each Greeter of a screen's once, and one in the background's at two thirds of them", () => {
  const words = (...of) => routed("sligspeak", [0, 1, 2, 3], ...of);
  // FeeCo Depot's two of a screen and one that laughs, then the Brewery's two in the background
  const depot = shipped("AE", "FD", 2);
  assert.equal(words(depot, "FDP02C17", 113), "98:2:100/100@700 113:1:100/100@700");
  assert.equal(words(depot, "FDP02C16", 183), "183:3:100/100@700");
  assert.equal(
    words(shipped("AE", "BR", 19), "BRP19C04", 149),
    "136:0:66/66@700h 149:1:66/66@700h",
  );
});

test("soundmix: a Glukkon's chuckle and its laugh are heard on its own screen at the one volume its speech routine plays them at, FeeCo Depot's and, in the background, the Brewery's alike", () => {
  const words = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect.startsWith("glukspeak/") && asked.pitch === null && !asked.half)
          out.push(`${asked.tick}:${asked.effect.at(-1)}:${asked.volume}`);
    return out.join(" ");
  };
  assert.equal(words(shipped("AE", "FD", 11), "FDP11C07", 240), "37:7:127 220:5:127");
  assert.equal(words(shipped("AE", "BR", 17), "BRP17C15", 160), "19:5:127 155:7:127");
});

test("soundmix: a Glukkon's steps are heard on its own screen at the two sides its routine plays them at, each walk's climbing in pitch from none, and a Glukkon in the background's at the sides its routine lowers them to", () => {
  const steps = (...of) => routed("glukstep", [0], ...of);
  assert.equal(
    steps(shipped("AE", "BA", 11), "BAP11C04", 124),
    "7:0:25/25 11:0:25/25@127 112:0:25/25 116:0:25/25@127 120:0:25/25@254 124:0:25/25@381",
  );
  assert.equal(
    steps(shipped("AE", "BR", 17), "BRP17C15", 147),
    "7:0:8/8h 11:0:8/8@127h 143:0:8/8h 147:0:8/8@127h",
  );
});

test("soundmix: a sleeping Slog's snore is heard on its own screen at the two sides its routine plays it at, on the frame counter's multiples of sixty and again twenty frames on, a sleeper in the background's at the pitch its routine raises it to", () => {
  const snores = (...of) => routed("slog", [10, 11], ...of);
  // the Stockyards' one of a screen and the Brewery's one, then three in the background of a screen
  // of the Mines
  const front = "20:10:70/70 40:11:70/70 80:10:70/70 100:11:70/70";
  assert.equal(snores(shipped("AO", "E1", 4), "E1P04C06", 110), front);
  assert.equal(snores(shipped("AE", "BR", 3), "BRP03C10", 110), front);
  const behind = "20:10:70/70@1524h 20:10:70/70@1524h 20:10:70/70@1524h";
  assert.equal(
    snores(shipped("AE", "MI", 3), "MIP03C05", 50),
    `${behind} ${behind.replaceAll("20:10", "40:11")}`,
  );
});

test("soundmix: a sleeping Fleech's snore is heard on its own screen at the two sides its routine plays it at, in on its sleep's first frame and out on its fifth where the frame counter is a multiple of four, on the ground or hanging, one in the background's at the sides its routine lowers them to", () => {
  const snores = (...of) => routed("fleech", [3, 4], ...of);
  // one hanging in Mudomo Vault, then two on the ground of a screen of Mudanchee Vault and two in the
  // background of another
  assert.equal(
    snores(shipped("AE", "PV", 12), "PVP12C05", 80),
    "4:3:35/35 20:4:35/35 40:3:35/35 56:4:35/35 76:3:35/35",
  );
  const vault = shipped("AE", "SV", 3);
  const ground =
    "4:3:35/35 4:3:35/35 20:4:35/35 20:4:35/35 36:3:35/35 36:3:35/35 52:4:35/35 52:4:35/35";
  assert.equal(snores(vault, "SVP03C01", 60), ground);
  assert.equal(snores(vault, "SVP03C04", 60), ground.replaceAll("35/35", "23/23h"));
});

test("soundmix: a Fleech's crawl and its cry on patrol are heard on its own screen at the two sides its routine plays them at, a crawl's row and its one roll of a volume for both sides rolled anew each loop, and a Fleech in the background's at two thirds of them", () => {
  const cries = (...of) => routed("fleech", [0, 14, 15, 16], ...of);
  // Necrum's one of a screen, which crawls three loops and cries, and Mudanchee Vault's one in the
  // background of a screen
  assert.equal(
    cries(shipped("AE", "NE", 4), "NEP04C03", 48),
    "9:16:75/75@107 16:15:66/66@81 23:16:74/74@-107 47:0:30/30@46 48:0:30/30@-41",
  );
  assert.equal(
    cries(shipped("AE", "SV", 6), "SVP06C02", 38),
    "14:0:20/20@-102h 15:0:20/20@-123h 38:16:52/52@54h",
  );
});

test("soundmix: a Bat's call is heard on its own screen on every third tick of its flight, one of two effects by a roll, at a volume and a pitch rolled anew", () => {
  // each asking of a Bat's as its tick, its effect, its volume and its pitch
  const calls = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect.startsWith("Bat"))
          out.push(`${asked.tick}:${asked.effect}:${asked.volume}@${asked.pitch}`);
    return out.join(" ");
  };
  // Scrabania's one of a screen and the Paramonian Temple's one
  assert.equal(
    calls(shipped("AO", "D1", 1), "D1P01C05", 25),
    "10:Bat2:23@-60 13:Bat1:26@-106 16:Bat2:26@49 19:Bat2:21@107 22:Bat2:26@81 25:Bat1:20@-107",
  );
  assert.equal(
    calls(shipped("AO", "F2", 7), "F2P07C03", 19),
    "10:Bat2:22@60 13:Bat2:21@36 16:Bat2:24@-14 19:Bat1:26@-47",
  );
});

test("soundmix: a sleeper's Z is heard to pop on its sleeper's screen as it bursts, twenty units up, at no volume, a sleeper in the background's as loud", () => {
  const pops = (...of) => only("Z", heardOn(...of));
  // the Zs of a sleeping Slig of Rupture Farms, of its return's three Zzz spawners of a screen and
  // one in the background of the Scrabanian Temple, of a Slig of the Mines, of a Slog and a Zzz
  // spawner of the Brewery, and of three Sligs asleep in the background of a screen of the Mines
  assert.equal(pops(shipped("AO", "R1", 15), "R1P15C04", 150), "61Z78 86Z78 126Z78 144Z78");
  assert.equal(
    pops(shipped("AO", "R2", 11), "R2P11C01", 150),
    "45Z22 52Z23 53Z24 83Z24 111Z23 114Z22 115Z24",
  );
  assert.equal(pops(shipped("AO", "D2", 3), "D2P03C04", 150), "56Z29 94Z29 135Z29");
  assert.equal(pops(shipped("AE", "MI", 1), "MIP01C09", 150), "72Z24 86Z24 122Z24 145Z24");
  const brewery = shipped("AE", "BR", 3);
  assert.equal(pops(brewery, "BRP03C10", 150), "76Z13 83Z13 125Z13");
  assert.equal(pops(brewery, "BRP03C01", 150), "52Z23 111Z23");
  const cells = shipped("AE", "MI", 10);
  assert.equal(pops(cells, "MIP10C21", 100), "67Z1 71Z2 73Z0 82Z1 85Z2 91Z0");
  // two crawling Sligs, a hanging Fleech and the Fleeches of a screen of Necrum, and three crawling
  // Sligs asleep on the always-on panic switch
  assert.equal(
    pops(shipped("AE", "BA", 11), "BAP11C02", 150),
    "65Z72 79Z73 100Z73 113Z72 129Z72 129Z73",
  );
  assert.equal(pops(shipped("AE", "PV", 12), "PVP12C05", 150), "68Z70 97Z70 149Z70");
  assert.equal(
    pops(shipped("AE", "SV", 3), "SVP03C01", 150),
    "65Z17 75Z18 101Z18 109Z17 128Z18 140Z17",
  );
  assert.equal(pops(shipped("AE", "NE", 4), "NEP04C07", 80), "61Z49 61Z51 62Z48 69Z50 77Z52");
  assert.equal(
    pops(shipped("AE", "BA", 4), "BAP04C08", 150),
    "69Z105 77Z104 77Z106 100Z105 100Z106 109Z104 130Z106 132Z104 133Z105",
  );
  const memo = newMemo();
  const heard = [];
  for (let tick = 1; tick <= 100; tick++)
    heard.push(...hear(cells.frame(tick), cells.cam("MIP10C21"), memo).heard);
  assert.ok(
    heard
      .filter((asked) => asked.effect === "ZPop")
      .every((asked) => asked.volume === 0 && asked.pitch === null && !asked.half),
  );
});

test("soundmix: an LCD screen's ticks are heard on its own screen, at no volume, which asks for its row's own", () => {
  // a screen's game, level, path, place and camera, the last tick it is heard through and its ticks
  for (const [g, short, id, at, name, last, ticks] of RUNS.screens) {
    const way = shipped(g, short, id);
    const want = ticks.map((tick) => `${tick}L${at}`).join(" ");
    assert.equal(only("L", heardOn(way, name, last)), want, name);
    const memo = newMemo();
    const heard = [];
    for (let tick = 1; tick <= last; tick++)
      heard.push(...hear(way.frame(tick), way.cam(name), memo).heard);
    assert.ok(
      heard
        .filter((asked) => asked.effect === "LCDScreen")
        .every((asked) => asked.volume === 0 && asked.pitch === null),
      name,
    );
  }
});

test("soundmix: a motion detector's blip is heard on its own screen, at no volume, as its laser comes to rest", () => {
  // the Stockyards' one of a screen and three of another, sweeps of 99, 127, 128 and 58 steps
  const yards = shipped("AO", "E1", 6);
  assert.equal(only("M", heardOn(yards, "E1P06C04", 216)), "100M24 216M24");
  assert.equal(only("M", heardOn(yards, "E1P06C01", 134)), "59M73 128M71 129M72 134M73");
  // the Brewery's one, of 138
  const brewery = shipped("AE", "BR", 3);
  assert.equal(
    heardOn(brewery, "BRP03C10", 139),
    "20s13 40s13 76Z13 80s13 83Z13 100s13 125Z13 139M14",
  );
  const [heard] = hear(brewery.frame(139), brewery.cam("BRP03C10"), newMemo()).heard;
  assert.deepEqual(
    { ...heard, record: null },
    { record: null, effect: "MenuNavigation", tick: 139, pitch: null, volume: 0 },
  );
});

test("soundmix: each screen of a path hears what ticks on it and nothing of another's", () => {
  // Free-Fire Zone IV Revisited: three detectors and a Zzz spawner on one screen, three and two
  // Mines on another, and a hint fly on a third
  const zone = shipped("AO", "E2", 4);
  assert.equal(heardOn(zone, "E2P04C06", 60), "20M3 43Z10 55M4 56M3 59M9");
  assert.equal(
    heardOn(zone, "E2P04C03", 33),
    "6R30 7R30 8R30 9R30 14R30 15R30 15M32 16R30 17R30 21M24 22R30 23R30 24R30 25R30 30R30 31R30 32R30 33M23 33R30",
  );
  assert.match(heardOn(zone, "E2P04C02", 60), /^(\d+H53 )+\d+H53$/);
});
