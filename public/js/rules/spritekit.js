// The kit the sprite rules are written with: the collision-line lists a rule
// raycasts against, the snaps and midpoints, the tint tables, the record
// builders, and the table a rule registers into, one entry per type and game.
// Nothing here reads the DOM, so the kit and every rule module import in bare Node.

import { gridSize, raycastDown, snapAt as snapWorldX } from "../engine/collide.js";
import { onBackgroundPlane } from "../model/fields.js";
import { filedAt, filedCell } from "../model/model.js";

// collision-line types a constructor raycasts against; the background plane's
// copies sit four above the foreground's
export const FLOOR = [0];
export const FLOOR_WALLS = [0, 1, 2];
export const FLOOR_WALLS_CEIL = [0, 1, 2, 3];
export const TRACK = [8];
const bgOf = (types) => types.map((t) => t + 4);
export const planeTypes = (half, types) => (half ? bgOf(types) : types);

export const snapAt = (c, x) => snapWorldX(c.game, c.geo, x, c.half);

export const trunc = Math.trunc;
export const mid = (t) => trunc((t.x1 + t.x2) / 2);
export const midY = (t) => trunc((t.y1 + t.y2) / 2);
export const cellOf = (geo, at) =>
  `${Math.floor(at.x / geo.worldW)},${Math.floor(at.y / geo.worldH)}`;
// whether an object is the first of its type its camera builds, the camera building its objects in
// its list's order
export const firstFiled = (c) => {
  const here = cellOf(c.geo, filedAt(c.t, c.game));
  return !c.path.tlvs.some(
    (o, index) =>
      index < c.index && o.name === c.t.name && cellOf(c.geo, filedAt(o, c.game)) === here,
  );
};
// the last object of a type that this one's camera builds
export const lastBeside = (c, name) => {
  const cell = (o) => filedCell(o, c.path, c.geo, c.game);
  return c.path.tlvs.findLast((o) => o.name === name && cell(o) === cell(c.t));
};
// the camera that builds an object and that camera's window, the screen of one that lives no longer
// than it: where it is drawn and where its calls by the camera are its own screen's
export function builtBy(c) {
  const cam = filedAt(c.t, c.game);
  const left = Math.floor(cam.x / c.geo.worldW) * c.geo.worldW + c.geo.winX;
  const top = Math.floor(cam.y / c.geo.worldH) * c.geo.worldH + c.geo.winY;
  return { cam, win: [left, top, left + c.geo.visW, top + c.geo.visH] };
}
export const ALL_LINES = [0, 1, 2, 3, 4, 5, 6, 7, 8];
// the levels whose themed art and tints differ
export const AE_VAULTS = new Set(["NE", "PV", "SV"]);
export const AO_STOCKYARDS = new Set(["E1", "E2"]);
export const AO_YARDS_TINT = (c, yards, other) => (AO_STOCKYARDS.has(c.lvl.short) ? yards : other);
export const NE_TINT = (c) => (c.lvl.short === "NE" ? [137, 137, 137] : [127, 127, 127]);

// a brain rolls the game's dice from a seed; the game's is wherever its
// counter stood, the record's is its place in the path
export const brain = (c, name, emo = false, p = null) => ({
  kind: "brain",
  brain: name,
  game: c.game,
  seed: c.index & 255,
  emo,
  p,
});
// what a fresh game reads of a switch: the always-on id on, every other off, one off the games'
// table of them too, a choice where the console reads what memory lies beyond it
export const switchRead = (id) => (id === 1 ? 1 : 0);

// whether a hoist leads off its screen, which is all the game shows of one
export const leadsOff = (t) => t.fields?.hoist_type === 2;

// whether a fresh game builds a slam door shut: its start against its switch, the always-on id reading on
export const builtShut = (f) => !f.start_shut === (f.switch_id === 1);

// whether a fresh game builds a trap door closed: its start state another than its switch's
export const builtClosed = (f) => (f.start_state || 0) !== (f.switch_id === 1 ? 1 : 0);

// whether a fresh game stands a lift at a stop: its shaft's start point, else the shaft's first stop
const LIFTS = new WeakMap();
export function liftBuilt(t, path, geo, game) {
  let built = LIFTS.get(path);
  if (!built) {
    built = new Map();
    const stops = path.tlvs.filter((o) => o.name === "LiftPoint");
    const cell = (o) => filedCell(o, path, geo, game);
    const stands = (o, same) =>
      [...built.values()].some(
        (b) =>
          o.x1 <= b.x &&
          b.x <= o.x2 &&
          (game === "AO" || b.id === o.fields?.lift_point_id) &&
          (!same || b.cell === cell(o)),
      );
    for (const start of [true, false])
      for (const o of stops)
        if ((o.fields?.start_point === 1) === start && !stands(o, start))
          built.set(o, {
            x: snapWorldX(game, geo, mid(o), onBackgroundPlane(game, o)),
            id: o.fields?.lift_point_id,
            cell: cell(o),
          });
    LIFTS.set(path, built);
  }
  return built.has(t);
}

// a slam door a fresh game builds shut stands in its path as two walls a grid apart, and a trap door
// it builds closed, or a lift it stands at rest, as a floor across its top, a lift's of its plane
// and a trap door's of its plane in Exoddus; each line with the object that adds it
const DOORS = new WeakMap();
const ADDED = new WeakMap();
function walled(path, game, geo) {
  let lines = DOORS.get(path);
  if (lines) return lines;
  lines = [...path.lines];
  const added = new Map();
  ADDED.set(path, added);
  for (const t of path.tlvs) {
    const from = lines.length;
    if (t.name === "TrapDoor" && builtClosed(t.fields ?? {}))
      lines.push([t.x1, t.y1, t.x2, t.y1, game === "AE" && t.fields?.scale === 1 ? 4 : 0]);
    if (t.name === "LiftPoint" && liftBuilt(t, path, geo, game))
      lines.push([t.x1, t.y1, t.x2, t.y1, t.fields.scale === 1 ? 4 : 0]);
    for (let at = from; at < lines.length; at++) added.set(at, t);
    if (t.name !== "SlamDoor") continue;
    const f = t.fields ?? {};
    if (!builtShut(f)) continue;
    const half = f.scale === 1;
    const g = gridSize(half);
    const x = trunc(mid(t) - g / 2);
    const y = trunc(
      raycastDown(path.lines, mid(t), t.y1, t.y1 + 24, planeTypes(half, FLOOR)) ?? t.y1,
    );
    const top = trunc(y - (half ? 40 : 80));
    lines.push([x, top, x, y, half ? 6 : 2], [x + g, top, x + g, y, half ? 5 : 1]);
    for (let at = from; at < lines.length; at++) added.set(at, t);
  }
  DOORS.set(path, lines);
  return lines;
}

// a path's lines as its walkers find them, and as an object finds them while it is built: those its
// camera's list holds after it have added none of theirs
export const worldLines = (c) => walled(c.path, c.game, c.geo);
const UNBUILT = [0, 0, 0, 0, -1];
export function linesAsBuilt(c) {
  const lines = worldLines(c);
  const cell = (o) => filedCell(o, c.path, c.geo, c.game);
  const here = cell(c.t);
  const late = [...ADDED.get(c.path)]
    .filter(([, o]) => cell(o) === here && c.path.tlvs.indexOf(o) > c.index)
    .map(([at]) => at);
  return late.length ? lines.map((line, at) => (late.includes(at) ? UNBUILT : line)) : lines;
}

// the objects the camera of a point's cell lists, in its list's order, which is as far as the
// console's search for an object at a point looks
const FILED = new WeakMap();
export function filedBy(c) {
  let cells = FILED.get(c.path);
  if (!cells) {
    cells = new Map();
    for (const o of c.path.tlvs) {
      const cell = filedCell(o, c.path, c.geo, c.game);
      if (!cells.has(cell)) cells.set(cell, []);
      cells.get(cell).push(o);
    }
    FILED.set(c.path, cells);
  }
  return (x, y) => {
    const col = Math.floor(x / c.geo.worldW);
    const cell = Math.floor(y / c.geo.worldH) * c.path.w + col;
    return (col >= 0 && col < c.path.w && cells.get(cell)) || [];
  };
}

// the types whose first field is four bytes wide
const WIDE_FIRST = { AE: ["SecurityClaw", "TrainDoor"] };
// the first two words of an object's record: its first two fields, or after a first field of four
// bytes or an only one a word no field holds, none in every record of the discs
export const firstWords = (game, t) => {
  const [first = 0, second = 0] = Object.values(t.fields ?? {});
  return [first, WIDE_FIRST[game]?.includes(t.name) ? 0 : second];
};

// the path as a brain stands in it: its lines and their links, its objects, those a point's camera
// lists and an object's first two words, the spawn the constructor's own raycast stands it on, the
// cell of the camera that builds it and how wide the path is
export const worldOf = (c, spawn) => ({
  game: c.game,
  half: c.half,
  lines: worldLines(c),
  links: c.links,
  tlvs: c.path.tlvs,
  filed: filedBy(c),
  words: (t) => firstWords(c.game, t),
  spawn,
  cam: (filedCell(c.t, c.path, c.geo, c.game) % c.path.w) * c.geo.worldW,
  width: c.path.w * c.geo.worldW,
});

// a brain on patrol walks the path
export const patrol = (c, name, p, spawn) => ({
  ...brain(c, name, false, p),
  patrol: true,
  world: worldOf(c, spawn),
});

// a living object's body: how far its record is drawn from its object's point, whether its scale's
// word is the background's, and the rect of one that answers its own
const body = (c, o) => ({
  off: [0, o.yOff ?? c.yOff],
  half: c.half,
  ...(o.lives === true ? null : o.lives),
});

// the record a rule returns, with the engine's defaults: full scale on layer
// 27 and half on layer 8, the game's base colour, a semi-transparent polygon;
// `held` keeps one to the screen `builtBy` gives, in the frames whose own rect
// reaches it, and `lives` marks the body of an object the game keeps among the living
export function draw(c, anim, x, y, o = {}) {
  const scale = o.scale ?? (c.half ? 0.5 : 1);
  const yOff = o.yOff ?? c.yOff;
  return {
    anim,
    x,
    y: y + yOff,
    scale,
    flip: !!o.flip,
    flipY: !!o.flipY,
    layer: o.layer ?? (scale === 1 ? 27 : 8),
    rgb: o.rgb ?? (c.game === "AO" ? [105, 105, 105] : [127, 127, 127]),
    semi: o.semi ?? true,
    blend: o.blend ?? 0,
    frame: o.frame ?? 0,
    frozen: !!o.frozen,
    copy: !!o.copy,
    cycle: o.cycle ?? null,
    size: o.size ?? null,
    tile: o.tile ?? null,
    camAt: o.camAt ?? o.held?.cam ?? null,
    apart: !!o.apart,
    ...(o.held && { held: { win: o.held.win, off: [0, yOff] } }),
    ...(o.lives && { lives: body(c, o) }),
  };
}

// the bounding rectangle of an animation's first frame, from the sidecar
export const bound = (c, anim) => c.anims?.[anim]?.frames[0].slice(7, 11) ?? [0, 0, 0, 0];

// one entry per level row of a tint table, the rest the fallback
export const tint = (table, lv, fallback) => table[lv] ?? fallback;

export const rules = { AO: {}, AE: {} };
export const rule = (game, type, fn) => (rules[game][type] = fn);
export const both = (type, fn) => {
  rule("AO", type, fn);
  rule("AE", type, fn);
};

// the render offset the engine stacks same-type objects by: the n-th of a kind
// in a camera takes the n-th entry, scaled in Exoddus (StackOnObjectsOfType)
const STACK = [0, 3, -3, 6, -6, 2];
export function stackOffset(c) {
  const { t, path, geo } = c;
  const cell = (o) => filedCell(o, path, geo, c.game);
  const here = cell(t);
  let n = 0;
  for (const o of path.tlvs) {
    if (o === t) break;
    if (o.name === t.name && cell(o) === here) n++;
  }
  const s = c.game === "AE" ? (c.half ? 0.5 : 1) : 1;
  return trunc(STACK[n % 6] * s);
}
