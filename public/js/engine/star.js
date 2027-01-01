import { BRAINS, SPAWN_FRAME, STARTS, randomRange, sine16 } from "./patrolkit.js";

// ---- a star over the Stockyards: it burns low for a few ticks and flares for a few, over and over,
// each for as long and the flare as bright as it rolls
const LOW = 96;
STARTS.star = (st) => {
  const roll = (min, max) => randomRange(st, () => st.dice[st.seed++ & 255], min, max);
  st.from = SPAWN_FRAME + roll(2, 8);
  st.to = st.from + roll(4, 8);
  st.glow = roll(96, 128);
  st.flare = roll(190, 255);
};
BRAINS.star = (st, now, rnd) => {
  let level = LOW;
  if (now > st.to) {
    st.from = now + randomRange(st, rnd, 2, 8);
    st.to = st.from + randomRange(st, rnd, 4, 8);
    st.flare = randomRange(st, rnd, 150, 180);
  } else {
    if (now < st.from) return;
    const turn = Math.trunc((128 * (now - st.from)) / (st.to - st.from));
    level = Math.min(st.glow + Math.floor((st.flare * sine16(turn)) / 65536), 255);
  }
  st.rgb = [level, level, level];
};
