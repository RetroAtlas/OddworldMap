import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { broken, faults, files, mended, paragraphs } from "../../tools/prose.js";

// Nothing regenerates the index or the docs' links, so a renamed or unlisted file fails here

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const within = (dir) =>
  readdirSync(join(root, dir))
    .filter((f) => f.endsWith(".md"))
    .map((f) => `${dir}/${f}`)
    .sort();
const docs = within("docs");
const claude = read("CLAUDE.md");
const slug = (heading) =>
  heading
    .toLowerCase()
    .replace(/[`*]/g, "")
    .replace(/[^a-z0-9_ -]/g, "")
    .trim()
    .replace(/ /g, "-");

test("every topic doc has an index entry in CLAUDE.md", () => {
  for (const doc of docs) {
    assert.match(
      claude,
      new RegExp(`^- \\[${doc}\\]\\(${doc}\\) — `, "m"),
      `${doc} is listed under Topic docs`,
    );
  }
});

test("every relative link in CLAUDE.md and docs/ resolves", () => {
  for (const file of ["CLAUDE.md", ...docs]) {
    for (const [, target, fragment] of read(file).matchAll(
      /\]\((?!https?:)([^)#]+)(?:#([^)]*))?\)/g,
    )) {
      const path = join(dirname(file), target);
      assert.ok(existsSync(join(root, path)), `${file} links to ${target}, which is not there`);
      if (fragment) {
        const headings = [...read(path).matchAll(/^#+ (.+)$/gm)].map(([, h]) => slug(h));
        assert.ok(
          headings.includes(fragment),
          `${file} links to ${target}#${fragment}, which has no such heading`,
        );
      }
    }
  }
});

// Nothing runs the tool that breaks the prose, so each file is held to what it makes

test("a line of prose ends with its sentence, and with each clause of a long one", () => {
  const sized = (length, end) => `${"a".repeat(length - end.length - 1)} ${end}`;
  for (const lines of [
    "One.\nTwo?\nThree!\n`four` is.\n[Five](5.md) is.\n6 are.",
    '**One.**\nTwo (and a half.)\n"Three."\n_Four._',
    "It ends.\nrelive begins.",
    "A type, e.g. `Slig`, i.e. any... And so on.",
    '"FREEZE!" it shouts, and why? nobody knows.',
    "In `a. B; c: d` and [**1.** One: two](1.md) nothing ends.",
    'Its board scrolls ("Work hard. Die harder."), no more.\nIt said "work."\nIt did.',
    "**1. One.**\n**B. Two**: three.\nM4. Four.\nNo.\n5.",
    "One: two; three.",
    sized(200, "b; c."),
    sized(201, "b;\nc."),
    `${sized(201, "b:\nc;\nd.")}\nOne: two; three.`,
    sized(201, "b, at 12:30 and `c; d`:\ne."),
    sized(201, 'b "c: d" in Oddworld: Abe\'s Oddysee.'),
    "It ends. - one",
    "It ends. 1.\nOne",
    "It ends. # One",
    "It ends. > one",
    "It ends. <b>one</b>",
    "It ends. [one]: two",
    "It ends. ---",
    "It ends.\n```one``` is no fence.",
    sized(201, "b: ``` c; | d:\ne."),
  ]) {
    assert.deepEqual(broken(lines.replaceAll("\n", " ")), lines.split("\n"));
  }
});

test("only a paragraph and a list item's text are prose", () => {
  const text = [
    "# One. Two.",
    "Three.",
    "four.",
    "| five. six. |",
    "",
    "```",
    "Seven. Eight.",
    "```",
    "- Nine.",
    "  ten.",
    "  - Eleven.",
    "",
    "    twelve.",
    "    ~~~js",
    "    - Thirteen.",
    "    ~~~",
    "1. Fourteen.",
    "",
    "---",
    "> Fifteen. Sixteen.",
    "<p>Seventeen. Eighteen.</p>",
    "[19]: nineteen.md",
    "Twenty.",
    "==",
    "- - -",
    "",
    "    Twenty-one. Twenty-two.",
    "",
    "- Twenty-three.",
    "",
    "      Twenty-four. Twenty-five.",
    "",
    "  Twenty-six.  ",
    "  Twenty-seven.\\",
    "  Twenty-eight.",
    "",
    "Twenty-nine.",
    "",
    "   Thirty.",
    "",
    "```Thirty-one``` opens no fence.",
  ].join("\n");
  assert.deepEqual(
    [...paragraphs(text)].map(({ at, indent, own }) => [at, indent, ...own]),
    [
      [2, 0, "Three.", "four."],
      [9, 2, "Nine.", "  ten."],
      [11, 4, "Eleven."],
      [13, 4, "twelve."],
      [17, 3, "Fourteen."],
      [23, 0, "Twenty."],
      [29, 2, "Twenty-three."],
      [33, 2, "Twenty-six.  "],
      [34, 2, "Twenty-seven.\\"],
      [35, 2, "Twenty-eight."],
      [37, 0, "Twenty-nine."],
      [39, 3, "Thirty."],
      [41, 0, "```Thirty-one``` opens no fence."],
    ],
  );
  assert.deepEqual(faults(text), []);
});

test("a line that ends elsewhere, or is not indented to its paragraph, is a fault", () => {
  const text = [
    "One. Two.",
    "",
    "- Three,",
    "  four.",
    "- Five.",
    "Six.",
    "  - Seven.",
    "      Eight.",
    "",
    "    Nine.",
    "    Ten: eleven.",
    "",
    "Twelve. ",
    "Thirteen.",
  ].join("\n");
  assert.deepEqual(faults(text), [
    '1 runs on past "One.", where its line ends',
    '3 breaks after "Three,", where no line ends',
    "6 is not indented to its paragraph's text, 2 spaces",
    "8 is not indented to its paragraph's text, 4 spaces",
    '13 runs on past "Twelve.", where its line ends',
  ]);
  assert.deepEqual(faults(text.replace("Ten:", "Ten:\n   ")).slice(4, -1), [
    '11 breaks after "Ten:", where no line ends',
  ]);
});

test("the tool mends every fault and changes nothing else", () => {
  const text = [
    "One. Two.",
    "",
    "- Three,",
    "  four.",
    "- Five.",
    "Six.",
    "  - Seven.",
    "      Eight.",
    "",
    "    Nine. ",
    "    Ten.  ",
    "    Eleven. Twelve.",
    "",
    "> Thirteen. Fourteen.",
    "",
    "```",
    "Fifteen. Sixteen.",
    "```",
  ].join("\n");
  const want = [
    "One.",
    "Two.",
    "",
    "- Three, four.",
    "- Five.",
    "  Six.",
    "  - Seven.",
    "    Eight.",
    "",
    "    Nine.",
    "    Ten.  ",
    "    Eleven.",
    "    Twelve.",
    "",
    "> Thirteen. Fourteen.",
    "",
    "```",
    "Fifteen. Sixteen.",
    "```",
  ].join("\n");
  assert.equal(mended(text), want);
  assert.equal(mended(want), want);
  assert.deepEqual(faults(want), []);
});

test("run on a file, the tool rewrites it once and says so", () => {
  const dir = mkdtempSync(join(tmpdir(), "prose-"));
  const file = join(dir, "one.md");
  const run = () =>
    execFileSync(process.execPath, [join(root, "tools/prose.js"), file], { encoding: "utf8" });
  try {
    writeFileSync(file, "One. Two.\n");
    assert.equal(run(), `rewrote ${file}\n`);
    assert.equal(readFileSync(file, "utf8"), "One.\nTwo.\n");
    assert.equal(run(), "every line ends where it should\n");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the README, CLAUDE.md, docs/ and backlog/ are as the tool leaves them", () => {
  const held = files();
  for (const file of ["README.md", "CLAUDE.md", "docs/testing.md", "backlog/README.md"])
    assert.ok(held.includes(file), `${file} is held`);
  for (const file of held) {
    const text = read(file);
    const found = faults(text).map((fault) => `${file}:${fault}`);
    assert.equal(found.length, 0, `${found.join("\n")}\n\`node tools/prose.js ${file}\` mends it`);
    assert.equal(mended(text), text, file);
  }
});

test("from a paragraph a line, the tool breaks each file as it stands", () => {
  for (const file of files()) {
    const text = read(file);
    const lines = text.split("\n");
    for (const { at, indent, own } of [...paragraphs(text)].reverse()) {
      const whole = own.map((line) => line.trimStart()).join(" ");
      lines.splice(at - 1, own.length, lines[at - 1].slice(0, indent) + whole);
    }
    assert.equal(mended(lines.join("\n")), text, file);
  }
});

const LONGEST = 1000;

// A file that already holds longer paragraphs stands here at the next thousand
// above their characters together, a row a commit may lower and none may raise.
const OVER = {
  "README.md": 3000,
  "CLAUDE.md": 3000,
  "docs/builder.md": 5000,
  "docs/curated-data.md": 22000,
  "docs/format-gotchas.md": 35000,
  "docs/ps1-classes.md": 4000,
  "docs/ps1-code.md": 2000,
  "docs/ps1-fallingitem.md": 2000,
  "docs/ps1-listing.md": 2000,
  "docs/ps1-reverb.md": 2000,
  "docs/ps1-sequencer.md": 2000,
  "docs/ps1-soundcalls.md": 4000,
  "docs/ps1-spu.md": 4000,
  "docs/ps1-voice-runs.md": 4000,
  "docs/ps1-voice.md": 3000,
  "docs/relive.md": 2000,
  "docs/sound.md": 19000,
  "docs/stylesheet.md": 2000,
  "docs/testing.md": 10000,
  "docs/viewer-boot.md": 3000,
  "docs/viewer-geometry.md": 25000,
  "docs/viewer-navigation.md": 6000,
  "docs/viewer-sound.md": 30000,
  "docs/viewer.md": 21000,
  "backlog/README.md": 3000,
  "backlog/item-012-curated-path-names.md": 2000,
  "backlog/item-015-path-buttons-game-order.md": 2000,
  "backlog/item-022-level-path-music.md": 2000,
  "backlog/item-042-level-editor.md": 9000,
  "backlog/item-060-search-place-names.md": 2000,
  "backlog/item-075-stale-schema-layout-override.md": 2000,
  "backlog/item-084-switch-wiring-overlay.md": 2000,
  "backlog/item-089-packed-layout-untruths.md": 2000,
  "backlog/item-092-member-type-parser-blind-spots.md": 3000,
  "backlog/item-094-live-map.md": 26000,
  "backlog/item-097-draw-the-shipped-ahead-sprites.md": 7000,
  "backlog/item-098-level-maker.md": 2000,
  "backlog/item-099-sprite-sheets-per-family.md": 3000,
  "backlog/item-100-regional-releases.md": 8000,
  "backlog/item-101-file-size-caps.md": 2000,
  "backlog/item-102-modules-in-folders.md": 4000,
  "backlog/item-103-settings-dialog-home.md": 2000,
  "backlog/item-104-stylesheet-partials.md": 2000,
  "backlog/item-105-purge-edge-at-deploy.md": 3000,
  "backlog/item-106-wayback-complete-copies.md": 2000,
  "backlog/item-107-open-a-path-where-it-reads.md": 2000,
  "backlog/item-108-unbuilt-hint-flies.md": 2000,
  "backlog/item-109-sound-effects.md": 121000,
  "backlog/item-110-switches-come-alive.md": 8000,
  "backlog/item-111-every-sound-on-demand.md": 34000,
  "backlog/item-112-port-runs-as-fixtures.md": 7000,
  "backlog/item-113-objects-answer-each-other.md": 4000,
  "backlog/item-114-disc-checks-run-as-one.md": 2000,
  "backlog/item-119-seams-for-browser-held-computations.md": 2000,
};
const nextThousand = (n) => Math.ceil(n / 1000) * 1000;

test("every paragraph and list item is short enough to make one point", () => {
  const all = files();
  const wrong = Object.keys(OVER)
    .filter((file) => !all.includes(file))
    .map((file) => `${file}: gone; move or take out its row`);
  for (const file of all) {
    const long = [...paragraphs(read(file))]
      .map(({ at, own }) => ({ at, size: own.map((line) => line.trim()).join(" ").length }))
      .filter(({ size }) => size > LONGEST);
    const held = long.reduce((sum, { size }) => sum + size, 0);
    const row = OVER[file] ?? 0;
    const due = nextThousand(held);
    const lines = long.map(({ at }) => at).join(", ");
    const found = `${file}: ${held} characters in paragraphs over ${LONGEST}, its row ${row}`;
    if (due > row)
      wrong.push(`${found}; cut where sentences join, a point to each, at line ${lines}`);
    if (due < row) wrong.push(`${found}; ${due ? `lower it to ${due}` : "take it out"}`);
  }
  assert.deepEqual(wrong, []);
});
