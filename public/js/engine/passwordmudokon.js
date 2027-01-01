// Oddysee's Mudokons that have a password, with nobody to answer them.
// No DOM, so it stays importable in bare Node.

import { moveOnLineFixed } from "./linewalk.js";
import {
  BRAINS,
  MOTIONS,
  SPAWN_FRAME,
  STARTS,
  followMe,
  fpDiv,
  grid,
  place,
  scaleOf,
  wall,
} from "./patrolkit.js";

const FP = 65536;
const HELLO = 60; // the ticks one stands before its hello

// ---- the ring's: a hello once, or the lever before it pulled at once by one that acts unasked
STARTS.ringMudokon = (st) => {
  st.timer = SPAWN_FRAME + HELLO;
  if (st.p.pulls) st.next = "Mudokon_LeverUse";
};
BRAINS.ringMudokon = (st, now) => {
  if (!st.p.pulls && now === st.timer + 1) st.next = "Mudokon_Speak2";
};

const thenStands = (st, last) => {
  if (last) st.cur = "Mudokon_Idle";
};
Object.assign(MOTIONS, { Mudokon_Speak2: thenStands, Mudokon_LeverUse: thenStands });

// ---- the lift's: it walks in as far as its record has it, and says its hello where it comes to
// stand. One a wall stops waits for the rest of its way for good, and one whose floor ends stands at
// the edge while it is counted down
const COMES = 120; // the ticks it stands before it walks
const WAITING = 0,
  WALKING = 1,
  THERE = 2;
STARTS.liftMudokon = (st) => {
  const { line, far } = st.p;
  const { x, y } = st.w.spawn;
  const timer = SPAWN_FRAME + COMES;
  Object.assign(st, { line, left: far, x, y, x0: x, y0: y, velx: 0, sub: WAITING, timer });
};
BRAINS.liftMudokon = (st, now) => {
  if (st.sub === WAITING && now > st.timer) {
    st.velx = (fpDiv(grid(st), 9) / FP) * (st.flip ? -1 : 1);
    st.next = "Mudokon_WalkBegin";
    st.sub = WALKING;
  } else if (st.sub === WALKING) {
    st.left -= Math.abs(st.velx);
    if (st.left >= 0) return;
    st.cur = "Mudokon_Idle";
    st.sub = THERE;
    st.timer = now + 1 + HELLO;
  } else if (st.sub === THERE && now === st.timer + 1) st.next = "Mudokon_Speak2";
};

function blocked(st) {
  if (!wall(st, 50 * scaleOf(st), st.velx)) return false;
  st.cur = "Mudokon_Idle";
  st.velx = 0;
  return true;
}
function stride(st) {
  const { lines, links } = st.w;
  const [x, y, dist] = [st.x, st.y, st.velx].map((v) => v * FP);
  const on = st.line === null ? null : moveOnLineFixed(lines, links, st.line, x, y, dist);
  if (on) Object.assign(st, { line: on.line, x: on.x / FP, y: on.y / FP });
  else {
    st.line = null;
    st.x += st.velx;
    st.cur = "Mudokon_Idle";
  }
  place(st);
}
MOTIONS.Mudokon_WalkBegin = (st, last) => {
  if (blocked(st)) return;
  if (last) st.cur = "Mudokon_Walk";
  stride(st);
};
MOTIONS.Mudokon_Walk = (st, last, frame) => {
  if (blocked(st)) return;
  stride(st);
  if (st.line !== null && (frame === 5 || frame === 14)) followMe(st, false);
};
