"""What the allocator's trace adds to the model it runs: stdlib only, no disc."""

import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pool_trace  # noqa: E402
from oddmap import voice  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402

REST, NAMED = (1, 9, 3, 5), (4, 0, 7, 1, 2)


class Trace(unittest.TestCase):
    def test_a_run_stands_the_voices_named_and_the_rest_as_handed_and_tells_each_by_four_numbers(self):
        got = pool_trace.run("AO", "m0", rest=REST, stood=[NAMED])
        self.assertEqual(got, {"answers": [], "voices": [*REST] * 4 + [*NAMED[1:]] + [*REST] * (voice.VOICES - 5)})
        self.assertEqual(pool_trace.replay("AE", "m5")[0].reserved, 5)
        self.assertEqual(pool_trace.replay("AE", "m0", mask=6)[0].reserved, 0)
        self.assertEqual(pool_trace.replay("AE", "5", mask=6)[0].reserved, 6)

    def test_a_step_that_keys_a_tone_or_keys_off_answers_and_the_others_answer_nothing(self):
        self.assertEqual(pool_trace.run("AO", "5 127 0")["answers"], [0, 1, 2])
        self.assertEqual(len(pool_trace.run("AO", "5 5@0/64/60 x0 n0/64/60 k0 s3 m1 ~3@100*2")["answers"]), 4)

    def test_the_runs_go_by_names_of_their_own_and_are_of_both_games(self):
        self.assertEqual(len({why for why, *_ in pool_trace.RUNS}), len(pool_trace.RUNS))
        self.assertEqual({game for _, game, *_ in pool_trace.RUNS}, {"AO", "AE"})

    def printed(self, *argv):
        said = io.StringIO()
        with contextlib.redirect_stdout(said):
            pool_trace.main(list(argv))
        return json.loads(said.getvalue())

    def test_the_trace_prints_the_run_its_arguments_name_and_refuses_what_is_none(self):
        self.assertEqual(self.printed("AO", "m0", "--rest", "1,9,3,5", "--stood", "4,0,7,1,2"),
                         {"game": "AO", "steps": "m0", **pool_trace.run("AO", "m0", rest=REST, stood=[NAMED])})
        self.assertEqual(self.printed("AE", "x1 s4", "--mask", "6")["answers"],
                         pool_trace.run("AE", "x1 s4", mask=6)["answers"])
        for argv, why in [(("AO",), "a game and the steps of a run"),
                          (("AO", "5", "--rest", "1,2"), "--rest takes four numbers and --stood five a voice"),
                          (("AO", "5", "--stood", "1,2,3,4"), "--rest takes four numbers and --stood five a voice"),
                          (("AO", "5", "--mask", "z"), "--mask takes a hexadecimal number")]:
            with self.subTest(argv=argv), contextlib.redirect_stderr(io.StringIO()) as said, \
                    self.assertRaises(SystemExit):
                pool_trace.main(list(argv))
            self.assertIn(why, said.getvalue())

    def test_the_runs_the_port_is_held_to_take_no_game_and_are_the_file_committed(self):
        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
            pool_trace.main(["--fixture", str(Path(tmp) / "runs.json")])
            fresh = (Path(tmp) / "runs.json").read_bytes()
        self.assertEqual(fresh, (ROOT / "tests/fixtures/pool-runs.json").read_bytes(),
                         "pool-runs.json differs from a fresh run: rerun "
                         "`python3 tools/pool_trace.py --fixture tests/fixtures/pool-runs.json`")


if __name__ == "__main__":
    unittest.main()
