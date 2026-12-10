// What the sound tests of a card read: the shipped map data, indexes, banks' files, catalogue and
// census, a place of a game's map by its level and path, and what a card offers as they compare it.

import { readFileSync } from "node:fs";

export const json = (f) => JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), "utf8"));
export const pub = (f) => json(`public/${f}`);
export const data = { AO: pub("map_data_ao.json"), AE: pub("map_data_ae.json") };
export const INDEXES = { AO: pub("sounds_ao.json"), AE: pub("sounds_ae.json") };
// each game's banks' files, by the bank
export const FILES = Object.fromEntries(
  Object.values(INDEXES).map(({ game, banks }) => [
    game,
    Object.fromEntries(Object.entries(banks).map(([bank, file]) => [bank, pub(file)])),
  ]),
);
export const CARDS = pub("soundcards.json");
// every entry of the shipped catalogue, with its game and type
export const ENTRIES = Object.entries(CARDS).flatMap(([game, types]) =>
  Object.entries(types).flatMap(([type, { sounds }]) =>
    sounds.map((entry) => ({ game, type, entry })),
  ),
);
export const CENSUS = {
  AO: json("tools/data/sound_calls_ao.json"),
  AE: json("tools/data/sound_calls_ae.json"),
};
// whether a record holds what an entry's condition asks of it, as the catalogue says it
export const holds = (entry, t) =>
  [entry.record ?? {}]
    .flat()
    .some((set) => Object.entries(set).every(([f, v]) => [v].flat().includes(t.fields[f])));
export const place = (g, short, id) => {
  const lvl = data[g].levels.find((l) => l.short === short);
  return { lvl, path: lvl.paths.find((p) => p.id === id) };
};
// the first path of each place of a game's levels, a level's own and its ender's part
export const PLACES = Object.fromEntries(
  Object.entries(data).map(([game, { levels }]) => [
    game,
    levels.flatMap((lvl) =>
      [false, true].flatMap((ender) => {
        const path = lvl.paths.find((p) => Boolean(p.section) === ender);
        return path ? [[lvl, path]] : [];
      }),
    ),
  ]),
);
// what a card offers of each sound, by its id, its bank, the level it is voiced as in and the level in
// view it is silent in
export const told = (offer) => offer.map(({ id, bank, as, silent }) => [id, bank, as, silent]);
