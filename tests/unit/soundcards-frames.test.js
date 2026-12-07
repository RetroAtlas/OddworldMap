import { test } from "node:test";
import assert from "node:assert/strict";
import { isDemoPath } from "../../public/js/model/demo.js";
import { CARDS, CENSUS, ENTRIES, data, holds, json } from "./soundfiles.js";

// each record of a type on a path the game plays, as a card counts them, by the place it stands in
const standing = (game, type) =>
  data[game].levels.flatMap((lvl) =>
    lvl.paths
      .filter((path) => !isDemoPath(path))
      .flatMap((path) =>
        path.tlvs
          .filter((tlv) => tlv.name === type)
          .map((tlv) => [path.section ? `${lvl.short} ender` : lvl.short, tlv]),
      ),
  );
// a drill's step a tick in sixteen bits of a fraction, a speed of 250 read as 0.2, as its
// constructor reads it on the disc (MI.OVL 0x800a6ba4)
const step = (speed) => (speed === 250 ? 0x3333 : speed * 0x10000);
// a waterfall's run from its sound's key-on to its stop on the disc (MI.OVL 0x800d9440): a drop a
// fourth tick, the sound keyed at four drops, the flow from max_drops >> 5 of them for its
// water_duration, and the stop once those drops have gone, a fourth tick each; one that flows until
// it is switched off held for the card's own ten seconds
function run({ max_drops: most, water_duration: flows }) {
  const drops = most >> 5;
  assert.ok(drops >= 4, `${drops} drops`);
  return flows ? 4 * (drops - 4) + 4 * Math.floor(flows / 4) + 4 * drops : 300;
}

test("soundcards.json: a drill is held for the median stroke of the drills a card counts, down and back along its way as the console steps it, and a waterfall for the run the console gives it in each place, every place a hold names a number for one it is made in", () => {
  const strokes = standing("AE", "Drill")
    .map(([, { x1, y1, x2, y2, fields }]) => {
      const way = fields.start_direction === 0 ? y2 - y1 : x2 - x1;
      return 2 * Math.ceil((way * 0x10000) / step(fields.speed));
    })
    .sort((a, b) => a - b);
  assert.equal(strokes.length % 2, 1);
  const [drill] = CARDS.AE.Drill.sounds.find((entry) => entry.id === "as-it-moves").calls;
  assert.deepEqual(drill.hold, { stroke: strokes[strokes.length >> 1] });
  const runs = new Map();
  for (const [key, tlv] of standing("AE", "Water"))
    runs.set(key, new Set([...(runs.get(key) ?? []), run(tlv.fields)]));
  const [water] = CARDS.AE.Water.sounds.find((entry) => entry.id === "while-it-falls").calls;
  assert.deepEqual(
    water.hold,
    Object.fromEntries(
      [...runs].map(([key, one]) => [key, one.size === 1 ? [...one][0] : [...one]]),
    ),
  );
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds }] of Object.entries(types))
      for (const entry of sounds)
        for (const { hold } of entry.calls.filter((call) => holdsByPlace(call.hold)))
          for (const [key, tlv] of standing(game, type).filter(([, t]) => holds(entry, t)))
            assert.ok(Object.hasOwn(hold, key), `${game} ${type} ${entry.id} ${key} ${tlv.x1}`);
});

const holdsByPlace = (hold) => !!hold && typeof hold === "object" && !Object.hasOwn(hold, "stroke");

test("soundcards.json: an entry that plays names each call once a frame for what its loads hold, its moment one of the game's", () => {
  for (const { game, type, entry } of ENTRIES.filter((one) => !one.entry.pending)) {
    // the calls of the players one call of a class's routine makes are that one call's
    const made = entry.calls
      .map(
        ({ call, tick = 0, word, effect, reads }) =>
          `${call} ${tick} ${JSON.stringify([word, effect, reads ?? null])}`,
      )
      .filter((key, n, keys) => key !== keys[n - 1] || key.includes("[null,"));
    assert.equal(new Set(made).size, made.length, `${game} ${type} ${entry.id}`);
  }
});

// how many times an Oddysee bell rung strikes, as its ring sets its count (L1.OVL 0x800a57bc to
// 0x800a5828), and the frames between strikes, its update counting the count down before each
// (0x800a53e0, 0x800a542c)
const STRIKES = { low: 1, middle: 2, high: 3 };
const CADENCE = 4;

test("soundcards.json: a bell rung strikes as many times as its ring sets its count, its strikes apart by the update's cadence, the count down by one at each", () => {
  for (const [id, strikes] of Object.entries(STRIKES)) {
    const { calls } = CARDS.AO.bells.sounds.find((entry) => entry.id === id);
    assert.equal(calls.length, strikes, id);
    calls.forEach((call, n) => {
      assert.equal(call.tick ?? 0, n * CADENCE, `${id} ${n}`);
      if (strikes > 1) assert.deepEqual(call.reads, { "b[arg0+0xe8]": strikes - 1 - n }, id);
    });
  }
});

// the frames of its animation an object keys its hum again on, read off its update's code
// (SecurityOrb.cpp, MovingBomb.cpp); Oddysee's claw keys it every 20 frames of the game's own count
const KEYED = {
  SecurityOrb: { anim: "Security_Orb", frames: [2, 6, 10] },
  MovingBomb: { anim: "MovingBomb", frames: [0, 7] },
};

test("soundcards.json: a hum the game keys again runs as long as its object's animation lets one keying sound and starts again as often as the animation keys it, Exoddus's claw keyed as the orb the game builds it as, and two entries making one call keyed alike", () => {
  const sprites = { AO: json("public/sprites_ao.json"), AE: json("public/sprites_ae.json") };
  const [hum] = CARDS.AE.SecurityClaw.sounds.find(
    (entry) => entry.id === "as-it-hums-in-the-background",
  ).calls;
  const [row] = CENSUS.AE.calls.filter((r) => `${r.function}@${r.at}` === hum.call);
  assert.deepEqual(
    ["SecurityClaw", "SecurityOrb"].map((type) => row.owners.some((o) => o.startsWith(type))),
    [true, true],
  );
  const timed = new Map();
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds }] of Object.entries(types))
      for (const { id, calls } of sounds)
        for (const call of calls) {
          const { hold = null, rekey = null, every = rekey } = call;
          const said = JSON.stringify([hold, rekey, every]);
          const key = `${game} ${call.call}`;
          assert.equal(timed.get(key) ?? said, said, `${game} ${type} ${id}`);
          timed.set(key, said);
          if (rekey === null) continue;
          const object = game === "AE" && type === "SecurityClaw" ? "SecurityOrb" : type;
          if (object === "SecurityClaw") {
            assert.deepEqual([rekey, every], [20, 20], `${game} ${type} ${id}`);
            continue;
          }
          const { anim, frames } = KEYED[object];
          const { fps, frames: drawn } = sprites[game].anims[anim];
          const gaps = frames.map(
            (f, n) => ((frames[n + 1] ?? frames[0] + drawn.length) - f) * fps,
          );
          assert.deepEqual(
            [rekey, every],
            [Math.max(...gaps) - (fps - 1), (drawn.length * fps) / frames.length],
            `${game} ${type} ${id}`,
          );
        }
});

// the frames a Slig falling into a pit falls for, its "Help" cried at each so many of them at twice
// the frames left, and the frames short of the bottom its fall's sequence plays (Oddysee's
// Slig.cpp:4677, Exoddus's Slig.cpp:2767 and CrawlingSlig.cpp:1324)
const FALL = { frames: 60, every: 15, short: 6 };

test("soundcards.json: a Slig falling into a pit cries “Help” each fifteen frames at twice the frames left of its fall, and its fall's sequence plays six frames short of the bottom", () => {
  for (const [game, type] of [
    ["AO", "Slig"],
    ["AE", "Slig"],
    ["AE", "CrawlingSlig"],
  ]) {
    const where = `${game} ${type}`;
    const { calls } = CARDS[game][type].sounds.find((e) => e.id === "hits-the-bottom-of-a-pit");
    const cries = calls.filter((call) => call.routine === "sligspeak");
    const ticks = Array.from(
      { length: FALL.frames / FALL.every - 1 },
      (_, n) => (n + 1) * FALL.every,
    );
    assert.deepEqual(
      cries.map((call) => [call.tick, call.given.volume, Object.values(call.reads).slice(0, 2)]),
      ticks.map((tick) => [tick, 2 * (FALL.frames - tick), [FALL.frames, tick]]),
      where,
    );
    const [gun] = calls.filter((call) => call.effect === "seq/GUN");
    assert.equal(gun.tick, FALL.frames - FALL.short, where);
  }
});

// the frames each word Abe says on a timer comes after its moment, as the game sets the timer, a timer
// it rolls at the roll's low end, by the call his update says it with and the entry (Oddysee's
// Abe.cpp:1785 and :2226, Exoddus's Abe.cpp:1706, :1816 and :1860 and Mudokon.cpp:5461)
const TIMED = {
  "AO c83a8013a4a1@1532": {
    "knocked-back": 27,
    "knocked-back-in-the-factory": 27,
    "hops-into-a-bell": 27,
    "leaps-into-a-bell": 27,
    farts: 15,
    "says-oops-as-another-dies": 22,
  },
  "AE 5c5a2b779055@1564": {
    "knocked-back": 27,
    "knocked-back-in-the-vaults": 27,
    "says-hello-in-the-mines": 35,
    "sighs-at-the-sick": 10,
    "says-oops-as-another-dies": 22,
    "giggles-as-a-foe-dies": 22,
  },
};

test("soundcards.json: a word Abe says on a timer comes as many frames after its moment as the game's timer counts", () => {
  for (const [said, ticks] of Object.entries(TIMED)) {
    const [game, call] = said.split(" ");
    const timed = ENTRIES.filter((e) => e.game === game && !e.entry.pending).flatMap(
      ({ type, entry }) =>
        entry.calls.filter((c) => c.call === call).map((c) => [`${type} ${entry.id}`, c.tick]),
    );
    const due = Object.entries(ticks).map(([id, frames]) => [`AbeStart ${id}`, frames]);
    assert.deepEqual(Object.fromEntries(timed), Object.fromEntries(due), said);
  }
});

// a swarm about Abe stings him as its timer, set 30 frames on, falls under the frame count, and cries
// in his voice on each frame a multiple of ten while the timer stands (D1.OVL 0x800cca38 and
// 0x800ccb44), each sting taking 0.15 of his health, 0x2666 in 16.16, so that the sixth leaves him the
// last he has
const SWARM = { sting: 0x2666, apart: 31, cries: 10, stings: 6 };

test("soundcards.json: a swarm stings Abe each 31 frames, and between stings cries in his voice on each frame a multiple of ten at the health the last sting left him, from the first sting to the last before death", () => {
  const health = "w[w[0x80082214]+0xf8]";
  const left = (stings) => 0x10000 - stings * SWARM.sting;
  const stings = Array.from({ length: SWARM.stings }, (_, n) => [n * SWARM.apart, left(n + 1)]);
  const cries = [];
  for (let frame = SWARM.cries; frame < SWARM.stings * SWARM.apart; frame += SWARM.cries)
    cries.push([frame - SWARM.cries, left(Math.floor(frame / SWARM.apart) + 1)]);
  for (const [type, ids, made] of [
    ["AbeStart", ["stung", "stung-struggling"], stings],
    ["bee swarm", ["sting", "sting-struggling"], cries],
  ])
    for (const id of ids) {
      const { calls } = CARDS.AO[type].sounds.find((e) => e.id === id);
      const said = calls.map((call) => [call.tick ?? 0, call.reads[health]]);
      assert.deepEqual(said, made, `${type} ${id}`);
    }
  assert.ok(0x10000 - (SWARM.stings + 1) * SWARM.sting <= 0, "the next sting kills him");
});

// the rolls a tortured Mudokon's update takes on the frame it is zapped, before its cry: one of three
// that lets the frame stand where it comes to none (BG.OVL 0x800b743c), then the zap's of four (0x800b7568)
const ZAPPED = [
  [0, 2],
  [0, 3],
];

test("soundcards.json: a tortured Mudokon cries as it is zapped after both rolls of the frame", () => {
  for (const id of ["cries", "cries-other"])
    for (const { before } of CARDS.AE.TorturedMudokon.sounds.find((e) => e.id === id).calls)
      assert.deepEqual(before, ZAPPED, id);
});

// what a hurt takes of an Exoddus creature's health in 16.16 before its cry, stated from full health
const HURT = {
  "AbeStart bitten-by-a-fleech": 0x2697, // EXE 0x8002c5b8
  "Mudokon hurt-by-a-bite": 0x3374, // B2.OVL 0x800b82b8
  "Mudokon hurt-by-a-bite-other-cry": 0x3374,
  "Mudokon hurt-by-a-slap": 0x13b6, // B2.OVL 0x800b77fc, unless it is sick
  "Mudokon hurt-by-a-slap-other-cry": 0x13b6,
  "Mudokon slaps-its-own-head": 0, // cried before it takes 0x872 (B2.OVL 0x800b3290)
  "Mudokon slaps-its-own-head-other-cry": 0,
};
const HEALTH = { AbeStart: "w[w[0x8007e400]+0x10c]", Mudokon: "w[arg0+0x10c]" };

test("soundcards.json: an Exoddus creature's cry at a hurt is stated at the health the hurt leaves it from full health, and every call reading a creature's health is such a cry", () => {
  const read = [];
  for (const [type, { sounds }] of Object.entries(CARDS.AE))
    for (const entry of sounds)
      for (const call of entry.calls)
        if (Object.keys(call.reads ?? {}).some((load) => Object.values(HEALTH).includes(load))) {
          const key = `${type} ${entry.id}`;
          assert.ok(Object.hasOwn(HURT, key), `${key} reads a health no hurt names`);
          assert.deepEqual(call.reads, { [HEALTH[type]]: 0x10000 - HURT[key] }, key);
          read.push(key);
        }
  assert.deepEqual([...new Set(read)].sort(), Object.keys(HURT).sort());
});
