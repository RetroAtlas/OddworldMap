// The pixels lit by the lines the games draw light with, a sleeper's Z, the rays it bursts into and
// a strike's sparks: their corners as the render routines place them, and each line stepped as the
// PlayStation's GPU steps a shaded one.
// Importable in bare Node: no DOM.

// a corner's place about the effect's point and the tenths of the colour it takes
const Z = [
  [-4, -4, 8],
  [4, -4, 10],
  [-4, 4, 7],
  [4, 4, 5],
];
// the ends of a burst's rays, the inner first
const RAYS = [
  [-3, -4, -6, -7],
  [3, -4, 6, -7],
  [4, -1, 7, -1],
  [-4, 1, -7, 1],
  [-3, 4, -6, 7],
  [3, 4, 6, 7],
];
const SPARK_RGB = [31, 31, 127];

// the lines of an effect, each a run of corners: a Z is one line, a ray and a spark one each
export function linesOf({ kind, burst, segs, scale, rgb = SPARK_RGB }) {
  const corner = ([x, y, tenths]) => ({
    x: Math.trunc(x * scale),
    y: Math.trunc(y * scale),
    rgb: rgb.map((v) => Math.trunc((v * tenths) / 10)),
  });
  if (kind === "z" && !burst) return [Z.map(corner)];
  return (kind === "z" ? RAYS : segs).map(([x0, y0, x1, y1]) =>
    [
      [x0, y0, 5],
      [x1, y1, 10],
    ].map(corner),
  );
}

// a pixel for each step of a stretch's longer way, both its ends among them, the colour shared out
// between theirs. A step halfway between two rows lights the one nearer the right end, and halfway
// between two columns the left
function stepped(a, b) {
  const [from, to] = a.x < b.x ? [a, b] : [b, a];
  const [across, down] = [to.x - from.x, to.y - from.y];
  const steps = Math.max(across, Math.abs(down));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = steps && i / steps;
    return {
      x: from.x + Math.ceil(t * across - 0.5),
      y: from.y + Math.sign(down) * Math.floor(Math.abs(t * down) + 0.5),
      rgb: from.rgb.map((v, c) => Math.round(v + t * (to.rgb[c] - v))),
    };
  });
}

// each pixel an effect's lines light, about the one its point falls on, and what each adds to it: a
// corner where two stretches of a line meet is lit by both
export const litPixels = (e) =>
  linesOf(e).flatMap((run) => run.slice(1).flatMap((to, i) => stepped(run[i], to)));
