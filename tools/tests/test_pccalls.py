"""The decomp's calls for a sound beside the census of the console's: the reader over source made up, and
the committed census held to the committed cache but for the partings tabled. Stdlib only, no disc and no
checkout."""

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from oddmap import pccalls  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.paths import HERE  # noqa: E402

ROUTINES = {"SFX_Play_1": "plain", "SFX_Play_2": "pitched", "Speak_3": "voice", "SEQ_Play_4": "seqsides"}
SOURCE = """\
EXPORT s32 CC SFX_Play_1(SoundEffect sfxId, s32 volume, BaseGameObject* pObj)
{
    return SFX_Play_2(sfxId, volume, 0x7FFF, pObj);
}

void Slig::Speak_3(SligSpeak word, s32 volume, s32 pitch)
{
    /* SFX_Play_1(SoundEffect::Unsaid_9, 0);
       over two lines */
    // SFX_Play_1(SoundEffect::Unsaid_9, 1);
    SFX_Play_1(
        up ? SoundEffect::Up_1 : SoundEffect::Down_2, /* SFX_Play_1(SoundEffect::Unsaid_9, 2) */
        Math_RandomRange(40, 60),
        this);
    if (far) { SFX_Play_1(SoundEffect::Far_3, 12); } else { SFX_Play_1 (SoundEffect::Far_3, 55); }
}
"""
EFFECTS = [{"name": name} for name in ("Up", "Down", "Far", "Twice", "Twice")]
CENSUS = {"sequences": {"OOPS": {"place": 7}, "TUNE": {"place": 8}}, "calls": []}


def calls(*made):
    return {"Made.cpp": [f"{k + 1} {call}" for k, call in enumerate(made)]}


def census(*rows):
    return {**CENSUS, "calls": list(rows)}


class Reader(unittest.TestCase):
    def test_a_file_s_calls_are_told_by_line_as_written_but_for_comments_and_a_routine_s_own_definition(self):
        self.assertEqual(pccalls.calls_in(SOURCE, ROUTINES), [
            "3 pitched(sfxId, volume, 0x7FFF, pObj)",
            "11 plain(up ? SoundEffect::Up_1 : SoundEffect::Down_2, Math_RandomRange(40, 60), this)",
            "15 plain(SoundEffect::Far_3, 12)", "15 plain(SoundEffect::Far_3, 55)"])
        self.assertEqual(pccalls.calls_in(SOURCE, {"Speak_3": "voice"}), [])
        self.assertEqual(pccalls.uncommented(SOURCE).count("\n"), SOURCE.count("\n"))

    def test_a_call_s_arguments_part_at_its_own_commas_and_are_read_back_off_the_line_that_tells_them(self):
        text = "f(a(1, 2), b[3, 4],\n   {5, 6}, c) + g(7)"
        self.assertEqual(pccalls.arguments(text, 1), ["a(1, 2)", "b[3, 4]", "{5, 6}", "c"])
        self.assertEqual(pccalls.arguments("f()", 1), [])
        told = pccalls.calls_in(SOURCE, ROUTINES)[1]
        self.assertEqual(pccalls.arguments(told, told.index("(")),
                         ["up ? SoundEffect::Up_1 : SoundEffect::Down_2", "Math_RandomRange(40, 60)", "this"])

    def test_an_argument_is_a_number_as_written_or_cast_and_none_otherwise(self):
        for text, held in (("12", 12), ("-300", -300), ("0x7FFF", 32767), ("static_cast<s16>(-5)", -5),
                           ("volume", None), ("Math_RandomRange(1, 2)", None), ("static_cast<s16>(v)", None),
                           ("12 + 1", None), ("", None)):
            self.assertEqual(pccalls.number(text), held, text)

    def test_a_call_is_said_by_what_it_names_and_the_numbers_it_hands_none_for_one_that_is_no_number(self):
        made = calls("plain(SoundEffect::Far_3, 12, this)", "plain(up ? SoundEffect::Up_1 : SoundEffect::Down_2, v)",
                     "plain(effect, 40)", "pitched(SoundEffect::Twice_4, 30, static_cast<s16>(-300), 0)",
                     "pitched(SoundEffect::Twice_5, 30)", "voice(SligSpeak::Hi_2, 0, 0x100, this)",
                     "voice(static_cast<SligSpeak>(3), volume, 0)", "voice(word, 1, 2)", "fleech(FleechSound::Burp_6)",
                     "paramite(ParamiteSpeak::Howdy_5, -520)", "seqsides(SeqId::Oops_7, 1, 127, side)",
                     "seq(8, 0, 1)")
        self.assertEqual(pccalls.said("AE", made, EFFECTS), [
            ("plain", ["Far"], [12]), ("plain", ["Up", "Down"], [None]), ("plain", [], [40]),
            ("pitched", ["Twice#4"], [30, -300]), ("pitched", ["Twice#5"], [30, None]), ("voice", [2], [0, 256]),
            ("voice", [3], [None, 0]), ("voice", [], [1, 2]), ("fleech", [6], []), ("paramite", [5], [-520]),
            ("seqsides", [7], [1, 127, None]), ("seq", [8], [0])])
        self.assertEqual(pccalls.said("AO", calls("paramite(ParamiteSpeak::Howdy_5, -520)"), EFFECTS),
                         [("paramite", [5], [])])

    def test_a_row_is_counted_by_what_it_says_a_list_where_it_lists_and_none_where_it_has_no_one_number(self):
        rows = census(
            {"routine": "plain", "effect": "Far", "volume": 12}, {"routine": "plain", "effect": ["Up", "Down"],
                                                                 "volume": [40, 60]},
            {"routine": "plain", "effect": "roll(1, 2)", "volume": "w[arg0+0xcc]"},
            {"routine": "pitched", "effect": "Twice#4", "volume": [30, "arg1"], "pitch": -300},
            {"routine": "sided", "effect": ["Up", "h[arg0]"], "left": 25, "right": [25, 60]},
            {"routine": "voice", "word": 2, "volume": 0, "pitch": True}, {"routine": "fleech", "word": [5, 6]},
            {"routine": "seqsides", "sequence": "OOPS", "repeat": 1, "left": 127, "right": 90},
            {"routine": "seq", "sequence": ["OOPS", "TUNE"], "repeat": 0},
            {"routine": "seq", "sequence": "NONE", "repeat": 0}, {"routine": "seqstop", "sequence": "OOPS"},
            {"routine": "mono", "row": "rows[1]", "volume": 3})
        self.assertEqual(pccalls.counted("AE", rows), [
            ("plain", "Far", [12]), ("plain", ["Up", "Down"], [[40, 60]]), ("plain", None, [None]),
            ("pitched", "Twice#4", [None, -300]), ("sided", None, [25, [25, 60]]), ("voice", 2, [0, None]),
            ("fleech", [5, 6], []), ("seqsides", 7, [1, 127, 90]), ("seq", [7, 8], [0]), ("seq", None, [0])])


class Parted(unittest.TestCase):
    def parted(self, rows, made):
        return pccalls.parted("AE", census(*rows), calls(*made), EFFECTS)

    def test_a_row_of_numbers_alone_parts_where_no_call_could_be_it_a_number_a_call_does_not_write_being_any(self):
        rows = [{"routine": "plain", "effect": "Far", "volume": 12},
                {"routine": "pitched", "effect": "Down", "volume": 30, "pitch": -300},
                {"routine": "seqsides", "sequence": "OOPS", "repeat": 1, "left": 127, "right": 90},
                {"routine": "voice", "word": 2, "volume": 0, "pitch": 0}, {"routine": "fleech", "word": 6}]
        made = ["plain(SoundEffect::Far_3, 12)", "pitched(far ? SoundEffect::Up_1 : SoundEffect::Down_2, 30, pitch)",
                "seqsides(SeqId::Oops_7, 1, left, 90)", "voice(SligSpeak::Hi_2, 0, 0, this)",
                "fleech(FleechSound::Burp_6)"]
        self.assertEqual(self.parted(rows, made), ([], []))
        for at, call, lone in ((0, "plain(SoundEffect::Far_3, 13)", ("plain", "Far", 12)),
                               (0, "plain(effect, 12)", ("plain", "Far", 12)),
                               (0, "pitched(SoundEffect::Far_3, 12, 0)", ("plain", "Far", 12)),
                               (1, "pitched(SoundEffect::Up_1, 30, pitch)", ("pitched", "Down", 30, -300)),
                               (1, "pitched(SoundEffect::Down_2, volume, -200)", ("pitched", "Down", 30, -300)),
                               (2, "seqsides(SeqId::Oops_7, 1, left, 127)", ("seqsides", "OOPS", 1, 127, 90)),
                               (2, "seqsides(SeqId::Tune_8, 1, left, 90)", ("seqsides", "OOPS", 1, 127, 90)),
                               (3, "voice(SligSpeak::Hi_2, 0, 100, this)", ("voice", 2, 0, 0)),
                               (4, "fleech(FleechSound::Burp_5)", ("fleech", 6))):
            console, _ = self.parted(rows, [*made[:at], call, *made[at + 1:]])
            self.assertEqual(console, [lone], call)

    def test_a_row_that_lists_or_has_no_one_number_is_no_row_of_numbers_alone(self):
        for row in ({"routine": "plain", "effect": ["Far", "Up"], "volume": 12},
                    {"routine": "plain", "effect": "Far", "volume": [12, 13]},
                    {"routine": "plain", "effect": "Far", "volume": "arg1"},
                    {"routine": "plain", "effect": "roll(1, 2)", "volume": 12},
                    {"routine": "seq", "sequence": ["OOPS", "TUNE"], "repeat": 1},
                    {"routine": "voice", "word": 2, "volume": 0, "pitch": "roll(0, 9)"}):
            self.assertEqual(self.parted([row], []), ([], []), row)

    def test_a_call_of_numbers_alone_parts_where_no_row_could_be_it_what_a_row_has_no_number_for_being_any(self):
        made = ["plain(SoundEffect::Far_3, 12)", "pitched(SoundEffect::Up_1, 30, -300)", "seq(SeqId::Tune_8, 0)",
                "voice(SligSpeak::Hi_2, 0, 0, this)"]
        rows = [{"routine": "plain", "effect": ["Up", "Far"], "volume": [12, 55]},
                {"routine": "pitched", "effect": "Up", "volume": 30, "pitch": "roll(-300, 0)"},
                {"routine": "seq", "sequence": ["OOPS", "TUNE"], "repeat": 0},
                {"routine": "voice", "word": [2, 3], "volume": 0, "pitch": 0}]
        self.assertEqual(self.parted(rows, made), ([], []))
        far, hi = ("plain", "Far", 12), ("voice", 2, 0, 0)
        for at, row, lone in ((0, {"routine": "plain", "effect": ["Up", "Far"], "volume": [13, 55]}, far),
                              (0, {"routine": "plain", "effect": "Up", "volume": 12}, far),
                              (0, {"routine": "plain", "effect": "roll(1, 3)", "volume": 12}, far),
                              (0, {"routine": "pitched", "effect": "Far", "volume": 12, "pitch": 0}, far),
                              (1, {"routine": "pitched", "effect": "Up", "volume": 31, "pitch": "roll(-300, 0)"},
                               ("pitched", "Up", 30, -300)),
                              (2, {"routine": "seq", "sequence": "OOPS", "repeat": 0}, ("seq", "TUNE", 0)),
                              (3, {"routine": "voice", "word": "u8(h[arg0])", "volume": 0, "pitch": 0}, hi)):
            _, pc = self.parted([*rows[:at], row, *rows[at + 1:]], made)
            self.assertEqual(pc, [lone], row)

    def test_a_call_that_names_several_or_writes_no_number_is_no_call_of_numbers_alone(self):
        for call in ("plain(up ? SoundEffect::Up_1 : SoundEffect::Down_2, 12)", "plain(effect, 12)",
                     "plain(SoundEffect::Far_3, volume)", "pitched(SoundEffect::Far_3, 12)", "seq(place, 0)"):
            self.assertEqual(self.parted([], [call]), ([], []), call)
        self.assertEqual(self.parted([], ["seq(9, 0)"]), ([], [("seq", 9, 0)]))


class Committed(unittest.TestCase):
    def read(self, game_key):
        game = GAMES[game_key]
        return (json.loads((HERE / "data" / game["sound_calls_file"]).read_text()),
                json.loads((HERE / "data" / game["pccalls_cache"]).read_text()),
                json.loads((HERE / "data" / game["effects_cache"]).read_text())["SoundEffect"])

    def test_the_census_and_the_decomp_part_where_the_tables_say_and_nowhere_else_each_with_its_reason(self):
        for game_key in GAMES:
            console, pc = pccalls.parted(game_key, *self.read(game_key))
            self.assertEqual(console, sorted(pccalls.CONSOLE[game_key], key=repr), game_key)
            self.assertEqual(pc, sorted(pccalls.PC[game_key], key=repr), game_key)
            for why in (*pccalls.CONSOLE[game_key].values(), *pccalls.PC[game_key].values()):
                self.assertRegex(why, r"^\S.{20,}\S$")

    def test_every_routine_compared_is_one_the_census_counts_and_the_cache_holds_calls_of(self):
        for game_key in GAMES:
            rows, made, _ = self.read(game_key)
            counted = {row["routine"] for row in rows["calls"]}
            held = {call[call.index(" ") + 1:call.index("(")] for calls in made.values() for call in calls}
            self.assertEqual(held, set(pccalls.ROUTINES[game_key]), game_key)
            self.assertLessEqual(held, counted, game_key)
            for calls in made.values():
                self.assertEqual(calls, sorted(calls, key=lambda call: int(call.split()[0])))


if __name__ == "__main__":
    unittest.main()
