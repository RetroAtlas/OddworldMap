import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { open, play, still, tick } from "../../public/js/engine/sequencer.js";
import { decode } from "../../public/js/engine/spu.js";
import { keyed, keyedLone, tones } from "../../public/js/engine/voice.js";
import {
  bankOf,
  cardList,
  cardSounds,
  effectsOf,
  placesOf,
} from "../../public/js/model/soundcards.js";
import { CARDS, CENSUS, FILES, INDEXES, PLACES, data, holds, place, told } from "./soundfiles.js";

const { AO: SOUNDS, AE: EXODDUS } = INDEXES;

// each level's bank as its record names it, and its ender's after it where the level has one
const BANKS = {
  AO: {
    R1: "RFSNDFX",
    E1: "E1SNDFX",
    L1: "MLSNDFX",
    F1: "F1SNDFX",
    F2: "F2SNDFX",
    F4: "F2ENDER",
    D1: "D1SNDFX",
    D2: "D2SNDFX",
    D7: "D2ENDER",
    E2: "E2SNDFX",
    R2: "RFSNDFX",
    R6: "RFENDER",
    C1: "OPTSNDFX",
    S1: "OPTSNDFX",
  },
  AE: {
    MI: "MINES",
    NE: "NECRUM",
    PV: "PARVAULT PVENDER",
    SV: "SCRVAULT SVENDER",
    FD: "FEECO FEENDER",
    BA: "BARRACKS BAENDER",
    BW: "BONEWERK BWENDER",
    BR: "BREWERY",
    BM: "BRENDER",
    CR: "OPTION",
    ST: "OPTION",
  },
};
// how many of a game's paths sound through each bank, each path through the one its level names
function banked(game, sounds) {
  const paths = {};
  for (const lvl of data[game].levels)
    for (const path of lvl.paths) {
      const bank = bankOf(sounds, lvl, path);
      const named = BANKS[game][lvl.short].split(" ")[path.section ? 1 : 0];
      assert.equal(bank, named, `${game} ${lvl.short} P${path.id}`);
      paths[bank] = (paths[bank] ?? 0) + 1;
    }
  return paths;
}

test("soundcards: every Oddysee path sounds through the bank its level's record names, or through none", () => {
  assert.deepEqual(banked("AO", SOUNDS), {
    RFSNDFX: 23,
    E1SNDFX: 5,
    MLSNDFX: 5,
    F1SNDFX: 7,
    F2SNDFX: 8,
    F2ENDER: 1,
    D1SNDFX: 8,
    D2SNDFX: 10,
    D2ENDER: 1,
    E2SNDFX: 3,
    RFENDER: 1,
    OPTSNDFX: 2,
  });
  assert.equal(bankOf(SOUNDS, { short: "ZZ" }, {}), null);
  assert.equal(bankOf({ ...SOUNDS, levels: { R1: null } }, { short: "R1" }, {}), null);
});

test("soundcards: every Exoddus path sounds through its level's bank, or its ender's where it carries a section, or through none where the level has no ender", () => {
  const through = (short, id) => bankOf(EXODDUS, ...Object.values(place("AE", short, id)));
  assert.deepEqual(
    [through("BA", 11), through("BA", 5), through("BW", 14), through("BW", 2), through("PV", 13)],
    ["BAENDER", "BARRACKS", "BWENDER", "BONEWERK", "PVENDER"],
  );
  const section = { section: "Barracks Ender" };
  assert.equal(bankOf(EXODDUS, { short: "BA" }, section), "BAENDER");
  assert.equal(bankOf(EXODDUS, { short: "BA" }, { section: "" }), "BARRACKS");
  for (const short of ["MI", "ZZ"]) assert.equal(bankOf(EXODDUS, { short }, section), null, short);
  const levels = { BA: { bank: "BARRACKS", ender: null }, BW: null };
  for (const short of ["BA", "BW"])
    assert.equal(bankOf({ ...EXODDUS, levels }, { short }, section), null, short);
  assert.deepEqual(banked("AE", EXODDUS), {
    MINES: 12,
    NECRUM: 7,
    PARVAULT: 14,
    PVENDER: 1,
    SCRVAULT: 10,
    SVENDER: 4,
    FEECO: 11,
    FEENDER: 3,
    BARRACKS: 11,
    BAENDER: 2,
    BONEWERK: 7,
    BWENDER: 3,
    BREWERY: 28,
    BRENDER: 1,
    OPTION: 3,
  });
});

test("soundcards: the indexes ask for every sound of the catalogue under each bank where its maker stands, a note under the bank its call names", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries, stands }] of Object.entries(types))
      for (const entry of entries)
        for (const { bank, key } of placesOf(data[game].levels, INDEXES[game], type, entry, stands))
          for (const effect of entry.calls.flatMap(effectsOf)) {
            const sound = INDEXES[game].sounds[effect];
            const asked = [...(sound?.in ?? []), ...(sound?.silent ?? [])];
            const under = sound?.bank ?? bank;
            assert.ok(asked.includes(under), `${game} ${type} ${key} ${effect} ${under}`);
          }
});

// whether an entry is made in a level or its ender's part, as the catalogue says it
const madeIn = (entry, key) =>
  (entry.levels ?? [key]).includes(key) && !(entry.except ?? []).includes(key);

test("soundcards: every entry is made where its maker stands, by a record the console builds where one stands for it, in a place it is made in", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries, stands }] of Object.entries(types))
      for (const entry of entries)
        assert.ok(
          placesOf(data[game].levels, INDEXES[game], type, entry, stands).length,
          `${game} ${type} "${entry.label}"`,
        );
});

test("soundcards: a maker that stands where no record of it is placed makes its sounds only on paths that load the code making them, a type the census tells nothing of built wherever placed", () => {
  const out = JSON.parse(
    readFileSync(new URL("../../tools/data/soundcards_out.json", import.meta.url), "utf8"),
  );
  for (const [game, types] of Object.entries(CARDS)) {
    const { paths, builds, calls } = CENSUS[game];
    const told = new Set(Object.values(builds).flat());
    // a call's code is its row's and that of each row standing out as the same call elsewhere
    const linked = new Map(calls.map((r) => [`${r.function}@${r.at}`, [...r.linked]]));
    for (const [row, twin] of Object.entries(out[game]))
      for (const one of row.includes(" ") ? [] : [twin].flat())
        if (linked.has(one)) linked.get(one).push(...linked.get(row));
    for (const [type, { sounds: entries, stands }] of Object.entries(types))
      for (const entry of stands ? entries : [])
        for (const lvl of data[game].levels)
          for (const path of lvl.paths) {
            const key = path.section ? `${lvl.short} ender` : lvl.short;
            const at = paths[lvl.short][path.id];
            const kinds = stands?.from ?? (stands?.paths ? [] : [type]);
            const made = stands?.except
              ? !stands.except.includes(key) && !entry.record
              : !!stands?.paths?.[lvl.short]?.includes(path.id) ||
                path.tlvs.some(
                  (t) =>
                    kinds.includes(t.name) &&
                    (builds[at.factories].includes(t.name) || !told.has(t.name)) &&
                    holds(entry, t),
                );
            if (path.tlvs.some((t) => t.name === "DemoSpawnPoint") || !madeIn(entry, key) || !made)
              continue;
            for (const { call } of entry.calls)
              assert.ok(
                ["EXE", at.classes].some((unit) => linked.get(call).includes(unit)),
                `${game} ${type} "${entry.label}" ${call} on ${lvl.short} P${path.id}`,
              );
          }
  }
});

test("soundcards: a type's entries of the same calls are made in places apart or by types apart, so no level offers one moment twice", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries, stands }] of Object.entries(types))
      entries.forEach((a, n) => {
        for (const b of entries.slice(n + 1)) {
          const apart = a.from && b.from && !a.from.some((one) => b.from.includes(one));
          if (!a.calls.length || !isDeepStrictEqual(a.calls, b.calls) || apart) continue;
          const keys = (entry) =>
            placesOf(data[game].levels, INDEXES[game], type, entry, stands).map((p) => p.key);
          const both = keys(a).filter((key) => keys(b).includes(key));
          assert.deepEqual(both, [], `${game} ${type} "${a.label}" and "${b.label}"`);
        }
      });
});

// what a type's card voices each sound as from a path, counted again from the census's built records
// meeting the sound's condition in the places it is made in, each level's bank as the table above
// names it, a note's the one its index record names, and the port's own law of what a bank keys, a
// maker's by where it stands
function recounted(game, type, lvl, path) {
  const noted = (entry) =>
    entry.calls
      .flatMap(effectsOf)
      .map((effect) => INDEXES[game].sounds[effect])
      .find((s) => s?.bank);
  const { paths, builds } = CENSUS[game];
  const told = new Set(Object.values(builds).flat());
  const { stands } = CARDS[game][type];
  const kinds = (entry) => entry.from ?? stands?.from ?? (stands?.paths ? [] : [type]);
  const placed = (entry) => {
    const places = new Map();
    for (const l of data[game].levels)
      for (const p of l.paths) {
        const made = builds[paths[l.short]?.[p.id]?.factories] ?? [];
        const key = p.section ? `${l.short} ender` : l.short;
        const demo = p.tlvs.some((t) => t.name === "DemoSpawnPoint");
        const records = p.tlvs.filter(
          (t) =>
            kinds(entry).includes(t.name) &&
            (made.includes(t.name) || !told.has(t.name)) &&
            holds(entry, t),
        );
        const given = Number(!!(entry.paths ?? stands?.paths)?.[l.short]?.includes(p.id));
        const n =
          !madeIn(entry, key) || demo
            ? 0
            : stands?.except
              ? Number(!stands.except.includes(key) && !entry.record && !places.has(key))
              : records.length + given;
        if (!n) continue;
        const bank = noted(entry)?.bank ?? BANKS[game][l.short].split(" ")[p.section ? 1 : 0];
        const was = places.get(key) ?? { key, name: p.section || l.name, bank, n: 0 };
        places.set(key, { ...was, n: was.n + n });
      }
    return places;
  };
  // whether one of a sound's calls keys a tone in a bank, a sequence where the index says it does
  const sounds = (entry, bank) =>
    entry.calls.flatMap(effectsOf).some((effect) => {
      const sound = INDEXES[game].sounds[effect];
      if (sound?.file !== undefined) return sound.in.includes(bank);
      if (sound?.bank !== undefined)
        return keyedLone(INDEXES[game], FILES[game][bank], sound, 0).length > 0;
      return keyed(INDEXES[game], effect, FILES[game][bank], 0).length > 0;
    });
  return CARDS[game][type].sounds.map((entry) => {
    const places = placed(entry);
    const here = places.get(path.section ? `${lvl.short} ender` : lvl.short) ?? null;
    const heard = [...places.values()].filter((p) => sounds(entry, p.bank));
    if (!heard.length) return [entry.id, null, null, null];
    const most = Math.max(...heard.map((p) => p.n));
    const at = heard.includes(here) ? here : heard.find((p) => p.n === most);
    const silent = here && at !== here && sounds(entry, here.bank) === false ? here.name : null;
    const rest = path.section && at.key === lvl.short;
    return [
      entry.id,
      at.bank,
      at === here ? null : rest ? `the rest of ${lvl.name}` : at.name,
      silent,
    ];
  });
}

test("soundcards: a card offers from a path what it offers from the first path of its place, a level's own or its ender's part, from every path of both games", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries, stands }] of Object.entries(types)) {
      const offered = new Map(
        PLACES[game].map(([lvl, path]) => [
          path,
          cardSounds(entries, INDEXES[game], data[game].levels, type, lvl, path, stands),
        ]),
      );
      for (const lvl of data[game].levels)
        for (const path of lvl.paths.filter((p) => !offered.has(p))) {
          const first = lvl.paths.find((p) => Boolean(p.section) === Boolean(path.section));
          assert.deepEqual(
            cardSounds(entries, INDEXES[game], data[game].levels, type, lvl, path, stands),
            offered.get(first),
            `${game} ${type} ${lvl.short} P${path.id}`,
          );
        }
    }
});

test("soundcards: from every place of both games a card voices each sound as a count of the census's built records and the port's law of the voice have it", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries, stands }] of Object.entries(types))
      for (const [lvl, path] of PLACES[game]) {
        const sounds = INDEXES[game];
        const offer = cardSounds(entries, sounds, data[game].levels, type, lvl, path, stands);
        const where = `${game} ${type} ${lvl.short} P${path.id}`;
        assert.deepEqual(told(offer), recounted(game, type, lvl, path), where);
      }
});

test("soundcards: from every place of both games a card lists a row for each of its type's sounds, so that its summary counts the rows it shows", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries, stands }] of Object.entries(types))
      for (const [lvl, path] of PLACES[game]) {
        const sounds = INDEXES[game];
        const offer = cardSounds(entries, sounds, data[game].levels, type, lvl, path, stands);
        const rows = cardList(game, type, offer).flatMap((group) => group.sounds);
        assert.equal(rows.length, entries.length, `${game} ${type} ${lvl.short} P${path.id}`);
      }
});

test("soundcards: a sound voiced alone is voiced as its card voices it among the rest, from no level and from each level's first path of both games", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds: entries, stands }] of Object.entries(types))
      for (const [lvl, path] of [[null, null], ...data[game].levels.map((l) => [l, l.paths[0]])]) {
        const voiced = (some) =>
          cardSounds(some, INDEXES[game], data[game].levels, type, lvl, path, stands);
        const whole = voiced(entries);
        entries.forEach((entry, n) =>
          assert.deepEqual(
            voiced([entry]),
            [whole[n]],
            `${game} ${type} ${entry.id} ${lvl?.short}`,
          ),
        );
      }
});

// a body's decoded samples, and the most two runs correlate, one shifted against the other by up to
// so many samples, over what they share where that is half the shorter: the emit's verdict on two
// bodies reached another way than its sums
const samples = (file) =>
  decode(new Uint8Array(readFileSync(new URL(`../../public/${file}`, import.meta.url)))).samples;
function alike(a, b, lag = 300) {
  let best = -1;
  for (let shift = -lag; shift <= lag; shift++) {
    const low = Math.max(0, -shift);
    const high = Math.min(a.length, b.length - shift);
    if (2 * (high - low) < Math.min(a.length, b.length)) continue;
    let ab = 0,
      aa = 0,
      bb = 0;
    for (let i = low; i < high; i++) {
      ab += a[i] * b[i + shift];
      aa += a[i] * a[i];
      bb += b[i + shift] * b[i + shift];
    }
    if (aa && bb) best = Math.max(best, ab / Math.sqrt(aa * bb));
  }
  return best;
}
const ONE = 0.85; // the least two bodies' samples correlate at to be one recording

// the notes a sequence keys over its first two laps, by its program and note, in the order it first
// keys each
const notedOnce = new Map();
function notesOf(game, file) {
  if (!notedOnce.has(file)) {
    const seq = open(
      new Uint8Array(readFileSync(new URL(`../../public/${file}`, import.meta.url))),
      game,
    );
    play(seq, 2);
    const keys = new Map();
    while (!still(seq))
      for (const [call, program, note] of tick(seq))
        if (call === "key_on") keys.set(`${program}/${note}`, { program, note });
    notedOnce.set(file, [...keys.values()]);
  }
  return notedOnce.get(file);
}

test("soundcards: a sound's recordings are the banks that key it, each with the first before it whose tones it keys at the same pitch with bodies the same or whose decoded samples correlate, a sequence's note by note", () => {
  for (const [game, index] of Object.entries(INDEXES))
    for (const [id, sound] of Object.entries(index.sounds)) {
      const groups = [];
      for (const bank of sound.in) {
        const held =
          sound.file === undefined
            ? tones(sound, FILES[game][bank])
            : notesOf(game, sound.file).flatMap((n) => [...tones(n, FILES[game][bank]), null]);
        const one = (t, n) =>
          t === null || held[n] === null
            ? t === held[n]
            : t.centre === held[n].centre &&
              t.shift === held[n].shift &&
              (t.file === held[n].file || alike(samples(t.file), samples(held[n].file)) >= ONE);
        const group = groups.find(([, first]) => first.length === held.length && first.every(one));
        if (group) group[0].push(bank);
        else groups.push([[bank], held]);
      }
      assert.deepEqual(
        sound.recordings,
        groups.map(([banks]) => banks),
        `${game} ${id}`,
      );
    }
  const [hum, trimmed, tick, bell, later] = [
    "sounds/ao/e65f2a6fe42f.vb",
    "sounds/ao/70dce2fd71b6.vb",
    "sounds/ao/c26623e8284f.vb",
    "sounds/ao/a2b60f993065.vb",
    "sounds/ao/c9055511fc5f.vb",
  ].map(samples);
  assert.ok(
    alike(hum, trimmed) >= ONE,
    "the hint fly's hum trimmed and encoded again is one recording",
  );
  assert.ok(alike(hum, tick) < ONE, "a hum and a tick are two recordings");
  assert.ok(
    alike(bell, later) >= ONE,
    "the bell hammer's two takes, one a lag after the other that is no multiple of four, are one recording",
  );
  assert.deepEqual(SOUNDS.sounds.RingBellHammer.recordings, [["D1SNDFX", "F1SNDFX"]]);
});
