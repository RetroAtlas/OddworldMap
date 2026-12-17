import { raycast, raycastFixed, snapX, tlvAt } from "./collide.js";
import { breathed, mouthAt, shownAnew, tongueTo } from "./effects.js";
import {
  BRAINS,
  MOTIONS,
  SOUNDS,
  STARTS,
  floorOf,
  follow,
  followMe,
  fpDiv,
  grid,
  place,
  randomRange,
  scaleOf,
  sine16,
  slamDoorBlocks,
  sound,
  standOn,
  switchGet,
  voiced,
  wall,
} from "./patrolkit.js";

// ---- Fleech: an awake one on the ground turns, cries and crawls about its perch
// each frame's stride of the crawl, in raw 16.16
const FLEECH_CRAWL = [251423, 220780, 307251, 326921, 168913, 217015, 146093];

// a frame's stride at the object's scale, signed and then cut down
function fleechVel(st, frame) {
  const raw = st.flip ? -FLEECH_CRAWL[frame] : FLEECH_CRAWL[frame];
  st.velx = (scaleOf(st) < 1 ? Math.floor(raw / 2) : raw) / 65536;
}

const fleechAhead = (st) => (st.flip ? -grid(st) : grid(st));
const fleechWall = (st) => wall(st, st.w.half ? 5 : 10, fleechAhead(st));

// a stopper set against the way it faces whose switch is on, or a slam door the switches hold shut,
// anywhere over the grids ahead
function fleechBarred(st, grids = 1) {
  const to = st.x + grids * fleechAhead(st);
  const f = tlvAt(st.w.tlvs, st.x, st.y, to, st.y, "EnemyStopper")?.fields;
  if (f && f.stop_direction === (st.flip ? 0 : 1) && switchGet(st, f.switch_id) !== 0) return true;
  return slamDoorBlocks(st, st.x, st.y, to, st.y);
}

// the motion a Fleech lies down to sleep through, named as the decomp names its animation
const LIES_DOWN = "Fleech_Unused";

// a fall in raw 16.16 at full scale: what it gathers a tick, its most, and the most of the stride
// it keeps
const FP = 65536;
const FALL = { gain: 0x1cccc, most: 0x140000, stride: 0x39249 };
// what a climb gains upward an update, in raw 16.16 at full scale
const CLIMB = 0xb333;
// the console's product of two 16.16 numbers, cut down
const mul = (a, b) => Math.floor((a * b) / FP);

// the hoist a patrol climbs: one over its own column, from one reach to two up, of its scale, its
// top within five and a half reaches, to be grabbed facing as it does or either way, with no wall
// and no bar between; its point is where the climb ends
function fleechHoist(st) {
  if (st.cur === "Fleech_Fall") return null;
  const { half, tlvs } = st.w;
  const reach = half ? 10 : 20;
  const column = snapX("AE", Math.trunc(st.x), half);
  const [lo, hi] = [Math.min(column, st.x), Math.max(column, st.x)];
  const t = tlvAt(tlvs, lo, st.y - 2 * reach, hi, st.y - reach, "Hoist");
  if (!t) return null;
  const x = t.x1 + (half ? 6 : 12);
  if (wall(st, half ? 5 : 10, x - st.x) || fleechBarred(st, 0)) return null;
  const { scale, grab_direction: grab } = t.fields;
  if (scale !== (half ? 1 : 0) || st.y - t.y1 > reach * 5.5) return null;
  return grab === (st.flip ? 0 : 1) || grab === 2 ? { x, y: t.y1 } : null;
}

// its tongue's own update, between its brain's and its motion's: shot at a hoist it is put to the
// hoist's point with its sound, bent four ways over four updates and then held; let go, it is
// drawn through the update after
const BENDS = [6, -6, 3, -3];
function fleechTongue(st) {
  const t = st.tongue;
  if (t.state === 1) {
    t.shot = t.drawn = false;
    st.strip = null;
  } else if (t.state === 5) t.state = 1;
  else if (t.state === 3) {
    const count = t.count++;
    if (count === 0) {
      t.to = [st.hoist.x, st.hoist.y];
      cry(st, "hoist");
    } else if (count < 5) t.bend = BENDS[count - 1];
    else {
      t.bend = 0;
      t.state = 4;
      t.shot = false;
    }
  }
}
// the points of its mouth on each frame of its climb and on those of its settling a tongue is
// still drawn on
const MOUTHS = {
  Fleech_Climb: [
    [7, -14],
    [4, -18],
    [2, -21],
    [1, -18],
    [1, -18],
    [1, -16],
    [1, -16],
    [1, -14],
    [2, -14],
    [1, -16],
    [1, -19],
  ],
  Fleech_SettleOnGround: [
    [-2, -11],
    [0, -10],
    [3, -9],
  ],
};
// its tongue as its motion's update leaves it: from its mouth, where the frame now shown anew
// puts it, to the point the tongue holds
function tongued(st, was) {
  place(st);
  if (!st.tongue.drawn) return;
  const at = MOUTHS[st.cur]?.[st.cur === was ? shownAnew(st) : 0];
  if (at) st.mouth = mouthAt(st, at, st.ax + st.dx, st.ay + st.dy);
  tongueTo(st, st.mouth, st.tongue.to, st.tongue.bend);
}

function fleechToIdle(st) {
  followMe(st, true);
  st.velx = 0;
  st.cur = "Fleech_Idle";
  st.next = null;
  st.pack.at++;
}

// a Fleech's sounds, at the two sides its class's routine hands the player on its own screen
const cried = (word, effect, side, half) => ({
  game: "AE",
  object: "Fleech",
  routine: "fleech",
  word,
  effect,
  left: side,
  right: side,
  pitch: [-127, 127],
  ...(half && { half }),
});
const CRAWLS = { roll: ["fleech/14", "fleech/15", "fleech/16"] };
SOUNDS.fleech = {
  crawl: cried(14, CRAWLS, [60, 80]),
  "crawl behind": cried(14, CRAWLS, [40, 53], true),
  cry: cried(0, "fleech/0", 30),
  "cry behind": cried(0, "fleech/0", 20, true),
  land: { ...cried(9, "fleech/9", 100), pitch: [256, 384] },
  "land behind": { ...cried(9, "fleech/9", 66, true), pitch: [256, 384] },
  hoist: { ...cried(11, "fleech/11", 55), pitch: 0 },
  "hoist behind": { ...cried(11, "fleech/11", 36, true), pitch: 0 },
  ...SOUNDS.fleechSleep,
};
// the routine rolls a crawl's volume after its row, and plays two thirds of a volume at half scale
function cry(st, what) {
  const behind = scaleOf(st) < 1;
  const rnd = voiced(st);
  const side = () => {
    const loud = randomRange(st, rnd, ...SOUNDS.fleech[what].left);
    return behind ? Math.trunc((2 * loud) / 3) : loud;
  };
  sound(st, rnd, SOUNDS.fleech[behind ? `${what} behind` : what], undefined, side);
}

STARTS.fleech = (st) => {
  // on the line its record's rule found as it was built, or the one a probe down from it finds
  const { x, y, line } = st.w.spawn;
  if (line === undefined) standOn(st, x, y, 24);
  else Object.assign(st, { line, x, y, x0: x, y0: y, velx: 0 });
  st.anger = 2 + Math.trunc((st.p.increaser - 2) / 2);
  st.target = null;
  st.centre = st.x;
  st.rndCrawl = 0;
  st.followed = false;
  st.vely = 0;
  st.tongue = { state: 1, count: 0, bend: 0, to: null, shot: false, drawn: false };
  // the one cursor into the dice its camera's Fleeches roll on, its own where it is stepped for itself
  st.pack = st.host?.pack ?? { at: st.p.cursor ?? st.seed2, of: st };
};

BRAINS.fleech = (st, now, rnd) => {
  // its camera's other Fleeches update beside it in the list's order, those after it a tick behind
  if (st.pack.of === st) {
    for (const { rec, first } of st.p.pack ?? []) if (!first) st.peer(rec, st.tick, false);
    for (const { rec, first } of st.p.pack ?? []) if (first) st.peer(rec, st.tick, true);
  }
  patrol(st, now, rnd);
  fleechTongue(st);
};
function patrol(st, now, rnd) {
  const own = () => st.dice[st.pack.at++ & 255];
  const p = st.p;
  switch (st.sub) {
    case 0:
      st.rndCrawl = own() & 0x3f;
      // those asleep the list holds after it roll once too, on this their first update
      st.pack.at += p.asleep ?? 0;
      st.centre = st.x;
      st.sub = st.anger > 2 || !p.goesToSleep ? 4 : 3;
      return;
    case 1:
      if (st.cur === "Fleech_Sleeping") breathed(st, now, rnd);
      return;
    case 3:
      if (st.cur === "Fleech_Idle") st.next = LIES_DOWN;
      if (st.cur !== LIES_DOWN) return;
      st.anger = 0;
      st.next = "Fleech_Sleeping";
      st.sub = 1;
      return;
    case 4: {
      if (now % 32 === 0 && st.anger > 0) st.anger--;
      // under a hoist it can climb it stops what it does and takes no roll
      const hoist = fleechHoist(st);
      if (hoist) {
        if (st.cur === "Fleech_Crawl") st.next = "Fleech_StopMidCrawlCycle";
        else if (st.cur !== "Fleech_Idle") st.next = "Fleech_Idle";
        st.hoist = hoist;
        st.sub = 9;
        return;
      }
      if (own() % 32 === 0 && st.cur === "Fleech_Idle") {
        st.cur = "Fleech_Knockback";
        return;
      }
      if (
        st.cur === "Fleech_Crawl" &&
        st.target !== null &&
        (st.flip ? st.x <= st.target : st.x >= st.target)
      )
        st.next = "Fleech_StopMidCrawlCycle";
      if (st.cur === "Fleech_Idle" && p.range > 0) {
        if (st.rndCrawl > 0) st.rndCrawl--;
        else {
          // the byte's share of its room, cut to whole units toward zero
          const room = st.flip ? st.x + p.range - st.centre : p.range + st.centre - st.x;
          const far = Math.trunc((own() * room) / 255);
          st.target = st.flip ? st.x - far : st.x + far;
          st.rndCrawl = own() & 0x3f;
          st.next = "Fleech_Crawl";
        }
      }
      if (!p.goesToSleep || st.anger >= 2) {
        if (own() % 64 === 0 && st.cur === "Fleech_Idle") st.cur = "Fleech_PatrolCry";
      } else {
        st.anger = 0;
        st.next = LIES_DOWN;
        st.sub = 3;
      }
      return;
    }
    case 9:
      // once idle it turns to face the hoist, then raises its head
      if (st.cur !== "Fleech_Idle") return;
      if (st.flip ? st.hoist.x > st.x : st.hoist.x < st.x) st.cur = "Fleech_Knockback";
      else {
        st.next = "Fleech_RaiseHead";
        st.sub = 10;
      }
      return;
    case 10:
      // idle again, it patrols about where the climb left it
      if (st.cur !== "Fleech_Idle") return;
      st.centre = Math.trunc(st.x);
      st.sub = 4;
  }
}

Object.assign(MOTIONS, {
  Fleech_Idle(st, last, frame) {
    if (st.next === "Fleech_Knockback") {
      st.cur = st.next;
      st.next = null;
    } else if (st.next === "Fleech_Crawl") {
      if (fleechWall(st) || fleechBarred(st)) fleechToIdle(st);
      else st.cur = "Fleech_Crawl";
      st.next = null;
    } else if (st.next !== null) {
      st.cur = st.next;
      st.next = null;
    } else if (frame === 0 && st.tick !== st.set) {
      // on its idle's first frame it probes across its feet for its floor, and falls where none is
      const { x, y } = st;
      if (!raycast(st.w.lines, x - 5, y - 5, x + 5, y + 1, floorOf(st.w.half)))
        st.cur = "Fleech_Fall";
    }
  },
  // it gathers speed to its most, keeps the stride it fell with, and is tested from ten units over
  // where it stood, five at half scale, to where it comes: a floor of its plane stands it there on
  // its grid, and a wall of its plane stops it across
  Fleech_Fall(st) {
    const scale = scaleOf(st) * FP;
    st.vely = Math.min(st.vely + mul(scale, FALL.gain), mul(scale, FALL.most));
    const across = Math.max(-FALL.stride, Math.min(FALL.stride, Math.round(st.velx * FP)));
    const [x1, y1] = [Math.round(st.x * FP), Math.round(st.y * FP)];
    const [x2, y2] = [x1 + across, y1 + st.vely];
    st.velx = across / FP;
    st.x = x2 / FP;
    st.y = y2 / FP;
    const { half, lines } = st.w;
    const over = y1 - (half ? 5 : 10) * FP;
    const hit = raycastFixed(lines, x1, over, x2, y2, half ? [4, 5, 6, 7] : [0, 1, 2, 3]);
    const kind = hit && lines[hit.line][4];
    if (hit && floorOf(half).includes(kind)) {
      Object.assign(st, { line: hit.line, x: hit.x / FP, y: hit.y / FP });
      followMe(st, true);
      st.cur = "Fleech_Land";
    } else if (hit && (half ? [5, 6] : [1, 2]).includes(kind)) {
      Object.assign(st, { x: (hit.x - across) / FP, y: hit.y / FP, velx: 0 });
      followMe(st, true);
    }
    place(st);
  },
  Fleech_Land(st, last, frame) {
    if (frame === 0) cry(st, "land");
    if (last) {
      st.vely = 0;
      fleechToIdle(st);
    }
  },
  // it backs a unit an update on its first four frames; on its last it lets its floor go and shoots
  // its tongue at the point midway to the hoist's, the hoist looked up again over it, a hoist that
  // leads off the screen for the one above its top
  Fleech_RaiseHead(st, last, frame) {
    const was = st.cur;
    if (last) {
      const reach = st.w.half ? 10 : 20;
      const { x } = st.hoist;
      const over = (y) => tlvAt(st.w.tlvs, x, y, x, y, "Hoist");
      const t = over(st.y - reach);
      if (t?.fields.hoist_type === 2) st.hoist.y = over(t.y1 - 2 * reach)?.y1 ?? st.hoist.y;
      Object.assign(st, {
        cur: "Fleech_Climb",
        hoisted: false,
        line: null,
        velx: 0,
        vely: -FP,
        height: Math.round(st.y * FP) - st.hoist.y * FP,
        across: Math.abs(Math.round(st.x * FP) - x * FP),
        angle: st.flip ? 192 : 64,
      });
      const to = [Math.trunc((x + st.x) / 2), Math.trunc((st.hoist.y + st.y) / 2)];
      st.tongue = { state: 3, count: 0, bend: 0, to, shot: true, drawn: true };
    } else if (frame < 4) st.x += st.flip ? 1 : -1;
    tongued(st, was);
  },
  // once its tongue holds it gains 0.7 of its scale upward an update and swings across from the
  // hoist's column by minus its angle's sine, the less the nearer the top; a wall of its plane in
  // the swing's way sounds and may turn the angle about; at the hoist's top it stands on its point
  Fleech_Climb(st) {
    const was = st.cur;
    if (st.tongue.shot) return tongued(st, was);
    if (st.hoisted) {
      st.cur = "Fleech_SettleOnGround";
      return tongued(st, was);
    }
    const { half, lines } = st.w;
    st.vely -= mul(scaleOf(st) * FP, CLIMB);
    const [x, y] = [Math.round(st.x * FP), Math.round(st.y * FP)];
    const [hx, hy] = [st.hoist.x * FP, st.hoist.y * FP];
    const swing = mul(-sine16(st.angle), mul(st.across, fpDiv(y - hy, st.height)));
    const [x1, x2] = swing < 0 ? [x + swing, x] : [x, x + swing];
    const to = y + st.vely;
    const hit = raycastFixed(lines, x1, to - (half ? 5 : 10) * FP, x2, to, half ? [5, 6] : [1, 2]);
    if (hit) {
      cry(st, "land");
      const back = lines[hit.line][4] % 4 === 1;
      const a = st.angle;
      if (back ? a < 64 || a > 192 : (a > 64 && a < 128) || (a > 128 && a < 192))
        st.angle = (128 - a) & 255;
    }
    st.angle = (st.angle + 16) & 255;
    st.x = (hx + swing) / FP;
    st.y = to / FP;
    if (to <= hy) Object.assign(st, { x: st.hoist.x, y: st.hoist.y, vely: 0, hoisted: true });
    tongued(st, was);
  },
  // on its first frame it lets its tongue go and takes the floor of its plane a probe across its
  // feet finds, on its grid; on its last it is idle
  Fleech_SettleOnGround(st, last, frame) {
    const was = st.cur;
    if (frame === 0) {
      st.tongue.state = 5;
      const { x, y } = st;
      const hit = raycast(st.w.lines, x - 5, y - 5, x + 5, y + 5, floorOf(st.w.half));
      if (hit) {
        st.line = hit.line;
        followMe(st, true);
      }
    }
    if (last) fleechToIdle(st);
    tongued(st, was);
  },
  [LIES_DOWN](st, last) {
    if (st.next !== null && last) {
      st.cur = st.next;
      st.next = null;
    }
  },
  Fleech_Crawl(st, last, frame) {
    const f = frame % 7;
    fleechVel(st, f);
    if (fleechWall(st)) return fleechToIdle(st);
    if (st.line === null) {
      // on no floor it falls from where it stands, keeping its stride
      st.cur = "Fleech_Fall";
      return;
    }
    const before = { line: st.line, x: st.x, y: st.y };
    follow(st);
    if (st.line === null || !floorOf(st.w.half).includes(st.w.lines[st.line][4])) {
      // its floor's end or a line it cannot crawl: the step is taken back and it turns
      Object.assign(st, before);
      st.cur = "Fleech_Knockback";
    }
    place(st);
    if (st.cur !== "Fleech_Crawl") return;
    if (f === 4) return cry(st, "crawl");
    if (f !== 6) {
      st.followed = false;
      return;
    }
    if (!st.followed) {
      st.followed = true;
      followMe(st, true);
    }
    if (st.next === "Fleech_Idle") st.cur = "Fleech_StopMidCrawlCycle";
    else if (st.next !== null) {
      st.cur = st.next;
      st.next = null;
    }
  },
  Fleech_StopMidCrawlCycle(st, last) {
    if (last || fleechWall(st)) fleechToIdle(st);
  },
  Fleech_PatrolCry(st, last, frame) {
    if (frame === 0) cry(st, "cry");
    if (last) fleechToIdle(st);
  },
  Fleech_Knockback(st, last) {
    if (last) {
      st.flip = !st.flip;
      fleechToIdle(st);
    }
  },
});
