import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hear, newMemo } from "../../public/js/chrome/soundmix.js";
import { SETS, heardOn, only, shipped } from "./screens.js";

// the models' runs the pass is held to, a file tools/pass_trace.py writes
const RUNS = JSON.parse(
  readFileSync(new URL("../fixtures/pass-runs.json", import.meta.url), "utf8"),
);

test("soundmix: of the Mines a screen holds the first the path lists alone is heard, four ticks running of every eight", () => {
  // To the Board Room: a UXB at 80 and ten Mines from 81 on one screen, six from 58 on the next
  const boardRoom = shipped("AO", "R6", 6);
  assert.equal(
    only("R", heardOn(boardRoom, "R6P06C04", 25)),
    "3R80 6R81 7R81 8R81 9R81 14R81 15R80 15R81 16R81 17R81 22R81 23R81 24R81 25R81",
  );
  assert.equal(
    only("R", heardOn(boardRoom, "R6P06C05", 17)),
    "6R58 7R58 8R58 9R58 14R58 15R58 16R58 17R58",
  );
  // Zulag 13's seventeen on one screen, from 8
  const zulag = shipped("AE", "BR", 20);
  assert.equal(heardOn(zulag, "BRP20C12", 17), "6R8 7R8 8R8 9R8 14R8 15R8 16R8 17R8");
  // with the first of a screen's not among what a paint stepped, the next is its first
  const less = ({ at }) => at !== 81 && at !== 82;
  assert.equal(only("R", heardOn(boardRoom, "R6P06C04", 9, less)), "3R80 6R83 7R83 8R83 9R83");
});

test("soundmix: a Mine is the first of its own screen wherever the path lists it, one on no screen is none's, and what a Mine asked unheard is not heard once it is the first", () => {
  const mines = { anims: { Mine: SETS.AO.anims.Mine }, dice: [] };
  const mine = () => ({ anim: "Mine", x: 0, y: 0, frame: 0, cycle: { kind: "mine", game: "AO" } });
  const [off, a, b, c] = [mine(), mine(), mine(), mine()];
  const names = new Map([off, a, b, c].map((record, n) => [record, "oabc"[n]]));
  const stood = (tick, ...held) =>
    new Map(
      held.map(([record, cell]) => [
        record,
        { set: mines, tick, patrolAt: tick, cam: cell === null ? null : { cell } },
      ]),
    );
  const through = (from, to, cell, memo, ...held) => {
    const out = [];
    for (let tick = from; tick <= to; tick++) {
      const { heard, cut } = hear(stood(tick, ...held), { cell }, memo);
      out.push(...heard.map((asked) => `${asked.tick}${names.get(asked.record)}`));
      out.push(...cut.map((record) => `cut ${names.get(record)}`));
    }
    return out.join(" ");
  };
  const all = [
    [off, null],
    [a, 5],
    [b, 5],
    [c, 6],
  ];
  assert.equal(through(1, 9, 5, newMemo(), ...all), "6a 7a 8a 9a");
  assert.equal(through(1, 9, 6, newMemo(), ...all), "6c 7c 8c 9c");
  assert.equal(through(1, 9, 7, newMemo(), ...all), "");
  const memo = newMemo();
  assert.equal(through(1, 9, 5, memo, ...all), "6a 7a 8a 9a");
  assert.equal(through(10, 17, 5, memo, [off, null], [b, 5], [c, 6]), "cut a 14b 15b 16b 17b");
});

test("soundmix: a UXB's tick is heard on its own screen, the tick of the light coming on", () => {
  // Block 2 Worker Camps' five on one screen, each a pattern of 2, and three two screens along
  const camps = shipped("AE", "BA", 5);
  assert.equal(
    only("RG", heardOn(camps, "BAP05C08", 27)),
    "3R178 3R179 3R180 3R181 3R182 15G178 15G179 15G180 15G181 15G182 27R178 27R179 27R180 27R181 27R182",
  );
  assert.equal(
    only("RG", heardOn(camps, "BAP05C10", 15)),
    "3R139 3R140 3R141 15G139 15G140 15G141",
  );
  // the Trial of the Swinging Boulder's three, each a pattern of 123
  const trial = shipped("AO", "F2", 3);
  assert.equal(
    heardOn(trial, "F2P03C05", 39),
    "3G14 3G15 3G16 15R14 15R15 15R16 27R14 27R15 27R16 39G14 39G15 39G16",
  );
  const [heard] = hear(trial.frame(3), trial.cam("F2P03C05"), newMemo()).heard;
  assert.deepEqual(
    { ...heard, record: null },
    { record: null, effect: "GreenTick", tick: 3, pitch: null, volume: 35 },
  );
});

test("soundmix: a well's leaf is heard on its well's own screen as it is let go, at a volume and a pitch rolled anew, each well of the screen its own, and one of Exoddus's in the background seven lower", () => {
  // each asking of a leaf's as its tick, its well's place, its volume and its pitch
  const leaves = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect === "Leaf") {
          const { at } = way.records.find(({ record }) => record === asked.record);
          out.push(`${asked.tick}:${at}:${asked.volume}@${asked.pitch}`);
        }
    return out.join(" ");
  };
  // Mudanchee Vault's four of a screen, two of them in the background, the one of the screen beside
  // it, and the Scrabanian Temple's three
  const vault = shipped("AE", "SV", 1);
  assert.equal(
    leaves(vault, "SVP01C06", 50),
    "3:44:17@-790 8:50:19@-884 20:44:12@-871 20:50:19@-788 27:50:22@-895 40:49:12@-849 43:50:24@-760 46:49:13@-898 50:50:23@-771",
  );
  assert.equal(leaves(vault, "SVP01C05", 50), "22:31:24@-843 44:31:19@-725");
  assert.equal(
    leaves(shipped("AO", "D2", 9), "D2P09C02", 40),
    "6:37:21@-781 13:39:21@-727 28:41:21@-772 29:39:24@-790 38:41:19@-884",
  );
});

test("soundmix: a falling item's debris is heard on the item's screen as each piece bounces, a stick or a stone from the side a byte picks at a volume that falls with its burst's age, one in the background's as loud, and a scrap of Oddysee's meat at a pitch of its own", () => {
  // each bounce as its tick, its item's place, its effect's first letter, its volume or its two sides, and its pitch
  const bounces = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (["ParticleBurst", "KillEffect"].includes(asked.effect) && asked.volume !== 90) {
          const { at } = way.records.find(({ record }) => record === asked.record);
          const loud = asked.sides ? asked.sides.join("/") : asked.volume;
          out.push(`${asked.tick}:${at}:${asked.effect[0]}${loud}@${asked.pitch}`);
        }
    return out.join(" ");
  };
  // Rupture Farms Return's meat of one screen, the Bonewerkz's crate of one, and Mudomo Vault's two
  // rocks of a screen, in the background
  assert.equal(
    bounces(shipped("AO", "R2", 7), "R2P07C05", 100),
    "54:109:K50@-1059 74:109:P10/32@-1 80:109:P8/26@1 93:109:P5/17@0 96:109:P24@-1 100:109:P9/28@0",
  );
  assert.equal(
    bounces(shipped("AE", "BW", 1), "BWP01C01", 82),
    "71:6:P57@1 72:6:P38/12@1 72:6:P64@0 73:6:P10/32@-1 76:6:P61@0 81:6:P9/28@0 81:6:P47@-1",
  );
  const vault = shipped("AE", "PV", 5);
  assert.deepEqual(
    vault.records.filter(({ at }) => [33, 34].includes(at)).map(({ record }) => record.scale),
    [0.5, 0.5],
  );
  assert.equal(
    bounces(vault, "PVP05C04", 150),
    "141:33:P10/30@0 141:33:P35/11@1 144:34:P9/29@1 146:34:P12/38@1 147:33:P8/25@1 150:33:P9/28@1 150:33:P9/28@1",
  );
  assert.equal(bounces(vault, "PVP05C03", 55), "");
});

test("soundmix: a falling item's fall is heard on its own screen as it starts and is stopped once it has landed, at each fall, Exoddus's in the background at half the volume, and of Oddysee's farms' the first its screen lists hums for it", () => {
  // each asking of an item's but its debris's as its tick, its effect's first letter, its item's
  // place and its volume, and each stop of an item of the screen's as its tick and its item's place
  const falls = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++) {
      const { heard, stops = [] } = hear(way.frame(tick), way.cam(name), memo);
      const held = (asked) => way.records.find(({ record }) => record === asked.record);
      const placeOf = (asked) => held(asked).at;
      for (const made of stops)
        if (held(made).cam === way.cam(name)) out.push(`${made.tick}!${placeOf(made)}`);
      for (const asked of heard)
        if (["AirStream", "MeatsawIdle", "MeatsawOffscreen"].includes(asked.effect))
          out.push(
            `${asked.tick}${asked.effect[0] + (asked.kept ? "k" : "")}${placeOf(asked)}:${asked.volume}`,
          );
    }
    return out.join(" ");
  };
  // Rupture Farms Return's one of a screen, which hums, Rupture Farms' two of one, which wait on
  // their switches, the Bonewerkz's crate of one, and Mudomo Vault's two of one in the background
  assert.equal(
    falls(shipped("AO", "R2", 7), "R2P07C05", 60),
    "2Ak109:50 25M109:45 26!109 28Ak109:50 50M109:45 52!109 54Ak109:50",
  );
  assert.equal(
    falls(shipped("AO", "R1", 16), "R1P16C05", 90),
    "25M62:45 50M62:45 75M62:45 87M62:45",
  );
  assert.equal(falls(shipped("AE", "BW", 1), "BWP01C01", 70), "13Ak6:50 53!6 66Ak6:50");
  const vault = shipped("AE", "PV", 5);
  assert.equal(falls(vault, "PVP05C04", 110), "81Ak33:25 81Ak34:25 107!33 107!34");
  assert.equal(falls(vault, "PVP05C03", 30), "11Ak18:25");
});

test("soundmix: an item of the farms that lands out of its camera's sight is heard on its own screen on the update after each landing, the chipper's sequence once at 65 a side and then its smash at 90 and a pitch of -700, its thud at 33 and the saw's stroke at 80 and -400, and from no other screen", () => {
  // each asking of a smash's as its tick, its item's place, its effect's first letter, its volume or
  // its two sides, and its pitch where it has one
  const smashes = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard) {
        const mine = ["seq/CHIPPER", "FallingItemHit", "MeatsawUp"].includes(asked.effect);
        if (!mine && !(asked.effect === "KillEffect" && asked.volume === 90)) continue;
        const { at } = way.records.find(({ record }) => record === asked.record);
        const loud = asked.sides ? asked.sides.join("/") : asked.volume;
        const letter = asked.effect.replace("seq/", "")[0];
        out.push(`${asked.tick}:${at}:${letter}${loud}${asked.pitch ? `@${asked.pitch}` : ""}`);
      }
    return out.join(" ");
  };
  // Rupture Farms Return's three, one a screen down a shaft, each landing under its screen's window
  const farm = shipped("AO", "R2", 7);
  const smash = (tick, at) =>
    `${tick}:${at}:C65/65 ${tick}:${at}:K90@-700 ${tick}:${at}:F33 ${tick}:${at}:M80@-400`;
  assert.equal(smashes(farm, "R2P07C05", 60), `${smash(26, 109)} ${smash(52, 109)}`);
  assert.equal(smashes(farm, "R2P07C04", 60), smash(48, 59));
  assert.equal(smashes(farm, "R2P07C03", 80), smash(72, 42));
  assert.equal(smashes(farm, "R2P07C06", 80), "");
  // the rule tells an item of the two farms that it is one, and no other level's
  const farms = (way) =>
    way.records
      .filter(({ record }) => record.cycle?.brain === "fallingItem")
      .map(({ record }) => record.cycle.p.farms);
  assert.deepEqual(farms(farm), [true, true, true]);
  assert.deepEqual(farms(shipped("AO", "R1", 16)), [true, true]);
  assert.deepEqual(farms(shipped("AO", "F2", 5)), [false, false, false, false, false]);
});

test("soundmix: an Exoddus item's landing is heard on its own screen on the update after it lands, its landing at its row's own volume and then its thud at 110 and a pitch of -1536, one in the background's landing as an object at half scale and its thud at 55, and from no other screen", () => {
  // each asking of a landing's as its tick, its item's place, its effect's eleventh letter, its
  // volume, whether it is made for an object at half scale and its pitch where it has one
  const lands = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard) {
        if (!["FallingItemLand", "FallingItemHit"].includes(asked.effect)) continue;
        const { at } = way.records.find(({ record }) => record === asked.record);
        const told = `${asked.effect[11]}${asked.volume}${asked.half ? "h" : ""}`;
        out.push(`${asked.tick}:${at}:${told}${asked.pitch ? `@${asked.pitch}` : ""}`);
      }
    return out.join(" ");
  };
  // the Bonewerkz's crate of one screen, and Mudomo Vault's two rocks of a screen and two of the
  // next, in the background
  const land = (tick, at) => `${tick}:${at}:L0 ${tick}:${at}:H110@-1536`;
  const behind = (tick, at) => `${tick}:${at}:L0h ${tick}:${at}:H55@-1536`;
  assert.equal(lands(shipped("AE", "BW", 1), "BWP01C01", 110), `${land(53, 6)} ${land(106, 6)}`);
  const vault = shipped("AE", "PV", 5);
  assert.equal(lands(vault, "PVP05C04", 110), `${behind(107, 33)} ${behind(107, 34)}`);
  assert.equal(
    lands(vault, "PVP05C03", 80),
    `${behind(37, 18)} ${behind(57, 17)} ${behind(74, 18)}`,
  );
  assert.equal(lands(vault, "PVP05C01", 110), "");
});

test("soundmix: a meat saw's two hums and its strokes are heard on its own screen, each saw of a screen's on its own count and its own strokes, one built on its way up from its second tick, and one that waits on a switch humming alone", () => {
  // each asking of a saw's as its tick, its effect's letter past the saw's name, its saw's place and its volume
  const saws = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect.startsWith("Meatsaw")) {
          const { at } = way.records.find(({ record }) => record === asked.record);
          out.push(`${asked.tick}${asked.effect[7]}${at}:${asked.volume}`);
        }
    return out.join(" ");
  };
  // Rupture Farms' three of a screen, two of them built on their way up, three of another that
  // stroke by themselves at their off speeds, and one that waits on its switch
  assert.equal(
    saws(shipped("AO", "R1", 20), "R1P20C05", 30),
    "1O26:45 1I26:45 1O27:45 1I27:45 1O28:45 1I28:45 2U26:50 2U27:50 3D28:50 11D28:50 12U26:50 12U27:50 20U28:50 22U27:50 26I26:45 26I27:45 26I28:45 30U28:50",
  );
  assert.equal(
    saws(shipped("AO", "R1", 15), "R1P15C15", 26),
    "1O138:45 1I138:45 1O139:45 1I139:45 1O140:45 1I140:45 3D138:50 3D139:50 3D140:50 11D138:50 11D139:50 11D140:50 14U139:50 19D138:50 19D140:50 25U138:50 25U140:50 26I138:45 26I139:45 26D139:50 26I140:45",
  );
  const packed = shipped("AO", "R1", 18);
  assert.equal(saws(packed, "R1P18C02", 90), "1O45:45 1I45:45 26I45:45 51I45:45 76I45:45 88O45:45");
  assert.equal(saws(packed, "R1P18C03", 90), "");
});

test("soundmix: a drill's stroke is heard to end on its own screen, out and back, each drill of a screen's in its own time, those in the background as loud, and one that waits on its switch not at all", () => {
  // each end of a stroke as its tick and its drill's place
  const ends = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect === "DrillCollision")
          out.push(`${asked.tick}D${way.records.find(({ record }) => record === asked.record).at}`);
    return out.join(" ");
  };
  // Necrum Mines' three of a screen, two of them placed at the foot of their way, the Bonewerkz's
  // four of one in the background, and two of the Mines that wait
  const mines = shipped("AE", "MI", 4);
  assert.equal(
    ends(mines, "MIP04C09", 40),
    "2D104 2D105 12D103 14D104 14D105 23D103 26D104 26D105 35D103 37D104 37D105",
  );
  assert.equal(ends(mines, "MIP04C14", 120), "");
  const werkz = shipped("AE", "BW", 4);
  assert.deepEqual(
    werkz.records.filter(({ at }) => at >= 117 && at <= 120).map(({ record }) => record.scale),
    [0.5, 0.5, 0.5, 0.5],
  );
  assert.equal(
    ends(werkz, "BWP04C14", 50),
    "16D117 16D120 24D119 31D117 31D120 45D118 47D117 47D119 47D120",
  );
  const heard = hear(werkz.frame(16), werkz.cam("BWP04C14"), newMemo()).heard.find(
    ({ effect, tick }) => effect === "DrillCollision" && tick === 16,
  );
  assert.deepEqual(
    { ...heard, record: null },
    { record: null, effect: "DrillCollision", tick: 16, pitch: null, volume: 50 },
  );
});

test("soundmix: a drill's hum is heard on its own screen, kept as each stroke starts, on every later update of the stroke but its last as a call spare, and stopped as the stroke ends, each drill of a screen's in its own time, those in the background as loud, and one that waits on its switch not at all", () => {
  // each kept call of the hum's as its tick and its drill's place, each stop of a drill of the
  // screen's so with a mark, and by its place how many calls each drill made spare
  const hums = (way, name, ticks) => {
    const memo = newMemo(),
      out = [],
      spare = {};
    for (let tick = 1; tick <= ticks; tick++) {
      const { heard, stops = [] } = hear(way.frame(tick), way.cam(name), memo);
      const held = (asked) => way.records.find(({ record }) => record === asked.record);
      for (const made of stops)
        if (held(made).cam === way.cam(name)) out.push(`${made.tick}!${held(made).at}`);
      for (const asked of heard.filter(({ effect }) => effect === "DrillMovement"))
        if (asked.spare) spare[held(asked).at] = (spare[held(asked).at] ?? 0) + 1;
        else out.push(`${asked.tick}k${held(asked).at}`);
    }
    return [out.join(" "), spare];
  };
  const mines = shipped("AE", "MI", 4);
  assert.deepEqual(hums(mines, "MIP04C09", 50), [
    "1k103 1k104 1k105 14!104 14!105 15k104 15k105 23!103 24k103 37!104 37!105 38k104 38k105 46!103 47k103",
    { 103: 45, 104: 45, 105: 45 },
  ]);
  assert.deepEqual(hums(mines, "MIP04C14", 120), ["", {}]);
  const werkz = shipped("AE", "BW", 4);
  assert.deepEqual(hums(werkz, "BWP04C14", 50), [
    "1k117 1k118 1k119 1k120 31!117 31!120 32k117 32k120 47!119 48k119",
    { 117: 47, 118: 49, 119: 47, 120: 47 },
  ]);
  const [kept, spare] = [1, 2].map((tick) =>
    hear(werkz.frame(tick), werkz.cam("BWP04C14"), newMemo()).heard.find(
      (asked) => asked.effect === "DrillMovement" && asked.tick === tick,
    ),
  );
  const hum = { record: null, effect: "DrillMovement", pitch: 800, volume: 25, kept: "move" };
  assert.deepEqual({ ...kept, record: null }, { ...hum, tick: 1 });
  assert.deepEqual({ ...spare, record: null }, { ...hum, tick: 2, spare: true });
});

test("soundmix: an LCD screen's ticks are heard on its own screen, at no volume, which asks for its row's own", () => {
  // a screen's game, level, path, place and camera, the last tick it is heard through and its ticks
  for (const [g, short, id, at, name, last, ticks] of RUNS.screens) {
    const way = shipped(g, short, id);
    const want = ticks.map((tick) => `${tick}L${at}`).join(" ");
    assert.equal(only("L", heardOn(way, name, last)), want, name);
    const memo = newMemo();
    const heard = [];
    for (let tick = 1; tick <= last; tick++)
      heard.push(...hear(way.frame(tick), way.cam(name), memo).heard);
    assert.ok(
      heard
        .filter((asked) => asked.effect === "LCDScreen")
        .every((asked) => asked.volume === 0 && asked.pitch === null),
      name,
    );
  }
});

test("soundmix: a motion detector's blip is heard on its own screen, at no volume, as its laser comes to rest", () => {
  // the Stockyards' one of a screen and three of another, sweeps of 99, 127, 128 and 58 steps
  const yards = shipped("AO", "E1", 6);
  assert.equal(only("M", heardOn(yards, "E1P06C04", 216)), "100M24 216M24");
  assert.equal(only("M", heardOn(yards, "E1P06C01", 134)), "59M73 128M71 129M72 134M73");
  // the Brewery's one, of 138
  const brewery = shipped("AE", "BR", 3);
  assert.equal(
    heardOn(brewery, "BRP03C10", 139),
    "20s13 40s13 76Z13 80s13 83Z13 100s13 125Z13 139M14",
  );
  const [heard] = hear(brewery.frame(139), brewery.cam("BRP03C10"), newMemo()).heard;
  assert.deepEqual(
    { ...heard, record: null },
    { record: null, effect: "MenuNavigation", tick: 139, pitch: null, volume: 0 },
  );
});

test("soundmix: a waiting portal's coo is heard on its own screen at 35, on its second update and then as its timer runs out, each portal of a screen's in its own time, and one in the background of Exoddus's as one at half scale", () => {
  const coos = (...of) => only("D", heardOn(...of));
  // the Stock Yards' two of a screen and one in the background, then the Mines'
  assert.equal(
    coos(shipped("AO", "E1", 1), "E1P01C08", 125),
    "2D84 2D86 32D86 40D84 59D86 68D84 85D86 98D84 113D86 125D84",
  );
  const yards = shipped("AO", "E1", 6);
  assert.equal(coos(yards, "E1P06C04", 135), "2D30 32D30 68D30 98D30 135D30");
  const mines = shipped("AE", "MI", 1);
  assert.equal(
    coos(mines, "MIP01C17", 143),
    "2D55 2D56 30D56 36D55 64D55 67D56 101D55 107D56 141D55 143D56",
  );
  assert.equal(coos(mines, "MIP01C05", 127), "2D152 27D152 51D152 88D152 127D152");
  const first = (way, name) =>
    hear(way.frame(2), way.cam(name), newMemo()).heard.find((asked) => asked.effect === "Dove");
  const said = { record: null, effect: "Dove", tick: 2, pitch: null, volume: 35 };
  assert.deepEqual({ ...first(yards, "E1P06C04"), record: null }, said);
  assert.deepEqual({ ...first(mines, "MIP01C17"), record: null }, said);
  assert.deepEqual({ ...first(mines, "MIP01C05"), record: null }, { ...said, half: true });
});

test("soundmix: an electric wall's spark is heard on its own screen at 45, from its first update and then as its timer runs out, each wall of a screen's in its own time, and one in the background of Exoddus's as one at half scale", () => {
  const sparks = (...of) => only("B", heardOn(...of));
  // Rupture Farms' two of a screen, then the Bonewerkz's three in the background
  const farms = shipped("AO", "R1", 15);
  assert.equal(sparks(farms, "R1P15C05", 100), "1B91 1B92 25B92 28B91 51B92 61B91 83B92 98B91");
  const works = shipped("AE", "BW", 3);
  assert.equal(sparks(works, "BWP03C15", 67), "1B3 1B4 1B15 35B15 39B3 40B4 65B3 67B15");
  const first = (way, name) =>
    hear(way.frame(1), way.cam(name), newMemo()).heard.find(
      (asked) => asked.effect === "BirdPortalSpark",
    );
  const said = { record: null, effect: "BirdPortalSpark", tick: 1, volume: 45 };
  assert.deepEqual({ ...first(farms, "R1P15C05"), record: null }, { ...said, pitch: 1 });
  assert.deepEqual(
    { ...first(works, "BWP03C15"), record: null },
    { ...said, pitch: 0, half: true },
  );
});

test("soundmix: an electric wall's buzz is heard on its own screen at 45, on every third frame once for each living object in its reach", () => {
  // the askings of the buzz a listener on a screen hears through so many ticks, each its tick and its wall's place
  const buzzes = (way, name, ticks, left) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick, left), way.cam(name), memo).heard)
        if (asked.effect === "ElectricGateLoud")
          out.push(`${asked.tick}@${way.records.find(({ record }) => record === asked.record).at}`);
    return out.join(" ");
  };
  // Block 4 Bunks' four walls with a scrubber beside each, then Rupture Farms' two
  const bunks = shipped("AE", "BA", 13);
  assert.equal(buzzes(bunks, "BAP13C15", 5), "2@26 2@34 2@35 2@36 5@26 5@34 5@35 5@36");
  const farms = shipped("AO", "R1", 15);
  assert.equal(buzzes(farms, "R1P15C15", 5), "2@131 2@133 5@131 5@133");
  // the Board Room's wall for its two Mines, and the Barracks' for a trap door and a Slig that walks off
  assert.equal(buzzes(shipped("AO", "R6", 6), "R6P06C04", 5), "2@73 2@73 5@73 5@73");
  const block = shipped("AE", "BA", 1);
  assert.equal(buzzes(block, "BAP01C11", 5), "2@21 2@21 5@21 5@21");
  const later = buzzes(block, "BAP01C11", 59).split(" ").slice(-5).join(" ");
  assert.equal(later, "50@21 53@21 53@21 56@21 59@21", "the Slig gone by the fifty-sixth");
  // a wall hears what stands beside it whether or not a paint stepped it
  assert.equal(
    buzzes(farms, "R1P15C15", 2, ({ at }) => at === 131),
    "2@131",
  );
  // nothing of it on the next screen, and none where nothing living stands by
  assert.equal(buzzes(farms, "R1P15C14", 8), "");
  assert.equal(buzzes(farms, "R1P15C05", 8), "");
  const first = hear(bunks.frame(2), bunks.cam("BAP13C15"), newMemo()).heard.find(
    (asked) => asked.effect === "ElectricGateLoud",
  );
  assert.deepEqual(
    { ...first, record: null },
    { record: null, effect: "ElectricGateLoud", tick: 2, volume: 45, pitch: -1 },
  );
});

test("soundmix: each screen of a path hears what ticks on it and nothing of another's", () => {
  // Free-Fire Zone IV Revisited: three detectors, a Zzz spawner, an electric wall and a bomb that
  // waits on one screen, three detectors, two Mines and such a wall and bomb on another, and a hint
  // fly on a third
  const zone = shipped("AO", "E2", 4);
  assert.equal(
    heardOn(zone, "E2P04C06", 60),
    "1B5 2S7 3S7 16S7 17S7 20M3 27B5 32S7 33S7 43Z10 46S7 47S7 55M4 56M3 59M9",
  );
  assert.equal(
    heardOn(zone, "E2P04C03", 33),
    "1B27 2S29 3S29 6R30 7R30 8R30 9R30 14R30 15R30 15M32 16S29 16R30 17S29 17R30 21M24 22R30 23R30 24R30 25R30 30R30 31R30 32S29 32R30 33M23 33S29 33R30",
  );
  assert.match(heardOn(zone, "E2P04C02", 60), /^(\d+H53 )+\d+H53$/);
});
