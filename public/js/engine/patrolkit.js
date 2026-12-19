// The brain kit: the tables, the dice and switch reads, and the patrol runtime
// that walks a creature along the path's collision lines.
// No DOM, so it stays importable in bare Node.

import {
  camVoidX,
  camVoidY,
  followX,
  gridSize,
  moveOnLine,
  raycast,
  snapX,
  tlvAt,
  wallHit,
} from "./collide.js";

// the engine's frame counter stands far past any timer a brain sets as an
// absolute frame by the time a screen has loaded
export const SPAWN_FRAME = 1000;

// the brain, motion, construction and sound tables
export const STARTS = {};
export const BRAINS = {};
export const MOTIONS = {};
export const SOUNDS = {};

// the engine's roll: a span past a byte takes two, read as one signed number keeping its sign
export function randomRange(st, rnd, min, max) {
  if (min > max) [min, max] = [max, min];
  const range = max - min;
  if (range === 0) return max;
  if (range < 256) return min + (rnd() % (range + 1));
  const pair = (((rnd() << 8) | rnd()) << 16) >> 16;
  return min + Math.sign(pair) * (Math.abs(pair) % (range + 1));
}

// the engine's player asked for an effect once, by its word: the asking is
// stamped with the brain's tick, at the volume the player is handed and the
// pitch its voice is changed to, rolled between the ends given, and null where
// both are zero, the player changing no voice
export function play(st, rnd, effect, volume, low = 0, high = low) {
  const pitch = low || high ? randomRange(st, rnd, low, high) : null;
  st.sounds.push({ effect, tick: st.tick, volume, pitch });
}

// the sides of the screen a call by the camera is heard from, by the camera's words for them
const OWN_SCREEN = 0;
const LEFT_SCREEN = 3;
// the side a byte picks: the one under whose part's end it comes, else the last
export const sideOf = ({ of, parted }, byte) =>
  of[parted.findIndex((end) => byte < end)] ?? of.at(-1);
// what the call hands its player from a side: two thirds of the volume there and two ninths across
export function sidesFrom(volume, side) {
  const near = Math.trunc((2 * volume) / 3);
  const far = Math.trunc((2 * volume) / 9);
  return side === LEFT_SCREEN ? [near, far] : [far, near];
}

// a sound asked for as it is stated in SOUNDS, in the terms of the
// game's own call: the game and the record it is stated for, the routine the
// call is made through, the effect's word, the rolls its code makes before the
// call's own, and a volume and a pitch, each a number or the ends of a roll,
// the pitch left out where it is the brain's own to give, or stated as the
// field of its record that holds it, which the brain gives too, the statement's
// default standing where it gives none. An effect stated as a roll among
// rows is rolled here, or taken by a byte's remainder where it is stated as
// the rows a byte picks among, then a volume stated as a roll, ahead of the
// player's own roll, a call stated for an object at half scale leaves its
// asking saying so, and one stated at two sides leaves its asking the sides
// in place of a volume, sides stated as a roll being one side for both,
// which the brain gives as it is asked, after the effect's roll, and a call
// by the camera from the side a byte picks, read after the volume's roll,
// the sides its routine hands the player from that side
// a sequence's player's call leaves the times it plays, whether one still
// playing starts over or the two sides it plays at, and whether a flag of the
// game's or the sequence's end guards it
export function sound(st, rnd, stated, own, side) {
  const { effect, volume, left, right, pitch = own, half, direction } = stated;
  if (stated.repeat !== undefined) {
    const { repeat, restart, flagged, ended } = stated;
    const how = left === undefined ? { restart } : { sides: [left, right] };
    const guard = { ...(flagged && { flagged }), ...(ended && { ended }) };
    st.sounds.push({ effect, tick: st.tick, repeat, ...how, ...guard });
    return;
  }
  // a field that holds the word a player takes for no pitch given leaves the row its own
  const given = Number.isInteger(own) ? (own === 0x7fff ? 0 : own) : pitch?.else;
  const to = pitch?.field ? given : pitch;
  const rolled = effect.roll?.[randomRange(st, rnd, 0, effect.roll.length - 1)];
  const row = rolled ?? effect.of?.[rnd() % effect.of.length] ?? effect;
  const loud = Array.isArray(volume) ? randomRange(st, rnd, ...volume) : volume;
  const one = Array.isArray(left) ? side() : null;
  const from = direction ? sideOf(direction, rnd()) : OWN_SCREEN;
  play(st, rnd, row, loud, ...[to].flat());
  const asked = st.sounds.at(-1);
  if (half) asked.half = true;
  if (left !== undefined || from !== OWN_SCREEN) {
    delete asked.volume;
    asked.sides =
      from !== OWN_SCREEN ? sidesFrom(loud, from) : one === null ? [left, right] : [one, one];
  }
}

// a sound asked for by one of the statements a byte picks among, alike in all but their effect, in
// the game's order: the volume rolled where it is a roll, a byte whose remainder by the count of the
// pitch's values names one, then the byte whose remainder by the statements' count names the
// statement, a place that holds none asking for nothing; answers the place
export function pick(st, rnd, among) {
  const { volume, pitch } = among.find(Boolean);
  const loud = Array.isArray(volume) ? randomRange(st, rnd, ...volume) : volume;
  const to = pitch.of[rnd() % pitch.of.length];
  const at = rnd() % among.length;
  if (among[at]) sound(st, rnd, { ...among[at], volume: loud, pitch: to });
  return at;
}

// a call's voices as its object keeps them to stop: the asking just made, kept under a name of the
// brain's, a call its object makes only where it keeps none said to be spare, and the stop of what
// stands kept under one
export function keep(st, name, spare = false) {
  Object.assign(st.sounds.at(-1), { kept: name, ...(spare && { spare }) });
}
export function stop(st, name) {
  st.stops.push({ name, tick: st.tick });
}

// the dice a brain rolls its sounds on, at a cursor of their own
export const voiced = (st) => () => st.dice[st.voice++ & 255];

// a fresh game's switches: id 1 reads on, nothing else does until a device
// writes it, and id 0 reads off whatever was written
export const switchGet = (st, id) => (id === 1 ? 1 : id === 0 ? 0 : (st.sw[id] ?? 0));

// the engine's 16.16 fixed-point values, one per frame, as pixels
export const fp16 = (raw) => raw.map((v) => v / 65536);

// Math_FixedPoint_Multiply and Math_FixedPoint_Divide on raw 16.16 values: the
// magnitudes' product truncated, and a quotient taken a byte at a time, the
// remainder's low bits dropped where the divisor passes 2^24
export function fpMul(a, b) {
  const m = Math.trunc((Math.abs(a) * Math.abs(b)) / 65536);
  return a < 0 !== b < 0 ? -m : m;
}
export function fpDiv(a, b) {
  const n = Math.abs(a),
    d = Math.abs(b);
  const rem = n % d;
  let q = Math.floor(n / d) * 65536;
  if (d >= 0x1000000)
    q +=
      Math.floor((rem % Math.floor(d / 256)) / Math.floor(d / 65536)) +
      Math.floor(rem / Math.floor(d / 256)) * 256;
  else q += Math.floor((((rem * 256) % d) * 256) / d) + Math.floor((rem * 256) / d) * 256;
  return a < 0 !== b < 0 ? -q : q;
}

// the engine's sine: a quarter wave in 16.16, read four ways round its
// 256-step circle
const QUARTER_SINE = [
  0, 1633, 3266, 4897, 6525, 8148, 9767, 11380, 12985, 14582, 16171, 17749, 19316, 20872, 22414,
  23942, 25456, 26953, 28434, 29897, 31342, 32767, 34172, 35555, 36917, 38255, 39570, 40860, 42125,
  43363, 44575, 45758, 46914, 48040, 49136, 50202, 51237, 52240, 53210, 54147, 55051, 55920, 56754,
  57554, 58317, 59044, 59735, 60388, 61004, 61582, 62122, 62623, 63085, 63508, 63891, 64235, 64539,
  64803, 65026, 65209, 65351, 65453, 65514, 65535,
];
export function sine16(a) {
  a &= 255;
  if (a < 64) return QUARTER_SINE[a];
  if (a < 128) return QUARTER_SINE[127 - a];
  return a < 192 ? -QUARTER_SINE[a - 128] : -QUARTER_SINE[255 - a];
}
export const cosine16 = (a) => sine16(a + 64);
// the engine's angle of a way up and across in 16.16, in whole steps of that circle
const EIGHTHS = [
  [0, 1],
  [2, -1],
  [4, -1],
  [2, 1],
  [8, -1],
  [6, 1],
  [4, 1],
  [6, -1],
];
export function angleOf(up, across) {
  const [a, b] = [Math.abs(up), Math.abs(across)];
  if (a === 0 && b === 0) return 0;
  const [quarter, way] = EIGHTHS[(up < 0 ? 4 : 0) + (across < 0 ? 2 : 0) + (b < a ? 1 : 0)];
  const share = fpDiv(Math.min(a, b), Math.max(a, b));
  return Math.floor((32 * (quarter * 65536 + way * share)) / 65536) & 255;
}

// ---- the creatures on patrol -------------------------------------------------
// A patrol brain owns a position on the path's collision lines and walks it
// with PathLine::MoveOnLine, handing over to the linked line; its world is the
// path's lines, their links and its objects, and nobody is ever in sight.

export const TRACK = [8];
export const floorOf = (half) => (half ? [4] : [0]);

// the line under a spawn, as the constructor's downward raycast found it
export function standOn(st, x, y, reach) {
  const hit = raycast(st.w.lines, x, y, x, y + reach, floorOf(st.w.half));
  st.line = hit ? hit.line : null;
  st.x = x;
  st.y = hit ? hit.y : y;
  st.x0 = st.x;
  st.y0 = st.y;
  st.velx = 0;
  st.placedInVoid =
    st.w.game === "AO" && (camVoidX(st.x, 0, 12) !== null || camVoidY(st.y, 0, 12) !== null);
}

// a step along the held line; a chain that ends leaves the creature standing
// at its edge, where the game would have it fall
export function follow(st) {
  if (st.line === null || st.velx === 0) return;
  const r = moveOnLine(st.w.lines, st.w.links, st.line, st.x, st.y, st.velx, st.w.game === "AO");
  if (!r) {
    st.line = null;
    st.velx = 0;
    return;
  }
  st.line = r.line;
  st.x = r.x;
  st.y = r.y;
}

// a step carried over the void between Oddysee's screens; one placed in the void moves uncarried
export function followOverVoid(st, types = floorOf(st.w.half), yVelAgainstX = false) {
  const ox = st.x,
    oy = st.y;
  follow(st);
  if (st.line === null || st.w.game !== "AO" || st.placedInVoid || st.velx === 0) return;
  const sx = camVoidX(ox, st.x - ox, 12);
  if (sx !== null) {
    st.x = sx;
    const hit = raycast(st.w.lines, sx, st.y - 20, sx, st.y + 20, types);
    if (hit) {
      st.y = hit.y;
      st.line = hit.line;
    }
  }
  const sy = camVoidY(oy, yVelAgainstX ? st.y - ox : st.y - oy, 12);
  if (sy !== null) {
    st.y = sy;
    const hit = raycast(st.w.lines, st.x - 20, st.y, st.x + 20, st.y, types);
    if (hit) {
      st.x = hit.x;
      st.line = hit.line;
    }
  }
}

export const place = (st) => {
  st.dx = st.x - st.x0;
  st.dy = st.y - st.y0;
};

// MapFollowMe: the whole units of x snapped to the grid where the call asks.
// Oddysee's snaps within the cell of the camera in view, the one that built
// the object, and carries an object leaving a screen's sides into the next,
// onto the line a probe of forty units either way finds there
const HELD = [0, 1, 2];
export function followMe(st, snap) {
  const { game, half, lines } = st.w;
  if (game === "AE") {
    if (snap) st.x = snapX("AE", Math.trunc(st.x), half);
  } else {
    const to = followX(st.x, st.velx, half, st.w.cam, st.w.width, snap);
    if (to === null) return;
    st.x = to.x;
    if (to.carried && st.line !== null) {
      const hit = raycast(
        lines,
        st.x,
        st.y - 40,
        st.x,
        st.y + 40,
        half ? HELD.map((t) => t + 4) : HELD,
      );
      if (hit) {
        st.line = hit.line;
        st.y = hit.y;
      }
    }
  }
  place(st);
}

export const scaleOf = (st) => (st.w ? (st.w.half ? 0.5 : 1) : st.r.scale);
export const grid = (st) => gridSize(st.w.half);
export const wall = (st, offY, offX) => wallHit(st.w.lines, st.x, st.y, offY, offX, st.w.half);

// HandleEnemyStopper: a stopper set to stop this way; Exoddus heeds one whose
// switch is on, Oddysee one whose switch is off
export function stopperBlocks(st, t, left) {
  if (!t) return false;
  const f = t.fields || {};
  const dir = f.stop_direction;
  if (!(dir === 2 || (dir === 0 && left) || (dir === 1 && !left))) return false;
  const on = switchGet(st, f.switch_id) !== 0;
  return st.w.game === "AE" ? on : !on;
}
export function enemyStopper(st, grids, left, aboveGrid) {
  const g = grid(st) * grids;
  const y2 = st.y - (aboveGrid ? grid(st) : 0);
  return stopperBlocks(
    st,
    tlvAt(st.w.tlvs, st.x, st.y, st.x + (left ? -g : g), y2, "EnemyStopper"),
    left,
  );
}

// a SlamDoor across the probe that the switches hold shut: one shut at a fresh
// start with its switch off, or one open at a fresh start with its switch on
export function slamDoorBlocks(st, x1, y1, x2, y2) {
  const t = tlvAt(st.w.tlvs, x1, y1, x2, y2, "SlamDoor");
  if (!t) return false;
  const f = t.fields || {};
  const on = switchGet(st, f.switch_id) !== 0;
  return f.start_shut === 1 ? !on : on;
}
