import { test } from "node:test";
import assert from "node:assert/strict";
import { BRAINS } from "../../public/js/engine/brains.js";
import { emitRing, tongueTo } from "../../public/js/engine/effects.js";
import { resolveEffects } from "../../public/js/engine/givenoff.js";
import { resolveRecord, resolveSounds } from "../../public/js/engine/motion.js";
import { ROAMER_ANIMS, anim, creature, worker } from "./creatures.js";

const FX_ANIMS = {
  ...ROAMER_ANIMS,
  Mudokon_CrouchChant: anim(8, 4, true),
  ChantOrb_Particle: anim(8, 2, true),
  Zap_Sparks: anim(2, 1, true),
  Slog_Sleeping: anim(4, 4, true),
  Slig_Sleeping: anim(4, 4, true),
  Fleech_Sleeping: anim(8, 4, true),
  Fleech_SleepingWithTongue: anim(9, 4, true),
};
const fxSet = (v) => ({ anims: FX_ANIMS, dice: new Array(256).fill(v) });
const fxCreature = (animName, name, p = null, game = "AO") => ({
  ...creature(animName, name, p),
  cycle: { kind: "brain", brain: name, game, seed: 0, emo: false, p },
});

test("effects: a sit-chanting Mudokon lets off a chant orb as it is built and on every eighth tick, each by the next two bytes of its dice, that plays once", () => {
  const r = fxCreature("Mudokon_CrouchChant", "chant");
  const set = { anims: FX_ANIMS, dice: Array.from({ length: 256 }, (_, n) => (37 * n) & 255) };
  const at = (tick) => resolveEffects(r, set, tick).map(({ x, y, frame }) => [x, y, frame]);
  const [orb] = resolveEffects(r, set, 1);
  assert.deepEqual([orb.name, orb.layer, orb.blend], ["ChantOrb_Particle", 36, 1]);
  // bytes 0 and 37: ten units left and twelve up of the mud; 74 and 111: two left and eighteen up
  assert.deepEqual(at(1), [[-10, -12, 0]]);
  assert.deepEqual(at(2), [[-10, -12, 1]]);
  assert.deepEqual(at(7), [[-10, -12, 3]]);
  const second = [-2, -18];
  assert.deepEqual(at(8), [
    [-10, -12, 4],
    [...second, 0],
  ]);
  assert.deepEqual(at(10)[1], [...second, 1]);
  // the eight frames at two ticks each show through the fourteenth tick after an orb's own
  assert.deepEqual(at(14), [
    [-10, -12, 7],
    [...second, 3],
  ]);
  assert.deepEqual(at(15), [[...second, 3]]);
  assert.deepEqual(at(16), [
    [...second, 4],
    [7, -24, 0],
  ]);
  assert.equal(at(22).length, 2);
  assert.equal(at(23).length, 1);
  assert.equal(
    resolveRecord(r, set, 100).name,
    "Mudokon_CrouchChant",
    "the mud itself keeps chanting",
  );
});

test("effects: a sit-chanting Mudokon asks for its chant on every update, the one its constructor ends on among them, by the player at two sides once the sequence has ended, at 50 a side and at 30 at half scale", () => {
  const set = fxSet(0);
  const asked = (r, tick) => resolveSounds(r, set, tick).shots;
  const chant = (tick, side) => ({
    effect: "seq/MUDOHM",
    tick,
    repeat: 1,
    sides: [side, side],
    ended: true,
  });
  const front = fxCreature("Mudokon_CrouchChant", "chant");
  assert.deepEqual(asked(front, 1), [chant(0, 50), chant(1, 50)]);
  assert.deepEqual(asked(front, 9), [chant(7, 50), chant(8, 50), chant(9, 50)]);
  const behind = { ...fxCreature("Mudokon_CrouchChant", "chant"), scale: 0.5 };
  assert.deepEqual(asked(behind, 2), [chant(0, 30), chant(1, 30), chant(2, 30)]);
  assert.deepEqual(resolveSounds(front, set, 9).stops, []);
});

test("effects: a chiselling Mudokon strikes sparks on the odd ticks of its stroke's last frame, which fly outward from that tick for three", () => {
  const r = {
    ...worker("chisel"),
    cycle: { kind: "brain", brain: "chisel", game: "AE", seed: 0, emo: false, p: null },
  };
  const set = fxSet(7);
  // the chisel loops six frames at two ticks: its last frame is seen at ticks 12 and 13, the odd one strikes
  assert.deepEqual(resolveEffects(r, set, 12), []);
  const struck = resolveEffects(r, set, 13);
  assert.deepEqual(
    struck.map((e) => [e.name ?? e.kind, e.x, e.y]),
    [
      ["lines", 18, -3],
      ["Zap_Sparks", 18, -3],
    ],
  );
  // how far from the strike each line begins and ends
  const reaches = (tick) =>
    resolveEffects(r, set, tick)
      .filter((e) => e.kind === "lines")
      .flatMap(({ segs }) =>
        segs.map(([x0, y0, x1, y1]) =>
          [Math.hypot(x0, y0), Math.hypot(x1, y1)].map((v) => Math.round(v * 1e6) / 1e6),
        ),
      );
  // sevens roll a length of three and five from there to the next start, and a line grows by two
  assert.deepEqual(reaches(13), new Array(9).fill([0, 3]));
  assert.deepEqual(reaches(14), new Array(9).fill([8, 13]));
  assert.deepEqual(reaches(15), new Array(3).fill([10, 17]));
  assert.deepEqual(reaches(16), []);
});

test("effects: a sleeping slog breathes out a Z on the minute's ticks, which rises twenty units and bursts", () => {
  const r = fxCreature("Slog_Sleeping", "slogSleep", null, "AE");
  const set = fxSet(0);
  assert.deepEqual(resolveEffects(r, set, 19), []);
  const [z] = resolveEffects(r, set, 20);
  assert.equal(z.kind, "z");
  assert.ok(Math.abs(z.y - -13 - -0.35) < 1e-9, "placed thirteen up and already risen one step");
  assert.ok(Math.abs(z.x - 18) < 1e-9, "eighteen along; the table's first step read is a nought");
  assert.deepEqual(z.rgb, [14, 14, 4], "brightening toward dim yellow");
  assert.ok(Math.abs(z.scale - (0.4 + 0.015 * 0.35)) < 1e-9);
  const high = resolveEffects(r, set, 20 + 57)[0];
  assert.ok(high.y < -13 - 19.9 && !high.burst, `near the top: ${high.y}`);
  assert.ok(resolveEffects(r, set, 20 + 58)[0].burst, "bursting past twenty units");
  assert.equal(resolveEffects(r, set, 60).length, 2, "the Zs of ticks 20 and 40 both up");
  assert.ok(
    resolveEffects(r, set, 80).every((z) => z.y > -13 - 20),
    "the first has burst by the time the third is out",
  );
  // Oddysee places its Zs unscaled; a half-scale Exoddus slog scales them
  const ao = { ...fxCreature("Slog_Sleeping", "slogSleep"), scale: 0.5 };
  assert.ok(Math.abs(resolveEffects(ao, set, 20)[0].x - 18) < 1e-9);
  const half = { ...fxCreature("Slog_Sleeping", "slogSleep", null, "AE"), scale: 0.5 };
  assert.ok(Math.abs(resolveEffects(half, set, 20)[0].x - 9) < 1e-9);
});

test("effects: a sleeper's Z leaves from its sleeper's own point, the record's less the offsets its brain is handed, whole at either scale and in either game, on the side its facing gives, a hanging Fleech's from where its swing left it the tick before", () => {
  const set = fxSet(0);
  // nineteen updates from a start of none its angle is 36, and the swing's table gives 51237
  const swing = -51237 / 16384;
  for (const [game, scale] of [
    ["AE", 1],
    ["AE", 0.5],
    ["AO", 1],
    ["AO", 0.5],
  ])
    for (const [name, anim, tick, side, up, swung] of [
      ["sligSleep", "Slig_Sleeping", 20, -20, -10, 0],
      ["slogSleep", "Slog_Sleeping", 20, 18, -13, 0],
      ["crawlSleep", null, 24, -10, -10, 0],
      ["fleechSleep", "Fleech_Sleeping", 20, 10, -20, 0],
      ["fleechHang", "Fleech_SleepingWithTongue", 20, 10, -20, swing],
    ]) {
      if (game === "AO" && !/^sl[io]gSleep$/.test(name)) continue;
      const first = (flip, off) => {
        const r = { ...fxCreature(anim, name, off && { off }, game), x: 100, y: 200, scale, flip };
        return resolveEffects(r, set, tick).find((e) => e.kind === "z");
      };
      const u = game === "AO" ? 1 : scale;
      const where = `${game} ${name} at ${scale}`;
      const plain = first(false),
        turned = first(true);
      assert.ok(Math.abs(plain.x - (100 + swung + side * u)) < 1e-9, where);
      assert.ok(Math.abs(turned.x - (100 + swung - side * u)) < 1e-9, `${where} turned`);
      assert.ok(Math.abs(plain.y - (200 + up * u - 0.35)) < 1e-9, `${where} up`);
      for (const [flip, bare] of [
        [false, plain],
        [true, turned],
      ]) {
        const moved = first(flip, [3, 5]);
        assert.ok(Math.abs(moved.x - (bare.x - 3)) < 1e-9, `${where} across, turned ${flip}`);
        assert.ok(Math.abs(moved.y - (bare.y - 5)) < 1e-9, `${where} down, turned ${flip}`);
      }
    }
});

test("effects: a sleeping Slig snores in and out as it breathes out its Zs, at the sides its game's statement gives at its scale", () => {
  const set = fxSet(0);
  const snored = (r, tick) =>
    (resolveSounds(r, set, tick)?.shots ?? [])
      .filter((shot) => shot.tick === tick)
      .map(({ effect, sides, half }) => [effect, sides, half ?? false]);
  const ao = fxCreature("Slig_Sleeping", "sligSleep");
  assert.deepEqual(snored(ao, 19), []);
  assert.deepEqual(snored(ao, 20), [["sligmove/4", [60, 60], false]]);
  assert.deepEqual(snored(ao, 40), [["sligmove/5", [60, 60], false]]);
  assert.deepEqual(snored(ao, 80), [["sligmove/4", [60, 60], false]]);
  const behind = { ...fxCreature("Slig_Sleeping", "sligSleep", null, "AE"), scale: 0.5 };
  assert.deepEqual(snored(behind, 20), [["sligmove/4", [40, 40], true]]);
  assert.deepEqual(snored(behind, 40), [["sligmove/5", [40, 40], true]]);
  const back = { ...ao, scale: 0.5 };
  assert.deepEqual(snored(back, 20), [["sligmove/4", [20, 20], true]]);
  assert.deepEqual(snored(back, 40), [["sligmove/5", [20, 20], true]]);
  assert.equal(resolveEffects(back, set, 20).at(-1).kind, "z");
});

test("effects: a sleeping crawling Slig snores with its Z every 32 frames, out on the frame counter's multiples of 64 and in 32 frames past them, at the sides its scale's statement gives", () => {
  const set = fxSet(0);
  const snored = (r, tick) =>
    (resolveSounds(r, set, tick)?.shots ?? [])
      .filter((shot) => shot.tick === tick)
      .map(({ effect, sides, half }) => [effect, sides, half ?? false]);
  const r = fxCreature(null, "crawlSleep", null, "AE");
  assert.deepEqual(snored(r, 23), []);
  assert.deepEqual(snored(r, 24), [["sligmove/5", [60, 60], false]]);
  assert.deepEqual(snored(r, 40), []);
  assert.deepEqual(snored(r, 56), [["sligmove/4", [60, 60], false]]);
  assert.deepEqual(snored(r, 88), [["sligmove/5", [60, 60], false]]);
  const behind = { ...r, scale: 0.5 };
  assert.deepEqual(snored(behind, 24), [["sligmove/5", [40, 40], true]]);
  assert.deepEqual(snored(behind, 56), [["sligmove/4", [40, 40], true]]);
  const zs = (tick) => resolveEffects(behind, set, tick).filter((e) => e.kind === "z").length;
  assert.deepEqual([23, 24, 55, 56, 88].map(zs), [0, 1, 1, 2, 2]);
});

test("effects: a sleeping Slog snores and snores again as it breathes out its Zs, one in the background of Exoddus at the pitch its statement gives and one of Oddysee as one in front", () => {
  const set = fxSet(0);
  const snored = (r, tick) =>
    (resolveSounds(r, set, tick)?.shots ?? [])
      .filter((shot) => shot.tick === tick)
      .map(({ effect, sides, pitch, half }) => [effect, sides, pitch, half ?? false]);
  for (const game of ["AO", "AE"]) {
    const front = fxCreature("Slog_Sleeping", "slogSleep", null, game);
    assert.deepEqual(snored(front, 19), [], game);
    assert.deepEqual(snored(front, 20), [["slog/10", [70, 70], null, false]], game);
    assert.deepEqual(snored(front, 40), [["slog/11", [70, 70], null, false]], game);
    assert.deepEqual(snored(front, 80), [["slog/10", [70, 70], null, false]], game);
  }
  const behind = { ...fxCreature("Slog_Sleeping", "slogSleep", null, "AE"), scale: 0.5 };
  assert.deepEqual(snored(behind, 20), [["slog/10", [70, 70], 1524, true]]);
  assert.deepEqual(snored(behind, 40), [["slog/11", [70, 70], 1524, true]]);
  const small = { ...fxCreature("Slog_Sleeping", "slogSleep"), scale: 0.5 };
  assert.deepEqual(snored(small, 20), [["slog/10", [70, 70], null, false]]);
  assert.deepEqual(snored(small, 40), [["slog/11", [70, 70], null, false]]);
});

test("effects: a sleeping Fleech snores in on its first frame and out with its Z on its fifth, on a multiple of four of the frame counter, at the sides its scale's statement gives, on the ground or hanging", () => {
  const set = fxSet(0);
  const snored = (r, tick) =>
    (resolveSounds(r, set, tick)?.shots ?? [])
      .filter((shot) => shot.tick === tick)
      .map(({ effect, sides, half }) => [effect, sides, half ?? false]);
  const zs = (r, tick) => resolveEffects(r, set, tick).filter((e) => e.kind === "z");
  const near = (z, x, y) => Math.abs(z.x - x) < 1e-9 && Math.abs(z.y - y) < 1e-9;
  const ground = fxCreature("Fleech_Sleeping", "fleechSleep", null, "AE");
  assert.deepEqual(snored(ground, 3), []);
  assert.deepEqual(snored(ground, 4), [["fleech/3", [35, 35], false]]);
  assert.deepEqual(snored(ground, 8), []);
  assert.deepEqual(snored(ground, 20), [["fleech/4", [35, 35], false]]);
  assert.deepEqual(snored(ground, 36), [["fleech/3", [35, 35], false]]);
  // its Z goes with the breath out alone, ten along and twenty up, and has risen a step
  assert.deepEqual(zs(ground, 19), []);
  assert.equal(zs(ground, 20).length, 1);
  assert.ok(near(zs(ground, 20)[0], 10, -20.35));
  assert.deepEqual([zs(ground, 51).length, zs(ground, 52).length], [1, 2]);
  const behind = { ...ground, scale: 0.5, flip: true };
  assert.deepEqual(snored(behind, 4), [["fleech/3", [23, 23], true]]);
  assert.deepEqual(snored(behind, 20), [["fleech/4", [23, 23], true]]);
  assert.ok(near(zs(behind, 20)[0], -5, -10.35));
  const hanging = fxCreature("Fleech_SleepingWithTongue", "fleechHang", null, "AE");
  assert.deepEqual(snored(hanging, 4), [["fleech/3", [35, 35], false]]);
  assert.deepEqual(snored(hanging, 40), [["fleech/3", [35, 35], false]]);
  assert.deepEqual(
    [19, 20, 55, 56].map((tick) => zs(hanging, tick).length),
    [0, 1, 1, 2],
  );
  const hungBehind = { ...hanging, scale: 0.5 };
  assert.deepEqual(snored(hungBehind, 4), [["fleech/3", [23, 23], true]]);
  assert.deepEqual(snored(hungBehind, 20), [["fleech/4", [23, 23], true]]);
  assert.equal(zs(hungBehind, 20).length, 1);
  // none on the update that finds the sleep newly set, whatever the frame counter
  const asked = (tick) => {
    const st = {
      tick,
      set: 1,
      m: { frame: 0 },
      sounds: [],
      dice: [],
      voice: 0,
      game: "AE",
      r: ground,
    };
    BRAINS.fleechSleep(st, 1000, () => 0);
    return st.sounds.length;
  };
  assert.deepEqual([asked(1), asked(2)], [0, 1]);
});

test("effects: a Z pops as it turns to its burst, once, at no volume, under each brain that lets one go and whatever its sleeper's scale", () => {
  const set = fxSet(0);
  // the ticks a record's Zs pop on through a hundred, each asked at no volume, no pitch and no half
  const pops = (r) => {
    const ticks = [];
    for (let tick = 1; tick <= 100; tick++)
      for (const shot of resolveSounds(r, set, tick)?.shots ?? []) {
        if (shot.effect !== "ZPop" || shot.tick !== tick) continue;
        assert.deepEqual([shot.volume, shot.pitch, shot.half ?? false], [0, null, false]);
        ticks.push(tick);
      }
    return ticks;
  };
  // a Z of these dice rises twenty units in 58 steps
  for (const game of ["AO", "AE"]) {
    assert.deepEqual(pops(fxCreature("Slig_Sleeping", "sligSleep", null, game)), [78, 98], game);
    assert.deepEqual(pops(fxCreature("Slog_Sleeping", "slogSleep", null, game)), [78, 98], game);
  }
  const behind = { ...fxCreature("Slog_Sleeping", "slogSleep", null, "AE"), scale: 0.5 };
  assert.deepEqual(pops(behind), [78, 98]);
  assert.deepEqual(pops(fxCreature(null, "crawlSleep", null, "AE")), [82]);
  assert.deepEqual(pops(fxCreature("Fleech_Sleeping", "fleechSleep", null, "AE")), [78]);
  assert.deepEqual(pops(fxCreature("Fleech_SleepingWithTongue", "fleechHang", null, "AE")), [78]);
  const spawner = { switchId: 112, interval: 60, layer: 39, scale: 1 };
  for (const game of ["AO", "AE"])
    assert.deepEqual(pops(fxCreature(null, "zzz", spawner, game)), [59], game);
});

test("effects: a Zzz spawner breathes out on its interval while its switch is off, each Z from its record's point on the layer and at the scale it is handed", () => {
  const r = fxCreature(null, "zzz", { switchId: 112, interval: 60, layer: 39, scale: 1 }, "AE");
  const set = fxSet(0);
  assert.equal(resolveEffects(r, set, 1).length, 1, "the first on the first tick");
  assert.equal(resolveEffects(r, set, 1)[0].layer, 39);
  assert.equal(
    resolveEffects(r, set, 61).length,
    0,
    "the first has burst before the second is due",
  );
  assert.equal(resolveEffects(r, set, 62).length, 1);
  const quiet = fxCreature(null, "zzz", { switchId: 1, interval: 60, layer: 39, scale: 1 }, "AE");
  assert.deepEqual(resolveEffects(quiet, set, 100), [], "the always-on switch silences it");
  for (const [game, layer] of [
    ["AO", 20],
    ["AE", 39],
  ]) {
    const behind = { switchId: 112, interval: 60, layer, scale: 0.5 };
    const record = { ...fxCreature(null, "zzz", behind, game), x: 338, y: 1190 };
    const [z] = resolveEffects(record, set, 1);
    assert.deepEqual([z.x, z.layer], [338, layer], game);
    assert.ok(Math.abs(z.y - (1190 - 0.35)) < 1e-9, game);
    assert.ok(Math.abs(z.scale - (0.2 + 0.015 * 0.35)) < 1e-9, game);
  }
});

BRAINS.chime = (st) => {
  const { at, win } = st.p;
  if (st.tick === 3) emitRing(st, ...at, [0, 255, 0], { cam: { x: 0, y: 260 }, win });
};

test("effects: a ring spreads from its point a band at a time, its colour three quarters of the last's, over as many corners as its width asks, where the disc's render lays them", () => {
  const ring = (scale, tick, at = [114, scale === 1 ? 424 : 444]) => {
    const r = { ...fxCreature(null, "chime", { at, win: [0, 260, 368, 500] }), scale };
    return resolveEffects(r, fxSet(0), tick).find((e) => e.kind === "ring") ?? null;
  };
  // [scale, tick, its green, its corners, its outer edge's first and third, its inner's]
  for (const [scale, tick, green, corners, outer, inner] of [
    [
      1,
      3,
      190,
      16,
      [
        [122, 424],
        [120, 419],
      ],
      [
        [117, 424],
        [116, 422],
      ],
    ],
    [
      1,
      9,
      31,
      16,
      [
        [149, 424],
        [138, 402],
      ],
      [
        [143, 424],
        [134, 405],
      ],
    ],
    [
      1,
      13,
      9,
      16,
      [
        [166, 424],
        [150, 390],
      ],
      [
        [161, 424],
        [147, 394],
      ],
    ],
    [
      1,
      14,
      6,
      32,
      [
        [171, 424],
        [166, 404],
      ],
      [
        [165, 424],
        [161, 406],
      ],
    ],
    [
      0.5,
      3,
      190,
      16,
      [
        [118, 444],
        [117, 442],
      ],
      [
        [115, 444],
        [115, 443],
      ],
    ],
    [
      0.5,
      9,
      31,
      16,
      [
        [131, 444],
        [126, 433],
      ],
      [
        [128, 444],
        [124, 435],
      ],
    ],
    [
      0.5,
      15,
      4,
      16,
      [
        [144, 444],
        [135, 424],
      ],
      [
        [142, 444],
        [133, 426],
      ],
    ],
  ]) {
    const e = ring(scale, tick);
    const where = `scale ${scale} at ${tick}`;
    const counts = e.edges.map((edge) => edge.length);
    assert.deepEqual([e.rgb, e.layer, counts], [[0, green, 0], 39, [corners, corners]], where);
    const some = e.edges.map((edge) => [edge[0], edge[2]]);
    assert.deepEqual(some, [outer, inner], where);
  }
  // gone once its inner edge is past fifty units or its colour spent, and while its point is off its screen
  const there = (scale, ...ticks) => ticks.map((tick) => !!ring(scale, tick));
  assert.deepEqual(there(1, 2, 3, 14, 15), [false, true, true, false]);
  assert.deepEqual(there(0.5, 17, 18), [true, false]);
  const at = (...points) => points.map((point) => !!ring(1, 5, point));
  assert.deepEqual(at([0, 260], [368, 500], [-1, 300], [200, 501]), [true, true, false, false]);
});

BRAINS.flush = (st) => {
  const tint = { rgb: [25 * st.tick, 0, 0], blend: 3, layer: 39, cam: { x: 400, y: 200 } };
  st.tint = st.tick % 3 ? tint : null;
};

test("effects: a tint a brain holds is given off over the screen it names, on the layer it names, for as long as the brain holds it", () => {
  const r = fxCreature(null, "flush");
  const given = { kind: "tint", x: 400, y: 200, blend: 3, layer: 39, cam: { x: 400, y: 200 } };
  const at = (tick) => resolveEffects(r, fxSet(0), tick);
  assert.deepEqual(at(1), [{ ...given, rgb: [25, 0, 0] }]);
  assert.deepEqual(at(2), [{ ...given, rgb: [50, 0, 0] }]);
  assert.deepEqual(at(3), []);
});

BRAINS.ribbon = (st) => {
  const pts = [[0, 0], st.p?.to ?? [4, -st.tick]];
  st.strip = st.tick < 3 ? null : { kind: "strip", x: 2, y: 5, pts, rgb: [150, 100, 100] };
};

test("effects: a strip a brain holds is given off with its record's layer and the way its half-clear quads lean for as long as the brain holds it", () => {
  const r = fxCreature("Slog_Sleeping", "ribbon");
  const set = fxSet(0);
  assert.deepEqual(resolveEffects(r, set, 2), []);
  const held = { kind: "strip", x: 2, y: 5, rgb: [150, 100, 100], layer: 27, lean: 1 };
  assert.deepEqual(resolveEffects(r, set, 3), [
    {
      ...held,
      pts: [
        [0, 0],
        [4, -3],
      ],
    },
  ]);
  assert.deepEqual(resolveEffects(r, set, 9)[0].pts[1], [4, -9]);
  // it leans back only where its last point lies left of its first by the engine's angle, which
  // one under a 32nd as far left as it is high, and one straight up or down, does not
  for (const [to, lean] of [
    [[-4, -3], -1],
    [[-1, -33], 1],
    [[-1, -32], -1],
    [[0, -9], 1],
    [[0, 9], 1],
    [[-1, 9], -1],
    [[1, 9], 1],
    [[-1, 0], -1],
    [[1, 0], 1],
  ])
    assert.equal(
      resolveEffects(fxCreature("Slog_Sleeping", "ribbon", { to }), set, 3)[0].lean,
      lean,
    );
});

BRAINS.wedge = (st) => {
  st.faces = st.tick % 3 ? { x: 2, y: 5, faces: st.p.faces } : null;
};

test("effects: the polygons a brain holds are given off as it holds them, on its record's layer, for as long as it does", () => {
  const faces = [[0, 1, 2, 3].map((k) => ({ x: k, y: 4 - k, rgb: [k, 0, 0] }))];
  const r = fxCreature(null, "wedge", { faces });
  const at = (tick) => resolveEffects(r, fxSet(0), tick);
  assert.deepEqual(at(2), [{ kind: "faces", x: 2, y: 5, faces, layer: 27 }]);
  assert.equal(at(2)[0].faces, faces);
  assert.deepEqual(at(3), []);
});

test("effects: a hanging fleech swings two steps a tick from the angle its roll gave it, the byte at its own place in the dice or at the place it is handed", () => {
  const r = fxCreature("Fleech_SleepingWithTongue", "fleechHang", null, "AE");
  const set = fxSet(64);
  const counted = { anims: FX_ANIMS, dice: Array.from({ length: 256 }, (_, at) => at) };
  const handed = fxCreature("Fleech_SleepingWithTongue", "fleechHang", { roll: 64 }, "AE");
  assert.equal(resolveRecord(handed, counted, 1).x, resolveRecord(r, set, 1).x);
  const own = fxCreature("Fleech_SleepingWithTongue", "fleechHang", null, "AE");
  assert.ok(Math.abs(resolveRecord(own, counted, 1).x) < 1e-9, "an angle of none: the middle");
  // angle 64 is a quarter turn, where the swing stands furthest left: minus the sine's table's most
  assert.equal(resolveRecord(r, set, 1).x, -65535 / 16384);
  assert.equal(resolveRecord(r, set, 2).x, -65453 / 16384);
  assert.ok(Math.abs(resolveRecord(r, set, 33).x) < 1e-9, "a quarter turn on: the middle");
  assert.equal(resolveRecord(r, set, 65).x, 65535 / 16384);
  assert.ok(Math.abs(resolveRecord(r, set, 97).x) < 1e-9);
});

test("effects: a hanging fleech's tongue runs in four stretches from its mouth to the point it is handed, the mouth where the frame its animation last showed anew puts it from where its sprite then swung to, whole, at its scale and by the way it faces", () => {
  const set = fxSet(64);
  const hung = (p = {}, more = {}) => ({
    ...fxCreature(
      "Fleech_SleepingWithTongue",
      "fleechHang",
      { off: [0, 0], hoist: [100, 140], ...p },
      "AE",
    ),
    x: 100,
    y: 200,
    ...more,
  });
  const tongue = (r, tick) => resolveEffects(r, set, tick).find((e) => e.kind === "strip");
  const r = hung();
  // from its first frame's point one unit across and 23 up of where its swing's far left stands it
  assert.deepEqual(tongue(r, 1), {
    kind: "strip",
    x: 100 - 65535 / 16384,
    y: 200,
    pts: [
      [97, 177],
      [97, 167],
      [98, 158],
      [99, 149],
      [100, 140],
    ],
    rgb: [150, 100, 100],
    layer: 27,
    lean: 1,
  });
  // a frame stands four updates: the mouth is put again on every fourth, by each of the nine
  // frames' points and then round again
  const ticks = [1, 4, 5, 8, 9, 12, 13, 17, 21, 25, 29, 33, 37, 49];
  assert.deepEqual(
    ticks.map((tick) => tongue(r, tick).pts[0]),
    [
      [97, 177],
      [97, 177],
      [97, 177],
      [97, 177],
      [97, 177],
      [97, 177],
      [96, 176],
      [96, 177],
      [97, 177],
      [98, 177],
      [100, 178],
      [101, 177],
      [101, 177],
      [102, 176],
    ],
  );
  assert.equal(tongue(r, 8).x, 100 - 64235 / 16384);
  // one held to a point well aside of it
  assert.deepEqual(tongue(hung({ hoist: [120, 140] }), 1).pts, [
    [97, 177],
    [102, 167],
    [108, 158],
    [114, 149],
    [120, 140],
  ]);
  assert.deepEqual(tongue(hung({}, { flip: true }), 1).pts[0], [95, 177]);
  assert.deepEqual(tongue(hung({}, { scale: 0.5 }), 1).pts[0], [96, 188]);
  assert.deepEqual(tongue(hung({ off: [3, 0] }), 5).pts[0], [97, 177]);
  assert.equal(
    tongue(fxCreature("Fleech_SleepingWithTongue", "fleechHang", null, "AE"), 5),
    undefined,
  );
});

test("effects: a tongue's joints are laid as its render lays them, each cut to a whole unit of its Fleech's screen by a divide by 65535, toward the screen's corner where the tongue runs off its left", () => {
  // each a mouth, the point held, the bend and where its Fleech is drawn, on the screen at 375,260
  for (const [from, to, bend, at, pts] of [
    [[400, 371], [404, 380], 0, [399, 384], "400,371 401,373 402,375 403,377 404,380"],
    [[410, 303], [402, 303], 6, [411, 308], "410,303 408,307 406,309 404,307 402,303"],
    [[397, 367], [369, 335], 3, [399, 372], "397,367 388,360 380,352 375,344 369,335"],
    [[432, 407], [420, 376], 3, [435, 416], "432,407 426,399 423,392 420,384 420,376"],
    [[382, 285], [376, 289], 6, [384, 285], "382,285 382,289 381,292 379,291 376,289"],
    [[375, 275], [379, 271], 0, [376, 275], "375,275 376,274 377,273 378,272 379,271"],
    [[400, 300], [400, 297], -6, [400, 300], "400,300 404,299 406,298 404,297 400,297"],
    [[400, 300], [403, 300], -3, [400, 300], "400,300 400,302 401,303 402,302 403,300"],
  ]) {
    const st = { ax: at[0], ay: at[1], dx: 0, dy: 0 };
    tongueTo(st, from, to, bend);
    assert.equal(st.strip.pts.join(" "), pts, `${from} to ${to} bent ${bend}`);
  }
});
