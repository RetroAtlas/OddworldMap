"""Tests for the lister of a game's animations, over made-up archives of two
levels: what a line says of an animation and of a frame that calls a function,
which files and resources answer, and the names the site has for each."""

import contextlib
import io
import os
import struct
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1])]

import disc_anims  # noqa: E402
from oddmap.games import game_setup  # noqa: E402

BOX = ((-9, -80), (-20, -90), (21, 5))  # a frame's own offset and the corners of its bounding rectangle
WIDE = (*BOX, (-20, -90), (21, 5))      # one whose rectangle is told twice


def resource(frames, tables):
    """an animation resource: a record a frame, of its own points and the calls it makes, each a function's number
    and its points, and a table an animation, of its ticks, its frames by number and the one it loops from"""
    body, records = bytearray(12), []
    for own, *calls in frames:
        records.append(len(body))
        body += struct.pack("<Ihh", 0, len(own), len(calls))
        for number, points in [(None, own), *calls]:
            body += b"" if number is None else struct.pack("<I", number)
            body += b"".join(struct.pack("<hh", *point) for point in points)
    for ticks, shown, loop in tables:
        struct.pack_into("<I", body, 4, len(body))
        body += struct.pack("<HhhH", ticks, len(shown), loop or 0, 0 if loop is None else 2)
        body += struct.pack(f"<{len(shown)}I", *(records[k] for k in shown))
    return bytes(body)


def archive(files):
    """a level's archive of the files given, each a list of its chunks, a tag, an id and the bytes"""
    held = {name: b"".join(struct.pack("<IHH4sI", 16 + len(data), 0, 0, tag, rid) + data for tag, rid, data in chunks)
            for name, chunks in files.items()}
    return SimpleNamespace(files=held, read=held.__getitem__)


STILL = resource([(BOX,)], [(1, [0], None)])
ANY = resource([(BOX,), (WIDE, (2, [(5, 6)])), (BOX, (3, [(19, -5)])), (BOX, (0, [(1, 2)]), (2, [(-3, -4)])),
                (BOX, (1, [(-7, -77), (15, -20)]))],
               [(2, [0, 1, 0], 0), (1, [2, 0, 3], 2), (1, [], None), (4, [4], None)])
LEVELS = {
    "R1": archive({"THING.BAN": [(b"Anim", 7, ANY), (b"Palt", 7, ANY), (b"Anim", 9, STILL)],
                   "OTHER.BND": [(b"Anim", 7, STILL)], "R1P01C01.CAM": [(b"Bits", 0, b""), (b"Anim", 6016, ANY)],
                   "THING.VB": [(b"Anim", 7, ANY)]}),
    "E1": archive({"THING.BAN": [(b"Anim", 7, ANY)], "OTHER.BND": [(b"Anim", 7, ANY)]}),
}
NAMES = {"Thing_Idle": {"family": "Thing", "file": "THING.BAN", "rid": 7, "anim": 0},
         "Thing_Idle@Blue": {"family": "Thing", "file": "THING.BAN", "rid": 7, "anim": 0, "pal": ["THING.BAN", 8]},
         "Thing_Still": {"family": "Thing", "file": "THING.BAN", "rid": 9, "anim": 0},
         "bg:6016": {"family": "R1P01", "bg": 6016}, "bg:6016+3": {"family": "R1P01", "bg": 6016, "anim": 3}}
ANIMATIONS = [
    "   0  0xa4 164  3 frames of 2 ticks, looping from 0",
    "        frame 1: function 2, (5, 6)",
    "   1  0xb8 184  3 frames of 1 tick, looping from 2",
    "        frame 0: function 3, (19, -5)",
    "        frame 2: function 0, (1, 2)",
    "        frame 2: function 2, (-3, -4)",
    "   2  0xcc 204  0 frames of 1 tick",
    "   3  0xd4 212  1 frame of 4 ticks",
    "        frame 0: function 1, (-7, -77) (15, -20)",
]
ALONE = "   0  0x20 32  1 frame of 1 tick"


def titled(names, lines=ANIMATIONS):
    """the lines of a listing, those of the animations named ending on their names"""
    return [line + "".join(f"  {name}" for name in names.get(line.split()[0], ())) for line in lines]


class Listed(unittest.TestCase):
    def asked(self, *argv, game="AO"):
        out = io.StringIO()
        with mock.patch.object(disc_anims, "Disc", str), \
                mock.patch.object(disc_anims.records, "archives", lambda discs, game: LEVELS), \
                mock.patch.object(disc_anims.sprites, "load_anim_table", lambda key: NAMES if key == game else {}), \
                contextlib.redirect_stdout(out):
            disc_anims.main(["--game", game, "--disc", "made.bin", *argv])
        return out.getvalue().splitlines()

    def test_a_file_lists_each_of_its_resources_with_the_levels_that_have_it(self):
        named = titled({"0": ["Thing_Idle", "Thing_Idle@Blue"]})
        self.assertEqual(self.asked("--file", "THING.BAN"),
                         ["THING.BAN 7, of R1, E1", *named, "THING.BAN 9, of R1", f"{ALONE}  Thing_Still"])

    def test_an_id_lists_the_resource_out_of_every_file_that_holds_it_a_copy_that_differs_apart(self):
        named = titled({"0": ["Thing_Idle", "Thing_Idle@Blue"]})
        self.assertEqual(self.asked("--id", "7"), ["OTHER.BND 7, of R1", ALONE, "THING.BAN 7, of R1, E1", *named,
                                                   "OTHER.BND 7, of E1", *ANIMATIONS])

    def test_a_file_and_an_id_list_the_one_resource(self):
        self.assertEqual(self.asked("--file", "THING.BAN", "--id", "9"),
                         ["THING.BAN 9, of R1", f"{ALONE}  Thing_Still"])

    def test_a_camera_s_animation_is_named_by_its_id_alone(self):
        named = titled({"0": ["bg:6016"], "3": ["bg:6016+3"]})
        self.assertEqual(self.asked("--file", "R1P01C01.CAM", game="AE"), ["R1P01C01.CAM 6016, of R1", *named])

    def test_with_neither_every_file_that_can_hold_an_animation_is_listed(self):
        self.assertEqual([line for line in self.asked() if ", of " in line],
                         ["OTHER.BND 7, of R1", "R1P01C01.CAM 6016, of R1", "THING.BAN 7, of R1, E1",
                          "THING.BAN 9, of R1", "OTHER.BND 7, of E1"])

    def test_what_no_archive_has_ends_the_run_saying_so(self):
        for argv, said in ((("--file", "NONE.BAN"), "AO: no animation of NONE.BAN"),
                           (("--file", "THING.BAN", "--id", "8"), "AO: no animation of THING.BAN 8"),
                           (("--id", "8"), "AO: no animation of 8"), (("--id", "0"), "AO: no animation of 0")):
            with self.assertRaises(SystemExit) as caught:
                self.asked(*argv)
            self.assertEqual(str(caught.exception), said)

    def test_the_discs_are_those_named_or_the_variable_s(self):
        read = []
        with mock.patch.object(disc_anims, "Disc", str), contextlib.redirect_stdout(io.StringIO()), \
                mock.patch.object(disc_anims.records, "archives", lambda *given: read.append(given) or LEVELS), \
                mock.patch.dict(os.environ, {"ODDWORLD_DISC_AE": os.pathsep.join(["1.bin", "2.bin"])}):
            disc_anims.main(["--game", "AE"])
            disc_anims.main(["--game", "AE", "--disc", "3.bin", "4.bin"])
        self.assertEqual(read, [(["1.bin", "2.bin"], game_setup("AE")), (["3.bin", "4.bin"], game_setup("AE"))])

    def test_a_run_with_no_disc_is_refused_naming_the_variable(self):
        said = io.StringIO()
        with mock.patch.dict(os.environ, {"ODDWORLD_DISC_AO": ""}), contextlib.redirect_stderr(said), \
                self.assertRaises(SystemExit):
            disc_anims.main(["--game", "AO"])
        self.assertIn("pass --disc or set $ODDWORLD_DISC_AO", said.getvalue())


if __name__ == "__main__":
    unittest.main()
