import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fall, newMemo, onGrid, soundPass } from "../../public/js/chrome/soundmix.js";
import { brainAt, resetScene } from "../../public/js/engine/motion.js";
import { bankOf } from "../../public/js/model/soundcards.js";
import { pitches } from "./fixtures.js";
import { mixer } from "./passes.js";
import { SETS, shipped } from "./screens.js";

// the voices that go round over the shipped records, none held past its screen or its moment

const pub = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
const SOUNDS = { AE: pub("sounds_ae.json") };
const DATA = { AE: pub("map_data_ae.json") };
const TICK = 1470; // the frames the SPU gives to a tick
const LOOP = [TICK, 2 * TICK];
const BODY = { length: 2 * TICK + 2 };
const VIEW = { w: 640, h: 480, z: 1 };

// a shipped path's records of a brain heard a pass a tick from a screen or none, a lap a tick
function passes(g, short, id, brain) {
  const way = shipped(g, short, id);
  const [layout] = pitches(way.geometry);
  const sounds = SOUNDS[g];
  const file = sounds.banks[bankOf(sounds, way.lvl, way.path)];
  const bank = file ? onGrid(pub(file)) : null;
  const round = (bank?.tones ?? []).filter((tone) => tone.repeat);
  const scene = {
    path: way.path,
    layout,
    sounds,
    bank,
    buffers: { get: () => BODY },
    loops: new Map(round.map((tone) => [tone.file, LOOP])),
  };
  const mine = ({ record }) => record.cycle?.brain === brain;
  const [mix, memo] = [mixer(), newMemo()];
  const over = ({ cell }) => ({
    ...VIEW,
    x: ((cell % way.path.w) + 0.5) * layout.cellW - VIEW.w / 2,
    y: (Math.floor(cell / way.path.w) + 0.5) * layout.cellH - VIEW.h / 2,
  });
  const none = { ...VIEW, x: 0, y: 0, z: 0.1 };
  const pass = (tick, name) =>
    soundPass(mix, memo, {
      ...scene,
      stepped: way.frame(tick, mine),
      view: name ? over(way.cam(name)) : none,
    });
  resetScene();
  return { way, bank, mix, memo, pass, records: way.records.filter(mine) };
}

const HUM = `${SOUNDS.AE.sounds.DrillMovement.program}/${SOUNDS.AE.sounds.DrillMovement.note}`;

test("soundmix: a screen's drills hum in voices that go round, each started with its stroke and let fall by its tone's release as the stroke ends or its listener leaves, a stroke the listener comes back to humming again", () => {
  const { way, mix, memo, pass } = passes("AE", "MI", 4, "drill");
  const at = (place) =>
    way.records.find(({ record }) => record === memo.kept.held.get(place).record).at;
  const events = [];
  const falls = [];
  const run = (from, to, name) => {
    for (let tick = from; tick <= to; tick++) {
      const before = mix.asked.length;
      pass(tick, name);
      for (const [, what, of, under] of mix.asked.slice(before)) {
        if (what === "play" && of.loop) events.push(`${tick}+${at(of.key)}`);
        if (what === "release") events.push(`${tick}~${at(of)}`) && falls.push(under);
      }
    }
  };
  run(1, 50, "MIP04C09");
  const FIRST =
    "1+103 1+104 1+105 14~104 14~105 15+104 15+105 23~103 24+103 37~104 37~105 38+104 38+105 46~103 47+103";
  assert.equal(events.join(" "), FIRST);
  run(51, 60, "MIP04C14");
  assert.equal(events.join(" "), `${FIRST} 51~104 51~105 51~103`);
  run(61, 70, "MIP04C09");
  assert.equal(
    events.join(" "),
    `${FIRST} 51~104 51~105 51~103 61+103 61+104 61+105 69~103 70+103`,
  );
  assert.deepEqual(
    [0, 2, 6, 8].map((nth) => falls[nth]),
    [13, 22, 13, 4].map((ticks) => fall(0x80ff, 0xdfed, ticks * TICK, Infinity)),
  );
  const hums = mix.asked.filter(([, what, voice]) => what === "play" && voice.loop);
  for (const [, , voice] of hums)
    assert.deepEqual(
      [voice.buffer, voice.loop, voice.kept, voice.rise, voice.wet, voice.left === voice.right],
      [BODY, LOOP, true, null, true, true],
    );
});

test("soundmix: a drill its rule says a fresh game builds switched on on its path's first screen hums from its first tick in a voice of its own beside its stroke's, which a stroke's end leaves sounding and its listener's move lets fall", () => {
  const { way, mix, memo, pass } = passes("AE", "MI", 4, "drill");
  const drill = way.records.find(({ at }) => at === 103).record;
  drill.cycle.p.built = true;
  try {
    const mine = (place) => memo.kept.held.get(place)?.record === drill;
    const counted = (from, to, name) => {
      const before = mix.asked.length;
      for (let tick = from; tick <= to; tick++) pass(tick, name);
      const made = mix.asked.slice(before);
      // the voices that go round started and those let fall
      return [
        made.filter(([, did, of]) => did === "play" && of.loop && mine(of.key)).length,
        made.filter(([, did, of]) => did === "release" && mine(of)).length,
      ];
    };
    assert.deepEqual(counted(1, 1, "MIP04C09"), [2, 0]);
    assert.deepEqual(counted(2, 23, "MIP04C09"), [0, 1], "its stroke's end");
    assert.deepEqual(counted(24, 46, "MIP04C09"), [1, 1], "the next stroke");
    assert.deepEqual(counted(47, 50, "MIP04C09"), [1, 0]);
    assert.deepEqual(counted(51, 51, "MIP04C14"), [0, 2], "its listener's move");
  } finally {
    delete drill.cycle.p.built;
  }
});

test("soundmix: over every shipped drill a voice that goes round is held only through a stroke its listener hears, one a stroking drill of the screen listened from where its bank keys the hum and none of any other, at rest or once its listener has moved, each let fall held no longer than its release, three of a drill's at the most at once, each screen listened from 45 ticks, then none, then each again", () => {
  const SPELL = 45;
  let most = 0,
    sounded = 0,
    drills = 0;
  for (const lvl of DATA.AE.levels)
    for (const path of lvl.paths) {
      if (!path.tlvs.some((t) => t.name === "Drill")) continue;
      const { bank, memo, pass, records } = passes("AE", lvl.short, path.id, "drill");
      const keyed = !!bank?.keys[HUM];
      const screens = [...new Set(records.map(({ cam }) => cam.name))];
      drills += records.length;
      let tick = 0;
      for (const name of [...screens, null, ...screens])
        for (let n = 0; n < SPELL; n++) {
          pass(++tick, name);
          const round = [...(memo.kept?.held.values() ?? [])].filter((voice) => voice.round);
          for (const voice of round)
            assert.ok(
              voice.fell ? voice.ends - tick < 31 : voice.ends === Infinity,
              `${lvl.short} ${path.id} at ${tick}`,
            );
          for (const { record, cam, at } of records) {
            const mine = round.filter((voice) => voice.record === record);
            const strokes = brainAt(record, SETS.AE, tick).state.state !== "restart";
            const heard = keyed && cam.name === name && strokes;
            assert.equal(
              mine.filter((voice) => !voice.fell).length,
              heard ? 1 : 0,
              `${lvl.short} ${path.id} place ${at} at ${tick}, heard from ${name}`,
            );
            most = Math.max(most, mine.length);
            sounded += heard ? 1 : 0;
          }
        }
    }
  assert.deepEqual([drills, most, sounded], [181, 3, 8152]);
});
