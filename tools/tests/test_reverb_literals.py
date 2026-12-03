"""The numbers tests/unit/reverb.test.js holds the viewer's port of the reverb to: stdlib only, no disc."""
import collections
import json
import re
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import reverb_trace  # noqa: E402
import voice_trace  # noqa: E402
from literals import Literals, source  # noqa: E402
from oddmap import spu, voice  # noqa: E402


def inputs(made):
    """[the left, the right] of an input the test makes up: a sample on one side on the first frame, a square
    wave on the left with the right its negated half a run of frames later, or noise of an amplitude on both"""
    kind, *args = made
    if kind == "impulse":
        side, value = args
        return [[value], [0]] if side == 0 else [[0], [value]]
    if kind == "square":
        level, half, count, late = args
        left = [(level, -level)[frame // half % 2] for frame in range(count)]
        return [left, [-sample // 2 for sample in left[late:]]]
    level, count, seed = args
    out = [[], []]
    for frame in range(count):
        for side in (0, 1):
            seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
            out[side].append(seed % (2 * level + 1) - level)
    return out


def registers(words, preset):
    """a preset's registers: the game's own where the test names it, else none but the words it gives"""
    return dict(preset["registers"]) if words == "LARGE" else {**dict.fromkeys(spu.REVERB, 0), **words}


def told(samples):
    """samples as the test tells them: how many, the SHA-1 of them as 32 bits each, the place of the first that
    sounds and the most of any"""
    held = reverb_trace.told(samples)
    return [held["count"], held["digest"], -1 if held["sounds"] is None else held["sounds"], held["peak"]]


def ran(row, preset):
    """[the left, the right] told of one of the test's own runs"""
    _, words, start, made, volumes, frames, phase, *_ = row
    start = preset["start"] if start == "LARGE" else start
    return [told(side) for side in spu.unit(registers(words, preset), start, inputs(made), tuple(volumes),
                                            frames=frames, phase=phase)]


def voiced(game, word, bank, phase):
    """[the left, the right] told of the reverb's run over a call's voices at the depth of its bank's levels"""
    doc, tables = reverb_trace.index(game), voice_trace.committed(game)
    _, sent = reverb_trace.voiced(tables, word, bank)
    volume = voice.depth(reverb_trace.depths(doc)[bank])
    frames = max(map(len, sent)) + reverb_trace.TAIL
    return [told(side) for side in reverb_trace.reverbed(doc["reverb"], sent, volume, frames, phase)]


class PortLiterals(Literals):
    """the depths, the test's own runs and the site's voices the test holds the port to are the models'"""
    # how often the test asks each thing the port answers: once more is a run for a test here to make
    ASKED = {"depth": 2, "network": 2, "reverbed": 2}
    RUNS, VOICES, DEPTHS = 16, 8, 14   # the rows of the test's tables

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.held = source("reverb.test.js")
        cls.preset = reverb_trace.index("AO")["reverb"]

    def test_what_the_test_asks_and_how_it_tells_a_run_are_what_is_run_here(self):
        self.assertEqual(collections.Counter(re.findall(rf"\b({'|'.join(self.ASKED)})\(", self.held)), self.ASKED)
        self.stands(self.held, "const digest = (samples) => createHash(\"sha1\") "
                    ".update(new Uint8Array(Int32Array.from(samples).buffer)) .digest(\"hex\");")
        self.stands(self.held, "const told = (samples) => [samples.length, digest(samples), "
                    "samples.findIndex((sample) => sample !== 0), samples.reduce((most, sample) => "
                    "Math.max(most, Math.abs(sample)), 0)];")

    def test_the_output_volume_the_test_has_a_depth_set_is_the_librarys_law(self):
        for word, volume in self.table(self.held, "const DEPTHS = ", ";", self.DEPTHS):
            self.assertEqual(voice.depth(word), volume, word)

    def test_the_runs_of_its_own_the_test_holds_the_network_to_are_the_models(self):
        runs = json.loads(self.one(self.held, r"const RUNS = (\[.*?\]); test\("))
        self.assertEqual((len(runs), len({row[0] for row in runs})), (self.RUNS, self.RUNS))
        for row in runs:
            with self.subTest(run=row[0]):
                self.assertEqual(ran(row, self.preset), row[-2:])
        self.stands(self.held, "const made = (kind, ...args) => kind === \"impulse\"")

    def test_the_voices_the_test_holds_the_network_to_are_the_models_runs_over_the_site_s_sound(self):
        rows = self.table(self.held, "const VOICES = ", ";", self.VOICES)
        self.assertEqual({row[0] for row in rows}, {"AO", "AE"})
        self.assertEqual({row[3] for row in rows}, {0, 1})
        for game, word, bank, phase, left, right in rows:
            with self.subTest(game=game, word=word, bank=bank, phase=phase):
                self.assertEqual(voiced(game, word, bank, phase), [left, right])
        self.stands(self.held, f"const FRAMES = {reverb_trace.FRAMES}, OFF = {reverb_trace.OFF}, "
                    f"TAIL = {reverb_trace.TAIL};")

    def test_the_frames_the_test_has_the_network_stand_still_past_are_more_than_studio_large_s_response_lasts(self):
        frames = int(self.one(self.held, r"assert\.ok\(DORMANT > (\d+)\);"))
        heard = spu.response(self.preset["registers"], self.preset["start"], 1)
        self.assertEqual(frames, len(heard[0]))

    def test_the_test_s_names_of_the_registers_are_the_index_s_and_the_models(self):
        self.stands(self.held, "assert.deepEqual(Object.keys(index.reverb.registers), REVERB, game);")
        self.assertEqual(list(self.preset["registers"]), list(spu.REVERB))


if __name__ == "__main__":
    unittest.main()
