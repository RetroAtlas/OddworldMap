// The rocks that trickle from a hoist leading off its screen, in raw 16.16: each falls from about
// the hoist's top, bounces once off what lies under it and falls on until it has left the screen.
// No DOM, so it stays importable in bare Node.

import { raycastFixed } from "./collide.js";
import { within } from "./effects.js";
import { BRAINS, STARTS, randomRange } from "./patrolkit.js";

const FP = 65536;
const GAIN = 0x9999; // six tenths of a unit an update
const FASTEST = 10 * FP;
const BOUNCE = -19660; // three tenths of its speed, back up

// what each roll lets fall, and the fewest and the most updates to the next
const FALLS = {
  AO: [
    ["HoistRock3", 5, 10],
    ["HoistRock1", 10, 20],
    ["HoistRock2", 30, 50],
    ["HoistRock3", 5, 10],
  ],
  AE: [
    ["HoistRock1", 5, 10],
    ["HoistRock2", 10, 20],
    ["HoistRock3", 30, 60],
    ["HoistRock1", 5, 10],
  ],
};
const SLOTS = { AO: Infinity, AE: 4 };

STARTS.hoistRocks = (st) => {
  st.rocks = [];
  st.next = 0;
};

// an update of a rock: one at its full speed is gone from the update that finds it off the screen
function fall(q, { lines, types, win }) {
  if (q.vy < FASTEST) q.vy += GAIN;
  else if (!within(win, Math.trunc(q.x / FP), Math.trunc(q.y / FP))) return true;
  const from = q.y;
  q.y += q.vy;
  const hit = q.bounced ? null : raycastFixed(lines, q.x, from, q.x, q.y, types);
  if (hit) {
    q.y = hit.y;
    q.vy = Math.floor((q.vy * BOUNCE) / FP);
    q.bounced = true;
  }
  return false;
}

BRAINS.hoistRocks = (st, now, rnd) => {
  const { x, y, spread, art, look } = st.p;
  const ao = st.game === "AO";
  const roll = (least, most) => randomRange(st, rnd, least, most);
  const kind = () => FALLS[st.game][roll(0, 3)];
  let slot = 0;
  while (st.rocks[slot]) slot++;
  if (st.tick >= st.next && slot < SLOTS[st.game]) {
    // Oddysee rolls what falls ahead of where, and Exoddus after
    const ahead = ao && kind();
    const at = { x: (x + roll(-spread, spread)) * FP, y: (y + roll(-4, 4)) * FP };
    const [anim, least, most] = ahead || kind();
    st.rocks[slot] = { kind: "rock", ...look, anim: art + anim, ...at, vy: 0, born: st.tick };
    // an object of Oddysee's put off so many updates skips as many and runs on the next
    st.next = st.tick + roll(least, most) + (ao ? 1 : 0);
  }
  st.rocks = st.rocks.map((q) => (q && !fall(q, st.p) ? q : null));
  st.fx = st.rocks.filter(Boolean);
};
