import { onEndOfLine, tlvAt } from "./collide.js";
import {
  BRAINS,
  MOTIONS,
  SOUNDS,
  STARTS,
  enemyStopper,
  follow,
  followMe,
  fpDiv,
  grid,
  place,
  randomRange,
  scaleOf,
  slamDoorBlocks,
  sound,
  standOn,
  switchGet,
  voiced,
  wall,
} from "./patrolkit.js";

// ---- Scrab: walks or runs to its bound, turns, waits, and howls now and then
// each motion's stride a frame, in raw 16.16
const SCRAB_WALK = [
  102930, 103419, 99987, 102573, 104637, 242098, 259357, 260279, 216749, 172338, 142077, 132519,
  118230, 105285, 173137, 176018, 175184, 176362, 91533, 90242, 90225, 141864,
];
const SCRAB_RUN = [
  622509, 637911, 628107, 599066, 596319, 627575, 611255, 567207, 346759, 280505, 225862, 222655,
  249941, 337964,
];
const SCRAB_RUN_TO_STAND = [
  490908, 453112, 254902, 155230, 49871, 42004, 46393, 50715, 47541, 47764,
];
const SCRAB_STAND_TO_WALK = [73368, 155265, 210217];
const SCRAB_WALK_TO_STAND = [68254, 215851, 187361];
const SCRAB_STAND_TO_RUN = [150580, 176709, 254245];
const SCRAB_STOPS = new Set(["Scrab_Idle", "Scrab_Turn", "Scrab_HowlBegin", "Scrab_Shriek"]);
// the chance a patrol type runs rather than walks, as a roll to beat
const SCRAB_RUN_CHANCE = { 0: 256, 1: 192, 2: 128, 3: 64, 4: 0, 5: 0 };

// a frame's stride at the object's scale, cut down: Oddysee's signed first, Exoddus's after
function scrabVel(st, table, frame) {
  const raw = table[frame] ?? 0;
  const cut = (v) => (scaleOf(st) < 1 ? Math.floor(v / 2) : v);
  const left = st.flip ? -1 : 1;
  st.velx = (st.w.game === "AO" ? cut(left * raw) : left * cut(raw)) / 65536;
}

const scrabReach = (st) => (st.w.game === "AO" ? 30 : 45) * scaleOf(st);
const scrabAhead = (st, grids) => (st.flip ? -grids : grids) * grid(st);

function scrabToStand(st) {
  st.velx = 0;
  st.cur = "Scrab_Idle";
  followMe(st, true);
}

function scrabToNextMotion(st) {
  followMe(st, true);
  switch (st.next) {
    case "Scrab_Turn":
    case "Scrab_HowlBegin":
    case "Scrab_Shriek":
      st.cur = st.next;
      st.next = null;
      return 1;
    case "Scrab_Run":
      if (wall(st, scrabReach(st), scrabAhead(st, 1))) return 0;
      st.velx = scrabAhead(st, 1) / 3.5;
      st.cur = "Scrab_StandToRun";
      st.next = null;
      return 1;
    case "Scrab_Walk":
      if (wall(st, scrabReach(st), scrabAhead(st, 1))) return 0;
      st.velx = scrabAhead(st, 1) / 7;
      st.cur = "Scrab_StandToWalk";
      st.next = null;
      return 1;
    case "Scrab_Idle":
      scrabToStand(st);
      return 1;
  }
  return 0;
}

const scrabTryMoveOrStand = (st) => {
  if (!scrabToNextMotion(st)) scrabToStand(st);
};

// Exoddus's Scrab thrown back off a wall
function scrabKnockBack(st) {
  const back = fpDiv(fpDiv(grid(st) * 65536, 0x38000), 0x20000) / 65536;
  st.velx = st.flip ? back : -back;
  followMe(st, true);
  st.cur = "Scrab_Knockback";
}

// a wall met in a stride: Oddysee's Scrab stands at it, Exoddus's is knocked back
function scrabHitsWall(st, ahead) {
  if (!wall(st, scrabReach(st), ahead)) return false;
  if (st.w.game === "AO") scrabToStand(st);
  else scrabKnockBack(st);
  return true;
}

// Exoddus's bound probe: a wall, a slam door, a stopper or the facing side's bound, twice as far at a run
function scrabAtBound(st) {
  const run = Math.abs(st.velx) > 5 ? 2 : 1;
  const ahead = scrabAhead(st, run);
  if (wall(st, scrabReach(st), ahead * 1.5)) return true;
  if (slamDoorBlocks(st, st.x, st.y, st.x + ahead, st.y - grid(st))) return true;
  if (enemyStopper(st, run, st.flip, true)) return true;
  return (
    tlvAt(
      st.w.tlvs,
      st.x,
      st.y,
      st.x + ahead,
      st.y - grid(st),
      st.flip ? "ScrabLeftBound" : "ScrabRightBound",
    ) !== null
  );
}

const scrabEdge = (st) =>
  onEndOfLine(
    st.w.game,
    st.w.lines,
    st.x,
    st.y,
    st.w.half,
    st.flip,
    st.cur === "Scrab_Run" ? 3 : 1,
  );

// a Scrab's sounds, at the two sides its class's routine hands the player on its own screen
const cried = (game, word, given, side, pitch, half) => ({
  game,
  object: "Scrab",
  routine: "scrab",
  word,
  given,
  effect: `scrab/${word}`,
  left: side,
  right: side,
  pitch,
  ...(half && { half }),
});
const step = (game, side, half) =>
  cried(game, 6, { volume: [40, 50], pitch: 32767 }, side, [-511, 0], half);
const howl = (game, side, half) =>
  cried(game, 8, { pitch: [-1600, -900] }, side, [-1600, -900], half);
const shriek = (side, half) => cried("AE", 0, { pitch: 32767 }, side, 0, half);
const hit = (side, half) => cried("AE", 4, { pitch: 32767 }, side, [-127, 127], half);
// the thud a knockback opens on, at the one volume the movement routine hands the player
const thud = (volume, half) => ({
  game: "AE",
  object: "Scrab",
  routine: "move",
  word: 6,
  given: { volume: 80, pitch: 400 },
  effect: "move/2",
  volume,
  pitch: [400, 1],
  ...(half && { half }),
});
SOUNDS.scrab = {
  "AO step": step("AO", [40, 50]),
  "AO step behind": step("AO", [20, 25], true),
  "AO howl": howl("AO", 110),
  "AO howl behind": howl("AO", 55, true),
  "AE step": step("AE", [40, 50]),
  "AE step behind": step("AE", [20, 25], true),
  "AE howl": howl("AE", 110),
  "AE howl behind": howl("AE", 55, true),
  "AE shriek": shriek(55),
  "AE shriek behind": shriek(27, true),
  "AE thud": thud(80),
  "AE thud behind": thud(53, true),
  "AE hit": hit(60),
  "AE hit behind": hit(30, true),
};
// a volume the call hands the routine as a roll is rolled here, and halved as the routine halves it
function cry(st, what) {
  const behind = scaleOf(st) < 1;
  const stated = SOUNDS.scrab[`${st.w.game} ${what}${behind ? " behind" : ""}`];
  const rnd = voiced(st);
  const side = () => {
    const loud = randomRange(st, rnd, ...stated.given.volume);
    return behind ? loud >> 1 : loud;
  };
  sound(st, rnd, stated, undefined, side);
}

STARTS.scrab = (st) => {
  standOn(st, st.w.spawn.x, st.w.spawn.y, 30);
  st.moveT = 0;
};

const scrabPatrolMotion = (st, rnd) => {
  const { chance } = st.p;
  // Oddysee rolls for its three mixed types alone
  if (st.w.game === "AO" && !(chance >= 1 && chance <= 3))
    return chance === 4 ? "Scrab_Run" : "Scrab_Walk";
  return rnd() >= (SCRAB_RUN_CHANCE[chance] ?? 256) ? "Scrab_Run" : "Scrab_Walk";
};

BRAINS.scrab = (st, now, rnd) => {
  if (st.line === null) return;
  if (st.w.game === "AO") return scrabAO(st, now, rnd);
  switch (st.sub) {
    case 0:
      if (scrabEdge(st) || scrabAtBound(st)) {
        st.next = "Scrab_Turn";
        st.sub = 2;
        return;
      }
      st.next = scrabPatrolMotion(st, rnd);
      st.sub = 1;
      return;
    case 1:
      if (scrabEdge(st) || scrabAtBound(st)) {
        st.next = "Scrab_Turn";
        st.sub = 2;
        return;
      }
      if (rnd() < 3 && now - st.moveT > 150) {
        st.next = "Scrab_Shriek";
        st.moveT = now;
        st.sub = 5;
      }
      return;
    case 2:
      if (st.cur === "Scrab_Turn" && st.m.last) {
        st.next = "Scrab_Idle";
        st.timer =
          now +
          (st.flip
            ? randomRange(st, rnd, st.p.leftMin, st.p.leftMax)
            : randomRange(st, rnd, st.p.rightMin, st.p.rightMax));
        st.sub = 3;
      }
      return;
    case 3:
      if (now <= st.timer) return;
      if (rnd() >= 30 || now - st.moveT <= 150) st.sub = 0;
      else {
        st.next = "Scrab_HowlBegin";
        st.moveT = now;
        st.sub = 4;
      }
      return;
    case 4:
      if (st.cur === "Scrab_HowlBegin" && st.m.last) {
        st.next = "Scrab_Idle";
        st.sub = 0;
      }
      return;
    case 5:
      if (st.cur === "Scrab_Shriek" && st.m.last) {
        st.next = "Scrab_Idle";
        st.sub = 0;
      }
  }
};

// Oddysee's patrol: the bound is met at the creature's own point a grid on
function scrabAO(st, now, rnd) {
  const g = grid(st);
  const left = st.flip;
  switch (st.sub) {
    case 0:
      if (enemyStopper(st, 0, left, false)) return;
      st.next = scrabPatrolMotion(st, rnd);
      if (left) {
        if (tlvAt(st.w.tlvs, st.x, st.y, st.x, st.y, "ScrabLeftBound")) {
          st.next = "Scrab_Turn";
          st.sub = 2;
        } else st.sub = 1;
      } else if (tlvAt(st.w.tlvs, st.x, st.y, st.x, st.y, "ScrabRightBound")) {
        st.next = "Scrab_Turn";
        st.sub = 5;
      } else st.sub = 4;
      return;
    case 1:
      if (tlvAt(st.w.tlvs, st.x - g, st.y, st.x - g, st.y, "ScrabLeftBound")) {
        st.next = "Scrab_Turn";
        st.sub = 2;
      }
      return;
    case 4:
      if (tlvAt(st.w.tlvs, st.x + g, st.y, st.x + g, st.y, "ScrabRightBound")) {
        st.next = "Scrab_Turn";
        st.sub = 5;
      }
      return;
    case 2:
    case 5:
      if (st.cur === "Scrab_Turn" && st.m.last) {
        st.next = "Scrab_Idle";
        st.timer =
          now +
          (st.sub === 2
            ? randomRange(st, rnd, st.p.leftMin, st.p.leftMax)
            : randomRange(st, rnd, st.p.rightMin, st.p.rightMax));
        st.sub = st.sub === 2 ? 3 : 6;
      }
      return;
    case 3:
    case 6:
      if (st.timer > now) return;
      if (rnd() < 30) {
        st.next = "Scrab_HowlBegin";
        st.timer = now + 30;
        st.sub = 7;
      } else {
        st.next = scrabPatrolMotion(st, rnd);
        st.sub = st.sub === 3 ? 4 : 1;
      }
      return;
    case 7:
      if (st.timer > now) return;
      st.next = scrabPatrolMotion(st, rnd);
      st.sub = st.flip ? 1 : 4;
  }
}

// a step along the line; a Scrab whose floor ends stands short of the fall
const scrabMove = (st) => {
  follow(st);
  place(st);
  if (st.line === null) {
    st.cur = "Scrab_Idle";
    st.next = null;
  }
};

// the frames a walk or a run follows the camera on, once a visit in Oddysee
function scrabFollows(st, on) {
  if (st.w.game === "AE") {
    if (on) followMe(st, true);
    return;
  }
  if (on && !st.followed) followMe(st, true);
  st.followed = on;
}

// what Exoddus's update makes of the objects its point's camera lists at its point once a motion
// has moved it: a stopper among them puts it back across, by the first two words of the first
// object there, which are a stopper's own direction and switch where it comes first
function scrabStopped(st, x, y) {
  if (st.w.game !== "AE" || (st.x === x && st.y === y)) return;
  const [px, py] = [Math.trunc(st.x), Math.trunc(st.y)];
  const here = st.w
    .filed(px, py)
    .filter((t) => t.x1 <= px && px <= t.x2 && t.y1 <= py && py <= t.y2);
  if (!here.some((t) => t.name === "EnemyStopper")) return;
  const [way, id] = st.w.words(here[0]);
  const against = way === 2 || (way === 0 && st.x < x) || (way === 1 && st.x > x);
  if (!against || switchGet(st, id) === 0) return;
  st.x = x;
  place(st);
}
const moved = (motions) =>
  Object.fromEntries(
    Object.entries(motions).map(([name, motion]) => [
      name,
      (st, ...frame) => {
        const [x, y] = [st.x, st.y];
        motion(st, ...frame);
        scrabStopped(st, x, y);
      },
    ]),
  );

const SCRAB_MOTIONS = {
  Scrab_Idle(st) {
    if (st.line !== null) scrabToNextMotion(st);
  },
  Scrab_StandToWalk(st, last, frame) {
    scrabVel(st, SCRAB_STAND_TO_WALK, frame);
    if (st.w.game === "AO" && scrabHitsWall(st, st.velx)) return;
    scrabMove(st);
    if (last && st.cur === "Scrab_StandToWalk") st.cur = "Scrab_Walk";
  },
  Scrab_Walk(st, last, frame) {
    const ao = st.w.game === "AO";
    if (ao && [3, 8, 13, 18].includes(frame)) cry(st, "step");
    scrabVel(st, SCRAB_WALK, frame);
    // Oddysee probes half a stride past its stride before it, Exoddus half a grid after
    if (ao && scrabHitsWall(st, st.velx + Math.floor(st.velx * 32768) / 65536)) return;
    scrabMove(st);
    if (st.cur !== "Scrab_Walk") return;
    if (!ao && scrabHitsWall(st, scrabAhead(st, 0.5))) return;
    if (!ao && [3, 7, 13, 18].includes(frame)) cry(st, "step");
    if (frame === 5 || frame === 15) {
      if (!ao && wall(st, scrabReach(st), scrabAhead(st, 1.5))) st.cur = "Scrab_WalkToStand";
      else if (SCRAB_STOPS.has(st.next)) st.cur = "Scrab_WalkToStand";
    } else scrabFollows(st, frame === 7 || frame === 18);
  },
  Scrab_WalkToStand(st, last, frame) {
    scrabVel(st, SCRAB_WALK_TO_STAND, frame);
    if (st.w.game === "AO" && scrabHitsWall(st, st.velx)) return;
    scrabMove(st);
    if (last && st.cur === "Scrab_WalkToStand") scrabTryMoveOrStand(st);
  },
  Scrab_StandToRun(st, last, frame) {
    scrabVel(st, SCRAB_STAND_TO_RUN, frame);
    if (scrabHitsWall(st, st.velx)) return;
    scrabMove(st);
    if (last && st.cur === "Scrab_StandToRun") st.cur = "Scrab_Run";
  },
  Scrab_Run(st, last, frame) {
    const ao = st.w.game === "AO";
    const steps = [0, 5, 7, 12].includes(frame);
    if (ao && steps) cry(st, "step");
    scrabVel(st, SCRAB_RUN, frame);
    if (scrabHitsWall(st, ao ? st.velx : scrabAhead(st, 0.5))) return;
    scrabMove(st);
    if (st.cur !== "Scrab_Run") return;
    if (!ao && steps) cry(st, "step");
    const stops = frame === 3 || frame === 10;
    if (stops && SCRAB_STOPS.has(st.next)) st.cur = "Scrab_RunToStand";
    scrabFollows(st, stops);
  },
  Scrab_RunToStand(st, last, frame) {
    scrabVel(st, SCRAB_RUN_TO_STAND, frame);
    if (scrabHitsWall(st, st.velx)) return;
    scrabMove(st);
    if (!last || st.cur !== "Scrab_RunToStand") return;
    followMe(st, true);
    scrabTryMoveOrStand(st);
  },
  Scrab_Knockback(st, last, frame) {
    scrabMove(st);
    if (frame === 0) cry(st, "thud");
    else if (frame === 2) cry(st, "hit");
    if (last && st.cur === "Scrab_Knockback") scrabToStand(st);
  },
  Scrab_Turn(st, last, frame) {
    if ([5, 9, 11].includes(frame)) cry(st, "step");
    if (last) {
      st.flip = !st.flip;
      scrabTryMoveOrStand(st);
    }
  },
  Scrab_HowlBegin(st, last, frame, rnd, now) {
    if (frame === 2 && (st.w.game === "AO" || now & 1)) cry(st, "howl");
    if (!last) return;
    if (st.next === null) {
      if (st.w.game === "AE") scrabToStand(st);
    } else st.cur = "Scrab_HowlEnd";
  },
  Scrab_HowlEnd(st, last) {
    if (last) scrabToNextMotion(st);
  },
  Scrab_Shriek(st, last, frame, rnd, now) {
    if (frame === 4 && now & 1) cry(st, "shriek");
    if (last) scrabTryMoveOrStand(st);
  },
};
Object.assign(MOTIONS, moved(SCRAB_MOTIONS));
