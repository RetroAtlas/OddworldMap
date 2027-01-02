// What the map draws of an object at each tick, told as a disc's GPU is handed it, for
// tools/object_verify.py to hold beside what the disc's own code draws of the record: a picture a
// sprite, a glyph, a polygon, a line or the colour a screen takes on, each by its corners on its
// screen. Reads {game, cases} on its standard input, a case the level, the path, the place and the
// screen of an object, what it is to be otherwise, the places of those drawn with it, the byte every
// roll comes to, where one does, and for how many ticks; and prints a line a case, its pictures a
// tick, or null for an object the map files under another screen. Asked {game, types}, it prints the
// values the editor offers each field of those types whose values have names.
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolveRecord } from "../public/js/engine/motion.js";
import { armFieldData, valueMap } from "../public/js/model/fields.js";
import { setMessages } from "../public/js/model/messages.js";
import { filedCell } from "../public/js/model/model.js";
import { drawList } from "../public/js/painter/draworder.js";
import { linesOf } from "../public/js/painter/lines.js";
import { frameRect, segmentsOn, wholeFrame } from "../public/js/painter/placement.js";
import { spriteDraws } from "../public/js/rules/sprites.js";

const SITE = new URL("../public/", import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, SITE), "utf8"));
const WHITE = [128, 128, 128];

// a picture as the disc's side of the comparison has one
const made = (kind, at, rgb, blend, more) => ({
  kind,
  art: null,
  frame: null,
  flip: false,
  cut: null,
  rgb,
  blend,
  at,
  ...more,
});

// a frame drawn as a sprite, its point on the screen and its rect about it
function sprite({ name, frame, flip, rgb }, blend, { x, y, w, h }, left, top) {
  const at = [left + x, top + y, left + x + w, top + y + h];
  return made("sprite", at, rgb ?? WHITE, blend, { art: name, frame, flip: !!flip });
}

// a corner's share of the colour a strip has whole at its far end
const shared = (rgb, k, n) => rgb.map((v) => Math.trunc((v * k) / n));

// what each kind of effect hands the GPU, on a screen whose corner is at `left` and `top`
const MADE = {
  sprite(e, { left, top }) {
    const r = { scale: e.scale, copy: !!e.copy, bare: !!e.bare };
    const rect = frameRect(e.anim.frames[e.frame], r, false);
    const blend = (e.semi ?? true) ? e.blend : null;
    return [sprite(e, blend, rect, Math.trunc(e.x - left), Math.trunc(e.y - top))];
  },
  text: (e, { left, top, font }) =>
    e.run.map(({ g, x, dy, rgb }) => {
      const [u, v, w, h] = font.glyphs[g];
      const at = [x - left, e.y + dy - top];
      return made("sprite", [...at, at[0] + w, at[1] + h], rgb, 1, { cut: [u, v] });
    }),
  tint: (e, { width, height }) => [made("tile", [0, 0, width, height], e.rgb, e.blend)],
  ring: ({ edges: [outer, inner], rgb }, { left, top }) =>
    outer.map((corner, k) => {
      const next = (k + 1) % outer.length;
      const at = [corner, outer[next], inner[k], inner[next]];
      return made(
        "face",
        at.flatMap(([x, y]) => [x - left, y - top]),
        rgb,
        1,
      );
    }),
  strip: ({ pts, rgb, lean }, { left, top }) =>
    pts.slice(1).flatMap(([bx, by], k) => {
      const [ax, ay] = pts[k];
      const shades = [k, k, k + 1, k + 1].map((near) => shared(rgb, near, pts.length - 1));
      return [lean, 0].map((skew) => {
        const at = [ax - skew, ay - 1, ax + skew, ay + 1, bx - skew, by - 1, bx + skew, by + 1];
        return made(
          "face",
          at.map((v, n) => v - (n % 2 ? top : left)),
          shades,
          skew ? 0 : null,
        );
      });
    }),
  faces: ({ faces }, { left, top }) =>
    faces.map((corners) => {
      const at = corners.flatMap(({ x, y }) => [x - left, y - top]);
      const shades = corners.map((corner) => corner.rgb);
      return made("face", at, shades, null);
    }),
  z: lit,
  lines: lit,
};

// the lines an effect is drawn in, each with the colour of each of its points
function lit(e, { left, top }) {
  const [x, y] = [Math.trunc(e.x - left), Math.trunc(e.y - top)];
  return linesOf(e).map((run) =>
    made(
      "line",
      run.flatMap((p) => [x + p.x, y + p.y]),
      run.map((p) => p.rgb),
      1,
    ),
  );
}

// what one of a frame's pictures hands the GPU on a screen
function handed({ picture: r, layer, effect }, scene, screen) {
  if (effect) return MADE[r.kind](r, screen).map((p) => ({ ...p, layer }));
  const shown = resolveRecord(r, scene.set, scene.tick, scene.patrolAt);
  if (!shown) return [];
  const frame = shown.anim.frames[shown.frame];
  const { left, top, height } = screen;
  const parts = r.tile
    ? segmentsOn(frame, r, shown.y, { wx: left, wy: top }, { visH: height })
    : [wholeFrame(frame, r, shown.flip, shown.y)];
  const blend = r.semi ? r.blend : null;
  return parts.map(({ y, rect }) => ({
    ...sprite(shown, blend, rect, Math.trunc(shown.x - left), Math.trunc(y - top)),
    layer,
  }));
}

// the pictures of a case at each of its ticks, or null where another screen has the object
export function pictures(data, set, { short, path: id, place, cell, object, beside, dice, ticks }) {
  const lvl = data.levels.find((l) => l.short === short);
  const was = lvl.paths.find((p) => p.id === id);
  const t = { ...was.tlvs[place], ...object };
  const path = { ...was, tlvs: was.tlvs.with(place, t) };
  const geo = data.geometry;
  if (filedCell(t, path, geo, data.id) !== cell) return null;
  const rolled = dice == null ? set : { ...set, dice: set.dice.map(() => dice) };
  const sprites = new Map(
    beside.map((k) => [path.tlvs[k], spriteDraws(data, lvl, path, path.tlvs[k], rolled)]),
  );
  const screen = {
    left: (cell % path.w) * geo.worldW + geo.winX,
    top: Math.floor(cell / path.w) * geo.worldH + geo.winY,
    width: geo.visW,
    height: geo.visH,
    font: set.font,
  };
  return Array.from({ length: ticks }, (_, k) => {
    const scene = { sprites, set: rolled, tick: k + 1, patrolAt: k + 1 };
    return drawList({ scene, held: null }).flatMap((entry) => handed(entry, scene, screen));
  });
}

// {a type: {a field whose values have names: those values}}
const offered = (data, types) =>
  Object.fromEntries(
    types.map((name) => {
      const held = data.levels.flatMap((l) => l.paths.flatMap((p) => p.tlvs));
      const fields = Object.keys(held.find((t) => t.name === name)?.fields ?? {});
      const named = fields.map((f) => [
        f,
        Object.keys(valueMap(data.id, name, f) ?? {}).map(Number),
      ]);
      return [name, Object.fromEntries(named.filter(([, values]) => values.length))];
    }),
  );

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  const { game, cases = [], types } = JSON.parse(readFileSync(0, "utf8"));
  const of = game.toLowerCase();
  armFieldData(game, read(`field_types_${of}.json`), read(`enum_labels_${of}.json`));
  setMessages({ [game]: read(`messages_${of}.json`) });
  const [data, set] = [read(`map_data_${of}.json`), read(`sprites_${of}.json`)];
  if (types) console.log(JSON.stringify(offered(data, types)));
  for (const one of cases) console.log(JSON.stringify(pictures(data, set, one)));
}
