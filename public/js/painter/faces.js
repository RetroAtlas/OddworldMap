// The pixels of the shaded polygons the games draw, each filled as the PlayStation's GPU fills one.
// Importable in bare Node: no DOM.

// a triangle's pixels, row by row from its highest corner to short of its lowest and, along a row,
// from its left side to short of its right, each corner's colour shared out between the three
function filled([a, b, c]) {
  const sides = [
    [a, b],
    [b, c],
    [c, a],
  ];
  const [top, foot] = [Math.min(a.y, b.y, c.y), Math.max(a.y, b.y, c.y)];
  const twice = (p, q) => (p.x - a.x) * (q.y - a.y) - (q.x - a.x) * (p.y - a.y);
  const out = [];
  for (let y = top; y < foot; y++) {
    const crossed = sides
      .filter(([p, q]) => p.y > y !== q.y > y)
      .map(([p, q]) => p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y));
    for (let x = Math.ceil(Math.min(...crossed)); x < Math.max(...crossed); x++) {
      const [ofB, ofC] = [twice({ x, y }, c), twice(b, { x, y })].map((v) => v / twice(b, c));
      const shade = (v, k) => Math.round(v + ofB * (b.rgb[k] - v) + ofC * (c.rgb[k] - v));
      out.push({ x, y, rgb: a.rgb.map(shade) });
    }
  }
  return out;
}

// the pixels of a set of polygons in the order the game's draw list has them go down, the last first,
// each of its four corners as the first three and the last three
export const facePixels = (faces) =>
  [...faces].reverse().flatMap(([a, b, c, d]) => [...filled([a, b, c]), ...filled([b, c, d])]);
