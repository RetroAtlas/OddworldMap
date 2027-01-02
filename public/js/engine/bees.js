// Oddysee's bees as the PlayStation overlays fly them: a swarm steers about a point, which stands
// at a honey sack's own or a nest's, or runs up the track a hole sends its swarms along.
// No DOM, so it stays importable in bare Node.

import { rectsMeet } from "./collide.js";
import { within } from "./effects.js";
import { moveOnLineFixed } from "./linewalk.js";
import { BRAINS, SPAWN_FRAME, STARTS, cosine16, sine16 } from "./patrolkit.js";

const FP = 65536;
const SWARMS = 4; // the swarms a screen keeps alive
const BEES = 15; // the most bees of a swarm
const TURN = 5; // the ticks a bee holds a turn for
const NEAR = 20 * FP; // how near its point across a bee leaves off being sped to it
const DRIP = 90; // the ticks a sack's timer runs between two drips
const BEE_RGB = [105, 105, 105];
const DRIP_RGB = [128, 128, 128];

// the middle of the eighth of the engine's circle a point so far across and down lies in
function towards(dx, dy) {
  const [across, down] = [Math.abs(dx), Math.abs(dy)];
  if (dy < 0) {
    if (dx > 0) return down < across ? 0x10 : 0x30;
    return across < down ? 0x50 : 0x70;
  }
  if (dx < 0) return down < across ? 0x90 : 0xb0;
  return across < down ? 0xd0 : 0xf0;
}

// a tick of one bee in raw 16.16: a turn a quarter of the way to its point, and a stride rolled
// each way along the angle it has
function steer(b, { tx, ty, speed }, now, rnd) {
  const dx = tx - b.x;
  if (b.timer < now) {
    let turn = towards(dx, ty - b.y) - b.angle;
    if (turn > 127) turn -= 255;
    else if (turn < -127) turn += 255;
    b.turn = turn >> 2;
    b.timer = now + TURN;
  }
  b.x += (4 + (rnd() & 3)) * cosine16(b.angle);
  b.y -= (4 + (rnd() & 3)) * sine16(b.angle);
  if (Math.abs(dx) > NEAR) b.x += dx > 0 ? speed : -speed;
  b.angle = (b.angle + b.turn) & 255;
}

// a tick of a swarm, and whether it lives on: one on a track goes with its point to the track's
// end, and one that hovers lives while its first bee is on its screen. A bee joins it a tick
function fly(s, { lines, links, win }, now, rnd) {
  let alive = true;
  if (s.line === null) alive = within(win, Math.trunc(s.x / FP), Math.trunc(s.y / FP));
  else {
    const on = moveOnLineFixed(lines, links, s.line, s.tx, s.ty, s.speed + FP);
    if (on) Object.assign(s, { line: on.line, tx: on.x, ty: on.y });
    else alive = false;
  }
  for (const b of s.bees) steer(b, s, now, rnd);
  if (s.bees.length < s.asked) {
    const angle = rnd();
    s.bees.push({ x: s.x0, y: s.y0, angle, turn: (rnd() >> 4) - 8, timer: now + TURN });
  }
  if (s.bees.length) [s.x, s.y] = [s.bees[0].x, s.bees[0].y];
  return alive;
}

// one made past those a screen keeps is dead as it is made
function launch(st, k) {
  if (st.swarms.length === SWARMS) return;
  const m = st.p.makers[k];
  const at = { x: m.x * FP, y: m.y * FP };
  st.swarms.push({
    kind: "swarm",
    anim: "Bee_Swarm",
    of: k,
    ...at,
    x0: at.x,
    y0: at.y,
    tx: m.track?.x ?? at.x,
    ty: m.track?.y ?? at.y,
    line: m.track?.line ?? null,
    speed: m.speed,
    asked: Math.min(m.bees, BEES),
    bees: [],
    scale: m.scale,
    layer: 38,
    rgb: BEE_RGB,
    win: st.p.win,
    cam: st.p.cam,
    placed: st.tick === 0,
    born: Math.max(st.tick, 1),
  });
}

// the bees of a swarm its render draws, those on its screen: the first by the swarm's animation and
// the rest as its copies
export function swarmParts({ bees, scale, win }) {
  const out = [];
  for (const b of bees) {
    const [x, y] = [b.x / FP, b.y / FP];
    if (within(win, x, y)) out.push({ x, y, scale, copy: out.length > 0 });
  }
  return out;
}

// a screen's makers run one brain between them, each record drawing what its own gives off. A sack
// and a nest have their swarm from the first, and a sack lets a drip fall on its timer; a hole lets a
// swarm go on its interval, and once more as its rect is found off its screen
STARTS.bees = (st) => {
  st.swarms = [];
  st.due = st.p.makers.map((m) => (m.hangs ? SPAWN_FRAME + DRIP : 0));
  st.p.makers.forEach((m, k) => m.hangs && launch(st, k));
};
BRAINS.bees = (st, now, rnd) => {
  const { makers, own, win, cam, lift } = st.p;
  makers.forEach((m, k) => {
    if (m.hangs) {
      if (k !== own || now <= st.due[k]) return;
      st.due[k] = now + DRIP;
      if (!m.drip) return;
      const [x, y] = m.drip;
      const looks = { layer: 22, scale: 1, blend: 0, rgb: DRIP_RGB };
      st.fx.push({
        kind: "sprite",
        anim: "Honey_Drip",
        x,
        y,
        ...looks,
        born: st.tick,
        cam,
        win,
        lift,
      });
    } else if (now >= st.due[k]) {
      if (!m.stopped) launch(st, k);
      st.due[k] = rectsMeet(m.rect, win) ? now + m.interval : Infinity;
    }
  });
  st.swarms = st.swarms.filter((s) => fly(s, st.p, now, rnd));
  st.fx = st.fx.filter((p) => p.kind === "sprite").concat(st.swarms.filter((s) => s.of === own));
};
