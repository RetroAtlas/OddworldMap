import { emitRing } from "./effects.js";
import { BRAINS, SPAWN_FRAME, STARTS, scaleOf } from "./patrolkit.js";

// ---- a slap lock: while it holds its ghost it shakes, first after a short roll and then after a long
// one each time, and one that gives invisibility pulses a ring on the frame count's multiples of 64
const IDLE = "SlapLock_Initiate",
  SHAKES = "SlapLock_Shaking";
const REST = 25;
STARTS.slapLock = (st) => {
  st.timer = SPAWN_FRAME + REST + (st.dice[st.seed++ & 255] & 7);
};
BRAINS.slapLock = (st, now, rnd) => {
  const { ghost, pulses } = st.p;
  if (pulses && (now & 63) === 0)
    emitRing(st, st.ax, st.ay - 40 * scaleOf(st), [0, 255, 0], pulses);
  if (st.cur === SHAKES) {
    if (!st.m.last) return;
    st.cur = IDLE;
    st.timer = now + REST + rnd();
  } else if (ghost && now > st.timer) st.cur = SHAKES;
};
