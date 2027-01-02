import { test } from "node:test";
import assert from "node:assert/strict";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { GAMES, data, recordAt, sheets } from "./spriterecords.js";

// a game's own units down that every picture of it is drawn by
const DOWN = { AO: 5, AE: 0 };
const FLOORS = {
  TrapDoor: { start_state: 1, switch_id: 0 },
  LiftPoint: { start_point: 1, lift_point_id: 9, lift_point_stop_type: 0 },
};
// how high over a floor another object lays each type stands, those that stand on none left out: the
// first a game places of the type, on a path stripped of its lines, the floor ten units under its
// top and held by its camera's list before it or after it
function standing(g, by, before) {
  const over = {};
  for (const lvl of data[g].levels)
    for (const placed of lvl.paths)
      for (const t of placed.tlvs) {
        if (t.name in over || t.name in FLOORS) continue;
        const drawn = (tlvs) =>
          spriteDraws(data[g], lvl, { ...placed, lines: [], tlvs }, t, sheets[g])[0]?.y;
        const bare = drawn([t]);
        const [x1, y1] = [t.x1 - 1, t.y1 + 10];
        const fields = { ...FLOORS[by], scale: t.fields?.scale ?? 0 };
        const floor = { name: by, x1, y1, x2: t.x2 + 60, y2: y1 + 20, fields };
        const y = drawn(before ? [floor, t] : [t, floor]);
        if (y === undefined) continue;
        over[t.name] = y === bare ? null : y1 + DOWN[g] - y;
      }
  return Object.fromEntries(Object.entries(over).filter(([, y]) => y !== null));
}

const each = (names, y = 0) => Object.fromEntries(names.map((name) => [name, y]));
const STANDS = {
  AO: {
    ...each(["AbeStart", "LiftMudokon", "Mudokon", "Paramite", "RingMudokon"]),
    ...each(["RollingBall", "Scrab", "Slig", "SlingMudokon", "Slog"]),
    BirdPortal: 25, // its flock's first place
    Door: 12,
  },
  AE: {
    ...each(["AbeStart", "CrawlingSlig", "Glukkon", "Greeter", "Lever", "Mine", "MineCar"]),
    ...each(["Mudokon", "Paramite", "Scrab", "SlamDoor", "Slig", "Slurg", "WorkWheel"]),
    BirdPortal: 25,
    Door: 12,
    Fleech: -65, // hangs by its record's height
    Slog: -1,
    UXB: 17, // its light
  },
};
test("standing: whatever casts for a floor as it is built stands on a shut trap door or a lift its camera builds before it, and on none it builds after, but for Abe and a Scrab, which come down to it", () => {
  for (const g of GAMES)
    for (const by of Object.keys(FLOORS)) {
      assert.deepEqual(standing(g, by, true), STANDS[g], `${g} on a ${by} built first`);
      assert.deepEqual(standing(g, by, false), each(["AbeStart", "Scrab"]), `${g} ${by} after`);
    }
});

// the whole units the running games hold each at
const PLACED = [
  ["AO", "R1", 15, "Mudokon", 7646, 296, 313],
  ["AO", "D7", 11, "Scrab", 4451, 819, 838],
  ["AO", "D7", 11, "Scrab", 4377, 580, 597],
  ["AE", "BR", 15, "Mudokon", 1000, 340, 360],
  ["AE", "BR", 11, "Mudokon", 1625, 860, 880],
];
test("standing: placed creatures stand on their trap doors and lifts, a Scrab patrolling there", () => {
  for (const [g, short, id, name, x1, y1, y] of PLACED) {
    const r = recordAt(g, short, id, name, x1, y1);
    assert.equal(r.y - DOWN[g], y, `${g} ${short} P${id} ${name} (${x1},${y1})`);
    if (name === "Scrab") assert.equal(r.cycle.brain, "scrab");
  }
});
