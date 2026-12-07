import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { CAM_FILE_BYTES, MASK_FILE_BYTES, SHEET_FILE_BYTES } from "../../public/js/config.js";
import { camFiles } from "../../public/js/model/model.js";
import { soundFiles } from "../../public/js/model/soundkeep.js";
import { materializeRelease } from "../../public/js/data/release.js";

const read = (name) => readFileSync(new URL(`../../public/${name}`, import.meta.url), "utf8");
const load = (name) => JSON.parse(read(name));

const GAMES = [
  ["map_data_ao.json", 1006, "sprites_ao.json"],
  ["map_data_ae.json", 2185, "sprites_ae.json"],
];
const sheets = (file) => Object.values(load(file).sheets);
// every file a release the site carries draws instead of the base's, or beside them
const releases = Object.entries(load("releases.json")).flatMap(([game, e]) =>
  e.releases.map(({ code }) => [game.toLowerCase(), code]),
);
const releaseFiles = (game, code) => {
  const o = load(`release_${game}_${code}.json`);
  const cams = Object.values(o.paths).flatMap((p) => Object.values(p.cams ?? {}).filter(Boolean));
  return [
    ...cams.flatMap((c) =>
      [
        c.png,
        ...(c.patches ?? []).map(([, , f]) => f),
        ...(c.masks ?? []).map(([, m]) => m),
      ].filter(Boolean),
    ),
    ...Object.values(o.sheets ?? {}),
  ];
};
const allReleaseFiles = () => releases.flatMap(([g, c]) => releaseFiles(g, c));
// a sheet is stored by the same worker rule as a cam, so it has to sit where that rule looks
const CAM_RULE = "/^\\/cams\\/.+\\.png$/";
for (const [, , file] of GAMES)
  test(`${file}: the sheets sit under the cams the worker caches`, () => {
    assert.ok(read("sw.js").includes(CAM_RULE), "the worker's cam rule is the one quoted here");
    for (const f of sheets(file))
      assert.match(f, /^cams\/[a-z]{2}\/sprites\/[A-Z][A-Za-z0-9]*\.[0-9a-f]{12}\.png$/);
  });

// the worker retires a family's other sheets by its own rule, so each sheet has
// to read to it as its family's, of its own game
for (const [, , file] of GAMES)
  test(`${file}: the worker reads each sheet as its family's, of its game`, () => {
    const rule = new RegExp(/^const SHEET = \/(.+)\/;$/m.exec(read("sw.js"))[1]);
    const game = /^sprites_([a-z]{2})\.json$/.exec(file)[1];
    for (const [family, f] of Object.entries(load(file).sheets)) {
      const found = rule.exec(`/${f}`);
      assert.ok(found, `${f} answers the worker's sheet rule`);
      assert.deepEqual(found.slice(1, 3), [game, family]);
    }
  });

for (const [file, files] of GAMES)
  test(`${file}: camFiles lists every artwork file once`, () => {
    const list = camFiles(load(file));
    assert.equal(list.length, files);
    assert.equal(new Set(list).size, list.length, "no file is listed twice");
    assert.ok(
      list.every((f) => /^cams\/[a-z]{2}\/[^/]+\/[^/]+\.png$/.test(f)),
      "every entry is a cam png path",
    );
    // the foreground layers are half the download and easy to leave out
    assert.ok(list.some((f) => /_fg\d+\.png$/.test(f)));
  });

// the download stores a whole game at once, so a cap below the complete set
// would silently evict the head of what it just fetched
test("both games' artwork and every release's fits the worker's cache cap", () => {
  const cap = Number(/^const MAX_ENTRIES = (\d+);/m.exec(read("sw.js"))[1]);
  const total = GAMES.reduce(
    (n, [file, , sp]) => n + camFiles(load(file)).length + sheets(sp).length,
    allReleaseFiles().length,
  );
  assert.ok(total <= cap, `${total} files vs a ${cap}-entry cap`);
});

// the worker retires a release file's earlier copies by its own rule, so each
// has to read to it as its release's, under a name no other file of it shares
test("the worker reads each release file as its release's, and no sheet rule takes one", () => {
  const src = read("sw.js");
  const rule = new RegExp(/^const RELEASE_ART = \/(.+)\/;$/m.exec(src)[1]);
  const sheet = new RegExp(/^const SHEET = \/(.+)\/;$/m.exec(src)[1]);
  const sprites = new RegExp(/^const SPRITES = \/(.+)\/;$/m.exec(src)[1]);
  for (const [game, code] of releases) {
    const stems = new Set();
    for (const f of releaseFiles(game, code)) {
      const found = rule.exec(`/${f}`);
      assert.ok(found, `${f} answers the worker's release rule`);
      assert.deepEqual(found.slice(1, 3), [game, code]);
      assert.ok(!stems.has(found[3]), `${f} shares its name with another file`);
      stems.add(found[3]);
      assert.equal(sheet.exec(`/${f}`), null, f);
      assert.equal(sprites.exec(`/${f}`), null, f);
    }
  }
  // and no base file is a release's
  for (const [file, , sp] of GAMES)
    for (const f of [...camFiles(load(file)), ...sheets(sp)])
      assert.equal(rule.exec(`/${f}`), null, f);
});

// a release's row stores what its screens are drawn from: its patches with the
// base's screens under them, its whole screens and masks, and the base's own
// files wherever the release leaves a camera alone
for (const [game, code] of releases)
  test(`${game} ${code}: camFiles lists the release's art and the base screens under its patches`, () => {
    const base = load(`map_data_${game}.json`);
    const R = materializeRelease(
      base,
      load(`release_${game}_${code}.json`),
      load(`relive_export_${game}.json`).level_short,
    );
    const listed = new Set(camFiles(R));
    const own = releaseFiles(game, code).filter((f) => !f.includes("/sprites/"));
    for (const f of own) assert.ok(listed.has(f), `${f} is listed`);
    const patched = R.levels
      .flatMap((L) => L.paths)
      .flatMap((P) => P.cams)
      .filter((c) => c.patches);
    for (const c of patched) assert.ok(listed.has(c.png), `${c.name}'s screen is listed`);
    const shipped = new Set(camFiles(base));
    for (const f of listed)
      assert.ok(shipped.has(f) || own.includes(f), `${f} is the base's or the release's`);
  });

// the figures are hand-written where they are quoted, so a rebuild that adds
// artwork has to move them
test("the cap comment and the viewer doc quote the artwork as it ships", () => {
  const files = GAMES.map(([file, , sp]) => [camFiles(load(file)).length, sheets(sp).length]);
  const total = files.reduce((n, [c, s]) => n + c + s, allReleaseFiles().length);
  assert.equal(Number(/complete artwork \((\d+) files\)/.exec(read("sw.js"))[1]), total);
  const masks = GAMES.map(
    ([file]) => camFiles(load(file)).filter((f) => /_fg\d+\.png$/.test(f)).length,
  );
  const mb = files.map(([c, s], i) =>
    Math.round(
      ((c - masks[i]) * CAM_FILE_BYTES + masks[i] * MASK_FILE_BYTES + s * SHEET_FILE_BYTES) / 1e6,
    ),
  );
  const doc = readFileSync(new URL("../../docs/viewer.md", import.meta.url), "utf8");
  const quote = /~(\d+) MB for Oddysee, ~(\d+) MB for Exoddus/;
  assert.deepEqual(quote.exec(doc).slice(1).map(Number), mb);
});

// the worker keeps a game's sound files by its own rule, so each bank's file and body the indexes
// name has to read to it as its game's, a bank's file as its bank's too, and no other file to it
test("the worker reads each sound file as its game's and a bank's file as its bank's, and no other file", () => {
  const src = read("sw.js");
  const rule = new RegExp(/^const SOUND_FILE =\s*\/(.+)\/;$/m.exec(src)[1]);
  assert.match(src, /^const SOUNDS = "sounds-v1";$/m);
  for (const game of ["ao", "ae"]) {
    const index = load(`sounds_${game}.json`);
    assert.equal(rule.exec(`/sounds_${game}.json`), null, "the index stays the shell's");
    const bodies = new Set();
    for (const [bank, file] of Object.entries(index.banks)) {
      assert.deepEqual(rule.exec(`/${file}`)?.slice(1), [game, bank], file);
      for (const tone of load(file).tones) bodies.add(tone.file);
    }
    assert.ok(bodies.size, game);
    for (const sound of Object.values(index.sounds)) if (sound.file) bodies.add(sound.file);
    for (const file of bodies) assert.deepEqual(rule.exec(`/${file}`)?.slice(1), [game, undefined]);
  }
  assert.deepEqual(rule.exec("/sounds/ae/0123456789ab.seq")?.slice(1), ["ae", undefined]);
  for (const other of ["/sounds/ae/0123456789ab.sequence", "/sounds/ae/banks/0123456789ab.seq"])
    assert.equal(rule.exec(other), null, other);
  for (const [file, , sp] of GAMES)
    for (const f of [...camFiles(load(file)), ...sheets(sp)])
      assert.equal(rule.exec(`/${f}`), null, f);
  for (const f of allReleaseFiles()) assert.equal(rule.exec(`/${f}`), null, f);
});

// the reverb's worklet, which a context fetches apart from the page's own imports, is to be served by
// the worker's rule for the page's modules, so that a map kept on the device keeps it too
test("the worker serves the reverb's worklet by its rule for the page's own modules", () => {
  const src = read("sw.js");
  const shell = new RegExp(/^ +\/(.+)\/\.test\(url\.pathname\) \|\|$/m.exec(src)[1]);
  const sound = new RegExp(/^const SOUND_FILE =\s*\/(.+)\/;$/m.exec(src)[1]);
  assert.ok(shell.test("/js/engine/reverb.js"));
  assert.equal(sound.exec("/js/engine/reverb.js"), null);
});

// turning the setting off is to leave nothing the worker stored
test("the worker keeps the sound bucket over a camera stamp, and turning the cache off sweeps it", () => {
  const src = read("sw.js");
  assert.match(src, /\(name\.startsWith\("sounds-"\) && name !== SOUNDS\)/);
  const settings = readFileSync(
    new URL("../../public/js/chrome/settingsdialog.js", import.meta.url),
    "utf8",
  );
  assert.match(settings, /\["cams-", "shell-", "sounds-"\]\.some/);
});

test("a game's sound files are each bank's file its index names and every body those name, each once, and each sequence's file it names", () => {
  const index = {
    banks: { A: "banks/A.json", B: "banks/B.json", C: "banks/C.json" },
    sounds: {
      Hum: { in: ["A"] },
      "seq/OHM": { file: "o.seq" },
      "seq/GUN": { file: null },
      "seq/MUDOHM": { file: "o.seq" },
      "note/hum": { bank: "C", program: 0, note: 36, in: ["C"], silent: [] },
    },
  };
  const banks = {
    A: { tones: [{ file: "a.vb" }, { file: "b.vb" }, { file: "a.vb" }] },
    B: { tones: [{ file: "b.vb" }, { file: "c.vb" }] },
  };
  assert.deepEqual(soundFiles(index, banks), [
    "banks/A.json",
    "a.vb",
    "b.vb",
    "banks/B.json",
    "c.vb",
    "banks/C.json",
    "o.seq",
  ]);
});

// both games' sound files as the lister names them off the committed indexes and banks' files
const SOUND = Object.fromEntries(
  ["ao", "ae"].map((game) => {
    const index = load(`sounds_${game}.json`);
    const banks = Object.entries(index.banks).map(([bank, file]) => [bank, load(file)]);
    return [game, soundFiles(index, Object.fromEntries(banks))];
  }),
);

test("every sound file the lister names is on the site, and every file of a game's sound is listed", () => {
  for (const [game, files] of Object.entries(SOUND)) {
    for (const f of files) assert.ok(existsSync(new URL(`../../public/${f}`, import.meta.url)), f);
    const index = load(`sounds_${game}.json`);
    const bodies = Object.values(index.banks).flatMap((f) => load(f).tones.map((t) => t.file));
    const sequences = Object.values(index.sounds).flatMap((sound) => sound.file ?? []);
    assert.deepEqual(
      new Set(files),
      new Set([...Object.values(index.banks), ...bodies, ...sequences]),
      game,
    );
  }
});

test("both games' sound fits the worker's sound cap, which its comment quotes, and the bucket is trimmed by it", () => {
  const src = read("sw.js");
  const cap = Number(/^const MAX_SOUNDS = (\d+);/m.exec(src)[1]);
  const count = SOUND.ao.length + SOUND.ae.length;
  assert.ok(count < cap, `${count} sound files under ${cap}`);
  assert.equal(Number(/complete sound \((\d+) files\)/.exec(src)[1]), count);
  assert.match(src, /trim\(cache, MAX_SOUNDS\)/);
  assert.match(src, /^async function trim\(cache, max = MAX_ENTRIES\) \{$/m, "the art by its own");
});
