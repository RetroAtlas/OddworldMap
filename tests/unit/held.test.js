import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRecord, wallMeets } from "../../public/js/engine/motion.js";
import { filedCell } from "../../public/js/model/model.js";
import { cameraOf } from "../../public/js/painter/placement.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { swapped } from "./madeup.js";
import { GAMES, allRecords, data, sheets } from "./spriterecords.js";

// the kinds an update or a change of screen ends with the camera that built them
const HELD = {
  AO: [
    "BackgroundAnimation",
    "BoomMachine",
    "HoneySack",
    "LiftMudokon",
    "MeatSack",
    "RingMudokon",
    "RockSack",
    "SecurityClaw",
    "SecurityOrb",
    "SlingMudokon",
    "ZBall",
  ],
  AE: [
    "BackgroundAnimation",
    "BoneBag",
    "BoomMachine",
    "MeatSack",
    "RockSack",
    "SecurityClaw",
    "SecurityOrb",
    "SlapLock",
    "TorturedMudokon",
  ],
};
// the pictures of one its own render lays, which tests no frame of theirs
const UNTESTED = { TorturedMudokon: ["Tortured_Mudokon_Tears", "Electric_Wall"] };

// the records of a placed object at a scale, its corner so far from its own screen's
function at(g, short, id, place, scale, wx, wy) {
  const lvl = data[g].levels.find((l) => l.short === short);
  const path = lvl.paths.find((p) => p.id === id);
  const t = path.tlvs[place];
  const geo = data[g].geometry;
  const cell = filedCell(t, path, geo, g);
  const x1 = (cell % path.w) * geo.worldW + geo.winX + wx;
  const y1 = Math.floor(cell / path.w) * geo.worldH + geo.winY + wy;
  const made = {
    ...t,
    x1,
    y1,
    x2: x1 + t.x2 - t.x1,
    y2: y1 + t.y2 - t.y1,
    fields: { ...t.fields, scale },
  };
  const there = swapped(path, t, made);
  assert.equal(filedCell(made, there, geo, g), cell, `${g} ${short} P${id} keeps its camera`);
  return spriteDraws(data[g], lvl, there, made, sheets[g]);
}

// [the object, its scale, its corner from its screen's, the frames the disc's render draws], each
// built by its path's own factory and run in tools/oddmap/r3000.py
const EDGES = [
  [["AO", "R1", 15, 164], 0, [364, 100], [2, 3, 4]],
  [["AO", "R1", 15, 164], 0, [150, 260], [0, 3]],
  [["AO", "R1", 15, 164], 1, [150, 251], [0]],
  [["AO", "F2", 2, 18], 0, [-10, 100], [0, 1, 2, 3, 4, 5, 6]],
  [["AO", "F2", 2, 18], 0, [377, 100], [0, 4, 7]],
  [["AO", "F2", 2, 18], 0, [150, 270], [0, 1, 2, 4]],
  [["AO", "F2", 2, 18], 1, [-7, 100], [2, 4]],
  [["AO", "F2", 2, 18], 1, [150, 255], [0, 1, 2, 4]],
  [["AE", "BW", 3, 135], 0, [150, 2], [0]],
  [["AE", "BW", 3, 135], 1, [-7, 100], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]],
  [["AE", "BW", 3, 135], 1, [150, 2], [0, 1, 9, 10, 11]],
  [["AE", "PV", 10, 50], 0, [-10, 100], [0, 1, 2, 3, 4, 5, 6]],
  [["AE", "PV", 10, 50], 1, [-7, 100], [2, 4]],
];
test("held: what goes with its camera is drawn in the frames whose own rect reaches its screen and in no other, as both discs' render draws it", () => {
  for (const [object, scale, [wx, wy], frames] of EDGES) {
    const [r] = at(...object, scale, wx, wy);
    const set = sheets[object[0]];
    const a = set.anims[r.anim];
    const drawn = new Set();
    for (let tick = 1; tick <= a.frames.length * a.fps; tick++) {
      const shown = resolveRecord(r, set, tick);
      if (shown) drawn.add(shown.frame);
    }
    const where = `${object} scale ${scale} at ${wx}, ${wy}`;
    assert.deepEqual([...drawn], frames, where);
    const cam = cameraOf(r, r, data[object[0]].geometry);
    assert.deepEqual([cam.wx, cam.wy], r.held.win.slice(0, 2), where);
  }
});

test("held: every picture of such a kind is drawn on the screen of the camera that builds it, wherever its point lies", () => {
  for (const g of GAMES) {
    const geo = data[g].geometry;
    const kinds = new Set();
    for (const { path, t, r } of allRecords(g)) {
      if (!HELD[g].includes(t.name)) continue;
      kinds.add(t.name);
      const cell = filedCell(t, path, geo, g);
      const left = (cell % path.w) * geo.worldW + geo.winX,
        top = Math.floor(cell / path.w) * geo.worldH + geo.winY;
      const where = `${g} ${t.name}@${t.x1},${t.y1}`;
      const win = UNTESTED[t.name]?.includes(r.anim)
        ? undefined
        : [left, top, left + geo.visW, top + geo.visH];
      assert.deepEqual(r.held?.win, win, where);
      const { wx, wy } = cameraOf(r, r, geo);
      assert.deepEqual([wx, wy], [left, top], where);
    }
    assert.deepEqual([...kinds].sort(), HELD[g], g);
  }
});

test("held: an electric wall buzzes for what lives beside it though none of its frames is drawn", () => {
  const wall = { kind: "wall", game: "AO", seed: 0, half: false, at: { x: 500, y: 300 } };
  const [orb] = at("AO", "D1", 1, 32, 0, 100, -40);
  const set = sheets.AO;
  assert.equal(resolveRecord(orb, set, 1), null);
  const near = { ...orb, x: 530, y: 290 };
  const r = { anim: "Electric_Wall", x: 500, y: 300, scale: 1, flip: false, frame: 0 };
  assert.deepEqual(
    wallMeets({ ...r, cycle: { ...wall, near: [{ rec: near, first: false }] } }, set, 3),
    ["reach"],
  );
  assert.equal(resolveRecord(near, set, 1), null);
});
