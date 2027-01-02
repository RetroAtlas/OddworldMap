import { test } from "node:test";
import assert from "node:assert/strict";
import { facePixels } from "../../public/js/painter/faces.js";

const at = (x, y, red) => ({ x, y, rgb: [red, 127, 0] });
// a set's pixels as rows of the red each takes, a point where none is lit and every red one is lit by
function rows(faces) {
  const lit = facePixels(faces);
  const [xs, ys] = [lit.map((p) => p.x), lit.map((p) => p.y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const across = Array.from({ length: Math.max(...xs) - left + 1 }, (_, k) => left + k);
  const down = Array.from({ length: Math.max(...ys) - top + 1 }, (_, k) => top + k);
  const reds = (x, y) => lit.filter((p) => p.x === x && p.y === y).map((p) => p.rgb[0]);
  const row = (y) => across.map((x) => reds(x, y).join("/") || ".").join(" ");
  return [`${left},${top}`, ...down.map(row)];
}

test("faces: a polygon is filled from its left and its top to short of its right and its foot, its colours shared out between its corners", () => {
  const square = [at(0, 0, 0), at(0, 4, 0), at(4, 0, 40), at(4, 4, 40)];
  assert.deepEqual(rows([square]), ["0,0", ...new Array(4).fill("0 10 20 30")]);
  // whichever way round its corners run
  const [a, b, c, d] = square;
  for (const turned of [
    [a, c, b, d],
    [d, b, c, a],
    [b, a, d, c],
  ])
    assert.deepEqual(rows([turned]), rows([square]));
  const slope = [at(0, 0, 100), at(6, 0, 40), at(0, 3, 10), at(0, 3, 10)];
  assert.deepEqual(rows([slope]), [
    "0,0",
    "100 90 80 70 60 50",
    "70 60 50 40 . .",
    "40 30 . . . .",
  ]);
  const shades = facePixels([slope]).map((p) => p.rgb.slice(1));
  assert.deepEqual(shades, new Array(12).fill([127, 0]));
  assert.deepEqual(facePixels([[a, at(2, 2, 9), at(4, 4, 9), at(4, 4, 9)]]), []);
  assert.deepEqual(facePixels([[a, at(8, 0, 9), at(4, 0, 9), at(2, 0, 9)]]), []);
});

test("faces: two that share an edge leave no pixel of it bare and light none of it twice, and of two that lie across each other the first goes down last", () => {
  const fan = [
    [at(178, 36, 0), at(180, 42, 0), at(180, 34, 12), at(182, 42, 12)],
    [at(180, 34, 12), at(182, 42, 12), at(182, 32, 24), at(184, 42, 24)],
  ];
  assert.deepEqual(rows(fan), [
    "178,33",
    ". . . 18 23 .",
    ". . 12 17 22 .",
    ". 6 11 16 20 .",
    "0 5 9 14 19 .",
    ". 3 8 13 18 .",
    ". 2 6 12 17 23",
    ". 0 5 11 16 22",
    ". . 3 9 14 20",
    ". . 2 8 13 19",
  ]);
  const flat = (x, red) => [at(x, 0, red), at(x, 1, red), at(x + 2, 0, red), at(x + 2, 1, red)];
  assert.deepEqual(rows([flat(0, 1), flat(1, 2)]), ["0,0", "1 2/1 2"]);
});
