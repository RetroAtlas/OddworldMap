"""The readers of a game's sound over synthetic bytes: a bank, the level
records of an executable, its table of sequences and a sequence file's
chunks, a table of effects as the decomp writes one and as a disc holds it,
and a class's table as the decomp writes one and as a game's linked code
holds it. Stdlib only, no disc."""

import json
import struct
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

from oddmap import games, sound  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from oddmap.objects import Unit  # noqa: E402
from oddmap.sound import Class, Effect, Header, Level, Program, Tone  # noqa: E402
from synthetic import JR_RA, NOP, Assembly, addu, jal, lhu, lui, lw, named, ori  # noqa: E402
from linked import A0, A1, A2, AT, S1, V0, ZERO, move, routine, sll  # noqa: E402

IDLE = bytes.fromhex("0000039d 00000000 ffffffff ffffffff")         # a program with no tones
USED = bytes.fromhex("017ffffe 40fd0900 0d0c0b0a 11100f0e")
SUNG = bytes.fromhex("0102030485060708 090a0b0c0d0eb1b2 ff80 e3df 0300 0200 c000 c100 c200 c300")
LONE = SUNG[:20] + bytes.fromhex("0900 0100") + SUNG[24:]              # program 9's one tone, of body 1
SPARE = bytes.fromhex("0000000000000000 000000000000b1b2 ff80 c05f")   # a slot past its program's tones


def slots(program, *tones):
    """a program's block: the tones given, each whole, then spare slots"""
    spare = SPARE + struct.pack("<2h", program, 0) + bytes.fromhex("c000 c100 c200 c300")
    return b"".join(tones) + spare * (16 - len(tones))


def vh(programs=2, bodies=3, version=7, form=b"pBAV", sizes=(0, 2, 4, 6), blocks=None):
    """a VH of two programs, 3 with two tones and 9 with one, and three bodies"""
    table = [IDLE] * 128
    table[3], table[9] = bytes([2]) + USED[1:], USED
    if blocks is None:
        blocks = slots(3, SUNG, SUNG[:22] + b"\x03\x00" + SUNG[24:]) + slots(9, LONE)
    head = form + struct.pack("<3I4H4BI", version, 0x21, 0x1234, 0xEEEE, programs, 7, bodies, 127, 64, 5, 6, 0xFFFFFFFF)
    return head + b"".join(table) + blocks + struct.pack("<256H", *sizes, *[0] * (256 - len(sizes)))


VB = b"\x01" * 16 + b"\x02" * 32 + b"\x03" * 48


class Banks(unittest.TestCase):
    def test_the_header_and_a_program_come_back_field_by_field(self):
        bank = sound.bank(vh(), VB)
        self.assertEqual(bank.header, Header(
            form=b"pBAV", version=7, id=0x21, size=0x1234, reserved0=0xEEEE, programs=2, tones=7, bodies=3,
            volume=127, pan=64, attribute1=5, attribute2=6, reserved1=0xFFFFFFFF))
        self.assertEqual(len(bank.programs), 128)
        self.assertEqual(bank.programs[9], Program(tones=1, volume=127, priority=255, mode=254, pan=64, reserved0=253,
                                                   attribute=9, reserved1=0x0A0B0C0D, reserved2=0x0E0F1011))
        self.assertEqual(bank.programs[0], Program(0, 0, 3, 157, 0, 0, 0, 0xFFFFFFFF, 0xFFFFFFFF))

    def test_a_tone_is_its_whole_record_by_its_programs_number_and_its_slot(self):
        bank = sound.bank(vh(), VB)
        self.assertEqual(sorted(bank.tones), [3, 9])
        self.assertEqual([len(tones) for tones in bank.tones.values()], [16, 16])
        self.assertEqual(bank.tones[3][0], Tone(
            priority=1, mode=2, volume=3, pan=4, centre=133, shift=6, key_min=7, key_max=8, vibrato_width=9,
            vibrato_time=10, portamento_width=11, portamento_time=12, bend_min=13, bend_max=14, reserved1=0xB1,
            reserved2=0xB2, adsr1=0x80FF, adsr2=0xDFE3, program=3, body=2, reserved3=0xC0, reserved4=0xC1,
            reserved5=0xC2, reserved6=0xC3))
        self.assertEqual([(tone.program, tone.body) for tone in bank.tones[3][:3]], [(3, 2), (3, 3), (3, 0)])
        self.assertEqual((bank.tones[9][0].program, bank.tones[9][0].body), (9, 1))
        self.assertEqual(bank.tones[9][15], Tone(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xB1, 0xB2, 0x80FF,
                                                 0x5FC0, 9, 0, 0xC0, 0xC1, 0xC2, 0xC3))

    def test_a_body_lies_where_the_sizes_before_it_end(self):
        self.assertEqual(sound.bank(vh(), VB).bodies, [b"", b"\x01" * 16, b"\x02" * 32, b"\x03" * 48])
        opened = sound.bank(vh(bodies=2, sizes=(2, 4, 6)), VB)
        self.assertEqual(opened.bodies, [b"\x01" * 16, b"\x02" * 32, b"\x03" * 48])

    def test_a_bank_is_read_as_the_library_reads_its_version(self):
        self.assertEqual(sound.bank(vh(version=5), VB).bodies[3], b"\x03" * 48)
        for form, version in ((b"pBAV", 4), (b"qBAV", 7), (b"pBAW", 7)):
            with self.assertRaisesRegex(ValueError, f"version {version}"):
                sound.bank(vh(version=version, form=form), VB)

    def test_a_header_counting_other_programs_than_have_tones_is_refused(self):
        for programs in (1, 3):
            with self.assertRaisesRegex(ValueError, f"a bank of {programs} programs, 2 of which have tones"):
                sound.bank(vh(programs=programs), VB)

    def test_a_block_whose_tones_name_another_program_is_refused(self):
        swapped = slots(9, LONE) + slots(3, SUNG)
        with self.assertRaisesRegex(ValueError, "the tones of program 3 name another"):
            sound.bank(vh(blocks=swapped), VB)
        stray = slots(3, SUNG) + slots(9, LONE)[:-12] + b"\x08" + bytes(11)
        with self.assertRaisesRegex(ValueError, "the tones of program 9 name another"):
            sound.bank(vh(blocks=stray), VB)

    def test_bodies_that_do_not_fill_the_vb_are_refused(self):
        for body in (VB[:-16], VB + bytes(16)):
            with self.assertRaisesRegex(ValueError, f"bodies of 96 bytes in a VB of {len(body)}"):
                sound.bank(vh(), body)
        with self.assertRaisesRegex(ValueError, "bodies of 48 bytes in a VB of 96"):
            sound.bank(vh(bodies=2), VB)


LOAD = 0x80010000


def executable(levels, apart=0):
    """an executable holding the levels given in an array, each its name, the
    stems of its banks, its sequence file and its reverb depth, with None a
    slot of no level, the last record that many bytes past its place"""
    code, names = Assembly(LOAD), {}

    def text(string):
        if string not in names:
            names[string] = code.at + len(code.data)
            code.data += string.encode() + bytes(4 - len(string) % 4)
        return names[string]

    def banks(stems):
        files = [(text(f"{stem}.VH"), text(f"{stem}.VB")) for stem in stems]
        return code.emit(*[word for vh, vb in files for word in (vh, vb, 0xFFFFFFFF, 0)], 0, 0, 0, 0)

    def record(level):
        """a record's words, those about the ones read set to something else"""
        if level is None:
            return struct.pack("<16x2h40x", 16, 5)
        short, stems, bsq, reverb = level
        return struct.pack("<4I2HI", 0x80011111, 0x80012222, banks(stems) if stems is not None else 0, text(bsq),
                           reverb, 7, text(short)) + b"\x55" * 36

    records = [record(level) for level in levels]
    code.data += b"".join(records[:-1]) + bytes(apart) + records[-1]
    head = bytearray(0x800)
    struct.pack_into("<I", head, 0x18, LOAD)
    return bytes(head + code.data)


class Levels(unittest.TestCase):
    # the menu and two levels sharing a sequence file, about a slot with no
    # level and a level that names no file
    GAME = [("S1", ["OPTSNDFX"], "S1SEQ.BSQ", 16), None, ("F2", ["F2SNDFX"], "F2SEQ.BSQ", 23), ("TL", None, "", 16),
            ("F4", ["F2ENDER"], "F2SEQ.BSQ", 32)]
    SHORTS = {0: "S1", 2: "F2", 3: "TL", 4: "F4", 5: "R1"}

    def test_a_level_goes_by_its_records_place_and_names_its_bank_its_sequences_and_its_reverb(self):
        self.assertEqual(sound.levels(executable(self.GAME), self.SHORTS), {
            0: Level(short="S1", vh="OPTSNDFX.VH", vb="OPTSNDFX.VB", bsq="S1SEQ.BSQ", reverb=16),
            2: Level(short="F2", vh="F2SNDFX.VH", vb="F2SNDFX.VB", bsq="F2SEQ.BSQ", reverb=23),
            4: Level(short="F4", vh="F2ENDER.VH", vb="F2ENDER.VB", bsq="F2SEQ.BSQ", reverb=32),
        })

    def test_a_levels_reverb_depth_is_its_half_read_unsigned(self):
        game = self.GAME[:4] + [("F4", ["F2ENDER"], "F2SEQ.BSQ", 0x8020)]
        self.assertEqual(sound.levels(executable(game), self.SHORTS)[4].reverb, 0x8020)

    def test_a_levels_record_lies_at_its_place_in_the_array(self):
        data = executable(self.GAME)
        got = sound.records(data)
        self.assertEqual({place: at - got[0] for place, at in got.items()}, {0: 0, 2: 120, 4: 240})
        self.assertEqual(struct.unpack_from("<2I", data, got[0] - LOAD + 0x800), (0x80011111, 0x80012222))

    def test_a_record_off_the_array_is_refused(self):
        with self.assertRaisesRegex(RuntimeError, "off the array"):
            sound.levels(executable(self.GAME + [("R1", ["RFSNDFX"], "R1SEQ.BSQ", 16)], apart=4), self.SHORTS)

    def test_a_level_naming_two_banks_or_none_is_refused(self):
        for stems in (["RFSNDFX", "MONK"], []):
            with self.assertRaisesRegex(RuntimeError, f"{len(stems)} candidates for the bank of level 5"):
                sound.levels(executable(self.GAME + [("R1", stems, "R1SEQ.BSQ", 16)]), self.SHORTS)

    def test_an_executable_naming_no_sequence_file_is_refused(self):
        for file in ("S1SEQ.BSX", "S1SEQ.BSQ1"):
            with self.assertRaisesRegex(RuntimeError, "no record names"):
                sound.levels(executable([("S1", ["OPTSNDFX"], file, 16)]), self.SHORTS)

    def test_a_record_in_another_levels_place_is_refused(self):
        with self.assertRaisesRegex(RuntimeError, "the record in place 1 is F2's"):
            sound.levels(executable([level for level in self.GAME if level]), self.SHORTS)
        with self.assertRaisesRegex(RuntimeError, "the record in place 5 is R6's"):
            sound.levels(executable(self.GAME + [("R6", ["RFENDER"], "R6SEQ.BSQ", 16)]), self.SHORTS)
        with self.assertRaisesRegex(RuntimeError, "the record in place 4 is F4's"):
            sound.levels(executable(self.GAME), {0: "S1", 2: "F2"})


def sequenced(game_key, names, strays=(), runs=1):
    """(an executable holding a table of sequences of the names given, as
    many times over as `runs` says, in a game's packing, each field of a
    record a number of its own, with a word naming each stray name away
    from the table and two a record's width apart naming the first name;
    where each table lies, and where the two words do)"""
    code, held, width = Assembly(LOAD, bytes(4)), {}, 20 if game_key == "AO" else 16
    for name in [*names, *strays]:
        held[name] = code.at + len(code.data)
        code.data += name.encode() + bytes(4 - len(name) % 4)
    pair = code.at + len(code.data)
    code.data += struct.pack("<I", held[names[0]]) + bytes(width - 4) + struct.pack("<I", held[names[0]]) + bytes(8)
    tables = []
    for _run in range(runs):
        tables.append(code.at + len(code.data))
        for k, name in enumerate(names):
            record = bytearray(width)
            struct.pack_into("<Ii", record, 0, held[name], -1000 - k)
            if game_key == "AO":
                struct.pack_into("<2HIh", record, 8, 0xFFF0 + k, 0x8000 + k, 0x80013000 + k, -1 - k)
            else:
                struct.pack_into("<bBhI", record, 8, -1 - k, 0xC8 + k, -9 - k, 0x80013000 + k)
            code.data += record
        code.data += bytes(16)
    code.data += struct.pack(f"<{len(strays)}I", *(held[name] for name in strays))
    head = bytearray(0x800)
    struct.pack_into("<I", head, 0x18, LOAD)
    return bytes(head + code.data), tables, pair


def bsq(*held):
    """a sequence file of the chunks given, each a tag, an id and a body, as
    the chunk walker reads one"""
    return b"".join(struct.pack("<IHHII", 16 + len(body), 0, 0, struct.unpack("<I", tag.encode())[0], rid) + body
                    for tag, rid, body in held) + struct.pack("<IHHII", 16, 0, 0, struct.unpack("<I", b"End!")[0], 0)


class Sequences(unittest.TestCase):
    NAMES = ["OHM.SEQ", "MI_10_1.SEQ", "GUN.SEQ"]

    def test_a_table_of_sequences_is_found_by_its_names_each_record_whole_in_each_games_packing(self):
        data, (at,), _pair = sequenced("AO", self.NAMES)
        self.assertEqual(sound.sequences(data, games.GAMES["AO"]["sequence_row"]), (at, [
            sound.Sequence(name="OHM.SEQ", id=-1000, block=0xFFF0, volume=0x8000, data=0x80013000, open=-1),
            sound.Sequence(name="MI_10_1.SEQ", id=-1001, block=0xFFF1, volume=0x8001, data=0x80013001, open=-2),
            sound.Sequence(name="GUN.SEQ", id=-1002, block=0xFFF2, volume=0x8002, data=0x80013002, open=-3)]))
        data, (at,), _pair = sequenced("AE", self.NAMES)
        self.assertEqual(sound.sequences(data, games.GAMES["AE"]["sequence_row"]), (at, [
            sound.Sequence(name="OHM.SEQ", id=-1000, block=-1, volume=-56, data=0x80013000, open=-9),
            sound.Sequence(name="MI_10_1.SEQ", id=-1001, block=-2, volume=-55, data=0x80013001, open=-10),
            sound.Sequence(name="GUN.SEQ", id=-1002, block=-3, volume=-54, data=0x80013002, open=-11)]))

    def test_the_table_is_the_longest_run_of_words_naming_a_sequence_file(self):
        data, (at,), _pair = sequenced("AO", self.NAMES, strays=["STRAY.SEQ"])
        found, held = sound.sequences(data, games.GAMES["AO"]["sequence_row"])
        self.assertEqual((found, [record.name for record in held]), (at, self.NAMES))
        data, _tables, pair = sequenced("AE", self.NAMES[:1])
        self.assertEqual(sound.sequences(data, games.GAMES["AE"]["sequence_row"])[0], pair,
                         "two words a record's width apart outrun a table of one")

    def test_an_executable_naming_no_sequence_file_or_two_tables_as_long_is_refused(self):
        for names, refusal in ((["OHM.SEX"], "no word of the executable names a sequence file"),
                               (["ohm.SEQ"], "no word of the executable names a sequence file"),
                               (["OHM.SEQS"], "no word of the executable names a sequence file")):
            with self.assertRaisesRegex(RuntimeError, refusal):
                sound.sequences(sequenced("AO", names)[0], games.GAMES["AO"]["sequence_row"])
        with self.assertRaisesRegex(RuntimeError, "2 candidates for the table of sequences, the longest run of records"):
            sound.sequences(sequenced("AE", self.NAMES, runs=2)[0], games.GAMES["AE"]["sequence_row"])

    def test_a_sequence_goes_by_the_hash_of_its_files_name(self):
        for name, hashed in (("OHM.SEQ", 927), ("MI_10_1.SEQ", 7351051), ("0AB.SEQ", 956), ("A0B.SEQ", 506),
                             ("ohm.seq", 927), ("ABCDEFGHIJ.SEQ", 56789012), ("OHMS", 9273), ("O", 9), ("", 0)):
            self.assertEqual(sound.seq_hash(name), hashed, name)

    def test_a_sequence_files_chunks_are_its_sequences_by_name(self):
        held = bsq(("Seq ", 927, b"pQES ohm"), ("Seq ", 7351051, b"pQES mines"))
        self.assertEqual(sound.chunks(held, self.NAMES + ["MI_10_1.SEQ"]),
                         {"OHM.SEQ": b"pQES ohm", "MI_10_1.SEQ": b"pQES mines"})
        self.assertEqual(sound.chunks(bsq(), self.NAMES), {})

    def test_a_sequence_is_held_by_the_files_of_the_levels_whose_files_hold_its_chunk(self):
        class Archive:
            def __init__(self, files):
                self.held = files
                self.files = list(files)

            def read(self, name):
                return self.held[name]
        levels = {0: Level("S1", "OPTSNDFX.VH", "OPTSNDFX.VB", "S1SEQ.BSQ", 16),
                  2: Level("F2", "F2SNDFX.VH", "F2SNDFX.VB", "F2SEQ.BSQ", 23),
                  4: Level("F4", "F2ENDER.VH", "F2ENDER.VB", "F2SEQ.BSQ", 32)}
        archives = {"S1": Archive({"S1SEQ.BSQ": bsq(("Seq ", 927, b"ohm"))}),
                    "F2": Archive({"F2SEQ.BSQ": bsq(("Seq ", 927, b"ohm"), ("Seq ", 7351051, b"mines")),
                                   "F2SNDFX.VH": b""}),
                    "F4": Archive({"F2SEQ.BSQ": bsq(("Seq ", 927, b"ohm"))})}
        self.assertEqual(sound.held(levels, archives, self.NAMES), {"MI_10_1.SEQ": ["F2SEQ.BSQ"],
                                                                    "OHM.SEQ": ["F2SEQ.BSQ", "S1SEQ.BSQ"]})
        for short, held in (("F4", {"F4SEQ.BSQ": bsq()}), ("F4", None)):
            lain = {**archives, short: Archive(held)} if held else {name: archives[name] for name in ("S1", "F2")}
            with self.assertRaisesRegex(RuntimeError, "F4's archive holds no F2SEQ.BSQ, the sequence file its record"):
                sound.held(levels, lain, self.NAMES)

    def test_a_chunk_of_another_tag_or_no_one_names_id_is_refused(self):
        for held, names, refusal in (
                (bsq(("Seq ", 927, b"x"), ("Anim", 927, b"y")), self.NAMES, "a chunk 'Anim' in a sequence file"),
                (bsq(("Seq ", 928, b"x")), self.NAMES, "0 candidates for the name of the sequence 928"),
                (bsq(("Seq ", 56, b"x")), ["AB.SEQ", "KB.SEQ"], "2 candidates for the name of the sequence 56")):
            with self.assertRaisesRegex(RuntimeError, refusal):
                sound.chunks(held, names)


HPP = """
enum class SligSpeak : s8 { eNone = -1, eHi_0 = 0 };
enum SoundEffect : u8
{
    Thud_0 = 0, // Gone_1 = 1,
    Empty_1 = 1,
    Bell_High_2 = 2,
    /* Gone_3 = 3,
    Gone_4 = 4, */
    Empty_3 = 3,
};
"""
CPP = """
const SfxDefinition sOtherEntries_560868[2] = {
    {0u, 25u, 60u, 127u, 0, 0},
    {0u, 25u, 62u, 127u, 0, 0}};

const SfxDefinition sSfxEntries_4CCA38[] = {
    {0, 27, 60, 50, -127, 127, 0},
    {0u, 0u, 0u, 0u, 0, 0}, // {9, 9, 9, 9, 9, 9},
    {0, 2, 64, 55, -64, 64, 0},
    {1, 39, 36, 90, 0x10, 1000}};
"""


class DecompRows(unittest.TestCase):
    def rows(self, hpp=HPP, cpp=CPP):
        return sound.effect_rows(hpp, cpp, "SoundEffect", "sSfxEntries")

    def test_a_row_takes_its_enumerators_word_and_its_six_numbers(self):
        self.assertEqual([list(row.items()) for row in self.rows()], [
            [("name", "Thud"), ("block", 0), ("program", 27), ("note", 60), ("volume", 50), ("pitch_min", -127),
             ("pitch_max", 127)],
            [("name", "Empty"), ("block", 0), ("program", 0), ("note", 0), ("volume", 0), ("pitch_min", 0),
             ("pitch_max", 0)],
            [("name", "Bell_High"), ("block", 0), ("program", 2), ("note", 64), ("volume", 55), ("pitch_min", -64),
             ("pitch_max", 64)],
            [("name", "Empty"), ("block", 1), ("program", 39), ("note", 36), ("volume", 90), ("pitch_min", 16),
             ("pitch_max", 1000)],
        ])

    def test_an_enumerator_not_numbered_by_its_place_is_refused(self):
        for line in ("Bell_High_3 = 2,", "Bell_High_2 = 3,", "Bell_High_3 = 3,"):
            with self.assertRaisesRegex(RuntimeError, "SoundEffect's Bell_High_[23] is not numbered by its place, 2"):
                self.rows(hpp=HPP.replace("Bell_High_2 = 2,", line))

    def test_an_enum_and_a_table_of_different_lengths_are_refused(self):
        with self.assertRaisesRegex(RuntimeError, "SoundEffect numbers 3 effects and sSfxEntries holds 4"):
            self.rows(hpp=HPP.replace("    Empty_3 = 3,\n", ""))
        with self.assertRaisesRegex(RuntimeError, "SoundEffect numbers 3 effects and sSfxEntries holds 4"):
            self.rows(hpp=HPP.replace("Empty_3 = 3", "Empty = 3"))

    def test_a_row_that_is_not_six_numbers_and_padding_is_refused(self):
        for row in ("{0, 2, 64, 55, -64, 64, 1}", "{0, 2, 64, 55, -64}"):
            with self.assertRaisesRegex(RuntimeError, "sSfxEntries's row 2 is no effect's"):
                self.rows(cpp=CPP.replace("{0, 2, 64, 55, -64, 64, 0}", row))


class DiscRows(unittest.TestCase):
    KNOWN = [Effect("Thud", 0, 27, 60, 50, -127, 127), Effect("Empty", 0, 9, 62, 90, 0, 0),
             Effect("Empty", 0, 9, 62, 90, 0, 0), Effect("Bell", 0, 2, 64, 55, -64, 64),
             Effect("Shot", 1, 39, 36, 90, 16, 1000)]

    def blob(self, fmt, rows, before=b"\x07" * 6, after=b"\x07" * 5):
        return before + b"".join(struct.pack(fmt, *row[1:]) for row in rows) + after

    def test_a_table_is_found_where_its_rows_lie_in_either_games_packing(self):
        for game_key, width in (("AO", 20), ("AE", 8)):
            fmt = games.GAMES[game_key]["effect_row"]
            self.assertEqual(struct.calcsize(fmt), width)
            self.assertEqual(sound.table(self.blob(fmt, self.KNOWN), self.KNOWN, fmt), self.KNOWN)

    def test_rows_lying_apart_from_their_table_do_not_hide_it(self):
        fmt = games.GAMES["AE"]["effect_row"]
        apart = b"".join(struct.pack(fmt, *self.KNOWN[place][1:]) for place in (4, 3, 0))
        self.assertEqual(sound.table(self.blob(fmt, self.KNOWN, before=apart), self.KNOWN, fmt), self.KNOWN)

    def test_each_games_packing_is_a_rows_bytes_on_its_disc(self):
        row = Effect("Thud", 1, 27, 60, 50, -127, 127)
        packed = {"AO": "01000000 1b000000 3c000000 3200 81ff 7f00 0000", "AE": "01 1b 3c 32 81ff 7f00"}
        for game_key, raw in packed.items():
            fmt = games.GAMES[game_key]["effect_row"]
            self.assertEqual(sound.table(bytes.fromhex(raw), [row], fmt), [row])

    def test_a_row_the_disc_holds_otherwise_is_the_discs_under_the_decomps_name(self):
        for game_key in ("AO", "AE"):
            fmt = games.GAMES[game_key]["effect_row"]
            for name in Effect._fields[1:]:
                held = list(self.KNOWN)
                held[3] = held[3]._replace(**{name: 3})
                self.assertEqual(sound.table(self.blob(fmt, held), self.KNOWN, fmt), held, f"{game_key} {name}")

    def test_a_table_is_believed_only_where_more_than_half_its_rows_lie(self):
        fmt = games.GAMES["AE"]["effect_row"]
        most = [self.KNOWN[0], Effect("Empty", 0, 1, 2, 3, 4, 5), self.KNOWN[2], Effect("Bell", 0, 1, 2, 3, 4, 5),
                self.KNOWN[4]]
        self.assertEqual(sound.table(self.blob(fmt, most), self.KNOWN, fmt), most)
        half = [self.KNOWN[0], most[1], most[1], self.KNOWN[3]]
        with self.assertRaisesRegex(RuntimeError, "0 candidates for a table of effects"):
            sound.table(self.blob(fmt, half), self.KNOWN[:4], fmt)

    def test_a_table_held_twice_is_refused(self):
        fmt = games.GAMES["AE"]["effect_row"]
        twice = self.blob(fmt, self.KNOWN) + self.blob(fmt, self.KNOWN)
        with self.assertRaisesRegex(RuntimeError, "2 candidates for a table of effects"):
            sound.table(twice, self.KNOWN, fmt)

    def test_a_table_running_off_either_end_of_the_blob_is_none(self):
        fmt = games.GAMES["AE"]["effect_row"]
        for blob in (self.blob(fmt, self.KNOWN[1:], before=b""), self.blob(fmt, self.KNOWN[:4], after=b"\x07" * 7)):
            with self.assertRaisesRegex(RuntimeError, "0 candidates for a table of effects"):
                sound.table(blob, self.KNOWN, fmt)

    def test_an_effect_goes_by_its_word(self):
        rows = self.KNOWN + [Effect("Bells", 0, 2, 65, 55, 0, 0)]
        self.assertEqual(sound.effect(rows, "Bell"), Effect("Bell", 0, 2, 64, 55, -64, 64))
        with self.assertRaisesRegex(RuntimeError, "2 candidates for the effect Empty"):
            sound.effect(self.KNOWN, "Empty")
        with self.assertRaisesRegex(RuntimeError, "0 candidates for the effect Gong"):
            sound.effect(self.KNOWN, "Gong")


CLASS_HPP = """
enum class MudSounds : s16 { eNone = -1, eEmpty_0 = 0, eHello_1 = 1, /* eGone_2 = 2, */ eWait_3 = 3, eBye_9 = 9 };
"""
CLASS_CPP = """
SfxDefinition sOtherList_4C6000[2] = {{0, 9, 9, 9, 0, 0, 0}, {0, 9, 9, 9, 0, 0, 0}};
SfxDefinition sSFXList_4C6638[6] = {
    {0, 3, 69, 60, -1, 1, 0},
    {0, 3, 70, 60, -1, 1, 0}, // {7, 7, 7, 7, 7, 7, 7},
    {0, 4, 36, 50, -127, 0, 0},
    {0u, 62, 60, 127u, 0, 0},
    {0, 5, 61, 0x76, -1, 1, 0},
    {0, 62, 62, 127, 0, 0, 0},
};
"""


class DecompClassRows(unittest.TestCase):
    def test_a_class_takes_its_slice_of_an_array_each_row_under_the_word_numbering_its_place(self):
        whole = sound.class_rows(CLASS_CPP, "sSFXList_4C6638", 0, None)
        self.assertEqual([Effect(**row) for row in whole], [
            Effect(None, 0, 3, 69, 60, -1, 1), Effect(None, 0, 3, 70, 60, -1, 1), Effect(None, 0, 4, 36, 50, -127, 0),
            Effect(None, 0, 62, 60, 127, 0, 0), Effect(None, 0, 5, 61, 118, -1, 1), Effect(None, 0, 62, 62, 127, 0, 0)])
        voice = sound.class_rows(CLASS_CPP, "sSFXList_4C6638", 2, None, CLASS_HPP, "MudSounds")
        self.assertEqual([row["name"] for row in voice], ["eEmpty", "eHello", None, "eWait"])
        self.assertEqual(voice[0], {**whole[2], "name": "eEmpty"}, "numbered from the slice's first row")
        self.assertEqual(sound.class_rows(CLASS_CPP, "sSFXList_4C6638", 0, 2), whole[:2])

    def test_an_array_or_an_enum_the_source_lacks_and_a_row_no_effects_are_refused(self):
        with self.assertRaisesRegex(RuntimeError, "no array sSFXList_4C9999"):
            sound.class_rows(CLASS_CPP, "sSFXList_4C9999", 0, None)
        with self.assertRaisesRegex(RuntimeError, "no enum SligSpeak"):
            sound.class_rows(CLASS_CPP, "sSFXList_4C6638", 0, None, CLASS_HPP, "SligSpeak")
        with self.assertRaisesRegex(RuntimeError, "MudSounds's eWait_3 is not numbered by its place, 4"):
            sound.class_rows(CLASS_CPP, "sSFXList_4C6638", 0, None, CLASS_HPP.replace("eWait_3 = 3", "eWait_3 = 4"),
                             "MudSounds")
        for row in ("{0, 4, 36, 50, -127, 0, 1}", "{0, 4, 36, 50, -127}"):
            with self.assertRaisesRegex(RuntimeError, "sSFXList_4C6638's row 2 is no effect's"):
                sound.class_rows(CLASS_CPP.replace("{0, 4, 36, 50, -127, 0, 0}", row), "sSFXList_4C6638", 0, None)


OVERLAYS, T0 = 0x800A0000, 8
FMT = games.GAMES["AO"]["effect_row"]
MOVE = [Effect("eStep", 0, 3, 69, 60, -1, 1), Effect(None, 0, 3, 70, 60, -1, 1), Effect("eSlide", 0, 4, 36, 50, -127, 0),
        Effect(None, 0, 4, 37, 50, -127, 0)]
VOICE = [Effect("eHello", 0, 62, 60, 127, 0, 0), Effect("eWait", 0, 62, 61, 127, 0, 0),
         Effect("eBye", 0, 62, 62, 127, 0, 0), Effect("ePad", 0, 0, 0, 0, 0, 0)]
SLIG = [Effect("eHi", 0, 1, 58, 40, -256, -256), Effect("eStay", 0, 1, 59, 60, 0, 0), Effect(None, 0, 1, 60, 60, 0, 0)]
KNOWN = {"move": MOVE, "voice": VOICE, "slig": SLIG}
EFFECTS = [Effect("Bullet", 0, 0, 66, 75, 0, 0), Effect("Bell", 0, 2, 64, 55, -64, 64)]


def andi(rt, rs, value): return 12 << 26 | rs << 21 | rt << 16 | value & 0xFFFF
def jr(rs): return rs << 21 | 8


def packed(rows):
    return b"".join(struct.pack(FMT, *row[1:]) for row in rows)


def indexed(reg, base, arg, after=False):
    """the words that leave in a register a table's address plus twenty times
    the low byte of an argument, the address the sum's first term or its second"""
    return (andi(T0, arg, 0xFF), sll(reg, T0, 2), addu(reg, reg, T0), sll(reg, reg, 2), *named(AT, base),
            addu(reg, reg, AT) if after else addu(reg, AT, reg))


def switch(table, *cases):
    """a jump through a table of the routine's own addresses that the low
    byte of its first argument indexes, to each case, and on from each"""
    held = [andi(T0, A0, 0xFF), sll(T0, T0, 2), lui(AT, (table + 0x8000) >> 16), addu(AT, AT, T0), lw(T0, table, AT),
            NOP, jr(T0), NOP]
    for k, case in enumerate(cases):
        held += [f"case{k}", *case, (ZERO, "join"), NOP]
    return [*held, "join"]


def half(reg, at):
    return lui(AT, (at + 0x8000) >> 16), lhu(reg, at, AT)


def classed(voice=VOICE[:3], steps=MOVE, apart=False, twice=False):
    """(an executable's bytes, what the reader is to find): the table of
    effects with the game's call that indexes it; a movement table and a voice
    table after it, then a half an unrelated routine loads two bytes past the
    voice's; the players; the voice's routine, indexing its table by its first
    argument and loading a field of its own third row; the movement's, taking
    its first argument through a switch, indexing its table by a roll and
    handing the voice's second row whole, a field of which it loads; a routine
    that reads the movement's first row by an index; one that loads a table
    of words by its argument that is no switch, and one that switches on it,
    each indexing the movement's table, the first by a roll and the second by
    what it loads. Where `apart` the movement's indexes the voice's table too,
    and where `twice` the voice's indexes its own by its third argument too."""
    code = Assembly(LOAD, bytes(16))
    effects = code.at + len(code.data)
    code.data += packed(EFFECTS)
    moving = code.at + len(code.data)
    code.data += packed(steps)
    voice_at = code.at + len(code.data)
    code.data += packed(voice) + bytes(4)
    after, jumps = voice_at + 20 * len(voice) + 2, code.at + len(code.data)
    code.data += bytes(16)
    mono, stereo, roll = code.emit(JR_RA, NOP), code.emit(JR_RA, NOP), code.emit(JR_RA, NOP)
    called = code.emit(*routine(*indexed(A0, effects, A0), jal(mono), NOP))
    speak = code.emit(*routine(move(S1, A2), *indexed(A0, voice_at, A0), jal(mono), NOP, *half(A1, voice_at + 52),
                               *((*indexed(A0, voice_at, S1), jal(mono), NOP) if twice else ())))
    step = routine(*switch(jumps, (jal(roll), NOP), (jal(roll), NOP)), sll(V0, V0, 2), *named(AT, moving),
                   addu(A0, AT, V0), jal(mono), NOP,
                   *((*named(AT, voice_at), addu(A0, AT, V0), jal(mono), NOP) if apart else ()),
                   *named(A0, voice_at + 20), jal(mono), NOP, *half(V0, voice_at + 32))
    walk = code.emit(*step)
    struct.pack_into("<2I", code.data, jumps - code.at, *(walk + 4 * at for at, w in enumerate(step) if w == jal(roll)))
    code.emit(*routine(lui(AT, (moving + 12 + 0x8000) >> 16), addu(AT, AT, A0), lhu(V0, moving + 12, AT),
                       *half(V0, after)))
    code.emit(*routine(andi(T0, A0, 0xFF), sll(T0, T0, 2), lui(AT, (effects + 0x8000) >> 16), addu(AT, AT, T0),
                       lw(T0, effects, AT), jal(roll), NOP, sll(V0, V0, 2), *named(AT, moving), addu(A0, AT, V0),
                       jal(mono), NOP))
    shut = routine(*switch(jumps + 8, (ori(V0, ZERO, 1),), (ori(V0, ZERO, 2),)), *half(V0, effects), sll(V0, V0, 2),
                   *named(AT, moving), addu(A0, AT, V0), jal(mono), NOP)
    held = code.emit(*shut)
    struct.pack_into("<2I", code.data, jumps + 8 - code.at,
                     *(held + 4 * at for at, w in enumerate(shut) if w in (ori(V0, ZERO, 1), ori(V0, ZERO, 2))))
    head = bytearray(0x800)
    struct.pack_into("<I", head, 0x18, LOAD)
    return bytes(head + code.data), dict(effects=effects, move=moving, voice=voice_at, mono=mono, stereo=stereo,
                                         called=called, speak=speak, walk=walk)


def slig(found, rows=SLIG, reader=False, speaks=False):
    """an overlay of a class whose routine indexes its table, the overlay's
    last data, by its second argument, the table's address the sum's second
    term; where `reader` a routine that indexes the table by a field of its
    first argument and builds its address, and where `speaks` one that
    indexes the executable's voice table by its first argument"""
    def words(at):
        held = routine(*indexed(A0, at, A1, after=True), jal(found["stereo"]), NOP)
        if reader:
            held += routine(lhu(T0, 0x20, A0), sll(T0, T0, 3), *named(V0, at), addu(A0, V0, T0), jal(found["stereo"]),
                            NOP)
        return held + (routine(*indexed(A0, found["voice"], A0), jal(found["mono"]), NOP) if speaks else [])
    at = OVERLAYS + 16 + 4 * len(words(0))
    return bytes(16) + struct.pack(f"<{len(words(at))}I", *words(at)) + packed(rows)


def units(exe, *blobs):
    out = {"EXE": Unit("EXE", Image(exe))}
    for name, blob in blobs:
        out[name] = Unit(name, Image(blob, OVERLAYS), out["EXE"])
    return out


class ClassTables(unittest.TestCase):
    def read(self, exe, found, *blobs, known=KNOWN):
        return sound.classes(units(exe, *blobs), {found["mono"], found["stereo"]}, found["effects"], FMT, known)

    def test_a_table_is_found_where_its_routine_indexes_it_and_runs_to_the_next_address_named(self):
        exe, found = classed()
        blob = slig(found)
        got = self.read(exe, found, ("D1.OVL", blob), ("F1.OVL", blob))
        self.assertEqual(sorted(got), ["move", "slig", "voice"])
        self.assertEqual(got["move"], Class(MOVE, {("EXE", found["move"])}, {("EXE", found["walk"]): 0}))
        self.assertEqual(got["voice"], Class(VOICE[:3], {("EXE", found["voice"])}, {("EXE", found["speak"]): 0}))
        slig_at = OVERLAYS + len(blob) - 60
        self.assertEqual(got["slig"].rows, SLIG, "an overlay's last table runs to its end")
        self.assertEqual(got["slig"].copies, {("D1.OVL", slig_at), ("F1.OVL", slig_at)})
        self.assertEqual(set(got["slig"].routines.values()), {1})

    def test_each_exception_holds_a_table_to_its_length(self):
        exe, found = classed()
        unit, voice = units(exe)["EXE"], found["voice"]
        own, whole = {found["speak"]}, {voice + 20}
        self.assertEqual(sound._length(unit, voice, own, whole, 20), 3)
        self.assertEqual(sound._length(unit, voice, set(), whole, 20), 2, "a field its own routine loads")
        self.assertEqual(sound._length(unit, voice, own, set(), 20), 1, "a row another class's routine hands whole")
        self.assertEqual(sound._length(unit, found["move"], {found["walk"]}, whole, 20), 4,
                         "a field of its first row, which a routine reads by an index")
        self.assertEqual(sound._length(unit, found["move"], set(), whole, 20), 4, "up to the next table")

    def test_a_row_the_disc_holds_otherwise_is_the_discs_under_the_decomps_name(self):
        exe, found = classed(voice=[VOICE[0], VOICE[1]._replace(note=1), VOICE[2]])
        got = self.read(exe, found, ("D1.OVL", slig(found)))
        self.assertEqual(got["voice"].rows, [VOICE[0], VOICE[1]._replace(note=1), VOICE[2]])
        exe, found = classed(voice=[VOICE[0], VOICE[1]._replace(note=1), VOICE[2]._replace(note=2)])
        with self.assertRaisesRegex(RuntimeError, "0 candidates for the class whose decomp rows the table at EXE "
                                                  f"{found['voice']:#x} holds"):
            self.read(exe, found, ("D1.OVL", slig(found)))

    def test_a_routine_that_indexes_by_what_it_loads_is_no_classs(self):
        exe, found = classed()
        got = self.read(exe, found, ("D1.OVL", slig(found, reader=True)))
        self.assertEqual(len(got["slig"].routines), 1)
        self.assertEqual(got["slig"].rows, SLIG)

    def test_a_table_of_the_executables_is_its_wherever_the_routine_indexing_it_lies(self):
        exe, found = classed()
        got = self.read(exe, found, ("D1.OVL", slig(found, speaks=True)))
        self.assertEqual(got["voice"].copies, {("EXE", found["voice"])})
        self.assertEqual(sorted(name for name, _entry in got["voice"].routines), ["D1.OVL", "EXE"])

    def test_a_table_half_of_whose_rows_are_a_classs_is_none(self):
        exe, found = classed(steps=[MOVE[0], MOVE[1]._replace(note=1), MOVE[2]._replace(note=2), MOVE[3]])
        with self.assertRaisesRegex(RuntimeError, "0 candidates for the class whose decomp rows the table at EXE "
                                                  f"{found['move']:#x} holds"):
            self.read(exe, found, ("D1.OVL", slig(found)))

    def test_copies_that_differ_are_refused(self):
        exe, found = classed()
        other = slig(found, rows=[SLIG[0], SLIG[1]._replace(volume=61), SLIG[2]])
        at = OVERLAYS + len(other) - 60
        with self.assertRaisesRegex(RuntimeError, f"the table of slig at F1.OVL {at:#x} is not the one at D1.OVL"):
            self.read(exe, found, ("D1.OVL", slig(found)), ("F1.OVL", other))

    def test_a_class_no_routine_indexes_and_a_table_no_class_holds_are_refused(self):
        exe, found = classed()
        with self.assertRaisesRegex(RuntimeError, "no routine indexes the table of slig"):
            self.read(exe, found)
        with self.assertRaisesRegex(RuntimeError, "0 candidates for the class whose decomp rows the table at D1.OVL"):
            self.read(exe, found, ("D1.OVL", slig(found)), known={"move": MOVE, "voice": VOICE})

    def test_a_routine_indexing_two_tables_or_by_two_arguments_is_refused(self):
        exe, found = classed(apart=True)
        with self.assertRaisesRegex(RuntimeError, f"EXE: the routine at {found['walk']:#x} indexes 2 tables by \\[0\\]"):
            self.read(exe, found, ("D1.OVL", slig(found)))
        exe, found = classed(twice=True)
        with self.assertRaisesRegex(RuntimeError, f"EXE: the routine at {found['speak']:#x} indexes 1 tables by "
                                                  "\\[0, 2\\]"):
            self.read(exe, found, ("D1.OVL", slig(found)))

    def test_a_row_past_a_tables_length_is_refused(self):
        exe, found = classed()
        got = self.read(exe, found, ("D1.OVL", slig(found)))
        self.assertEqual(sound.class_row(got, "voice", 2), VOICE[2])
        for place in (3, -1):
            with self.assertRaisesRegex(RuntimeError, f"no row {place} of voice, whose table holds 3"):
                sound.class_row(got, "voice", place)


class CachedRows(unittest.TestCase):
    TABLES = {"AO": ["SoundEffect", "move", "voice", "sligmove", "sligspeak", "slog", "scrab", "paramite", "elum"],
              "AE": ["SoundEffect", "move", "voice", "sligmove", "sligspeak", "slog", "scrab", "paramite", "fleech",
                     "glukstep", "glukspeak"]}

    def test_the_caches_load_as_effects_under_their_tables_name(self):
        rows = {game_key: sound.load_effects(game_key, games.GAMES[game_key]) for game_key in ("AO", "AE")}
        self.assertEqual({game_key: list(tables) for game_key, tables in rows.items()}, self.TABLES)
        self.assertEqual([len(tables["SoundEffect"]) for tables in rows.values()], [113, 122])
        fly = Effect("HintFly", 0, 27, 60, 50, -127, 127)
        self.assertEqual(sound.effect(rows["AO"]["SoundEffect"], "HintFly"), fly)
        self.assertEqual(rows["AO"]["SoundEffect"].index(fly), 60)
        self.assertEqual(rows["AE"]["SoundEffect"][5], Effect("SligShoot", 0, 39, 60, 127, -1, 1))
        self.assertEqual({game_key: {name: len(held) for name, held in tables.items() if name != "SoundEffect"}
                          for game_key, tables in rows.items()},
                         {"AO": {"move": 30, "voice": 19, "sligmove": 6, "sligspeak": 13, "slog": 20, "scrab": 9,
                                 "paramite": 9, "elum": 12},
                          "AE": {"move": 30, "voice": 41, "sligmove": 17, "sligspeak": 21, "slog": 19, "scrab": 9,
                                 "paramite": 12, "fleech": 20, "glukstep": 3, "glukspeak": 15}})
        self.assertEqual(rows["AO"]["voice"][3], Effect("eHello", 0, 59, 60, 127, 0, 0))
        self.assertEqual(rows["AE"]["sligmove"][8], Effect("eThrowGrenade", 0, 39, 60, 110, -1000, -950))

    def test_the_curated_file_names_each_row_of_a_class_the_decomp_names_none_of_or_leaves_it_unnamed(self):
        named = json.loads(sound.NAMES.read_text())
        self.assertEqual(list(named), ["AO", "AE"])
        for game_key, tables in named.items():
            raw = json.loads((sound.HERE / "data" / games.GAMES[game_key]["effects_cache"]).read_text())
            self.assertEqual(sorted(tables), sorted(short for short, held in sound.CLASSES[game_key].items()
                                                    if held[5] is None), game_key)
            for short, words in tables.items():
                self.assertEqual(len(words), len(raw[short]), f"{game_key} {short}")
                self.assertTrue(all(row["name"] is None for row in raw[short]), f"{game_key} {short}")
                for word in words:
                    self.assertTrue(word is None or (isinstance(word, str) and word.isidentifier()),
                                    f"{game_key} {short} {word!r}")
        loaded = sound.load_effects("AE", games.GAMES["AE"])
        self.assertEqual([row.name for row in loaded["glukstep"]], named["AE"]["glukstep"])
        with mock.patch.object(sound, "NAMES", mock.Mock(read_text=lambda: json.dumps(
                {"AE": {**named["AE"], "glukstep": ["M_Walk"]}}))):
            with self.assertRaisesRegex(RuntimeError, "1 words for the 3 rows of AE's glukstep"):
                sound.load_effects("AE", games.GAMES["AE"])

    def test_oddysees_slog_rows_go_by_exoddus_s_words_for_the_same_sounds(self):
        named = json.loads(sound.NAMES.read_text())["AO"]["slog"]
        ao, ae = (json.loads((sound.HERE / "data" / games.GAMES[key]["effects_cache"]).read_text())["slog"]
                  for key in ("AO", "AE"))
        heard = lambda row: (row["note"], row["volume"])  # noqa: E731
        for place, (word, row) in enumerate(zip(named, ao)):
            there = ae[place] if place < len(ae) else None
            if there and (row["program"], *heard(row)) == (there["program"], *heard(there)):
                self.assertEqual(word, there["name"], f"row {place}, which Exoddus's row at its place repeats")
            elif word is not None:
                self.assertTrue(word in {other["name"] for other in ae if heard(other) == heard(row)} or
                                place in range(17, 20) and word == named[16],
                                f"row {place}, by a sound of Exoddus's or as the first its running step rolls among")
        self.assertEqual([place for place, word in enumerate(named) if word is None], [12, 14],
                         "the two rows no moment of the decomp's plays and none repeats in every number")


if __name__ == "__main__":
    unittest.main()
