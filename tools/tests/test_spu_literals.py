"""The numbers tests/unit/spu.test.js holds the viewer's port of the SPU's model to: stdlib only, no disc."""
import collections
import itertools
import json
import re
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import voice_trace  # noqa: E402
from literals import Literals, bodies, digest, js, lasting  # noqa: E402
from oddmap import spu  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402


class PortLiterals(Literals):
    """the numbers the test holds the port to are the model's, over the bodies the viewer ships and over the
    bodies the test makes up"""
    READ = 10                       # the bodies the test reads off the site: one more is a run to make here
    # how often the test asks each thing a model answers: once more is a run for a test here to make
    ASKED = {"decode": 9, "ends": 4, "envelope": 3, "gauss": 1, "grid": 6, "heard": 5, "keyOff": 1, "lasting": 1,
             "levelled": 1, "mute": 1, "newEnvelope": 3, "place": 1, "rate": 1, "run": 2, "shape": 6, "step": 1,
             "stream": 2, "taken": 3, "tick": 2, "voice": 17}

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.bodies, cls.nibbles = bodies(cls.spu)

    def flagged(self, *flags):
        """a body of blocks of no sound, each flagged as given, as the test makes one"""
        return b"".join(bytes([0, flag]) + bytes.fromhex(self.nibbles["NONE"]) for flag in flags)

    def rows(self, before, after, count):
        """the one array the test's source holds between two texts, its comments taken out, its hexadecimal
        read and a made-up body named by its name, of so many rows"""
        text = self.one(self.spu, re.escape(before) + r"(\[[^;(){}=]*?\])" + re.escape(after))
        text = re.sub(r"\b0x[0-9a-f]+\b", lambda word: str(int(word[0], 16)), re.sub(r"//[^\[\]]*", "", text))
        found = json.loads(re.sub(r"\[([A-Z]+), ", r'["\1", ', text))
        self.assertEqual(len(found), count, before)
        return found

    @staticmethod
    def steps(levels):
        """the frames whose level is not the one before it, each with that level"""
        return [[frame, level] for frame, level in enumerate(levels) if level != (levels[frame - 1] if frame else 0)]

    def test_the_bodies_the_test_reads_and_what_it_asks_are_the_ones_made_here(self):
        self.assertEqual(len(re.findall(r"\bshipped\(", self.spu)), self.READ)
        self.assertEqual(collections.Counter(re.findall(rf"\b({'|'.join(self.ASKED)})\(", self.spu)), self.ASKED)
        self.stands(self.spu, f"assert.equal(SOUND_GRID, {voice_trace.GRID});")
        config = " ".join((ROOT / "public" / "js" / "config.js").read_text().split())
        self.stands(config, f"export const SOUND_GRID = {voice_trace.GRID};")

    def test_the_samples_the_test_decodes_a_shipped_body_to_are_the_models(self):
        for row in self.table(self.spu, "const DECODED = ", ";", 2):
            got = voice_trace.body(self.tables, row[0], grids=())
            samples = got["samples"]
            self.assertEqual(row, [row[0], got["end"], got["start"], samples["count"], samples["digest"],
                                   samples["sounds"], samples["first"], *samples["peak"], samples["last"]])
            self.assertEqual((got["repeat"], got["loop"]), (False, None), row[0])
        self.digested(self.spu)
        self.stands(self.spu, "assert.deepEqual(shape(held), {end, repeat: false, start}, file); "
                    "const {samples, loop} = decode(held); "
                    "assert.deepEqual([samples.length, loop, digest(samples)], [count, null, sha], file); "
                    "assert.equal(samples.findIndex((sample) => sample !== 0), sounds, file); "
                    "assert.deepEqual([...samples.subarray(sounds, sounds + 12)], first, file); "
                    "assert.deepEqual([samples[peak], Math.max(...[...samples].map(Math.abs))], [loudest, loudest], "
                    "file); assert.deepEqual([...samples.subarray(-4)], last, file); "
                    "assert.deepEqual(taken(held, count), [...samples], file);")
        for data in self.tables.bodies.values():
            self.assertEqual(list(spu.stream(data)), spu.decode(data).samples)

    def test_the_samples_and_the_grid_the_test_holds_every_body_the_site_ships_to_are_the_models(self):
        pad = int(self.one(self.spu, r"assert\.equal\(drawn\.length, count \+ (\d+), file\);"))
        self.stands(self.spu, "const opened = (file) => JSON.parse(readFileSync(new URL(file, site))); "
                    'const named = ["ao", "ae"].flatMap((game) => {'
                    "const banks = Object.values(opened(`sounds_${game}.json`).banks).map(opened); "
                    "return [...new Set(banks.flatMap((bank) => bank.tones.map((tone) => tone.file)))].sort();});")
        self.stands(self.spu, "const lines = named.map((file) => {const held = shipped(file); "
                    "const {end, repeat, start} = shape(held); const {samples, loop} = decode(held); "
                    f"const frames = grid(held, SOUND_GRID).subarray(0, -{pad}); "
                    "assert.deepEqual([repeat, loop], [false, null], file); "
                    "return JSON.stringify([file, end, start, samples.length, digest(samples), frames.length, "
                    "digest(frames.map((part) => part * 0x8000))]);}); "
                    'assert.equal(createHash("sha1").update(lines.join("\\n")).digest("hex"), SHIPPED);')
        self.assertEqual([key for key in self.games], ["AO", "AE"])
        lines = []
        for tables in self.games.values():
            for file in tables.bodies:
                got = voice_trace.body(tables, file)
                samples, frames = got["samples"], got["grids"][voice_trace.GRID]
                self.assertEqual((got["repeat"], got["loop"]), (False, None), file)
                lines.append(js([file, got["end"], got["start"], samples["count"], samples["digest"],
                                 frames["count"], frames["digest"]]))
        self.stands(self.spu, f'const SHIPPED = "{digest(lines)}";')

    def test_the_grids_the_test_draws_of_a_shipped_body_are_the_models_voice_at_each_grids_pitch(self):
        coarse = int(self.one(self.spu, r"const half = grid\(held, (\d+)\);"))
        pad = int(self.one(self.spu, r"assert\.equal\(drawn\.length, count \+ (\d+), file\);"))
        self.stands(self.spu, "const drawn = grid(held, SOUND_GRID); assert.ok(drawn instanceof Float32Array, file); "
                    "const frames = drawn.subarray(0, count).map((part) => part * 0x8000); "
                    "assert.ok(frames.every(Number.isInteger), file); assert.equal(digest(frames), sha, file); "
                    "assert.equal(frames.findIndex((frame) => frame !== 0), sounds, file); "
                    "assert.deepEqual([...frames.subarray(sounds, sounds + 12)], first, file); "
                    "assert.deepEqual([...frames.subarray(-4)], last, file); "
                    f"const half = grid(held, {coarse}); "
                    "assert.equal(digest(half.subarray(0, fewer).map((part) => part * 0x8000)), coarser, file); "
                    f"assert.equal(half.length, fewer + {pad}, file);")
        pitch = 0x1000 // voice_trace.GRID
        self.stands(self.spu, f"const whole = voice(held, {pitch:#x});")
        some = int(self.one(self.spu, rf"assert\.deepEqual\(\[\.\.\.voice\(held, {pitch:#x}, (\d+)\)\], "
                            r"\[\.\.\.whole\.subarray\(0, \1\)\], file\);"))
        more = int(self.one(self.spu, rf"const longer = voice\(held, {pitch:#x}, count \+ (\d+)\);"))
        self.stands(self.spu, f"assert.equal(longer.length, count + {more}, file); "
                    "assert.equal(digest(longer.subarray(0, count)), sha, file); "
                    "assert.ok(longer.subarray(count).every((frame) => frame === 0), file);")
        for row in self.table(self.spu, "const GRIDS = ", ";", 2):
            fine, half = voice_trace.body(self.tables, row[0], grids=(voice_trace.GRID, coarse))["grids"].values()
            self.assertEqual(row, [row[0], fine["count"], fine["digest"], fine["sounds"], fine["first"], fine["last"],
                                   half["count"], half["digest"]])
            data = self.tables.bodies[row[0]]
            whole = spu.voice(data, pitch)
            self.assertEqual(spu.voice(data, pitch, some), whole[:some], row[0])
            self.assertEqual(spu.voice(data, pitch, len(whole) + more), whole + [0] * more, row[0])

    def test_the_voices_the_test_draws_of_a_shipped_body_are_the_models_at_each_pitch(self):
        fastest = int(self.one(self.spu, r"VOICES\.filter\(\(\[, at\]\) => at === (\w+)\)"), 0)
        faster = self.one(self.spu, r"for \(const faster of \[(0x[0-9a-f]+(?:, 0x[0-9a-f]+)*)\]\)").split(", ")
        wrapped = int(self.one(self.spu, r"voice\(shipped\(file\), (0x[0-9a-f]+)\)\), sha, file\)"), 0)
        held = 0
        for file, at, count, sha in self.table(self.spu, "const VOICES = ", ";", 8):
            pitches = [at] + [int(past, 0) for past in faster] * (at == fastest)
            for got in voice_trace.body(self.tables, file, pitches, ())["voices"].values():
                self.assertEqual((got["count"], got["digest"]), (count, sha), (file, at))
            held += len(pitches) > 1
        self.assertEqual((held, len(faster)), (2, 3))
        for file, _, sha, *_ in self.table(self.spu, "const GRIDS = ", ";", 2):
            self.assertEqual(voice_trace.body(self.tables, file, [wrapped], ())["voices"][wrapped]["digest"], sha)

    def test_the_bodies_the_test_makes_up_decode_as_the_models(self):
        self.stands(self.spu, "const body = (...blocks) => new Uint8Array(blocks.flatMap(([header, flags, nibbles]) => "
                    '[header, flags, ...Buffer.from(nibbles, "hex")]));')
        self.assertEqual(sorted(self.bodies), ["FILTERS", "HELD", "LATER", "ONCE", "OPENS", "WAVE"])
        after = "; const {samples, loop} = decode(FILTERS);"
        count, sha, opens = self.table(self.spu, "const [count, sha, opens] = ", after, 3)
        self.stands(self.spu, "opens.map((_, block) => [...samples.subarray(28 * block, 28 * block + 4)])")
        got = spu.decode(self.bodies["FILTERS"])
        self.assertEqual([len(got.samples), spu.digest(got.samples), got.loop, len(opens)],
                         [count, sha, None, len(self.bodies["FILTERS"]) // spu.BLOCK])
        self.assertEqual([got.samples[28 * at:28 * at + 4] for at in range(len(opens))], opens)
        after = "; const {samples} = decode(HELD);"
        count, sha, around = self.table(self.spu, "const [count, sha, around] = ", after, 3)
        self.stands(self.spu, "around.map(([at]) => [at, [...samples.subarray(at, at + 3)]])")
        got = spu.decode(self.bodies["HELD"])
        self.assertEqual([len(got.samples), spu.digest(got.samples), len(around)],
                         [count, sha, len(self.bodies["HELD"]) // spu.BLOCK])
        self.assertEqual([[at, got.samples[at:at + 3]] for at, _ in around], around)
        after = "; const {samples, loop} = decode(ONCE);"
        count, sha, joined = self.table(self.spu, "const [count, sha, joined] = ", after, 3)
        self.stands(self.spu, "assert.deepEqual([...samples.subarray(26, 30)], joined);")
        self.stands(self.spu, "assert.deepEqual(taken(ONCE, count + 2).slice(count), [undefined, undefined]);")
        got = spu.decode(self.bodies["ONCE"])
        self.assertEqual([len(got.samples), spu.digest(got.samples), got.loop, got.samples[26:30]],
                         [count, sha, None, joined])
        self.assertEqual(len(list(spu.stream(self.bodies["ONCE"]))), count)
        name, count, opened = self.one(self.spu, r"assert\.deepEqual\(\[\.\.\.decode\((\w+)\)\.samples"
                                       r"\.subarray\(0, (\d+)\)\], (\[[-\d, ]*\])\);")
        self.assertEqual(spu.decode(self.bodies[name]).samples[:int(count)], json.loads(opened))

    def test_the_loops_the_test_makes_up_go_round_as_the_models(self):
        rounds = json.loads(re.sub(r"\[([A-Z]+), \[", r'["\1", [', self.one(self.spu, r"const ROUND = (\[.*?\]);")))
        self.stands(self.spu, "const on = taken(held, more); assert.equal(digest(on), round); "
                    "const lap = count - back; "
                    "assert.deepEqual(laps.map((_, n) => on.slice(back + n * lap, back + n * lap + 4)), laps);")
        self.assertEqual([name for name, _ in rounds], ["WAVE", "LATER"])
        for name, (count, back, sha, more, round_, laps) in rounds:
            got, lap = spu.decode(self.bodies[name]), count - back
            on = list(itertools.islice(spu.stream(self.bodies[name]), more))
            self.assertEqual([len(got.samples), got.loop, spu.digest(got.samples), spu.digest(on), len(laps)],
                             [count, back, sha, round_, (more - back) // lap], name)
            self.assertEqual([on[back + n * lap:back + n * lap + 4] for n in range(len(laps))], laps, name)

    def test_the_voices_the_test_draws_of_a_body_it_makes_up_are_the_models(self):
        held = self.table(self.spu, "assert.deepEqual([...voice(HELD, 0x3fff)], ", ");", 34)
        self.assertEqual(spu.voice(self.bodies["HELD"], 0x3FFF), held)
        after = ") {assert.deepEqual([...voice(ONCE, at)], frames, `at ${at}`);"
        self.stands(self.spu, "assert.deepEqual([...voice(ONCE, at, frames.length + 3)], [...frames, 0, 0, 0], "
                    "`at ${at}`);")
        for at, frames in self.table(self.spu, "for (const [at, frames] of ", after, 2):
            self.assertEqual(spu.voice(self.bodies["ONCE"], at), frames, at)
            self.assertEqual(spu.voice(self.bodies["ONCE"], at, len(frames) + 3), frames + [0, 0, 0], at)
        for name in ("WAVE", "LATER"):
            after = f") assert.deepEqual([...voice({name}, at, frames.length)], frames, `at ${{at}}`);"
            for at, frames in self.table(self.spu, "for (const [at, frames] of ", after, 4):
                self.assertEqual(spu.voice(self.bodies[name], at, len(frames)), frames, (name, at))
        far = re.findall(r'assert\.equal\(digest\(voice\((\w+), (\w+), (\d+)\)\), "([0-9a-f]{40})"\);', self.spu)
        self.assertEqual([name for name, *_ in far], ["WAVE", "LATER"])
        for name, at, frames, sha in far:
            self.assertEqual(spu.digest(spu.voice(self.bodies[name], int(at, 0), int(frames))), sha, name)
        name, at, frames, still = self.one(self.spu, r"assert\.deepEqual\(\[\.\.\.voice\((\w+), (\w+), (\d+)\)\], "
                                           r"(\[[-\d, ]*\])\);")
        self.assertEqual(spu.voice(self.bodies[name], int(at, 0), int(frames)), json.loads(still))
        endless = re.findall(r"assert\.throws\(\(\) => voice\((\w+), (\w+)\), /never ends/\);", self.spu)
        self.assertEqual(endless, [("ONCE", "0"), ("WAVE", "0x400")])
        for name, at in endless:
            self.refused("never ends", spu.voice, self.bodies[name], int(at, 0))
        self.stands(self.spu, "assert.throws(() => grid(WAVE, SOUND_GRID), /never ends/);")
        self.refused("never ends", spu.voice, self.bodies["WAVE"], 0x1000 // voice_trace.GRID)

    def test_the_shapes_and_the_refusals_the_test_holds_of_flags_alone_are_the_models(self):
        self.stands(self.spu, "const flagged = (...flags) => body(...flags.map((flag) => [0, flag, NONE]));")
        after = ") assert.deepEqual(shape(flagged(...flags)), {end, repeat, start},"
        for flags, end, repeat, start in self.table(self.spu, "for (const [flags, end, repeat, start] of ", after, 7):
            self.assertEqual(list(spu.shape(self.flagged(*flags))), [end, repeat, start], flags)
        asked = " ".join(f"assert.throws(() => {answer}, why, `${{flags}}`);" for answer in (
            "shape(flagged(...flags))", "decode(flagged(...flags))", "voice(flagged(...flags), 0x1000)",
            "stream(flagged(...flags)).next()"))
        cases = re.findall(r"\[\[([^\]]*)\], /([^/]+)/\]", self.one(
            self.spu, r"for \(const \[flags, why\] of \[(.*?)\]\) \{" + re.escape(asked)))
        self.assertEqual(len(cases), 5)
        answers = (spu.shape, spu.decode, lambda held: spu.voice(held, 0x1000), lambda held: next(spu.stream(held)))
        for flags, why in cases:
            body = self.flagged(*(int(flag, 0) for flag in flags.split(", ") if flag))
            # the model writes a flag it does not know in hexadecimal
            words = re.sub(r"flagged (\d+)", lambda flag: f"flagged {int(flag[1]):#x}", why)
            for answer in answers:
                self.refused(words, answer, body)
        cut = r"shape\(new Uint8Array\(\[\.\.\.flagged\(([\d, ]*)\), ([\d, ]*)\]\)\)"
        flags, tail, why = self.one(self.spu, rf"assert\.throws\(\(\) => {cut}, /([^/]+)/\);")
        self.refused(why, spu.shape, self.flagged(*json.loads(f"[{flags}]")) + bytes(json.loads(f"[{tail}]")))
        flags, tail, held = self.one(self.spu, rf"assert\.deepEqual\({cut}, "
                                     r"\{end: (\d+, repeat: \w+, start: \w+)\}\);")
        got = spu.shape(self.flagged(*json.loads(f"[{flags}]")) + bytes(json.loads(f"[{tail}]")))
        self.assertEqual(f"{got.end}, repeat: {json.dumps(got.repeat)}, start: {json.dumps(got.start)}", held)

    def test_the_interpolator_the_counter_and_the_end_the_test_asks_by_numbers_are_the_models(self):
        before = "for (const [oldest, older, old, newest, index, sample] of "
        after = ") assert.equal(gauss(oldest, older, old, newest, index), sample,"
        for *four, index, sample in self.table(self.spu, before, after, 12):
            self.assertEqual(spu.gauss(*four, index), sample, (four, index))
        for at, by in self.table(self.spu, "for (const [at, by] of ", ") assert.equal(step(at), by,", 8):
            self.assertEqual(spu.step(at), by, at)
        after = ") assert.deepEqual(place(frame, at), [newest, index],"
        for frame, at, newest, index in self.table(self.spu, "for (const [frame, at, newest, index] of ", after, 8):
            self.assertEqual(spu.place(frame, at), (newest, index), (frame, at))
        asked = re.findall(r"assert\.equal\(ends\((\d+), (\w+)\), (\w+)\);", self.spu)
        self.assertEqual(len(asked), 3)
        for samples, pitch, frame in asked:
            self.assertEqual(spu.ends(int(samples), int(pitch, 0)), json.loads(frame), (samples, pitch))

    def test_the_levels_the_test_holds_every_pair_the_site_ships_to_are_the_models(self):
        run, off = (int(word, 0) for word in self.one(self.spu, r"const \[RUN, OFF\] = \[(\w+), (\w+)\];"))
        self.stands(self.spu, "const lines = pairs.map(([adsr1, adsr2]) => "
                    "JSON.stringify([adsr1, adsr2, RUN, OFF, digest(envelope(adsr1, adsr2, RUN, 0, OFF))]));")
        self.stands(self.spu, "const words = banks.flatMap((bank) => bank.tones.map(({adsr1, adsr2}) => [adsr1, adsr2]));")
        self.stands(self.spu, "const pairs = [...new Map(words.map((pair) => [pair.join(\"/\"), pair])).values()].sort("
                    "([a, b], [c, d]) => a - c || b - d);")
        for key, game in voice_trace.GAMES.items():
            index = json.loads((voice_trace.SITE / game["sounds_file"]).read_text())
            banks = [json.loads((voice_trace.SITE / file).read_text()) for file in index["banks"].values()]
            pairs = sorted({(tone["adsr1"], tone["adsr2"]) for bank in banks for tone in bank["tones"]})
            lines = [js([adsr1, adsr2, run, off, voice_trace.enveloped(adsr1, adsr2, run, 0, off)["levels"]["digest"]])
                     for adsr1, adsr2 in pairs]
            self.stands(self.spu, f'{key}: "{digest(lines)}"')

    def test_the_courses_the_test_holds_the_pairs_that_swell_ring_out_or_are_held_to_are_the_models(self):
        self.stands(self.spu, "const levels = envelope(adsr1, adsr2, frames, 0, off); const steps = stepsOf(levels); "
                    "const at = (level) => steps.find(([, held]) => held === level)?.[0] ?? null;")
        self.stands(self.spu, "[levels.length, steps.length, digest(levels), at(0x7fff), at(0)], "
                    "[frames, count, sha, top, none],")
        for adsr1, adsr2, frames, off, count, sha, top, none in self.rows("const COURSES = ", ";", 23):
            got = voice_trace.enveloped(adsr1, adsr2, frames, 0, off)

            def at(level):
                return next((frame for frame, held in got["steps"] if held == level), None)
            self.assertEqual([got["levels"]["count"], len(got["steps"]), got["levels"]["digest"], at(spu.LOUDEST),
                              at(0)], [frames, count, sha, top, none], (adsr1, adsr2, off))

    def test_the_levels_of_the_pairs_the_test_makes_up_for_each_rule_are_the_models(self):
        rules = self.rows("const RULES = ", ";", 27)
        self.stands(self.spu, "const levels = envelope(adsr1, adsr2, frames, clock, off, end);")
        self.stands(self.spu, "assert.deepEqual([levels.length, stepsOf(levels).length, digest(levels)], "
                    "[frames, count, sha], said);")
        for adsr1, adsr2, frames, clock, off, end, count, sha in rules:
            levels = spu.envelope(adsr1, adsr2, frames, clock, off, end)
            self.assertEqual([len(levels), len(self.steps(levels)), spu.digest(levels)], [frames, count, sha],
                             (adsr1, adsr2, clock, off, end))
        for adsr1, adsr2, frames, clock, *_ in rules:
            whole, single = spu.Envelope(adsr1, adsr2, clock), spu.Envelope(adsr1, adsr2, clock)
            whole.run(frames)
            for _ in range(frames):
                single.tick()
            self.assertEqual(vars(whole), vars(single), (adsr1, adsr2))
        self.stands(self.spu, "run(whole, frames); for (let n = 0; n < frames; n++) tick(single); "
                    "assert.deepEqual(whole, single, `${adsr1}/${adsr2} from ${clock}`);")
        words, ran = self.one(self.spu, r"const held = newEnvelope\((\w+, \w+)\); run\(held, (\d+)\); keyOff\(held\);")
        level = int(self.one(self.spu, r"assert\.deepEqual\(\[held\.phase, held\.level\], \[RELEASE, (\w+)\]\);"), 0)
        held = spu.Envelope(*(int(word, 0) for word in words.split(", ")))
        held.run(int(ran))
        held.key_off()
        self.assertEqual((held.phase, held.level), (spu.RELEASE, level))
        held.mute()
        self.assertEqual((held.phase, held.level, held.tick()), (spu.RELEASE, 0, 0))
        self.stands(self.spu, "mute(held); assert.deepEqual([held.phase, held.level, tick(held)], [RELEASE, 0, 0]);")

    def test_the_steps_and_the_levelled_samples_the_test_asks_by_numbers_are_the_models(self):
        after = ") assert.deepEqual(rate(adsr1, adsr2, phase, level), stepped,"
        for adsr1, adsr2, phase, level, stepped in self.rows("for (const [adsr1, adsr2, phase, level, stepped] of ",
                                                             after, 14):
            got = spu.rate(adsr1, adsr2, phase, level)
            self.assertEqual(list(got) if got else None, stepped, (adsr1, adsr2, phase, level))
        after = ") assert.equal(levelled(sample, level), out,"
        for sample, level, out in self.rows("for (const [sample, level, out] of ", after, 7):
            self.assertEqual(spu.levelled(sample, level), out, (sample, level))

    def test_the_voices_the_test_hears_at_their_levels_are_the_models(self):
        hummed = int(self.one(self.spu, r"const HUMMED = (\w+);"), 0)
        self.stands(self.spu, "const got = heard(shipped(file), HUMMED, adsr1, adsr2, null, 0, off);")
        for file, adsr1, adsr2, off, count, sha in self.rows("const HEARD = ", ";", 3):
            got = voice_trace.body(self.tables, file, [hummed], (), (adsr1, adsr2, None, 0, off))["heard"][hummed]
            self.assertEqual([got["count"], got["digest"]], [count, sha], (file, adsr2, off))
        before = "for (const [held, at, adsr1, adsr2, frames, clock, off, count, sha] of "
        after = ") {const got = heard(held, at, adsr1, adsr2, frames, clock, off);"
        for name, at, adsr1, adsr2, frames, clock, off, count, sha in self.rows(before, after, 4):
            got = spu.heard(self.bodies[name], at, adsr1, adsr2, frames, clock, off)
            self.assertEqual([len(got), spu.digest(got)], [count, sha], (name, at))
        name, at, words, frames, past = self.one(
            self.spu, r"const ended = heard\((\w+), (\w+), (\w+, \w+), (\d+)\); "
                      r"assert\.deepEqual\(\[\.\.\.ended\.subarray\((\d+)\)\]")
        ended = spu.heard(self.bodies[name], int(at, 0), *(int(word, 0) for word in words.split(", ")), int(frames))
        self.assertEqual(ended[int(past):], [0] * (int(frames) - int(past)))
        self.assertNotEqual(ended[2:int(past)], [0] * (int(past) - 2))
        self.refused("never ends", spu.heard, self.bodies["WAVE"], 0x1000, 0x80FF, 0x1FC0)
        self.stands(self.spu, "assert.throws(() => heard(WAVE, 0x1000, 0x80ff, 0x1fc0), /never ends/);")

    def test_the_frames_the_test_has_a_voice_sound_for_are_the_models_envelope_to_none_or_its_body_to_its_end(self):
        self.stands(self.spu, 'const body = typeof held === "string" ? shipped(held) : held; '
                    "assert.equal(lasting(body, at, adsr1, adsr2, off), frames, `${adsr1}/${adsr2} off ${off}`);")
        self.stands(self.spu, "[...heard(body, at, adsr1, adsr2, frames + 3, 0, off).subarray(frames)], [0, 0, 0],")
        for held, at, adsr1, adsr2, off, frames in self.rows("const LASTING = ", ";", 10):
            data = self.bodies[held] if held in self.bodies else self.tables.bodies[held]
            self.assertEqual(lasting(data, at, adsr1, adsr2, off), frames, (held, at, adsr1, adsr2, off))
            if frames is not None and frames < 20000:
                self.assertEqual(spu.heard(data, at, adsr1, adsr2, frames + 3, 0, off)[frames:], [0, 0, 0])


if __name__ == "__main__":
    unittest.main()
