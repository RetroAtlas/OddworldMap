import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { broken, faults, paragraphs } from "../../tools/prose.js";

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

// Nothing formats the prose, so where its lines end is held here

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
    sized(201, "b: ``` c; | d:\ne."),
  ]) {
    assert.deepEqual(broken(lines.replaceAll("\n", " ")), lines.split("\n"));
  }
});

test("a heading, a table, a code block and a rule hold no prose", () => {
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
  ].join("\n");
  assert.deepEqual(
    [...paragraphs(text)].map(({ at, indent, own }) => [at, indent, ...own]),
    [
      [2, 0, "Three.", "four."],
      [9, 2, "Nine.", "  ten."],
      [11, 4, "Eleven."],
      [13, 4, "twelve."],
      [17, 3, "Fourteen."],
    ],
  );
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
  ].join("\n");
  assert.deepEqual(faults(text), [
    '1 runs on past "One.", where its line ends',
    '3 breaks after "Three,", where no line ends',
    "6 is not indented to its paragraph's text, 2 spaces",
    "8 is not indented to its paragraph's text, 4 spaces",
  ]);
  assert.deepEqual(faults(text.replace("Ten:", "Ten:\n   ")).slice(4), [
    '11 breaks after "Ten:", where no line ends',
  ]);
});

test("the README, CLAUDE.md, docs/ and backlog/ break their prose so", () => {
  for (const file of ["README.md", "CLAUDE.md", ...docs, ...within("backlog")]) {
    assert.deepEqual(
      faults(read(file)).map((fault) => `${file}:${fault}`),
      [],
    );
  }
});
