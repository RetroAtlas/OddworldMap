import { onBackgroundPlane } from "../model/fields.js";
import { raycastDown, snapX } from "../engine/collide.js";
import { filedAt, filedCell } from "../model/model.js";
import {
  FLOOR,
  FLOOR_WALLS,
  FLOOR_WALLS_CEIL,
  planeTypes,
  snapAt,
  trunc,
  mid,
  cellOf,
  AE_VAULTS,
  AO_STOCKYARDS,
  NE_TINT,
  brain,
  builtBy,
  builtClosed,
  builtShut,
  draw,
  firstFiled,
  lastBeside,
  leadsOff,
  liftBuilt,
  bound,
  rules,
  rule,
  both,
  switchRead,
  worldLines,
} from "./spritekit.js";

// ---- doors and furniture ------------------------------------------------

const AE_DOOR_THEME = {
  MI: "Mines",
  ST: "Mines",
  NE: "Temple",
  PV: "Temple",
  SV: "Temple",
  FD: "Feeco",
  BA: "Barracks",
  BW: "Bonewerkz",
  BR: "Brewery",
  BM: "Brewery",
};
// the Barracks paths whose overlay id picks the metal door
const BARRACKS_METAL_PATHS = [3, 5, 10];

// a tasks door whose eight hubs all read on sets its own switch as it is built
const HUBS = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => `hub_${k}_id`);
const hubsSet = (f) => f.door_type === 3 && f.switch_id >= 2 && HUBS.every((k) => switchRead(f[k]));

rule("AE", "Door", (c) => {
  const { t, f } = c;
  const lv = c.lvl.short;
  let theme = AE_DOOR_THEME[lv];
  // an open door draws nothing: one that starts open, or starts shut on a switch that reads on,
  // the always-on id counting as none
  if (!theme || !f.start_state !== hubsSet(f)) return [];
  const metal = lv === "BA" && BARRACKS_METAL_PATHS.includes(c.path.id);
  if (metal) theme = "BarracksMetal";
  const s = c.half ? 0.5 : 1;
  const xm = mid(t);
  const hit = raycastDown(c.lines, xm, t.y1, t.y2, planeTypes(c.half, FLOOR_WALLS_CEIL));
  let x, y;
  if (hit !== null) {
    y = hit - 12 * s;
    x = snapAt(c, xm);
  } else {
    x = t.x1 + 12;
    y = t.y1 + 24;
  }
  x += f.x_offset || 0;
  y += f.y_offset || 0;
  return [draw(c, `Door_${theme}_Closed`, x, y, { layer: s === 1 ? 25 : 6 })];
});

rule("AE", "DoorBlocker", (c) => [
  draw(c, "Door_Lock_Idle", mid(c.t), c.t.y1, { layer: c.half ? 7 : 26, lives: true }),
]);

// Oddysee's start_state word picks the art set as well as the state
const AO_DOOR_SET = {
  R1: "RuptureFarms",
  R6: "RuptureFarms",
  R2: "RuptureFarms",
  L1: "Lines",
  F2: "Forest",
  F4: "Forest",
  D2: "Desert",
  D7: "Desert",
};
rule("AO", "Door", (c) => {
  const { t, f } = c;
  const lv = c.lvl.short;
  const set = AO_DOOR_SET[lv];
  if (!set || !f.door_closed) return [];
  const kind = f.start_state;
  const xm = mid(t);
  let x, y, anim, layer, scale;
  if (kind === 1) {
    // the hub door's art, placed at the half grid outside Rupture Farms
    const snapHalf = lv !== "R2";
    layer = snapHalf ? 6 : 25;
    const hit = raycastDown(c.lines, xm, t.y1, t.y2, planeTypes(snapHalf, FLOOR_WALLS));
    if (hit !== null) {
      y = hit + 4;
      x = snapAt({ ...c, half: snapHalf }, xm);
    } else {
      x = t.x1;
      y = t.y1;
    }
    anim = `HubDoor_${set}_Closed`;
    scale = 1;
  } else if (kind === 2) {
    layer = 6;
    scale = 1;
    if (lv === "R1" || lv === "R2") {
      const hit = raycastDown(c.lines, xm, t.y1, t.y2, FLOOR_WALLS);
      if (hit !== null) {
        y = hit - 12;
        x = snapAt({ ...c, half: false }, xm);
      } else {
        x = t.x1 + 12;
        y = t.y1 + 24;
      }
    } else {
      x = t.x1 + 9;
      y = t.y1 + 20;
    }
    anim = `FinalTestDoor_${set}_Closed`;
  } else {
    const s = c.half ? 0.5 : 1;
    layer = c.half ? 6 : 25;
    scale = s;
    const hit = raycastDown(c.lines, xm, t.y1, t.y2, planeTypes(c.half, FLOOR_WALLS));
    if (hit !== null) {
      y = hit - 12 * s;
      x = snapAt(c, xm);
    } else {
      x = t.x1 + 12;
      y = t.y1 + 24;
    }
    anim = `Door_${set}_Closed`;
  }
  // the Rupture Farms and Lines sets carry one art for all three kinds
  if (set === "RuptureFarms" || set === "Lines") anim = `Door_${set}_Closed`;
  x += f.x_offset || 0;
  y += f.y_offset || 0;
  return [draw(c, anim, x, y, { layer, scale })];
});

// a trapdoor or lift platform stands so that its closed frame's top edge meets
// the rect's top (PlatformBase), and is drawn on the screen of the camera that
// builds it, where the render finds that frame, though its point lie in the cell
// below
const platformY = (c, anim, s) => c.t.y1 + trunc(-bound(c, anim)[1] * s);
const platformCam = (c) => filedAt(c.t, c.game);

const AE_TRAP_THEME = { PV: "Tribal", SV: "Tribal" };
rule("AE", "TrapDoor", (c) => {
  const { t, f } = c;
  if (c.lvl.short === "CR") return [];
  const theme = AE_TRAP_THEME[c.lvl.short];
  const name = (state) => (theme ? `Trap_Door_${theme}_${state}` : `Trap_Door_${state}`);
  const s = c.half ? 0.5 : 1;
  const anim = name(builtClosed(f) ? "Closed" : "Open");
  return [
    draw(c, anim, mid(t) + (f.x_offset || 0), platformY(c, name("Closed"), s), {
      layer: c.half ? 7 : 26,
      flip: f.direction === 1,
      camAt: platformCam(c),
      lives: { rect: [t.x1, t.y1, t.x2, t.y2] },
    }),
  ];
});

const AO_TRAP_THEME = {
  R1: "R1",
  R6: "R1",
  R2: "R1",
  D1: "Desert",
  D2: "Desert",
  D7: "Desert",
  C1: "Desert",
};
rule("AO", "TrapDoor", (c) => {
  const { t, f } = c;
  const theme = AO_TRAP_THEME[c.lvl.short] || "Lines";
  const name = (state) => `${theme}_TrapDoor_${state}`;
  const s = c.half ? 0.5 : 1;
  const anim = name(builtClosed(f) ? "Closed" : "Open");
  return [
    draw(c, anim, mid(t) + (f.x_offset || 0), platformY(c, name("Closed"), s), {
      yOff: 0,
      layer: c.half ? 6 : 25,
      flip: f.direction === 1,
      camAt: platformCam(c),
      lives: { rect: [t.x1, t.y1, t.x2, t.y2] },
    }),
  ];
});

rule("AE", "SlamDoor", (c) => {
  const { t, f } = c;
  if (!builtShut(f)) return [];
  const s = c.half ? 0.5 : 1;
  const x = mid(t);
  const hit = raycastDown(c.lines, x, t.y1, t.y1 + 24, planeTypes(c.half, FLOOR));
  const hung = f.flip_on_y_axis === 1 ? trunc(-68 * s) : 0;
  const y = (hit ?? t.y1) + hung;
  const theme = AE_VAULTS.has(c.lvl.short) ? "Vault" : "Industrial";
  return [
    draw(c, `Slam_Door_${theme}_Closed`, x, y, {
      layer: c.half ? 6 : 25,
      flipY: f.flip_on_y_axis === 1,
      rgb: [102, 87, 118],
      lives: { off: [0, hung] },
    }),
  ];
});

rule("AE", "Lever", (c) => {
  const { t } = c;
  const x = snapX("AE", mid(t), c.half);
  const hit = raycastDown(c.lines, x, t.y1, t.y1 + 24, planeTypes(c.half, FLOOR));
  return [draw(c, "Lever_Idle", x, hit ?? t.y1, { layer: c.half ? 6 : 25 })];
});

const AO_LEVER = {
  R1: "RuptureFarms_Lever_Idle",
  E2: "RuptureFarms_Lever_Idle",
  R6: "RuptureFarms_Lever_Idle",
  R2: "RuptureFarms_Lever_Idle",
  L1: "Lines_Lever_Idle",
};
rule("AO", "Switch", (c) => [
  draw(c, AO_LEVER[c.lvl.short] || "Lever_Idle", mid(c.t), c.t.y1, { layer: c.half ? 6 : 25 }),
]);

const AE_FOOT = { PV: "Vault", SV: "Vault", BW: "Bonewerkz" };
rule("AE", "FootSwitch", (c) => [
  draw(c, `Foot_Switch_${AE_FOOT[c.lvl.short] || "Industrial"}_Idle`, mid(c.t), c.t.y2, {
    layer: c.half ? 6 : 25,
  }),
]);
rule("AO", "FootSwitch", (c) => [
  draw(c, "Foot_Switch_Temple", c.t.x1 + 12, c.t.y1, { layer: 25 }),
]);

// a rope: one frame hung upward from its foot to its top, each segment a copy of the rope's own
// picture and so see-through as that one is
const ropeStep = (s) => (s === 1 ? 15 : 7);
const rope = (c, anim, x, y, top, bottom, s) =>
  draw(c, anim, x, y, {
    scale: s,
    layer: s === 1 ? 24 : 5,
    rgb: c.game === "AO" ? [128, 128, 128] : [127, 127, 127],
    copy: true,
    tile: { top, bottom, step: ropeStep(s) },
    yOff: 0,
  });

const aeRope = (c) => (AE_VAULTS.has(c.lvl.short) ? "AE_Rope@NECROPE" : "AE_Rope");
const AO_R1_ROPE = new Set(["R1", "D1", "D2", "R6", "R2", "D7"]);
const aoRope = (c) => (AO_R1_ROPE.has(c.lvl.short) ? "Rope_R1" : "Rope_Lines");

rule("AE", "PullRingRope", (c) => {
  const { t, f } = c;
  const s = c.half ? 0.5 : 1;
  const len = f.rope_length || 0;
  const x = snapX("AE", mid(t), c.half);
  const y = t.y1 + 24 + len;
  return [
    rope(c, aeRope(c), x + 2, trunc(y - 16 * s), y - len, y, s),
    draw(c, "PullRingRope_Idle", x, y),
  ];
});
const AO_PULLRING_FARMS = new Set(["R1", "R6", "R2"]);
rule("AO", "PullRingRope", (c) => {
  const { t, f } = c;
  const s = c.half ? 0.5 : 1;
  const len = f.rope_length || 0;
  const farms = AO_PULLRING_FARMS.has(c.lvl.short);
  const x = t.x1 + 12;
  const y = len + t.y1 + 24;
  const bottom = y + c.yOff;
  return [
    rope(c, aoRope(c), farms ? x - 2 : x, bottom - 16, y - len, bottom, s),
    draw(c, farms ? "Pullring_Farms_Idle" : "Pullring_Desert_Idle", x, y),
  ];
});

// a train door slides shut as its screen opens; the game keeps one place for them all, the last built's
rule("AE", "TrainDoor", (c) => {
  const at = lastBeside(c, "TrainDoor");
  const looks = { flip: !!(c.f.direction & 1), held: builtBy(c) };
  return [draw(c, "Door_Train_Closing", at.x1 + 12, at.y1 + 24, looks)];
});

// a slap lock's ghost is gone where the tomb's switch of its second reads on
rule("AE", "SlapLock", (c) => {
  const { t, f } = c;
  const held = builtBy(c);
  const p = {
    ghost: !!f.has_ghost && !switchRead(f.target_tomb_id_2),
    pulses: f.give_invisibility_power_up ? held : null,
  };
  const cycle = brain(c, "slapLock", false, p);
  const looks = { layer: c.half ? 6 : 25, cycle, held, lives: { half: false } };
  return [draw(c, "SlapLock_Initiate", mid(t), t.y2, looks)];
});

rule("AE", "WorkWheel", (c) => {
  const { t } = c;
  const s = c.half ? 0.5 : 1;
  const x = mid(t);
  const hit = raycastDown(c.lines, x, t.y1, t.y1 + 24, planeTypes(c.half, FLOOR_WALLS_CEIL));
  return [draw(c, "Work_Wheel_Idle", x, hit ?? t.y1 + 20 * s, { layer: c.half ? 6 : 25 })];
});

// the platform the start-point TLV of a lift column spawns, with its bottom
// wheel, its two ropes and the top wheel at the pulley the column carries; the
// wheels turn only while the lift moves
const AO_LIFT = {
  R1: "RuptureFarms",
  R6: "RuptureFarms",
  R2: "RuptureFarms",
  L1: "Lines",
  D1: "Desert",
  D2: "Desert2",
  D7: "Desert2",
};
const AO_LIFT_WHEEL = { Desert2: "Desert" };
function liftPoint(c) {
  const { t } = c;
  if (!liftBuilt(t, c.path, c.geo, c.game)) return [];
  const ae = c.game === "AE";
  const theme = ae
    ? AE_VAULTS.has(c.lvl.short)
      ? "Necrum"
      : "Mines"
    : AO_LIFT[c.lvl.short] || "Forest";
  const wheelTheme = ae ? theme : AO_LIFT_WHEEL[theme] || theme;
  const s = c.half ? 0.5 : 1;
  const platform = `LiftPlatform_${theme}`;
  const x = snapAt(c, mid(t));
  const y = platformY(c, platform, s);
  const layer = c.half ? 6 : 25;
  const rgb = ae ? (c.lvl.short === "BA" ? [107, 107, 107] : [127, 127, 127]) : [105, 105, 105];
  const wheel = draw(c, `LiftBottomWheel_${wheelTheme}`, x + 3 * s, y - 5 * s, {
    yOff: 0,
    layer,
    rgb,
    semi: false,
    frozen: true,
    camAt: platformCam(c),
  });
  const plat = draw(c, platform, x, y, {
    layer,
    rgb,
    yOff: 0,
    camAt: platformCam(c),
    lives: true,
  });
  // the pulley: Exoddus's lift walks up the column camera by camera as it is built, Oddysee's looks
  // in its own, and in the one above whenever the screen changes while it has none
  const grid = c.half ? 13 : 25;
  const col = Math.floor(t.x1 / c.geo.worldW);
  const rowOf = (o) => Math.floor(o.y1 / c.geo.worldH);
  const pulleys = c.path.tlvs.filter(
    (p) => p.name === "Pulley" && Math.floor(p.x1 / c.geo.worldW) === col && rowOf(p) <= rowOf(t),
  );
  let pulley = null;
  if (ae) {
    pulley = pulleys
      .filter((p) => p.x1 >= t.x1 + grid / 2 && p.x1 <= t.x2 - grid / 2)
      .sort((a, b) => b.y1 - a.y1)[0];
  } else {
    pulley = pulleys
      .filter((p) => p.x1 >= t.x1 && p.x1 <= t.x2)
      .sort((a, b) => rowOf(b) - rowOf(a))[0];
  }
  let top = 0;
  const topWheel = [];
  if (pulley) {
    top = trunc(pulley.y1 - 19 * s);
    const px = trunc((-10 * s + 13 * s) / 2 + Math.floor(x));
    topWheel.push(
      draw(c, `LiftTopWheel_${wheelTheme}`, px, pulley.y1, {
        layer,
        rgb,
        semi: false,
        yOff: 0,
        frozen: true,
      }),
    );
  }
  const lift = !ae
    ? [plat, wheel, ...topWheel]
    : c.lvl.short === "NE"
      ? [...topWheel, plat, wheel]
      : [wheel, ...topWheel, plat];
  // the ropes hang as the update rehangs them each tick, wound by the lift's height, one each way
  const bottom = trunc(t.y1 + 25 * s);
  const foot = y + 25 * s + ropeStep(s);
  const wound = trunc(y * 1.5 * s) % ropeStep(s);
  const name = ae ? aeRope(c) : aoRope(c);
  lift.push(
    rope(c, name, trunc(x + 13 * s), trunc(foot - wound), top, bottom, s),
    rope(c, name, trunc(x - 10 * s), trunc(foot + wound), top, bottom, s),
  );
  return lift;
}
both("LiftPoint", liftPoint);

// a rock sack or a bone bag hangs on its own layer at either scale
const swinging = (c) => ({
  layer: 27,
  semi: false,
  cycle: brain(c, "sack"),
  held: builtBy(c),
  lives: true,
});
rule("AE", "RockSack", (c) => [draw(c, "RockSack_Idle", mid(c.t), c.t.y2, swinging(c))]);
rule("AO", "RockSack", (c) => [
  draw(
    c,
    AO_STOCKYARDS.has(c.lvl.short) ? "RockSack_Idle@BlueRockSack" : "RockSack_Idle",
    c.t.x1,
    c.t.y1,
    swinging(c),
  ),
]);
rule("AE", "MeatSack", (c) => [
  draw(c, "MeatSack_Idle", c.t.x1, c.t.y1, {
    rgb: NE_TINT(c),
    held: builtBy(c),
    lives: true,
  }),
]);
rule("AO", "MeatSack", (c) => [
  draw(c, "MeatSack_Idle", c.t.x1, c.t.y1, { held: builtBy(c), lives: true }),
]);
rule("AE", "BoneBag", (c) => [
  draw(c, "BoneBag_Idle", mid(c.t), c.t.y2, { ...swinging(c), rgb: NE_TINT(c) }),
]);

// a falling item waits at its rect's top, in its first art until its switch
// reads on and in its second from then; a camera change removes one that is
// not falling, so it shows on the screen of the camera that builds it alone,
// the one whose list holds it, and it retires after a fall where its rect's
// foot lies off that screen
function fallingItem(c, [art, waiting], debris, blast = false) {
  const { t, f } = c;
  const { cam, win } = builtBy(c);
  const [fx, fy] = [mid(t), t.y2];
  const p = {
    switchId: f.switch_id,
    interval: f.fall_interval,
    max: f.max_falling_items,
    reset: f.reset_switch_id_after_use === 1,
    art,
    waiting,
    x: t.x1,
    y: t.y1,
    lines: c.path.lines,
    floor: planeTypes(c.half, FLOOR),
    win,
    cam,
    stays: fx >= win[0] && fx <= win[2] && fy >= win[1] && fy <= win[3],
    debris,
    blast,
    stoppers: stoppers(c, cam),
  };
  return { cam, cycle: brain(c, "fallingItem", false, p) };
}

// what an Exoddus falling item stops on: the objects of these types its camera
// builds at its scale, each as drawn, and whether its update comes first in a
// tick, the camera building its objects in its list's order
const STOPPERS = { Drill: "Drill", MineCar: "Mine_Car_Open" };
function stoppers(c, cam) {
  if (c.game !== "AE") return [];
  const here = cellOf(c.geo, cam);
  const out = [];
  c.path.tlvs.forEach((o, index) => {
    const half = onBackgroundPlane(c.game, o);
    if (!STOPPERS[o.name] || half !== c.half || cellOf(c.geo, filedAt(o, c.game)) !== here) return;
    const recs = rules.AE[o.name]({ ...c, t: o, f: o.fields || {}, index, half });
    const rec = recs.find((r) => r.anim.startsWith(STOPPERS[o.name]));
    if (rec) out.push({ rec, first: index < c.index });
  });
  return out;
}

rule("AE", "FallingItem", (c) => {
  const { t } = c;
  if (c.lvl.short === "CR") return [];
  const bw = c.lvl.short === "BW";
  const art = bw
    ? ["FallingCrate_Falling", "FallingCrate_Waiting"]
    : ["AE_FallingRock_Falling", "AE_FallingRock_Waiting"];
  const debris = bw
    ? { anim: "Explosion_Stick", type: "sticks", count: 20 }
    : { anim: "Explosion_Rock", type: "rocks", count: 25 };
  const { cam, cycle } = fallingItem(c, art, [debris], bw);
  return [draw(c, art[0], t.x1, t.y1, { layer: c.half ? 12 : 31, camAt: cam, cycle })];
});
rule("AO", "FallingItem", (c) => {
  const { t } = c;
  const farms = c.lvl.short === "R1" || c.lvl.short === "R2";
  const art = farms
    ? ["FallingMeat_Falling", "FallingMeat_Waiting"]
    : ["AO_FallingRock_Falling", "AO_FallingRock_Waiting"];
  const debris = farms
    ? { anim: "Meat_Gib", type: "meat", count: 25 }
    : { anim: "Explosion_Rock", type: "rocks", count: 25 };
  const sticks = { anim: "Explosion_Stick", type: "sticks", count: 25 };
  const { cam, cycle } = fallingItem(c, art, [debris, sticks]);
  cycle.p.farms = farms;
  cycle.p.hums = farms && firstFiled(c);
  return [
    draw(c, art[0], t.x1, t.y1, {
      layer: 31,
      rgb: c.lvl.short === "L1" ? [77, 120, 190] : [105, 105, 105],
      camAt: cam,
      cycle,
      lives: true,
    }),
  ];
});

rule("AO", "BellHammer", (c) => [
  draw(c, "BellHammer_Idle", c.t.x1 + 82, c.t.y1 + 94, {
    layer: c.half ? 6 : 25,
    flip: c.f.direction === 1,
    semi: false,
  }),
]);

rule("AO", "ChimeLock", (c) => {
  const { t } = c;
  const s = c.half ? 0.5 : 1;
  return [
    ...["BigChime", "MediumChime", "SmallChime"].map((a) =>
      draw(c, a, t.x1, t.y1, { scale: s, layer: 36 }),
    ),
    draw(c, "Chime_Ball", t.x1 + 5, t.y1 + 43, {
      scale: 1,
      layer: 37,
      cycle: { kind: "chime", x: t.x1, y: t.y1 + 40 + c.yOff },
      lives: true,
    }),
  ];
});

// a well lets leaves go where its record says so and its switch is none or the always-on id
const WELLS = new Set(["WellLocal", "LocalWell", "WellExpress"]);
const letsGo = (o) =>
  WELLS.has(o.name) &&
  !!o.fields?.emit_leaves &&
  (o.fields.switch_id === 0 || o.fields.switch_id === 1);

// where a well's leaves start and the speed they leave at, in hundredths a tick
function leafOf(c, o) {
  const f = o.fields;
  const ae = c.game === "AE";
  const half = onBackgroundPlane(c.game, o);
  const [ox, oy] = (ae && c.abeStart) || [0, 0];
  const lx = f.leaf_x ?? f.leaf_xpos,
    ly = f.leaf_y ?? f.leaf_ypos;
  const down = !ae && f.exit_y > 0;
  return {
    type: o.name,
    x: lx ? lx + ox : mid(o),
    y: ly ? ly + oy : o.y1 + (ae ? 5 : 0),
    speed: ae ? [200, -2000] : [f.exit_x, f.exit_y],
    scale: half ? 0.5 : 1,
    layer: down ? (half ? 3 : 22) : half ? 8 : 27,
  };
}

// a camera's wells that let leaves go run one brain, each record a copy from the first's seed
function leaves(c) {
  const { t, geo, path } = c;
  if (!letsGo(t)) return null;
  const here = filedCell(t, path, geo, c.game);
  const wells = path.tlvs.filter((o) => letsGo(o) && filedCell(o, path, geo, c.game) === here);
  const { cam, win } = builtBy(c);
  const p = {
    wells: wells.map((o) => leafOf(c, o)),
    own: wells.indexOf(t),
    floors: c.path.lines.filter((l) => l[4] === 0 || l[4] === 4),
    win,
    cam,
    hold: c.game === "AE" ? 1 : 0,
    lift: c.yOff,
  };
  return {
    ...brain(c, "well", false, p),
    seed: path.tlvs.indexOf(wells[0]) & 255,
    free: true, // a leaf is no part of its well
  };
}

// an Oddysee well is drawn by the background animation its camera carries
const aoWell = (c) => {
  const id = c.f.animation_id;
  const cycle = leaves(c);
  if (!id) return cycle ? [draw(c, null, c.t.x1, c.t.y1, { cycle })] : [];
  return [
    draw(c, `bg:${id}`, c.t.x1, c.t.y1, {
      scale: 1,
      layer: c.half ? 4 : 23,
      rgb: [128, 128, 128],
      semi: false,
      cycle,
    }),
  ];
};
rule("AO", "WellLocal", aoWell);
rule("AO", "WellExpress", aoWell);

// an Exoddus well is its screen's own art, and draws its leaves alone
const aeWell = (c) => {
  const cycle = leaves(c);
  return cycle ? [draw(c, null, c.t.x1, c.t.y1, { cycle })] : [];
};
rule("AE", "LocalWell", aeWell);
rule("AE", "WellExpress", aeWell);

// a hoist that leads off its screen lets rocks fall from about its top, or sparks in Rupture Farms,
// and nothing on the Board Room's path, which loads no art for them
const SPARKS = new Set(["R1", "R2"]);
both("Hoist", (c) => {
  const { t, half, lvl } = c;
  const ae = c.game === "AE";
  if (!leadsOff(t) || lvl.short === "R6") return [];
  const x = ae ? mid(t) : t.x1 + 12;
  const spread = ae && half ? 4 : 8;
  const { cam, win } = builtBy(c);
  const look = {
    scale: half ? 0.5 : 1,
    layer: half ? 6 : 25,
    rgb: ae ? [255, 255, 255] : [105, 105, 105],
    lift: c.yOff,
    cam,
    win,
    placed: ae, // Exoddus's hoist draws its rocks itself
  };
  const under = ([x1, , x2]) => Math.min(x1, x2) <= x + spread && Math.max(x1, x2) >= x - spread;
  const p = {
    x,
    y: t.y1,
    spread,
    art: SPARKS.has(lvl.short) ? "RuptureFarms_" : "",
    look,
    lines: worldLines(c).filter(under),
    types: ae ? planeTypes(half, FLOOR) : FLOOR_WALLS,
    win,
  };
  const cycle = { ...brain(c, "hoistRocks", false, p), free: true };
  return [draw(c, null, t.x1, t.y1, { cycle })];
});
