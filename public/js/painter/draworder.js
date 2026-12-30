// The pictures a frame draws, in the order it paints them.
// Importable in bare Node: no DOM.

import { markerShown } from "../config.js";
import { resolveEffects } from "../engine/motion.js";
import { ticksOf } from "./placement.js";

// back to front by layer and, within a layer, the later-constructed under the earlier
const backToFront = (a, b) =>
  a.picture.layer - b.picture.layer || b.order - a.order || a.part - b.part || a.above - b.above;

// the records of the objects shown and what their brains give off, on layers of its own, a strip
// under the record that holds it. Where a record draws nothing itself, its effects are what its
// object is pointed at (`body`), but for those that fly free of it
export function drawList(f) {
  const { sprites, set } = f.scene;
  const list = [];
  let order = 0;
  for (const [t, recs] of sprites) {
    if (!markerShown(t)) continue;
    order++;
    recs.forEach((r, part) => {
      list.push({ picture: r, t, order, part, above: 0 });
      if (r.cycle?.kind !== "brain") return;
      const body = r.anim === null && !r.cycle.free;
      resolveEffects(r, set, ...ticksOf(f, t)).forEach((e, i) => {
        const above = e.kind === "strip" ? -1 : i + 1;
        list.push({ picture: e, t, order, part, above, effect: true, body });
      });
    });
  }
  return list.sort(backToFront);
}
