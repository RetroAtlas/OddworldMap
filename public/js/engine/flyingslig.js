import { nextLine, prevLine, raycast, tlvAt } from "./collide.js";
import {
  BRAINS,
  MOTIONS,
  SOUNDS,
  SPAWN_FRAME,
  STARTS,
  TRACK,
  fpDiv,
  grid,
  scaleOf,
  sound,
  voiced,
} from "./patrolkit.js";

// ---- Flying Slig: patrols its track line at up to its top speed, braking
// for the chain's end or a bound, pausing, and flying back; its animation
// follows where the track leads and which way it faces, and it bobs on
// tables of its own
const FP = 65536;
const FLY_PUSH = 0x6666;
const FLY_BOB = {
  idle: [74785, 85101, 79944, 59312, 23209, -34563, -82422, -98373, -82422, -34563],
  horizontal: [-163840, -245760, -286720, -327680, -286720, -245760, -163840, -65536],
  turning: [38603, 84930, 84928, 38605, -187040, -344791, -178048, 70049, 100043, 38273],
};
const F = (name) => `FlyingSlig_${name}`;

// the console's product of two 16.16 numbers, cut down
const mul = (a, b) => Math.floor((a * b) / FP);

// its propeller, at the two sides its routine hands the player, hovering at the stated pitch
const whirs = (side, pitch, half) => ({
  game: "AE",
  object: "FlyingSlig",
  routine: "sligmove",
  word: { of: [9, 10, 11] },
  effect: { of: ["sligmove/9", "sligmove/10", "sligmove/11"] },
  left: side,
  right: side,
  pitch,
  ...(half && { half }),
});
SOUNDS.flyslig = {
  whir: whirs(90, [385, 639]),
  "whir on": whirs(90),
  "whir behind": whirs(60, [385, 639], true),
  "whir on behind": whirs(60, undefined, true),
};
// the routine pitches it 96 up for each whole unit of its speed's size, as far as eight
function flyWhir(st, size) {
  const up = 96 * Math.min(size, 8);
  const stated = SOUNDS.flyslig[`whir${up ? " on" : ""}${scaleOf(st) < 1 ? " behind" : ""}`];
  sound(st, voiced(st), stated, up ? [385 + up, 639 + up] : undefined);
}

// a bound within a grid of a line's end
function flyBound(st, x, y) {
  const g = grid(st);
  const at = (name) => tlvAt(st.w.tlvs, x - g, y - g, x + g, y + g, name);
  return (at("SligBoundLeft") ?? at("SligBoundRight"))?.name ?? null;
}

// the line flown: its ends, its stored length, its neighbours and its ends' bounds
function flyLine(st, i) {
  const { lines, links } = st.w;
  const [x1, y1, x2, y2] = lines[i];
  const at = (link) => (link === -1 ? null : link);
  st.line = i;
  st.track = {
    x1: x1 * FP,
    y1: y1 * FP,
    x2: x2 * FP,
    y2: y2 * FP,
    len: Math.floor(Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)) * FP,
    after: links ? at(links[i][1]) : nextLine(lines, links, i, false),
    before: links ? at(links[i][0]) : prevLine(lines, links, i, false),
    end: flyBound(st, x2, y2),
    start: flyBound(st, x1, y1),
  };
}

STARTS.flyslig = (st) => {
  const s = st.w.spawn;
  const hit = raycast(st.w.lines, s.x1, s.y1, s.x2, s.y2, TRACK);
  st.line = hit ? hit.line : null;
  const l = st.line !== null ? st.w.lines[st.line] : [s.x1, s.y1, s.x1, s.y1];
  st.x0 = l[0];
  st.y0 = l[1];
  st.px = l[0] * FP;
  st.py = l[1] * FP;
  if (st.line !== null) flyLine(st, st.line);
  st.dist = 0;
  st.speed = 0;
  st.push = 0;
  st.lastLine = false;
  st.forward = st.p.left; // Bit4: travel toward the line's end
  st.xSpeed = 0;
  st.ySpeed = 0;
  st.timer = SPAWN_FRAME + (st.p.delayed ? st.p.delay : 1);
  st.bobTable = null;
  st.bobI = 0;
  st.bob = 0;
};

// the push a patrol asks of its move; true where a Slig at rest has reached its last line's end
function flyPush(st) {
  const t = st.track;
  const max = st.p.maxSpeed * FP;
  const way = st.forward ? 1 : -1;
  const [neighbour, bound] = st.forward ? [t.after, t.end] : [t.before, t.start];
  st.lastLine = false;
  let on = neighbour !== null && bound === null;
  if (!on) {
    const ahead = Math.max(-max, Math.min(max, st.speed + way * FLY_PUSH));
    const width = ahead <= 0 ? t.x1 - t.x2 : t.x2 - t.x1;
    on =
      (width > 0 && bound === "SligBoundLeft") ||
      (width < 0 && bound === "SligBoundRight") ||
      (width === 0 && neighbour !== null);
  }
  if (!on) {
    st.lastLine = true;
    const brake = Math.abs(mul(fpDiv(mul(st.speed, st.speed), FLY_PUSH), FP / 2));
    const left = st.forward ? t.len - st.dist : st.dist;
    if (left < max && st.speed === 0) return true;
    on = brake < left;
  }
  if (on) {
    st.push = way * FLY_PUSH;
    st.xSpeed = way * (t.x2 - t.x1);
    st.ySpeed = way * (t.y2 - t.y1);
  }
  return false;
}

function flyDelay(st, rnd) {
  st.timer = st.now + st.p.pauseMin;
  if (st.p.pauseMin < st.p.pauseMax) st.timer += rnd() % (st.p.pauseMax - st.p.pauseMin);
  st.sub = 5;
}

BRAINS.flyslig = (st, now, rnd) => {
  if (st.line === null) return;
  st.now = now;
  if (st.sub !== 2) {
    if (now >= st.timer) st.sub = 2;
  } else if (flyPush(st)) {
    st.forward = !st.forward;
    flyDelay(st, rnd);
  }
};

// the point a step of the speed comes to, on this line, a neighbour or the last line's end
function flyAlong(st) {
  if (st.speed === 0) return [st.px, st.py];
  const over = st.speed > 0 ? st.dist + st.speed - st.track.len : -(st.dist + st.speed);
  let step = st.speed;
  if (over > 0) {
    const neighbour = st.speed > 0 ? st.track.after : st.track.before;
    const handed = !st.lastLine && neighbour !== null;
    if (handed) flyLine(st, neighbour);
    step = handed ? Math.sign(st.speed) * over : 0;
    st.dist = st.speed > 0 === handed ? 0 : st.track.len;
  }
  st.dist += step;
  const { x1, y1, x2, y2, len } = st.track;
  const along = (from, to) => from + (len ? mul(st.dist, fpDiv(to - from, len)) : 0);
  return [along(x1, x2), along(y1, y2)];
}

// the move that ends an update: the speed, the point, the bob, then the propeller
function flyMove(st) {
  if (st.line === null) return;
  const max = st.p.maxSpeed * FP;
  if (st.push > 0) st.speed = Math.min(st.speed + st.push, max);
  else if (st.push < 0) st.speed = Math.max(st.speed + st.push, -max);
  else if (st.speed < -FLY_PUSH) st.speed += FLY_PUSH;
  else if (st.speed > FLY_PUSH) st.speed -= FLY_PUSH;
  else st.speed = 0;
  const [x, y] = flyAlong(st);
  const [more, less] = [x - st.px, y - st.py]
    .map((v) => Math.abs(Math.trunc(v / FP)))
    .sort((a, b) => b - a);
  const size = more + (less >> 1);
  [st.px, st.py] = [x, y];
  if (st.bobTable) {
    const table = FLY_BOB[st.bobTable];
    if (st.bobI < table.length) st.bob = table[st.bobI++];
    else {
      st.bob = 0;
      st.bobTable = null;
    }
  } else if (st.bob >= FP) st.bob -= FP;
  else if (st.bob <= -FP) st.bob += FP;
  else st.bob = 0;
  st.dx = st.px / FP - st.x0;
  st.dy = (st.py + st.bob) / FP - st.y0;
  if (st.now % (size < st.p.maxSpeed ? 3 : 2) === 0) flyWhir(st, size);
  st.push = 0;
  st.xSpeed = 0;
  st.ySpeed = 0;
}

const flyFacing = (st) => (st.xSpeed > 0 && !st.flip) || (st.xSpeed < 0 && st.flip);
const flyArm = (st, table) => {
  st.bobTable = table;
  st.bobI = 0;
};
// the motion a horizontal flight picks next
function flyPick(st) {
  if (st.ySpeed < 0) return F("HorizontalToUpMovement");
  if (st.ySpeed > 0) return F("MoveHorizontalToDown");
  if (st.xSpeed === 0) return F("MoveHorizontalEnd");
  return flyFacing(st) ? F("MoveHorizontal") : F("TurnQuick");
}

const FLY_MOTIONS = {
  Idle(st) {
    if (!st.bobTable) flyArm(st, "idle");
    if (st.xSpeed !== 0) {
      st.cur = flyFacing(st) ? F("IdleToHorizontal") : F("IdleTurnAround");
      if (st.cur === F("IdleToHorizontal")) flyArm(st, "horizontal");
    } else if (st.ySpeed > 0) st.cur = F("BeginDownMovement");
  },
  IdleTurnAround(st, last) {
    if (last) {
      st.flip = !st.flip;
      st.cur = st.xSpeed === 0 ? (st.ySpeed > 0 ? F("BeginDownMovement") : F("Idle")) : flyPick(st);
    }
  },
  IdleToHorizontal(st, last) {
    if (last) st.cur = flyPick(st);
  },
  TurnQuick(st, last) {
    if (last) {
      st.flip = !st.flip;
      st.cur = flyPick(st);
    }
  },
  MoveHorizontal(st) {
    const next = flyPick(st);
    if (next !== F("MoveHorizontal")) {
      st.cur = next;
      if (next === F("TurnQuick")) flyArm(st, "turning");
    }
  },
  MoveHorizontalEnd(st, last) {
    if (last) st.cur = F("Idle");
  },
  BeginDownMovement(st, last) {
    if (last) st.cur = F("MoveDown");
  },
  MoveDown(st) {
    if (st.ySpeed > 0) return;
    if (st.ySpeed < 0) st.cur = F("MoveDownTurnAround");
    else st.cur = st.xSpeed !== 0 ? F("MoveDownToHorizontal") : F("EndDownMovement");
  },
  EndDownMovement(st, last) {
    if (last) st.cur = F("Idle");
  },
  MoveDownToHorizontal(st, last) {
    if (last) st.cur = flyPick(st);
  },
  MoveDownTurnAround(st, last) {
    if (last) st.cur = F("MoveUp");
  },
  MoveUp(st) {
    if (st.ySpeed < 0) return;
    if (st.ySpeed > 0) st.cur = F("MoveUpTurnAround");
    else st.cur = st.xSpeed !== 0 ? F("MoveUpToHorizontal") : F("EndUpMovement");
  },
  EndUpMovement(st, last) {
    if (last) st.cur = F("Idle");
  },
  MoveUpToHorizontal(st, last) {
    if (last) st.cur = flyPick(st);
  },
  MoveUpTurnAround(st, last) {
    if (last) st.cur = F("MoveDown");
  },
  MoveHorizontalToDown(st, last) {
    if (last) st.cur = F("MoveDown");
  },
  HorizontalToUpMovement(st, last) {
    if (last) st.cur = F("MoveUp");
  },
};
for (const [name, motion] of Object.entries(FLY_MOTIONS))
  MOTIONS[F(name)] = (st, last) => {
    motion(st, last);
    flyMove(st);
  };
