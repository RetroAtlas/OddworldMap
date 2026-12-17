import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pressVoices } from "../../public/js/chrome/press.js";
import { reverbOf } from "../../public/js/chrome/soundmix.js";
import { REVERB_GAIN } from "../../public/js/config.js";
import { FILES, INDEXES } from "./soundfiles.js";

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
