"""The numbers tests/unit/spu-pool.test.js holds the viewer's port of the library's allocator to: stdlib only, no
disc."""
import collections
import hashlib
import json
import re
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

from literals import Literals  # noqa: E402
from oddmap import voice  # noqa: E402

BLANK = r"~([0-9a-f]+)(?:@(\d+))?(?:\*(\d+))?"     # a step that is a blank, as the test writes one


class PortLiterals(Literals):
    """the voice the test has a pool give each tone, and the voices its runs leave, are the model's, over
    pools the test makes up"""
    # how often the test asks each thing the model answers: once more is a run for a test here to make
    ASKED = {"allot": 5, "blank": 2, "off": 1, "offKind": 1, "offNote": 1, "pool": 5, "stop": 1}

    def told(self, world):
        """every voice of a model's library as the test tells a pool's, end to end"""
        return [word for held in world.voices for word in (int(held.on), held.level, held.priority, held.age)]

    def replay(self, game, mask, rest, stood, steps):
        """(the model's library, what each step answers) for a run of the test's: voices stood by hand, the
        mask of the voices kept, then each step, a tone keyed through a program of its priority's own and
        answered by the place it is given, or None, or a sequence's note keyed under a kind through the
        program named, of one tone of its priority, answered so; a voice keyed off by its place and answered by
        the key-off; a note keyed off and answered by how many voices were; a sequence's voices keyed off; the
        voices kept from the library from then on; the game's stop of the voices of a mask; or a blank at the
        levels the step says"""
        tokens = steps.split(" ")
        noting = [token for token in tokens if "@" in token and token[0] != "~"]
        tones = sorted({int(token) for token in tokens if token[0] not in "~xsnkm" and token not in noting})
        noted = {voice.s16(int(token.split("@")[1].split("/")[1])): int(token.split("@")[0]) for token in noting}
        programs = {number: (127, voice.CENTRE, 1, [dict(priority=priority)]) for number, priority in enumerate(tones)}
        programs.update({number: (127, voice.CENTRE, 1, [dict(priority=priority)]) for number, priority in noted.items()})
        bank = voice.made_up(programs, (16,))
        world = voice.World(game, ())
        number = world.open(bank)
        if mask:
            world.reserved = mask
        named = {stood[at]: stood[at + 1:at + 5] for at in range(0, len(stood), 5)}
        for place, held in enumerate(world.voices):
            fields = named.get(place, rest)
            if fields:
                held.on, held.level, held.priority, held.age = fields[0] == 1, *fields[1:]
        given = []
        for token in tokens:
            blank = re.fullmatch(BLANK, token)
            if token[0] == "x":
                given.append(world.key_off(int(token[1:])))
                continue
            if token[0] == "s":
                world.stop(int(token[1:], 16))
                continue
            if token[0] == "n":
                given.append(world.key_off_note(*(int(part) for part in token[1:].split("/")[:1]), number,
                                                *(int(part) for part in token[1:].split("/")[1:])))
                continue
            if token[0] == "k":
                world.key_off_kind(int(token[1:]))
                continue
            if token[0] == "m":
                world.reserved = int(token[1:], 16)
                continue
            if token in noting:
                kind, program, note = (int(part) for part in token.split("@")[1].split("/"))
                keyed = world.key_on_note(kind, number, program, note, 100, voice.CENTRE, 127, 127, 127)
                given.append(None if keyed in (-1, 0) else keyed.bit_length() - 1)
                continue
            if not blank:
                keyed = world.key_on(number, tones.index(int(token)), 60, 100, 100)
                given.append(None if keyed == -1 else keyed.bit_length() - 1)
                continue
            sounding, level, times = int(blank[1], 16), int(blank[2] or voice.SOUNDING), int(blank[3] or 1)
            for _ in range(times):
                world.blank([level if sounding >> place & 1 else 0 for place in range(voice.VOICES)])
        return world, given

    def test_what_the_test_asks_and_how_it_reads_a_run_are_what_is_run_here(self):
        self.assertEqual(collections.Counter(re.findall(rf"\b({'|'.join(self.ASKED)})\(", self.pool)), self.ASKED)
        self.stands(self.pool, 'const digest = (words) => createHash("sha1").update(words.join(",")).digest("hex");')
        self.stands(self.pool, "const told = (kept) => kept.voices.flatMap((voice) => "
                    "[voice.on ? 1 : 0, voice.level, voice.priority, voice.age]);")
        self.stands(self.pool, "function run(game, mask, rest, stood, steps) {const kept = pool({game}); if (mask) kept.reserved = "
                    "mask; const named = new Map(); for (let at = 0; at < stood.length; at += 5) named.set(stood[at], "
                    "stood.slice(at + 1, at + 5)); kept.voices.forEach((voice, place) => {const [on, level, priority, "
                    "age] = named.get(place) ?? rest ?? []; if (on !== undefined) Object.assign(voice, {on: on === 1, "
                    'level, priority, age});}); const given = []; for (const step of steps.split(" ")) {const [, '
                    "sounding, level, times] = /^"
                    + BLANK + "$/.exec(step) ?? []; const [priority, kind, program, note] = step.split(/[@/]/).map(Number); if "
                    '(step[0] === "x") given.push(off(kept, Number(step.slice(1)))); else if (step[0] === "n") '
                    'given.push(offNote(kept, ...step.slice(1).split("/").map(Number)).length); else if (step[0] === "k") '
                    'offKind(kept, Number(step.slice(1))); else if (step[0] === "m") kept.reserved = '
                    'parseInt(step.slice(1), 16); else if (step[0] === "s") stop(kept, parseInt(step.slice(1), 16)); else '
                    'if (sounding === undefined) given.push(step.includes("@") ? allot(kept, priority, {kind, program, '
                    "note}) : allot(kept, priority)); else for (let n = 0; n < Number(times ?? 1); n++) blank(kept, "
                    "kept.voices.map((_, place) => (parseInt(sounding, 16) >> place) & 1 ? Number(level ?? SOUNDING) : "
                    "0));} return [kept, given];}")
        self.stands(self.pool, "for (const [title, game, mask, rest, stood, steps, answers, on, sha] of RUNS) "
                    "test(`spu: ${title}`, () => {const [kept, given] = run(game, mask, rest, stood, steps); "
                    "assert.deepEqual(given, answers); assert.equal(kept.voices.reduce((held, voice, place) => "
                    "held | (voice.on << place), 0), on); "
                    "assert.equal(digest(told(kept)), sha, JSON.stringify(told(kept)));});")

    def test_the_voice_the_test_has_a_pool_give_each_tone_and_the_voices_it_leaves_are_the_models(self):
        runs = self.table(self.pool, "const RUNS = ", ";", 56)
        for title, game, mask, rest, stood, steps, answers, on, sha in runs:
            with self.subTest(run=title):
                world, given = self.replay(game, mask, rest, stood, steps)
                self.assertEqual(given, answers)
                self.assertEqual(sum(1 << place for place, held in enumerate(world.voices) if held.on), on)
                written = ",".join(map(str, self.told(world)))
                self.assertEqual(hashlib.sha1(written.encode()).hexdigest(), sha, written)
        self.assertEqual({game for _, game, *_ in runs}, set(self.games))
        self.assertEqual(len({title for title, *_ in runs}), len(runs))

    def test_a_pool_as_the_test_has_the_set_up_leave_it_is_the_models_library(self):
        self.stands(self.pool, f"assert.equal(SOUNDING, {voice.SOUNDING});")
        games, count, idle = self.one(self.pool, r"for \(const game of (\[[^\]]*\])\) \{const kept = pool\(\{game\}\); "
                                      r"assert\.equal\(kept\.game, game\); assert\.deepEqual\(told\(kept\), "
                                      r"Array\((\d+)\)\.fill\((\[[\d, ]*\])\)\.flat\(\), game\);\}")
        self.assertEqual((json.loads(games), int(count)), (list(self.games), voice.VOICES))
        for game in self.games:
            self.assertEqual(self.told(voice.World(game, ())), json.loads(idle) * voice.VOICES)
        named = self.one(self.pool, r"for \(const game of \[undefined, ([^\]]*)\]\) "
                         r"assert\.throws\(\(\) => pool\(\{game\}\), /no build of the library/, `\$\{game\}`\);")
        for game in [None, *json.loads(f"[{named}]")]:
            self.refused("no build of the library", voice.World, game, ())

    def test_the_voices_the_test_has_two_pools_give_apart_are_two_libraries_of_the_models(self):
        game, first, second, third, given, some, ours, more, theirs = self.one(
            self.pool, r'const \[effects, music\] = \[pool\(\{game: "(\w+)"\}\), pool\(\{game: "\1"\}\)\]; '
            r"assert\.deepEqual\(\[allot\(effects, (\d+)\), allot\(effects, (\d+)\), allot\(music, (\d+)\)\], "
            r"(\[[\d, ]*\])\); blank\(effects, Array\(24\)\.fill\(0\)\); "
            r"assert\.deepEqual\(told\(effects\)\.slice\(0, (\d+)\), (\[[\d, ]*\])\); "
            r"assert\.deepEqual\(told\(music\)\.slice\(0, (\d+)\), (\[[\w, ]*\])\);")
        effects, placed = self.replay(game, 0, None, [], f"{first} {second} ~0")
        music, other = self.replay(game, 0, None, [], third)
        self.assertEqual(placed + other, json.loads(given))
        self.assertEqual(self.told(effects)[:int(some)], json.loads(ours))
        self.assertEqual(self.told(music)[:int(more)], json.loads(theirs.replace("SOUNDING", str(voice.SOUNDING))))


if __name__ == "__main__":
    unittest.main()
