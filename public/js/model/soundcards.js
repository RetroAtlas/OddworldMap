// What a type's card offers of its sounds, from the curated soundcards.json, the bank a path sounds
// through and why a page plays none of a dataset's sound. Importable in bare Node.

import { soundId } from "./soundid.js";

// the bank a path sounds through, its level's ender's where it carries a section and else its
// level's own, or null where a sidecar names none for it
export const bankOf = (sounds, lvl, path) => {
  const level = sounds.levels[lvl.short];
  return (path.section ? level?.ender : level)?.bank ?? null;
};

// why a page asks for none of a dataset's sound, in the words of the setting's row, or null
export function soundless(page) {
  if (page.embedded) return "Not played in an embedded map.";
  if (page.release) return "Only the release the map is built on plays sound.";
  return null;
}

const ends = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isInteger);
const given = (v) => Number.isInteger(v) || ends(v);
const word = (v) => typeof v === "string" && v !== "";
const ID = /^[a-z]+(-[a-z]+)*$/;

// a call as a brain states one, naming the census's row it is: kept whole, or null
function sanitizeCall(c) {
  if (!c || typeof c !== "object") return null;
  const { call, routine, effect, before, volume, pitch } = c;
  if (![call, routine].every(word) || !soundId(effect) || !given(volume)) return null;
  if (before !== undefined && !(Array.isArray(before) && before.every(ends))) return null;
  if (pitch !== undefined && !given(pitch)) return null;
  return {
    call,
    routine,
    effect,
    ...(before && { before }),
    volume,
    ...(pitch !== undefined && { pitch }),
  };
}

// an entry, one moment of the game with the calls its routine makes there: kept whole, or null
function sanitizeEntry(e) {
  if (!e || typeof e !== "object") return null;
  const { id, label, group, map, calls } = e;
  if (!(typeof id === "string" && ID.test(id))) return null;
  if (!word(label) || !word(group) || (map !== undefined && typeof map !== "boolean")) return null;
  const kept = Array.isArray(calls) ? calls.map(sanitizeCall) : [];
  if (!kept.length || kept.includes(null)) return null;
  return { id, label, group, ...(map !== undefined && { map }), calls: kept };
}

const record = (v) => !!v && typeof v === "object" && !Array.isArray(v);

// the paths of a type the console builds none of, by level, each level's a list of path ids: the
// lists kept whole, or null where none is
function sanitizeUnbuilt(u) {
  if (!record(u)) return null;
  const kept = Object.entries(u).filter(
    ([, ids]) => Array.isArray(ids) && ids.length && ids.every(Number.isInteger),
  );
  return kept.length ? Object.fromEntries(kept) : null;
}

// a type's record: its sounds in order, an id named twice keeping its first, and the paths the
// console builds none of it on, or null where it has no sound
function sanitizeType(t) {
  if (!record(t)) return null;
  const sounds = Array.isArray(t.sounds) ? t.sounds.map(sanitizeEntry).filter(Boolean) : [];
  const kept = sounds.filter((e, n) => sounds.findIndex((other) => other.id === e.id) === n);
  const unbuilt = sanitizeUnbuilt(t.unbuilt);
  return kept.length ? { sounds: kept, ...(unbuilt && { unbuilt }) } : null;
}

// by game and type, each type's record, so a missing or garbage file never breaks a card
export function sanitizeSoundCards(raw) {
  const out = {};
  if (!record(raw)) return out;
  for (const [game, types] of Object.entries(raw)) {
    if (!record(types)) continue;
    for (const [type, held] of Object.entries(types)) {
      const kept = sanitizeType(held);
      if (kept) (out[game] ??= {})[type] = kept;
    }
  }
  return out;
}

let cards = {};

export function setSoundCards(raw) {
  cards = sanitizeSoundCards(raw);
}

// a type's entries in a game, in the order its card lists them
export const cardsOf = (game, type) => cards[game]?.[type]?.sounds ?? [];
// the paths of a game the console builds none of a type on, by level
export const unbuiltOf = (game, type) => cards[game]?.[type]?.unbuilt ?? {};

const placeKey = (lvl, path) => (path.section ? `${lvl.short} ender` : lvl.short);

// where levels place a type the console builds: each level, or its ender's part where a path
// carries a section, in their order, with the bank it sounds through, its name and how many of the
// type stand there, a path the console builds none of it on standing for none
export function placesOf(levels, sounds, type, unbuilt = {}) {
  const out = new Map();
  for (const lvl of levels)
    for (const path of lvl.paths) {
      const count = path.tlvs.filter((t) => t.name === type).length;
      if (!count || unbuilt[lvl.short]?.includes(path.id)) continue;
      const key = placeKey(lvl, path);
      if (!out.has(key))
        out.set(key, {
          key,
          name: path.section || lvl.name,
          bank: bankOf(sounds, lvl, path),
          count: 0,
        });
      out.get(key).count += count;
    }
  return [...out.values()];
}

// whether a sound sounds in a bank: true where a call of it keys a tone there, false where every
// call keys none, and null where the sidecar carries none of the bank for a call, which says
// nothing of the game
function keys(entry, sounds, bank) {
  const tones = entry.calls.map((call) => sounds.effects[call.effect]?.tones[bank]);
  if (tones.some((held) => held?.length)) return true;
  return tones.includes(undefined) ? null : false;
}

// each of a type's sounds as its card offers it: voiced in the level in view where the type stands
// and its bank keys it, else in the level where most of the type stand among those whose bank does,
// which it names, with the level in view named where its bank keys none of it; none of a sound
// keyed nowhere its type stands
export function cardSounds(entries, sounds, levels, type, lvl, path, unbuilt = {}) {
  const places = placesOf(levels, sounds, type, unbuilt);
  const here = places.find((p) => p.key === placeKey(lvl, path)) ?? null;
  return entries.flatMap((entry) => {
    const heard = places.filter((p) => keys(entry, sounds, p.bank));
    if (!heard.length) return [];
    const at = heard.includes(here)
      ? here
      : heard.reduce((most, p) => (p.count > most.count ? p : most));
    const { id, label, group, map = false, calls } = entry;
    const silent = here && at !== here && keys(entry, sounds, here.bank) === false;
    return [
      {
        id,
        label,
        group,
        map,
        calls,
        bank: at.bank,
        as: at === here ? null : at.name,
        silent: silent ? here.name : null,
      },
    ];
  });
}

// why a card's list, or a press of it, plays nothing, in the list's words for each reason
export const UNPLAYED = {
  mute: "This browser plays no sound.",
  offline: "Sounds aren't kept for offline use yet.",
  unloaded: "This sound did not load. Press it again to try again.",
  unlisted: "These sounds did not load. Open the card again to try again.",
  released: "A card's sounds play on the release the map is built on.",
};

// a card's Sounds summary: how many sounds the type has in the game in hand, or none on a release
export const soundsSummary = (count, game, release = null) =>
  release ? `Sounds · none on ${release}` : `Sounds · ${count} in ${game}`;

const silentIn = (place) => `silent in ${place}, as in the game`;

// the game's word for each effect of a sound's calls, once: a main table's row by its word alone,
// none for a row the game leaves unnamed
const wordsOf = (calls) =>
  [
    ...new Set(
      calls
        .map(({ effect }) => soundId(effect))
        .filter((id) => id?.kind === "row" && id.word !== "Empty")
        .map((id) => id.word),
    ),
  ].join(", ");

// what a card lists of what it offers, group by group: each sound's button by its key, its label, the
// level it is voiced as in, the game's words for its effects and the notes beside it, and the request
// a press of it makes; a silence every sound of a group shares is said once, under its heading
export function cardList(game, type, offer) {
  const groups = new Map();
  for (const sound of offer) groups.set(sound.group, [...(groups.get(sound.group) ?? []), sound]);
  return [...groups].map(([name, sounds]) => {
    const shared = sounds.every((s) => s.silent && s.silent === sounds[0].silent);
    return {
      name,
      note: shared ? silentIn(sounds[0].silent) : null,
      sounds: sounds.map(({ id, label, as, silent, map, calls, bank }) => ({
        key: `${game} ${type} ${id} ${bank}`,
        label,
        as: as && `(as in ${as})`,
        title: wordsOf(calls),
        notes: [map && "heard on the map", !shared && silent && silentIn(silent)].filter(Boolean),
        request: { bank, calls },
      })),
    };
  });
}
