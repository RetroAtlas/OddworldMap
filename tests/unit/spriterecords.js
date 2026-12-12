import { readFileSync } from "node:fs";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { armFieldData } from "../../public/js/model/fields.js";

export const pub = (f) =>
  JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
export const GAMES = ["AO", "AE"];
export const data = {},
  sheets = {};
for (const g of GAMES) {
  const lg = g.toLowerCase();
  armFieldData(g, pub(`field_types_${lg}.json`), pub(`enum_labels_${lg}.json`));
  data[g] = pub(`map_data_${lg}.json`);
  sheets[g] = pub(`sprites_${lg}.json`);
}

// every record of every placed object, with the object and place it came from
export function allRecords(g) {
  const out = [];
  const set = sheets[g];
  for (const lvl of data[g].levels)
    for (const path of lvl.paths) {
      for (const t of path.tlvs)
        for (const r of spriteDraws(data[g], lvl, path, t, set)) out.push({ lvl, path, t, r });
    }
  return out;
}

export function recordsAt(g, lv, pid, name, x1, y1) {
  const lvl = data[g].levels.find((l) => l.short === lv);
  const path = lvl.paths.find((p) => p.id === pid);
  const t = path.tlvs.find((o) => o.name === name && o.x1 === x1 && o.y1 === y1);
  return spriteDraws(data[g], lvl, path, t, sheets[g]);
}
export const recordAt = (...at) => recordsAt(...at)[0];

// a minute of the patrol clock, longer than any pause a creature on patrol rolls
export const PATROL_MINUTE = 1800;
