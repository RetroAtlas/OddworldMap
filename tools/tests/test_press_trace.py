"""The press's reference, what its trace adds to it and the files of runs it writes: stdlib only, no disc."""

import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import press_trace  # noqa: E402
import spu_trace  # noqa: E402
import voice_trace  # noqa: E402
from oddmap import sequencer, spu  # noqa: E402
from oddmap.paths import ROOT, SITE  # noqa: E402

PAST = 4410                         # the frames past a press's end its voice is drawn for, to be silent
# the hum at either end of its rolls and in the bank of its short body, a tick wet and one dry, Exoddus's blip,
# a fire held, a claw's hum at half scale keyed off, and a note with no row whose body goes round until its hold
CHOSEN = (("AO", "HintFly", "circling", "E1SNDFX", [0, 0]), ("AO", "HintFly", "circling", "E1SNDFX", [6, 254]),
          ("AO", "HintFly", "spelling", "MLSNDFX", [6]), ("AO", "UXB", "red", "RFSNDFX", [0]),
          ("AO", "UXB", "green", "E1SNDFX", [0]), ("AE", "MotionDetector", "laser-stop", "MINES", [0]),
          ("AO", "BackgroundAnimation", "its-fires-roar", "E1SNDFX", [0]),
          ("AE", "SecurityClaw", "as-it-hums-in-the-background", "BONEWERK", [0]), ("AO", "AbeStart", "hum", "MONK", [0]))


class Reference(unittest.TestCase):
    def test_a_press_rolls_each_call_on_its_dice_as_its_brain_would_the_volume_and_then_the_pitch(self):
        hum = {"effect": "HintFly", "before": [[0, 100]]}
        circling = {**hum, "routine": "plain", "volume": [18, 24], "pitch": [-127, 127]}
        spelling = {**hum, "routine": "pitched", "volume": [24, 30], "pitch": 0}
        self.assertEqual(press_trace.asks([circling], [3, 200]), [("HintFly", 21, 73, None)])
        self.assertEqual(press_trace.asks([spelling, circling], [10, 1, 254]),
                         [("HintFly", 27, None, None), ("HintFly", 19, 127, None)])
        sided = {"routine": "scrab", "effect": "scrab/6", "left": [40, 50], "right": [40, 50], "pitch": 0}
        self.assertEqual(press_trace.asks([sided], [7]), [("scrab/6", 0, None, [47, 47])])
        tune = {"routine": "seqsides", "effect": "seq/TUNE", "repeat": 1, "left": 90, "right": 60}
        self.assertEqual(press_trace.asks([tune], [0]), [("seq/TUNE", None, None, [90, 60])])

    def test_a_call_s_dice_bring_each_roll_to_its_ends_a_wide_one_to_the_span_s_signed_number_below_and_above(self):
        call = {"effect": "HintFly", "volume": [18, 24], "pitch": [-127, 127]}
        self.assertEqual(press_trace.ends(call), [([0], [6]), ([0], [254])])
        wide = {"effect": "HintFly", "volume": 30, "pitch": [-300, 300]}
        self.assertEqual(press_trace.ends(wide), [([253, 168], [2, 88])])
        self.assertEqual([press_trace.asks([wide], list(dice))[0][2] for dice in press_trace.ends(wide)[0]], [-900, 300])
        self.assertEqual(press_trace.ends({"effect": "RedTick", "volume": 35, "pitch": 0}), [])

    def test_the_reference_presses_a_note_with_no_row_as_the_model_s_player_keys_it_and_keys_it_off_at_its_hold(self):
        tables = press_trace.tables("AE")
        row = tables.effects["LCDScreen"][0]
        tones = tables.keys["MINES"][f"{row.program}/{row.note}"]
        for volume, pitch in ((3, None), (90, 16)):
            play = {"at": 0, "off_at": 60 * press_trace.BLANKS, "lone": row, "tones": tones, "volume": volume,
                    "pitch": pitch}
            (voices,) = press_trace.press("AE", [play], {}, tables.around)
            keyed = voice_trace.lone(tables, "MINES", row.program, row.note, volume, pitch)
            self.assertEqual([line[:6] for line in voices], [[held[part] for part in (
                "file", "pitch", "left", "right", "adsr1", "adsr2")] for held in keyed], (volume, pitch))
            self.assertEqual({line[8] for line in voices}, {60 * press_trace.BLANKS * press_trace.BLANK})

    def test_the_reference_counts_a_voice_s_frames_off_its_envelope_s_steps_as_the_walk_counts_them_one_by_one(self):
        keys = press_trace.tables("AO").keys["E1SNDFX"]
        compared = 0
        for file, adsr1, adsr2 in sorted({(tone["file"], tone["adsr1"], tone["adsr2"]) for held in keys.values()
                                          for tone in held}):
            body = (SITE / file).read_bytes()
            if spu.shape(body).repeat:
                continue
            for pitch in (0x800, 0x1000):
                for off in (None, 0, 500):
                    self.assertEqual(press_trace.lasting(body, pitch, adsr1, adsr2, off),
                                     spu_trace.lasting(body, pitch, adsr1, adsr2, off), (file, pitch, off))
                    compared += 1
        self.assertEqual(compared, 642)
        for adsr1, adsr2, blocks, off in ((33023, 8128, 1, 17), (36416, 17947, 4, 301)):
            body = b"".join(bytes([0, 1 if n == blocks - 1 else 0]) + bytes(range(1, 15)) for n in range(blocks))
            self.assertEqual(press_trace.lasting(body, 0x1000, adsr1, adsr2, off),
                             spu_trace.lasting(body, 0x1000, adsr1, adsr2, off), (adsr1, adsr2))
        round_ = bytes.fromhex(press_trace.LOOPED["body"])
        self.assertEqual(press_trace.lasting(round_, 0x1000, 33023, 57312, 1470),
                         spu_trace.lasting(round_, 0x1000, 33023, 57312, 1470))
        self.assertIsNone(spu_trace.lasting(round_, 0x1000, 33023, 57312))

    def test_the_frames_a_minute_and_the_longest_a_voice_is_followed_for_are_one(self):
        self.assertEqual(press_trace.MINUTE * press_trace.BLANK, spu_trace.LONGEST)
        self.assertEqual(press_trace.BLANKS * press_trace.BLANK * 30, 44100)


class Trace(unittest.TestCase):
    def test_presses_of_one_sound_that_ask_and_play_the_same_are_named_together_in_the_order_they_are_made(self):
        one, other = [[0], [[30, None]], [["f", 1]]], [[0], [[30, None]], [["f", 2]]]
        lines = [["AO", "T", "a", "B1", *one], ["AO", "T", "a", "B2", *other], ["AO", "T", "a", "B3", *one],
                 ["AO", "T", "b", "B1", *one], ["AE", "T", "a", "B1", *one]]
        self.assertEqual(press_trace.alike(lines), [
            ["AO", "T", "a", ["B1", "B3"], *one], ["AO", "T", "a", ["B2"], *other], ["AO", "T", "b", ["B1"], *one],
            ["AE", "T", "a", ["B1"], *one]])

    def test_a_catalogue_of_one_sound_is_pressed_in_each_bank_that_keys_it_at_either_end_of_its_rolls(self):
        cards = json.loads((SITE / "soundcards.json").read_text())
        (entry,) = [entry for entry in cards["AO"]["HintFly"]["sounds"] if entry["id"] == "circling"]
        lines = press_trace.pressings({"AO": {"HintFly": {"sounds": [entry]}}})
        banks = [name for name, toned in press_trace.tables("AO").effects["HintFly"][1].items() if toned]
        self.assertEqual([line[:5] for line in lines],
                         [["AO", "HintFly", "circling", name, dice] for name in banks for dice in ([0, 0], [6, 254])])
        for _, _, _, name, dice, asked, voices in lines:
            self.assertEqual(asked, [[volume, pitch] for _, volume, pitch, _ in press_trace.asks(entry["calls"], dice)])
            self.assertEqual(voices, press_trace.voiced("AO", name, press_trace.asks(entry["calls"], dice),
                                                        entry["calls"]))
        drawn = press_trace.digested(lines)
        self.assertEqual(sorted(tuple(line[:6]) for line in drawn),
                         sorted({tuple(voice[:6]) for *_, voices in lines for voice in voices}))
        file, pitch, adsr1, adsr2, off, frames, sha = drawn[0]
        self.assertEqual(sha, spu.digest(spu.heard((SITE / file).read_bytes(), pitch, adsr1, adsr2, frames, 0, off)))

    def test_the_bank_made_up_keys_each_tone_as_often_as_listed_and_its_bodies_end_or_go_round(self):
        keys, bodies = press_trace.made_bank()
        self.assertEqual([len(keys[key]) for key in ("0/60", "2/60")], [22, 2])
        self.assertEqual([tone["priority"] for tone in keys["2/60"]], [20, 30])
        self.assertEqual({tone["file"] for held in keys.values() for tone in held}, set(bodies))
        self.assertEqual({name: (len(body) // spu.BLOCK, spu.shape(body).repeat) for name, body in bodies.items()},
                         {f"made/{name}.vb": tuple(held) for name, held in press_trace.MADE["bodies"].items()})

    def test_a_chunk_of_events_made_up_is_a_sequence_whose_notes_the_model_keys_at_their_blanks(self):
        def keyed(off):
            seq = sequencer.Sequence("AO", press_trace.chunk([[0, 0, "program", 5], [0, 0, "on", 60], [off, 0, "off", 60]]))
            seq.play(1)
            return [(blank, call[0], *call[3:5]) for blank in range(12) for call in seq.tick() if call[0] != "off"]

        (on, *note), (off, *same) = keyed(3)
        self.assertEqual((on, note, same), (0, ["key_on", 5, 60], ["key_off", 5, 60]))
        self.assertEqual(keyed(7)[1][0] - off, 4)

    def test_each_voice_of_the_presses_chosen_is_silent_past_the_frames_it_is_drawn_for(self):
        held = json.loads((ROOT / "tests/fixtures/press-runs.json").read_text())
        drawn = {tuple(line[:6]): line[6] for line in held["drawn"]}
        for game_key, kind, name, bank, dice in CHOSEN:
            (voices,) = [voices for of, type_, id_, banks, rolled, _, voices in held["pressed"]
                         if (of, type_, id_, rolled) == (game_key, kind, name, dice) and bank in banks]
            self.assertTrue(voices, name)
            for file, pitch, adsr1, adsr2, off, frames, *_ in voices:
                body = (SITE / file).read_bytes()
                heard = spu.heard(body, pitch, adsr1, adsr2, frames + PAST, 0, off)
                self.assertEqual((spu.digest(heard[:frames]), any(heard[frames:])),
                                 (drawn[file, pitch, adsr1, adsr2, off, frames], False), (name, bank))

    def test_the_runs_the_press_is_held_to_are_the_files_committed_and_a_file_of_another_name_is_refused(self):
        for name in press_trace.PORTS:
            with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
                press_trace.main(["--fixture", str(Path(tmp) / name)])
                fresh = (Path(tmp) / name).read_bytes()
            self.assertEqual(fresh, (ROOT / "tests/fixtures" / name).read_bytes(),
                             f"{name} differs from a fresh run: rerun "
                             f"`python3 tools/press_trace.py --fixture tests/fixtures/{name}`")
        with contextlib.redirect_stderr(io.StringIO()) as said, self.assertRaises(SystemExit):
            press_trace.main(["--fixture", "runs.json"])
        self.assertIn("--fixture takes a file named press-runs.json or press-edges-runs.json", said.getvalue())


if __name__ == "__main__":
    unittest.main()
