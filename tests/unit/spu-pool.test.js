import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  SOUNDING,
  allot,
  blank,
  off,
  offKind,
  offNote,
  pool,
  stop,
} from "../../public/js/engine/voice.js";

// the model's runs the port is held to, a file tools/pool_trace.py writes
const RUNS = JSON.parse(
  readFileSync(new URL("../fixtures/pool-runs.json", import.meta.url), "utf8"),
);

// every voice of a pool, end to end: whether it is on, its level, its priority and its age
const told = (kept) =>
  kept.voices.flatMap((voice) => [voice.on ? 1 : 0, voice.level, voice.priority, voice.age]);

// a pool of a game's with the voices `mask` sets kept from the library, every voice not named stood
// as `rest` has it and each named in `stood` as it has it, put through steps, as the trace runs one:
// [the pool, what each step answers]. A step is a tone's priority, answered by the place it was
// given, after `@` the kind, the program and the note it is keyed under; `x` and a place, the
// library's key-off of the voice there, answered too; `n` and a kind, a program and a note, its
// key-off of the note, answered by how many voices it keys off; `k` and a kind, its key-off of a
// sequence's voices; `m` and in hexadecimal a mask, the voices kept from the library from then on; `s`
// and in hexadecimal a mask, the game's stop of its voices; or a blank: `~` and in hexadecimal the
// voices it finds sounding, a bit each, the rest silent, then `@` and their level where it is not the
// one a voice is keyed at, then `*` and how many such blanks run
function run(game, mask, rest, stood, steps) {
  const kept = pool({ game });
  if (mask) kept.reserved = mask;
  const named = new Map(stood.map(([place, ...fields]) => [place, fields]));
  kept.voices.forEach((voice, place) => {
    const [on, level, priority, age] = named.get(place) ?? rest ?? [];
    if (on !== undefined) Object.assign(voice, { on: on === 1, level, priority, age });
  });
  const given = [];
  for (const step of steps.split(" ")) {
    const [, sounding, level, times] = /^~([0-9a-f]+)(?:@(\d+))?(?:\*(\d+))?$/.exec(step) ?? [];
    const [priority, kind, program, note] = step.split(/[@/]/).map(Number);
    if (step[0] === "x") given.push(off(kept, Number(step.slice(1))));
    else if (step[0] === "n")
      given.push(offNote(kept, ...step.slice(1).split("/").map(Number)).length);
    else if (step[0] === "k") offKind(kept, Number(step.slice(1)));
    else if (step[0] === "m") kept.reserved = parseInt(step.slice(1), 16);
    else if (step[0] === "s") stop(kept, parseInt(step.slice(1), 16));
    else if (sounding === undefined)
      given.push(
        step.includes("@") ? allot(kept, priority, { kind, program, note }) : allot(kept, priority),
      );
    else
      for (let n = 0; n < Number(times ?? 1); n++)
        blank(
          kept,
          kept.voices.map((_, place) =>
            (parseInt(sounding, 16) >> place) & 1 ? Number(level ?? SOUNDING) : 0,
          ),
        );
  }
  return [kept, given];
}

for (const { for: title, game, mask, rest, stood, steps, answers, voices } of RUNS.runs)
  test(`spu: ${title}`, () => {
    const [kept, given] = run(game, mask, rest, stood, steps);
    assert.deepEqual(given, answers);
    assert.deepEqual(told(kept), voices);
  });

test("spu: a pool is the library's voices as its set-up leaves them, for the game its index says", () => {
  assert.equal(SOUNDING, RUNS.sounding);
  for (const { game, voices } of RUNS.idle) {
    const kept = pool({ game });
    assert.equal(kept.game, game);
    assert.deepEqual(told(kept), voices, game);
  }
  const { games, refused } = RUNS.unbuilt;
  for (const game of games)
    assert.throws(
      () => pool({ game: game ?? undefined }),
      (error) => error.message.includes(refused),
      `${game}`,
    );
});

test("spu: a pool's voices are its own, whatever another pool is given", () => {
  const { game, tones, answers, effects: ours, music: theirs } = RUNS.apart;
  const [effects, music] = [pool({ game }), pool({ game })];
  assert.deepEqual(
    [allot(effects, tones[0]), allot(effects, tones[1]), allot(music, tones[2])],
    answers,
  );
  blank(effects, Array(effects.voices.length).fill(0));
  assert.deepEqual(told(effects).slice(0, ours.length), ours);
  assert.deepEqual(told(music).slice(0, theirs.length), theirs);
});
