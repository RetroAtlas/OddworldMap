"""The readers of the objects a game's code links, over code assembled by
hand and a game made up: stdlib only, no disc."""

import struct
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import linked  # noqa: E402
from oddmap import objects  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from oddmap.objects import Linked, Maker, Unit  # noqa: E402
from linked import A0, A1, A2, A3, AT, LOAD, OVERLAYS, S0, SP, V0, ZERO, move, routine, sll  # noqa: E402
from synthetic import JR_RA, NOP, Assembly, addiu, addu, jal, j, lbu, lh, lui, lw, named, ori, sh, sw  # noqa: E402


def unit(code, name="EXE", under=None, begun=()):
    return Unit(name, Image(bytes(code.data), code.at), under, begun)


class Linking(unittest.TestCase):
    def linked(self, *words):
        return objects.linking(words)

    def test_an_address_is_named_by_the_instruction_that_completes_it(self):
        got = self.linked(lui(V0, 0x8009), addiu(V0, V0, -0x3CC0), lui(A1, 0x8001), ori(A1, A1, 0x5DF8),
                          lui(AT, 0x8009), lh(V0, -0x3CB4, AT), lui(AT, 0x8009), sh(ZERO, -0x252A, AT),
                          lui(AT, 0x8001), addu(AT, AT, V0), lbu(V0, 0x5DF8, AT))
        self.assertEqual([(addr, whole) for addr, whole, _word in got if addr],
                         [(0x8008C340, True), (0x80015DF8, True), (0x8008C34C, False), (0x8008DAD6, False),
                          (0x80015DF8, False)])
        self.assertEqual([word for _addr, _whole, word in got],
                         [lui(V0, 0), addiu(V0, V0, 0), lui(A1, 0), ori(A1, A1, 0), lui(AT, 0), lh(V0, 0, AT),
                          lui(AT, 0), sh(ZERO, 0, AT), lui(AT, 0), addu(AT, AT, V0), lbu(V0, 0, AT)])

    def test_a_half_serves_every_instruction_through_its_register_until_the_register_is_set_again(self):
        got = self.linked(lui(V0, 0x8009), lw(A0, 8, V0), addiu(A1, V0, 16), lh(V0, 4, V0), lw(A0, 8, V0),
                          lui(S0, 0x8009), addiu(S0, S0, 4), lw(A0, 8, S0), lui(A1, 0x8009), move(A1, A0),
                          lw(A0, 8, A1))
        self.assertEqual([addr for addr, _whole, _word in got],
                         [None, 0x80090008, 0x80090010, 0x80090004, None, None, 0x80090004, None, None, None, None])
        self.assertEqual(got[4][2], lw(A0, 8, V0), "an offset from a whole address is the code's own")
        self.assertEqual(got[7][2], lw(A0, 8, S0))

    def test_a_call_leaves_a_half_in_a_saved_register_alone(self):
        for call in (jal(0x80020000), V0 << 21 | 31 << 11 | 9):
            got = self.linked(lui(V0, 0x8009), lui(S0, 0x8009), call, lw(A0, 4, V0), lw(A0, 8, V0), lw(A0, 12, S0))
            self.assertEqual([addr for addr, _whole, _word in got], [None, None, None, 0x80090004, None, 0x8009000C])
        self.assertEqual(self.linked(lui(V0, 0x8009), V0 << 21 | 8, NOP, lw(A0, 8, V0))[3][0], 0x80090008,
                         "and a jump leaves every one")

    def test_an_address_lies_in_the_consoles_memory_past_its_first_64k(self):
        for high, low, addr in ((0x8001, 4, 0x80010004), (0x8020, -4, 0x801FFFFC), (0x8000, 4, None),
                                (0x8021, -4, None), (0x1F80, 4, None)):
            self.assertEqual(self.linked(lui(V0, high), addiu(V0, V0, low))[1][0], addr, hex(high))

    def test_each_instruction_through_a_half_names_an_address_and_is_masked(self):
        for code in (9, 13, 32, 33, 34, 35, 36, 37, 38, 40, 41, 42, 43, 46):
            got = self.linked(lui(V0, 0x8009), code << 26 | V0 << 21 | A0 << 16 | 0x1235)
            self.assertEqual(got[1], (0x80091235, code in (9, 13), code << 26 | V0 << 21 | A0 << 16), code)
        self.assertEqual(self.linked(lui(V0, 0x8009), ori(A0, V0, 0x8DF9))[1][0], 0x80098DF9,
                         "an ori's half is no sign")
        self.assertEqual(self.linked(lui(V0, 0x8009), addiu(A0, V0, -0x7207))[1][0], 0x80088DF9)
        for code in (8, 10, 11, 12, 14, 15, 31, 47):
            got = self.linked(lui(V0, 0x8009), code << 26 | V0 << 21 | A0 << 16 | 0x1235)
            self.assertEqual(got[1][0], None, code)

    def test_a_register_set_otherwise_holds_no_half(self):
        for word in (lui(V0, 0x5555), 8 << 26 | A1 << 21 | V0 << 16 | 4, 10 << 26 | A1 << 21 | V0 << 16 | 4,
                     14 << 26 | A1 << 21 | V0 << 16 | 4, addu(V0, A1, A1), lw(V0, 4, A1), lbu(V0, 4, A1)):
            got = self.linked(lui(V0, 0x8009), word, lw(A0, 8, V0))
            self.assertEqual(got[2], (None, False, lw(A0, 8, V0)), hex(word))
        for word in (addu(V0, V0, A1), addu(V0, A1, V0), sw(V0, 4, A1), sh(V0, 4, A1),
                     40 << 26 | A1 << 21 | V0 << 16 | 4, addiu(A1, A1, 4), lw(A1, 4, A0)):
            got = self.linked(lui(V0, 0x8009), word, lw(A0, 8, V0))
            self.assertEqual(got[2][0], 0x80090008, hex(word))

    def test_a_return_ends_what_the_registers_hold(self):
        got = self.linked(lui(S0, 0x8009), JR_RA, lw(A0, 4, S0), lw(A0, 8, S0))
        self.assertEqual([addr for addr, _whole, _word in got], [None, None, 0x80090004, None])

    def test_a_jump_and_a_call_are_masked_and_a_number_that_is_no_address_is_not(self):
        got = self.linked(jal(0x80020000), j(0x80020000), lui(V0, 0x5555), ori(V0, V0, 0x5556), lui(V0, 0x8021),
                          addiu(V0, V0, 4), ori(A0, ZERO, 35), lw(A0, 0x1A4, S0))
        self.assertEqual([word for _addr, _whole, word in got],
                         [jal(0), j(0), lui(V0, 0x5555), ori(V0, V0, 0x5556), lui(V0, 0x8021), addiu(V0, V0, 4),
                          ori(A0, ZERO, 35), lw(A0, 0x1A4, S0)])
        self.assertEqual({addr for addr, _whole, _word in got}, {None})


class Units(unittest.TestCase):
    def made(self):
        """data that holds a word a call would be, a routine after it, one
        past that one's return, one past two words of nothing that opens its
        frame late, more data, a routine that opens a frame, and its caller"""
        code = Assembly(LOAD, bytes(8) + struct.pack("<2I", LOAD + 0x40, jal(LOAD + 0x1C)))
        first = code.emit(ori(V0, ZERO, 1), JR_RA, NOP)
        second = code.emit(*routine(jal(first), NOP))
        code.emit(NOP, NOP)
        third = code.emit(lui(V0, 0x8009), *routine(jal(second), NOP, jal(first), NOP))
        code.data += bytes(12) + struct.pack("<I", LOAD + 0x80)
        fourth = code.emit(*routine(*named(A0, second), jal(0x80030000), lw(A1, 8, V0)))
        fifth = code.emit(*routine(jal(fourth), NOP))
        return code, (first, second, third, fourth, fifth)

    def test_a_routine_begins_past_a_return_and_the_nothing_after_it_or_where_a_call_that_opens_a_frame_lands(self):
        code, (first, second, third, fourth, fifth) = self.made()
        made = unit(code)
        self.assertEqual([made.address(i) for i in made.starts], [LOAD, second, third, fourth - 4, fourth, fifth])
        self.assertEqual(made.entry(second + 8), second)
        self.assertEqual(made.entry(third - 4), second, "the nothing between two routines is the first one's")
        self.assertEqual(made.entry(third + 4), third, "a frame opened late is its routine's all the same")
        self.assertEqual(made.entry(first), LOAD, "a routine that follows data begins nowhere known")
        self.assertEqual(made.entry(fourth + 8), fourth, "unless it opens a frame and is called")
        self.assertEqual(made.entry(LOAD + 0x20), second, "a word of data that would call into a routine begins none")
        self.assertEqual([made.end(entry) for entry in (LOAD, second, third, fourth, fifth)],
                         [first + 4, second + 20, third + 32, fourth + 28, fifth + 20])
        told = unit(code, begun=[first, 0x80200000])
        self.assertEqual(told.entry(first + 4), first, "or where it is told one begins")

    def test_a_routine_that_never_returns_is_refused(self):
        code = Assembly(LOAD)
        code.emit(JR_RA, NOP, NOP, addiu(SP, SP, -8))
        with self.assertRaisesRegex(RuntimeError, "EXE: the routine at 0x8001000c does not return"):
            unit(code).end(LOAD + 12)

    def test_the_calls_a_routine_makes_and_who_calls_what(self):
        code, (first, second, third, fourth, fifth) = self.made()
        made = unit(code)
        self.assertEqual(dict(made.calls), {LOAD: [(LOAD + 12, LOAD + 0x1C)], second: [(second + 8, first)],
                                            third: [(third + 12, second), (third + 20, first)],
                                            fourth: [(fourth + 16, 0x80030000)], fifth: [(fifth + 8, fourth)]})
        self.assertEqual(sorted(made.callers[first]), [(second, second + 8), (third, third + 20)])
        self.assertEqual(made.callers[0x80030000], [(fourth, fourth + 16)])

    def test_the_routines_that_name_an_address(self):
        code, (first, second, _third, fourth, _fifth) = self.made()
        made = unit(code)
        self.assertEqual(made.builders(second), {fourth})
        self.assertEqual(made.namers(second), {fourth})
        self.assertEqual((made.builders(first), made.namers(first)), (set(), set()))
        loaded = Assembly(LOAD)
        at = loaded.emit(lui(V0, 0x8009), lw(A0, 4, V0), JR_RA, NOP)
        self.assertEqual((unit(loaded).builders(0x80090004), unit(loaded).namers(0x80090004)), (set(), {at}))

    def test_an_overlay_reads_as_one_address_space_with_what_it_is_loaded_beside(self):
        under = unit(Assembly(LOAD, struct.pack("<2I", 7, 9)))
        over = unit(Assembly(OVERLAYS, struct.pack("<I", 5)), "R1.OVL", under)
        far = unit(Assembly(OVERLAYS + 0x100, struct.pack("<I", 3)), "L1.OVL", over)
        self.assertEqual([far.word(at) for at in (OVERLAYS + 0x100, OVERLAYS, LOAD + 4)], [3, 5, 9])
        self.assertEqual([far.holds(at) for at in (OVERLAYS + 0x100, OVERLAYS, LOAD + 4, LOAD + 8)],
                         [True, True, True, False])
        self.assertFalse(under.holds(OVERLAYS))

    def test_a_routine_goes_by_its_words_wherever_it_is_linked(self):
        def lain(at, pad, volume=35, field=0x1A4):
            code = Assembly(at, bytes(4 * pad))
            leaf = code.emit(JR_RA, NOP)
            entry = code.emit(*routine(
                lui(V0, (at + 0x8000) >> 16), lh(A0, at + 4 * pad, V0), ori(A1, ZERO, volume), lw(A2, field, S0),
                jal(leaf), NOP, (A0, "out"), NOP, jal(0x80020000 + 4 * pad), NOP))
            code.emit(pad, pad)
            made = unit(code, "R1.OVL", begun=[leaf])
            return made.shape(entry), made.shape(leaf)
        here, there = lain(OVERLAYS, 0), lain(OVERLAYS + 0x10000, 9)
        self.assertEqual(here, there)
        self.assertRegex(here[0], "^[0-9a-f]{12}$")
        self.assertNotEqual(here[0], here[1])
        for other in (lain(OVERLAYS, 0, volume=36), lain(OVERLAYS, 0, field=0x1A8)):
            self.assertEqual((other[0] == here[0], other[1]), (False, here[1]))

    def test_what_a_routine_stores_through_the_address_it_is_handed_first_is_kept_where_it_takes_one_path(self):
        mult, mfhi, mflo = A1 << 21 | A2 << 16 | 24, V0 << 11 | 16, A3 << 11 | 18
        srl = A3 << 16 | A3 << 11 | 16 << 6 | 2
        code = Assembly(LOAD, bytes(8))
        product = code.emit(mult, mfhi, mflo, sll(V0, V0, 16), srl, addu(V0, V0, A3), sw(V0, 0, A0), sw(A1, 4, A0),
                            JR_RA, NOP)
        calling = code.emit(*routine(jal(product), NOP, sw(A1, 0, A0)))
        branching = code.emit(*routine((A1, "out"), NOP, sw(A1, 0, A0)))
        elsewhere = code.emit(*routine(sw(A1, 0, A0), sw(A1, 8, A2)))
        storing = code.emit(*routine(ori(V0, ZERO, 7)))
        made = unit(code)
        self.assertEqual(made.kept(product), [(0, ("op", "*.", ("arg", 1), ("arg", 2))), (4, ("arg", 1))])
        for other in (calling, branching, elsewhere, storing, LOAD + 0x1000):
            self.assertIsNone(made.kept(other), hex(other))
        above = unit(Assembly(OVERLAYS, struct.pack("<2I", jal(product), NOP)), "R1.OVL", made)
        self.assertEqual(above.kept(product), made.kept(product), "a routine of the unit beneath is its own")
        code = Assembly(LOAD, bytes(8))
        first = code.at + len(code.data)
        second = first + 4 * len(routine(jal(0), NOP))
        code.emit(*routine(jal(second), NOP))
        code.emit(*routine(jal(first), NOP))
        made = unit(code)
        self.assertEqual(sorted(made.flow(first).calls), [first + 8], "two routines that call each other are read")
        self.assertNotIn(second, made.flows, "a routine that calls is not read for what it keeps")
        self.assertEqual((made.kept(first), made.kept(second)), (None, None))

    def test_what_a_routine_returns_is_read_where_it_makes_no_call_and_takes_one_path(self):
        code = Assembly(LOAD, bytes(8))
        indexing = code.emit(sll(V0, A0, 3), lui(A1, 0x8010), addu(V0, V0, A1), JR_RA, NOP)
        calling = code.emit(*routine(jal(indexing), NOP))
        branching = code.emit(*routine((A0, "out"), ori(V0, ZERO, 1), ori(V0, ZERO, 2)))
        made = unit(code)
        self.assertEqual(made.returned(indexing), ("op", "+", ("op", "<<", ("arg", 0), ("lit", 3)), ("lit", 0x80100000)))
        for other in (calling, branching, LOAD + 0x1000):
            self.assertIsNone(made.returned(other), hex(other))
        above = unit(Assembly(OVERLAYS, struct.pack("<2I", jal(indexing), NOP)), "R1.OVL", made)
        self.assertEqual(above.returned(indexing), made.returned(indexing), "a routine of the unit beneath is its own")

    def test_the_engines_quotient_is_kept_as_one_value_whatever_paths_it_takes(self):
        divu, bound = A1 << 21 | A2 << 16 | 27, (lui(V0, 0xFF), ori(V0, V0, 0xFFFF))
        code = Assembly(LOAD, bytes(8))
        quotient = code.emit(*routine(*bound, divu, (A1, "out"), NOP, sw(A1, 0, A0)))
        unbounded = code.emit(*routine(divu, (A1, "out"), NOP, sw(A1, 0, A0)))
        undivided = code.emit(*routine(*bound, (A1, "out"), NOP, sw(A1, 0, A0)))
        twice = code.emit(*routine(*bound, divu, (A1, "out"), sw(A1, 0, A0), sw(A2, 0, A0)))
        elsewhere = code.emit(*routine(*bound, divu, (A1, "out"), NOP, sw(A1, 0, A2)))
        signed = code.emit(*routine(*bound, divu - 1, (A1, "out"), NOP, sw(A1, 0, A0)))
        halved = code.emit(*routine(bound[0], ori(V0, V0, 0xFFFE), divu, (A1, "out"), NOP, sw(A1, 0, A0)))
        made = unit(code)
        self.assertEqual(made.kept(quotient), [(0, ("op", "/.", ("arg", 1), ("arg", 2)))])
        for other in (unbounded, undivided, twice, elsewhere, signed, halved):
            self.assertIsNone(made.kept(other), hex(other))

    def test_the_pass_over_a_routine_is_made_once(self):
        code, (_first, second, third, _fourth, _fifth) = self.made()
        made = unit(code)
        self.assertIs(made.flow(second), made.flow(second))
        self.assertEqual(sorted(made.flow(third).calls), [third + 12, third + 20])


class Tables(unittest.TestCase):
    def laid(self, *words):
        code = Assembly(LOAD, struct.pack(f"<{len(words)}I", *words))
        return unit(code)

    def test_a_table_of_virtual_functions_is_two_words_of_nothing_and_pairs(self):
        made = self.laid(0, 0, 0, LOAD + 0x100, 0xFFFF0004, 0x800DEE48, 0, LOAD + 0x200, 0, 0, 0, LOAD + 0x40)
        self.assertEqual(objects.slots(made, LOAD), [LOAD + 0x100, 0x800DEE48, LOAD + 0x200])
        self.assertEqual(objects.slots(made, LOAD + 32), [LOAD + 0x40])
        for at in (LOAD + 4, LOAD + 8, LOAD + 36, LOAD - 4, LOAD + 0x1000):
            self.assertEqual(objects.slots(made, at), [], hex(at))
        self.assertEqual(objects.slots(self.laid(0, 1, 0, LOAD + 0x100), LOAD), [])
        self.assertEqual(objects.slots(self.laid(1, 0, 0, LOAD + 0x100), LOAD), [])
        self.assertEqual(objects.slots(self.laid(0, 0, 0, 0x80010000, 0, 0x801FFFFC, 0, 0x80200000), LOAD),
                         [0x80010000, 0x801FFFFC])

    def test_a_table_ends_at_the_first_pair_that_is_none(self):
        for pair in ((0x10000, LOAD + 0x100), (0, LOAD + 0x102), (0, 0x80200000), (0, 0x8000FFFC), (0, 7)):
            made = self.laid(0, 0, 0, LOAD + 0x100, *pair, 0, LOAD + 0x200)
            self.assertEqual(objects.slots(made, LOAD), [LOAD + 0x100], pair)

    def test_a_table_of_an_objects_own_routines_is_a_run_of_marked_addresses(self):
        mark = 0xFFFF0000
        made = self.laid(7, mark, LOAD + 0x100, mark, LOAD + 0x200, 0, mark, 5, mark, LOAD + 0x300, mark)
        self.assertEqual(objects.members(made), {LOAD + 4: [LOAD + 0x100, LOAD + 0x200], LOAD + 32: [LOAD + 0x300]})
        whole = self.laid(mark, LOAD + 0x100, 0, mark, LOAD + 0x200, mark, LOAD + 0x300)
        self.assertEqual(objects.members(whole), {LOAD: [LOAD + 0x100], LOAD + 12: [LOAD + 0x200, LOAD + 0x300]})
        self.assertEqual(objects.members(self.laid(mark)), {})
        self.assertEqual(objects.members(self.laid(7, mark, LOAD + 0x100)), {LOAD + 4: [LOAD + 0x100]})

    def makers(self, *stores):
        """a unit of routines that each store a table as told: (the table's
        place, the register stored through, the offset, the type or None)"""
        code = Assembly(LOAD)
        tables = [linked.room(code, 6) for _ in range(4)]
        leaf = code.emit(JR_RA, NOP)
        for held in tables[:3]:
            linked.table(code, held, [leaf, leaf])
        linked.table(code, tables[3], [leaf])
        entries = []
        for place, through, offset, kind in stores:
            typed = (ori(V0, ZERO, kind), sh(V0, 0, through)) if kind is not None else ()
            entries.append(code.emit(*(() if through == A0 else (jal(leaf), NOP, move(through, V0))),
                                     sw(A1, 0x40, through), sw(A2, 0x40, through),
                                     *named(V0, tables[place]), sw(V0, offset, through), *typed, JR_RA, NOP))
        return unit(code), tables, entries

    def test_the_place_every_object_keeps_its_table_is_where_most_stores_of_one_are_made(self):
        made, _tables, _entries = self.makers((0, A0, 12, 99), (1, A0, 12, None), (2, A0, 0x120, None),
                                              (3, A0, 0x120, None), (3, A0, 0x120, None))
        self.assertEqual(objects.kept_at([made]), 12, "a table of one routine is none, and a word is no table")
        both = self.makers((0, A0, 12, 99), (1, A0, 28, None))[0]
        with self.assertRaisesRegex(RuntimeError, "0 candidates for the place an object keeps its table"):
            objects.kept_at([both])
        self.assertEqual(objects.kept_at([both, made]), 12)

    def test_a_maker_stores_a_table_into_an_object_and_the_objects_type_at_its_start(self):
        made, tables, entries = self.makers((0, A0, 12, 99), (1, A0, 12, None), (2, A0, 0x120, 7), (1, S0, 12, 6),
                                            (3, A0, 12, 5))
        self.assertEqual(objects.makers(made, 12), [Maker(entries[0], tables[0], 99, True),
                                                    Maker(entries[1], tables[1], None, True),
                                                    Maker(entries[3], tables[1], 6, False)])
        self.assertEqual(objects.makers(made, 0x120), [Maker(entries[2], tables[2], 7, True)])

    def test_a_type_is_the_last_number_stored_at_the_start_of_the_object_the_table_goes_into(self):
        code = Assembly(LOAD)
        held = linked.room(code, 6)
        leaf = code.emit(JR_RA, NOP)
        linked.table(code, held, [leaf, leaf])
        entry = code.emit(ori(V0, ZERO, 5), sh(V0, 0, A0), sh(V0, 0, A1), *named(V0, held), sw(V0, 12, A0),
                          ori(V0, ZERO, 99), sh(V0, 0, A0), ori(V0, ZERO, 3), sh(V0, 0, A1), sw(V0, 0, A0),
                          sh(A1, 0, A0), JR_RA, NOP)
        self.assertEqual(objects.makers(unit(code), 12), [Maker(entry, held, 99, True)])


class Games(unittest.TestCase):
    def test_the_overlays_of_factories_load_where_most_of_each_tables_factories_begin_a_routine(self):
        code = Assembly(0, b"ABEHOIST.BAN\0\0\0\0")
        starts = [code.emit(*[ori(V0, ZERO, 1)] * words, JR_RA, NOP) for words in (1, 2, 4, 1)]
        blob, at = bytes(code.data), 0x800DD9E8
        table = [at + start for start in starts]
        self.assertEqual(objects._beside(blob, table), at, "the first follows data and begins no routine known")
        self.assertEqual(objects._beside(blob, table[1:] * 3), at)
        self.assertEqual(objects._beside(blob, [start + 4 for start in table]), at + 4)
        self.assertIsNone(objects._beside(blob, table[:2]), "one of two is no more than half")
        self.assertIsNone(objects._beside(blob, table[1:3] + [table[1] + 2, table[2] + 6]), "nor are two of four")
        self.assertEqual(objects._beside(blob, table[1:] + [table[1] + 2, table[2] + 6]), at, "as three of five are")
        self.assertIsNone(objects._beside(blob, []))
        _first, second, third, fourth = starts
        self.assertIsNone(objects._beside(blob, [at + second, at + third, at + 2 * second - third]),
                          "nor are two addresses that fit as many")
        self.assertEqual(objects._beside(blob, [at + second, at + third, at + fourth, at + 2 * second - third]), at,
                         "but of two that fit more than half, the one that fits more")

    def linked(self, **shape):
        executables, blobs, load, found = linked.game(**shape)
        return Linked("AO", executables, blobs, load), found

    def test_a_game_is_its_executable_and_the_overlays_its_paths_name(self):
        made, found = self.linked()
        self.assertEqual(sorted(made.units), ["D1.OVL", "EXE", "F1.OVL", "R1.OVL"])
        self.assertEqual(made.paths, {("R1", 1): ("R1.OVL",), ("R1", 2): ("R1.OVL",), ("D1", 1): ("D1.OVL",),
                                      ("F1", 3): ("F1.OVL",)})
        self.assertEqual({name: (unit.img.load, unit.under and unit.under.name) for name, unit in made.units.items()},
                         {"EXE": (LOAD, None), "R1.OVL": (OVERLAYS, "EXE"), "D1.OVL": (OVERLAYS, "EXE"),
                          "F1.OVL": (OVERLAYS, "EXE")})
        self.assertEqual({key: unit.name for key, (unit, _table) in made.factories.items()},
                         {("R1", 1): "R1.OVL", ("R1", 2): "R1.OVL", ("D1", 1): "D1.OVL", ("F1", 3): "F1.OVL"})
        self.assertEqual({len(table) for _unit, table in made.factories.values()}, {linked.KINDS})

    def test_an_object_goes_by_the_records_its_factories_build_or_else_by_its_type(self):
        made, found = self.linked()
        self.assertEqual(made.kept, 12)
        self.assertEqual(made.names("EXE", found["uxb"]), ["UXB"])
        self.assertEqual(dict(made.builds), {"R1.OVL": {"UXB", "Bat", "HintFly"}, "D1.OVL": {"UXB", "Bat", "HintFly"},
                                             "F1.OVL": {"UXB", "Bat"}})
        by = {name: sorted(made.names(name, maker.table) for maker in made.makers[name]) for name in made.units}
        self.assertEqual(by, {"EXE": [["UXB"], ["UXB"], ["UXB"]], "R1.OVL": [["Bat"], ["HintFly"]],
                              "D1.OVL": [["Bat"], ["HintFly"]],
                              "F1.OVL": [["Bat"]]})
        for kind, words in ((linked.UXB, [["uxb"], ["bat"]]), (0, [[], ["bat"]]), (2, [[], ["bat"]])):
            unbuilt, _found = self.linked(paths=(("F1", 3, "F1.OVL"),), overlays={"F1.OVL": {"flies": False}},
                                          kind=kind)
            unbuilt.records.clear()
            self.assertEqual([unbuilt.names(name, table) for name, table in sorted(unbuilt.tables)], words,
                             "the decomp's word for the type where no factory builds it, bar a type of none")

    def test_a_factory_that_calls_another_factory_of_its_table_makes_what_that_one_makes(self):
        made, _found = self.linked(overlays={"R1.OVL": {"orbs": True}, "D1.OVL": {"pad": 5},
                                             "F1.OVL": {"flies": False}})
        self.assertEqual(made.builds["R1.OVL"], {"UXB", "Bat", "HintFly", "SecurityOrb", "SecurityClaw"})
        self.assertEqual({tuple(made.names("R1.OVL", maker.table)) for maker in made.makers["R1.OVL"]},
                         {("Bat",), ("HintFly",), ("SecurityClaw", "SecurityOrb")})

    def test_a_factory_making_objects_of_several_types_names_its_record_after_the_one_it_makes_last(self):
        for abe, last, first in ((True, "uxb", "pause"), ("late", "pause", "uxb")):
            made, found = self.linked(paused=True, overlays={"R1.OVL": {"abe": abe}, "D1.OVL": {"pad": 5},
                                                             "F1.OVL": {"flies": False}})
            self.assertEqual({word: made.names("EXE", found[word]) for word in (last, first)},
                             {last: ["AbeStart", "UXB"] if last == "uxb" else ["AbeStart"],
                              first: ["UXB"] if first == "uxb" else ["pause menu"]}, abe)
            self.assertIn("AbeStart", made.builds["R1.OVL"])

    def test_a_factory_makes_nothing_that_a_routine_it_calls_makes_of_an_object_the_routine_is_not_handed(self):
        made, _found = self.linked(overlays={"R1.OVL": {"orbs": True}, "D1.OVL": {"pad": 5},
                                             "F1.OVL": {"flies": False}})
        spawned = [maker for maker in made.makers["R1.OVL"] if not maker.own]
        self.assertEqual(len(spawned), 1)
        self.assertNotIn("BoomMachine", made.builds["R1.OVL"])
        self.assertNotIn("BoomMachine", made.names("R1.OVL", spawned[0].table))

    def test_a_table_is_the_same_objects_wherever_its_routines_are_the_same(self):
        made, found = self.linked(paths=(("R1", 1, "R1.OVL"), ("D1", 1, "D1.OVL"), ("F1", 3, "F1.OVL")),
                                  overlays={"R1.OVL": {}, "D1.OVL": {"pad": 5}, "F1.OVL": {"flies": False}})
        same = {name: sorted(str(made.same[name, maker.table]) for maker in made.makers[name]) for name in made.units}
        self.assertEqual(same["R1.OVL"], same["D1.OVL"])
        self.assertEqual(len(set(same["R1.OVL"]) & set(same["F1.OVL"])), 1, "the class both link")
        self.assertEqual(made.same["EXE", found["uxb"]], ("EXE", found["uxb"]))

    def test_a_path_that_names_an_overlay_no_disc_holds_is_refused(self):
        with self.assertRaisesRegex(RuntimeError, "no disc holds R9.OVL, which a path's record names"):
            self.linked(named={("R1", 2): "R9.OVL"})

    def test_a_path_record_named_twice_is_refused(self):
        executables, blobs, load, _found = linked.game()
        again = executables[0] + struct.pack("<I", Image(executables[0]).addr(executables[0].find(b"D1P1.BLY")))
        with self.assertRaisesRegex(RuntimeError, "2 candidates for the record of D1P1.BLY"):
            Linked("AO", [again], blobs, load)

    def test_exoddus_tables_its_factories_in_the_classes_overlay_and_keeps_them_in_one_loaded_beside_it(self):
        executables, blobs, load, small, found = linked.exoddus()
        made = Linked("AE", executables, blobs, load)
        self.assertEqual(made.paths, {("MI", 4): ("MI.OVL", "L1.OVL", "L2.OVL", "L3.OVL")})
        self.assertEqual({name: (unit.img.load, unit.under and unit.under.name) for name, unit in made.units.items()},
                         {"EXE": (LOAD, None), "MI.OVL": (OVERLAYS, "EXE"), "L1.OVL": (small, "MI.OVL"),
                          "L2.OVL": (small, "EXE"), "L3.OVL": (small, "EXE")})
        unit, table = made.factories["MI", 4]
        self.assertEqual((unit.name, len(table)), ("L1.OVL", max(made.kinds) + 1))
        self.assertEqual(unit.entry(found["lead"] + 8), found["lead"], "the routine that follows the data is told")
        self.assertEqual(dict(made.builds), {"L1.OVL": {"Door", "UXB"}})
        self.assertEqual(made.names("MI.OVL", found["table"]), ["UXB"])

    def test_the_classes_overlay_begins_a_routine_where_its_overlay_of_factories_calls_into_it(self):
        executables, blobs, load, _small, found = linked.exoddus()
        made = Linked("AE", executables, blobs, load)
        self.assertEqual(made.units["MI.OVL"].entry(found["opened"] + 4), found["opened"],
                         "a constructor that follows the data and only a factory calls")
        self.assertEqual(made.names("MI.OVL", found["door"]), ["Door"])

    def test_factories_that_begin_no_routines_at_any_one_address_are_refused(self):
        executables, blobs, load, _small, _found = linked.exoddus(apart=4)
        with self.assertRaisesRegex(RuntimeError, "a table's factories begin routines of their overlay at no one "
                                                  "address"):
            Linked("AE", executables, blobs, load)

    def test_a_game_is_read_off_its_discs_each_overlay_once(self):
        executables, blobs, load, _found = linked.game()
        one, two = SimpleNamespace(name="one"), SimpleNamespace(name="two")
        held = {"one": ({name: blobs[name] for name in ("R1.OVL", "D1.OVL")}, load),
                "two": ({name: blobs[name] for name in ("D1.OVL", "F1.OVL")}, load)}
        with mock.patch.object(objects, "executable", lambda disc: (disc.name, executables[0])), \
                mock.patch.object(objects.records, "overlays", lambda disc, key: held[disc.name]):
            made = Linked.read([one, two], "AO")
            self.assertEqual((sorted(made.units), len(made.executables)), (["D1.OVL", "EXE", "F1.OVL", "R1.OVL"], 2))
            held["two"] = ({"D1.OVL": blobs["D1.OVL"] + b"\0", "F1.OVL": blobs["F1.OVL"]}, load)
            with self.assertRaisesRegex(RuntimeError, "D1.OVL is not the same overlay on every disc"):
                Linked.read([one, two], "AO")
            held["two"] = ({"F1.OVL": blobs["F1.OVL"]}, load + 4)
            with self.assertRaisesRegex(RuntimeError, "2 candidates for the address the overlays load at"):
                Linked.read([one, two], "AO")


if __name__ == "__main__":
    unittest.main()
