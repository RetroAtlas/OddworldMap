import { test } from "node:test";
import assert from "node:assert/strict";
import { BRAINS, STARTS } from "../../public/js/engine/brains.js";
import { brainAt, resolveRecord, wallMeets } from "../../public/js/engine/motion.js";
import { anim, creature } from "./creatures.js";

// a brain that holds its animation's three frames itself: the second from its fourth tick, the
// third from its fifth and the first again from its ninth, with what it finds as each tick begins
const SHOWN = [0, 0, 0, 1, 2, 2, 2, 2, 0, 0];
STARTS.ownFrames = (st) => {
  st.frame = 0;
  st.found = [];
};
BRAINS.ownFrames = (st) => {
  st.found.push([st.m.frame, st.m.last]);
  st.frame = SHOWN[st.tick - 1];
};

test("own frames: a record whose brain holds its animation's frames is shown in the one each tick's step leaves it on, whatever the animation's own hold, and its brain finds the one the last step left", () => {
  const r = creature("Sway", "ownFrames");
  const set = { anims: { Sway: anim(3, 4, true) }, dice: [] };
  const shown = SHOWN.map((_, k) => resolveRecord(r, set, k + 1).frame);
  assert.deepEqual(shown, SHOWN);
  assert.equal(resolveRecord(r, set, 0).frame, 0, "as it is built");
  const { found } = brainAt(r, set, SHOWN.length).state;
  assert.deepEqual(
    found,
    [0, ...SHOWN.slice(0, -1)].map((frame) => [frame, frame === 2]),
  );
});

test("own frames: another's update finds such a brain's object on the frame the last step left it on, whichever of the two updates comes first, as it finds one that leaves its frames to the animation", () => {
  const frames = [0, 1, 2].map((i) => [0, i, 0, 1, 1, 0, 0, -i, 0, i, 0]);
  const r = creature("Sway", "ownFrames");
  const plain = creature("Sway", "idler");
  BRAINS.idler = () => {};
  const found = { true: [], false: [] };
  BRAINS.looker = (st) => {
    for (const first of [true, false])
      found[first].push([r, plain].map((o) => frames.indexOf(st.peer(o, st.tick, first).frame)));
  };
  const set = { anims: { Sway: { ...anim(3, 4, true), frames }, Look: anim(1, 1, true) } };
  resolveRecord(creature("Look", "looker"), set, SHOWN.length);
  const left = [0, ...SHOWN.slice(0, -1)];
  const looped = [0, 0, 0, 0, 0, 1, 1, 1, 1, 2];
  const both = left.map((frame, k) => [frame, looped[k]]);
  assert.deepEqual(found, { true: both, false: both });

  // a wall's update too: the third frame alone reaches the wall, which looks on every third tick
  const reach = [1, 1, 0].map((by, i) => [0, i, 0, 1, 1, 0, 0, by, -20, 30, 0]);
  const wall = {
    Electric_Wall: { ...anim(1, 1, true), frames: [[0, 0, 0, 1, 1, 0, 0, 0, -67, 0, 0]] },
  };
  const beside = (first) => ({ rec: { ...r, x: 554, y: 300, lives: { off: [0, 0] } }, first });
  for (const first of [true, false]) {
    const cycle = { kind: "wall", game: "AO", seed: 0, at: { x: 500, y: 300 } };
    const by = { anim: "Electric_Wall", x: 500, y: 300, scale: 1, flip: false, frame: 0 };
    const met = SHOWN.map(
      (_, k) =>
        wallMeets(
          { ...by, cycle: { ...cycle, near: [beside(first)] } },
          { anims: { Sway: { ...anim(3, 4, true), frames: reach }, ...wall }, dice: [] },
          k + 1,
        )[0],
    );
    assert.deepEqual(
      met,
      left.map((frame) => (frame === 2 ? "reach" : null)),
      `first ${first}`,
    );
  }
});
