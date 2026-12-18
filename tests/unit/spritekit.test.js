import { test } from "node:test";
import assert from "node:assert/strict";
import { inCamera } from "../../public/js/rules/spritekit.js";
import { AE_GEOMETRY, AO_GEOMETRY } from "./fixtures.js";

test("inCamera: a point is in its cell's camera on the camera's window, cut to whole units, the window's far ends in, and one in the slack beside a window is in none", () => {
  const held = (geo, points) => points.map(([x, y]) => inCamera(geo, x, y));
  const all = (answer, points) => points.map(() => answer);
  // Oddysee's window lies 256 across and 120 down its cell of 1,024 by 480
  const inside = [
    [256, 120],
    [624, 360],
    [624.99, 360.99],
    [440, 240],
    [1280, 600],
    [1648, 840],
  ];
  const beside = [
    [255, 240],
    [255.99, 240],
    [625, 240],
    [440, 119],
    [440, 361],
    [1279, 600],
    [1649, 840],
    [0, 0],
    [1023, 479],
  ];
  assert.deepEqual(held(AO_GEOMETRY, inside), all(true, inside));
  assert.deepEqual(held(AO_GEOMETRY, beside), all(false, beside));
  // Exoddus's opens its cell of 375 by 260
  const within = [
    [0, 0],
    [-0.5, -0.5],
    [368, 240],
    [368.99, 240.99],
    [375, 260],
    [743, 500],
  ];
  const past = [
    [369, 100],
    [374, 100],
    [100, 241],
    [100, 259],
    [744, 300],
    [400, 501],
  ];
  assert.deepEqual(held(AE_GEOMETRY, within), all(true, within));
  assert.deepEqual(held(AE_GEOMETRY, past), all(false, past));
});
