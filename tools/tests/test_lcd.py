"""The LCD screens' model over a font and messages of its own, its routines
found in a synthetic overlay, what the two tools add to the model, and the
numbers the viewer's test holds its screens to: stdlib only, no disc."""

import contextlib
import io
import json
import re
import struct
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import lcd_trace  # noqa: E402
import lcd_verify  # noqa: E402
from synthetic import JR_RA, NOP, Assembly, addu, jal, lb, lbu, lui, lw, named, ori, sw, word_at  # noqa: E402
from oddmap import lcd, messages, records  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from oddmap.fixed import FP  # noqa: E402
from oddmap.games import game_setup  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402

# a font of a gap of 3 and a space of 10: letters 7 across but z, which is 4, buttons 18, the entry
# at 92 9 and every other 6
WIDTHS = [3, 10] + [6] * 155
WIDTHS[34:60] = WIDTHS[66:92] = [7] * 26
WIDTHS[145:157] = [18] * 12
WIDTHS[91:93] = [4, 9]
LEAD = b" " * 31
TEXTS = [b"", LEAD + b"AB", b"", LEAD + b"C", LEAD + b"\x08B", b"A B", LEAD + b"C"]
PLACE = 0x800D0000
QUIET = [0] * 256


def tables(texts=TEXTS, dice=QUIET):
    """the model's tables over some messages, each text laid once"""
    laid = {}
    for text in texts:
        laid.setdefault(text, PLACE + sum(len(before) + 4 & ~3 for before in laid))
    return lcd.Tables(dice, WIDTHS, [laid[text] for text in texts], list(texts))


def screen(game="AO", first=1, low=3, high=3, x1=100, x2=300, second=0, switch=0, **shared):
    """(a screen made over a record, its world)"""
    world = lcd.World(game, shared.pop("held", tables()), **shared)
    return lcd.Screen(world, lcd.Record(x1, x2, first, low, high, second, switch)), world


def asked(made, world, ticks):
    """the ticks a screen asks for its sound on"""
    out = []
    for tick in range(1, ticks + 1):
        world.sounds = []
        made.update()
        out += [tick] * len(world.sounds)
    return out


class Constructor(unittest.TestCase):
    def test_a_screen_stands_on_its_fixed_message_with_its_first_character_measured_and_nothing_stepped_or_cut(self):
        made, world = screen()
        self.assertEqual((made.message, made.width, made.offset, made.cut, made.picked, made.odd, made.palette),
                         (world.tables.places[1], 10, 0, 0, 0, 0, 0))
        self.assertEqual(world.sounds, [])

    def test_a_blank_message_is_measured_as_a_space_and_any_other_by_its_first_character(self):
        made, world = screen(first=0)
        self.assertEqual((made.message, made.width), (PLACE, 10))
        made, world = screen(first=1, held=tables([b"", b"!A"]))
        self.assertEqual(made.width, 9)

    def test_exoddus_stands_on_its_second_message_while_its_switch_reads_on_and_oddysee_never(self):
        for game, on, message in (("AE", (), 1), ("AE", (9,), 3), ("AO", (9,), 1)):
            made, world = screen(game, second=3, switch=9, on=on)
            self.assertEqual(made.message, world.tables.places[message], (game, on))

    def test_the_builders_record_is_read_by_its_names_for_either_game(self):
        fields = dict(message_1_id=7, random_message_min_id=2, random_message_max_id=5)
        obj = dict(x1=40, y1=9, x2=90, y2=30, fields=fields)
        self.assertEqual(lcd.record(obj), lcd.Record(40, 90, 7, 2, 5, 0, 0))
        obj["fields"] = dict(fields, message_2_id=8, toggle_message_switch_id=66)
        self.assertEqual(lcd.record(obj), lcd.Record(40, 90, 7, 2, 5, 8, 66))


class Step(unittest.TestCase):
    def test_a_tick_steps_two_pixels_in_oddysee_and_three_in_exoddus(self):
        for game, step in (("AO", 2), ("AE", 3)):
            made, _ = screen(game)
            made.update()
            self.assertEqual((made.offset, made.message - PLACE), (step, 4), game)

    def test_a_character_is_carried_off_once_the_step_has_passed_its_measure_and_the_next_one_measured(self):
        made, world = screen(first=5, low=5, high=5)
        for tick in range(1, 6):
            made.update()
        self.assertEqual((made.offset, made.message - world.tables.places[5]), (10, 0), "A's ten are not passed")
        made.update()
        self.assertEqual((made.offset, made.message - world.tables.places[5], made.width), (2, 1, 10))

    def test_a_messages_end_takes_a_pick_of_the_dice_and_the_fixed_message_by_turns_through_the_other_palette(self):
        made, world = screen(first=5, low=3, high=4, dice=7, held=tables(dice=[1] * 256))
        places = world.tables.places
        shown = []
        for tick in range(1, 400):
            was = made.palette
            made.update()
            if made.palette != was:
                shown.append((tick, places.index(made.message), made.picked, made.palette, world.dice))
        self.assertEqual(shown, [(16, 4, 1, 1, 8), (186, 5, 0, 0, 8), (201, 4, 1, 1, 9), (372, 5, 0, 0, 9),
                                 (387, 4, 1, 1, 10)])
        made, world = screen(first=5, low=3, high=3, dice=7, held=tables(dice=[1] * 256))
        for tick in range(16):
            made.update()
        self.assertEqual((places.index(made.message), world.dice), (3, 7), "a range of one id takes no byte")

    def test_a_blank_message_is_spent_in_a_spaces_width_on_the_byte_of_nothing_after_its_end(self):
        made, world = screen(first=0, low=2, high=2)
        steps = []
        for tick in range(1, 13):
            made.update()
            steps.append((made.offset, made.message - PLACE, made.picked, made.palette))
        self.assertEqual(steps, [(2, 0, 0, 0), (4, 0, 0, 0), (6, 0, 0, 0), (8, 0, 0, 0), (10, 0, 0, 0), (2, 0, 1, 1),
                                 (4, 0, 1, 1), (6, 0, 1, 1), (8, 0, 1, 1), (10, 0, 1, 1), (2, 0, 0, 0), (4, 0, 0, 0)])

    def test_exoddus_reads_its_switch_anew_at_each_turn_of_the_fixed_message(self):
        made, world = screen("AE", first=5, low=0, high=0, second=6, switch=9)
        places, shown = world.tables.places, []
        for tick in range(1, 60):
            if tick == 20:
                world.on.add(9)
            was = made.palette
            made.update()
            if made.palette != was:
                shown.append((tick, places.index(made.message)))
        self.assertEqual(shown, [(11, 0), (14, 5), (24, 0), (27, 3)], "the second message once its switch is on")


class Measure(unittest.TestCase):
    def test_a_printable_is_its_entrys_width_and_the_gap_31_before_its_code_up_to_0xaf(self):
        world = lcd.World("AO", tables())
        self.assertEqual([world.measure(code) for code in (0x21, 0x41, 0x61, 0x7A, 0x7B, 0xAF)], [9, 10, 10, 7, 12, 9])
        self.assertEqual([world.measure(code) for code in (0x00, 0x01, 0x20, 0xB0, 0xFF)], [10] * 5)

    def test_a_button_lies_137_past_its_code_from_0x08_in_oddysee_and_0x07_in_exoddus(self):
        self.assertEqual([lcd.World("AO", tables()).measure(code) for code in (0x07, 0x08, 0x13)], [10, 21, 21])
        self.assertEqual([lcd.World("AE", tables()).measure(code) for code in (0x06, 0x07, 0x08, 0x13)],
                         [10, 9, 21, 21])

    def test_an_entry_past_the_fonts_table_is_refused(self):
        for game in ("AO", "AE"):
            with self.assertRaisesRegex(ValueError, "entry 157 is past the font's table of 157"):
                lcd.World(game, tables()).measure(0x14)
            with self.assertRaisesRegex(ValueError, "entry 168 is past the font's table of 157"):
                lcd.World(game, tables()).measure(0x1F)


class Cut(unittest.TestCase):
    def test_the_cut_is_the_first_character_whose_pen_has_come_to_the_right_edge_or_the_messages_end(self):
        world = lcd.World("AO", tables())
        place = world.tables.places[1]
        self.assertEqual(world.cut(place, 98, 300) - place, 21)
        self.assertEqual(world.cut(place, 100, 300) - place, 20, "a pen on the edge is at it")
        self.assertEqual(world.cut(place, 99, 300) - place, 21)
        self.assertEqual(world.cut(place + 5, 300, 300) - place, 5, "from the place it is handed")
        self.assertEqual(world.cut(place, -400, 300) - place, 33, "its end, however far the edge")
        self.assertEqual(world.cut(PLACE, 0, 300), PLACE, "a blank message's end is its place")

    def test_the_cut_prints_no_code_past_0x7a_where_the_measure_prints_to_0xaf(self):
        held = tables([b"", b"z{\xaf\xb0!"])
        world = lcd.World("AE", held)
        place = held.places[1]
        self.assertEqual([world.cut(place, 0, right) - place for right in (1, 7, 8, 17, 18, 27, 28, 37, 38, 46, 47)],
                         [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5])

    def test_oddysees_cut_finds_a_button_84_past_its_code_and_exoddus_137_from_each_games_first(self):
        held = tables([b"", b"\x07\x08\x13A"])
        ao, ae = lcd.World("AO", held), lcd.World("AE", held)
        place = held.places[1]
        self.assertEqual([ao.cut(place, 0, right) - place for right in (10, 11, 22, 23, 31, 32)], [1, 2, 2, 3, 3, 4])
        self.assertEqual([ae.cut(place, 0, right) - place for right in (9, 10, 30, 31, 51, 52)], [1, 2, 2, 3, 3, 4])

    def test_the_cut_runs_from_the_records_edges_less_the_cameras_place_each_cut_toward_zero(self):
        for camera, left, right in ((20 * FP, 80, 281), (20 * FP + FP // 2, 80, 280), (-20 * FP - FP // 2, 120, 321),
                                    (-FP // 4, 100, 301), (301 * FP + 3 * FP // 4, -201, 0), (300 * FP + 1, -200, 0),
                                    (FP - 1, 100, 300)):
            made, world = screen(x2=301, camera=camera)
            with mock.patch.object(world, "cut", wraps=world.cut) as cut:
                made.update()
            cut.assert_called_once_with(made.message, left - 2, right)
        made, world = screen(x1=-500, x2=-300, camera=2 ** 31 - 1)
        with mock.patch.object(world, "cut", wraps=world.cut) as cut:
            made.update()
        cut.assert_called_once_with(made.message, -500 - 32767 - 2, 32468)

    def test_a_camera_a_part_of_a_unit_off_moves_the_ticks(self):
        whole, world = screen(x2=301, camera=20 * FP)
        self.assertEqual(asked(whole, world, 70), [50, 55, 60])
        part, world = screen(x2=301, camera=20 * FP + FP // 2)
        self.assertEqual(asked(part, world, 70), [51, 56, 61])


class Sound(unittest.TestCase):
    def test_a_screen_asks_as_the_cut_moves_onto_a_letter_or_the_end_and_not_onto_a_space(self):
        # AB behind its lead on a panel 200 across: A's pen is 410 less two a tick, the first at the edge from 51
        made, world = screen()
        self.assertEqual(asked(made, world, 400), [51, 56, 61, 216, 221, 376, 381, 386])
        made, world = screen(first=5, low=5, high=5)
        self.assertEqual(asked(made, world, 40), [1], "A B on a panel wider than it: its end, which is one place")

    def test_the_first_update_is_a_move_whatever_it_lands_on(self):
        made, world = screen()
        made.update()
        self.assertEqual((made.cut - made.message, world.sounds), (21, []))
        made, world = screen(x2=100)
        made.update()
        self.assertEqual((made.cut - made.message, world.sounds), (1, []), "a panel of no width, two past its left")

    def test_exoddus_asks_at_every_other_move_a_space_s_among_them(self):
        made, world = screen("AE")
        self.assertEqual(asked(made, world, 400), [34, 41, 147, 254, 361])
        self.assertEqual(made.odd, 0)
        made, world = screen("AO")
        self.assertEqual((asked(made, world, 120), made.odd), ([51, 56, 61], 0), "Oddysee keeps no such word")

    def test_a_blank_message_asks_at_the_first_update_and_a_blank_one_after_it_is_no_move(self):
        for game in ("AO", "AE"):
            made, world = screen(game, first=0, low=2, high=2)
            self.assertEqual(asked(made, world, 400), [1], game)
            self.assertEqual(made.cut, PLACE)
        made, world = screen(first=0)
        self.assertEqual(asked(made, world, 400), [1, 56, 61, 166, 221, 226, 331, 386, 391])

    def test_ids_of_one_text_are_one_place_and_the_same_message_again_is_a_move_back_to_its_lead(self):
        made, world = screen(first=3, low=6, high=6)
        self.assertEqual(world.tables.places[3], world.tables.places[6])
        self.assertEqual(asked(made, world, 400), [51, 56, 211, 216, 371, 376])

    def test_oddysees_narrower_measure_of_a_button_brings_the_tick_after_it_early(self):
        # the button is 12 across as the cut measures it and 21 as drawn: B's pen passes the edge at 62, not 66
        made, world = screen(first=4, low=4, high=4)
        self.assertEqual(asked(made, world, 80), [51, 56, 62])
        made, world = screen("AE", first=4, low=4, high=4)
        self.assertEqual(asked(made, world, 80), [34, 44])

    def test_the_call_is_handed_the_effect_no_volume_and_no_object_or_a_scale_of_one(self):
        for game, handed in (("AO", (87, 0, 0)), ("AE", (73, 0, 65536))):
            made, world = screen(game, first=0)
            made.update()
            self.assertEqual(world.sounds, [handed])


class Game(unittest.TestCase):
    def test_a_roll_takes_no_byte_where_its_ends_meet_and_one_else_either_way_round(self):
        world = lcd.World("AO", tables(dice=list(range(256))), dice=250)
        self.assertEqual((world.roll(4, 4), world.dice), (4, 250))
        self.assertEqual((world.roll(1, 11), world.dice), (1 + 250 % 11, 251))
        self.assertEqual((world.roll(11, 2), world.dice), (2 + 251 % 10, 252))
        self.assertEqual((world.roll(-3, 252), world.dice), (-3 + 252, 253))
        for _ in range(3):
            world.roll(0, 1)
        self.assertEqual(world.dice, 0, "the cursor is a byte")
        with self.assertRaisesRegex(ValueError, "a roll over a span of 256"):
            world.roll(0, 256)
        self.assertEqual(lcd.World("AO", tables(), dice=256 + 7).dice, 7)

    def test_no_switch_reads_on_but_the_first_and_one_written_on_and_none_never(self):
        world = lcd.World("AE", tables(), on=(0, 7, 255))
        self.assertEqual([world.switched(switch) for switch in (0, 1, 2, 7, 255)], [False, True, False, True, True])
        for switch in (-1, 256):
            with self.assertRaisesRegex(ValueError, f"switch {switch} is off the table's 256"):
                world.switched(switch)

    def test_a_message_off_the_table_and_a_place_in_no_message_are_refused(self):
        world = lcd.World("AO", tables())
        for message in (-1, len(TEXTS)):
            with self.assertRaisesRegex(ValueError, f"message {message} is off the table's {len(TEXTS)}"):
                world.place(message)
        self.assertEqual([world.char(PLACE + at) for at in range(4)], [0] * 4, "a blank message fills a word")
        end = world.tables.places[1] + 33
        self.assertEqual([world.char(end - 1), world.char(end), world.char(end + 2)], [0x42, 0, 0])
        with self.assertRaisesRegex(ValueError, f"{PLACE - 1:#x} lies in no message"):
            world.char(PLACE - 1)
        made, _ = screen(first=5, low=len(TEXTS), high=len(TEXTS))
        with self.assertRaisesRegex(ValueError, "is off the table's"):
            asked(made, made.world, 20)


BASE, LOAD = 0x800A0000, 0x80010000
MANAGER, BANK, CURSOR, SWITCHES, GLYPHS = 0x80080348, 0x8008DAB8, 0x8008EA90, 0x8007EE35, 0x80018000
TABLE = BASE + 0x900
AT, V0, V1, A0, T0, S1, S3 = 1, 2, 3, 4, 8, 17, 19
STRINGS = [""] + [(LEAD + f"Screen {'x' * k}".encode()).decode() for k in range(8)]
COUNT = {"AO": {"lcd": (len(STRINGS), True)}, "AE": {"lcd": (len(STRINGS), True)}}


def text_table(strings):
    """strings laid as the linker lays them, then a table naming each between
    two words that name nothing: (the bytes, where the table opens)"""
    blob, offsets = bytearray(), []
    for text in strings:
        offsets.append(len(blob))
        blob += text.encode("latin1") + b"\0"
        blob += bytes(-len(blob) % 4)
    return bytes(blob) + struct.pack(f"<{len(offsets) + 2}I", 0, *(BASE + off for off in offsets), 0), len(blob) + 4


def indexed(load, rt, addr):
    """the instructions that load from a table by an index"""
    return lui(AT, (addr + 0x8000) >> 16), addu(AT, AT, V0), load(rt, addr, AT)


def byte_at(rt, addr):
    return lui(rt, (addr + 0x8000) >> 16), lbu(rt, addr, rt)


def executable(rolls="", measures="", asks="", cuts="product product", fonts="palette image room",
               sounds="player", plays="key_on roll change", cursors=1, switches=1, banks=1):
    """(a synthetic executable's image, the routines in it): what a screen's
    routines reach for, in the shapes lcd.code tells them by, and a font set
    up with a table of glyphs"""
    head = bytearray(0x800)
    struct.pack_into("<I", head, 0x18, LOAD)
    code = Assembly(LOAD)
    emit = code.emit
    leaves = "event product key_on change base context palette image push room idle"
    at = {name: emit(JR_RA, NOP) for name in leaves.split()}

    def calling(names):
        return [word for name in names.split() for word in (jal(at[name]), NOP)]
    at["roll"] = emit(*calling(rolls), *(w for k in range(cursors) for w in byte_at(V0, CURSOR + 8 * k)), JR_RA, NOP)
    at["measure"] = emit(*calling(measures), JR_RA, NOP)
    at["switch"] = emit(*calling(asks), *(w for k in range(switches) for w in indexed(lb, V0, SWITCHES + 0x200 * k)),
                        *indexed(lw, V0, SWITCHES + 0x800), JR_RA, NOP)
    at["cut"] = emit(*calling(cuts), JR_RA, NOP)
    at["font"] = emit(*calling(fonts), JR_RA, NOP)
    at["player"] = emit(*calling(plays), *(w for k in range(banks) for w in word_at(V1, BANK + 16 * k)), JR_RA, NOP)
    at["other"] = emit(*calling("key_on"), JR_RA, NOP)
    at["sound"] = emit(*calling(sounds), JR_RA, NOP)
    emit(ori(V0, 0, 2), 5 << 26 | S3 << 21 | V0 << 16 | 4, NOP, *named(V0, GLYPHS), sw(V0, 8, S1), JR_RA, NOP)
    data = bytearray(head + code.data).ljust(0x800 + GLYPHS - LOAD, b"\0")
    data += b"".join(bytes([at, 2 * at & 255, width, 14]) for at, width in enumerate(WIDTHS)) + bytes(64)
    return Image(bytes(data)), at


def overlay(exe, game="AO", indexers=2, slots=1, tabled=1, builds=1, asked=None, made=None, managers=1, inside=False):
    """(a synthetic overlay, what lcd.code is to find in it and the
    executable): the messages, a screen's constructor and update in the
    shapes the overlays compile them to, Oddysee's or Exoddus's, beside a
    routine that builds the table's address and indexes nothing, and the
    table naming the update"""
    switch = ["switch"] * (game == "AE")
    asked = (["event", "roll"] + switch + ["measure", "cut", "sound"]) if asked is None else asked.split()
    made = (["base", "context", "font", "palette", "image"] + switch + ["measure", "push"]) if made is None \
        else made.split()
    blob, table = text_table(STRINGS)
    code = Assembly(BASE, blob)
    emit = code.emit
    stub = emit(JR_RA, NOP)
    load = [w for _ in range(1) for w in indexed(lw, V0, BASE + table)]
    construct = [emit(*(named(T0, TABLE) if k < builds else ()), *load,
                      *(w for name in made for w in (jal(stub if name == "stub" else exe[name]), NOP)), JR_RA, NOP)
                 for k in range(indexers - 1)]
    emit(*named(T0, TABLE), jal(exe["base"]), NOP, JR_RA, NOP)
    update = emit(*load, *(w for name in asked for w in (jal(stub if name == "stub" else exe[name]), NOP)),
                  jal(exe["measure"]), NOP, *(w for k in range(managers) for w in word_at(A0, MANAGER + 16 * k)),
                  *((jal(stub), NOP) if inside else ()), JR_RA, NOP)
    data = bytearray(code.data.ljust(TABLE - BASE + 0x100, b"\0"))
    for k in range(slots):
        struct.pack_into("<I", data, TABLE - BASE + 0x40 * k + 20, update)
    if not tabled:
        struct.pack_into("<I", data, TABLE - BASE + 20, 0)
    return bytes(data), lcd.Code(
        construct=construct[0] if construct else None, update=update, table=TABLE,
        beneath=[exe["base"], exe["context"], exe["font"]], palette=exe["palette"], event=exe["event"],
        roll=exe["roll"], cursor=CURSOR, switch=exe["switch"] if switch else None,
        switches=SWITCHES if switch else None, measure=exe["measure"], cut=exe["cut"], sound=exe["sound"],
        player=exe["player"], key_on=exe["key_on"], change=exe["change"], bank=BANK, manager=MANAGER)


class Routines(unittest.TestCase):
    def found(self, game="AO", exe=None, **shape):
        """(what lcd.code finds in an overlay of a shape, what the overlay was built to hold)"""
        image, at = executable(**(exe or {}))
        blob, want = overlay(at, game, **shape)
        with mock.patch.dict(messages.MESSAGE_TABLES, COUNT):
            return lcd.code(game, blob, BASE, image), want

    def test_the_routines_are_found_by_what_they_index_call_and_load(self):
        self.assertEqual(*self.found())

    def test_exoddus_s_update_and_constructor_ask_for_a_switch_between_the_roll_and_the_measure(self):
        self.assertEqual(*self.found("AE"))

    def test_an_overlay_of_another_shape_is_refused_by_the_part_that_is_off(self):
        for shape, refusal in [
            (dict(tabled=0), "0 candidates for the update"),
            (dict(slots=2), "2 candidates for the update's slot"),
            (dict(indexers=1), "0 candidates for the constructor"),
            (dict(indexers=3, builds=2), "2 candidates for the constructor"),
            (dict(builds=0), "0 candidates for the constructor"),
            (dict(asked="event roll measure cut"), "the update calls 4 routines"),
            (dict(asked="event roll switch idle measure cut sound"), "the update calls 7 routines"),
            (dict(inside=True), "the update calls 6 routines"),
            (dict(made="base context font palette image push"), "the constructor makes 6 calls"),
            (dict(made="base context font palette image push measure"), "the constructor makes 7 calls"),
            (dict(made="base context font palette image switch measure push"), "the constructor makes 8 calls"),
            (dict(made="base context font palette image stub push"), "the constructor makes 7 calls"),
            (dict(game="AE", made="base context font palette image idle measure push"), "the constructor makes 8"),
            (dict(exe=dict(rolls="idle")), "the roll of the dice, the measure or the query of a switch makes a call"),
            (dict(exe=dict(measures="idle")), "the measure or the query of a switch makes a call"),
            (dict(game="AE", exe=dict(asks="idle")), "the query of a switch makes a call"),
            (dict(exe=dict(cuts="")), "0 candidates for the product"),
            (dict(exe=dict(cuts="product idle")), "2 candidates for the product"),
            (dict(exe=dict(fonts="image palette")), "the font's second set-up does not open on the palette's room"),
            (dict(exe=dict(fonts="")), "the font's second set-up does not open on the palette's room"),
            (dict(exe=dict(sounds="")), "0 candidates for the engine's player"),
            (dict(exe=dict(sounds="player other")), "2 candidates for the engine's player"),
            (dict(exe=dict(plays="key_on change")), "the player makes 2 calls beside a roll of the dice"),
            (dict(exe=dict(plays="key_on roll")), "the player makes 1 calls beside a roll of the dice"),
            (dict(exe=dict(plays="key_on roll change idle")), "the player makes 3 calls beside a roll of the dice"),
            (dict(exe=dict(cursors=0)), "0 candidates for the dice's cursor"),
            (dict(exe=dict(cursors=2)), "2 candidates for the dice's cursor"),
            (dict(game="AE", exe=dict(switches=0)), "0 candidates for the switch states"),
            (dict(game="AE", exe=dict(switches=2)), "2 candidates for the switch states"),
            (dict(exe=dict(banks=0)), "0 candidates for where the player's sounds are kept"),
            (dict(exe=dict(banks=2)), "2 candidates for where the player's sounds are kept"),
            (dict(managers=0), "0 candidates for the screen manager"),
            (dict(managers=2), "2 candidates for the screen manager"),
        ]:
            with self.subTest(shape=shape):
                with self.assertRaisesRegex(RuntimeError, refusal):
                    self.found(**shape)

    def test_an_overlay_with_no_table_of_messages_or_one_loaded_elsewhere_is_refused(self):
        image, at = executable()
        blob = overlay(at)[0]
        with mock.patch.dict(messages.MESSAGE_TABLES, COUNT):
            for held, base in ((bytes(len(blob)), BASE), (blob, BASE + 4)):
                with self.assertRaisesRegex(RuntimeError, "no table of the screens' messages"):
                    lcd.code("AO", held, base, image)
                with self.assertRaisesRegex(RuntimeError, "no table of the screens' messages"):
                    lcd.tables("AO", QUIET, image, held, base)

    def test_the_models_tables_are_the_overlays_messages_where_they_lie_and_the_executables_font(self):
        image, at = executable()
        blob = overlay(at)[0]
        with mock.patch.dict(messages.MESSAGE_TABLES, COUNT):
            held = lcd.tables("AO", [7] * 256, image, blob, BASE)
        self.assertEqual((held.dice, held.widths), ([7] * 256, WIDTHS))
        self.assertEqual(held.messages, [text.encode() for text in STRINGS])
        self.assertEqual(held.places[:3], [BASE, BASE + 4, BASE + 4 + 40])
        self.assertTrue(lcd.merged(held))

    def test_ids_of_one_text_are_to_lie_in_one_place_and_two_texts_in_two(self):
        held = tables()
        self.assertTrue(lcd.merged(held))
        self.assertFalse(lcd.merged(held._replace(places=held.places[:6] + [held.places[5] + 400])), "one text twice")
        self.assertFalse(lcd.merged(held._replace(places=held.places[:5] + [held.places[4]] + held.places[6:])),
                         "two texts in one place")

    def test_the_overlays_run_are_the_ones_holding_a_routine_that_indexes_the_messages(self):
        image, at = executable()
        blob = overlay(at)[0]
        bare, table = text_table(STRINGS)
        with mock.patch.dict(messages.MESSAGE_TABLES, COUNT), \
                mock.patch.object(records, "overlays", lambda disc, game: (
                    {"R1.OVL": blob, "D1.OVL": bytes(64), "C9.OVL": bare, "E3.OVL": blob}, BASE)):
            self.assertEqual(lcd.overlays(None, "AO"), ({"R1.OVL": blob, "E3.OVL": blob}, BASE))

    def test_a_placed_screen_is_its_record_its_bytes_and_the_left_edge_of_its_cameras_screen(self):
        obj = dict(name="LCDScreen", x1=1317, y1=163, x2=1594, y2=187,
                   fields=dict(message_1_id=66, random_message_min_id=80, random_message_max_id=80))
        found = records.Placed("R1", 15, 3, obj, b"words", 9, 8, b"", {})
        with mock.patch.object(records, "placed", lambda discs, game, names: [found] * (names == ("LCDScreen",))):
            self.assertEqual(lcd.placed([], "AO"), [lcd.Placed("R1", 15, 3, lcd.Record(1317, 1594, 66, 80, 80, 0, 0),
                                                               b"words", 1024 + 256)])
        with mock.patch.object(records, "placed", lambda discs, game, names: [found] * (names == ("LCD",))):
            self.assertEqual(lcd.placed([], "AE")[0].left, 375)


def bytes_of(game, kind, x1, x2, *fields):
    """a screen's record as a game's path chunk holds one"""
    fmt = game_setup(game)["tlv"]
    out = bytearray(fmt["header_len"] + 2 * len(fields) + 2)
    struct.pack_into("<I", out, 4, kind)
    struct.pack_into("<4h", out, fmt["rect_off"], x1, 600, x2, 624)
    if game == "AO":
        struct.pack_into("<2h", out, fmt["rect_off"] - 4, x1, 600)
    struct.pack_into(f"<{len(fields)}h", out, fmt["header_len"], *fields)
    return bytes(out)


class Double:
    """a console that answers as a model does, stepped beside the one a run
    checks; `lie` changes what it says it holds after a tick"""
    code = lcd.Code(*[None] * 18)._replace(cursor="cursor", construct=0x800A1000, update=0x800A2000)

    def __init__(self, game, held):
        self.game, self.held, self.m, self.ticks, self.steps = game, held, self, 0, 1000

    def lie(self, got):
        return got

    def build(self, job):
        held = self.held
        for message, text in job.text:
            held = held._replace(places=held.places[:message] + [lcd_verify.TEXT] + held.places[message + 1:],
                                 messages=held.messages[:message] + [text] + held.messages[message + 1:])
        self.world = lcd.World(self.game, held, job.seed, job.camera, job.on)
        self.made = lcd.Screen(self.world, job.record)
        self.asked, self.keyed, self.changed, self.stray = [], [], 0, []

    def write(self, switch):
        self.world.on.add(switch)

    def tick(self):
        self.ticks, self.steps, self.world.sounds = self.ticks + 1, self.steps + 7, []
        self.made.update()
        self.asked, self.changed = list(self.world.sounds), 0
        self.keyed = [(13, 13)] * len(self.asked)

    def r8(self, cursor):
        return self.lie(dict(cursor=self.world.dice))["cursor"]

    def fields(self):
        names = list(lcd_verify.SCREEN[self.game]) + ["palette"]
        return self.lie({name: getattr(self.made, name) for name in names})


JOB = lcd_verify.Job("R1 P15 #3", lcd.Record(100, 300, 1, 3, 3, 0, 0), b"", 0, 0, 0, (), (), (), 120, False)


class Verifier(unittest.TestCase):
    def test_a_records_bytes_are_set_where_the_builders_schema_places_each_field_and_its_rect_s_sides(self):
        placed = lcd.Placed("MI", 1, 19, lcd.Record(1159, 1362, 53, 0, 0, 81, 107),
                            bytes_of("AE", 60, 1159, 1362, 53, 0, 0, 81, 107), 1125)
        record, words = lcd_verify.edited("AE", placed, first=7, low=9, high=8, second=6, switch=255, x2=1160)
        self.assertEqual(record, lcd.Record(1159, 1160, 7, 9, 8, 6, 255))
        self.assertEqual(words, bytes_of("AE", 60, 1159, 1160, 7, 9, 8, 6, 255))
        placed = lcd.Placed("R1", 15, 3, lcd.Record(1317, 1594, 66, 80, 80, 0, 0),
                            bytes_of("AO", 98, 1317, 1594, 66, 80, 80), 1280)
        record, words = lcd_verify.edited("AO", placed, first=5, second=5, switch=0, x1=5)
        self.assertEqual(record, lcd.Record(5, 1594, 5, 80, 80, 5, 0), "the model's record keeps what Oddysee's lacks")
        self.assertEqual(words, bytes_of("AO", 98, 5, 1594, 5, 80, 80))
        self.assertEqual(struct.unpack_from("<h", words, 12), (5,), "Oddysee's copy of the corner")
        self.assertEqual(lcd_verify.edited("AO", placed), (placed.record, placed.words))

    def test_a_message_ends_on_the_tick_that_steps_past_its_last_character_or_a_blank_one_s_end(self):
        held = tables()
        self.assertEqual([lcd_verify.length(game, held, held.messages[at]) for game, at in
                          (("AO", 1), ("AE", 1), ("AO", 0), ("AE", 0), ("AE", 5))], [166, 111, 6, 4, 11])
        made, world = screen("AE", first=5, low=5, high=5)
        for tick in range(1, 12):
            was = made.palette
            made.update()
        self.assertEqual((tick, was, made.palette), (11, 0, 1))

    def screens(self, game):
        kind, extra = (98, ()) if game == "AO" else (60, (0, 0))
        made = [lcd.Placed("R1", 15, 3, lcd.Record(1317, 1594, 0, 3, 3, 0, 0),
                           bytes_of(game, kind, 1317, 1594, 0, 3, 3, *extra), 1280),
                lcd.Placed("R1", 15, 9, lcd.Record(2352, 2619, 1, 3, 4, 0, 0),
                           bytes_of(game, kind, 2352, 2619, 1, 3, 4, *extra), 2304)]
        if game == "AE":
            made += [lcd.Placed("MI", 1, 2, lcd.Record(825, 1075, 1, 0, 0, 3, 1),
                                bytes_of("AE", 60, 825, 1075, 1, 0, 0, 3, 1), 750),
                     lcd.Placed("MI", 1, 7, lcd.Record(825, 1075, 0, 0, 0, 3, 66),
                                bytes_of("AE", 60, 825, 1075, 0, 0, 0, 3, 66), 750),
                     lcd.Placed("MI", 1, 9, lcd.Record(825, 1075, 1, 0, 0, 2, 66),
                                bytes_of("AE", 60, 825, 1075, 1, 0, 0, 2, 66), 750),
                     lcd.Placed("MI", 1, 19, lcd.Record(1159, 1362, 1, 0, 0, 3, 107),
                                bytes_of("AE", 60, 1159, 1362, 1, 0, 0, 3, 107), 1125)]
        return made

    def test_the_screens_made_up_are_each_message_alone_and_what_no_placed_one_holds(self):
        held = tables()
        jobs = lcd_verify.made_up("AO", self.screens("AO"), held)
        self.assertEqual([job.name for job in jobs], [
            "a screen on message 1 alone", "a screen on message 3 alone", "a screen on message 4 alone",
            "a screen on message 5 alone", "a screen on message 6 alone",
            "a screen whose range of ids lies the wrong way round",
            "a screen whose first pick is of the dice's last byte", "a screen a screen wide", "a screen of no width",
            "a screen under a camera half a unit right of its own",
            "a screen under a camera a quarter unit left of its own",
            "a screen under a camera left of the path's origin", "a screen under a camera past its panel",
            "a screen on a message made up of every code the font answers",
            "a screen under a screen manager that takes an offset from its camera"])
        self.assertEqual([job.seed for job in jobs], [255 if k == 6 else (100 + 7 * k) & 255 for k in range(len(jobs))])
        alone = jobs[1]
        self.assertEqual((alone.record, alone.ticks, alone.camera, alone.made),
                         (lcd.Record(2352, 2619, 3, 3, 3, 3, 0), 2 * 161 + 8, 2304 * FP, True))
        self.assertEqual(struct.unpack_from("<3h", alone.words, 24), (3, 3, 3))
        turned, last, wide, none, half, quarter, origin, past, codes, offset = jobs[5:]
        self.assertEqual((turned.record.low, turned.record.high, turned.ticks, wide.ticks), (4, 3, 4000, 2000))
        ranged = self.screens("AO")[1]
        self.assertEqual((last.record, last.words, last.ticks), (ranged.record, ranged.words, 4000))
        self.assertEqual(struct.unpack_from("<3h", turned.words, 24), (1, 4, 3))
        self.assertEqual([job.record.first for job in (wide, none, half, origin)], [1] * 4, "a screen that shows text")
        self.assertEqual([(job.record.x1, job.record.x2) for job in (wide, none, origin)],
                         [(2352, 2352 + 368), (2352, 2352), (5, 5 + 267)])
        self.assertEqual([struct.unpack_from("<3h", job.words, 12)[::2] + struct.unpack_from("<h", job.words, 20)
                          for job in (none, origin)], [(2352, 2352, 2352), (5, 5, 272)])
        self.assertEqual([job.camera / FP for job in (half, quarter, origin, past)], [2304.5, 2303.75, -89.5, 2619.75])
        self.assertEqual((codes.text, codes.record), (((2, bytes(range(0x21, 256)) + bytes(range(1, 0x14)) + b" "),),
                                                      lcd.Record(2352, 2619, 2, 2, 2, 2, 0)))
        self.assertEqual(codes.ticks, 2 * lcd_verify.length("AO", held, codes.text[0][1]) + 8)
        self.assertEqual((offset.offset, {job.offset for job in jobs[:-1]}), (184, {0}))
        self.assertEqual({(job.on, job.later) for job in jobs}, {((), ())})

    def test_a_message_the_model_refuses_to_measure_is_made_up_all_the_same_and_its_run_names_the_refusal(self):
        held = tables(TEXTS[:3] + [LEAD + b"C\x14"] + TEXTS[4:])
        alone = {job.name: job for job in lcd_verify.made_up("AO", self.screens("AO"), held)}[
            "a screen on message 3 alone"]
        self.assertEqual(alone.ticks, 2000)
        with self.assertRaisesRegex(lcd_verify.Differs, r"^a screen on message 3 alone, tick \d+: entry 157 is past "
                                    "the font's table of 157, where the console reads whatever lies there$"):
            lcd_verify.run("AO", Double("AO", held._replace(widths=WIDTHS + [6])), held, alone)

    def test_exoddus_s_are_made_up_on_each_kind_of_switch_and_under_no_offset(self):
        jobs = lcd_verify.made_up("AE", self.screens("AE"), tables())
        names = [job.name for job in jobs]
        self.assertNotIn("a screen under a screen manager that takes an offset from its camera", names)
        written, later, always, none, last = jobs[-5:]
        self.assertEqual(names[-5:], [
            "a screen whose switch is written on", "a screen whose switch is written on as it runs",
            "a screen on the switch that always reads on", "a screen on the switch of none, written on",
            "a screen on the table's last switch, written on"])
        self.assertEqual([(job.record.switch, job.on, job.later) for job in jobs[-5:]],
                         [(107, (107,), ()), (107, (), ((700, 107),)), (1, (), ()), (0, (0,), ()), (255, (255,), ())])
        self.assertEqual(({job.record.second for job in jobs[-5:]}, later.ticks), ({3}, 4000))
        self.assertEqual(struct.unpack_from("<h", last.words, 24), (255,))

    def checked(self, game="AO", job=JOB, lie=None):
        """a run of the check on a model beside a double of it"""
        self.console = console = Double(game, tables())
        if lie:
            console.lie = lambda got: lie(console, got)
        return lcd_verify.run(game, console, tables(), job)

    def test_a_run_counts_what_it_reached(self):
        got = self.checked()
        self.assertEqual(got[:12], (1, 0, 120, 1, frozenset({tables().places[1]}), 5, 13, 3, 1, 10, 0, 0))
        self.assertEqual((got.keyed, got.code, got.steps, self.console.ticks),
                         (frozenset({(13, 13)}), Double.code, 840, 120))
        got = self.checked("AE", JOB._replace(made=True, ticks=400))
        self.assertEqual((got.placed, got.made_up, got.begun, got.moves, got.asked, got.ends, got.spaces, got.passed),
                         (0, 1, 4, 50, 5, 2, 40, 5))
        got = self.checked(job=JOB._replace(record=JOB.record._replace(first=0, low=3, high=4), ticks=700))
        self.assertEqual((got.rolls, len(got.texts)), (5, 2), "a pick after each turn of the blank message")

    def test_a_message_made_up_and_a_switch_written_as_it_runs_reach_the_model_and_the_console_alike(self):
        codes = JOB._replace(text=((2, b"AAAA"),), record=JOB.record._replace(first=2, low=5, high=5), ticks=60)
        got = self.checked(job=codes)
        self.assertEqual((got.asked, got.texts), (4, frozenset({tables().places[5]})),
                         "a text of the tool's is none of the table's, and the message after it is as it was")
        later = JOB._replace(record=lcd.Record(100, 300, 5, 0, 0, 6, 9), later=((20, 9),), ticks=60)
        got = self.checked("AE", later)
        self.assertEqual((got.begun, got.texts), (5, frozenset(tables().places[at] for at in (5, 0, 6))),
                         "its first message again before the switch is written, and its second after")

    def test_a_run_names_what_the_disc_holds_otherwise_than_the_model(self):
        def off(name, at=3):
            return lambda console, got: {**got, name: got[name] + 1} if console.ticks == at and name in got else got
        for name in ("message", "cut", "offset", "width", "picked", "palette"):
            with self.assertRaisesRegex(lcd_verify.Differs, f"^R1 P15 #3, tick 3: the screen's {name}: the disc's "):
                self.checked(lie=off(name))
        with self.assertRaisesRegex(lcd_verify.Differs, "^R1 P15 #3, tick 3: the screen's odd: the disc's 2, the "
                                    "model's 1"):
            self.checked("AE", lie=off("odd"))
        with self.assertRaisesRegex(lcd_verify.Differs, "^R1 P15 #3, as constructed: the screen's width: the disc's "
                                    "11, the model's 10"):
            self.checked(lie=off("width", 0))
        with self.assertRaisesRegex(lcd_verify.Differs, "^R1 P15 #3, tick 9: the dice's cursor: the disc's 1, the "
                                    "model's 0"):
            self.checked(lie=off("cursor", 9))

    def test_a_run_names_a_sound_the_disc_asks_otherwise_and_a_player_that_keys_or_changes_otherwise(self):
        def said(asked=None, keyed=None, changed=0):
            def lie(console, got):
                if console.ticks == 51 and "cursor" not in got:
                    console.asked = console.asked if asked is None else asked
                    console.keyed = console.keyed if keyed is None else keyed
                    console.changed = changed
                return got
            return lie
        for asked in ([], [(87, 0, 0)] * 2, [(86, 0, 0)], [(87, 1, 0)], [(87, 0, 1)]):
            with self.assertRaisesRegex(lcd_verify.Differs, "^R1 P15 #3, tick 51: what the game's call for a sound is "
                                        "handed: the disc's "):
                self.checked(lie=said(asked=asked, keyed=[(13, 13)] * len(asked)))
        for lie, how in ((said(keyed=[]), "keys 0 times for 1 askings and changes a voice's pitch 0 times"),
                         (said(keyed=[(13, 13)] * 2), "keys 2 times for 1 askings"),
                         (said(changed=1), "keys 1 times for 1 askings and changes a voice's pitch 1 times")):
            with self.assertRaisesRegex(lcd_verify.Differs, f"^R1 P15 #3, tick 51: the engine's player {how}"):
                self.checked(lie=lie)

    def test_a_run_names_where_the_update_stores_in_the_screen_beside_what_the_model_names(self):
        def lie(console, got):
            console.stray = [0, 164] * (console.ticks == 9)
            return got
        with self.assertRaisesRegex(lcd_verify.Differs, "^R1 P15 #3, tick 9: where the update stores in the screen "
                                    r"beside what the model names: the disc's \[0, 164\], the model's \[\]"):
            self.checked(lie=lie)

    def test_a_job_is_run_in_its_overlay_s_console_and_answered_with_what_it_covered_or_how_it_failed(self):
        def lying(console, got):
            return {**got, "cut": 1} if console.ticks == 3 and "cut" in got else got
        liar = Double("AO", tables())
        liar.lie = lambda got: lying(liar, got)
        consoles = [Double("AO", tables()), liar]
        with mock.patch.object(lcd_verify, "opened", lambda *where: (consoles.pop(0), tables())):
            self.assertEqual(lcd_verify.check(("image", "AO", "R1.OVL", BASE, JOB)).asked, 3)
            self.assertRegex(lcd_verify.check(("image", "AO", "R1.OVL", BASE, JOB)),
                             "^R1 P15 #3, tick 3: the screen's cut")
        for error in (RuntimeError("0 candidates for the update"), ValueError("message 99 is off the table's 90")):
            with mock.patch.object(lcd_verify, "opened", side_effect=error):
                self.assertEqual(lcd_verify.check(("image", "AO", "R1.OVL", BASE, JOB)), str(error))

    def test_an_overlay_is_opened_with_its_discs_executable_its_tables_and_where_its_table_of_messages_lies(self):
        image, at = executable()
        blob, want = overlay(at)

        class Disc:
            files = {"SLUS_000.00": (0, 0), "R1.OVL": (1, 0), "R2.OVL": (2, 0)}

            def __init__(self, path):
                self.path = path

            def read(self, lba, size):
                return (image.data, blob, twice)[lba]

        twice = text_table(STRINGS[:-1] + STRINGS[1:2])[0]
        with mock.patch.dict(messages.MESSAGE_TABLES, COUNT), mock.patch.object(lcd_verify, "Disc", Disc), \
                mock.patch.object(lcd_verify, "read_dice", lambda disc: [9] * 256):
            console, held = lcd_verify.opened.__wrapped__("a disc", "AO", "R1.OVL", BASE)
            self.assertEqual((console.code, console.table, console.game), (want, BASE + text_table(STRINGS)[1], "AO"))
            self.assertEqual((held.dice, held.widths, held.messages[1]), ([9] * 256, WIDTHS, STRINGS[1].encode()))
            self.assertEqual(console.m.r32(console.table + 4), BASE + 4, "the overlay is loaded where it runs")
            self.assertEqual(sorted(at - lcd_verify.THIS for at in console.named),
                             [*range(0x70, 0x76), *range(0x80, 0x86), *range(0x88, 0x90), *range(0x98, 0xA0),
                              *range(0xBC, 0xC0)], "the bytes of a screen the model names")
            with self.assertRaisesRegex(RuntimeError, "ids of one text lie in two places"):
                lcd_verify.opened.__wrapped__("a disc", "AO", "R2.OVL", BASE)

    def test_a_console_s_tick_tells_where_the_update_stores_in_the_screen_beside_the_bytes_the_model_names(self):
        image, at = executable()
        blob, want = overlay(at)
        console = lcd_verify.Console("AO", image, blob, BASE, want, TABLE)
        code = Assembly(lcd_verify.SPARE)
        update = code.emit(*(sw(0, to, A0) for to in (0x88, 0x74, 0, 0xA4, 0xFFC, -4, 0x1000)), JR_RA, NOP)
        console.m.load(lcd_verify.SPARE, code.data)
        console.code = want._replace(update=update)
        console.tick()
        self.assertEqual(console.stray, [0, 0xA4, 0xFFC], "from the screen's first byte to the record's")
        self.assertEqual((console.asked, console.keyed, console.changed), ([], [], 0))

    def test_a_console_s_answers_keep_what_the_games_call_is_handed_and_the_key_on_s_two_sides(self):
        image, at = executable()
        blob, want = overlay(at)
        console = lcd_verify.Console("AO", image, blob, BASE, want, TABLE)
        console.asked, console.keyed, console.changed = [], [], 0
        console.m.r[4:8] = [87, 0, 5, 9]
        self.assertIs(console.sound(console.m), lcd_verify.RUN, "the engine's player runs beneath the call")
        console.key_on(console.m)
        console.change(console.m)
        self.assertEqual((console.asked, console.keyed, console.changed), ([(87, 0, 5)], [(5, 9)], 1))

    def test_an_overlays_line_says_what_its_runs_covered_or_the_first_thing_that_differed(self):
        runs = [lcd_verify.Tally(1, 0, 4000, 9, frozenset({1, 2}), 38, 700, 400, 12, 300, 0, 3, frozenset({(13, 13)}),
                                 2_000_000, Double.code),
                lcd_verify.Tally(0, 1, 808, 3, frozenset({2, 5}), 38, 90, 40, 2, 30, 20, 0, frozenset({(13, 13)}),
                                 100_000, Double.code)]
        self.assertEqual(lcd_verify.report("SLUS_001.90", "R1.OVL", runs), (
            "SLUS_001.90 R1.OVL: the disc's code and the model agree over 1 placed screens and 1 made up, 4,808 "
            "ticks, 12 messages begun, 3 of the table's 38 texts among them, 790 moves of the cut, 440 of them asked "
            "for the sound, 14 at a message's end, 330 onto a space and 20 left unasked on an even one, 3 bytes of "
            "the dice rolled, each asking keyed at 13 a side, in 2,100,000 instructions; constructor 0x800a1000, "
            "update 0x800a2000", True))
        for keyed, said in ((frozenset(), "keyed at nothing a side"),
                            (frozenset({(6, 6), (13, 9)}), "keyed at 6 or 13 and 9 a side")):
            self.assertIn(said, lcd_verify.report("SLUS_001.90", "R1.OVL", [runs[0]._replace(keyed=keyed)])[0])
        self.assertEqual(lcd_verify.report("SLUS_001.90", "R1.OVL", runs + ["R1 P15 #3, tick 9: the screen's cut"]),
                         ("SLUS_001.90 R1.OVL: R1 P15 #3, tick 9: the screen's cut", False))
        self.assertEqual(lcd_verify.report("SLUS_001.90", "R1.OVL", []),
                         ("SLUS_001.90 R1.OVL: no screen was run", False))


class Trace(unittest.TestCase):
    RECORD = lcd.Record(100, 300, 1, 3, 3, 0, 0)

    def test_a_screen_shows_something_where_its_fixed_message_or_one_of_its_range_is_no_blank(self):
        held = tables()
        for record, shows in ((self.RECORD, True), (self.RECORD._replace(first=0, low=2, high=2), False),
                              (self.RECORD._replace(first=0, low=2, high=3), True),
                              (self.RECORD._replace(first=0, low=3, high=2), True),
                              (self.RECORD._replace(first=0, low=0, high=0, second=1, switch=9), False),
                              (self.RECORD._replace(first=0, low=7, high=99), False)):
            self.assertEqual(lcd_trace.shows("AO", held, record), shows, record)
        toggled = self.RECORD._replace(first=0, low=0, high=0, second=1)
        self.assertEqual([lcd_trace.shows("AE", held, toggled._replace(switch=switch)) for switch in (0, 1, 9)],
                         [False, True, False], "a fresh game's switches")
        first = tables([b"A", b""])
        self.assertEqual([lcd_trace.shows("AO", first, self.RECORD._replace(first=at, low=1, high=1))
                          for at in (0, 1, -1, -2)], [True, False, False, False], "an id off the table shows nothing")

    def test_the_map_draws_a_glyph_for_each_character_short_of_the_right_edge_that_the_measure_prints(self):
        made, world = screen(first=5, low=5, high=5, x2=121)     # A B: A at 100, the space at 110, B at 120
        self.assertEqual(lcd_trace.drawn(world, made), 2)
        made.record = made.record._replace(x2=120)
        self.assertEqual(lcd_trace.drawn(world, made), 1)
        made.offset = 10
        self.assertEqual(lcd_trace.drawn(world, made), 2, "from the step's offset")
        made, world = screen()
        self.assertEqual(lcd_trace.drawn(world, made), 0, "a lead draws none")

    def test_a_trace_is_the_model_from_its_place_s_byte_of_the_dice_which_the_glyphs_drawn_move_on(self):
        held = tables(dice=list(range(256)))
        got = lcd_trace.trace("AO", held, 3 + 256, self.RECORD._replace(first=5, low=3, high=4), 400)
        self.assertEqual(got["messages"], "5x15 4x170 5x15 4x171 5x15 3x14")
        self.assertEqual(got["sounds"], {"LCDScreen": "1:0 66:0 71:0 77:0 186:0 251:0 256:0 262:0 372:0"})
        self.assertEqual(lcd_trace.trace("AO", held, 3, self.RECORD._replace(first=5, low=3, high=4), 400), got)
        short = lcd_trace.trace("AO", held, 3, self.RECORD._replace(first=5, low=3, high=4), 6)
        self.assertEqual((short["dice"], short["rolls"]),
                         (3 + 6 * 5 + 3, (((((9 * 31 + 15) * 31 + 21) * 31 + 27) * 31 + 33) * 31 + 36)))
        self.assertEqual(short["sum"],
                         ((((14 * 31 + 28) * 31 + 42) * 31 + 56) * 31 + 70) * 31 + 15, "seven steps and the place")
        self.assertEqual(lcd_trace.trace("AO", held, 3, self.RECORD._replace(first=0, low=2, high=2), 9)["messages"],
                         "0x5 0x4", "a blank message's turn is five ticks")
        self.assertEqual(lcd_trace.trace("AO", held, 3, self.RECORD._replace(x2=100), 9)["sounds"], {})
        with mock.patch.dict(lcd.SOUND, AO=6):
            self.assertEqual(lcd_trace.effect("AO"), "SligShoot")

    def test_a_sweep_is_every_screen_that_shows_anything_by_its_askings(self):
        held = tables()
        screens = [("R1", 15, 3, self.RECORD), ("R1", 15, 9, self.RECORD._replace(first=0, low=2, high=2)),
                   ("R1", 16, 4, self.RECORD._replace(first=0))]
        got = lcd_trace.sweep("AO", held, screens, 70)
        total = 0
        for value in (51, 56, 61, 3, 1, 56, 61, 3):
            total = (total * 31 + value) % 2 ** 32
        self.assertEqual(got, dict(ticks=70, screens=2, dark=1, asked=6, sum=total))

    def test_the_shipped_tables_are_a_games_messages_behind_their_leads_its_font_its_dice_and_its_screens(self):
        for game, count, texts, placed, first in (
                ("AO", 90, 38, 45, ("R1", 15, 3, lcd.Record(1317, 1594, 66, 80, 80, 0, 0))),
                ("AE", 101, 70, 64, ("MI", 1, 2, lcd.Record(825, 1075, 82, 0, 0, 0, 0)))):
            held, screens = lcd_trace.committed(game)
            self.assertEqual((len(held.messages), len(set(held.places)), len(held.widths), sorted(held.dice)),
                             (count, texts, 157, list(range(256))))
            self.assertTrue(lcd.merged(held))
            self.assertEqual((held.messages[0], held.places[:2]), (b"", [lcd_trace.PLACE, lcd_trace.PLACE + 4]))
            laid = sorted(set(zip(held.places, held.messages)))
            gaps = [after - place - len(text) for (place, text), (after, _) in zip(laid, laid[1:])]
            self.assertTrue(all(0 < gap <= 4 for gap in gaps), "each text ends in the word before the next")
            self.assertTrue(all(text.startswith(LEAD) and text[31:32] != b" " for text in held.messages if text))
            self.assertEqual((len(screens), screens[0]), (placed, first))
            lcd.World(game, held)

    def refused(self, *argv):
        """what the trace says of arguments it will not take"""
        said = io.StringIO()
        with contextlib.redirect_stderr(said), self.assertRaises(SystemExit) as stopped:
            lcd_trace.main(list(argv))
        return f"{said.getvalue()}{stopped.exception.code}"

    def test_the_trace_refuses_what_is_no_run_of_the_maps(self):
        for argv, why in [
            (("AO", "--ticks", "0"), "--ticks is at least one"),
            (("AO", "R1", "15"), "a screen is named by a level, a path and its place"),
            (("AO", "R1", "15", "x"), "a screen is named by a level, a path and its place"),
            (("AO", "R1", "x", "3"), "a screen is named by a level, a path and its place"),
            (("AO", "R1", "15", "4"), "AO places no LCDScreen at R1 P15 #4"),
            (("AE", "R1", "15", "3"), "AE places no LCD at R1 P15 #3"),
        ]:
            with self.subTest(argv=argv):
                self.assertIn(why, self.refused(*argv))
        with mock.patch.object(lcd_trace, "sweep", side_effect=ValueError("message 99 is off the table's 90")):
            self.assertEqual(self.refused("AO"), "message 99 is off the table's 90")

    def printed(self, *argv):
        """what the trace prints for its arguments, read back"""
        said = io.StringIO()
        with contextlib.redirect_stdout(said):
            lcd_trace.main(list(argv))
        self.assertTrue(said.getvalue().startswith('{\n "'))
        return json.loads(said.getvalue())

    def test_the_trace_prints_the_run_its_arguments_name(self):
        held, screens = lcd_trace.committed("AO")
        got = self.printed("AO", "R1", "15", "3", "--ticks", "90")
        self.assertEqual(got, lcd_trace.trace("AO", held, 3, screens[0][3], 90))
        self.assertEqual(list(got), ["messages", "sum", "rolls", "dice", "sounds"])
        self.assertEqual((got["messages"], got["sounds"]["LCDScreen"].split()[:3]), ("66x90", ["12:0", "17:0", "27:0"]))
        self.assertEqual(self.printed("AO", "--ticks", "40"), lcd_trace.sweep("AO", held, screens, 40))
        self.assertEqual(self.printed("AO", "R1", "15", "3", "--ticks", "1")["messages"], "66x1")
        self.assertEqual(lcd_trace.sweep("AO", held, [])["ticks"], 2400)
        self.assertEqual(self.printed("AO", "R2", "15", "0", "--ticks", "40")["sounds"], {"LCDScreen": "1:0"},
                         "a screen the map draws none of")


class PortLiterals(unittest.TestCase):
    """the numbers tests/unit/lcd.test.js holds the viewer's screens to are
    the model's, over what the site ships"""
    # a run the test makes: its game, level, path, place and ticks
    RUNS = [("AO", "R1", 15, 3, 1000), ("AO", "R1", 15, 211, 1000), ("AE", "MI", 1, 19, 1000),
            ("AE", "BW", 7, 55, 1000)]
    SWEEPS = [("AO", 1500), ("AE", 1500)]

    @classmethod
    def setUpClass(cls):
        cls.source = " ".join((ROOT / "tests" / "unit" / "lcd.test.js").read_text().split())
        cls.shipped = {game: lcd_trace.committed(game) for game in ("AO", "AE")}

    def stands(self, literal):
        return len(re.findall(r"(?<![\d\w])" + re.escape(literal) + r"(?!\d)", self.source))

    def test_every_run_the_ports_test_makes_of_a_screen_is_the_models(self):
        self.assertEqual(len(re.findall(r"\brun\(\"", self.source)), len(self.RUNS))
        seen = []
        for game, short, path, place, ticks in self.RUNS:
            held, screens = self.shipped[game]
            record = next(record for *named, record in screens if named == [short, path, place])
            got = lcd_trace.trace(game, held, place, record, ticks)
            literals = [f'run("{game}", "{short}", {path}, {place}, {ticks})', f'messages: "{got["messages"]}"',
                        f'sum: {got["sum"]}, rolls: {got["rolls"]}, dice: {got["dice"]}',
                        *(f'{effect}: "{said}"' for effect, said in got["sounds"].items())]
            self.assertEqual(len(got["sounds"]), 1)
            for literal in literals:
                with self.subTest(game=game, short=short, path=path, place=place, literal=literal[:60]):
                    self.assertEqual((self.stands(literal), literal in seen), (1, False))
                seen.append(literal)

    def test_every_sweep_the_ports_test_makes_is_the_models_over_every_screen(self):
        self.assertEqual(len(re.findall(r"\bsweep\(\"", self.source)), len(self.SWEEPS))
        for game, ticks in self.SWEEPS:
            got = lcd_trace.sweep(game, *self.shipped[game], ticks)
            for literal in (f'sweep("{game}", {ticks})', f'screens: {got["screens"]}, dark: {got["dark"]}, '
                            f'asked: {got["asked"]}, sum: {got["sum"]}'):
                with self.subTest(game=game, literal=literal):
                    self.assertEqual(self.stands(literal), 1)


if __name__ == "__main__":
    unittest.main()
