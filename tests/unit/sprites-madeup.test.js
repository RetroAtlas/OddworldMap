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

// animations a rule names for a state or a level no placed object is in, which the sheets do not
// carry; one leaves the list with the disc build that draws it
const UNSHEETED = {
  AO: [
    "LiftTopWheel_Lines", // a lift's pulley in the Monsaic Lines
    "Swinging_Ball_Fast", // a swinging ball set to another speed
    "Swinging_Ball_Slow",
  ],
  AE: [
    "Mudokon_Idle@BlindMud", // a blind Mudokon set to stand
  ],
};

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

test("made up: every record a rule draws of an object with a field set to another value its game labels, a switch on the always-on id or its level another's names an animation the sidecar carries, but those listed as not on the sheets", () => {
  for (const g of GAMES) assert.deepEqual([...sweep(g).unsheeted].sort(), UNSHEETED[g], g);
});

test("made up: every animation listed as one only an edit reaches is drawn by a made-up record, or given off by its brain", () => {
  for (const g of GAMES)
    for (const name of EDIT_REACHED[g])
      assert.ok(sweep(g).names.has(name), `${g}: ${name} is drawn by no made-up record`);
});
