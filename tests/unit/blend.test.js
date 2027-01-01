import { test } from "node:test";
import assert from "node:assert/strict";
import { addedAt, passesOf, shaded } from "../../public/js/painter/blend.js";

// what the canvas makes of a source at an alpha over a background, by the operators the passes name
const COMPOSED = {
  "source-over": (b, f, a) => f * a + b * (1 - a),
  lighter: (b, f, a) => Math.min(255, b + f * a),
  lighten: Math.max,
  difference: (b, f) => Math.abs(b - f),
};
const SEE_THROUGH = 254,
  COVERS = 255;
const F = [200, 40, 80],
  B = [100, 60, 16];

// a background once a frame of one texel has gone down over it
function under(semi, blend, kind, rgb = [128, 128, 128]) {
  let back = B;
  for (const pass of passesOf(semi, blend)) {
    const px = shaded([...F, kind], pass, rgb);
    if (px) back = back.map((b, c) => COMPOSED[pass.op](b, px[c], px[3] / 255));
  }
  return back.map(Math.round);
}

test("blend: a texel marked see-through goes down by the polygon's mode: half of each, added, taken away, a quarter of it added", () => {
  const by = (mode) => under(true, mode, SEE_THROUGH);
  assert.deepEqual(by(0), [150, 50, 48]);
  assert.deepEqual(by(1), [255, 100, 96]);
  assert.deepEqual(by(2), [0, 20, 0]);
  assert.deepEqual(by(3), [150, 70, 36]);
});

test("blend: a texel with no mark covers what stands behind it in every mode, and every texel does on a solid polygon", () => {
  for (const mode of [0, 1, 2, 3]) {
    assert.deepEqual(under(true, mode, COVERS), F, `mode ${mode}`);
    assert.deepEqual(under(false, mode, COVERS), F, `solid, mode ${mode}`);
    assert.deepEqual(under(false, mode, SEE_THROUGH), F, `solid, marked, mode ${mode}`);
  }
});

test("blend: a texel is modulated by the object's colour, 128 being neutral, and goes no further than white", () => {
  assert.deepEqual(under(false, 0, COVERS, [64, 128, 255]), [100, 40, 159]);
  assert.deepEqual(under(false, 0, COVERS, [255, 0, 1]), [255, 0, 0]);
  assert.deepEqual(under(true, 1, SEE_THROUGH, [64, 128, 32]), [200, 100, 36]);
});

test("blend: a pass that draws none of a frame's texels has no picture", () => {
  const pictures = (kind) => passesOf(true, 1).map((p) => !!shaded([...F, kind], p, B));
  assert.deepEqual(pictures(SEE_THROUGH), [false, true]);
  assert.deepEqual(pictures(COVERS), [true, true]);
  assert.deepEqual(pictures(0), [false, false]);
});

test("blend: a plain colour is added whole by the additive mode and a quarter of it by the fourth, as a see-through texel is", () => {
  for (const mode of [1, 3]) {
    const added = B.map((b, c) => Math.round(Math.min(255, b + F[c] * addedAt(mode))));
    assert.deepEqual(added, under(true, mode, SEE_THROUGH), `mode ${mode}`);
  }
});
