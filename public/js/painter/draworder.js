// The pictures a frame draws, in the order it paints them.
// Importable in bare Node: no DOM.

import { markerShown } from "../config.js";
import { resolveEffects } from "../engine/motion.js";
import { ticksOf } from "./placement.js";

// back to front by layer and, within a layer, as the game's draw list goes: each picture is added
// at its head, so a later object lies under an earlier and an object's later picture under its first
const backToFront = (a, b) =>
  a.picture.layer - b.picture.layer ||
  a.age - b.age ||
  b.order - a.order ||
  b.part - a.part ||
  b.nth - a.nth;

// the age of what stands from the start, over anything given off since
const PLACED = Number.MAX_SAFE_INTEGER;

// the records of the objects shown and what their brains give off, on layers of its own. Where a
// record draws nothing itself, its effects are what its object is pointed at (`body`), but for
// those that fly free of it
export function drawList(f) {
  const { sprites, set } = f.scene;
  const list = [];
  let order = 0;
  for (const [t, recs] of sprites) {
    if (!markerShown(t)) continue;
    order++;
    recs.forEach((r, part) => {
      const by = { t, order, part };
      list.push({ picture: r, ...by, nth: 0, age: PLACED });
      if (r.cycle?.kind !== "brain") return;
      const body = r.anim === null && !r.cycle.free;
      resolveEffects(r, set, ...ticksOf(f, t)).forEach((e, i) =>
        list.push({ picture: e, ...by, nth: i + 1, age: e.age ?? PLACED, effect: true, body }),
      );
    });
  }
  return list.sort(backToFront);
}
