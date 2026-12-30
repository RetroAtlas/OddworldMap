import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveEffects, resolveRecord } from "../../public/js/engine/motion.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { EDIT_REACHED, drawnApart, reshaped, swapped, under } from "./madeup.js";
import { GAMES, data } from "./spriterecords.js";

// what the rules and the brains draw of the objects no level places: each placed object with one
// field set to another value its game labels or a switch to the always-on id, and each of those and
// the placed one under the name of every level that draws its type another way

// long enough for a rolled pause, a fall and a smash
const WINDOW = 600;
// a record less where it stands, to tell a draw another field or level changes
const shape = (r) =>
  JSON.stringify(r, (key, v) =>
    ["world", "near", "stoppers", "lines"].includes(key) ? undefined : v,
  );

const swept = {};
function sweep(g) {
  if (swept[g]) return swept[g];
  const names = new Set(),
    unsheeted = new Set();
  const reach = (recs, set) => {
    for (const r of recs) {
      if (r.anim && !r.anim.startsWith("bg:")) (set.anims[r.anim] ? names : unsheeted).add(r.anim);
      if (!r.cycle || (r.anim && !set.anims[r.anim])) continue;
      for (let T = 0; T <= WINDOW; T++) {
        const shown = resolveRecord(r, set, T);
        if (shown) names.add(shown.name);
        if (r.cycle.kind !== "brain") continue;
        for (const e of resolveEffects(r, set, T)) if (e.kind === "sprite") names.add(e.name);
      }
    }
  };
  for (const lvl of data[g].levels)
    for (const path of lvl.paths)
      for (const t of path.tlvs)
        for (const as of [lvl, ...drawnApart(g, lvl, t)]) {
          const set = under(g, lvl, path, as);
          const placed = spriteDraws(data[g], as, path, t, set);
          if (as !== lvl) reach(placed, set);
          const was = placed.map(shape);
          for (const made of reshaped(g, t)) {
            const recs = spriteDraws(data[g], as, swapped(path, t, made), made, set);
            if (recs.length !== was.length || recs.some((r, k) => shape(r) !== was[k]))
              reach(recs, set);
          }
        }
  return (swept[g] = { names, unsheeted });
}

test("made up: every record a rule draws of an object with a field set to another value its game labels, a switch on the always-on id or its level another's names an animation the sidecar carries", () => {
  for (const g of GAMES) assert.deepEqual([...sweep(g).unsheeted], [], g);
});

test("made up: every animation listed as one only an edit reaches is drawn by a made-up record, or given off by its brain", () => {
  for (const g of GAMES)
    for (const name of EDIT_REACHED[g])
      assert.ok(sweep(g).names.has(name), `${g}: ${name} is drawn by no made-up record`);
});

// [a game, a level, a path and a place of its, the fields set of the object there, the level it is
// drawn under where another's, the animation it draws, the updates the sidecar holds a frame of it]
const STATES = [
  ["AO", "F2", 3, 22, {}, null, "Swinging_Ball_Normal", 2],
  ["AO", "F2", 3, 22, { speed: 1 }, null, "Swinging_Ball_Fast", 1],
  ["AO", "F2", 3, 22, { speed: 2 }, null, "Swinging_Ball_Slow", 3],
  ["AO", "R1", 15, 113, {}, "L1", "LiftTopWheel_Lines", 1],
  ["AE", "MI", 4, 36, { state: 2 }, null, "Mudokon_Idle@BlindMud", 4],
];

test("made up: a swinging ball set fast or slow, a lift drawn as the Monsaic Lines draw one and a blind Mudokon set to stand each draw an animation of their own, held as the sidecar has it", () => {
  for (const [g, short, id, at, fields, as, name, hold] of STATES) {
    const lvl = data[g].levels.find((l) => l.short === short);
    const path = lvl.paths.find((p) => p.id === id);
    const t = path.tlvs[at];
    const drawn = as ? data[g].levels.find((l) => l.short === as) : lvl;
    const set = under(g, lvl, path, drawn);
    const made = { ...t, fields: { ...t.fields, ...fields } };
    const recs = spriteDraws(data[g], drawn, swapped(path, t, made), made, set);
    assert.ok(
      recs.some((r) => r.anim === name),
      `${g} ${short} P${id} ${t.name}: ${recs.map((r) => r.anim)}`,
    );
    assert.equal(set.anims[name].fps, hold, name);
  }
});

test("made up: a motion detector's laser starts on the right edge and sweeps left for any direction but none", () => {
  for (const [g, short, id, at] of [
    ["AO", "E2", 4, 3],
    ["AE", "MI", 5, 78],
  ]) {
    const lvl = data[g].levels.find((l) => l.short === short);
    const path = lvl.paths.find((p) => p.id === id);
    const t = path.tlvs[at];
    const set = under(g, lvl, path, lvl);
    const starts = (initial_move_direction) => {
      const made = { ...t, fields: { ...t.fields, initial_move_direction } };
      const laser = spriteDraws(data[g], lvl, swapped(path, t, made), made, set).at(-1);
      return [0, 1].map((T) => resolveRecord(laser, set, T).x);
    };
    const step = t.fields.speed / 256;
    assert.deepEqual(starts(0), [t.x1, t.x1 + step], g);
    for (const some of [1, 2, -1])
      assert.deepEqual(starts(some), [t.x2, t.x2 - step], `${g} ${some}`);
  }
});

test("made up: a motion detector's flare stands at its device, Exoddus's less the path's Abe start and at the rect's corner where the record names none", () => {
  const flare = (g, short, id, at, device_x) => {
    const lvl = data[g].levels.find((l) => l.short === short);
    const path = lvl.paths.find((p) => p.id === id);
    const t = path.tlvs[at];
    const made = { ...t, fields: { ...t.fields, draw_flare: 1, device_x, device_y: 160 } };
    const set = { ...under(g, lvl, path, lvl), abe: { [short]: { [id]: [300, 60] } } };
    const [r] = spriteDraws(data[g], lvl, swapped(path, t, made), made, set);
    assert.equal(r.anim, "MotionDetector_Flare", g);
    return { at: [r.x, r.y], corner: [t.x1, t.y1] };
  };
  assert.deepEqual(flare("AO", "E1", 6, 24, 700).at, [700, 160]);
  assert.deepEqual(flare("AE", "MI", 5, 78, 700).at, [400, 100]);
  const unnamed = flare("AE", "MI", 5, 78, 0);
  assert.deepEqual(unnamed.at, unnamed.corner);
});
