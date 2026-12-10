"""What the pass's trace adds to the models it runs, and the file of runs it writes: stdlib only, no disc."""

import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import hintfly_trace  # noqa: E402
import lcd_trace  # noqa: E402
import pass_trace  # noqa: E402
import voice_trace  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402


class Trace(unittest.TestCase):
    def test_a_voice_started_is_told_by_its_body_pitch_and_rate_its_gains_its_send_its_priority_and_its_words(self):
        held = {"file": "f", "pitch": 1, "rate": 2.5, "gains": [3, 4], "reverb": True, "priority": 5, "adsr1": 6,
                "adsr2": 7, "left": 8, "right": 9}
        self.assertEqual(pass_trace.started(held), ["f", 1, 2.5, 3, 4, True, 5, 6, 7])

    def test_a_swarms_askings_are_its_runs_sounds_each_by_its_tick_volume_and_pitch(self):
        flies = hintfly_trace.committed()
        said = hintfly_trace.trace(flies, 0, 20, seed=44)["sounds"][pass_trace.WORD].split()
        self.assertEqual(pass_trace.askings(flies, 44, 20), [[int(part) for part in asked.split(":")] for asked in said])
        self.assertGreater(len(said), 1)
        self.assertNotEqual(pass_trace.askings(flies, 44, 20), pass_trace.askings(flies, 37, 20))
        self.assertEqual(pass_trace.askings(flies, 44, 0), [])

    def test_a_screens_ticks_are_its_records_runs_through_the_tick_named(self):
        game_key, level, path, place, _, last = pass_trace.SCREENS[0]
        tables, screens = lcd_trace.committed(game_key)
        record = next(record for *named, record in screens if named == [level, path, place])
        said = lcd_trace.trace(game_key, tables, place, record, last)["sounds"]["LCDScreen"].split()
        ticks = pass_trace.ticks(game_key, level, path, place, last)
        self.assertEqual(ticks, [int(tick.split(":")[0]) for tick in said])
        self.assertGreater(len(ticks), 2)
        self.assertEqual(pass_trace.ticks(game_key, level, path, place, ticks[1]), ticks[:2])

    def test_a_banks_files_are_the_bodies_of_the_sounds_given_that_can_be_heard_each_once_in_the_sounds_order(self):
        tables = voice_trace.committed("AO")
        (red,), (green,) = (pass_trace.files(tables, "E1SNDFX", (word,)) for word in ("RedTick", "GreenTick"))
        self.assertNotEqual(red, green)
        self.assertEqual(pass_trace.files(tables, "E1SNDFX", ("RedTick", "GreenTick", "RedTick")), [red, green])
        self.assertEqual(pass_trace.files(tables, "E1SNDFX", ("GreenTick", "RedTick")), [green, red])
        self.assertEqual(pass_trace.files(tables, "E1SNDFX", ("SligShoot", "Bell", "RedTick")), [red])
        self.assertIn("SligShoot", tables.effects)
        self.assertEqual(pass_trace.files(tables, "NOWHERE", pass_trace.HEARD), [])
        self.assertEqual(pass_trace.files(tables, "D2ENDER", ("HintFly",)), [])

    def test_an_envelope_rests_where_the_model_brings_it_near_its_top_within_its_first_frames_for_good(self):
        self.assertTrue(pass_trace.rests(0x80FF, 0xDFE0))
        for adsr1, adsr2 in ((0xC0FF, 0xDFE0), (0x80FE, 0xDFE0), (0x80FF, 0xC000), (0x80FF, 0xDFA0)):
            self.assertFalse(pass_trace.rests(adsr1, adsr2), (hex(adsr1), hex(adsr2)))

    def test_the_runs_the_pass_is_held_to_are_the_file_committed(self):
        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
            pass_trace.main(["--fixture", str(Path(tmp) / "pass-runs.json")])
            fresh = (Path(tmp) / "pass-runs.json").read_bytes()
        self.assertEqual(fresh, (ROOT / "tests/fixtures/pass-runs.json").read_bytes(),
                         "pass-runs.json differs from a fresh run: rerun "
                         "`python3 tools/pass_trace.py --fixture tests/fixtures/pass-runs.json`")
        held = json.loads(fresh)
        self.assertEqual(len({why for why, *_ in held["moving"]}), len(pass_trace.MOVING))
        self.assertEqual({game_key for game_key, *_ in held["ticked"]}, {"AO", "AE"})
        self.assertEqual(sorted(held["tones"]), sorted({name for name in held["marked"]["tones"] if name != "HUM"}
                                                       | {held[part]["tone"] for part in ("bell", "panned")}))


if __name__ == "__main__":
    unittest.main()
