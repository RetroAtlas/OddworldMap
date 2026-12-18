import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hear, newMemo } from "../../public/js/chrome/soundmix.js";
import { armFieldData } from "../../public/js/model/fields.js";
import { setMessages } from "../../public/js/model/messages.js";
import { worldCam } from "../../public/js/model/model.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";

const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
// the models' runs the pass is held to, a file tools/pass_trace.py writes
const RUNS = JSON.parse(
  readFileSync(new URL("../fixtures/pass-runs.json", import.meta.url), "utf8"),
);
const data = { AO: pub("map_data_ao.json"), AE: pub("map_data_ae.json") };
const sprites = pub("sprites_ao.json");
const place = (g, short, id) => {
  const lvl = data[g].levels.find((l) => l.short === short);
  return { lvl, path: lvl.paths.find((p) => p.id === id) };
};

const SETS = { AO: sprites, AE: pub("sprites_ae.json") };
for (const g of ["AO", "AE"]) {
  const lg = g.toLowerCase();
  armFieldData(g, pub(`field_types_${lg}.json`), pub(`enum_labels_${lg}.json`));
}
setMessages({ AO: pub("messages_ao.json"), AE: pub("messages_ae.json") });
// a path as a frame of the running clock leaves it: every record its objects are drawn as, in the
// path's order, each with its object's place in the path and the camera its anchor lies on
function shipped(g, short, id) {
  const { lvl, path } = place(g, short, id);
  const records = path.tlvs.flatMap((t, at) =>
    spriteDraws(data[g], lvl, path, t, SETS[g]).map((record) => ({
      record,
      at,
      cam: worldCam(Math.trunc(record.x), Math.trunc(record.y), path, data[g].geometry),
    })),
  );
  const frame = (tick, left = () => true) =>
    new Map(
      records
        .filter(left)
        .map(({ record, cam }) => [record, { set: SETS[g], tick, patrolAt: tick, cam }]),
    );
  return { records, frame, cam: (name) => path.cams.find((c) => c.name === name) };
}
// what a listener on a screen hears of such a path through so many ticks, a pass a tick: each
// asking as its tick, its effect's first letter and its object's place, in the order heard
function heardOn(way, name, ticks, left) {
  const memo = newMemo(),
    out = [];
  for (let tick = 1; tick <= ticks; tick++)
    for (const asked of hear(way.frame(tick, left), way.cam(name), memo).heard) {
      const { at } = way.records.find(({ record }) => record === asked.record);
      out.push(`${asked.tick}${asked.effect[0]}${at}`);
    }
  return out.join(" ");
}
// the askings of such a list whose effects open on one of some letters
const only = (letters, heard) =>
  heard
    .split(" ")
    .filter((asked) => letters.includes(asked.replace(/\d/g, "")))
    .join(" ");

test("soundmix: of the Mines a screen holds the first the path lists alone is heard, four ticks running of every eight", () => {
  // To the Board Room: a UXB at 80 and ten Mines from 81 on one screen, six from 58 on the next
  const boardRoom = shipped("AO", "R6", 6);
  assert.equal(
    heardOn(boardRoom, "R6P06C04", 25),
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
  assert.equal(heardOn(boardRoom, "R6P06C04", 9, less), "3R80 6R83 7R83 8R83 9R83");
});

test("soundmix: a Mine is the first of its own screen wherever the path lists it, one on no screen is none's, and what a Mine asked unheard is not heard once it is the first", () => {
  const mines = { anims: { Mine: sprites.anims.Mine }, dice: [] };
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

test("soundmix: a scrubber's two strokes are heard on its own screen, each on its frame of the scrubbing, at no volume and a pitch rolled on dice of the sounds' own", () => {
  // each asking as its tick, its stroke and its pitch
  const strokes = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (/^Clean[12]$/.test(asked.effect) && asked.volume === 0)
          out.push(`${asked.tick}:${asked.effect.at(-1)}:${asked.pitch}`);
    return out.join(" ");
  };
  // Rupture Farms' standing scrubber of a screen, and Block 2 Worker Camps' crouched one
  assert.equal(
    strokes(shipped("AO", "R1", 15), "R1P15C04", 30),
    "2:1:30 7:2:-127 12:1:-98 17:2:-121 22:1:69 27:2:110",
  );
  assert.equal(
    strokes(shipped("AE", "BA", 5), "BAP05C08", 27),
    "4:1:-31 8:2:86 15:1:-99 19:2:-108 26:1:-42",
  );
  // two of Rupture Farms' crouched ones on a screen
  assert.equal(
    strokes(shipped("AO", "R1", 15), "R1P15C11", 40),
    "4:1:61 4:1:-113 8:2:-25 8:2:-103",
  );
});

test("soundmix: a chiseller's stroke is heard on its own screen on the odd ticks of its chisel's last frame, as one at half scale where it works in the background", () => {
  // each asking as its tick and its pitch, with a mark where it is made at half scale
  const chips = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect === "Chisel" && asked.volume === 0)
          out.push(`${asked.tick}:${asked.pitch}${asked.half ? "h" : ""}`);
    return out.join(" ");
  };
  // the Mines' one of a screen, and two of another, one of them in the background
  const mines = shipped("AE", "MI", 1);
  assert.equal(chips(mines, "MIP01C08", 60), "13:-19 25:-14 37:-18 49:20");
  assert.equal(
    chips(mines, "MIP01C33", 60),
    "13:-7h 13:11 25:-47h 25:43 37:-7h 37:-1 49:17h 49:-50",
  );
});

// what a screen hears of some words of a class's routine through so many ticks: each asking as its
// tick, its word and its sides, with its pitch where it is changed to one and a mark where it is made
// at half scale
function routed(routine, words, way, name, ticks) {
  const memo = newMemo(),
    out = [];
  for (let tick = 1; tick <= ticks; tick++)
    for (const asked of hear(way.frame(tick), way.cam(name), memo).heard) {
      const [of, word] = asked.effect.split("/");
      if (of === routine && words.includes(Number(word)) && asked.volume === undefined)
        out.push(
          `${asked.tick}:${word}:${asked.sides.join("/")}${asked.pitch ? `@${asked.pitch}` : ""}${asked.half ? "h" : ""}`,
        );
    }
  return out.join(" ");
}

test("soundmix: a Slig's steps and its turn are heard on its own screen at the two sides its routine plays them at, a step on two frames of its walk and the turn on every tick of it, a Slig in the background's at the sides its routine lowers them to", () => {
  const moves = (...of) => routed("sligmove", [1, 2], ...of);
  // Rupture Farms' one of a screen and the Mines' one, then in the background the Scrabanian
  // Temple's one, one of Rupture Farms' and one of the Mines'
  assert.equal(
    moves(shipped("AO", "R1", 15), "R1P15C10", 170),
    "131:1:50/50 132:1:50/50 133:1:50/50 134:1:50/50 135:1:50/50 136:1:50/50 137:1:50/50 " +
      "138:1:50/50 139:1:50/50 149:2:60/60 158:2:60/60 167:2:60/60",
  );
  assert.equal(
    moves(shipped("AE", "MI", 1), "MIP01C03", 112),
    "92:1:35/35 93:1:35/35 94:1:35/35 95:1:35/35 96:1:35/35 97:1:35/35 98:1:35/35 99:1:35/35 " +
      "100:1:35/35 110:2:55/55",
  );
  assert.equal(
    moves(shipped("AO", "D2", 1), "D2P01C02", 60),
    "19:2:20/20h 28:2:20/20h 37:2:20/20h 46:2:20/20h 55:2:20/20h",
  );
  assert.equal(
    moves(shipped("AO", "R1", 18), "R1P18C10", 80),
    "19:2:20/20h 28:2:20/20h 37:2:20/20h 69:1:16/16h 70:1:16/16h 71:1:16/16h 72:1:16/16h " +
      "73:1:16/16h 74:1:16/16h 75:1:16/16h 76:1:16/16h 77:1:16/16h",
  );
  assert.equal(
    moves(shipped("AE", "MI", 2), "MIP02C21", 75),
    "46:1:23/23h 47:1:23/23h 48:1:23/23h 49:1:23/23h 50:1:23/23h 51:1:23/23h 52:1:23/23h " +
      "53:1:23/23h 54:1:23/23h 64:2:36/36h 73:2:36/36h",
  );
});

test("soundmix: an Exoddus Slig's reload is heard on its own screen at the two sides its routine plays it at, the reload on the two ticks its second frame stands and the gun's cock on the two its fifth does", () => {
  const loads = (...of) => routed("sligmove", [6, 7], ...of);
  // Bonewerkz's one of a screen that stands at a wall, and two of another
  assert.equal(
    loads(shipped("AE", "BW", 14), "BWP14C04", 210),
    "197:6:60/60 198:6:60/60 203:7:60/60 204:7:60/60",
  );
  assert.equal(
    loads(shipped("AE", "BW", 2), "BWP02C18", 450),
    "368:6:60/60 369:6:60/60 374:7:60/60 375:7:60/60 " +
      "442:6:60/60 443:6:60/60 448:7:60/60 449:7:60/60",
  );
});

test("soundmix: a sleeping Slig's snore is heard on its own screen at the two sides its routine plays it at, in on the frame counter's multiples of sixty and out twenty frames on, a sleeper in the background's at the sides its routine lowers them to", () => {
  const snores = (...of) => routed("sligmove", [4, 5], ...of);
  // Rupture Farms' one of a screen and the Mines' one, then in the background one of the Mines' and
  // three of a screen
  const front = "20:4:60/60 40:5:60/60 80:4:60/60 100:5:60/60";
  assert.equal(snores(shipped("AO", "R1", 15), "R1P15C04", 110), front);
  assert.equal(snores(shipped("AE", "MI", 1), "MIP01C09", 110), front);
  const cells = shipped("AE", "MI", 10);
  assert.equal(snores(cells, "MIP10C19", 110), "20:4:40/40h 40:5:40/40h 80:4:40/40h 100:5:40/40h");
  assert.equal(
    snores(cells, "MIP10C21", 50),
    "20:4:40/40h 20:4:40/40h 20:4:40/40h 40:5:40/40h 40:5:40/40h 40:5:40/40h",
  );
});

test("soundmix: a sleeping crawling Slig's snore is heard on its own screen at the two sides the Slig's routine plays it at, out and then in, 32 frames apart", () => {
  const snores = (...of) => routed("sligmove", [4, 5], ...of);
  // two of a screen of the Barracks and three of another
  assert.equal(
    snores(shipped("AE", "BA", 11), "BAP11C02", 100),
    "24:5:60/60 24:5:60/60 56:4:60/60 56:4:60/60 88:5:60/60 88:5:60/60",
  );
  assert.equal(
    snores(shipped("AE", "BA", 4), "BAP04C08", 60),
    "24:5:60/60 24:5:60/60 24:5:60/60 56:4:60/60 56:4:60/60 56:4:60/60",
  );
});

test("soundmix: a Paramite's turn is heard on its own screen at the two sides and the pitch its routine plays it at, once a turn", () => {
  const turns = (...of) => routed("paramite", [4], ...of);
  // the Paramonian Temple's one of a screen, then three of a screen of Paramite Vault
  assert.equal(
    turns(shipped("AO", "F2", 4), "F2P04C04", 300),
    "71:4:40/40@-520 148:4:40/40@-520 272:4:40/40@-520",
  );
  assert.equal(
    turns(shipped("AE", "PV", 10), "PVP10C06", 200),
    "66:4:40/40@-520 128:4:40/40@-520 138:4:40/40@-520 189:4:40/40@-520 198:4:40/40@-520",
  );
});

test("soundmix: a Slurg's stop is heard on its own screen on the two ticks after it stops, as its timer runs out and as it turns at a bound", () => {
  const stops = (...of) => only("S", heardOn(...of));
  // two of a screen of Necrum that pause together, then two of Mudanchee Vault that turn first
  assert.equal(stops(shipped("AE", "NE", 6), "NEP06C04", 110), "102S78 102S79 103S78 103S79");
  assert.equal(
    stops(shipped("AE", "SV", 3), "SVP03C01", 100),
    "26S14 27S14 30S13 31S13 89S14 90S14 93S13 94S13",
  );
});

test("soundmix: a Scrab's steps, its howl and its shriek are heard on its own screen at the two sides its routine plays them at, a step's one roll for both, Oddysee's howl twice running and Exoddus's once, and a Scrab in the background's at half of them", () => {
  const cries = (...of) => routed("scrab", [0, 6, 8], ...of);
  // the Stockyards' one of a screen, which steps, turns and howls, and the Scrabanian Temple's one
  // in the background
  assert.equal(
    cries(shipped("AO", "E1", 6), "E1P06C04", 67),
    "8:6:41/41@-742 19:6:44/44@-237 23:6:45/45@-444 25:6:41/41@-1002 66:8:110/110@-1925 " +
      "67:8:110/110@-1620",
  );
  assert.equal(
    cries(shipped("AO", "D2", 9), "D2P09C01", 23),
    "8:6:22/22@-237h 13:6:22/22@-444h 18:6:20/20@-1002h 23:6:25/25@-335h",
  );
  // Mudanchee Vault's: one that howls, one that shrieks, and one in the background that howls
  assert.equal(
    cries(shipped("AE", "SV", 14), "SVP14C03", 71),
    "8:6:43/43@-398 19:6:47/47@-687 23:6:41/41@-351 25:6:50/50@-733 71:8:110/110@-1620",
  );
  assert.equal(cries(shipped("AE", "SV", 6), "SVP06C10", 23), "8:6:49/49@-887 23:0:55/55");
  assert.equal(
    cries(shipped("AE", "SV", 6), "SVP06C02", 75),
    "8:6:24/24@-348h 12:6:21/21@-398h 18:6:23/23@-687h 29:6:20/20@-351h 33:6:25/25@-733h " +
      "35:6:20/20@-710h 75:8:55/55@-2150h",
  );
});

test("soundmix: an Exoddus Scrab knocked back off a wall is heard on its own screen, the thud at the one volume the movement routine plays it at and the hit two updates on at its own routine's two sides, and one in the background at two thirds of the thud and half the hit, each asking saying so", () => {
  const knocks = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (["move/2", "scrab/4"].includes(asked.effect))
          out.push(
            `${asked.tick}:${asked.effect}:${asked.sides?.join("/") ?? asked.volume}@${asked.pitch}${asked.half ? "h" : ""}`,
          );
    return out.join(" ");
  };
  // Mudanchee Vault's: one whose run ends on a wall at tick 78, and one in the background at tick 520
  assert.equal(
    knocks(shipped("AE", "SV", 5), "SVP05C07", 90),
    "79:move/2:80@-71 81:scrab/4:60/60@35",
  );
  assert.equal(
    knocks(shipped("AE", "SV", 2), "SVP02C05", 530),
    "521:move/2:53@-36h 523:scrab/4:30/30@-82h",
  );
});

test("soundmix: a Greeter's words are heard on its own screen at the two sides the Slig's speech routine plays them at, each Greeter of a screen's once, and one in the background's at two thirds of them", () => {
  const words = (...of) => routed("sligspeak", [0, 1, 2, 3], ...of);
  // FeeCo Depot's two of a screen and one that laughs, then the Brewery's two in the background
  const depot = shipped("AE", "FD", 2);
  assert.equal(words(depot, "FDP02C17", 113), "98:2:100/100@700 113:1:100/100@700");
  assert.equal(words(depot, "FDP02C16", 183), "183:3:100/100@700");
  assert.equal(
    words(shipped("AE", "BR", 19), "BRP19C04", 149),
    "136:0:66/66@700h 149:1:66/66@700h",
  );
});

test("soundmix: a Greeter's wheel's squeak is heard on its own screen at 10 and a pitch rolled on the dice of its sounds, every fourteenth frame of its patrol from its last turn, each Greeter of a screen's on its own beat, and one in the background's as one at half scale", () => {
  const squeaks = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect === "WheelSqueak")
          out.push(`${asked.tick}:${asked.volume}@${asked.pitch}${asked.half ? "h" : ""}`);
    return out.join(" ");
  };
  // Necrum's one, which turns on its tenth tick, FeeCo Depot's two of a screen, which turn on their
  // 23rd and 14th, and the Brewery's two in the background
  assert.equal(
    squeaks(shipped("AE", "NE", 5), "NEP05C12", 120),
    "8:10@1 24:10@0 38:10@-1 57:10@-1 71:10@0 90:10@0 104:10@0 118:10@1",
  );
  assert.equal(
    squeaks(shipped("AE", "FD", 2), "FDP02C17", 60),
    "8:10@-1 8:10@-1 22:10@-1 28:10@0 37:10@0 42:10@1 51:10@1 56:10@-1",
  );
  assert.equal(
    squeaks(shipped("AE", "BR", 19), "BRP19C04", 80),
    "8:10@-1h 8:10@1h 22:10@0h 22:10@1h 36:10@1h 36:10@1h 50:10@1h 50:10@1h " +
      "64:10@-1h 64:10@1h 78:10@-1h 78:10@1h",
  );
});

test("soundmix: a Greeter's laser's blip is heard on its own screen at no volume as its laser stops at an end of its sweep, each Greeter of a screen's, and one in the background's as one at half scale", () => {
  const blips = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect === "MenuNavigation")
          out.push(`${asked.tick}:${asked.volume}${asked.half ? "h" : ""}`);
    return out.join(" ");
  };
  // Necrum's one, then the Brewery's two in the background
  assert.equal(blips(shipped("AE", "NE", 5), "NEP05C12", 230), "39:0 132:0 225:0");
  assert.equal(blips(shipped("AE", "BR", 19), "BRP19C04", 80), "20:0h 20:0h 75:0h 75:0h");
});

test("soundmix: a Glukkon's chuckle and its laugh are heard on its own screen at the one volume its speech routine plays them at, FeeCo Depot's and, in the background, the Brewery's alike", () => {
  const words = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect.startsWith("glukspeak/") && asked.pitch === null && !asked.half)
          out.push(`${asked.tick}:${asked.effect.at(-1)}:${asked.volume}`);
    return out.join(" ");
  };
  assert.equal(words(shipped("AE", "FD", 11), "FDP11C07", 240), "37:7:127 220:5:127");
  assert.equal(words(shipped("AE", "BR", 17), "BRP17C15", 160), "19:5:127 155:7:127");
});

test("soundmix: a sad worker's sigh and an angry one's line are heard on its own screen at the one volume its voice routine plays them at, each at its own record's voice pitch and one of none at none, Necrum Mines' chisellers, the Brewery's scrubbers and the Slig Barracks' alike", () => {
  const lines = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect.startsWith("voice/") && !asked.half)
          out.push(`${asked.tick}:${asked.effect.slice(6)}:${asked.volume}@${asked.pitch}`);
    return out.join(" ");
  };
  assert.equal(
    lines(shipped("AE", "MI", 7), "MIP07C15", 122),
    "73:28:90@101 73:28:90@666 85:28:90@555 85:28:90@444 109:28:90@333 110:28:90@101 122:28:90@444",
  );
  assert.equal(lines(shipped("AE", "BR", 13), "BRP13C03", 125), "73:5:127@888 125:5:127@666");
  assert.equal(lines(shipped("AE", "BA", 5), "BAP05C08", 120), "120:5:127@null");
});

test("soundmix: a flying Slig's propeller is heard on its own screen at the two sides its routine plays it at, every third update and every other at its top speed, at a pitch that rises with its speed, and one in the background's at the sides its routine lowers them to", () => {
  const whirs = (...of) => routed("sligmove", [9, 10, 11], ...of);
  assert.equal(
    whirs(shipped("AE", "MI", 2), "MIP02C18", 20),
    "2:11:90/90@599 5:9:90/90@667 8:11:90/90@782 11:9:90/90@926 14:9:90/90@894 " +
      "16:9:90/90@1157 18:9:90/90@1203 20:10:90/90@1052",
  );
  assert.equal(
    whirs(shipped("AE", "FD", 11), "FDP11C01", 16),
    "2:10:60/60@552h 5:9:60/60@704h 8:11:60/60@622h 11:11:60/60@894h 12:9:60/60@800h " +
      "14:11:60/60@956h 16:9:60/60@847h",
  );
});

test("soundmix: a Glukkon's steps are heard on its own screen at the two sides its routine plays them at, each walk's climbing in pitch from none, and a Glukkon in the background's at the sides its routine lowers them to", () => {
  const steps = (...of) => routed("glukstep", [0], ...of);
  assert.equal(
    steps(shipped("AE", "BA", 11), "BAP11C04", 124),
    "7:0:25/25 11:0:25/25@127 112:0:25/25 116:0:25/25@127 120:0:25/25@254 124:0:25/25@381",
  );
  assert.equal(
    steps(shipped("AE", "BR", 17), "BRP17C15", 147),
    "7:0:8/8h 11:0:8/8@127h 143:0:8/8h 147:0:8/8@127h",
  );
});

test("soundmix: a sleeping Slog's snore is heard on its own screen at the two sides its routine plays it at, on the frame counter's multiples of sixty and again twenty frames on, a sleeper in the background's at the pitch its routine raises it to", () => {
  const snores = (...of) => routed("slog", [10, 11], ...of);
  // the Stockyards' one of a screen and the Brewery's one, then three in the background of a screen
  // of the Mines
  const front = "20:10:70/70 40:11:70/70 80:10:70/70 100:11:70/70";
  assert.equal(snores(shipped("AO", "E1", 4), "E1P04C06", 110), front);
  assert.equal(snores(shipped("AE", "BR", 3), "BRP03C10", 110), front);
  const behind = "20:10:70/70@1524h 20:10:70/70@1524h 20:10:70/70@1524h";
  assert.equal(
    snores(shipped("AE", "MI", 3), "MIP03C05", 50),
    `${behind} ${behind.replaceAll("20:10", "40:11")}`,
  );
});

test("soundmix: an awake Slog's bark, its growl and the growl its head comes down on are heard on its own screen at the two sides its routine plays each at, one in the background's at the pitch the routine raises it to", () => {
  const fidgets = (...of) => routed("slog", [2, 3, 4], ...of);
  // Scrabania's two of a screen, FeeCo Depot's two, the first raising its head on its first update,
  // and the Bonewerkz's three, two of them in the background
  assert.equal(
    fidgets(shipped("AO", "D1", 9), "D1P09C05", 120),
    "35:2:100/100@-256 36:2:100/100@-70 42:4:50/50 96:3:60/60 116:2:100/100@-448 117:2:100/100@-92",
  );
  assert.equal(
    fidgets(shipped("AE", "FD", 4), "FDP04C10", 60),
    "2:2:100/100@-91 8:4:50/50 13:3:60/60",
  );
  assert.equal(
    fidgets(shipped("AE", "BW", 4), "BWP04C23", 80),
    "42:2:100/100@1207h 43:2:100/100@1208h 46:2:100/100@-316 47:2:100/100@1421h " +
      "49:4:50/50@1524h 52:4:50/50 71:3:60/60@1524h 75:3:60/60@1524h",
  );
});

test("soundmix: an awake Slog's scratch is heard on its own screen on each update that finds its scratch on its fifth frame, a call of the sequence's player for one play of it that starts a scratch still playing over, each Slog of a screen's in its own time and one in the background's alike", () => {
  // each call a screen's Slogs make, as its tick and its Slog's place in the path
  const scratches = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect === "seq/SSCRATCH") {
          assert.deepEqual([asked.repeat, asked.restart], [1, 1]);
          out.push(`${asked.tick}/${way.records.find(({ record }) => record === asked.record).at}`);
        }
    return out.join(" ");
  };
  // Scrabania's two of a screen, FeeCo Depot's two and the Bonewerkz's three, two in the background
  assert.equal(scratches(shipped("AO", "D1", 9), "D1P09C05", 300), "15/9 15/10 166/10 192/9");
  assert.equal(scratches(shipped("AE", "FD", 4), "FDP04C10", 300), "14/151 23/150 163/151");
  assert.equal(
    scratches(shipped("AE", "BW", 4), "BWP04C23", 300),
    "14/1 14/2 14/3 137/2 144/1 150/3 261/2 300/3",
  );
});

test("soundmix: an Oddysee Slog's panting is heard on its own screen on every update that runs its idle, a call of the sequence's player for one play that lets one still playing be, each Slog of a screen's in its own time, and one whose point lies beside its camera's window is never heard to pant", () => {
  // each Slog's calls on a screen, as its place in the path and the ticks it calls on, runs as ends
  const pants = (way, name, ticks) => {
    const memo = newMemo(),
      runs = new Map();
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect === "seq/PANTING") {
          assert.deepEqual([asked.repeat, asked.restart], [1, 0]);
          const { at } = way.records.find(({ record }) => record === asked.record);
          const mine = runs.get(at) ?? runs.set(at, []).get(at);
          if (mine.at(-1)?.[1] === asked.tick - 1) mine.at(-1)[1] = asked.tick;
          else mine.push([asked.tick, asked.tick]);
        }
    return [...runs]
      .map(([at, held]) => `${at}: ${held.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(" ")}`)
      .join(", ");
  };
  // Scrabania's two of a screen, and Rupture Farms Return's one 49 units past its window's end
  assert.equal(
    pants(shipped("AO", "D1", 9), "D1P09C05", 120),
    "9: 1 31-34 43-65 67-115, 10: 1 31-33 42-91",
  );
  assert.equal(pants(shipped("AO", "R2", 18), "R2P18C04", 120), "");
  assert.equal(pants(shipped("AE", "FD", 4), "FDP04C10", 120), "");
});

test("soundmix: a sleeping Fleech's snore is heard on its own screen at the two sides its routine plays it at, in on its sleep's first frame and out on its fifth where the frame counter is a multiple of four, on the ground or hanging, one in the background's at the sides its routine lowers them to", () => {
  const snores = (...of) => routed("fleech", [3, 4], ...of);
  // one hanging in Mudomo Vault, then two on the ground of a screen of Mudanchee Vault and two in the
  // background of another
  assert.equal(
    snores(shipped("AE", "PV", 12), "PVP12C05", 80),
    "4:3:35/35 20:4:35/35 40:3:35/35 56:4:35/35 76:3:35/35",
  );
  const vault = shipped("AE", "SV", 3);
  const ground =
    "4:3:35/35 4:3:35/35 20:4:35/35 20:4:35/35 36:3:35/35 36:3:35/35 52:4:35/35 52:4:35/35";
  assert.equal(snores(vault, "SVP03C01", 60), ground);
  assert.equal(snores(vault, "SVP03C04", 60), ground.replaceAll("35/35", "23/23h"));
});

test("soundmix: a Fleech's crawl and its cry on patrol are heard on its own screen at the two sides its routine plays them at, a crawl's row and its one roll of a volume for both sides rolled anew each loop, a Fleech in the background's at two thirds of them, and a screen's Fleeches each by the bytes the one cursor they share leaves it", () => {
  const cries = (...of) => routed("fleech", [0, 14, 15, 16], ...of);
  // Necrum's one of a screen, whose cursor a hanging Fleech steps as it is built and on its first
  // update, Mudanchee Vault's one of a screen, which cries and crawls, and its one in the background
  // of a screen
  assert.equal(
    cries(shipped("AE", "NE", 4), "NEP04C03", 86),
    "8:0:30/30@4 9:0:30/30@-70 10:0:30/30@107 47:0:30/30@48 48:0:30/30@68 84:15:77/77@-8",
  );
  assert.equal(
    cries(shipped("AE", "SV", 8), "SVP08C08", 55),
    "18:0:30/30@-90 19:0:30/30@77 55:15:69/69@-29",
  );
  assert.equal(
    cries(shipped("AE", "SV", 6), "SVP06C02", 39),
    "14:0:20/20@-102h 15:0:20/20@-123h 39:16:52/52@54h",
  );
  // two of a screen of Mudanchee Vault, and Mudomo Vault's eleven of a screen
  assert.equal(
    cries(shipped("AE", "SV", 2), "SVP02C04", 45),
    "19:15:60/60@30 23:0:30/30@87 24:0:30/30@-115 36:14:62/62@78",
  );
  assert.equal(
    cries(shipped("AE", "PV", 7), "PVP07C08", 20),
    "2:0:30/30@-27 3:0:30/30@33 4:0:30/30@-106 7:0:30/30@54 8:0:30/30@-47 8:0:30/30@-47 " +
      "9:0:30/30@-60 11:15:76/76@33 15:0:30/30@60 16:0:30/30@80 18:14:69/69@-93",
  );
});

test("soundmix: the four Fleeches of a screen of Mudanchee Vault that doze off on their patrol are heard snoring there once they have lain down, two in and out together, the one that stopped in its crawl eight updates behind them and the one that climbed a hoist first 32", () => {
  const snores = (...of) => routed("fleech", [3, 4], ...of);
  assert.equal(
    snores(shipped("AE", "SV", 1), "SVP01C05", 160),
    "124:3:35/35 124:3:35/35 132:3:35/35 140:4:35/35 140:4:35/35 148:4:35/35 " +
      "156:3:35/35 156:3:35/35 156:3:35/35",
  );
});

test("soundmix: a Fleech that climbs a hoist is heard on its own screen as its tongue is shot, at the row's 55 a side and two thirds of it in the background, and on each update its swing meets a wall, as its landing is", () => {
  const climbs = (...of) => routed("fleech", [9, 11], ...of);
  // one of Mudanchee Vault's that go to sleep, and two in the background whose swing meets a wall
  assert.equal(climbs(shipped("AE", "SV", 1), "SVP01C05", 40), "13:11:55/55");
  assert.equal(
    climbs(shipped("AE", "SV", 3), "SVP03C05", 290),
    "224:11:36/36h 229:9:66/66@297h 230:9:66/66@332h 231:9:66/66@382h 278:11:36/36h " +
      "283:9:66/66@284h 284:9:66/66@382h 285:9:66/66@285h",
  );
});

test("soundmix: the Fleeches built over a trap door are heard landing on it on their own screen, eight updates in, at the two sides the routine plays the landing at, each at a pitch of its own roll", () => {
  const lands = (...of) => routed("fleech", [9], ...of);
  assert.equal(lands(shipped("AE", "PV", 13), "PVP13C01", 30), "8:9:100/100@291 8:9:100/100@348");
  assert.equal(
    lands(shipped("AE", "SV", 7), "SVP07C08", 30),
    "8:9:100/100@364 8:9:100/100@369 8:9:100/100@371",
  );
});

test("soundmix: a Bat's call is heard on its own screen on every third tick of its flight, one of two effects by a roll, at a volume and a pitch rolled anew", () => {
  // each asking of a Bat's as its tick, its effect, its volume and its pitch
  const calls = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (asked.effect.startsWith("Bat"))
          out.push(`${asked.tick}:${asked.effect}:${asked.volume}@${asked.pitch}`);
    return out.join(" ");
  };
  // Scrabania's one of a screen and the Paramonian Temple's one
  assert.equal(
    calls(shipped("AO", "D1", 1), "D1P01C05", 25),
    "10:Bat2:23@-60 13:Bat1:26@-106 16:Bat2:26@49 19:Bat2:21@107 22:Bat2:26@81 25:Bat1:20@-107",
  );
  assert.equal(
    calls(shipped("AO", "F2", 7), "F2P07C03", 19),
    "10:Bat2:22@60 13:Bat2:21@36 16:Bat2:24@-14 19:Bat1:26@-47",
  );
});

test("soundmix: a Bat's squeak is heard on its own screen on the update of its flight that finds its timer past, a call of the sequence's player for one play of it that starts a squeak still playing over, each Bat of a screen on a timer of its own", () => {
  // the ticks a screen's Bats squeak on
  const squeaks = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const { effect, tick: at, repeat, restart } of hear(way.frame(tick), way.cam(name), memo)
        .heard)
        if (repeat !== undefined) {
          assert.deepEqual([effect, repeat, restart], ["seq/BATSQUEK", 1, 1]);
          out.push(at);
        }
    return out.join(" ");
  };
  // Scrabania's one of a screen, the Paramonian Temple's one and the Stock Yards' three, one of
  // whose squeaks comes fourteen ticks into another's
  assert.equal(squeaks(shipped("AO", "D1", 1), "D1P01C05", 320), "100 301");
  assert.equal(squeaks(shipped("AO", "F2", 7), "F2P07C03", 380), "41 185 372");
  assert.equal(squeaks(shipped("AO", "E1", 2), "E1P02C03", 160), "14 35 94 108 128 150");
});

test("soundmix: a Board Room Glukkon's lines are heard on its own screen on the update that starts each, the line a byte picks at a volume and a pitch rolled anew, each of the screen's six in its turn", () => {
  // each asking of a line as its tick, its effect, its volume and its pitch
  const lines = (way, name, ticks) => {
    const memo = newMemo(),
      out = [];
    for (let tick = 1; tick <= ticks; tick++)
      for (const asked of hear(way.frame(tick), way.cam(name), memo).heard)
        if (/^(Glukkon|Empty)/.test(asked.effect))
          out.push(`${asked.tick}:${asked.effect}:${asked.volume}@${asked.pitch}`);
    return out.join(" ");
  };
  const room = shipped("AO", "R6", 6);
  assert.equal(
    lines(room, "R6P06C08", 60),
    "15:GlukkonKillHim2:122@456 16:Empty#105:120@456 20:Empty#105:120@456 21:Empty#106:117@584 22:Empty#106:119@200 23:GlukkonKillHim2:122@456 56:Empty#105:123@328 57:Empty#105:120@456 58:GlukkonKillHim1:116@328",
  );
  assert.equal(lines(room, "R6P06C07", 60), "");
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
        if (["ParticleBurst", "KillEffect"].includes(asked.effect)) {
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
  // Necrum Mines' three of a screen, two of them placed at the foot of their way, the Bonewerkz's
  // four of one in the background, and two of the Mines that wait
  const mines = shipped("AE", "MI", 4);
  assert.equal(
    only("D", heardOn(mines, "MIP04C09", 40)),
    "2D104 2D105 12D103 14D104 14D105 23D103 26D104 26D105 35D103 37D104 37D105",
  );
  assert.equal(only("D", heardOn(mines, "MIP04C14", 120)), "");
  const werkz = shipped("AE", "BW", 4);
  assert.deepEqual(
    werkz.records.filter(({ at }) => at >= 117 && at <= 120).map(({ record }) => record.scale),
    [0.5, 0.5, 0.5, 0.5],
  );
  assert.equal(
    only("D", heardOn(werkz, "BWP04C14", 50)),
    "16D117 16D120 24D119 31D117 31D120 45D118 47D117 47D119 47D120",
  );
  const [heard] = hear(werkz.frame(16), werkz.cam("BWP04C14"), newMemo()).heard;
  assert.deepEqual(
    { ...heard, record: null },
    { record: null, effect: "DrillCollision", tick: 16, pitch: null, volume: 50 },
  );
});

test("soundmix: a sleeper's Z is heard to pop on its sleeper's screen as it bursts, twenty units up, at no volume, a sleeper in the background's as loud", () => {
  const pops = (...of) => only("Z", heardOn(...of));
  // the Zs of a sleeping Slig of Rupture Farms, of its return's three Zzz spawners of a screen and
  // one in the background of the Scrabanian Temple, of a Slig of the Mines, of a Slog and a Zzz
  // spawner of the Brewery, and of three Sligs asleep in the background of a screen of the Mines
  assert.equal(pops(shipped("AO", "R1", 15), "R1P15C04", 150), "61Z78 86Z78 126Z78 144Z78");
  assert.equal(
    pops(shipped("AO", "R2", 11), "R2P11C01", 150),
    "45Z22 52Z23 53Z24 83Z24 111Z23 114Z22 115Z24",
  );
  assert.equal(pops(shipped("AO", "D2", 3), "D2P03C04", 150), "56Z29 94Z29 135Z29");
  assert.equal(pops(shipped("AE", "MI", 1), "MIP01C09", 150), "72Z24 86Z24 122Z24 145Z24");
  const brewery = shipped("AE", "BR", 3);
  assert.equal(pops(brewery, "BRP03C10", 150), "76Z13 83Z13 125Z13");
  assert.equal(pops(brewery, "BRP03C01", 150), "52Z23 111Z23");
  const cells = shipped("AE", "MI", 10);
  assert.equal(pops(cells, "MIP10C21", 100), "67Z1 71Z2 73Z0 82Z1 85Z2 91Z0");
  // two crawling Sligs, a hanging Fleech and the Fleeches of a screen of Necrum, and three crawling
  // Sligs asleep on the always-on panic switch
  assert.equal(
    pops(shipped("AE", "BA", 11), "BAP11C02", 150),
    "65Z72 79Z73 100Z73 113Z72 129Z72 129Z73",
  );
  assert.equal(pops(shipped("AE", "PV", 12), "PVP12C05", 150), "68Z70 97Z70 149Z70");
  assert.equal(
    pops(shipped("AE", "SV", 3), "SVP03C01", 150),
    "65Z17 75Z18 101Z18 109Z17 128Z18 140Z17",
  );
  assert.equal(pops(shipped("AE", "NE", 4), "NEP04C07", 80), "61Z49 61Z51 62Z48 69Z50 77Z52");
  assert.equal(
    pops(shipped("AE", "BA", 4), "BAP04C08", 150),
    "69Z105 77Z104 77Z106 100Z105 100Z106 109Z104 130Z106 132Z104 133Z105",
  );
  const memo = newMemo();
  const heard = [];
  for (let tick = 1; tick <= 100; tick++)
    heard.push(...hear(cells.frame(tick), cells.cam("MIP10C21"), memo).heard);
  assert.ok(
    heard
      .filter((asked) => asked.effect === "ZPop")
      .every((asked) => asked.volume === 0 && asked.pitch === null && !asked.half),
  );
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

test("soundmix: each screen of a path hears what ticks on it and nothing of another's", () => {
  // Free-Fire Zone IV Revisited: three detectors and a Zzz spawner on one screen, three and two
  // Mines on another, and a hint fly on a third
  const zone = shipped("AO", "E2", 4);
  assert.equal(heardOn(zone, "E2P04C06", 60), "20M3 43Z10 55M4 56M3 59M9");
  assert.equal(
    heardOn(zone, "E2P04C03", 33),
    "6R30 7R30 8R30 9R30 14R30 15R30 15M32 16R30 17R30 21M24 22R30 23R30 24R30 25R30 30R30 31R30 32R30 33M23 33R30",
  );
  assert.match(heardOn(zone, "E2P04C02", 60), /^(\d+H53 )+\d+H53$/);
});
