import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { SOUNDS } from "../../public/js/engine/brains.js";
import { audible, heardAs } from "../../public/js/engine/hearing.js";
import "../../public/js/engine/motion.js"; // the cycles' statements

const site = new URL("../../public/", import.meta.url);
const hum = { effect: "HintFly", tick: 7, volume: 22, pitch: -89 };

test("hearing: a hint fly's sound is handed whole to a listener on its own screen", () => {
  assert.deepEqual(heardAs(hum, 5, 5), { volume: 22 });
  assert.deepEqual(heardAs({ ...hum, volume: 0 }, 0, 0), { volume: 0 });
});

test("hearing: a listener on another screen hears none of it", () => {
  for (const listener of [4, 6, 0, 11]) assert.equal(heardAs(hum, 5, listener), null);
});

test("hearing: a sound on no screen is heard by none, and no screen hears any", () => {
  assert.equal(heardAs(hum, null, 5), null);
  assert.equal(heardAs(hum, 5, null), null);
  assert.equal(heardAs(hum, null, null), null);
});

test("hearing: an effect whose calls have no test here is not heard, and is said to be inaudible", () => {
  for (const effect of ["SligShoot", "constructor", ""]) {
    assert.equal(heardAs({ ...hum, effect }, 5, 5), null, effect);
    assert.equal(audible(effect), false, effect);
  }
  assert.equal(audible(hum.effect), true);
});

test("hearing: a tick, an LCD screen's sound and a motion detector's are each handed whole to a listener on their own screen, and to none on another", () => {
  for (const [effect, volume] of [
    ["GreenTick", 35],
    ["RedTick", 35],
    ["LCDScreen", 0],
    ["LCDScreen", 13],
    ["MenuNavigation", 0],
    ["MenuNavigation", 50],
  ]) {
    const shot = { effect, tick: 3, volume, pitch: null };
    assert.deepEqual(heardAs(shot, 7, 7), { volume }, effect);
    for (const listener of [6, 8, 0, null]) assert.equal(heardAs(shot, 7, listener), null, effect);
    assert.equal(heardAs(shot, null, 7), null, effect);
    assert.equal(audible(effect), true, effect);
  }
});

test("hearing: an asking made for an object at half scale is handed on as one, on its own screen alone", () => {
  const shot = { effect: "MenuNavigation", tick: 3, volume: 0, pitch: null, half: true };
  assert.deepEqual(heardAs(shot, 7, 7), { volume: 0, half: true });
  assert.equal(heardAs(shot, 7, 8), null);
  assert.deepEqual(heardAs({ ...shot, half: false }, 7, 7), { volume: 0 });
});

test("hearing: an asking at two sides is handed on at them, on its own screen alone", () => {
  const shot = { effect: "sligmove/2", tick: 3, pitch: null, sides: [60, 55] };
  assert.deepEqual(heardAs(shot, 7, 7), { sides: [60, 55] });
  assert.deepEqual(heardAs({ ...shot, half: true }, 7, 7), { sides: [60, 55], half: true });
  assert.equal(heardAs(shot, 7, 8), null);
});

// every effect a brain or a cycle states
const STATED = new Set(
  Object.values(SOUNDS).flatMap((held) =>
    Object.values(held).flatMap(({ effect }) => effect.roll ?? effect.of ?? [effect]),
  ),
);

test("hearing: every effect a brain or a cycle states is heard on its own screen, and of the effects an index carries no other is heard", () => {
  assert.ok(STATED.size);
  for (const effect of STATED) assert.notEqual(heardAs({ ...hum, effect }, 3, 3), null, effect);
  const indexes = readdirSync(site).filter((f) => /^sounds_[a-z]{2}\.json$/.test(f));
  assert.ok(indexes.length);
  for (const f of indexes)
    for (const effect of Object.keys(JSON.parse(readFileSync(new URL(f, site), "utf8")).sounds))
      assert.equal(audible(effect), STATED.has(effect), `${f} ${effect}`);
});
