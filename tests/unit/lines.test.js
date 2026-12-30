import { test } from "node:test";
import assert from "node:assert/strict";
import { litPixels } from "../../public/js/painter/lines.js";

// what an effect adds to one channel about its point, row by row over a square reaching so far
function added(e, reach, channel = 0) {
  const side = 2 * reach + 1;
  const rows = Array.from({ length: side }, () => new Array(side).fill(0));
  for (const { x, y, rgb } of litPixels(e)) rows[y + reach][x + reach] += rgb[channel];
  return rows;
}

test("lines: a Z is one line of three stretches, each corner at its share of the colour, a joint lit by both that meet there", () => {
  assert.deepEqual(added({ kind: "z", scale: 0.4, rgb: [14, 14, 4] }, 1), [
    [11, 13, 28],
    [0, 12, 0],
    [18, 8, 7],
  ]);
  const grown = { kind: "z", scale: 0.7, rgb: [70, 70, 20] };
  assert.deepEqual(added(grown, 2), [
    [56, 60, 63, 67, 140],
    [0, 0, 0, 65, 0],
    [0, 0, 60, 0, 0],
    [0, 54, 0, 0, 0],
    [98, 46, 42, 39, 35],
  ]);
  assert.deepEqual(added(grown, 2, 2)[4], [28, 13, 12, 11, 10]);
  const whole = litPixels({ ...grown, scale: 1 }).map(({ x, y }) => [x, y]);
  assert.equal(whole.length, 27);
  assert.deepEqual(
    [0, 9, 18].map((from) => [whole[from], whole[from + 8]]),
    [
      [
        [-4, -4],
        [4, -4],
      ],
      [
        [-4, 4],
        [4, -4],
      ],
      [
        [-4, 4],
        [4, 4],
      ],
    ],
  );
});

test("lines: a Z's burst is six rays out from it, from half its colour to the whole of it", () => {
  assert.deepEqual(added({ kind: "z", burst: true, scale: 0.6, rgb: [35, 35, 10] }, 4), [
    [0, 35, 0, 0, 0, 0, 0, 35, 0],
    [0, 0, 26, 0, 0, 0, 26, 0, 0],
    [0, 0, 0, 17, 0, 17, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [35, 26, 17, 0, 0, 0, 17, 26, 35],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 17, 0, 17, 0, 0, 0],
    [0, 0, 26, 0, 0, 0, 26, 0, 0],
    [0, 35, 0, 0, 0, 0, 0, 35, 0],
  ]);
  const whole = litPixels({ kind: "z", burst: true, scale: 1, rgb: [70, 70, 20] });
  const at = (shade) => whole.filter((p) => p.rgb[0] === shade).map(({ x, y }) => [x, y]);
  assert.deepEqual(at(35), [
    [-3, -4],
    [3, -4],
    [4, -1],
    [-4, 1],
    [-3, 4],
    [3, 4],
  ]);
  assert.deepEqual(at(70), [
    [-6, -7],
    [6, -7],
    [7, -1],
    [-7, 1],
    [-6, 7],
    [6, 7],
  ]);
});

test("lines: a spark's line is a dim blue brightening outward, its ends cut toward its point at its scale", () => {
  const line = (scale) => litPixels({ kind: "lines", segs: [[-1.9, 0.9, -5.9, 0.9]], scale });
  const shades = (px) => px.map(({ x, y, rgb }) => `${x},${y} ${rgb.join(" ")}`);
  assert.deepEqual(shades(line(1)), [
    "-5,0 31 31 127",
    "-4,0 27 27 111",
    "-3,0 23 23 95",
    "-2,0 19 19 79",
    "-1,0 15 15 63",
  ]);
  assert.deepEqual(shades(line(0.5)), ["-2,0 31 31 127", "-1,0 23 23 95", "0,0 15 15 63"]);
});

// four sparks of one strike as a frame of Exoddus shows them, a pixel long of a corner each way
test("lines: a step halfway between two pixels lights the one the console does", () => {
  const middle = (...seg) => {
    const px = litPixels({ kind: "lines", segs: [seg], scale: 1 });
    assert.equal(px.length, 3);
    return [px[1].x, px[1].y];
  };
  assert.deepEqual(middle(-2, 3, -3, 5), [-3, 4]);
  assert.deepEqual(middle(0, -1, -1, -3), [-1, -2]);
  assert.deepEqual(middle(2, 2, 4, 3), [3, 3]);
  assert.deepEqual(middle(-2, -1, -4, -2), [-3, -1]);
});
