// The objects as the game draws them: the sprite pass with its layers and clips, the
// LCD glyphs and the effects, one frame at a world anchor, a foreground mask, and
// where a drawn object can be pointed at

import { markerShown } from "../config.js";
import { drawX, drawY } from "../model/geometry.js";
import { drawnAs } from "./kept.js";
import { drawBox, worldCam } from "../model/model.js";
import { resolveEffects, resolveRecord } from "../engine/motion.js";
import {
  cameraAt,
  cameraOf,
  clipBox,
  frameRect,
  joinBoxes,
  pixelAt,
  standsAt,
  ticksOf,
} from "./placement.js";
import { dimmedImg, img } from "./screens.js";
import { artOf, paintedSprites, processedFrame } from "./spriteart.js";

// how far each object on patrol has walked from its mark this frame, so its
// label and edited mark can follow it
export const movedBy = new Map();
// the rectangle each object's sprite was last drawn in, clipped to its camera
export const spriteBoxes = new Map();
// what a frame of the running clock asked each record with, in the path's order, and its camera
export const stepped = new Map();
function noteBox(t, b, cam, layout) {
  const shown = clipBox(b, cam, layout);
  if (!shown) return;
  const about = spriteBoxes.get(t);
  spriteBoxes.set(t, about ? joinBoxes(about, shown) : shown);
}

// what the last frame left, put back after a paint that is no frame of the live view
export function keptBoxes() {
  const walks = [...movedBy],
    boxes = [...spriteBoxes],
    asked = [...stepped];
  return () => {
    movedBy.clear();
    spriteBoxes.clear();
    stepped.clear();
    for (const [t, by] of walks) movedBy.set(t, by);
    for (const [t, box] of boxes) spriteBoxes.set(t, box);
    for (const [r, was] of asked) stepped.set(r, was);
  };
}

// the objects as the game draws them, back to front by layer and, within a
// layer, the later-constructed under the earlier; each clipped to its own
// camera's window, where the game clips too, so a frame reaching past it
// never paints over a neighbouring screen
export function paintSprites(f, dim) {
  const { ctx, data, layout, path } = f;
  const { sprites, set, tick, patrolAt, live } = f.scene;
  movedBy.clear();
  spriteBoxes.clear();
  stepped.clear();
  const recs = [];
  let order = 0;
  for (const [t, list] of sprites) {
    if (!markerShown(t)) continue;
    order++;
    list.forEach((r, k) => recs.push([r, order, k, t]));
  }
  // the carried object stands in its first frame
  if (live)
    for (const [r, , , t] of recs)
      if (t !== f.held?.to) stepped.set(r, { set, tick, patrolAt, cam: null });
  // what the brains give off joins the records, on layers of its own, a strip
  // under the record that holds it; where a record draws nothing itself, its
  // effects are what its object is pointed at, but for those that fly free of it
  const fx = [];
  for (const [r, order, k, t] of recs)
    if (r.cycle?.kind === "brain")
      resolveEffects(r, set, ...ticksOf(f, t)).forEach((e, i) =>
        fx.push([
          e,
          order,
          e.kind === "strip" ? k - 0.5 : k + 1 + i / 1000,
          t,
          true,
          r.anim === null && !r.cycle.free,
        ]),
      );
  recs.push(...fx);
  recs.sort((a, b) => a[0].layer - b[0].layer || b[1] - a[1] || a[2] - b[2]);
  // a foreground mask covers the sprites of every layer below its own and lies
  // under those of its own layer
  const masks = path.cams
    .flatMap((c) => (c.masks ?? []).map(([layer, src]) => [layer, src, c]))
    .sort((a, b) => a[0] - b[0]);
  let m = 0;
  const ae = data.id === "AE";
  for (const [r, , , t, isFx, isBody] of recs) {
    for (; m < masks.length && masks[m][0] <= r.layer; m++) paintMask(f, masks[m], dim);
    if (isFx) {
      const drawn = paintEffect(ctx, layout, set, r, ae, f.view);
      if (drawn && isBody) noteBox(t, drawn.box, drawn.cam, layout);
      continue;
    }
    const shown = resolveRecord(r, set, ...ticksOf(f, t));
    const asked = stepped.get(r);
    if (asked) asked.cam = worldCam(...standsAt(r, shown ?? r), path, layout);
    if (!shown) continue;
    const frame = shown.anim.frames[shown.frame];
    const tile = processedFrame(set.sheets[frame[0]], frame, r.semi, shown.rgb);
    if (!tile) continue;
    if (shown.moved && !movedBy.has(t))
      movedBy.set(
        t,
        inScreens(path, layout, shown.x, shown.y) ? [shown.x - r.x, shown.y - r.y] : null,
      );
    const cams = [];
    if (r.tile) {
      const [x, foot] = standsAt(r, shown);
      const first = Math.floor(r.tile.top / layout.worldH),
        last = Math.floor(foot / layout.worldH);
      for (let row = first; row <= last; row++)
        cams.push(cameraAt(layout, x, row * layout.worldH + layout.winY));
    } else cams.push(cameraOf(r, shown, layout));
    for (const cam of cams) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(cam.dx, cam.dy, layout.visW, layout.visH);
      ctx.clip();
      if (r.tile) {
        // a rope or web: one frame tiled upward from its bottom, cut to its span
        ctx.beginPath();
        ctx.rect(cam.dx, cam.dy + (r.tile.top - cam.wy), layout.visW, r.tile.bottom - r.tile.top);
        ctx.clip();
      }
      if (r.blend === 1) ctx.globalCompositeOperation = "lighter";
      else if (r.blend === 3) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.25 * shown.bright;
      }
      if (r.tile) {
        let yy = shown.y;
        const { top, bottom, step } = r.tile;
        if (yy > bottom) yy = bottom + ((yy - bottom) % step);
        for (; yy >= top - step; yy -= step)
          noteBox(t, drawFrame(ctx, cam, tile, frame, r, shown, ae, shown.x, yy), cam, layout);
      } else
        noteBox(t, drawFrame(ctx, cam, tile, frame, r, shown, ae, shown.x, shown.y), cam, layout);
      ctx.restore();
    }
  }
  for (; m < masks.length; m++) paintMask(f, masks[m], dim);
}

// the LCD font as the painter draws it: per palette, a sheet per colour channel
// of the glyphs cut alone, every texel that channel of its palette colour, built
// once off the index map when its sheet arrives. A glyph drawn from the three
// additively, each at the factor the engine rolled for that channel, is the
// texel modulated channel by channel, the way a scratch canvas rewritten a glyph
// at a time would be, without the upload every rewrite costs; cut alone, a
// smoothed draw repeats a glyph's own edge rather than the glyph packed beside it
const fontMaps = new WeakMap();
const TILE_SHEET_W = 256;
function fontMap(set) {
  const map = fontMaps.get(set);
  if (map) return map;
  const f = set.font;
  if (!f) return null;
  const im = img(set.sheets[f.sheet]);
  if (!im.complete || !im.naturalWidth) return null;
  const oc = document.createElement("canvas");
  oc.width = f.w;
  oc.height = f.h;
  const octx = oc.getContext("2d");
  if (!octx) return null;
  octx.drawImage(im, 0, 0);
  const idx = octx.getImageData(0, 0, f.w, f.h).data;
  // one tile per distinct glyph rectangle, shelf-packed a texel apart
  const tiles = new Map();
  const rects = [];
  let x = 1,
    y = 1,
    shelf = 0;
  for (const [gx, gy, w, h] of f.glyphs) {
    const key = `${gx},${gy},${w},${h}`;
    let tile = w && h ? tiles.get(key) : null;
    if (w && h && !tile) {
      if (x + w + 1 > TILE_SHEET_W) {
        x = 1;
        y += shelf + 1;
        shelf = 0;
      }
      tile = [x, y, w, h, gx, gy];
      tiles.set(key, tile);
      x += w + 1;
      shelf = Math.max(shelf, h);
    }
    rects.push(tile);
  }
  const tall = y + shelf + 1;
  const sheets = new Map();
  const made = {
    rects,
    sheetsFor(palette) {
      let three = sheets.get(palette);
      if (three) return three;
      three = [0, 5, 10].map((shift) => {
        const c = document.createElement("canvas");
        c.width = TILE_SHEET_W;
        c.height = tall;
        const cctx = c.getContext("2d");
        const id = cctx.createImageData(TILE_SHEET_W, tall);
        for (const [tx, ty, w, h, gx, gy] of tiles.values())
          for (let yy = 0; yy < h; yy++)
            for (let xx = 0; xx < w; xx++) {
              const k = idx[((gy + yy) * f.w + gx + xx) * 4];
              if (!k) continue;
              const o = ((ty + yy) * TILE_SHEET_W + tx + xx) * 4;
              id.data[o + shift / 5] = ((palette[k] >> shift) & 31) << 3;
              id.data[o + 3] = 255;
            }
        cctx.putImageData(id, 0, 0);
        return c;
      });
      sheets.set(palette, three);
      return three;
    },
  };
  fontMaps.set(set, made);
  return made;
}

// a run of glyphs: a screen's clipped to its panel as the game clips it, a
// board's rows unclipped; one whose box lies outside the view is skipped, every
// board on the path being asked every frame
function paintText(ctx, layout, cam, set, e, view) {
  const map = fontMap(set);
  if (!map) return;
  const [bx1, by1, bx2, by2] = e.box;
  const left = cam.dx + (bx1 - cam.wx),
    right = cam.dx + (bx2 - cam.wx),
    top = cam.dy + (by1 - cam.wy),
    bottom = cam.dy + (by2 - cam.wy);
  if (
    view &&
    (left > view.x + view.w || right < view.x || top > view.y + view.h || bottom < view.y)
  )
    return;
  if (e.clip) {
    ctx.beginPath();
    ctx.rect(cam.dx + (e.clip[0] - cam.wx), cam.dy, e.clip[1] - e.clip[0] + 1, layout.visH);
    ctx.clip();
  }
  const sheets = map.sheetsFor(e.palette);
  const py = cam.dy + (e.y - cam.wy);
  for (const { g, x, dy, rgb } of e.run) {
    const tile = map.rects[g];
    if (!tile) continue;
    const [tx, ty, w, h] = tile;
    const dx = cam.dx + (x - cam.wx);
    for (let c = 0; c < 3; c++) {
      // lighter adds the source at its alpha, so a factor past one is a second pass
      for (let a = rgb[c] / 128; a > 0; a -= 1) {
        ctx.globalAlpha = Math.min(1, a);
        ctx.drawImage(sheets[c], tx, ty, w, h, dx, py + dy, w, h);
      }
    }
  }
}

// a strip a brain holds, as the engine's two gouraud quads to a stretch between its points,
// the far stretches first: one two units deep over one skewed across it and half clear, each
// shaded from its colour's share at the stretch's near end to that at its far end
function paintStrip(ctx, cam, e) {
  const n = e.pts.length - 1;
  const at = ([x, y]) => [cam.dx + (x - cam.wx), cam.dy + (y - cam.wy)];
  const shade = (k) => `rgb(${e.rgb.map((v) => Math.trunc((v * k) / n)).join(",")})`;
  for (let i = n - 1; i >= 0; i--) {
    const [ax, ay] = at(e.pts[i]);
    const [bx, by] = at(e.pts[i + 1]);
    const g = ctx.createLinearGradient(ax, ay, bx, by);
    g.addColorStop(0, shade(i));
    g.addColorStop(1, shade(i + 1));
    ctx.fillStyle = g;
    for (const [skew, alpha] of [
      [e.lean, 0.5],
      [0, 1],
    ]) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(ax - skew, ay - 1);
      ctx.lineTo(bx - skew, by - 1);
      ctx.lineTo(bx + skew, by + 1);
      ctx.lineTo(ax + skew, ay + 1);
      ctx.fill();
    }
  }
}

// an effect a brain gave off, drawn additively unless it says otherwise, any
// lines as the engine's gouraud lines, and clipped to the camera it names or
// else the one its point falls in; a sprite's answer is where it was drawn
function paintEffect(ctx, layout, set, e, ae, view) {
  const cam = e.cam
    ? cameraAt(layout, e.cam.x, e.cam.y)
    : cameraAt(layout, Math.trunc(e.x), Math.trunc(e.y));
  ctx.save();
  ctx.beginPath();
  ctx.rect(cam.dx, cam.dy, layout.visW, layout.visH);
  ctx.clip();
  const opaque = (e.kind === "sprite" && e.blend === 0) || e.kind === "strip";
  ctx.globalCompositeOperation = opaque ? "source-over" : "lighter";
  let box = null;
  if (e.kind === "sprite") {
    const frame = e.anim.frames[e.frame];
    const tile = processedFrame(set.sheets[frame[0]], frame, e.semi ?? true, e.rgb);
    if (tile) {
      const r = { scale: e.scale, flipY: false, swap: false, copy: !!e.copy, bare: !!e.bare };
      box = drawFrame(ctx, cam, tile, frame, r, { flip: false }, ae, e.x, e.y);
    }
  } else if (e.kind === "text") paintText(ctx, layout, cam, set, e, view);
  else if (e.kind === "strip") paintStrip(ctx, cam, e);
  else {
    const px = cam.dx + (e.x - cam.wx),
      py = cam.dy + (e.y - cam.wy);
    const segs =
      e.kind === "lines"
        ? e.segs
        : e.burst
          ? Z_BURST
          : [
              [-4, -4, 4, -4],
              [4, -4, -4, 4],
              [-4, 4, 4, 4],
            ];
    const rgb = e.kind === "lines" ? [31, 31, 127] : e.rgb;
    ctx.lineWidth = 1;
    for (const [x0, y0, x1, y1] of segs) {
      const ax = px + x0 * e.scale,
        ay = py + y0 * e.scale,
        bx = px + x1 * e.scale,
        by = py + y1 * e.scale;
      const g = ctx.createLinearGradient(ax, ay, bx, by);
      g.addColorStop(0, `rgb(${rgb.map((v) => Math.trunc(v / 2)).join(",")})`);
      g.addColorStop(1, `rgb(${rgb.join(",")})`);
      ctx.strokeStyle = g;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }
  ctx.restore();
  return box && { box, cam };
}
// the six rays of a Z's burst, inner end to outer
const Z_BURST = [
  [-3, -4, -6, -7],
  [3, -4, 6, -7],
  [4, -1, 7, -1],
  [-4, 1, -7, 1],
  [-3, 4, -6, 7],
  [3, 4, 6, 7],
];

// one frame at a world anchor, and the rectangle it was drawn in
function drawFrame(ctx, cam, tile, frame, r, shown, ae, wx, wy) {
  const { x, y, w, h } = frameRect(frame, r, shown.flip, ae);
  const [px, py] = pixelAt(cam, wx, wy);
  ctx.save();
  ctx.translate(px + x, py + y);
  if (shown.flip) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  if (r.flipY) {
    ctx.translate(0, h);
    ctx.scale(1, -1);
  }
  if (r.swap) {
    // the texture's axes swapped: the frame stands on its side
    ctx.transform(0, 1, 1, 0, 0, 0);
    ctx.drawImage(tile, 0, 0, h, w);
  } else ctx.drawImage(tile, 0, 0, w, h);
  ctx.restore();
  return { x: px + x, y: py + y, w, h };
}

// one layer of a camera's foreground as the game draws it, untinted
function paintMask({ ctx, path, layout }, [, src, c], dim) {
  const im = dim ? dimmedImg(src) : img(src);
  if (!im || (im instanceof Image && !(im.complete && im.naturalWidth))) return;
  const cx = (c.cell % path.w) * layout.cellW,
    cy = Math.floor(c.cell / path.w) * layout.cellH;
  ctx.drawImage(im, cx, cy, layout.visW, layout.visH);
}

// whether a world point lies inside one of the path's screens
function inScreens(path, layout, x, y) {
  const cx = Math.floor(x / layout.worldW),
    cy = Math.floor(y / layout.worldH);
  if (!path.cams.some((c) => c.cell === cy * path.w + cx && c.png)) return false;
  const lx = x - cx * layout.worldW,
    ly = y - cy * layout.worldH;
  return (
    lx >= layout.winX &&
    lx < layout.winX + layout.visW &&
    ly >= layout.winY &&
    ly < layout.winY + layout.visH
  );
}

// the marker's box carried to wherever its creature has walked, or null while
// it stands outside every screen
export function standingBox(t, layout) {
  const box = drawBox(t, layout);
  const walked = movedBy.get(t);
  if (walked === null) return null;
  if (walked) {
    box.x += drawX(t.x1 + walked[0], layout) - drawX(t.x1, layout);
    box.y += drawY(t.y1 + walked[1], layout) - drawY(t.y1, layout);
  }
  return box;
}

// where an object can be pointed at: its marker's box, carried by any walk,
// and the rectangle its sprite was last drawn in, each saying whether it is
// what the eye sees there
export function hitBoxes(t, layout) {
  const boxes = [];
  const b = standingBox(t, layout);
  if (b) boxes.push({ ...b, drawn: drawnAs(t, paintedSprites, artOf()) === "marker" });
  const s = spriteBoxes.get(t);
  if (s) boxes.push({ ...s, drawn: true });
  return boxes;
}
