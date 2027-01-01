import { test } from "node:test";
import assert from "node:assert/strict";
import { poseAt, resolveRecord } from "../../public/js/engine/motion.js";
import { bodyBox, cameraOf } from "../../public/js/painter/placement.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { swapped } from "./madeup.js";
import { allRecords, data, sheets } from "./spriterecords.js";

const geo = data.AE.geometry;
const [BODY, KILLED, FREED] = ["", "_Zap", "_Released"].map((s) => `Tortured_Mudokon${s}`);
const [TEARS, ARC] = ["Tortured_Mudokon_Tears", "Electric_Wall"];
const PLACE = 30;
// the middle one of BR P15 with fields of its own, its corner so far into its screen where given
function tortured(fields = {}, [wx, wy] = []) {
  const lvl = data.AE.levels.find((l) => l.short === "BR");
  const path = lvl.paths.find((p) => p.id === 15);
  const t = path.tlvs[PLACE];
  const over = (at, size, win, want) => (want ?? (at - win) % size) - ((at - win) % size);
  const dx = over(t.x1, geo.worldW, geo.winX, wx),
    dy = over(t.y1, geo.worldH, geo.winY, wy);
  const made = { ...t, x1: t.x1 + dx, x2: t.x2 + dx, y1: t.y1 + dy, y2: t.y2 + dy };
  made.fields = { ...t.fields, ...fields };
  const recs = spriteDraws(data.AE, lvl, swapped(path, t, made), made, sheets.AE);
  return Object.fromEntries(recs.map((r) => [r.anim, r]));
}
// the sheets with dice whose rolls take the bytes given, over and over from the object's own seed
const loaded = (...bytes) => ({
  ...sheets.AE,
  dice: Array.from({ length: 256 }, (_, k) => bytes[((k - PLACE) & 255) % bytes.length]),
});
// numbers as the runs of ones a step apart they fall in
function runs(list) {
  const out = [];
  for (const n of list)
    if (out.at(-1)?.[1] === n - 1) out.at(-1)[1] = n;
    else out.push([n, n]);
  return out.map((run) => [...new Set(run)].join("-")).join(" ");
}
const TICKS = Array.from({ length: 160 }, (_, i) => i + 1);
const frames = (r, set, ticks = TICKS) => ticks.map((tick) => resolveRecord(r, set, tick)?.frame);
const shown = (r, set, ticks = TICKS) => ticks.filter((tick) => resolveRecord(r, set, tick));

test("tortured Mudokon: its body starts in the frame it rolls and, found on its seventh, turns back or goes on through its shock, an arc behind it from there to its last, where the disc's runs have both", () => {
  for (const [bytes, kill, want, arc] of [
    [
      [0],
      0,
      "0-24 0-24 0-24 0-24 0-24 0-24 0-9",
      "1-25 33-50 58-75 83-100 108-125 133-150 158-160",
    ],
    [
      [255],
      0,
      "5-24 0-24 0-24 0-24 0-24 0-24 0-14",
      "1-20 28-45 53-70 78-95 103-120 128-145 153-160",
    ],
    [[128], 0, `3-6${" 1-6".repeat(26)}`, "1-160"],
    [[1], 1, `0-6${" 1-6".repeat(25)} 1-3`, "1-160"],
    [
      [207, 163, 25, 4, 113, 18, 95, 110, 210, 186, 123], // it starts on the frame past its roll
      0,
      "1-6 1-6 1-6 1-24 0-6 1-6 1-24 0-24 0-24 0-24 0-5",
      "1-42 62-79 87-104 112-129 137-154",
    ],
    [
      [163, 25, 4, 113, 18, 175, 195, 192, 129, 29, 6, 193, 241, 87, 114, 174, 89, 156],
      1,
      "0-6 1-6 1-6 1-6 1-15 4-6 1-15 4-15 4-15 4-6 1-15 4-6 1-6 1-15 4-15 4-15 4-6 1-9",
      "1-40 50-58 62-70 74-82 92-100 116-124 128-136 140-148 158-160",
    ],
  ]) {
    const set = loaded(...bytes);
    const recs = tortured({ kill_switch_id: kill });
    const where = `${bytes} kill ${kill}`;
    assert.equal(runs(frames(recs[kill ? KILLED : BODY], set)), want, where);
    assert.equal(runs(shown(recs[ARC], set)), arc, where);
    assert.deepEqual(frames(recs[TEARS], set, [1, 6, 7]), [0, 5, 0], where);
  }
  assert.deepEqual(frames(tortured()[ARC], loaded(1), [1, 25, 26]), [0, 24, 0]);
});

test("tortured Mudokon: one whose release reads on falls for five ticks and is gone, with no tears and no arc, killed or not", () => {
  for (const kill_switch_id of [0, 1]) {
    const recs = tortured({ release_switch_id: 1, kill_switch_id });
    assert.deepEqual(Object.keys(recs), [FREED]);
    assert.equal(runs(frames(recs[FREED], sheets.AE, [1, 2, 3, 4, 5])), "0-4");
    assert.deepEqual(shown(recs[FREED], sheets.AE), [1, 2, 3, 4, 5]);
  }
  // a switch of no other number reads on
  const other = tortured({ release_switch_id: 2, kill_switch_id: 3 });
  assert.deepEqual(Object.keys(other), [TEARS, ARC, BODY]);
});

test("tortured Mudokon: its arc lies under its body and its tears over it, and the box about it holds still as the arc comes and goes", () => {
  const recs = tortured();
  assert.deepEqual(
    Object.values(recs).map((r) => [r.layer, r.scale, r.rgb[0], r.semi]),
    [
      [27, 1, 128, false],
      [26, 1, 128, false],
      [27, 1, 127, true],
    ],
  );
  const set = loaded(0);
  const box = (tick) => bodyBox(Object.values(recs), (r) => poseAt(r, set, tick), geo);
  assert.deepEqual([shown(recs[ARC], set, [25]), shown(recs[ARC], set, [26])], [[25], []]);
  assert.deepEqual(box(26), box(25));
});

test("tortured Mudokon: by its screen's edge its body is drawn in the frames that reach it, its tears and its arc in every one, as the disc's render lays them", () => {
  const set = loaded(0);
  for (const [fields, at, want] of [
    [{}, [-10], "0-24"],
    [{}, [-11], "0-2 4-24"],
    [{}, [-12], "7-24"],
    [{}, [undefined, 0], ""],
    [{}, [undefined, 1], "0-2 4-7 11 15 19 24"],
    [{}, [undefined, 2], "0-7 11 15 19 24"],
    [{ kill_switch_id: 1 }, [-12], "4-15"],
    [{ kill_switch_id: 1 }, [undefined, 3], "0-4 8 12"],
    [{ release_switch_id: 1 }, [undefined, 1], "2-4"],
    [{ release_switch_id: 1 }, [-4], "0-3"],
  ]) {
    const where = JSON.stringify([fields, at]);
    const { [TEARS]: tears, [ARC]: arc, ...rest } = tortured(fields, at);
    const [body] = Object.values(rest);
    const drawn = new Set(frames(body, set).filter((frame) => frame !== undefined));
    assert.equal(runs([...drawn].sort((a, b) => a - b)), want, where);
    const cam = cameraOf(body, body, geo);
    for (const r of tears ? [tears, arc] : []) {
      assert.equal(shown(r, set, TICKS.slice(0, 16)).length, 16, where);
      assert.deepEqual(cameraOf(r, r, geo), cam, where);
    }
  }
});

test("tortured Mudokon: the ten placed writhe apart, each with its own arc from its own shock", () => {
  const placed = allRecords("AE").filter(({ t }) => t.name === "TorturedMudokon");
  const of = (anim) => placed.filter(({ r }) => r.anim === anim).map(({ r }) => r);
  const [bodies, arcs] = [of(BODY), of(ARC)];
  assert.equal(bodies.length, 10);
  assert.ok(new Set(bodies.map((r) => frames(r, sheets.AE, [1])[0])).size > 5);
  const ticks = Array.from({ length: 900 }, (_, i) => i + 1);
  bodies.forEach((body, k) => {
    const [at, lit] = [frames(body, sheets.AE, ticks), frames(arcs[k], sheets.AE, ticks)];
    const ends = at.indexOf(0) < 0 ? ticks.length : at.indexOf(0);
    at.forEach((frame, i) => {
      assert.equal(lit[i] !== undefined, i < ends || frame > 6, `tick ${i + 1}`);
    });
    assert.ok(lit.includes(undefined), "its arc goes out");
  });
});
