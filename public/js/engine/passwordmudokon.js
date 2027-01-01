// Oddysee's Mudokons that have a password, with nobody to answer them.
// No DOM, so it stays importable in bare Node.

import { BRAINS, MOTIONS, SPAWN_FRAME, STARTS } from "./patrolkit.js";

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
