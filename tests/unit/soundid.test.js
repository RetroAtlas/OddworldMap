import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { soundId } from "../../public/js/model/soundid.js";

const census = (game) =>
  JSON.parse(
    readFileSync(new URL(`../../tools/data/sound_calls_${game}.json`, import.meta.url), "utf8"),
  );

test("soundid: a main table's row goes by its word, with its place where several rows share the word", () => {
  for (const [id, parts] of [
    ["SligShoot", { word: "SligShoot" }],
    ["Bullet1", { word: "Bullet1" }],
    ["BellChime_HighPitch", { word: "BellChime_HighPitch" }],
    ["PossessEffect#21", { word: "PossessEffect", place: 21 }],
    ["Empty#105", { word: "Empty", place: 105 }],
    ["Empty#0", { word: "Empty", place: 0 }],
    ["seq", { word: "seq" }],
  ])
    assert.deepEqual(soundId(id), { kind: "row", ...parts }, id);
});

test("soundid: another table's row goes by the table's short name and its place, a sequence and a note by their names", () => {
  for (const [id, parsed] of [
    ["abe/33", { kind: "table", table: "abe", place: 33 }],
    ["slig2/0", { kind: "table", table: "slig2", place: 0 }],
    ["seq/GUN", { kind: "seq", name: "GUN" }],
    ["seq/EBELL2", { kind: "seq", name: "EBELL2" }],
    ["note/hum", { kind: "note", name: "hum" }],
    ["note/level-change", { kind: "note", name: "level-change" }],
  ])
    assert.deepEqual(soundId(id), parsed, id);
});

test("soundid: anything else is no id", () => {
  for (const id of [
    "",
    " SligShoot",
    "SligShoot ",
    "Slig Shoot",
    "1Bullet",
    "_Bullet",
    "#21",
    "PossessEffect#",
    "PossessEffect#021",
    "PossessEffect#-1",
    "PossessEffect#2#1",
    "Abe/33",
    "abe/",
    "abe/x",
    "abe/033",
    "/33",
    "seq/",
    "seq/gun",
    "seq/33",
    "note/",
    "note/Hum",
    "note/1",
    "sound/x/1",
    null,
    undefined,
    21,
    ["SligShoot"],
  ])
    assert.equal(soundId(id), null, JSON.stringify(id));
});

test("soundid: every effect the census of either game names is a main table's row by its id", () => {
  for (const game of ["ao", "ae"]) {
    const words = Object.keys(census(game).effects);
    assert.ok(words.length, game);
    for (const word of words) assert.equal(soundId(word)?.kind, "row", `${game} ${word}`);
    assert.ok(
      words.some((word) => soundId(word).place !== undefined),
      `${game} shares a word`,
    );
  }
});
