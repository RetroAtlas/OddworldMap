// The one id a sound goes by wherever it is named. A leaf, importable in bare Node.

const PLACE = String.raw`(0|[1-9]\d*)`;
// a main table's row by its word and its place where rows share the word, another table's row by
// the table's short name and its place, a sequence and a note keyed with no row by their names
const FORMS = [
  ["row", new RegExp(String.raw`^([A-Za-z][A-Za-z0-9_]*)(?:#${PLACE})?$`), ["word", "place"]],
  ["table", new RegExp(String.raw`^(?!seq/|note/)([a-z][a-z0-9]*)/${PLACE}$`), ["table", "place"]],
  ["seq", /^seq\/([A-Z][A-Z0-9_]*)$/, ["name"]],
  ["note", /^note\/([a-z][a-z0-9-]*)$/, ["name"]],
];

// an id read as its kind and its parts, a place as a number, or null where it is none
export function soundId(id) {
  if (typeof id !== "string") return null;
  for (const [kind, form, names] of FORMS) {
    const found = form.exec(id);
    if (!found) continue;
    const parts = names.flatMap((name, n) => {
      const part = found[n + 1];
      if (part === undefined) return [];
      return [[name, name === "place" ? Number(part) : part]];
    });
    return { kind, ...Object.fromEntries(parts) };
  }
  return null;
}
