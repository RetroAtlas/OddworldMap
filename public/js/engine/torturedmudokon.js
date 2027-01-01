import { BRAINS, STARTS, randomRange } from "./patrolkit.js";

// ---- a tortured Mudokon: each time its body is found on the last frame before its shock a roll
// sends it back to its first, two times in three, or on through the shock, and from there to its
// last an arc stands behind it. The body and the arc are two records running one brain
const CALM = 6;

STARTS.torture = (st, r) => {
  const { body, killed } = st.p;
  const roll = () => st.dice[st.seed++ & 255];
  if (!killed) st.set -= randomRange(st, roll, 0, st.anims[body].frames.length - 1);
  if (r.anim !== body) Object.assign(st, { cur: body, show: r.anim });
  st.arc = true;
};
BRAINS.torture = (st, now, rnd) => {
  const { frame, last } = st.m;
  if (last) st.arc = false;
  if (frame === CALM) {
    if (randomRange(st, rnd, 0, 2)) st.set = st.tick - 1;
    else st.arc = true;
  }
  st.hidden = !!st.show && !st.arc;
};

// one let go falls, and is gone
BRAINS.letGo = (st) => {
  st.hidden = st.m.last;
};
