// Records no level places, made of those the levels do: what an edit can set of an object, for the
// tests that hold a rule, a brain or a statement to its object's code and not to what is placed.

import { spriteDraws } from "../../public/js/rules/sprites.js";
import { data, pub, sheets } from "./spriterecords.js";

const LABELS = { AO: pub("enum_labels_ao.json"), AE: pub("enum_labels_ae.json") };
const KINDS = { AO: pub("field_types_ao.json"), AE: pub("field_types_ae.json") };

// a path set on the other plane: every object's scale turned, and every line's plane with it
export const turned = (path) => ({
  ...path,
  lines: path.lines.map(([x1, y1, x2, y2, type]) => [x1, y1, x2, y2, type < 8 ? type ^ 4 : type]),
  tlvs: path.tlvs.map((t) =>
    [0, 1].includes(t.fields?.scale)
      ? { ...t, fields: { ...t.fields, scale: 1 - t.fields.scale } }
      : t,
  ),
});

// every placed path of a game, and each again on the other plane
export const everyPath = (g) =>
  data[g].levels.flatMap((lvl) =>
    lvl.paths.flatMap((path) => [
      { lvl, path, turned: false },
      { lvl, path: turned(path), turned: true },
    ]),
  );

// each record of each object of a path, with the object it is drawn of
export const recordsOf = (g, lvl, path) =>
  path.tlvs.flatMap((t) => spriteDraws(data[g], lvl, path, t, sheets[g]).map((r) => ({ t, r })));

// an object with one field set another way: each value its game labels for the field, and the
// always-on id for a field that names a switch
export function reshaped(g, t) {
  const kinds = KINDS[g][t.name] ?? {};
  const out = [];
  for (const [field, held] of Object.entries(t.fields ?? {})) {
    const values = new Set(Object.keys(LABELS[g][kinds[field]] ?? {}).map(Number));
    if (field.includes("switch")) values.add(1);
    values.delete(held);
    for (const value of values) out.push({ ...t, fields: { ...t.fields, [field]: value } });
  }
  return out;
}

// a path with one of its objects in another's place
export const swapped = (path, t, other) => ({
  ...path,
  tlvs: path.tlvs.map((o) => (o === t ? other : o)),
});
