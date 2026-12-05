"""The model of what each class's routine makes of a word, over rows and dice
made up and worked by hand, and the trace that prints its calls over the
site's tables. Stdlib only, no disc."""

import contextlib
import io
import json
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import class_trace  # noqa: E402
from oddmap import classes  # noqa: E402
from oddmap.classes import FULL, HALF, Call  # noqa: E402
from oddmap.voice import World  # noqa: E402

ODD = 0xC000
DICE = bytes(range(256))            # a byte of the dice is the cursor it is read at
# row p of each class's table at a volume of 30 + p, the voices' 50 + p, and a pitch from -p to p
LENGTHS = {"move": 30, "voice": 29, "sligmove": 17, "sligspeak": 15, "slog": 20, "scrab": 9, "paramite": 10,
           "elum": 12, "fleech": 17, "glukstep": 3, "glukspeak": 12}
ROWS = {short: [(30 + 20 * (short == "voice") + p, -p, p) for p in range(count)] for short, count in LENGTHS.items()}


def run(game_key, table, cursor=0, sequences=None, played=None, **call):
    dice = World(game_key, DICE, cursor)
    return classes.calls(game_key, table, Call(**call), ROWS, dice, sequences, played), dice.cursor


class Oddysee(unittest.TestCase):
    def test_a_voice_plays_its_row_at_the_volume_handed_or_its_own_two_thirds_at_half_scale(self):
        self.assertEqual(run("AO", "voice", word=3, pitch=-40), ([("mono", "voice", 3, 53, -40, -40)], 0))
        self.assertEqual(run("AO", "voice", word=3, volume=9), ([("mono", "voice", 3, 9, 0, 0)], 0))
        self.assertEqual(run("AO", "voice", word=3, scale=HALF), ([("mono", "voice", 3, 35, 0, 0)], 0))
        self.assertEqual(run("AO", "voice", word=3, volume=-100, scale=HALF), ([("mono", "voice", 3, -66, 0, 0)], 0))
        self.assertEqual(run("AO", "voice", word=3, scale=None), ([("mono", "voice", 3, 53, 0, 0)], 0))
        self.assertEqual(run("AO", "voice", word=0x103), run("AO", "voice", word=3), "by the word's low byte")

    def test_the_heros_laugh_is_the_other_in_the_board_room_and_rupture_farms_return(self):
        for level, hero, scale, place in ((12, True, FULL, 11), (13, True, FULL, 11), (1, True, FULL, 8),
                                          (12, False, FULL, 8), (12, True, None, 8)):
            self.assertEqual(run("AO", "voice", word=8, level=level, hero=hero, scale=scale)[0][0][2], place,
                             (level, hero, scale))

    def test_the_whistles_and_oops_are_sequences(self):
        for word, sequence, loud, quiet in ((1, 20, 127, 90), (2, 19, 127, 90), (16, 23, 110, 85)):
            self.assertEqual(run("AO", "voice", word=word), ([("seq", sequence, 1, loud, loud)], 0))
            self.assertEqual(run("AO", "voice", word=word, scale=HALF), ([("seq", sequence, 1, quiet, quiet)], 0))
            self.assertEqual(run("AO", "voice", word=word, scale=None), ([("seq", sequence, 1, loud, loud)], 0))
        told = {20: (3, 4)}
        self.assertEqual(run("AO", "voice", word=1, scale=HALF, played=told)[0], [("seq", 20, 1, 4, 4)],
                         "at the volumes played")
        self.assertEqual(run("AO", "voice", word=16, played=told)[0], [("seq", 23, 1, 110, 110)],
                         "the base discs' for a sequence played at none")

    def test_a_move_is_a_row_of_the_movement_table_by_a_switch_on_its_word(self):
        self.assertEqual(run("AO", "move", word=0, pitch=7), ([("mono", "move", 11, 40, 7, 0x7FFF)], 0))
        self.assertEqual(run("AO", "move", cursor=4, word=1), ([("mono", "move", 11, 54, 0, 0x7FFF)], 6),
                         "a walk's row rolled from 10 to 12 and its volume from 54 to 58, in that order")
        self.assertEqual(run("AO", "move", cursor=8, word=2, volume=5), ([("mono", "move", 15, 5, 0, 0x7FFF)], 9))
        self.assertEqual(run("AO", "move", cursor=8, word=2), ([("mono", "move", 15, 70, 0, 0x7FFF)], 10),
                         "a run's row rolled from 13 to 15 and its volume from 66 to 70")
        for word, place in ((3, 5), (4, 4), (6, 2), (7, 16), (8, 6), (10, 19), (12, 25), (14, 17), (16, 19),
                            (17, 20), (18, 21), (19, 22), (20, 23), (21, 24), (22, 0), (255, 0)):
            self.assertEqual(run("AO", "move", word=word), ([("mono", "move", place, 30 + place, 0, 0x7FFF)], 0), word)
        self.assertEqual(run("AO", "move", word=4, scale=HALF), ([("mono", "move", 4, 22, 0, 0x7FFF)], 0))
        self.assertEqual(run("AO", "move", word=15), ([], 0))
        for word in (9, 11):
            self.assertEqual(run("AO", "move", word=word), ([("plain", 37, 35, 0)], 0))
            self.assertEqual(run("AO", "move", word=word, scale=HALF), ([("plain", 37, 20, 0)], 0))
        for level, place in ((1, 2), (12, 2), (13, 2), (0, 9), (2, 9)):
            self.assertEqual(run("AO", "move", word=13, level=level)[0][0][2], place, level)

    def test_a_soft_landing_is_two_rows_at_the_volume_handed_or_half_their_own_at_half_scale(self):
        both = [("mono", "move", 2, -100, 3, 0x7FFF), ("mono", "voice", 18, -100, 3, 0x7FFF)]
        self.assertEqual(run("AO", "move", word=5, volume=-100, pitch=3, scale=HALF), (both, 0))
        self.assertEqual(run("AO", "move", word=5, scale=HALF),
                         ([("mono", "move", 2, 16, 0, 0x7FFF), ("mono", "voice", 18, 24, 0, 0x7FFF)], 0),
                         "the second at half the movement table's row 18, not the voices'")
        self.assertEqual(run("AO", "move", word=5)[0][0][3], 0, "none handed at full scale is none")

    def test_a_sligs_move_is_both_sides_at_its_row_halved_at_any_scale_but_whole_and_two_thirds_at_half(self):
        self.assertEqual(run("AO", "sligmove", word=4), ([("stereo", "sligmove", 4, 34, 34, -4, -4)], 0))
        self.assertEqual(run("AO", "sligmove", word=4, scale=HALF), ([("stereo", "sligmove", 4, 11, 11, -4, -4)], 0))
        self.assertEqual(run("AO", "sligmove", word=4, scale=ODD), ([("stereo", "sligmove", 4, 17, 17, -4, -4)], 0))

    def test_a_sligs_line_and_its_scrabs_and_paramites_and_slogs(self):
        self.assertEqual(run("AO", "sligspeak", word=2, scale=HALF, pitch=9), ([("mono", "sligspeak", 2, 21, 9, 9)], 0))
        self.assertEqual(run("AO", "scrab", word=2, scale=HALF), ([("stereo", "scrab", 2, 16, 16, 0, 0)], 0))
        self.assertEqual(run("AO", "scrab", word=2, volume=9, scale=HALF, pitch=5),
                         ([("stereo", "scrab", 2, 4, 4, 5, 5)], 0))
        self.assertEqual(run("AO", "scrab", word=2, volume=-9), ([("stereo", "scrab", 2, 32, 32, 0, 0)], 0))
        self.assertEqual(run("AO", "paramite", word=4, scale=HALF), ([("stereo", "paramite", 4, 34, 34, -520, -520)], 0))
        self.assertEqual(run("AO", "slog", word=3, scale=HALF), ([("stereo", "slog", 3, 33, 33, -3, 3)], 0))
        self.assertEqual(run("AO", "slog", cursor=3, word=16), ([("stereo", "slog", 19, 49, 49, -19, 19)], 4))
        self.assertIsNone(run("AO", "slog", word=17)[0], "a register its caller left")

    def test_the_elums_words(self):
        self.assertEqual(run("AO", "elum", cursor=4, word=0), ([("mono", "elum", 1, 54, -700, -573)], 6))
        self.assertEqual(run("AO", "elum", cursor=4, word=1), ([("mono", "elum", 1, 66, -573, -446)], 6))
        self.assertEqual(run("AO", "elum", word=2), ([("stereo", "elum", 3, 118, 118, 0, 0)], 0))
        for word, place in ((3, 4), (4, 7), (6, 5), (7, 6)):
            self.assertEqual(run("AO", "elum", word=word), ([("mono", "elum", place, 0, 0x7FFF, 0x7FFF)], 0), word)
        self.assertEqual(run("AO", "elum", word=5), ([("mono", "move", 4, 34, 0x7FFF, 0x7FFF)], 0))
        self.assertEqual(run("AO", "elum", cursor=5, word=8), ([("mono", "elum", 10, 0, 0x7FFF, 0x7FFF)], 6))
        self.assertEqual(run("AO", "elum", word=9), ([], 0))


class Unset(unittest.TestCase):
    def test_a_word_is_answered_with_nothing_from_the_one_unset_names_and_no_other(self):
        for game_key, short in (("AO", "slog"), ("AO", "voice"), ("AE", "slog"), ("AE", "fleech")):
            first = classes.UNSET.get(game_key, {}).get(short, 256)
            self.assertEqual([run(game_key, short, word=word)[0] is None for word in range(LENGTHS[short])],
                             [word >= first for word in range(LENGTHS[short])], f"{game_key} {short}")


class Exoddus(unittest.TestCase):
    def test_oops_and_stop_it_are_sequences_and_the_heros_laugh_the_other_in_the_brewerys_ender(self):
        self.assertEqual(run("AE", "voice", word=14), ([("seq", 16, 1, 127, 127)], 0))
        self.assertEqual(run("AE", "voice", word=14, scale=HALF), ([("seq", 16, 1, 90, 90)], 0))
        self.assertEqual(run("AE", "voice", word=26), ([("seq", 18, 1, 115, 115)], 0))
        self.assertEqual(run("AE", "voice", word=26, scale=HALF), ([("seq", 18, 1, 80, 80)], 0))
        told = {18: (3, 4)}
        self.assertEqual(run("AE", "voice", word=26, scale=HALF, played=told)[0], [("seq", 18, 1, 4, 4)],
                         "at the volumes played")
        self.assertEqual(run("AE", "voice", word=14, played=told)[0], [("seq", 16, 1, 127, 127)])
        self.assertEqual(run("AE", "voice", word=8, hero=True, level=10)[0][0][2], 10)
        self.assertEqual(run("AE", "voice", word=8, hero=True, level=12)[0][0][2], 8)
        self.assertEqual(run("AE", "voice", word=3, volume=-100, scale=HALF), ([("mono", "voice", 3, -66, 0, 0)], 0))
        self.assertEqual(run("AE", "voice", word=3, scale=HALF), ([("mono", "voice", 3, 35, 0, 0)], 0))

    def test_a_move_takes_an_invisible_objects_rolled_step_threefold_and_hands_its_plain_move_the_whole_scale(self):
        self.assertEqual(run("AE", "move", cursor=4, word=1), ([("mono", "move", 11, 54, 0, 0x7FFF)], 6))
        self.assertEqual(run("AE", "move", cursor=4, word=1, invisible=True), ([("mono", "move", 11, 162, 0, 0x7FFF)], 6))
        self.assertEqual(run("AE", "move", cursor=4, word=1, invisible=True, scale=None),
                         ([("mono", "move", 11, 54, 0, 0x7FFF)], 6), "no object, so none invisible")
        self.assertEqual(run("AE", "move", cursor=4, word=1, invisible=True, volume=7),
                         ([("mono", "move", 11, 7, 0, 0x7FFF)], 5))
        self.assertEqual(run("AE", "move", word=9, scale=HALF), ([("plain", 32, 20, FULL)], 0))
        self.assertEqual(run("AE", "move", word=5, scale=HALF),
                         ([("mono", "move", 2, 16, 0, 0x7FFF), ("mono", "voice", 16, 23, 0, 0x7FFF)], 0))
        for level, place in ((1, 2), (5, 2), (6, 2), (8, 2), (9, 2), (12, 9)):
            self.assertEqual(run("AE", "move", word=13, level=level)[0][0][2], place, level)
        self.assertEqual(run("AE", "move", word=16), ([("mono", "move", 0, 30, 0, 0x7FFF)], 0))

    def test_a_sligs_moves_at_two_thirds_at_any_scale_but_whole_and_its_propellers_by_its_speed(self):
        self.assertEqual(run("AE", "sligmove", cursor=1, word=2, scale=ODD),
                         ([("stereo", "sligmove", 2, 21, 21, -1, -1)], 2))
        self.assertEqual(run("AE", "sligmove", cursor=1, word=2), ([("stereo", "sligmove", 2, 32, 32, -1, -1)], 2))
        self.assertEqual(run("AE", "sligmove", cursor=10, word=9, speed=(3 << 16, 4 << 16)),
                         ([("stereo", "sligmove", 9, 39, 39, 875, 875)], 11),
                         "-127 plus 10, plus 768 times the speed 5 over 8, 480, plus 512")
        self.assertEqual(run("AE", "sligmove", cursor=10, word=10, speed=(20 << 16, 0))[0][0][5], 1163,
                         "a speed held to 8")
        self.assertEqual(run("AE", "sligmove", cursor=10, word=11, speed=(-0x18000, 0))[0][0][5], 395 + 96,
                         "the whole part cut toward zero, -1")
        self.assertEqual(run("AE", "sligspeak", word=2, volume=0, scale=ODD, pitch=4),
                         ([("stereo", "sligspeak", 2, 21, 21, 4, 4)], 0))

    def test_a_slogs_pitch_rises_at_half_scale_and_a_paramites_howdy_and_all_ya(self):
        self.assertEqual(run("AE", "slog", word=3, scale=HALF), ([("stereo", "slog", 3, 33, 33, 1521, 1527)], 0))
        self.assertEqual(run("AE", "slog", word=3, scale=ODD), ([("stereo", "slog", 3, 33, 33, -3, 3)], 0),
                         "no higher at a scale neither whole nor half")
        self.assertEqual(run("AE", "paramite", word=5, controlled=True), ([("stereo", "paramite", 5, 105, 105, -520, -520)], 0))
        self.assertEqual(run("AE", "paramite", word=5, pitch=-5), ([("stereo", "paramite", 5, 35, 35, -5, -5)], 0))
        self.assertEqual(run("AE", "paramite", word=9, sequences={20: 127}), ([("seq", 20, 1, 127, 127)], 0))
        self.assertEqual(run("AE", "paramite", word=9, scale=HALF, sequences={20: 127}), ([("seq", 20, 1, 84, 84)], 0))
        self.assertEqual(run("AE", "paramite", word=9), ([("seq", 20, 1, None, None)], 0),
                         "no volume where the sequence table's is not known")
        self.assertEqual(run("AE", "scrab", word=2, volume=9), ([("stereo", "scrab", 2, 9, 9, 0, 0)], 0))
        self.assertEqual(run("AE", "scrab", word=2, volume=1), ([("stereo", "scrab", 2, 1, 1, 0, 0)], 0))

    def test_a_fleechs_crawl_rolls_its_row_and_its_volume(self):
        self.assertEqual(run("AE", "fleech", cursor=4, word=14), ([("stereo", "fleech", 15, 40, 40, -15, 15)], 6),
                         "row 15 of 14 to 16 at its volume 45 and -5 of -10 to 10")
        self.assertEqual(run("AE", "fleech", cursor=20, word=14), ([("stereo", "fleech", 16, 36, 36, -16, 16)], 22),
                         "row 16 at its volume 46 and -10, the byte 21 a whole round of 21")
        self.assertEqual(run("AE", "fleech", word=3, scale=HALF), ([("stereo", "fleech", 3, 22, 22, -3, 3)], 0))
        self.assertEqual(run("AE", "fleech", cursor=4, word=15), ([("stereo", "fleech", 15, 45, 45, -15, 15)], 4),
                         "a word past the crawl's its own row, unrolled")

    def test_a_glukkons_step_is_pitched_by_its_count_and_halved_and_cut_at_any_scale_but_whole(self):
        for steps, low in ((5, 635), (12, 1524), (13, 1651), (17, 1651), (30, 1778), (-3, -381)):
            self.assertEqual(run("AE", "glukstep", word=0, steps=steps), ([("stereo", "glukstep", 0, 30, 30, low, low)], 0),
                             steps)
        self.assertEqual(run("AE", "glukstep", word=0, scale=HALF, steps=5),
                         ([("stereo", "glukstep", 0, 10, 10, 635, 635)], 0))
        self.assertEqual(run("AE", "glukstep", word=0, scale=ODD, steps=5), ([("stereo", "glukstep", 0, 15, 15, 635, 635)], 0))
        self.assertEqual(run("AE", "glukstep", cursor=3, word=2, scale=None), ([("stereo", "glukstep", 2, 16, 16, 1, 1)], 4),
                         "no object rolls a step of word 0 too")
        self.assertEqual(run("AE", "glukspeak", word=2, scale=HALF), ([("mono", "glukspeak", 2, 21, 0, 0)], 0))

    def test_a_game_or_a_class_the_model_has_none_of_is_refused(self):
        with self.assertRaises(KeyError):
            run("AO", "fleech", word=0)
        with self.assertRaises(KeyError):
            classes.calls("ZZ", "voice", Call(word=0), ROWS, World("AO", DICE, 0))


class Trace(unittest.TestCase):
    WORDS = [f"Effect{place}" for place in range(40)]

    def test_a_trace_prints_the_models_calls_with_each_row_by_its_id(self):
        held = ({short: ROWS[short] for short in ("move", "voice", "slog")}, DICE, self.WORDS)
        got = class_trace.trace("AO", "move", Call(5, scale=HALF), 0, held)
        self.assertEqual((got["game"], got["table"], got["word"], got["cursor"]), ("AO", "move", 5, 0))
        self.assertEqual(got["call"], Call(5, scale=HALF)._asdict())
        self.assertEqual(got["calls"], [{"mono": "move/2", "volume": 16, "low": 0, "high": 0x7FFF},
                                        {"mono": "voice/18", "volume": 24, "low": 0, "high": 0x7FFF}])
        self.assertEqual(class_trace.trace("AO", "slog", Call(3), 0, held)["calls"],
                         [{"stereo": "slog/3", "left": 33, "right": 33, "low": -3, "high": 3}])
        self.assertEqual(class_trace.trace("AO", "move", Call(9), 0, held)["calls"],
                         [{"plain": "Effect37", "volume": 35, "object": 0}])
        self.assertEqual(class_trace.trace("AO", "voice", Call(1), 0, held)["calls"],
                         [{"sequence": 20, "repeat": 1, "left": 127, "right": 127}])
        named = (*held, {20: ("WHISTLE2", 127), 23: ("OOPS", 127)})
        self.assertEqual(class_trace.trace("AO", "voice", Call(16), 0, named)["calls"],
                         [{"sequence": "OOPS", "repeat": 1, "left": 110, "right": 110}])
        self.assertIsNone(class_trace.trace("AO", "slog", Call(17), 0, held)["calls"])
        self.assertEqual(class_trace.trace("AO", "move", Call(1), 4, held)["cursor"], 6)
        with self.assertRaisesRegex(SystemExit, "AO has no class 'fleech'"):
            class_trace.trace("AO", "fleech", Call(0), 0, held)

    def test_a_trace_takes_what_the_routine_is_handed_and_reads_of_the_game_by_option(self):
        def run(*argv):
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                class_trace.main(list(argv))
            return json.loads(out.getvalue())
        got = run("AE", "sligmove", "9", "--volume", "5", "--pitch", "-3", "--scale", "0xC000", "--hero",
                  "--level", "4", "--speed", "3,-4", "--steps", "13", "--invisible", "--cursor", "77")
        self.assertEqual(got["call"], json.loads(json.dumps(Call(9, 5, -3, 0xC000, True, False, 4, (3 << 16, -4 << 16),
                                                                 13, True)._asdict())))
        self.assertEqual((got["word"], got["cursor"]), (9, 78))
        self.assertEqual(run("AO", "voice", "0x10", "--controlled")["call"],
                         json.loads(json.dumps(Call(16, controlled=True)._asdict())))

    def test_a_trace_reads_the_classes_the_census_has_and_the_dice_the_site_ships(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            class_trace.main(["AO", "move", "5", "--scale", "half"])
        self.assertEqual(json.loads(out.getvalue())["calls"], [{"mono": "move/2", "volume": 33, "low": 0, "high": 0x7FFF},
                                                               {"mono": "voice/18", "volume": 63, "low": 0, "high": 0x7FFF}])
        slog = json.loads((class_trace.HERE / "data" / "sound_calls_ao.json").read_text())["classes"]["slog"][2]
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            class_trace.main(["AO", "slog", "2"])
        self.assertEqual([json.loads(out.getvalue())["calls"][0][end] for end in ("low", "high")], slog["pitch"])
        rows, dice, words, sequences = class_trace.tables("AE")
        self.assertEqual({short: len(held) for short, held in rows.items()}["glukstep"], 3)
        census = json.loads((class_trace.HERE / "data" / "sound_calls_ae.json").read_text())["sequences"]
        self.assertEqual(sequences, {held["place"]: (name, held["volume"]) for name, held in census.items()})
        name, volume = sequences[20]
        self.assertEqual(class_trace.trace("AE", "paramite", Call(9), 0)["calls"],
                         [{"sequence": name, "repeat": 1, "left": volume, "right": volume}],
                         "a Paramite's call to the others at the volume the census's table gives its sequence")
        self.assertEqual((len(dice), len(set(dice)), words[32]), (256, 256, "AbeGenericMovement"))
        shipped = json.loads((class_trace.SITE / "sprites_ao.json").read_text())["dice"]
        walk = class_trace.trace("AO", "move", Call(1), 0)
        self.assertEqual((walk["calls"][0]["mono"], walk["calls"][0]["volume"], walk["cursor"]),
                         (f"move/{10 + shipped[0] % 3}", 54 + shipped[1] % 5, 2), "a roll on the dice the site ships")
        self.assertEqual((class_trace.scale("none"), class_trace.scale("half"), class_trace.scale("0xC000")),
                         (None, HALF, 0xC000))


if __name__ == "__main__":
    unittest.main()
