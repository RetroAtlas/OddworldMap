import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emitFiles, listed, paced } from "../../tools/walkers.js";

test("walkers: the ground a walker covers and the times it turns about are counted window by window from its first tick, a turn between two windows in the later", () => {
  const at = [NaN, 5, 9.6, 5, 5, 2, 2, 2, 2, 2];
  const flips = [true, false, true, true, false, false, false, false, true, false];
  assert.deepEqual(
    paced((tick) => ({ x: at[tick], flip: flips[tick] }), 3, 3),
    { ground: [5, 3, 0], turns: [1, 1, 2] },
  );
  // one that keeps its track's anchor and how far off it stands has no x of its own
  assert.deepEqual(
    paced((tick) => ({ ax: 10 * tick, dx: tick * tick }), 2, 2),
    { ground: [13, 17], turns: [0, 0] },
  );
  const asked = [];
  paced((tick) => ({ x: asked.push(tick) }));
  assert.deepEqual([asked.length, asked[0], asked.at(-1)], [20000, 1, 20000]);
});

test("walkers: a walker is listed as stopped where a window's ground is under a quarter of its widest, as turning where it covers under 40 units in each and turns about over 50 times in all, and else nowhere", () => {
  const list = (ground, turns = [0, 0, 0]) => listed({ ground, turns });
  assert.equal(list([400, 400, 99]), "stopped");
  assert.equal(list([400, 99, 400]), "stopped");
  assert.equal(list([99, 400, 400]), "stopped");
  assert.equal(list([400, 100, 100], [90, 90, 90]), null);
  assert.equal(list([40, 9, 40], [90, 90, 90]), "stopped");
  assert.equal(list([39, 0, 0], [20, 20, 11]), "turning");
  assert.equal(list([39, 0, 0], [20, 20, 10]), null);
  assert.equal(list([0, 0, 0]), null);
});

test("walkers: the patrolling walkers that stop covering ground and those that turn about where they stand are the committed lists, each a fresh emit", () => {
  for (const [name, text] of emitFiles())
    assert.equal(
      readFileSync(new URL(`../../tools/data/${name}`, import.meta.url), "utf8"),
      text,
      `${name} is not what the brains walk: rerun \`node tools/walkers.js\` and account for each walker its diff moves`,
    );
});
