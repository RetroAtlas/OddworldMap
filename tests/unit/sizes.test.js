import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));

function under(dir, ends) {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = `${dir}/${name}`;
    if (statSync(join(root, path)).isDirectory()) return under(path, ends);
    return ends.some((end) => name.endsWith(end)) ? [path] : [];
  });
}

// A file is read whole, so each kind stays under a size.
const KINDS = [
  ["public/js", 800, () => under("public/js", [".js"])],
  ["public/css", 800, () => under("public/css", [".css"])],
  ["tests/browser", 800, () => under("tests/browser", [".js", ".py"])],
  ["tests/unit", 1000, () => under("tests/unit", [".js"])],
  ["tools", 1000, () => under("tools", [".py", ".js"])],
];

// A file already over its cap stands here at the next hundred above its size,
// a row a commit may lower and none may raise.
const OVER = {
  "public/js/data/edits.js": 900,
  "public/js/model/model.js": 900,
};

// A doc stands here at the next thousand words above its size, a row raised only
// for what belongs in the doc, so that the growth shows in the diff.
const WORDS = {
  "CLAUDE.md": 6000,
  "README.md": 3000,
  "docs/builder.md": 4000,
  "docs/curated-data.md": 7000,
  "docs/decomp.md": 2000,
  "docs/format-gotchas.md": 13000,
  "docs/ps1-classes.md": 2000,
  "docs/ps1-code.md": 3000,
  "docs/ps1-fallingitem.md": 1000,
  "docs/ps1-flight.md": 1000,
  "docs/ps1-hintfly.md": 2000,
  "docs/ps1-lcd.md": 2000,
  "docs/ps1-listing.md": 2000,
  "docs/ps1-objects.md": 1000,
  "docs/ps1-reverb.md": 2000,
  "docs/ps1-sequencer.md": 2000,
  "docs/ps1-soundcalls.md": 2000,
  "docs/ps1-spu.md": 2000,
  "docs/ps1-voice-runs.md": 2000,
  "docs/ps1-voice.md": 2000,
  "docs/ps1-well.md": 2000,
  "docs/relive.md": 2000,
  "docs/sound.md": 10000,
  "docs/stylesheet.md": 2000,
  "docs/testing.md": 4000,
  "docs/viewer-boot.md": 4000,
  "docs/viewer-editing.md": 2000,
  "docs/viewer-geometry.md": 5000,
  "docs/viewer-motion.md": 6000,
  "docs/viewer-navigation.md": 4000,
  "docs/viewer-panels.md": 3000,
  "docs/viewer-sound.md": 11000,
  "docs/viewer.md": 13000,
  "docs/visit.md": 2000,
};

const lines = (path) =>
  readFileSync(join(root, path), "utf8").replace(/\n$/, "").split("\n").length;
const nextHundred = (n) => Math.floor(n / 100) * 100 + 100;
const capOf = (path) => KINDS.find(([dir]) => path.startsWith(`${dir}/`))?.[1];
const CUT = "split it where its sections join, a subject to a file";

test("every module, stylesheet partial, spec, unit test and tool is short enough to read whole", () => {
  const over = [];
  for (const [, cap, files] of KINDS)
    for (const path of files()) {
      const n = lines(path);
      const row = OVER[path];
      if (row !== undefined && n > row)
        over.push(
          `${path}: ${n} lines, over its ${row} on the table; ${CUT}, since a row is never raised`,
        );
      else if (row === undefined && n > cap)
        over.push(`${path}: ${n} lines, over ${cap}; ${CUT}, and add no row`);
    }
  assert.deepEqual(over, []);
});

test("the table names only files still over their cap, at the next hundred above their size", () => {
  const stale = [];
  for (const [path, row] of Object.entries(OVER)) {
    if (!existsSync(join(root, path))) {
      stale.push(`${path}: gone; move or take out its row`);
      continue;
    }
    const n = lines(path);
    const cap = capOf(path);
    if (cap === undefined) {
      stale.push(`${path}: outside every kind; take its row out`);
      continue;
    }
    if (n <= cap) stale.push(`${path}: ${n} lines, within ${cap}; take its row out`);
    else if (row > nextHundred(n))
      stale.push(
        `${path}: ${n} lines, its row ${row}; write the next hundred above, ${nextHundred(n)}`,
      );
  }
  assert.deepEqual(stale, []);
});

test("every doc stands in the table of words, at the next thousand above its size", () => {
  const docs = ["CLAUDE.md", "README.md", ...under("docs", [".md"])];
  const wrong = Object.keys(WORDS)
    .filter((path) => !docs.includes(path))
    .map((path) => `${path}: gone; move or take out its row`);
  for (const path of docs) {
    const n = readFileSync(join(root, path), "utf8").split(/\s+/).filter(Boolean).length;
    const row = WORDS[path];
    const next = Math.floor(n / 1000) * 1000 + 1000;
    if (n >= row)
      wrong.push(
        `${path}: ${n} words, over its ${row}; cut what the code, a test or a tool says already, and raise the row to ${next} only for what belongs there`,
      );
    else if (row !== next) wrong.push(`${path}: ${n} words; write its row as ${next}`);
  }
  assert.deepEqual(wrong, []);
});
