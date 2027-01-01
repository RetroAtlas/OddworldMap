import { test } from "node:test";
import assert from "node:assert/strict";
import { moveOnLineFixed } from "../../public/js/engine/linewalk.js";

test("line walk: a point is moved along its line as the disc's own routine moves it, short of its stride on a slope, onto the line joined to it or near past either end, and nowhere past the last", () => {
  // [the lines, their links, the line it is on, its point, how far, where the disc's routine has it]
  for (const [lines, links, i, x, y, dist, want] of [
    [[[1298, 1169, 1373, 1169]], [], 0, 86851973, 76611584, 1055002, [0, 87906975, 76611584]],
    [[[402, 890, 380, 890]], [], 0, 24927964, 58327040, 303870, null],
    [[[490, 1136, 490, 1136]], [], 0, 32112640, 74448896, 868276, [0, 32980916, 74448896]],
    [[[1891, 897, 1891, 927]], [], 0, 123928576, 60387115, 83949, [0, 123928576, 60471064]],
    [[[431, 387, 524, 310]], [], 0, 31788366, 22429518, 196553, [0, 31907186, 22331139]],
    [[[498, 917, 643, 1202]], [], 0, 35173634, 65082451, 7692732, [0, 38662807, 71940481]],
    [
      [
        [2393, 1115, 2305, 1010],
        [2302, 1009, 2215, 1140],
      ],
      [],
      0,
      153638779,
      69267740,
      4166724,
      [1, 150766672, 66272182],
    ],
    [
      [
        [1566, 633, 1566, 640],
        [1575, 641, 1806, 1017],
      ],
      [[-1, 1]],
      0,
      102629376,
      41603599,
      1021738,
      [1, 103575132, 42587928],
    ],
    [
      [
        [871, 353, 875, 369],
        [872, 371, 864, 347],
      ],
      [],
      1,
      57110870,
      24204290,
      4668614,
      [0, 57251728, 23813699],
    ],
    [
      [
        [317, 790, 208, 797],
        [215, 797, 215, 1144],
      ],
      [],
      1,
      14090240,
      52808985,
      -4237215,
      [0, 16638981, 52039050],
    ],
  ]) {
    const on = moveOnLineFixed(
      lines.map((l) => [...l, 8]),
      links,
      i,
      x,
      y,
      dist,
    );
    assert.deepEqual(on && [on.line, on.x, on.y], want, JSON.stringify(lines));
  }
});
