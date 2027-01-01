import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord } from "../../public/js/engine/motion.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { swapped } from "./madeup.js";
import { allRecords, data, sheets } from "./spriterecords.js";

const set = sheets.AO;
// a placed Mudokon with fields of its own, its corner so far across its screen where given
function mudokon(short, id, place, fields = {}, wx = null) {
  const lvl = data.AO.levels.find((l) => l.short === short);
  const path = lvl.paths.find((p) => p.id === id);
  const t = path.tlvs[place];
  const { worldW, winX } = data.AO.geometry;
  const across = wx === null ? 0 : Math.floor(t.x1 / worldW) * worldW + winX + wx - t.x1;
  const made = { ...t, x1: t.x1 + across, x2: t.x2 + across, fields: { ...t.fields, ...fields } };
  return spriteDraws(data.AO, lvl, swapped(path, t, made), made, set)[0];
}
// what it shows over the ticks to one, each with the tick and the frame it comes to it in
function shows(r, ticks) {
  const out = [];
  for (let tick = 1; tick <= ticks; tick++) {
    const { name, frame } = resolveRecord(r, set, tick);
    if (name !== out.at(-1)?.[0]) out.push([name, tick, frame]);
  }
  return out;
}

test("ring Mudokon: it says hello once, sixty ticks after its screen loads, and stands from then on, as on the disc", () => {
  const hello = [
    ["Mudokon_Idle", 1, 0],
    ["Mudokon_Speak2", 61, 0],
    ["Mudokon_Idle", 74, 0],
  ];
  for (const [fields, scale] of [
    [{}, 1],
    [{ scale: 1 }, 0.5],
    [{ action: 0 }, 1],
  ]) {
    const r = mudokon("D1", 2, 16, fields);
    assert.deepEqual(shows(r, 900), hello, JSON.stringify(fields));
    assert.equal(r.scale, scale);
  }
});

test("ring Mudokon: one that acts without its password pulls the lever before it as its screen loads, and one that gives its ring stands, which needs Abe", () => {
  const unasked = { give_ring_without_password: 1 };
  assert.deepEqual(shows(mudokon("D1", 2, 16, { ...unasked, action: 0 }), 300), [
    ["Mudokon_LeverUse", 1, 0],
    ["Mudokon_Idle", 19, 0],
  ]);
  for (const action of [1, 2])
    assert.deepEqual(shows(mudokon("D1", 2, 16, { ...unasked, action }), 300), [
      ["Mudokon_Idle", 1, 0],
    ]);
});

test("ring Mudokon: one past its screen's right edge shows only as the hand it raises reaches back over it, as the disc's render draws it", () => {
  const seen = (wx, scale) => {
    const r = mudokon("F1", 7, 22, { scale }, wx);
    return Array.from({ length: 100 }, (_, i) => i + 1).filter((t) => resolveRecord(r, set, t));
  };
  const hand = [63, 64, 65, 66, 67, 68, 69, 70, 71, 72];
  assert.equal(seen(356, 0).length, 100);
  assert.deepEqual(seen(364, 0), hand);
  assert.deepEqual(
    seen(370, 0),
    hand.filter((t) => t < 67 || t > 68),
  );
  assert.deepEqual(seen(376, 0), []);
  assert.deepEqual([seen(356, 1), seen(364, 1)], [hand, []]);
});

test("ring Mudokon: nine of the eleven placed say hello, the two of Rupture Farms' return giving their rings", () => {
  const said = allRecords("AO").filter(({ t }) => t.name === "RingMudokon");
  const silent = said.filter(({ r }) => shows(r, 100).length === 1);
  assert.equal(said.length, 11);
  assert.deepEqual(
    silent.map(({ lvl, path }) => `${lvl.short} P${path.id}`),
    ["R2 P11", "R2 P18"],
  );
});

// the lift's Mudokon on lines of its own, each in units from a corner of a screen of its path, itself
// a hundred units down from that corner and as far across where no other way is given
const CORNER = [4352, 120];
function onFloor(fields, lines, across = 100) {
  const lvl = data.AO.levels.find((l) => l.short === "F1");
  const was = lvl.paths.find((p) => p.id === 2);
  const t = was.tlvs.find((o) => o.name === "LiftMudokon");
  const [x1, y1] = [CORNER[0] + across, CORNER[1] + 100];
  const made = { ...t, x1, y1, x2: x1 + 26, y2: y1 + 36, fields: { ...t.fields, ...fields } };
  const [dx, dy] = CORNER;
  const laid = lines.map(([ax, ay, bx, by, type]) => [ax + dx, ay + dy, bx + dx, by + dy, type]);
  const path = { ...was, tlvs: [made], lines: laid };
  return spriteDraws(data.AO, lvl, path, made, { ...set, links: {} })[0];
}
// whether it stands on a tick where the disc has it, across within a thousandth of a unit of the
// disc's 65,536ths, and down on the row of its floor, its picture five under it
function stands(r, tick, across, row, where = "") {
  const { x, y } = resolveRecord(r, set, tick);
  assert.ok(Math.abs(x - across / 65536) < 1e-3, `${where} at ${tick}: ${x * 65536}`);
  if (row !== undefined) assert.equal(Math.round(y - 5), row, `${where} at ${tick}`);
}

test("lift Mudokon: it walks in as far as its record has it once 120 ticks are out and says hello sixty after it stands, as on the disc", () => {
  const walk = (from, hello) => [
    ["Mudokon_Idle", 1, 0],
    ["Mudokon_WalkBegin", 121, 0],
    ...(from > 122 ? [["Mudokon_Walk", 124, 0]] : []),
    ["Mudokon_Idle", from, 0],
    ["Mudokon_Speak2", hello, 0],
    ["Mudokon_Idle", hello + 13, 0],
  ];
  const r = mudokon("F1", 2, 62);
  assert.deepEqual(shows(r, 900), walk(145, 207));
  for (const [tick, x] of [
    [1, 19791872],
    [122, 19973916],
    [144, 23978884],
    [900, 23978884],
  ])
    stands(r, tick, x);
  // the other way it comes to the floor's edge, and its hello is not put off by that
  const left = shows(mudokon("F1", 2, 62, { start_direction: 1 }), 900);
  assert.deepEqual(left.slice(2, 5), [
    ["Mudokon_Walk", 124, 0],
    ["Mudokon_Idle", 134, 0],
    ["Mudokon_Speak2", 207, 0],
  ]);
  // none to walk is a step begun and given up
  for (const how_far_to_walk of [0, -64])
    assert.deepEqual(shows(mudokon("F1", 2, 62, { how_far_to_walk }), 900), walk(122, 184));
  // held in place with the other walkers, it stands where it is placed
  for (const tick of [1, 200, 400]) {
    const held = resolveRecord(r, set, tick, null);
    assert.deepEqual([held.name, held.x], ["Mudokon_Idle", r.x]);
  }
});

test("lift Mudokon: one that walks in from off its screen shows from where it reaches it, and one that walks off it to where it leaves it, as the disc's render draws it", () => {
  const seen = (across, line) => {
    const r = onFloor({}, [line], across);
    return Array.from({ length: 230 }, (_, i) => i + 1).filter((t) => resolveRecord(r, set, t));
  };
  const [comes, goes] = [seen(-40, [-200, 112, 330, 112, 0]), seen(330, [20, 112, 700, 112, 0])];
  assert.deepEqual([comes[0], comes.length], [124, 107]);
  assert.deepEqual([goes.at(-1), goes.length], [136, 136]);
});

test("lift Mudokon: it follows its floor at the console's own pace, is stopped for good by a wall, and stands at an edge until its way would be walked", () => {
  const slope = [
    [20, 120, 140, 120, 0],
    [140, 120, 200, 150, 0],
    [200, 150, 330, 90, 0],
    [20, 118, 330, 118, 4],
  ];
  // [the fields, [a tick, its place on the disc]...]
  for (const [fields, ...places] of [
    [{}, [131, 294431281, 120], [141, 295987941, 132], [300, 296454939, 136]],
    [{ how_far_to_walk: 150 }, [150, 297388935, 143], [300, 301465351, 128]],
    [{ how_far_to_walk: 60, scale: 1 }, [131, 293564870, 118], [300, 296499423, 118]],
  ]) {
    const r = onFloor(fields, slope);
    for (const [tick, x, row] of places)
      stands(r, tick, x, row + CORNER[1], JSON.stringify(fields));
  }
  const walled = [
    [20, 120, 330, 120, 0],
    [170, 40, 170, 120, 1],
    [60, 120, 60, 40, 2],
    [20, 118, 330, 118, 4],
    [140, 60, 140, 118, 5],
  ];
  for (const [fields, tick, x] of [
    [{ how_far_to_walk: 150 }, 142, 296259120],
    [{ how_far_to_walk: 150, start_direction: 1 }, 141, 289159404],
    [{ how_far_to_walk: 60, scale: 1 }, 140, 294322174],
  ]) {
    const r = onFloor(fields, walled);
    const last = shows(r, 900).at(-1);
    assert.deepEqual(last, ["Mudokon_Idle", tick, 0], JSON.stringify(fields));
    stands(r, 900, x);
  }
  // a wall under the height it feels for one at, half as high in the background, is walked through
  const low = [
    [20, 120, 330, 120, 0],
    [150, 90, 150, 120, 1],
    [200, 40, 200, 120, 1],
    [20, 118, 330, 118, 4],
    [150, 98, 150, 118, 5],
    [180, 90, 180, 118, 5],
  ];
  stands(onFloor({ how_far_to_walk: 150 }, low), 900, 298261604);
  stands(onFloor({ how_far_to_walk: 150, scale: 1 }, low), 900, 296972738);
  // off the floor of its own screen, its hello comes where the walk would have ended
  const edge = mudokon("F1", 2, 62, { how_far_to_walk: 300 });
  assert.deepEqual(shows(edge, 900).slice(2), [
    ["Mudokon_Walk", 124, 0],
    ["Mudokon_Idle", 151, 0],
    ["Mudokon_Speak2", 292, 0],
    ["Mudokon_Idle", 305, 0],
  ]);
  stands(edge, 900, 25253192);
});
