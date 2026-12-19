import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { ownSheet, recordSheets, spriteDraws, spriteTypes } from "../../public/js/rules/sprites.js";
import { setMessages } from "../../public/js/model/messages.js";
import { ASKS, brainAt, resolveEffects, resolveRecord } from "../../public/js/engine/motion.js";
import { raycast } from "../../public/js/engine/collide.js";
import { filedCell } from "../../public/js/model/model.js";
import { cameraOf, frameRect } from "../../public/js/painter/placement.js";
import {
  GAMES,
  PATROL_MINUTE,
  allRecords,
  data,
  pub,
  recordAt,
  recordsAt,
  sheets,
} from "./spriterecords.js";

// the models' runs of the falling items the games place, a file tools/fallingitem_trace.py writes
const ITEMS = JSON.parse(
  readFileSync(new URL("../fixtures/fallingitem-runs.json", import.meta.url), "utf8"),
);

// the sprite-drawing types the rules cover, pinned so a rule going missing
// shows up as a count rather than as blank screens
const SPRITE_TYPES = { AO: 47, AE: 50 };

// a brain's cycle has no period, since it rolls dice; two hundred seconds of
// it is long past the longest timer and holds every break and turn
const BRAIN_WINDOW = 6000;
// brains none of whose placed records changes its animation or place, or gives anything off
const UNCHANGING = new Set([
  "AO fallingItem false AO_FallingRock_Falling", // Oddysee's rocks, none on the always-on switch
  "AO well false null", // the one Oddysee well with leaves and no art, each lost above its screen
]);
const unchanging = (r) =>
  UNCHANGING.has(`${r.cycle.game} ${r.cycle.brain} ${r.cycle.emo} ${r.anim}`);
function brainAnims(r, set) {
  const names = new Set();
  let moved = false;
  for (let t = 0; t <= BRAIN_WINDOW; t++) {
    for (const e of resolveEffects(r, set, t)) {
      assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y), `${r.anim} effect at ${t}`);
      if (e.kind === "sprite") names.add(e.name);
      if (e.kind === "text") names.text = true;
      moved = true;
    }
    const shown = resolveRecord(r, set, t);
    if (!shown) continue; // a brain may hide its record for a spell

    assert.ok(shown.frame >= 0 && shown.frame < shown.anim.frames.length, `${r.anim} at ${t}`);
    assert.ok(Number.isFinite(shown.x) && Number.isFinite(shown.y), `${r.anim} place at ${t}`);
    names.add(shown.name);
    if (shown.x !== r.x || shown.y !== r.y) moved = true;
  }
  // a brain that tests the frame it is drawn in may never pass one
  if (r.anim === null)
    assert.equal(
      moved,
      !unchanging(r),
      `an effect-only record gives something off exactly where it is not listed as unchanging`,
    );
  else if (!brainAt(r, set, 1).seen) assert.ok(names.size > 0, `${r.anim} is never shown`);
  names.moved = moved;
  return names;
}

// what a record shows and gives off, every cycle resolved as the painter
// resolves it; swept once a game for the tests that read it
function reachOf(r, set) {
  if (r.cycle?.kind === "brain") return brainAnims(r, set);
  const names = new Set(r.anim ? [r.anim] : []);
  if (r.cycle)
    for (let t = 0; t <= BRAIN_WINDOW; t++) {
      const shown = resolveRecord(r, set, t);
      if (shown) names.add(shown.name);
    }
  return names;
}
const swept = {};
const sweep = (g) =>
  (swept[g] ??= allRecords(g).map((x) => ({ ...x, reach: reachOf(x.r, sheets[g]) })));

// the one-shot animations a record is meant to stand on, parked
const ONE_SHOTS = new Set();

// animations the rules reach only from a state an edit puts an object in
const EDIT_REACHED = new Set([
  "AO_FallingRock_Waiting", // an Oddysee rock whose switch is set to the always-on id
  "CrawlingSlig_Idle", // a crawling slig whose state is set awake
  "Explosion_Rock", // the debris of an Oddysee rock set on the always-on id
  "FallingMeat_Falling", // a slab of meat moved down to hang into its screen
  "Scrab_JumpAndRunToFall", // a scrab whose scale leaves it no floor
  "Slig_ReloadGun", // an Oddysee slig turned to face a wall, standing past its reload timer
  "Slig_ReloadGun@StockYardsSlig",
]);

// animations the sheets carry before the rule or brain that draws them is
// written; one leaves its game's list with the code that draws it
const SHIPPED_AHEAD = {
  AO: new Set([
    "Bee_Swarm", // a honey sack's swarm and the bee hole's
    "DeathFlare_2", // a sling Mudokon appearing
    "Honey_Drip", // a hanging honey sack
    "Mudokon_Sling_Idle", // a sling Mudokon
    "Mudokon_Sling_Speak",
    "Mudokon_Walk", // the F1 P2 lift Mudokon walking in
    "Mudokon_WalkBegin",
    "ObjectShadow", // a creature's drop shadow
    "Scrab_AO_ToFall", // a scrab walking off its line's end
    "Security_Claw_Upper_NoRotation", // a claw carrying motion detectors
    "Slig_Running", // the F1 P2 slig running off its screen
    "Slig_StandToRun",
  ]),
  AE: new Set([
    "ChantOrb_Particle", // the flare running down a web line
    "Fleech_DeathByFalling", // a fleech dying of a fall of over 300 units
    "Lever_Pull_Left", // a lever an angry worker pulls
    "Lever_Pull_Release_Left",
    "Lever_Pull_Release_Right",
    "Lever_Pull_Right",
    "Mudokon_LeverUse", // an angry worker at its lever
    "Mudokon_Speak3@WiredMud", // a wired Mudokon laughing
    "Mudokon_SpeakFart@WiredMud",
    "Mudokon_TurnWheel", // an angry worker at its wheel
    "Mudokon_TurnWheelBegin",
    "ObjectShadow", // a creature's drop shadow
    "Scrab_Landing", // a scrab landing from a fall
    "SlapLock_Shaking", // a slap lock holding its ghost
    "Status_Light_Green", // a status light whose switch is on
    "Work_Wheel_Turning", // a wheel an angry worker turns
  ]),
};

test("every record names an animation the sidecar carries, and every sidecar animation is drawn", () => {
  for (const g of GAMES) {
    const used = new Set();
    for (const { r, reach } of sweep(g)) {
      // an effect-only object draws no sprite of its own
      if (r.anim !== null)
        assert.ok(
          sheets[g].anims[r.anim],
          `${g}: ${r.anim} is drawn but not in sprites_${g.toLowerCase()}.json`,
        );
      for (const n of reach) used.add(n);
    }
    for (const n of Object.keys(sheets[g].anims))
      assert.ok(
        used.has(n) || EDIT_REACHED.has(n) || SHIPPED_AHEAD[g].has(n),
        `${g}: ${n} is shipped but nothing draws it`,
      );
    for (const n of SHIPPED_AHEAD[g]) {
      assert.ok(
        sheets[g].anims[n],
        `${g}: ${n} is listed as shipped ahead but the sidecar lacks it`,
      );
      assert.ok(!used.has(n), `${g}: ${n} is drawn, so it leaves SHIPPED_AHEAD`);
    }
  }
});

// a rule or a brain names an animation by its string, and a name no sidecar
// carries draws nothing with no marker to show for it; a name built from parts
// is reached by the brain sweep instead
test("every animation name written whole into the viewer's modules is on a sidecar", () => {
  const dir = new URL("../../public/js/", import.meta.url);
  const carried = (name) =>
    GAMES.some((g) =>
      Object.keys(sheets[g].anims).some((k) => k === name || k.startsWith(name + "@")),
    );
  let seen = 0;
  for (const m of readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".js"))) {
    const src = readFileSync(new URL(m, dir), "utf8");
    for (const [, name] of src.matchAll(/"([A-Z][A-Za-z0-9]*_[A-Za-z0-9_@]+)"/g)) {
      seen++;
      assert.ok(carried(name), `${m} names ${name}, which no sidecar carries`);
    }
  }
  assert.ok(seen > 100, `${seen} names swept`);
});

test("the rules cover the pinned number of types per game", () => {
  for (const g of GAMES) assert.equal(spriteTypes(g).length, SPRITE_TYPES[g], g);
});

test("records are well-formed: finite anchors, the engine's scales and layers, a colour and a frame", () => {
  for (const g of GAMES)
    for (const { t, r } of allRecords(g)) {
      const where = `${g} ${t.name}@${t.x1},${t.y1}`;
      assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y), `${where} anchor`);
      assert.ok(r.scale > 0 && r.scale <= 1, `${where} scale ${r.scale}`);
      assert.ok(
        Number.isInteger(r.layer) && r.layer >= 1 && r.layer <= 39,
        `${where} layer ${r.layer}`,
      );
      assert.equal(r.rgb.length, 3, `${where} rgb`);
      if (r.anim === null)
        assert.ok(
          r.cycle?.kind === "brain" || r.cycle?.kind in ASKS || r.lives?.art in sheets[g].anims,
          `${where} draws nothing, does nothing and is no body`,
        );
      else assert.ok(r.frame < sheets[g].anims[r.anim].frames.length, `${where} start frame`);
      if (r.tile) assert.ok(r.tile.top <= r.tile.bottom && r.tile.step > 0, `${where} tile`);
    }
});

test("every frame a sidecar names sits on a listed sheet, an animation's frames all on one", () => {
  for (const g of GAMES) {
    for (const [name, a] of Object.entries(sheets[g].anims)) {
      assert.ok(a.fps >= 1 && a.frames.length >= 1, `${g} ${name}`);
      assert.ok(a.loop_start >= 0 && a.loop_start < a.frames.length, `${g} ${name} loop start`);
      for (const f of a.frames)
        assert.ok(
          Object.hasOwn(sheets[g].sheets, f[0]) && f[3] > 0 && f[4] > 0,
          `${g} ${name} frame`,
        );
      assert.equal(new Set(a.frames.map((f) => f[0])).size, 1, `${g} ${name} sheets`);
    }
  }
});

// a path asks for its records' sheets alone, so what a record shows or gives off
// has to lie on them
test("a record draws only from its own animation's sheet, and with a brain the shared ones", () => {
  for (const g of GAMES) {
    const set = sheets[g];
    for (const s of set.shared) assert.ok(Object.hasOwn(set.sheets, s), `${g} shares ${s}`);
    for (const { lvl, path, t, r, reach } of sweep(g)) {
      const where = `${g} ${lvl.short} P${path.id} ${t.name}`;
      const asks = new Set(recordSheets(set, [r]));
      for (const n of reach) {
        const on = set.anims[n].frames[0][0];
        assert.ok(
          asks.has(on),
          `${where}: ${n} lies on the ${on} sheet, which it does not ask for`,
        );
      }
      if (reach.text) assert.ok(asks.has(set.font.sheet), `${where}: its text needs the font`);
      if (r.anim === null)
        assert.ok(
          r.cycle?.kind === "brain" || r.cycle?.kind in ASKS || r.lives?.art in set.anims,
          `${where}: a record with no animation runs a brain, asks with none or is an unseen body`,
        );
    }
  }
});

test("a path asks for the shared sheets only where one of its records runs a brain", () => {
  for (const g of GAMES) {
    const set = sheets[g];
    const byPath = new Map();
    for (const { path, r } of sweep(g)) byPath.set(path, [...(byPath.get(path) ?? []), r]);
    let brainless = 0;
    for (const recs of byPath.values()) {
      if (recs.some((r) => r.cycle?.kind === "brain")) continue;
      brainless++;
      const asks = recordSheets(set, recs);
      for (const k of set.shared)
        assert.ok(!asks.includes(k), `${g}: a path with no brain asks for ${k}`);
    }
    assert.ok(brainless > 0, `${g} has a path with records and no brain`);
  }
});

test("a record with no animation of its own names the sheet its brain draws from, and one with no brain none", () => {
  for (const g of GAMES) {
    const set = sheets[g];
    for (const { t, r } of sweep(g)) {
      if (r.anim !== null) continue;
      const want = { lcd: set.font.sheet, tally: set.font.sheet, zzz: null }[r.cycle?.brain];
      const own = ownSheet(set, r);
      if (r.cycle?.kind !== "brain") {
        assert.equal(own, null, `${g} ${t.name} asks as ${r.cycle?.kind}`);
        continue;
      }
      if (r.cycle.brain === "hintfly")
        assert.equal(own, set.anims.HintFly.frames[0][0], `${g} ${t.name}`);
      else if (r.cycle.brain === "well")
        assert.equal(own, set.anims.Well_Leaf.frames[0][0], `${g} ${t.name}`);
      else assert.equal(own, want, `${g} ${t.name} runs ${r.cycle.brain}`);
    }
  }
});

test("every hint fly is handed the corner of the screen its point lies in", () => {
  const { worldW, worldH, winX, winY, visW, visH } = data.AO.geometry;
  let flies = 0;
  for (const lvl of data.AO.levels)
    for (const path of lvl.paths)
      for (const t of path.tlvs.filter((o) => o.name === "HintFly")) {
        const [r] = spriteDraws(data.AO, lvl, path, t, sheets.AO);
        const [sx, sy] = r.cycle.p.screen;
        assert.deepEqual([sx % worldW, sy % worldH], [winX, winY], `${lvl.short} P${path.id}`);
        assert.ok(t.x1 >= sx && t.x1 < sx + visW && t.y1 >= sy && t.y1 < sy + visH);
        flies++;
      }
  assert.equal(flies, 28);
});

test("every hint fly is handed the words of its message, each letter its dots", () => {
  const messages = pub("messages_ao.json");
  setMessages({ AO: messages });
  try {
    let flies = 0;
    for (const lvl of data.AO.levels)
      for (const path of lvl.paths)
        for (const t of path.tlvs.filter((o) => o.name === "HintFly")) {
          const [r] = spriteDraws(data.AO, lvl, path, t, sheets.AO);
          const text = messages.hintfly[t.fields.message_id];
          assert.deepEqual(
            r.cycle.p.words.map((word) => word.length),
            text.split(" ").map((word) => word.length),
            text,
          );
          for (const letter of r.cycle.p.words.flat()) assert.ok(letter.length > 0, text);
          flies++;
        }
    assert.equal(flies, 28);
  } finally {
    setMessages(null);
  }
});

test("every hint fly is handed the numbers of its own its release spells by, the base's none", () => {
  setMessages({ AO: pub("messages_ao.json") });
  try {
    const own = { letter: 19, hold: 75 };
    for (const [release, want] of [
      [undefined, null],
      [{ messages: { spelling: own } }, own],
    ]) {
      const G = { ...data.AO, release };
      let flies = 0;
      for (const lvl of G.levels)
        for (const path of lvl.paths)
          for (const t of path.tlvs.filter((o) => o.name === "HintFly")) {
            assert.equal(spriteDraws(G, lvl, path, t, sheets.AO)[0].cycle.p.spelling, want);
            flies++;
          }
      assert.equal(flies, 28);
    }
  } finally {
    setMessages(null);
  }
});

test("the LCD font names a listed sheet and its glyphs sit inside it, the gap and the space first", () => {
  for (const g of GAMES) {
    const f = sheets[g].font;
    assert.ok(Object.hasOwn(sheets[g].sheets, f.sheet), `${g} font sheet`);
    assert.equal(f.glyphs.length, 157, `${g} glyph count`);
    for (const [x, y, w, h] of f.glyphs) assert.ok(x + w <= f.w && y + h <= f.h, `${g} glyph`);
    const [gap, space] = f.glyphs;
    assert.ok(
      gap[2] > 0 && gap[3] === 0 && space[2] > gap[2] && space[3] === 0,
      `${g} gap and space`,
    );
  }
});

test("a record that draws resolves at every tick of its cycle to a frame of a shipped animation", () => {
  for (const g of GAMES) {
    const set = sheets[g];
    const cycles = new Map();
    for (const { r } of allRecords(g))
      if (r.cycle && r.anim !== null && !cycles.has(r.cycle.kind)) cycles.set(r.cycle.kind, r);
    for (const [kind, r] of cycles)
      for (const tick of [0, 1, 2, 11, 12, 13, 59, 60, 61, 255, 256, 1000]) {
        const shown = resolveRecord(r, set, tick);
        assert.ok(shown, `${g} ${kind} at ${tick}`);
        assert.ok(
          shown.frame >= 0 && shown.frame < shown.anim.frames.length,
          `${g} ${kind} frame at ${tick}`,
        );
        assert.ok(
          Number.isFinite(shown.x) && Number.isFinite(shown.y),
          `${g} ${kind} place at ${tick}`,
        );
      }
  }
});

// placements read off the decomp by hand, pinned so a rule edit cannot drift them
test("nothing parks: every record whose animation does not loop is frozen on purpose, cycles, or is a listed one-shot", () => {
  for (const g of GAMES)
    for (const { t, r } of allRecords(g)) {
      const a = sheets[g].anims[r.anim];
      if (!a || a.loop || a.frames.length <= 1 || r.frozen || r.cycle) continue;
      assert.ok(ONE_SHOTS.has(r.anim), `${g} ${t.name} parks on ${r.anim}`);
    }
});

test("brains: every brain runs on the sidecar's animations and keeps moving", () => {
  for (const g of GAMES) {
    const set = sheets[g];
    const moves = new Map();
    for (const { r } of allRecords(g)) {
      if (r.cycle?.kind !== "brain") continue;
      const key = `${r.cycle.brain} ${r.cycle.emo} ${r.anim}`;
      if (moves.get(key)) continue;
      const names = brainAnims(r, set);
      moves.set(key, names.size > 1 || names.moved);
      for (const n of names)
        assert.ok(set.anims[n], `${g} ${key} reaches ${n}, which the sidecar lacks`);
    }
    assert.ok(moves.size > 0, `${g} has brains`);
    for (const [key, moved] of moves)
      assert.ok(
        moved !== UNCHANGING.has(`${g} ${key}`),
        moved
          ? `${g} ${key} moves, so it leaves UNCHANGING`
          : `${g} ${key} never changes animation or place`,
      );
  }
});

test("pinned placements: a Mines slig sleeps snapped on its floor, a Rupture Farms mudokon scrubs where its diagonal meets the walkway", () => {
  const ae = data.AE;
  const mi = ae.levels.find((l) => l.short === "MI");
  const p1 = mi.paths.find((p) => p.id === 1);
  const slig = p1.tlvs.find((t) => t.name === "Slig");
  assert.equal(slig.fields.start_state, 2, "the first slig of the Mines is placed asleep");
  const [r] = spriteDraws(ae, mi, p1, slig, sheets.AE);
  assert.equal(r.anim, "Slig_Sleeping");
  assert.equal(r.x, 1412); // 1400 snapped to the Exoddus grid, whose squares sit at 12 + 25k
  assert.ok(r.y > slig.y1 && r.y <= slig.y1 + 24, "the floor is within the raycast");
  assert.deepEqual(r.rgb, [102, 127, 118]);
  assert.equal(r.layer, 33);
  const ao = data.AO;
  const r1 = ao.levels.find((l) => l.short === "R1");
  const path = r1.paths.find((p) => p.tlvs.some((t) => t.name === "Mudokon" && t.fields.job === 0));
  const mud = path.tlvs.find((t) => t.name === "Mudokon" && t.fields.job === 0);
  const [m] = spriteDraws(ao, r1, path, mud, sheets.AO);
  assert.equal(m.anim, "Mudokon_StandScrubLoop");
  assert.equal(m.x, 6584); // the rect's middle snapped to the Oddysee grid
  assert.equal(m.y, 321); // the walkway at 316 plus the base offset
  assert.deepEqual(m.rgb, [87, 103, 67]);
  assert.equal(m.layer, 32);
});

test("sleepers: each sleeps as its record places it, one whose panic or anger switch is the always-on id among them", () => {
  const sleepers = (type, placed, field, drawn) => {
    const count = { on: 0, off: 0 };
    for (const { t, r } of allRecords("AE")) {
      if (t.name !== type || !placed(t.fields)) continue;
      assert.deepEqual([r.anim, r.cycle?.brain ?? null], drawn, `${type} on ${t.fields[field]}`);
      count[t.fields[field] === 1 ? "on" : "off"]++;
    }
    return count;
  };
  assert.deepEqual(
    sleepers("CrawlingSlig", (f) => f.state !== 2, "panic_switch_id", [
      "CrawlingSlig_Snoozing",
      "crawlSleep",
    ]),
    { on: 11, off: 12 },
  );
  assert.deepEqual(
    sleepers("Slog", (f) => f.asleep === 1, "anger_switch_id", ["Slog_Sleeping", "slogSleep"]),
    { on: 1, off: 32 },
  );
});

test("sleepers' Zs: each sleeper's brain is handed the offsets its sprite is rendered at, its stack's across and its game's or its type's down, a Fleech's on patrol as one's asleep, and a crawling Slig's none", () => {
  const across = {};
  for (const g of GAMES)
    for (const { t, r } of allRecords(g)) {
      const brain = r.cycle?.brain;
      if (brain === "crawlSleep") assert.equal(r.cycle.p, null, "a crawling Slig is handed none");
      if (!["sligSleep", "slogSleep", "fleechSleep", "fleechHang", "fleech"].includes(brain))
        continue;
      const [x, y] = r.cycle.p.off;
      const down = g === "AO" ? 5 : t.name === "Slog" ? (r.scale === 1 ? 1 : 2) : 0;
      assert.equal(y, down, `${g} ${t.name} at ${r.scale}`);
      if (t.name === "Slog") assert.equal(r.x - x, t.x1, `${g} Slog at ${t.x1}, ${t.y1}`);
      const counted = (across[`${g} ${brain}`] ??= {});
      counted[x] = (counted[x] ?? 0) + 1;
    }
  assert.deepEqual(across, {
    "AO sligSleep": { 0: 29, 3: 5 },
    "AO slogSleep": { 0: 14 },
    "AE sligSleep": { "-1": 2, 0: 19, 1: 2, 3: 9 },
    "AE slogSleep": { "-6": 1, "-3": 5, "-1": 1, 0: 15, 1: 1, 3: 8, 6: 2 },
    "AE fleechSleep": { "-6": 3, "-1": 1, 0: 15, 1: 2, 2: 2, 3: 13, 6: 1 },
    "AE fleechHang": { "-6": 2, "-3": 10, 0: 27, 2: 1, 3: 19, 6: 3 },
    "AE fleech": { "-6": 5, "-3": 15, "-1": 4, 0: 29, 1: 5, 2: 2, 3: 20, 6: 10 },
  });
  const placed = (...at) => {
    const r = recordAt(...at);
    return [r.x, r.y, r.cycle.p.off];
  };
  assert.deepEqual(placed("AO", "R1", 15, "Slig", 6449, 779), [6462, 796, [3, 5]]);
  assert.deepEqual(placed("AE", "MI", 3, "Slog", 1375, 860), [1376, 882, [1, 2]]);
  assert.deepEqual(placed("AE", "SV", 10, "Slog", 401, 340), [404, 361, [3, 1]]);
  assert.deepEqual(placed("AE", "NE", 4, "Fleech", 1175, 900), [1193, 920, [6, 0]]);
  assert.deepEqual(placed("AE", "NE", 1, "Fleech", 525, 620), [537, 685, [-3, 0]]);
  assert.deepEqual(placed("AE", "SV", 1, "Fleech", 1597, 440), [1590, 460, [3, 0]]);
});

test("Zzz spawners: each breathes over its record's corner on its delay and switch, one in the background smaller and Oddysee's there on the half plane's layer", () => {
  const spawners = (g, type, delay) =>
    allRecords(g)
      .filter(({ t }) => t.name === type)
      .map(({ t, r: { anim, x, y, cycle } }) => {
        assert.deepEqual([anim, x, y, cycle.brain], [null, t.x1, t.y1, "zzz"], type);
        assert.deepEqual(
          [cycle.p.switchId, cycle.p.interval],
          [t.fields.switch_id, t.fields[delay]],
        );
        return `${cycle.p.interval} ${cycle.p.layer} ${cycle.p.scale}`;
      })
      .sort();
  const front = (n) => Array(n).fill("60 39 1");
  const huts = ["22 39 1", "35 39 1", "45 20 0.5", ...front(7)];
  assert.deepEqual(spawners("AO", "SlogHut", "zzz_delay"), huts);
  const exoddus = ["15 39 1", "15 39 1", "60 39 0.5", ...front(4)];
  assert.deepEqual(spawners("AE", "ZzzSpawner", "zzz_interval"), exoddus);
  const behind = (...at) => recordAt(...at).cycle.p;
  const hut = { switchId: 203, interval: 45, layer: 20, scale: 0.5 };
  assert.deepEqual(behind("AO", "D2", 3, "SlogHut", 338, 1190), hut);
  const spot = { switchId: 18, interval: 60, layer: 39, scale: 0.5 };
  assert.deepEqual(behind("AE", "BR", 3, "ZzzSpawner", 2525, 680), spot);
});

test("pinned placements: a rolling ball snaps to the grid, and a lift's two ropes hang where each game hangs them", () => {
  const ao = data.AO;
  const f2 = ao.levels.find((l) => l.short === "F2");
  const balls = f2.paths.flatMap((p) =>
    p.tlvs.filter((t) => t.name === "RollingBall").map((t) => [p, t]),
  );
  assert.deepEqual(
    balls.map(([p, t]) => [t.x1, spriteDraws(ao, f2, p, t, sheets.AO)[0].x]),
    [
      [5677, 5685],
      [284, 290],
    ],
  );
  const ropesOf = (d, lv, x1, y1) => {
    const l = d.levels.find((l) => l.short === lv);
    const [p, t] = l.paths.flatMap((p) =>
      p.tlvs.filter((t) => t.name === "LiftPoint" && t.x1 === x1 && t.y1 === y1).map((t) => [p, t]),
    )[0];
    return spriteDraws(d, l, p, t, sheets[d.id])
      .filter((r) => /Rope/.test(r.anim))
      .sort((a, b) => a.x - b.x)
      .map((r) => [r.x, r.y]);
  };
  // both games: 25 below the lift and the rope's length on, the right-hand one a unit higher
  assert.deepEqual(ropesOf(ao, "R1", 9670, 313), [
    [9696, 366],
    [9719, 365],
  ]);
  assert.deepEqual(ropesOf(data.AE, "MI", 4000, 1500), [
    [4027, 1606],
    [4050, 1605],
  ]);
  for (const g of GAMES)
    for (const { lvl, path, t, r } of allRecords(g))
      if (t.name === "LiftPoint" && r.tile)
        assert.ok(
          r.y >= r.tile.bottom,
          `${g} ${lvl.short} P${path.id} (${t.x1},${t.y1}) rope at ${r.x} ends above its foot`,
        );
});

test("pinned placements: of two start points on one lift shaft in a camera, the first its list reaches builds the lift", () => {
  const lift = (d, lvl, path, t) =>
    spriteDraws(d, lvl, path, t, sheets[d.id]).some((r) => /^LiftPlatform/.test(r.anim));
  const at = (d, lv, pid, x1, y1) => {
    const l = d.levels.find((l) => l.short === lv);
    const p = l.paths.find((p) => p.id === pid);
    return lift(
      d,
      l,
      p,
      p.tlvs.find((t) => t.name === "LiftPoint" && t.x1 === x1 && t.y1 === y1),
    );
  };
  // Mine Run lists its upper start point first, and the game's lift stands there
  assert.deepEqual(
    [at(data.AO, "D1", 7, 6522, 1179), at(data.AO, "D1", 7, 6523, 1259)],
    [true, false],
  );
  assert.deepEqual(
    [at(data.AE, "BA", 5, 3900, 900), at(data.AE, "BA", 5, 3900, 840)],
    [true, false],
  );
  // Exoddus asks the standing lift for the start point's own id, Oddysee does not
  const shaft = (g, lv) => {
    const point = (y1, id) => ({
      name: "LiftPoint",
      x1: 400,
      y1,
      x2: 475,
      y2: y1 + 24,
      fields: { start_point: 1, lift_point_id: id, scale: 0 },
    });
    const path = { id: 1, w: 1, h: 1, cams: [], lines: [], tlvs: [point(300, 1), point(380, 2)] };
    const lvl = data[g].levels.find((l) => l.short === lv);
    return path.tlvs.map((t) => lift(data[g], lvl, path, t));
  };
  assert.deepEqual(shaft("AO", "R1"), [true, false]);
  assert.deepEqual(shaft("AE", "MI"), [true, true]);
  // and no camera of the shipped paths draws two lifts on one shaft
  for (const g of GAMES) {
    const G = data[g].geometry;
    const drawn = new Map();
    for (const { lvl, path, t, r } of allRecords(g)) {
      if (!/^LiftPlatform/.test(r.anim)) continue;
      const k = `${g} ${lvl.short} P${path.id} ${Math.floor(t.x1 / G.worldW)},${Math.floor(t.y1 / G.worldH)}`;
      const xs = drawn.get(k) ?? [];
      assert.ok(!xs.some((x) => Math.abs(x - r.x) < 25), `${k}: a second lift at x ${r.x}`);
      drawn.set(k, [...xs, r.x]);
    }
  }
});

test("pinned placements: a lift shaft with no start point gets its lift at the first stop its path lists, a stop being of the shaft whose lift would stand in its span, in Exoddus of its id too", () => {
  const platform = (r) => /^LiftPlatform/.test(r.anim);
  const bare = (g) =>
    allRecords(g)
      .filter(({ t, r }) => platform(r) && t.fields.start_point !== 1)
      .map(({ lvl, path, t }) => [lvl.short, path.id, t.x1, t.y1]);
  assert.deepEqual(bare("AE"), [
    ["MI", 8, 1750, 460],
    ["BR", 6, 800, 200],
    ["BR", 8, 25, 100],
    ["BR", 13, 425, 100],
  ]);
  assert.deepEqual(bare("AO"), []);
  const shaft = (g, ...stops) => {
    const tlvs = stops.map(([x1, y1, start, id, name = "LiftPoint"]) => ({
      name,
      x1,
      y1,
      x2: x1 + 75,
      y2: y1 + 24,
      fields: { start_point: start, lift_point_id: id, scale: 0 },
    }));
    const path = { id: 1, w: 1, h: 3, cams: [], lines: [], tlvs };
    const lvl = data[g].levels.find((l) => l.short === (g === "AO" ? "R1" : "MI"));
    return tlvs
      .filter((t) => t.name === "LiftPoint")
      .map((t) => spriteDraws(data[g], lvl, path, t, sheets[g]).some(platform));
  };
  for (const g of GAMES) {
    assert.deepEqual(shaft(g, [400, 100, 0, 1], [400, 180, 0, 1]), [true, false]);
    assert.deepEqual(shaft(g, [400, 100, 0, 1, "Hoist"], [400, 180, 0, 1]), [true]);
    assert.deepEqual(shaft(g, [410, 100, 0, 1], [445, 180, 0, 1]), [true, true]);
    assert.deepEqual(shaft(g, [400, 100, 0, 1], [500, 100, 0, 1]), [true, true]);
    assert.deepEqual(shaft(g, [400, 100, 0, 1], [400, 1100, 1, 1]), [false, true]);
  }
  assert.deepEqual(shaft("AO", [400, 100, 0, 1], [400, 180, 0, 2]), [true, false]);
  assert.deepEqual(shaft("AE", [400, 100, 0, 1], [400, 180, 0, 2]), [true, true]);
  assert.deepEqual(shaft("AO", [400, 100, 0, 1], [400, 180, 1, 2]), [false, true]);
  assert.deepEqual(shaft("AE", [400, 100, 0, 1], [400, 180, 1, 2]), [true, true]);
});

test("pinned placements: a slam door is drawn where a fresh game builds it shut, its start against its switch, and one the always-on switch holds open is drawn as nothing", () => {
  // the Boiler Room Revisited's three: one that starts open, one that starts shut on the switch that
  // always reads on, and one that starts shut on a switch that is off
  const drawn = (x, y) => recordsAt("AE", "MI", 6, "SlamDoor", x, y).map((r) => r.anim);
  assert.deepEqual(
    [drawn(2200, 1120), drawn(2000, 1480), drawn(2925, 1360)],
    [[], [], ["Slam_Door_Industrial_Closed"]],
  );
  // a copy of the path with the first on that switch, which shuts a door that starts open
  const lvl = data.AE.levels.find((l) => l.short === "MI");
  const path = structuredClone(lvl.paths.find((p) => p.id === 6));
  const door = path.tlvs.find((t) => t.name === "SlamDoor" && t.x1 === 2200);
  const built = (start_shut, switch_id) => {
    Object.assign(door.fields, { start_shut, switch_id });
    return spriteDraws(data.AE, lvl, path, door, sheets.AE).length;
  };
  assert.deepEqual([built(0, 1), built(2, 0), built(2, 1), built(-1, 7)], [1, 1, 0, 1]);
  const doors = allRecords("AE").filter(({ t }) => t.name === "SlamDoor");
  assert.equal(doors.length, 226);
});

test("pinned placements: a drill is built switched on where a fresh game's reading of its switch is what its starting off is, on at any start word but none, and its rule says so of one its path's first camera builds", () => {
  const lvl = data.AE.levels.find((l) => l.short === "MI");
  const path = structuredClone(lvl.paths.find((p) => p.id === 4));
  const t = path.tlvs.find((o) => o.name === "Drill");
  const built = (start_state_on, switch_id, x = 100, y = 100) => {
    Object.assign(t, { x1: x, y1: y, x2: x + 25, y2: y + 50 });
    Object.assign(t.fields, { start_state_on, switch_id });
    return spriteDraws(data.AE, lvl, path, t, sheets.AE)[0].cycle.p.built;
  };
  assert.deepEqual(
    [built(1, 0), built(1, 5), built(2, 0), built(0, 1)],
    [true, true, true, true],
    "switched on",
  );
  assert.deepEqual([built(0, 0), built(0, 5), built(1, 1), built(2, 1)], Array(4).fill(false));
  const { worldW, worldH } = data.AE.geometry;
  assert.deepEqual(
    [built(1, 0, 100 + worldW), built(1, 0, 100, 100 + worldH)],
    [false, false],
    "built by a camera beside the first or under it",
  );
});

test("a lift at rest holds both its wheels on their first frame", () => {
  for (const g of GAMES) {
    const set = sheets[g];
    const wheels = allRecords(g).filter(({ r }) => /^Lift(Bottom|Top)Wheel_/.test(r.anim));
    assert.ok(
      wheels.some(({ r }) => /^LiftTopWheel_/.test(r.anim)),
      `${g} draws a top wheel`,
    );
    for (const { lvl, path, t, r } of wheels) {
      const at = `${g} ${lvl.short} P${path.id} (${t.x1},${t.y1}) ${r.anim}`;
      assert.ok(set.anims[r.anim].frames.length > 1, `${at} has frames to turn through`);
      for (const tick of [0, 1, 2, 30, 1000])
        assert.equal(resolveRecord(r, set, tick).frame, 0, `${at} at tick ${tick}`);
    }
  }
});

test("pinned placements: each game's first Abe stands on the floor inside his own screen", () => {
  const abeAt = (d, lv, pid) => {
    const l = d.levels.find((l) => l.short === lv);
    const p = l.paths.find((p) => p.id === pid);
    const t = p.tlvs.find((t) => t.name === "AbeStart");
    return [t, spriteDraws(d, l, p, t, sheets[d.id])[0]];
  };
  // Rupture Farms: the rect's top sits above the 120..360 window, the walkway at 314 plus the base offset
  const [aoStart, ao] = abeAt(data.AO, "R1", 15);
  assert.equal(ao.x, aoStart.x1 + 12);
  assert.equal(ao.y, 319);
  // the Mines: the rect's top is the window's own top edge, the floor 200 down
  const [aeStart, ae] = abeAt(data.AE, "MI", 1);
  assert.equal(ae.x, aeStart.x1 + 12);
  assert.equal(ae.y, 1500);
});

test("pinned placements: an Exoddus Mudokon stands aside from the ones its camera built first, a full step even on the half plane", () => {
  // the second of MIP01C06's three, chiselling on the half plane
  const r = recordAt("AE", "MI", 1, "Mudokon", 1697, 1340);
  assert.equal(r.anim, "Mudokon_Chisel");
  assert.equal(r.scale, 0.5);
  assert.equal(r.x, 1717); // the middle 1709 snapped to the half grid at 1714, plus the table's 3 unhalved
});

test("pinned placements: a half-scale Exoddus slig stands aside by the table's step halved and truncated toward zero", () => {
  // the third of MIP10C21's three, asleep on the half plane
  const r = recordAt("AE", "MI", 10, "Slig", 1300, 320);
  assert.equal(r.anim, "Slig_Sleeping");
  assert.equal(r.scale, 0.5);
  assert.equal(r.x, 1299); // 1300 on the half grid, plus the table's -3 halved to -1.5 and truncated to -1
});

test("pinned placements: an Exoddus falling item waits at its rect's top, on the screen of the camera that builds it alone", () => {
  // a PVP05C03 rock and a BWP04C03 crate whose rects start sixteen and nine below their camera's top
  for (const { game, level, path, x, y, waits } of ITEMS.pinned)
    assert.equal(recordAt(game, level, path, "FallingItem", x, y).y, waits[1]);
  // a BWP04C06 crate whose rect starts a unit above that camera, its midpoint inside it
  const r = recordAt("AE", "BW", 4, "FallingItem", 611, 1039);
  assert.equal(r.y, 1039);
  const G = data.AE.geometry;
  const cell = (x, y) => [Math.floor(x / G.worldW), Math.floor(y / G.worldH)];
  assert.deepEqual(cell(r.x, r.y), [1, 3]); // its anchor in BWP04C03's cell
  assert.deepEqual(cell(r.camAt?.x, r.camAt?.y), [1, 4]); // its screen BWP04C06's
});

test("pinned placements: an Exoddus lift or trapdoor at the foot of its screen is drawn there, its point in the cell below", () => {
  const G = data.AE.geometry;
  const cell = (at) => at && [Math.floor(at.x / G.worldW), Math.floor(at.y / G.worldH)];
  // the Mines' first lift, its platform and bottom wheel on MIP01C16 and its top wheel on
  // MIP01C18, at its pulley's own point
  const lift = recordsAt("AE", "MI", 1, "LiftPoint", 4000, 1500)
    .filter((r) => !r.tile)
    .map((r) => [r.anim, cell(r), cell(r.camAt)]);
  assert.deepEqual(lift, [
    ["LiftBottomWheel_Mines", [10, 6], [10, 5]],
    ["LiftPlatform_Mines", [10, 6], [10, 5]],
    ["LiftTopWheel_Mines", [10, 3], null],
  ]);
  // a trapdoor of BRP01C01, closing the floor at its foot
  const trap = recordAt("AE", "BR", 1, "TrapDoor", 525, 460);
  assert.deepEqual(
    [cell(trap), cell(trap.camAt)],
    [
      [1, 2],
      [1, 1],
    ],
  );
});

// a lift's top wheel is drawn by its pulley's point alone, which can lie a screen below the wheel
test("a record's frame shows on the screen it is drawn on wherever it shows on a screen of its path", () => {
  const astray = [];
  for (const g of GAMES) {
    const G = data[g].geometry;
    for (const { lvl, path, t, r } of allRecords(g)) {
      if (!r.anim || r.tile || /^LiftTopWheel_/.test(r.anim)) continue;
      const s = resolveRecord(r, sheets[g], 0);
      if (!s) continue;
      const f = frameRect(s.anim.frames[s.frame], r, s.flip, g === "AE");
      const x = Math.trunc(s.x) + f.x,
        y = Math.trunc(s.y) + f.y;
      const meets = (wx, wy) => x + f.w > wx && x < wx + G.visW && y + f.h > wy && y < wy + G.visH;
      const own = cameraOf(r, s, G);
      if (meets(own.wx, own.wy)) continue;
      const elsewhere = path.cams.some(
        (c) =>
          c.png &&
          meets(
            (c.cell % path.w) * G.worldW + G.winX,
            Math.floor(c.cell / path.w) * G.worldH + G.winY,
          ),
      );
      if (elsewhere)
        astray.push(`${g} ${lvl.short} P${path.id} ${t.name} (${t.x1},${t.y1}) ${r.anim}`);
    }
  }
  assert.deepEqual(astray, []);
});

// where a falling item's brain has it at a tick, drawn there or not, or null
// once it has retired
function itemAt(r, set, tick) {
  const b = brainAt(r, set, tick);
  return b.hidden ? null : { name: b.anim, x: r.x, y: r.y + b.dy };
}

// two rounds of the longest standing art, eight frames at four ticks each
const WAIT_WINDOW = ITEMS.ticks;

test("falling items: each waits at its rect's top, drawn in the frames whose bounding rect reaches the screen of the camera that builds it", () => {
  const placed = { AO: 0, AE: 0 };
  const drawnOn = { AO: {}, AE: {} };
  const blinks = [];
  for (const g of GAMES) {
    const renderOffset = ITEMS.down[g];
    for (const { lvl, path, t, r } of allRecords(g)) {
      if (t.name !== "FallingItem") continue;
      placed[g]++;
      const where = `${g} ${lvl.short} P${path.id} (${t.x1},${t.y1})`;
      const cam = path.cams.find((c) => c.cell === filedCell(t, path, data[g].geometry, g)).name;
      assert.equal(itemAt(r, sheets[g], 1).y, t.y1 + renderOffset, `${where} waits`);
      let drawn = 0;
      const unseen = [];
      for (let tick = 1; tick <= WAIT_WINDOW; tick++) {
        if (itemAt(r, sheets[g], tick).y !== r.y) continue;
        const s = resolveRecord(r, sheets[g], tick);
        if (!s) unseen.push(tick);
        else {
          assert.equal(s.y, t.y1 + renderOffset, `${where} is drawn at ${tick}`);
          drawn++;
        }
      }
      if (drawn) drawnOn[g][cam] = (drawnOn[g][cam] ?? 0) + 1;
      if (drawn && unseen.length) blinks.push([where, unseen]);
    }
  }
  for (const { game, placed: count, screens } of ITEMS.sweep) {
    assert.equal(placed[game], count, game);
    // the rest show nothing while they wait
    assert.deepEqual(drawnOn[game], screens, game);
  }
  // the third frame of an Oddysee rock's standing art ends a unit short of its screen
  assert.deepEqual(
    blinks,
    ITEMS.sweep.flatMap(({ gone }) => gone),
  );
});

// nothing switches the always-on id off and none of these carries a count, so
// each falls for good: in a minute, every one smashes more than once, on a floor
// of its own plane or, where its camera builds one, on a drill in its way,
// throws its debris there, and starts over where it waited
test("falling items: every one on the always-on switch falls, smashes on a floor of its plane or a drill, and starts over", () => {
  const seen = { AO: 0, AE: 0 };
  for (const g of GAMES)
    for (const { lvl, path, t, r } of allRecords(g)) {
      if (t.name !== "FallingItem" || t.fields.switch_id !== 1) continue;
      seen[g]++;
      const where = `${g} ${lvl.short} P${path.id} (${t.x1},${t.y1})`;
      const yOff = r.y - r.cycle.p.y;
      const floor = r.scale === 1 ? [0] : [4];
      let floors = 0,
        stops = 0,
        prev = null;
      for (let tick = 0; tick <= PATROL_MINUTE; tick++) {
        const s = itemAt(r, sheets[g], tick);
        assert.ok(s, `${where} retires at ${tick}`);
        if (prev && s.y < prev.y) {
          const y = prev.y - yOff;
          const hit = raycast(path.lines, prev.x, y - 1, prev.x, y + 1, floor);
          if (hit && hit.y === y) floors++;
          else {
            assert.ok(r.cycle.p.stoppers.length, `${where} stops at ${y} with nothing there`);
            stops++;
          }
          const thrown = brainAt(r, sheets[g], tick - 1).state.fx.filter(
            (p) => p.kind === "burst" && p.born === tick - 1,
          );
          assert.equal(thrown.length, r.cycle.p.debris.length, `${where} smashes at ${tick - 1}`);
          assert.equal(s.y, r.y, `${where} starts over where it waited`);
        }
        prev = s;
      }
      assert.ok(floors > 0 && floors + stops > 1, `${where} smashes ${floors} + ${stops} times`);
    }
  assert.deepEqual(seen, { AO: 3, AE: 23 });
});

test("falling items: the items that hum are the ones the model's constructor leaves humming in Oddysee, the first its screen's camera lists in the two farms, and none of Exoddus's, whose hums no bank keys", () => {
  const hums = (g) =>
    [...allRecords(g)]
      .filter(({ t, r }) => t.name === "FallingItem" && r.cycle.p.hums)
      .map(({ lvl, path, t }) => `${g} ${lvl.short} P${path.id} (${t.x1},${t.y1})`);
  const leads = Object.fromEntries(ITEMS.sweep.map((run) => [run.game, run.leads]));
  assert.deepEqual(hums("AO"), leads.AO);
  assert.equal(leads.AO.length, 5);
  // the second item of a screen whose first hums
  assert.equal(recordAt("AO", "R1", 16, "FallingItem", 4450, 96).cycle.p.hums, false);
  assert.deepEqual([hums("AE"), leads.AE.length > 0], [[], true]);
});

test("pinned falls: an Oddysee rock set on the always-on switch rumbles in its own art and throws rocks and sticks", () => {
  const r = recordAt("AO", "F2", 5, "FallingItem", 1520, 1062);
  const dropped = { ...r, cycle: { ...r.cycle, p: { ...r.cycle.p, switchId: 1 } } };
  assert.equal(itemAt(dropped, sheets.AO, 1).name, "AO_FallingRock_Waiting");
  let tick = 1;
  while (itemAt(dropped, sheets.AO, tick + 1).y >= itemAt(dropped, sheets.AO, tick).y) tick++;
  const thrown = brainAt(dropped, sheets.AO, tick).state.fx.filter((p) => p.kind === "burst");
  assert.deepEqual(
    thrown.map((p) => [p.anim, p.parts.length]),
    [
      ["Explosion_Rock", 25],
      ["Explosion_Stick", 25],
    ],
  );
});

test("pinned falls: a Bonewerkz shaft crate stops on the drills its camera builds, read in the camera's own order", () => {
  const stops = (x1, y1) =>
    recordAt("AE", "BW", 4, "FallingItem", x1, y1).cycle.p.stoppers.map(
      ({ rec, first }) => `${rec.anim}@${rec.x},${rec.y}${first ? " first" : ""}`,
    );
  // the shaft's upper screens list their crates ahead of their drills, its lowest its drill first
  assert.deepEqual(stops(564, 523), [
    "Drill_Horizontal_Off@639,721",
    "Drill_Horizontal_Off@537,644",
  ]);
  assert.deepEqual(stops(562, 1040), ["Drill_Horizontal_Off@512,1184 first"]);
  assert.deepEqual(stops(1976, 276), [], "a crate with no drill in its camera");
  // a crate's first fall meets a drill reaching across the shaft: the upper
  // crate's after its eleventh move, the lowest screen's after its twelfth
  const smashAt = (x1, y1) => {
    const r = recordAt("AE", "BW", 4, "FallingItem", x1, y1);
    let prev = null;
    for (let tick = 0; ; tick++) {
      const s = itemAt(r, sheets.AE, tick);
      if (prev && s.y < prev.y) return [tick - 1, prev.y];
      prev = s;
    }
  };
  assert.deepEqual(smashAt(564, 523), [63, 523 + (66 * 117964) / 65536]);
  assert.deepEqual(smashAt(562, 1040), [59, 1040 + (78 * 117964) / 65536]);
});

test("pinned strokes: a drill whose speed is the quarter code steps 0x3333 of a unit's 65,536 parts an update", () => {
  // Mudanchee Vault's slow drill, ten steps down its way of 222 units
  const r = recordAt("AE", "SV", 2, "Drill", 50, 780);
  assert.equal(resolveRecord(r, sheets.AE, 11).y, r.y - 222 + (10 * 0x3333) / 65536);
});

test("pinned circles: the doves of a portal Abe travels by ring it from thirty wide and closing in either game, and another portal's circle it whole", () => {
  const ring = (...at) => recordsAt(...at).find((r) => r.cycle?.kind === "orbit").cycle.abe;
  assert.deepEqual(ring("AO", "R1", 15, "BirdPortal", 8749, 774), { width: 30, dir: -1 });
  assert.deepEqual(ring("AE", "NE", 3, "BirdPortal", 2450, 960), { width: 30, dir: -1 });
  assert.deepEqual(ring("AE", "SV", 2, "BirdPortal", 52, 708), { width: 30, dir: -1 });
  assert.equal(ring("AE", "MI", 1, "BirdPortal", 3550, 960), null);
  assert.equal(ring("AO", "R1", 15, "BirdPortal", 9519, 773), null);
});
