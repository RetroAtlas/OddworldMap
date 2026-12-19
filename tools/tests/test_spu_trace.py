"""What the SPU's trace adds to the model it runs, and the file of runs it writes: stdlib only, no disc."""

import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import spu_trace  # noqa: E402
from oddmap import spu  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402


class Trace(unittest.TestCase):
    def test_a_body_made_up_is_its_blocks_each_a_header_its_flags_and_fourteen_bytes(self):
        self.assertEqual(spu_trace.body((0x12, 3, "ab" * 14), (0, 1, spu_trace.NONE)),
                         bytes([0x12, 3]) + bytes([0xAB] * 14) + bytes([0, 1]) + bytes(14))
        self.assertEqual(spu_trace.flagged(4, 7), bytes([0, 4]) + bytes(14) + bytes([0, 7]) + bytes(14))
        self.assertEqual({len(data) % spu.BLOCK for data in spu_trace.BODIES.values()}, {0})
        self.assertEqual(sorted(spu_trace.BODIES),
                         ["EIGHTH", "FILTERS", "HELD", "LATER", "NINTH", "ONCE", "OPENS", "OTHER", "WAVE"])

    def test_a_voice_sounds_to_its_body_s_end_or_to_the_frame_its_level_comes_to_none_after_it_has_sounded(self):
        once, wave = spu_trace.BODIES["ONCE"], spu_trace.BODIES["WAVE"]
        self.assertEqual(spu_trace.lasting(once, 0x2000, 0x80FF, 0x1FC0), spu.ends(2 * spu.SAMPLES, 0x2000))
        levels = spu_trace.sounding(wave, 0x1000, 0x80FF, 0xDFE0, 100)
        self.assertEqual((levels[:spu.QUIET], levels[spu.QUIET] > 0, levels[-1] > 0), ([0] * spu.QUIET, True, True))
        self.assertEqual(spu_trace.lasting(wave, 0x1000, 0x80FF, 0xDFE0, 100), len(levels))
        self.assertEqual(spu.envelope(0x80FF, 0xDFE0, len(levels) + 1 - spu.QUIET, 0, 100 - spu.QUIET)[-1], 0)

    def test_the_steps_of_levels_are_the_frames_whose_level_is_not_the_one_before_it(self):
        self.assertEqual(spu_trace.steps([0, 0, 5, 5, 0, 7]), [[2, 5], [4, 0], [5, 7]])
        self.assertEqual(spu_trace.steps([3, 3]), [[0, 3]])

    def test_a_refusal_is_held_to_the_words_kept_and_none_or_one_in_other_words_is_an_error(self):
        self.assertEqual(spu_trace.refuses("no end", spu.shape, spu_trace.flagged(0)), "no end")
        for why, data in (("no end", spu_trace.flagged(1)), ("no start", spu_trace.flagged(0))):
            with self.assertRaises(ValueError) as wrong:
                spu_trace.refuses(why, spu.shape, data)
            self.assertIn("the model does not refuse", str(wrong.exception))

    def test_the_runs_the_port_is_held_to_are_the_file_committed(self):
        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
            spu_trace.main(["--fixture", str(Path(tmp) / "spu-runs.json")])
            fresh = (Path(tmp) / "spu-runs.json").read_bytes()
        self.assertEqual(fresh, (ROOT / "tests/fixtures/spu-runs.json").read_bytes(),
                         "spu-runs.json differs from a fresh run: rerun "
                         "`python3 tools/spu_trace.py --fixture tests/fixtures/spu-runs.json`")
        held = json.loads(fresh)
        self.assertEqual(len({rule[0] for rule in held["rules"]}), len(spu_trace.RULES))
        self.assertEqual({game for game, *_ in held["carried"]}, {"AO", "AE"})
        self.assertEqual({file.split("/")[1] for file, *_ in held["shipped"]}, {"ao", "ae"})


if __name__ == "__main__":
    unittest.main()
