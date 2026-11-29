import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

const site = new URL("../../public/", import.meta.url);
const read = (name) => readFileSync(new URL(name, site));
const load = (name) => JSON.parse(read(name).toString("utf8"));

const top = readdirSync(site);
// each game's sound sidecar, by the game's two letters
const SIDECARS = Object.fromEntries(
  top.flatMap((f) => {
    const [, game] = /^sounds_([a-z]{2})\.json$/.exec(f) ?? [];
    return game ? [[game, load(f)]] : [];
  }),
);
// every document that may name a body, with the game whose folder it names them in
const DOCUMENTS = top.flatMap((f) => {
  const [, game] = /^(?:sounds|release)_([a-z]{2})(?:_.+)?\.json$/.exec(f) ?? [];
  return game ? [[f, game, load(f)]] : [];
});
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

test("sounds: a sidecar or an overlay names a body in its own game's folder, by twelve hexadecimal characters", () => {
  assert.ok(Object.keys(SIDECARS).length, "a game has a sound sidecar");
  for (const [file, game, doc] of DOCUMENTS)
    for (const name of named(doc))
      assert.match(name, new RegExp(`^sounds/${game}/[0-9a-f]{12}\\.vb$`), `${file} names ${name}`);
});

// every file and folder under a folder of the site, each with whether it is a folder
const under = (dir) =>
  readdirSync(new URL(`${dir}/`, site), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? [[`${dir}/${e.name}`, true], ...under(`${dir}/${e.name}`)]
      : [[`${dir}/${e.name}`, false]],
  );

test("sounds: the folder holds exactly the bodies the sidecars and the overlays name, each named for its bytes", () => {
  const wanted = [...new Set(DOCUMENTS.flatMap(([, , doc]) => named(doc)))].sort();
  const folder = (name) => name.slice(0, name.lastIndexOf("/"));
  const held = under("sounds");
  const paths = (folders) =>
    held
      .filter(([, is]) => is === folders)
      .map(([path]) => path)
      .sort();
  assert.deepEqual(paths(false), wanted);
  assert.deepEqual(paths(true), [...new Set(wanted.map(folder))]);
  for (const name of wanted) {
    const sha1 = createHash("sha1").update(read(name)).digest("hex");
    assert.equal(name, `${folder(name)}/${sha1.slice(0, 12)}.vb`);
  }
});

test("sounds: a sidecar is its game, the game's main volume, each level's bank and each effect's row and tones", () => {
  const whole = (n, most) => Number.isInteger(n) && n >= 0 && n <= most;
  for (const [game, side] of Object.entries(SIDECARS)) {
    assert.deepEqual(Object.keys(side), ["game", "volume", "levels", "effects"], game);
    assert.equal(side.game, game.toUpperCase());
    assert.ok(whole(side.volume, 127), `${game} volume`);
    const records = Object.values(side.levels).flatMap((own) => {
      if (own === null) return [];
      const { ender, ...record } = own;
      assert.deepEqual(
        Object.keys(own),
        ["bank", "reverb", ...("ender" in own ? ["ender"] : [])],
        game,
      );
      return ender ? [record, ender] : [record];
    });
    for (const record of records) {
      assert.deepEqual(Object.keys(record), ["bank", "reverb"], game);
      assert.match(record.bank, /^[A-Z0-9]+$/);
      assert.ok(whole(record.reverb, 127), `${game} ${record.bank} reverb`);
    }
    const banks = new Set(records.map((record) => record.bank));
    assert.ok(Object.keys(side.effects).length, `${game} effects`);
    assert.deepEqual(Object.keys(side.effects), Object.keys(side.effects).sort(), game);
    for (const [word, effect] of Object.entries(side.effects)) {
      assert.deepEqual(Object.keys(effect), [...ROW, "tones"], word);
      for (const field of ROW) assert.ok(Number.isInteger(effect[field]), `${word} ${field}`);
      assert.deepEqual(Object.keys(effect.tones), Object.keys(effect.tones).sort(), word);
      for (const bank of Object.keys(effect.tones))
        assert.ok(banks.has(bank), `${word} answers for ${bank}, which a level loads`);
      assert.ok(Object.values(effect.tones).flat().length, `${word} keys a tone somewhere`);
      for (const [bank, tones] of Object.entries(effect.tones))
        for (const tone of tones) {
          assert.deepEqual(Object.keys(tone), [...TONE, "file"], `${word} ${bank}`);
          TONE.forEach((field, i) =>
            assert.ok(whole(tone[field], i < 16 ? 0xff : 0xffff), `${word} ${bank} ${field}`),
          );
          assert.equal(tone.program, effect.program, `${word} ${bank}`);
          assert.ok(tone.key_min <= effect.note && effect.note <= tone.key_max, `${word} ${bank}`);
          assert.match(
            tone.file,
            new RegExp(`^sounds/${game}/[0-9a-f]{12}\\.vb$`),
            `${word} ${bank}`,
          );
        }
    }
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
  assert.deepEqual(Object.keys(SIDECARS), Object.keys(THROUGH));
  for (const [game, side] of Object.entries(SIDECARS)) {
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
      .map((p) => playedUnder(SIDECARS[game], lv, p).bank),
  );
  return [...new Set(placing)].sort();
};

test("sounds: Oddysee's levels, its main volume, and the hint fly's row, its tone where a hint fly is placed and its two bodies", () => {
  const { volume, levels, effects } = SIDECARS.ao;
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
  const { tones, ...row } = effects.HintFly;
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
  assert.deepEqual(Object.keys(tones), banksOf("ao", ["HintFly"]));
  assert.deepEqual(
    Object.entries(tones).map(([bank, held]) => [bank, ...held.flatMap((t) => [t.body, t.file])]),
    [
      ["D1SNDFX", 44, LONG],
      ["D2ENDER"],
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
  for (const [bank, [tone]] of Object.entries(tones).filter(([, held]) => held.length))
    assert.deepEqual(
      { ...tone, body: 47, file: LONG },
      { ...tones.E1SNDFX[0], adsr2: bank === "D1SNDFX" ? 0xdfe3 : 0xdfe0 },
      bank,
    );
  assert.deepEqual([read(LONG).length, read(SHORT).length], [2272, 2240]);
});

test("sounds: Oddysee's ticks, its screens' effect and its detectors' answer for exactly the banks under which their objects are placed", () => {
  const ASKING = {
    GreenTick: ["UXB"],
    HintFly: ["HintFly"],
    LCDScreen: ["LCDScreen"],
    MenuNavigation: ["MotionDetector"],
    RedTick: ["Mine", "UXB"],
  };
  assert.deepEqual(Object.keys(SIDECARS.ao.effects), Object.keys(ASKING));
  for (const [word, names] of Object.entries(ASKING))
    assert.deepEqual(Object.keys(SIDECARS.ao.effects[word].tones), banksOf("ao", names), word);
});

test("sounds: Exoddus's levels with their enders, its main volume and its four effects, each answering for exactly the banks under which its objects are placed", () => {
  const { volume, levels, effects } = SIDECARS.ae;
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
  assert.deepEqual(Object.keys(effects), Object.keys(ASKING));
  for (const [word, names] of Object.entries(ASKING))
    assert.deepEqual(Object.keys(effects[word].tones), banksOf("ae", names), word);
});
