import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import {
  GAME_FILES,
  GAME_IDS,
  SOUND_FILES,
  SOUND_FORMAT,
  bootGame,
  gamesReleased,
  knownGame,
  loadBank,
  loadBytes,
  loadGame,
  loadRelease,
  loadReleaseIndex,
  loadSoundCards,
  loadSounds,
  loadSprites,
  refreshSounds,
  releaseGames,
  soundsHeld,
} from "../../public/js/data/data.js";
import { cardsOf } from "../../public/js/model/soundcards.js";

test("knownGame: the games the map ships, and nothing borrowed from Object", () => {
  for (const id of GAME_IDS) assert.equal(knownGame(id), true);
  assert.equal(knownGame("XX"), false);
  assert.equal(knownGame("constructor"), false);
});

test("bootGame: the link's game, else the remembered one, else the first", () => {
  assert.equal(bootGame("#AE/MI/1", null), "AE");
  assert.equal(bootGame("#ao/R1/1", null), "AO"); // parseHash uppercases
  assert.equal(bootGame("", "#AE/MI/1"), "AE");
  assert.equal(bootGame(null, null), GAME_IDS[0]);
  // a link the map cannot answer must not decide which dataset boots
  assert.equal(bootGame("#XX/R1/1", "#AE/MI/1"), "AE");
  assert.equal(bootGame("#XX/R1/1", null), GAME_IDS[0]);
  assert.equal(bootGame("not a hash", null), GAME_IDS[0]);
});

test("the games a visit is not looking at are let go once, whoever asks first", async () => {
  let times = 0;
  gamesReleased.then(() => times++);
  await null;
  assert.equal(times, 0);
  releaseGames();
  releaseGames();
  await gamesReleased;
  assert.equal(times, 1);
});

test("every game's file is a shipped dataset that names it back", async () => {
  for (const id of GAME_IDS) {
    const data = JSON.parse(await readFile(`public/${GAME_FILES[id]}`, "utf8"));
    assert.equal(data.id, id);
  }
});

test("a release stands over the very base the game loads, one dataset however often asked", async () => {
  const fetched = [];
  const was = globalThis.fetch;
  globalThis.fetch = async (file) => {
    fetched.push(file);
    try {
      const body = await readFile(`public/${file}`, "utf8");
      return { ok: true, json: async () => JSON.parse(body) };
    } catch {
      return { ok: false };
    }
  };
  try {
    const index = await loadReleaseIndex();
    assert.deepEqual(
      index.AO.releases.map((r) => r.code),
      ["us-r1", "us-r0", "eu", "jp", "fr", "de", "it", "es"],
    );
    const base = await loadGame("AO");
    const R = await loadRelease("AO", "jp");
    assert.equal(R.id, "AO");
    assert.equal(R.release.code, "jp");
    assert.equal(await loadRelease("AO", "jp"), R);
    assert.equal(await loadGame("AO"), base);
    assert.equal(base.release, undefined);
    // the Japanese Oddysee changes no object, so it never asks for the editor data
    assert.ok(!fetched.some((f) => f.startsWith("relive_export_ao")));
    assert.equal(await loadRelease("AO", "us-r3"), null);
    assert.equal(await loadRelease("AO", "../x"), null);
  } finally {
    globalThis.fetch = was;
  }
});

test("loadSprites refuses a sidecar of another shape, and the next ask fetches again", async () => {
  const bodies = [
    { sheets: ["cams/ae/sprites/0.png"], anims: {}, font: { sheet: 0 } },
    { sheets: {}, shared: [] },
    { anims: {}, shared: [] },
    { anims: {}, sheets: [], shared: [] },
    { anims: {}, sheets: {}, shared: {} },
    { anims: {}, sheets: {}, shared: [] },
  ];
  const fetched = [];
  const was = globalThis.fetch;
  globalThis.fetch = async (file) => {
    fetched.push(file);
    return { ok: true, json: async () => bodies[fetched.length - 1] };
  };
  try {
    for (let i = 0; i < 5; i++) assert.equal(await loadSprites("AE"), null);
    const d = await loadSprites("AE");
    assert.deepEqual(d, bodies[5]);
    assert.equal(await loadSprites("AE"), d);
    assert.deepEqual(fetched, Array(6).fill("sprites_ae.json"));
  } finally {
    globalThis.fetch = was;
  }
});

// the indexes the site carries of a game the page plays nothing of yet, which no game asks for
const AHEAD = [];

test("the games whose sound is asked for are the games the site holds an index of the sound of, but for those carried ahead of the page's playing of their game", async () => {
  const held = (await readdir("public")).filter((f) => /^sounds_\w+\.json$/.test(f)).sort();
  assert.deepEqual([...Object.values(SOUND_FILES), ...AHEAD].sort(), held);
  for (const [id, file] of Object.entries(SOUND_FILES)) {
    assert.ok(knownGame(id), id);
    assert.equal(file, `sounds_${id.toLowerCase()}.json`);
  }
});

test("loadSounds asks for nothing of a game with no index, refuses one of another format, game or shape, words about the pitch table among it, and the next ask fetches again", async () => {
  const shaped = {
    format: 6,
    game: "AO",
    volume: 127,
    around: { "-112": 0x1234 },
    levels: {},
    banks: {},
    sounds: {},
    unbuilt: {},
  };
  const bodies = [
    { ...shaped, format: undefined },
    { ...shaped, format: 1 },
    { ...shaped, format: 2 },
    { ...shaped, format: 3 },
    { ...shaped, format: 4 },
    { ...shaped, format: 5 },
    { ...shaped, game: undefined },
    { ...shaped, game: "AE" },
    { ...shaped, volume: undefined },
    { ...shaped, volume: "127" },
    { ...shaped, levels: undefined },
    { ...shaped, levels: [] },
    { ...shaped, banks: null },
    { ...shaped, sounds: [] },
    { ...shaped, unbuilt: "x" },
    { ...shaped, around: [] },
    shaped,
    { ...shaped, volume: 100 },
    { ...shaped, game: "AE", volume: 100 },
  ];
  const fetched = [];
  const was = globalThis.fetch;
  globalThis.fetch = async (file) => {
    fetched.push(file);
    return { ok: true, json: async () => bodies[fetched.length - 1] };
  };
  try {
    assert.equal(SOUND_FORMAT, 6);
    for (const id of ["XX", "constructor"]) assert.equal(await loadSounds(id), null);
    assert.deepEqual(fetched, []);
    for (let i = 0; i < 16; i++) assert.equal(await loadSounds("AO"), null, `${i}`);
    const d = await loadSounds("AO");
    assert.deepEqual(d, shaped);
    assert.equal(await loadSounds("AO"), d);
    assert.deepEqual(fetched, Array(17).fill("sounds_ao.json"));
    assert.equal(await loadSounds("AE"), null);
    assert.deepEqual(await loadSounds("AE"), bodies[18]);
    assert.deepEqual(fetched.slice(17), Array(2).fill("sounds_ae.json"));
  } finally {
    globalThis.fetch = was;
  }
});

// an index of a game naming a file for each bank given
const indexed = (game, banks) => ({
  format: 6,
  game,
  volume: 127,
  levels: {},
  banks,
  sounds: {},
  unbuilt: {},
});

test("a file of another format than the page's marks its game's sound as outdated for the visit, and one of no format or of another game does not", async () => {
  const {
    loadBank: bank,
    loadSounds: index,
    soundsOutdated: outdated,
  } = await import("../../public/js/data/data.js?outdated");
  const file = "sounds/ao/banks/E1SNDFX.0123456789ab.json";
  const ao = indexed("AO", { E1SNDFX: file });
  const answers = {
    "sounds_ao.json": [{ ...ao, format: undefined }, { ...ao, game: "AE", format: 7 }, ao, ao],
    "sounds_ae.json": [{ ...indexed("AE", {}), format: 3 }],
    [file]: [{ format: 5, game: "AO", bank: "E1SNDFX", tones: [], keys: {} }],
  };
  const was = globalThis.fetch;
  globalThis.fetch = async (asked) => {
    const answer = answers[asked].shift();
    return { ok: true, json: async () => answer };
  };
  try {
    for (let i = 0; i < 2; i++) assert.equal(await index("AO"), null);
    assert.deepEqual([outdated("AO"), outdated("AE")], [false, false]);
    const held = await index("AO");
    assert.equal(await bank(held, "E1SNDFX"), null);
    assert.deepEqual([outdated("AO"), outdated("AE")], [true, false]);
    assert.equal(await index("AE"), null);
    assert.deepEqual([outdated("AO"), outdated("AE")], [true, true]);
    assert.deepEqual(Object.values(answers).flat(), []);
  } finally {
    globalThis.fetch = was;
  }
});

test("loadBank asks for nothing of a bank an index names no file for, refuses a file of another format, game, bank or shape, and the next ask fetches again", async () => {
  const index = indexed("AO", { E1SNDFX: "sounds/ao/banks/E1SNDFX.0123456789ab.json" });
  const shaped = { format: 6, game: "AO", bank: "E1SNDFX", tones: [], keys: {} };
  const bodies = [
    { ...shaped, format: 1 },
    { ...shaped, format: 3 },
    { ...shaped, game: "AE" },
    { ...shaped, bank: "E2SNDFX" },
    { ...shaped, tones: {} },
    { ...shaped, keys: [] },
    shaped,
  ];
  const fetched = [];
  const was = globalThis.fetch;
  globalThis.fetch = async (file, init) => {
    fetched.push([file, init]);
    const answer = file === "sounds_ao.json" ? index : bodies.shift();
    return { ok: true, json: async () => answer };
  };
  try {
    for (const bank of ["E2SNDFX", "constructor"]) assert.equal(await loadBank(index, bank), null);
    assert.deepEqual(fetched, []);
    for (let i = 0; i < 6; i++) assert.equal(await loadBank(index, "E1SNDFX"), null, `${i}`);
    const d = await loadBank(index, "E1SNDFX");
    assert.deepEqual(d, shaped);
    assert.equal(await loadBank(index, "E1SNDFX"), d);
    // a file named for its bytes is asked for with no revalidation, and the index once again
    const file = [index.banks.E1SNDFX, { cache: "default" }];
    assert.deepEqual(fetched, [
      file,
      ["sounds_ao.json", { cache: "no-cache" }],
      ...Array(6).fill(file),
    ]);
  } finally {
    globalThis.fetch = was;
  }
});

test("loadBank asks for the index again, once, where a file it names has gone missing, and takes the file the new index names", async () => {
  const banks = (e1, e2) => ({
    E1SNDFX: `sounds/ae/banks/E1SNDFX.${e1}.json`,
    E2SNDFX: `sounds/ae/banks/E2SNDFX.${e2}.json`,
  });
  const [had, now] = [
    indexed("AE", banks("aaaaaaaaaaaa", "cccccccccccc")),
    indexed("AE", banks("bbbbbbbbbbbb", "cccccccccccc")),
  ];
  const there = {
    [now.banks.E1SNDFX]: { format: 6, game: "AE", bank: "E1SNDFX", tones: [], keys: {} },
  };
  const fetched = [];
  const was = globalThis.fetch;
  globalThis.fetch = async (file) => {
    fetched.push(file);
    const answer = file === "sounds_ae.json" ? now : there[file];
    return answer ? { ok: true, json: async () => answer } : { ok: false };
  };
  try {
    assert.deepEqual(await loadBank(had, "E1SNDFX"), there[now.banks.E1SNDFX]);
    assert.equal(await loadSounds("AE"), now, "the game's next ask is answered with the new index");
    assert.equal(await loadBank(had, "E2SNDFX"), null, "a file the new index names too is gone");
    assert.deepEqual(fetched, [
      had.banks.E1SNDFX,
      "sounds_ae.json",
      now.banks.E1SNDFX,
      had.banks.E2SNDFX,
    ]);
  } finally {
    globalThis.fetch = was;
  }
});

test("loadBank asks for the index again after a re-ask that brought none, and takes the file the index it brings names", async () => {
  const banks = (e1) => ({ E1SNDFX: `sounds/ao/banks/E1SNDFX.${e1}.json` });
  const [had, now] = [indexed("AO", banks("dddddddddddd")), indexed("AO", banks("eeeeeeeeeeee"))];
  const there = {
    [now.banks.E1SNDFX]: { format: 6, game: "AO", bank: "E1SNDFX", tones: [], keys: {} },
  };
  let reached = false;
  const fetched = [];
  const was = globalThis.fetch;
  globalThis.fetch = async (file) => {
    fetched.push(file);
    if (file !== "sounds_ao.json")
      return there[file] ? { ok: true, json: async () => there[file] } : { ok: false };
    if (!reached) throw new TypeError("offline");
    return { ok: true, json: async () => now };
  };
  try {
    assert.equal(await loadBank(had, "E1SNDFX"), null, "a re-ask that brought no index");
    reached = true;
    assert.deepEqual(await loadBank(had, "E1SNDFX"), there[now.banks.E1SNDFX]);
    assert.deepEqual(fetched, [
      had.banks.E1SNDFX,
      "sounds_ao.json",
      had.banks.E1SNDFX,
      "sounds_ao.json",
      now.banks.E1SNDFX,
    ]);
  } finally {
    globalThis.fetch = was;
  }
});

test("a game's index held is the one the last ask of it that brought one answered, an ask again bringing another taking its place and one that brings none leaving it", async () => {
  const [had, now] = ["ffffffffffff", "999999999999"].map((e1) =>
    indexed("AE", { E1SNDFX: `sounds/ae/banks/E1SNDFX.${e1}.json` }),
  );
  let answer = had;
  const was = globalThis.fetch;
  globalThis.fetch = async () => (answer ? { ok: true, json: async () => answer } : { ok: false });
  try {
    assert.equal(await refreshSounds(await loadSounds("AE")), had);
    assert.equal(soundsHeld("AE"), had);
    answer = null;
    assert.equal(await refreshSounds(had), null);
    assert.equal(soundsHeld("AE"), had, "an ask again that brought none");
    answer = now;
    assert.equal(await loadSounds("AE"), now);
    assert.equal(soundsHeld("AE"), now);
  } finally {
    globalThis.fetch = was;
  }
});

test("loadSoundCards asks for the catalogue once it is in, again after an ask that brought none, and sets it for the cards", async () => {
  const calls = [{ call: "f@8", routine: "plain", effect: "HintFly", volume: 35, pitch: 0 }];
  const card = { id: "humming", label: "As it hums", group: "Humming", calls };
  const answers = [null, { AO: { HintFly: { sounds: [card] } } }];
  const fetched = [];
  const was = globalThis.fetch;
  globalThis.fetch = async (file) => {
    fetched.push(file);
    const answer = answers.shift();
    if (!answer) throw new TypeError("offline");
    return { ok: true, json: async () => answer };
  };
  try {
    assert.equal(await loadSoundCards(), false);
    assert.deepEqual(cardsOf("AO", "HintFly"), []);
    assert.equal(await loadSoundCards(), true);
    assert.equal(await loadSoundCards(), true);
    assert.deepEqual(
      cardsOf("AO", "HintFly").map((entry) => entry.id),
      ["humming"],
    );
    assert.deepEqual(fetched, ["soundcards.json", "soundcards.json"]);
  } finally {
    globalThis.fetch = was;
  }
});

test("loadBytes gives a file's bytes, and none of one that is missing or cannot be reached", async () => {
  const was = globalThis.fetch;
  const asked = [];
  const answers = [
    async () => ({ ok: true, arrayBuffer: async () => Uint8Array.of(7, 0, 255).buffer }),
    async () => ({ ok: false, arrayBuffer: async () => Uint8Array.of(1).buffer }),
    async () => {
      throw new TypeError("offline");
    },
  ];
  globalThis.fetch = (...args) => {
    asked.push(args);
    return answers[asked.length - 1]();
  };
  try {
    const bytes = await loadBytes("sounds/ao/e65f2a6fe42f.vb");
    assert.ok(bytes instanceof Uint8Array);
    assert.deepEqual([...bytes], [7, 0, 255]);
    assert.equal(await loadBytes("sounds/ao/gone.vb"), null);
    assert.equal(await loadBytes("sounds/ao/e65f2a6fe42f.vb"), null);
    // a file named for its bytes is asked for plainly, the browser's own cache answering
    assert.deepEqual(asked, [
      ["sounds/ao/e65f2a6fe42f.vb"],
      ["sounds/ao/gone.vb"],
      ["sounds/ao/e65f2a6fe42f.vb"],
    ]);
  } finally {
    globalThis.fetch = was;
  }
});
