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

// what a tone of one effect has apart from bank to bank, and the rest of its record
const VARIES = ["priority", "mode", "volume", "adsr2", "body"];
const SAME = TONE.filter((field) => !VARIES.includes(field));

// an effect as a table below has it: its word, its row, the types of object that ask for it, the one body its
// tones play and its size, what every tone of it has the same, and by bank what varies, or nothing where the
// row keys none
function pinned(game, [word, row, names, body, size, same, banks]) {
  const { tones, ...own } = SIDECARS[game].effects[word];
  const file = `sounds/${game}/${body}.vb`;
  const fields = (names, values) => Object.fromEntries(names.map((name, i) => [name, values[i]]));
  assert.deepEqual(Object.values(own), row, word);
  assert.deepEqual(Object.keys(tones), banksOf(game, names), word);
  assert.deepEqual(
    Object.entries(tones),
    banks.map(([bank, ...varies]) => [
      bank,
      varies.length ? [{ ...fields(SAME, same), ...fields(VARIES, varies), file }] : [],
    ]),
    word,
  );
  assert.equal(read(file).length, size, word);
}

test("sounds: Oddysee's ticks, its screens' effect and its detectors', each where its objects are placed", () => {
  const FOUR = [
    [
      "GreenTick",
      [0, 0, 72, 65, 0, 0],
      ["UXB"],
      "98d040cbc914",
      3584,
      [64, 60, 0, 72, 72, 0, 0, 0, 0, 127, 127, 0xb1, 0xb2, 0x80ff, 0, 0xc0, 0xc1, 0xc2, 0xc3],
      [
        ["D1SNDFX", 127, 0, 100, 0x5fe3, 31],
        ["D2SNDFX", 127, 4, 100, 0xdfe3, 32],
        ["E1SNDFX", 84, 0, 127, 0x5fe3, 25],
        ["E2SNDFX", 84, 0, 127, 0x5ffe, 29],
        ["F1SNDFX", 127, 0, 127, 0x5ffe, 41],
        ["F2SNDFX", 127, 4, 127, 0xdfe3, 32],
        ["RFENDER", 90, 4, 100, 0xdffd, 20],
        ["RFSNDFX", 127, 4, 100, 0x5ffe, 26],
      ],
    ],
    [
      "LCDScreen",
      [0, 46, 60, 13, 0, 0],
      ["LCDScreen"],
      "ace85db58d6d",
      3008,
      [64, 60, 0, 60, 60, 0, 0, 0, 0, 127, 127, 0xb1, 0xb2, 0x80ff, 46, 0xc0, 0xc1, 0xc2, 0xc3],
      [["E1SNDFX"], ["RFSNDFX", 0, 4, 127, 0xdfeb, 86]],
    ],
    [
      "MenuNavigation",
      [0, 28, 53, 50, 0, 0],
      ["MotionDetector"],
      "53dadcc3cf51",
      2128,
      [64, 89, 70, 0, 127, 0, 0, 0, 0, 127, 127, 0xb1, 0xb2, 0x80ff, 28, 0xc0, 0xc1, 0xc2, 0xc3],
      [
        ["E1SNDFX", 127, 4, 127, 0xdfeb, 34],
        ["E2SNDFX", 127, 4, 127, 0x5ffe, 57],
      ],
    ],
    [
      "RedTick",
      [0, 0, 73, 65, 0, 0],
      ["Mine", "UXB"],
      "c26623e8284f",
      3152,
      [64, 73, 0, 73, 73, 0, 0, 0, 0, 127, 127, 0xb1, 0xb2, 0x80ff, 0, 0xc0, 0xc1, 0xc2, 0xc3],
      [
        ["D1SNDFX", 127, 0, 100, 0x5fe3, 32],
        ["D2SNDFX", 127, 4, 100, 0xdfe3, 33],
        ["E1SNDFX", 84, 0, 127, 0x5fe3, 26],
        ["E2SNDFX", 84, 0, 127, 0x5ffe, 30],
        ["F1SNDFX", 127, 0, 127, 0x5ffe, 42],
        ["F2SNDFX", 127, 4, 127, 0xdfe3, 33],
        ["MLSNDFX", 127, 4, 127, 0x5ffe, 27],
        ["RFENDER", 90, 4, 100, 0xdffd, 21],
        ["RFSNDFX", 127, 4, 100, 0x5ffe, 27],
      ],
    ],
  ];
  assert.deepEqual(
    Object.keys(SIDECARS.ao.effects),
    [...FOUR.map(([word]) => word), "HintFly"].sort(),
  );
  for (const effect of FOUR) pinned("ao", effect);
});

test("sounds: Exoddus's levels with their enders, its main volume and its four effects, each where its objects are placed", () => {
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
  const FOUR = [
    [
      "GreenTick",
      [0, 0, 72, 55, 0, 0],
      ["UXB"],
      "e8ae0d059b73",
      3584,
      [64, 60, 0, 72, 72, 0, 0, 0, 0, 127, 127, 0xb1, 0xb2, 0x80ff, 0, 0xc0, 0xc1, 0xc2, 0xc3],
      [
        ["BARRACKS", 127, 4, 100, 0x5ffe, 4],
        ["BRENDER", 127, 4, 100, 0x5ffe, 4],
        ["MINES", 127, 4, 100, 0x5ffe, 4],
        ["NECRUM", 127, 4, 100, 0x5ffe, 4],
      ],
    ],
    [
      "LCDScreen",
      [0, 0, 70, 6, 0, 0],
      ["LCD"],
      "8ce23076abc3",
      3008,
      [64, 70, 0, 70, 70, 0, 0, 0, 0, 127, 127, 0xb1, 0xb2, 0x80ff, 0, 0xc0, 0xc1, 0xc2, 0xc3],
      [
        ["BONEWERK", 0, 4, 32, 0xdfea, 8],
        ["BREWERY", 0, 4, 32, 0xdfea, 7],
        ["FEECO", 0, 4, 32, 0xdfea, 6],
        ["MINES", 0, 4, 32, 0xdfea, 7],
      ],
    ],
    [
      "MenuNavigation",
      [0, 1, 53, 25, 0, 0],
      ["MotionDetector"],
      "546ddd396871",
      2128,
      [64, 89, 57, 53, 53, 0, 0, 0, 0, 127, 127, 0xb1, 0xb2, 0x80ff, 1, 0xc0, 0xc1, 0xc2, 0xc3],
      [
        ["BONEWERK", 127, 4, 127, 0xdfeb, 16],
        ["BREWERY", 127, 4, 127, 0xdfeb, 15],
        ["BWENDER", 127, 4, 127, 0xdfeb, 16],
        ["MINES", 127, 4, 127, 0x5fcb, 151],
      ],
    ],
    [
      "RedTick",
      [0, 0, 73, 55, 0, 0],
      ["Mine", "UXB"],
      "2af77889bef7",
      3152,
      [64, 73, 0, 73, 73, 0, 0, 0, 0, 127, 127, 0xb1, 0xb2, 0x80ff, 0, 0xc0, 0xc1, 0xc2, 0xc3],
      [
        ["BAENDER", 127, 4, 100, 0x5ffe, 5],
        ["BARRACKS", 127, 4, 100, 0x5ffe, 5],
        ["BONEWERK", 127, 4, 100, 0x5ffe, 5],
        ["BRENDER", 127, 4, 100, 0x5ffe, 5],
        ["BREWERY", 127, 4, 100, 0x5ffe, 5],
        ["BWENDER", 127, 4, 100, 0x5ffe, 5],
        ["FEECO", 127, 4, 100, 0x5ffe, 5],
        ["MINES", 127, 4, 100, 0x5ffe, 5],
        ["NECRUM", 127, 4, 100, 0x5ffe, 5],
      ],
    ],
  ];
  assert.deepEqual(
    Object.keys(effects),
    FOUR.map(([word]) => word),
  );
  for (const effect of FOUR) pinned("ae", effect);
});
