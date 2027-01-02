import {
  boundingRect,
  inCamera,
  raycast,
  raycastDiag,
  raycastDown,
  raycastFixed,
  rectsMeet,
} from "../engine/collide.js";
import { onBackgroundPlane } from "../model/fields.js";
import { filedCell, sligBounds, tlvCell } from "../model/model.js";
import { hintSpelling, hintWords, lcdMessages } from "../model/messages.js";
import { AE_MUDOKONS_IN_LEVEL, AO_MUDOKONS, TALLY_EDGE, lcdIds } from "../engine/lcd.js";
import {
  FLOOR,
  TRACK,
  planeTypes,
  snapAt,
  trunc,
  mid,
  midY,
  AO_STOCKYARDS,
  AO_YARDS_TINT,
  NE_TINT,
  brain,
  builtBy,
  filedBy,
  patrol,
  worldOf,
  draw,
  rule,
  rules,
  both,
  stackOffset,
  worldLines,
} from "./spritekit.js";

// ---- creatures --------------------------------------------------------------

const camOf = (c, t) => c.path.cams.find((cm) => cm.cell === filedCell(t, c.path, c.geo, c.game));

both("Slig", (c) => {
  const { t, f } = c;
  const ae = c.game === "AE";
  const hit = raycastDown(c.lines, t.x1, t.y1, t.y1 + 24, planeTypes(c.half, FLOOR));
  const spawnX = snapAt(c, t.x1);
  // one Bonewerkz screen stands its sligs unstacked
  const unstacked =
    ae && c.lvl.short === "BW" && c.path.id === 2 && camOf(c, t)?.name?.endsWith("C05");
  const x = spawnX + (unstacked ? 0 : stackOffset(c));
  const y = hit ?? t.y1;
  const asleep = f.start_state === 2;
  const yards = !ae && AO_STOCKYARDS.has(c.lvl.short);
  const anim = (asleep ? "Slig_Sleeping" : "Slig_Idle") + (yards ? "@StockYardsSlig" : "");
  const rgb = yards ? [127, 127, 127] : [102, 127, 118];
  let cycle = asleep ? brain(c, "sligSleep", false, { off: [x - spawnX, c.yOff] }) : null;
  if (f.start_state === 1) {
    const { left, right } = sligBounds(t, c.path, c.geo, c.game);
    // neither game sets a side of the zone its scan misses: the map reads one
    // as zero, and an Oddysee slig no bound matched by the decomp's values
    const zone =
      ae || left || right ? { x: left?.x1 ?? 0, w: right?.x1 ?? 0 } : { x: 12809, w: 6405 };
    const p = {
      pauseTime: f.pause_time,
      leftMin: f.pause_left_min,
      leftMax: f.pause_left_max,
      rightMin: f.pause_right_min,
      rightMax: f.pause_right_max,
      zone,
    };
    cycle = patrol(c, "slig", p, { x: spawnX, y: t.y1 });
  }
  return [
    draw(c, anim, x, y, {
      layer: c.half ? 14 : 33,
      flip: f.start_direction === 0,
      rgb,
      cycle,
      lives: { off: [x - spawnX, c.yOff] },
    }),
  ];
});

const locker = (c) => [
  draw(c, "CrawlingSligLocker_Closed", mid(c.t), c.t.y2, { layer: c.half ? 6 : 25 }),
];
rule("AE", "SligGetPants", locker);
rule("AE", "SligGetWings", locker);

rule("AE", "CrawlingSlig", (c) => {
  const { t, f } = c;
  const x = mid(t);
  const hit = raycastDown(c.lines, x, t.y1, t.y1 + 37, planeTypes(c.half, FLOOR));
  const awake = f.state === 2;
  return [
    draw(c, awake ? "CrawlingSlig_Idle" : "CrawlingSlig_Snoozing", x, hit ?? t.y1, {
      layer: awake ? (c.half ? 8 : 27) : c.half ? 6 : 25,
      rgb: NE_TINT(c),
      cycle: awake ? null : brain(c, "crawlSleep"),
      lives: true,
    }),
  ];
});
// a spawner draws nothing itself: its brain breathes out the Zs
const zzz = (c, interval, layer) => [
  draw(c, null, c.t.x1, c.t.y1, {
    yOff: 0,
    cycle: brain(c, "zzz", false, {
      switchId: c.f.switch_id,
      interval,
      layer,
      scale: c.half ? 0.5 : 1,
    }),
  }),
];
rule("AO", "SlogHut", (c) => zzz(c, c.f.zzz_delay, c.half ? 20 : 39));
rule("AE", "ZzzSpawner", (c) => zzz(c, c.f.zzz_interval, 39));
rule("AE", "CrawlingSligButton", (c) => [
  draw(c, "CrawlingSligButton", mid(c.t), c.t.y2, { layer: c.half ? 6 : 25 }),
]);

// a flying slig hangs twenty units under the track line its rect's diagonal
// crosses, and bobs about that
rule("AE", "FlyingSlig", (c) => {
  const { t, f } = c;
  const hit = raycastDiag(c.lines, t.x1, t.y1, t.x2, t.y2, TRACK);
  if (!hit) return [];
  const p = {
    left: f.start_direction === 0,
    delayed: f.spawn_delay_state === 1,
    delay: f.spawn_move_delay,
    pauseMin: f.patrol_pause_min,
    pauseMax: f.patrol_pause_max,
    maxSpeed: f.max_velocity,
  };
  return [
    draw(c, "FlyingSlig_Idle", hit.line[0], hit.line[1] + 20 * (c.half ? 0.5 : 1), {
      layer: c.half ? 14 : 33,
      flip: f.start_direction === 0,
      cycle: patrol(c, "flyslig", p, { x1: t.x1, y1: t.y1, x2: t.x2, y2: t.y2 }),
      lives: true,
    }),
  ];
});

both("Slog", (c) => {
  const { t, f } = c;
  const ae = c.game === "AE";
  const hit = raycastDown(c.lines, t.x1, t.y1, t.y1 + 24, ae ? FLOOR : planeTypes(c.half, FLOOR));
  const x = t.x1 + (ae ? stackOffset(c) : 0);
  const y = hit ?? t.y1;
  const rgb = ae ? [127, 127, 127] : AO_YARDS_TINT(c, [48, 48, 48], [127, 127, 127]);
  const asleep = f.asleep === 1;
  const yOff = ae ? (c.half ? 2 : 1) : c.yOff;
  return [
    draw(c, asleep ? "Slog_Sleeping" : "Slog_Idle", x, y, {
      yOff,
      layer: ae ? 34 : c.half ? 15 : 34,
      flip: f.start_direction === 0,
      rgb,
      cycle: asleep
        ? brain(c, "slogSleep", false, { off: [x - t.x1, yOff] })
        : brain(c, "slog", false, { seen: inCamera(c.geo, x, y) }),
      lives: { off: [x - t.x1, yOff], half: !ae && c.half },
    }),
  ];
});

both("Scrab", (c) => {
  const { t, f } = c;
  const ae = c.game === "AE";
  let x = t.x1 + 12;
  const floor = (lines) => raycastDown(lines, x, t.y1, t.y1 + 30, planeTypes(c.half, FLOOR));
  // one built before its floor comes to stand on it all the same
  const hit = floor(c.lines) ?? floor(worldLines(c));
  if (hit !== null) x = snapAt(c, x);
  const anim = ae && hit === null ? "Scrab_JumpAndRunToFall" : "Scrab_Idle";
  const rgb = ae ? NE_TINT(c) : [127, 127, 127];
  const p = {
    chance: ae ? f.patrol_type_run_or_walk_chance : f.patrol_type,
    leftMin: f.left_min_delay,
    leftMax: f.left_max_delay,
    rightMin: f.right_min_delay,
    rightMax: f.right_max_delay,
  };
  return [
    draw(c, anim, x, hit ?? t.y1, {
      rgb,
      cycle: hit === null ? null : patrol(c, "scrab", p, { x, y: t.y1 }),
      lives: true,
    }),
  ];
});

// where Exoddus builds a Paramite hidden until it drops from its web: twenty units up, or a grid
// to a side, by its entrance
const hiddenAt = (c) => {
  const grid = c.half ? 13 : 25;
  return { 2: [0, -20], 3: [-grid, 0], 4: [grid, 0] }[c.f.entrance_type] ?? [0, 0];
};
both("Paramite", (c) => {
  const { t, f } = c;
  const ae = c.game === "AE";
  const hidden = ae && f.entrance_type >= 2;
  const [dx, dy] = hidden ? hiddenAt(c) : [0, 0];
  let x = (ae ? t.x1 + 12 : t.x1) + dx;
  const top = t.y1 + dy;
  const hit = raycastDown(c.lines, x, top, top + 24, ae ? planeTypes(c.half, FLOOR) : FLOOR);
  if (ae || f.enter_from_web === 1) x = snapAt(c, x);
  const y = hit ?? top;
  // one with no brain pants all the same, where its point lies in the camera
  const waits = { kind: "panting", game: c.game, seen: inCamera(c.geo, x, y) };
  if (hidden) {
    const cycle = { ...waits, free: true };
    const lives = { art: "Paramite_Idle" };
    return [draw(c, null, x, y, { yOff: 0, flip: f.entrance_type === 4, cycle, lives })];
  }
  const patrol = ae ? f.entrance_type === 0 : f.enter_from_web === 0;
  const paces = { ...brain(c, "paramite", false, { geo: c.geo }), world: worldOf(c, { x, y }) };
  return [
    draw(c, "Paramite_Idle", x + stackOffset(c), y, {
      rgb: [105, 105, 105],
      cycle: patrol ? paces : waits,
      lives: { off: [stackOffset(c), c.yOff] },
    }),
  ];
});

// the web a paramite drops down: one segment tiled along the track line
rule("AE", "ParamiteWebLine", (c) => {
  const { t } = c;
  const hit = raycastDiag(c.lines, t.x1, t.y1, t.x1 + 20, t.y1 + 20, TRACK);
  if (!hit) return [];
  const [lx, ly1, , ly2] = hit.line;
  const camTop = Math.floor(t.y1 / c.geo.worldH) * c.geo.worldH + c.geo.winY;
  const top = Math.max(Math.min(ly1, ly2), camTop);
  const bottom = Math.min(Math.max(ly1, ly2), camTop + 240);
  const s = c.half ? 0.7 : 1;
  const p = { speed: c.half ? 1 : 2, length: bottom - top };
  return [
    draw(c, "ChantOrb_Particle", lx, top, {
      scale: 0.3,
      layer: c.half ? 5 : 24,
      rgb: [100, 100, 100],
      blend: 1,
      cycle: brain(c, "webFlare", false, p),
      apart: true, // the line stays where it hangs while its flare runs
    }),
    draw(c, "ParamiteWeb", lx, bottom, {
      scale: s,
      layer: c.half ? 5 : 24,
      rgb: c.half ? [50, 50, 200] : [10, 10, 10],
      copy: true,
      tile: { top, bottom, step: c.half ? 7 : 15 },
    }),
  ];
});

// a camera's Fleeches roll on one cursor into the dice, which stands at the place of the first its
// list holds as it builds them: the byte each hanging one takes as it is built, where the cursor
// stands for the first on patrol, how many asleep roll once after this one and before the next on
// patrol, and those others on patrol, each with whether it updates first
const hangs = (o) => o.fields?.hanging === 1;
const patrols = (o) => !hangs(o) && o.fields?.asleep !== 1;
function fleechDice(c, alone) {
  const cell = (o) => filedCell(o, c.path, c.geo, c.game);
  const here = cell(c.t);
  const listed = c.path.tlvs
    .map((o, index) => ({ o, index }))
    .filter(({ o }) => o.name === "Fleech" && cell(o) === here);
  const hung = listed.filter(({ o }) => hangs(o));
  const start = listed[0].index;
  const on = listed.map(({ o }) => patrols(o));
  const own = listed.findIndex(({ o }) => o === c.t);
  let asleep = 0;
  while (on[own + 1 + asleep] === false) asleep++;
  const beside = ({ o, index }) => {
    const of = { ...c, t: o, f: o.fields || {}, index, half: onBackgroundPlane(c.game, o) };
    return { rec: fleech(of, true)[0], first: index < c.index };
  };
  return {
    roll: (start + hung.findIndex(({ o }) => o === c.t)) & 255,
    cursor: (start + hung.length + Math.max(on.indexOf(true), 0)) & 255,
    asleep,
    pack: alone ? [] : listed.filter(({ o }) => o !== c.t && patrols(o)).map(beside),
  };
}

function fleech(c, alone = false) {
  const { t, f } = c;
  // its floor is the one under its record's corner as it is built, and it stands on its grid after
  const floors = planeTypes(c.half, FLOOR);
  const stood = raycast(c.lines, t.x1, t.y1, t.x1, t.y1 + 24, floors);
  const spawnX = snapAt(c, t.x1);
  const off = [stackOffset(c), 0];
  let x = spawnX + off[0];
  let y = stood?.y ?? t.y1;
  let anim = f.asleep === 1 ? "Fleech_Sleeping" : "Fleech_Idle";
  let cycle = null;
  if (f.hanging === 1) {
    anim = "Fleech_SleepingWithTongue";
    x = mid(t);
    y += t.y2 - t.y1;
    cycle = brain(c, "fleechHang", false, {
      off,
      roll: fleechDice(c, true).roll,
      hoist: [mid(t), t.y1],
    });
  } else if (f.asleep === 1) cycle = brain(c, "fleechSleep", false, { off });
  else {
    const { cursor, pack, asleep } = fleechDice(c, alone);
    const p = {
      goesToSleep: f.goes_to_sleep === 1,
      increaser: f.attack_anger_increaser + 2,
      range: (f.patrol_range || 0) * (c.half ? 13 : 25),
      off,
      cursor,
      pack,
      asleep,
    };
    cycle = patrol(c, "fleech", p, { x: spawnX, y, line: stood?.line ?? null });
  }
  return [
    draw(c, anim, x, y, {
      layer: c.half ? 15 : 34,
      flip: f.start_direction === 0,
      rgb: NE_TINT(c),
      cycle,
      lives: { off },
    }),
  ];
}
rule("AE", "Fleech", (c) => fleech(c));

rule("AE", "Slurg", (c) => {
  const { t, f } = c;
  const x = mid(t) + stackOffset({ ...c, half: false });
  const hit = raycastDown(c.lines, x, t.y1, t.y1 + 24, planeTypes(c.half, FLOOR));
  const p = { delay: f.time_until_turning_around, right: f.start_direction === 1 };
  // the half-scale slurg keeps a full-size sprite on the half layer
  return [
    draw(c, "Slurg_Move", x, hit ?? t.y1, {
      scale: 1,
      layer: c.half ? 14 : 33,
      rgb: [102, 127, 118],
      cycle: patrol(c, "slurg", p, { x: mid(t), y: t.y1 }),
      lives: { off: [x - mid(t), 0] },
    }),
  ];
});

rule("AE", "Greeter", (c) => {
  const { t, f } = c;
  const s = c.half ? 0.5 : 1;
  const x = mid(t);
  const hit = raycastDown(c.lines, x, t.y1, t.y1 + 24, planeTypes(c.half, FLOOR));
  const y = hit ?? t.y1;
  const flip = f.start_direction === 0;
  // the three records run one brain, each reading its own part of it
  const part = (name) => patrol(c, "greeter", { part: name, flip }, { x, y: t.y1 });
  return [
    draw(c, "Greeter_Moving", x, y, {
      layer: c.half ? 14 : 33,
      flip,
      cycle: part("body"),
      lives: true,
    }),
    draw(c, "MotionDetector_Flare", x, y - 20 * s, {
      scale: s,
      layer: 36,
      rgb: [64, 0, 0],
      blend: 1,
      cycle: part("flare"),
    }),
    draw(c, "MotionDetector_Laser", x, y, { scale: s, layer: 36, blend: 1, cycle: part("laser") }),
  ];
});

rule("AO", "Bat", (c) => {
  const { t, f } = c;
  const hit = raycastDiag(c.lines, t.x1, t.y1, t.x2, t.y2, TRACK);
  if (!hit) return [];
  const p = { wait: f.ticks_before_moving, speed: f.speed / 256 };
  return [
    draw(c, "Bat", hit.line[0], hit.line[1], {
      layer: c.half ? 6 : 25,
      cycle: patrol(c, "bat", p, { x1: t.x1, y1: t.y1, x2: t.x2, y2: t.y2 }),
    }),
  ];
});

// the flies hover about the hint's point, on the screen it lies in, and spell
// its message at Abe's chant
rule("AO", "HintFly", (c) => {
  const { t, geo } = c;
  const p = {
    screen: [
      Math.floor(t.x1 / geo.worldW) * geo.worldW + geo.winX,
      Math.floor(t.y1 / geo.worldH) * geo.worldH + geo.winY,
    ],
    words: hintWords(c.data, t, c.path),
    spelling: hintSpelling(c.data),
  };
  return [draw(c, null, t.x1, t.y1, { cycle: brain(c, "hintfly", false, p), yOff: 0 })];
});

// an LCD screen scrolls its messages in the game's font, by the lcd brain; one
// whose fixed message and whole random range are blank runs dark and draws
// nothing
rule("AO", "LCDScreen", lcdScreen);
rule("AE", "LCD", lcdScreen);
function lcdScreen(c) {
  const table = lcdMessages(c.data, c.path);
  if (!table || !c.font) return [];
  const { t, f } = c;
  const p = {
    x1: t.x1,
    x2: t.x2,
    y: midY(t) - 7,
    font: c.font,
    table,
    fixed1: f.message_1_id ?? 0,
    fixed2: f.message_2_id ?? null,
    sw: f.toggle_message_switch_id ?? 0,
    pool: [f.random_message_min_id ?? 0, f.random_message_max_id ?? 0],
  };
  if (lcdIds(p).every((id) => !table[id])) return [];
  const layer = c.game === "AO" ? 22 : 24;
  return [draw(c, null, t.x1, midY(t), { yOff: 0, layer, cycle: brain(c, "lcd", false, p) })];
}

// a tally board counts as a fresh game does, nobody rescued and nobody killed.
// The one object that writes a counter on loading, the Stockyards entrance's
// KillUnsavedMuds, counts its kills for a board on its own screen
const KILL_UNSAVED = 28;
const pad = (n, width, fill) => String(n).padStart(width, fill);
both("LCDStatusBoard", tallyBoard);
function tallyBoard(c) {
  const { t, f } = c;
  if (!c.font || f.hide_board) return [];
  let lines;
  if (c.game === "AO") {
    const cell = tlvCell(t, c.path, c.geo);
    const killed = c.path.tlvs.some(
      (o) => o.name === "KillUnsavedMuds" && tlvCell(o, c.path, c.geo) === cell,
    )
      ? KILL_UNSAVED
      : 0;
    lines = [AO_MUDOKONS - killed, killed, 0].map((n) => pad(n, 2, "0"));
  } else {
    const inLevel = AE_MUDOKONS_IN_LEVEL[c.lvl.id] ?? 0;
    lines = [inLevel, f.number_of_mudokons ?? 0, 0, 0].map((n) => pad(n, 3, " "));
  }
  const p = { x1: t.x1, y1: t.y1, font: c.font, lines, edge: TALLY_EDGE[c.game] };
  return [draw(c, null, t.x1, t.y1, { yOff: 0, layer: 22, cycle: brain(c, "tally", false, p) })];
}
rule("AO", "Honey", (c) => [
  draw(c, "Honey", c.t.x1 + trunc((c.t.x2 - c.t.x1) / 2), c.t.y1 + 24, {
    scale: 1,
    layer: 27,
    rgb: [128, 128, 128],
  }),
]);

// what sends a screen's bees out: a honey sack, over the first drip target its camera lists, and a
// hole, which a ball lying over its corner stops and one that sends them after Abe never does here
const FP = 65536;
const AFTER_ABE = 1;
const UP_TRACK = 2;
const MAKERS = {
  HoneySack: (c, t, beside) => {
    const target = beside.find((o) => o.name === "HoneyDripTarget");
    return {
      hangs: true,
      x: t.x1,
      y: t.y1,
      scale: onBackgroundPlane(c.game, t) ? 0.5 : 1,
      bees: 5,
      speed: 0,
      drip: target ? [target.x1, target.y1] : null,
    };
  },
  Bees: (c, { x1: x, y1: y, fields: f }) => {
    return { hangs: true, x, y, scale: 1, bees: f.amount_of_bees, speed: 0, drip: null };
  },
  BeeSwarmHole: (c, t, beside) => {
    const { x1, y1, x2, y2, fields: f } = t;
    const ray = [x1, y1, x2, y2].map((v) => v * FP);
    return {
      x: x1,
      y: y1,
      scale: 1,
      bees: f.bees_amount,
      speed: (f.speed & 0xffff) * 256,
      rect: [x1, y1, x2, y2],
      interval: f.start_interval & 0xffff,
      track: f.movement_type === UP_TRACK ? raycastFixed(worldLines(c), ...ray, TRACK) : null,
      stopped: f.movement_type === AFTER_ABE || beside.some((o) => plugs(c, o, x1, y1)),
    };
  },
};
function plugs(c, t, x, y) {
  if (t.name !== "RollingBall") return false;
  const half = onBackgroundPlane(c.game, t);
  const index = c.path.tlvs.indexOf(t);
  const [r] = rules.AO.RollingBall({ ...c, t, f: t.fields || {}, index, half });
  const frame = c.anims[r.anim].frames[r.frame];
  return rectsMeet(boundingRect(frame, r.x, r.y - c.yOff, r.scale, r.flip), [x, y, x, y]);
}
// those of one screen run one brain between them, each record a copy from the first's seed
function bees(c) {
  const { cam, win } = builtBy(c);
  const beside = filedBy(c)(cam.x, cam.y);
  const makers = beside.filter((t) => t.name in MAKERS);
  const p = {
    makers: makers.map((t) => MAKERS[t.name](c, t, beside)),
    own: makers.indexOf(c.t),
    lines: worldLines(c),
    links: c.links,
    win,
    cam,
    lift: c.yOff,
  };
  return { ...brain(c, "bees", false, p), seed: c.path.tlvs.indexOf(makers[0]) & 255 };
}
rule("AO", "HoneySack", (c) => {
  const { t } = c;
  if (!inCamera(c.geo, t.x1, t.y1)) return []; // gone on its first update
  const held = builtBy(c);
  return [draw(c, "HoneySack_Hanging", t.x1, t.y1, { layer: 33, cycle: bees(c), held })];
});
// a bee is no part of its hole or its nest
const beesAlone = (c) => [draw(c, null, c.t.x1, c.t.y1, { cycle: { ...bees(c), free: true } })];
rule("AO", "BeeSwarmHole", beesAlone);
rule("AO", "Bees", beesAlone);
