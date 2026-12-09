"""What the reverb's trace adds to the models it prints: stdlib only, no disc."""

import contextlib
import hashlib
import io
import json
import struct
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import reverb_trace  # noqa: E402
import voice_trace  # noqa: E402
from oddmap import spu, voice  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402
from test_voice_trace import ONCE, ROUND, ROW, tone  # noqa: E402

# a tone sent to the reverb whose body ends, and one kept from it whose body goes round
TONES = [tone("sounds/zz/a.vb"), tone("sounds/zz/b.vb", mode=0, pan=20)]
TABLES = voice_trace.Tables("AO", 100, {"Bell": (ROW, {"ONE": TONES, "SENT": TONES[:1] * 2})},
                            {"sounds/zz/a.vb": ONCE, "sounds/zz/b.vb": ROUND})
# a preset of no volume but its input, its same side's reflection and its first echo, in a ring of 0x400 halves
PRESET = {"mode": 2, "start": 0xFF00,
          "registers": {**dict.fromkeys(spu.REVERB, 0), "vLIN": 0x7FFF, "vRIN": 0x7FFF, "vIIR": 0x4000,
                        "vCOMB1": 0x7FFF, "mLSAME": 0x10, "mRSAME": 0x20, "mLCOMB1": 0x0C, "mRCOMB1": 0x1C}}
INDEX = {"reverb": PRESET, "levels": {"AA": {"bank": "ONE", "reverb": 23, "ender": {"bank": "SENT", "reverb": 32}},
                                      "BB": None, "CC": {"bank": "ONE", "reverb": 23}}}


class Trace(unittest.TestCase):
    def test_a_bank_s_depth_is_the_one_its_levels_name_an_ender_s_among_them_and_two_are_refused(self):
        self.assertEqual(reverb_trace.depths(INDEX), {"ONE": 23, "SENT": 32})
        two = {"levels": {**INDEX["levels"], "CC": {"bank": "SENT", "reverb": 16}}}
        with self.assertRaisesRegex(ValueError, "the levels that load SENT name two depths"):
            reverb_trace.depths(two)

    def test_a_voice_is_drawn_to_its_end_or_where_it_would_sound_past_the_frames_keyed_off_and_drawn_for_them(self):
        ends = spu.ends(spu.SAMPLES * (spu.shape(ONCE).end + 1), 0x1000)
        played = {"file": "sounds/zz/a.vb", "pitch": 0x1000}
        self.assertEqual(reverb_trace.drawn(TABLES, played), (ends, None))
        self.assertEqual(reverb_trace.drawn(TABLES, played, ends, 9), (ends, None))
        self.assertEqual(reverb_trace.drawn(TABLES, played, ends - 1, 9), (ends - 1, 9))
        self.assertEqual(reverb_trace.drawn(TABLES, {**played, "pitch": 0}), (reverb_trace.FRAMES, reverb_trace.OFF))
        self.assertEqual(reverb_trace.drawn(TABLES, {"file": "sounds/zz/b.vb", "pitch": 0x1000}, 500, 300),
                         (500, 300))

    def test_a_side_multiplies_a_voice_s_frames_by_it_over_0x4000_cut_down(self):
        self.assertEqual(reverb_trace.sided([-3, 3, 0x7FFF, -0x8000], 0x2000), [-2, 1, 0x3FFF, -0x4000])
        self.assertEqual(reverb_trace.sided([5, -5], 0x4000), [5, -5])

    def test_the_reverb_is_sent_the_sum_of_the_voices_sent_to_it_each_side_apart_and_as_long_as_the_longest(self):
        voices, inputs = reverb_trace.voiced(TABLES, "Bell", "ONE")
        keyed = voice_trace.call(TABLES, "Bell", "ONE")
        self.assertEqual([(held["reverb"], held["frames"], held["off"]) for held in voices],
                         [(True, reverb_trace.drawn(TABLES, keyed[0])[0], None),
                          (False, reverb_trace.FRAMES, reverb_trace.OFF)])
        alone = spu.heard(ONCE, keyed[0]["pitch"], keyed[0]["adsr1"], keyed[0]["adsr2"])
        self.assertEqual(inputs, [reverb_trace.sided(alone, keyed[0]["left"]),
                                  reverb_trace.sided(alone, keyed[0]["right"])])
        _, twice = reverb_trace.voiced(TABLES, "Bell", "SENT")
        self.assertEqual(twice, [[2 * sample for sample in side] for side in inputs])
        _, cut = reverb_trace.voiced(TABLES, "Bell", "SENT", 40, 20)
        self.assertEqual(len(cut[0]), 40)

    def test_samples_are_told_by_their_count_their_digest_of_32_bits_the_first_that_sounds_their_ends_and_peak(self):
        samples = [0, 0, 5, -0x18000] + list(range(20))
        self.assertEqual(reverb_trace.told(samples), {
            "count": 24, "digest": hashlib.sha1(struct.pack("<24i", *samples)).hexdigest(), "sounds": 2,
            "first": [5, -0x18000] + list(range(10)), "last": [16, 17, 18, 19], "peak": 0x18000})
        self.assertEqual(reverb_trace.told([0, 0]), {"count": 2, "digest": hashlib.sha1(bytes(8)).hexdigest(),
                                                     "sounds": None, "first": [], "last": [0, 0], "peak": 0})

    def test_an_input_a_run_makes_up_is_a_sample_on_a_side_a_square_with_its_late_negated_half_or_noise_on_both(self):
        self.assertEqual([reverb_trace.made("impulse", side, 5) for side in (0, 1)], [[[5], [0]], [[0], [5]]])
        self.assertEqual(reverb_trace.made("square", 8, 2, 6, 1), [[8, 8, -8, -8, 8, 8], [-4, 4, 4, -4, -4]])
        self.assertEqual(reverb_trace.made("noise", 3, 2, 7), [[2, 3], [-2, 2]])

    def test_the_port_s_file_tells_samples_by_their_count_digest_first_that_sounds_and_peak(self):
        samples = [0, 0, 5, -9]
        self.assertEqual(reverb_trace.brief(samples), {
            "count": 4, "digest": hashlib.sha1(struct.pack("<4i", *samples)).hexdigest(), "sounds": 2, "peak": 9})
        self.assertIsNone(reverb_trace.brief([0])["sounds"])

    def test_the_runs_of_the_trace_s_own_go_by_names_of_their_own_and_its_calls_are_of_both_games_and_turns(self):
        self.assertEqual(len({why for why, *_ in reverb_trace.OWN}), len(reverb_trace.OWN))
        self.assertEqual(({game for game, *_ in reverb_trace.VOICES}, {phase for *_, phase in reverb_trace.VOICES}),
                         ({"AO", "AE"}, {0, 1}))

    def test_a_call_s_run_is_the_unit_over_its_voices_at_the_depth_of_its_bank_s_levels_for_the_tail_past_them(self):
        with mock.patch.object(reverb_trace, "index", return_value=INDEX), \
                mock.patch.object(voice_trace, "committed", return_value=TABLES):
            got = reverb_trace.traced("AO", "Bell", "SENT", (1,), 3000)
        _, inputs = reverb_trace.voiced(TABLES, "Bell", "SENT")
        run = spu.unit(PRESET["registers"], 0xFF00, inputs, (0x2040, 0x2040), frames=len(inputs[0]) + 3000, phase=1)
        self.assertEqual((got["depth"], got["volume"], list(got["runs"])), (32, 0x2040, [1]))
        self.assertEqual(got["runs"][1], [reverb_trace.told(side) for side in run])
        self.assertEqual(got["input"], [reverb_trace.told(side) for side in inputs])
        self.assertTrue(any(got["runs"][1][0]["first"]))

    def printed(self, *argv):
        said = io.StringIO()
        with contextlib.redirect_stdout(said), mock.patch.object(reverb_trace, "index", return_value=INDEX), \
                mock.patch.object(voice_trace, "committed", return_value=TABLES):
            reverb_trace.main(list(argv))
        return json.loads(said.getvalue())

    def refused(self, *argv):
        said = io.StringIO()
        with contextlib.redirect_stderr(said), self.assertRaises(SystemExit) as stopped, \
                mock.patch.object(reverb_trace, "index", return_value=INDEX), \
                mock.patch.object(voice_trace, "committed", return_value=TABLES):
            reverb_trace.main(list(argv))
        return f"{said.getvalue()}{stopped.exception.code}"

    def test_the_trace_prints_the_run_its_arguments_name(self):
        self.assertEqual(self.printed("AO"), {"game": "AO", "preset": PRESET,
                                              "depths": {"ONE": {"depth": 23, "volume": 0x172E},
                                                         "SENT": {"depth": 32, "volume": 0x2040}}})
        self.assertEqual(self.printed("AO", "--depth", "16,-1,0x10010"), {"depths": {"16": 0x1020, "-1": 0xFEFE,
                                                                                  "65552": 0x1020}})
        with mock.patch.object(reverb_trace, "index", return_value=INDEX), \
                mock.patch.object(voice_trace, "committed", return_value=TABLES):
            want = json.loads(json.dumps(reverb_trace.traced("AO", "Bell", "ONE", (0,), 500, 100, 50)))
        self.assertEqual(self.printed("AO", "Bell", "ONE", "--phase", "0", "--tail", "500", "--frames", "100", "--off",
                                      "50"), want)
        self.assertEqual(list(self.printed("AO", "Bell", "ONE")["runs"]), ["0", "1"])

    def test_the_trace_refuses_what_is_no_run_of_the_models(self):
        for argv, why in [
            (("AO", "Bell", "ONE", "now"), "after the game comes nothing or an effect's word and a bank"),
            (("AO", "Bell", "ONE", "--phase", "2"), "--phase takes 0, 1 or both"),
            (("AO", "--phase", ""), "--phase takes 0, 1 or both"),
            (("AO", "Bell", "--depth", "16"), "--depth takes the game alone"),
            (("AO", "--tail", "x"), "--tail takes whole numbers between commas"),
            (("AO", "Bell", "TWO"), "the index lists no sound Bell in a bank TWO"),
        ]:
            with self.subTest(argv=argv):
                self.assertIn(why, self.refused(*argv))
        two = {**INDEX, "levels": {**INDEX["levels"], "CC": {"bank": "SENT", "reverb": 16}}}
        with mock.patch.object(reverb_trace, "index", return_value=two), self.assertRaises(SystemExit) as stopped:
            reverb_trace.main(["AO"])
        self.assertEqual(str(stopped.exception.code), "the levels that load SENT name two depths")

    def test_the_runs_the_port_is_held_to_take_no_game_and_are_the_file_committed(self):
        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
            reverb_trace.main(["--fixture", str(Path(tmp) / "runs.json")])
            fresh = (Path(tmp) / "runs.json").read_bytes()
        self.assertEqual(fresh, (ROOT / "tests/fixtures/reverb-runs.json").read_bytes(),
                         "reverb-runs.json differs from a fresh run: rerun "
                         "`python3 tools/reverb_trace.py --fixture tests/fixtures/reverb-runs.json`")
        self.assertIn("a game comes first", self.refused("--depth", "16"))

    def test_the_shipped_tables_hold_studio_large_and_a_depth_a_bank(self):
        for game in ("AO", "AE"):
            doc = reverb_trace.index(game)
            self.assertEqual(doc["reverb"]["start"], 0xF204)
            self.assertEqual(set(reverb_trace.depths(doc).values()) - {16, 23, 24, 32}, set())
        self.assertEqual(voice.depth(reverb_trace.depths(reverb_trace.index("AE"))["BONEWERK"]), 0x2040)


if __name__ == "__main__":
    unittest.main()
