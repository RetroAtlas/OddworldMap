// The objects as the game draws them: the sprite pass with its layers and clips, the
// LCD glyphs and the effects, one frame at a world anchor, a foreground mask, and
// where a drawn object can be pointed at

import { spriteShown } from "../config.js";
import { addedAt } from "./blend.js";
import { drawX, drawY } from "../model/geometry.js";
import { drawList } from "./draworder.js";
import { facePixels } from "./faces.js";
import { drawnAs } from "./kept.js";
import { litPixels } from "./lines.js";
import { drawBox, worldCam } from "../model/model.js";
import { resolveRecord } from "../engine/motion.js";
import {
  cameraAt,
  cameraOf,
  clipBox,
  joinBoxes,
  pixelAt,
  segmentsOn,
  standsAt,
  ticksOf,
  wholeFrame,
} from "./placement.js";
import { dimmedImg, img } from "./screens.js";
import { artOf, frameTiles, paintedSprites } from "./spriteart.js";

// how far each object on patrol has walked from its mark this frame, so its
// label and edited mark can follow it
export const movedBy = new Map();
// the rectangle each object's sprite was last drawn in, clipped to its camera, and how high in
// the pile the topmost of its pictures lay
export const spriteBoxes = new Map();
// what a frame of the running clock asked each record with, in the path's order, and its camera
export const stepped = new Map();
function noteBox({ t, over }, b, cam, layout) {
  const shown = clipBox(b, cam, layout);
  if (!shown) return;
  const about = spriteBoxes.get(t);
  spriteBoxes.set(t, { ...(about ? joinBoxes(about, shown) : shown), over });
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

// the objects as the game draws them, each clipped to its own camera's window,
// where the game clips too, so a frame reaching past it never paints over a
// neighbouring screen
export function paintSprites(f, dim) {
  const { ctx, layout, path } = f;
  const { sprites, set, tick, patrolAt, live } = f.scene;
  movedBy.clear();
  spriteBoxes.clear();
  stepped.clear();
  // the carried object stands in its first frame
  if (live)
    for (const [t, recs] of sprites)
      if (spriteShown(t) && t !== f.held?.to)
        for (const r of recs) stepped.set(r, { set, tick, patrolAt, cam: null });
  // a foreground mask covers the sprites of every layer below its own and lies
  // under those of its own layer
  const masks = path.cams
    .flatMap((c) => (c.masks ?? []).map(([layer, src]) => [layer, src, c]))
    .sort((a, b) => a[0] - b[0]);
  let m = 0;
  for (const entry of drawList(f)) {
    const { picture: r, layer, t, effect, body } = entry;
    for (; m < masks.length && masks[m][0] <= layer; m++) paintMask(f, masks[m], dim);
    if (effect) {
      const drawn = paintEffect(ctx, layout, set, r, f.view);
      if (drawn && body) noteBox(entry, drawn.box, drawn.cam, layout);
      continue;
    }
    const shown = resolveRecord(r, set, ...ticksOf(f, t));
    const asked = stepped.get(r);
    if (asked) asked.cam = worldCam(...standsAt(r, shown ?? r), path, layout);
    if (!shown) continue;
    const frame = shown.anim.frames[shown.frame];
    const tiles = frameTiles(set.sheets[frame[0]], frame, r.semi, r.blend, shown.rgb);
    if (!tiles) continue;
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
      const parts = r.tile
        ? segmentsOn(frame, r, shown.y, cam, layout)
        : [wholeFrame(frame, r, shown.flip, shown.y)];
      for (const part of parts)
        noteBox(entry, drawPart(ctx, cam, tiles, part, r, shown, shown.x), cam, layout);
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

// the polygons a brain holds, on a sheet of their own built once, and where its corner lies
const faceSheets = new WeakMap();
function faceSheet(faces) {
  const sheet = faceSheets.get(faces);
  if (sheet) return sheet;
  const lit = facePixels(faces);
  const [xs, ys] = [lit.map((p) => p.x), lit.map((p) => p.y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const tile = document.createElement("canvas");
  tile.width = Math.max(...xs) - x + 1;
  tile.height = Math.max(...ys) - y + 1;
  const ctx = tile.getContext("2d");
  for (const p of lit) {
    ctx.fillStyle = `rgb(${p.rgb.join(",")})`;
    ctx.fillRect(p.x - x, p.y - y, 1, 1);
  }
  const made = { tile, x, y };
  faceSheets.set(faces, made);
  return made;
}

// what stands over what is behind it, where the rest is added to it
const OPAQUE = ["strip", "faces"];

// an effect a brain gave off, a sprite as its blend says, lines pixel by pixel, and clipped to
// the camera it names or else the one its point falls in; a sprite's answer and the polygons' is
// where they were drawn
function paintEffect(ctx, layout, set, e, view) {
  const cam = e.cam
    ? cameraAt(layout, e.cam.x, e.cam.y)
    : cameraAt(layout, Math.trunc(e.x), Math.trunc(e.y));
  ctx.save();
  ctx.beginPath();
  ctx.rect(cam.dx, cam.dy, layout.visW, layout.visH);
  ctx.clip();
  if (!OPAQUE.includes(e.kind)) ctx.globalCompositeOperation = "lighter";
  let box = null;
  if (e.kind === "sprite") {
    const frame = e.anim.frames[e.frame];
    const tiles = frameTiles(set.sheets[frame[0]], frame, e.semi ?? true, e.blend, e.rgb);
    if (tiles) {
      const r = { scale: e.scale, flipY: false, copy: !!e.copy, bare: !!e.bare };
      const shown = { flip: false };
      box = drawPart(ctx, cam, tiles, wholeFrame(frame, r, false, e.y), r, shown, e.x);
    }
  } else if (e.kind === "text") paintText(ctx, layout, cam, set, e, view);
  else if (e.kind === "strip") paintStrip(ctx, cam, e);
  else if (e.kind === "faces") {
    const { tile, x, y } = faceSheet(e.faces);
    const [px, py] = pixelAt(cam, x, y);
    ctx.drawImage(tile, px, py);
    box = { x: px, y: py, w: tile.width, h: tile.height };
  } else if (e.kind === "ring") {
    ctx.fillStyle = `rgb(${e.rgb.join(",")})`;
    ctx.beginPath();
    for (const edge of e.edges)
      edge.forEach(([x, y], i) =>
        ctx[i ? "lineTo" : "moveTo"](cam.dx + (x - cam.wx), cam.dy + (y - cam.wy)),
      );
    ctx.fill("evenodd");
  } else if (e.kind === "tint") {
    ctx.fillStyle = `rgb(${e.rgb.join(",")})`;
    ctx.globalAlpha = addedAt(e.blend);
    ctx.fillRect(cam.dx, cam.dy, layout.visW, layout.visH);
  } else {
    const [px, py] = pixelAt(cam, e.x, e.y);
    for (const { x, y, rgb } of litPixels(e)) {
      ctx.fillStyle = `rgb(${rgb.join(",")})`;
      ctx.fillRect(px + x, py + y, 1, 1);
    }
  }
  ctx.restore();
  return box && { box, cam };
}

// one part of a picture at a world anchor, and the rectangle it was drawn in
function drawPart(ctx, cam, tiles, { y: wy, rect: { x, y, w, h }, cut }, r, shown, wx) {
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
  for (const { tile, op } of tiles) {
    ctx.globalCompositeOperation = op;
    ctx.drawImage(tile, cut.x, cut.y, cut.w, cut.h, 0, 0, w, h);
  }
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
