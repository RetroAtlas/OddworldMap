import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { endless, moving, rise, sustained, under } from "../../public/js/chrome/soundmix.js";
import { envelope } from "../../public/js/engine/spu.js";

// the gain a voice whose level moves after an attack at its fastest is played under, held to the models' runs

const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
// the models' runs the pass is held to, a file tools/pass_trace.py writes
const RUNS = JSON.parse(
  readFileSync(new URL("../fixtures/pass-runs.json", import.meta.url), "utf8"),
);
const [LOUDEST, HERTZ, MINUTE] = [0x7fff, 44100, 60 * 44100];

// how far the line a browser draws between a curve's points lies from the envelope's own level, from
// the attack's end to the curve's
const off = (adsr1, adsr2, frames, top) => {
  const { curve, seconds } = sustained(adsr1, adsr2, frames);
  const last = Math.round(seconds * HERTZ);
  const step = last / (curve.length - 1);
  const drawn = envelope(adsr1, adsr2, last + 1);
  let most = 0;
  for (let frame = top; frame < last; frame++) {
    const [at, part] = [Math.floor(frame / step), (frame % step) / step];
    const line = curve[at] + (curve[at + 1] - curve[at]) * part;
    most = Math.max(most, Math.abs(line - drawn[frame] / LOUDEST));
  }
  return most;
};

// ahead of the others, while none is kept
test("soundmix: a curve made is kept and handed again for the same tone over the same frames, the last 64 made", () => {
  const first = sustained(0x80e3, 0xc9a6, 50000);
  for (let more = 1; more < 64; more++) sustained(0x80e3, 0xc9a6, 50000 + more);
  assert.equal(sustained(0x80e3, 0xc9a6, 50000), first);
  sustained(0x80e3, 0xc9a6, 50064);
  assert.notEqual(sustained(0x80e3, 0xc9a6, 50000), first);
  assert.deepEqual(sustained(0x80e3, 0xc9a6, 50000), first);
});

test("soundmix: a tone whose level moves after an attack at its fastest is played under a gain that follows the model's envelope from its key-on, the top through its attack's end, to the frame its level comes to none or the last of its body's frames, in 256 steps or the frames between two halved until the line between them lies within 0.0015 of the level", () => {
  for (const [why, adsr1, adsr2, frames, top, step, levels] of RUNS.sustained) {
    const { curve, seconds } = sustained(adsr1, adsr2, frames);
    assert.deepEqual(
      Array.from(curve, (v) => Math.round(v * LOUDEST)),
      levels,
      why,
    );
    assert.equal(seconds, ((levels.length - 1) * step) / HERTZ, why);
    assert.ok(levels.at(-1) === 0 || seconds * HERTZ >= Math.min(frames, MINUTE), why);
    assert.ok(off(adsr1, adsr2, frames, top) < 0.0015, `${why}: ${off(adsr1, adsr2, frames, top)}`);
    assert.equal(sustained(adsr1, adsr2, top), null, why);
    assert.notEqual(sustained(adsr1, adsr2, top + 1), null, why);
  }
  // the rows whose line would lie off their level in 256 steps, by the frames between two points
  assert.deepEqual(
    RUNS.sustained
      .filter(([, , , , , , levels]) => levels.length > 257)
      .map(([why, , , frames, , step, levels]) => [why.split(",")[0], frames, step, levels.length]),
    [
      ["a fall at its fastest from a decay's end", 2000, 1, 1378],
      ["a layer of a falling item's landing", 60000, 43, 1007],
      [
        "one whose line lies between the bound and twice it from its level at the most steps",
        1078,
        3,
        361,
      ],
      ["one whose line lies off its level on the frame before a move alone", 1548, 4, 388],
      ["one whose line lies off its level on the frame of a move alone", 3864, 6, 488],
    ],
  );
  // the fall's own span, whatever is left of the body: one that rings out ends at none
  const [, , , , , step, levels] = RUNS.sustained.find(([why]) => why.includes("rings out"));
  assert.equal(sustained(0x80ff, 0xceab, MINUTE).seconds, ((levels.length - 1) * step) / HERTZ);
  assert.equal(sustained(0x80ff, 0xceab, MINUTE).curve.at(-1), 0);
  assert.equal(sustained(0xffff, 0xdfa0, MINUTE), null, "an attack that never ends");
});

test("soundmix: the gain a voice is played under is its attack's rise, or where its attack is at its fastest its envelope over its body's frames wherever its level moves after, and none where its level rests by the top", () => {
  assert.equal(under({ adsr1: 0x34ff, adsr2: 0xdfe0 }, 9000), rise(0x34ff));
  // a frame over 256 steps of 36
  assert.deepEqual(under({ adsr1: 0x80ff, adsr2: 0xdfa0 }, 9217), sustained(0x80ff, 0xdfa0, 9217));
  assert.notDeepEqual(
    under({ adsr1: 0x80ff, adsr2: 0xdfa0 }, 9217),
    sustained(0x80ff, 0xdfa0, 9216),
  );
  for (const [why, adsr1, adsr2] of [
    ["a decay to a level under the top and a fall from it", 0x80c0, 0xc026],
    ["a level under the top that never steps", 0x80fe, 0xdfe0],
    ["a level under the top that rises", 0x80f0, 0x0e80],
    ["a decay at shift 10 into the top level", 0x80af, 0xdfe0],
  ]) {
    assert.notEqual(sustained(adsr1, adsr2, 9000), null, why);
    assert.equal(under({ adsr1, adsr2 }, 9000), sustained(adsr1, adsr2, 9000), why);
  }
  for (const [why, adsr1, adsr2] of [
    ["a sustain that never steps", 0x80ff, 0xdfe0],
    ["a sustain that rises", 0x80ff, 0x1fc0],
    ["a sustain that rises in a line", 0x80ff, 0x1f80],
    ["a sustain that rises ever slower", 0x80ff, 0x9fc0],
    ["a decay at shift 11 into the top level", 0x80bf, 0xdfe0],
  ])
    assert.equal(under({ adsr1, adsr2 }, 9000), null, why);
});

test("soundmix: the tones the banks key that are played under their envelope from an attack at its fastest are the Slig's shot's low layer, in eighteen banks, layers of a falling item's landing and, round its body, the security orb's hum, in 22, each within 0.0015 of its envelope over a minute", () => {
  const found = {};
  for (const game of ["ao", "ae"]) {
    const index = pub(`sounds_${game}.json`);
    for (const [bank, file] of Object.entries(index.banks)) {
      const held = pub(file);
      for (const [key, at] of Object.entries(held.keys))
        for (const tone of at.map((n) => held.tones[n])) {
          if (moving(tone) || endless(tone) || rise(tone.adsr1) || !under(tone, MINUTE)) continue;
          const words = `${game} ${key} ${tone.adsr1.toString(16)} ${tone.adsr2.toString(16)}`;
          (found[words] ??= []).push(bank);
        }
    }
  }
  assert.deepEqual(
    Object.fromEntries(Object.entries(found).map(([words, banks]) => [words, banks.length])),
    {
      "ao 2/60 80ff daeb": 7,
      "ao 24/62 80ff ceab": 8,
      "ao 36/60 80c0 c0a3": 1,
      "ao 36/60 80e3 c9a3": 1,
      "ao 36/60 80c0 c020": 3,
      "ao 36/60 80e3 c9a0": 4,
      "ao 36/60 80cf c020": 1,
      "ae 0/63 80ff ceab": 14,
      "ae 2/60 80ff daeb": 11,
      "ae 11/60 80c0 c026": 6,
      "ae 11/60 80e3 c9a6": 6,
    },
  );
  assert.ok(found["ao 2/60 80ff daeb"].includes("RFSNDFX"));
  assert.deepEqual(found["ao 36/60 80cf c020"], ["F2SNDFX"]);
  for (const words of Object.keys(found)) {
    const [adsr1, adsr2] = words
      .split(" ")
      .slice(2)
      .map((word) => parseInt(word, 16));
    assert.ok(off(adsr1, adsr2, MINUTE, 5) < 0.0015, words);
  }
});
