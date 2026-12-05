import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  RATE,
  open,
  play,
  still,
  stop,
  tick,
  timing,
  volumes,
} from "../../public/js/engine/sequencer.js";

// the port of the console's sequencer held to the model's runs (tools/sequencer_trace.py)

const site = new URL("../../public/", import.meta.url);
const load = (name) => JSON.parse(readFileSync(new URL(name, site), "utf8"));

const digest = (calls) => createHash("sha1").update(JSON.stringify(calls)).digest("hex");
const bytes = (hex) => Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16));

// a sequence's run, as the trace runs one: opened, given its two volumes, played, the fields of its
// record stood by hand, and stepped until it stands still with nothing more to be done to it or its
// limit has passed, each of `later`, a blank and a stop or a play with its count, done before that
// blank's tick; or the port's words for what it refuses
function run(
  game,
  body,
  { repeat = 1, left = 127, right = 127, rate = RATE, later = [], limit = 1e6, hand = [] },
) {
  try {
    const seq = open(body, game, rate);
    volumes(seq, left, right);
    play(seq, repeat);
    for (const [field, at, value] of hand)
      if (value === undefined) seq[field] = at;
      else seq[field][at] = value;
    const calls = [];
    let blanks = limit;
    for (let blank = 0; blank < limit; blank++) {
      for (const [at, what, count] of later)
        if (at === blank && what === "stop")
          calls.push(...stop(seq).map((call) => [blank, ...call]));
        else if (at === blank) play(seq, count);
      calls.push(...tick(seq).map((call) => [blank, ...call]));
      if (still(seq) && later.every(([at]) => at <= blank)) {
        blanks = blank + 1;
        break;
      }
    }
    return [seq.bpm, seq.step, seq.left, seq.right, blanks, calls.length, digest(calls)];
  } catch (error) {
    return error.message;
  }
}

// [the beats a minute, a blank's step, a slow sequence's wait] of four timings, by the model
const TIMINGS = [
  [120, 160, -1],
  [120, 192, -1],
  [4, 101, 101],
  [60, 1, -1],
];

// how many sequences the site ships, and the digest of a line each of the runs the model makes of it
const SHIPPED = { count: 21, digest: "8e8ae19fd26b034e9e937362594f59a598347409" };

// the chunks made up for what no sequence of the discs reaches, as the model's runs by hand have them
// prettier-ignore
const CHUNKS = [
  "534551700000000101e007a1200402009030647890300078903164789031007890326478903200789033647890330078ff2f0000",
  "584551700000000101e007a12004020090306478903000789031647890310078ff2f0000",
  "705145530000000201e007a12004020090306478903000789031647890310078ff2f0000",
  "70514553000000010059e4e1c00402009030640c9030000c9031640c9031000c9032640c9032000cff2f0000",
  "70514553000000010059e4e1c00402009030640e9030000e9031640e9031000e9032640e9032000eff2f0000",
  "7051455300000001004ae4e1c00402009030640c9030000c9031640c9031000c9032640c9032000cff2f0000",
  "705145530000000100090f42400402009030641e9030001e9031641e9031001e9032641e9032001eff2f0000",
  "705145530000000101e07a1200040200903064289030002890316428903100289032642890320028ff2f0000",
  "7051455300000001005ae4e1c00402009030640c9030000c9031640c9031000cff2f0000",
  "705145530000000101e007a120040200c3090090304000933c4014b3073014933c001490300000ff2f0000",
  "705145530000000101e007a120040200c00500060a903c400a3e400a3c000a3e000ab007500a07300ae000500a10300a91407f0a40000aff2f0000",
  "705145530000000101e007a120040200903c40003c001eff5107a12005ff2f0000",
  "705145530000000101e007a12004020090304003300081808000ff2f0000",
  "705145530000000101e007a1200402009030408180003000ff7fff2f0000",
  "705145530000000101e007a1200402860990306478903000789031647890310078ff2f0000",
  "705145530000000101e007a120040200c0000090306407903000079031640790310007c1070091306407913000079131640791310007c20e0092306407923000079231640792310007c3150093306407933000079331640793310007c41c0094306407943000079431640794310007c5230095306407953000079531640795310007c62a0096306407963000079631640796310007c7310097306407973000079731640797310007c8380098306407983000079831640798310007c93f0099306407993000079931640799310007ca46009a3064079a3000079a3164079a310007cb4d009b3064079b3000079b3164079b310007cc54009c3064079c3000079c3164079c310007cd5b009d3064079d3000079d3164079d310007ce62009e3064079e3000079e3164079e310007cf69009f3064079f3000079f3164079f310007ff2f0000",
  "705145530000000101e007a1200402009030641e9030001e9031641e9031001eff2f0000",
  "705145530000000101e007a120040200923064789230007892316478923100789232647892320078953064789530007895316478953100789532647895320078ff2f0000",
  "705145530000000101e007a120040200903064789030007890316478903100789032647890320078ff2f0000",
  "705145530000000101e007a12004020090306478903000789031647890310078ff2f0000",
  "705145530000000101e007a12004020090306478903000789031647890310078903264789032007890336478903300789034647890340078ff2f0000",
  "705145530000000101e007a12004020090306403903000039031640390310003903264039032000390336403903300039034640390340003ff2f0000",
  "705145530000000101e007a1200402009030641e9030001e9031641e9031001e9032641e9032001e9033641e9033001eff2f0000",
  "705145530000000101e007a12004020040059030647890300078ff2f0000",
  "705145530000000101e007a120040200804000059030647890300078ff2f0000",
];

// [what a run is for, its game, its chunk, its repeat, its two volumes, its rate, the fields stood by
// hand, what is done later, its limit, the refusal its chunk says, and what the model makes of it: its
// beats a minute, its step, its two volumes, the blank it stood still at, how many calls it made and
// their digest, or its words for what it refuses]
// prettier-ignore
const HAND = [
  ["a header that opens on S", "AO", 0, 1, 127, 127, 60, [], [], 4000, null, [120, 160, 127, 127, 60, 10, "8b7593c741c785671e78a225e79bc65591d83b72"]],
  ["a header that opens on neither S nor p, behind two opened ahead", "AO", 1, 1, 127, 127, 60, [], [], 4000, "open", "no sequence: its first byte is neither S nor p, which the library's open reports and opens all the same"],
  ["a version other than 1", "AO", 2, 1, 127, 127, 60, [], [], 4000, "open", "a sequence of version 2, which the library's open refuses"],
  ["a slow tempo", "AO", 3, 1, 127, 127, 60, [], [], 4500, null, [4, 101, 127, 127, 1333, 8, "ad4c288d13df922aa721a061c00c85fb048fde65"]],
  ["a step of a tenth at a PAL console's rate", "AO", 4, 1, 127, 127, 50, [], [], 4500, null, [4, 1, 127, 127, 840, 8, "cf36fbbe91e74c3c5996314a5dd152f408027963"]],
  ["a slow tempo at a PAL console's rate", "AO", 5, 1, 127, 127, 50, [], [], 4500, null, [4, 101, 127, 127, 1333, 8, "ad4c288d13df922aa721a061c00c85fb048fde65"]],
  ["a step's remainder of a half", "AO", 6, 1, 127, 127, 60, [], [], 4000, null, [60, 1, 127, 127, 1800, 8, "6cfd887cd7cbc1d72e27e08ce99afb3dc6e74680"]],
  ["a tempo's remainder of a half", "AO", 7, 1, 127, 127, 60, [], [], 4000, null, [7, 9, 127, 127, 267, 8, "3b82186fb905abb42d8795e0a630998b765f2811"]],
  ["a step of one blank's worth", "AO", 8, 1, 127, 127, 60, [], [], 4000, null, [4, 1, 127, 127, 480, 6, "fd80c346a68dadb37f700281a8c7a7be531ea3ce"]],
  ["a channel's pan stood away from the centre beside one at it", "AO", 9, 1, 127, 127, 60, [["pan", 3, 20]], [], 4000, null, [120, 160, 127, 127, 4, 7, "290a81242eb00abaa04361977f47bcbca1f27030"]],
  ["a channel's pan stood away from the centre beside one at it", "AO", 9, 1, 127, 127, 60, [["pan", 3, 100]], [], 4000, null, [120, 160, 127, 127, 4, 7, "30021a3d67b06977750d852e42d15c356cc66960"]],
  ["running status of every kind", "AO", 10, 1, 127, 127, 60, [], [], 4000, null, [120, 160, 127, 127, 7, 12, "3cc05edd569273e15daf7dd9228b93987cea69c4"]],
  ["running status of every kind", "AO", 10, 2, 90, 30, 60, [], [], 4000, null, [120, 160, 90, 30, 14, 22, "01d255f19910a8b655e74e56b9c7554b42aa9c88"]],
  ["a tempo's meta event", "AO", 11, 1, 127, 127, 60, [], [], 4000, "play", "a meta event 0x51, whose handler no sequence of the discs reaches"],
  ["deltas of four bytes", "AO", 12, 1, 127, 127, 60, [], [], 300, null, [120, 160, 127, 127, 300, 2, "00bcde490c339524cce31de9582ba9e86dc2825d"]],
  ["deltas of three bytes", "AO", 13, 1, 127, 127, 60, [], [], 3000, null, [120, 160, 127, 127, 2048, 4, "f8677f16cb58664ac37edce0bf416d10324c8a58"]],
  ["a first delta waited", "AO", 14, 1, 127, 127, 60, [], [], 4000, null, [120, 160, 127, 127, 79, 6, "76e83d7e929102c9cd5be7edf24f5da8762d9844"]],
  ["a first delta waited", "AO", 14, 3, 127, 127, 60, [], [], 4000, null, [120, 160, 127, 127, 139, 14, "fd76c0aa370017be62782deb90e5d46a1143657e"]],
  ["sixteen channels on sixteen programs", "AO", 15, 1, 127, 127, 60, [], [], 4000, null, [120, 160, 127, 127, 29, 66, "b5a74fc09f9aea2a4cbc4b581e3fbaca10d99e3c"]],
  ["sixteen channels on sixteen programs", "AO", 15, 2, 50, 100, 60, [], [], 8000, null, [120, 160, 50, 100, 57, 130, "e6545ad0a8d3ac85ba377745a4850f4c2d2f5cbc"]],
  ["repeat counts past a byte", "AO", 16, 200, 127, 127, 60, [], [], 60000, null, [120, 160, 127, 127, 1500, 802, "eb27ecf296b86030f774e8461b66924eac93b6c4"]],
  ["repeat counts past a byte", "AO", 16, 128, 127, 127, 60, [], [], 60000, null, [120, 160, 127, 127, 960, 514, "1446d5e729e623bcaf0cadae844fb5aa791df871"]],
  ["repeat counts past a byte", "AO", 16, 511, 127, 127, 60, [], [], 60000, null, [120, 160, 127, 127, 3833, 2046, "fe7101fb90adb4c02160815f1f9c72351b5b26e0"]],
  ["repeat counts past a byte", "AO", 16, -1, 127, 127, 60, [], [], 3000, null, [120, 160, 127, 127, 8, 6, "37498102ce116e83e59b6caaa51ca0c09babc595"]],
  ["repeat counts past a byte", "AO", 16, 65537, 127, 127, 60, [], [], 3000, null, [120, 160, 127, 127, 8, 6, "37498102ce116e83e59b6caaa51ca0c09babc595"]],
  ["a muted channel and a mute bit above one that sounds", "AO", 17, 1, 127, 127, 60, [["mute", 4]], [], 4000, null, [120, 160, 127, 127, 90, 8, "9803f0865f3ddc6693b9c87bcf427af56f8423b9"]],
  ["a muted channel and a mute bit above one that sounds", "AO", 17, 1, 127, 127, 60, [["mute", 65535]], [], 4000, null, [120, 160, 127, 127, 90, 2, "1d95787821d0c04cfbc138a3d3ad3d8eb5e64152"]],
  ["a muted channel and a mute bit above one that sounds", "AO", 17, 1, 127, 127, 60, [["mute", 32]], [], 4000, null, [120, 160, 127, 127, 90, 8, "f424831a2b7a683c6713f75d4c0373e340c3dd89"]],
  ["a muted channel and a mute bit above one that sounds", "AO", 17, 1, 127, 127, 60, [["mute", 72]], [], 4000, null, [120, 160, 127, 127, 90, 14, "993e9276660de86b8c69ca61af5850bfa406bb0b"]],
  ["a volume of none", "AO", 18, 1, 127, 127, 60, [["left", 0]], [], 4000, null, [120, 160, 0, 127, 45, 2, "3028a07157bfb83fd18e3668734ed5965be78a76"]],
  ["a volume of none", "AO", 18, 1, 127, 127, 60, [["right", 0]], [], 4000, null, [120, 160, 127, 0, 45, 8, "29e40e2fa53617dbee96cb98f1f981676833dfe4"]],
  ["volumes past a byte and past fifteen bits", "AO", 19, 1, 32767, 65535, 60, [], [], 4000, null, [120, 160, 127, 127, 30, 6, "a98ed5d78e72b0fd88db603ccdc1938b8052a6b1"]],
  ["volumes past a byte and past fifteen bits", "AO", 19, 1, -5, 65664, 60, [], [], 4000, null, [120, 160, 127, 127, 30, 6, "a98ed5d78e72b0fd88db603ccdc1938b8052a6b1"]],
  ["volumes past a byte and past fifteen bits", "AO", 19, 1, 32768, 98304, 60, [], [], 4000, null, [120, 160, 127, 127, 30, 6, "a98ed5d78e72b0fd88db603ccdc1938b8052a6b1"]],
  ["a stop at the first blank and at the second", "AO", 20, 1, 127, 127, 60, [], [[0, "stop", null]], 4000, null, [120, 160, 127, 127, 1, 2, "f666fb68a57b1bd16a1417ff3157907ff8b2d784"]],
  ["a stop at the first blank and at the second", "AO", 20, 1, 127, 127, 60, [], [[1, "stop", null]], 4000, null, [120, 160, 127, 127, 2, 3, "f5a465096d4e8655eeadfebd63248ecd89b7c8f0"]],
  ["a stop while it plays for good", "AO", 21, 0, 127, 127, 60, [], [[500, "stop", null]], 4000, null, [120, 160, 127, 127, 501, 2669, "35b1e0f18c2a8fd2c4af958e196142e780b21691"]],
  ["a play while it plays, a stop and a play in one blank, and a play after a stop", "AO", 22, 3, 127, 127, 60, [], [[20, "play", 3]], 4000, null, [120, 160, 127, 127, 60, 34, "cfc637861328194ebbb222c48111b63f04bdb9e4"]],
  ["a play while it plays, a stop and a play in one blank, and a play after a stop", "AO", 22, 1, 127, 127, 60, [], [[5, "stop", null], [5, "play", 1]], 4000, null, [120, 160, 127, 127, 20, 14, "7cecc25940945764f8aa217d4536e97e83031017"]],
  ["a play while it plays, a stop and a play in one blank, and a play after a stop", "AO", 22, 1, 127, 127, 60, [], [[5, "stop", null], [9, "play", 2]], 4000, null, [120, 160, 127, 127, 39, 23, "a3382c2baca1fab5e27e6c2b2baba7399350d70c"]],
  ["a data byte before any status", "AO", 23, 1, 127, 127, 60, [], [], 4000, "play", "a data byte with no status of an event before it, which the library drops"],
  ["a note keyed off by status 0x80", "AO", 24, 1, 127, 127, 60, [], [], 4000, "play", "a status 0x80, which the library reads and does nothing with"],
  ["a header that opens on S", "AE", 0, 1, 127, 127, 60, [], [], 4000, null, [120, 160, 127, 127, 60, 10, "8b7593c741c785671e78a225e79bc65591d83b72"]],
  ["a header that opens on neither S nor p, behind two opened ahead", "AE", 1, 1, 127, 127, 60, [], [], 4000, "open", "no sequence: its first byte is neither S nor p, which the library's open reports and opens all the same"],
  ["a version other than 1", "AE", 2, 1, 127, 127, 60, [], [], 4000, "open", "a sequence of version 2, which the library's open refuses"],
  ["a slow tempo", "AE", 3, 1, 127, 127, 60, [], [], 4500, null, [4, 101, 127, 127, 1333, 8, "ad4c288d13df922aa721a061c00c85fb048fde65"]],
  ["a step of a tenth at a PAL console's rate", "AE", 4, 1, 127, 127, 50, [], [], 4500, null, [4, 1, 127, 127, 840, 8, "cf36fbbe91e74c3c5996314a5dd152f408027963"]],
  ["a slow tempo at a PAL console's rate", "AE", 5, 1, 127, 127, 50, [], [], 4500, null, [4, 101, 127, 127, 1333, 8, "ad4c288d13df922aa721a061c00c85fb048fde65"]],
  ["a step's remainder of a half", "AE", 6, 1, 127, 127, 60, [], [], 4000, null, [60, 1, 127, 127, 1800, 8, "6cfd887cd7cbc1d72e27e08ce99afb3dc6e74680"]],
  ["a tempo's remainder of a half", "AE", 7, 1, 127, 127, 60, [], [], 4000, null, [7, 9, 127, 127, 267, 8, "3b82186fb905abb42d8795e0a630998b765f2811"]],
  ["a step of one blank's worth", "AE", 8, 1, 127, 127, 60, [], [], 4000, null, [4, 1, 127, 127, 480, 6, "fd80c346a68dadb37f700281a8c7a7be531ea3ce"]],
  ["a channel's pan stood away from the centre beside one at it", "AE", 9, 1, 127, 127, 60, [["pan", 3, 20]], [], 4000, null, [120, 160, 127, 127, 4, 7, "290a81242eb00abaa04361977f47bcbca1f27030"]],
  ["a channel's pan stood away from the centre beside one at it", "AE", 9, 1, 127, 127, 60, [["pan", 3, 100]], [], 4000, null, [120, 160, 127, 127, 4, 7, "30021a3d67b06977750d852e42d15c356cc66960"]],
  ["running status of every kind", "AE", 10, 1, 127, 127, 60, [], [], 4000, null, [120, 160, 127, 127, 7, 12, "3cc05edd569273e15daf7dd9228b93987cea69c4"]],
  ["running status of every kind", "AE", 10, 2, 90, 30, 60, [], [], 4000, null, [120, 160, 90, 30, 14, 22, "01d255f19910a8b655e74e56b9c7554b42aa9c88"]],
  ["a tempo's meta event", "AE", 11, 1, 127, 127, 60, [], [], 4000, "play", "a meta event 0x51, whose handler no sequence of the discs reaches"],
  ["deltas of four bytes", "AE", 12, 1, 127, 127, 60, [], [], 300, null, [120, 160, 127, 127, 300, 2, "00bcde490c339524cce31de9582ba9e86dc2825d"]],
  ["deltas of three bytes", "AE", 13, 1, 127, 127, 60, [], [], 3000, null, [120, 160, 127, 127, 2048, 4, "f8677f16cb58664ac37edce0bf416d10324c8a58"]],
  ["a first delta waited", "AE", 14, 1, 127, 127, 60, [], [], 4000, null, [120, 160, 127, 127, 79, 6, "76e83d7e929102c9cd5be7edf24f5da8762d9844"]],
  ["a first delta waited", "AE", 14, 3, 127, 127, 60, [], [], 4000, null, [120, 160, 127, 127, 139, 14, "fd76c0aa370017be62782deb90e5d46a1143657e"]],
  ["sixteen channels on sixteen programs", "AE", 15, 1, 127, 127, 60, [], [], 4000, null, [120, 160, 127, 127, 29, 66, "b5a74fc09f9aea2a4cbc4b581e3fbaca10d99e3c"]],
  ["sixteen channels on sixteen programs", "AE", 15, 2, 50, 100, 60, [], [], 8000, null, [120, 160, 50, 100, 57, 130, "e6545ad0a8d3ac85ba377745a4850f4c2d2f5cbc"]],
  ["repeat counts past a byte", "AE", 16, 200, 127, 127, 60, [], [], 60000, null, [120, 160, 127, 127, 8, 6, "37498102ce116e83e59b6caaa51ca0c09babc595"]],
  ["repeat counts past a byte", "AE", 16, 128, 127, 127, 60, [], [], 60000, null, [120, 160, 127, 127, 8, 6, "37498102ce116e83e59b6caaa51ca0c09babc595"]],
  ["repeat counts past a byte", "AE", 16, 511, 127, 127, 60, [], [], 60000, null, [120, 160, 127, 127, 8, 6, "37498102ce116e83e59b6caaa51ca0c09babc595"]],
  ["repeat counts past a byte", "AE", 16, -1, 127, 127, 60, [], [], 3000, null, [120, 160, 127, 127, 8, 6, "37498102ce116e83e59b6caaa51ca0c09babc595"]],
  ["repeat counts past a byte", "AE", 16, 65537, 127, 127, 60, [], [], 3000, null, [120, 160, 127, 127, 8, 6, "37498102ce116e83e59b6caaa51ca0c09babc595"]],
  ["a muted channel and a mute bit above one that sounds", "AE", 17, 1, 127, 127, 60, [["mute", 4]], [], 4000, null, [120, 160, 127, 127, 90, 11, "a779c710f434606f62bf8899781d3be534b52ce8"]],
  ["a muted channel and a mute bit above one that sounds", "AE", 17, 1, 127, 127, 60, [["mute", 65535]], [], 4000, null, [120, 160, 127, 127, 90, 8, "011cd912836232ff63bae80fe529a28addaf0664"]],
  ["a muted channel and a mute bit above one that sounds", "AE", 17, 1, 127, 127, 60, [["mute", 32]], [], 4000, null, [120, 160, 127, 127, 90, 11, "a1e081052c8a405fee44ad004c39bcefdc8359b3"]],
  ["a muted channel and a mute bit above one that sounds", "AE", 17, 1, 127, 127, 60, [["mute", 72]], [], 4000, null, [120, 160, 127, 127, 90, 14, "993e9276660de86b8c69ca61af5850bfa406bb0b"]],
  ["a volume of none", "AE", 18, 1, 127, 127, 60, [["left", 0]], [], 4000, null, [120, 160, 0, 127, 45, 8, "29e40e2fa53617dbee96cb98f1f981676833dfe4"]],
  ["a volume of none", "AE", 18, 1, 127, 127, 60, [["right", 0]], [], 4000, null, [120, 160, 127, 0, 45, 8, "29e40e2fa53617dbee96cb98f1f981676833dfe4"]],
  ["volumes past a byte and past fifteen bits", "AE", 19, 1, 32767, 65535, 60, [], [], 4000, null, [120, 160, 127, 127, 30, 6, "a98ed5d78e72b0fd88db603ccdc1938b8052a6b1"]],
  ["volumes past a byte and past fifteen bits", "AE", 19, 1, -5, 65664, 60, [], [], 4000, null, [120, 160, 127, 127, 30, 6, "a98ed5d78e72b0fd88db603ccdc1938b8052a6b1"]],
  ["volumes past a byte and past fifteen bits", "AE", 19, 1, 32768, 98304, 60, [], [], 4000, null, [120, 160, 127, 127, 30, 6, "a98ed5d78e72b0fd88db603ccdc1938b8052a6b1"]],
  ["a stop at the first blank and at the second", "AE", 20, 1, 127, 127, 60, [], [[0, "stop", null]], 4000, null, [120, 160, 127, 127, 1, 2, "f666fb68a57b1bd16a1417ff3157907ff8b2d784"]],
  ["a stop at the first blank and at the second", "AE", 20, 1, 127, 127, 60, [], [[1, "stop", null]], 4000, null, [120, 160, 127, 127, 2, 3, "f5a465096d4e8655eeadfebd63248ecd89b7c8f0"]],
  ["a stop while it plays for good", "AE", 21, 0, 127, 127, 60, [], [[500, "stop", null]], 4000, null, [120, 160, 127, 127, 501, 2669, "35b1e0f18c2a8fd2c4af958e196142e780b21691"]],
  ["a play while it plays, a stop and a play in one blank, and a play after a stop", "AE", 22, 3, 127, 127, 60, [], [[20, "play", 3]], 4000, null, [120, 160, 127, 127, 66, 37, "0d87d2c548ca3603e5c83709122de5b6cb3782a3"]],
  ["a play while it plays, a stop and a play in one blank, and a play after a stop", "AE", 22, 1, 127, 127, 60, [], [[5, "stop", null], [5, "play", 1]], 4000, null, [120, 160, 127, 127, 20, 14, "7cecc25940945764f8aa217d4536e97e83031017"]],
  ["a play while it plays, a stop and a play in one blank, and a play after a stop", "AE", 22, 1, 127, 127, 60, [], [[5, "stop", null], [9, "play", 2]], 4000, null, [120, 160, 127, 127, 39, 23, "a3382c2baca1fab5e27e6c2b2baba7399350d70c"]],
  ["a data byte before any status", "AE", 23, 1, 127, 127, 60, [], [], 4000, "play", "a data byte with no status of an event before it, which the library drops"],
  ["a note keyed off by status 0x80", "AE", 24, 1, 127, 127, 60, [], [], 4000, "play", "a status 0x80, which the library reads and does nothing with"],
];

// runs of the test's own over the chunks above, for what the runs by hand leave, each a row as theirs
// prettier-ignore
const OWN = [
  ["a volume of none handed to the library's change of volumes", "AO", 18, 1, 0, 0, 60, [], [], 4000, null, [120, 160, 1, 1, 45, 8, "29e40e2fa53617dbee96cb98f1f981676833dfe4"]],
  ["a volume of none handed to the library's change of volumes", "AE", 18, 1, 0, 0, 60, [], [], 4000, null, [120, 160, 0, 0, 45, 8, "29e40e2fa53617dbee96cb98f1f981676833dfe4"]],
  ["a first delta waited again after a stop and a play in one blank", "AO", 14, 1, 127, 127, 60, [], [[60, "stop", null], [60, "play", 1]], 4000, null, [120, 160, 127, 127, 139, 9, "81a13403cf31199d19c3c595307203b66405c581"]],
  ["a first delta waited again after a stop and a play in one blank", "AE", 14, 1, 127, 127, 60, [], [[60, "stop", null], [60, "play", 1]], 4000, null, [120, 160, 127, 127, 139, 9, "81a13403cf31199d19c3c595307203b66405c581"]],
];

test("sequencer: every run by hand of either game's, and each of the test's own, is the model's", () => {
  for (const [why, game, chunk, repeat, left, right, rate, hand, later, limit, , made] of [
    ...HAND,
    ...OWN,
  ])
    assert.deepEqual(
      run(game, bytes(CHUNKS[chunk]), { repeat, left, right, rate, hand, later, limit }),
      made,
      `${game}: ${why}`,
    );
});

// a chunk of two notes cut short of its track's end, and the model's words for what it refuses of it
const CUT = "705145530000000101e007a12004020090306478903000789031647890310078";
const RUN_OUT =
  "a sequence whose bytes end before its track does, which the library reads on past and loops on for good";

test("sequencer: a sequence whose bytes end before its track does is refused as the model refuses it, at its open where they end before its first delta and as it plays where they end among its events", () => {
  const cut = Buffer.from(CUT, "hex");
  assert.throws(() => open(cut.subarray(0, 12), "AO"), { message: RUN_OUT });
  const seq = open(cut, "AO");
  play(seq, 1);
  assert.throws(
    () => {
      for (let at = 0; at < 4000; at++) tick(seq);
    },
    { message: RUN_OUT },
  );
});

test("sequencer: a blank's step and the beats a minute are the model's, at both rates, a slow sequence's among them", () => {
  assert.deepEqual(
    [timing(480, 500000), timing(480, 500000, 50), timing(89, 15000000), timing(9, 1000000)],
    TIMINGS,
  );
});

// each game's sequences the site ships, by the files its index names, each once
const SEQUENCES = ["AO", "AE"].flatMap((game) => {
  const { sounds } = load(`sounds_${game.toLowerCase()}.json`);
  const files = new Set(Object.values(sounds).flatMap((sound) => sound.file ?? []));
  return [...files].map((file) => [game, file]);
});

test("sequencer: each sequence the site ships runs as the model runs it, plain, twice over, played again and stopped and played again halfway through its first lap, for good stopped after two laps and a half, at a PAL console's rate and at volumes past a byte", () => {
  const lines = SEQUENCES.map(([game, file]) => {
    const body = new Uint8Array(readFileSync(new URL(file, site)));
    const plain = run(game, body, {});
    const half = Math.max(1, Math.floor(plain[4] / 2));
    const late = Math.max(1, Math.floor((5 * plain[4]) / 2));
    const runs = [
      plain,
      run(game, body, { repeat: 2 }),
      run(game, body, { repeat: 2, later: [[half, "play", 2]] }),
      run(game, body, {
        later: [
          [half, "stop"],
          [half, "play", 1],
        ],
      }),
      run(game, body, { repeat: 0, later: [[late, "stop"]] }),
      run(game, body, { rate: 50 }),
      run(game, body, { left: 0x10000, right: 300 }),
    ];
    return JSON.stringify([game, file, ...runs]);
  });
  assert.equal(lines.length, SHIPPED.count);
  assert.equal(createHash("sha1").update(lines.join("\n")).digest("hex"), SHIPPED.digest);
});
