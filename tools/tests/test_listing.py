"""The lister of a game's code and its command line, over code assembled by
hand and games made up: stdlib only, no disc."""

import contextlib
import io
import os
import re
import struct
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import disc_code  # noqa: E402
import linked  # noqa: E402
from oddmap import listing  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from oddmap.objects import Unit  # noqa: E402
from linked import A0, A1, A2, A3, LOAD, RA, S0, SP, V0, ZERO, beq, bne, move, routine  # noqa: E402
from synthetic import JR_RA, NOP, Assembly, addiu, j, jal, lh, lui, named, ori, sh, sw, word_at  # noqa: E402

TEXT, NUMBER, LEAF, MAIN = LOAD, LOAD + 8, LOAD + 16, LOAD + 24


def laid():
    """a unit of a file's name, a number, a routine of nothing and one that
    calls it with five arguments, over again while it answers nothing"""
    code = Assembly(LOAD, b"BAT.BAN\0" + struct.pack("<2I", 7, 0))
    code.emit(JR_RA, NOP)
    code.emit(*routine("back", *named(A0, TEXT), *word_at(A1, NUMBER), ori(V0, ZERO, 400), sw(V0, 16, SP), jal(LEAF),
                       move(A2, ZERO), (V0, "back"), NOP, frame=32))
    return Unit("EXE", Image(bytes(code.data), LOAD))


def unit_of(*words, data=b"", name="EXE", at=LOAD, under=None):
    """a unit of the words after the data"""
    code = Assembly(at, data)
    code.emit(*words)
    return Unit(name, Image(bytes(code.data), at), under)


def game(**shape):
    executables, blobs, load, found = linked.game(**shape)
    return listing.Code("AO", executables, blobs, load), found


def ticking(unit):
    """where the routine that sounds the hint fly begins in an overlay that links it"""
    return unit.entry(unit.address(unit.words.index(lh(A2, 0x2C, S0))))


def places(lines):
    """how many places in the code lines tell, those told as more among them"""
    return sum(1 + int((re.findall(r"  and (\d+) more$", line) or [0])[0]) for line in lines)


class Listings(unittest.TestCase):
    def test_a_line_says_where_an_instruction_lies_what_it_is_and_the_address_it_completes(self):
        unit = laid()
        self.assertEqual(listing.lines(unit, *listing.routine(unit, MAIN + 20), {MAIN + 32}), [
            "0x80010018     +0   addiu sp, sp, -32",
            "0x8001001c     +4   sw ra, 24(sp)",
            "0x80010020     +8 > lui a0, 0x8001",
            '0x80010024    +12   addiu a0, a0, 0  ; 0x80010000 "BAT.BAN"',
            "0x80010028    +16   lui a1, 0x8001",
            "0x8001002c    +20   lw a1, 8(a1)  ; 0x80010008",
            "0x80010030    +24   li v0, 0x190",
            "0x80010034    +28   sw v0, 16(sp)",
            "0x80010038    +32 * jal 0x80010010",
            "0x8001003c    +36   move a2, zero",
            "0x80010040    +40   beqz v0, 0x80010020",
            "0x80010044    +44   nop",
            "0x80010048    +48   lw ra, 24(sp)",
            "0x8001004c    +52   jr ra",
            "0x80010050    +56   addiu sp, sp, 32"])

    def test_a_line_is_marked_where_it_was_asked_for_or_where_a_branch_among_the_lines_lands(self):
        unit = laid()
        self.assertEqual(listing.lines(unit, MAIN + 8, MAIN + 12), ["0x80010020     +8   lui a0, 0x8001"])
        self.assertEqual(listing.lines(unit, *listing.routine(unit, MAIN), {MAIN + 8})[2],
                         "0x80010020     +8 * lui a0, 0x8001")
        unit = unit_of(*routine(jal(LOAD), NOP))
        self.assertEqual({line[18] for line in listing.lines(unit, *listing.routine(unit, LOAD))}, {" "},
                         "a call of the routine's own lands on none")
        unit = unit_of(j(LOAD + 12), NOP, NOP, JR_RA, NOP)
        self.assertEqual("".join(line[18] for line in listing.lines(unit, LOAD, LOAD + 20)), "   > ")

    def test_a_line_counts_from_the_routine_it_is_in_or_from_where_that_is_said_to_begin(self):
        unit = unit_of(JR_RA, NOP, JR_RA, NOP)
        self.assertEqual([line.split()[1] for line in listing.lines(unit, LOAD, LOAD + 16)], ["+0", "+4", "+0", "+4"])
        self.assertEqual([line.split()[1] for line in listing.lines(unit, LOAD + 4, LOAD + 16, begins=LOAD + 4)],
                         ["+0", "+0", "+4"])

    def test_a_listing_opens_with_where_it_runs_and_a_whole_routines_with_its_shape(self):
        unit = laid()
        self.assertEqual(listing.head(unit, MAIN, MAIN + 60),
                         f"EXE 0x80010018 to 0x80010054, 15 words, {unit.shape(MAIN)}")
        self.assertEqual(listing.head(unit, MAIN, MAIN + 56), "EXE 0x80010018 to 0x80010050, 14 words")
        self.assertEqual(listing.head(unit, MAIN + 4, MAIN + 60), "EXE 0x8001001c to 0x80010054, 14 words")
        self.assertEqual(listing.head(unit_of(JR_RA, NOP, 7, 8), LOAD + 8, LOAD + 16),
                         "EXE 0x80010008 to 0x80010010, 2 words", "the data past the last return is no routine")
        unit = unit_of(JR_RA, NOP, JR_RA, NOP)
        self.assertEqual(listing.head(unit, LOAD + 8, LOAD + 16),
                         f"EXE 0x80010008 to 0x80010010, 2 words, {unit.shape(LOAD + 8)}", "the last return's is")

    def test_text_is_told_where_an_instruction_builds_its_address_in_the_unit_or_under_it(self):
        under = laid()
        at = linked.OVERLAYS
        unit = unit_of(*named(A0, TEXT), *named(A1, at), *word_at(A2, at), *named(A3, at + 12), *named(V0, NUMBER),
                       *named(V0, at + 16), JR_RA, NOP, data=b"to a pad\0\0\0\0abc\0%02d\0\0\0\0", name="R1.OVL", at=at,
                       under=under)
        said = [line.partition("; ")[2] for line in listing.lines(unit, at + 24, at + 72)]
        self.assertEqual([text for text in said if text],
                         ['0x80010000 "BAT.BAN"', '0x800a0000 "to a pad"', "0x800a0000", "0x800a000c", "0x80010008",
                          '0x800a0010 "%02d"'], "a load is of no text, and neither are three letters or a number")

    def test_a_call_is_listed_with_the_arguments_it_is_known_to_be_handed(self):
        unit = laid()
        self.assertEqual(listing.calls(unit, MAIN), [
            '0x80010038    +32   jal 0x80010010  (a0 = 0x80010000 "BAT.BAN", a1 = w[0x80010008], a2 = 0, '
            "a3 = one of {arg3, computed}, 16(sp) = 400)"], "computed the times after the first")
        code = Assembly(LOAD)
        leaf = code.emit(JR_RA, NOP)
        entry = code.emit(*routine(jal(leaf), move(S0, A1), jal(leaf), move(A1, S0), V0 << 21 | RA << 11 | 9, NOP,
                                   (ZERO, "out"), NOP, jal(leaf), NOP))
        unit = Unit("EXE", Image(bytes(code.data), LOAD))
        self.assertEqual([line.partition(" jal")[2] for line in listing.calls(unit, entry)],
                         [" 0x80010000  (a0 = arg0, a1 = arg1, a2 = arg2, a3 = arg3)", " 0x80010000  (a1 = arg1)",
                          "r ra, v0  ()", " 0x80010000"], "what a call leaves is not known, and past the jump nothing is")

    def test_a_call_through_any_register_is_listed_and_no_instruction_that_only_ends_in_the_same_bits(self):
        unit = unit_of(*routine(addiu(V0, V0, 9), S0 << 21 | RA << 11 | 9, NOP))
        self.assertEqual([line[20:].partition("  (")[0] for line in listing.calls(unit, LOAD)], ["jalr ra, s0"])

    def test_a_calls_stack_is_read_to_the_first_word_not_known_and_no_further_than_the_frame(self):
        code = Assembly(LOAD)
        leaf = code.emit(JR_RA, NOP)
        framed = code.emit(*routine(ori(V0, ZERO, 5), sw(V0, 16, SP), sw(V0, 24, SP), jal(leaf), NOP, frame=40))
        bare = code.emit(jal(leaf), NOP, JR_RA, NOP)
        later = code.emit(*routine(jal(leaf), sw(ZERO, 20, SP), ori(V0, ZERO, 5), ori(A2, ZERO, 7), jal(leaf),
                                   sw(V0, 16, SP), frame=40))
        unit = Unit("EXE", Image(bytes(code.data), LOAD))
        given = "a0 = arg0, a1 = arg1, a2 = arg2, a3 = arg3"
        self.assertEqual([line.partition("  (")[2] for entry in (framed, bare, later)
                          for line in listing.calls(unit, entry)],
                         [f"{given}, 16(sp) = 5)", f"{given})", f"{given})", "a2 = 7, 16(sp) = 5, 20(sp) = 0)"],
                         "a register not known hides no word")

    def test_a_word_of_the_frame_stored_in_parts_is_none_a_call_is_handed(self):
        code = Assembly(LOAD)
        leaf = code.emit(JR_RA, NOP)
        entry = code.emit(*routine(ori(V0, ZERO, 5), *(sw(V0, at, SP) for at in (16, 20, 28)), sh(V0, 24, SP),
                                   sh(V0, 26, SP), sh(V0, 2, SP), jal(leaf), NOP, jal(leaf), sw(ZERO, 24, SP),
                                   frame=48))
        self.assertEqual([line.partition("  (")[2] for line in
                          listing.calls(Unit("EXE", Image(bytes(code.data), LOAD)), entry)],
                         ["a0 = arg0, a1 = arg1, a2 = arg2, a3 = arg3, 16(sp) = 5, 20(sp) = 5)",
                          "16(sp) = 5, 20(sp) = 5, 24(sp) = 0, 28(sp) = 5)"], "until it is stored whole")

    def test_words_halves_and_bytes_are_told_sixteen_bytes_a_line(self):
        code = Assembly(LOAD, struct.pack("<6I", 7, 0xFFFFFFFF, 0x80010004, 0xFFFF0000, 0x10000, 0xFFFF0001))
        unit = Unit("EXE", Image(bytes(code.data), LOAD))
        self.assertEqual(listing.values(unit, LOAD, 6, "words"),
                         ["0x80010000  7 -1 0x80010004 0xffff0000", "0x80010010  0x10000 -65535"])
        self.assertEqual(listing.values(unit, LOAD + 2, 9, "halves"),
                         ["0x80010002  0 -1 -1 4 -32767 0 -1 0", "0x80010012  1"])
        self.assertEqual(listing.values(unit, LOAD + 3, 18, "bytes"),
                         ["0x80010003  0 255 255 255 255 4 0 1 128 0 0 255 255 0 0 1", "0x80010013  0 1"])


    def test_a_place_is_the_routines_shape_and_the_bytes_into_it_and_data_past_the_last_return_is_none(self):
        unit = laid()
        self.assertEqual(listing.place(unit, MAIN + 32), f"{unit.shape(MAIN)}@32")
        for unit in (unit_of(JR_RA, NOP, addiu(V0, V0, 1)), unit_of(NOP, addiu(V0, V0, 1))):
            self.assertEqual(listing.find([unit], re.compile("addiu")),
                             [f"EXE {unit.img.end - 4:#x}  in no routine  addiu v0, v0, 1"])
        unit = unit_of(JR_RA, NOP, JR_RA, NOP)
        self.assertEqual(listing.place(unit, LOAD + 8), f"{unit.shape(LOAD + 8)}@0", "a bare return at the end is one")

    def test_a_pattern_is_tried_on_what_each_place_says_though_its_word_stands_elsewhere(self):
        bgez, bgtz = 1 << 26 | V0 << 21 | 1 << 16 | 1, 7 << 26 | V0 << 21 | 1
        unit = unit_of(lui(A0, 0x8001), *[addiu(A0, A0, 8)] * 2, *(beq(V0, ZERO, 1), NOP) * 2, *(bgez, bgtz) * 2,
                       JR_RA, NOP)
        self.assertEqual([line.partition("  ")[2].partition("  ")[2] for line in
                          listing.find([unit], re.compile("addiu|beqz|bg"))],
                         ["addiu a0, a0, 8  ; 0x80010008", "addiu a0, a0, 8", "beqz v0, 0x80010014",
                          "beqz v0, 0x8001001c", "bgez v0, 0x80010024", "bgtz v0, 0x80010028", "bgez v0, 0x8001002c",
                          "bgtz v0, 0x80010030"])
        self.assertEqual(len(listing.find([laid()], re.compile(r"16\(sp\)"))), 1, "found anywhere in what a place says")


class Games(unittest.TestCase):
    def test_a_pattern_finds_what_a_listing_says_a_routine_many_units_link_told_once(self):
        code, found = game()
        sung = listing.find(code.units.values(), re.compile(r"^lh a2, 44\(s0\)$"))
        (at, name), = re.findall(r"^R1\.OVL (0x\w+)  (\w+@\d+)  lh a2, 44\(s0\)  and 1 more$", "\n".join(sung))
        self.assertEqual((len(sung), listing.place(code.units["R1.OVL"], int(at, 16))), (1, name))
        unit, held = code.units["EXE"], f"{found['uxb']:#x}"
        self.assertEqual({line.split()[1] for line in listing.find([unit], re.compile(f"addiu.*; {held}"))},
                         {f"{unit.address(i):#x}" for i in unit.built[found["uxb"]]}, "by the address completed too")
        calls = listing.find(code.units.values(), re.compile(f"^jal {found['plain']:#x}$"))
        self.assertEqual(places(calls), sum(unit.words.count(jal(found["plain"])) for unit in code.units.values()))
        self.assertEqual(listing.find([unit], re.compile("no such thing")), [])

    def test_what_is_said_otherwise_at_one_place_of_a_routine_is_told_apart(self):
        code, _found = game()
        units = [code.units["R1.OVL"], code.units["D1.OVL"]]
        lines = listing.find(units, re.compile("^jal 0x800a"))
        within = [w for unit in units for w in unit.words if w >> 10 == jal(linked.OVERLAYS) >> 10]
        self.assertEqual(len(lines), len(within), "a call within an overlay lands apart in each")
        self.assertLess(len({line.split()[2] for line in lines}), len(lines))

    def test_an_address_is_reached_by_calls_jumps_and_what_completes_it_and_held_by_words(self):
        code, found = game(held="word")
        said = "\n".join(listing.reaches(code, code.exe, found["plain"]))
        self.assertIn(f"EXE holds it at {code.exe.address(code.exe.words.index(found['plain'])):#x}", said)
        self.assertRegex(said, rf"R1\.OVL 0x\w+  \w+@\d+  jal {found['plain']:#x}  and \d more")
        code, found = game(held="jumped")
        self.assertRegex("\n".join(listing.reaches(code, code.exe, found["plain"])), rf"  j {found['plain']:#x}(\n|$)")
        unit = code.exe
        built = listing.reaches(code, unit, found["uxb"])
        self.assertEqual({line.split("  ")[0] for line in built},
                         {f"EXE {unit.address(i):#x}" for i in unit.built[found["uxb"]]})
        self.assertTrue(all(line.endswith(f"; {found['uxb']:#x}") for line in built))
        kept = listing.reaches(code, unit, found["kept"])
        self.assertEqual((places(kept), {line.split()[3] for line in kept}),
                         (len(unit.named[found["kept"]]), {"lw", "sw"}))
        self.assertEqual(listing.reaches(code, unit, unit.entry(found["plain"]) + 4), [])
        self.assertEqual(listing.reaches(code, unit, found["plain"] + 1), [], "a call is of the first byte of a word")
        unit = code.units["R1.OVL"]
        self.assertEqual(listing.reaches(code, unit, ticking(unit) + 4), [])

    def test_what_reaches_an_address_is_told_in_the_order_it_lies_and_a_branch_of_its_own_unit_with_it(self):
        code, _found = game()
        to, at = LOAD + 116, LOAD + 0x1000
        code.exe = code.units["EXE"] = unit_of(
            1 << 26 | V0 << 21 | 1, *named(A0, to), bne(V0, ZERO, -2), NOP, NOP, beq(V0, ZERO, 0), NOP, jal(to), NOP,
            6 << 26 | V0 << 21 | 0xFFF7, NOP, 7 << 26 | V0 << 21 | 0xFFF5, NOP, JR_RA, NOP, data=bytes(108))
        code.units["D1.OVL"] = unit_of(beq(V0, ZERO, (to - at - 4) >> 2), NOP, JR_RA, NOP, name="D1.OVL", at=at)
        self.assertEqual([line.split("  ", 2)[::2] for line in listing.reaches(code, code.exe, to)], [
            [f"EXE {to + into:#x}", text] for into, text in (
                (-8, f"bltz v0, {to:#x}"), (0, f"addiu a0, a0, 116  ; {to:#x}"), (4, f"bnez v0, {to:#x}"),
                (24, f"jal {to:#x}"), (32, f"blez v0, {to:#x}"), (40, f"bgtz v0, {to:#x}"))],
                         "and no word of another unit that reads as a branch there")

    def test_what_another_unit_holds_completes_or_jumps_to_is_told_where_it_lies_there(self):
        code, _found = game()
        code.exe = code.units["EXE"] = laid()
        code.units["R1.OVL"] = unit_of(NOP, NOP, *word_at(A1, NUMBER), JR_RA, NOP, data=struct.pack("<I", NUMBER),
                                       name="R1.OVL", at=linked.OVERLAYS, under=code.exe)
        held, *read = listing.reaches(code, code.exe, NUMBER)
        self.assertEqual(held, f"R1.OVL holds it at {linked.OVERLAYS:#x}")
        self.assertEqual([line.split("  ", 2)[::2] for line in read],
                         [[f"EXE {MAIN + 20:#x}", "lw a1, 8(a1)  ; 0x80010008"],
                          [f"R1.OVL {linked.OVERLAYS + 16:#x}", "lw a1, 8(a1)  ; 0x80010008"]])
        code.units["R1.OVL"] = unit_of(j(MAIN), NOP, JR_RA, NOP, name="R1.OVL", at=linked.OVERLAYS, under=code.exe)
        self.assertEqual([line.split("  ", 2)[::2] for line in listing.reaches(code, code.exe, MAIN)],
                         [[f"R1.OVL {linked.OVERLAYS:#x}", f"j {MAIN:#x}"]])

    def test_a_factory_is_reached_by_the_table_of_each_path_that_names_it(self):
        code, _found = game()
        unit, table = code.factories["R1", 1]
        kinds = {name: kind for kind, name in code.kinds.items()}
        said, held = listing.reaches(code, unit, table[kinds["UXB"]])
        named = ("UXB", linked.UNNAMED) if kinds["UXB"] < linked.UNNAMED else (linked.UNNAMED, "UXB")
        self.assertEqual(said, "the factory of {}, {} on R1 1, R1 2".format(*named))
        self.assertEqual(held.split(" at ")[0], "EXE holds it", "the tables of the paths themselves")

    def test_an_overlays_address_is_its_own_the_executables_and_that_of_what_its_paths_load_beside_it(self):
        code, _found = game()
        at = code.units["R1.OVL"].address(9)
        self.assertEqual([unit.name for unit in code.seers(code.units["R1.OVL"], at)], ["EXE", "R1.OVL"])
        last = code.units["R1.OVL"].img.end - 4
        self.assertFalse(code.units["F1.OVL"].img.holds(last))
        self.assertEqual([unit.name for unit in code.seers(code.units["R1.OVL"], last)], ["EXE", "R1.OVL"],
                         "nor that of a shorter overlay of another path")
        first = linked.OVERLAYS + 4
        code.exe = code.units["EXE"] = unit_of(first, first, JR_RA, NOP, data=bytes(linked.OVERLAYS - LOAD))
        self.assertEqual(listing.reaches(code, code.units["R1.OVL"], first)[0],
                         f"EXE holds it at {linked.OVERLAYS:#x}, {first:#x}",
                         "though the overlay is loaded over the executable's end")
        self.assertEqual([unit.name for unit in code.seers(code.exe, LOAD)], list(code.units))
        executables, blobs, load, small, found = linked.exoddus()
        blobs["L2.OVL"] = struct.pack("<4I", jal(found["built"]), jal(found["lead"]), JR_RA, NOP) + bytes(48)
        code = listing.Code("AE", executables, blobs, load)
        said = listing.reaches(code, code.units["MI.OVL"], found["built"])
        self.assertEqual([line.split()[0] for line in said], ["L1.OVL", "L2.OVL"],
                         "every small overlay is loaded beside the classes'")
        said = listing.reaches(code, code.units["L1.OVL"], found["lead"])
        self.assertEqual([line.split("  ")[0] for line in said if "holds" not in line], ["the factory of Mine on MI 4"],
                         "and one at the address of another means its own")
        self.assertEqual([line.split()[0] for line in said if "holds" in line], ["MI.OVL"])

    def test_a_shape_names_a_routine_in_every_unit_that_links_it(self):
        code, _found = game()
        held = {name: ticking(unit) for name, unit in code.units.items() if name in ("R1.OVL", "D1.OVL")}
        self.assertEqual([(unit.name, entry) for unit, entry in
                          listing.standing(code, code.units["R1.OVL"].shape(held["R1.OVL"]))], list(held.items()))
        with self.assertRaisesRegex(RuntimeError, "no unit links a routine of the shape 000000000000"):
            listing.standing(code, "0" * 12)

    def test_a_units_first_routine_is_told_from_the_data_ahead_of_it_by_the_words_another_unit_has(self):
        code, _found = game()
        sung = [ori(V0, ZERO, 5), sw(V0, 0, A0), JR_RA, NOP]
        code.units = {"EXE": unit_of(JR_RA, NOP, *sung, *sung),
                      "R1.OVL": unit_of(*sung, *sung, data=bytes(range(1, 41)), name="R1.OVL"),
                      "D1.OVL": unit_of(JR_RA, NOP, data=b"data", name="D1.OVL"), "F1.OVL": unit_of(NOP, name="F1.OVL"),
                      "E1.OVL": unit_of(*sung[2:], *sung, name="E1.OVL"), "S1.OVL": unit_of(*sung, name="S1.OVL")}
        shape = code.units["EXE"].shape(LOAD + 8)
        self.assertEqual([(unit.name, entry - LOAD) for unit, entry in listing.standing(code, shape)],
                         [("EXE", 8), ("EXE", 24), ("R1.OVL", 40), ("R1.OVL", 56), ("E1.OVL", 8), ("S1.OVL", 0)])
        self.assertEqual([(unit.name, entry - LOAD) for unit, entry in
                          listing.standing(code, code.units["EXE"].shape(LOAD))], [("EXE", 0), ("E1.OVL", 0)],
                         "but for a bare return, which any routine ends as")


class CommandLine(unittest.TestCase):
    def setUp(self):
        self.code, self.found = game()

    def asked(self, *argv):
        out = io.StringIO()
        with mock.patch.object(listing.Code, "read", lambda discs, key: self.code), \
                mock.patch.object(disc_code, "Disc", str), contextlib.redirect_stdout(out):
            disc_code.main(["--game", "AO", "--disc", "made.bin", *argv])
        return out.getvalue().splitlines()

    def refused(self, *argv):
        err = io.StringIO()
        with self.assertRaises(SystemExit) as stopped, contextlib.redirect_stderr(err):
            self.asked(*argv)
        return err.getvalue().splitlines()[-1] if err.getvalue() else stopped.exception.code

    def test_the_routines_that_hold_the_addresses_are_listed_each_once(self):
        unit, plain, uxb = self.code.exe, self.found["plain"], self.found["update"]
        got = self.asked("--routine", "EXE", hex(plain + 4), hex(uxb), hex(plain + 8))
        self.assertEqual([line for line in got if not line.startswith("0x")],
                         [listing.head(unit, *listing.routine(unit, at)) for at in (plain, uxb)])
        self.assertEqual([line.split()[0] for line in got if " * " in line], [hex(plain + 4), hex(plain + 8)])
        self.assertEqual(self.asked("--routine", "EXE", hex(uxb), "--calls"),
                         [listing.head(unit, *listing.routine(unit, uxb)), *listing.calls(unit, uxb)])

    def test_a_shape_is_listed_where_it_first_stands_or_in_the_unit_named_with_its_place_marked(self):
        unit, other = self.code.units["R1.OVL"], self.code.units["D1.OVL"]
        entry = ticking(unit)
        shape = unit.shape(entry)
        for name, asked in (("R1.OVL", ("--shape", f"{shape}@8")),
                            ("D1.OVL", ("--shape", f"{shape}+8", "--in", "D1.OVL"))):
            stands, head, *body = self.asked(*asked)
            self.assertEqual(stands, f"{shape} stands at R1.OVL {entry:#x}, D1.OVL {ticking(other):#x}")
            self.assertTrue(head.startswith(f"{name} "), head)
            self.assertEqual([line.split()[1] for line in body if line[18] == "*"], ["+8"])
        self.assertFalse([line for line in self.asked("--shape", shape) if line[18:19] == "*"])
        called = listing.calls(unit, entry)[1].split()[1]
        self.assertEqual([line.split()[1] for line in self.asked("--shape", f"{shape}@{called[1:]}", "--calls")
                          if line[18:19] == "*"], [called])

    def test_each_other_mode_prints_what_the_lister_says(self):
        unit, plain = self.code.exe, self.found["plain"]
        for into in (0, 2):
            self.assertEqual(self.asked("--range", "EXE", hex(plain + into), hex(plain + 12 + into)),
                             [listing.head(unit, plain, plain + 12), *listing.lines(unit, plain, plain + 12)])
        self.assertEqual(self.asked("--reaches", "EXE", hex(plain)), listing.reaches(self.code, unit, plain))
        self.assertEqual(self.asked("--reaches", "EXE", hex(plain + 4)),
                         ["no call, jump, branch, word or completed address reaches it"])
        self.assertEqual(self.asked("--find", "^jr", "--in", "D1.OVL", "R1.OVL"),
                         listing.find([self.code.units[name] for name in ("D1.OVL", "R1.OVL")], re.compile("^jr")))
        self.assertEqual(self.asked("--find", "^jr"), listing.find(self.code.units.values(), re.compile("^jr")))
        self.assertEqual(self.asked("--find", "^nonesuch"), ["nothing found"])
        for kind in listing.SIZES:
            for count in (1, 12):
                self.assertEqual(self.asked(f"--{kind}", "EXE", hex(plain), str(count)),
                                 listing.values(unit, plain, count, kind))

    def test_a_routine_told_by_its_last_words_is_listed_from_where_it_begins(self):
        sung = [ori(V0, ZERO, 5), sw(V0, 0, A0), jal(LOAD), NOP, JR_RA, NOP]
        self.code.units["R1.OVL"] = unit_of(*sung, data=b"R1P01C01", name="R1.OVL", under=self.code.exe)
        self.code.units["D1.OVL"] = unit_of(JR_RA, NOP, *sung, name="D1.OVL", under=self.code.exe)
        shape = self.code.units["D1.OVL"].shape(LOAD + 8)
        stands, head, *body = self.asked("--shape", f"{shape}@4", "--in", "R1.OVL")
        self.assertEqual((stands, head), (f"{shape} stands at R1.OVL 0x80010008, D1.OVL 0x80010008",
                                          "R1.OVL 0x80010008 to 0x80010020, 6 words"))
        self.assertEqual([line.split()[:2] for line in body],
                         [[f"{LOAD + 8 + k:#x}", f"+{k}"] for k in range(0, 24, 4)])
        self.assertEqual("".join(line[18] for line in body), " *    ")
        self.assertEqual([line.split()[:2] for line in self.asked("--shape", shape, "--in", "R1.OVL", "--calls")[2:]],
                         [["0x80010010", "+8"]])

    def test_the_discs_are_those_named_or_the_variables(self):
        read = []
        with mock.patch.object(listing.Code, "read", lambda discs, key: read.append((discs, key)) or self.code), \
                mock.patch.object(disc_code, "Disc", str), contextlib.redirect_stdout(io.StringIO()), \
                mock.patch.dict(os.environ, {"ODDWORLD_DISC_AO": "0.bin",
                                             "ODDWORLD_DISC_AE": os.pathsep.join(["1.bin", "2.bin"])}):
            disc_code.main(["--game", "AE", "--find", "^jr"])
            disc_code.main(["--game", "AE", "--disc", "3.bin", "4.bin", "--find", "^jr"])
        self.assertEqual(read, [(["1.bin", "2.bin"], "AE"), (["3.bin", "4.bin"], "AE")])
        said = io.StringIO()
        with mock.patch.dict(os.environ, {"ODDWORLD_DISC_AO": ""}), contextlib.redirect_stderr(said), \
                self.assertRaises(SystemExit):
            disc_code.main(["--game", "AO", "--find", "^jr"])
        self.assertIn("pass --disc or set $ODDWORLD_DISC_AO", said.getvalue())

    def test_what_cannot_be_answered_is_refused_with_its_reason(self):
        end = self.code.exe.img.end
        for argv, reason in ((("--routine", "R7.OVL", "0x800a0000"),
                              "AO: there is no unit R7.OVL, only EXE, R1.OVL, D1.OVL, F1.OVL"),
                             (("--routine", "EXE", "0x80000000"),
                              f"AO: EXE lies from 0x80010000 to {end:#x}, which leaves 0x80000000 out"),
                             (("--routine", "EXE", "0x80010000", "0x80000000"),
                              f"AO: EXE lies from 0x80010000 to {end:#x}, which leaves 0x80000000 out"),
                             (("--shape", self.code.exe.shape(self.found["plain"]), "--in", "D1"),
                              "AO: there is no unit D1, only EXE, R1.OVL, D1.OVL, F1.OVL"),
                             (("--range", "EXE", "0x80010000", hex(end + 4)),
                              f"AO: EXE lies from 0x80010000 to {end:#x}, which leaves {(end + 4 & ~3) - 1:#x} out"),
                             (("--range", "EXE", "0x8000fff0", "0x80010010"),
                              f"AO: EXE lies from 0x80010000 to {end:#x}, which leaves 0x8000fff0 out"),
                             (("--words", "EXE", "0x8000fffc", "2"),
                              f"AO: EXE lies from 0x80010000 to {end:#x}, which leaves 0x8000fffc out"),
                             (("--range", "EXE", "0x80010008", "0x80010008"), "AO: 0x80010008 is not past 0x80010008"),
                             (("--words", "EXE", hex(end - 4), "2"),
                              f"AO: EXE lies from 0x80010000 to {end:#x}, which leaves {end + 3:#x} out"),
                             (("--bytes", "EXE", "0x80010000", "0"), "AO: 0 is no number of bytes"),
                             (("--routine", "EXE", "plain"), "AO: plain is no address or number"),
                             (("--shape", "nothing"), "AO: nothing is no shape: twelve characters, and @ and a number for "
                                                      "a place"),
                             (("--find", "("), "AO: ( is no pattern: missing ), unterminated subpattern at position 0")):
            self.assertEqual(self.refused(*argv), reason)
        self.assertRegex(self.refused("--reaches", "R1.OVL", "0x80010000"),
                         "^AO: R1.OVL lies .* leaves 0x80010000 out$")
        self.assertRegex(self.refused("--shape", "0123456789ab0"), "^AO: 0123456789ab0 is no shape")
        self.assertTrue(self.refused().endswith(" is required"))
        for argv, reason in ((("--range", "EXE", "0x80010000", "0x80010008", "--calls"),
                              "--calls is of --routine, --shape or --factory"),
                             (("--words", "EXE", "0x80010000", "1", "--bytes", "EXE", "0x80010000", "1"),
                              "argument --bytes: not allowed with argument --words"),
                             (("--routine", "EXE", "0x80010000", "--in", "EXE"), "--in is of --find or --shape"),
                             (("--routine", "EXE"), "--routine takes a unit and an address in it")):
            self.assertTrue(self.refused(*argv).endswith(f"error: {reason}"), argv)


if __name__ == "__main__":
    unittest.main()
