// What a type's card offers of its sounds, from the curated soundcards.json, the bank a path sounds
// through and why a page plays none of a dataset's sound. A leaf, importable in bare Node.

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
  if (![call, routine, effect].every(word) || !given(volume)) return null;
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

// a type's record: its sounds in order, an id named twice keeping its first, or null where none is
function sanitizeType(t) {
  if (!record(t)) return null;
  const sounds = Array.isArray(t.sounds) ? t.sounds.map(sanitizeEntry).filter(Boolean) : [];
  const kept = sounds.filter((e, n) => sounds.findIndex((other) => other.id === e.id) === n);
  return kept.length ? { sounds: kept } : null;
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
