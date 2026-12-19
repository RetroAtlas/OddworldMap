import { readFileSync } from "node:fs";
import { hear, newMemo } from "../../public/js/chrome/soundmix.js";
import { armFieldData } from "../../public/js/model/fields.js";
import { setMessages } from "../../public/js/model/messages.js";
import { worldCam } from "../../public/js/model/model.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";

const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
const data = { AO: pub("map_data_ao.json"), AE: pub("map_data_ae.json") };
const place = (g, short, id) => {
  const lvl = data[g].levels.find((l) => l.short === short);
  return { lvl, path: lvl.paths.find((p) => p.id === id) };
};

export const SETS = { AO: pub("sprites_ao.json"), AE: pub("sprites_ae.json") };
for (const g of ["AO", "AE"]) {
  const lg = g.toLowerCase();
  armFieldData(g, pub(`field_types_${lg}.json`), pub(`enum_labels_${lg}.json`));
}
setMessages({ AO: pub("messages_ao.json"), AE: pub("messages_ae.json") });
// a path as a frame of the running clock leaves it: every record its objects are drawn as, in the
// path's order, each with its object's place in the path and the camera its anchor lies on, with
// the path, its level and its game's geometry
export function shipped(g, short, id) {
  const { lvl, path } = place(g, short, id);
  const records = path.tlvs.flatMap((t, at) =>
    spriteDraws(data[g], lvl, path, t, SETS[g]).map((record) => ({
      record,
      at,
      cam: worldCam(Math.trunc(record.x), Math.trunc(record.y), path, data[g].geometry),
    })),
  );
  const frame = (tick, left = () => true) =>
    new Map(
      records
        .filter(left)
        .map(({ record, cam }) => [record, { set: SETS[g], tick, patrolAt: tick, cam }]),
    );
  const cam = (name) => path.cams.find((c) => c.name === name);
  return { records, frame, cam, lvl, path, geometry: data[g].geometry };
}
// what a listener on a screen hears of such a path through so many ticks, a pass a tick: each
// asking as its tick, its effect's first letter and its object's place, in the order heard
export function heardOn(way, name, ticks, left) {
  const memo = newMemo(),
    out = [];
  for (let tick = 1; tick <= ticks; tick++)
    for (const asked of hear(way.frame(tick, left), way.cam(name), memo).heard) {
      const { at } = way.records.find(({ record }) => record === asked.record);
      out.push(`${asked.tick}${asked.effect[0]}${at}`);
    }
  return out.join(" ");
}
// the askings of such a list whose effects open on one of some letters
export const only = (letters, heard) =>
  heard
    .split(" ")
    .filter((asked) => letters.includes(asked.replace(/\d/g, "")))
    .join(" ");
