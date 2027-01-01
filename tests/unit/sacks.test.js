import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord } from "../../public/js/engine/motion.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { anim, creature } from "./creatures.js";
import { swapped } from "./madeup.js";
import { GAMES, allRecords, data, sheets } from "./spriterecords.js";

// the ticks a sack comes to each frame it shows through so many
function turns(r, set, ticks) {
  const out = [];
  let was = null;
  for (let tick = 1; tick <= ticks; tick++) {
    const { frame } = resolveRecord(r, set, tick);
    if (frame !== was) out.push([tick, frame]);
    was = frame;
  }
  return out;
}

test("sacks: each frame of the sway stands the two to ten ticks a roll gives as the last one's run out, the first as it is built, where the discs' updates leave them", () => {
  const sack = (seed) => creature("Sway", "sack", null, seed);
  const set = (dice) => ({ anims: { Sway: anim(4, 4, true) }, dice });
  // the ticks a disc's rock sack comes to each frame on, over a table of one byte
  for (const [byte, hold] of [
    [0, 2],
    [3, 5],
    [8, 10],
    [200, 4],
  ]) {
    const want = [0, 1, 2, 3, 0, 1].map((frame, k) => [1 + k * hold, frame]);
    assert.deepEqual(turns(sack(0), set(new Array(256).fill(byte)), 1 + 5 * hold), want, `${byte}`);
  }
  // a roll a frame, from the sack's place in the dice
  const dice = Object.assign(new Array(256).fill(0), { 254: 8, 255: 1, 0: 5 });
  assert.deepEqual(turns(sack(254), set(dice), 21), [
    [1, 0],
    [11, 1],
    [14, 2],
    [21, 3],
  ]);
});

test("sacks: every rock sack and bone bag hangs solid on one layer at either scale and sways by its rolls, and a meat sack by its animation's own hold", () => {
  for (const g of GAMES) {
    const drawn = { RockSack: 0, BoneBag: 0, MeatSack: 0 };
    for (const { lvl, path, t } of allRecords(g)) {
      if (!(t.name in drawn)) continue;
      drawn[t.name]++;
      for (const scale of [0, 1]) {
        const made = { ...t, fields: { ...t.fields, scale } };
        const [r] = spriteDraws(data[g], lvl, swapped(path, t, made), made, sheets[g]);
        const where = `${g} ${t.name}@${t.x1},${t.y1} scale ${scale}`;
        const rolls = t.name !== "MeatSack";
        assert.equal(r.cycle?.brain, rolls ? "sack" : undefined, where);
        assert.equal(r.layer, rolls || !scale ? 27 : 8, where);
        assert.equal(r.semi, !rolls, where);
        assert.equal(r.scale, scale ? 0.5 : 1, where);
      }
    }
    assert.deepEqual(
      drawn,
      {
        AO: { RockSack: 11, BoneBag: 0, MeatSack: 8 },
        AE: { RockSack: 5, BoneBag: 16, MeatSack: 3 },
      }[g],
    );
  }
});
