import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { SOUNDING, allot, blank, pool } from "../../public/js/engine/voice.js";

// the SHA-1 of numbers written out with commas between
const digest = (words) => createHash("sha1").update(words.join(",")).digest("hex");

// every voice of a pool, end to end: whether it is on, its level, its priority and its age
const told = (kept) =>
  kept.voices.flatMap((voice) => [voice.on ? 1 : 0, voice.level, voice.priority, voice.age]);

// a pool of a game's with voices stood by hand, put through steps: [the pool, the place each tone
// was given]. A step is a tone's priority, or a blank: `~` and in hexadecimal the voices it finds
// sounding, a bit each, the rest silent, then `@` and their level where it is not the one a voice is
// keyed at, then `*` and how many such blanks run
function run(game, mask, rest, stood, steps) {
  const kept = pool({ game });
  if (mask) kept.reserved = mask;
  const named = new Map();
  for (let at = 0; at < stood.length; at += 5) named.set(stood[at], stood.slice(at + 1, at + 5));
  kept.voices.forEach((voice, place) => {
    const [on, level, priority, age] = named.get(place) ?? rest ?? [];
    if (on !== undefined) Object.assign(voice, { on: on === 1, level, priority, age });
  });
  const given = [];
  for (const step of steps.split(" ")) {
    const [, sounding, level, times] = /^~([0-9a-f]+)(?:@(\d+))?(?:\*(\d+))?$/.exec(step) ?? [];
    if (sounding === undefined) given.push(allot(kept, Number(step)));
    else
      for (let n = 0; n < Number(times ?? 1); n++)
        blank(
          kept,
          kept.voices.map((_, place) =>
            (parseInt(sounding, 16) >> place) & 1 ? Number(level ?? SOUNDING) : 0,
          ),
        );
  }
  return [kept, given];
}

// [what a run shows, its game, the voices kept from the library, a bit each, every voice not named
// as it is on, its level, its priority and its age, or none for the set-up's own, the voices named,
// each its place and those four, end to end, the steps, the place each tone is given, the voices
// left on, a bit each, and the digest of every voice]
const RUNS = [
  [
    "a pool as the set-up leaves it gives its voices in their order",
    "AO",
    0,
    null,
    [],
    "5 127 0",
    [0, 1, 2],
    7,
    "d4cf48eae9be1a4fbfd40dc682d7eb08027c0bc5",
  ],
  [
    "the first voice that is off and silent is given, whatever ranks lower",
    "AO",
    0,
    [1, 9, 0, 5],
    [4, 1, 0, 0, 5, 6, 0, 9, 0, 5, 9, 0, 0, 0, 5, 12, 0, 0, 0, 5],
    "3",
    [9],
    16773055,
    "2f829e78aa29626e1098c58a1f29ba7d04b505b6",
  ],
  [
    "of the voices that rank no higher than a tone it is given the lowest in priority, then in level, then the oldest",
    "AO",
    0,
    [1, 32767, 5, 3],
    [7, 1, 32767, 2, 3, 9, 1, 256, 2, 3, 11, 1, 256, 2, 9, 13, 1, 256, 2, 9],
    "2 5 5 200",
    [11, 13, 9, 7],
    16777215,
    "41c7a26bdc050543f0443a0db34f066205e8c2a6",
  ],
  [
    "a tone that every voice ranks higher than is given none, and ages none",
    "AO",
    0,
    [1, 32767, 5, 3],
    [7, 1, 32767, 2, 3, 9, 1, 256, 2, 3],
    "1",
    [null],
    16777215,
    "7cf5edac85370b4f44f4a3ce1f8401720e79ba62",
  ],
  [
    "a voice of a lower priority is taken with its own level, whatever went before",
    "AO",
    0,
    [1, 256, 5, 3],
    [7, 1, 32767, 2, 3, 9, 1, 512, 2, 3],
    "5",
    [9],
    16777215,
    "e981d7cf13b7ddc3e8971ed349f41bdc5cda68aa",
  ],
  [
    "a voice of a lower priority is taken with its own age, whatever went before",
    "AO",
    0,
    [1, 256, 5, 9],
    [7, 1, 256, 2, 3, 9, 1, 256, 2, 5],
    "5",
    [9],
    16777215,
    "af20a3a91a73f6d184aefea2e45dd5205a21c48f",
  ],
  [
    "voices at the tone's own priority are told apart by their level, whatever their age",
    "AO",
    0,
    [1, 32767, 5, 3],
    [20, 1, 32766, 5, 3, 4, 1, 32767, 5, 4, 22, 1, 32767, 5, 9],
    "5 5",
    [20, 22],
    16777215,
    "b048647b48990bc24d6fcffb126fbe5def5dde03",
  ],
  [
    "voices at the tone's own priority and one level are told apart by their age",
    "AO",
    0,
    [1, 32767, 5, 3],
    [4, 1, 32767, 5, 4],
    "5 5 5",
    [4, 0, 1],
    16777215,
    "85156ef8824af9635043ade82573799662230a37",
  ],
  [
    "every voice ages by a tone given a voice, an age coming round past sixteen bits",
    "AO",
    0,
    null,
    [5, 0, 0, 0, 65535],
    "0",
    [0],
    1,
    "a5eda709ef86bec85b57c2c7b26793dd40e7ae4f",
  ],
  [
    "an age past fifteen bits is older than none",
    "AO",
    0,
    [1, 32767, 9, 3],
    [0, 1, 32767, 4, 32768, 1, 1, 32767, 4, 5],
    "4",
    [0],
    16777215,
    "09f97c0cb0264628a0c9f69efd16999b69e2eb80",
  ],
  [
    "an age past fifteen bits is older than none where its voice ranks lower than the tone too",
    "AO",
    0,
    [1, 32767, 9, 3],
    [0, 1, 32767, 4, 32768, 1, 1, 32767, 4, 5],
    "5",
    [0],
    16777215,
    "5240a68d2f64ea951187a5e93b8eddac1c3daa84",
  ],
  [
    "an age past fifteen bits is younger than any",
    "AO",
    0,
    [1, 32767, 9, 3],
    [0, 1, 32767, 4, 5, 1, 1, 32767, 4, 32768],
    "4",
    [0],
    16777215,
    "decf152506f813bab9bbff6b1bc5b13fe71ce8ab",
  ],
  [
    "the oldest age is the greatest of fifteen bits",
    "AO",
    0,
    [1, 32767, 9, 3],
    [0, 1, 32767, 4, 5, 1, 1, 32767, 4, 32767],
    "4",
    [1],
    16777215,
    "1f5e07b162fcf6cee052795a70e8af020ac8fefa",
  ],
  [
    "an age of sixteen bits set is younger than none",
    "AO",
    0,
    [1, 32767, 9, 3],
    [0, 1, 32767, 4, 0, 1, 1, 32767, 4, 65535],
    "4",
    [0],
    16777215,
    "5b7221a212ab4f1d9eb2422e87ad46b9969ac482",
  ],
  [
    "of voices alike the first is given",
    "AO",
    0,
    [1, 32767, 9, 3],
    [0, 1, 32767, 4, 0, 1, 1, 32767, 4, 0],
    "4",
    [0],
    16777215,
    "89c11204f506a43b713275c04963a5ee3b05fa4d",
  ],
  [
    "a voice at the highest level and of no age is not taken at the tone's own priority",
    "AO",
    0,
    [1, 65535, 4, 0],
    [],
    "4",
    [null],
    16777215,
    "cea2b879b68813bd5f9b364dd633f14c07517f81",
  ],
  [
    "a voice at the highest level is taken at the tone's own priority once it has an age",
    "AO",
    0,
    [1, 65535, 4, 0],
    [3, 1, 65535, 4, 1],
    "4",
    [3],
    16777215,
    "bbd50a56d1a4a1a9453c54b552fdfa19fd86c95f",
  ],
  [
    "a voice the mask keeps is passed over and does not age",
    "AE",
    5,
    null,
    [],
    "7 7",
    [1, 3],
    10,
    "daac47540e06e9089275285a8b5817bc26382754",
  ],
  [
    "a mask of every voice gives none",
    "AE",
    16777215,
    null,
    [],
    "7",
    [null],
    0,
    "414f7ca9b6339a9ed10b550f9684bf5a152e1925",
  ],
  [
    "a mask's bit past the last voice keeps none",
    "AE",
    16777216,
    null,
    [],
    "7",
    [0],
    1,
    "8922987babe570f7dd039681df05e6d5aaf84052",
  ],
  [
    "a mask set in a pool of Oddysee's is kept as Exoddus's is",
    "AO",
    5,
    null,
    [],
    "7 7",
    [1, 3],
    10,
    "daac47540e06e9089275285a8b5817bc26382754",
  ],
  [
    "a voice the mask keeps is passed over though it ranks lowest, and the places count it",
    "AE",
    128,
    [1, 32767, 5, 3],
    [7, 1, 32767, 0, 9, 9, 1, 32767, 2, 3],
    "5 5",
    [9, 0],
    16777215,
    "f24075f32d88951106dde66c37a779fe365f51a9",
  ],
  [
    "Exoddus's reads a tone's priority signed, and one past 127 ranks above every voice",
    "AE",
    0,
    [1, 32767, 127, 3],
    [],
    "128 127 200 0",
    [0, 1, 2, 3],
    16777215,
    "6349fea177628bb640150f861436a2d9ec462ab3",
  ],
  [
    "Oddysee's reads a tone's priority as it is",
    "AO",
    0,
    [1, 32767, 127, 3],
    [],
    "128 127 200 0",
    [0, 1, 2, null],
    16777215,
    "481c6d8cf798e5ad49f4c1b0ca2ac4d24033204f",
  ],
  [
    "a priority under none is a bar every voice after it ranks under",
    "AE",
    0,
    [1, 32767, 250, 3],
    [7, 1, 32767, -1, 3],
    "200 0 128 128",
    [8, 9, 9, 10],
    16777215,
    "a7b4d56d1776b9b32f5b7f436626fccd49265c29",
  ],
  [
    "a priority under none is a bar every voice after it ranks under, in Oddysee's pool too",
    "AO",
    0,
    [1, 32767, 250, 3],
    [7, 1, 32767, -1, 3],
    "200 0 128 128",
    [8, 8, 8, 8],
    16777215,
    "386568793fcb96a668ff1e5a4ef5f443fc193049",
  ],
  [
    "a priority is read by its low byte",
    "AO",
    0,
    null,
    [],
    "456 456",
    [0, 1],
    3,
    "e6d9b456e919b4c9a188238569ad9213bc680826",
  ],
  [
    "a priority is read by its low byte, signed in Exoddus's",
    "AE",
    0,
    null,
    [],
    "456 456",
    [0, 1],
    3,
    "de2adecf99b7aee38817edac7e75122ed2117b17",
  ],
  [
    "a voice silent at fifteen blanks running is still held",
    "AO",
    0,
    null,
    [],
    "0 ~0*15",
    [0],
    1,
    "7960c6098a7e23ed709b69a411c1eda99e01c7ae",
  ],
  [
    "a voice silent at sixteen blanks running is let go",
    "AO",
    0,
    null,
    [],
    "0 ~0*16",
    [0],
    0,
    "998faaf7815f3c9af2918ba84925bd7247419ee3",
  ],
  [
    "every voice silent at sixteen blanks running is let go, whatever its place",
    "AO",
    0,
    null,
    [],
    "0 0 ~0*16",
    [0, 1],
    0,
    "ea96e3fe9098010b3df268e407ef5a3e9ecb41b1",
  ],
  [
    "a voice keyed at the round's fifteenth place is still held at fourteen blanks of silence",
    "AO",
    0,
    null,
    [],
    "~0*14 0 ~0*14",
    [0],
    1,
    "7960c6098a7e23ed709b69a411c1eda99e01c7ae",
  ],
  [
    "a voice keyed at the round's fifteenth place is let go at fifteen blanks of silence",
    "AO",
    0,
    null,
    [],
    "~0*14 0 ~0*15",
    [0],
    0,
    "998faaf7815f3c9af2918ba84925bd7247419ee3",
  ],
  [
    "a voice that sounds at a blank is held until it has stood silent at every place but the last again",
    "AO",
    0,
    null,
    [],
    "0 ~0*10 ~1 ~0*15",
    [0],
    1,
    "7960c6098a7e23ed709b69a411c1eda99e01c7ae",
  ],
  [
    "a voice that sounded at a blank is let go a round of silence later",
    "AO",
    0,
    null,
    [],
    "0 ~0*10 ~1 ~0*16",
    [0],
    0,
    "998faaf7815f3c9af2918ba84925bd7247419ee3",
  ],
  [
    "a voice that sounds at the round's first place is held until it has stood silent there again",
    "AO",
    0,
    null,
    [],
    "0 ~0*14 ~1 ~0*15",
    [0],
    1,
    "7960c6098a7e23ed709b69a411c1eda99e01c7ae",
  ],
  [
    "a place of the round a voice sounds at forgets its silence there a round before",
    "AO",
    0,
    null,
    [],
    "0 0 ~0*14 ~2*15 ~0*3",
    [0, 1],
    2,
    "2b7859499a2eb33d038dc47e325be9541093b1fa",
  ],
  [
    "a voice let go is given again, off and silent",
    "AO",
    0,
    null,
    [],
    "0 0 ~2*16 9",
    [0, 1, 0],
    3,
    "ede4f7b0ee195b939eb99fd91b5f82a058286a0e",
  ],
  [
    "a tone given a voice leaves every other voice its silence",
    "AO",
    0,
    null,
    [],
    "0 ~0*10 9 ~0*6",
    [0, 1],
    2,
    "b03528dd5de634c58f58115735909d47829cf20f",
  ],
  [
    "a voice given again begins its silence again",
    "AO",
    0,
    [1, 32767, 9, 3],
    [0, 1, 32767, 0, 3],
    "~fffffe*12 0 ~fffffe*15",
    [0],
    16777215,
    "427f87d8e64d35f3a42d9fcd955795502aa34c15",
  ],
  [
    "a voice given again is let go a round of silence after it",
    "AO",
    0,
    [1, 32767, 9, 3],
    [0, 1, 32767, 0, 3],
    "~fffffe*12 0 ~fffffe*16",
    [0],
    16777214,
    "52543d67f39bbc5c433362f0ea17ac99d004535f",
  ],
  [
    "a blank says the level each voice stands at, which the next tone weighs",
    "AO",
    0,
    [1, 32767, 5, 3],
    [],
    "~ffffff@256 ~fffffb@256 5 5",
    [2, 0],
    16777215,
    "ba684c2b4b149e66b75fe17b1e6759560a78aff3",
  ],
  [
    "a voice silent at a blank and still held is not the first off and silent",
    "AO",
    0,
    [1, 32767, 5, 3],
    [],
    "~fffdff 3",
    [null],
    16777215,
    "445f94433347ca70cfb00b0b19dba710720d4b68",
  ],
  [
    "a voice kept by the mask is let go as any other",
    "AE",
    1,
    null,
    [0, 1, 0, 3, 5],
    "~0*16 7",
    [1],
    2,
    "0edee0704836232912c800de9b335596d7e59259",
  ],
];

for (const [title, game, mask, rest, stood, steps, answers, on, sha] of RUNS)
  test(`spu: ${title}`, () => {
    const [kept, given] = run(game, mask, rest, stood, steps);
    assert.deepEqual(given, answers);
    assert.equal(
      kept.voices.reduce((held, voice, place) => held | (voice.on << place), 0),
      on,
    );
    assert.equal(digest(told(kept)), sha, JSON.stringify(told(kept)));
  });

test("spu: a pool is the library's voices as its set-up leaves them, for the game its index says", () => {
  assert.equal(SOUNDING, 32767);
  for (const game of ["AO", "AE"]) {
    const kept = pool({ game });
    assert.equal(kept.game, game);
    assert.deepEqual(told(kept), Array(24).fill([0, 0, 0, 24]).flat(), game);
  }
  for (const game of [undefined, "ae", "ZZ", "constructor"])
    assert.throws(() => pool({ game }), /no build of the library/, `${game}`);
});

test("spu: a pool's voices are its own, whatever another pool is given", () => {
  const [effects, music] = [pool({ game: "AE" }), pool({ game: "AE" })];
  assert.deepEqual([allot(effects, 127), allot(effects, 0), allot(music, 5)], [0, 1, 0]);
  blank(effects, Array(24).fill(0));
  assert.deepEqual(told(effects).slice(0, 12), [1, 0, 127, 1, 1, 0, 0, 0, 0, 0, 0, 26]);
  assert.deepEqual(told(music).slice(0, 8), [1, SOUNDING, 5, 0, 0, 0, 0, 25]);
});
