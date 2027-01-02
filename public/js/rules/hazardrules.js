import { inCamera, raycastDiag, raycastDown } from "../engine/collide.js";
import { onBackgroundPlane } from "../model/fields.js";
import { filedAt, filedCell } from "../model/model.js";
import {
  FLOOR,
  TRACK,
  planeTypes,
  snapAt,
  trunc,
  mid,
  cellOf,
  AO_STOCKYARDS,
  AO_YARDS_TINT,
  NE_TINT,
  brain,
  builtBy,
  filedBy,
  patrol,
  draw,
  firstFiled,
  tint,
  rule,
  both,
  rules,
  switchRead,
} from "./spritekit.js";

// ---- hazards and machines -------------------------------------------------

rule("AE", "Mine", (c) => {
  const { t } = c;
  const x = mid(t);
  const hit = raycastDown(c.lines, x, t.y1, t.y1 + 24, planeTypes(c.half, FLOOR));
  const y = hit ?? t.y1;
  const layer = c.half ? 16 : 35;
  return [
    draw(c, "Mine_Flash", x, y, { layer, rgb: [128, 128, 128] }),
    draw(c, "Mine", x, y, { layer, cycle: { kind: "mine", game: c.game }, lives: true }),
  ];
});
rule("AO", "Mine", (c) => {
  const { t } = c;
  const x = t.x1 + 12,
    y = t.y1 + 24;
  const layer = c.half ? 16 : 35;
  const rgb = AO_YARDS_TINT(c, [50, 50, 50], [105, 105, 105]);
  return [
    draw(c, "Mine_Flash", x, y, { layer, rgb: [128, 128, 128] }),
    draw(c, "Mine", x, y, { layer, rgb, cycle: { kind: "mine", game: c.game }, lives: true }),
  ];
});

function uxbCycle({ game, f }) {
  let len = f.pattern_length;
  if (!(len >= 1 && len <= 4)) len = 1;
  let pattern = f.pattern || 11111;
  const digits = [];
  for (let i = 0; i < len; i++) digits.push(Math.floor(pattern / 10 ** (len - 1 - i)) % 10);
  return { kind: "uxb", game, digits };
}
rule("AE", "UXB", (c) => {
  const { t, f } = c;
  const x = mid(t);
  const hit = raycastDown(c.lines, x, t.y1, t.y1 + 24, planeTypes(c.half, FLOOR));
  const y = hit ?? t.y1;
  const s = c.half ? 0.5 : 1;
  const layer = c.half ? 16 : 35;
  const rgb = NE_TINT(c);
  const off = f.start_state === 1;
  return [
    draw(c, off ? "Bomb_RedGreenTick@GreenFlash" : "Bomb_RedGreenTick", x, y - trunc(s * 17), {
      layer,
      rgb: [128, 128, 128],
      blend: 1,
      cycle: off ? null : uxbCycle(c),
    }),
    draw(c, off ? "UXB_Disabled" : "UXB_Active", x, y, { layer, rgb, lives: true }),
  ];
});
rule("AO", "UXB", (c) => {
  const { t, f } = c;
  const x = t.x1 + 12,
    y = t.y1 + 24;
  const s = c.half ? 0.5 : 1;
  const layer = c.half ? 16 : 35;
  const rgb = AO_YARDS_TINT(c, [127, 127, 127], [105, 105, 105]);
  const off = f.start_state === 1;
  return [
    draw(c, off ? "Bomb_RedGreenTick@GreenFlash" : "Bomb_RedGreenTick", x, y - trunc(s * 12), {
      yOff: 0,
      layer,
      rgb: [128, 128, 128],
      blend: 1,
      cycle: off ? null : uxbCycle(c),
    }),
    draw(c, off ? "UXB_Disabled" : "UXB_Active", x, y, { layer, rgb, lives: true }),
  ];
});

rule("AO", "TimedMine", (c) => {
  const { t } = c;
  const x = t.x1 + 12,
    y = t.y1 + 24;
  const s = c.half ? 0.5 : 1;
  const layer = c.half ? 16 : 35;
  const rgb = AO_YARDS_TINT(c, [60, 60, 60], [127, 127, 127]);
  return [
    draw(c, "Bomb_RedGreenTick", x, y - trunc(s * 14), {
      layer,
      rgb: [128, 128, 128],
      blend: 1,
      yOff: 0,
    }),
    draw(c, "TimedMine_Idle", x, y, { layer, rgb, lives: true }),
  ];
});

const AE_BOMB_TINT = { BA: [97, 97, 97] };
const AO_BOMB_TINT = { D2: [100, 100, 100], E1: [30, 30, 55], E2: [30, 30, 55] };
both("MovingBomb", (c) => {
  const { t, f } = c;
  const hit = raycastDiag(c.lines, t.x1, t.y1, t.x1 + 24, t.y1 + 24, TRACK);
  const x = hit ? hit.x : t.x1,
    y = hit ? hit.y : t.y1;
  // the first bomb its camera builds hums for them all
  const hums = firstFiled(c);
  const hum = hums ? { kind: "hum", game: c.game } : null;
  // hidden until the alarm, humming and among the living all the same
  if (f.triggered_by_alarm === 1) {
    const cycle = hum && { ...hum, free: true };
    return [draw(c, null, x, y, { yOff: 0, cycle, lives: { art: "MovingBomb" } })];
  }
  const rgb =
    c.game === "AE"
      ? tint(AE_BOMB_TINT, c.lvl.short, [127, 127, 127])
      : tint(AO_BOMB_TINT, c.lvl.short, [127, 127, 127]);
  // only a bomb whose switch is the always-on id 1 sets off at a fresh start
  const switchId = f.start_moving_switch_id ?? f.switch_id;
  const p = { speed: f.speed / 256, startSpeed: f.start_speed / 256, switchId, hums };
  const rolls = () => ({
    ...patrol(c, "bomb", p, { x: t.x1, y: t.y1 }),
    ...(hums && { rest: "hum" }),
  });
  return [
    draw(c, "MovingBomb", x, y, {
      yOff: 0,
      layer: c.half ? 16 : 35,
      rgb,
      cycle: switchId === 1 ? rolls() : hum,
      lives: true,
    }),
  ];
});

// the bodies of a path's living objects, each built once for all the path's walls with its place in
// the path's list
const LIVES = new WeakMap();
function lives(c) {
  let held = LIVES.get(c.path);
  if (held?.anims !== c.anims) {
    held = { anims: c.anims, all: [] };
    LIVES.set(c.path, held);
    c.path.tlvs.forEach((t, index) => {
      const o = { ...c, t, f: t.fields || {}, index, half: onBackgroundPlane(c.game, t) };
      for (const rec of rules[c.game][t.name]?.(o) ?? [])
        if (rec.lives) held.all.push({ rec, index });
    });
  }
  return held.all;
}

// how far across a body that stays where it is built may stand from a wall and be looked at
const SIGHT = 200;
// the living objects a wall looks at: Exoddus's whose scale's word is its own, one that patrols
// wherever it is built, and whether each one's update comes ahead of the wall's, its camera building
// in its list's order
function beside(c) {
  const x = c.t.x1;
  const near = ({ x: at, lives: { rect } }) =>
    rect ? rect[0] - SIGHT <= x && x <= rect[2] + SIGHT : Math.abs(at - x) <= SIGHT;
  return lives(c)
    .filter(({ rec }) => c.game === "AO" || rec.lives.half === c.half)
    .filter(({ rec }) => rec.cycle?.patrol || near(rec))
    .map(({ rec, index }) => ({ rec, first: index < c.index }));
}

both("ElectricWall", (c) => {
  const { t, f } = c;
  // off where its switch reads its start state
  if ((f.start_state || 0) === switchRead(f.switch_id)) return [];
  return [
    draw(c, "Electric_Wall", t.x1, t.y1, {
      layer: 36,
      rgb: [80, 80, 80],
      blend: 1,
      cycle: {
        kind: "wall",
        game: c.game,
        seed: c.index & 255,
        half: c.half,
        at: { x: t.x1, y: t.y1 },
        near: beside(c),
      },
    }),
  ];
});

rule("AO", "MeatSaw", (c) => {
  const { t, f } = c;
  const x = t.x1 + 12;
  const rise = f.max_rise_time || 0;
  const layer = c.half ? 5 : 24;
  const { cam, win } = builtBy(c);
  const p = {
    type: f.type,
    start: f.start_state,
    speed: f.speed,
    offSpeed: f.off_speed,
    maxRise: rise,
    switchMin: f.switch_min_time_off,
    switchMax: f.switch_max_time_off,
    autoMin: f.automatic_min_time_off,
    autoMax: f.automatic_max_time_off,
    initial: f.initial_position === 1,
    switchId: f.switch_id,
    win,
  };
  return [
    draw(c, "MeatSaw_Idle", x, t.y1 - rise, {
      layer,
      cycle: brain(c, "meatsaw", false, p),
      yOff: 0,
      camAt: cam,
    }),
    draw(c, "MeatSawMotor", x, t.y1, {
      layer,
      semi: true,
      yOff: 0,
      apart: true, // the motor stays where it is while its blade strokes
      camAt: cam,
    }),
  ];
});

// the drill's stroke is the brain's: the record stands at the base of its travel
rule("AE", "Drill", (c) => {
  const { t, f } = c;
  const dir = f.start_direction;
  const vertical = dir === 0;
  const { cam, win } = builtBy(c);
  const p = {
    behavior: f.behavior,
    startOn: !!f.start_state_on,
    speed: f.speed,
    offSpeed: f.off_speed,
    minOff: f.min_off_time,
    maxOff: f.max_off_time,
    minOffChange: f.min_off_time_speed_change,
    maxOffChange: f.max_off_time_speed_change,
    startBottom: f.start_position_bottom === 1,
    direction: dir,
    width: vertical ? t.y2 - t.y1 : t.x2 - t.x1,
    switchId: f.switch_id,
    win,
    // built switched on, its switch reading what its start off is, by its path's first camera
    built:
      (f.switch_id === 1 ? 1 : 0) === (f.start_state_on ? 0 : 1) &&
      cellOf(c.geo, filedAt(t, c.game)) === "0,0",
  };
  return [
    draw(
      c,
      vertical ? "Drill_Vertical_Off" : "Drill_Horizontal_Off",
      dir === 2 ? t.x2 - 12 : t.x1 + 12,
      t.y2,
      {
        layer: c.half ? 5 : 24,
        rgb: NE_TINT(c),
        flip: dir === 2,
        cycle: brain(c, "drill", false, p),
        camAt: cam,
      },
    ),
  ];
});

// an alarm goes off as its screen loads where its switch reads on, the second of a screen ending there
rule("AE", "Alarm", (c) => {
  const { t, f } = c;
  const { cam } = builtBy(c);
  const on = (o) => o.name === "Alarm" && switchRead(o.fields?.switch_id);
  if (filedBy(c)(cam.x, cam.y).find(on) !== t) return [];
  const cycle = brain(c, "alarm", false, { duration: f.duration & 0xffff, cam });
  return [draw(c, null, t.x1, t.y1, { cycle: { ...cycle, free: true } })];
});

// Oddysee's death clock writes its time at its corner, running where the switch of one on its screen
// reads on, whose alarm the first of those sets off, unseen in the Stockyards
rule("AO", "DeathClock", (c) => {
  const { t, font } = c;
  if (!font) return [];
  const { cam } = builtBy(c);
  const starts = (o) => o.name === "DeathClock" && switchRead(o.fields?.start_switch_id);
  const first = filedBy(c)(cam.x, cam.y).find(starts);
  const alarm = first === t && !AO_STOCKYARDS.has(c.lvl.short) ? cam : null;
  const cycle = brain(c, "deathClock", false, { x1: t.x1, y1: t.y1, font, runs: !!first, alarm });
  return [draw(c, null, t.x1, t.y1, { yOff: 0, layer: 22, cycle })];
});

// Exoddus's gas countdown writes its time at its corner, running where the switch that starts one on
// its screen reads on and none that stops one does, under an alarm the first it starts sets off
rule("AE", "GasCountdown", (c) => {
  const { t, f, font } = c;
  if (!font) return [];
  const { cam } = builtBy(c);
  const clocks = filedBy(c)(cam.x, cam.y).filter((o) => o.name === "GasCountdown");
  const stops = (o) => switchRead(o.fields?.stop_timer_switch_id);
  const first = clocks.find((o) => switchRead(o.fields?.start_timer_switch_id) && !stops(o));
  const time = f.gas_countdown_time & 0xffff;
  const p = { x1: t.x1, y1: t.y1, font, time, runs: !!first && !clocks.some(stops) };
  const cycle = brain(c, "gasCountdown", false, { ...p, alarm: first === t ? cam : null });
  return [draw(c, null, t.x1, t.y1, { yOff: 0, layer: 22, cycle })];
});

// where the sides of a meter's dial reach its rim, and the polygons between them, each from a side to
// the next, green turning yellow over the first half of them and red over the rest
const RIM = {
  across: [0, 2, 4, 6, 8, 10, 13, 15, 17, 20, 22, 25, 27, 29, 32, 34, 36, 38, 40, 42],
  down: [9, 7, 5, 4, 3, 2, 1, 1, 0, 0, 0, 0, 1, 1, 2, 3, 4, 5, 7, 9],
};
const dialAt = (x, y) =>
  Array.from({ length: 19 }, (_, k) =>
    [k, k + 1].flatMap((side) => {
      const rgb = k < 10 ? [12 * side, 127, 0] : [127, 12 * (20 - side), 0];
      return [
        { x: x + RIM.across[side], y: y + RIM.down[side], rgb },
        { x: x + 2 * side + 2, y: y + 15, rgb },
      ];
    }),
  );

// Exoddus's meter stands full over its corner where its record starts it so and its switch reads off.
// One of fewer bars than none has the mine's alarm run at once, and where the last of a screen is one
// each of them writes the time left
rule("AE", "ColourfulMeter", (c) => {
  const { t, f, font } = c;
  const { x1, y1 } = t;
  const given = (layer, name, p) =>
    draw(c, null, x1, y1, { yOff: 0, layer, cycle: brain(c, name, false, p) });
  const out = [];
  if (f.start_filled && !switchRead(f.switch_id))
    out.push(given(23, "meter", { x: x1, y: y1, faces: dialAt(x1 - 4, y1 - 24) }));
  const { cam } = builtBy(c);
  const meters = filedBy(c)(cam.x, cam.y)
    .filter((o) => o.name === "ColourfulMeter")
    .map(({ fields: has = {} }) =>
      has.number_of_meter_bars < 0 && !has.start_filled ? has.mines_alarm_countdown : null,
    );
  if (font && meters.at(-1) !== null)
    out.push(given(22, "mineAlarm", { x1: x1 + 1, y1: y1 - 5, font, meters }));
  return out;
});

// the last object of a type that this one's camera builds
const lastBeside = (c, name) => {
  const cell = (o) => filedCell(o, c.path, c.geo, c.game);
  return c.path.tlvs.findLast((o) => o.name === name && cell(o) === cell(c.t));
};

// the sway of Oddysee's security claw about its corner, for what hangs so far from it
const swaying = (c, claw, dx, dy) => {
  const s = onBackgroundPlane(c.game, claw) ? 0.5 : 1;
  const phase = -2; // its first update leaves it where it is built
  return { kind: "sway", cx: claw.x1 + dx, cy: claw.y1 + dy, rx: 2 * s, ry: 8 * s, phase, turn: 2 };
};

// the detector's flare where the device sits and the laser sweeping the rect
both("MotionDetector", (c) => {
  const { t, f } = c;
  const ae = c.game === "AE";
  const s = c.half ? 0.5 : 1;
  const out = [];
  if (f.draw_flare === 1) {
    let fx, fy;
    if (ae) {
      const abe = c.abeStart || [0, 0];
      [fx, fy] = f.device_x ? [f.device_x - abe[0], f.device_y - abe[1]] : [t.x1, t.y1];
    } else [fx, fy] = [f.device_x, f.device_y];
    // every claw takes the flares of its screen, and the last it builds keeps them
    const claw = ae ? null : lastBeside(c, "SecurityClaw");
    out.push(
      draw(c, "MotionDetector_Flare", fx, fy, {
        yOff: 0,
        scale: s,
        layer: 36,
        rgb: [64, 0, 0],
        blend: 1,
        cycle: claw ? swaying(c, claw, -1, -11) : null,
        apart: true, // the device stays where it is while its laser sweeps
      }),
    );
  }
  // the laser is hidden and still while its disable switch reads on
  if (switchRead(f.disable_switch_id)) return out;
  const speed = (f.speed || 0) / 256;
  const left = !!f.initial_move_direction;
  out.push(
    draw(c, "MotionDetector_Laser", left ? t.x2 : t.x1, t.y2, {
      yOff: 0,
      scale: s,
      layer: 36,
      blend: 1,
      cycle:
        speed > 0 && t.x2 > t.x1
          ? { kind: "laser", game: c.game, x1: t.x1, x2: t.x2, speed, left }
          : null,
    }),
  );
  return out;
});

const AE_ORB_TINT = { NE: [137, 137, 137] };
const securityOrbAE = (c) => [
  draw(c, "Security_Orb", c.t.x1, c.t.y1, {
    rgb: tint(AE_ORB_TINT, c.lvl.short, [127, 127, 127]),
    held: builtBy(c),
    lives: true,
  }),
];
rule("AE", "SecurityOrb", securityOrbAE);
rule("AE", "SecurityClaw", securityOrbAE);
rule("AO", "SecurityOrb", (c) => [
  draw(c, "Security_Orb", c.t.x1, c.t.y1, { layer: 27, held: builtBy(c), lives: true }),
]);
rule("AO", "SecurityClaw", (c) => {
  const { t } = c;
  const yards = AO_STOCKYARDS.has(c.lvl.short);
  // it holds still where it has flares to carry
  const upper = lastBeside(c, "MotionDetector")
    ? "Security_Claw_Upper_NoRotation"
    : "Security_Claw_Upper_Rotating";
  const cycle = swaying(c, t, 0, c.yOff);
  const held = builtBy(c);
  return [
    draw(c, "Security_Claw_Lower_Idle", t.x1, t.y1, {
      layer: 28,
      rgb: yards ? [80, 55, 55] : [127, 127, 127],
      cycle,
      held,
    }),
    draw(c, upper, t.x1, t.y1, {
      layer: 27,
      rgb: yards ? [105, 55, 55] : [127, 127, 127],
      cycle,
      held,
      lives: true,
    }),
  ];
});

const ZBALL_SPEED = ["Normal", "Fast", "Slow"];
const ZBALL_START = [6, 0, 13];
rule("AO", "ZBall", (c) => {
  if (c.lvl.short !== "F2") return [];
  const { t, f } = c;
  if (!inCamera(c.geo, t.x1, t.y1)) return []; // gone on its first update
  return [
    draw(c, `Swinging_Ball_${ZBALL_SPEED[f.speed] || "Normal"}`, t.x1, t.y1, {
      layer: c.half ? 17 : 36,
      rgb: [128, 128, 128],
      frame: ZBALL_START[f.start_position] ?? 0,
      cycle: { kind: "swing", behind: c.half ? 3 : 22 },
      held: builtBy(c),
    }),
  ];
});

both("BoomMachine", (c) => {
  const { t, f } = c;
  const ae = c.game === "AE";
  const s = c.half ? 0.5 : 1;
  const x = t.x1 + (c.half ? 6.5 : 12.5);
  const y = t.y1;
  const left = f.nozzle_side === 1;
  const rgb = ae ? [127, 127, 127] : [105, 105, 105];
  const held = builtBy(c);
  return [
    draw(c, "BoomMachine_Button_On", x, y, { scale: s, layer: 27, rgb, blend: 1, yOff: 0, held }),
    draw(c, "BoomMachine_Pipe_Idle", x + (left ? -1 : 1) * 30 * s, y - 30 * s, {
      scale: s,
      layer: 27,
      rgb,
      semi: false,
      flip: left,
      held,
    }),
  ];
});

rule("AE", "BrewMachine", (c) => [
  draw(c, "BrewMachine_Button", mid(c.t), c.t.y1, { scale: 1, layer: 23 }),
]);

const AO_FLINTLOCK = new Set(["L1", "F2", "D2"]);
rule("AO", "FlintLockFire", (c) => {
  if (!AO_FLINTLOCK.has(c.lvl.short)) return [];
  const { t } = c;
  const layer = c.half ? 6 : 25;
  return [
    draw(c, "FlintLock_Hammers_Disabled", t.x1, t.y1, { layer }),
    draw(c, "FlintLock_Gourd", t.x1, t.y1, { layer, rgb: [128, 128, 128], frozen: true }),
  ];
});

rule("AO", "RollingBall", (c) => {
  const { t, f } = c;
  const hit = raycastDown(c.lines, t.x1, t.y1, t.y1 + 24, planeTypes(c.half, FLOOR));
  return [
    draw(c, "Stone_Ball", snapAt(c, t.x1), hit ?? t.y1, {
      layer: c.half ? 12 : 31,
      flip: f.roll_direction === 0,
      lives: true,
    }),
  ];
});
rule("AO", "RollingBallStopper", (c) => [
  draw(c, "Stone_Ball_Stopper", c.t.x1, c.t.y1, {
    layer: 37,
    flip: c.f.direction === 0,
    lives: true,
  }),
]);

// an Oddysee light effect is one of the door lights, but a star whatever its type on the paths of the
// Stockyards and its Return whose overlay builds nothing else of one, which their path 6 is not among
const starlit = (c) => AO_STOCKYARDS.has(c.lvl.short) && c.path.id !== 6;
const AO_LIGHT = {
  1: "GoldGlow",
  2: "GreenGlow",
  3: "FlintGlow",
  4: "RedDoorLight",
  5: "RedHubLight",
};
rule("AO", "LightEffect", (c) => {
  const { t, f } = c;
  if (starlit(c)) {
    const looks = { yOff: 0, scale: 0.4, layer: 17, size: 0, camAt: builtBy(c).cam, frozen: true };
    return [draw(c, "Star", t.x1, t.y1, { ...looks, cycle: brain(c, "star") })];
  }
  const anim = AO_LIGHT[f.type];
  if (!anim) return [];
  const flip = f.direction === 0;
  const xoff = f.type === 4 ? 6 : 0;
  // the flint glow is the switchable light, red until its switch is thrown
  return [
    draw(c, anim, t.x1 + (flip ? -xoff : xoff), t.y1, {
      yOff: 0,
      scale: 1,
      layer: 17,
      flip,
      size: f.type < 4 ? f.size : 0,
      blend: 3,
      cycle: { kind: "pulse", red: f.type === 3 },
    }),
  ];
});

const AE_BG_LAYER = { 0: 1, 1: 20, 2: 39 };
both("BackgroundAnimation", (c) => {
  const { t, f } = c;
  if (!f.animation_id) return [];
  const ae = c.game === "AE";
  return [
    draw(c, `bg:${f.animation_id}`, t.x1, t.y1, {
      yOff: 0,
      scale: 1,
      layer: ae ? (AE_BG_LAYER[f.layer] ?? 27) : 1,
      rgb: [128, 128, 128],
      semi: f.is_semi_trans === 1,
      blend: f.semi_trans_mode || 0,
      held: builtBy(c),
    }),
  ];
});
