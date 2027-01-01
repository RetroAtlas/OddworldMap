import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveEffects } from "../../public/js/engine/givenoff.js";
import { resolveRecord, resolveSounds } from "../../public/js/engine/motion.js";
import { IDLE_ANIMS, WORK_ANIMS, anim, creature, segments, worker, world } from "./creatures.js";
import { AE_GEOMETRY, AO_GEOMETRY } from "./fixtures.js";

// dice that always roll zero: the shortest timer of every range, and a sad or
// angry worker stands up at every break
const ZERO_DICE = { anims: WORK_ANIMS, dice: new Array(256).fill(0) };

const shownAt = (r, set, tick) => {
  const s = resolveRecord(r, set, tick);
  return `${s.name.replace(/^[A-Za-z]+_/, "")}:${s.frame}${s.flip ? "<" : ""}`;
};

test("work: an Exoddus scrubber scrubs while its timer runs, idles a tick between scrubs, then breaks", () => {
  const r = worker("scrub");
  // the first timer is 15 ticks: one scrub, one tick of idle, a second scrub,
  // then the 15-tick break; the next bursts run 35 ticks, four scrubs each
  assert.deepEqual(segments(r, ZERO_DICE, 1, 99), [
    "CrouchScrub 1-10",
    "CrouchIdle 11-11",
    "CrouchScrub 12-21",
    "CrouchIdle 22-38",
    "CrouchScrub 39-48",
    "CrouchIdle 49-49",
    "CrouchScrub 50-59",
    "CrouchIdle 60-60",
    "CrouchScrub 61-70",
    "CrouchIdle 71-71",
    "CrouchScrub 72-81",
    "CrouchIdle 82-98",
    "CrouchScrub 99-99",
  ]);
  // a scrub runs its ten frames a tick each; the idle holds each of its five four ticks
  assert.equal(shownAt(r, ZERO_DICE, 21), "CrouchScrub:9");
  assert.equal(shownAt(r, ZERO_DICE, 22), "CrouchIdle:0");
  assert.equal(shownAt(r, ZERO_DICE, 38), "CrouchIdle:4");
  assert.equal(shownAt(r, ZERO_DICE, 0), "CrouchScrub:0");
});

test("work: a scrubber turns on a break once its turn timer has run, and faces the other way after", () => {
  const r = worker("scrub");
  const segs = segments(r, ZERO_DICE, 1, 600);
  const turn = segs.findIndex((s) => s.startsWith("CrouchTurn"));
  assert.ok(turn > 0, segs.join(", "));
  const [, from, to] = segs[turn].match(/(\d+)-(\d+)/).map(Number);
  assert.equal(to - from + 1, 8, "eight frames a tick each");
  assert.ok(segs[turn - 1].startsWith("CrouchIdle") && segs[turn + 1].startsWith("CrouchIdle"));
  assert.equal(resolveRecord(r, ZERO_DICE, from - 1).flip, false);
  assert.equal(resolveRecord(r, ZERO_DICE, to).flip, false, "the flip lands with the idle");
  assert.equal(resolveRecord(r, ZERO_DICE, to + 1).flip, true);
  assert.ok(from > 240, "no sooner than the turn timer");
});

test("work: Oddysee's crouched scrubber scrubs once, turns at its first break, then settles into bursts", () => {
  assert.deepEqual(segments(worker("crouchscrub"), ZERO_DICE, 1, 88), [
    "CrouchScrub 1-10",
    "CrouchIdle 11-12",
    "CrouchTurn 13-20",
    "CrouchIdle 21-27",
    "CrouchScrub 28-37",
    "CrouchIdle 38-38",
    "CrouchScrub 39-48",
    "CrouchIdle 49-49",
    "CrouchScrub 50-59",
    "CrouchIdle 60-60",
    "CrouchScrub 61-70",
    "CrouchIdle 71-87",
    "CrouchScrub 88-88",
  ]);
});

test("work: a chiseller finishes its loop before the one-tick stop, idles, and starts again", () => {
  assert.deepEqual(segments(worker("chisel"), ZERO_DICE, 1, 112), [
    "Chisel 1-36",
    "StopChisel 37-37",
    "CrouchIdle 38-74",
    "StartChisel 75-75",
    "Chisel 76-110",
    "StopChisel 111-111",
    "CrouchIdle 112-112",
  ]);
});

test("work: Oddysee's standing scrubber pauses through its transitions and resumes", () => {
  const segs = segments(worker("standscrub"), ZERO_DICE, 1, 200);
  assert.equal(segs[0], "StandScrubLoop 1-40", "the loop ends at its last frame, not at the timer");
  assert.equal(segs[1], "StandScrubLoopToPause 41-45");
  assert.ok(segs[2].startsWith("StandScrubPause 46-"), segs[2]);
  assert.ok(segs[3].startsWith("StandScrubPauseToLoop"), segs[3]);
  assert.equal(
    segs[3]
      .match(/(\d+)-(\d+)/)
      .slice(1)
      .reduce((a, b) => b - a + 1),
    1,
    "one tick",
  );
  assert.ok(segs[4].startsWith("StandScrubLoop"), segs[4]);
});

test("work: a sad worker stands at a break, sighs in its mood's palette and goes back to work", () => {
  // the chiseller rises at once and holds the rest of its ten ticks standing;
  // back in its crouch it takes its next break at once, where zeros stand it again
  assert.deepEqual(segments(worker("chisel", "sad"), ZERO_DICE, 36, 76), [
    "Chisel 36-36",
    "StopChisel 37-37",
    "CrouchIdle 38-38",
    "CrouchToStand 39-44",
    "Idle 45-49",
    "SpeakFart@SadMud 50-62",
    "Idle 63-63",
    "StandToCrouch 64-74",
    "CrouchIdle 75-75",
    "CrouchToStand 76-76",
  ]);
  // the scrubber holds its ten ticks crouched before it rises, and returns to its break
  assert.deepEqual(segments(worker("scrub", "sad"), ZERO_DICE, 22, 82), [
    "CrouchIdle 22-49",
    "CrouchToStand 50-55",
    "Idle 56-56",
    "SpeakFart@SadMud 57-69",
    "Idle 70-70",
    "StandToCrouch 71-81",
    "CrouchIdle 82-82",
  ]);
  // the mood's palette speaks under the engine's flat grey, the worker's own tint either side
  const rgbAt = (t) => resolveRecord(worker("scrub", "sad"), ZERO_DICE, t).rgb;
  assert.deepEqual(
    [rgbAt(56), rgbAt(57), rgbAt(69), rgbAt(70)],
    [
      [87, 103, 67],
      [63, 63, 63],
      [63, 63, 63],
      [87, 103, 67],
    ],
  );
});

test("work: an angry worker stands at a break, has its say and goes back to its job", () => {
  assert.deepEqual(segments(worker("scrub", "angry"), ZERO_DICE, 50, 97), [
    "CrouchToStand 50-55",
    "Idle 56-58",
    "Speak3@AngryMud 59-71",
    "Idle 72-72",
    "StandToCrouch 73-83",
    "CrouchIdle 84-85",
    "CrouchScrub 86-95",
    "CrouchIdle 96-96",
    "CrouchScrub 97-97",
  ]);
  // a chiseller goes back down into its chiselling
  assert.deepEqual(segments(worker("chisel", "angry"), ZERO_DICE, 64, 80), [
    "Speak3@AngryMud 64-64",
    "Idle 65-65",
    "StandToCrouch 66-76",
    "CrouchIdle 77-77",
    "StartChisel 78-78",
    "Chisel 79-80",
  ]);
});

test("work: a sad worker sighs on the update that starts its sigh and an angry one says its line on the update that starts its line, each at the one volume its voice routine plays the row at and its record's voice pitch, one of none changing no voice, and neither at half scale nor in no mood", () => {
  const spoken = (r) => {
    const out = [];
    for (let T = 1; T <= 110; T++)
      for (const s of resolveSounds(r, ZERO_DICE, T)?.shots ?? [])
        if (s.tick === T && s.effect.startsWith("voice/"))
          out.push([T, s.effect, s.volume, s.pitch, s.half ?? false]);
    return out;
  };
  const sighs = (ticks, pitch) => ticks.map((T) => [T, "voice/28", 90, pitch, false]);
  assert.deepEqual(spoken(worker("scrub", "sad", 666)), sighs([57, 101], 666));
  assert.deepEqual(spoken(worker("chisel", "sad", -600)), sighs([50, 87], -600));
  assert.deepEqual(spoken(worker("scrub", "sad")), sighs([57, 101], null));
  assert.deepEqual(spoken(worker("scrub", "angry", 430)), [[59, "voice/5", 127, 430, false]]);
  assert.deepEqual(spoken(worker("chisel", "angry", 0)), [[52, "voice/5", 127, null, false]]);
  const behind = (mood) => spoken({ ...worker("scrub", mood, 666), scale: 0.5 });
  assert.deepEqual(behind("sad"), [
    [57, "voice/28", 60, 666, true],
    [101, "voice/28", 60, 666, true],
  ]);
  assert.deepEqual(behind("angry"), [[59, "voice/5", 84, 666, true]]);
  assert.deepEqual(spoken(worker("scrub", null, 666)), []);
});

test("work: the dice are the table walked from the seed, so two seeds give two rhythms and a tick asked twice agrees", () => {
  const dice = Array.from({ length: 256 }, (_, i) => (i * 97 + 13) & 255);
  const set = { anims: WORK_ANIMS, dice };
  const a = { ...worker("scrub"), cycle: { kind: "brain", brain: "scrub", seed: 3, emo: false } };
  const b = { ...worker("scrub"), cycle: { kind: "brain", brain: "scrub", seed: 90, emo: false } };
  assert.notDeepEqual(segments(a, set, 1, 400), segments(b, set, 1, 400));
  const once = segments(a, set, 1, 400);
  resolveRecord(a, set, 2000);
  assert.deepEqual(
    segments(a, set, 1, 400),
    once,
    "stepping back restarts the brain and lands the same",
  );
});

const dice = (v) => ({ anims: IDLE_ANIMS, dice: new Array(256).fill(v) });

const slog = (game, scale = 1) => {
  const r = creature("Slog_Idle", "slog");
  return { ...r, scale, cycle: { ...r.cycle, game } };
};
const woofing = (...at) => {
  const table = new Array(256).fill(7);
  for (const i of at) table[i] = 0;
  return { anims: IDLE_ANIMS, dice: table };
};

test("brain: an awake slog growls and scratches on timers its first idle update finds long past, Exoddus's on its first update, its constructor having run the brain's first state", () => {
  // sevens never land the one-in-64 woof; the growl timer takes 7 + 60, the scratch 7 + 120
  assert.deepEqual(segments(slog("AO"), dice(7), 1, 139), [
    "Idle 1-1",
    "Growl 2-8",
    "Idle 9-9",
    "Scratch 10-29",
    "Idle 30-69",
    "Growl 70-76",
    "Idle 77-137",
    "Growl 138-139",
  ]);
  assert.deepEqual(segments(slog("AE"), dice(7), 1, 139), [
    "Growl 1-7",
    "Idle 8-8",
    "Scratch 9-28",
    "Idle 29-68",
    "Growl 69-75",
    "Idle 76-136",
    "Growl 137-139",
  ]);
  // a growl's wait of 31 + 60 and a scratch's of 0 + 120 come due apart, and no 32 lands a woof
  const table = new Array(256).fill(32);
  table[0] = table[2] = 31;
  assert.deepEqual(segments(slog("AO"), { anims: IDLE_ANIMS, dice: table }, 1, 140), [
    "Idle 1-1",
    "Growl 2-8",
    "Idle 9-9",
    "Scratch 10-29",
    "Idle 30-93",
    "Growl 94-100",
    "Idle 101-130",
    "Scratch 131-140",
  ]);
});

test("brain: a slog's growl after a woof stops on its fourth frame, a dozen ticks more in Oddysee and one in Exoddus, and the timer it leaves brings the next growl", () => {
  // zero dice woof every idle tick, so the growl never comes: the head goes up and up
  assert.deepEqual(segments(slog("AO"), dice(0), 1, 16), [
    "Idle 1-1",
    "MoveHeadUpwards 2-8",
    "Idle 9-9",
    "MoveHeadUpwards 10-16",
  ]);
  assert.deepEqual(segments(slog("AE"), dice(0), 1, 16), [
    "MoveHeadUpwards 1-7",
    "Idle 8-8",
    "MoveHeadUpwards 9-15",
    "Idle 16-16",
  ]);
  // one woof, then sevens: the growl that follows it stops
  const set = woofing(0);
  const ao = slog("AO");
  assert.deepEqual(segments(ao, set, 1, 60), [
    "Idle 1-1",
    "MoveHeadUpwards 2-8",
    "Idle 9-9",
    "Growl 10-29",
    "Idle 30-30",
    "Growl 31-37",
    "Idle 38-38",
    "Scratch 39-58",
    "Idle 59-60",
  ]);
  assert.deepEqual(
    [12, 13, 26, 27].map((t) => resolveRecord(ao, set, t).frame),
    [2, 3, 3, 4],
  );
  const ae = slog("AE");
  assert.deepEqual(segments(ae, set, 1, 60), [
    "MoveHeadUpwards 1-7",
    "Idle 8-8",
    "Growl 9-16",
    "Idle 17-17",
    "Scratch 18-37",
    "Idle 38-38",
    "Growl 39-45",
    "Idle 46-60",
  ]);
  assert.deepEqual(
    [11, 12, 13, 14].map((t) => resolveRecord(ae, set, t).frame),
    [2, 3, 3, 4],
  );
});

test("brain: a slog's growl set after a woof as its idle stands on its fourth frame is held ahead of its first", () => {
  // sevens with one woof: the growl timer runs out on the second tick the idle shows that frame
  const set = woofing(29);
  const ao = slog("AO");
  assert.deepEqual(segments(ao, set, 60, 100), [
    "Idle 60-69",
    "Growl 70-89",
    "Idle 90-90",
    "Growl 91-97",
    "Idle 98-100",
  ]);
  assert.deepEqual(
    [83, 84].map((t) => resolveRecord(ao, set, t).frame),
    [0, 1],
  );
  const ae = slog("AE");
  assert.deepEqual(segments(ae, set, 60, 100), [
    "Idle 60-68",
    "Growl 69-76",
    "Idle 77-81",
    "Growl 82-88",
    "Idle 89-100",
  ]);
  assert.deepEqual(
    [70, 71].map((t) => resolveRecord(ae, set, t).frame),
    [0, 1],
  );
});

test("brain: Oddysee's slog spends a byte of its own dice as its head comes back down, and Exoddus's none", () => {
  // the second woof stands where Oddysee's return to idle takes it and Exoddus's next update reads it
  const set = woofing(0, 8);
  assert.deepEqual(segments(slog("AO"), set, 1, 30), [
    "Idle 1-1",
    "MoveHeadUpwards 2-8",
    "Idle 9-9",
    "Growl 10-29",
    "Idle 30-30",
  ]);
  assert.deepEqual(segments(slog("AE"), set, 1, 17), [
    "MoveHeadUpwards 1-7",
    "Idle 8-8",
    "MoveHeadUpwards 9-15",
    "Idle 16-16",
    "Growl 17-17",
  ]);
  // and a woof one byte on is the one Oddysee's next update reads
  assert.deepEqual(segments(slog("AO"), woofing(0, 9), 1, 16), [
    "Idle 1-1",
    "MoveHeadUpwards 2-8",
    "Idle 9-9",
    "MoveHeadUpwards 10-16",
  ]);
});

test("brain: an awake slog barks on each update that finds a head-raise on its first frame, growls as its head comes down on a roll under thirty and on the frame the growl after a bark stops on, at the sides its class's routine plays each at, Exoddus's in the background at the pitch the routine raises it to", () => {
  const asked = (r, set, ticks) => {
    const out = [];
    for (let T = 1; T <= ticks; T++)
      for (const s of resolveSounds(r, set, T)?.shots ?? [])
        if (s.tick === T && s.sides) out.push([T, s.effect, s.sides, s.pitch, s.half ?? false]);
    return out;
  };
  // a woof at once: Oddysee's update sets the head-raise as the idle stands on its first frame
  const front = [
    [2, "slog/2", [100, 100], -249, false],
    [3, "slog/2", [100, 100], -256, false],
    [9, "slog/4", [50, 50], null, false],
    [14, "slog/3", [60, 60], null, false],
  ];
  assert.deepEqual(asked(slog("AO"), woofing(0), 60), front);
  assert.deepEqual(asked(slog("AO", 0.5), woofing(0), 60), front);
  // and Exoddus's first update sets it ahead of the idle's first frame
  assert.deepEqual(asked(slog("AE"), woofing(0), 60), [
    [2, "slog/2", [100, 100], -249, false],
    [8, "slog/4", [50, 50], null, false],
    [13, "slog/3", [60, 60], null, false],
  ]);
  assert.deepEqual(asked(slog("AE", 0.5), woofing(0), 60), [
    [2, "slog/2", [100, 100], 1275, true],
    [8, "slog/4", [50, 50], 1524, true],
    [13, "slog/3", [60, 60], 1524, true],
  ]);
  // a later woof, its head down on a byte that rolls 29 of 0 to 100 and one that rolls 30, and its
  // growl held ahead of its first frame
  const rolling = (roll) => {
    const set = woofing(29);
    set.dice[2] = roll;
    return set;
  };
  assert.deepEqual(asked(slog("AO"), rolling(130), 100), [
    [31, "slog/2", [100, 100], -256, false],
    [32, "slog/2", [100, 100], -380, false],
    [38, "slog/4", [50, 50], null, false],
    [70, "slog/3", [60, 60], null, false],
  ]);
  assert.deepEqual(asked(slog("AO"), rolling(131), 100), [
    [31, "slog/2", [100, 100], -256, false],
    [32, "slog/2", [100, 100], -381, false],
    [70, "slog/3", [60, 60], null, false],
  ]);
});

test("brain: an awake slog's scratch calls the sequence's player on each update that finds its animation on its fifth frame, for one play started over where it still plays: once a scratch, once more on the update that sets one as the idle stands on its fifth, and never where one set on the idle's last ends at once", () => {
  // the ticks a slog calls on
  const scratched = (r, set, ticks) => {
    const out = [];
    for (let T = 1; T <= ticks; T++)
      for (const s of resolveSounds(r, set, T)?.shots ?? [])
        if (s.tick === T && s.repeat !== undefined) {
          assert.deepEqual(s, { effect: "seq/SSCRATCH", tick: T, repeat: 1, restart: 1 });
          out.push(T);
        }
    return out.join(" ");
  };
  // sevens set the first scratch as the idle stands on its first frame
  assert.equal(scratched(slog("AO"), dice(7), 130), "15");
  assert.equal(scratched(slog("AE"), dice(7), 130), "14");
  assert.equal(scratched(slog("AE", 0.5), dice(7), 130), "14");
  // a second scratch due so many updates on, the idle then thirty updates old and more
  const due = (wait) => {
    const table = new Array(256).fill(32);
    table[0] = table[2] = 31;
    table[1] = 32 + wait;
    return { anims: IDLE_ANIMS, dice: table };
  };
  // on the idle's fourth frame, on either update of its fifth, on either of its last, on its first
  assert.deepEqual(
    [2, 3, 4, 5, 6, 7].map((wait) => scratched(slog("AO"), due(wait), 175)),
    ["15 138", "15 134 139", "15 135 140", "15", "15", "15 143"],
  );
  assert.deepEqual(
    [2, 3, 4, 5, 6, 7].map((wait) => scratched(slog("AE"), due(wait), 175)),
    ["14 137", "14 133 138", "14 134 139", "14", "14", "14 142"],
  );
  assert.deepEqual(segments(slog("AO"), due(3), 101, 175), [
    "Idle 101-133",
    "Scratch 134-153",
    "Idle 154-175",
  ]);
  assert.deepEqual(segments(slog("AO"), due(5), 101, 175), ["Idle 101-175"]);
});

test("brain: Oddysee's slog pants on every update that runs its idle with its point in the camera, by a call of the sequence's player for one play that lets one still playing be, and neither one out of the camera nor Exoddus's calls", () => {
  // the ticks a slog calls on, a run of them as its two ends
  const panted = (r, ticks) => {
    const runs = [];
    for (let T = 1; T <= ticks; T++)
      for (const s of resolveSounds(r, dice(7), T)?.shots ?? [])
        if (s.tick === T && s.effect === "seq/PANTING") {
          assert.deepEqual(s, { effect: "seq/PANTING", tick: T, repeat: 1, restart: 0 });
          if (runs.at(-1)?.[1] === T - 1) runs.at(-1)[1] = T;
          else runs.push([T, T]);
        }
    return runs.map(([from, to]) => (from === to ? `${from}` : `${from}-${to}`)).join(" ");
  };
  const placed = (r, seen) => ({ ...r, cycle: { ...r.cycle, p: { seen } } });
  // the update a growl or a scratch is set on runs it, and so does the one it ends on
  assert.equal(panted(placed(slog("AO"), true), 100), "1 31-69 78-100");
  assert.equal(panted(placed(slog("AO"), false), 100), "");
  assert.equal(panted(placed(slog("AE"), true), 100), "");
});

const paramite = (game, scale = 1, x = 0, cam = 0) => {
  const r = creature("Paramite_Idle", "paramite");
  const w = world(game, [], [], { x, y: 0 }, scale === 0.5, cam);
  return { ...r, x, scale, cycle: { ...r.cycle, game, world: w } };
};

test("brain: a patrolling paramite waits, then turns or draws a hiss, and waits again", () => {
  // zero dice: the shortest wait, and a roll under six draws the hiss
  const r = paramite("AE");
  assert.deepEqual(segments(r, dice(0), 1, 105), [
    "Idle 1-46",
    "GameSpeakBegin 47-54",
    "PreHiss 55-59",
    "GameSpeakEnd 60-67",
    "Idle 68-104",
    "GameSpeakBegin 105-105",
  ]);
  // sevens turn instead, flipping at the turn's last frame
  const t = paramite("AO");
  assert.deepEqual(segments(t, dice(7), 1, 61), ["Idle 1-53", "Turn 54-60", "Idle 61-61"]);
  assert.equal(resolveRecord(t, dice(7), 60).flip, false);
  assert.equal(resolveRecord(t, dice(7), 61).flip, true);
});

test("brain: a paramite sounds its turn once, on the first update that finds the turn's first frame, at the two sides and the pitch its class's routine plays it at, one of Exoddus's at half scale at two thirds of them", () => {
  const asked = (r) => {
    const out = [];
    for (let T = 1; T <= 160; T++)
      for (const s of resolveSounds(r, dice(7), T)?.shots ?? [])
        if (s.tick === T) out.push([T, s.effect, s.sides, s.pitch, s.half ?? false]);
    return out;
  };
  const turns = [55, 114].map((T) => [T, "paramite/4", [40, 40], -520, false]);
  assert.deepEqual(asked(paramite("AO")), turns);
  assert.deepEqual(asked(paramite("AE")), turns);
  assert.deepEqual(asked(paramite("AO", 0.5)), turns);
  assert.deepEqual(
    asked(paramite("AE", 0.5)),
    [55, 114].map((T) => [T, "paramite/4", [26, 26], -520, true]),
  );
  assert.deepEqual(segments(paramite("AE", 0.5), dice(7), 1, 61), [
    "Idle 1-53",
    "Turn 54-60",
    "Idle 61-61",
  ]);
});

test("brain: a paramite pants on every update that finds its point in the camera as the update before left it, whatever its motion, by a call of the sequence's player for one play that lets one still playing be, and one with no brain where the rule found its point there", () => {
  // the ticks a record calls on, a run of them as its two ends
  const panted = (r, set, ticks) => {
    const runs = [];
    for (let T = 1; T <= ticks; T++)
      for (const s of resolveSounds(r, set, T)?.shots ?? [])
        if (s.tick === T && s.effect === "seq/PARAPANT") {
          assert.deepEqual(s, { effect: "seq/PARAPANT", tick: T, repeat: 1, restart: 0 });
          if (runs.at(-1)?.[1] === T - 1) runs.at(-1)[1] = T;
          else runs.push([T, T]);
        }
    return runs.map(([from, to]) => (from === to ? `${from}` : `${from}-${to}`)).join(" ");
  };
  // one on patrol at a point of its world, handed its game's geometry
  const placed = (game, x, y) => {
    const r = paramite(game, 1, x);
    const geo = game === "AO" ? AO_GEOMETRY : AE_GEOMETRY;
    const w = { ...r.cycle.world, spawn: { x, y } };
    return { ...r, cycle: { ...r.cycle, world: w, p: { geo } } };
  };
  // Oddysee's window lies from 256 to 624 across its cell and from 120 to 360 down it
  assert.equal(panted(placed("AO", 483, 240), dice(7), 100), "1-100");
  assert.equal(panted(placed("AO", 483, 119), dice(7), 100), "");
  assert.equal(panted(placed("AO", 700, 240), dice(7), 100), "");
  // one built two units past its window, which update 61, its turn's last, stands on its grid at 615
  assert.equal(panted(placed("AO", 626, 240), dice(7), 100), "62-100");
  assert.equal(panted(placed("AE", 1230, 0), dice(7), 100), "1-100");
  assert.equal(panted(placed("AE", 1230, 241), dice(7), 100), "");
  assert.equal(panted(paramite("AO", 1, 483), dice(7), 100), "", "one handed no geometry");
  const waits = (game, seen) => ({ cycle: { kind: "panting", game, seen } });
  for (const game of ["AO", "AE"]) {
    assert.equal(panted(waits(game, true), dice(7), 100), "1-100");
    assert.equal(panted(waits(game, false), dice(7), 100), "");
  }
});

test("brain: a paramite is stood on its grid as it returns to its idle, from its turn and from its hiss, Oddysee's within the cell of the camera that built it", () => {
  const shift = (r, set, T) => resolveRecord(r, set, T).x - r.x;
  // sevens turn, the turn ending on tick 60; zeros draw the hiss, which ends on tick 67
  assert.deepEqual(
    [60, 61, 160].map((T) => shift(paramite("AO", 1, 483), dice(7), T)),
    [0, 7, 7],
  );
  assert.deepEqual(
    [67, 68, 105].map((T) => shift(paramite("AO", 1, 671), dice(0), T)),
    [0, -6, -6],
  );
  assert.equal(shift(paramite("AO", 0.5, 483), dice(7), 61), -4);
  assert.equal(shift(paramite("AO", 1, 483, 1024), dice(7), 61), 0, "another camera's cell");
  assert.equal(shift(paramite("AE", 1, 1230), dice(7), 61), 7);
  assert.equal(shift(paramite("AE", 1, 1237), dice(7), 61), 0, "on its grid as built");
});

const saw = (over) =>
  creature("MeatSaw_Idle", "meatsaw", {
    type: 0,
    start: 1,
    speed: 8,
    offSpeed: 0,
    maxRise: 65,
    switchMin: 15,
    switchMax: 45,
    autoMin: 30,
    autoMax: 30,
    initial: false,
    switchId: 0,
    win: [0, 0, 368, 240],
    ...over,
  });

test("brain: a meat saw strokes down and back and pauses the rolled time", () => {
  const r = saw();
  const set = dice(0);
  const dy = (t) => resolveRecord(r, set, t).y;
  assert.equal(resolveRecord(r, set, 1).name, "MeatSaw_Moving");
  assert.deepEqual([1, 2, 9, 10, 11, 18, 19].map(dy), [0, 8, 64, 72, 64, 8, 0]);
  assert.equal(resolveRecord(r, set, 19).name, "MeatSaw_Idle");
  assert.equal(resolveRecord(r, set, 33).name, "MeatSaw_Idle");
  assert.equal(resolveRecord(r, set, 34).name, "MeatSaw_Moving");
  assert.equal(dy(35), 8);
  // a switch-driven saw with its switch off at a fresh start never moves
  const still = saw({ type: 2, start: 0, switchId: 40 });
  assert.equal(segments(still, set, 1, 300).join(), "Idle 1-300");
  // one that starts at the bottom rises first
  const low = saw({ initial: true });
  assert.equal(resolveRecord(low, set, 1).y, 65 + 8 - (65 % 8) - 8);
  assert.ok(resolveRecord(low, set, 2).y < resolveRecord(low, set, 1).y);
});

test("brain: a meat saw hums on every 87th update of its own count and on every 25th, from its first, whatever it does, and sounds a stroke down on the stroke's second update and every eighth after it and a stroke up on its second and every tenth after it, one built on its way up as any stroke up, each by the camera's call at its own volume, whatever the saw's scale", () => {
  const asked = (r, ticks) => {
    const out = [];
    for (let T = 1; T <= ticks; T++)
      for (const s of resolveSounds(r, dice(0), T)?.shots ?? [])
        if (s.tick === T) out.push(`${T}:${s.effect.replace("Meatsaw", "")}:${s.volume}`);
    return out.join(" ");
  };
  // three units an update: 22 updates down and 22 up, then the pause of 15
  assert.equal(
    asked(saw({ speed: 3 }), 104),
    "1:Offscreen:45 1:Idle:45 3:Down:50 11:Down:50 19:Down:50 25:Up:50 26:Idle:45 35:Up:50 45:Up:50 51:Idle:45 62:Down:50 70:Down:50 76:Idle:45 78:Down:50 84:Up:50 88:Offscreen:45 94:Up:50 101:Idle:45 104:Up:50",
  );
  // seven an update: the stroke down's last update, eight past its second, sounds too
  assert.equal(
    asked(saw({ speed: 7 }), 13),
    "1:Offscreen:45 1:Idle:45 3:Down:50 11:Down:50 13:Up:50",
  );
  // a stroke by itself at its off speed and no pause: a hum ahead of a stroke's call on one update
  assert.equal(
    asked(saw({ type: 1, start: 0, switchId: 40, offSpeed: 6, autoMin: 0, autoMax: 0 }), 40),
    "1:Offscreen:45 1:Idle:45 3:Down:50 11:Down:50 14:Up:50 26:Idle:45 26:Down:50 34:Down:50 37:Up:50",
  );
  assert.equal(
    asked(saw({ speed: 3, initial: true }), 60),
    "1:Offscreen:45 1:Idle:45 2:Up:50 12:Up:50 22:Up:50 26:Idle:45 39:Down:50 47:Down:50 51:Idle:45 55:Down:50",
  );
  assert.equal(
    asked(saw({ type: 2, start: 0, switchId: 40 }), 100),
    "1:Offscreen:45 1:Idle:45 26:Idle:45 51:Idle:45 76:Idle:45 88:Offscreen:45",
  );
  const [first] = resolveSounds({ ...saw(), scale: 0.5 }, dice(0), 1).shots;
  assert.deepEqual(first, { effect: "MeatsawOffscreen", tick: 1, volume: 45, pitch: null });
  // its calls are its own screen's only where its point, the top of its rise, lies in the window
  // of the camera that built it, the window's ends among it, whatever its stroke reaches
  const from = (win) =>
    asked(saw({ speed: 3, win }), 30)
      .split(" ")
      .filter(Boolean).length;
  assert.deepEqual(
    [
      [-368, -240, 0, 0],
      [0, 0, 0, 0],
      [1, 0, 369, 240],
      [0, 1, 368, 241],
      [-368, -240, -1, 0],
    ].map(from),
    [7, 7, 0, 0, 0],
  );
  assert.equal(asked(saw({ speed: 3, win: [0, 1, 368, 241] }), 104), "");
});

const drill = (over) =>
  creature("Drill_Vertical_Off", "drill", {
    behavior: 0,
    startOn: true,
    speed: 5,
    offSpeed: 0,
    minOff: 0,
    maxOff: 0,
    minOffChange: 0,
    maxOffChange: 0,
    startBottom: false,
    direction: 0,
    width: 100,
    switchId: 0,
    win: [0, -100, 368, 140],
    ...over,
  });

test("brain: a drill strokes along its direction and rests a tick between strokes", () => {
  const r = drill();
  const set = dice(0);
  const at = (t) => resolveRecord(r, set, t);
  assert.equal(at(0).y, -100, "resting at the top of its rect");
  assert.equal(at(1).name, "Drill_Vertical_On");
  assert.deepEqual(
    [2, 3, 21, 22, 41, 42, 43].map((t) => at(t).y),
    [-95, -90, 0, -5, -100, -100, -95],
  );
  assert.equal(at(41).name, "Drill_Vertical_Off");
  assert.equal(at(42).name, "Drill_Vertical_On");
  // a toggled drill whose switch is off at a fresh start stands still
  const still = drill({ behavior: 1, startOn: false, switchId: 62 });
  assert.equal(segments(still, set, 1, 200).join(), "Vertical_Off 1-200");
  // the always-on switch id 1 flips the toggled outcomes: a start-off drill runs
  const run = drill({ behavior: 1, startOn: false, switchId: 1 });
  assert.equal(resolveRecord(run, set, 1).name, "Drill_Vertical_On");
  const held = drill({ behavior: 1, startOn: true, switchId: 1 });
  assert.equal(segments(held, set, 1, 50).join(), "Vertical_Off 1-50");
  // the quarter-speed code steps 0x3333 of a unit's 65,536 parts, and so a tick past the 500th
  const slow = drill({ speed: 250 });
  const y = (t) => resolveRecord(slow, set, t).y;
  assert.equal(y(11), -100 + (10 * 0x3333) / 65536);
  assert.deepEqual([501, 502, 503].map(y), [-100 / 65536, 13007 / 65536, -100 / 65536]);
});

test("brain: a drill starts a stroke on the update that finds the frame count at its timer, and throws its sparks by the stroke its update leaves it in, its rest rolled ahead of them and the pair of the update that leaves it at rest out of sight, its bytes spent", () => {
  // every byte a one, which throws no sparks, but those named
  const bytes = (named = {}) => ({
    anims: IDLE_ANIMS,
    dice: Array.from({ length: 256 }, (_, at) => named[at] ?? 1),
  });
  const struck = (r, set, tick) =>
    resolveEffects(r, set, tick)
      .filter((e) => e.kind === "lines")
      .map((e) => [e.x, e.y]);
  // going out at five: seven on from where its point stood, on a byte that divides by seven
  assert.deepEqual(struck(drill(), bytes({ 0: 7 }), 2), [
    [0, -115],
    [0, -89],
  ]);
  // at the quarter speed two on, its speed and two cut whole toward none
  assert.deepEqual(struck(drill({ speed: 250 }), bytes({ 0: 0 }), 2), [
    [0, -120],
    [0, -94],
  ]);
  // the update that ends the stroke out throws as one going back, five short of it
  assert.deepEqual(struck(drill(), bytes({ 19: 0 }), 21), [
    [0, -32],
    [0, -6],
  ]);
  assert.deepEqual(struck(drill(), bytes({ 20: 0 }), 22), [
    [0, -27],
    [0, -1],
  ]);
  // the update that ends the stroke back rolls the rest, then the sparks, whose pair is drawn
  // nowhere, its flash with it, and spends its fifty-two bytes: the next stroke's first roll reads
  // the byte at 93, where a pair unmade would bring it to 41 and one that never flew to 65
  const rests = drill({ maxOff: 6 });
  const rolled = {
    anims: { ...IDLE_ANIMS, Zap_Sparks: anim(2, 1, true) },
    dice: bytes({ 39: 5, 40: 0, 93: 0 }).dice,
  };
  for (const tick of [41, 42, 43]) assert.deepEqual(resolveEffects(rests, rolled, tick), []);
  for (const tick of [47, 48, 49])
    assert.deepEqual(struck(rests, rolled, tick), [
      [0, -115],
      [0, -89],
    ]);
  const shown = (r, set, tick) => resolveRecord(r, set, tick);
  assert.deepEqual(
    [45, 46].map((tick) => shown(rests, rolled, tick).name),
    ["Drill_Vertical_Off", "Drill_Vertical_On"],
  );
  assert.equal(shown(rests, rolled, 47).y, -95);
  const fixed = drill({ minOff: 3, maxOff: 3 });
  assert.deepEqual(
    [43, 44].map((tick) => shown(fixed, bytes(), tick).name),
    ["Drill_Vertical_Off", "Drill_Vertical_On"],
  );
  assert.equal(shown(fixed, bytes(), 45).y, -95);
  // a stroke by itself at its off speed, its switch standing against it, and the rest after one
  const alone = drill({
    behavior: 1,
    startOn: false,
    switchId: 62,
    offSpeed: 10,
    minOffChange: 2,
    maxOffChange: 2,
  });
  assert.deepEqual(
    [22, 23].map((tick) => shown(alone, bytes(), tick).name),
    ["Drill_Vertical_Off", "Drill_Vertical_On"],
  );
  assert.equal(shown(alone, bytes(), 24).y, -90);
});

test("brain: a drill sounds the end of its stroke out and the end of its stroke back, each on the update that ends it, by the camera's call at 50 whatever its scale, and one that waits on its switch sounds none", () => {
  const asked = (r, ticks) => {
    const out = [];
    for (let T = 1; T <= ticks; T++)
      for (const s of resolveSounds(r, dice(1), T)?.shots ?? [])
        if (s.tick === T && s.effect !== "DrillMovement") out.push(`${T}:${s.effect}:${s.volume}`);
    return out.join(" ");
  };
  const ends = (...ticks) => ticks.map((tick) => `${tick}:DrillCollision:50`).join(" ");
  assert.equal(asked(drill(), 90), ends(21, 41, 62, 82));
  // one placed at the foot of its way turns back on its first step
  assert.equal(asked(drill({ startBottom: true }), 50), ends(2, 23, 44));
  assert.equal(asked(drill({ minOff: 3, maxOff: 3 }), 90), ends(21, 41, 64, 84));
  assert.equal(asked(drill({ speed: 250 }), 1010), ends(502, 1003));
  assert.equal(asked(drill({ behavior: 1, startOn: false, switchId: 62 }), 90), "");
  // an end is its own screen's only where the update that makes it finds the drill's point in the
  // window of the camera that built it: a stroke that ends back over the window's top sounds its
  // end out alone, and one that ends out under its foot its end back
  assert.equal(asked(drill({ win: [0, -94, 368, 146] }), 90), ends(21, 62));
  assert.equal(asked(drill({ win: [0, -95, 368, 145] }), 90), ends(21, 41, 62, 82));
  assert.equal(asked(drill({ win: [0, -240, 368, -6] }), 90), ends(41, 82));
  assert.equal(asked(drill({ win: [0, -240, 368, -5] }), 90), ends(21, 41, 62, 82));
  const first = resolveSounds({ ...drill(), scale: 0.5 }, dice(1), 21).shots.at(-1);
  assert.deepEqual(first, { effect: "DrillCollision", tick: 21, volume: 50, pitch: null });
});

test("brain: a drill hums through its stroke by the camera's call for its movement at 25 and its row's own pitch, whatever its scale: kept as the stroke starts, on each later update of the stroke but its last as the call it makes only where it keeps none, and stopped on the update that ends the stroke back, ahead of that end's own call", () => {
  // each asking of the hum's as its tick and k where it is kept alone or s where it is spare, and
  // each stop as its tick and x
  const hummed = (r, ticks) => {
    const out = [];
    for (let T = 1; T <= ticks; T++) {
      const { shots, stops } = resolveSounds(r, dice(1), T);
      for (const made of stops) if (made.tick === T) out.push(`${T}x`);
      for (const s of shots)
        if (s.tick === T && s.effect === "DrillMovement") out.push(`${T}${s.spare ? "s" : "k"}`);
    }
    return out.join(" ");
  };
  // a stroke from the first update on, a kept call and then a spare one an update to the tick named
  const stroke = (from, to) => [
    `${from}k`,
    ...Array.from({ length: to - from - 1 }, (_, n) => `${from + 1 + n}s`),
    `${to}x`,
  ];
  const strokes = (...ends) => ends.flatMap(([from, to]) => stroke(from, to)).join(" ");
  assert.equal(hummed(drill(), 82), strokes([1, 41], [42, 82]));
  // one placed at the foot of its way turns back on its first step, and goes the whole way after
  const foot = [...stroke(1, 23), ...stroke(24, 65).slice(0, 20)].join(" ");
  assert.equal(hummed(drill({ startBottom: true }), 43), foot);
  assert.equal(hummed(drill({ minOff: 3, maxOff: 3 }), 84), strokes([1, 41], [44, 84]));
  assert.equal(hummed(drill({ behavior: 1, startOn: false, switchId: 62 }), 90), "");
  // one whose switch stands against it strokes by itself at its off speed, and hums as it does
  const alone = drill({ behavior: 1, startOn: false, switchId: 62, offSpeed: 10 });
  assert.equal(hummed(alone, 40).split(" ")[0], "1k");
  const half = { ...drill(), scale: 0.5 };
  const [started] = resolveSounds(half, dice(1), 1).shots;
  const hum = { effect: "DrillMovement", volume: 25, pitch: 800, kept: "move" };
  assert.deepEqual(started, { ...hum, tick: 1 });
  assert.deepEqual(resolveSounds(half, dice(1), 2).shots.at(-1), { ...hum, tick: 2, spare: true });
  // a call of the hum's is its own screen's only where the update that makes it finds the drill's
  // point in the window of the camera that built it: a stroke whose first half lies over the
  // window's top is called for from its eleventh update to the tenth before its end, and one
  // whose second half lies under its foot through the rest
  const spare = (from, to) => Array.from({ length: to - from + 1 }, (_, n) => `${from + n}s`);
  assert.equal(hummed(drill({ win: [0, -50, 368, 190] }), 41), [...spare(12, 32), "41x"].join(" "));
  assert.equal(
    hummed(drill({ win: [0, -100, 368, -51] }), 41),
    ["1k", ...spare(2, 11), ...spare(33, 40), "41x"].join(" "),
  );
  // one its rule says a fresh game builds switched on on its path's first screen has its hum keyed
  // as it is built too, under no name, so that no stop of a stroke's lets it fall
  const built = resolveSounds(drill({ built: true }), dice(1), 1).shots;
  assert.deepEqual(built, [
    { effect: "DrillMovement", tick: 0, volume: 25, pitch: 800 },
    { ...hum, tick: 1 },
  ]);
  // the stop of a stroke's end stands with that end's call, and no call of the hum's
  const ended = resolveSounds(half, dice(1), 41);
  assert.deepEqual(ended.stops, [{ name: "move", tick: 41 }]);
  assert.deepEqual(
    ended.shots.filter((s) => s.tick === 41).map((s) => s.effect),
    ["DrillCollision"],
  );
});
