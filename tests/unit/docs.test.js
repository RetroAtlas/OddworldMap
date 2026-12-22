import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

// Nothing formats the prose, so where its lines end is held here: with a sentence, and in a
// sentence of more than LONG characters after each semicolon or colon that ends a clause too,
// never inside a code span, a link or a quotation, nor where the next line would open a block.

const LONG = 200;
const FENCE = /^ *(`{3,}|~{3,})/;
const KEPT = /^ *(?:#{1,6} |\||(?:-{3,}|\*{3,}|_{3,}|={3,}) *$)/; // a heading, a table's row, a rule
const MARKER = /^ *(?:[-*+]|\d+[.)]) +/;
const OPENS_A_BLOCK = /^(?:[-*+] |\d+[.)] |#{1,6} |>|\||`{3,}|~{3,})/;
const CODE = /(?<!`)(`+)(?!`)[^]*?(?<!`)\1(?!`)/g;
const LINK = /!?\[[^[\]]*\]\((?:[^()\s]|\([^()\s]*\))*\)/g;
const QUOTE = /"[^"]*"|“[^”]*”/g;
const STOP = /([.?!])[)\]"'*_”’]* (?=\S)/g;
const CLAUSE = /(?<!\bOddworld)[;:] (?=\S)/g; // a game's title holds a colon that ends no clause
const ABBREVIATION = /\b(?:e\.g|i\.e)$/;
const ENUMERATOR = /^[*_("'[]*(?:[A-Za-z]|[A-Z]?\d+)$/; // the "1." or "A." that numbers a sentence

const blank = (found) => "\0".repeat(found.length);
// a quotation is blanked up to its last character, which may be the stop its sentence ends at
const masked = (text) => {
  let mask = text.replace(CODE, blank);
  for (let was = ""; was !== mask;) [was, mask] = [mask, mask.replace(LINK, blank)];
  return mask.replace(QUOTE, (q) =>
    q.length < 3 ? q : q[0] + blank(q.slice(1, -2)) + q.slice(-2),
  );
};

// a full stop ends a sentence unless it is an ellipsis's, an abbreviation's or an enumerator's,
// a question or an exclamation mark unless a lowercase letter follows
const broken = (text) => {
  const mask = masked(text);
  const opens = (at) => OPENS_A_BLOCK.test(text.slice(at));
  const cuts = [];
  let start = 0;
  const sentence = (end) => {
    const own = mask.slice(start, end);
    if (own.trimEnd().length > LONG) {
      for (const { index } of own.matchAll(CLAUSE))
        if (!opens(start + index + 2)) cuts.push(start + index + 2);
    }
    if (end < text.length) cuts.push(end);
    start = end;
  };
  for (const stop of mask.matchAll(STOP)) {
    const end = stop.index + stop[0].length;
    const before = mask.slice(start, stop.index);
    const ends =
      stop[1] === "."
        ? !before.endsWith(".") && !ABBREVIATION.test(before) && !ENUMERATOR.test(before)
        : !/\p{Ll}/u.test(text[end]);
    if (ends && !opens(end)) sentence(end);
  }
  sentence(text.length);
  const lines = [];
  let from = 0;
  for (const cut of cuts) {
    lines.push(text.slice(from, cut - 1));
    from = cut;
  }
  return [...lines, text.slice(from)];
};

const continues = (line) =>
  Boolean(line?.trim()) && !FENCE.test(line) && !KEPT.test(line) && !MARKER.test(line);
// each paragraph and list item of a file: the number of its first line, the column its text
// starts at, and its lines, the first less its marker
function* paragraphs(text) {
  const lines = text.split("\n");
  let fence;
  for (let i = 0; i < lines.length; i++) {
    const mark = FENCE.exec(lines[i])?.[1];
    if (fence) {
      if (mark?.startsWith(fence) && lines[i].trim() === mark) fence = undefined;
    } else if (mark) fence = mark;
    else if (lines[i].trim() && !KEPT.test(lines[i])) {
      const indent = (MARKER.exec(lines[i]) ?? /^ */.exec(lines[i]))[0].length;
      const own = [lines[i].slice(indent)];
      const at = i + 1;
      while (continues(lines[i + 1])) own.push(lines[++i]);
      yield { at, indent, own };
    }
  }
}

// what is wrong with how a file's prose is broken, each fault opening on the number of its line
const faults = (text) => {
  const found = [];
  for (const { at, indent, own } of paragraphs(text)) {
    const lines = own.map((line) => line.trimStart());
    for (let k = 1; k < own.length; k++) {
      if (own[k].length - lines[k].length !== indent)
        found.push(`${at + k} is not indented to its paragraph's text, ${indent} spaces`);
    }
    const want = broken(lines.join(" "));
    const k = lines.findIndex((line, i) => line !== want[i]);
    if (k < 0) continue;
    found.push(
      lines[k].length > want[k].length
        ? `${at + k} runs on past "${want[k].slice(-40)}", where its line ends`
        : `${at + k} breaks after "${lines[k].slice(-40)}", where no line ends`,
    );
  }
  return found;
};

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
