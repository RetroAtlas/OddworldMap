import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveEffects } from "../../public/js/engine/givenoff.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { data, sheets } from "./spriterecords.js";

const set = sheets.AE;
const LVL = data.AE.levels.find((l) => l.short === "BW");
const PATH = LVL.paths.find((p) => p.id === 14);
const ALARMS = PATH.tlvs.filter((t) => t.name === "Alarm");

// the alarms of a screen with fields of their own, each one's records
function screen(...fields) {
  const tlvs = fields.map((own) => ({ ...ALARMS[0], fields: { ...ALARMS[0].fields, ...own } }));
  return tlvs.map((t) => spriteDraws(data.AE, LVL, { ...PATH, tlvs }, t, set));
}
// the red it lays at each tick, as the ticks each shade stands from
function reds(r, ticks) {
  const out = [];
  for (let tick = 1; tick <= ticks; tick++) {
    const [tint] = resolveEffects(r, set, tick);
    const red = tint?.rgb[0] ?? 0;
    if (red !== (out.at(-1)?.[1] ?? 0)) out.push([tick, red]);
  }
  return out;
}

test("alarm: on a switch that reads on it reddens its screen in rounds of forty ticks, for as long as its record has it last, on the disc's ticks", () => {
  const rise = (tick) => [0, 1, 2, 3].map((k) => [tick + k, 25 * (k + 1)]);
  const fall = (tick) => [0, 1, 2, 3].map((k) => [tick + k, 75 - 25 * k]);
  const [[r]] = screen({ duration: 9000 });
  assert.deepEqual(reds(r, 90), [...rise(2), ...fall(22), ...rise(42), ...fall(62), ...rise(82)]);
  for (const [duration, last] of [
    [0, null],
    [1, 3],
    [10, 12],
    [44, 46],
  ]) {
    const [[brief]] = screen({ duration });
    assert.deepEqual(reds(brief, 400).at(-1) ?? null, last && [last, 0], `${duration}`);
  }
  // a duration is read with no sign
  const [[long]] = screen({ duration: -536 });
  const red = (tick) => resolveEffects(long, set, tick)[0]?.rgb[0];
  assert.deepEqual([64970, 65010].map(red), [100, undefined]);
});

test("alarm: its red is added at a quarter over its own screen, and is no part of it to point at", () => {
  for (const t of ALARMS) {
    const [r] = spriteDraws(data.AE, LVL, PATH, t, set);
    const [tint] = resolveEffects(r, set, 9);
    const cam = { x: Math.floor((t.x1 + t.x2) / 2), y: Math.floor((t.y1 + t.y2) / 2) };
    assert.deepEqual(tint, { kind: "tint", ...cam, rgb: [100, 0, 0], blend: 3, layer: 39, cam });
    assert.deepEqual([r.anim, r.cycle.free], [null, true]);
  }
});

test("alarm: one whose switch reads off is still, and of two on one screen the first its camera lists goes off alone", () => {
  for (const switch_id of [0, 2, 300]) assert.deepEqual(screen({ switch_id }), [[]]);
  const sounding = (...fields) => screen(...fields).map((recs) => recs.length);
  assert.deepEqual(sounding({}, {}), [1, 0]);
  assert.deepEqual(sounding({ switch_id: 7 }, {}), [0, 1]);
  assert.deepEqual(sounding({ duration: 0 }, {}), [1, 0]);
  const placed = data.AE.levels.flatMap((lvl) =>
    lvl.paths.flatMap((path) =>
      path.tlvs
        .filter((t) => t.name === "Alarm" && spriteDraws(data.AE, lvl, path, t, set).length)
        .map(() => `${lvl.short} P${path.id}`),
    ),
  );
  assert.deepEqual(placed, ["BW P14", "BW P14"]);
});
