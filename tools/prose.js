// Breaks the prose of the Markdown files it is named, or with none named of the README, CLAUDE.md,
// docs/ and backlog/, rewriting each whose lines end elsewhere. A line ends with its sentence, and
// in a sentence of more than LONG characters after each semicolon or colon that ends a clause too,
// never inside a code span, a link or a quotation, nor where the next line would open a block.
import { readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);
const LONG = 200;
const FENCE = /^ *(`{3,}(?!.*`)|~{3,})/;
// the blocks that keep their own lines, each by how a line of it opens
const KEPT = new RegExp(
  `^ *(?:${[
    "#{1,6} ", // a heading
    ">", // a quote
    "<[A-Za-z/!?]", // HTML
    "\\|", // a table's row
    "\\[[^\\]]+\\]:", // a link's definition
    "(?:=+ *|(?:- *)+|(?:\\* *){3,}|(?:_ *){3,})$", // a rule, or a heading's underline
  ].join("|")})`,
);
const MARKER = /^ *(?:[-*+]|\d+[.)]) +/;
const INDENTED = 4; // this far in from the margin, or from its list item's text, a line is code
const HARD = /(?: {2}|\\)$/; // a break its writer made ends a paragraph's lines as a blank line does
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

const continues = (line) =>
  Boolean(line?.trim()) && !FENCE.test(line) && !KEPT.test(line) && !MARKER.test(line);

// a full stop ends a sentence unless it is an ellipsis's, an abbreviation's or an enumerator's,
// a question or an exclamation mark unless a lowercase letter follows
export const broken = (text) => {
  const mask = masked(text);
  const opens = (at) => !continues(text.slice(at));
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

// each paragraph and list item of a file: the number of its first line, the column its text
// starts at, and its lines, the first less its marker
export function* paragraphs(text) {
  const lines = text.split("\n");
  const itemColumns = [];
  let fence;
  for (let i = 0; i < lines.length; i++) {
    const mark = FENCE.exec(lines[i])?.[1];
    if (fence) {
      if (mark?.startsWith(fence) && lines[i].trim() === mark) fence = undefined;
      continue;
    }
    if (!lines[i].trim()) continue;
    const lead = lines[i].search(/\S/);
    while (itemColumns.at(-1) > lead) itemColumns.pop();
    if (mark) fence = mark;
    else if (!KEPT.test(lines[i]) && lead < (itemColumns.at(-1) ?? 0) + INDENTED) {
      const marker = MARKER.exec(lines[i]);
      const indent = marker ? marker[0].length : lead;
      if (marker) itemColumns.push(indent);
      const own = [lines[i].slice(indent)];
      const at = i + 1;
      while (continues(lines[i + 1]) && !HARD.test(lines[i])) own.push(lines[++i]);
      yield { at, indent, own };
    }
  }
}

// a paragraph's lines as the one text they break, a space where a line ended
const joined = (own) =>
  own.map((line, k) => (k < own.length - 1 ? line.trim() : line.trimStart())).join(" ");

// what is wrong with how a file's prose is broken, each fault opening on the number of its line
export const faults = (text) => {
  const found = [];
  for (const { at, indent, own } of paragraphs(text)) {
    const lines = own.map((line) => line.trimStart());
    for (let k = 1; k < own.length; k++) {
      if (own[k].length - lines[k].length !== indent)
        found.push(`${at + k} is not indented to its paragraph's text, ${indent} spaces`);
    }
    const want = broken(joined(own));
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

// a file's text with every fault of its prose mended, and nothing else of it changed
export const mended = (text) => {
  const lines = text.split("\n");
  const out = [];
  let kept = 0;
  for (const { at, indent, own } of paragraphs(text)) {
    const [first, ...rest] = broken(joined(own));
    out.push(...lines.slice(kept, at - 1), lines[at - 1].slice(0, indent) + first);
    out.push(...rest.map((line) => " ".repeat(indent) + line));
    kept = at - 1 + own.length;
  }
  return [...out, ...lines.slice(kept)].join("\n");
};

const within = (dir) =>
  readdirSync(new URL(dir, ROOT))
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => dir + name);
// the files held to the rule, each by its path in the repo
export const files = () => ["README.md", "CLAUDE.md", ...within("docs/"), ...within("backlog/")];

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  const named = process.argv.slice(2);
  const rewritten = (named.length ? named : files()).filter((file) => {
    const where = named.length ? file : new URL(file, ROOT);
    const text = readFileSync(where, "utf8");
    if (mended(text) === text) return false;
    writeFileSync(where, mended(text));
    return true;
  });
  console.log(
    rewritten.length ? `rewrote ${rewritten.join(", ")}` : "every line ends where it should",
  );
}
