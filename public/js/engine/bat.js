import { moveOnLine, raycast } from "./collide.js";
import { BRAINS, SOUNDS, STARTS, TRACK, place, randomRange, sound, voiced } from "./patrolkit.js";

// ---- Bat: hangs its while, takes off and flies its line to the chain's end,
// where the game removes it; the map returns it to its perch, as a fresh screen would
STARTS.bat = (st) => {
  const s = st.w.spawn;
  const hit = raycast(st.w.lines, s.x1, s.y1, s.x2, s.y2, TRACK);
  st.line = hit ? hit.line : null;
  const [ax, ay] = hit ? st.w.lines[hit.line] : [s.x1, s.y1];
  st.x = st.x0 = ax;
  st.y = st.y0 = ay;
  st.velx = 0;
  st.state = "wait";
  st.timer = null;
};

// a Bat's call as it flies, one of two rows by a roll, and its squeak, a sequence started over
SOUNDS.bat = {
  AO: {
    game: "AO",
    object: "Bat",
    routine: "plain",
    effect: { roll: ["Bat1", "Bat2"] },
    volume: [20, 26],
    pitch: [-127, 127],
  },
  "AO squeak": {
    game: "AO",
    object: "Bat",
    routine: "seq",
    effect: "seq/BATSQUEK",
    repeat: 1,
    restart: 1,
  },
};

BRAINS.bat = (st, now, rnd) => {
  if (st.line === null) return;
  const speed = st.p.speed;
  const fly = () => {
    st.velx = Math.min(st.velx + 1.8, speed);
    const r = moveOnLine(st.w.lines, st.w.links, st.line, st.x, st.y, st.velx, true);
    if (!r) return false;
    st.line = r.line;
    st.x = r.x;
    st.y = r.y;
    return true;
  };
  switch (st.state) {
    case "wait":
      if (st.timer === null) st.timer = now + st.p.wait;
      else if (now > st.timer) {
        st.state = "takeoff";
        st.velx = 0;
        st.cur = "Bat_Unknown";
      }
      break;
    case "takeoff":
      fly();
      if (st.m.last) {
        st.state = "flying";
        st.cur = "Bat_Flying";
        st.timer = now + randomRange(st, rnd, 0, 90);
      }
      break;
    case "flying":
      if (st.m.frame % 3 === 0) sound(st, voiced(st), SOUNDS.bat.AO);
      if (now > st.timer) {
        sound(st, null, SOUNDS.bat["AO squeak"]);
        st.timer = now + randomRange(st, rnd, 120, 240);
      }
      if (!fly()) {
        const perch = raycast(
          st.w.lines,
          st.w.spawn.x1,
          st.w.spawn.y1,
          st.w.spawn.x2,
          st.w.spawn.y2,
          TRACK,
        );
        st.line = perch.line;
        st.x = st.x0;
        st.y = st.y0;
        st.velx = 0;
        st.state = "wait";
        st.timer = null;
        st.cur = "Bat";
      }
  }
  place(st);
};
