import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveSounds } from "../../public/js/engine/motion.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { data, sheets } from "./spriterecords.js";

// what a fresh game builds of an object whose state hangs on a switch, over made-up records

// the animations a rule draws of the first object of a type a path places, its fields set another way
function drawn(g, short, id, name, fields) {
  const lvl = data[g].levels.find((l) => l.short === short);
  const path = structuredClone(lvl.paths.find((p) => p.id === id));
  const t = path.tlvs.find((o) => o.name === name);
  Object.assign(t.fields, fields);
  return spriteDraws(data[g], lvl, path, t, sheets[g]).map((r) => r.anim);
}

test("built: a trap door is drawn closed where a fresh game's reading of its switch is another than its start state, the always-on id reading on, and open where it is the same, as both discs' constructors build it", () => {
  for (const [g, short, id, art] of [
    ["AO", "R1", 16, "R1_TrapDoor"],
    ["AE", "SV", 8, "Trap_Door_Tribal"],
  ]) {
    const state = (start_state, switch_id) =>
      drawn(g, short, id, "TrapDoor", { start_state, switch_id }).join().replace(`${art}_`, "");
    assert.deepEqual(
      [state(0, 0), state(0, 9), state(1, 1), state(1, 0), state(0, 1), state(2, 1), state(2, 0)],
      ["Open", "Open", "Open", "Closed", "Closed", "Closed", "Closed"],
      g,
    );
  }
});

test("built: a door stands as its record starts it whatever its switch, both discs' constructors taking the always-on id as none, Exoddus's shut at any start state but none and Oddysee's at any word of door_closed but none; an Exoddus tasks door whose eight hubs all read on sets a switch of its own as it is built and stands the other way", () => {
  const ae = (fields) => drawn("AE", "MI", 1, "Door", fields).join();
  const shut = "Door_Mines_Closed";
  assert.deepEqual(
    [0, 1, 7].map((switch_id) => [0, 1, 2].map((start_state) => ae({ start_state, switch_id }))),
    Array(3).fill(["", shut, shut]),
  );
  // the record's hubs are all the always-on id
  const tasks = (start_state, switch_id, more) =>
    ae({ door_type: 3, start_state, switch_id, ...more });
  assert.deepEqual(
    [tasks(1, 7), tasks(0, 7), tasks(1, 1), tasks(1, 0), tasks(1, 7, { hub_8_id: 9 })],
    ["", shut, shut, shut, shut],
  );
  assert.equal(ae({ door_type: 2, start_state: 1, switch_id: 7 }), shut, "another type of door");
  const ao = (fields) => drawn("AO", "R1", 15, "Door", fields).join();
  assert.deepEqual(
    [0, 1, 7].map((switch_id) => [0, 1, 2].map((door_closed) => ao({ door_closed, switch_id }))),
    Array(3).fill(["", "Door_RuptureFarms_Closed", "Door_RuptureFarms_Closed"]),
  );
  // the ten of Exoddus's on the always-on id, three shut
  const always = data.AE.levels.flatMap((lvl) =>
    lvl.paths.flatMap((path) =>
      path.tlvs
        .filter((t) => t.name === "Door" && t.fields.switch_id === 1)
        .map((t) => [t.fields.start_state, spriteDraws(data.AE, lvl, path, t, sheets.AE).length]),
    ),
  );
  assert.deepEqual(
    [always.length, always.filter(([start, drawn]) => start === drawn).length],
    [10, 10],
  );
  assert.equal(always.filter(([start]) => start === 1).length, 3);
});

test("built: a shut door of Exoddus's stands twelve units over the floor its record reaches, six in the background, or in from the record's corner over none, with its own offsets added, in every level alike", () => {
  const fields = { start_state: 1, switch_id: 0, door_type: 0, x_offset: 2, y_offset: 3 };
  const door = (scale) => ({
    name: "Door",
    x1: 100,
    y1: 40,
    x2: 124,
    y2: 100,
    fields: { ...fields, scale },
  });
  const floor = (type) => [[0, 90, 368, 90, type]];
  for (const [scale, lines, y] of [
    [0, floor(0), 90 - 12 + 3],
    [1, floor(4), 90 - 6 + 3],
    [0, [], 40 + 24 + 3],
    [1, [], 40 + 24 + 3],
  ]) {
    const stood = new Map();
    for (const lvl of data.AE.levels)
      for (const placed of lvl.paths) {
        const t = door(scale);
        const [r] = spriteDraws(data.AE, lvl, { ...placed, lines, tlvs: [t] }, t, sheets.AE);
        if (r) stood.set(r.anim, (stood.get(r.anim) ?? new Set()).add(`${r.x},${r.y}`));
      }
    assert.equal(stood.size, 7, "each level's own door, and the Barracks' metal one");
    const places = new Set([...stood.values()].flatMap((at) => [...at]));
    assert.equal(places.size, 1, [...places].join(" "));
    assert.equal(+[...places][0].split(",")[1], y, `scale ${scale}, ${lines.length} floors`);
  }
});

test("built: a drill starts on at any word of its start state but none, as its constructor reads it", () => {
  const lvl = data.AE.levels.find((l) => l.short === "MI");
  const path = structuredClone(lvl.paths.find((p) => p.id === 4));
  const t = path.tlvs.find((o) => o.name === "Drill");
  const starts = (start_state_on) => {
    t.fields.start_state_on = start_state_on;
    return spriteDraws(data.AE, lvl, path, t, sheets.AE)[0].cycle.p.startOn;
  };
  assert.deepEqual([0, 1, 2, -1].map(starts), [false, true, true, true]);
});

test("built: a meat saw stands twelve units across from its record's corner, its blade and its motor alike, and is heard by that point against its camera's window, both ends among it", () => {
  const { worldW, winX, visW } = data.AO.geometry;
  const farms = data.AO.levels.find((l) => l.short === "R1");
  const path = structuredClone(farms.paths.find((p) => p.id === 20));
  const saw = path.tlvs.find((o) => o.name === "MeatSaw");
  const left = Math.floor(saw.x1 / worldW) * worldW + winX;
  const stood = (x1) => {
    [saw.x1, saw.x2] = [x1, saw.x2 + x1 - saw.x1];
    return spriteDraws(data.AO, farms, path, saw, sheets.AO);
  };
  const hums = ([blade]) => (resolveSounds(blade, sheets.AO, 1)?.shots.length ?? 0) > 0;
  for (const [x1, heard] of [
    [left - 13, false],
    [left - 12, true],
    [left + visW - 12, true],
    [left + visW - 11, false],
  ]) {
    const recs = stood(x1);
    assert.deepEqual([recs.map((r) => r.x), hums(recs)], [[x1 + 12, x1 + 12], heard], `${x1}`);
  }
});

test("built: a meat saw and a drill are drawn on the screen of the camera that builds them, wherever a rise or a stroke carries their point, and are handed that camera's window, so a saw whose rise tops out on the screen above sounds nothing there or on its own", () => {
  const { worldW, worldH, winX, winY, visW, visH } = data.AO.geometry;
  const farms = data.AO.levels.find((l) => l.short === "R1");
  const path = structuredClone(farms.paths.find((p) => p.id === 20));
  const saw = path.tlvs.find((o) => o.name === "MeatSaw");
  const left = Math.floor(saw.x1 / worldW) * worldW + winX;
  const top = Math.floor(saw.y1 / worldH) * worldH + winY;
  const win = [left, top, left + visW, top + visH];
  const sawn = (max_rise_time) => {
    saw.fields.max_rise_time = max_rise_time;
    return spriteDraws(data.AO, farms, path, saw, sheets.AO);
  };
  const asks = ([blade]) => {
    let n = 0;
    for (let T = 1; T <= 30; T++) n += resolveSounds(blade, sheets.AO, T)?.shots.length ?? 0;
    return n > 0;
  };
  const within = saw.y1 - top;
  for (const [rise, heard] of [
    [within, true],
    [within + 1, false],
  ]) {
    const recs = sawn(rise);
    assert.deepEqual(
      recs.map((r) => [r.anim, r.camAt]),
      ["MeatSaw_Idle", "MeatSawMotor"].map((anim) => [anim, { x: saw.x1, y: saw.y1 }]),
    );
    assert.deepEqual([recs[0].y, recs[0].cycle.p.win, asks(recs)], [saw.y1 - rise, win, heard]);
  }
  const mines = data.AE.levels.find((l) => l.short === "MI");
  const shaft = mines.paths.find((p) => p.id === 4);
  const drill = shaft.tlvs.find((o) => o.name === "Drill");
  const [bit] = spriteDraws(data.AE, mines, shaft, drill, sheets.AE);
  const at = { x: Math.floor((drill.x1 + drill.x2) / 2), y: Math.floor((drill.y1 + drill.y2) / 2) };
  const g = data.AE.geometry;
  const [x, y] = [Math.floor(at.x / g.worldW) * g.worldW, Math.floor(at.y / g.worldH) * g.worldH];
  assert.deepEqual([bit.camAt, bit.cycle.p.win], [at, [x, y, x + g.visW, y + g.visH]]);
});

test("built: a background animation is drawn in its art's own colours whatever its record holds, both discs' constructors building it a raw texture", () => {
  for (const [g, short, layers] of [
    ["AO", "E1", [undefined]],
    ["AE", "MI", [0, 1, 2, 3]],
  ]) {
    const lvl = data[g].levels.find((l) => l.short === short);
    const path = structuredClone(lvl.paths.find((p) => p.id === 1));
    const t = path.tlvs.find((o) => o.name === "BackgroundAnimation");
    for (const layer of layers)
      for (const is_semi_trans of [0, 1])
        for (const semi_trans_mode of [0, 1, 2, 3]) {
          Object.assign(t.fields, { layer, is_semi_trans, semi_trans_mode });
          const [{ rgb, semi, blend }, ...more] = spriteDraws(data[g], lvl, path, t, sheets[g]);
          assert.deepEqual(
            [rgb, semi, blend, more],
            [[128, 128, 128], is_semi_trans === 1, semi_trans_mode, []],
            `${g} ${JSON.stringify(t.fields)}`,
          );
        }
  }
});
