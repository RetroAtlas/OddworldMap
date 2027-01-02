"""A screen run over a made-up game: what builds an object, a tick's order,
what is read of a drawing and what is noted of a sound: stdlib only, no disc."""

import hashlib
import struct
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

from linked import move, routine, sll  # noqa: E402
from synthetic import (JR_RA, NOP, Assembly, addiu, addu, chunk, jal, lbu, lh, lui, lw, named, or_, ori,  # noqa: E402
                       sb, sh, sw, word_at)
from oddmap import render, world  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from oddmap.games import game_setup  # noqa: E402
from oddmap.r3000 import RAM, Fault  # noqa: E402
from oddmap.records import Placed  # noqa: E402

LOAD, OVERLAY = 0x80010000, 0x800A0000
ZERO, V0, V1, A0, A1, A2, A3, T0, T1, T2, S0, S1, AT, SP, RA = 0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 16, 17, 1, 29, 31
GAME = game_setup("AO")
LAMP, GLOW = 0x22, 0x23                     # the types of a made-up object and of the one it makes
UPDATES, DRAWN = world.UPDATES, world.DRAWN
RECORD, NUMBER, AGE, ART, VOICE = 0x40, 0x44, 0x48, 0x4C, 0x50      # a lamp's own fields
TILE = struct.pack("<I3B B4h", 0, 10, 20, 30, 0x62, 5, 6, 7, 8)     # a clear tile of 7 by 8
PAINT = struct.pack("<3I", 0, 0xE1000040, 0)        # what has it added to what is behind
ROCK = render.Frame(37, 28, -18, -31, (-18, -31, 18, -5))


def made_up():
    """(a made-up game's executable, its overlay, where its parts lie). A
    lamp's factory asks for its file, or takes room for the lamp, keeps the
    record and the number it is handed, and lists it; its update ages it,
    rolls the dice, asks for a sound at two, at three stops it and makes a
    glow, which ends as it updates, and at four ends; and its render hands
    the GPU a mode and a tile on layer 9. The engine's step of the animations
    counts the lamps' ages as it finds them"""
    exe = Assembly(LOAD)
    words = {name: exe.at + len(exe.data) + 4 * k for k, name in enumerate((
        "bases", "drawn", "animated", "living", "fifth", "sixth", "seventh", "hero", "other", "lines", "events", "thrown",
        "frame", "screen", "cursor", "seen", "display", "apart", "numbered", "chains", "forgot"))}
    exe.data += bytes(4 * len(words))
    for name, data in (("switches", bytes(256)), ("dice", bytes(range(100, 228)) * 2), ("map", bytes(512)),
                       ("bly", b"R1P3.BLY\0\0\0\0"), ("tile", TILE), ("paint", PAINT), ("pathdata", bytes(32)),
                       ("file", b"LAMP.BAN\0\0\0\0")):
        words[name] = exe.at + len(exe.data)
        exe.data += data
    words["record"] = exe.emit(words["bly"], words["pathdata"], 0)
    for name in ("room", "ask", "resource", "stop", "sound", "add", "draw"):
        words[name] = exe.emit(JR_RA, NOP)
    words["list"] = exe.emit(lw(T0, 0, A0), lh(T1, 4, A0), sll(T2, T1, 2), addu(T0, T0, T2), sw(A1, 0, T0),
                             addiu(T1, T1, 1), JR_RA, sh(T1, 4, A0))
    words["animate"] = exe.emit(lw(T0, 0, A0), lw(T0, 0, T0), *named(T1, words["seen"]), lw(T2, AGE, T0), JR_RA,
                                sw(T2, 0, T1))
    words["forget"] = exe.emit(*named(T1, words["forgot"]), JR_RA, sw(A1, 0, T1))
    code = Assembly(OVERLAY)
    tables = {}
    for name in ("lamp", "glow"):
        tables[name] = code.at + len(code.data)
        code.data += bytes(32)

    def build(name, kind, flags, size):
        return (jal(words["room"]), ori(A0, ZERO, size), move(S1, V0), *named(T0, tables[name]), sw(T0, 12, S1),
                lui(T0, flags >> 16), ori(T0, T0, kind), sw(T0, 0, S1),
                *(w for held in ("bases", "drawn", "animated")[:3 if name == "lamp" else 1]
                  for w in (*word_at(A0, words[held]), jal(words["list"]), move(A1, S1))))

    def saved(*body):
        return routine(sw(S0, 16, SP), sw(S1, 20, SP), *body, "done", lw(S0, 16, SP), lw(S1, 20, SP), frame=40)

    words["factory"] = code.emit(*saved(
        move(S0, A0), sw(A2, 24, SP), (A3, "make"), NOP, *named(A0, words["file"]), jal(words["ask"]), NOP,
        (ZERO, "done"), NOP, "make", *build("lamp", LAMP, UPDATES | DRAWN, 0x60), sw(S0, RECORD, S1), lw(T0, 24, SP),
        sw(T0, NUMBER, S1), lui(A0, 0x6D69), ori(A0, A0, 0x6E41), jal(words["resource"]), ori(A1, ZERO, 5),
        sw(V0, ART, S1)))
    rolls = (*named(T1, words["cursor"]), lbu(T0, 0, T1), addiu(T0, T0, 1), sb(T0, 0, T1))
    words["update"] = code.emit(*saved(
        move(S0, A0), lw(S1, AGE, S0), addiu(S1, S1, 1), sw(S1, AGE, S0), *rolls,
        addiu(T0, S1, -2), (T0, "two"), addiu(T0, S1, -3), (T0, "three"), addiu(T0, S1, -4), (T0, "four"), NOP,
        (ZERO, "done"), NOP,
        "two", ori(A0, ZERO, 7), ori(A1, ZERO, 30), jal(words["sound"]), move(A2, S0), sw(V0, VOICE, S0),
        (ZERO, "done"), NOP,
        "three", jal(words["stop"]), lw(A0, VOICE, S0), *build("glow", GLOW, UPDATES, 0x20), (ZERO, "done"), NOP,
        "four", lw(T0, 0, S0), lui(T1, 4), or_(T0, T0, T1), sw(T0, 0, S0)))
    words["glows"] = code.emit(lw(T0, 0, A0), lui(T1, 4), or_(T0, T0, T1), JR_RA, sw(T0, 0, A0))
    words["render"] = code.emit(*saved(
        addiu(S0, A1, 36), move(A0, S0), *named(A1, words["tile"]), jal(words["add"]), NOP, move(A0, S0),
        *named(A1, words["paint"]), jal(words["add"]), NOP))
    for name, update in (("lamp", "update"), ("glow", "glows")):
        struct.pack_into("<2I", code.data, tables[name] - code.at + 16, 0, words[update])
        struct.pack_into("<2I", code.data, tables[name] - code.at + 24, 0, words["render"])
    head = bytearray(0x800)
    struct.pack_into("<I", head, 0x18, LOAD)
    return bytes(head + exe.data), bytes(code.data), words


PROGRAM, OVL, AT_ = made_up()
ENGINE = world.Engine(
    hashlib.sha1(PROGRAM).hexdigest()[:12], {AT_["room"]: "room", AT_["ask"]: "file", AT_["resource"]: "resource",
                                             AT_["stop"]: "stop"},
    render=0, animate=AT_["animate"], unmarked=(), frame=AT_["frame"], display=AT_["display"],
    lists=tuple(AT_[name] for name in ("bases", "drawn", "animated", "living", "fifth", "sixth", "seventh")),
    heroes=(AT_["hero"], AT_["other"]), path=world.Path(None, (36, 38), 212, 92, 4, (32, 34), 52, None), lines=AT_["lines"],
    moving=2,    switches=AT_["switches"], events=AT_["events"], thrown=AT_["thrown"], numbered=None, table=12, delay=4,
    health=248)
LOOK = render.Code(render=0, where=LOAD, event=LOAD, draw=AT_["draw"], add=AT_["add"], after=set(), map=AT_["map"],
                   screen=AT_["screen"])
CAMERAS = b"R1P03C01R1P03C02"
LINE = struct.pack("<4h12x", 1, 2, 3, 4)
LISTED = struct.pack("<BBhI16x", 0, 0, 24, 9)              # a record ahead of the lamp's
WORDS = struct.pack("<BBhIhh2h4h2h", 4, 0, 32, LAMP, 0, 0, 1500, 300, 1500, 300, 1520, 330, 11, 12)
PLACED = Placed("R1", 3, 1, {}, WORDS, 1, 2, CAMERAS + LINE + LISTED + WORDS,
                {"obj_off": 36, "coll_off": 16, "coll_count": 1, "w_units": 2048, "h_units": 480, "overlays": (9,)})


def archive(rid, data):
    """a file of a level's archive holding one chunk of animations"""
    return struct.pack("<IHHII", 16 + len(data), 0, 0, int.from_bytes(b"Anim", "little"), rid) + data


def screen(engine=ENGINE, **files):
    """a screen of the made-up game's with nothing entered, its level's archive holding these files"""
    level = SimpleNamespace(files=files, read=files.get)
    unit = SimpleNamespace(name="EXE", img=Image(PROGRAM))
    code = SimpleNamespace(key="AO", game=GAME, executables=[PROGRAM], exe=unit, paths={("R1", 3): ("R1.OVL",)},
                           units={"EXE": unit, "R1.OVL": SimpleNamespace(img=Image(OVL, OVERLAY))},
                           factory=lambda short, path, kind: (None, AT_["factory"], []))
    heard = SimpleNamespace(cursor=AT_["cursor"], dice=AT_["dice"],
                            routines={AT_["sound"]: ("plain", ("effect", "volume", "object"))}), {}
    with mock.patch.dict(world.ENGINE, AO=engine), mock.patch.object(render, "code", lambda exe, at: LOOK):
        return world.World(code, {"R1": level}, heard)


class Screen(unittest.TestCase):
    def built(self, files=None, words=None, engine=ENGINE, placed=PLACED, **entered):
        w = screen(engine, **(files or {}))
        w.enter(placed, **entered)
        self.assertEqual(w.build("Lamp", placed, words), [LAMP])
        return w, w.listed(world.BASES)[0]

    def test_a_record_is_handed_to_its_paths_factory_where_the_paths_chunk_has_it_its_file_asked_for_first(self):
        data = chunk(ROCK)[0]
        w, lamp = self.built({"LAMP.BAN": archive(5, data)})
        m, record = w.m, w.m.r32(lamp + RECORD)
        self.assertEqual((w.files, w.lacking), ([*world.LOADED, "R1P03C02.CAM", "LAMP.BAN"], []))
        self.assertEqual(bytes(m.mem[record - RAM:record - RAM + len(WORDS)]), WORDS)
        self.assertEqual(m.r32(lamp + NUMBER), 24 | w.number["R1"] << 16 | 3 << 24)
        art = m.r32(m.r32(lamp + ART))
        self.assertEqual((m.r32(art - 4), bytes(m.mem[art - RAM:art - RAM + len(data)])), (5, data))
        at = w.look.code.map
        self.assertEqual([m.r16(at + k) for k in (32, 34, 36, 38)], [1, 0, 2, 1])
        self.assertEqual([m.r16(at + k) for k in (0, 2, 4, 10, 12, 14)], [w.number["R1"], 3, 2] * 2)
        cameras = [m.r32(at + 52 + 4 * k) for k in range(5)]
        self.assertEqual([c and (m.r16(c + 20), m.r16(c + 22)) for c in cameras], [(1, 0), 0, 0, (0, 0), 0])
        self.assertEqual((m.r32(at + 212), m.r32(m.r32(at + 92 + 4 * 3)) + 36 + 24), (AT_["pathdata"], record))
        first, *counts = (m.r32(m.r32(AT_["lines"]) + 4 * k) for k in range(4))
        self.assertEqual((bytes(m.mem[first - RAM:first - RAM + 60]), counts), (LINE + bytes(40), [1, 1, 3]))

    def test_a_path_kept_apart_from_the_map_is_told_there_and_an_object_that_ends_is_forgotten_by_its_number(self):
        apart = ENGINE._replace(path=world.Path(AT_["apart"], (6, 8), 12, 16, 0, (208, 210), 44, 34),
                                numbered=(AT_["numbered"], AT_["forget"], NUMBER))
        w, lamp = self.built(engine=apart)
        m, at, path = w.m, w.look.code.map, w.m.r32(AT_["apart"])
        self.assertEqual([m.r16(path + k) for k in (0, 2, 6, 8)], [w.number["R1"], 3, 2, 1])
        self.assertEqual([m.r32(path + 12), m.r32(at + 212)], [AT_["pathdata"]] * 2)
        self.assertEqual(m.r32(m.r32(path + 16)) + 36 + 24, m.r32(lamp + RECORD))
        self.assertEqual([m.r16(at + k) for k in (208, 210, 34)], [1, 0, PLACED.meta["overlays"][0]])
        self.assertEqual([m.r32(AT_["numbered"]), m.r32(AT_["chains"])], [world.CHAINS, world.NUMBERED])
        number, forgot = m.r32(lamp + NUMBER), []
        for _ in range(4):
            w.tick()
            forgot.append(m.r32(AT_["forgot"]))
        self.assertEqual(forgot, [0, 0, 0, number])

    def test_a_cell_of_the_path_with_no_camera_lends_the_map_none(self):
        blank = PLACED._replace(blob=bytes(8) + PLACED.blob[8:])
        w, _lamp = self.built(placed=blank)
        self.assertEqual([bool(w.m.r32(w.look.code.map + 52 + 4 * k)) for k in range(5)], [True] + [False] * 4)

    def test_what_no_file_asked_for_holds_is_lacking(self):
        w, lamp = self.built()
        self.assertEqual((w.lacking, w.m.r32(lamp + ART)), (["Anim 5"], 0))

    def test_an_edited_record_stands_in_the_placed_ones_place_and_lines_handed_in_in_the_paths(self):
        words = world.edited(GAME, WORDS, x1=1600)
        w, lamp = self.built(words=words, lines=[LINE, LINE])
        record = w.m.r32(lamp + RECORD)
        self.assertEqual(bytes(w.m.mem[record - RAM:record - RAM + len(WORDS)]), words)
        self.assertEqual([w.m.r32(w.m.r32(AT_["lines"]) + 4 * k) for k in (1, 2, 3)], [2, 2, 4])

    def test_a_tick_updates_what_it_makes_steps_the_animations_then_draws_and_ends(self):
        w, lamp = self.built(seed=4)
        within = w.m.r32(AT_["animated"])
        w.m.w32(w.m.r32(within) + 4, lamp + 0x10)
        w.m.w16(within + 4, 2)
        ticks = []
        for _ in range(4):
            ticks.append(w.tick())
            self.assertEqual(w.m.r32(AT_["seen"]), len(ticks))
        tile = world.Picture("tile", None, None, False, None, 9, (10, 20, 30), 2, (5, 6, 12, 14))
        self.assertEqual([(t.made, t.ended, t.pictures, t.rolled) for t in ticks],
                         [([], [], [tile], [104]), ([], [], [tile], [105]), ([GLOW], [GLOW], [tile], [106]),
                          ([], [LAMP], [], [107])])
        self.assertEqual([[(one.call, one.handed, one.voice) for one in t.asked] for t in ticks],
                         [[], [("plain", (7, 30, lamp - (1 << 32)), 1)], [("stop", (), 1)], []])
        self.assertEqual([w.listed(which) for which in range(3)], [[], [], []])
        self.assertEqual(w.m.r32(AT_["frame"]), world.BORN + 4)

    def test_what_is_no_part_clear_has_no_mode_of_blending(self):
        w, _lamp = self.built()
        w.m.w8(AT_["tile"] + 7, 0x60)
        self.assertEqual([p.blend for p in w.tick().pictures], [None])

    def test_a_frame_is_of_the_animation_its_table_is_of_and_the_first_where_none_is_stepped_to(self):
        data, whole, last = chunk(ROCK, ROCK)
        w, lamp = self.built({"LAMP.BAN": archive(5, data)})
        m, over = w.m, world.HEAP + 0x1000
        m.w32(over + 0x20, m.r32(lamp + ART))
        for table, frame, flags, want in ((whole, -1, 4, ((5, 0), 0, False)), (last, 2, 0x14, ((5, 1), 2, True))):
            m.w32(over, flags)
            m.w32(over + 0x18, table)
            m.w16(over + 0x8A, frame)
            self.assertEqual(w._art(over), want)
        self.assertEqual(w._art(None), (None, None, False))

    def test_every_roll_comes_to_the_byte_asked_for(self):
        w, _lamp = self.built(dice=77)
        self.assertEqual([w.tick().rolled for _ in range(2)], [[77], [77]])

    def test_an_object_waits_its_delay_out_and_is_updated_and_drawn_where_it_is_marked_to_be(self):
        w, lamp = self.built()
        w.m.w32(lamp + 4, 2)
        self.assertEqual(([w.tick().rolled for _ in range(3)], w.m.r32(lamp + AGE)), ([[], [], [100]], 1))
        w.m.w32(lamp, w.m.r32(lamp) & ~DRAWN)
        self.assertEqual((w.tick().pictures, w.m.r32(lamp + AGE)), ([], 2))
        w.m.w32(lamp, w.m.r32(lamp) & ~UPDATES | DRAWN)
        self.assertEqual((len(w.tick().pictures), w.m.r32(lamp + AGE)), (1, 2))

    def test_room_nothing_points_into_is_given_back_once_there_is_no_other(self):
        w, lamp = self.built()
        m, size = w.m, 0x10000
        kept, beyond, loose = (w._taken(size) for _ in range(3))
        m.w32(lamp + 0x58, kept + 8)
        m.w32(kept, beyond)
        m.w32(beyond + size - 4, 77)
        m.w32(loose, 77)
        self.assertEqual((w._taken(size), m.r32(beyond + size - 4), m.r32(loose), m.s16(lamp)), (loose, 77, 0, LAMP))
        m.r[16] = loose + size - 1
        with self.assertRaisesRegex(Fault, "the objects outgrow their room"):
            w._taken(size)
        m.w32(lamp + 0x58, beyond)
        self.assertEqual(w._taken(size), kept)
        m.w32(lamp + 0x58, 0)
        m.r[16] = 0
        self.assertEqual({w._taken(size) for _ in range(3)}, {kept, beyond, loose})

    def test_a_switch_is_on_where_it_is_asked_to_be_beside_the_one_that_always_is_and_the_screen_has_its_size(self):
        w, _lamp = self.built(on=(20,))
        self.assertEqual([k for k in range(256) if w.m.r8(AT_["switches"] + k)], [1, 20])
        self.assertEqual((w.m.r16(AT_["display"]), w.m.r16(AT_["display"] + 2)), (368, 240))

    def test_abe_stands_where_he_is_asked_to(self):
        w, _lamp = self.built(abe=(1100, -20))
        self.assertEqual([w.m.s32(world.ABE + at) >> 16 for at in (0xA0, 0xA4)], [1100, -20])
        self.assertEqual([w.m.s32(world.ABE + 0xB4), w.m.r16(world.ABE + 0xA8), w.m.r16(world.ABE + 0xAA),
                          w.m.r32(world.ABE + 248)], [0x10000, 3, w.number["R1"], 0x10000])
        w.m.r[4] = world.HEAP + 0x1000
        w._answers(w.m)
        self.assertEqual([w.m.s16(world.HEAP + 0x1000 + 2 * k) for k in range(4)], [1100, -20, 1100, -20])
        self.assertEqual(world.corner(GAME, PLACED), (1280, 120))

    def test_abe_answers_a_rect_past_the_path_and_nothing_else(self):
        w, _lamp = self.built()
        w.m.stubs = w.stubs
        functions = w.m.r32(world.ABE + 12)
        out = world.HEAP + 0x1000
        self.assertEqual((w.m.r32(AT_["hero"]), w.m.r32(functions + 4)), (world.ABE, world.ANSWER))
        w.m.r[4] = out
        self.assertEqual(w._answers(w.m), 0)
        self.assertEqual([w.m.s16(out + 2 * k) for k in range(4)], [*world.AWAY] * 2)
        self.assertEqual([w.m.s32(world.ABE + at) for at in (0xA0, 0xA4)], [v << 16 for v in world.AWAY])
        was = bytes(w.m.mem[world.ABE - RAM:world.SPARE - RAM])
        w.m.r[4] = world.ABE
        self.assertEqual((w._answers(w.m), bytes(w.m.mem[world.ABE - RAM:world.SPARE - RAM])), (0, was))

    def test_a_screen_entered_again_holds_nothing_of_the_last_run(self):
        w, _lamp = self.built()
        w.tick()
        w.enter(PLACED)
        self.assertEqual((w.listed(world.BASES), w.m.r32(AT_["seen"]), w.files), ([], 0, [*world.LOADED, "R1P03C02.CAM"]))

    def test_any_other_executable_is_refused(self):
        with self.assertRaisesRegex(RuntimeError, "on the base discs' executable alone"):
            screen(ENGINE._replace(exe="0" * 12))


class Primitive(unittest.TestCase):
    def read(self, code, *words):
        m = world.Console()
        m.load(LOAD, struct.pack(f"<I3BB{len(words)}I", 0, 1, 2, 3, code, *words))
        return world.primitive(m, LOAD)

    def test_a_sprites_quad_is_its_first_and_last_corner_with_its_page_and_its_texels_place(self):
        xy = [x | y << 16 for x, y in ((5, 6), (15, 6), (5, 26), (15, 26))]
        upright = [xy[0], 0x0000090B, xy[1], 0x00250000, xy[2], 0, xy[3], 0]
        self.assertEqual(self.read(0x2C, *upright),
                         world.Made("sprite", False, (5, 6, 15, 26), (1, 2, 3), 0x25, (11, 9)))
        self.assertEqual(self.read(0x2F, *upright)[:4], ("sprite", True, (5, 6, 15, 26), world.UNTINTED))

    def test_a_skewed_quad_is_its_four_corners_and_a_shaded_one_has_a_colour_each(self):
        xy = [5 | 6 << 16, 15 | 7 << 16, 5 | 26 << 16, 15 | 26 << 16]
        self.assertEqual(self.read(0x2A, *xy)[:4], ("face", True, (5, 6, 15, 7, 5, 26, 15, 26), (1, 2, 3)))
        self.assertEqual(self.read(0x38, xy[0], 0x060504, xy[1], 0x090807, xy[2], 0x0C0B0A, xy[3])[1:4],
                         (False, (5, 6, 15, 7, 5, 26, 15, 26), ((1, 2, 3), (4, 5, 6), (7, 8, 9), (10, 11, 12))))

    def test_a_tile_and_a_glyph_are_their_corner_and_their_size_and_a_point_left_of_the_screen_is_below_nought(self):
        corner, size = 0xFFFE | 6 << 16, 7 | 8 << 16
        self.assertEqual(self.read(0x60, corner, size), ("tile", False, (-2, 6, 5, 14), (1, 2, 3), None, None))
        self.assertEqual(self.read(0x66, corner, 0x090B, size), ("sprite", True, (-2, 6, 5, 14), (1, 2, 3), None, (11, 9)))

    def test_lines_are_their_points_and_the_settings_are_no_pictures(self):
        self.assertEqual(self.read(0x42, 1, 2)[:4], ("line", True, (1, 0, 2, 0), (1, 2, 3)))
        self.assertEqual(self.read(0x50, 1, 0x060504, 2)[2:4], ((1, 0, 2, 0), ((1, 2, 3), (4, 5, 6))))
        self.assertEqual(self.read(0x5E, 1, 0, 2, 0, 1 | 3 << 16, 0, 2 | 3 << 16)[:3],
                         ("line", True, (1, 0, 2, 0, 1, 3, 2, 3)))
        self.assertEqual(self.read(0xE1)[4], 0x0201)
        self.assertEqual([self.read(code) for code in range(0xE2, 0xE7)], [None] * 5)
        with self.assertRaisesRegex(Fault, "a primitive of the code 0x80 is none this reads"):
            self.read(0x80)


class Readers(unittest.TestCase):
    def test_a_record_moved_takes_its_rect_along_and_a_field_is_set_by_name(self):
        fmt = GAME["tlv"]
        hoist = next(kind for kind, name in GAME["tlv_names"].items() if name == "Hoist")
        words = struct.pack("<BBhIhh2h4h", 0, 0, fmt["header_len"] + 8, hoist, 0, 0, 10, 20, 10, 20, 40, 60) + bytes(8)
        moved = world.edited(GAME, words, x1=100, y1=5)
        self.assertEqual(struct.unpack_from("<2h4h", moved, fmt["rect_off"] - 4), (100, 5, 100, 5, 130, 45))
        place, name = GAME["schema"][hoist][0][:2]
        self.assertEqual(struct.unpack_from("<h", world.edited(GAME, words, **{name: -3}),
                                            fmt["header_len"] + 2 * place), (-3,))
        with self.assertRaisesRegex(RuntimeError, "a record of this type has no glow, only "):
            world.edited(GAME, words, glow=1)

    def test_the_processors_own_kilobyte_and_the_foot_of_memory_are_there_to_read(self):
        m = world.Console()
        m.w32(world.SCRATCH + 0x3FC, 7)
        m.w16(0x10, 5)
        self.assertEqual((m.r32(world.SCRATCH + 0x3FC), m.r32(world.NEAR + 0x3FC), m.r16(RAM + 0x10)), (7, 7, 5))
        for addr in (world.SCRATCH + 0x400, world.SCRATCH - 4):
            with self.assertRaises(Fault):
                m.r32(addr)

    def test_a_record_lies_past_those_ahead_of_it_and_a_paths_data_where_its_file_is_named(self):
        self.assertEqual((world.lies(PLACED), world.lies(PLACED._replace(place=0))), (24, 0))
        self.assertEqual(world.path_data(Image(PROGRAM), "R1", 3), AT_["pathdata"])

    def test_an_animation_goes_by_the_names_the_site_has_for_it(self):
        table = {"Lamp": {"file": "LAMP.BND", "rid": 5, "anim": 1}, "Lamp@Red": {"file": "LAMP.BND", "rid": 5, "anim": 1},
                 "Lit": {"file": "LAMP.BND", "rid": 5, "anim": 0}, "bg:7": {"bg": 7}}
        with mock.patch.object(world.sprites, "load_anim_table", lambda game_key: table):
            self.assertEqual(world.names("AO"), {(5, 1): ["Lamp", "Lamp@Red"], (5, 0): ["Lit"], (7, 0): ["bg:7"]})


if __name__ == "__main__":
    unittest.main()
