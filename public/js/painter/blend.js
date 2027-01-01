// How a frame's texels go down over what stands behind them, as the PlayStation's GPU blends them.
// Importable in bare Node: no DOM.

// A pass draws the texels that cover and the ones the art marks see-through, each kind at its own
// alpha, as the canvas composes them. An additive one first cuts out what the covering texels hide
const CUT = { alphas: [255, 0], black: true, op: "source-over" };
const SOLID = [{ alphas: [255, 255], op: "source-over" }];

// a see-through texel F over a background B, by the polygon's blend mode
const MODES = [
  // half of each
  [{ alphas: [255, 128], op: "source-over" }],
  // B + F
  [CUT, { alphas: [255, 255], op: "lighter" }],
  // B - F, as the greater of the two less F
  [
    { alphas: [0, 255], op: "lighten" },
    { alphas: [0, 255], op: "difference" },
    { alphas: [255, 0], op: "source-over" },
  ],
  // B + F / 4
  [CUT, { alphas: [255, 64], op: "lighter" }],
];

export const passesOf = (semi, blend) => (semi ? MODES[blend & 3] : SOLID);
// the alpha a plain colour is added at over what stands behind it, by a mode that adds
export const addedAt = (blend) => MODES[blend & 3].at(-1).alphas[1] / 255;

// a frame's texels as a pass draws them, each modulated by the object's colour, 128 being neutral,
// or null where the pass draws none of them. The art marks a see-through texel by an alpha of 254
export function shaded(art, { alphas: [cover, clear], black }, rgb) {
  const px = new Uint8ClampedArray(art.length);
  let any = false;
  for (let i = 0; i < art.length; i += 4) {
    const alpha = art[i + 3] && (art[i + 3] === 254 ? clear : cover);
    if (!alpha) continue;
    any = true;
    px[i + 3] = alpha;
    if (!black) for (let c = 0; c < 3; c++) px[i + c] = (art[i + c] * rgb[c]) >> 7;
  }
  return any ? px : null;
}
