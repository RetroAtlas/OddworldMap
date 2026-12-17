import { tlvAt } from "./collide.js";
import { breathed } from "./effects.js";
import {
  BRAINS,
  MOTIONS,
  SOUNDS,
  STARTS,
  floorOf,
  follow,
  followMe,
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
// anywhere over the grid ahead
function fleechBarred(st) {
  const to = st.x + fleechAhead(st);
  const f = tlvAt(st.w.tlvs, st.x, st.y, to, st.y, "EnemyStopper")?.fields;
  if (f && f.stop_direction === (st.flip ? 0 : 1) && switchGet(st, f.switch_id) !== 0) return true;
  return slamDoorBlocks(st, st.x, st.y, to, st.y);
}

// the motion a Fleech lies down to sleep through, named as the decomp names its animation
const LIES_DOWN = "Fleech_Unused";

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
  // the one cursor into the dice its camera's Fleeches roll on, its own where it is stepped for itself
  st.pack = st.host?.pack ?? { at: st.p.cursor ?? st.seed2, of: st };
};

BRAINS.fleech = (st, now, rnd) => {
  // its camera's other Fleeches update beside it in the list's order, those after it a tick behind
  if (st.pack.of === st) {
    for (const { rec, first } of st.p.pack ?? []) if (!first) st.peer(rec, st.tick, false);
    for (const { rec, first } of st.p.pack ?? []) if (first) st.peer(rec, st.tick, true);
  }
  if (st.line === null) return;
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
  }
};

Object.assign(MOTIONS, {
  Fleech_Idle(st) {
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
    }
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
