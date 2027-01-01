// A walk along a path's lines as Oddysee's executable computes it, in raw 16.16, slower on a slope
// than its stride since the length of a line comes out over its own.
// No DOM, so it stays importable in bare Node.

import { nextLine, prevLine } from "./collide.js";
import { fpDiv } from "./patrolkit.js";

const FP = 65536;

// its product of two 16.16 numbers, cut down, and its root of one, six steps from half the number and
// so over the root of most
const mul = (a, b) => Math.floor((a * b) / FP) | 0;
function root(v) {
  if (v === 0 || v === 1) return v;
  let r = fpDiv(v, 2 * FP);
  for (let i = 0; i < 6; i++) r = fpDiv((r + fpDiv(v, r)) | 0, 2 * FP);
  return r;
}
const far = (x, y) => root((mul(x, x) + mul(y, y)) | 0);
const LONG = 180; // how far a line runs, across and down together, whose length is taken whole

// PathLine::MoveOnLine: the point `dist` further along line `i`, carried onto the line joined to it
// past either end, or null where the chain ends
export function moveOnLineFixed(lines, links, i, x, y, dist) {
  const [ax, ay, bx, by] = lines[i];
  const [across, down] = [bx - ax, by - ay];
  const onto = (j, end, d) =>
    j === null
      ? null
      : moveOnLineFixed(lines, links, j, lines[j][end] * FP, lines[j][end + 1] * FP, d);
  const next = (d) => onto(nextLine(lines, links, i, true), 0, d);
  const prev = (d) => onto(prevLine(lines, links, i, true), 2, d);
  if (across === 0 && down !== 0) {
    const way = Math.sign(down);
    const to = y + way * dist;
    const [over, short] = [(to - by * FP) * way, (to - ay * FP) * way];
    if (over > 0) return next(over);
    return short < 0 ? prev(short) : { line: i, x, y: to };
  }
  let dx = across < 0 ? -dist : dist,
    dy = 0;
  if (down !== 0) {
    const length =
      Math.abs(across) + Math.abs(down) > LONG
        ? Math.floor(Math.sqrt(across * across + down * down)) * FP
        : far(across * FP, down * FP);
    const share = fpDiv(FP, length);
    dx = mul(dist, mul(across * FP, share));
    dy = mul(dist, mul(down * FP, share));
  }
  const way = Math.sign(across);
  if (Math.sign(x + dx - bx * FP) === way) return next(far(dx, dy) - far(bx * FP - x, by * FP - y));
  if (Math.sign(x + dx - ax * FP) === -way)
    return prev(far(ax * FP - x, ay * FP - y) - far(dx, dy));
  return { line: i, x: x + dx, y: y + dy };
}
