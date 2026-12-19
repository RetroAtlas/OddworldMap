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
