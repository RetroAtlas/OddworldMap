import { test } from "node:test";
import assert from "node:assert/strict";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { under } from "./madeup.js";
import { GAMES, data } from "./spriterecords.js";

// the colour each object's code draws its pictures in and how it lays them down, over made-up
// records

const grey = (v) => [v, v, v];
const yards = (rgb) => ({ E1: rgb, E2: rgb });

// a type, which of its pictures, the levels its constructor names a colour for and the one it takes
// in every other level
const all = (types, named, other) => types.map((type) => [type, /./, named, other]);
const BY_LEVEL = {
  AO: [
    ["AbeStart", /./, { ...yards(grey(25)), D1: [125, 125, 95], D2: [120, 120, 90] }, grey(102)],
    ...all(["Mudokon", "LiftMudokon", "RingMudokon"], yards(grey(25)), [87, 103, 67]),
    ["Slig", /./, yards(grey(127)), [102, 127, 118]],
    ["Slog", /./, yards(grey(48)), grey(127)],
    ["Dove", /./, yards(grey(30)), grey(105)],
    ["BirdPortal", /Dove/, yards(grey(30)), grey(105)],
    ["SecurityClaw", /Upper/, yards([105, 55, 55]), grey(127)],
    ["SecurityClaw", /Lower/, yards([80, 55, 55]), grey(127)],
    ["Mine", /^Mine$/, yards(grey(50)), grey(105)],
    ["UXB", /^UXB/, yards(grey(127)), grey(105)],
    ["TimedMine", /^TimedMine/, yards(grey(60)), grey(127)],
    ["MovingBomb", /./, { ...yards([30, 30, 55]), D2: grey(100) }, grey(127)],
    ["FallingItem", /./, { L1: [77, 120, 190] }, grey(105)],
    ["LiftPoint", /^Lift/, {}, grey(105)],
  ],
  AE: [
    [
      "AbeStart",
      /./,
      { NE: [102, 102, 80], PV: [120, 90, 120], SV: [102, 70, 90], FD: [120, 102, 82] },
      grey(102),
    ],
    ["Mudokon", /./, {}, [87, 103, 67]],
    ...all(["Slig", "Slurg"], {}, [102, 127, 118]),
    ["SlamDoor", /./, {}, [102, 87, 118]],
    ["Glukkon", /./, {}, grey(137)],
    ["Paramite", /./, {}, grey(105)],
    ["LiftPoint", /^Lift/, { BA: grey(107) }, grey(127)],
    ["MovingBomb", /./, { BA: grey(97) }, grey(127)],
    ["UXB", /^UXB/, { NE: grey(137) }, grey(127)],
    ...all(["CrawlingSlig", "Fleech", "Scrab"], { NE: grey(137) }, grey(127)),
    ...all(["SecurityOrb", "SecurityClaw", "Drill"], { NE: grey(137) }, grey(127)),
    ...all(["BoneBag", "MeatSack"], { NE: grey(137) }, grey(127)),
    ...all(["Slog", "Lever", "FootSwitch", "TrapDoor", "PullRingRope"], {}, grey(127)),
  ],
};

// a type, which of its pictures and how its code lays them where that is not as most are laid: as a
// raw texture, which 128 stands for, in a mode that adds, or solid, blending no pixel
const RAW = grey(128);
const LAID = {
  AO: [
    ["Mine", /Flash/, { rgb: RAW, semi: true, blend: 0 }],
    ["UXB", /^Bomb/, { rgb: RAW, semi: true, blend: 1 }],
    ["TimedMine", /^Bomb/, { rgb: RAW, semi: true, blend: 1 }],
    ["FlintLockFire", /Gourd/, { rgb: RAW, semi: true, blend: 0 }],
    ["Dove", /./, { semi: false }],
    ["BirdPortal", /Dove/, { semi: false }],
    ["RockSack", /./, { semi: false }],
    ["LiftPoint", /Wheel/, { semi: false }],
    ["BoomMachine", /Pipe/, { semi: false }],
    ["BellHammer", /./, { semi: false }],
  ],
  AE: [
    ["Mine", /Flash/, { rgb: RAW, semi: true, blend: 0 }],
    ["UXB", /^Bomb/, { rgb: RAW, semi: true, blend: 1 }],
    ["MineCar", /Tread/, { rgb: grey(127), semi: false }],
    ["TorturedMudokon", /Tears|Electric/, { rgb: RAW, semi: false }],
    ["BirdPortal", /Dove/, { semi: false }],
    ["RockSack", /./, { semi: false }],
    ["LiftPoint", /Wheel/, { semi: false }],
    ["BoomMachine", /Pipe/, { semi: false }],
  ],
};

// the pictures of a type its rule draws of the first object it draws any of, under every level's name
function everywhere(g, type, pictures) {
  for (const lvl of data[g].levels)
    for (const path of lvl.paths)
      for (const t of path.tlvs) {
        if (t.name !== type) continue;
        const drawn = (as) =>
          spriteDraws(data[g], as, path, t, under(g, lvl, path, as)).filter(
            (r) => r.anim && pictures.test(r.anim),
          );
        if (drawn(lvl).length)
          return data[g].levels.flatMap((as) => drawn(as).map((r) => ({ as: as.short, r })));
      }
  return assert.fail(`${g} draws no ${type}`);
}

test("colours: an object lit by its level is drawn in the colour its constructor takes there, the last row of a table of tints standing for every level the table leaves out", () => {
  for (const g of GAMES)
    for (const [type, pictures, named, other] of BY_LEVEL[g])
      for (const { as, r } of everywhere(g, type, pictures))
        assert.deepEqual(r.rgb, named[as] ?? other, `${g} ${type} ${r.anim} in ${as}`);
});

test("colours: a picture its object's code lays another way than most, as a raw texture in the colours it is stored in or solid, is drawn so", () => {
  for (const g of GAMES)
    for (const [type, pictures, how] of LAID[g])
      for (const { as, r } of everywhere(g, type, pictures)) {
        const laid = Object.fromEntries(Object.keys(how).map((k) => [k, r[k]]));
        assert.deepEqual(laid, how, `${g} ${type} ${r.anim} in ${as}`);
      }
});
