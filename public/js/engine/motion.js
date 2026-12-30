// The engine's tick, at the clock of the release in hand, advanced only while
// it is set running, and the frame-advance rule an animation left alone
// follows. The painter reads the tick; this module never draws.
// No DOM at module top level, so it stays importable in bare Node.

import { LOGIC_FPS } from "../config.js";
import { BRAINS, MOTIONS, SOUNDS, SPAWN_FRAME, STARTS, burstParts, stepEffects } from "./brains.js";
import { boundingRect, rectsMeet } from "./collide.js";
import { angleOf, cosine16, keep, sine16, sound, stop } from "./patrolkit.js";

// an animation holds each frame `fps` ticks: at construction frame 0 stands
// with its counter at 1, so the first tick decodes frame 0 again and loads the
// counter from fps, and frame k shows from tick 1 + k·fps. Past the last
// frame a looping animation returns to loop_start; one that does not parks
// on its last; `start` offsets the frame index
export function frameAt(anim, tick, start = 0) {
  const n = anim.frames.length;
  if (n <= 1) return 0;
  const k = start + (tick <= 0 ? 0 : Math.floor((tick - 1) / anim.fps));
  if (k < n) return k;
  if (!anim.loop) return n - 1;
  const span = n - anim.loop_start;
  return anim.loop_start + ((k - anim.loop_start) % span);
}

let tick = 0;
let running = false;
let last = 0;
let carry = 0;
let onTick = null;
let frame = 0;
let tickMs = 1000 / LOGIC_FPS;
export const setTickRate = (hz) => {
  tickMs = 1000 / hz;
};

export const motionTick = () => tick;

// one rAF loop, the display rate quantised to engine ticks: a frame that
// arrives late advances the tick as many times as its lateness holds whole
// ticks, so the clock keeps engine time rather than frame count
export function advance(now) {
  carry += now - last;
  last = now;
  let advanced = 0;
  while (carry >= tickMs) {
    carry -= tickMs;
    tick += 1;
    advanced += 1;
  }
  return advanced;
}
function step(now) {
  if (!running) return;
  if (advance(now)) onTick?.();
  frame = requestAnimationFrame(step);
}

export function setMotionRunning(on, repaint) {
  onTick = repaint;
  if (on === running) return;
  running = on;
  if (on) {
    last = performance.now();
    carry = 0;
    frame = requestAnimationFrame(step);
  } else cancelAnimationFrame(frame);
}

export const motionRunning = () => running;

// the scene's ticks count from when the path's sprites first appear, as the
// game constructs a camera's objects the moment it loads, so every object
// starts from its spawn frame on arrival; the Objects toggle coming on starts
// it over
let sceneEpoch = 0,
  sceneGen = 0;
export const sceneTick = () => tick - sceneEpoch;
export function resetScene() {
  sceneEpoch = tick;
  patrolEpoch = 0;
  sceneGen++;
  patrolGen++;
  chants = new WeakMap();
  for (const r of chanted) chants.set(r, [1]);
}

// Abe's chant, held over the records handed here by whoever stands in for
// him. A record's log is the scene ticks its chant came on and went off at, on
// first, and its brain hears the chant as of its own tick, from the step after
// a flip's, so a replay hears what the run heard. A scene that starts over
// keeps the chants still held
let chants = new WeakMap(),
  chanted = new Set();
export function setChanted(recs) {
  const at = Math.max(sceneTick(), 1);
  const held = new Set(recs);
  const flip = (r) => {
    if (!chants.has(r)) chants.set(r, []);
    chants.get(r).push(at);
  };
  for (const r of held) if (!chanted.has(r)) flip(r);
  for (const r of chanted) if (!held.has(r)) flip(r);
  chanted = held;
}
function chantedAt(r, T) {
  const log = chants.get(r);
  if (!log) return false;
  let n = log.length;
  while (n > 0 && log[n - 1] >= T) n--;
  return n % 2 === 1;
}

// the patrols count from the scene tick their toggle last came on
let patrolEpoch = 0,
  patrolGen = 0;
let patrolsOn = false;
export function setPatrolsRunning(on) {
  if (on && !patrolsOn) {
    patrolEpoch = sceneTick();
    patrolGen++;
  }
  patrolsOn = on;
}
export const patrolTick = () => (patrolsOn ? sceneTick() - patrolEpoch : null);

// the ticks a laser rests at an end: the engine's timer and three about it
const LASER_REST = 15 + 3;
// a laser's steps from edge to edge, and the ticks from its leaving one to its leaving the other
function laserSweep(cy) {
  const n = Math.ceil((cy.x2 - cy.x1) / cy.speed);
  return [n, n + LASER_REST - 1];
}

// a UXB blinks its pattern: every cycle is twelve updates, the first setting
// the flash and the third the tick light, and each digit spells so many red
// cycles before a green one, the cycle after the green loading the next red
function uxbState(digits, tick) {
  if (tick < 1) return { flash: false, green: false, at: 0 }; // as built
  const p = (tick - 1) % 12;
  const flash = p < 2;
  const at = flash ? p + 1 : p - 1;
  const period = digits.reduce((n, d) => n + d + 1, 0);
  let k = Math.floor((tick - 1) / 12) % period;
  for (const d of digits) {
    if (k <= d) return { flash, at, green: k === d - 1 };
    k -= d + 1;
  }
  return { flash, at, green: false };
}

// the ticks an asking stands for: its own and the two after it
const HEARD = 3;

const brainStates = new WeakMap();
const variantOf = (r) => (r.anim?.includes("@") ? r.anim.slice(r.anim.indexOf("@")) : "");

// a brain's state as its object's constructor leaves it, a copy stepped beside another's knowing the
// state that steps it as its host
function freshState(r, set, gen, host = null) {
  const cy = r.cycle;
  const variant = variantOf(r);
  const st = {
    gen,
    tick: 0,
    sub: 0,
    cur: r.anim ? r.anim.slice(0, r.anim.length - variant.length) : null,
    next: null,
    timer: 0,
    turn: 0,
    set: 1,
    flip: r.flip,
    dx: 0,
    dy: 0,
    m: null,
    emo: !!cy.emo,
    p: cy.p ?? null,
    w: cy.world ?? null,
    game: cy.game ?? null,
    r,
    ax: r.x,
    ay: r.y,
    anims: set.anims,
    fx: [],
    sounds: [],
    stops: [],
    seed: cy.seed,
    seed2: cy.seed,
    voice: cy.seed,
    dice: set.dice,
    sw: {},
    host,
  };
  // another object as this one meets it in its step at tick T: a copy of its
  // brain stepped beside this one, through T where its update comes first in
  // the tick and through the tick before where it comes after, its frame the
  // one the last animation step left it on; an object with no brain stands
  // where it was placed
  const peers = new Map();
  st.peer = (rec, T, first) => {
    const at = first ? T : T - 1;
    if (!rec.cycle) {
      const a = set.anims[rec.anim];
      const frame = a && (rec.frozen ? rec.frame : frameAt(a, T - 1, rec.frame));
      return {
        x: rec.x,
        y: rec.y,
        flip: rec.flip,
        scale: rec.scale,
        frame: a?.frames[frame] ?? null,
      };
    }
    let ps = peers.get(rec);
    if (!ps || ps.tick > at) peers.set(rec, (ps = freshState(rec, set, gen, st)));
    stepTo(ps, rec, set, at);
    const a = set.anims[ps.cur + variantOf(rec)];
    return {
      x: rec.x + ps.dx,
      y: rec.y + ps.dy,
      flip: ps.flip,
      scale: rec.scale,
      frame: a?.frames[frameAt(a, T - ps.set)] ?? null,
    };
  };
  STARTS[cy.brain]?.(st, r);
  return st;
}

// a brain stepped a tick at a time to `want`
function stepTo(st, r, set, want) {
  const cy = r.cycle;
  const variant = variantOf(r);
  const rnd = () => st.dice[st.seed++ & 255];
  while (st.tick < want) {
    const T = ++st.tick;
    const was = st.cur;
    const a = was && set.anims[was + variant];
    const frame = a ? frameAt(a, T - st.set) : 0;
    const last = !!a && frame === a.frames.length - 1;
    // an animation is done once its step has passed its last frame
    const done = !!a && T - st.set > a.frames.length * a.fps;
    st.m = { last, frame, done };
    st.chant = !cy.patrol && chantedAt(r, T);
    const now = SPAWN_FRAME + T;
    BRAINS[cy.brain](st, now, rnd);
    MOTIONS[st.cur]?.(st, last, frame, rnd, now);
    if (st.cur !== was) st.set = T;
    // an animation its object has stopped does not step
    if (st.still) st.set += 1;
    if (st.fx.length) stepEffects(st, now, rnd);
    if (st.sounds.length) st.sounds = st.sounds.filter((s) => T - s.tick < HEARD);
    if (st.stops.length) st.stops = st.stops.filter((s) => T - s.tick < HEARD);
  }
}

// a brain's state at a tick, stepped on from where it last stood. A state
// belongs to the clock generation it was built in: one from an earlier
// generation is replaced, while one ahead of the ask within the same generation
// is kept and the ask answered from a throwaway, so only that ask replays
export function brainAt(r, set, tick) {
  const cy = r.cycle;
  const want = Math.max(tick, 1);
  const gen = cy.patrol ? patrolGen : sceneGen;
  const cached = brainStates.get(r);
  const current = cached && cached.gen === gen ? cached : null;
  let st = current && current.tick <= want ? current : null;
  if (!st) {
    st = freshState(r, set, gen);
    if (!current) brainStates.set(r, st);
  }
  stepTo(st, r, set, want);
  return {
    anim: (st.show ?? st.cur) + variantOf(r),
    at: st.show ? tick : tick - st.set + 1,
    flip: st.flip,
    state: st,
    dx: st.dx,
    dy: st.dy,
    hidden: !!st.hidden,
    seen: st.seen ?? null,
    rgb: st.rgb ?? null,
  };
}

// the door lights share one timer: at rest between windows and, in each,
// brightening and dimming on a half sine over the window, the rest and the
// window rolled from the dice
const halfSine = (a) => (a < 128 ? sine16(a) : 0) / 65536;
const LIGHT_REST = 32;
const pulses = new WeakMap();
export function lightLevel(set, tick) {
  let p = pulses.get(set);
  if (!p) {
    p = { seed: 0, windows: [{ next: 0, end: 0 }] };
    p.windows[0].end = roll(p, set.dice, 30, 45);
    pulses.set(set, p);
  }
  const w = p.windows;
  while (w[w.length - 1].end < tick) {
    const next = w[w.length - 1].end + 1 + roll(p, set.dice, 6, 20);
    w.push({ next, end: next + roll(p, set.dice, 30, 45) });
  }
  if (tick <= 0) return LIGHT_REST;
  let lo = 0,
    hi = w.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (w[mid].end < tick) lo = mid + 1;
    else hi = mid;
  }
  const { next, end } = w[lo];
  if (tick < next) return LIGHT_REST;
  const angle = Math.trunc((128 * (tick - next)) / (end - next)) & 255;
  return Math.min(255, Math.trunc(255 * halfSine(angle)) + LIGHT_REST);
}
const roll = (p, dice, min, max) => min + (dice[p.seed++ & 255] % (max - min + 1));

// what a record stands in at a tick, after the cycles the game runs without a
// player, whichever of its frames shows then
export function poseAt(r, set, tick, patrolAt = tick) {
  const anims = set.anims;
  let anim = r.anim,
    x = r.x,
    y = r.y,
    flip = r.flip,
    moved = false,
    rgb = r.rgb,
    seen = null;
  const cy = r.cycle;
  let at = tick; // the tick the shown animation counts from
  if (cy) {
    if (cy.kind === "brain" && (patrolAt !== null || !cy.patrol)) {
      const w = brainAt(r, set, cy.patrol ? patrolAt : tick);
      if (w.hidden) return null;
      anim = w.anim;
      at = w.at;
      x += w.dx;
      y += w.dy;
      flip = w.flip;
      moved = !!cy.patrol;
      if (w.rgb) rgb = w.rgb;
      seen = w.seen;
    } else if (cy.kind === "uxb") {
      const st = uxbState(cy.digits, tick);
      if (st.flash) anim = "Bomb_Flash";
      else anim = st.green ? "Bomb_RedGreenTick@GreenFlash" : "Bomb_RedGreenTick";
      at = st.at;
    } else if (cy.kind === "laser") {
      // out to the far edge and back, each way the sweep and then the rest
      const [n, half] = laserSweep(cy);
      const p = tick % (2 * half);
      const out = Math.min(p % half, n);
      const d = (p < half ? out : n - out) * cy.speed;
      x = cy.left ? cy.x2 - d : cy.x1 + d;
    } else if (cy.kind === "pulse") {
      const level = lightLevel(set, tick);
      rgb = cy.red ? [level, LIGHT_REST, LIGHT_REST] : [level, level, level];
    } else if (cy.kind === "chime") {
      x = cy.x - (5 * sine16(4 * tick)) / 65536;
      y = cy.y - (3 * sine16(3 * tick)) / 65536;
    } else if (cy.kind === "orbit" || cy.kind === "sway") {
      const a = cy.phase + cy.turn * tick;
      let rx = cy.rx;
      if (cy.abe) {
        // the width walks between 30 and 0 one unit a tick, turning at each end
        const t = cy.abe.dir < 0 ? 60 - cy.abe.width + tick : cy.abe.width + tick;
        const w = 30 - Math.abs((t % 60) - 30);
        rx = w * (cy.rx / 30);
      }
      x = cy.cx + Math.floor(cosine16(a) * rx) / 65536;
      y = cy.cy + Math.floor(-sine16(a) * cy.ry) / 65536;
    }
  }
  const a = anims[anim];
  return a ? { name: anim, anim: a, at, x, y, flip, moved, rgb, seen } : null;
}

// what a record shows at a tick: its pose in the frame it has come to
export function resolveRecord(r, set, tick, patrolAt = tick) {
  const pose = poseAt(r, set, tick, patrolAt);
  if (!pose) return null;
  const { at, seen, ...shown } = pose;
  shown.frame = r.frozen ? r.frame : frameAt(shown.anim, at, r.frame);
  // a brain's own test of the frame, where the engine's render makes one
  if (seen && !seen(shown.anim.frames[shown.frame])) return null;
  if (r.cycle?.kind === "wall" && Math.floor(tick / 8) % 2) shown.flip = !shown.flip;
  return shown;
}

const RAW_RGB = [128, 128, 128];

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
      out.push({
        kind: "sprite",
        anim: a,
        name: p.anim,
        frame,
        x: p.x,
        y: p.y,
        scale: p.scale,
        layer: p.layer,
        blend: p.blend,
        rgb: p.rgb,
        cam: p.cam ?? null,
        bare: fly,
        age: fly ? null : at - p.born,
      });
    } else if (p.kind === "leaf") {
      // drawn in the frames whose bounding rect meets its screen
      const a = set.anims[p.anim];
      if (!a || p.born > at) continue;
      const frame = frameAt(a, at - p.born + 1);
      const x = p.x / 65536,
        y = p.y / 65536;
      if (!rectsMeet(boundingRect(a.frames[frame], x, y, p.scale, false), p.win)) continue;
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
        age: at - p.born,
      });
    } else if (p.kind === "burst") {
      // the pieces draw the burst's own frame, opaque and unmodulated
      const a = set.anims[p.anim];
      if (!a || p.born > at) continue;
      const frame = frameAt(a, at - p.born + 1);
      for (const q of burstParts(p))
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
          semi: false,
          rgb: RAW_RGB,
          cam: p.cam,
          copy: q.copy,
          age: at - p.born,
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
    }
  }
  if (st.text) out.push({ ...st.text, layer: r.layer });
  if (st.strip) out.push({ ...st.strip, layer: r.layer, lean: leanOf(st.strip.pts) });
  return out;
}

// the ticks a watched brain is kept where it stood on: those an asking of the ticks heard may look at
const TRAIL = 2 * HEARD;
const leftAt = (st) => ({
  cur: st.cur,
  set: st.set,
  flip: st.flip,
  dx: st.dx,
  dy: st.dy,
  hidden: !!st.hidden,
});
// a copy of a record's brain stepped for the records with no brain that look at it, in the
// generation of its own clock, as each of its last ticks left it
const watched = new WeakMap();
function watch(rec, set, at) {
  const gen = rec.cycle.patrol ? patrolGen : sceneGen;
  let w = watched.get(rec);
  if (!w || w.gen !== gen || at <= w.st.tick - TRAIL) {
    const st = freshState(rec, set, gen);
    w = { gen, st, trail: new Map([[0, leftAt(st)]]) };
    watched.set(rec, w);
  }
  while (w.st.tick < at) {
    stepTo(w.st, rec, set, w.st.tick + 1);
    w.trail.set(w.st.tick, leftAt(w.st));
    w.trail.delete(w.st.tick - TRAIL);
  }
  return w.trail.get(at);
}

// another record as the update of a record with no brain meets it at scene tick T, the patrols at
// their own tick then or held: where it is drawn, in the frame the last animation step left it on,
// its brain stepped through the tick where its update comes first and through the tick before
// where it comes after; null where it shows nothing
function standing(rec, set, T, patrolT, first) {
  const cy = rec.cycle;
  if (cy?.kind !== "brain" || (cy.patrol && !(patrolT >= 1))) {
    // a body that shows nothing steps the animation its mark names all the same
    const held = rec.anim === null ? set.anims[rec.lives?.art] : null;
    const p = held
      ? { ...rec, anim: held, frame: frameAt(held, T - 1, rec.frame) }
      : resolveRecord(rec, set, T - 1, null);
    return p && { x: p.x, y: p.y, flip: p.flip, scale: rec.scale, frame: p.anim.frames[p.frame] };
  }
  const now = cy.patrol ? patrolT : T;
  const was = watch(rec, set, first ? now : now - 1);
  const a = was.hidden || was.cur === null ? null : set.anims[was.cur + variantOf(rec)];
  if (!a) return null;
  const frame = a.frames[frameAt(a, now - was.set)];
  return { x: rec.x + was.dx, y: rec.y + was.dy, flip: was.flip, scale: rec.scale, frame };
}

// what the update of a record with no brain asks the engine's player for at a
// tick, by its cycle's kind: one of the kind's statements in SOUNDS, several in
// the order it asks them, or nothing; a kind is handed, with its record, the set
// and the tick, a look at another record as its update meets it then
export const ASKS = {};
// the name a kind's object keeps the voices of its call under, each call stopping the last's
export const KEEPS = {};
// the dice a kind's asking at a tick makes its statement's rolls on
export const DICE = {};

// the plain call for an effect whose row has no pitch of its own
const plain = (game, object, effect, volume) => ({
  game,
  object,
  routine: "plain",
  effect,
  volume,
  pitch: 0,
});

// a UXB asks as its update sets the tick light, for the tick of the light coming on
SOUNDS.uxb = {
  "AO green": plain("AO", "UXB", "GreenTick", 35),
  "AO red": plain("AO", "UXB", "RedTick", 35),
  "AE green": plain("AE", "UXB", "GreenTick", 35),
  "AE red": plain("AE", "UXB", "RedTick", 35),
};
ASKS.uxb = ({ cycle }, set, T) => {
  const { flash, at, green } = uxbState(cycle.digits, T);
  return flash || at !== 1 ? null : SOUNDS.uxb[`${cycle.game} ${green ? "green" : "red"}`];
};

// a Mine asks on every update that finds its body's loop on its second frame
SOUNDS.mine = { AO: plain("AO", "Mine", "RedTick", 35), AE: plain("AE", "Mine", "RedTick", 35) };
ASKS.mine = (r, set, T) =>
  resolveRecord(r, set, T - 1)?.frame === 1 ? SOUNDS.mine[r.cycle.game] : null;

// a bomb that hums for its camera's and runs no brain keys its hum anew on every update that finds
// its animation on its first frame or its eighth
SOUNDS.hum = {
  AO: plain("AO", "MovingBomb", "SecurityOrb", 80),
  AE: plain("AE", "MovingBomb", "SecurityOrb", 80),
  "AE behind": { ...plain("AE", "MovingBomb", "SecurityOrb", 80), half: true },
};
KEEPS.hum = "hum";
ASKS.hum = ({ cycle, scale }, set, T) =>
  T > 1 && [0, 7].includes(frameAt(set.anims.MovingBomb, T - 1))
    ? SOUNDS.hum[cycle.game === "AE" && scale < 1 ? "AE behind" : cycle.game]
    : null;

// a motion detector asks on the update after the one that brings its laser to rest at an end, at
// no volume, which asks for the row's own, and Exoddus's through the call that sides a sound
SOUNDS.laser = {
  AO: plain("AO", "MotionDetector", "MenuNavigation", 0),
  AE: { ...plain("AE", "MotionDetector", "MenuNavigation", 0), routine: "camera" },
  "AE behind": {
    ...plain("AE", "MotionDetector", "MenuNavigation", 0),
    routine: "camera",
    half: true,
  },
};
ASKS.laser = ({ cycle, scale }, set, T) => {
  const [n, half] = laserSweep(cycle);
  if (T % half !== n + 1) return null;
  return SOUNDS.laser[cycle.game === "AE" && scale < 1 ? "AE behind" : cycle.game];
};

// a Paramite with no brain pants as one with a brain does, on every update that finds its point in
// the camera
const panting = (game) => ({
  game,
  object: "Paramite",
  routine: "seq",
  effect: "seq/PARAPANT",
  repeat: 1,
  restart: 0,
});
SOUNDS.panting = { AO: panting("AO"), AE: panting("AE") };
ASKS.panting = ({ cycle }) => (cycle.seen ? SOUNDS.panting[cycle.game] : null);

// a dove in its camera asks for its flock's cooing on every update, a call its game makes for good
// while its flag for the flock's is clear, and stops as the dove is destroyed
const cooing = (game) => ({
  game,
  object: "Dove",
  routine: "seq",
  effect: "seq/PIGEONS",
  repeat: 0,
  restart: 1,
  flagged: true,
});
const hush = (game) => ({
  game,
  object: "Dove",
  routine: "seqstop",
  effect: "seq/PIGEONS",
  destructor: true,
});
SOUNDS.flock = { AO: cooing("AO"), AE: cooing("AE"), "AO hush": hush("AO"), "AE hush": hush("AE") };
ASKS.flock = ({ cycle }) => (cycle.seen ? SOUNDS.flock[cycle.game] : null);

// a portal's dove asks so too as it circles, in the camera or out of it
SOUNDS.orbit = {
  AO: { ...cooing("AO"), object: "BirdPortal" },
  AE: { ...cooing("AE"), object: "BirdPortal" },
};
ASKS.orbit = ({ cycle }) => SOUNDS.orbit[cycle.game];

// a timer set a roll ahead as it runs out: its place in the dice on a tick it does so, else nothing
const TIMERS = new WeakMap();
function timed(cycle, dice, T, first, calls) {
  let held = TIMERS.get(cycle);
  if (held?.dice !== dice) {
    held = { dice, last: first, at: cycle.seed, runs: new Map([[first, cycle.seed]]) };
    TIMERS.set(cycle, held);
  }
  while (held.last < T) {
    held.last += 24 + (dice[(held.at + calls) & 255] % 17);
    held.at += calls + 1;
    held.runs.set(held.last, held.at);
  }
  return held.runs.get(T);
}

// a waiting portal coos on its second update and then as its timer runs out, its call rolling nothing
const coo = (game) => plain(game, "BirdPortal", "Dove", 35);
SOUNDS.coo = { AO: coo("AO"), AE: coo("AE"), "AE behind": { ...coo("AE"), half: true } };
ASKS.coo = ({ cycle }, set, T) => {
  if (timed(cycle, set.dice, T, 2, 0) === undefined) return null;
  return SOUNDS.coo[cycle.game === "AE" && cycle.half ? "AE behind" : cycle.game];
};

// an electric wall sparks on its first update and then as its timer runs out, its call rolling a pitch
const spark = (game) => ({
  game,
  object: "ElectricWall",
  routine: "camera",
  effect: "BirdPortalSpark",
  volume: 45,
  pitch: [-1, 1],
});
// and on every third frame buzzes for each living object that stands within fifty units of it to
// either side and does not touch it
const buzz = (game) => ({ ...spark(game), effect: "ElectricGateLoud" });
SOUNDS.wall = {
  AO: spark("AO"),
  AE: spark("AE"),
  "AE behind": { ...spark("AE"), half: true },
  "AO buzz": buzz("AO"),
  "AE buzz": buzz("AE"),
  "AE buzz behind": { ...buzz("AE"), half: true },
};
const sparked = ({ cycle }, set, T) => timed(cycle, set.dice, T, 1, 1);
// a wall's rect as its update takes it: its frame's own five units down, four units either side of its point
function wallRect(r, set, T) {
  const { at } = r.cycle;
  const a = set.anims[r.anim];
  const [, top, , foot] = boundingRect(a.frames[frameAt(a, T - 1, r.frame)], at.x, at.y, r.scale);
  return [at.x - 4, top + 5, at.x + 4, foot + 5];
}
// a living object's rect as a wall's update finds it: its own, or its body's frame's at its point
function livingRect({ rec, first }, see) {
  const { rect, off } = rec.lives;
  if (rect) return rect;
  const p = see(rec, first);
  if (!p?.frame) return null;
  return boundingRect(p.frame, p.x - off[0], p.y - off[1], p.scale, p.flip, rec.flipY);
}
const REACH = 50;
// how a wall's update finds each living object beside it: touching its rect, in reach of its buzz or neither
function beside(r, set, T, see) {
  const own = wallRect(r, set, T);
  return r.cycle.near.map((o) => {
    const rect = livingRect(o, see);
    if (!rect) return null;
    if (rectsMeet(own, rect)) return "touch";
    const [x1, y1, x2, y2] = rect;
    return rectsMeet(own, [x1 - REACH, y1, x2 + REACH, y2]) ? "reach" : null;
  });
}
// what a wall's update finds of each at scene tick T, the patrols at their own tick then or held
export const wallMeets = (r, set, T, patrolT = T) =>
  beside(r, set, T, (rec, first) => standing(rec, set, T, patrolT, first));
ASKS.wall = (r, set, T, see) => {
  const { game, half, near } = r.cycle;
  const behind = game === "AE" && half ? " behind" : "";
  const asked = sparked(r, set, T) === undefined ? [] : [SOUNDS.wall[game + behind]];
  if (!near.length || (SPAWN_FRAME + T) % 3) return asked;
  for (const how of beside(r, set, T, see))
    if (how === "reach") asked.push(SOUNDS.wall[`${game} buzz${behind}`]);
  return asked;
};
// a spark's byte is its timer's run's first; a tick's buzzes read on from the wall's place that many ticks on
DICE.wall = (r, set, T) => {
  let run = sparked(r, set, T);
  let at = r.cycle.seed + T;
  return () => {
    if (run === undefined) return set.dice[at++ & 255];
    const byte = set.dice[run & 255];
    run = undefined;
    return byte;
  };
};

// the statements the update of a record with no brain asks by at scene tick T, in its order, the
// patrols at their own tick then or held: its cycle's kind's, or those of the kind given
export function statedAt(r, set, T, patrolT = T, kind = r.cycle?.kind) {
  const stated = ASKS[kind]?.(r, set, T, (rec, first) => standing(rec, set, T, patrolT, first));
  return stated ? [stated].flat() : [];
}

// what a record sounds at a tick: what its brain, or with no brain its update,
// asked the engine's player for on that tick and the two before it, with the
// stops made then of what it keeps, each dropped three ticks on so
// that a frame come late plays no burst, and the generation those ticks count
// in, the scene's or the patrols'; a patrol held in place asks as the kind its
// cycle names for its rest; null where the record sounds nothing
export function resolveSounds(r, set, tick, patrolAt = tick) {
  const cy = r.cycle;
  if (!cy) return null;
  const resting = cy.kind === "brain" && !!cy.patrol && patrolAt === null;
  const kind = resting ? cy.rest : cy.kind;
  if (kind !== "brain") {
    if (!ASKS[kind]) return null;
    const shots = [],
      stops = [];
    const name = KEEPS[kind];
    for (let T = Math.max(tick - HEARD + 1, 1); T <= tick; T++) {
      const made = statedAt(r, set, T, patrolAt === null ? null : patrolAt - (tick - T), kind);
      if (!made.length) continue;
      const st = { tick: T, sounds: shots, stops };
      if (name) stop(st, name);
      const dice = DICE[kind]?.(r, set, T);
      for (const one of made) {
        sound(st, dice, one);
        if (name) keep(st, name);
      }
    }
    return { gen: resting ? `${sceneGen} at rest` : sceneGen, shots, stops };
  }
  const at = cy.patrol ? patrolAt : tick;
  const st = brainAt(r, set, at).state;
  const held = (events) => events.filter((s) => s.tick <= at);
  return { gen: st.gen, shots: held(st.sounds), stops: held(st.stops) };
}
