import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  open,
  play,
  playing,
  still,
  stop,
  tick,
  timing,
  volumes,
} from "../../public/js/engine/sequencer.js";

// the port of the console's sequencer held to the model's runs, a file tools/sequencer_trace.py writes

const site = new URL("../../public/", import.meta.url);
const load = (name) => JSON.parse(readFileSync(new URL(name, site), "utf8"));
const RUNS = JSON.parse(
  readFileSync(new URL("../fixtures/sequencer-runs.json", import.meta.url), "utf8"),
);

const digest = (calls) => createHash("sha1").update(JSON.stringify(calls)).digest("hex");
const bytes = (hex) => Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16));

// a sequence's run, as the trace runs one: opened, given its two volumes, played, the fields of its
// record stood by hand, and stepped until it stands still with nothing more to be done to it or its
// limit has passed, each of `later`, a blank and a stop or a play with its count, done before that
// blank's tick, the test that it plays asked after each of them and after each blank's tick; or the
// port's words for what it refuses
function run(game, body, { repeat, left, right, rate, hand, later, limit }) {
  try {
    const seq = open(body, game, rate);
    volumes(seq, left, right);
    play(seq, repeat);
    for (const [field, at, value] of hand)
      if (value === undefined) seq[field] = at;
      else seq[field][at] = value;
    const calls = [];
    let blanks = limit,
      plays = 0;
    for (let blank = 0; blank < limit; blank++) {
      for (const [at, what, count] of later) {
        if (at !== blank) continue;
        if (what === "stop") calls.push(...stop(seq).map((call) => [blank, ...call]));
        else play(seq, count);
        plays += playing(seq);
      }
      calls.push(...tick(seq).map((call) => [blank, ...call]));
      plays += playing(seq);
      if (still(seq) && later.every(([at]) => at <= blank)) {
        blanks = blank + 1;
        break;
      }
    }
    return {
      bpm: seq.bpm,
      step: seq.step,
      left: seq.left,
      right: seq.right,
      blanks,
      plays,
      calls: calls.length,
      digest: digest(calls),
    };
  } catch (error) {
    return { refused: error.message };
  }
}

test("sequencer: every run by hand of either game's over the chunks made up, and each beside them, is the model's", () => {
  for (const made of [...RUNS.hand, ...RUNS.beside])
    assert.deepEqual(
      run(made.game, bytes(RUNS.chunks[made.chunk]), made),
      made.run,
      `${made.game}: ${made.for}`,
    );
});

test("sequencer: a sequence whose bytes end before its track does is refused as the model refuses it, at its open where they end before its first delta and as it plays where they end among its events", () => {
  const cut = Buffer.from(RUNS.cut.chunk, "hex");
  assert.throws(() => open(cut.subarray(0, 12), "AO"), { message: RUNS.cut.refused });
  const seq = open(cut, "AO");
  play(seq, 1);
  assert.throws(
    () => {
      for (let at = 0; at < 4000; at++) tick(seq);
    },
    { message: RUNS.cut.refused },
  );
});

test("sequencer: a blank's step and the beats a minute are the model's, at a rate given and at a console's own, a slow sequence's among them", () => {
  for (const { resolution, tempo, rate, timing: made } of RUNS.timings)
    assert.deepEqual(
      timing(resolution, tempo, rate ?? undefined),
      made,
      `${resolution} ${tempo} ${rate}`,
    );
});

// each game's sequences the site ships, by the files its index names, each once
const SEQUENCES = ["AO", "AE"].flatMap((game) => {
  const { sounds } = load(`sounds_${game.toLowerCase()}.json`);
  const files = new Set(Object.values(sounds).flatMap((sound) => sound.file ?? []));
  return [...files].map((file) => `${game} ${file}`);
});

test("sequencer: every sequence the site ships runs as the model runs it, each way the model's file runs one, and the file leaves none out", () => {
  const ran = new Set();
  for (const made of RUNS.shipped) {
    const body = new Uint8Array(readFileSync(new URL(made.file, site)));
    const of = `${made.game} ${made.file}`;
    assert.deepEqual(run(made.game, body, made), made.run, `${of}: ${made.for}`);
    ran.add(of);
  }
  assert.deepEqual([...ran], SEQUENCES);
});
