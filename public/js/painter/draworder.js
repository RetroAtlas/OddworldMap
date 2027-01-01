// The pictures a frame draws, in the order it paints them.
// Importable in bare Node: no DOM.

import { markerShown } from "../config.js";
import { resolveEffects } from "../engine/givenoff.js";
import { layerAt } from "../engine/motion.js";
import { ticksOf } from "./placement.js";

// back to front by layer and, within a layer, as the game's draw list goes: each picture is added
// at its head, so a later object lies under an earlier and an object's later picture under its first
const backToFront = (a, b) =>
  a.layer - b.layer || a.age - b.age || b.order - a.order || b.part - a.part || b.nth - a.nth;

// which of the boxes a point falls in is meant first: one the eye sees, then the smaller, then of
// two as large the one painted over the other
export const meantFirst = (a, b) => b.drawn - a.drawn || a.area - b.area || b.over - a.over;

// the age of what stands from the start, over anything given off since
const PLACED = Number.MAX_SAFE_INTEGER;

// the records of the objects shown and what their brains give off, on layers of its own. Where a
// record draws nothing itself, its effects are what its object is pointed at (`body`), but for
// those that fly free of it. Each says the layer it goes down on and how high in the pile it lies
// (`over`), below zero, for the markers lie over every sprite
export function drawList(f) {
  const { sprites, set } = f.scene;
  const list = [];
  let order = 0;
  for (const [t, recs] of sprites) {
    if (!markerShown(t)) continue;
    order++;
    recs.forEach((r, part) => {
      const by = { t, order, part };
      const ticks = ticksOf(f, t);
      list.push({ picture: r, layer: layerAt(r, set, ...ticks), ...by, nth: 0, age: PLACED });
      if (r.cycle?.kind !== "brain") return;
      const body = r.anim === null && !r.cycle.free;
      resolveEffects(r, set, ...ticks).forEach((e, i) => {
        const age = e.age ?? PLACED;
        list.push({ picture: e, layer: e.layer, ...by, nth: i + 1, age, effect: true, body });
      });
    });
  }
  list.sort(backToFront).forEach((e, i) => (e.over = i - list.length));
  return list;
}
