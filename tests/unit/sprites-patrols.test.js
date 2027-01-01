import { test } from "node:test";
import assert from "node:assert/strict";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { resolveEffects } from "../../public/js/engine/givenoff.js";
import { resolveRecord } from "../../public/js/engine/motion.js";
import { patrolZone, sligBounds } from "../../public/js/model/model.js";
import { drawX } from "../../public/js/model/geometry.js";
import {
  GAMES,
  PATROL_MINUTE,
  allRecords,
  data,
  recordAt,
  recordsAt,
  sheets,
} from "./spriterecords.js";

function xSpan(r, set) {
  let lo = Infinity,
    hi = -Infinity;
  for (let t = 0; t <= PATROL_MINUTE; t++) {
    const { x } = resolveRecord(r, set, t);
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  return [lo, hi];
}

test("pinned patrols: a slig with two bounds of a side in reach takes the last, as the engine's scan overwrites", () => {
  // a pair of bounds on each of two screens, all sharing the slig's id
  const r = recordAt("AO", "R2", 9, "Slig", 1503, 753);
  assert.deepEqual(r.cycle.p.zone, { x: 1428, w: 1599 });
  const [lo, hi] = xSpan(r, sheets.AO);
  assert.ok(lo >= 1428 && hi <= 1599, `paces between its bounds: ${lo}..${hi}`);
  assert.ok(hi - lo > 80, `and does pace: ${lo}..${hi}`);
});

test("pinned patrols: a slig reads zero for a side of its zone no bound gives it, and an Oddysee one no bound matches at all the decomp's hack values", () => {
  const oneSided = recordAt("AO", "R2", 4, "Slig", 2639, 655);
  assert.deepEqual(oneSided.cycle.p.zone, { x: 2605, w: 0 });
  // at an edge whichever way it faces, it turns where it stands
  assert.deepEqual(xSpan(oneSided, sheets.AO), [oneSided.x, oneSided.x]);
  const facings = new Set();
  for (let t = 0; t <= PATROL_MINUTE; t++) facings.add(resolveRecord(oneSided, sheets.AO, t).flip);
  assert.equal(facings.size, 2);
  assert.deepEqual(recordAt("AO", "D1", 8, "Slig", 4649, 311).cycle.p.zone, { x: 12809, w: 6405 });
  // Exoddus's with none, with a left bound alone and with a right alone
  assert.deepEqual(recordAt("AE", "MI", 2, "Slig", 1800, 840).cycle.p.zone, { x: 0, w: 0 });
  assert.deepEqual(recordAt("AE", "BR", 1, "Slig", 1615, 340).cycle.p.zone, { x: 1550, w: 0 });
  assert.deepEqual(recordAt("AE", "MI", 2, "Slig", 775, 860).cycle.p.zone, { x: 0, w: 1835 });
});

test("pinned patrols: a slig short of a bound that stoppers hold either way turns about where it stands whatever its zone holds", () => {
  // the console leaves a missed side as its memory was, so every reading of it is tried: none, the
  // decomp's, one that is all edge and one too wide to meet
  for (const [game, level, path, x, y, given] of [
    ["AO", "D1", 8, 4649, 311, {}],
    ["AE", "MI", 2, 775, 860, { w: 1835 }],
    ["AE", "BA", 1, 1950, 680, {}],
    ["AE", "BR", 17, 575, 700, {}],
  ]) {
    const r = recordAt(game, level, path, "Slig", x, y);
    for (const missed of [
      { x: 0, w: 0 },
      { x: 12809, w: 6405 },
      { x: 32767, w: -32768 },
      { x: -32768, w: 32767 },
    ]) {
      const zone = { ...missed, ...given };
      const placed = { ...r, cycle: { ...r.cycle, p: { ...r.cycle.p, zone } } };
      const at = `${game} ${level} ${path} ${JSON.stringify(zone)}`;
      assert.deepEqual(xSpan(placed, sheets[game]), [r.x, r.x], at);
      const facings = new Set();
      for (let t = 0; t <= PATROL_MINUTE; t++)
        facings.add(resolveRecord(placed, sheets[game], t).flip);
      assert.equal(facings.size, 2, at);
    }
  }
});

test("pinned patrols: an Oddysee slig placed in the void beside its screen stays between its bounds", () => {
  const r = recordAt("AO", "F1", 9, "Slig", 660, 294);
  assert.deepEqual(r.cycle.p.zone, { x: 565, w: 673 });
  const [lo, hi] = xSpan(r, sheets.AO);
  assert.ok(lo >= 565 && hi <= 673 && lo < r.x, `walks between its bounds: ${lo}..${hi}`);
});

test("pinned patrols: a stacked slig walks from its own place, its stack offset drawn on top", () => {
  // the third of R2P04C03's sligs, drawn three left of the 1364 it walks from
  const r = recordAt("AO", "R2", 4, "Slig", 1376, 751);
  assert.equal(r.x, 1361);
  assert.equal(r.cycle.world.spawn.x, 1364);
  const [lo, hi] = xSpan(r, sheets.AO);
  assert.deepEqual([lo, Math.round(hi)], [1361, 1461]);
});

test("pinned patrols: the four Fleeches of a screen of Mudanchee Vault that go to sleep lie down as their anger runs out, 88 updates in, or once the crawl one is in is over, and the one that has climbed a hoist 32 updates later, its anger not counted down as it climbed, through the five frames their sheet holds eight updates each, and sleep 33 updates on", () => {
  // one idle as its anger runs out, one whose crawl ends on its last frame an update on, one idle
  // again from a crawl it was stopped in, and one that climbed
  for (const [x, lies, from] of [
    [1597, 88, "Fleech_Idle"],
    [1575, 89, "Fleech_Crawl"],
    [1551, 95, "Fleech_Idle"],
    [1623, 120, "Fleech_Idle"],
  ]) {
    const r = recordAt("AE", "SV", 1, "Fleech", x, 440);
    assert.deepEqual(
      [lies - 1, lies, lies + 32, lies + 33].map((t) => resolveRecord(r, sheets.AE, t).name),
      [from, "Fleech_Unused", "Fleech_Unused", "Fleech_Sleeping"],
      `the one placed at ${x}`,
    );
  }
});

test("pinned patrols: a camera's Fleeches are handed the one cursor into the dice they roll on, the place of the first its list holds stepped by each hanging one it builds: a hanging one the byte it takes on the way, and one on patrol where the cursor stands after them all and after the first update's roll of each asleep its list holds ahead of the first on patrol, with how many asleep roll after it, the others on patrol beside it and whether each updates first", () => {
  const beside = {};
  const dozing = {};
  const hung = { own: 0, another: 0 };
  let stepped = 0;
  for (const { path, t, r } of allRecords("AE")) {
    if (t.name !== "Fleech") continue;
    const place = path.tlvs.indexOf(t);
    const { brain, p } = r.cycle;
    if (brain === "fleechHang") hung[p.roll === place ? "own" : "another"]++;
    if (brain !== "fleech") continue;
    beside[p.pack.length] = (beside[p.pack.length] ?? 0) + 1;
    dozing[p.asleep] = (dozing[p.asleep] ?? 0) + 1;
    if (p.cursor !== place) stepped++;
    for (const { rec, first } of p.pack) {
      const { brain: its, seed, p: handed } = rec.cycle;
      assert.deepEqual([its, handed.cursor, handed.pack], ["fleech", p.cursor, []]);
      assert.equal(first, seed < place, `the one at ${seed} beside the one at ${place}`);
    }
  }
  assert.deepEqual(beside, { 0: 6, 1: 16, 2: 21, 3: 20, 4: 5, 10: 22 });
  assert.deepEqual(dozing, { 0: 84, 1: 4, 3: 2 });
  assert.equal(stepped, 64, "on patrol, their cursor at another place than their own");
  assert.deepEqual(hung, { own: 45, another: 17 });
  // two hanging over a screen of Necrum, whose list holds another ahead of them, the one on patrol
  // of a screen where one hangs, and one of four on patrol where none does
  const handed = (...at) => recordAt("AE", ...at).cycle.p;
  assert.equal(handed("NE", 1, "Fleech", 425, 619).roll, 18);
  assert.equal(handed("NE", 1, "Fleech", 525, 620).roll, 19);
  assert.equal(handed("NE", 4, "Fleech", 1000, 900).cursor, 32);
  assert.equal(handed("SV", 1, "Fleech", 1597, 440).cursor, 35);
  // the one of that screen of Necrum, ahead of the one that hangs, one a screen of Mudanchee Vault
  // lists after one that hangs and one asleep, and one it lists ahead of three asleep
  assert.equal(handed("NE", 4, "Fleech", 1000, 900).asleep, 1);
  assert.deepEqual(
    [handed("SV", 9, "Fleech", 1326, 319).cursor, handed("SV", 9, "Fleech", 1326, 319).asleep],
    [29, 0],
  );
  assert.equal(handed("SV", 4, "Fleech", 276, 369).asleep, 3);
});

test("pinned patrols: a hanging Fleech is handed the top of its record's middle to hold its tongue to, and its tongue runs there from its mouth, 23 units over its feet", () => {
  const r = recordAt("AE", "NE", 1, "Fleech", 425, 619);
  assert.deepEqual(r.cycle.p.hoist, [437, 619]);
  const tongue = resolveEffects(r, sheets.AE, 1).find((e) => e.kind === "strip");
  assert.equal(tongue.layer, 34);
  assert.deepEqual(tongue.pts, [
    [435, 678],
    [435, 663],
    [436, 648],
    [436, 633],
    [437, 619],
  ]);
});

test("pinned patrols: Bonewerkz's Glukkons turn a grid short of their slam door and still pace nine thousand ticks on", () => {
  for (const [path, y] of [
    [9, 460],
    [13, 200],
  ]) {
    const r = recordAt("AE", "BW", path, "Glukkon", 175, y);
    let lo = Infinity,
      hi = -Infinity;
    for (let t = 7000; t <= 9000; t++) {
      const { x } = resolveRecord(r, sheets.AE, t);
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
    }
    assert.deepEqual([Math.round(lo), Math.round(hi)], [37, 287], `path ${path}`);
  }
});

// the lines a walker's world holds behind its path's own, and whether one is a wall
const added = (g, lv, pid, name, x, y) => {
  const own = data[g].levels.find((l) => l.short === lv).paths.find((p) => p.id === pid).lines;
  const { lines } = recordAt(g, lv, pid, name, x, y).cycle.world;
  assert.deepEqual(lines.slice(0, own.length), own, `${lv} path ${pid}`);
  return lines.slice(own.length);
};
const wall = (line) => [1, 2, 5, 6].includes(line[4]);

test("pinned patrols: a slam door a fresh game's switches hold shut stands in its path's walkers' world as two walls a grid apart, eighty units up from its floor and forty at half scale, behind the path's own lines, and a door that stands open as none", () => {
  const walls = (lv, pid, name, x, y) => added("AE", lv, pid, name, x, y).filter(wall);
  // a shut door at 174 to 198 over a floor at 460, and one that starts open
  assert.deepEqual(walls("SV", 12, "Fleech", 133, 369), [
    [173, 380, 173, 460, 2],
    [198, 380, 198, 460, 1],
  ]);
  // a shut door of the background at 519 to 534 over a floor at 339, ahead of one in front
  assert.deepEqual(walls("SV", 3, "Fleech", 523, 180), [
    [519, 299, 519, 339, 6],
    [532, 299, 532, 339, 5],
    [1349, 380, 1349, 460, 2],
    [1374, 380, 1374, 460, 1],
  ]);
  // one door, which starts open
  assert.deepEqual(walls("BA", 3, "MovingBomb", 238, 55), []);
  // Mudanchee Vault path 5's one door under the switch a fresh game holds on
  const lvl = data.AE.levels.find((l) => l.short === "SV");
  const under = (start_shut) => {
    const path = structuredClone(lvl.paths.find((p) => p.id === 5));
    Object.assign(path.tlvs.find((t) => t.name === "SlamDoor").fields, {
      start_shut,
      switch_id: 1,
    });
    const scrab = path.tlvs.find((t) => t.name === "Scrab");
    const [r] = spriteDraws(data.AE, lvl, path, scrab, sheets.AE);
    return r.cycle.world.lines.slice(path.lines.length).filter(wall).length;
  };
  assert.deepEqual(
    [under(1), under(0)],
    [0, 2],
    "open where it starts shut, shut where it starts open",
  );
  let paths = 0,
    stood = 0;
  for (const lvl of data.AE.levels)
    for (const path of lvl.paths) {
      const doors = path.tlvs.filter((t) => t.name === "SlamDoor");
      const walker = path.tlvs
        .flatMap((t) => spriteDraws(data.AE, lvl, path, t, sheets.AE))
        .find((r) => r.cycle?.patrol);
      if (!doors.length || !walker) continue;
      const shut = doors.filter((t) => t.fields.start_shut === 1 && t.fields.switch_id !== 1);
      const walled = walker.cycle.world.lines.slice(path.lines.length).filter(wall).length;
      assert.equal(walled, 2 * shut.length, `${lvl.short} path ${path.id}`);
      paths++;
      stood += walled;
    }
  assert.deepEqual([paths, stood], [63, 364]);
});

test("pinned patrols: a trap door a fresh game builds closed, its start state another than its switch's, stands in its path's walkers' world as a floor across its top, of its plane in Exoddus, behind the path's own lines, and one it builds open as none", () => {
  const floors = (...at) => added(...at).filter((l) => !wall(l));
  // a path of Mudanchee Vault's four, two of which meet under two Fleeches, and a path of Rupture
  // Farms' two, one under a Slig's beat
  assert.deepEqual(floors("AE", "SV", 8, "Fleech", 600, 180), [
    [550, 100, 600, 100, 0],
    [550, 200, 600, 200, 0],
    [600, 200, 650, 200, 0],
    [75, 380, 125, 380, 0],
  ]);
  assert.deepEqual(floors("AO", "R1", 16, "Slig", 3600, 291), [
    [3527, 313, 3551, 313, 0],
    [6623, 314, 6647, 314, 0],
  ]);
  // the first of Mudanchee Vault path 8's four under the switch a fresh game holds on, and in the
  // background
  const lvl = data.AE.levels.find((l) => l.short === "SV");
  const with_ = (fields) => {
    const path = structuredClone(lvl.paths.find((p) => p.id === 8));
    Object.assign(path.tlvs.find((t) => t.name === "TrapDoor").fields, fields);
    const [r] = spriteDraws(data.AE, lvl, path, path.tlvs[7], sheets.AE);
    return r.cycle.world.lines.slice(path.lines.length).filter((l) => !wall(l));
  };
  assert.deepEqual(
    [
      with_({ start_state: 1, switch_id: 1 }).length,
      with_({ start_state: 0, switch_id: 1 }).length,
      with_({ start_state: 2, switch_id: 1 }).length,
      with_({ start_state: 2, switch_id: 0 }).length,
    ],
    [3, 4, 4, 4],
    "open where its start is on, closed where off or another value",
  );
  assert.deepEqual(with_({ scale: 1 })[0], [550, 100, 600, 100, 4]);
  // Oddysee's constructor leaves the line a floor of the front plane whatever its scale
  const farms = data.AO.levels.find((l) => l.short === "R1");
  const yard = structuredClone(farms.paths.find((p) => p.id === 16));
  yard.tlvs.find((t) => t.name === "TrapDoor").fields.scale = 1;
  const slig = yard.tlvs.find((t) => t.name === "Slig");
  const [walker] = spriteDraws(data.AO, farms, yard, slig, sheets.AO);
  assert.deepEqual(walker.cycle.world.lines[yard.lines.length], [3527, 313, 3551, 313, 0]);
  const laid = {};
  for (const g of GAMES) {
    let paths = 0,
      stood = 0;
    for (const lvl of data[g].levels)
      for (const path of lvl.paths) {
        const doors = path.tlvs.filter((t) => t.name === "TrapDoor");
        const walker = path.tlvs
          .flatMap((t) => spriteDraws(data[g], lvl, path, t, sheets[g]))
          .find((r) => r.cycle?.patrol);
        if (!doors.length || !walker) continue;
        const closed = doors.filter(
          ({ fields: f }) => f.start_state !== (f.switch_id === 1 ? 1 : 0),
        );
        const tops = new Set(doors.map((t) => `${t.x1},${t.y1},${t.x2}`));
        const floored = walker.cycle.world.lines
          .slice(path.lines.length)
          .filter((l) => !wall(l) && tops.has(`${l[0]},${l[1]},${l[2]}`));
        assert.equal(floored.length, closed.length, `${g} ${lvl.short} path ${path.id}`);
        paths++;
        stood += floored.length;
      }
    laid[g] = [paths, stood];
  }
  assert.deepEqual(laid, { AO: [9, 18], AE: [36, 113] });
});

test("pinned patrols: a lift a fresh game stands at rest, at its shaft's start point or at the first stop its path lists on a shaft with none, stands in its path's walkers' world as a floor across its record's top, of its plane in either game, behind the path's own lines, and another stop of its shaft, or a second start point a camera lists on one shaft, as none", () => {
  const floors = (...at) => added(...at).filter((l) => !wall(l));
  // Mudanchee Vault path 2's one lift of three stops, and Slig Barracks path 13's of two
  assert.deepEqual(floors("AE", "SV", 2, "Scrab", 125, 980), [[150, 1000, 226, 1000, 0]]);
  assert.deepEqual(floors("AE", "BA", 13, "Slig", 275, 180), [[150, 200, 228, 200, 0]]);
  // that path's lift with its start point at its other stop, in the background, and with both stops
  // start points, which lie on two screens
  const laid = (g, lv, pid, edit) => {
    const lvl = data[g].levels.find((l) => l.short === lv);
    const path = structuredClone(lvl.paths.find((p) => p.id === pid));
    edit(
      path.tlvs.filter((t) => t.name === "LiftPoint"),
      path,
    );
    const walker = path.tlvs
      .flatMap((t) => spriteDraws(data[g], lvl, path, t, sheets[g]))
      .find((r) => r.cycle?.patrol);
    return walker.cycle.world.lines.slice(path.lines.length).filter((l) => !wall(l));
  };
  const swapped = (stops) => stops.forEach((t) => (t.fields.start_point ^= 1));
  assert.deepEqual(laid("AE", "BA", 13, swapped), [[151, 460, 229, 460, 0]]);
  const behind = (stops) => stops.forEach((t) => (t.fields.scale = 1));
  assert.deepEqual(laid("AE", "BA", 13, behind), [[150, 200, 228, 200, 4]]);
  const both = (stops) => stops.forEach((t) => (t.fields.start_point = 1));
  assert.equal(laid("AE", "BA", 13, both).length, 2);
  // and with neither a start point, as its path lists them and the other way about
  const bare = (stops) => stops.forEach((t) => (t.fields.start_point = 0));
  assert.deepEqual(laid("AE", "BA", 13, bare), [[150, 200, 228, 200, 0]]);
  const turned = (stops, path) => (bare(stops), path.tlvs.reverse());
  assert.deepEqual(laid("AE", "BA", 13, turned), [[151, 460, 229, 460, 0]]);
  // a path of the Mines' demos holds a stop alone beside a shaft with a start point
  assert.deepEqual(floors("AE", "MI", 8, "Slig", 2100, 860), [
    [1750, 460, 1826, 460, 0],
    [2875, 980, 2951, 980, 0],
  ]);
  // and a second shaft its screen lists after it, a hundred units to its left
  const beside = ([stop], path) =>
    path.tlvs.push({ ...structuredClone(stop), x1: stop.x1 - 100, x2: stop.x2 - 100 });
  assert.deepEqual(laid("AE", "BA", 13, beside), [
    [150, 200, 228, 200, 0],
    [50, 200, 128, 200, 0],
  ]);
  // an Oddysee lift's in the background, and the second of two start points a screen of Scrabania
  // lists on one shaft
  assert.deepEqual(
    laid("AO", "R1", 20, behind).find((l) => l[1] === 1272),
    [454, 1272, 529, 1272, 4],
  );
  const shaft = data.AO.levels.find((l) => l.short === "D1").paths.find((p) => p.id === 7);
  const starts = shaft.tlvs.filter((t) => t.name === "LiftPoint" && t.fields.start_point === 1);
  assert.deepEqual(
    starts.map((t) => [t.x1, t.y1]),
    [
      [6522, 1179],
      [6523, 1259],
    ],
  );
  const tops = floors("AO", "D1", 7, "Slig", 5600, 1170).map((l) => l[1]);
  assert.ok(tops.includes(1179) && !tops.includes(1259));
  const stood = {};
  for (const g of GAMES) {
    let paths = 0,
      lifts = 0;
    for (const lvl of data[g].levels)
      for (const path of lvl.paths) {
        const stops = path.tlvs.filter((t) => t.name === "LiftPoint");
        const walker = path.tlvs
          .flatMap((t) => spriteDraws(data[g], lvl, path, t, sheets[g]))
          .find((r) => r.cycle?.patrol);
        if (!stops.length || !walker) continue;
        const tops = new Set(stops.map((t) => `${t.x1},${t.y1},${t.x2}`));
        const drawn = stops.filter(
          (t) => spriteDraws(data[g], lvl, path, t, sheets[g]).length > 0,
        ).length;
        const floored = walker.cycle.world.lines
          .slice(path.lines.length)
          .filter((l) => !wall(l) && tops.has(`${l[0]},${l[1]},${l[2]}`));
        assert.equal(floored.length, drawn, `${g} ${lvl.short} path ${path.id}`);
        paths++;
        lifts += floored.length;
      }
    stood[g] = [paths, lifts];
  }
  assert.deepEqual(stood, { AO: [19, 27], AE: [30, 72] });
});

test("pinned patrols: a Scrab and a Slig whose floor a lift at rest interrupts walk on over it", () => {
  // the Scrab's floor meets the lift's platform at 150 to 226, the Slig's at 150 to 228
  const [lo, hi] = xSpan(recordAt("AE", "SV", 2, "Scrab", 125, 980), sheets.AE);
  assert.deepEqual([lo, Math.round(hi)], [137, 237]);
  const [left, right] = xSpan(recordAt("AE", "BA", 13, "Slig", 275, 180), sheets.AE);
  assert.deepEqual([left, Math.round(right)], [87, 287]);
});

test("pinned patrols: a Slig whose floor a closed trap door interrupts walks on over it, in either game", () => {
  // the Oddysee one's floors meet a trap door at 3527 to 3551, the Exoddus one's at 1750 to 1800
  const [lo, hi] = xSpan(recordAt("AO", "R1", 16, "Slig", 3600, 291), sheets.AO);
  assert.deepEqual([lo, Math.round(hi)], [3462, 3662]);
  const [left, right] = xSpan(recordAt("AE", "BR", 14, "Slig", 1650, 440), sheets.AE);
  assert.deepEqual([left, Math.round(right)], [1612, 1812]);
});

test("pinned patrols: a Fleech is built on the floor a probe 24 units down from its record's corner finds among the lines there as it is built, and only then stood on its grid: on a trap door its camera's list holds ahead of it, on the one under its corner where two meet, and on none over one its list holds after it", () => {
  const built = (...at) => {
    const { spawn, lines } = recordAt("AE", ...at).cycle.world;
    return [spawn.x, spawn.y, spawn.line === null ? null : lines[spawn.line]];
  };
  assert.deepEqual(built("SV", 8, "Fleech", 600, 180), [612, 200, [550, 200, 600, 200, 0]]);
  assert.deepEqual(built("SV", 8, "Fleech", 575, 180), [587, 200, [550, 200, 600, 200, 0]]);
  assert.deepEqual(built("PV", 13, "Fleech", 475, 320), [487, 340, [475, 340, 499, 340, 0]]);
  assert.deepEqual(built("PV", 13, "Fleech", 500, 280), [512, 280, null]);
  assert.deepEqual(built("SV", 7, "Fleech", 925, 800), [937, 800, null]);
  let unfloored = 0;
  for (const { t, r } of allRecords("AE"))
    if (t.name === "Fleech" && r.cycle.brain === "fleech" && r.cycle.world.spawn.line === null)
      unfloored++;
  assert.equal(unfloored, 5);
  // the one built on the line that ends twelve units behind where it stands is carried on from that
  // end by its first stride
  const joined = recordAt("AE", "SV", 8, "Fleech", 600, 180);
  assert.deepEqual(
    [20, 21, 22].map((t) => Math.round(resolveRecord(joined, sheets.AE, t).x * 1e6) / 1e6),
    [612, 591.836411, 588.467575],
  );
});

test("pinned patrols: the five Fleeches built over a trap door their camera's list holds after them fall the twenty units onto it from their second update, land fourteen 256ths short of it and stand there", () => {
  const dropped = recordAt("AE", "PV", 13, "Fleech", 500, 280);
  const fell = [1, 2, 3, 6, 7, 17, 18].map((t) => {
    const { name, x, y } = resolveRecord(dropped, sheets.AE, t);
    return [name, x, Math.round(y * 1e6) / 1e6];
  });
  assert.deepEqual(fell, [
    ["Fleech_Idle", 515, 280],
    ["Fleech_Fall", 515, 280],
    ["Fleech_Fall", 515, 281.799988],
    ["Fleech_Fall", 515, 297.999878],
    ["Fleech_Land", 515, 299.945313],
    ["Fleech_Land", 515, 299.945313],
    ["Fleech_Idle", 515, 299.945313],
  ]);
  for (const [lv, pid, x, y] of [
    ["PV", 13, 475, 280],
    ["SV", 7, 925, 800],
    ["SV", 7, 975, 800],
    ["SV", 7, 900, 800],
  ]) {
    const r = recordAt("AE", lv, pid, "Fleech", x, y);
    assert.deepEqual(
      [1, 2, 7, 18].map((t) => resolveRecord(r, sheets.AE, t).name),
      ["Fleech_Idle", "Fleech_Fall", "Fleech_Land", "Fleech_Idle"],
      `${lv} path ${pid} at ${x}`,
    );
  }
});

test("pinned patrols: 22 of the 90 Fleeches on patrol climb a hoist in their first 600 updates: Necrum's one of a screen two, one over the other, and one in the background of Mudanchee Vault a hoist whose top is a unit over its ledge, which it drops onto as its idle comes round", () => {
  const trail = (r, ...ticks) =>
    ticks.map((t) => {
      const { name, x, y } = resolveRecord(r, sheets.AE, t);
      return [name.slice(7), x, Math.round(y * 1e6) / 1e6];
    });
  const twice = recordAt("AE", "NE", 4, "Fleech", 1000, 900);
  assert.deepEqual(trail(twice, 184, 185, 194, 212, 222, 223, 232, 257, 268), [
    ["Idle", 937, 920],
    ["RaiseHead", 937, 920],
    ["Climb", 933, 920],
    ["SettleOnGround", 937, 860],
    ["Idle", 937, 860],
    ["RaiseHead", 937, 860],
    ["Climb", 933, 860],
    ["SettleOnGround", 937, 720],
    ["Idle", 937, 720],
  ]);
  // its tongue as its first bend bows it, and straight nine updates into its climb
  const tongue = (t) => resolveEffects(twice, sheets.AE, t).find((e) => e.kind === "strip").pts;
  assert.deepEqual(tongue(196), [
    [935, 899],
    [931, 889],
    [930, 879],
    [932, 869],
    [937, 860],
  ]);
  assert.deepEqual(tongue(203), [
    [936, 893],
    [936, 884],
    [936, 876],
    [936, 868],
    [937, 860],
  ]);
  const dropped = recordAt("AE", "SV", 6, "Fleech", 3812, 607);
  assert.deepEqual(trail(dropped, 3, 12, 31, 39, 40, 42, 53), [
    ["RaiseHead", 3808, 619],
    ["Climb", 3812, 619],
    ["SettleOnGround", 3806, 578],
    ["Idle", 3808, 578],
    ["Fall", 3808, 578],
    ["Land", 3808, 578.996094],
    ["Idle", 3808, 578.996094],
  ]);
  let climbers = 0;
  for (const { t, r } of allRecords("AE")) {
    if (t.name !== "Fleech" || r.cycle.brain !== "fleech") continue;
    for (let tick = 1; tick <= 600; tick++)
      if (resolveRecord(r, sheets.AE, tick).name === "Fleech_Climb") {
        climbers++;
        break;
      }
  }
  assert.equal(climbers, 22);
});

test("pinned patrols: an Oddysee Paramite, built where its record puts it, is stood on its grid as its first turn or hiss ends, its place in its stack kept, and Exoddus's, built on its grid, stays", () => {
  const shift = (r, set, T) => resolveRecord(r, set, T).x - r.x;
  // the Paramonian Temple's second of a stack, whose record is at 555 of its screen, and one at 671
  const stacked = recordAt("AO", "F2", 5, "Paramite", 4651, 1257);
  assert.equal(stacked.x, 4654);
  assert.deepEqual(stacked.cycle.world.spawn, { x: 4651, y: 1278 });
  assert.deepEqual(
    [122, 123, 600].map((T) => shift(stacked, sheets.AO, T)),
    [0, 10, 10],
  );
  const back = recordAt("AO", "F2", 2, "Paramite", 7839, 299);
  assert.deepEqual(
    [79, 80, 600].map((T) => shift(back, sheets.AO, T)),
    [0, -6, -6],
  );
  const vault = recordAt("AE", "PV", 6, "Paramite", 1225, 460);
  assert.equal(vault.x, 1237);
  assert.deepEqual(
    [1, 300, 600].map((T) => shift(vault, sheets.AE, T)),
    [0, 0, 0],
  );
});

test("pinned patrols: a Paramite with no brain is told whether its point lies in the camera, 13 of Oddysee's 20 that wait to drop on a web and all 33 of Exoddus's, one on patrol is handed its game's geometry, and one Exoddus hides until it drops draws nothing from where it is built, twenty units up or a grid to a side", () => {
  const paramites = (g) => allRecords(g).filter(({ t }) => t.name === "Paramite");
  const told = (g) => {
    const waits = paramites(g).filter(({ r }) => r.anim && r.cycle.kind === "panting");
    return [waits.length, waits.filter(({ r }) => r.cycle.seen).length];
  };
  assert.deepEqual(
    [told("AO"), told("AE")],
    [
      [20, 13],
      [33, 33],
    ],
  );
  for (const g of GAMES) {
    const paces = paramites(g).filter(({ r }) => r.cycle.kind === "brain");
    assert.ok(paces.length > 0 && paces.every(({ r }) => r.cycle.p.geo === data[g].geometry), g);
  }
  // Mudomo Vault's three, and the second with its entrance and its scale made up
  const vault = data.AE.levels.find((l) => l.short === "PV");
  const built = (id, x1, y1, fields = {}, at = {}) => {
    const path = vault.paths.find((p) => p.id === id);
    const t = path.tlvs.find((o) => o.name === "Paramite" && o.x1 === x1 && o.y1 === y1);
    const made = { ...t, ...at, fields: { ...t.fields, ...fields } };
    const [r, ...more] = spriteDraws(data.AE, vault, path, made, sheets.AE);
    assert.deepEqual([more, r.anim, r.cycle.kind, r.cycle.free], [[], null, "panting", true]);
    return [r.x, r.y, r.cycle.seen];
  };
  assert.deepEqual(built(5, 796, 260), [808, 240, true]);
  assert.deepEqual(built(6, 950, 300), [962, 280, true]);
  assert.deepEqual(built(7, 1325, 560), [1337, 540, true]);
  assert.deepEqual(built(6, 950, 300, { entrance_type: 3 }), [937, 300, true]);
  assert.deepEqual(built(6, 950, 300, { entrance_type: 4 }), [987, 300, true]);
  assert.deepEqual(built(6, 950, 300, { entrance_type: 3, scale: 1 }), [951, 300, true]);
  assert.deepEqual(built(6, 950, 300, { entrance_type: 4, scale: 1 }), [977, 300, true]);
  // a grid is 25 units, and 13 at half scale: from these corners one a unit less lands elsewhere
  assert.deepEqual(built(6, 950, 300, { entrance_type: 3 }, { x1: 962 }), [937, 300, true]);
  assert.deepEqual(built(6, 950, 300, { entrance_type: 4, scale: 1 }, { x1: 946 }), [
    977,
    300,
    true,
  ]);
  // one on patrol twenty units over its floor made hidden: its probe, from twenty units up, ends
  // four under its record's corner, and finds the floor from a corner seventeen lower
  assert.deepEqual(built(1, 1000, 440, { entrance_type: 2 }), [1012, 420, true]);
  assert.deepEqual(built(1, 1000, 440, { entrance_type: 2 }, { y1: 457 }), [1012, 460, true]);
});

test("pinned patrols: a walker's world names the cell of the camera that builds it and how wide its path is", () => {
  const yards = recordAt("AO", "E1", 2, "Slig", 4625, 197).cycle.world;
  assert.deepEqual([yards.cam, yards.width], [4096, 6144]);
  // Exoddus files a record by its rect's middle
  const works = recordAt("AE", "BW", 1, "Slig", 3475, 300).cycle.world;
  assert.deepEqual([works.cam, works.width], [3375, 3750]);
});

test("pinned patrols: of the bombs a camera builds the first alone is told it hums, one that runs through its brain with a kind to ask by at rest, one that waits on its switch through its cycle and one hidden until an alarm through a record that draws nothing, at either scale", () => {
  const hum = (game) => ({ kind: "hum", game });
  const runs = (r) => [r.cycle.brain, r.cycle.p.hums, r.cycle.rest];
  const bomb = (g, short, id, x1, y1) => recordAt(g, short, id, "MovingBomb", x1, y1);
  // Scrabania's three of a screen, in its list's order
  assert.deepEqual(runs(bomb("AO", "D1", 3, 590, 253)), ["bomb", true, "hum"]);
  assert.deepEqual(runs(bomb("AO", "D1", 3, 479, 291)), ["bomb", false, undefined]);
  // one that waits listed ahead of one that runs, and two that wait
  assert.deepEqual(bomb("AO", "R2", 5, 596, 642).cycle, hum("AO"));
  assert.deepEqual(runs(bomb("AO", "R2", 5, 370, 629)), ["bomb", false, undefined]);
  assert.deepEqual(bomb("AO", "D1", 2, 2525, 1594).cycle, hum("AO"));
  assert.equal(bomb("AO", "D1", 2, 2330, 1605).cycle, null);
  assert.deepEqual(bomb("AE", "BA", 14, 411, 356).cycle, hum("AE"));
  assert.equal(bomb("AE", "BA", 14, 703, 306).cycle, null);
  // the Stock Yards' hidden one
  const hidden = recordsAt("AO", "E1", 6, "MovingBomb", 1289, 34);
  assert.deepEqual(
    hidden.map((r) => [r.anim, r.cycle]),
    [[null, { ...hum("AO"), free: true }]],
  );
  // a screen's first put in the background
  const behind = (g, short, id, x1, y1) => {
    const lvl = data[g].levels.find((l) => l.short === short);
    const path = lvl.paths.find((p) => p.id === id);
    const t = path.tlvs.find((o) => o.name === "MovingBomb" && o.x1 === x1 && o.y1 === y1);
    const half = { ...t, fields: { ...t.fields, scale: 1 } };
    const tlvs = path.tlvs.map((o) => (o === t ? half : o));
    const [r] = spriteDraws(data[g], lvl, { ...path, tlvs }, half, sheets[g]);
    return [r.scale, ...runs(r)];
  };
  assert.deepEqual(runs(bomb("AE", "BA", 3, 238, 55)), ["bomb", true, "hum"]);
  assert.deepEqual(behind("AE", "BA", 3, 238, 55), [0.5, "bomb", true, "hum"]);
  assert.deepEqual(behind("AO", "D1", 3, 590, 253), [0.5, "bomb", true, "hum"]);
});

test("pinned patrols: a flying Slig turns back at the bound that ends its beat and at a line the path links nothing on from, wherever another line lies", () => {
  for (const [path, x, y] of [
    [2, 1650, 1080],
    [9, 150, 560],
  ]) {
    const r = recordAt("AE", "MI", path, "FlyingSlig", x, y);
    assert.deepEqual(
      xSpan(r, sheets.AE).map(Math.round),
      [x, x + 186],
      `Necrum Mines path ${path}`,
    );
  }
  for (const [path, x, y, end] of [
    [4, 1049, 338, 1010],
    [7, 1424, 598, 1385],
  ]) {
    const r = recordAt("AE", "BA", path, "FlyingSlig", x, y);
    const stands = [97, 108, 119].map((t) => resolveRecord(r, sheets.AE, t).x);
    assert.deepEqual(stands, [end, end, end], `Slig Barracks path ${path}`);
  }
});

test("patrols: a patrolling slig's pen is the zone it walks, wherever both its bounds stand", () => {
  let penned = 0;
  for (const g of GAMES) {
    const geo = data[g].geometry;
    for (const { path, t, r } of allRecords(g)) {
      if (t.name !== "Slig" || !r.cycle?.patrol) continue;
      const where = `${g} Slig@${t.x1},${t.y1}`;
      const { left, right } = sligBounds(t, path, geo, g);
      const pen = patrolZone(t, path, geo, g);
      assert.equal(!!pen, !!left && !!right && right.x1 > left.x1, where);
      if (!pen) continue;
      penned++;
      const { x, w } = r.cycle.p.zone;
      assert.deepEqual([pen.x1, pen.x2], [drawX(x, geo), drawX(w, geo)], where);
    }
  }
  assert.ok(penned > 200, `${penned} penned`);
});

test("patrols: a Greeter rolls toward +x while mirrored, its flare on it and its laser within its sweep's reach, neither of them mirrored, through its turns and its words", () => {
  const set = sheets.AE;
  // the game sets FlipX for a start_direction of left, and a mirrored Greeter rolls toward +x
  const pinned = { "FD P2 (1625,1739)": [0, true, 1], "BR P11 (1700,460)": [1, false, -1] };
  const step = (r) => Math.sign(resolveRecord(r, set, 1).x - r.x);
  const met = {};
  let greeters = 0;
  for (const lvl of data.AE.levels)
    for (const path of lvl.paths)
      for (const t of path.tlvs.filter((o) => o.name === "Greeter")) {
        const where = `${lvl.short} P${path.id} (${t.x1},${t.y1})`;
        const [body, flare, laser] = spriteDraws(data.AE, lvl, path, t, set);
        if (pinned[where]) met[where] = [t.fields.start_direction, body.flip, step(body)];
        // the sweep ends on the first two-unit step to reach either end
        const reach = 75 * laser.scale;
        let was = null,
          turns = 0,
          words = 0,
          lo = 0,
          hi = 0;
        for (let tick = 0; tick <= PATROL_MINUTE; tick++) {
          const b = resolveRecord(body, set, tick);
          if (!was) assert.equal(b.flip, body.flip, `${where} sets out mirrored as it is placed`);
          else if (b.x !== was.x)
            assert.equal(b.x > was.x, b.flip, `${where} rolls against its mirroring at ${tick}`);
          if (b.name !== was?.name && b.name === "Greeter_Turn") turns++;
          if (b.name !== was?.name && b.name === "Greeter_Speak") words++;
          was = b;
          const f = resolveRecord(flare, set, tick);
          if (f)
            assert.deepEqual(
              [f.x, f.y, f.flip],
              [b.x, b.y - 20 * flare.scale, false],
              `${where} flare at ${tick}`,
            );
          const l = resolveRecord(laser, set, tick);
          if (!l) continue;
          const off = l.x - b.x;
          assert.ok(Math.abs(off) < reach + 2, `${where} laser ${off} from its body at ${tick}`);
          assert.deepEqual([l.y, l.flip], [b.y, false], `${where} laser at ${tick}`);
          lo = Math.min(lo, off);
          hi = Math.max(hi, off);
        }
        assert.ok(turns > 2 && words > 0, `${where} turns ${turns} times and speaks ${words}`);
        assert.ok(lo <= -reach && hi >= reach, `${where} laser sweeps ${lo}..${hi}`);
        greeters++;
      }
  assert.equal(greeters, 21);
  assert.deepEqual(met, pinned, "start_direction, mirror and first step");
});

// stranded: ending the minute far from its spawn, after standing longer than
// any pause a shipped field rolls
const STRANDED_FAR = 200;
const STRANDED_STILL = 750;
// the creatures whose walk runs off the end of their line, where the game has
// them fall and the patrols stand them at the edge
const FALLS = new Map([
  ["AO E1 P6 Scrab (2551,1260)", "runs right off its floor"],
  ["AO D2 P4 Scrab (2501,299)", "turns at its right bound and walks left off its floor"],
  ["AO D2 P4 Scrab (4526,1242)", "turns at its right bound and walks left off its floor"],
  ["AE BA P5 MovingBomb (3101,2261)", "rides off the end of its track"],
]);

test("patrols: no creature on patrol is left stranded far from its spawn, but for the falls at a line's end", () => {
  const stranded = [];
  for (const g of GAMES)
    for (const { lvl, path, t, r } of allRecords(g)) {
      if (!r.cycle?.patrol) continue;
      let end = null,
        moved = 0;
      for (let tick = 0; tick <= PATROL_MINUTE; tick++) {
        const s = resolveRecord(r, sheets[g], tick);
        if (!s) continue; // a brain may hide its record for a spell
        if (end && (s.x !== end.x || s.y !== end.y)) moved = tick;
        end = s;
      }
      const far = Math.hypot(end.x - r.x, end.y - r.y) > STRANDED_FAR;
      if (far && PATROL_MINUTE - moved >= STRANDED_STILL)
        stranded.push(`${g} ${lvl.short} P${path.id} ${t.name} (${t.x1},${t.y1})`);
    }
  assert.deepEqual(
    stranded.filter((k) => !FALLS.has(k)),
    [],
    "stranded far from their spawn",
  );
  const stale = [...FALLS].filter(([k]) => !stranded.includes(k));
  assert.deepEqual(stale, [], "a listed fall no longer strands its creature");
});
