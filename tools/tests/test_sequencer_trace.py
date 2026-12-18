"""The sequencer's trace over chunks made up and a disc's sequences held by a
stand-in: stdlib only, no disc."""

import contextlib
import hashlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import sequencer_trace  # noqa: E402
from oddmap import sequencer  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402

TWO = sequencer.chunk(sequencer.notes(2))
CALLS = [[0, "key_on", 0, 48, 100, 64], [7, "key_off", 0, 48], [14, "key_on", 0, 49, 100, 64], [22, "key_off", 0, 49],
         [29, "off"], [29, "off"]]


class Runs(unittest.TestCase):
    def test_a_run_is_the_opens_timing_its_volumes_and_every_call_by_its_blank_with_their_digest(self):
        self.assertEqual(sequencer_trace.run("AO", TWO), {
            "bpm": 120, "step": 160, "left": 127, "right": 127, "blanks": 30, "plays": 29, "calls": CALLS,
            "digest": hashlib.sha1(json.dumps(CALLS, separators=(",", ":")).encode()).hexdigest()})
        self.assertEqual(sequencer_trace.digest(CALLS), "a98ed5d78e72b0fd88db603ccdc1938b8052a6b1")

    def test_a_run_takes_its_repeat_volumes_rate_stop_and_limit_by_the_games_build(self):
        got = sequencer_trace.run("AE", TWO, 2, 0x10000, 300, 50, ((20, "stop", None),))
        self.assertEqual({key: got[key] for key in ("step", "left", "right", "blanks")},
                         {"step": 192, "left": 0, "right": 127, "blanks": 21})
        self.assertEqual(got["calls"][-3:], [[18, "key_off", 0, 49], [20, "off"], [20, "off"]])
        self.assertEqual(sequencer_trace.run("AO", TWO, left=0x10000)["left"], 1)
        self.assertEqual(sequencer_trace.run("AO", TWO, 0, later=((9, "stop", None),))["calls"][2:],
                         [[9, "off"], [9, "off"]])
        played = sequencer_trace.run("AO", TWO, later=((9, "stop", None), (12, "play", 1)))
        self.assertEqual((played["blanks"], played["calls"][1:5]), (42, [[7, "key_off", 0, 48], [9, "off"], [9, "off"],
                                                                         [12, "key_on", 0, 48, 100, 64]]))
        self.assertEqual({key: sequencer_trace.run("AO", TWO, limit=5)[key] for key in ("blanks", "calls")},
                         {"blanks": 5, "calls": CALLS[:1]})

    def test_a_run_counts_how_often_the_test_says_it_plays_after_each_thing_done_later_and_each_blank(self):
        def plays(*args, **said):
            return sequencer_trace.run("AO", TWO, *args, **said)["plays"]
        self.assertEqual(plays(), 29, "not in the blank its last play ends in")
        self.assertEqual(plays(0, later=((9, "stop", None),)), 9, "nor from a stop's call on")
        self.assertEqual(plays(later=((9, "stop", None), (12, "play", 1))), 39, "and again from a play's")
        self.assertEqual(plays(later=((9, "stop", None), (9, "play", 1))), 39, "a stop and a play in one blank")
        self.assertEqual(plays(later=((9, "play", 1),)), 30, "a play while it plays")

    def test_a_run_holds_its_fields_stood_by_hand_and_says_what_the_model_refuses(self):
        muted = sequencer_trace.run("AO", TWO, hand=(("mute", 1),))
        self.assertEqual(muted["calls"], [[29, "off"], [29, "off"]])
        panned = sequencer_trace.run("AO", TWO, hand=((("pan", 0), 20),))
        self.assertEqual(panned["calls"][0], [0, "key_on", 0, 48, 100, 20])
        self.assertEqual(sequencer_trace.run("AO", sequencer.chunk(sequencer.notes(1), version=2)),
                         {"refused": "a sequence of version 2, which the library's open refuses"})
        refused = sequencer_trace.run("AO", sequencer.chunk([(5, b"\x40")] + sequencer.notes(1)))
        self.assertEqual(refused, {"refused": "a data byte with no status of an event before it, which the library "
                                              "drops"})

    def test_an_exemplar_is_run_plain_twice_played_again_stopped_and_played_for_good_at_pal_and_past_a_byte(self):
        got = sequencer_trace.exemplar("AO", TWO)
        self.assertEqual({name: (run["blanks"], len(run["calls"]), run["left"], run["step"]) for name, run in got.items()},
                         {"plain": (30, 6, 127, 160), "twice": (60, 10, 127, 160), "played again": (60, 10, 127, 160),
                          "stopped and played": (45, 10, 127, 160), "for good": (76, 13, 127, 160),
                          "PAL": (25, 6, 127, 192), "past a byte": (30, 6, 1, 160)})
        self.assertEqual(got["for good"]["calls"][-2:], [[75, "off"], [75, "off"]])
        self.assertEqual(sequencer_trace.exemplar("AE", TWO)["played again"]["blanks"], 83,
                         "Exoddus's play putting the read position back")

    def test_the_ways_an_exemplar_is_run_are_what_each_run_is_handed(self):
        handed, ways = sequencer_trace.handed, dict(sequencer_trace.ways("AO", TWO))
        self.assertEqual(handed(), {"repeat": 1, "left": 127, "right": 127, "rate": 60, "hand": (), "later": (),
                                    "limit": 1_000_000})
        self.assertEqual(ways, {
            "plain": handed(), "twice": handed(2), "played again": handed(2, later=((15, "play", 2),)),
            "stopped and played": handed(later=((15, "stop", None), (15, "play", 1))),
            "for good": handed(0, later=((75, "stop", None),)), "PAL": handed(rate=50),
            "past a byte": handed(left=0x10000, right=300)})
        self.assertEqual(sequencer_trace.exemplar("AE", TWO)["PAL"], sequencer_trace.run("AE", TWO, **ways["PAL"]))

    def test_a_case_is_a_run_by_what_it_is_handed_with_what_is_said_of_it_and_its_calls_by_their_count(self):
        made = sequencer_trace.handed(2, 90, 40, 50, ((("pan", 3), 20), ("mute", 4)), ((5, "stop", None),), 4000)
        ran = sequencer_trace.run("AO", TWO, **made)
        self.assertEqual(sequencer_trace.case("a stop", "AO", {"chunk": 3}, made, TWO, refusal=None), {
            "for": "a stop", "game": "AO", "chunk": 3, "repeat": 2, "left": 90, "right": 40, "rate": 50,
            "hand": [["pan", 3, 20], ["mute", 4]], "later": [[5, "stop", None]], "limit": 4000, "refusal": None,
            "run": {**ran, "calls": len(ran["calls"])}})
        cut = sequencer_trace.case("cut short", "AE", {"file": "a.seq"}, sequencer_trace.handed(), TWO[:-4])
        self.assertEqual((list(cut)[:3], cut["run"]), (["for", "game", "file"], {"refused": sequencer.RUN_OUT}))

    def test_the_runs_by_hand_are_each_plan_over_each_chunk_made_up_with_what_it_is_for(self):
        got = sequencer_trace.by_hand("AO")
        self.assertEqual((len(got), sum("refused" in run for run in got)), (42, 5))
        self.assertEqual({key: got[0][key] for key in ("for", "refusal", "repeat", "left", "right", "rate", "later",
                                                       "hand")},
                         {"for": "a header that opens on S", "refusal": None, "repeat": 1, "left": 127, "right": 127,
                          "rate": 60, "later": [], "hand": []})
        self.assertEqual([run["hand"] for run in got if run["hand"]][:3], [[["pan", 3, 20]], [["pan", 3, 100]],
                                                                          [["mute", 4]]])
        self.assertEqual({run["refusal"] for run in got if "refused" in run}, {"open", "play"})
        self.assertEqual([run["refused"][:30] for run in got if "refused" in run][:2],
                         ["no sequence: its first byte is", "a sequence of version 2, which"])
        stopped = [run for run in got if run["for"] == "a stop at the first blank and at the second"]
        self.assertEqual([(run["later"], run["blanks"], run["calls"][:2]) for run in stopped],
                         [([[0, "stop", None]], 1, [[0, "off"], [0, "off"]]),
                          ([[1, "stop", None]], 2, [[0, "key_on", 0, 48, 100, 64], [1, "off"]])])
        self.assertEqual([run["blanks"] for run in got if run["for"] == "deltas of four bytes"], [300])


class Tool(unittest.TestCase):
    HELD = {"GUN": TWO, "OHM": sequencer.chunk(sequencer.notes(3, channel=2)), "D1AMB": TWO, "POSITIV9": TWO,
            "FLEECHES": TWO, "SV_2_1": TWO, "MUSIC": TWO}

    def trace(self, *argv, held=None):
        """what the tool prints over discs whose sequences a stand-in holds"""
        said = io.StringIO()
        with mock.patch.object(sequencer_trace, "chunks", return_value=self.HELD if held is None else held), \
                contextlib.redirect_stdout(said):
            sequencer_trace.main(["--game", "AO", "--disc", "one.bin", *argv])
        return json.loads(said.getvalue())

    def test_the_census_sequences_the_discs_hold_are_digested_and_the_exemplars_they_hold_run_in_full(self):
        got = self.trace()
        plain = {"blanks": 30, "calls": 6, "digest": sequencer_trace.digest(CALLS)}
        self.assertEqual(got["sequences"], {"GUN": plain, "OHM": {"blanks": 45, "calls": 8, "digest": sequencer_trace.run(
            "AO", self.HELD["OHM"])["digest"]}, "POSITIV9": plain})
        self.assertEqual({name: held["for"] for name, held in got["exemplars"].items()},
                         {"GUN": "a delay before its first note", "OHM": "three channels",
                          "POSITIV9": "nine notes at once", "FLEECHES": "a first delay", "D1AMB": "bends",
                          "SV_2_1": "controller 7"})
        self.assertEqual(sequencer_trace.exemplar("AO", self.HELD["OHM"]), {
            run: held for run, held in got["exemplars"]["OHM"].items() if run != "for"})
        self.assertEqual(got["exemplars"]["GUN"]["twice"], sequencer_trace.run("AO", TWO, 2))
        lacking = {name: body for name, body in self.HELD.items() if name not in ("FLEECHES", "SV_2_1")}
        self.assertEqual(set(self.trace(held=lacking)["exemplars"]), {"GUN", "OHM", "POSITIV9", "D1AMB"})

    def test_sequences_named_are_run_under_the_options_given_and_one_on_no_disc_is_refused(self):
        got = self.trace("--sequence", "GUN", "MUSIC", "--repeat", "2", "--left", "90", "--right", "40", "--rate", "50",
                         "--stop", "20")
        self.assertEqual(got, {"game": "AO", "runs": {name: sequencer_trace.run("AO", TWO, 2, 90, 40, 50,
                                                                                ((20, "stop", None),))
                                                      for name in ("GUN", "MUSIC")}})
        said = io.StringIO()
        with contextlib.redirect_stderr(said), self.assertRaises(SystemExit):
            self.trace("--sequence", "GUN", "NONE")
        self.assertIn("no sequence NONE in the discs' archives", said.getvalue())

    def test_the_runs_by_hand_need_no_disc_and_the_rest_ask_for_one(self):
        said = io.StringIO()
        with contextlib.redirect_stdout(said):
            sequencer_trace.main(["--game", "AE", "--hand"])
        self.assertEqual(len(json.loads(said.getvalue())["hand"]), 42)
        with mock.patch.dict(sequencer_trace.os.environ, {"ODDWORLD_DISC_AO": ""}), \
                contextlib.redirect_stderr(io.StringIO()) as said, self.assertRaises(SystemExit):
            sequencer_trace.main(["--game", "AO"])
        self.assertIn("no disc image: pass --disc or set $ODDWORLD_DISC_AO", said.getvalue())

    def test_the_runs_the_port_is_held_to_need_neither_a_game_nor_a_disc_and_the_rest_ask_for_a_game(self):
        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
            sequencer_trace.main(["--fixture", str(Path(tmp) / "runs.json")])
            fresh = (Path(tmp) / "runs.json").read_bytes()
        self.assertEqual(fresh, (ROOT / "tests/fixtures/sequencer-runs.json").read_bytes(),
                         "sequencer-runs.json differs from a fresh run: rerun "
                         "`python3 tools/sequencer_trace.py --fixture tests/fixtures/sequencer-runs.json`")
        with contextlib.redirect_stderr(io.StringIO()) as said, self.assertRaises(SystemExit):
            sequencer_trace.main(["--hand"])
        self.assertIn("no game: pass --game", said.getvalue())

    def test_a_sequence_whose_bytes_differ_from_disc_to_disc_is_refused(self):
        with mock.patch.object(sequencer_trace, "held", side_effect=[{"GUN": TWO}, {"GUN": TWO + b"\0"}]), \
                mock.patch.object(sequencer_trace, "executable", return_value=("SLUS", b"")), \
                mock.patch.object(sequencer_trace, "Disc"), self.assertRaises(SystemExit) as raised:
            sequencer_trace.chunks(["one.bin", "two.bin"], "AE")
        self.assertEqual(raised.exception.code, "GUN is not the same bytes on every disc")
        with mock.patch.object(sequencer_trace, "held", side_effect=[{"GUN": TWO}, {"GUN": TWO, "OHM": TWO}]), \
                mock.patch.object(sequencer_trace, "executable", return_value=("SLUS", b"")), \
                mock.patch.object(sequencer_trace, "Disc"):
            self.assertEqual(sequencer_trace.chunks(["one.bin", "two.bin"], "AE"), {"GUN": TWO, "OHM": TWO})


if __name__ == "__main__":
    unittest.main()
