import { BRAINS, STARTS, randomRange } from "./patrolkit.js";

// ---- a rock sack or a bone bag: it sways by an animation whose hold it has cleared, its update
// rolling how long each frame stands as it finds the last one's hold run out
const HOLD = [2, 10];

STARTS.sack = (st) => {
  st.frame = 0;
  st.hold = 0;
};

BRAINS.sack = (st, now, rnd) => {
  if (st.tick === 1) return; // its first step shows the frame it is built in
  if (!st.hold) st.hold = randomRange(st, rnd, ...HOLD);
  st.hold--;
  if (!st.hold) st.frame = (st.frame + 1) % st.anims[st.r.anim].frames.length;
};
