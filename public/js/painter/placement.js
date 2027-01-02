// Where what is drawn of an object lies on the map: the camera it is drawn in, the rect a
// frame fills about its point, the part of a box its camera shows, the box about the whole
// sprite, and the one a wire or an arrow ends in.
// Importable in bare Node: no DOM.

import { poseAt } from "../engine/motion.js";
import { drawX, drawY } from "../model/geometry.js";
import { drawBox } from "../model/model.js";
import { drawnAs } from "./kept.js";

// a camera's window and coordinates for a world point
export function cameraAt(layout, x, y) {
  const cam = {
    wx: Math.floor(x / layout.worldW) * layout.worldW + layout.winX,
    wy: Math.floor(y / layout.worldH) * layout.worldH + layout.winY,
  };
  cam.dx = drawX(cam.wx, layout);
  cam.dy = drawY(cam.wy, layout);
  return cam;
}

// the point a record standing at a point is drawn by: a tiled span's foot, the one of a camera it
// names, else its own
export function standsAt(r, { x, y }) {
  if (r.tile) return [Math.trunc(x), r.tile.bottom - 1];
  if (r.camAt) return [r.camAt.x, r.camAt.y];
  return [Math.trunc(x), Math.trunc(y)];
}

// the camera a record standing at a point is drawn in
export const cameraOf = (r, at, layout) => cameraAt(layout, ...standsAt(r, at));

// the pixel of a camera's window a world point falls on, in draw space, cut toward the window's corner
// from either side of it
export const pixelAt = (cam, x, y) => [
  cam.dx + Math.trunc(x - cam.wx),
  cam.dy + Math.trunc(y - cam.wy),
];

// the rect a frame fills about its point's pixel, as the PlayStation lays its quad and fills it
// short of the right and the bottom edge: the frame's own offset and size scaled, a scaled
// frame's y offset a unit less, every rounding a truncation of v + 0.499, a mirrored frame
// measured back from the point by its offset and size together; a copy of another's frame with
// its offset and size truncated toward zero, each apart; a picture given a size that wide and
// high about the point, or as its frame is scaled where the size is none, whatever its frame's
// offset; a bare sprite whole, with its corner at the point
export function frameRect(frame, r, flip) {
  const [, , , w, h, xoff, yoff] = frame;
  if (r.bare) return { x: 0, y: 0, w, h };
  const s = r.scale;
  const whole = (v) => Math.trunc(r.copy ? v : v + 0.499);
  const back = (off, size) => (r.copy ? -whole(off) - whole(size) : -whole(off + size));
  if (r.size != null) {
    const half = Math.trunc(r.size / 2);
    const [across, down] = [r.size || w * s, r.size || h * s];
    return {
      x: (flip ? back(0, across) : 0) - half,
      y: 0 - half,
      w: whole(across - 1),
      h: whole(down - 1),
    };
  }
  const across = w * s,
    down = h * s,
    dx = xoff * s,
    dy = yoff * s - (r.copy || s === 1 ? 0 : 1);
  return {
    x: flip ? back(dx, across) : whole(dx),
    y: r.flipY ? back(dy, down) : whole(dy),
    w: whole(across - 1),
    h: whole(down - 1),
  };
}

// the texels of a frame that rect shows: all but the last column and row, or the first of a
// mirrored one
export function texelsOf(frame, r, flip) {
  const [, , , w, h] = frame;
  if (r.bare) return { x: 0, y: 0, w, h };
  return { x: flip ? 1 : 0, y: r.flipY ? 1 : 0, w: w - 1, h: h - 1 };
}

// a frame drawn whole at a height, with its rect about the point there and the texels it shows
export const wholeFrame = (frame, r, flip, y) => ({
  y,
  rect: frameRect(frame, r, flip),
  cut: texelsOf(frame, r, flip),
});

// the segments of a tiled record a camera's window shows, in the order they are painted, each as a
// frame drawn whole is. They hang upward from a foot, each under the one below it, the foot first
// brought back by whole segments where it lies past the span's bottom or the window's, and one the
// span ends within is cut a texel for a row whatever its scale
export function segmentsOn(frame, r, y, cam, layout) {
  const { step } = r.tile;
  const { rect, cut } = wholeFrame(frame, r, false, y);
  const top = Math.max(r.tile.top - cam.wy, 0),
    bottom = Math.min(r.tile.bottom - cam.wy, layout.visH);
  const past = Math.trunc(y) - r.tile.bottom;
  let foot = Math.trunc(y) - cam.wy - (past > 0 ? past - (past % step) : 0);
  if (foot > layout.visH) foot = layout.visH + (foot % step);
  const segments = [];
  for (; foot > top; foot -= step) {
    const above = Math.max(top - (foot + rect.y), 0),
      below = Math.max(foot + rect.y + rect.h - bottom, 0);
    const h = rect.h - above - below;
    if (h <= 0) continue;
    segments.unshift({
      y: cam.wy + foot,
      rect: { ...rect, y: rect.y + above, h },
      cut: { ...cut, y: cut.y + above, h: cut.h - above - below },
    });
  }
  return segments;
}

// the part of a box a camera's window shows, or null where it shows none
export function clipBox(b, cam, layout) {
  const x1 = Math.max(b.x, cam.dx),
    y1 = Math.max(b.y, cam.dy),
    x2 = Math.min(b.x + b.w, cam.dx + layout.visW),
    y2 = Math.min(b.y + b.h, cam.dy + layout.visH);
  return x2 <= x1 || y2 <= y1 ? null : { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

// the box about two
export function joinBoxes(a, b) {
  const x = Math.min(a.x, b.x),
    y = Math.min(a.y, b.y);
  return {
    x,
    y,
    w: Math.max(a.x + a.w, b.x + b.w) - x,
    h: Math.max(a.y + a.h, b.y + b.h) - y,
  };
}

// the rect frames fill about their point on average, by area: it stands still while an
// animation plays through them, and a blank frame, a texel wide, has no say in it
function meanRect(frames, r, flip) {
  const mean = { x: 0, y: 0, w: 0, h: 0 };
  let area = 0;
  for (const frame of frames) {
    const rect = frameRect(frame, r, flip);
    const part = rect.w * rect.h;
    area += part;
    for (const k in mean) mean[k] += part * rect[k];
  }
  if (!area) return null;
  for (const k in mean) mean[k] /= area;
  return mean;
}

// the frames of its animation a record may show
function framesOf(r, { anim, seen }) {
  if (r.frozen) return [anim.frames[r.frame]];
  return seen ? anim.frames.filter(seen) : anim.frames;
}

// the box about an object's sprite, its records in the poses handed in, or null where none of
// it shows. It stands still while an animation plays and goes where the records go; a tiled
// record and one standing apart are no part of it, and a creature on patrol between two
// screens keeps the box it would be drawn in
export function bodyBox(recs, poseOf, layout) {
  let body = null;
  for (const r of recs) {
    const pose = r.tile || r.apart ? null : poseOf(r);
    const rect = pose && meanRect(framesOf(r, pose), r, pose.flip);
    if (!rect) continue;
    const cam = cameraOf(r, pose, layout);
    const [px, py] = pixelAt(cam, pose.x, pose.y);
    const box = { x: px + rect.x, y: py + rect.y, w: rect.w, h: rect.h };
    const shown = clipBox(box, cam, layout) ?? (pose.moved ? box : null);
    if (shown) body = body ? joinBoxes(body, shown) : shown;
  }
  return body;
}

// the ticks an object is drawn at: the carried one stands in its first frame
export const ticksOf = ({ scene, held }, t) =>
  t === held?.to ? [0, 0] : [scene.tick, scene.patrolAt];

// the box a wire or an arrow ends in the middle of: the one about the object's sprite where
// that is what is drawn of it, else its marker's
export function endBox(f, t) {
  const { layout, scene, art } = f;
  if (scene && drawnAs(t, scene.sprites, art) === "sprite") {
    const poseOf = (r) => poseAt(r, scene.set, ...ticksOf(f, t));
    const body = bodyBox(scene.sprites.get(t), poseOf, layout);
    if (body) return body;
  }
  return drawBox(t, layout);
}
