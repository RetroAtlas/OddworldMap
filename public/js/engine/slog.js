import {
  BRAINS,
  MOTIONS,
  SOUNDS,
  STARTS,
  randomRange,
  scaleOf,
  sound,
  voiced,
} from "./patrolkit.js";

// ---- the awake Slog: lies where it is placed, lifting its head to bark, growling and scratching

// an awake slog's sound through its class's routine, at the two sides it hands the player on its
// own screen and, for one of Exoddus's at half scale, the pitch it raises the row to
const slogSound = (game, word, side, pitch, half, before) => ({
  game,
  object: "Slog",
  routine: "slog",
  word,
  ...(before && { before }),
  effect: `slog/${word}`,
  left: side,
  right: side,
  pitch,
  ...(half && { half }),
});
// its scratch, a sequence started over, and its panting, one let be while it plays
const played = (game, effect, restart) => ({
  game,
  object: "Slog",
  routine: "seq",
  effect,
  repeat: 1,
  restart,
});
SOUNDS.slog = {
  "AO bark": slogSound("AO", 2, 100, [-256, 0]),
  "AO growl": slogSound("AO", 3, 60, 0),
  "AO lowers": slogSound("AO", 4, 50, 0),
  "AE bark": slogSound("AE", 2, 100, [-256, 0]),
  "AE bark behind": slogSound("AE", 2, 100, [1268, 1524], true),
  "AE growl": slogSound("AE", 3, 60, 0),
  "AE growl behind": slogSound("AE", 3, 60, 1524, true),
  "AE lowers": slogSound("AE", 4, 50, 0, false, [[0, 100]]),
  "AE lowers behind": slogSound("AE", 4, 50, 1524, true, [[0, 100]]),
  "AO scratch": played("AO", "seq/SSCRATCH", 1),
  "AE scratch": played("AE", "seq/SSCRATCH", 1),
  "AO pant": played("AO", "seq/PANTING", 0),
};
function slogSays(st, name) {
  const behind = st.game === "AE" && scaleOf(st) < 1; // Oddysee's routine reads no scale
  sound(st, voiced(st), SOUNDS.slog[`${st.game} ${name}${behind ? " behind" : ""}`]);
}

// the slog's two timers, which no constructor sets, are taken as long past;
// Exoddus's constructor ends on its own update, the brain's first state
STARTS.slog = (st) => {
  st.growlT = 0;
  st.scratchT = 0;
  if (st.game === "AE") st.sub = 4;
};

// an awake slog: a woof, a growl and a scratch on their own timers, which
// its first tick finds long past, from its own walk of the dice as well;
// Exoddus's update sets a stopped animation stepping again
BRAINS.slog = (st, now, rnd) => {
  if (st.game === "AE") st.still = false;
  if (st.sub === 0) {
    st.sub = 4;
    return;
  }
  const own = st.dice[st.seed2++ & 255];
  if (own % 64 === 0 && st.cur === "Slog_Idle") {
    st.cur = "Slog_MoveHeadUpwards";
    return;
  }
  if (now > st.growlT && st.cur === "Slog_Idle") {
    st.growlT = (rnd() % 32) + now + 60;
    st.cur = "Slog_Growl";
    st.next = "Slog_Idle";
  }
  if (now > st.scratchT && st.cur === "Slog_Idle") {
    st.scratchT = (rnd() % 32) + now + 120;
    st.cur = "Slog_Scratch";
    st.next = "Slog_Idle";
  }
};

Object.assign(MOTIONS, {
  // Oddysee's idle pants on every update that finds its point in the camera
  Slog_Idle(st) {
    if (st.game === "AO" && st.p?.seen) sound(st, null, SOUNDS.slog["AO pant"]);
  },
  Slog_MoveHeadUpwards(st, last, frame, rnd) {
    if (frame === 0 && st.tick !== st.set) {
      slogSays(st, "bark");
      st.woof = true;
    }
    if (last) {
      if (randomRange(st, rnd, 0, 100) < 30) slogSays(st, "lowers");
      if (st.game === "AO") st.seed2++; // its return to idle rolls a timer nothing reads
      st.cur = "Slog_Idle";
      st.next = null;
    }
  },
  Slog_Scratch(st, last, frame) {
    if (frame === 4) sound(st, null, SOUNDS.slog[`${st.game} scratch`]);
    if (st.next && last) {
      st.cur = st.next;
      st.next = null;
    }
  },
  // a growl after a woof stops its animation and puts the growl timer a dozen
  // ticks on, past which it sets it stepping again
  Slog_Growl(st, last, frame, rnd, now) {
    if (frame === 3 && st.woof) {
      slogSays(st, "growl");
      st.woof = false;
      st.still = true;
      st.growlT = now + 12;
    }
    if (now > st.growlT) st.still = false;
    if (st.next && last) {
      st.cur = st.next;
      st.next = null;
    }
  },
});
