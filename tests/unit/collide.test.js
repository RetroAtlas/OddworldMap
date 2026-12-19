import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  boundingRect,
  camVoidX,
  camVoidY,
  followX,
  inCamera,
  moveOnLine,
  nextLine,
  onEndOfLine,
  prevLine,
  raycast,
  raycastDiag,
  raycastDown,
  raycastFixed,
  rectsMeet,
  snapAt,
  snapX,
  tlvAt,
  wallHit,
} from "../../public/js/engine/collide.js";
import { AE_GEOMETRY, AO_GEOMETRY } from "./fixtures.js";

// a floor, a wall up from its end, a ledge off the wall's top, and a slope back down
const LINES = [
  [0, 100, 100, 100, 0],
  [100, 100, 100, 50, 1],
  [100, 50, 200, 50, 0],
  [200, 50, 250, 100, 0],
];
const LINKS = [
  [-1, 1],
  [0, 2],
  [1, 3],
  [2, -1],
];
const near = (a, b) => Math.abs(a - b) < 1e-9;

test("raycast: the nearest crossing of an asked type, a parallel line never counting", () => {
  assert.deepEqual(raycast(LINES, 50, 0, 50, 200, [0]), { line: 0, x: 50, y: 100 });
  assert.equal(raycast(LINES, 0, 100, 100, 100, [0]), null, "a ray along the floor misses it");
  assert.deepEqual(raycast(LINES, 50, 75, 150, 75, [1]), { line: 1, x: 100, y: 75 });
  assert.equal(raycast(LINES, 50, 75, 150, 75, [0]), null, "the wall is not a floor");
  assert.deepEqual(
    raycast(LINES, 225, 0, 225, 200, [0]),
    { line: 3, x: 225, y: 75 },
    "a slope interpolates",
  );
});

test("raycastDown: the nearest line of the asked types under the ray, interpolated along a slope", () => {
  const lines = [
    [0, 100, 100, 100, 0], // floor at 100
    [0, 80, 100, 80, 4], // background floor above it
    [0, 90, 100, 110, 1], // a sloping wall: y = 90 + x/5
    [200, 50, 300, 50, 0], // out of reach on x
  ];
  assert.equal(raycastDown(lines, 50, 70, 120, [0]), 100);
  assert.equal(raycastDown(lines, 50, 70, 120, [4]), 80);
  assert.equal(raycastDown(lines, 50, 70, 120, [0, 1]), 100); // the wall meets x=50 at y=100 too
  assert.equal(raycastDown(lines, 25, 70, 120, [1]), 95);
  assert.equal(raycastDown(lines, 50, 70, 90, [0]), null); // the ray stops short
  assert.equal(raycastDown(lines, 150, 0, 500, [0]), null);
  // a vertical line is parallel to the probe, which the engine's raycast never counts
  assert.equal(raycastDown([...lines, [50, 60, 50, 130, 1]], 50, 70, 120, [1]), 100);
  assert.equal(raycastDown([[50, 60, 50, 130, 0]], 50, 70, 120, [0]), null);
});

test("raycastDown and raycastDiag: the vertical probe's nearest y, and the diagonal's crossing with its line", () => {
  assert.equal(raycastDown(LINES, 50, 0, 200, [0]), 100);
  assert.equal(raycastDown(LINES, 150, 0, 200, [0]), 50);
  assert.equal(raycastDown(LINES, 225, 0, 200, [0]), 75);
  const hit = raycastDiag(LINES, 210, 0, 240, 120, [0]);
  assert.ok(near(hit.x, 230) && near(hit.y, 80), `${hit.x} ${hit.y}`);
  assert.deepEqual(hit.line, [200, 50, 250, 100]);
});

test("wallHit and onEndOfLine: the probe above the feet against the plane's walls, and the floor a grid ahead of the snapped foot", () => {
  assert.equal(wallHit(LINES, 90, 100, 25, 15, false), true);
  assert.equal(wallHit(LINES, 50, 100, 25, 15, false), false, "fifteen units short of it");
  assert.equal(
    wallHit(LINES, 90, 100, 25, 15, true),
    false,
    "a background probe asks the background's wall types",
  );
  assert.equal(
    onEndOfLine("AE", LINES, 20, 100, false, true, 1),
    true,
    "nothing a grid left of the floor's start",
  );
  assert.equal(onEndOfLine("AE", LINES, 20, 100, false, false, 1), false);
});

test("nextLine and prevLine: the links first, else a line whose matching end lies within eight units, Exoddus wanting the same type", () => {
  assert.equal(nextLine(LINES, LINKS, 0, false), 1);
  assert.equal(prevLine(LINES, LINKS, 1, false), 0);
  assert.equal(nextLine(LINES, LINKS, 3, false), null, "the chain ends");
  assert.equal(
    nextLine(LINES, null, 0, false),
    null,
    "the wall is another type, so Exoddus does not step onto it",
  );
  assert.equal(nextLine(LINES, null, 0, true), 1, "Oddysee does");
  assert.equal(prevLine(LINES, null, 2, false), null);
  assert.equal(prevLine(LINES, null, 2, true), 1);
  assert.equal(nextLine(LINES, null, 2, false), 3, "the slope shares the ledge's type");
});

test("moveOnLine: a stride along the line, carried onto the linked line past either end, null where the chain ends", () => {
  assert.deepEqual(moveOnLine(LINES, LINKS, 0, 50, 100, 10, false), { line: 0, x: 60, y: 100 });
  assert.deepEqual(
    moveOnLine(LINES, LINKS, 0, 90, 100, 20, false),
    { line: 1, x: 100, y: 90 },
    "ten up the wall",
  );
  assert.deepEqual(
    moveOnLine(LINES, LINKS, 1, 100, 60, 20, false),
    { line: 2, x: 110, y: 50 },
    "over the top onto the ledge",
  );
  const slope = moveOnLine(LINES, LINKS, 2, 190, 50, 20, false);
  assert.equal(slope.line, 3);
  assert.ok(
    near(slope.x, 200 + 10 / Math.SQRT2) && near(slope.y, 50 + 10 / Math.SQRT2),
    "ten units down the slope",
  );
  assert.equal(moveOnLine(LINES, LINKS, 3, 240, 90, 50, false), null, "off the slope's end");
  assert.deepEqual(
    moveOnLine(LINES, LINKS, 2, 105, 50, -10, false),
    { line: 1, x: 100, y: 55 },
    "backwards off the ledge, five down the wall",
  );
});

test("tlvAt: the first object of the name whose rectangle meets the probe, edges inclusive", () => {
  const tlvs = [{ name: "T", x1: 10, y1: 10, x2: 20, y2: 20 }];
  assert.equal(tlvAt(tlvs, 20, 5, 30, 10, "T"), tlvs[0], "touching at a corner counts");
  assert.equal(tlvAt(tlvs, 21, 5, 30, 10, "T"), null);
  assert.equal(tlvAt(tlvs, 20, 5, 30, 10, "U"), null);
  // the probe's ends are cut to whole units, toward zero
  assert.equal(tlvAt(tlvs, 20.9, 5, 30, 10, "T"), tlvs[0]);
  assert.equal(tlvAt(tlvs, 0, 0, 9.9, 15, "T"), null);
  assert.equal(tlvAt(tlvs, 15, 20.9, 15, 30, "T"), tlvs[0]);
  assert.equal(tlvAt(tlvs, 15, 0, 15, 9.9, "T"), null);
  assert.equal(tlvAt(tlvs, 30, 5, 20.9, 10, "T"), tlvs[0]);
  assert.equal(tlvAt(tlvs, 15, 30, 15, 20.9, "T"), tlvs[0]);
  const edge = [{ name: "T", x1: 0, y1: 0, x2: 5, y2: 5 }];
  assert.equal(tlvAt(edge, -0.9, -0.9, -0.5, -0.5, "T"), edge[0]);
});

// the slope's end with a line nine units on, one eight units on, and a wall down from that one's end
const NEAR = [...LINES, [259, 100, 320, 100, 0], [258, 100, 300, 100, 0], [300, 100, 300, 150, 1]];
const NEAR_LINKS = [...LINKS.slice(0, 3), [2, -1], [-1, -1], [3, 6], [5, -1]];

test("nextLine: the eight-unit neighbour is taken and a nine-unit one is not, in array order", () => {
  assert.equal(
    nextLine(NEAR, null, 3, false),
    5,
    "the line nine units on is passed over for the one eight on",
  );
  assert.equal(prevLine(NEAR, null, 5, false), 3);
  assert.equal(
    prevLine(NEAR, null, 4, false),
    null,
    "nothing ends within eight units of the nine-unit line's start",
  );
});

test("moveOnLine: a stride back off a vertical line's start lands on the line before it, either way the wall runs", () => {
  assert.deepEqual(
    moveOnLine(NEAR, NEAR_LINKS, 1, 100, 95, -10, false),
    { line: 0, x: 95, y: 100 },
    "down an upward wall onto the floor",
  );
  assert.deepEqual(
    moveOnLine(NEAR, NEAR_LINKS, 6, 300, 105, -10, false),
    { line: 5, x: 295, y: 100 },
    "up a downward wall onto the ledge",
  );
  assert.deepEqual(
    moveOnLine(NEAR, NEAR_LINKS, 6, 300, 140, 20, false),
    null,
    "and off the downward wall's end",
  );
});

test("raycast: a crossing whose determinant is under a unit is skipped as parallel", () => {
  assert.equal(raycast([[0, 0, 1, 1, 0]], 0, 0.5, 0.5, 0.5, [0]), null);
  assert.deepEqual(
    raycast([[0, 0, 10, 10, 0]], 0, 5, 10, 5, [0]),
    { line: 0, x: 5, y: 5 },
    "a longer line crosses",
  );
});

// what both PlayStation executables' raycast answers for each ray set by hand, in raw 16.16, as the
// model has it: a file tools/well_trace.py writes
test("raycastFixed: the engine's own arithmetic, the ray cut to 24.8 toward zero and its crossing placed by a quotient of the determinant's whole part", () => {
  const { lines, rays } = JSON.parse(
    readFileSync(new URL("../fixtures/collide-runs.json", import.meta.url), "utf8"),
  );
  const both = [0, 4];
  for (const { ray, kinds, hit } of rays) assert.deepEqual(raycastFixed(lines, ...ray, kinds), hit);
  // the same crossing in whole arithmetic lies on the floor itself
  assert.deepEqual(raycast(lines, 50.5, 90.25, 52.75, 105.5, both), {
    line: 0,
    x: 50.5 + (2.25 * 9.75) / 15.25,
    y: 100,
  });
});

test("snapAt: Exoddus snaps the world x itself, Oddysee the x within the point's own camera", () => {
  const geo = { worldW: 1024, worldH: 480 };
  for (const x of [0, 112, 117, 1336, 5000])
    assert.equal(snapAt("AE", geo, x, false), snapX("AE", x, false));
  assert.equal(snapAt("AO", geo, 1024 + 312, false), 1024 + snapX("AO", 312, false));
  assert.equal(snapAt("AO", geo, 2048 + 100, true), 2048 + snapX("AO", 100, true));
  assert.equal(snapAt("AO", geo, 312, false), snapX("AO", 312, false));
});

test("boundingRect: a frame's own rect, mirrored and upended with the object, scaled toward zero, at its truncated place", () => {
  const frame = [0, 0, 0, 30, 40, -15, -35, -13, -35, 8, -9];
  assert.deepEqual(boundingRect(frame, 100, 200, 1, false), [87, 165, 108, 191]);
  assert.deepEqual(boundingRect(frame, 100, 200, 1, true), [92, 165, 113, 191], "x mirrored");
  assert.deepEqual(boundingRect(frame, 100, 200, 1, false, true), [87, 209, 108, 235], "upended");
  assert.deepEqual(boundingRect(frame, 100, 200, 0.5, true, true), [96, 204, 106, 217], "both");
  assert.deepEqual(
    boundingRect(frame, 100.9, 200.5, 0.5, false),
    [94, 183, 104, 196],
    "half scale truncates -6.5 to -6 and -17.5 to -17",
  );
});

test("rectsMeet: rects that share only an edge meet", () => {
  assert.ok(rectsMeet([0, 0, 10, 10], [10, 10, 20, 20]));
  assert.ok(!rectsMeet([0, 0, 10, 10], [11, 0, 20, 10]));
  assert.ok(!rectsMeet([0, 0, 10, 10], [0, 11, 10, 20]));
});

test("snapX: 25-unit squares and 13 at half, each game from its own origin", () => {
  // Oddysee counts from 15 (full) and 11 (half); a remainder of 13 or 7 rounds up
  assert.equal(snapX("AO", 15, false), 15);
  assert.equal(snapX("AO", 27, false), 15);
  assert.equal(snapX("AO", 28, false), 40);
  assert.equal(snapX("AO", 11, true), 11);
  assert.equal(snapX("AO", 18, true), 24);
  // Exoddus counts from 12 at full scale and, at half, from 6 inside its 375-unit cell
  assert.equal(snapX("AE", 12, false), 12);
  assert.equal(snapX("AE", 25, false), 37);
  assert.equal(snapX("AE", 24, false), 12);
  assert.equal(snapX("AE", 381, true), 381);
  assert.equal(snapX("AE", 388, true), 394);
});

test("void: Oddysee's skippers carry a point in the gap between screens to the next one's edge", () => {
  // the first screen spans 256..624; twelve units of margin count as on it
  assert.equal(camVoidX(503, 1, 12), null);
  assert.equal(camVoidX(636, 3, 12), null);
  assert.equal(camVoidX(640, 3, 12), 1268, "walking right lands twelve inside the next screen");
  assert.equal(camVoidX(1260, -3, 12), 636, "walking left lands twelve past the first's edge");
  assert.equal(camVoidX(1270, -3, 12), null);
  assert.equal(camVoidY(300, 1, 12), null);
  assert.equal(camVoidY(400, 2, 12), 588, "falling lands twelve above the next screen's top");
  assert.equal(camVoidY(400, -2, 12), 372, "rising lands twelve under the first's bottom");
});

test("followX: within the cell of the camera in view Oddysee snaps where asked, and carries an object leaving a side of the screen a grid past the next screen's far column or short of its second", () => {
  const at = (x, velx, snap = true, half = false) => followX(x, velx, half, 1024, 4096, snap);
  assert.deepEqual(at(1324.4, 0), { x: 1314, carried: false });
  assert.equal(at(1324.4, 0, false), null);
  assert.deepEqual(at(1051.6, 0), { x: 1039, carried: false });
  // a snap of 640 lies right of the screen, one of 615 on it
  assert.deepEqual(at(1654, 2.7), { x: 2288, carried: true });
  assert.deepEqual(at(1651, 2.7), { x: 1639, carried: false });
  assert.deepEqual(at(1674, 0), { x: 1664, carried: false });
  assert.deepEqual(at(1674, -2.7), { x: 1664, carried: false });
  // a snap of 240 lies left of it, one of 265 on it
  assert.deepEqual(at(1274, -2.7), { x: 640, carried: true });
  assert.deepEqual(at(1274, -2.7, false), { x: 640, carried: true });
  assert.deepEqual(at(1277, -2.7), { x: 1289, carried: false });
  assert.deepEqual(at(1274, 2.7), { x: 1264, carried: false });
  assert.deepEqual(at(1274, 0), { x: 1264, carried: false });
  // at half scale the columns are thirteen apart from 245
  assert.deepEqual(at(1274, -1.4, true, true), { x: 635, carried: true });
  assert.deepEqual(at(1654, 1.4, true, true), { x: 2293, carried: true });
  assert.deepEqual(at(1324, 0, true, true), { x: 1321, carried: false });
});

test("followX: an object leaving the path's first screen leftward or its last rightward stands unsnapped, the cell's own edges being no part of it", () => {
  assert.equal(followX(250, -2.7, false, 0, 4096, true), null);
  assert.equal(followX(1024, -2.7, false, 0, 4096, true), null);
  assert.deepEqual(followX(1025, -2.7, false, 1024, 4096, true), { x: 640, carried: true });
  assert.equal(followX(3722, 2.7, false, 3072, 4096, true), null);
  assert.deepEqual(followX(2698, 2.7, false, 2048, 4096, true), { x: 3312, carried: true });
  // an x on the cell's own edge is outside it
  assert.equal(followX(1024, 0, false, 1024, 4096, true), null);
  assert.equal(followX(2048, 0, false, 1024, 4096, true), null);
});

test("followX: outside the cell of the camera in view Oddysee snaps nothing, tests the screen's sides unsnapped and carries a column further", () => {
  const at = (x, velx, half = false) => followX(x, velx, half, 0, 4096, true);
  assert.equal(at(1324.4, 0), null);
  assert.equal(at(1324.4, 2.7), null);
  assert.deepEqual(at(1649.9, 2.7), { x: 2263, carried: true });
  assert.equal(at(1648.9, 2.7), null);
  assert.equal(at(1649.9, 0), null);
  assert.deepEqual(at(1279.9, -2.7), { x: 665, carried: true });
  assert.equal(at(1280, -2.7), null);
  assert.equal(at(1279.9, 2.7), null);
  assert.equal(at(1279.9, 0), null);
  assert.deepEqual(at(1279.9, -1.4, true), { x: 648, carried: true });
  assert.deepEqual(at(1649.9, 1.4, true), { x: 2280, carried: true });
});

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
