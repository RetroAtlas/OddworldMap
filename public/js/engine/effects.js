import { camVoidX, camVoidY } from "./collide.js";
import {
  BRAINS,
  SOUNDS,
  SPAWN_FRAME,
  STARTS,
  angleOf,
  cosine16,
  fpDiv,
  fpMul,
  randomRange,
  scaleOf,
  sine16,
  sound,
  switchGet,
  voiced,
} from "./patrolkit.js";

// ---- the effects a brain gives off -----------------------------------------
// Short-lived things drawn beside the object. Each is stepped with its brain
// and read back by the painter, on the screen of the camera it names or else
// the one its point falls in.

const PARTICLE_RGB = [128, 128, 128];

// a Particle: an animation played once at a point, additive, and gone the
// tick after its last frame
export function emitSprite(st, anim, x, y, layer, scale = scaleOf(st), cam = null) {
  st.fx.push({
    kind: "sprite",
    anim,
    x,
    y,
    layer,
    scale,
    blend: 1,
    rgb: PARTICLE_RGB,
    born: st.tick,
    cam,
  });
}

// a ParticleBurst: debris flung from a point in three dimensions at speeds
// rolled from the dice, falling ever faster and turned back short of the eye,
// in raw 16.16 as the engine keeps it; Oddysee slows its sticks. The depth's
// speed is an absolute value taken of a roll made twice, one roll deciding the
// sign and a fresh one the size, so a piece may drift away instead
const FP = 65536;
const LIFE = 91; // the frames a burst flies for
export function emitBurst(st, rnd, now, b) {
  const ae = st.game === "AE";
  const speed = !ae && b.type === "sticks" ? fpMul(Math.trunc(0.4 * FP), b.scale) : b.scale;
  const roll = () => fpMul((rnd() - 128) << 13, speed);
  const parts = [];
  for (let i = 0; i < b.count; i++) {
    const vx = roll();
    const vy = -roll();
    const vz = roll() >= 0 ? -roll() : roll();
    parts.push({ x: b.x, y: b.y, z: 0, vx, vy, vz });
  }
  st.fx.push({
    kind: "burst",
    anim: b.anim,
    meat: b.type === "meat",
    ae,
    scale: b.scale,
    layer: b.scale === FP ? 39 : 20,
    win: b.win,
    cam: b.cam,
    semi: false,
    rgb: PARTICLE_RGB,
    parts,
    born: st.tick,
    timer: now + LIFE,
  });
}

export const within = ([left, top, right, bottom], x, y) =>
  x >= left && x <= right && y >= top && y <= bottom;

// a piece's bounce, the call its burst's maker states: the roll its code throws away, then a volume
// of the frames the burst has left, their share of 40 in its life, and 25, rolled ten either way
function bounced(st, now, p) {
  const said = voiced(st);
  const stated = SOUNDS[st.r.cycle.brain][`${st.game} bounce`];
  randomRange(st, said, ...stated.before[0]);
  const loud = Math.trunc(((p.timer - now) * 40) / LIFE) + 25;
  sound(st, said, { ...stated, volume: [loud - 10, loud + 10] });
}

// the pieces a burst draws, as its render takes them: those on its screen,
// each at the scale its depth gives, Exoddus's scaled by the burst's; the
// first drawn by the burst's animation, the rest as its copies
export function burstParts(p) {
  const [left, top, right, bottom] = p.win;
  const out = [];
  for (const q of p.parts) {
    if (q.x < left * FP || q.x > right * FP || q.y < top * FP || q.y > bottom * FP) continue;
    let s = fpDiv(100 * FP, q.z + 300 * FP);
    if (p.ae) s = fpMul(s, p.scale);
    out.push({ x: q.x / FP, y: q.y / FP, scale: s / FP, copy: out.length > 0 });
  }
  return out;
}

// a Spark: `count` lines at rolled angles from a point, drawn on the tick it is
// struck and the next two, each time further out and the last a third of them;
// and the Zap_Sparks sprite beside them
export function emitSpark(st, rnd, count, minAngle, maxAngle, x, y, seen = true) {
  const lines = [];
  for (let i = 0; i < count; i++)
    lines.push({
      ang: randomRange(st, rnd, minAngle, maxAngle) & 255,
      radius: 0,
      len: randomRange(st, rnd, 2, 4),
    });
  const layer = scaleOf(st) === 0.5 ? 17 : 36;
  st.fx.push({
    kind: "spark",
    x,
    y,
    scale: scaleOf(st),
    layer,
    lines,
    count,
    born: st.tick,
    segs: [],
    seen,
  });
  if (seen) emitSprite(st, "Zap_Sparks", x, y, layer);
}

// an AbilityRing's pulse: a band of light spreading from a point by so much a tick, each tick at three
// quarters of its colour and gone past fifty units, wider than it is tall by a tenth, all but its end
// by the scale it is made at, in raw 16.16
const WIDE = 0x11999;
export function emitRing(st, x, y, rgb, { cam, win }) {
  const size = scaleOf(st) * FP;
  const [speed, thick] = [fpMul(4 * FP, size), fpMul(5 * FP, size)];
  st.fx.push({
    kind: "ring",
    x,
    y,
    rgb,
    speed,
    thick,
    outer: speed,
    inner: 0,
    cam,
    win,
    born: st.tick,
  });
}
// the corners of a ring's two edges as its render lays them, the more the wider it has spread
export function ringEdges({ x, y, inner, outer }) {
  const corners = outer <= 50 * FP ? 16 : outer <= 150 * FP ? 32 : 64;
  return [outer, inner].map((r) =>
    Array.from({ length: corners }, (_, k) => {
      const turn = (k * 256) / corners;
      const across = mul(mul(r, cosine16(turn)), WIDE);
      return [
        Math.trunc(x) + Math.trunc(across / FP),
        Math.trunc(y) + Math.trunc(mul(r, -sine16(turn)) / FP),
      ];
    }),
  );
}

// a SnoozeParticle: a dim yellow Z rising twenty units with the table's
// wobble, growing as it goes, then bursting for two ticks
const Z_DX = [
  1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, -1, 0, -1, 0, -1, -1, -1, -1,
  -1, -1, 0, -1, 0, 0,
];
function emitZ(st, rnd, x, y, layer, scale) {
  const dy = -(0.35 + (0.15 * rnd()) / 256);
  const idx = rnd() % 36;
  st.fx.push({
    kind: "z",
    x,
    y,
    y0: y,
    dy,
    idx: idx + 1,
    dx: Z_DX[idx],
    scale: 0.4 * scale,
    scaleDx: 0.015 * -dy,
    rgb: [0, 0, 0],
    state: "rise",
    count: 1,
    layer,
    born: st.tick,
  });
}

// the kinds of effect their brain moves itself
const MOVED = new Set(["fly", "leaf", "rock", "swarm"]);

// one engine tick of every effect a brain holds; what has died is dropped
export function stepEffects(st, now, rnd) {
  const keep = [];
  for (const p of st.fx) {
    if (p.kind === "sprite") {
      const a = st.anims[p.anim];
      if (!a || st.tick - p.born <= (a.frames.length - 1) * a.fps) keep.push(p);
    } else if (p.kind === "spark") {
      const age = st.tick - p.born;
      if (age > 2) continue;
      if (age === 2) p.count = Math.trunc(p.count / 3);
      p.segs = [];
      for (let i = 0; i < p.count; i++) {
        const l = p.lines[i];
        const th = (l.ang * Math.PI) / 128;
        const c = Math.cos(th),
          s = -Math.sin(th);
        p.segs.push([l.radius * c, l.radius * s, (l.radius + l.len) * c, (l.radius + l.len) * s]);
        l.radius = l.len + randomRange(st, rnd, 2, 5);
        l.len += 2;
      }
      keep.push(p);
    } else if (p.kind === "z") {
      if (p.state === "rise") {
        if (p.y >= p.y0 - 20) {
          if (p.rgb[0] < 70 && p.rgb[1] < 70 && p.rgb[2] < 20) {
            p.rgb[0] += 14;
            p.rgb[1] += 14;
            p.rgb[2] += 4;
          }
          p.scale += p.scaleDx;
          if (p.idx > 36) p.idx = 0;
          p.dx = Z_DX[p.idx];
          p.x += p.dx;
          p.y += p.dy;
          p.idx++;
        } else {
          p.state = "burst";
          sound(st, voiced(st), SOUNDS[st.r.cycle.brain][`${st.game} pop`]);
        }
        keep.push(p);
      } else {
        p.rgb = p.rgb.map((v) => Math.trunc(v / 2));
        p.x += p.dx;
        p.y += p.dy;
        if (p.count > 0) {
          p.count--;
          keep.push(p);
        }
      }
    } else if (p.kind === "ring") {
      p.outer += p.speed;
      p.inner = Math.max(p.outer - p.thick, 0);
      p.rgb = p.rgb.map((v) => (v >> 1) + (v >> 2));
      if (p.inner < 51 * FP) keep.push(p);
    } else if (MOVED.has(p.kind)) {
      keep.push(p);
    } else if (p.kind === "burst") {
      // Oddysee carries a piece over the void between screens; a piece turned
      // back from the eye rolls for its sound and asks for it, a meat chunk
      // only where its screen would hear it
      for (const q of p.parts) {
        q.x += q.vx;
        q.y += q.vy;
        q.z += q.vz;
        q.vy += FP / 4;
        if (!p.ae) {
          const sx = camVoidX(q.x / FP, q.vx, 16);
          if (sx !== null) q.x = sx * FP;
          const sy = camVoidY(q.y / FP, q.vy, 16);
          if (sy !== null) q.y = sy * FP;
        }
        if (q.z + 300 * FP < 15 * FP) {
          q.vz = -q.vz;
          q.z += q.vz;
          if (!p.meat) {
            randomRange(st, rnd, -64, 46);
            randomRange(st, rnd, -10, 10);
            rnd();
            bounced(st, now, p);
          } else if (within(p.win, Math.trunc(q.x / FP), Math.trunc(q.y / FP))) {
            randomRange(st, rnd, -900, -300);
            sound(st, voiced(st), SOUNDS[st.r.cycle.brain][`${st.game} meat`]);
          }
        }
      }
      if (now <= p.timer) keep.push(p);
    }
  }
  st.fx = keep;
}

// a sleeper's Z pops as it bursts, a call of the particle's own update
const pop = (game, object) => ({
  game,
  object,
  routine: "plain",
  effect: "ZPop",
  volume: 0,
  pitch: 0,
});

// ---- brains that only give off effects --------------------------------------
// the ticks a sleeper breathes out a Z: the frame counter's multiples of sixty
// and twenty past them
const sleepTick = (now) => now % 60 === 0 || (now - 20) % 60 === 0;
// a Z is placed from its sleeper's own point, the drawn one less its sprite's render offsets
const zAt = (st, rnd, ox, oy) => {
  const s = scaleOf(st);
  const u = st.game === "AO" ? 1 : s; // Oddysee places its sleepers' Zs unscaled
  const [dx, dy] = st.p?.off ?? [0, 0];
  emitZ(st, rnd, st.ax + st.dx - dx + ox * u, st.ay + st.dy - dy + oy * u, st.r.layer, s);
};

// a sleeping Slog's snore, as its class's routine hands it to the player on its own screen
const slogSnore = (game, word, half) => ({
  game,
  object: "Slog",
  routine: "slog",
  word,
  effect: `slog/${word}`,
  left: 70,
  right: 70,
  pitch: half ? 1524 : 0,
  ...(half && { half }),
});
SOUNDS.slogSleep = {
  "AO snore": slogSnore("AO", 10),
  "AO again": slogSnore("AO", 11),
  "AE snore": slogSnore("AE", 10),
  "AE snore behind": slogSnore("AE", 10, true),
  "AE again": slogSnore("AE", 11),
  "AE again behind": slogSnore("AE", 11, true),
  "AO pop": pop("AO", "Slog"),
  "AE pop": pop("AE", "Slog"),
};
BRAINS.slogSleep = (st, now, rnd) => {
  if (!sleepTick(now)) return;
  const breath = now % 60 === 0 ? "snore" : "again";
  const behind = st.game === "AE" && scaleOf(st) < 1; // Oddysee's routine reads no scale
  sound(st, voiced(st), SOUNDS.slogSleep[`${st.game} ${breath}${behind ? " behind" : ""}`]);
  zAt(st, rnd, st.flip ? -18 : 18, -13);
};
// a sleeping Slig's snore, at the two sides its class's routine hands the player on its own screen
const snore = (game, word, side, half) => ({
  game,
  object: "Slig",
  routine: "sligmove",
  word,
  effect: `sligmove/${word}`,
  left: side,
  right: side,
  pitch: 0,
  ...(half && { half }),
});
SOUNDS.sligSleep = {
  "AO in": snore("AO", 4, 60),
  "AO in behind": snore("AO", 4, 20, true),
  "AO out": snore("AO", 5, 60),
  "AO out behind": snore("AO", 5, 20, true),
  "AE in": snore("AE", 4, 60),
  "AE in behind": snore("AE", 4, 40, true),
  "AE out": snore("AE", 5, 60),
  "AE out behind": snore("AE", 5, 40, true),
  "AO pop": pop("AO", "Slig"),
  "AE pop": pop("AE", "Slig"),
};
BRAINS.sligSleep = (st, now, rnd) => {
  if (!sleepTick(now)) return;
  const breath = now % 60 === 0 ? "in" : "out";
  sound(
    st,
    voiced(st),
    SOUNDS.sligSleep[`${st.game} ${breath}${scaleOf(st) < 1 ? " behind" : ""}`],
  );
  zAt(st, rnd, st.flip ? 20 : -20, -10);
};
// a crawling Slig snores through the Slig's routine, out on the frame counter's multiples of 64
SOUNDS.crawlSleep = {
  in: { ...snore("AE", 4, 60), object: "CrawlingSlig" },
  "in behind": { ...snore("AE", 4, 40, true), object: "CrawlingSlig" },
  out: { ...snore("AE", 5, 60), object: "CrawlingSlig" },
  "out behind": { ...snore("AE", 5, 40, true), object: "CrawlingSlig" },
  "AE pop": pop("AE", "CrawlingSlig"),
};
BRAINS.crawlSleep = (st, now, rnd) => {
  if ((now & 31) !== 0) return;
  const breath = `${now & 32 ? "in" : "out"}${scaleOf(st) < 1 ? " behind" : ""}`;
  sound(st, voiced(st), SOUNDS.crawlSleep[breath]);
  zAt(st, rnd, st.flip ? 10 : -10, -10);
};
// a sleeping Fleech's snore, at the two sides its class's routine hands the player on its own screen
const fleechSnore = (word, side, half) => ({
  game: "AE",
  object: "Fleech",
  routine: "fleech",
  word,
  effect: `fleech/${word}`,
  left: side,
  right: side,
  pitch: 0,
  ...(half && { half }),
});
// a sleeping Fleech breathes in on its first frame and out, with a Z, on its fifth
export function breathed(st, now, rnd) {
  if (st.tick === st.set || now % 4 !== 0 || (st.m.frame !== 0 && st.m.frame !== 4)) return;
  const way = st.m.frame === 0 ? "in" : "out";
  sound(st, voiced(st), SOUNDS[st.r.cycle.brain][`${way}${scaleOf(st) < 1 ? " behind" : ""}`]);
  if (st.m.frame === 4) zAt(st, rnd, st.flip ? -10 : 10, -20);
}
SOUNDS.fleechSleep = {
  in: fleechSnore(3, 35),
  "in behind": fleechSnore(3, 23, true),
  out: fleechSnore(4, 35),
  "out behind": fleechSnore(4, 23, true),
  "AE pop": pop("AE", "Fleech"),
};
BRAINS.fleechSleep = breathed;
// the frame the tick's step of a brain's animation shows it on, where that step shows a frame anew
export function shownAnew(st) {
  const a = st.anims[st.cur];
  const t = st.tick - st.set;
  if (!a || t % a.fps) return null;
  const k = t / a.fps;
  const n = a.frames.length;
  if (k < n) return k;
  return a.loop ? a.loop_start + ((k - a.loop_start) % (n - a.loop_start)) : null;
}
// where a frame's own point puts a Fleech's mouth: the whole part of the point its sprite is drawn
// at with the frame's added at its scale, across by the way it faces
export function mouthAt(st, [px, py], x, y) {
  const s = scaleOf(st);
  return [Math.trunc(x + (st.flip ? -s : s) * px), Math.trunc(y + s * py)];
}
// the console's product of two 16.16 numbers, cut down
const mul = (a, b) => Math.floor((a * b) / FP);
// a Fleech's tongue, a strip of four stretches from its mouth to the point it holds, as its render
// lays it on its screen: bowed across its way by `bend`, most at its middle joint
const TONGUE_RGB = [150, 100, 100];
export function tongueTo(st, from, to, bend = 0) {
  const [x, y] = [st.ax + st.dx, st.ay + st.dy];
  const [left, top] = [Math.floor(x / 375) * 375, Math.floor(y / 260) * 260];
  const [x0, y0, x4, y4] = [from[0] - left, from[1] - top, to[0] - left, to[1] - top].map(
    (v) => v * FP,
  );
  const far = Math.floor(Math.sqrt((mul(x0 - x4, x0 - x4) + mul(y0 - y4, y0 - y4)) * FP));
  const turn = angleOf(y0 - y4, x4 - x0);
  const [down, along] = [-sine16(turn), cosine16(turn)];
  const laid = [0, 1, 2, 3, 4].map((i) => {
    const reach = Math.floor((far * i) / 4);
    const bow = -sine16(32 * i) * bend;
    return [x0 + mul(along, reach) - mul(bow, down), y0 + mul(along, bow) + mul(down, reach)];
  });
  // the last is put on the point held, each by its share of that, and cut whole by 65535
  const [ex, ey] = [laid[4][0] - x4, laid[4][1] - y4];
  const pts = laid.map(([jx, jy], i) => [
    left + Math.trunc((jx - Math.floor((ex * i) / 4)) / 65535),
    top + Math.trunc((jy - Math.floor((ey * i) / 4)) / 65535),
  ]);
  st.strip = { kind: "strip", x, y, pts, rgb: TONGUE_RGB };
}
// a hanging fleech swings on its tongue, two angle steps a tick from a start rolled as it is built,
// its tongue from the mouth of the frame last shown anew to the top of its record's middle
const HUNG = [
  [1, -23],
  [1, -23],
  [1, -23],
  [0, -24],
  [-1, -23],
  [0, -23],
  [0, -23],
  [1, -22],
  [1, -23],
];
STARTS.fleechHang = (st) => {
  st.angle = st.dice[(st.p?.roll ?? st.seed2) & 255];
};
SOUNDS.fleechHang = {
  in: fleechSnore(3, 35),
  "in behind": fleechSnore(3, 23, true),
  out: fleechSnore(4, 35),
  "out behind": fleechSnore(4, 23, true),
  "AE pop": pop("AE", "Fleech"),
};
BRAINS.fleechHang = (st, now, rnd) => {
  breathed(st, now, rnd);
  st.dx = (-4 * sine16(st.angle)) / FP;
  st.angle = (st.angle + 2) & 255;
  const shown = shownAnew(st);
  if (shown !== null && st.p?.hoist)
    tongueTo(st, mouthAt(st, HUNG[shown], st.ax + st.dx, st.ay), st.p.hoist);
};
// a Zzz spawner breathes out a Z on its interval while its switch is off
SOUNDS.zzz = { "AO pop": pop("AO", "SlogHut"), "AE pop": pop("AE", "ZzzSpawner") };
BRAINS.zzz = (st, now, rnd) => {
  if (switchGet(st, st.p.switchId) !== 0) return;
  if (now > st.timer) {
    emitZ(st, rnd, st.ax, st.ay, st.p.layer, st.p.scale);
    st.timer = now + st.p.interval;
  }
};
// a sit-chanting Mudokon's chant, at the two sides its motion hands the player at its scale once the
// sequence has ended, and the stop its destructor makes
const chanted = (side) => ({
  game: "AO",
  object: "Mudokon",
  routine: "seqsides",
  effect: "seq/MUDOHM",
  repeat: 1,
  left: side,
  right: side,
  ended: true,
});
SOUNDS.chant = {
  chant: chanted(50),
  "chant behind": chanted(30),
  hush: {
    game: "AO",
    object: "Mudokon",
    routine: "seqstop",
    effect: "seq/MUDOHM",
    destructor: true,
  },
};
// Oddysee's sit-chanting Mudokon lets off a chant orb on every eighth frame of the game's count and
// asks for its chant on every update, the one its constructor ends on among them
BRAINS.chant = (st, now, rnd) => {
  const s = scaleOf(st);
  if (now % 8 === 0)
    emitSprite(
      st,
      "ChantOrb_Particle",
      st.ax + s * (Math.trunc((30 * rnd()) / 256) - 10),
      st.ay - s * (Math.trunc((20 * rnd()) / 256) + 10),
      s === 0.5 ? 17 : 36,
    );
  sound(st, null, SOUNDS.chant[s === 0.5 ? "chant behind" : "chant"]);
};
STARTS.chant = (st) => BRAINS.chant(st, SPAWN_FRAME, () => st.dice[st.seed++ & 255]);
