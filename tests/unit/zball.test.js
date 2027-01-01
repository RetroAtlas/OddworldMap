import { test } from "node:test";
import assert from "node:assert/strict";
import { layerAt, resolveRecord } from "../../public/js/engine/motion.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { swapped } from "./madeup.js";
import { data, sheets } from "./spriterecords.js";

// a swinging ball of the Paramonian Temple, started on the way out, with fields of its own, its
// corner so far from its screen's where given, drawn as another level's where named
const TEMPLE = data.AO.levels.find((l) => l.short === "F2");
const TRIAL = TEMPLE.paths.find((p) => p.id === 3);
const [BALL] = TRIAL.tlvs.filter((t) => t.name === "ZBall" && t.fields.start_position === 1);
function ball(fields, corner = null, lvl = TEMPLE) {
  const { worldW, worldH, winX, winY } = data.AO.geometry;
  const [wx, wy] = corner ?? [];
  const x = corner ? Math.floor(BALL.x1 / worldW) * worldW + winX + wx : BALL.x1;
  const y = corner ? Math.floor(BALL.y1 / worldH) * worldH + winY + wy : BALL.y1;
  const made = {
    ...BALL,
    x1: x,
    y1: y,
    x2: x + BALL.x2 - BALL.x1,
    y2: y + BALL.y2 - BALL.y1,
    fields: { ...BALL.fields, ...fields },
  };
  return spriteDraws(data.AO, lvl, swapped(TRIAL, BALL, made), made, sheets.AO);
}

test("swinging ball: at each speed and scale it is in front of the scenery and behind it on the ticks the disc's update has it there", () => {
  // [its fields, [tick, its frame, its layer]...], each run on the disc (F2.OVL 0x800c5558)
  for (const [fields, ...states] of [
    [{ speed: 1 }, [7, 7, 36], [8, 8, 22], [19, 19, 22], [20, 20, 36], [33, 7, 36], [34, 8, 22]],
    [{ speed: 1, scale: 1 }, [7, 7, 17], [8, 8, 3], [19, 19, 3], [20, 20, 17]],
    [{ speed: 2 }, [21, 7, 36], [22, 7, 22], [57, 19, 22], [58, 19, 36]],
    [{}, [14, 7, 36], [15, 7, 22], [38, 19, 22], [39, 19, 36]],
  ]) {
    const [r] = ball(fields);
    for (const [tick, ...state] of states)
      assert.deepEqual(
        [resolveRecord(r, sheets.AO, tick).frame, layerAt(r, sheets.AO, tick)],
        state,
        `${JSON.stringify(fields)} at ${tick}`,
      );
  }
});

test("swinging ball: it starts on the frame its record's start gives, the first where it names none, in the colours its art is stored in", () => {
  const starts = [0, 1, 2, 5].map((start_position) => ball({ start_position })[0].frame);
  assert.deepEqual(starts, [6, 0, 13, 0]);
  const [r] = ball({});
  assert.deepEqual([r.rgb, r.y - BALL.y1, r.scale], [[128, 128, 128], 5, 1]);
});

test("swinging ball: one whose point lies off its screen is gone from its first update, the edges on it, and no level but the Paramonian Temple loads its art", () => {
  const drawn = (...corner) => ball({}, corner).length;
  assert.deepEqual([drawn(0, 100), drawn(368, 100), drawn(150, 0), drawn(150, 240)], [1, 1, 1, 1]);
  assert.deepEqual(
    [drawn(-1, 100), drawn(369, 100), drawn(150, -1), drawn(150, 241)],
    [0, 0, 0, 0],
  );
  for (const lvl of data.AO.levels)
    assert.equal(ball({}, null, lvl).length, lvl === TEMPLE ? 1 : 0, lvl.short);
});
