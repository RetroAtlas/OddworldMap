import { test } from "node:test";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { isDemoPath } from "../../public/js/model/demo.js";
import { placesOf } from "../../public/js/model/soundcards.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { CARDS, CENSUS, INDEXES, data, json } from "./soundfiles.js";

// the makers no record places: what makes each, the records that give their sounds, the bursts they
// make, the code that makes each sound and what their labels name

// what makes each maker no record places: the objects of the decomp whose code makes it, each by the
// types whose records build that object
const MADE_BY = {
  AO: {
    explosion: {
      Grenade: ["BoomMachine"], // from its machine
      BackgroundGlukkon: ["Glukkon"],
      MovingBomb: ["MovingBomb"],
      SecurityClaw: ["SecurityClaw"],
      SecurityOrb: ["SecurityOrb"],
    },
    "base bomb": { Mine: ["Mine"], TimedMine: ["TimedMine"], UXB: ["UXB"] },
    "particle burst": {
      BaseBomb: ["Mine", "TimedMine", "UXB"],
      Explosion: ["BoomMachine", "Glukkon", "MovingBomb", "SecurityClaw", "SecurityOrb"],
      FallingItem: ["FallingItem"],
      RollingBall: ["RollingBall"],
      Shrykull: ["BirdPortal"], // from a portal of its kind
    },
  },
  AE: {
    explosion: {
      EvilFart: ["BrewMachine"], // of its brew
      ExplosionSet: ["ExplosionSet"],
      FlyingSlig: ["FlyingSlig", "FlyingSligSpawner"],
      Greeter: ["Greeter"],
      Grenade: ["BoomMachine", "FlyingSlig", "FlyingSligSpawner"], // from a machine or a Slig's hand
      MovingBomb: ["MovingBomb"],
      SecurityOrb: ["SecurityOrb", "SecurityClaw"], // a claw's record builds an orb
    },
    "base bomb": { Mine: ["Mine"], UXB: ["UXB"] },
    "particle burst": {
      BaseBomb: ["Mine", "UXB"],
      Explosion: [
        "BoomMachine",
        "BrewMachine",
        "ExplosionSet",
        "FlyingSlig",
        "FlyingSligSpawner",
        "Greeter",
        "MovingBomb",
        "SecurityClaw",
        "SecurityOrb",
      ],
      FallingItem: ["FallingItem"],
      FlyingSlig: ["FlyingSlig", "FlyingSligSpawner"],
      FootSwitch: ["FootSwitch"],
      Glukkon: ["Glukkon"],
      Greeter: ["Greeter"],
      MineCar: ["MineCar"],
      Shrykull: ["BirdPortal"], // from a portal of its kind
      SlapLock: ["SlapLock"],
    },
  },
};

test("soundcards.json: a maker no record places stands by every type whose records build what makes it, and offers its sounds in every place one of them stands on a path that loads the code making them", () => {
  for (const [game, makers] of Object.entries(MADE_BY)) {
    const { paths, builds, calls } = CENSUS[game];
    const linked = new Map(calls.map((r) => [`${r.function}@${r.at}`, r.linked]));
    for (const [maker, objects] of Object.entries(makers)) {
      const { stands, sounds } = CARDS[game][maker];
      const from = [...new Set(Object.values(objects).flat())];
      assert.deepEqual([...stands.from].sort(), from.sort(), `${game} ${maker}`);
      // entries made by the same types part the places those stand in between them
      const parts = new Map();
      for (const e of sounds) {
        const by = e.from ? JSON.stringify(e.from) : e.id;
        parts.set(by, [...(parts.get(by) ?? []), e]);
      }
      for (const part of parts.values()) {
        const code =
          maker === "particle burst"
            ? burstCode(game, part[0])
            : part[0].calls.map(({ call }) => linked.get(call));
        for (const lvl of data[game].levels)
          for (const path of lvl.paths.filter((p) => !isDemoPath(p))) {
            const key = path.section ? `${lvl.short} ender` : lvl.short;
            const { classes, factories } = paths[lvl.short][path.id];
            const stood = path.tlvs.some(
              (t) => (part[0].from ?? from).includes(t.name) && builds[factories].includes(t.name),
            );
            const loaded = code.every((units) => ["EXE", classes].some((u) => units.includes(u)));
            const offered = part.some((entry) =>
              entry.levels ? entry.levels.includes(key) : !entry.except?.includes(key),
            );
            const ids = part.map((entry) => entry.id).join(", ");
            if (stood && loaded)
              assert.ok(offered, `${game} ${maker} ${ids} on ${lvl.short} P${path.id}`);
          }
      }
    }
  }
});

// the objects of the decomp whose code makes the burst each entry of a game's card states, each by
// the types whose records build it, and those whose bursts, at a shift of 9, reach no floor
const BURST_OF = {
  AO: {
    bounces: { FallingItem: ["FallingItem"] },
    "sticks-bounce": { FallingItem: ["FallingItem"] },
    "sticks-and-stones-bounce": { FallingItem: ["FallingItem"] },
    "rolling-ball-stones-bounce": { RollingBall: ["RollingBall"] },
    "shrykull-sparks-bounce": { Shrykull: ["BirdPortal"] },
    "sparks-bounce": {
      Explosion: ["BoomMachine", "Glukkon", "MovingBomb", "SecurityClaw", "SecurityOrb"],
    },
    "blast-bounces": { BaseBomb: ["Mine", "TimedMine", "UXB"] },
  },
  AE: {
    "sparks-bounce": {
      Explosion: [
        "BoomMachine",
        "BrewMachine",
        "ExplosionSet",
        "Greeter",
        "MovingBomb",
        "SecurityClaw",
        "SecurityOrb",
      ],
    },
    "small-sparks-bounce": { Explosion: ["FlyingSlig", "FlyingSligSpawner"] }, // a Slog's bite or its grenade
    "zap-sparks-bounce": { Greeter: ["Greeter"] },
    "blast-bounces": { BaseBomb: ["Mine", "UXB"] },
    "stones-bounce": { FallingItem: ["FallingItem"] },
    "sticks-bounce": { FallingItem: ["FallingItem"] },
    "slap-lock-sparks-bounce": { SlapLock: ["SlapLock"] },
    "shrykull-sparks-bounce": { Shrykull: ["BirdPortal"] },
  },
};
// the makers no record places that make a burst, by the decomp's object
const MAKERS = { Shrykull: "shrykull" };
const UNBOUNCED = {
  AO: {},
  AE: {
    FlyingSlig: ["FlyingSlig", "FlyingSligSpawner"],
    FootSwitch: ["FootSwitch"],
    Glukkon: ["Glukkon"],
    MineCar: ["MineCar"],
  },
};

test("soundcards.json: each burst of a game's card is made by the types whose records build what makes it, one of a maker no record places where that maker stands, and every object making one makes one of them or bursts at a shift that reaches no floor", () => {
  for (const game of ["AO", "AE"]) {
    const { sounds } = CARDS[game]["particle burst"];
    const made = MADE_BY[game]["particle burst"];
    const bursts = BURST_OF[game];
    assert.deepEqual(Object.keys(bursts).sort(), sounds.map((entry) => entry.id).sort(), game);
    for (const entry of sounds) {
      const objects = bursts[entry.id];
      const types = [...new Set(Object.values(objects).flat())];
      assert.deepEqual([...entry.from].sort(), types.sort(), `${game} ${entry.id}`);
      for (const [object, by] of Object.entries(objects))
        assert.ok(
          by.every((type) => made[object]?.includes(type)),
          `${game} ${entry.id}: ${object}`,
        );
    }
    for (const [object, types] of Object.entries(made)) {
      const stated = Object.values(bursts).flatMap((objects) => objects[object] ?? []);
      const all = [...new Set([...stated, ...(UNBOUNCED[game][object] ?? [])])];
      assert.deepEqual(all.sort(), [...types].sort(), `${game} ${object}`);
    }
    // a burst of a maker no record places stands where it does, for the records that make it
    for (const entry of sounds)
      for (const maker of Object.keys(bursts[entry.id]).map((object) => MAKERS[object]))
        if (maker) {
          const { stands, sounds: own } = CARDS[game][maker];
          const where = `${game} ${entry.id}`;
          assert.deepEqual([entry.from, entry.paths], [stands.from, stands.paths], where);
          assert.ok(
            own.every(({ record }) => isDeepStrictEqual(record, entry.record)),
            where,
          );
        }
  }
});

// the census's word for each object of the decomp that makes a burst and is no type placed
const WORDS = { BaseBomb: "base bomb", Explosion: "explosion", Shrykull: "shrykull" };

// the units the code of each object that makes a burst is linked in, where the rows it owns are
function burstCode(game, entry) {
  return Object.keys(BURST_OF[game][entry.id]).map((object) =>
    CENSUS[game].calls
      .filter((r) => (r.owners ?? []).some((o) => o.split(":")[0] === (WORDS[object] ?? object)))
      .flatMap((r) => r.linked),
  );
}

// the units the code of a call is linked in: its row's and those of the rows standing out as the same
// call elsewhere
function linkedOf(game) {
  const linked = new Map(CENSUS[game].calls.map((r) => [`${r.function}@${r.at}`, [...r.linked]]));
  for (const [row, twin] of Object.entries(json("tools/data/soundcards_out.json")[game]))
    for (const one of row.includes(" ") ? [] : [twin].flat())
      if (linked.has(one)) linked.get(one).push(...linked.get(row));
  return linked;
}

test("soundcards.json: a maker no record places makes each sound only on paths that load the code making it, a burst on those that load the code of what makes it, its bounces' call played by the executable whatever makes it", () => {
  for (const [game, types] of Object.entries(CARDS)) {
    const { paths } = CENSUS[game];
    const linked = linkedOf(game);
    for (const [maker, { stands, sounds }] of Object.entries(types))
      for (const entry of stands?.from ? sounds : []) {
        const code =
          maker === "particle burst"
            ? burstCode(game, entry)
            : entry.calls.map(({ call }) => linked.get(call));
        for (const lvl of data[game].levels)
          for (const path of lvl.paths) {
            const one = [{ ...lvl, paths: [path] }];
            if (!placesOf(one, INDEXES[game], maker, entry, stands).length) continue;
            const { classes } = paths[lvl.short][path.id];
            assert.ok(
              code.every((units) => ["EXE", classes].some((u) => units.includes(u))),
              `${game} ${maker} ${entry.id} on ${lvl.short} P${path.id}, which loads none of the code making it`,
            );
          }
      }
  }
});

// the records whose sounds a maker no record places gives off, by type and the fields that give them:
// a ring Mudokon of Oddysee's whose action is 1, an Exoddus slap lock that gives invisibility or a
// Mudokon of the states that give healing rings, each sleeper as its record places it asleep, and
// what fires a bullet, which an Exoddus crawling Slig does only once a locker makes it a Slig
const GIVEN_BY = {
  "AO ability ring": [["RingMudokon", { action: 1 }]],
  "AO bullet": [["Slig"], ["SligSpawner"], ["SlingMudokon"]],
  "AO snooz particle": [["Slig", { start_state: 2 }], ["Slog", { asleep: 1 }], ["SlogHut"]],
  "AE ability ring": [
    ["SlapLock", { give_invisibility_power_up: 1 }],
    ["Mudokon", { state: [3, 4] }],
  ],
  "AE bullet": [["Slig"], ["SligSpawner"]],
  "AE snooze particle": [
    ["Slig", { start_state: 2 }],
    ["Slog", { asleep: 1 }],
    ["Fleech", [{ asleep: 1 }, { hanging: 1 }, { goes_to_sleep: 1 }]],
    ["CrawlingSlig"],
    ["ZzzSpawner"],
  ],
};

test("soundcards.json: a maker's sounds are made where the records that give them stand, as many as stand there", () => {
  const counted = (places, into = new Map()) => {
    for (const { key, count } of places) into.set(key, (into.get(key) ?? 0) + count);
    return into;
  };
  for (const [named, given] of Object.entries(GIVEN_BY)) {
    const [game, ...words] = named.split(" ");
    const maker = words.join(" ");
    const { sounds: entries, stands } = CARDS[game][maker];
    for (const entry of entries) {
      // a sound made for its maker at one scale is given by the records at that scale
      const { scale } = [entry.record ?? []].flat().find((set) => "scale" in set) ?? {};
      const giving = new Map();
      for (const [type, record] of given) {
        const at =
          scale === undefined ? record : [record ?? {}].flat().map((set) => ({ ...set, scale }));
        counted(placesOf(data[game].levels, INDEXES[game], type, at && { record: at }), giving);
      }
      const places = placesOf(data[game].levels, INDEXES[game], maker, entry, stands);
      assert.deepEqual(counted(places), giving, `${named} ${entry.id}`);
    }
  }
});

test("soundcards.json: a falling item's scraps of meat and the sticks after them bounce in the levels where it falls as meat, and its sticks and stones in the others, and in Exoddus its sticks in the Bonewerkz and its stones elsewhere", () => {
  const [meat, rock] = [new Set(), new Set()];
  for (const lvl of data.AO.levels)
    for (const path of lvl.paths)
      for (const t of path.tlvs.filter((one) => one.name === "FallingItem"))
        (spriteDraws(data.AO, lvl, path, t, { anims: {} })[0]?.anim.startsWith("FallingMeat")
          ? meat
          : rock
        ).add(lvl.short);
  const { sounds } = CARDS.AO["particle burst"];
  assert.deepEqual(sounds.find((entry) => entry.id === "bounces").levels, [...meat]);
  assert.deepEqual(sounds.find((entry) => entry.id === "sticks-bounce").levels, [...meat]);
  assert.deepEqual(sounds.find((entry) => entry.id === "sticks-and-stones-bounce").levels, [
    ...rock,
  ]);
  const falls = placesOf(data.AE.levels, INDEXES.AE, "FallingItem").map((p) => p.key);
  const bones = (key) => key.split(" ")[0] === "BW";
  const held = CARDS.AE["particle burst"].sounds;
  assert.deepEqual(
    held.find((entry) => entry.id === "stones-bounce").levels,
    falls.filter((key) => !bones(key)),
  );
  assert.deepEqual(held.find((entry) => entry.id === "sticks-bounce").levels, falls.filter(bones));
});

// the makers standing by another type's records that are the object a record of it makes, or a part
// of it, so that a label that says "it", or names no maker, means the card's own object
const ITSELF = [
  "AO base bomb", // a mine's, a timed mine's or a UXB's blast
  "AO elum", // the Elum its start makes
  "AO particle burst", // a falling item's scraps
  "AE base bomb", // a mine's or a UXB's blast
  "AE mines alarm", // a meter's countdown
  "AE particle burst", // the pieces of what bursts
  "AE slap lock orb whirl wind", // a slap lock's spirits
];

test("soundcards.json: a maker standing by another type's records names itself in its labels, but where it is the object a record of that type makes or a part of it", () => {
  const leans = ({ label }) =>
    /\b(it|its)\b/i.test(label) || !/^(A|An|The|Abe|One|Each)\b/.test(label);
  const bare = [];
  for (const [game, types] of Object.entries(CARDS))
    for (const [maker, { stands, sounds }] of Object.entries(types)) {
      if (!stands?.from || ITSELF.includes(`${game} ${maker}`)) continue;
      for (const sound of sounds.filter(leans)) bare.push(`${game} ${maker} "${sound.label}"`);
    }
  assert.deepEqual(bare, []);
  for (const key of ITSELF) {
    const [game, ...words] = key.split(" ");
    const { stands, sounds } = CARDS[game][words.join(" ")] ?? {};
    assert.ok(stands?.from && sounds.some(leans), key);
  }
});
