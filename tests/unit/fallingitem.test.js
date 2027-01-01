import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveEffects } from "../../public/js/engine/givenoff.js";
import { brainAt, poseAt, resolveRecord, resolveSounds } from "../../public/js/engine/motion.js";
import { burstParts } from "../../public/js/engine/effects.js";
import { fpDiv, fpMul } from "../../public/js/engine/patrolkit.js";
import { anim } from "./creatures.js";

// ---- falling items ---------------------------------------------------------

// the models' runs over an item made up, the gates its render makes of a frame's bounding rect, and
// how far down each game draws an item: a file tools/fallingitem_trace.py writes
const { gates: GATES, down: DOWN } = JSON.parse(
  readFileSync(new URL("../fixtures/fallingitem-runs.json", import.meta.url), "utf8"),
);

const FP = 65536;
// a frame of the given bounding rect
const bounded = (n, fps, loop, rect) => ({
  ...anim(n, fps, loop),
  frames: Array.from({ length: n }, (_, i) => [0, i, 0, 1, 1, 0, 0, ...rect]),
});
const ITEM_ANIMS = {
  Item_Falling: bounded(4, 4, true, [-10, -30, 10, -5]),
  Item_Waiting: bounded(4, 1, true, [-10, -30, 10, -5]),
  Stopper: bounded(1, 1, true, [-20, -10, 20, 0]),
  Explosion_Rock: anim(8, 2, true),
  Explosion_Stick: anim(8, 2, true),
  Meat_Gib: anim(8, 1, true),
  AirExplosion: anim(16, 1, false),
};
const itemSet = (dice) => ({
  anims: ITEM_ANIMS,
  dice: Array.isArray(dice) ? dice : new Array(256).fill(dice ?? 128),
});
// an item 100 along a screen, its rect's foot on the screen's top row, a floor
// at 200 under it and a background floor at 230
const fallingItem = (p = {}, scale = 1, game = "AE") => {
  const q = {
    switchId: 1,
    interval: 10,
    max: 0,
    reset: true,
    art: "Item_Falling",
    waiting: "Item_Waiting",
    x: 100,
    y: 0,
    lines: [
      [0, 200, 400, 200, 0],
      [0, 230, 400, 230, 4],
    ],
    floor: scale === 1 ? [0] : [4],
    win: [0, -5, 368, 235],
    cam: { x: 112, y: 12 },
    stays: true,
    debris: [],
    blast: false,
    stoppers: [],
    ...p,
  };
  return {
    anim: "Item_Falling",
    x: q.x,
    y: q.y,
    scale,
    layer: 31,
    flip: false,
    frame: 0,
    cycle: { kind: "brain", brain: "fallingItem", game, seed: 0, emo: false, p: q },
  };
};
// how far an item has fallen after n moving ticks: the gain added while the
// speed is under 20, which the twelfth takes past it
const GAIN = 117964 / FP;
const fallen = (n, gain = GAIN, adds = 12) =>
  (gain * Math.min(n, adds) * (Math.min(n, adds) + 1)) / 2 + gain * adds * Math.max(0, n - adds);

test("fixed point: the engine's multiply truncates the magnitude and its divide goes a byte at a time", () => {
  assert.equal(fpMul(FP / 2, 117964), 58982, "1.8 at half scale");
  assert.equal(fpMul(-22 * FP, 26214), -576708, "toward zero, the sign put back after");
  assert.equal(fpDiv(100 * FP, 300 * FP), 21845, "a third, its last bits dropped past 2^24");
  assert.equal(fpDiv(100 * FP, 15 * FP), 436906, "the largest a depth gives");
  assert.equal(fpDiv(-FP, 4 * FP), -FP / 4);
});

test("falling item: once its switch reads on it rumbles its interval, then falls 1.8 a tick faster, holding the 21.6 the cap lets it reach", () => {
  const r = fallingItem();
  const set = itemSet();
  assert.deepEqual(
    [resolveRecord(r, set, 0).name, resolveRecord(r, set, 0).frame, resolveRecord(r, set, 0).y],
    ["Item_Waiting", 0, 0],
    "an export draws the rumble's first frame where the item waits",
  );
  // the switch is read on at tick 1 and the interval runs from there
  for (let t = 1; t <= 11; t++) assert.equal(resolveRecord(r, set, t).y, 0, `waits at ${t}`);
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((t) => resolveRecord(r, set, t).frame),
    [0, 1, 2, 3, 0],
    "the rumble at a frame a tick",
  );
  for (let n = 1; n <= 14; n++)
    assert.equal(resolveRecord(r, set, 11 + n).y, fallen(n), `${n} ticks into the fall`);
  assert.equal(
    resolveRecord(r, set, 25).y - resolveRecord(r, set, 24).y,
    12 * GAIN,
    "the cap is asked before the gain is added",
  );
  assert.equal(resolveRecord(r, set, 25).name, "Item_Waiting", "it falls in its rumbling art");
});

test("falling item: it smashes on the floor of its own plane, stands where it waited in its first art the tick after, and rumbles again", () => {
  const set = itemSet();
  const r = fallingItem();
  // fourteen moves fall 183.6, the fifteenth meets the floor
  assert.equal(resolveRecord(r, set, 25).y, fallen(14));
  assert.equal(resolveRecord(r, set, 26).y, 200, "on the floor line, not past it");
  assert.deepEqual(
    [resolveRecord(r, set, 27).name, resolveRecord(r, set, 27).y],
    ["Item_Falling", 0],
  );
  assert.equal(resolveRecord(r, set, 28).name, "Item_Waiting");
  assert.equal(resolveRecord(r, set, 38).y, 0, "the interval again, read from tick 28");
  assert.equal(resolveRecord(r, set, 39).y, GAIN);
  // a half-scale item gains 0.9 a tick, and falls past the floor in front of
  // it to its own plane's on the move that takes its speed past 20
  const half = fallingItem({}, 0.5);
  const halfGain = 58982 / FP;
  for (let n = 1; n <= 22; n++)
    assert.equal(resolveRecord(half, set, 11 + n).y, fallen(n, halfGain, 23), `${n} half`);
  assert.equal(resolveRecord(half, set, 34).y, 230);
});

test("falling item: on a switch a fresh game holds off it waits in its first art, and a switch written on drops it, which it sets back off", () => {
  const set = itemSet();
  const r = fallingItem({ switchId: 7 });
  assert.deepEqual(
    [resolveRecord(r, set, 400).name, resolveRecord(r, set, 400).y],
    ["Item_Falling", 0],
  );
  brainAt(r, set, 400).state.sw[7] = 1;
  assert.equal(resolveRecord(r, set, 401).name, "Item_Waiting", "read through switchGet");
  assert.equal(resolveRecord(r, set, 426).y, 200);
  assert.deepEqual(
    [resolveRecord(r, set, 600).name, resolveRecord(r, set, 600).y],
    ["Item_Falling", 0],
    "its reset sets the switch back off",
  );
  const kept = fallingItem({ switchId: 7, reset: false });
  brainAt(kept, set, 400).state.sw[7] = 1;
  assert.equal(resolveRecord(kept, set, 426).y, 200);
  assert.equal(resolveRecord(kept, set, 453).y, 200, "and without it falls again");
});

test("falling item: it retires after the fall that spends its count, or where its rect's foot lies off its screen", () => {
  const set = itemSet();
  const once = fallingItem({ max: 1 });
  assert.equal(resolveRecord(once, set, 26).y, 200);
  assert.equal(resolveRecord(once, set, 27), null);
  assert.equal(resolveRecord(once, set, 600), null);
  const off = fallingItem({ stays: false });
  assert.equal(resolveRecord(off, set, 27), null);
  // any count but none is one, a negative one spent at the first fall
  assert.equal(resolveRecord(fallingItem({ max: -1 }), set, 27), null);
  assert.equal(resolveRecord(fallingItem({ max: -1 }, 1, "AO"), set, 27), null);
});

test("falling item: it is drawn in the frames whose bounding rect reaches its screen, the rect taken at its own height and scale", () => {
  // the rect spans 10 either side of the item and from 30 to 5 above it, and
  // an edge on the screen's edge reaches it
  const waits = (p, scale, game) => fallingItem({ switchId: 7, ...p }, scale, game);
  const drawn = (p, scale) => resolveRecord(waits(p, scale), itemSet(), 1) !== null;
  // the item the model's gates were made over is this one
  const item = waits();
  assert.deepEqual(
    [ITEM_ANIMS.Item_Falling.frames[0].slice(7), item.cycle.p.win, { x: item.x, y: item.y }],
    [GATES.rect, GATES.window, GATES.at],
  );
  // the last place along each edge the model draws it at, and the next; at half scale half the
  // rect, cut toward zero: 15 to 2 above the item
  for (const { for: why, axis, scale, on, off } of GATES.edges)
    assert.deepEqual(
      [drawn({ [axis]: on }, scale), drawn({ [axis]: off }, scale)],
      [true, false],
      why,
    );
  // a frame whose rect ends a unit higher than the rest
  const short = {
    ...ITEM_ANIMS.Item_Falling,
    frames: ITEM_ANIMS.Item_Falling.frames.map((f, i) =>
      i === 2 ? [...f.slice(0, 10), GATES.short] : f,
    ),
  };
  const set = { ...itemSet(), anims: { ...ITEM_ANIMS, Item_Falling: short } };
  assert.deepEqual(
    Array.from({ length: 16 }, (_, i) => resolveRecord(waits(), set, i + 1)?.frame ?? null),
    GATES.frames,
  );
  // it stands there whichever frame it has come to, and says which of them it lets show
  const pose = poseAt(waits(), set, 9);
  assert.deepEqual([pose.name, pose.y], ["Item_Falling", 0]);
  assert.deepEqual(pose.anim.frames.map(pose.seen), [true, true, false, true]);
  // a record drawn five below its item, as Oddysee's render draws one
  const lower = (y) => ({ ...waits({ y }, 1, "AO"), y: y + DOWN.AO });
  assert.equal(resolveRecord(lower(0), itemSet(), 1).y, DOWN.AO);
  assert.equal(resolveRecord(lower(-1), itemSet(), 1), null);
  // one waiting 40 above its screen shows from the move that brings its rect
  // in to the last that leaves the rect's top on it
  const above = fallingItem({ y: -40, interval: 0, lines: [[0, 400, 400, 400, 0]] });
  const shown = [];
  for (let t = 1; t <= 24; t++) if (resolveRecord(above, itemSet(), t)) shown.push(t);
  assert.deepEqual(shown, [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]);
  assert.deepEqual(
    [resolveRecord(above, itemSet(), 9).y, resolveRecord(above, itemSet(), 21).y],
    [fallen(7) - 40, fallen(19) - 40],
    "its seventh move to its nineteenth",
  );
});

const ROCKS = { anim: "Explosion_Rock", type: "rocks", count: 25 };
const STICKS = { anim: "Explosion_Stick", type: "sticks", count: 25 };
const MEAT = { anim: "Meat_Gib", type: "meat", count: 25 };

test("debris: an Exoddus smash throws every piece asked for, each at speeds the dice roll, drawn opaque on the item's screen", () => {
  const r = fallingItem({ debris: [ROCKS] });
  const set = itemSet(192); // every roll 64 over the middle, 8 a tick
  assert.deepEqual(resolveEffects(r, set, 25), []);
  const fx = resolveEffects(r, set, 26);
  assert.equal(fx.length, 25);
  // a piece moves in the tick that throws it: 8 along, 8 up and 8 toward the eye
  for (const e of fx)
    assert.deepEqual([e.x, e.y, e.scale], [108, 192, fpDiv(100 * FP, 292 * FP) / FP]);
  assert.deepEqual(
    fx.map((e) => e.copy),
    [false, ...new Array(24).fill(true)],
    "the first drawn by the burst's animation, the rest as its copies",
  );
  const [e] = fx;
  assert.deepEqual(
    [e.name, e.frame, e.layer, e.blend, e.semi, e.rgb, e.cam],
    ["Explosion_Rock", 0, 39, 0, false, [128, 128, 128], { x: 112, y: 12 }],
  );
  // falling a quarter faster each tick: 8 up, then 7.75
  assert.equal(resolveEffects(r, set, 27)[0].y, 184.25);
  assert.equal(resolveEffects(r, set, 28)[0].frame, 1);
  // a half-scale burst flings at half the speed, draws at half its depth's scale, on layer 20
  const half = resolveEffects(fallingItem({ debris: [ROCKS] }, 0.5), set, 34);
  assert.deepEqual(
    [half[0].x, half[0].y, half[0].scale, half[0].layer],
    [104, 226, fpMul(fpDiv(100 * FP, 296 * FP), FP / 2) / FP, 20],
  );
});

test("debris: the dice set each piece's speeds in turn, the depth's sign from one roll and its size from the next", () => {
  const dice = Array.from({ length: 256 }, (_, i) => (i * 37 + 11) & 255);
  const r = fallingItem({ debris: [ROCKS] });
  const st = brainAt(r, itemSet(dice), 26).state;
  const [burst] = st.fx;
  let away = 0;
  burst.parts.forEach((q, i) => {
    const roll = (k) => fpMul((dice[(4 * i + k) & 255] - 128) * 8192, FP);
    const vz = roll(2) >= 0 ? -roll(3) : roll(3);
    assert.deepEqual([q.vx, q.vy - FP / 4, q.vz], [roll(0), 0 - roll(1), vz], `piece ${i}`);
    if (vz > 0) away++;
  });
  assert.equal(st.seed, 100, "four rolls a piece");
  assert.ok(away > 0, "a piece the second roll sends away from the eye");
});

test("debris: a piece turned back short of the eye rolls for its sound, and the burst is gone after its 91 ticks", () => {
  // eight toward the eye a tick turns back on the thirty-sixth move
  const r = fallingItem({ debris: [ROCKS], max: 1 });
  const set = itemSet(192);
  assert.equal(brainAt(r, set, 26 + 34).state.seed, 100);
  assert.equal(brainAt(r, set, 26 + 35).state.seed, 100 + 25 * 3, "three rolls a piece");
  const burstAt = (t) => brainAt(r, set, t).state.fx.some((p) => p.kind === "burst");
  assert.ok(burstAt(26 + 91), "it outlives the item that threw it");
  assert.ok(!burstAt(26 + 92));
});

// every asking of an item's through a tick, each as its tick, its effect, its volume or its two
// sides, its pitch, where it is kept its name and where it is made for an object at half scale
// that it is; and of those the ones of its fall's air, of its landing and of its debris
const said = (r, set, through) => {
  const out = [];
  for (let tick = 1; tick <= through; tick++)
    for (const shot of resolveSounds(r, set, tick)?.shots ?? [])
      if (shot.tick === tick) {
        const asked = [tick, shot.effect, shot.sides ?? shot.volume, shot.pitch];
        out.push([...asked, ...(shot.kept ? [shot.kept] : []), ...(shot.half ? ["half"] : [])]);
      }
  return out;
};
const LANDING = ["FallingItemLand", "FallingItemHit"];
const aired = (r, set, through) =>
  said(r, set, through).filter(([, effect]) => effect === "AirStream");
const landed = (r, set, through) =>
  said(r, set, through).filter(([, effect]) => LANDING.includes(effect));
const bounced = (r, set, through) =>
  said(r, set, through).filter(([, effect]) => effect !== "AirStream" && !LANDING.includes(effect));
// the ticks of an item's stops of a name through a tick
const stopped = (r, set, through, name = "fall") => {
  const out = [];
  for (let tick = 1; tick <= through; tick++)
    for (const made of resolveSounds(r, set, tick).stops)
      if (made.tick === tick) out.push(assert.equal(made.name, name) ?? tick);
  return out;
};

test("falling item: it asks for its fall's air on the update that finds its delay spent, at 50 and a pitch of -2600, Exoddus's in the background at 25, keeps the asking and stops it on the update after it lands, at each fall", () => {
  const set = itemSet();
  // the interval of ten runs from tick 1, fifteen moves meet the floor, and the tick after the
  // stop the interval runs again
  const air = (tick, volume = 50) => [tick, "AirStream", volume, -2600, "fall"];
  const front = fallingItem();
  assert.deepEqual(aired(front, set, 60), [air(11), air(38)]);
  assert.deepEqual(stopped(front, set, 60), [27, 54]);
  assert.deepEqual(resolveSounds(front, set, 11).shots, [
    { effect: "AirStream", tick: 11, volume: 50, pitch: -2600, kept: "fall" },
  ]);
  // an item in the background falls eight moves further, to its own floor
  const behind = fallingItem({}, 0.5);
  assert.deepEqual(aired(behind, set, 60), [air(11, 25), air(46, 25)]);
  assert.deepEqual(stopped(behind, set, 60), [35]);
  // Oddysee's branches on no scale
  for (const scale of [1, 0.5])
    assert.deepEqual(aired(fallingItem({}, scale, "AO"), set, 30), [air(11)], `${scale}`);
  // no interval is a tick's all the same, an item that retires stops its fall as it does, and one
  // whose switch is off asks for nothing
  assert.deepEqual(said(fallingItem({ interval: 0 }), set, 5), [air(2)]);
  const once = fallingItem({ max: 1 });
  assert.deepEqual([aired(once, set, 90), stopped(once, set, 90)], [[air(11)], [27]]);
  const waits = fallingItem({ switchId: 2 });
  assert.deepEqual([said(waits, set, 90), stopped(waits, set, 90)], [[], []]);
});

test("falling item: Exoddus's asks on the update after its landing for its landing at its row's own volume and then its thud at 110 and a pitch of -1536, one in the background for its landing as an object at half scale and its thud at 55, at each fall, and Oddysee's of a level other than the farms as Exoddus's in front does at either scale, its calls handed no object", () => {
  const set = itemSet();
  const land = (tick, ...half) => [tick, "FallingItemLand", 0, null, ...half];
  const thud = (tick, volume = 110) => [tick, "FallingItemHit", volume, -1536];
  assert.deepEqual(landed(fallingItem(), set, 60), [land(27), thud(27), land(54), thud(54)]);
  const behind = fallingItem({}, 0.5);
  assert.deepEqual(landed(behind, set, 60), [land(35, "half"), thud(35, 55)]);
  assert.deepEqual(resolveSounds(behind, set, 35).shots, [
    { effect: "FallingItemLand", tick: 35, volume: 0, pitch: null, half: true },
    { effect: "FallingItemHit", tick: 35, volume: 55, pitch: -1536 },
  ]);
  // one that retires lands as it does, and one a drill stops lands where it stands
  assert.deepEqual(landed(fallingItem({ max: 1 }), set, 90), [land(27), thud(27)]);
  const rock = (scale) => landed(fallingItem({}, scale, "AO"), set, 60);
  assert.deepEqual(rock(1), [land(27), thud(27), land(54), thud(54)]);
  assert.deepEqual(rock(0.5), [land(35), thud(35)]);
});

test("falling item: one of Oddysee's farms that lands out of the window of the camera that built it asks, on the update after its landing, for the chipper's sequence once at 65 a side by the player at two sides, then its smash at 90 and a pitch of -700, its thud at 33 and the saw's stroke at 80 and -400; one that lands in the window, to its last row, for its smash at 127 and -700 and its thud at 110; and one of another level, wherever it lands, for its landing at its row's own volume and its thud at 110 and -1536", () => {
  const set = itemSet();
  // what an item says through its first fall but its fall's air, its floor at 200 a hundred along
  const smash = (p) => {
    const r = fallingItem({ farms: true, ...p }, 1, "AO");
    const out = [];
    for (let tick = 1; tick <= 30; tick++)
      for (const shot of resolveSounds(r, set, tick).shots)
        if (shot.tick === tick && shot.effect !== "AirStream") out.push(shot);
    return out;
  };
  assert.deepEqual(smash({ win: [0, -5, 368, 199] }), [
    { effect: "seq/CHIPPER", tick: 27, repeat: 1, sides: [65, 65] },
    { effect: "KillEffect", tick: 27, volume: 90, pitch: -700 },
    { effect: "FallingItemHit", tick: 27, volume: 33, pitch: null },
    { effect: "MeatsawUp", tick: 27, volume: 80, pitch: -400 },
  ]);
  const seen = [
    { effect: "KillEffect", tick: 27, volume: 127, pitch: -700 },
    { effect: "FallingItemHit", tick: 27, volume: 110, pitch: null },
  ];
  assert.deepEqual(smash({ win: [0, -5, 368, 200] }), seen, "its window's last row");
  // a floor that slopes a quarter of a unit by where the item meets it
  const slope = { lines: [[0, 200, 400, 201, 0]] };
  assert.deepEqual(smash({ win: [0, -5, 368, 200], ...slope }), seen, "a fraction past that row");
  assert.equal(smash({ win: [0, -5, 368, 199], ...slope }).length, 4);
  assert.deepEqual(smash({ win: [0, 200, 368, 440] }), seen, "its first");
  assert.equal(smash({ win: [0, 201, 368, 441] }).length, 4, "over its window");
  assert.deepEqual(smash({ win: [100, -5, 468, 235] }), seen, "its first column");
  assert.equal(smash({ win: [101, -5, 469, 235] }).length, 4, "left of its window");
  assert.deepEqual(smash({ win: [-268, -5, 100, 235] }), seen, "its last column");
  assert.equal(smash({ win: [-269, -5, 99, 235] }).length, 4, "right of it");
  const landed = [
    { effect: "FallingItemLand", tick: 27, volume: 0, pitch: null },
    { effect: "FallingItemHit", tick: 27, volume: 110, pitch: -1536 },
  ];
  for (const win of [
    [0, -5, 368, 199],
    [0, -5, 368, 200],
  ])
    assert.deepEqual(smash({ win, farms: false }), landed, "of another level");
});

test("falling item: Oddysee's item that hums for its screen asks for its distant hum on every 87th frame it has stood and its near hum on every 25th, each at 45, whatever it does, until it has retired, and no other item hums", () => {
  const set = itemSet();
  const hums = (p, through, game = "AO") =>
    said(fallingItem(p, 1, game), set, through)
      .filter(([, effect]) => effect.startsWith("Meatsaw"))
      .map(([tick, effect, volume, pitch]) => `${tick}${effect[7]}${volume}${pitch ?? ""}`)
      .join(" ");
  const waiting = "25I45 50I45 75I45 87O45 100I45 125I45 150I45 174O45 175I45";
  assert.equal(hums({ hums: true, switchId: 2 }, 180), waiting);
  assert.equal(hums({ hums: true }, 180), waiting, "falling over and over");
  assert.equal(
    hums({ hums: true, switchId: 2 }, 2175).slice(-15),
    "2175O45 2175I45",
    "the distant one first",
  );
  // an item that falls once retires on tick 50 where its interval is 33, and hums on that tick
  assert.equal(hums({ hums: true, max: 1, interval: 33 }, 180), "25I45 50I45");
  assert.equal(hums({ hums: true, max: 1, interval: 32 }, 180), "25I45");
  assert.equal(hums({ hums: false }, 180), "");
  assert.equal(hums({}, 180), "");
});

test("debris: a stone asks for its bounce on the update that turns it back, by the camera from the side a byte picks after the volume's roll, at the frames its burst has left times 40 over 91, cut whole, and 25 with a roll of ten either way, on the dice of the item's sounds, a burst in the background's alike", () => {
  // four stones turned back on their twentieth, thirty-sixth, thirty-seventh and last moves; each
  // bounce takes four bytes from the first on: one thrown away, the volume's, the side's, the pitch's
  const dice = [7, 41, 60, 10, 16, 5, 20, 63, 25, 30, 200, 191, 34, 12, 70, 103];
  const set = itemSet([...dice, ...new Array(240).fill(128)]);
  const r = fallingItem({ debris: [{ ...ROCKS, count: 4 }], max: 1 });
  assert.deepEqual(bounced(r, set, 26 + 92), [
    [45, "ParticleBurst", 66, 0],
    [61, "ParticleBurst", [29, 9], -1],
    [62, "ParticleBurst", [10, 32], 1],
    [117, "ParticleBurst", 27, 0],
  ]);
  const behind = bounced(fallingItem({ debris: [{ ...ROCKS, count: 4 }], max: 1 }, 0.5), set, 200);
  assert.ok(behind.length > 0 && behind.every(([, effect]) => effect === "ParticleBurst"));
});

test("debris: a scrap of Oddysee's meat asks for its bounce at a volume of 50 and a pitch rolled from -900 to -300 only where it turns back on its item's screen, and a stick as a stone does", () => {
  // two scraps turned back on their thirty-sixth move, the first eleven units over the screen's
  // foot and the second far under it, and a stick on its forty-fifth
  const dice = [128, 160, 200, 192, 128, 128, 200, 192, 128, 128, 200, 255];
  const set = itemSet([...dice, ...new Array(244).fill(128)]);
  const debris = [
    { ...MEAT, count: 2 },
    { ...STICKS, count: 1 },
  ];
  const r = fallingItem({ debris, max: 1 }, 1, "AO");
  const drawn = resolveEffects(r, set, 61).filter((e) => e.name === "Meat_Gib");
  assert.deepEqual(
    drawn.map((e) => [e.x, e.y]),
    [[100, 213.5]],
  );
  assert.deepEqual(bounced(r, set, 26 + 92), [
    [61, "KillEffect", 50, -1054],
    [70, "ParticleBurst", [8, 25], 1],
  ]);
});

test("debris: Oddysee flings its meat and sticks upward, every piece asked for, the sticks at 0.4 of the speed", () => {
  const r = fallingItem({ debris: [MEAT, STICKS] }, 1, "AO");
  const fx = resolveEffects(r, itemSet(192), 26);
  assert.equal(fx.length, 50);
  assert.deepEqual([fx[0].name, fx[0].x, fx[0].y], ["Meat_Gib", 108, 192]);
  const slow = fpMul(64 * 8192, 26214) / FP;
  assert.deepEqual([fx[25].name, fx[25].x, fx[25].y], ["Explosion_Stick", 100 + slow, 200 - slow]);
  assert.deepEqual(
    [fx[0].copy, fx[1].copy, fx[25].copy, fx[26].copy],
    [false, true, false, true],
    "each burst draws its first piece by its own animation",
  );
});

test("debris: Oddysee carries a piece over the void between screens", () => {
  // a piece flung right from 600 is on its screen, margin and all, until it passes 640
  const r = fallingItem(
    { x: 600, debris: [ROCKS], win: [256, 0, 624, 240], lines: [[0, 200, 800, 200, 0]] },
    1,
    "AO",
  );
  const set = itemSet(192);
  const xs = [26, 27, 28, 29, 30, 31].map((t) => brainAt(r, set, t).state.fx[0].parts[0].x / FP);
  assert.deepEqual(xs, [608, 616, 624, 632, 640, 1264]);
});

test("debris render: a piece off its screen is not drawn, and one near the eye is drawn however large", () => {
  const burst = (ae, z, scale = FP) => ({
    ae,
    scale,
    win: [0, 0, 368, 240],
    parts: [
      { x: 10 * FP, y: 10 * FP, z },
      { x: 400 * FP, y: 10 * FP, z: 0 },
      { x: 20 * FP, y: 20 * FP, z: 0 },
    ],
  });
  const near = -290 * FP;
  for (const ae of [true, false])
    assert.deepEqual(
      burstParts(burst(ae, near)).map((q) => [q.x, q.scale, q.copy]),
      [
        [10, 10, false],
        [20, fpDiv(100 * FP, 300 * FP) / FP, true],
      ],
      ae ? "Exoddus" : "Oddysee",
    );
  assert.equal(burstParts(burst(true, 0, FP / 2))[0].scale, fpMul(21845, FP / 2) / FP);
});

test("the Bonewerkz blast: AirExplosion three quarters the item's scale, fifteen up, additive on layer 27, on the item's screen", () => {
  const set = itemSet(192);
  const at = (scale) =>
    resolveEffects(fallingItem({ blast: true }, scale), set, scale === 1 ? 26 : 34).find(
      (e) => e.name === "AirExplosion",
    );
  const full = at(1);
  assert.deepEqual(
    [full.x, full.y, full.scale, full.layer, full.blend, full.cam],
    [100, 185, 0.75, 27, 1, { x: 112, y: 12 }],
  );
  const half = at(0.5);
  assert.deepEqual([half.y, half.scale], [230 - 7.5, 0.375]);
});

test("falling item: an Exoddus item stops where its rect first meets a drill's or a mine car's and smashes there", () => {
  const set = itemSet(192);
  // a stopper's rect spans 140..150 under the item, edges meeting counting
  const stopper = (x) => ({
    anim: "Stopper",
    x,
    y: 150,
    scale: 1,
    flip: false,
    frame: 0,
    cycle: null,
  });
  const r = fallingItem({
    debris: [ROCKS],
    stoppers: [{ rec: stopper(100), first: false }],
  });
  // the item's foot is 5 above its anchor: after 12 moves it stands at 140.4,
  // its rect reaching 135.4, short of the stopper's top; the 13th move takes it
  // to 162, whose rect meets it in the next tick's check before it moves
  assert.equal(resolveRecord(r, set, 23).y, fallen(12));
  assert.equal(resolveRecord(r, set, 24).y, fallen(13));
  assert.equal(resolveRecord(r, set, 25).y, fallen(13), "stopped where it stands, not moved");
  assert.equal(resolveEffects(r, set, 25)[0].y, fallen(13) - 8, "the debris thrown from there");
  assert.equal(resolveRecord(r, set, 26).y, 0, "and it starts over");
  // one beside its column is passed by
  const past = fallingItem({ stoppers: [{ rec: stopper(131), first: false }] });
  assert.equal(resolveRecord(past, set, 26).y, 200);
});
