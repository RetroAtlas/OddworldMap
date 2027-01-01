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
