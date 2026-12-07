"""The check of the class routines over the game made up, with Oddysee's
voice table and routine in its executable and its Slog's in two overlays:
the finder of what a run needs and its refusals, the console a run is made
in, what it says of what it records, the calls a routine is run on, the
check against a model told a lie at a time, and the tool. Stdlib only, no
disc."""

import contextlib
import io
import json
import struct
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import class_verify  # noqa: E402
import linked  # noqa: E402
from oddmap import classes, r3000  # noqa: E402
from oddmap.classes import FULL, HALF, Call  # noqa: E402
from oddmap.fixed import s16  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.objects import Linked  # noqa: E402
from oddmap.paths import HERE  # noqa: E402
from oddmap.releases import sha1_file  # noqa: E402
from oddmap.soundcalls import Census  # noqa: E402
from oddmap.soundcode import HANDED, SEQUENCED  # noqa: E402
from synthetic import lh, ori  # noqa: E402

CLASSED = {short: HANDED["AO"][short] for short in ("voice", "slog")}
OVERLAYS = {"R1.OVL": {"classes": True}, "D1.OVL": {"classes": True}, "F1.OVL": {"flies": False}}


def made(classes=True):
    executables, blobs, load, found = linked.game(classes=classes, overlays=OVERLAYS)
    return Census(Linked("AO", executables, blobs, load), CLASSED), found


def disc(game_key, table, call, rows, dice, sequences=None, played=None):
    """what the made-up routines do: the voice's, its row at the volume and
    pitch handed and its object for a high end, then sequence 20 at the
    volume played at its scale; the Slog's, its row at sides of its word
    and none, its high end what its frame holds there, the return of the
    run, then sequence 3 at the volume the table of sequences gives it"""
    if table == "voice":
        loud = {**classes.PLAYED["AO"], **(played or {})}[20][call.scale == HALF]
        return [("mono", "voice", call.word & 0xFF, s16(call.volume), s16(call.pitch),
                 s16(class_verify.OBJECT if call.scale is not None else 0)), ("seq", 20, 1, loud, loud)]
    loud = (sequences or {}).get(3)
    return [("stereo", "slog", call.word & 0xFF, call.word & 0xFF, 0, 0, s16(r3000.HALT)), ("seq", 3, 1, loud, loud)]


def quieter(census, found, number=None):
    """the made-up executable with its voice routine's sequence played at 126
    at full scale, or as another number"""
    other, exe = bytearray(census.linked.executables[0]), census.linked.exe
    at = next(at for at in range(found["speak"], exe.end(found["speak"]), 4)
              if exe.word(at) == (ori(4, 0, 20) if number else ori(6, 0, 127)))
    other[exe.img.offset(at)] = number or 126
    return bytes(other)


def few(game_key, short, handed, found):
    """the calls the runs of these tests are made on"""
    yield Call(0, 0, 0, FULL)
    yield Call(0, 9, -40, HALF)
    yield Call(0, 0, 0, None)


class Found(unittest.TestCase):
    def test_what_a_run_needs_is_found_by_shape(self):
        census, found = made()
        got = class_verify.code(census)
        self.assertEqual((got.query, got.rect, got.level, got.hero, got.controlled, got.sequences, got.cases),
                         (found["query"], found["rect"], found["map"], found["hero"], None, {3: linked.SEQUENCES[3][1]}, {}))
        self.assertEqual(got.recorded, {**{at: role for at, (role, _handed) in census.code.routines.items()
                                           if role not in SEQUENCED}, found["seqsides"]: "seq"})
        self.assertEqual(found["sequenced"], found["seqsides"])
        self.assertEqual(got.rows, {short: [(row.volume, row.pitch_min, row.pitch_max) for row in linked.KNOWN[short]]
                                    for short in CLASSED})
        slid = {base for (name, base), short in got.copies.items() if short == "slog"}
        self.assertEqual(got.copies, {("EXE", found["voiced"]): "voice", **{(name, base): "slog" for base in slid
                                                                            for name in ("D1.OVL", "R1.OVL")}})

    def test_the_volumes_a_sequence_is_played_at_are_read_off_each_way_to_the_sequence_player(self):
        census, found = made()
        got = class_verify.code(census)
        self.assertEqual(class_verify.played(got), {20: (127, 90)})
        exe = census.linked.exe
        soft = next(at for at in range(found["speak"], exe.end(found["speak"]), 4) if exe.word(at) == ori(6, 0, 90))
        self.assertEqual(class_verify.played(got, quieter(census, found, 21)), {21: (127, 90)})
        other = bytearray(census.linked.executables[0])
        struct.pack_into("<I", other, exe.img.offset(soft), ori(6, 0, 100))
        self.assertEqual(class_verify.played(got, bytes(other)), {20: (127, 100)}, "the executable given")
        self.assertEqual(class_verify.played(got), {20: (127, 90)})
        struct.pack_into("<I", other, exe.img.offset(soft), lh(6, 0xAA, 16))
        with self.assertRaisesRegex(RuntimeError, r"plays 20 at .*, where the model plays a sequence by its number"):
            class_verify.played(got, bytes(other))
        with mock.patch.object(class_verify.flow, "ways", lambda *args: None), \
                self.assertRaisesRegex(RuntimeError, "the ways to the sequence player at 0x[0-9a-f]+ pass 4096 walks"):
            class_verify.played(got)

    def test_a_shape_that_is_off_is_refused_by_the_part(self):
        for part, refusal in (("query", "0 candidates for the direction query"),
                              ("rect", "0 candidates for the camera's rect"),
                              ("hero", "0 candidates for the hero")):
            census, _found = made({part})
            with self.assertRaisesRegex(RuntimeError, refusal, msg=part):
                class_verify.code(census)

    def test_the_classes_some_call_hands_none_are_the_ones_the_check_runs_with_none(self):
        for key in sorted(GAMES):
            table = json.loads((HERE / "data" / GAMES[key]["sound_calls_file"]).read_text())
            nothing = {row["routine"] for row in table["calls"] if row["routine"] in table["classes"]
                       and 0 in (row["object"] if isinstance(row["object"], list) else [row["object"]])}
            self.assertEqual(nothing, class_verify.NONE[key], key)


class Runs(unittest.TestCase):
    def setUp(self):
        self.census, self.found = made()
        self.code = class_verify.code(self.census)

    def test_a_run_records_the_players_and_the_sequence_player_and_answers_the_query_and_the_rect(self):
        console = class_verify.Console(self.code, self.census.linked.units["EXE"])
        call = Call(3, 9, -40, HALF)
        events, after = console.run(self.found["speak"], CLASSED["voice"], call, 77, "AO")
        self.assertEqual(events, [("mono", [self.found["voiced"] + 60, 9, 0xFFFFFFD8, class_verify.OBJECT]),
                                  ("seq", [20, 1, 90, 90])])
        self.assertEqual(after, 77)
        self.assertEqual(console.m.r32(class_verify.OBJECT + class_verify.LAYOUTS["AO"]["scale"]), HALF)
        self.assertEqual(console.run(self.found["speak"], CLASSED["voice"], call._replace(scale=None), 0, "AO")[0][0],
                         ("mono", [self.found["voiced"] + 60, 9, 0xFFFFFFD8, 0]))
        self.assertEqual(class_verify.said(self.code, "EXE", events, 20),
                         [("mono", "voice", 3, 9, -40, 0), ("seq", 20, 1, 90, 90)])

    def test_a_run_hands_the_direction_of_its_call(self):
        console = class_verify.Console(self.code, self.census.linked.units["EXE"])
        events, _after = console.run(self.found["speak"], ("word", "volume", "pitch", "direction"),
                                     Call(3, 9, -40, None, direction=0), 0, "AO")
        self.assertEqual(events[0][1][3], 0, "handed fourth where the routine takes its object")

    def test_what_a_run_records_is_said_as_the_model_says_calls(self):
        events = [("stereo", [self.found["voiced"] + 20 * 18, 1, 0x10002, 0xFFFF, 4]), ("mono", [0x80011234, 5, 6, 7]),
                  ("plain", [0x125, 0x10014, 0x10000]), ("seq", [16, 1, 0x18000, 90])]
        self.assertEqual(class_verify.said(self.code, "R1.OVL", events, 20),
                         [("stereo", "voice", 18, 1, 2, -1, 4), ("mono", "0x80011234", None, 5, 6, 7),
                          ("plain", 0x25, 20, 0x10000), ("seq", 16, 1, -32768, 90)])

    def test_a_routine_is_run_at_both_scales_one_neither_and_none_where_some_call_hands_none(self):
        voice = list(class_verify.inputs("AO", "voice", CLASSED["voice"], self.code))
        self.assertEqual({call.scale for call in voice}, {FULL, HALF, class_verify.ODD, None})
        self.assertEqual({call.volume for call in voice}, {0, 100, 1, -100})
        self.assertEqual({call.pitch for call in voice}, {0, 300, -400})
        self.assertEqual({call.level for call in voice}, set(range(16)))
        self.assertFalse(any(call.hero and call.scale is None for call in voice))
        self.assertTrue(any(call.hero and call.scale == HALF and call.volume for call in voice))
        self.assertEqual({call.direction for call in voice}, {1})
        slog = list(class_verify.inputs("AO", "slog", CLASSED["slog"], self.code))
        self.assertEqual(({call.scale for call in slog}, {call.volume for call in slog}, len(slog)),
                         ({FULL, HALF, class_verify.ODD}, {0}, 3))
        scrab = list(class_verify.inputs("AO", "scrab", HANDED["AO"]["scrab"], self.code))
        self.assertEqual(({call.direction for call in scrab}, len(scrab)), ({0, 1}, 3 * 4 * 3 * 2), "both ways")
        steps = list(class_verify.inputs("AE", "glukstep", ("word", "object"), self.code))
        self.assertEqual({call.steps for call in steps}, set(class_verify.STEPS))
        self.assertEqual({call.speed for call in class_verify.inputs("AE", "sligmove", ("word", "object"), self.code)},
                         set(class_verify.SPEEDS))

    def test_the_check_agrees_with_a_model_that_answers_as_the_routines_do_and_counts_its_runs(self):
        with mock.patch.object(classes, "calls", disc), mock.patch.object(class_verify, "inputs", few):
            got = class_verify.verify(self.code, "AO")
        self.assertEqual(got, {"voice": (19 * 3 * 3, 0, 19 * 3 * 3, None), "slog": (20 * 6 * 3, 0, 20 * 6 * 3, None)},
                         "every word at three places of the dice, each copy on three calls")

    def test_a_run_of_another_executable_is_told_the_volumes_its_own_voice_routine_plays(self):
        with mock.patch.object(classes, "calls", disc), mock.patch.object(class_verify, "inputs", few):
            got = class_verify.verify(self.code, "AO", ["voice"], quieter(self.census, self.found))
        self.assertIsNone(got["voice"][3])

    def test_the_check_names_the_first_place_a_model_told_a_lie_parts_from_the_disc(self):
        def lying(change):
            def model(game_key, table, call, rows, dice, sequences=None, played=None):
                return change(table, call, disc(game_key, table, call, rows, dice, sequences, played), dice)
            with mock.patch.object(classes, "calls", model), mock.patch.object(class_verify, "inputs", few):
                return class_verify.verify(self.code, "AO")
        for why, change, table, want in (
                ("another row", lambda t, c, held, d: [(*held[0][:2], 4, *held[0][3:]), *held[1:]], "voice", 0),
                ("another volume", lambda t, c, held, d: [(*held[0][:3], 50, *held[0][4:]), *held[1:]] if c.word == 2
                 else held, "voice", 2),
                ("no sequence", lambda t, c, held, d: held[:1] if c.word == 7 and c.scale == HALF else held, "voice", 7),
                ("a roll more", lambda t, c, held, d: d.roll(0, 9) and held, "slog", 0),
                ("another side", lambda t, c, held, d: [(*held[0][:4], 1, *held[0][5:])] if t == "slog" and c.word == 5
                 else held, "slog", 5)):
            first = lying(change)[table][3]
            self.assertIsNotNone(first, why)
            self.assertEqual(first["word"], want, why)
            self.assertEqual(first["unit"], "EXE" if table == "voice" else "D1.OVL", why)
        with mock.patch.object(classes, "calls", lambda *args, **kw: None if args[2].word == 1 else disc(*args)), \
                mock.patch.object(class_verify, "inputs", few):
            runs, _rolls, _sequences, first = class_verify.verify(self.code, "AO")["voice"]
        self.assertEqual((runs, first["word"], first["model"]), (18 * 3 * 3, 1, None),
                         "a word the model answers with nothing is no run, and a difference")
        unset = lambda *args, **kw: None if args[1] == "slog" and args[2].word >= 17 else disc(*args)  # noqa: E731
        with mock.patch.object(classes, "calls", unset), mock.patch.object(class_verify, "inputs", few):
            self.assertEqual(class_verify.verify(self.code, "AO")["slog"], (17 * 6 * 3, 0, 17 * 6 * 3, None),
                             "the words of Oddysee's Slog from the one UNSET names, which the model answers with nothing")
        with mock.patch.object(classes, "calls", lambda *args, **kw: None), \
                mock.patch.object(classes, "UNSET", {"AO": {"voice": 0, "slog": 0}}), \
                mock.patch.object(class_verify, "inputs", few):
            self.assertEqual(class_verify.verify(self.code, "AO")["voice"], (0, 0, 0, {"runs": 0}), "a class with no run")


class Tool(unittest.TestCase):
    def run_tool(self, model=disc, discs=("one.bin",), number=None, base=("one.bin",)):
        census, found = made()
        other = quieter(census, found, number)
        out = io.StringIO()
        with mock.patch.object(class_verify, "Disc", lambda image: image), \
                mock.patch.object(class_verify, "based", lambda key, image: image in base), \
                mock.patch.object(class_verify, "executable", lambda image: (image, other)), \
                mock.patch.object(class_verify.Linked, "read", lambda discs, key: census.linked), \
                mock.patch.object(class_verify, "Census", lambda linked: Census(linked, CLASSED)), \
                mock.patch.object(classes, "calls", model), mock.patch.object(class_verify, "inputs", few), \
                contextlib.redirect_stdout(out), \
                self.assertRaises(SystemExit) as ended:
            class_verify.main(["--game", "AO", "--disc", *discs])
        return ended.exception.code, out.getvalue().splitlines()

    def test_a_run_says_each_class_and_exits_on_a_difference(self):
        code, said = self.run_tool()
        self.assertEqual(code, 0)
        self.assertEqual([line.split(":")[0] for line in said], ["AO executable 1 voice", "AO executable 1 slog"])
        self.assertTrue(all(line.endswith("agrees") for line in said), said)
        self.assertTrue(said[1].endswith(" 2 copies, 360 runs, 0 rolled, 360 sequences: agrees"), said[1])
        code, said = self.run_tool(lambda *args, **kw: [("seq", 20, 1, 127, 127)])
        self.assertEqual(code, 1)
        self.assertIn("DIFFERS first at", said[0])

    def test_each_disc_s_executable_is_run_on_the_volumes_its_own_voice_routine_plays_a_sequence_at(self):
        code, said = self.run_tool(discs=("one.bin", "two.bin"))
        self.assertEqual([line.split(":")[0] for line in said], ["AO executable 1 voice", "AO executable 1 slog",
                                                                 "AO executable 2", "AO executable 2 voice",
                                                                 "AO executable 2 slog"])
        self.assertEqual(said[2], "AO executable 2: the voice routine plays sequence 20 at 126 and 90, the base "
                                  "discs' at 127 and 90")
        self.assertEqual((code, [line.endswith("agrees") for line in said]), (0, [True, True, False, True, True]))
        code, said = self.run_tool(lambda *args: disc(*args[:6]), discs=("one.bin", "two.bin"))
        self.assertEqual((code, [line.endswith("agrees") for line in said]), (1, [True, True, False, False, True]),
                         "a model told the base discs' volumes")
        code, said = self.run_tool(discs=("one.bin", "two.bin"), number=21)
        self.assertEqual(said[2], "AO executable 2: the voice routine plays sequence 21 at 127 and 90, which the base "
                                  "discs' does not play")

    def test_a_base_disc_whose_voice_routine_plays_a_sequence_at_other_volumes_than_played_differs(self):
        code, said = self.run_tool(discs=("one.bin", "two.bin"), base=("one.bin", "two.bin"))
        self.assertEqual(said[2], "AO executable 2: the voice routine plays sequence 20 at 126 and 90, where PLAYED has "
                                  "127 and 90: DIFFERS on a base disc")
        self.assertEqual((code, [line.endswith("agrees") for line in said]), (1, [True, True, False, True, True]))
        code, said = self.run_tool(discs=("one.bin", "two.bin"), number=21, base=("one.bin", "two.bin"))
        self.assertEqual((code, said[2]), (1, "AO executable 2: the voice routine plays sequence 21 at 127 and 90, "
                                              "where PLAYED has none: DIFFERS on a base disc"))

    def test_a_disc_is_a_base_disc_by_its_sha1(self):
        with tempfile.NamedTemporaryFile() as image:
            image.write(b"made up")
            image.flush()
            self.assertFalse(class_verify.based("AO", image.name))
            base = {"AO": {"base": {"discs": [{"sha1": sha1_file(image.name)}]}}}
            with mock.patch.object(class_verify, "load_releases", lambda: base):
                self.assertTrue(class_verify.based("AO", image.name))

    def test_a_voice_routine_whose_volumes_cannot_be_read_ends_the_run_with_why(self):
        with mock.patch.object(class_verify.flow, "ways", lambda *args: None):
            code, said = self.run_tool()
        self.assertRegex(code, "^AO executable 1: EXE: the ways to the sequence player at 0x[0-9a-f]+ pass 4096 walks$")
        self.assertEqual(said, [])


if __name__ == "__main__":
    unittest.main()
