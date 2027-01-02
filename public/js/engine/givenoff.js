// What a record's brain has given off at a tick, read back for the painter: each
// picture, run of text, strip, ring, tint, set of polygons or of lines with its place and its layer.
// No DOM, so it stays importable in bare Node.

import { swarmParts } from "./bees.js";
import { boundingRect, rectsMeet } from "./collide.js";
import { burstParts, ringEdges, within } from "./effects.js";
import { brainAt, frameAt } from "./motion.js";
import { angleOf } from "./patrolkit.js";

// the way a strip's half-clear quads are skewed: back where its last point lies left of its first
function leanOf(pts) {
  const [[x0, y0], [x1, y1]] = [pts[0], pts.at(-1)];
  const turn = angleOf((y0 - y1) * 65536, (x1 - x0) * 65536);
  return turn > 64 && turn < 192 ? -1 : 1;
}

// what a record's brain has given off at a tick, each with its place and layer, and with its age in
// ticks but for what the record's own object draws
export function resolveEffects(r, set, tick, patrolAt = tick) {
  const cy = r.cycle;
  if (!cy || cy.kind !== "brain" || (cy.patrol && patrolAt === null)) return [];
  const at = cy.patrol ? patrolAt : tick;
  const st = brainAt(r, set, at).state;
  const out = [];
  for (const p of st.fx) {
    if (p.kind === "sprite" || p.kind === "fly") {
      const a = set.anims[p.anim];
      if (!a || (p.born !== undefined && p.born > at)) continue;
      // a fly is a bare sprite showing the frame its hint's animation stands on
      const fly = p.kind === "fly";
      const frame = fly ? frameAt(a, at) : frameAt(a, at - p.born + 1);
      // one that goes with its screen is drawn in the frames whose bounding rect meets it
      if (p.win && !rectsMeet(boundingRect(a.frames[frame], p.x, p.y, p.scale, false), p.win))
        continue;
      out.push({
        kind: "sprite",
        anim: a,
        name: p.anim,
        frame,
        x: p.x,
        y: p.y + (p.lift ?? 0),
        scale: p.scale,
        layer: p.layer,
        blend: p.blend,
        rgb: p.rgb,
        cam: p.cam ?? null,
        bare: fly,
        age: fly ? null : at - p.born,
      });
    } else if (p.kind === "leaf" || p.kind === "rock") {
      // drawn in the frames whose bounding rect meets its screen, but for one its object draws itself
      const a = set.anims[p.anim];
      if (!a || p.born > at) continue;
      const frame = frameAt(a, at - p.born + 1);
      const x = p.x / 65536,
        y = p.y / 65536;
      if (!p.placed && !rectsMeet(boundingRect(a.frames[frame], x, y, p.scale, false), p.win))
        continue;
      out.push({
        kind: "sprite",
        anim: a,
        name: p.anim,
        frame,
        x,
        y: y + p.lift,
        scale: p.scale,
        layer: p.layer,
        blend: 0,
        rgb: p.rgb,
        cam: p.cam,
        age: p.placed ? null : at - p.born,
      });
    } else if (p.kind === "burst" || p.kind === "swarm") {
      // the pieces of one and the bees of the other all draw its own frame
      const a = set.anims[p.anim];
      if (!a || p.born > at) continue;
      const frame = frameAt(a, at - p.born + 1);
      for (const q of p.kind === "burst" ? burstParts(p) : swarmParts(p))
        out.push({
          kind: "sprite",
          anim: a,
          name: p.anim,
          frame,
          x: q.x,
          y: q.y,
          scale: q.scale,
          layer: p.layer,
          blend: 0,
          semi: p.semi,
          rgb: p.rgb,
          cam: p.cam,
          copy: q.copy,
          age: p.placed ? null : at - p.born,
        });
    } else if (p.kind === "z") {
      if (p.born > at) continue;
      out.push({
        kind: "z",
        x: p.x,
        y: p.y,
        scale: p.scale,
        rgb: p.rgb,
        burst: p.state === "burst",
        layer: p.layer,
        age: at - p.born,
      });
    } else if (p.kind === "spark") {
      if (p.born > at || !p.seen) continue;
      out.push({
        kind: "lines",
        x: p.x,
        y: p.y,
        scale: p.scale,
        segs: p.segs,
        layer: p.layer,
        age: at - p.born,
      });
    } else if (p.kind === "ring") {
      // drawn while its point is on its screen
      const { x, y, rgb, cam, win, born } = p;
      if (born > at || !within(win, Math.trunc(x), Math.trunc(y)) || !rgb.some(Boolean)) continue;
      out.push({ kind: "ring", x, y, rgb, edges: ringEdges(p), layer: 39, cam, age: at - born });
    }
  }
  if (st.text) out.push({ ...st.text, layer: r.layer });
  if (st.strip) out.push({ ...st.strip, layer: r.layer, lean: leanOf(st.strip.pts) });
  if (st.faces) out.push({ kind: "faces", ...st.faces, layer: r.layer });
  // a colour added over the whole of the screen it names
  if (st.tint) out.push({ kind: "tint", x: st.tint.cam.x, y: st.tint.cam.y, ...st.tint });
  return out;
}
