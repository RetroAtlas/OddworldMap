import { BRAINS, STARTS, randomRange } from "./patrolkit.js";

// ---- the flare of an Exoddus web line: it waits out a roll of ten at the line's top, then runs down
// it and, past its foot, starts again from the top
STARTS.webFlare = (st) => {
  st.wait = randomRange(st, () => st.dice[st.seed++ & 255], 0, 10);
};
BRAINS.webFlare = (st) => {
  const { speed, length } = st.p;
  if (st.wait > 0) st.wait--;
  else st.dy = st.dy + speed > length ? 0 : st.dy + speed;
  st.hidden = st.wait > 0;
};
