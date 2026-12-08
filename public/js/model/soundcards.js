// What a type's card offers of its sounds, from the curated soundcards.json, the bank a path sounds
// through and why a page plays none of a dataset's sound. Importable in bare Node.

import { CATS, LOGIC_FPS, catOf } from "../config.js";
import { isDemoPath } from "./demo.js";
import { sanitizeSoundCards } from "./soundcatalogue.js";
import { soundId } from "./soundid.js";

// the bank a path sounds through, its level's ender's where it carries a section and else its
// level's own, or null where an index names none for it
export const bankOf = (sounds, lvl, path) => {
  const level = sounds.levels[lvl.short];
  return (path.section ? level?.ender : level)?.bank ?? null;
};

// why a page asks for none of a dataset's sound, in the words of the setting's row, or null
export function soundless(page) {
  if (page.embedded) return "Not played in an embedded map.";
  if (page.release) return "Only the release the map is built on plays sound.";
  if (page.unheard) return UNPLAYED.mute;
  return null;
}

// the effects a call may key, none for a call that waits or that names them in no form it knows
export const effectsOf = ({ effect }) => {
  if (typeof effect === "string") return [effect];
  const ids = effect?.roll ?? effect?.of;
  return Array.isArray(ids) ? ids : [];
};

let cards = null;

export function setSoundCards(raw) {
  cards = sanitizeSoundCards(raw);
}

// whether the catalogue is in
export const soundCardsIn = () => cards !== null;

// a type's entries in a game, in the order its card lists them
export const cardsOf = (game, type) => cards?.[game]?.[type]?.sounds ?? [];

// where a type's maker stands where no record of it is placed, or null where its records say it
export const standsOf = (game, type) => cards?.[game]?.[type]?.stands ?? null;

// the name a type's maker goes by, its type's own where the catalogue gives it none
export const nameOf = (game, type) => cards?.[game]?.[type]?.name ?? type;

// the makers whose sounds a type's card lists: its own, then each that stands where its records do,
// in the catalogue's order
export const makersOf = (game, type) => [
  type,
  ...Object.entries(cards?.[game] ?? {})
    .filter(([, held]) => held.stands?.from?.includes(type))
    .map(([maker]) => maker),
];

// the type Abe's sounds stand under, which a game's library lists first
export const ABE = "AbeStart";

// the heading a library lists the makers no record places under
export const UNPLACED = "Not placed on the map";

// a maker's name as a library orders it, its article aside
const ordered = (name) => name.replace(/^The /, "");

// a game's library: Abe, then the types the map places under the sidebar's categories, each by name,
// a maker that stands by the records of one type with no card of its own under that type's, then the
// makers no record places, each maker with its name and how many of its sounds are listed and on
// their way
export function libraryOf(game) {
  const types = Object.entries(cards?.[game] ?? {});
  const by = ([type, held]) => {
    const from = held.stands?.from;
    if (!held.stands) return type;
    return from?.length === 1 && !held.stands.paths && !cards[game][from[0]] ? from[0] : null;
  };
  const maker = ([type, held]) => ({
    maker: type,
    name: held.name ?? type,
    count: held.sounds.length,
    later: held.sounds.filter((entry) => entry.pending).length,
  });
  const sorted = (picked) =>
    picked.map(maker).sort((a, b) => ordered(a.name).localeCompare(ordered(b.name)));
  const placed = types.filter((one) => one[0] !== ABE && by(one));
  return [
    { heading: null, makers: types.filter(([type]) => type === ABE).map(maker) },
    ...CATS.map((cat) => ({
      heading: cat.label,
      makers: sorted(placed.filter((one) => catOf({ name: by(one) }) === cat)),
    })),
    {
      heading: UNPLACED,
      makers: sorted(types.filter((one) => one[0] !== ABE && !by(one))),
    },
  ].filter((group) => group.makers.length);
}

// the entries of a maker a type's card lists: all of its own, and of a maker standing where its
// records do those made by its type or by every type the maker stands by
export const entriesFor = (game, maker, type) =>
  cardsOf(game, maker).filter(
    (entry) => maker === type || !entry.from || entry.from.includes(type),
  );

// the fold a card's link opens a library at: its type's own, or the first maker standing where its
// records do with a sound on its card
export const libraryAt = (game, type) =>
  makersOf(game, type).find((maker) => entriesFor(game, maker, type).length) ?? null;

// a maker's fold in a library: its name and how many sounds it lists, and how many are on their way,
// or how many of them a filter keeps
export const makerSummary = ({ name, count, later }, kept = null) =>
  kept === null
    ? `${name} · ${count}${later ? `, ${later} on the way` : ""}`
    : `${name} · ${kept} of ${count}`;

const placeKey = (lvl, path) => (path.section ? `${lvl.short} ender` : lvl.short);

// whether a record meets an entry's condition, where it has one
const meets = (condition, tlv) =>
  [condition ?? {}]
    .flat()
    .some((set) =>
      Object.entries(set).every(([field, v]) => [v].flat().includes(tlv.fields?.[field])),
    );

// whether an entry is made in a place, by its levels or the ones it is not made in
const within = (entry, key) =>
  !entry || ((entry.levels?.includes(key) ?? true) && !entry.except?.includes(key));

// where levels place a type the console builds, or for an entry the records of it meeting its
// condition in the places it is made in: each level, or its ender's part where a path carries a
// section, in their order, with the bank it sounds through, its name and how many of the type stand
// there, a path the index says the console builds none of it on and a demo's copy standing for none;
// a maker that stands where other types' records do counts theirs, one a level's own code makes on
// some of its paths one on each of those whatever an entry's condition holds, and one that stands in
// every place but some stands once in each
export function placesOf(levels, sounds, type, entry = null, stand = null) {
  const out = new Map();
  for (const { key, lvl, path, records } of standing(levels, sounds, type, entry, stand)) {
    if (!out.has(key))
      out.set(key, {
        key,
        name: path.section || lvl.name,
        bank: bankOf(sounds, lvl, path),
        count: 0,
      });
    out.get(key).count += records.length;
  }
  return [...out.values()];
}

function* standing(levels, sounds, type, entry, stand) {
  const kinds = entry?.from ?? stand?.from ?? (stand?.paths ? [] : [type]);
  const built = (t, lvl, path) => !sounds.unbuilt[t.name]?.[lvl.short]?.includes(path.id);
  const once = new Set();
  for (const lvl of levels)
    for (const path of lvl.paths) {
      const key = placeKey(lvl, path);
      if (isDemoPath(path) || !within(entry, key)) continue;
      if (stand?.except) {
        // no record stands for such a maker, so no record's field can be held to a condition
        if (stand.except.includes(key) || entry?.record || once.has(key)) continue;
        once.add(key);
        yield { key, lvl, path, records: [null] };
        continue;
      }
      const records = path.tlvs.filter(
        (t) => kinds.includes(t.name) && built(t, lvl, path) && meets(entry?.record, t),
      );
      if ((entry?.paths ?? stand?.paths)?.[lvl.short]?.includes(path.id)) records.push(null);
      if (records.length) yield { key, lvl, path, records };
    }
}

// the record's field a call's pitch takes: the one it is, or the one it is less
const fieldOf = (pitch) => pitch?.field ?? pitch?.less;

// the pitch a sound's calls take of a record's field: the opener's record's, else their default
const voicing = (calls, record) => {
  const taken = calls.find((call) => fieldOf(call.pitch))?.pitch;
  if (!taken) return null;
  const own = record?.fields?.[fieldOf(taken)];
  return Number.isInteger(own)
    ? { by: "record", pitch: own }
    : { by: "default", pitch: taken.else };
};

const voiced = (calls, voice) =>
  calls.map((call) => {
    if (call.pitch?.field) return { ...call, pitch: voice.pitch };
    if (!call.pitch?.less) return call;
    const { roll, times } = call.pitch;
    return { ...call, pitch: { ...(roll && { roll, times }), less: voice.pitch } };
  });

// an entry's calls as a place holds them: a hold of each place its number there, none where it
// names no number for the place, and a median stroke its number, each saying what it is of
export const heldIn = (entry, key) =>
  entry.calls.map(({ hold, ...call }) =>
    hold === undefined || Number.isInteger(hold)
      ? { ...call, ...(hold !== undefined && { hold }) }
      : Object.hasOwn(hold, "stroke")
        ? { ...call, hold: hold.stroke, of: "stroke" }
        : { ...call, hold: hold[key] ?? null, of: "place" },
  );

// whether a sound sounds in a bank: null where the index says neither of the bank for a call, which
// says nothing of the game, and else true where a call of it keys a tone there and false where every
// call keys none
function keys(entry, sounds, bank) {
  const held = entry.calls.flatMap(effectsOf).map((effect) => {
    const one = sounds.sounds[effect];
    return one?.in.includes(bank) ? true : one?.silent.includes(bank) ? false : null;
  });
  return held.includes(null) ? null : held.includes(true);
}

// a place as an entry keys its sound there: a note in the bank its call names, heard through the
// place's, and else in the place's
function keyedIn(entry, sounds) {
  const [own] = entry.calls
    .flatMap(effectsOf)
    .flatMap((effect) => sounds.sounds[effect]?.bank ?? []);
  return own ? (p) => ({ ...p, bank: own, through: p.bank }) : (p) => p;
}

const BYTES = Array.from({ length: 256 }, (_, b) => b);

// the dice's bytes landing a call's pick on an effect given, null for a wide roll
function landing(call, on) {
  const { effect } = call;
  const ids = effect.roll ?? effect.of;
  if (effect.parted === undefined) return BYTES.filter((b) => on(ids[b % ids.length])).length;
  const [low, high] = call.before.at(-1);
  const span = Math.abs(high - low);
  if (span >= 256) return null;
  const rolled = (b) => Math.min(low, high) + (b % (span + 1));
  return BYTES.filter((b) => on(ids[rolled(b) < effect.parted ? 0 : 1])).length;
}

// where every call of a sound can land on an effect a bank keys nothing of, the bytes that do for one
function hush(entry, sounds, bank) {
  const silent = (effect) => !!sounds.sounds[effect]?.silent.includes(bank);
  if (!entry.calls.every((call) => effectsOf(call).some(silent))) return null;
  const [one, ...rest] = entry.calls;
  const bytes = rest.length ? null : landing(one, silent);
  return bytes === 0 ? null : { bytes };
}

// the place where most of a sound's records stand among some, the first of those as many
const most = (places) => places.reduce((best, p) => (p.count > best.count ? p : best));

// the recording a sound is keyed as in a bank: each of its calls' among the index's recordings
const recording = (entry, sounds, bank) =>
  entry.calls
    .flatMap(effectsOf)
    .map((effect) => sounds.sounds[effect]?.recordings.findIndex((g) => g.includes(bank)))
    .join(" ");

// each of a type's sounds as its card offers it, where the records it is made by stand: voiced in
// the level in view where they stand and its bank keys it, else in the level where most of them
// stand among those whose bank does, which it names, with the level in view named where its bank
// keys none of it, and each other recording its places' banks hold as where most of those stand;
// never in a bank the index says nothing of for one of its calls, so that a sound no bank they stand
// under keys is unplayed: on no level's sounds where every one is silent in it, and else on its way,
// as one a milestone is to bring is; with no level of its game in view, where most of them stand; a
// pitch a record's field holds the record's it is opened from, else the default its calls state
export function cardSounds(entries, sounds, levels, type, lvl, path, stand = null, record = null) {
  const key = lvl ? placeKey(lvl, path) : null;
  return entries.map((entry) => {
    const { id, label, group, map = false, alike = null, calls } = entry;
    const none = {
      id,
      label,
      group,
      map,
      alike,
      calls,
      bank: null,
      as: null,
      silent: null,
      hushed: null,
      voice: null,
      also: [],
    };
    if (entry.pending) return { ...none, unplayed: "later" };
    if (entry.calls.flatMap(effectsOf).some((effect) => !sounds.sounds[effect]))
      return { ...none, unplayed: "updated" };
    const places = placesOf(levels, sounds, type, entry, stand).map(keyedIn(entry, sounds));
    const here = places.find((p) => p.key === key) ?? null;
    const voice = voicing(entry.calls, record);
    const held = (p) => (voice ? voiced(heldIn(entry, p.key), voice) : heldIn(entry, p.key));
    const heard = places.filter(
      (p) => keys(entry, sounds, p.bank) && held(p).every((call) => call.hold !== null),
    );
    if (!heard.length) {
      const nowhere = places.every((p) => keys(entry, sounds, p.bank) === false);
      return { ...none, unplayed: nowhere ? "nowhere" : "later" };
    }
    const at = heard.includes(here) ? here : most(heard);
    const recorded = new Map();
    for (const p of heard) {
      const as = recording(entry, sounds, p.bank);
      recorded.set(as, [...(recorded.get(as) ?? []), p]);
    }
    recorded.delete(recording(entry, sounds, at.bank));
    // a place other than the one in view is the visitor's own level only from its ender's part
    const named = (p) => (p.key === lvl?.short ? `the rest of ${lvl.name}` : p.name);
    const silent = here && at !== here && keys(entry, sounds, here.bank) === false;
    const hushed = hush(entry, sounds, at.bank);
    return {
      id,
      label,
      group,
      map,
      alike,
      calls: held(at),
      bank: at.bank,
      ...("through" in at && { through: at.through }),
      as: at === here ? null : named(at),
      silent: silent ? here.name : null,
      hushed: hushed && { ...hushed, in: at === here ? here.name : named(at) },
      voice,
      also: [...recorded.values()]
        .map(most)
        .map((p) => ({ bank: p.bank, name: named(p), calls: held(p) })),
      unplayed: null,
      ...(entry.quiet && { quiet: true }),
    };
  });
}

// what a record holds of each field the makers' sounds take a pitch from, which voices their list
export const voiceOf = (game, makers, record) =>
  [
    ...new Set(
      makers.flatMap((maker) =>
        cardsOf(game, maker).flatMap((entry) =>
          entry.calls.flatMap((call) => (fieldOf(call.pitch) ? [fieldOf(call.pitch)] : [])),
        ),
      ),
    ),
  ]
    .map((field) => record?.fields?.[field] ?? "")
    .join(",");

// the banks whose files an offer's buttons play from, its sounds' and each other recording's, once,
// and none of a sound it has no button for
export const offerBanks = (offer) => [
  ...new Set(offer.flatMap(({ bank, also }) => [bank, ...also.map((o) => o.bank)]).filter(Boolean)),
];

// the group a card lists its sounds on their way under, after the rest
export const ON_THE_WAY = "On the way";

const seconds = (frames) => {
  const s = +(frames / LOGIC_FPS).toFixed(1);
  return `${s} ${s === 1 ? "second" : "seconds"}`;
};

// what a card says of how long the game holds a sound and how long a press does, and of one the
// game keys again how often it does and what a press plays of it, by the longest of its calls'
function holdsOf(calls) {
  const longest = (of) =>
    calls.filter((call) => Number.isInteger(call[of])).sort((a, b) => b[of] - a[of])[0];
  const held = longest("hold");
  const keyed = longest("rekey");
  const said = {
    place: (s) => `the game holds it ${s}`,
    stroke: (s) => `the game holds it for its stroke; the card holds the median stroke, ${s}`,
  };
  return [
    held &&
      (said[held.of] ?? ((s) => `the game holds it until it stops; the card holds it ${s}`))(
        seconds(held.hold),
      ),
    keyed &&
      `the game starts it again every ${seconds(keyed.every ?? keyed.rekey)}; the card plays one start, as the game ends it`,
  ];
}
// the note of a sound on no level's sounds
const NOWHERE = "Called for, but no level's sounds hold it";
// the note of a sound too quiet at the game's own level to tell from a press that plays nothing
const VERY_QUIET = "very quiet, as in the game";

// why a card's list, or a press of it, plays nothing, in the list's words for each reason
export const UNPLAYED = {
  mute: "This browser plays no sound.",
  offline: "This sound isn't on this device yet. It plays once you're back online.",
  away: "These sounds aren't on this device yet. They list once you're back online.",
  unheld: "These sounds aren't on this device yet. They play once you're back online.",
  unloaded: "This sound did not load. Press it again to try again.",
  unfiled: "This sound did not load. Press it to try again.",
  undrawable: "This sound cannot be played.",
  updated: "The map has been updated. Reload the page to hear its sounds.",
  released: "Sounds play on the release the map is built on.",
};

// what a list says where its game's index did not load, by what holds it: a card, the list or search
export const unlisted = (host) =>
  `These sounds did not load. ${host === "search" ? "Search" : `Open the ${host}`} again to try again.`;

// what a library says where its filter keeps no sound
export const UNMATCHED = "No sound by that name.";

// what an offline line adds where the device keeps no sound
export const KEEP = "“Keep the map on this device” in Settings keeps the sounds you play.";

// what an offline line adds where the device keeps sounds
export const STORE = "Downloading the game in Settings keeps all its sounds.";

// what a list says while its files are coming
export const LOADING = "Loading sounds…";

// a card's Sounds summary: how many sounds the type has in the game in hand, or none on a release
export const soundsSummary = (count, game, release = null) =>
  release ? `Sounds · none on ${release}` : `Sounds · ${count} in ${game}`;

const silentIn = (place) => `silent in ${place}, as in the game`;

// whose voice a sound takes a record's field in, the record's named for the list that shows it
const voicedIn = ({ by }, name, host) =>
  by !== "record"
    ? `in the commonest ${name} voice`
    : host === "list"
      ? `in the voice of the ${name} the card was opened from`
      : `in this ${name}'s voice`;

// a label quoted in a note, its own quotes turned single where it quotes speech
const quoted = (label) => (label.includes("“") ? `‘${label}’` : `“${label}”`);

const COUNTED = ["", "one", "two", "three", "four", "five", "six", "seven", "eight"];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

// how often the dice leave a sound silent where it is voiced, a share of their bytes said where small
function hushedIn({ in: place, bytes }) {
  const of = bytes === null ? 0 : 256 / gcd(bytes, 256);
  if (!COUNTED[of]) return `now and then silent in ${place}, as in the game`;
  const n = (bytes * of) / 256;
  return `silent in ${place} ${COUNTED[n]} ${n === 1 ? "time" : "times"} in ${COUNTED[of]}, as in the game`;
}

// the game's word for each effect of a sound's calls, once: a main table's row by its word alone,
// none for a row the game leaves unnamed, and a sequence by its name
export const wordsOf = (calls) =>
  [
    ...new Set(
      calls
        .flatMap(effectsOf)
        .map((effect) => soundId(effect))
        .filter((id) => (id?.kind === "row" && id.word !== "Empty") || id?.kind === "seq")
        .map((id) => id.word ?? id.name),
    ),
  ].join(", ");

// what a card or the list `host` names lists of what it offers, group by group and the sounds on
// their way last: each sound's button by its key, its label, the level it is voiced as in, the game's
// words for its effects, whose voice it takes and the notes beside it, the request a press of it
// makes, none for a sound unplayed, and a button for each other recording; a silence or a voice every
// sound of a group shares is said once, under its heading
export function cardList(game, type, offer, host = "card") {
  const groups = new Map();
  const later = offer.filter((sound) => sound.unplayed === "later");
  for (const sound of offer.filter((s) => s.unplayed !== "later"))
    groups.set(sound.group, [...(groups.get(sound.group) ?? []), sound]);
  if (later.length) groups.set(ON_THE_WAY, later);
  return [...groups].map(([name, sounds]) => {
    const shared = sounds.every((s) => s.silent && s.silent === sounds[0].silent);
    const voiceOf = (sound) => sound.voice && voicedIn(sound.voice, nameOf(game, type), host);
    const voiced = sounds.every((s) => s.voice && voiceOf(s) === voiceOf(sounds[0]));
    const said = [shared && silentIn(sounds[0].silent), voiced && voiceOf(sounds[0])];
    return {
      name,
      note: said.filter(Boolean).join(" · ") || null,
      sounds: sounds.map((sound) => {
        const { id, label, as, silent, hushed, map, alike, quiet, calls, bank, also, unplayed } =
          sound;
        const { voice, through } = sound;
        const title = wordsOf(calls);
        const like = alike && offer.find((other) => other.id === alike)?.label;
        const heard = [
          map && "heard on the map",
          quiet && VERY_QUIET,
          !shared && silent && silentIn(silent),
          hushed && hushedIn(hushed),
          !voiced && voiceOf(sound),
          ...holdsOf(calls),
          like && `sounds as ${quoted(like)} does`,
        ];
        const at = (held) => `${game} ${type} ${id} ${held}${voice ? ` ${voice.pitch}` : ""}`;
        return {
          key: unplayed ? `${game} ${type} ${id}` : at(bank),
          entry: `${type} ${id}`,
          label,
          as: as && `(as in ${as})`,
          title,
          voiced: (!unplayed && voiceOf(sound)) || null,
          notes: (unplayed === "nowhere"
            ? [NOWHERE]
            : unplayed === "updated"
              ? [UNPLAYED.updated]
              : unplayed
                ? []
                : heard
          ).filter(Boolean),
          request: unplayed ? null : { bank, calls, ...(through !== undefined && { through }) },
          also: also.map((other) => ({
            key: at(other.bank),
            label: `Also as in ${other.name}`,
            named: `${label}, also as in ${other.name}`,
            title,
            request: { bank: other.bank, calls: other.calls },
          })),
        };
      }),
    };
  });
}

// what a card lists of several makers' lists: each one's groups in turn, and all their sounds on
// their way after the rest
export function cardLists(lists) {
  const later = lists.flat().filter((group) => group.name === ON_THE_WAY);
  return [
    ...lists.flat().filter((group) => group.name !== ON_THE_WAY),
    ...(later.length
      ? [{ name: ON_THE_WAY, note: null, sounds: later.flatMap((group) => group.sounds) }]
      : []),
  ];
}
