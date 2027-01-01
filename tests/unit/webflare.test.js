import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord } from "../../public/js/engine/motion.js";
import { drawList } from "../../public/js/painter/draworder.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { swapped } from "./madeup.js";
import { allRecords, data, sheets } from "./spriterecords.js";

const set = sheets.AE;
const WEBS = [...new Set(allRecords("AE").map((o) => o.t))].filter(
  (t) => t.name === "ParamiteWebLine",
);
// a placed web line's two pictures, at a scale
function web(path, place, scale = 0) {
  const lvl = data.AE.levels.find((l) => l.short === "PV");
  const was = lvl.paths.find((p) => p.id === path);
  const t = { ...was.tlvs[place], fields: { ...was.tlvs[place].fields, scale } };
  const there = swapped(was, was.tlvs[place], t);
  return { t, path: there, recs: spriteDraws(data.AE, lvl, there, t, set) };
}
const at = (r, tick) => {
  const shown = resolveRecord(r, set, tick);
  return shown && [shown.y, shown.frame];
};

test("web line: its flare waits out its roll, runs down the line and starts again past its foot, in the orb's own frames, where the disc's update has it", () => {
  // a line of PV P1 from 321 to 353, which rolls a wait of eight
  const [flare] = web(1, 46).recs;
  for (const [tick, want] of [
    [1, null],
    [7, null],
    [8, [321, 3]],
    [9, [323, 4]],
    [24, [353, 3]],
    [25, [321, 4]],
    [41, [353, 4]],
    [42, [321, 4]],
  ])
    assert.deepEqual(at(flare, tick), want, `${tick}`);
  // a unit a tick in the background
  const [behind] = web(1, 46, 1).recs;
  assert.deepEqual(
    [7, 8, 9, 40, 41].map((tick) => at(behind, tick)?.[0] ?? null),
    [null, 321, 322, 353, 321],
  );
});

test("web line: the flare is the chant orb at three tenths, added over the line it runs on", () => {
  const { t, path, recs } = web(1, 46);
  const [flare, line] = recs;
  assert.deepEqual(
    [flare.anim, flare.scale, flare.layer, flare.blend, flare.semi, flare.rgb, flare.apart],
    ["ChantOrb_Particle", 0.3, 24, 1, true, [100, 100, 100], true],
  );
  assert.deepEqual([flare.x, flare.y], [line.x, line.tile.top]);
  assert.equal(web(1, 46, 1).recs[0].layer, 5);
  const scene = { sprites: new Map([[t, recs]]), set, tick: 9, patrolAt: 9 };
  const order = drawList({ scene, path }).map(({ picture }) => picture.anim);
  assert.deepEqual(order, ["ParamiteWeb", "ChantOrb_Particle"]);
});

test("web line: every placed one runs a flare from its top to its foot and no further", () => {
  assert.equal(WEBS.length, 25);
  const rolls = new Set();
  for (const { t, r } of allRecords("AE")) {
    if (t.name !== "ParamiteWebLine" || r.anim !== "ChantOrb_Particle") continue;
    const { length, speed } = r.cycle.p;
    const ys = Array.from({ length: 600 }, (_, tick) => at(r, tick + 1)?.[0]);
    const seen = ys.filter((y) => y !== undefined).map((y) => y - r.y);
    rolls.add(ys.findIndex((y) => y !== undefined));
    assert.equal(Math.min(...seen), 0);
    assert.ok(Math.max(...seen) <= length && Math.max(...seen) > length - speed, `${length}`);
  }
  assert.ok(rolls.size > 5 && Math.max(...rolls) < 10, "they start apart");
});
