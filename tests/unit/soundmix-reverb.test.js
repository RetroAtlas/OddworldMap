import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pressVoices } from "../../public/js/chrome/press.js";
import { newMemo, quietPass, reverbOf, soundPass } from "../../public/js/chrome/soundmix.js";
import { REVERB_GAIN } from "../../public/js/config.js";
import { pitches } from "./fixtures.js";
import { FILES, INDEXES, data } from "./soundfiles.js";

// the reverb's model's runs, a file tools/reverb_trace.py writes
const RUNS = JSON.parse(
  readFileSync(new URL("../fixtures/reverb-runs.json", import.meta.url), "utf8"),
);
// the output volume a press in each of a game's banks is heard through the reverb at
const DEPTHS = { AO: {}, AE: {} };
for (const { game, bank, volume } of RUNS.banks) DEPTHS[game][bank] = volume;
// the gain of each game's main volume
const MAINS = Object.fromEntries(RUNS.mains.map(({ game, main }) => [game, main / 0x4000]));

test("soundmix: a press is heard through its game's preset at the depth the levels that load its bank name, under the main volume its voices carry, at its share and kept under its game and bank, and through none in the bank no level loads, which a note keys in", () => {
  for (const [game, sounds] of Object.entries(INDEXES)) {
    const named = new Set(
      Object.values(sounds.levels).flatMap((level) =>
        level ? [level.bank, level.ender?.bank] : [],
      ),
    );
    const opened = Object.keys(FILES[game]).filter((bank) => !named.has(bank));
    assert.deepEqual(opened, ["MONK"], game);
    assert.equal(reverbOf(sounds, "MONK", 0.5), null, game);
    const heardAt = Object.fromEntries(
      Object.keys(FILES[game])
        .filter((bank) => named.has(bank))
        .map((bank) => {
          const reverb = reverbOf(sounds, bank, 0.5);
          assert.deepEqual(
            [reverb.key, reverb.registers, reverb.start, reverb.main, reverb.share],
            [`${game}/${bank}`, sounds.reverb.registers, sounds.reverb.start, MAINS[game], 0.5],
            bank,
          );
          assert.equal(reverb.volumes[0], reverb.volumes[1], bank);
          return [bank, reverb.volumes[0]];
        }),
    );
    assert.deepEqual(heardAt, DEPTHS[game], game);
  }
});

test("soundmix: a card's sound is heard at the game's own share of the reverb, as shipped", () => {
  assert.equal(REVERB_GAIN, 1);
});

test("soundmix: a press is heard through its reverb at the shipped share, in every bank of both games, its bus given the main volume its voices carry", () => {
  for (const [game, sounds] of Object.entries(INDEXES))
    for (const [bank, file] of Object.entries(FILES[game])) {
      const press = pressVoices({ sounds, bank: file, calls: [] }, () => 0);
      assert.deepEqual(press.reverb, reverbOf(sounds, bank, REVERB_GAIN), bank);
      assert.equal(press.main, MAINS[game], bank);
    }
});

test("soundmix: a press keyed in one bank that sounds through another is heard at the depth of the one it sounds through, in every bank of both games", () => {
  for (const [game, sounds] of Object.entries(INDEXES)) {
    const [keyed] = Object.values(FILES[game]);
    for (const bank of Object.keys(FILES[game])) {
      const press = pressVoices({ sounds, bank: keyed, calls: [], through: bank }, () => 0);
      assert.deepEqual(press.reverb, reverbOf(sounds, bank, REVERB_GAIN), bank);
    }
  }
});

test("soundmix: a press is heard through no reverb at a share of none, nor where the index carries no preset or the levels that load its bank name no one depth", () => {
  for (const [game, sounds] of Object.entries(INDEXES))
    for (const bank of Object.keys(FILES[game]))
      assert.equal(reverbOf(sounds, bank, 0), null, bank);
  const sounds = INDEXES.AO;
  assert.equal(reverbOf({ ...sounds, reverb: undefined }, "E1SNDFX", 1), null);
  assert.equal(reverbOf(sounds, undefined, 1), null, "a bank's file of no bank");
  const levels = { ...sounds.levels, R1: { ...sounds.levels.R1, bank: "E1SNDFX", reverb: 23 } };
  assert.equal(reverbOf({ ...sounds, levels }, "E1SNDFX", 1), null, "two depths for one bank");
  assert.equal(reverbOf(sounds, "E1SNDFX", 1).key, "AO/E1SNDFX");
});

// a mixer that keeps what its buses are asked to send
const mixer = () => {
  const sent = [];
  const bus = () => ({ cut() {}, level() {}, main() {}, send: (...asked) => sent.push(asked) });
  return { sent, bus };
};
// a network as a scene makes one: what it is made of
const made = (context, settings) => ({ context, settings });
// a pass's scene of a path that steps no record, by its level and its place among the level's
const sceneOf = (game, short, nth, reverb = made) => {
  const lvl = data[game].levels.find((l) => l.short === short);
  return {
    stepped: new Map(),
    view: { x: 0, y: 0, w: 640, h: 480, z: 1 },
    path: lvl.paths[nth],
    lvl,
    layout: pitches(data[game].geometry)[0],
    sounds: INDEXES[game],
    bank: null,
    buffers: new Map(),
    reverb,
  };
};
const keys = (mix) => mix.sent.map(([share, key]) => [share, key]);

test("soundmix: a pass sends the effects to the reverb its scene makes of its path's bank, once, at the shipped share and under its game, bank and level, now or at a time of the mixer's clock", () => {
  const mix = mixer(),
    memo = newMemo();
  const scene = sceneOf("AO", "E1", 0);
  soundPass(mix, memo, scene);
  soundPass(mix, memo, scene);
  assert.equal(mix.sent.length, 1);
  const [[share, key, make, at]] = mix.sent;
  assert.deepEqual([share, key, at], [REVERB_GAIN, "AO/E1SNDFX/E1", undefined]);
  assert.deepEqual(make("a context"), {
    context: "a context",
    settings: reverbOf(INDEXES.AO, "E1SNDFX"),
  });
  const timed = mixer();
  soundPass(timed, newMemo(), scene, 2.5);
  assert.equal(timed.sent[0][3], 2.5);
});

test("soundmix: a level's reverb stands from path to path, a level under the same bank has its own, as the game's loader clears it at every change of level, a level's ender is heard through the ender's, and another game's index through its own", () => {
  const mix = mixer(),
    memo = newMemo();
  assert.equal(INDEXES.AO.levels.R1.bank, INDEXES.AO.levels.R2.bank);
  const ender = data.AE.levels.find((l) => l.short === "PV").paths.findIndex((p) => p.section);
  for (const scene of [
    sceneOf("AO", "R1", 0),
    sceneOf("AO", "R1", 1),
    sceneOf("AO", "R2", 0),
    sceneOf("AO", "R1", 1),
    sceneOf("AE", "PV", 0),
    sceneOf("AE", "PV", ender),
  ])
    soundPass(mix, memo, scene);
  assert.deepEqual(keys(mix), [
    [REVERB_GAIN, "AO/RFSNDFX/R1"],
    [REVERB_GAIN, "AO/RFSNDFX/R2"],
    [REVERB_GAIN, "AO/RFSNDFX/R1"],
    [REVERB_GAIN, "AE/PARVAULT/PV"],
    [REVERB_GAIN, "AE/PVENDER/PV"],
  ]);
  const [, , make] = mix.sent.at(-1);
  assert.deepEqual(make("a context").settings, reverbOf(INDEXES.AE, "PVENDER"));
});

test("soundmix: a scene that makes no reverb sends the effects to none, one that comes to make one is sent to from then on, and one that makes none again has it let go, as a bank no one depth is named for and an index with no preset do", () => {
  const mix = mixer(),
    memo = newMemo();
  soundPass(mix, memo, sceneOf("AO", "E1", 0, null));
  assert.deepEqual(mix.sent, []);
  soundPass(mix, memo, sceneOf("AO", "E1", 0));
  soundPass(mix, memo, sceneOf("AO", "E1", 0, null));
  assert.deepEqual(keys(mix), [
    [REVERB_GAIN, "AO/E1SNDFX/E1"],
    [0, null],
  ]);
  assert.equal(mix.sent[1][2], null);
  const sounds = INDEXES.AO;
  const levels = { ...sounds.levels, R1: { ...sounds.levels.R1, bank: "E1SNDFX", reverb: 23 } };
  for (const index of [
    { ...sounds, levels },
    { ...sounds, reverb: undefined },
  ]) {
    const none = mixer();
    soundPass(none, newMemo(), { ...sceneOf("AO", "E1", 0), sounds: index });
    assert.deepEqual(none.sent, []);
  }
});

test("soundmix: a quiet pass lets the effects' reverb go, once, the next pass sending anew, and one with no mixer leaves it standing for the next with one", () => {
  const mix = mixer(),
    memo = newMemo();
  const scene = sceneOf("AO", "E1", 0);
  quietPass(mix, memo, new Map());
  assert.deepEqual(mix.sent, []);
  soundPass(mix, memo, scene);
  quietPass(mix, memo, new Map());
  quietPass(mix, memo, new Map());
  assert.deepEqual(mix.sent.slice(1), [[0]]);
  soundPass(mix, memo, scene);
  quietPass(null, memo, new Map());
  soundPass(mix, memo, scene);
  assert.deepEqual(keys(mix).slice(2), [[REVERB_GAIN, "AO/E1SNDFX/E1"]]);
  quietPass(mix, memo, new Map());
  assert.deepEqual(mix.sent.slice(3), [[0]]);
});
