import { test } from "node:test";
import assert from "node:assert/strict";
import { matchSounds, soundCandidates } from "../../public/js/data/soundsearch.js";
import { UNMATCHED, setSoundCards } from "../../public/js/model/soundcards.js";
import { parseQuery, queryTerms } from "../../public/js/ui/searchquery.js";
import { CARDS } from "./soundfiles.js";

const CALL = { call: "f@8", routine: "plain", volume: 35, pitch: 0 };
const entry = (id, label, group, effect) => ({ id, label, group, calls: [{ ...CALL, effect }] });
const ask = (game, query) =>
  matchSounds(game, parseQuery(query), queryTerms(parseQuery(query))).map((s) => s.entry);

test("soundsearch: a query matches a sound by its label, its group, its maker's name and type and the game's words for its effects, by search's grammar, those whose label or maker's name answers it best first", () => {
  setSoundCards({
    AO: {
      Lever: { sounds: [entry("pulled", "As it is pulled", "Clicking", "LeverPull")] },
      bullet: {
        name: "Bullets",
        stands: { from: ["Slig"] },
        sounds: [entry("hits", "As one hits", "Hitting", "Bullet1")],
      },
      Slig: { sounds: [entry("shoots", "As it shoots a lever", "Shooting", "SligShoot")] },
      "death bird": {
        name: "The omen",
        stands: { except: ["S1"] },
        sounds: [entry("rises", "As it rises", "Rising", "Bird")],
      },
    },
  });
  assert.deepEqual(ask("AO", "pulled"), ["Lever pulled"], "by its label");
  assert.deepEqual(ask("AO", "clicking"), ["Lever pulled"], "by its group");
  assert.deepEqual(ask("AO", "bullets"), ["bullet hits"], "by its maker's name");
  assert.deepEqual(ask("AO", "death bird"), ["death bird rises"], "by its maker's type");
  assert.deepEqual(ask("AO", "sligshoot"), ["Slig shoots"], "by the game's word");
  assert.deepEqual(ask("AO", "bullet1"), ["bullet hits"], "by the game's word, of a maker");
  assert.deepEqual(ask("AO", "lever"), ["Lever pulled", "Slig shoots"], "a name first");
  assert.deepEqual(ask("AO", "pulled, slig"), ["Slig shoots", "Lever pulled"], "any group");
  assert.deepEqual(ask("AO", "as hits"), ["bullet hits"], "every term of a group");
  assert.deepEqual(ask("AO", "rings"), []);
  assert.deepEqual(ask("AE", "lever"), [], "a game's own sounds alone");
  assert.equal(UNMATCHED, "No sound by that name.");
  setSoundCards(CARDS);
  for (const game of ["AO", "AE"]) {
    const all = soundCandidates(game).map((c) => c.entry);
    const count = Object.values(CARDS[game]).reduce((n, { sounds }) => n + sounds.length, 0);
    assert.equal(new Set(all).size, count, `${game}: every sound of the catalogue once`);
  }
  assert.ok(ask("AO", "zap").includes("shrykull zaps"));
  setSoundCards(null);
});

test("soundsearch: speech typed in double quotes, straight or curly, matches a label that quotes it", () => {
  setSoundCards({
    AO: {
      Lever: {
        sounds: [
          entry("hello", "As it says “Hello”", "Speaking", "LeverPull"),
          entry("pulled", "As it is pulled to say hello", "Clicking", "LeverPull"),
        ],
      },
    },
  });
  for (const query of ['"says hello"', "“says hello”", '"says', "says”"])
    assert.deepEqual(ask("AO", query), ["Lever hello"], query);
  assert.deepEqual(ask("AO", '"hello"'), ["Lever hello", "Lever pulled"], "and the words unquoted");
  assert.deepEqual(ask("AO", '""'), [], "quotes alone match nothing");
  setSoundCards(null);
});

test("soundsearch: an apostrophe typed curly, as a phone's punctuation types it, matches a label's straight one", () => {
  setSoundCards({
    AE: { Slig: { sounds: [entry("snores", "As a sleeper's Zs pop", "Sleeping", "SligSnore")] } },
  });
  for (const query of ["sleeper's", "sleeper’s", "sleeper‘s"])
    assert.deepEqual(ask("AE", query), ["Slig snores"], query);
  setSoundCards(null);
});
