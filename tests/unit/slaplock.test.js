import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveEffects } from "../../public/js/engine/givenoff.js";
import { resolveRecord } from "../../public/js/engine/motion.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { swapped } from "./madeup.js";
import { allRecords, data, sheets } from "./spriterecords.js";

const set = sheets.AE;
// a placed slap lock with fields of its own, its corner so far down its screen where given
function lock(short, id, place, fields = {}, wy = null) {
  const lvl = data.AE.levels.find((l) => l.short === short);
  const path = lvl.paths.find((p) => p.id === id);
  const t = path.tlvs[place];
  const { worldH, winY } = data.AE.geometry;
  const down = wy === null ? 0 : Math.floor(t.y1 / worldH) * worldH + winY + wy - t.y1;
  const made = { ...t, y1: t.y1 + down, y2: t.y2 + down, fields: { ...t.fields, ...fields } };
  return spriteDraws(data.AE, lvl, swapped(path, t, made), made, set)[0];
}
// the spans of ticks it shakes in, over so many
function shakes(r, ticks = 700) {
  const out = [];
  for (let tick = 1; tick <= ticks; tick++) {
    if (resolveRecord(r, set, tick)?.name !== "SlapLock_Shaking") continue;
    if (out.at(-1)?.[1] === tick - 1) out.at(-1)[1] = tick;
    else out.push([tick, tick]);
  }
  return out;
}
const rings = (r, tick) => resolveEffects(r, set, tick).filter((e) => e.kind === "ring");
// the ticks a ring starts on, over so many
const pulses = (r, ticks = 300) =>
  Array.from({ length: ticks }, (_, i) => i + 1).filter((tick) =>
    rings(r, tick).some((e) => e.age === 0),
  );

test("slap lock: one that holds its ghost shakes for eighteen ticks, first after a short roll and then after a long one each time, where the disc's rolls have it", () => {
  const spans = [
    [31, 48],
    [110, 127],
    [375, 392],
    [641, 658],
  ];
  for (const scale of [0, 1]) assert.deepEqual(shakes(lock("SV", 4, 8, { scale })), spans);
  assert.deepEqual(shakes(lock("NE", 4, 30, { has_ghost: 1 }), 330), [
    [26, 43],
    [201, 218],
    [302, 319],
  ]);
  // none where it holds none, or the tomb's switch of its second has let it go
  for (const fields of [{ has_ghost: 0 }, { target_tomb_id_2: 1 }])
    assert.deepEqual(shakes(lock("SV", 4, 8, fields)), []);
});

test("slap lock: one that gives invisibility pulses a green ring from forty units over its foot on every sixty-fourth of the frame count, ghost or none", () => {
  for (const [fields, scale] of [
    [{}, 1],
    [{ scale: 1 }, 0.5],
    [{ has_ghost: 0, give_invisibility_power_up: 2 }, 1],
  ]) {
    const r = lock("SV", 4, 8, fields);
    assert.deepEqual(pulses(r), [24, 88, 152, 216, 280], JSON.stringify(fields));
    const [ring] = rings(r, 24);
    assert.deepEqual([ring.x, ring.y, ring.rgb], [r.x, r.y - 40 * scale, [0, 190, 0]]);
  }
  assert.deepEqual(pulses(lock("SV", 4, 8, { give_invisibility_power_up: 0 })), []);
  // unseen while that point is over its screen's top, the lock standing all the same
  assert.deepEqual(
    [15, 16].map((wy) => pulses(lock("NE", 4, 30, {}, wy)).length),
    [0, 5],
  );
  assert.ok(resolveRecord(lock("NE", 4, 30, {}, 10), set, 24));
});

test("slap lock: of the fifty-nine placed fifty-three shake and eighteen pulse, none before its time", () => {
  const placed = allRecords("AE").filter(({ t }) => t.name === "SlapLock");
  assert.equal(placed.length, 59);
  const first = placed.map(({ r }) => shakes(r, 60)[0]?.[0] ?? null);
  assert.equal(first.filter(Boolean).length, 53);
  assert.ok(first.every((tick) => tick === null || (tick > 25 && tick < 34)));
  assert.equal(placed.filter(({ r }) => pulses(r, 30).length).length, 18);
});
