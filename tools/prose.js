// Where a line of prose ends: with its sentence, and in a sentence of more than LONG characters
// after each semicolon or colon that ends a clause too, never inside a code span, a link or a
// quotation, nor where the next line would open a block.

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
export const broken = (text) => {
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
export function* paragraphs(text) {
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
export const faults = (text) => {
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
