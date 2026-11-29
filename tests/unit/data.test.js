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
  loadSounds,
  loadSprites,
  releaseGames,
} from "../../public/js/data/data.js";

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

test("loadSounds asks for nothing of a game with no index, refuses one of another format, game or shape, and the next ask fetches again", async () => {
  const shaped = {
    format: 2,
    game: "AO",
    volume: 127,
    levels: {},
    banks: {},
    sounds: {},
    unbuilt: {},
  };
  const bodies = [
    { ...shaped, format: undefined },
    { ...shaped, format: 1 },
    { ...shaped, format: 3 },
    { ...shaped, game: undefined },
    { ...shaped, game: "AE" },
    { ...shaped, volume: undefined },
    { ...shaped, volume: "127" },
    { ...shaped, levels: undefined },
    { ...shaped, levels: [] },
    { ...shaped, banks: null },
    { ...shaped, sounds: [] },
    { ...shaped, unbuilt: "x" },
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
    assert.equal(SOUND_FORMAT, 2);
    for (const id of ["XX", "constructor"]) assert.equal(await loadSounds(id), null);
    assert.deepEqual(fetched, []);
    for (let i = 0; i < 12; i++) assert.equal(await loadSounds("AO"), null, `${i}`);
    const d = await loadSounds("AO");
    assert.deepEqual(d, shaped);
    assert.equal(await loadSounds("AO"), d);
    assert.deepEqual(fetched, Array(13).fill("sounds_ao.json"));
    assert.equal(await loadSounds("AE"), null);
    assert.deepEqual(await loadSounds("AE"), bodies[14]);
    assert.deepEqual(fetched.slice(13), Array(2).fill("sounds_ae.json"));
  } finally {
    globalThis.fetch = was;
  }
});

test("loadBank asks for nothing of a bank an index names no file for, refuses a file of another format, game, bank or shape, and the next ask fetches again", async () => {
  const index = { game: "AO", banks: { E1SNDFX: "sounds/ao/banks/E1SNDFX.0123456789ab.json" } };
  const shaped = { format: 2, game: "AO", bank: "E1SNDFX", tones: [], keys: {} };
  const bodies = [
    { ...shaped, format: 1 },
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
    return { ok: true, json: async () => bodies[fetched.length - 1] };
  };
  try {
    for (const bank of ["E2SNDFX", "constructor"]) assert.equal(await loadBank(index, bank), null);
    assert.deepEqual(fetched, []);
    for (let i = 0; i < 5; i++) assert.equal(await loadBank(index, "E1SNDFX"), null, `${i}`);
    const d = await loadBank(index, "E1SNDFX");
    assert.deepEqual(d, shaped);
    assert.equal(await loadBank(index, "E1SNDFX"), d);
    // a file named for its bytes is asked for with no revalidation
    assert.deepEqual(fetched, Array(6).fill([index.banks.E1SNDFX, { cache: "default" }]));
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
