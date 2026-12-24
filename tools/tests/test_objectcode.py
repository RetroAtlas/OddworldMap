"""What the code says of an object, over games made up: stdlib only, no
disc."""

import contextlib
import io
import struct
import sys
import types
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import disc_code  # noqa: E402
import linked  # noqa: E402
from oddmap import listing, objectcode, objects  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from oddmap.objects import Unit  # noqa: E402
from linked import A0, A1, A2, LOAD, S0, V0, ZERO, move, routine  # noqa: E402
from synthetic import JR_RA, NOP, Assembly, jal, lh, named, ori, sw  # noqa: E402

WALKERS = {"R1.OVL": {"walker": "stubbed"}, "D1.OVL": {"walker": True, "pad": 5}, "F1.OVL": {"flies": False},
           "E1.OVL": {"walker": True, "pad": 3}}
PATHS = (("R1", 1, "R1.OVL"), ("D1", 1, "D1.OVL"), ("F1", 3, "F1.OVL"), ("E1", 2, "E1.OVL"))
BESIDE = "in an overlay loaded beside it"


def game(**shape):
    executables, blobs, load, found = linked.game(**shape)
    return listing.Code("AO", executables, blobs, load), found


def walkers():
    code, _found = game(paths=PATHS, overlays=WALKERS)
    return code


def run(unit):
    """where the two tables of the walker's own routines lie as one, and its routines"""
    return next((start, held) for start, held in objects.members(unit).items() if len(held) == 7)


def ticking(unit):
    """where the routine that sounds the hint fly begins"""
    return unit.entry(unit.address(unit.words.index(lh(A2, 0x2C, S0))))


def rewritten(code, name, at, *words):
    """an overlay of a game with words written over, from an address of it on"""
    unit = code.units[name]
    data = bytearray(unit.img.data)
    data[at - unit.img.load:] = data[at - unit.img.load:].ljust(4 * len(words), b"\0")
    struct.pack_into(f"<{len(words)}I", data, at - unit.img.load, *words)
    code.units[name] = Unit(name, Image(bytes(data), unit.img.load), code.exe)
    return code.units[name]


def hangs(unit):
    """where the Bat's table of virtual functions lies"""
    return next(at for at in unit.built if len(objects.slots(unit, at)) == 3)


class Factories(unittest.TestCase):
    def made(self, code, *asked):
        unit, factory, makers = code.factory(*asked)
        return unit, factory, objectcode.made(code, makers)

    def test_a_types_factory_is_the_one_its_paths_table_names_with_what_makes_its_object(self):
        code, found = game()
        unit, factory, said = self.made(code, "R1", 2, "UXB")
        self.assertIs(unit, code.units["R1.OVL"])
        self.assertIn("the factory of", listing.reaches(code, unit, factory)[0])
        exe, held = code.exe, found["uxb"]
        self.assertEqual(said, [
            f"made by EXE {found['built']:#x}, {exe.shape(found['built'])}, of the type uxb, its table at {held:#x}",
            f"   +12  destructor     {found['undone']:#x}  {exe.shape(found['undone'])}",
            f"   +20  update         {found['update']:#x}  {exe.shape(found['update'])}",
            *(f"   +{at}  {name:<13}  {found['leaf']:#x}  a bare return"
              for at, name in ((28, "render"), (36, "screen change"), (44, "stop audio"))),
            f"   +52  slot 6         {found['slapped']:#x}  {exe.shape(found['slapped'])}"])

    def test_a_type_is_asked_for_by_its_number_too_and_only_so_where_its_name_is_anothers(self):
        code, _found = game()
        kind = next(kind for kind, name in code.kinds.items() if name == "UXB")
        for number in (kind, linked.UNNAMED):
            self.assertEqual(self.made(code, "R1", 1, str(number)), self.made(code, "R1", 1, "UXB"))
        executables, blobs, load, _small, found = linked.exoddus()
        code = listing.Code("AE", executables, blobs, load)
        numbers = [kind for kind, name in code.kinds.items() if name == "Unknown"]
        self.assertGreater(len(numbers), 1)
        with self.assertRaisesRegex(RuntimeError, "^Unknown is a name of the types "
                                                  f"{', '.join(map(str, numbers))}: ask by the number$"):
            code.factory("MI", 4, "Unknown")
        self.assertEqual(code.factory("MI", 4, str(numbers[1]))[1], found["mine"] - 8, "the bare one ahead of it")

    def test_the_table_a_maker_leaves_in_its_object_is_told_and_not_that_of_the_class_it_is_built_on(self):
        code, found = game()
        unit, table = code.factories["D1", 1]
        own, more = hangs(unit), Assembly(unit.img.end)
        base = more.emit(0, 0, 0, found["leaf"], 0, found["leaf"], JR_RA, NOP)
        built = more.emit(*named(V0, base), sw(V0, 12, A0), *named(V0, own), sw(V0, 12, A0), *named(V0, base),
                          sw(V0, 16, A0), sw(V0, 12, A1), JR_RA, NOP)
        table[0] = more.emit(*routine(jal(found["leaf"]), NOP, jal(built), move(A0, V0)))
        unit = rewritten(code, "D1.OVL", unit.img.end, *struct.unpack(f"<{len(more.data) // 4}I", more.data))
        code.factories["D1", 1] = unit, table
        self.assertEqual([line for line in self.made(code, "D1", 1, "0")[2] if line.startswith("made")], [
            f"made by D1.OVL {built:#x}, {unit.shape(built)}, storing no type itself, its table at {own:#x}"])

    def test_a_maker_that_stores_no_type_and_one_of_a_type_the_decomp_has_no_word_for_say_so(self):
        code, _found = game(kind=4321)
        self.assertIn(", storing no type itself, its table at ", self.made(code, "D1", 1, "HintFly")[2][0])
        self.assertIn(", of the type 4321, its table at ", self.made(code, "D1", 1, "UXB")[2][0])
        self.assertIn(", of the type bat, its table at ", self.made(code, "F1", 3, "Bat")[2][0])
        code, _found = game(kind=0)
        self.assertIn(", of the type none, its table at ", self.made(code, "D1", 1, "UXB")[2][0])

    def test_a_factory_makes_what_each_constructor_and_factory_it_calls_does_or_nothing(self):
        code, found = game(overlays={"R1.OVL": {"abe": True, "orbs": True}, "D1.OVL": {}, "F1.OVL": {}}, paused=True)
        self.assertEqual({line.split()[3].rstrip(",") for line in self.made(code, "R1", 1, "AbeStart")[2]
                          if line.startswith("made")}, {f"{found['pauser']:#x}", f"{found['built']:#x}"})
        self.assertEqual(self.made(code, "R1", 1, "SecurityClaw")[2], self.made(code, "R1", 1, "SecurityOrb")[2])
        for short, kind in (("R1", "Slig"), ("D1", "AbeStart")):
            self.assertEqual(self.made(code, short, 1, kind)[2], ["it makes no object itself and calls no constructor"])

    def test_exodduss_factories_lie_in_a_small_overlay_and_their_makers_in_what_it_is_loaded_over(self):
        executables, blobs, load, _small, found = linked.exoddus()
        code = listing.Code("AE", executables, blobs, load)
        unit, factory, said = self.made(code, "MI", 4, "UXB")
        self.assertEqual((unit.name, factory), ("L1.OVL", found["mine"]))
        self.assertTrue(said[0].startswith(f"made by MI.OVL {found['built']:#x}, "), said[0])

    def test_a_path_or_a_type_the_game_has_none_of_is_refused(self):
        code, _found = game()
        for asked, reason in ((("R1", 7, "UXB"), "there is no path R1 7 that loads an overlay"),
                              (("R1", 1, "Uxb"), "there is no type of record Uxb, only .*UXB"),
                              (("R1", 1, str(linked.KINDS)), f"there is no type of record {linked.KINDS}, only ")):
            with self.assertRaisesRegex(RuntimeError, reason):
                code.factory(*asked)


class Tables(unittest.TestCase):
    def test_a_table_of_virtual_functions_is_found_by_its_address_or_by_a_routine_it_names(self):
        code, found = game()
        unit = code.units["D1.OVL"]
        at = hangs(unit)
        leaf, flap, peck = objects.slots(unit, at)
        said = objectcode.virtual(unit, at)
        self.assertEqual(said, [
            f"D1.OVL {at:#x}, stored in D1.OVL by {next(iter(unit.builders(at))):#x}",
            f"   +12  destructor     EXE {leaf:#x}  a bare return",
            f"   +20  update         {flap:#x}  {unit.shape(flap)}",
            f"   +28  render         {peck:#x}  {unit.shape(peck)}"])
        for addr in (flap, peck + 8):
            self.assertEqual(objectcode.virtual(unit, addr), said)
        self.assertEqual(objectcode.virtual(code.exe, found["uxb"])[0], f"EXE {found['uxb']:#x}, stored in EXE by "
                         + ", ".join(f"{at:#x}" for at in sorted((found["undo"], found["undone"], found["built"]))))
        with self.assertRaisesRegex(RuntimeError, f"no table of virtual functions of D1.OVL lies at {at + 4:#x} or "
                                                  "names it"):
            objectcode.virtual(unit, at + 4)
        with self.assertRaisesRegex(RuntimeError, "no table of virtual functions of EXE"):
            objectcode.virtual(code.exe, found["sequences"])

    def test_the_functions_go_by_name_only_in_a_table_an_object_keeps_as_its_own(self):
        code = Assembly(LOAD, bytes(120))
        leaf = code.emit(JR_RA, NOP)
        trap = code.emit(0x0000000D)
        does = code.emit(*routine(jal(leaf), NOP))
        for k, routines in enumerate(([leaf, does], [leaf, does], [does], [leaf, trap])):
            linked.table(code, LOAD + 24 * k, routines)
        code.emit(*named(V0, LOAD), JR_RA, NOP)
        for at in (LOAD, LOAD + 24):
            linked.maker(code, at)
        drawn = code.emit(*named(V0, LOAD + 48), sw(V0, 16, A0), sw(ZERO, 12, A0), JR_RA, NOP)
        unit = Unit("EXE", Image(bytes(code.data), LOAD))
        shape = unit.shape(does)
        self.assertEqual(objectcode.virtual(unit, LOAD)[1:], [
            f"   +12  destructor     {leaf:#x}  a bare return", f"   +20  update         {does:#x}  {shape}"])
        self.assertEqual(objectcode.virtual(unit, LOAD + 48), [
            f"EXE {LOAD + 48:#x}, stored in EXE by {drawn:#x}", f"   +12  slot 1         {does:#x}  {shape}"])
        self.assertEqual(objectcode.virtual(unit, LOAD + 72), [
            f"EXE {LOAD + 72:#x}, stored in EXE by nothing", f"   +12  slot 1         {leaf:#x}  a bare return",
            f"   +20  slot 2         {trap:#x}  a trap"])
        code = Assembly(linked.OVERLAYS, bytes(24))
        linked.table(code, linked.OVERLAYS, [leaf, does])
        code.emit(*named(V0, linked.OVERLAYS), sw(V0, 16, A0), JR_RA, NOP)
        over = Unit("R1.OVL", Image(bytes(code.data), linked.OVERLAYS), unit)
        self.assertEqual(objectcode.virtual(over, linked.OVERLAYS)[2], f"   +20  slot 2         EXE {does:#x}  {shape}",
                         "the place is what most tables in reach are kept at")

    def test_every_table_that_names_the_routine_is_told_in_the_order_they_lie(self):
        code = Assembly(LOAD, bytes(120))
        leaf = code.emit(JR_RA, NOP)
        for k in (3, 1, 4, 0, 2):
            linked.table(code, LOAD + 24 * k, [leaf, leaf])
            linked.maker(code, LOAD + 24 * k)
        said = objectcode.virtual(Unit("EXE", Image(bytes(code.data), LOAD)), leaf)
        self.assertEqual([line.split(",")[0] for line in said if "stored in" in line],
                         [f"EXE {LOAD + 24 * k:#x}" for k in range(5)])

    def test_a_routine_no_overlay_in_reach_holds_lies_in_one_loaded_beside_the_tables(self):
        executables, blobs, load, small, found = linked.exoddus()
        data = bytearray(blobs["MI.OVL"])
        struct.pack_into("<I", data, found["table"] - load + 20, small + 16)
        code = listing.Code("AE", executables, {**blobs, "MI.OVL": bytes(data)}, load)
        self.assertEqual(objectcode.virtual(code.units["MI.OVL"], found["table"])[2],
                         f"   +20  update         {small + 16:#x}  {BESIDE}")

    def test_a_routine_of_the_executable_is_known_from_an_overlay_loaded_over_another(self):
        unit = None
        for name, at in (("EXE", LOAD), ("MI.OVL", linked.OVERLAYS), ("L1.OVL", linked.OVERLAYS + 0x1000)):
            code = Assembly(at)
            code.emit(ori(V0, ZERO, 5), JR_RA, NOP)
            unit = Unit(name, Image(bytes(code.data), at), unit)
        self.assertEqual(objectcode.entered(unit, LOAD), f"EXE {LOAD:#x}  {unit.under.under.shape(LOAD)}")


class Motions(unittest.TestCase):
    def test_tables_that_stand_end_to_end_are_parted_where_the_code_picks_from_each(self):
        code = walkers()
        for name in ("R1.OVL", "D1.OVL", "E1.OVL"):
            unit = code.units[name]
            start, held = run(unit)
            think, step = (unit.address(min(unit.named[start + k])) for k in (4, 20))
            brains = [(start, held[:2], ("hu[arg0+0x1b0]", think))]
            steps = [(start + 16, held[2:], ("h[arg0+0xf4]", step))]
            for stop in (start + 24, start + 56):
                self.assertEqual(objectcode.picked(unit, start, stop), {at: pick for at, _own, pick in brains + steps})
            for addr, told in ((start, brains), (start + 12, brains), (start + 16, steps), (start + 52, steps),
                               (held[1], brains), (held[0] + 8, brains), (held[3], steps), (think, brains),
                               (unit.entry(step), steps)):
                self.assertEqual(objectcode.own(unit, addr), told, (name, hex(addr)))
        with self.assertRaisesRegex(RuntimeError, "no table of an object's own routines of E1.OVL holds "
                                                  f"{start + 56:#x}, names it or is picked from there"):
            objectcode.own(unit, start + 56)

    def test_a_table_picked_from_by_no_number_is_whole_and_a_routine_two_tables_name_is_told_in_both(self):
        code = walkers()
        unit = code.units["D1.OVL"]
        start, held = run(unit)
        bats = next((at, own) for at, own in objects.members(unit).items() if len(own) == 3)
        self.assertEqual(objectcode.own(unit, bats[0]), [(*bats, None)])
        self.assertEqual([at for at, _own, _pick in objectcode.own(unit, held[4])], sorted([bats[0], start + 16]))
        self.assertEqual(objectcode.motions(code, unit, bats[0])[0],
                         f"D1.OVL {bats[0]:#x}, 3 routines, no pick from it found in D1.OVL")

    def test_a_motion_an_overlay_holds_as_a_bare_return_is_told_with_the_overlays_that_have_a_routine_there(self):
        code = walkers()
        unit = code.units["R1.OVL"]
        start, held = run(unit)
        (at, _own, pick), = objectcode.own(unit, start + 16)
        self.assertEqual(objectcode.motions(code, unit, start + 16), [
            f"R1.OVL {at:#x}, 5 routines, picked by h[arg0+0xf4] at {listing.place(unit, pick[1])}",
            f"     0  {held[2]:#x}  {unit.shape(held[2])}",
            f"     1  {held[3]:#x}  a bare return, a routine in D1.OVL and 1 more",
            f"     2  {held[4]:#x}  {unit.shape(held[4])}",
            f"     3  {held[5]:#x}  a bare return, a routine in D1.OVL and 1 more",
            f"     4  {held[6]:#x}  a bare return"])
        other = code.units["D1.OVL"]
        start, held = run(other)
        self.assertEqual([line for line in objectcode.motions(code, other, start + 16) if "bare" in line],
                         [f"     4  {held[6]:#x}  a bare return"], "nothing is told of the others'")
        self.assertEqual(objectcode.motions(code, other, held[3]), objectcode.motions(code, other, start + 16),
                         "the table goes by where it lies, whatever is asked")
        code, _found = game(paths=(*PATHS, ("S1", 1, "S1.OVL")),
                            overlays={**WALKERS, "S1.OVL": {"walker": True, "pad": 7}})
        unit = code.units["R1.OVL"]
        self.assertTrue(objectcode.motions(code, unit, run(unit)[0] + 16)[2].endswith("a routine in D1.OVL and 2 more"))

    def test_the_table_the_same_routine_picks_from_is_the_same_objects_however_few_of_its_motions_are(self):
        code = walkers()
        unit, other = code.units["R1.OVL"], code.units["D1.OVL"]
        start, held = run(other)
        rewritten(code, "D1.OVL", start + 16, *(w for k in (0, 3, 0, 5, 6) for w in (objects.MEMBER, held[k])))
        said = objectcode.motions(code, unit, run(unit)[0] + 16)
        self.assertEqual([line.partition(", ")[2] for line in said[1:]],
                         ["", "a routine in D1.OVL and 1 more", "", "a routine in D1.OVL and 1 more", ""])

    def answering(self, **runs):
        """a game of overlays of nothing but tables, each a run of routines
        that return a number each or, for a 0, do nothing"""
        units = {}
        for name, held in runs.items():
            code, places = Assembly(LOAD, bytes(sum(8 * len(run) + 4 for run in held))), 0
            for run in held:
                at = [code.emit(*(routine(ori(V0, ZERO, k)) if k else (JR_RA, NOP))) for k in run]
                entries = [w for one in at for w in (objects.MEMBER, one)]
                struct.pack_into(f"<{len(entries)}I", code.data, places, *entries)
                places += 8 * len(run) + 4
            units[name] = Unit(name, Image(bytes(code.data), LOAD))
        return types.SimpleNamespace(units=units), units["R1"], objects.members(units["R1"])[LOAD]

    def test_a_table_no_number_picks_from_is_the_same_objects_where_most_of_its_motions_are(self):
        code, unit, mine = self.answering(R1=[(1, 2, 3, 1, 0)], D1=[(1, 2, 4, 1, 5)], F1=[(1, 4, 5, 6, 7)],
                                          S1=[(1, 2, 5, 6, 7)], E1=[(9, 1, 2, 3, 1, 4)])
        self.assertEqual(dict(objectcode.elsewhere(code, unit, mine, None)), {4: ["D1", "E1"]})

    def test_the_table_picked_from_ends_where_its_run_of_entries_does(self):
        code, unit, mine = self.answering(R1=[(1, 0, 0, 0)], D1=[(2, 3, 4, 5), (6, 7, 8)])
        with mock.patch.object(objectcode, "alike", lambda *given: {"D1": LOAD + 16}):
            self.assertEqual(dict(objectcode.elsewhere(code, unit, mine, ("arg0", LOAD))), {1: ["D1"]})

    def test_a_routine_that_returns_a_number_and_does_no_more_is_a_routine(self):
        code = walkers()
        unit = code.units["R1.OVL"]
        start, held = run(unit)
        self.assertEqual(objectcode.motions(code, unit, start)[1:],
                         [f"     {k}  {routine:#x}  {unit.shape(routine)}" for k, routine in enumerate(held[:2])])

    def test_one_overlay_alone_that_has_the_routine_is_named_alone(self):
        code, _found = game(paths=PATHS[:3], overlays={name: WALKERS[name] for name in ("R1.OVL", "D1.OVL", "F1.OVL")})
        unit = code.units["R1.OVL"]
        self.assertTrue(objectcode.motions(code, unit, run(unit)[0] + 16)[2].endswith(
            "  a bare return, a routine in D1.OVL"))


class Copies(unittest.TestCase):
    def test_a_routine_is_told_where_it_stands_and_the_overlays_that_have_none(self):
        code, found = game()
        first, unit = code.units["R1.OVL"], code.units["D1.OVL"]
        at, there = ticking(unit), ticking(first)
        self.assertEqual(objectcode.copies(code, unit, at + 8), f"{unit.shape(at)} stands at R1.OVL {there:#x}, "
                         f"D1.OVL {at:#x}, and in none of F1.OVL")
        plain = found["plain"]
        self.assertEqual(objectcode.copies(code, code.exe, plain),
                         f"{code.exe.shape(plain)} stands at EXE {plain:#x}", "no other unit lies there")

    def test_a_units_first_routine_is_taken_to_begin_at_the_address_asked_for(self):
        def unit(name, data, *words):
            code = Assembly(linked.OVERLAYS, data)
            code.emit(*words)
            return Unit(name, Image(bytes(code.data), linked.OVERLAYS), None)
        sung = [ori(V0, ZERO, 5), sw(V0, 0, A0), JR_RA, NOP]
        units = [unit("R1.OVL", b"SLIG.BAN", *sung), unit("D1.OVL", b"", JR_RA, NOP, *sung),
                 unit("F1.OVL", b"", JR_RA, NOP)]
        code = types.SimpleNamespace(units={unit.name: unit for unit in units})
        at = linked.OVERLAYS + 8
        self.assertEqual(objectcode.copies(code, units[0], at), f"{units[1].shape(at)} stands at R1.OVL {at:#x}, "
                         f"D1.OVL {at:#x}, and in none of F1.OVL")
        with self.assertRaisesRegex(RuntimeError, "no unit links a routine of the shape"):
            objectcode.copies(code, units[0], at + 4)
        code.units["R1.OVL"] = first = unit("R1.OVL", b"SLIG.BAN", JR_RA, NOP, JR_RA, NOP)
        self.assertEqual(objectcode.copies(code, first, at), f"{first.shape(at)} stands at R1.OVL {at:#x}, "
                         f"R1.OVL {at + 8:#x}, D1.OVL {at - 8:#x}, F1.OVL {at - 8:#x}",
                         "one of two words, which no last words tell, by that alone")


class CommandLine(unittest.TestCase):
    def setUp(self):
        self.code, self.found = game(paths=PATHS, overlays=WALKERS)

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

    def test_a_factory_is_listed_between_what_its_path_loads_and_what_it_makes(self):
        unit, factory, makers = self.code.factory("E1", 2, "Bat")
        ends = ["E1 path 2 loads E1.OVL", listing.head(unit, *listing.routine(unit, factory))], \
            objectcode.made(self.code, makers)
        self.assertEqual(self.asked("--factory", "E1", "2", "Bat"),
                         [*ends[0], *listing.lines(unit, *listing.routine(unit, factory)), *ends[1]])
        self.assertEqual(self.asked("--factory", "E1", "2", "Bat", "--calls"),
                         [*ends[0], *listing.calls(unit, factory), *ends[1]])

    def test_a_factorys_path_is_told_with_every_overlay_it_loads(self):
        executables, blobs, load, _small, _found = linked.exoddus()
        self.code = listing.Code("AE", executables, blobs, load)
        self.assertEqual(self.asked("--factory", "MI", "4", "Door")[0],
                         "MI path 4 loads MI.OVL, L1.OVL, L2.OVL, L3.OVL")

    def test_each_other_mode_prints_what_the_reading_says(self):
        unit = self.code.units["R1.OVL"]
        at, (start, held) = hangs(unit), run(unit)
        self.assertEqual(self.asked("--table", "R1.OVL", hex(at)), objectcode.virtual(unit, at))
        self.assertEqual(self.asked("--motions", "R1.OVL", hex(start)), objectcode.motions(self.code, unit, start))
        self.assertEqual(self.asked("--copies", "R1.OVL", hex(held[0]), hex(held[2]), hex(held[0] + 4)),
                         [objectcode.copies(self.code, unit, entry) for entry in (held[0], held[2])], "each once")

    def test_what_cannot_be_answered_is_refused_with_its_reason(self):
        self.assertEqual(self.refused("--factory", "R1", "one", "Bat"), "AO: one is no address or number")
        self.assertEqual(self.refused("--factory", "R2", "1", "Bat"), "AO: there is no path R2 1 that loads an overlay")
        for mode in ("--table", "--motions", "--copies"):
            self.assertRegex(self.refused(mode, "R1.OVL", "0x80010000"),
                             "AO: R1.OVL lies from .* leaves 0x80010000 out")
        self.assertRegex(self.refused("--copies", "R1.OVL", hex(linked.OVERLAYS), "0x80010000"),
                         "AO: R1.OVL lies from .* leaves 0x80010000 out")
        self.assertTrue(self.refused("--copies", "EXE").endswith("error: --copies takes a unit and an address in it"))
        self.assertTrue(self.refused("--table", "EXE", "0x80010000", "--calls").endswith(
            "error: --calls is of --routine, --shape or --factory"))


if __name__ == "__main__":
    unittest.main()
