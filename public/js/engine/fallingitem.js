import { boundingRect, raycast, rectsMeet } from "./collide.js";
import { emitBurst, emitSprite } from "./effects.js";
import {
  BRAINS,
  SOUNDS,
  STARTS,
  fpMul,
  keep,
  sound,
  stop,
  switchGet,
  voiced,
} from "./patrolkit.js";

// ---- FallingItem: once its switch reads on it rumbles its interval, falls to
// the floor of its plane, smashes there and starts over from where it waited,
// retiring once a count it was given is spent or where the foot of its rect
// lies off the screen that built it, and drawn in the frames whose bounding
// rect reaches that screen; its height and speed in raw 16.16. The one that
// hums for its screen's hums on the frames it has stood, whatever it does

const FP = 65536;
const GAIN = Math.trunc(1.8 * FP);
const TOP = 20 * FP;

// a piece of its debris as it bounces: Oddysee's meat by the call at a pitch, and any other by the
// camera from the side a byte picks, at a volume its burst's age gives
const bounce = (game) => ({
  game,
  object: "FallingItem",
  routine: "camera",
  effect: "ParticleBurst",
  before: [[-64, 46]],
  direction: { of: [3, 0, 4], parted: [43, 85] },
  volume: undefined,
  pitch: [-1, 1],
});
// its fall's air, whose voices it keeps to stop once it has landed
const fall = (game, volume) => ({
  game,
  object: "FallingItem",
  routine: "pitched",
  effect: "AirStream",
  volume,
  pitch: -2600,
});
const hum = (effect) => ({
  game: "AO",
  object: "FallingItem",
  routine: "plain",
  effect,
  volume: 45,
  pitch: 0,
});
// what Oddysee's says as it smashes: one of the farms' in its camera's sight, one out of it after the
// chipper's sequence, and one of another level as it lands
const smashed = (routine, effect, volume, pitch) => ({
  game: "AO",
  object: "FallingItem",
  routine,
  effect,
  volume,
  pitch,
});
SOUNDS.fallingItem = {
  "AO far": hum("MeatsawOffscreen"),
  "AO hum": hum("MeatsawIdle"),
  "AO fall": fall("AO", 50),
  "AE fall": fall("AE", 50),
  "AE fall behind": fall("AE", 25),
  "AO meat": {
    game: "AO",
    object: "FallingItem",
    routine: "pitched",
    effect: "KillEffect",
    volume: 50,
    pitch: [-900, -300],
  },
  "AO bounce": bounce("AO"),
  "AE bounce": bounce("AE"),
  "AO chipper": {
    game: "AO",
    object: "FallingItem",
    routine: "seqsides",
    effect: "seq/CHIPPER",
    repeat: 1,
    left: 65,
    right: 65,
  },
  "AO crush near": smashed("pitched", "KillEffect", 127, -700),
  "AO thud near": smashed("plain", "FallingItemHit", 110, 0),
  "AO crush": smashed("pitched", "KillEffect", 90, -700),
  "AO thud": smashed("plain", "FallingItemHit", 33, 0),
  "AO chop": smashed("pitched", "MeatsawUp", 80, -400),
  "AO land": smashed("plain", "FallingItemLand", 0, 0),
  "AO hit": smashed("pitched", "FallingItemHit", 110, -1536),
};
const SEEN = ["AO crush near", "AO thud near"];
const UNSEEN = ["AO chipper", "AO crush", "AO thud", "AO chop"];
const ELSEWHERE = ["AO land", "AO hit"];
// what Exoddus's says as it lands
const landing = (half) => ({
  game: "AE",
  object: "FallingItem",
  routine: "plain",
  effect: "FallingItemLand",
  volume: 0,
  pitch: 0,
  ...(half && { half }),
});
const thud = (volume) => ({
  game: "AE",
  object: "FallingItem",
  routine: "pitched",
  effect: "FallingItemHit",
  volume,
  pitch: -1536,
});
Object.assign(SOUNDS.fallingItem, {
  "AE land": landing(false),
  "AE land behind": landing(true),
  "AE thud": thud(110),
  "AE thud behind": thud(55),
});
const LANDED = [
  ["AE land", "AE thud"],
  ["AE land behind", "AE thud behind"],
];
// whether a point lies in the window of the camera that built the item, by the camera's own test
const inWindow = ([left, top, right, bottom], x, y) =>
  Math.trunc(x) >= left &&
  Math.trunc(x) <= right &&
  Math.trunc(y) >= top &&
  Math.trunc(y) <= bottom;

STARTS.fallingItem = (st) => {
  st.state = "switch";
  st.y = st.p.y * FP;
  st.vy = 0;
  st.left = st.p.max;
  st.seen = (frame) =>
    rectsMeet(boundingRect(frame, st.p.x, st.y / FP, st.r.scale, false), st.p.win);
};

function smash(st, rnd, now, s) {
  const p = st.p;
  const at = { x: p.x * FP, y: st.y, scale: s, win: p.win, cam: p.cam };
  for (const b of p.debris) emitBurst(st, rnd, now, { ...at, ...b });
  if (p.blast)
    emitSprite(
      st,
      "AirExplosion",
      p.x,
      (st.y - fpMul(15 * FP, s)) / FP,
      27,
      fpMul(s, 0.75 * FP) / FP,
      p.cam,
    );
}

// DamageHitItems: a stopper of its scale whose rect meets the item's own, each
// as the item sees it in this tick's update, stops the fall where it is
function meetsStopper(st) {
  if (!st.p.stoppers.length) return false;
  const a = st.anims[st.cur];
  const own = boundingRect(a.frames[st.m.frame], st.p.x, st.y / FP, st.r.scale, false);
  return st.p.stoppers.some(({ rec, first }) => {
    const o = st.peer(rec, st.tick, first);
    return o.frame && rectsMeet(own, boundingRect(o.frame, o.x, o.y, o.scale, o.flip));
  });
}

const FAR = 87; // the frames between two of its distant hums
const NEAR = 25;

BRAINS.fallingItem = (st, now, rnd) => {
  const p = st.p;
  const s = st.r.scale * FP;
  const said = SOUNDS.fallingItem;
  if (p.hums && st.state !== "gone") {
    if (st.tick % FAR === 0) sound(st, voiced(st), said["AO far"]);
    if (st.tick % NEAR === 0) sound(st, voiced(st), said["AO hum"]);
  }
  switch (st.state) {
    case "switch":
      if (!p.switchId || !switchGet(st, p.switchId)) break;
      st.state = "delay";
      st.vy = 0;
      st.cur = p.waiting;
      st.timer = now + p.interval;
      break;
    case "delay":
      if (now < st.timer) break;
      st.state = "falling";
      sound(
        st,
        voiced(st),
        said[st.game === "AO" ? "AO fall" : s < FP ? "AE fall behind" : "AE fall"],
      );
      keep(st, "fall");
      break;
    case "falling": {
      const stopped = meetsStopper(st);
      if (st.vy < TOP) st.vy += fpMul(s, GAIN);
      const hit = raycast(p.lines, p.x, st.y / FP, p.x, (st.y + st.vy) / FP, p.floor);
      if (!hit && !stopped) {
        st.y += st.vy;
        break;
      }
      if (!stopped) st.y = Math.round(hit.y * FP);
      st.state = "smashed";
      smash(st, rnd, now, s);
      break;
    }
    case "smashed":
      stop(st, "fall");
      if (st.game === "AO") {
        const seen = inWindow(p.win, p.x, st.y / FP);
        for (const name of !p.farms ? ELSEWHERE : seen ? SEEN : UNSEEN)
          sound(st, voiced(st), said[name]);
      }
      if (st.game === "AE") for (const name of LANDED[+(s < FP)]) sound(st, voiced(st), said[name]);
      if (p.switchId && p.reset) st.sw[p.switchId] = 0;
      st.left--;
      if ((p.max !== 0 && st.left <= 0) || !p.stays) st.state = "gone";
      else {
        st.cur = p.art;
        st.vy = 0;
        st.y = p.y * FP;
        st.state = "switch";
      }
      st.hidden = st.state === "gone";
  }
  st.dy = (st.y - p.y * FP) / FP;
};
