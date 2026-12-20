import { test } from "node:test";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { SOUNDS as STATED } from "../../public/js/engine/brains.js";
import "../../public/js/engine/motion.js"; // the cycles' statements
import {
  KEEP,
  LOADING,
  STORE,
  UNPLAYED,
  effectsOf,
  placesOf,
  soundless,
  soundsSummary,
  unlisted,
} from "../../public/js/model/soundcards.js";
import { sanitizeSoundCards } from "../../public/js/model/soundcatalogue.js";
import { isDemoPath } from "../../public/js/model/demo.js";
import { CARDS, CENSUS, ENTRIES, INDEXES, data } from "./soundfiles.js";
import { CARRIED, LET_GO, fits, scaled } from "./soundrows.js";

// the words a row of a game's speech says, by the decomp's name for the row
const SPOKEN = {
  AO: {
    "voice/3": "Hello",
    "voice/4": "Follow me",
    "voice/6": "Wait",
    "voice/12": "Goodbye",
    "voice/13": "Okay",
    "sligspeak/0": "Hi",
    "sligspeak/1": "Here boy",
    "sligspeak/2": "Get him",
    "sligspeak/3": "Stay",
    "sligspeak/5": "Look out",
    "sligspeak/8": "Freeze",
    "sligspeak/9": "What",
    "sligspeak/10": "Help",
    "seq/OOPS": "Oops",
  },
  AE: {
    "voice/3": "Hello",
    "voice/4": "Follow me",
    "voice/6": "Wait",
    "voice/11": "Goodbye",
    "voice/12": "Okay",
    "voice/14": "Oops",
    "voice/19": "Hi",
    "voice/20": "Hi",
    "voice/25": "Work",
    "voice/26": "Stop it",
    "voice/27": "Sorry",
    "sligspeak/0": "Hi",
    "sligspeak/1": "Here boy",
    "sligspeak/2": "Get him",
    "sligspeak/4": "Stay",
    "sligspeak/6": "Look out",
    "sligspeak/8": "Freeze",
    "sligspeak/9": "What",
    "sligspeak/10": "Help",
    "sligspeak/12": "Got ya",
    "glukspeak/0": "Hey",
    "glukspeak/1": "Do it",
    "glukspeak/2": "Stay here",
    "glukspeak/3": "Commere",
    "glukspeak/6": "Help",
    "glukspeak/8": "Kill 'em",
    "glukspeak/11": "What",
    "seq/OOPS": "Oops",
    "seq/STOPIT": "Stop it",
  },
};
// every sound a brain or a cycle states
const statements = Object.values(STATED).flatMap((held) => Object.values(held));
// the types whose records make an entry: those its `from` names, else those its maker stands by,
// else its own
const typesOf = (game, type, entry) => entry.from ?? CARDS[game][type].stands?.from ?? [type];
// the entries a type's records make
const entriesOf = (game, type) =>
  ENTRIES.filter((e) => e.game === game && typesOf(game, e.type, e.entry).includes(type)).map(
    (e) => e.entry,
  );
// a card's call as a brain would state it, less the row it names and what times it for a press
const stating = (game, type, call) => ({
  game,
  object: type,
  ...Object.fromEntries(
    Object.entries(call).filter(([k]) => !["call", "tick", "pieces", "hold", "rekey"].includes(k)),
  ),
});
// a card's call as a statement states it: one that leaves its volume to its brain less the volume
// and the loads the card works it out of, and one of a sequence's player with what the statement
// says of a sequence still playing, which no press meets
const stands = (s, card) =>
  "volume" in s && s.volume === undefined
    ? {
        ...Object.fromEntries(Object.entries(card).filter(([k]) => k !== "reads")),
        volume: undefined,
      }
    : card.routine === "seq" && s.routine === "seq"
      ? { ...card, restart: s.restart, ...(s.flagged && { flagged: true }) }
      : card.routine === "seqsides" && s.ended
        ? { ...card, ended: true }
        : card;

// a page that plays its sounds, the two lasting silences with their lines, and the passing ones
const PLAYING = {
  embedded: false,
  release: false,
  unheard: false,
  failed: false,
  graph: false,
  objects: true,
  reduced: false,
  animate: true,
  zoom: 1,
};
const LASTING = [
  [{ embedded: true }, "Not played in an embedded map."],
  [{ release: true }, "Only the release the map is built on plays sound."],
  [{ unheard: true }, "This browser plays no sound."],
];
const PASSING = [
  { failed: true },
  { graph: true },
  { objects: false },
  { reduced: true },
  { animate: false },
  { zoom: 0.1199 },
];

test("soundcards: an embed, a release and a browser with no sound ask for none of a dataset's sound, each saying why, and what stills a page as it stands asks all the same", () => {
  assert.equal(soundless(PLAYING), null);
  for (const [stop, line] of LASTING) assert.equal(soundless({ ...PLAYING, ...stop }), line);
  assert.equal(soundless({ ...PLAYING, embedded: true, release: true }), LASTING[0][1]);
  for (const stop of PASSING) assert.equal(soundless({ ...PLAYING, ...stop }), null);
});

test("soundcards.json: the sanitizer keeps it whole, it names the types its game places or the makers that stand where they do or in every level but some, and every type a brain or a cycle sounds has its sounds there", () => {
  assert.deepEqual(sanitizeSoundCards(CARDS), CARDS);
  const placed = (game, type) =>
    data[game].levels.some((l) => l.paths.some((p) => p.tlvs.some((t) => t.name === type)));
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { stands }] of Object.entries(types)) {
      for (const other of stands?.from ?? [])
        assert.ok(
          placed(game, other) && !types[other]?.stands,
          `${game} ${type} stands by ${other}`,
        );
      for (const key of stands?.except ?? [])
        assert.ok(
          data[game].levels.some((l) => key.split(" ")[0] === l.short),
          `${game} ${type} stands everywhere but ${key}`,
        );
      for (const [short, ids] of Object.entries(stands?.paths ?? {}))
        for (const id of ids)
          assert.ok(
            data[game].levels.some((l) => l.short === short && l.paths.some((p) => p.id === id)),
            `${game} ${type} stands on ${short} P${id}`,
          );
      if (!stands) assert.ok(placed(game, type), `${game} ${type} is placed`);
      else if (type !== "AbeStart") assert.ok(!placed(game, type), `${game} ${type} is placed`);
    }
  for (const s of statements)
    assert.ok(entriesOf(s.game, s.object).length > 0, `${s.game} ${s.object}`);
});

test("soundcards.json: every call of an entry is the census's row it names, every number that row's", () => {
  for (const { game, type, entry } of ENTRIES)
    for (const call of entry.calls) {
      const where = `${game} ${type} "${entry.label}"`;
      const [at, offset] = call.call.split("@");
      const row = CENSUS[game].calls.find((r) => r.function === at && r.at === Number(offset));
      assert.ok(row, `${where}: no row ${call.call}`);
      assert.ok(!row.unreached, `${where}: ${call.call} lies in a routine no code reaches`);
      assert.ok(
        fits({ ...call, object: type, game }, row, CENSUS[game].effects, true),
        `${where}: ${call.call}`,
      );
      // a sound the map plays is asked for by its object's update, as the brains and cycles ask, or
      // by the update of an object its own builds and carries
      if (entry.map) {
        const carried = CARRIED[game]?.[call.call]?.includes(type);
        assert.ok(
          row.owners.some((owner) =>
            carried
              ? owner.endsWith(": update")
              : [`${type}: update`, `${type}: under update`].includes(owner),
          ),
          `${where}: ${call.call} is no call of its update's`,
        );
      }
    }
});

// the entries a brain's statement fits that the map never makes, each by the entry of its card the
// statement is made for
const UNMADE = {
  "AO Paramite steps-softly": "turns", // its patrol turns where it stands and never walks
  "AE Paramite steps-softly": "turns", // its patrol turns where it stands and never walks
  "AO Slog barks": "raises-its-head", // its anger passes its bark level only where a player raises it
  "AE Slog barks": "raises-its-head", // its anger passes its bark level only where a player raises it
  "AO Slog wakes-up": "lowers-its-head", // noise or speech near it wakes a sleeper, and the map makes none
  "AE Scrab lands": "lands-from-a-fall", // only a chase has it leap
  "AO Mudokon chants-again": "chants-again-crouched", // it stands to chant only as it gives a ring
};

// the entries a brain states each call of whose mark the card leaves off, its choice, the card
// offering what the levels make: each by why no level's record makes it
const UNPLACED = {
  "AO FallingItem as-it-smashes":
    "each of the farms' three that fall lands out of its camera's sight",
  "AO FallingItem as-it-lands":
    "every item outside the farms waits on a switch a fresh game leaves off",
  "AO particle burst sticks-and-stones-bounce":
    "every item outside the farms waits on a switch a fresh game leaves off",
};

// the statements at half scale no entry offers, the card's choice, offering what the levels place:
// each by its type's entry at full scale of the same call, which the census hands its object's
// scale, and the decomp's test of the scale
const UNOFFERED = {
  "AO Slig sligmove/4": "snores-in", // Slig.cpp:234, 274
  "AO Slig sligmove/5": "snores-out", // Slig.cpp:234, 274
  "AE CrawlingSlig sligmove/4": "snores-in", // Sfx.cpp:236
  "AE CrawlingSlig sligmove/5": "snores-out", // Sfx.cpp:236
  "AE Paramite paramite/4": "turns", // Paramite.cpp:6257
  "AE Mudokon voice/28": "sighs-at-work", // Abe.cpp:9985
  "AE Mudokon voice/5": "speaks-angrily", // Abe.cpp:9985
  "AE MovingBomb SecurityOrb": "as-it-hums", // MovingBomb.cpp:355, Sfx.cpp:164
  "AE MotionDetector MenuNavigation": "laser-stop", // MotionDetector.cpp:485, 510
};
// a statement less what its routine makes of its object's scale
const SCALED = ["volume", "left", "right", "half"];
const unscaled = (s) => Object.fromEntries(Object.entries(s).filter(([k]) => !SCALED.includes(k)));

test("soundcards.json: an entry is marked as the map's where a brain or a cycle states each of its calls for every type whose records make it, but one the map never makes and one the card leaves off, no level's record making it, and every sound one states is a call of an entry its object's records make, or at half scale of one at full scale whose call the census hands its object's scale", () => {
  const sayer = (card) => statements.find((s) => isDeepStrictEqual(s, stands(s, card)));
  // the statement that states each of an entry's calls for each type that makes it, none where unstated
  const sayers = ({ game, type, entry }) =>
    typesOf(game, type, entry).flatMap((made) =>
      entry.calls.map((call) => sayer(stating(game, made, call))),
    );
  const fitted = (held) => held.entry.calls.length > 0 && sayers(held).every(Boolean);
  for (const { game, type, entry } of ENTRIES) {
    const key = `${game} ${type} ${entry.id}`;
    assert.equal(
      entry.map ?? false,
      fitted({ game, type, entry }) && !(key in UNMADE) && !(key in UNPLACED),
      `${game} ${type} "${entry.label}"`,
    );
    assert.ok(!(key in UNPLACED) || fitted({ game, type, entry }), `${key}: unstated`);
  }
  for (const key of Object.keys(UNPLACED))
    assert.ok(
      ENTRIES.some(({ game, type, entry }) => key === `${game} ${type} ${entry.id}`),
      `${key}: no entry`,
    );
  for (const [key, made] of Object.entries(UNMADE)) {
    const [game, ...words] = key.split(" ");
    const id = words.pop();
    const type = words.join(" ");
    const [unmade, other] = [id, made].map((at) =>
      CARDS[game][type].sounds.find((e) => e.id === at),
    );
    assert.ok(fitted({ game, type, entry: unmade }) && other.map, key);
    const told = new Set(sayers({ game, type, entry: other }));
    assert.ok(
      sayers({ game, type, entry: unmade }).every((s) => told.has(s)),
      key,
    );
  }
  // a pitch a brain leaves out is its own to give, of a call the card gives one; a stop is no sound
  const offered = (s) =>
    entriesOf(s.game, s.object).some((entry) =>
      entry.calls.some((call) => {
        const card = stands(s, stating(s.game, s.object, call));
        const left = "pitch" in s && s.pitch === undefined;
        return isDeepStrictEqual(left ? { ...card, pitch: undefined } : card, s);
      }),
    );
  const unoffered = new Set();
  for (const s of statements.filter(({ routine }) => routine !== "seqstop")) {
    const key = `${s.game} ${s.object} ${s.effect}`;
    const full = s.half && UNOFFERED[key];
    assert.equal(offered(s), !full, key);
    if (!full) continue;
    const { calls } = entriesOf(s.game, s.object).find((entry) => entry.id === full);
    const row = ({ call }) => CENSUS[s.game].calls.find((r) => `${r.function}@${r.at}` === call);
    assert.ok(
      calls.some(
        (call) =>
          isDeepStrictEqual(unscaled(stating(s.game, s.object, call)), unscaled(s)) &&
          scaled(row(call)),
      ),
      key,
    );
    unoffered.add(key);
  }
  assert.deepEqual([...unoffered].sort(), Object.keys(UNOFFERED).sort());
});

test("soundcards.json: each call of what a record's object lets go, a sleeper's Z's as it pops and a burst's piece's as it bounces, is one its maker's card names, a maker that stands by other types' records", () => {
  for (const [game, call] of Object.entries(LET_GO).flatMap(([game, made]) =>
    made.map((call) => [game, call]),
  )) {
    const row = CENSUS[game].calls.find((r) => `${r.function}@${r.at}` === call);
    const [maker] = row.owners.map((owner) => owner.split(": ")[0]);
    assert.ok(CARDS[game][maker].stands.from.length > 0, `${game} ${maker}`);
    assert.ok(
      CARDS[game][maker].sounds.some((entry) => entry.calls.some((made) => made.call === call)),
      `${game} ${maker}: ${call}`,
    );
  }
});

// a label and a group are plain words, capitalized and closing on no stop, with no game's word in
// them: no name of a type either game places, no effect's word of either census, and no word whose
// letters join a capital in the game's way
// plain words, speech in curly quotes
const PLAIN = /^[A-Z][A-Za-z' ,“”]*[a-z”]$/;
const LABEL_MAX = 40;
const GAME_WORDS = new Set(
  [
    ...Object.values(data).flatMap((G) =>
      G.levels.flatMap((l) => l.paths.flatMap((p) => p.tlvs.map((t) => t.name))),
    ),
    ...Object.values(CENSUS).flatMap((census) => Object.keys(census.effects)),
  ].map((w) => w.toLowerCase()),
);

// the places a sound is made in where the level decides it, Abe's by its id and a creature's by its
// type and id
const BY_LEVEL = {
  "AO laughs": ["R1", "E1", "L1", "F1", "F2", "F4", "D1", "D2", "D7", "E2"], // his routine's word by the level
  "AO laughs-back-home": ["R2", "R6"],
  "AO Mudokon knocked-back": ["E1", "L1", "F2", "D2"],
  "AO Mudokon knocked-back-in-rupture-farms": ["R1", "R2", "R6"],
  "AO Mudokon falls-dead": ["E1", "L1", "F2", "D2"],
  "AO Mudokon falls-dead-in-rupture-farms": ["R1", "R2", "R6"],
  "AO Mudokon lands-knocked-back": ["R1", "R2", "R6"], // its motion makes it there alone
  "AO Mudokon hits-the-floor-dead": ["R1", "R2", "R6"],
  "AO Slig knocked-back": ["E1", "L1", "F1", "F2", "D1", "D2", "E2"],
  "AO Slig knocked-back-in-rupture-farms": ["R1", "R2"],
  "AO Slig hits-the-floor-knocked-back": ["R1", "R2"],
  "AO elum skids-round": ["F1", "D1"],
  "AO elum knocked-back": ["F1", "D1"],
  "AO Door as-it-opens-or-shuts-with-a-shot": ["R1", "R2"], // the shot its update adds there alone
  "AO FallingItem its-grinders-distant-hum": ["R1", "R2"], // its update's meat there alone
  "AO FallingItem its-grinders-hum": ["R1", "R2"],
  "AO FallingItem as-it-smashes": ["R1", "R2"],
  "AO FallingItem as-it-smashes-out-of-view": ["R1", "R2"],
  "AO knocked-back": ["E1", "L1", "F1", "F2", "F4", "D1", "D2", "D7", "E2"],
  "AO knocked-back-in-the-factory": ["R1", "R2", "R6"],
  "AO lands-knocked-back": ["R1", "R2", "R6"],
  "AO crushed": ["L1", "F2", "D1", "D2", "D7"],
  "AO crushed-in-the-factory": ["R1", "R2"],
  "AO mauled": ["E1", "F2", "F4", "D1", "D2", "D7", "E2"],
  "AO mauled-in-the-factory": ["R2"],
  "AO creatures-vanish": ["R1", "E1", "L1", "F1", "F2", "F4", "D1", "D2", "D7", "E2", "R2"], // none in the board room, Map.cpp:767
  "AE knocked-back": ["MI", "FD", "BA", "BW", "BR"],
  "AE knocked-back-in-the-vaults": [
    "NE",
    "PV",
    "PV ender",
    "SV",
    "SV ender",
    "FD ender",
    "BA ender",
    "BW ender",
    "BM",
  ],
  "AE lands-knocked-back": ["MI", "FD", "BA", "BW", "BR"],
  "AE crushed": ["FD", "BW"],
  "AE crushed-in-a-vault": ["PV", "FD ender"],
  "AE mauled": ["MI", "FD", "BW", "BR"],
  "AE mauled-in-a-vault": ["PV", "PV ender", "SV", "SV ender", "BW ender"],
  "AE says-hello-in-the-mines": ["MI"],
  "AE killed-by-a-fleech": ["BR"],
  "AE killed-by-a-fleech-in-the-vaults": ["NE", "PV", "PV ender", "SV", "SV ender"],
  "AE slapped-to-death": ["MI", "FD", "BA", "BW", "BR"],
  "AE slapped-to-death-in-the-vaults": [
    "NE",
    "PV",
    "SV",
    "SV ender",
    "FD ender",
    "BA ender",
    "BW ender",
    "BM",
  ],
  "AE Mudokon knocked-back": ["MI", "FD", "BA", "BW", "BR"],
  "AE Mudokon knocked-back-in-the-vaults": [
    "NE",
    "PV",
    "SV",
    "SV ender",
    "FD ender",
    "BA ender",
    "BW ender",
    "BM",
  ],
  "AE Mudokon lands-knocked-back": ["MI", "FD", "BA", "BW", "BR"],
  "AE Mudokon knocked-forward": [
    "NE",
    "PV",
    "SV",
    "SV ender",
    "FD ender",
    "BA ender",
    "BW ender",
    "BM",
  ],
  "AE Mudokon knocked-forward-in-the-works": ["MI", "FD", "BA", "BW", "BR"],
  "AE Slig knocked-back": ["MI", "FD", "BA", "BW", "BR"],
  "AE Slig knocked-back-in-the-vaults": [
    "NE",
    "PV",
    "SV",
    "SV ender",
    "FD ender",
    "BA ender",
    "BW ender",
    "BM",
  ],
  "AE Slig killed-by-a-slog": ["MI", "FD", "BA", "BW", "BR"],
  "AE Slig killed-by-a-slog-in-a-vault": [
    "NE",
    "PV",
    "SV",
    "SV ender",
    "FD ender",
    "BA ender",
    "BW ender",
    "BM",
  ],
  "AE Glukkon killed-by-a-slog": ["MI", "FD", "BA", "BW", "BR"],
  "AE Glukkon killed-by-a-slog-outside-the-works": ["FD ender", "BA ender", "BW ender"],
};
// the objects a sound Abe makes with one is made beside, by type and the field a record of it holds,
// or the makers that give it him by where they stand
const BESIDE = {
  "AO picks-up": ["RockSack", "MeatSack", "BoomMachine"],
  "AO throws": ["RockSack", "MeatSack", "BoomMachine"],
  "AO into-a-well": ["WellLocal", "WellExpress"],
  "AO out-of-a-well": ["WellLocal", "WellExpress"],
  "AO touches-a-song-stone": ["BellSongStone"],
  "AO says-oops": ["ElectricWall"],
  "AO leaves-a-stone": ["HandStone"],
  "AO touches-a-hand-stone": ["HandStone", "MovieStone"],
  "AO chant-finds": ["Slig", "SligSpawner", "ChimeLock"],
  "AO takes-over": ["Slig", "SligSpawner", "ChimeLock"],
  "AO power-pulses": ["ability ring", "shrykull"],
  "AO grabs-a-ring": ["PullRingRope"],
  "AO gas-starts": ["DeathClock"],
  "AO gas-chokes": ["DeathClock"],
  "AO gas-last": ["DeathClock"],
  "AO gas-knees": ["DeathClock"],
  "AO gas-falls": ["DeathClock"],
  "AO gas-rests": ["DeathClock"],
  "AO killed-by-a-bat": ["Bat"],
  "AO stung": ["bee swarm"],
  "AO stung-struggling": ["bee swarm"],
  "AO stung-to-death": ["bee swarm"],
  "AO reaches-for-the-elum": ["elum"],
  "AO heaves-onto-the-elum": ["elum"],
  "AO onto-the-elum": ["elum"],
  "AO takes-his-seat": ["elum"],
  "AO settles-on-the-elum": ["elum"],
  "AO swings-off-the-elum": ["elum"],
  "AO heaves-off-the-elum": ["elum"],
  "AO drops-off-the-elum": ["elum"],
  "AO off-the-elum": ["elum"],
  "AE picks-up": ["RockSack", "MeatSack", "BoneBag", "BoomMachine"],
  "AE throws": ["RockSack", "MeatSack", "BoneBag", "BoomMachine"],
  "AE into-a-well": ["LocalWell", "WellExpress"],
  "AE out-of-a-well": ["LocalWell", "WellExpress"],
  "AE leaves-a-stone": ["HandStone"],
  "AE touches-a-hand-stone": ["HandStone", "MovieHandStone"],
  "AE brew-served": [["BrewMachine", { brew_count: [2, 3, 4, 5, 7, 9, 10] }]],
  "AE brew-empty": ["BrewMachine"],
  "AE drinks": [["BrewMachine", { brew_count: [2, 3, 4, 5, 7, 9, 10] }]],
  "AE power-pulses": [
    ["SlapLock", { give_invisibility_power_up: 1 }],
    ["BirdPortal", { portal_type: 2 }],
  ],
  "AE gas-starts": ["GasCountdown"],
  "AE gas-chokes": ["GasCountdown"],
  "AE gas-last": ["GasCountdown"],
  "AE gas-knees": ["GasCountdown"],
  "AE gas-falls": ["GasCountdown"],
  "AE gas-rests": ["GasCountdown"],
  "AE bitten-by-a-fleech": ["Fleech"],
  "AE says-oops": ["ElectricWall"],
  "AE saves-mudokons": ["LevelLoader"],
  "AE says-oops-as-another-dies": ["Mudokon", "Paramite", "Scrab", "ScrabSpawner"],
  "AE giggles-as-a-foe-dies": [
    "Slig",
    "SligSpawner",
    "CrawlingSlig",
    "FlyingSlig",
    "FlyingSligSpawner",
    "Glukkon",
  ],
  "AO says-oops-as-another-dies": ["Mudokon", "RingMudokon", "LiftMudokon"],
  "AE zapped": ["Greeter"],
  "AO hops-into-a-bell": ["BellHammer"],
  "AO leaps-into-a-bell": ["BellHammer"],
  "AE sighs-at-the-sick": [["Mudokon", { emotion: 4 }]],
  "AE Mudokon killed-by-a-rock-or-a-beast": ["FallingItem", "MineCar", "Paramite", "Scrab"],
  "AE Mudokon hurt-by-a-bite": ["Fleech"],
  "AE Mudokon hurt-by-a-bite-other-cry": ["Fleech"],
};

test("soundcards.json: a sound Abe makes with an object is made in the places where the console builds one, and one a level decides in the levels it is made in", () => {
  const made = [];
  const levelledIn = [];
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { sounds }] of Object.entries(types))
      for (const entry of sounds) {
        const key = type === "AbeStart" ? `${game} ${entry.id}` : `${game} ${type} ${entry.id}`;
        const beside = BESIDE[key];
        const levelled = BY_LEVEL[key];
        if (levelled) {
          assert.deepEqual(entry.levels, levelled, key);
          levelledIn.push(key);
        }
        if (!beside) {
          if (!levelled && type === "AbeStart")
            assert.equal(entry.levels, undefined, `${key} is made with no object`);
          continue;
        }
        const keys = new Set(
          beside.flatMap((one) => {
            const [type, record] = [one].flat();
            const maker = CARDS[game][type];
            const places = maker?.stands
              ? maker.sounds.flatMap((made) =>
                  placesOf(data[game].levels, INDEXES[game], type, made, maker.stands),
                )
              : placesOf(data[game].levels, INDEXES[game], type, record && { record });
            return places.map((p) => p.key);
          }),
        );
        assert.deepEqual(new Set(entry.levels), keys, key);
        made.push(key);
      }
  assert.deepEqual(made.sort(), Object.keys(BESIDE).sort());
  assert.deepEqual(levelledIn.sort(), Object.keys(BY_LEVEL).sort());
});

// a Fleech's records that sleep on the ground at a scale: one placed asleep and one that goes to sleep
const slept = (scale) => [
  { asleep: 1, hanging: 0, scale },
  { goes_to_sleep: 1, scale },
];
// the moments a type's routine makes for its records of one kind alone, by a field the census does not
// read, each by the record and the decomp's test of it
const KIND = {
  "AO camera swapper boxes-out": { wipe_effect: 5 }, // Map.cpp:317, CameraSwapper.cpp:312
  "AE camera swapper boxes-out": [{ wipe_effect: 5 }, { camera_swap_effect: 5 }], // Map.cpp:45, Teleporter.cpp:254, CameraSwapper.cpp:289
  "AE BirdPortal opens-on-a-secret": { portal_type: 2 }, // BirdPortal.cpp:879
  "AO Door opens-for-its-hubs": { start_state: 2 }, // Door.cpp:447
  "AE Door opens-for-its-hubs": { door_type: 2 }, // Door.cpp:414
  "AE Glukkon as-it-appears-with-a-laugh": { spawn_switch_id: 153, spawn_type: [0, 1, 2] }, // Glukkon.cpp:2042, 1979
  "AE Paramite as-it-appears": { entrance_type: [2, 3, 4] }, // Paramite.cpp:152
  "AE FlyingSlig says-freeze": { pre_chase_delay: 0 }, // FlyingSlig.cpp:2402
  "AO Slig snores-in": { start_state: 2 }, // Slig.cpp:555
  "AO Slig snores-out": { start_state: 2 }, // Slig.cpp:555
  "AE Slig snores-in": { start_state: 2, scale: 0 }, // Slig.cpp:4695, Sfx.cpp:236
  "AE Slig snores-out": { start_state: 2, scale: 0 }, // Slig.cpp:4695, Sfx.cpp:236
  "AE Slig snores-in-in-the-background": { start_state: 2, scale: 1 }, // Slig.cpp:4695, Sfx.cpp:236
  "AE Slig snores-out-in-the-background": { start_state: 2, scale: 1 }, // Slig.cpp:4695, Sfx.cpp:236
  "AE CrawlingSlig snores-in": { state: [0, 1] }, // CrawlingSlig.cpp:186
  "AE CrawlingSlig snores-out": { state: [0, 1] }, // CrawlingSlig.cpp:186
  "AO Slog snores": { asleep: 1 }, // Slog.cpp:149
  "AO Slog snores-again": { asleep: 1 }, // Slog.cpp:149
  "AE Slog snores": { asleep: 1, scale: 0 }, // Slog.cpp:204, 3090
  "AE Slog snores-again": { asleep: 1, scale: 0 }, // Slog.cpp:204, 3090
  "AE Slog snores-in-the-background": { asleep: 1, scale: 1 }, // Slog.cpp:204, 3090
  "AE Slog snores-again-in-the-background": { asleep: 1, scale: 1 }, // Slog.cpp:204, 3090
  "AE Fleech snores-in": slept(0), // Fleech.cpp:177, 3152, 2076
  "AE Fleech snores-out": slept(0), // Fleech.cpp:177, 3152, 2076
  "AE Fleech snores-in-in-the-background": slept(1), // Fleech.cpp:177, 3152, 2076
  "AE Fleech snores-out-in-the-background": slept(1), // Fleech.cpp:177, 3152, 2076
  "AE Fleech snores-in-hanging": { hanging: 1 }, // Fleech.cpp:168
  "AE Fleech snores-out-hanging": { hanging: 1 }, // Fleech.cpp:168
  "AO WellLocal leaves": { emit_leaves: 1 }, // Well.cpp:70
  "AO WellExpress leaves": { emit_leaves: 1 }, // Well.cpp:70
  "AE LocalWell leaves": { emit_leaves: 1, scale: 0 }, // Well.cpp:184, Leaf.cpp:47
  "AE WellExpress leaves": { emit_leaves: 1, scale: 0 }, // Well.cpp:184, Leaf.cpp:47
  "AE LocalWell leaves-in-the-background": { emit_leaves: 1, scale: 1 }, // Well.cpp:184, Leaf.cpp:47
  "AE WellExpress leaves-in-the-background": { emit_leaves: 1, scale: 1 }, // Well.cpp:184, Leaf.cpp:47
  "AO Door as-it-opens-or-shuts": { start_state: 0, scale: 0 }, // Door.cpp:410
  "AO Door as-one-that-starts-shut-opens-or-shuts": [{ start_state: [1, 2] }, { scale: 1 }], // Door.cpp:410
  "AE SecurityClaw as-it-hums-in-the-background": { scale: 1 }, // SecurityOrb.cpp:284, every claw at it
};

test("soundcards.json: a moment its routine makes for one kind of its type's records alone is offered for those records alone", () => {
  for (const [key, record] of Object.entries(KIND)) {
    const [game, ...words] = key.split(" ");
    const id = words.pop();
    const type = words.join(" ");
    assert.deepEqual(CARDS[game][type].sounds.find((e) => e.id === id).record, record, key);
  }
});

// the moments a type's routine makes at other numbers for its records drawn at half scale, each by its
// entry at full scale, which stands beside its entry in the background, and the decomp's test of it
const BACKGROUND = [
  "AO Slig when-it-is-blown-apart", // Slig.cpp:3779, 5805
  "AO Slig as-it-shoots", // Slig.cpp:3394, 3924
  "AO Slig its-death-smoke", // BaseAnimatedWithPhysicsGameObject.cpp:128
  "AO Slig its-footsteps", // Slig.cpp:234, 274
  "AO Slig turns", // Slig.cpp:234, 274
  "AO Mudokon its-death-smoke", // BaseAnimatedWithPhysicsGameObject.cpp:128
  "AO Mudokon chants-again-crouched", // Mudokon.cpp:2659
  "AO Scrab its-death-smoke", // BaseAnimatedWithPhysicsGameObject.cpp:128
  "AO Scrab walks", // Scrab.cpp:782
  "AO Scrab runs", // Scrab.cpp:782
  "AO Scrab howls", // Scrab.cpp:782
  "AO SecurityOrb as-it-hums", // SecurityOrb.cpp:173
  "AO bullet hits", // Bullet.cpp:152
  "AO bullet ricochets", // Bullet.cpp:63
  "AO bullet whistles-past", // Bullet.cpp:63
  "AO Door as-it-opens-or-shuts-with-a-shot", // Door.cpp:407
  "AE Slig when-it-is-blown-apart", // Slig.cpp:2186, 5359
  "AE Slig as-it-shoots", // Slig.cpp:135, 1775
  "AE Slig its-death-smoke", // BaseAnimatedWithPhysicsGameObject.cpp:570
  "AE Slig its-footsteps", // Sfx.cpp:236
  "AE Slig turns", // Sfx.cpp:236
  "AE Slig reloads", // Sfx.cpp:236
  "AE Slig cocks-its-gun", // Sfx.cpp:236
  "AE Slig snores-in", // Sfx.cpp:236
  "AE Slig snores-out", // Sfx.cpp:236
  "AE Greeter says-hi", // Sfx.cpp:236
  "AE Greeter says-here-boy", // Sfx.cpp:236
  "AE Greeter says-get-him", // Sfx.cpp:236
  "AE Greeter laughs", // Sfx.cpp:236
  "AE Greeter its-laser-stops", // MotionDetector.cpp:485, 510
  "AE FlyingSlig its-propeller", // Sfx.cpp:236
  "AE Slog snores", // Slog.cpp:3090
  "AE Slog snores-again", // Slog.cpp:3090
  "AE Slog raises-its-head", // Slog.cpp:3090
  "AE Slog lowers-its-head", // Slog.cpp:3090
  "AE Slog growls", // Slog.cpp:3090
  "AE Fleech lands", // Fleech.cpp:2076
  "AE Fleech climbs", // Fleech.cpp:2076
  "AE Fleech hoists-itself-up", // Fleech.cpp:2076
  "AE Fleech crawls", // Fleech.cpp:2076
  "AE Fleech cries-on-patrol", // Fleech.cpp:2076
  "AE Fleech snores-in", // Fleech.cpp:2076
  "AE Fleech snores-out", // Fleech.cpp:2076
  "AE Mudokon its-death-smoke", // BaseAnimatedWithPhysicsGameObject.cpp:570
  "AE Slog its-death-smoke", // BaseAnimatedWithPhysicsGameObject.cpp:570
  "AE Glukkon its-death-smoke", // BaseAnimatedWithPhysicsGameObject.cpp:570
  "AE Glukkon its-footsteps", // Glukkon.cpp:2808, 2856
  "AE Paramite its-death-smoke", // BaseAnimatedWithPhysicsGameObject.cpp:570
  "AE Scrab its-death-smoke", // BaseAnimatedWithPhysicsGameObject.cpp:570
  "AE Scrab walks", // Scrab.cpp:3978
  "AE Scrab howls", // Scrab.cpp:3978
  "AE Scrab shrieks", // Scrab.cpp:3978
  "AE Scrab lands-from-a-fall", // Abe.cpp:566, Scrab.cpp:3978
  "AE SecurityOrb as-it-hums", // SecurityOrb.cpp:284
  "AE bullet ricochets", // Bullet.cpp:63
  "AE bullet hits-across", // Bullet.cpp:95
  "AE FallingItem its-distant-rumble", // FallingItem.cpp:233
  "AE FallingItem its-rumble", // FallingItem.cpp:245
  "AE FallingItem as-it-starts-to-fall", // FallingItem.cpp:293
  "AE FallingItem as-it-falls-near-abe", // FallingItem.cpp:311
  "AE FallingItem as-it-lands", // FallingItem.cpp:421
];
// whether an entry, or the one in the background beside it, states a call for an object at half scale
const halved = (game, type, { id }) =>
  CARDS[game][type].sounds.some(
    (e) => [id, `${id}-in-the-background`].includes(e.id) && e.calls.some((call) => call.half),
  );

test("soundcards.json: a moment its routine makes at other numbers for its records at half scale is offered at each scale for the records at that scale alone", () => {
  const scaled = new Set();
  for (const key of BACKGROUND) {
    const [game, ...words] = key.split(" ");
    const id = words.pop();
    const type = words.join(" ");
    for (const [scale, at] of [
      [0, id],
      [1, `${id}-in-the-background`],
    ]) {
      const { record } = CARDS[game][type].sounds.find((e) => e.id === at) ?? {};
      const sets = [record ?? []].flat();
      assert.ok(sets.length && sets.every((set) => set.scale === scale), `${key}: ${at}`);
      scaled.add(`${game} ${type} ${at}`);
    }
  }
  for (const { game, type, entry } of ENTRIES) {
    const key = `${game} ${type} ${entry.id}`;
    if ([entry.record ?? []].flat().some((set) => "scale" in set))
      assert.ok(
        scaled.has(key) || key in KIND || halved(game, type, entry),
        `${key} is held to a scale`,
      );
  }
});

// each moment the level parts into entries by the knock it gives: its entries, and the types it is
// made beside where it is not made wherever its maker stands; between them they name every such place
const BEAST = ["Slog", "Scrab", "Paramite"];
const PARTED = [
  ["AO", "AbeStart", ["knocked-back", "knocked-back-in-the-factory"]],
  ["AO", "AbeStart", ["crushed", "crushed-in-the-factory"], ["FallingItem"]],
  ["AO", "AbeStart", ["mauled", "mauled-in-the-factory"], BEAST],
  ["AO", "Mudokon", ["knocked-back", "knocked-back-in-rupture-farms"]],
  ["AO", "Mudokon", ["falls-dead", "falls-dead-in-rupture-farms"]],
  ["AO", "Slig", ["knocked-back", "knocked-back-in-rupture-farms"]],
  ["AO", "elum", ["knocked-back"]],
  ["AE", "AbeStart", ["knocked-back", "knocked-back-in-the-vaults"]],
  ["AE", "AbeStart", ["crushed", "crushed-in-a-vault"], ["FallingItem"]],
  ["AE", "AbeStart", ["mauled", "mauled-in-a-vault"], BEAST],
  ["AE", "AbeStart", ["killed-by-a-fleech", "killed-by-a-fleech-in-the-vaults"], ["Fleech"]],
  ["AE", "AbeStart", ["slapped-to-death", "slapped-to-death-in-the-vaults"], ["Mudokon"]],
  ["AE", "Mudokon", ["knocked-back", "knocked-back-in-the-vaults"]],
  ["AE", "Mudokon", ["knocked-forward-in-the-works", "knocked-forward"]],
  ["AE", "Slig", ["knocked-back", "knocked-back-in-the-vaults"]],
  ["AE", "Slig", ["killed-by-a-slog", "killed-by-a-slog-in-a-vault"]],
  ["AE", "Glukkon", ["killed-by-a-slog", "killed-by-a-slog-outside-the-works"]],
];

test("soundcards.json: a moment the level parts by its knock names every place it is made in once between its entries, wherever its maker stands, or what it is made beside", () => {
  for (const [game, type, ids, beside] of PARTED) {
    const keys = (t) =>
      placesOf(data[game].levels, INDEXES[game], t, null, CARDS[game][t]?.stands).map((p) => p.key);
    const near = beside && new Set(beside.flatMap(keys));
    const due = keys(type).filter((k) => !near || near.has(k));
    const named = ids.flatMap((id) => CARDS[game][type].sounds.find((e) => e.id === id).levels);
    assert.equal(new Set(named).size, named.length, `${game} ${type} ${ids}: a place named twice`);
    for (const k of due) assert.ok(named.includes(k), `${game} ${type} ${ids}: ${k} named by none`);
  }
});

// the row of Abe's voice table he cries as he is knocked back, which his deaths cry too
const OUCH = { AO: 10, AE: 9 };

test("soundcards.json: a moment of Abe's made with a main table's call in a routine that cries his ouch, a row of his voice table, states the cry", () => {
  const crying = [];
  for (const [game, { AbeStart }] of Object.entries(CARDS))
    for (const entry of AbeStart?.sounds ?? []) {
      const main = entry.calls.filter((call) => call.word === undefined);
      const made = new Set(main.map(({ call }) => call.split("@")[0]));
      const cries = CENSUS[game].calls.some(
        (row) =>
          made.has(row.function) &&
          row.routine === "voice" &&
          [row.word].flat().includes(OUCH[game]),
      );
      if (!cries) continue;
      const cry = entry.calls.find((call) => call.routine === "voice" && call.word === OUCH[game]);
      assert.ok(cry, `${game} ${entry.id}`);
      crying.push(`${game} ${entry.id}`);
    }
  assert.deepEqual(crying, [
    "AO shot",
    "AO crushed",
    "AO crushed-in-the-factory",
    "AO mauled",
    "AO mauled-in-the-factory",
    "AE shot",
    "AE killed-by-a-fleech",
    "AE killed-by-a-fleech-in-the-vaults",
    "AE crushed",
    "AE crushed-in-a-vault",
    "AE mauled",
    "AE mauled-in-a-vault",
  ]);
});

test("soundcards.json: a pitch a record's field holds, or one stepped less what it holds, takes the value the most of the records the console builds of its type hold for its default", () => {
  for (const { game, type, entry } of ENTRIES)
    for (const call of entry.calls.filter((one) => one.pitch?.field ?? one.pitch?.less)) {
      const { field = call.pitch.less, else: common } = call.pitch;
      const counts = new Map();
      for (const lvl of data[game].levels)
        for (const path of lvl.paths.filter((p) => !isDemoPath(p)))
          for (const t of path.tlvs)
            if (
              t.name === type &&
              Number.isInteger(t.fields?.[field]) &&
              !INDEXES[game].unbuilt[type]?.[lvl.short]?.includes(path.id)
            )
              counts.set(t.fields[field], (counts.get(t.fields[field]) ?? 0) + 1);
      const most = Math.max(...counts.values());
      assert.equal(
        counts.get(common),
        most,
        `${game} ${type} "${entry.label}": ${field} ${common}`,
      );
    }
});

test("soundcards.json: labels, groups and makers' names read as plain words with no game's word, a label opening on what happens, a type's labels and ids each its own", () => {
  for (const [game, types] of Object.entries(CARDS))
    for (const [type, { name, sounds }] of Object.entries(types)) {
      for (const { label } of sounds)
        assert.doesNotMatch(label, /^(As|When) /, `${game} ${type} "${label}"`);
      for (const { label, group } of [...sounds, ...(name ? [{ label: name, group: name }] : [])])
        for (const words of [label, group]) {
          const where = `${game} ${type} "${words}"`;
          assert.match(words, PLAIN, where);
          assert.match(
            words.replace(/“[^“”]+”/g, "speech"),
            /^[^“”]*$/,
            `${where}: quotes unpaired`,
          );
          assert.ok(!/ {2}/.test(words), `${where}: a double space`);
          for (const one of words.split(" "))
            assert.ok(
              !GAME_WORDS.has(one.toLowerCase()) && !/[a-z][A-Z]|[A-Z]{2}/.test(one),
              `${where}: ${one} is the game's word`,
            );
          assert.ok(words.length <= LABEL_MAX, where);
        }
      for (const key of ["label", "id"]) {
        const held = sounds.map((e) => e[key]);
        assert.equal(new Set(held).size, held.length, `${game} ${type} ${key}s`);
      }
    }
});

// the calls, each with its word, of every entry of a card that quotes the same words as another of
// the card, so that two such entries' calls swapped fail
const SAID_AT = {
  "AO Mudokon says-hello": ["0c407859eb77@208 3"],
  "AO Mudokon says-hello-back": ["0c407859eb77@2888 3"],
  "AO Slig falls-to-its-death": ["63b7433834e3@84 10"],
  "AO Slig hits-the-bottom-of-a-pit": [
    "63b7433834e3@268 10",
    "63b7433834e3@268 10",
    "63b7433834e3@268 10",
    "63b7433834e3@308",
  ],
  "AO Slig cries-help": ["e4d3f290d589@1280 10"],
  "AO Slig cries-help-taken-over": ["3efb4228850b@72 10"],
  "AO Slig says-hi": ["e4d3f290d589@1004 0"],
  "AO Slig says-hi-taken-over": ["3efb4228850b@320 0"],
  "AO AbeStart says-oops": ["0d06fc5d9f93@3064 16"],
  "AO AbeStart says-oops-as-another-dies": ["c83a8013a4a1@1532 16"],
  "AO MenuController hello": ["013501a1f9d2@44 3"],
  "AO MenuController page-hello": ["e18b4f4d0a64@1208 3"],
  "AO MenuController follow-me": ["e509b0b80888@388 4"],
  "AO MenuController page-follow-me": ["e18b4f4d0a64@1040 4"],
  "AO RingMudokon says-okay-to-the-password": ["814ef93d9866@640 13"],
  "AO RingMudokon says-okay-to-the-song": ["ecea0e6ebb44@980 13"],
  "AE AbeStart says-hello": ["02c013e975b9@400 3"],
  "AE AbeStart says-hello-in-the-mines": ["5c5a2b779055@1564 3"],
  "AE AbeStart says-hello-happy": ["02c013e975b9@400 19"],
  "AE AbeStart says-hello-sad": ["02c013e975b9@400 20"],
  "AE AbeStart says-oops": ["30de72a23014@3616 14"],
  "AE AbeStart says-oops-as-another-dies": ["5c5a2b779055@1564 14"],
  "AE CrawlingSlig cries-help": ["0e1ec0e363b9@628 10"],
  "AE Mudokon greets-sadly": ["c41b2b4505d4@596 20"],
  "AE Mudokon greets-wired": ["c41b2b4505d4@596 19"],
  "AE Greeter says-hi": ["ec4d432544ad@144 0"],
  "AE Greeter says-hi-in-the-background": ["ec4d432544ad@144 0"],
  "AE Greeter says-here-boy": ["ec4d432544ad@144 1"],
  "AE Greeter says-here-boy-in-the-background": ["ec4d432544ad@144 1"],
  "AE Greeter says-get-him": ["ec4d432544ad@144 2"],
  "AE Greeter says-get-him-in-the-background": ["ec4d432544ad@144 2"],
  "AE FlyingSlig says-freeze": ["000a9fd02553@68 8"],
  "AE FlyingSlig says-freeze-and-waits": ["02b8b6047f58@364 8"],
  "AE FlyingSlig cries-help-panicking": ["02b8b6047f58@364 10"],
  "AE FlyingSlig cries-help-taken-over": ["eaffc84417f3@28 10"],
  "AE FlyingSlig says-hi-as-it-is-taken-over": ["02b8b6047f58@364 0"],
  "AE FlyingSlig says-hi-taken-over": ["02b8b6047f58@364 0"],
  "AE FlyingSlig says-here-boy": ["e49e3b2a9f74@692 1"],
  "AE FlyingSlig says-here-boy-taken-over": ["02b8b6047f58@364 1"],
  "AE CrawlingSlig cries-help-panicking": ["58422f6c544c@128 10"],
  "AE CrawlingSlig hits-the-bottom-of-a-pit": [
    "9ac56bd1bcef@1176 10",
    "9ac56bd1bcef@1176 10",
    "9ac56bd1bcef@1176 10",
    "9ac56bd1bcef@1216",
  ],
  "AE Glukkon says-hey-slapped": ["5dc7b228e15d@1448 0"],
  "AE Glukkon says-hey": ["47f241a1f6d6@224 0"],
  "AE Glukkon cries-help-slapped": ["4e35bdeccf06@848 6"],
  "AE Glukkon cries-help-panicking": ["47f241a1f6d6@224 6"],
  "AE Slig falls-to-its-death": ["8014bee635fc@84 10"],
  "AE Slig hits-the-bottom-of-a-pit": [
    "8014bee635fc@272 10",
    "8014bee635fc@272 10",
    "8014bee635fc@272 10",
    "8014bee635fc@312",
  ],
  "AE Slig cries-help": ["ac25aec98bbc@520 10"],
  "AE Slig cries-help-taken-over": ["ee315a6ce01e@72 10"],
  "AE Slig says-hi": ["ac25aec98bbc@520 0"],
  "AE Slig says-hi-taken-over": ["ee315a6ce01e@320 0"],
};

// a Fleech's snores by the motion whose routine makes each, the hanging one's resetting its tongue as
// a motion waits where the other's makes no call
const SNORED_IN = {
  "AE Fleech snores-in": ["d8acf6cf3339@92"], // asleep on the ground, Fleech.cpp:532, NE.OVL 0x800ad780
  "AE Fleech snores-out": ["d8acf6cf3339@148"], // asleep on the ground, Fleech.cpp:532, NE.OVL 0x800ad780
  "AE Fleech snores-in-hanging": ["4113bb2f8cfa@104"], // hanging, Fleech.cpp:1118, NE.OVL 0x800adb08
  "AE Fleech snores-out-hanging": ["4113bb2f8cfa@160"], // hanging, Fleech.cpp:1118, NE.OVL 0x800adb08
};

test("soundcards.json: a Fleech's snore names the call of the motion it is made in, asleep on the ground or hanging", () => {
  for (const [key, calls] of Object.entries(SNORED_IN)) {
    const [game, type, id] = key.split(" ");
    const entry = CARDS[game][type].sounds.find((e) => e.id === id);
    assert.deepEqual(
      entry.calls.map(({ call }) => call),
      calls,
      key,
    );
  }
});

test("soundcards.json: a sound that says words of the game's speech quotes them in its label, and quotes no others, two of a card that quote the same words each its own calls", () => {
  const alike = new Map();
  for (const { game, type, entry } of ENTRIES) {
    const said = entry.calls.flatMap(effectsOf).flatMap((effect) => SPOKEN[game][effect] ?? []);
    const quoted = [...entry.label.matchAll(/“([^“”]+)”/g)].map((match) => match[1]);
    assert.deepEqual(new Set(quoted), new Set(said), `${game} ${type} "${entry.label}"`);
    const words = `${game} ${type} ${[...new Set(quoted)].sort()}`;
    if (quoted.length)
      alike.set(words, [...(alike.get(words) ?? []), `${game} ${type} ${entry.id}`]);
  }
  const pinned = [...alike.values()].filter((keys) => keys.length > 1).flat();
  assert.deepEqual(pinned.sort(), Object.keys(SAID_AT).sort());
  for (const { game, type, entry } of ENTRIES) {
    const key = `${game} ${type} ${entry.id}`;
    if (!SAID_AT[key]) continue;
    const at = entry.calls.map(
      ({ call, word }) => call + (word === undefined ? "" : ` ${JSON.stringify(word)}`),
    );
    assert.deepEqual(at, SAID_AT[key], key);
  }
});

test("soundcards: a card's summary counts the type's sounds in the game in hand, or says none plays on a release, and its lines say why nothing plays and that its files are coming", () => {
  assert.equal(soundsSummary(2, "Oddysee"), "Sounds · 2 in Oddysee");
  assert.equal(soundsSummary(1, "Exoddus", null), "Sounds · 1 in Exoddus");
  assert.equal(soundsSummary(2, "Oddysee", "Europe"), "Sounds · none on Europe");
  assert.deepEqual(UNPLAYED, {
    mute: "This browser plays no sound.",
    offline: "This sound isn't on this device yet. It plays once you're back online.",
    away: "These sounds aren't on this device yet. They list once you're back online.",
    unheld: "These sounds aren't on this device yet. They play once you're back online.",
    unloaded: "This sound did not load. Press it again to try again.",
    unfiled: "This sound did not load. Press it to try again.",
    undrawable: "This sound cannot be played.",
    updated: "The map has been updated. Reload the page to hear its sounds.",
    released: "Sounds play on the release the map is built on.",
  });
  assert.equal(unlisted("card"), "These sounds did not load. Open the card again to try again.");
  assert.equal(unlisted("list"), "These sounds did not load. Open the list again to try again.");
  assert.equal(unlisted("search"), "These sounds did not load. Search again to try again.");
  assert.equal(LOADING, "Loading sounds…");
  assert.equal(KEEP, "“Keep the map on this device” in Settings keeps the sounds you play.");
  assert.equal(STORE, "Downloading the game in Settings keeps all its sounds.");
});
