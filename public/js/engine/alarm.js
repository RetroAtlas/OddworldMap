// ---- an alarm: red laid over its screen, coming up in four steps, held, and gone in four, over and
// over for as long as its record has it last
import { BRAINS } from "./patrolkit.js";

const STEP = 25;
const ROUND = 40; // the ticks from one rise to the next
// the red of the n-th tick of its rounds
const redAt = (n) => STEP * Math.max(Math.min(n % ROUND, 4, 24 - (n % ROUND)), 0);
export const reddened = (n, blend, cam) => {
  const red = redAt(n);
  return red ? { rgb: [red, 0, 0], blend, layer: 39, cam } : null;
};

BRAINS.alarm = (st) => {
  const { duration, cam } = st.p;
  st.tint = st.tick - 1 <= duration ? reddened(st.tick - 1, 3, cam) : null;
};
