import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { soundId } from "../../public/js/model/soundid.js";

const site = new URL("../../public/", import.meta.url);
const read = (name) => readFileSync(new URL(name, site));
const load = (name) => JSON.parse(read(name).toString("utf8"));

const top = readdirSync(site);
// each game's index of its sound, by the game's two letters
const INDEXES = Object.fromEntries(
  top.flatMap((f) => {
    const [, game] = /^sounds_([a-z]{2})\.json$/.exec(f) ?? [];
    return game ? [[game, load(f)]] : [];
  }),
);
// each game's banks' files, by the bank
const BANKS = Object.fromEntries(
  Object.entries(INDEXES).map(([game, index]) => [
    game,
    Object.fromEntries(Object.entries(index.banks).map(([bank, file]) => [bank, load(file)])),
  ]),
);
// every document that may name a file of the sounds, with the game whose folder it names them in
const DOCUMENTS = [
  ...top.flatMap((f) => {
    const [, game] = /^(?:sounds|release)_([a-z]{2})(?:_.+)?\.json$/.exec(f) ?? [];
    return game ? [[f, game, load(f)]] : [];
  }),
  ...Object.entries(INDEXES).flatMap(([game, index]) =>
    Object.values(index.banks).map((file) => [file, game, load(file)]),
  ),
];

const TONE = [
  "priority",
  "mode",
  "volume",
  "pan",
  "centre",
  "shift",
  "key_min",
  "key_max",
  "vibrato_width",
  "vibrato_time",
  "portamento_width",
  "portamento_time",
  "bend_min",
  "bend_max",
  "reserved1",
  "reserved2",
  "adsr1",
  "adsr2",
  "program",
  "body",
  "reserved3",
  "reserved4",
  "reserved5",
  "reserved6",
];
const ROW = ["block", "program", "note", "volume", "pitch_min", "pitch_max"];

// the strings of a document that are paths under the site's sounds
const named = (held) =>
  typeof held === "string"
    ? held.startsWith("sounds/")
      ? [held]
      : []
    : held && typeof held === "object"
      ? Object.values(held).flatMap(named)
      : [];
const BODY = (game) => new RegExp(`^sounds/${game}/[0-9a-f]{12}\\.vb$`);
const BANK = (game) => new RegExp(`^sounds/${game}/banks/[A-Z0-9]+\\.[0-9a-f]{12}\\.json$`);

test("sounds: an index names a bank's file and a bank's file or an overlay a body, each in its own game's folder, by twelve hexadecimal characters", () => {
  assert.ok(Object.keys(INDEXES).length, "a game has an index of its sound");
  for (const [file, game, doc] of DOCUMENTS)
    for (const name of named(doc))
      assert.match(
        name,
        file.startsWith("sounds_") ? BANK(game) : BODY(game),
        `${file} names ${name}`,
      );
});

// every file and folder under a folder of the site, each with whether it is a folder
const under = (dir) =>
  readdirSync(new URL(`${dir}/`, site), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? [[`${dir}/${e.name}`, true], ...under(`${dir}/${e.name}`)]
      : [[`${dir}/${e.name}`, false]],
  );

test("sounds: the folder holds exactly the files the indexes, their banks' files and the overlays name, each named for its bytes and a bank's file for its bank", () => {
  const wanted = [...new Set(DOCUMENTS.flatMap(([, , doc]) => named(doc)))].sort();
  const folder = (name) => name.slice(0, name.lastIndexOf("/"));
  const held = under("sounds");
  const paths = (folders) =>
    held
      .filter(([, is]) => is === folders)
      .map(([path]) => path)
      .sort();
  assert.deepEqual(paths(false), wanted);
  assert.deepEqual(paths(true), [...new Set(wanted.map(folder))].sort());
  for (const name of wanted) {
    const sha1 = createHash("sha1").update(read(name)).digest("hex").slice(0, 12);
    const bank = name.endsWith(".json") && load(name).bank;
    assert.equal(name, `${folder(name)}/${bank ? `${bank}.${sha1}.json` : `${sha1}.vb`}`);
  }
});

const whole = (n, most) => Number.isInteger(n) && n >= 0 && n <= most;
// the record of each level's bank, and its ender's beside it where it has one
const records = (index) =>
  Object.values(index.levels).flatMap((own) => {
    if (own === null) return [];
    const { ender, ...record } = own;
    return ender ? [record, ender] : [record];
  });

test("sounds: an index is its format, its game, the game's main volume, each level's bank, each bank's file, each sound's row and banks with why it is refused in any and the recordings it is keyed as, and the paths the console builds none of a type on", () => {
  for (const [game, index] of Object.entries(INDEXES)) {
    assert.deepEqual(
      Object.keys(index),
      ["format", "game", "volume", "levels", "banks", "sounds", "unbuilt"],
      game,
    );
    assert.equal(index.format, 3);
    assert.equal(index.game, game.toUpperCase());
    assert.ok(whole(index.volume, 127), `${game} volume`);
    for (const own of Object.values(index.levels))
      if (own !== null)
        assert.deepEqual(
          Object.keys(own),
          ["bank", "reverb", ...("ender" in own ? ["ender"] : [])],
          game,
        );
    for (const record of records(index)) {
      assert.deepEqual(Object.keys(record), ["bank", "reverb"], game);
      assert.match(record.bank, /^[A-Z0-9]+$/);
      assert.ok(whole(record.reverb, 127), `${game} ${record.bank} reverb`);
    }
    const banks = new Set(records(index).map((record) => record.bank));
    assert.deepEqual(Object.keys(index.banks), Object.keys(index.banks).sort(), game);
    for (const bank of Object.keys(index.banks)) assert.ok(banks.has(bank), `${game} ${bank}`);
    assert.ok(Object.keys(index.sounds).length, `${game} sounds`);
    assert.deepEqual(Object.keys(index.sounds), Object.keys(index.sounds).sort(), game);
    for (const [id, sound] of Object.entries(index.sounds)) {
      assert.equal(soundId(id)?.kind, "row", `${game} ${id}`);
      assert.deepEqual(Object.keys(sound), [...ROW, "in", "silent", "refused", "recordings"], id);
      assert.deepEqual(
        sound.recordings.flat().sort(),
        sound.in,
        `${id}: each bank it keys in one recording`,
      );
      for (const group of sound.recordings)
        assert.ok(
          group.length && group.every((bank, n) => !n || group[n - 1] < bank),
          `${id} ${group}`,
        );
      for (const field of ROW) assert.ok(Number.isInteger(sound[field]), `${id} ${field}`);
      const refused = Object.keys(sound.refused);
      assert.ok(
        sound.in.length + sound.silent.length + refused.length,
        `${id} is asked for under a bank`,
      );
      for (const list of [sound.in, sound.silent, refused])
        assert.deepEqual(list, [...list].sort(), id);
      const asked = [...sound.in, ...sound.silent, ...refused];
      for (const bank of asked) assert.ok(banks.has(bank), `${id} ${bank}`);
      assert.equal(new Set(asked).size, asked.length, `${id} in a bank twice`);
      for (const why of Object.values(sound.refused)) assert.match(why, /^[a-z].*[a-z]$/, id);
      const key = `${sound.program}/${sound.note}`;
      for (const bank of sound.in) assert.ok(BANKS[game][bank].keys[key]?.length, `${id} ${bank}`);
      for (const bank of sound.silent)
        assert.ok(!BANKS[game][bank]?.keys[key], `${id} is silent in ${bank}`);
    }
    for (const [type, levels] of Object.entries(index.unbuilt)) {
      assert.match(type, /^[A-Z][A-Za-z0-9]*$/);
      for (const [short, ids] of Object.entries(levels)) {
        assert.ok(short in index.levels, `${game} ${type} ${short}`);
        assert.ok(ids.length && ids.every(Number.isInteger), `${game} ${type} ${short}`);
      }
    }
  }
});

test("sounds: a bank's file is its format, its game and bank, each tone a carried row keys there once as its bank's whole record with its body, and by each row's program and note the tones it keys", () => {
  for (const [game, banks] of Object.entries(BANKS))
    for (const [bank, held] of Object.entries(banks)) {
      const where = `${game} ${bank}`;
      assert.deepEqual(Object.keys(held), ["format", "game", "bank", "tones", "keys"], where);
      assert.deepEqual([held.format, held.game, held.bank], [3, game.toUpperCase(), bank], where);
      for (const tone of held.tones) {
        assert.deepEqual(Object.keys(tone), [...TONE, "file"], where);
        TONE.forEach((field, i) =>
          assert.ok(whole(tone[field], i < 16 ? 0xff : 0xffff), `${where} ${field}`),
        );
        assert.match(tone.file, BODY(game), where);
      }
      const told = held.tones.map((tone) => JSON.stringify(tone));
      assert.equal(new Set(told).size, told.length, `${where}: a tone held twice`);
      const keyed = new Set();
      for (const [key, at] of Object.entries(held.keys)) {
        const [program, note] = key.split("/").map(Number);
        assert.equal(key, `${program}/${note}`, where);
        assert.ok(at.length, `${where} ${key}`);
        for (const n of at) {
          const tone = held.tones[n];
          assert.ok(tone, `${where} ${key} ${n}`);
          assert.equal(tone.program, program, `${where} ${key}`);
          assert.ok(tone.key_min <= note && note <= tone.key_max, `${where} ${key}`);
          keyed.add(n);
        }
      }
      assert.equal(keyed.size, held.tones.length, `${where}: a tone no row keys`);
      const order = Object.keys(held.keys).map((key) => key.split("/").map(Number));
      assert.deepEqual(
        order,
        [...order].sort(([p, n], [q, m]) => p - q || n - m),
        where,
      );
    }
});

// the record a path plays under: its level's ender's where it carries a section, else its level's own
const playedUnder = (side, lv, p) =>
  p.section ? side.levels[lv.short]?.ender : side.levels[lv.short];

test("sounds: every path the map lists plays through a bank, its level's or its level's ender's where it carries a section", () => {
  // how many of a game's paths play through each bank, and how many carry a section
  const THROUGH = {
    ae: {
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
    },
    ao: {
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
    },
  };
  const SECTIONS = { ae: 13, ao: 0 };
  assert.deepEqual(Object.keys(INDEXES), Object.keys(THROUGH));
  for (const [game, side] of Object.entries(INDEXES)) {
    const data = load(`map_data_${game}.json`);
    assert.deepEqual(
      Object.keys(side.levels),
      data.levels.map((lv) => lv.short),
    );
    const through = {};
    let sections = 0;
    for (const lv of data.levels)
      for (const p of lv.paths) {
        const record = playedUnder(side, lv, p);
        assert.ok(
          record === null || typeof record?.bank === "string",
          `${game} ${lv.short} P${p.id}`,
        );
        if (record) through[record.bank] = (through[record.bank] ?? 0) + 1;
        sections += "section" in p;
      }
    assert.deepEqual(through, THROUGH[game], game);
    assert.equal(sections, SECTIONS[game], game);
  }
});

// the banks under which the map places an object of one of the types named, in order
const banksOf = (game, names) => {
  const placing = load(`map_data_${game}.json`).levels.flatMap((lv) =>
    lv.paths
      .filter((p) => p.tlvs.some((t) => names.includes(t.name)))
      .map((p) => playedUnder(INDEXES[game], lv, p).bank),
  );
  return [...new Set(placing)].sort();
};
// the banks a sound is asked for under, those whose file keys it, those it is silent in and those it
// is refused in
const askedUnder = (sound) => [...sound.in, ...sound.silent, ...Object.keys(sound.refused)].sort();
// the tones a sound keys in a bank, by the bank's file
const keyedIn = (game, sound, bank) =>
  BANKS[game][bank].keys[`${sound.program}/${sound.note}`].map((n) => BANKS[game][bank].tones[n]);

test("sounds: Oddysee's levels, its main volume, and the hint fly's row, its tone where a hint fly is placed and its two bodies", () => {
  const { volume, levels, sounds } = INDEXES.ao;
  assert.equal(volume, 127);
  assert.deepEqual(
    Object.entries(levels).map(([short, own]) => [short, ...Object.values(own)]),
    [
      ["R1", "RFSNDFX", 16],
      ["E1", "E1SNDFX", 16],
      ["L1", "MLSNDFX", 23],
      ["F1", "F1SNDFX", 16],
      ["F2", "F2SNDFX", 23],
      ["F4", "F2ENDER", 23],
      ["D1", "D1SNDFX", 16],
      ["D2", "D2SNDFX", 23],
      ["D7", "D2ENDER", 23],
      ["E2", "E2SNDFX", 23],
      ["R2", "RFSNDFX", 16],
      ["R6", "RFENDER", 16],
      ["C1", "OPTSNDFX", 16],
      ["S1", "OPTSNDFX", 16],
    ],
  );
  const { in: keying, silent, refused, recordings, ...row } = sounds.HintFly;
  assert.deepEqual(refused, {});
  assert.deepEqual(recordings, [keying], "the hum one recording wherever it is keyed");
  assert.deepEqual(row, {
    block: 0,
    program: 27,
    note: 60,
    volume: 50,
    pitch_min: -127,
    pitch_max: 127,
  });
  const LONG = "sounds/ao/e65f2a6fe42f.vb";
  const SHORT = "sounds/ao/70dce2fd71b6.vb";
  assert.deepEqual(askedUnder(sounds.HintFly), banksOf("ao", ["HintFly"]));
  assert.deepEqual(silent, ["D2ENDER"]);
  const tones = Object.fromEntries(
    keying.map((bank) => [bank, keyedIn("ao", sounds.HintFly, bank)]),
  );
  assert.deepEqual(
    Object.entries(tones).map(([bank, held]) => [bank, ...held.flatMap((t) => [t.body, t.file])]),
    [
      ["D1SNDFX", 44, LONG],
      ["E1SNDFX", 47, LONG],
      ["E2SNDFX", 56, LONG],
      ["F1SNDFX", 53, LONG],
      ["F2SNDFX", 50, LONG],
      ["MLSNDFX", 39, SHORT],
    ],
  );
  assert.deepEqual(tones.E1SNDFX, [
    {
      priority: 0,
      mode: 4,
      volume: 127,
      pan: 64,
      centre: 84,
      shift: 0,
      key_min: 0,
      key_max: 127,
      vibrato_width: 0,
      vibrato_time: 0,
      portamento_width: 0,
      portamento_time: 0,
      bend_min: 127,
      bend_max: 127,
      reserved1: 0xb1,
      reserved2: 0xb2,
      adsr1: 0x80ff,
      adsr2: 0xdfe0,
      program: 27,
      body: 47,
      reserved3: 0xc0,
      reserved4: 0xc1,
      reserved5: 0xc2,
      reserved6: 0xc3,
      file: LONG,
    },
  ]);
  // one record in all six banks but for the body's number and one bank's second envelope word
  for (const [bank, [tone]] of Object.entries(tones))
    assert.deepEqual(
      { ...tone, body: 47, file: LONG },
      { ...tones.E1SNDFX[0], adsr2: bank === "D1SNDFX" ? 0xdfe3 : 0xdfe0 },
      bank,
    );
  assert.deepEqual([read(LONG).length, read(SHORT).length], [2272, 2240]);
});

test("sounds: Oddysee's ticks, its screens' effect and its detectors' are asked for under exactly the banks under which their objects are placed, and the console builds no hint fly of Scrabania or Paramonia", () => {
  const ASKING = {
    GreenTick: ["UXB"],
    HintFly: ["HintFly"],
    LCDScreen: ["LCDScreen"],
    MenuNavigation: ["MotionDetector"],
    RedTick: ["Mine", "UXB"],
  };
  assert.deepEqual(Object.keys(INDEXES.ao.sounds), Object.keys(ASKING));
  for (const [id, names] of Object.entries(ASKING))
    assert.deepEqual(askedUnder(INDEXES.ao.sounds[id]), banksOf("ao", names), id);
  assert.deepEqual(INDEXES.ao.unbuilt, {
    HintFly: { L1: [2], F1: [1, 2, 5], D1: [1, 2, 3, 4, 7, 8] },
    LCDScreen: { R2: [16] },
  });
});

test("sounds: Exoddus's levels with their enders, its main volume and its four effects, each asked for under exactly the banks under which its objects are placed", () => {
  const { volume, levels, sounds } = INDEXES.ae;
  assert.equal(volume, 100);
  const ended = (bank, reverb, other, depth) => ({
    bank,
    reverb,
    ender: { bank: other, reverb: depth },
  });
  assert.deepEqual(Object.entries(levels), [
    ["MI", { bank: "MINES", reverb: 32 }],
    ["NE", { bank: "NECRUM", reverb: 24 }],
    ["PV", ended("PARVAULT", 32, "PVENDER", 32)],
    ["SV", ended("SCRVAULT", 32, "SVENDER", 32)],
    ["FD", ended("FEECO", 32, "FEENDER", 32)],
    ["BA", ended("BARRACKS", 24, "BAENDER", 24)],
    ["BW", ended("BONEWERK", 32, "BWENDER", 32)],
    ["BR", { bank: "BREWERY", reverb: 32 }],
    ["BM", { bank: "BRENDER", reverb: 16 }],
    ["CR", { bank: "OPTION", reverb: 16 }],
    ["ST", { bank: "OPTION", reverb: 16 }],
  ]);
  const ASKING = {
    GreenTick: ["UXB"],
    LCDScreen: ["LCD"],
    MenuNavigation: ["MotionDetector"],
    RedTick: ["Mine", "UXB"],
  };
  assert.deepEqual(Object.keys(sounds), Object.keys(ASKING));
  for (const [id, names] of Object.entries(ASKING))
    assert.deepEqual(askedUnder(sounds[id]), banksOf("ae", names), id);
  assert.deepEqual(INDEXES.ae.unbuilt, {});
});
