import { test } from "node:test";
import assert from "node:assert/strict";
import { hear, newMemo } from "../../public/js/chrome/soundmix.js";
import { heardOn, only, shipped } from "./screens.js";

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
        if (effect === "seq/BATSQUEK") {
          assert.deepEqual([repeat, restart], [1, 1]);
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
