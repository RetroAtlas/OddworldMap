// ---- the brains that work in place: the Mudokons' cycles, the awake slog, the
// patrolling paramite, the meat saw and the drill

import {
  BRAINS,
  MOTIONS,
  SOUNDS,
  SPAWN_FRAME,
  STARTS,
  followMe,
  randomRange,
  scaleOf,
  sound,
  switchGet,
  voiced,
} from "./patrolkit.js";
import { emitSpark } from "./effects.js";

// a sad or angry worker may stand up at a break, holding as the engine holds
// one alerted alone; the stagger it adds when several are alerted is left out
function standUp(st, now) {
  st.sub = 3;
  st.timer = now + 10;
}

// what a worker standing in a mood says, in the mood's palette under the
// engine's flat grey
const SAD_SPEAK = "Mudokon_SpeakFart@SadMud",
  ANGRY_SPEAK = "Mudokon_Speak3@AngryMud";
const MOOD_GREY = [63, 63, 63];
const speakEnds = (st, last) => {
  if (!last) return;
  st.rgb = null;
  st.cur = "Mudokon_Idle";
};

// a worker's line through its voice routine, at the one volume the routine plays at its scale
const line = (word, volume, half) => ({
  game: "AE",
  object: "Mudokon",
  routine: "voice",
  word,
  effect: `voice/${word}`,
  volume,
  pitch: { field: "voice_pitch", else: 0 },
  ...(half && { half }),
});
const LINES = {
  sigh: line(28, 90),
  "sigh behind": line(28, 60, true),
  angry: line(5, 127),
  "angry behind": line(5, 84, true),
};
// a line at its record's voice pitch
function says(st, name) {
  const stated = SOUNDS[st.r.cycle.brain][`${name}${scaleOf(st) < 1 ? " behind" : ""}`];
  sound(st, voiced(st), stated, st.p.pitch);
}

// the hold over: the sad worker sighs and goes back to work, the angry one
// hands over to the listening brain
function moodSpeaks(st) {
  if (st.p?.sad) {
    st.next = SAD_SPEAK;
    st.sub = 4;
    says(st, "sigh");
  } else st.listen = 0;
}

// the listening brain (ListeningToAbe's states) with nobody to answer: the
// angry worker has its say and returns to the job it left by the motion that
// leads back into it; its turn to face Abe is left out, Abe being nowhere
function listen(st, back) {
  switch (st.listen) {
    case 0:
      st.next = null;
      st.listen = 1;
      return;
    case 1:
      if (st.cur !== "Mudokon_Idle") return;
      st.next = ANGRY_SPEAK;
      st.listen = 10;
      says(st, "angry");
      return;
    case 10:
      st.next = back;
      st.listen = 22;
      return;
    case 22:
      st.next = back;
      if (st.cur !== "Mudokon_CrouchIdle" && st.cur !== "Mudokon_Chisel") return;
      st.listen = null;
      st.sub = 0;
  }
}

// a scrubber's two strokes, each called for on a frame of its scrubbing
const stroke = (game, effect) => ({
  game,
  object: "Mudokon",
  routine: "plain",
  effect,
  volume: 0,
  pitch: [-127, 127],
});
const strokes = (game) => ({ one: stroke(game, "Clean1"), other: stroke(game, "Clean2") });
SOUNDS.standscrub = strokes("AO");
SOUNDS.crouchscrub = strokes("AO");
SOUNDS.scrub = { ...strokes("AE"), ...LINES };
// a stroke on its frame, none on the update that finds the animation newly set, before its first
function scrubbed(st, frame, one, other) {
  if (st.tick === st.set) return;
  const stated = SOUNDS[st.r.cycle.brain];
  if (frame === one) sound(st, voiced(st), stated.one);
  else if (frame === other) sound(st, voiced(st), stated.other);
}

// a chiseller's stroke, its call handed the Mudokon's scale
const chip = { game: "AE", object: "Mudokon", routine: "plain", effect: "Chisel", volume: 0 };
SOUNDS.chisel = {
  stroke: { ...chip, pitch: [-50, 50] },
  behind: { ...chip, pitch: [-50, 50], half: true },
  ...LINES,
};

// a Paramite's turn, at the two sides its class's routine hands the player on its own screen
const turn = (game, side = 40, half = false) => ({
  game,
  object: "Paramite",
  routine: "paramite",
  word: 4,
  effect: "paramite/4",
  left: side,
  right: side,
  pitch: -520,
  ...(half && { half }),
});
SOUNDS.paramite = { AO: turn("AO"), AE: turn("AE"), "AE behind": turn("AE", 26, true) };

// a Paramite back at its idle is stood on its grid
function paramiteIdle(st) {
  st.cur = "Paramite_Idle";
  followMe(st, true);
}

// whether a point of an object's lies on the screen of the camera that built it, by the camera's
// test of its window in whole units, where a call by the camera is its own screen's
const onScreen = (st, x, y) => {
  const [left, top, right, bottom] = st.p.win;
  const [px, py] = [Math.trunc(x), Math.trunc(y)];
  return px >= left && px <= right && py >= top && py <= bottom;
};

// the meat saw's motor and its strokes, each by the camera's call from the saw's own screen, its
// point the top of its rise
const saw = (effect, volume) => ({
  game: "AO",
  object: "MeatSaw",
  routine: "camera",
  effect,
  volume,
  pitch: 0,
});
SOUNDS.meatsaw = {
  far: saw("MeatsawOffscreen", 45),
  hum: saw("MeatsawIdle", 45),
  down: saw("MeatsawDown", 50),
  up: saw("MeatsawUp", 50),
};

// a drill's bit at either end of its stroke, by the camera's call from the drill's own screen
SOUNDS.drill = {
  end: {
    game: "AE",
    object: "Drill",
    routine: "camera",
    effect: "DrillCollision",
    volume: 50,
    pitch: 0,
  },
};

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
};
function slogSays(st, name) {
  const behind = st.game === "AE" && scaleOf(st) < 1; // Oddysee's routine reads no scale
  sound(st, voiced(st), SOUNDS.slog[`${st.game} ${name}${behind ? " behind" : ""}`]);
}

const DIRECTION_DOWN = 0,
  DIRECTION_LEFT = 2;
const FP = 65536;
// a drill's speed in 16.16 as its constructor reads it, a code of 250 a fifth of a unit
const drillSpeed = (code) => (code === 250 ? 0x3333 : code * FP);
const drillAnim = (st, on) =>
  `Drill_${st.p.direction === DIRECTION_DOWN ? "Vertical" : "Horizontal"}_${on ? "On" : "Off"}`;

// what a brain sets up at construction, before its first tick
Object.assign(STARTS, {
  // the saw rests at the top of its rise, or at the bottom rising first
  meatsaw(st) {
    const p = st.p;
    st.state = "idle";
    st.travel = 0;
    st.idleT = 0;
    st.speed2 = p.speed;
    st.auto = false;
    const trigger = switchGet(st, p.switchId);
    st.f0 = p.start === 0 ? (trigger === 0 ? 1 : 0) : p.switchId !== 0 ? trigger : 0;
    if (p.initial && p.speed) {
      st.state = "up";
      st.travel = p.maxRise + p.speed - (p.maxRise % p.speed);
      st.beat = SPAWN_FRAME + 2; // the constructor sets none: as a stroke's end leaves it
    }
    st.dy = st.travel;
  },
  // the slog's two timers, which no constructor sets, are taken as long past;
  // Exoddus's constructor ends on its own update, the brain's first state
  slog(st) {
    st.growlT = 0;
    st.scratchT = 0;
    if (st.game === "AE") st.sub = 4;
  },
  // the paramite stands where its constructor stood it
  paramite(st) {
    st.x = st.x0 = st.w.spawn.x;
    st.y = st.y0 = st.w.spawn.y;
    st.velx = 0;
    st.line = null;
  },
  // the drill rests at the far end of its travel, or at the near end
  drill(st) {
    const p = st.p;
    st.state = "restart";
    st.off = p.startBottom ? 0 : p.width * FP;
    st.offT = 0;
    st.speed2 = 0;
    st.changed = false;
    drillPlace(st);
  },
});

// one in seven moving ticks throws two bursts of sparks off the drill head, set off by the
// speed of the stroke its update leaves it in, and out of sight by one that leaves it at rest
function drillSparks(st, rnd) {
  const stroking = st.state === "down" || st.state === "up";
  const speed =
    st.state === "down"
      ? Math.trunc((-st.speed2 - 2 * FP) / FP)
      : st.state === "up"
        ? Math.trunc(st.speed2 / FP)
        : 0;
  if (randomRange(st, rnd, 0, 6) !== 0) return;
  const s = scaleOf(st);
  const x = st.ax + st.dx,
    y = st.ay + st.dy;
  const d = st.p.direction;
  const at =
    d === DIRECTION_DOWN
      ? [
          [x, y - 22 * s - speed],
          [x, y + 4 * s - speed],
        ]
      : d === DIRECTION_LEFT
        ? [
            [x + 17 * s - speed, y - 12 * s],
            [x - 17 * s - speed, y - 12 * s],
          ]
        : [
            [x - 17 * s + speed, y - 12 * s],
            [x + 17 * s + speed, y - 12 * s],
          ];
  for (const [px, py] of at) emitSpark(st, rnd, 6, 50, 205, px, py, stroking);
}

function drillPlace(st) {
  const d = st.p.direction;
  const off = st.off / FP;
  st.dx = d === DIRECTION_DOWN ? 0 : d === DIRECTION_LEFT ? -off : off;
  st.dy = d === DIRECTION_DOWN ? -off : 0;
}

Object.assign(BRAINS, {
  // Oddysee's standing scrubber: scrub, pause, scrub again
  standscrub(st, now, rnd) {
    switch (st.sub) {
      case 0:
        st.cur = "Mudokon_StandScrubLoop";
        st.next = null;
        st.timer = (rnd() % 64) + now + 35;
        st.sub = 1;
        return;
      case 1:
        if (now > st.timer && st.cur === "Mudokon_StandScrubLoop")
          st.next = "Mudokon_StandScrubLoopToPause";
        if (st.cur === "Mudokon_StandScrubPause") {
          st.timer = (rnd() % 64) + now + 35;
          st.sub = 2;
        }
        return;
      case 2:
        if (now > st.timer) {
          st.next = "Mudokon_StandScrubPauseToLoop";
          st.timer = (rnd() % 64) + now + 35;
          st.sub = 1;
        }
    }
  },
  // Oddysee's crouched scrubber: its first timers are absolute frames, long
  // past, so the first scrub stands alone and the first break opens with a turn
  crouchscrub(st, now, rnd) {
    switch (st.sub) {
      case 0:
        st.cur = "Mudokon_CrouchScrub";
        st.next = null;
        st.timer = (rnd() % 64) + 15;
        st.turn = (rnd() % 64) + 240;
        st.sub = 2;
        return;
      case 1:
        if (st.cur === "Mudokon_CrouchIdle" && now > st.turn) {
          st.next = "Mudokon_CrouchTurn";
          st.turn = (rnd() % 64) + now + 240;
        }
        if (st.cur === "Mudokon_CrouchIdle" && now > st.timer) {
          st.next = "Mudokon_CrouchScrub";
          st.timer = (rnd() % 64) + now + 35;
        }
        if (st.cur === "Mudokon_CrouchScrub") st.sub = 2;
        return;
      case 2:
        if (st.cur !== "Mudokon_CrouchIdle") return;
        if (now > st.timer) {
          st.timer = (rnd() % 64) + now + 15;
          st.sub = 1;
        } else st.cur = "Mudokon_CrouchScrub";
    }
  },
  // Exoddus's scrubber: bursts of scrubbing, a break, a turn now and then
  scrub(st, now, rnd) {
    if (st.listen != null) return listen(st, "Mudokon_CrouchIdle");
    switch (st.sub) {
      case 0:
        st.cur = "Mudokon_CrouchScrub";
        st.next = null;
        st.timer = (rnd() % 64) + now + 15;
        st.turn = (rnd() % 64) + now + 240;
        st.sub = 2;
        return;
      case 1:
        if (st.cur === "Mudokon_CrouchIdle" && now > st.turn) {
          st.turn = (rnd() % 64) + now + 240;
          st.next = "Mudokon_CrouchTurn";
        }
        if (st.cur !== "Mudokon_CrouchIdle" || now <= st.timer) {
          if (st.cur === "Mudokon_CrouchScrub") st.sub = 2;
          return;
        }
        if (st.emo && rnd() < 120) return standUp(st, now);
        st.timer = (rnd() % 64) + now + 35;
        st.next = "Mudokon_CrouchScrub";
        return;
      case 2:
        if (st.cur !== "Mudokon_CrouchIdle") return;
        if (now > st.timer) {
          st.timer = (rnd() % 64) + now + 15;
          st.sub = 1;
        } else st.cur = "Mudokon_CrouchScrub";
        return;
      case 3:
        if (now <= st.timer) return;
        if (st.cur === "Mudokon_CrouchIdle") st.next = "Mudokon_CrouchToStand";
        if (st.cur === "Mudokon_Idle") moodSpeaks(st);
        return;
      case 4:
        if (st.cur !== "Mudokon_Idle") return;
        st.next = "Mudokon_StandToCrouch";
        st.sub = 1;
    }
  },
  // an awake slog: a woof, a growl and a scratch on their own timers, which
  // its first tick finds long past, from its own walk of the dice as well;
  // Exoddus's update sets a stopped animation stepping again
  slog(st, now, rnd) {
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
  },
  // a patrolling paramite with nobody about: a wait, then a turn, now and
  // then a hiss drawn back
  paramite(st, now, rnd) {
    switch (st.sub) {
      case 0:
        st.next = "Paramite_Idle";
        st.sub = 1;
        return;
      case 1:
        st.timer = now + randomRange(st, rnd, 45, 135);
        st.sub = 2;
        return;
      case 2:
        if (st.timer > now) return;
        if (rnd() >= 6) {
          st.next = "Paramite_Turn";
          st.sub = 3;
        } else {
          st.next = "Paramite_GameSpeakBegin";
          st.sub = 4;
        }
        return;
      case 3:
        if (st.cur === "Paramite_Turn" && st.m.last) {
          st.timer = now + randomRange(st, rnd, 45, 135);
          st.sub = 2;
        }
        return;
      case 4:
        if (st.cur === "Paramite_PreHiss" && st.m.last) {
          st.next = "Paramite_Idle";
          st.timer = now + randomRange(st, rnd, 45, 135);
          st.sub = 2;
        }
    }
  },
  // Oddysee's meat saw: a stroke down and back, a pause rolled between the
  // TLV's two ends, by its type and start state against a fresh game's switches
  meatsaw(st, now, rnd) {
    const p = st.p;
    const resetOffscreen = p.type === 1 || p.type === 2;
    const switched = p.type === 2;
    const count = st.tick - 1;
    const own = onScreen(st, st.ax, st.ay);
    if (own && count % 87 === 0) sound(st, voiced(st), SOUNDS.meatsaw.far);
    if (own && count % 25 === 0) sound(st, voiced(st), SOUNDS.meatsaw.hum);
    switch (st.state) {
      case "idle":
        if (
          (st.idleT <= now || switched) &&
          (!resetOffscreen || switchGet(st, p.switchId) === st.f0)
        ) {
          st.state = "down";
          st.cur = "MeatSaw_Moving";
          st.auto = false;
          st.speed2 = p.speed;
          st.beat = now + 2;
        } else if (resetOffscreen && !switched && p.offSpeed !== 0 && st.idleT <= now) {
          st.state = "down";
          st.cur = "MeatSaw_Moving";
          st.auto = true;
          st.speed2 = p.offSpeed;
          st.beat = now + 2;
        }
        break;
      case "down":
        st.travel += st.speed2;
        if (own && ((now - st.beat) & 7) === 0) sound(st, voiced(st), SOUNDS.meatsaw.down);
        if (st.travel >= p.maxRise) {
          st.state = "up";
          st.beat = now + 2;
        }
        break;
      case "up":
        if (own && (now - st.beat) % 10 === 0) sound(st, voiced(st), SOUNDS.meatsaw.up);
        st.travel -= st.speed2;
        if (st.travel <= 0) {
          st.state = "idle";
          st.idleT =
            now +
            (st.auto
              ? randomRange(st, rnd, p.autoMin, p.autoMax)
              : randomRange(st, rnd, p.switchMin, p.switchMax));
          st.cur = "MeatSaw_Idle";
          if (switched) st.sw[p.switchId] = st.f0 === 0 ? 1 : 0;
        }
    }
    st.dy = st.travel;
  },
  // Exoddus's drill: a stroke out and back along its direction, a pause
  // rolled between the TLV's ends, by its behaviour against a fresh game's switches
  drill(st, now, rnd) {
    const p = st.p;
    const startOff = !p.startOn;
    const useId = p.behavior === 1 || p.behavior === 2;
    const toggle = p.behavior === 2;
    const moving = st.state !== "restart";
    // an update's calls are from where the last left its point
    const own = onScreen(st, st.ax + st.dx, st.ay + st.dy);
    switch (st.state) {
      case "restart":
        if (
          (now >= st.offT || toggle) &&
          (!useId || (switchGet(st, p.switchId) !== 0) === startOff)
        ) {
          st.state = "down";
          st.cur = drillAnim(st, true);
          st.changed = false;
          st.speed2 = drillSpeed(p.speed);
        } else if (
          useId &&
          !toggle &&
          Math.trunc(drillSpeed(p.offSpeed) / FP) !== 0 &&
          now >= st.offT
        ) {
          st.state = "down";
          st.cur = drillAnim(st, true);
          st.changed = true;
          st.speed2 = drillSpeed(p.offSpeed);
        }
        break;
      case "down":
        st.off -= st.speed2;
        if (st.off <= 0) {
          st.state = "up";
          if (own) sound(st, voiced(st), SOUNDS.drill.end);
        }
        break;
      case "up":
        st.off += st.speed2;
        if (st.off >= p.width * FP) {
          st.state = "restart";
          if (own) sound(st, voiced(st), SOUNDS.drill.end);
          st.offT =
            now +
            (st.changed
              ? randomRange(st, rnd, p.minOffChange, p.maxOffChange)
              : randomRange(st, rnd, p.minOff, p.maxOff));
          st.cur = drillAnim(st, false);
          if (toggle) st.sw[p.switchId] = startOff ? 0 : 1;
        }
    }
    if (moving) drillSparks(st, rnd);
    drillPlace(st);
  },
  // Exoddus's chiseller: chisel, a break, chisel again
  chisel(st, now, rnd) {
    if (st.listen != null) return listen(st, "Mudokon_Chisel");
    switch (st.sub) {
      case 0:
        if (st.cur !== "Mudokon_StandToCrouch") {
          st.cur = "Mudokon_Chisel";
          st.next = null;
        }
        st.timer = (rnd() % 64) + now + 35;
        st.sub = 1;
        return;
      case 1:
        if (now > st.timer && st.cur === "Mudokon_Chisel") st.next = "Mudokon_CrouchIdle";
        if (st.cur !== "Mudokon_CrouchIdle") return;
        if (st.emo && rnd() < 120) {
          standUp(st, now);
          st.next = "Mudokon_Idle";
          return;
        }
        st.timer = (rnd() % 64) + now + 35;
        st.sub = 2;
        return;
      case 2:
        if (now <= st.timer) return;
        st.timer = (rnd() % 64) + now + 35;
        st.next = "Mudokon_Chisel";
        st.sub = 1;
        return;
      case 3:
        if (now <= st.timer || st.cur !== "Mudokon_Idle") {
          if (!st.next && (st.cur === "Mudokon_Chisel" || st.cur === "Mudokon_CrouchIdle"))
            st.next = "Mudokon_Idle";
          return;
        }
        moodSpeaks(st);
        return;
      case 4:
        if (st.cur !== "Mudokon_Idle") return;
        st.next = "Mudokon_StandToCrouch";
        st.sub = 0;
    }
  },
});

// the motion a tick ends in, given the one it began in and whether that one's
// animation had reached its last frame
Object.assign(MOTIONS, {
  Mudokon_StandScrubLoop(st, last, frame) {
    scrubbed(st, frame, 0, 5);
    if (st.next && last) {
      st.cur = st.next;
      st.next = null;
    }
  },
  Mudokon_StandScrubLoopToPause(st, last) {
    if (last) st.cur = "Mudokon_StandScrubPause";
  },
  Mudokon_StandScrubPause(st, last) {
    if (st.next && last) {
      st.cur = "Mudokon_StandScrubPauseToLoop";
      st.next = null;
    }
  },
  Mudokon_StandScrubPauseToLoop(st, last) {
    if (last) st.cur = "Mudokon_StandScrubLoop";
  },
  Mudokon_CrouchScrub(st, last, frame) {
    scrubbed(st, frame, 2, 6);
    if (last) st.cur = "Mudokon_CrouchIdle";
  },
  Mudokon_CrouchIdle(st) {
    if (!st.next) return;
    if (st.next === "Mudokon_Idle") st.cur = "Mudokon_CrouchToStand";
    else if (st.next === "Mudokon_Chisel") st.cur = "Mudokon_StartChisel";
    else st.cur = st.next;
    st.next = null;
  },
  Mudokon_CrouchTurn(st, last) {
    if (last) {
      st.cur = "Mudokon_CrouchIdle";
      st.flip = !st.flip;
    }
  },
  Mudokon_CrouchToStand(st, last) {
    if (last) st.cur = "Mudokon_Idle";
  },
  Mudokon_Idle(st) {
    const next = st.next;
    if (!next) return;
    if (
      next === "Mudokon_CrouchIdle" ||
      next === "Mudokon_Chisel" ||
      next === "Mudokon_CrouchScrub"
    ) {
      st.cur = "Mudokon_StandToCrouch";
      if (next === "Mudokon_CrouchIdle") st.next = null;
      return;
    }
    st.cur = next;
    st.next = null;
    if (next === SAD_SPEAK || next === ANGRY_SPEAK) st.rgb = MOOD_GREY;
  },
  Mudokon_StandToCrouch(st, last) {
    if (last) st.cur = "Mudokon_CrouchIdle";
  },
  [SAD_SPEAK]: speakEnds,
  [ANGRY_SPEAK]: speakEnds,
  Mudokon_Chisel(st, last, frame, rnd, now) {
    // the stroke lands at the last frame: its sound and its sparks on the odd ticks of it
    if (last && now % 2 === 1) {
      sound(st, voiced(st), scaleOf(st) < 1 ? SOUNDS.chisel.behind : SOUNDS.chisel.stroke);
      emitSpark(
        st,
        rnd,
        9,
        0,
        255,
        st.ax + (st.flip ? -18 : 18) * scaleOf(st),
        st.ay - 3 * scaleOf(st),
      );
    }
    if (!last || !st.next) return;
    if (st.next === "Mudokon_Idle") st.cur = "Mudokon_StopChisel";
    else {
      st.cur = st.next === "Mudokon_CrouchIdle" ? "Mudokon_StopChisel" : st.next;
      st.next = null;
    }
  },
  Mudokon_StartChisel(st, last) {
    if (last) st.cur = "Mudokon_Chisel";
  },
  Mudokon_StopChisel(st, last) {
    if (last) st.cur = "Mudokon_CrouchIdle";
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
  Slog_Scratch(st, last) {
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
  Paramite_Idle(st) {
    if (st.next === "Paramite_Turn" || st.next === "Paramite_GameSpeakBegin") st.cur = st.next;
    st.next = null;
  },
  Paramite_Turn(st, last, frame) {
    const behind = st.game === "AE" && scaleOf(st) < 1; // Oddysee's routine reads no scale
    if (frame === 0) sound(st, voiced(st), SOUNDS.paramite[`${st.game}${behind ? " behind" : ""}`]);
    if (last) {
      st.flip = !st.flip;
      paramiteIdle(st);
    }
  },
  Paramite_GameSpeakBegin(st, last) {
    if (last) st.cur = "Paramite_PreHiss";
  },
  Paramite_PreHiss(st) {
    if (st.next) st.cur = "Paramite_GameSpeakEnd";
  },
  Paramite_GameSpeakEnd(st, last) {
    if (last) {
      paramiteIdle(st);
      st.next = null;
    }
  },
});
