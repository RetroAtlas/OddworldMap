import { test } from "node:test";
import assert from "node:assert/strict";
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
