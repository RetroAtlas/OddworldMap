import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { audible, heardAs } from "../../public/js/engine/hearing.js";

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

// the effects the sidecars carry ahead of the test their calls are heard by
const AHEAD = [];

test("hearing: every effect a sidecar names is heard on its own screen, but for those carried ahead of their test", () => {
  const sidecars = readdirSync(site).filter((f) => /^sounds_[a-z]{2}\.json$/.test(f));
  assert.ok(sidecars.length);
  const named = new Set();
  for (const f of sidecars)
    for (const effect of Object.keys(JSON.parse(readFileSync(new URL(f, site), "utf8")).effects)) {
      named.add(effect);
      if (AHEAD.includes(effect))
        assert.equal(audible(effect), false, `${effect} has its test: it leaves the list`);
      else assert.notEqual(heardAs({ ...hum, effect }, 3, 3), null, `${f} ${effect}`);
    }
  for (const effect of AHEAD) assert.ok(named.has(effect), `no sidecar names ${effect}`);
});
