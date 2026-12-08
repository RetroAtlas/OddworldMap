"""The emit of a game's sound over banks, rows, levels, a map, a census and a
site made up by hand: what a row keys and what is refused of it, which objects
stand under which bank, the index and the banks' files, the paths the console
builds none of a type on, what a document names, the catalogue as it is read
and the committed index. Stdlib only, no disc."""

import hashlib
import json
import math
import struct
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

from madeup import (BANK, BARE, FLY, GAME, HUM, LOW, ONCE, ONE, PRESET, THREE, TWO, banked, body,  # noqa: E402
                    census, mapped, name, placed, programmed, toned, toned_bank)
from oddmap import games, published, sequencer, sound, sounds, spu, voice  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from oddmap.paths import HERE, SITE  # noqa: E402


class Keyed(unittest.TestCase):
    def test_every_pitch_a_call_of_the_shipped_catalogue_hands_its_player_is_one_the_emit_reads(self):
        cards = json.loads((SITE / "soundcards.json").read_text())
        for game, kinds in cards.items():
            for kind, held in kinds.items():
                for entry in held["sounds"]:
                    for call in entry["calls"]:
                        with self.subTest(game=game, kind=kind, entry=entry["id"], call=call["call"]):
                            self.assertTrue(all(isinstance(p, int) for p in sounds.handed(call.get("pitch"))))
        self.assertEqual(list(sounds.handed({"from": [800, 1000], "up": 100})), list(range(800, 1101)))

    def test_a_row_keys_the_tones_whose_range_holds_its_note_in_their_order_each_with_its_body(self):
        for game in voice.BUILDS:
            with self.subTest(game=game):
                self.assertEqual(sounds.keyed(game, HUM, BANK), [(FLY, THREE), (LOW, TWO)])
                self.assertEqual(sounds.keyed(game, HUM._replace(note=54), BANK), [(FLY, THREE)])
                self.assertEqual(sounds.keyed(game, HUM._replace(note=60), BANK), [(LOW, TWO)])
                self.assertEqual(sounds.keyed(game, ONCE, BANK), [(BANK.tones[5][0], ONE)])
                self.assertEqual(sounds.keyed(game, ONCE._replace(note=61), BANK), [])
                self.assertEqual(sounds.keyed(game, HUM._replace(program=3), BANK), [])

    def test_a_row_of_another_block_program_or_note_than_a_port_knows_is_refused(self):
        for game in voice.BUILDS:
            for row, said in ((HUM._replace(block=1), "a row of block 1"), (HUM._replace(block=-1), "a row of block -1"),
                              (HUM._replace(program=128), "program 128"), (HUM._replace(program=-1), "program -1"),
                              (HUM._replace(note=128), "note 128"), (HUM._replace(note=-1), "note -1")):
                with self.subTest(game=game, row=row), self.assertRaisesRegex(ValueError, said):
                    sounds.keyed(game, row, BANK)
            self.assertEqual(len(sounds.keyed(game, HUM._replace(program=127, note=127), BANK)), 0)

    def test_a_pitch_whose_roll_takes_two_bytes_of_the_dice_reads_the_table_as_far_under_its_low_end_as_its_span(self):
        edge = toned(BANK, 5, centre=120)
        for game in voice.BUILDS:
            for low, high in ((-128, 127), (127, -128), (0, 255), (0, 0)):
                self.assertEqual(len(sounds.keyed(game, HUM._replace(pitch_min=low, pitch_max=high), BANK)), 2)
            for low, high in ((0, 255), (255, 0)):
                self.assertEqual(len(sounds.keyed(game, ONCE._replace(pitch_min=low, pitch_max=high), edge)), 1)
            for low, high, under in ((0, 256, -33), (256, 0, -33), (100, 356, -20)):
                with self.subTest(game=game, low=low, high=high), \
                        self.assertRaisesRegex(ValueError, f"a pitch read {under} halves off its table"):
                    sounds.keyed(game, ONCE._replace(pitch_min=low, pitch_max=high), edge)

    def test_a_bank_or_a_program_that_lowers_or_pans_a_voice_is_refused_where_the_row_keys_a_tone(self):
        quiet = BANK._replace(header=BANK.header._replace(volume=126))
        for game in voice.BUILDS:
            for bank, said in ((quiet, "a bank of volume 126"),
                               (programmed(BANK, 2, volume=100), "a program of volume 100"),
                               (programmed(BANK, 2, pan=63), "pan 63")):
                with self.subTest(game=game, said=said), self.assertRaisesRegex(ValueError, said):
                    sounds.keyed(game, HUM, bank)
                self.assertEqual(sounds.keyed(game, HUM._replace(program=3), bank), [])
            self.assertEqual(len(sounds.keyed(game, ONCE, programmed(BANK, 2, volume=100, pan=0))), 1)

    def test_a_tone_of_a_volume_or_a_pan_past_the_most_is_refused(self):
        for game in voice.BUILDS:
            for fields in (dict(volume=128), dict(pan=128)):
                with self.subTest(game=game, fields=fields), \
                        self.assertRaisesRegex(ValueError, "past the most of either"):
                    sounds.keyed(game, HUM, toned(BANK, 2, **fields))
            self.assertEqual(len(sounds.keyed(game, HUM, toned(BANK, 2, volume=127, pan=127))), 2)
            self.assertEqual(len(sounds.keyed(game, HUM._replace(note=60), toned(BANK, 2, volume=128))), 1)

    def test_a_pitch_that_reads_off_the_table_at_the_row_s_note_or_in_its_range_is_refused(self):
        edge = toned(BANK, 5, centre=120)
        for game in voice.BUILDS:
            with self.subTest(game=game):
                with self.assertRaisesRegex(ValueError, "a pitch read -80 halves off its table"):
                    sounds.keyed(game, ONCE, toned(BANK, 5, centre=125))
                self.assertEqual(len(sounds.keyed(game, ONCE, edge)), 1)
                self.assertEqual(len(sounds.keyed(game, ONCE._replace(pitch_max=5), edge)), 1)
                for low, high in ((-1, 0), (0, -1), (-200, -1)):
                    with self.assertRaisesRegex(ValueError, "halves off its table"):
                        sounds.keyed(game, ONCE._replace(pitch_min=low, pitch_max=high), edge)
                with self.assertRaisesRegex(ValueError, "a pitch read -15 halves off its table"):
                    sounds.keyed(game, ONCE._replace(pitch_min=127, pitch_max=127),
                                 toned(BANK, 5, centre=121, shift=8))
        self.assertEqual(len(sounds.keyed("AO", ONCE, toned(BANK, 5, centre=132))), 1)
        past = toned(BANK, 5, centre=62, shift=255)
        self.assertEqual(len(sounds.keyed("AO", ONCE, past)), 1)
        self.assertEqual(len(sounds.keyed("AO", ONCE._replace(pitch_min=128, pitch_max=128), past)), 1)
        for low, high in ((0, 1), (1, 0), (-5, 1), (0, 128)):
            with self.subTest(low=low, high=high), self.assertRaisesRegex(ValueError, "a pitch read 192 halves off"):
                sounds.keyed("AO", ONCE._replace(pitch_min=low, pitch_max=high), past)

    def test_what_the_model_of_the_voice_refuses_is_refused(self):
        for game in voice.BUILDS:
            with self.subTest(game=game):
                with self.assertRaisesRegex(ValueError, "a tone of noise"):
                    sounds.keyed(game, HUM, toned(BANK, 2, body=255))
                with self.assertRaisesRegex(ValueError, "a tone of body 4 in a bank of 3"):
                    sounds.keyed(game, HUM, toned(BANK, 2, body=4))
                with self.assertRaisesRegex(ValueError, "a program counting 17 tones"):
                    sounds.keyed(game, HUM, programmed(BANK, 2, tones=17))

    def test_a_row_is_keyed_as_its_game_s_build_of_the_library_keys_it(self):
        many = programmed(BANK, 2, tones=255)
        self.assertEqual(sounds.keyed("AE", HUM, many), [])
        with self.assertRaisesRegex(ValueError, "a program counting 255 tones"):
            sounds.keyed("AO", HUM, many)
        high = toned(BANK, 5, centre=133, shift=128)
        with self.assertRaisesRegex(ValueError, "a tone of priority 0, centre 133 and shift 128"):
            sounds.keyed("AE", ONCE, high)
        with self.assertRaisesRegex(ValueError, "a pitch read -1 halves off its table"):
            sounds.keyed("AO", ONCE, high)
        with self.assertRaisesRegex(ValueError, "ZZ's is no build of the library the model knows"):
            sounds.keyed("ZZ", HUM, BANK)

    def test_a_byte_of_a_tone_that_a_game_s_build_reads_signed_is_refused_past_the_most_in_that_game_alone(self):
        top = ONCE._replace(note=127)
        for fields in (dict(priority=128), dict(centre=128), dict(shift=128), dict(priority=255),
                       dict(priority=200, centre=133, shift=249)):
            bank = toned(BANK, 5, key_max=127, **fields)
            with self.subTest(fields=fields), self.assertRaisesRegex(ValueError, "reads one past 127 as a number under"):
                sounds.keyed("AE", top, bank)
            self.assertEqual(len(sounds.keyed("AO", top, bank)), 1, fields)
        for game in ("AE", "AO"):
            self.assertEqual(len(sounds.keyed(game, top, toned(BANK, 5, key_max=127, priority=127, centre=127,
                                                                shift=127))), 1)
        self.assertEqual(len(sounds.keyed("AE", HUM._replace(note=60), toned(BANK, 2, priority=200))), 1)

    def test_a_body_the_spu_s_model_cannot_play_is_refused(self):
        for game in voice.BUILDS:
            for held, said in ((body(0, 0), "a body with no end"), (body(0, 3), "goes round to no block of its own"),
                               (body(0, 9), "a block flagged 0x9"),
                               (ONE + bytes(8), "a body of 72 bytes, which is no whole"), (b"", "a body with no end")):
                with self.subTest(game=game, said=said), self.assertRaisesRegex(ValueError, said):
                    sounds.keyed(game, ONCE, BANK._replace(bodies=[b"", held, TWO, THREE]))
            played = BANK._replace(bodies=[b"", body(4, 3), TWO, THREE])
            self.assertEqual(sounds.keyed(game, ONCE, played)[0][1], body(4, 3))


class Around(unittest.TestCase):
    """a pitch read off the pitch table, at the word the executable holds there"""

    def test_a_tone_read_off_the_table_keys_at_the_word_given_there_and_is_refused_where_none_is(self):
        edge = toned(BANK, 5, centre=125)
        with self.assertRaisesRegex(ValueError, "a pitch read -80 halves off its table"):
            sounds.keyed("AO", ONCE, edge, {-79: 7})
        reading = sounds.Reading({-80: 0x1234, -79: 7})
        self.assertEqual(len(sounds.keyed("AO", ONCE, edge, reading)), 1)
        self.assertEqual(reading.read, {-80})

    def test_the_index_carries_by_place_the_words_its_tones_read_off_the_table_and_none_where_none_reads(self):
        made = Index.MAP

        def written(effects, banks, around):
            return sounds.index("AO", GAME, effects, banks, Index.LEVELS, 100, PRESET, made, census(made), None, None,
                                None, around)[0]
        self.assertNotIn("around", written(Index.EFFECTS, {"LOUD": BANK, "MUTE": BARE}, {-80: 0x1234}))
        off = written({"Once": (ONCE, mapped("Lamp"))}, {"LOUD": toned(BANK, 5, centre=125), "MUTE": BARE},
                      {-80: 0x1234, -79: 7})
        self.assertEqual((off["around"], list(off)[:5]), ({"-80": 0x1234}, ["format", "game", "volume", "reverb",
                                                                           "around"]))

    def test_a_pitch_a_call_hands_its_player_is_read_off_the_table_where_it_lands_and_the_index_carries_its_word(self):
        made, edge = Index.MAP, toned(BANK, 5, centre=120)
        call = {"call": "f@8", "routine": "pitched", "effect": "Once", "volume": 127, "pitch": -300}

        def written(asks):
            return sounds.index("AO", GAME, {"Once": (ONCE, asks)}, {"LOUD": edge, "MUTE": BARE}, Index.LEVELS, 100,
                                PRESET, made, census(made), None, None, None, {-38: 0x1234})[0]
        self.assertNotIn("around", written(mapped("Lamp")))
        self.assertEqual(written([("Lamp", {"map": True, "calls": [call]})])["around"], {"-38": 0x1234})
        with self.assertRaisesRegex(ValueError, "a pitch read -38 halves off its table"):
            sounds.keyed("AO", ONCE, edge, {}, [-300])
        self.assertEqual([[*sounds.handed(pitch)] for pitch in (None, 5, [3, -2], {"of": [1, 2]}, {"field": "x", "else": 9})],
                         [[], [5], [-2, -1, 0, 1, 2, 3], [1, 2], [9]])
        self.assertEqual((min(sounds.handed([0, 300])), max(sounds.handed([0, 300]))), (-300, 300))
        rising = [sounds.handed({"from": ends, "up": up}) for ends, up in (([10, 12], 2), ([0, 300], 1))]
        self.assertEqual((rising[0], min(rising[1]), max(rising[1])), ([10, 11, 12, 13, 14], -300, 301))
        stepped = [sounds.handed({"roll": ends, "times": times, "less": "x", "else": held})
                   for ends, times, held in (([-5, 0], 100, 22), ([0, 0], 1, -32768))]
        self.assertEqual(stepped, [[-522, -422, -322, -222, -122, -22], [-32768]])
        self.assertEqual([sounds.handed({"less": "x", "else": held}) for held in (450, -32768)], [[-450], [-32768]])

    def test_the_words_about_the_table_are_the_half_words_either_side_of_it_in_the_executable(self):
        start, count = 0x80010000, voice.BEFORE + len(voice.PITCHES) + voice.AFTER
        exe = Image(struct.pack(f"<{count}H", *range(0x8000, 0x8000 + count)), start)
        words = sounds.neighbours(exe, start + 2 * voice.BEFORE)
        self.assertEqual(sorted(words), [*range(-voice.BEFORE, 0), *range(len(voice.PITCHES), len(voice.PITCHES) +
                                                                          voice.AFTER)])
        self.assertEqual((words[-voice.BEFORE], words[-1], words[len(voice.PITCHES)]),
                         (0x8000, 0x8000 + voice.BEFORE - 1, 0x8000 + voice.BEFORE + len(voice.PITCHES)))

    def test_a_place_the_code_writes_a_number_of_its_own_at_is_left_out_and_one_it_writes_the_word_held_at_kept(self):
        start, count = 0x80010000, voice.BEFORE + len(voice.PITCHES) + voice.AFTER
        table, held = start + 2 * voice.BEFORE, [0] * count
        held[voice.BEFORE - 1] = 1
        hi = (table + 0x8000) >> 16

        def to(op, register, place, *between):
            return [15 << 26 | 1 << 16 | hi, *between,
                    op << 26 | 1 << 21 | register << 16 | (table + 2 * place - (hi << 16)) & 0xFFFF]
        code = [*to(43, 3, -4), *to(43, 0, -8), 13 << 26 | 2 << 16 | 1, *to(41, 2, -1), 13 << 26 | 2 << 16 | 5,
                *to(41, 2, -2), 13 << 26 | 2 << 16, *to(41, 2, -10, 4 << 26 | 2, 0), *to(40, 0, len(voice.PITCHES))]
        exe = Image(struct.pack(f"<{count}H{len(code)}I", *held, *code), start)
        words = sounds.neighbours(exe, table)
        every = {*range(-voice.BEFORE, 0), *range(len(voice.PITCHES), len(voice.PITCHES) + voice.AFTER)}
        self.assertEqual(every - set(words), {-4, -3, -2, -10})
        self.assertEqual((words[-1], words[-8], words[len(voice.PITCHES)]), (1, 0, 0))


class Carried(unittest.TestCase):
    """what a press plays and the live map's grid cannot, which an index of its format carries"""

    def test_the_format_stands_with_what_the_index_carries_so_that_carrying_more_moves_it(self):
        # a sound whose envelope moves before a key-off, whose body goes round or whose pitch is rolled over two bytes
        # of the dice is in each bank whose file keys it, its bank's file saying whether a tone's body goes round
        made = Index.MAP

        def written(effects, banks):
            return sounds.index("AO", GAME, effects, banks, Index.LEVELS, 100, PRESET, made, census(made))

        self.assertEqual(sounds.FORMAT, 6)
        doc, texts, _ = written(Index.EFFECTS, {"LOUD": toned(BANK, 2, adsr2=0xDAEB), "MUTE": BARE})
        self.assertEqual({word: (held["in"], held["silent"]) for word, held in doc["sounds"].items()},
                         {"Hum": (["LOUD"], ["MUTE"]), "Once": (["LOUD"], [])})
        self.assertIn(0xDAEB, [tone["adsr2"] for tone in banked(texts)["LOUD"]["tones"]])
        rounded = BANK._replace(bodies=[b"", body(4, 3), TWO, THREE])
        doc, texts, _ = written({"Once": (ONCE, mapped("Lamp"))}, {"LOUD": rounded, "MUTE": BARE})
        self.assertEqual((doc["sounds"]["Once"]["in"], [tone["repeat"] for tone in banked(texts)["LOUD"]["tones"]]),
                         (["LOUD"], [True]))
        doc = written({"Hum": (HUM._replace(pitch_min=-200, pitch_max=200), mapped("Fly"))},
                      {"LOUD": BANK, "MUTE": BARE})[0]
        self.assertEqual((doc["sounds"]["Hum"]["in"], doc["sounds"]["Hum"]["silent"]), (["LOUD"], ["MUTE"]))
        with self.assertRaises(SystemExit) as caught:
            written({"Hum": (HUM, mapped("Fly"))}, {"LOUD": toned(BANK, 2, volume=200), "MUTE": BARE})
        self.assertIn("sound: Hum in LOUD: a tone of volume 200", str(caught.exception))
        doc, texts, files = sounds.index("AO", GAME, {}, {"LOUD": BANK, "MUTE": BARE}, Index.LEVELS, 100, PRESET,
                                         made, census(made), None, {"seq/BUZZ": (Sequenced.BUZZ, mapped("Fly"))},
                                         {"BB": {"BUZZ.SEQ": Sequenced.TUNE}})
        self.assertEqual((doc["sounds"]["seq/BUZZ"]["file"], banked(texts)["LOUD"]["keys"]),
                         (sequenced(Sequenced.TUNE), {"2/57": [0, 1], "5/60": [2]}))
        self.assertEqual(list(files), [name(THREE), name(TWO), name(ONE), sequenced(Sequenced.TUNE)])
        # and a note with no row, keyed in the bank a level's loader opens first
        doc, texts, _ = sounds.index("AO", GAME, {}, {"LOUD": BANK, "MUTE": BARE}, Index.LEVELS, 100, PRESET, made,
                                     census(made), None, None, None, None,
                                     {"note/hum": (HUM._replace(name="note/hum"), mapped("Fly"))}, BANK)
        self.assertEqual((doc["sounds"]["note/hum"]["in"], list(banked(texts))), (["MONK"], ["MONK"]))


def sequenced(held):
    return f"sounds/zz/{hashlib.sha1(held).hexdigest()[:12]}.seq"


def tune(*events, **header):
    """a sequence's bytes, its events each a delta and its raw bytes, at the model's resolution"""
    return sequencer.chunk([(delta, bytes(raw)) for delta, raw in events], **header)


class Sequenced(unittest.TestCase):
    """a sequence the emit carries: the notes it keys, what is refused of it, and its place in the index"""
    # program 2's note 57, which keys both of the made-up bank's tones of it, and on another channel program 5's 60
    TUNE = tune((0, [0xC0, 2]), (10, [0x90, 57, 100]), (10, [0x90, 57, 0]), (0, [0xC1, 5]), (10, [0x91, 60, 90]),
                (10, [0x91, 60, 0]))
    BUZZ = sound.Sequence("BUZZ.SEQ", 0, 0, 45, 0, -1)
    LEVELS = {"BB": {"bank": "LOUD", "reverb": 23}, "AA": None, "CC": {"bank": "MUTE", "reverb": 16},
              "DD": {"bank": "LOUD", "reverb": 16}}
    # a Fly under each bank and one more under the loud one, where no hum or tune is otherwise asked for
    MAP = placed(("BB", [["Fly"]]), ("CC", [["Fly"]]), ("DD", [["Fly"]]))

    def made(self, held, banks=None, sequence=BUZZ, levels=None, data=None):
        data = data or self.MAP
        return sounds.index("AO", GAME, {}, banks or {"LOUD": BANK, "MUTE": BARE}, levels or self.LEVELS, 100, PRESET,
                            data, census(data), None, {"seq/BUZZ": (sequence, mapped("Fly"))}, held)

    def refused(self, *args, **kwargs):
        with self.assertRaises(SystemExit) as caught:
            self.made(*args, **kwargs)
        return str(caught.exception)

    def test_a_sequence_keys_each_program_and_note_its_notes_key_over_its_first_laps_once_in_their_order(self):
        self.assertEqual(sounds.noted("AO", self.TUNE), [(2, 57), (5, 60)])
        late = tune((0, [0x91, 50, 100]), (10, [0x91, 50, 0]), (0, [0xC1, 5]), (10, [0x91, 51, 90]), (10, [0x91, 51, 0]))
        for game in ("AO", "AE"):
            self.assertEqual(sounds.noted(game, late), [(1, 50), (5, 51), (5, 50)],
                             f"{game}: a note ahead of its channel's change of program keys its own on the first lap")
        self.assertEqual(sounds.noted("AO", tune((0, [0x90, 50, 0]))), [])

    def test_a_sequence_the_model_refuses_or_that_bends_or_changes_a_channel_s_volume_is_refused(self):
        for held, why in (
                (tune((0, [0x90, 50, 100]), version=2), "the model of the sequencer refuses: a sequence of version 2"),
                (tune((0, [0x90, 50, 100]), form=b"XEQp"), "the model of the sequencer refuses: no sequence"),
                (tune((0, [0x90, 50, 100]), (5, [0xFF, 0x51, 3, 7, 0xA1, 0x20])), "a meta event 0x51"),
                (tune((0, [0xB0, 10, 64])), "controller 10"),
                (tune((0, [0x90, 50, 100]), (5, [0xE0, 0, 80])), "bends a channel"),
                (tune((0, [0x90, 50, 100]), (5, [0xB0, 7, 80])), "changes a channel's volume")):
            with self.subTest(why=why), self.assertRaises(ValueError) as caught:
                sounds.noted("AO", held)
            self.assertIn(why, str(caught.exception))
        bent = tune((0, [0xE0, 0, 80]))
        self.assertIn("sound: seq/BUZZ in LOUD: a sequence that bends a channel",
                      self.refused({"BB": {"BUZZ.SEQ": bent}, "DD": {"BUZZ.SEQ": bent}}))

    def test_a_sequence_is_its_file_and_volume_keyed_where_every_place_under_a_bank_holds_it_and_its_notes_key(self):
        doc, texts, files = self.made({"BB": {"BUZZ.SEQ": self.TUNE}, "CC": {"BUZZ.SEQ": self.TUNE},
                                       "DD": {"BUZZ.SEQ": self.TUNE}})
        self.assertEqual(doc["sounds"], {"seq/BUZZ": {"file": sequenced(self.TUNE), "volume": 45, "in": ["LOUD"],
                                                      "silent": ["MUTE"], "recordings": [["LOUD"]]}})
        rows = sounds.index("AO", GAME, {"Hum": (HUM, mapped("Fly")), "Once": (ONCE, mapped("Fly"))},
                            {"LOUD": BANK, "MUTE": BARE}, self.LEVELS, 100, PRESET, self.MAP, census(self.MAP))[1]
        self.assertEqual(texts, rows, "the bank's file keys a note's tones as a row of its program and note does")
        self.assertEqual(files[sequenced(self.TUNE)], self.TUNE)
        for held in ({}, {"CC": {"BUZZ.SEQ": self.TUNE}}):
            doc, texts, files = self.made(held)
            self.assertEqual((doc["sounds"]["seq/BUZZ"], texts, files),
                             ({"file": None, "volume": 45, "in": [], "silent": ["LOUD", "MUTE"], "recordings": []},
                              {}, {}), held)

    def test_a_sequence_s_banks_are_grouped_by_the_recordings_its_notes_key_note_by_note(self):
        one = {"BB": {"BUZZ.SEQ": self.TUNE}, "CC": {"BUZZ.SEQ": self.TUNE}, "DD": {"BUZZ.SEQ": self.TUNE}}
        alike = self.made(one, banks={"LOUD": BANK, "MUTE": BANK})[0]
        self.assertEqual(alike["sounds"]["seq/BUZZ"]["recordings"], [["LOUD", "MUTE"]])
        low = BANK.tones[2][1]
        moved = BANK._replace(programs=[*BANK.programs[:5], BANK.programs[5]._replace(tones=2), *BANK.programs[6:]],
                              tones={**BANK.tones, 2: [BANK.tones[2][0], low._replace(key_min=58)],
                                     5: [low, BANK.tones[5][0]]})
        keyed = [[tone for tone, _ in sounds.keyed("AO", sound.Effect("", 0, p, n, 0, 0, 0), held)]
                 for held in (BANK, moved) for p, n in ((2, 57), (5, 60))]
        self.assertEqual(keyed, [[FLY, low], [BANK.tones[5][0]], [FLY], [low, BANK.tones[5][0]]])
        apart = self.made(one, banks={"LOUD": BANK, "MUTE": moved})[0]
        self.assertEqual(apart["sounds"]["seq/BUZZ"]["recordings"], [["LOUD"], ["MUTE"]],
                         "the same tones in order, but a note keying one fewer and the next one more")

    def test_a_sequence_of_another_block_one_held_apart_or_a_note_of_a_tone_refused_is_refused(self):
        held = {"BB": {"BUZZ.SEQ": self.TUNE}, "DD": {"BUZZ.SEQ": self.TUNE}}
        self.assertIn("sound: seq/BUZZ is a sequence of block 1",
                      self.refused(held, sequence=self.BUZZ._replace(block=1)))
        self.assertIn("sound: seq/BUZZ in LOUD: the sequence files of the places it is asked for in under the bank "
                      "hold it apart", self.refused({"BB": {"BUZZ.SEQ": self.TUNE}}))
        other = tune((0, [0xC0, 2]), (10, [0x90, 57, 100]), (10, [0x90, 57, 0]))
        self.assertIn("sound: seq/BUZZ: two sequence files hold other chunks under its name",
                      self.refused({**held, "CC": {"BUZZ.SEQ": other}}, banks={"LOUD": BANK, "MUTE": BANK}))
        self.assertIn("sound: seq/BUZZ in LOUD: a tone of volume 200",
                      self.refused(held, banks={"LOUD": toned(BANK, 2, volume=200), "MUTE": BARE}))

    def test_a_sequence_s_type_is_held_to_the_map_and_the_census_as_a_row_s_is(self):
        with self.assertRaises(SystemExit) as caught:
            sounds.index("AO", GAME, {}, {"LOUD": BANK, "MUTE": BARE}, self.LEVELS, 100, PRESET, self.MAP,
                         census(self.MAP), None, {"seq/BUZZ": (self.BUZZ, mapped("Moth"))}, {})
        self.assertIn("sound: Moth is to ask for seq/BUZZ, and the map's data places none", str(caught.exception))
        doc = sounds.index("AO", GAME, {}, {"LOUD": BANK, "MUTE": BARE}, self.LEVELS, 100, PRESET, self.MAP,
                           census(self.MAP, never={("CC", 1, "Fly")}), None, {"seq/BUZZ": (self.BUZZ, mapped("Fly"))},
                           {})[0]
        self.assertEqual(doc["unbuilt"], {"Fly": {"CC": [1]}})

    def test_a_sequence_is_named_by_one_record_of_the_table(self):
        table = [self.BUZZ, self.BUZZ._replace(name="HUM.SEQ"), self.BUZZ._replace(name="HUM.SEQ", volume=9)]
        self.assertEqual(sounds.sequence_of(table, "seq/BUZZ"), self.BUZZ)
        for sid in ("seq/HUM", "seq/GONE"):
            with self.assertRaises(SystemExit) as caught:
                sounds.sequence_of(table, sid)
            self.assertIn(f"sound: {sid} is not the name of one record of the table of sequences", str(caught.exception))


class Reverb(unittest.TestCase):
    """the preset a game's reverb is set to, as the index carries it, and what is refused of it"""
    NAMES = list(published.REGISTERS.values())
    LARGE = PRESET._replace(mode=4, start=(spu.MEMORY - published.STUDIO_LARGE.size) // 8,
                            registers=published.STUDIO_LARGE.registers)

    @classmethod
    def worded(cls, preset=PRESET, **words):
        """a preset with words of its registers changed, by name"""
        registers = list(preset.registers)
        for held, word in words.items():
            registers[cls.NAMES.index(held)] = word
        return preset._replace(registers=tuple(registers))

    def refused(self, preset):
        with self.assertRaises(ValueError) as caught:
            sounds.reverb(preset)
        return str(caught.exception)

    def test_a_preset_is_its_mode_its_work_area_s_start_and_its_registers_by_their_published_names_in_order(self):
        held = sounds.reverb(PRESET)
        self.assertEqual((held["mode"], held["start"]), (2, 0xFF00))
        self.assertEqual(list(held["registers"].items())[:3] + list(held["registers"].items())[-2:],
                         [("dAPF1", 1), ("dAPF2", 2), ("vIIR", 3), ("vLIN", 31), ("vRIN", 32)])
        self.assertEqual(held["registers"], dict(zip(self.NAMES, range(1, 33))))
        self.assertEqual(sounds.reverb(self.LARGE)["registers"], dict(zip(spu.REVERB, published.STUDIO_LARGE.registers)))

    def test_a_viir_of_minus_0x8000_is_refused_as_the_model_refuses_it_and_any_other_volume_there_is_not(self):
        self.assertIn("a vIIR of -0x8000, whose writes the published description has negated",
                      self.refused(self.worded(vIIR=0x8000)))
        self.assertEqual(sounds.reverb(self.worded(vIIR=0x8001))["registers"]["vIIR"], 0x8001)
        self.assertEqual(sounds.reverb(self.worded(vLIN=0x8000, vRIN=0x8000, vWALL=0x8000))["registers"]["vWALL"],
                         0x8000)

    def test_a_work_area_off_the_spu_s_memory_is_refused_as_the_model_refuses_it(self):
        self.assertIn("a work area from 0x10000, off the SPU's memory", self.refused(PRESET._replace(start=0x10000)))

    def test_a_place_the_network_reads_or_writes_past_a_whole_ring_from_the_buffer_s_is_refused(self):
        # the made-up preset's work area holds 0x400 halves, four to an eighth of bytes
        for held in [held for held in self.NAMES if held[0] == "m" or held[1:] in ("LSAME", "RSAME", "LDIFF", "RDIFF")]:
            with self.subTest(register=held):
                self.assertIn("a place 1028 halves from the buffer's, past a whole ring of a work area of 1024",
                              self.refused(self.worded(**{held: 0x101})))
                self.assertEqual(sounds.reverb(self.worded(**{held: 0x100}))["registers"][held], 0x100)
        self.assertIn("a place -1028 halves from the buffer's", self.refused(self.worded(dAPF1=27 + 0x101)))
        self.assertIn("a place -1028 halves from the buffer's", self.refused(self.worded(dAPF2=29 + 0x101)))
        self.assertEqual(sounds.reverb(self.worded(dAPF1=27 + 0x100))["registers"]["dAPF1"], 0x11B)
        self.assertEqual(sounds.reverb(self.worded(dAPF1=0x101, mLAPF1=0xFF, mRAPF1=0xFF))["registers"]["dAPF1"],
                         0x101, "a displacement is no place of its own")
        self.assertIn("a place 14324 halves from the buffer's, past a whole ring of a work area of 14320",
                      self.refused(self.worded(self.LARGE, mLSAME=0xDFD)))
        self.assertEqual(sounds.reverb(self.worded(self.LARGE, mLSAME=0xDFC))["registers"]["mLSAME"], 0xDFC)

    def test_a_filter_of_the_right_side_alone_reaching_back_past_a_whole_ring_is_refused(self):
        # the left's filter stands near the ring's end, so only the right's back from its own place passes it
        self.assertIn("a place -1028 halves from the buffer's", self.refused(self.worded(mLAPF1=0xFF, dAPF1=28 + 0x101)))
        self.assertIn("a place -1028 halves from the buffer's", self.refused(self.worded(mLAPF2=0xFF, dAPF2=30 + 0x101)))
        self.assertEqual(sounds.reverb(self.worded(mLAPF1=0xFF, dAPF1=28 + 0x100))["registers"]["dAPF1"], 0x11C)

    def test_the_index_refuses_a_preset_it_cannot_carry_with_why(self):
        with self.assertRaises(SystemExit) as caught:
            Index().made(preset=self.worded(vIIR=0x8000))
        self.assertIn("sound: the reverb's preset: a vIIR of -0x8000", str(caught.exception))


class Standing(unittest.TestCase):
    LEVELS = {"AA": {"bank": "LOUD", "reverb": 23}, "BB": None, "CC": {"bank": "MUTE", "reverb": 16},
              "DD": {"bank": "LOUD", "reverb": 16}}

    def test_a_bank_holds_the_types_placed_on_every_path_played_through_it_and_none_what_plays_through_none(self):
        data = placed(("AA", [["Fly", "Lamp", "Fly"], ["Bell"]]), ("BB", [["Moth"], ["Fly"]]), ("CC", [[]]),
                      ("DD", [["Rock"]]))
        self.assertEqual(sounds.standing(data, self.LEVELS),
                         {"LOUD": {"Fly", "Lamp", "Bell", "Rock"}, None: {"Moth", "Fly"}, "MUTE": set()})
        self.assertEqual(sounds.standing(placed(("CC", [["Fly"]])), self.LEVELS), {"MUTE": {"Fly"}})
        self.assertEqual(sounds.standing(placed(("CC", [])), self.LEVELS), {})

    def test_a_level_of_the_map_that_the_discs_hold_no_archive_of_is_refused(self):
        with self.assertRaises(SystemExit) as caught:
            sounds.standing(placed(("AA", [[]]), ("EE", [["Fly"]])), self.LEVELS)
        self.assertIn("the map's data lists EE, of which the discs given hold no archive", str(caught.exception))

    ENDED = {"AA": {"bank": "LOUD", "reverb": 23, "ender": {"bank": "SOFT", "reverb": 5}}, "BB": None,
             "CC": {"bank": "MUTE", "reverb": 16, "ender": None}, "DD": {"bank": "LOUD", "reverb": 16}}

    def test_a_path_that_carries_a_section_plays_through_its_level_s_ender_s_bank_or_through_none(self):
        data = placed(("AA", [["Fly"], ("Late", ["Lamp", "Fly"]), ["Bell"], ("Late", ["Moth"])]),
                      ("CC", [("Late", ["Rock"]), ["Fly"]]), ("DD", [["Lamp"]]))
        self.assertEqual(sounds.standing(data, self.ENDED),
                         {"LOUD": {"Fly", "Bell", "Lamp"}, "SOFT": {"Lamp", "Fly", "Moth"}, None: {"Rock"},
                          "MUTE": {"Fly"}})

    def test_a_section_in_a_level_with_no_ender_is_refused(self):
        for short in ("DD", "BB"):
            with self.subTest(short=short), self.assertRaises(SystemExit) as caught:
                sounds.standing(placed((short, [["Fly"], ("Late", ["Fly"])])), self.ENDED)
            self.assertIn(f"{short} P2 carries a section, and {short} has no ender", str(caught.exception))

    def test_a_sound_is_asked_for_under_the_banks_a_built_record_meeting_an_entry_stands_under_or_one_the_map_plays(self):
        def path(at, *jobs, section=None):
            return {"id": at, "tlvs": [{"name": "Fly", "fields": {"job": job}} for job in jobs] +
                    [{"name": "Lamp", "fields": {}}], **({"section": section} if section else {})}
        data = {"levels": [{"short": "AA", "paths": [path(1, 0), path(2, 1, section="Late")]},
                           {"short": "CC", "paths": [path(1, 1)]}, {"short": "DD", "paths": [path(1, 2)]},
                           {"short": "BB", "paths": [path(1, 0)]}]}

        def asked(*asks, never=()):
            return sounds.asked(data, self.ENDED, census(data, never), list(asks))
        self.assertEqual(asked(("Fly", {})), ["LOUD", "MUTE", "SOFT"])
        self.assertEqual(asked(("Fly", {"record": {"job": 1}})), ["MUTE", "SOFT"])
        self.assertEqual(asked(("Fly", {"record": {"job": [0, 2]}})), ["LOUD"])
        self.assertEqual(asked(("Fly", {"record": [{"job": 1}, {"job": 2}]})), ["LOUD", "MUTE", "SOFT"])
        self.assertEqual(asked(("Fly", {"record": {"job": 1, "size": 1}})), [], "a field no record holds")
        self.assertEqual(asked(("Fly", {"levels": ["AA ender"]})), ["SOFT"])
        self.assertEqual(asked(("Fly", {"except": ["AA", "DD"]})), ["MUTE", "SOFT"])
        self.assertEqual(asked(("Fly", {}), never={("CC", 1, "Fly")}), ["LOUD", "SOFT"], "a record never built")
        self.assertEqual(asked(("Fly", {"map": True, "record": {"job": 9}}), never={("CC", 1, "Fly")}),
                         ["LOUD", "MUTE", "SOFT"], "where the map plays it, every record placed")
        self.assertEqual(asked(("Lamp", {"levels": ["CC"]}), ("Fly", {"levels": ["DD"]})), ["LOUD", "MUTE"])
        self.assertEqual(asked(("Moth", {})), [])
        with self.assertRaises(SystemExit) as caught:
            sounds.asked(data, self.ENDED, {"paths": {}, "builds": {}}, [("Fly", {})])
        self.assertIn("AA P1 is in no census of the game's calls", str(caught.exception))

    def test_a_maker_is_asked_for_where_the_records_it_stands_by_stand_or_in_every_place_but_some(self):
        def path(at, *kinds, section=None):
            return {"id": at, "tlvs": [{"name": kind, "fields": {"job": at}} for kind in kinds],
                    **({"section": section} if section else {})}
        data = {"levels": [{"short": "AA", "paths": [path(1, "Fly", "Maker"), path(2, "Lamp", section="Late")]},
                           {"short": "CC", "paths": [path(1)]}, {"short": "DD", "paths": [path(1, "Lamp")]},
                           {"short": "BB", "paths": [path(1, "Fly")]}]}

        def asked(entry, stand, never=()):
            return sounds.asked(data, self.ENDED, census(data, never), [("Maker", entry)], {"Maker": stand})
        everywhere = {"except": ["CC"]}
        self.assertEqual(asked({}, everywhere), ["LOUD", "SOFT"], "every place but one, a place of no bank none")
        self.assertEqual(asked({}, {"except": ["CC", "AA ender"]}), ["LOUD"])
        self.assertEqual(asked({"levels": ["AA ender"]}, everywhere), ["SOFT"])
        self.assertEqual(asked({"record": {"job": 1}}, everywhere), [], "a field held of no record")
        self.assertEqual(asked({}, {"from": ["Lamp"]}), ["LOUD", "SOFT"])
        self.assertEqual(asked({}, {"from": ["Fly"]}), ["LOUD"], "a record under no bank asking for none")
        self.assertEqual(asked({"record": {"job": 2}}, {"from": ["Fly", "Lamp"]}), ["SOFT"])
        self.assertEqual(asked({"except": ["AA ender"]}, {"from": ["Lamp"]}), ["LOUD"])
        self.assertEqual(asked({}, {"from": ["Lamp"]}, never={("DD", 1, "Lamp")}), ["SOFT"], "one never built")
        self.assertEqual(asked({}, {"from": ["Moth"]}), [])
        self.assertEqual(asked({}, {"paths": {"DD": [1]}}), ["LOUD"], "a path a level's own code makes it on")
        self.assertEqual(asked({"record": {"job": 9}}, {"from": ["Fly"], "paths": {"AA": [2]}}), ["SOFT"],
                         "a given path whatever its condition, its ender's part's bank")
        self.assertEqual(asked({"except": ["DD"]}, {"paths": {"DD": [1]}}), [], "a given path it is not made in")
        self.assertEqual(asked({"from": ["Fly"]}, {"from": ["Fly", "Lamp"]}), ["LOUD"], "an entry's own types alone")
        self.assertEqual(asked({"from": ["Lamp"]}, {"from": ["Fly"]}), ["LOUD", "SOFT"], "though its maker's are others")
        self.assertEqual(asked({"from": ["Moth"], "paths": {"AA": [2]}}, {"from": ["Fly"], "paths": {"DD": [1]}}),
                         ["SOFT"], "an entry's own paths in place of its maker's")
        self.assertEqual(sounds.asked(data, self.ENDED, census(data), [("Maker", {})]), ["LOUD"],
                         "a maker of no stand by its own records")
        untold = census(data)
        untold["builds"] = {unit: [kind for kind in kinds if kind != "Lamp"] for unit, kinds in untold["builds"].items()}
        self.assertEqual(sounds.asked(data, self.ENDED, untold, [("Maker", {})], {"Maker": {"from": ["Lamp"]}}),
                         ["LOUD", "SOFT"], "a type no factory's list names taken as built wherever placed")
        self.assertEqual(sounds.unbuilt(data, untold, {"Lamp", "Fly"}), {}, "and never said to be unbuilt")
        self.assertEqual(sounds.tracked(untold), {"Fly", "Maker"})


class Index(unittest.TestCase):
    LEVELS = {"BB": {"bank": "LOUD", "reverb": 23}, "AA": None, "CC": {"bank": "MUTE", "reverb": 16}}
    # Fly and Lamp under the one bank, Fly and Bell under the other, and a Fly and a Moth where no bank is played through
    MAP = placed(("BB", [["Fly", "Lamp"], []]), ("AA", [["Fly", "Moth"]]), ("CC", [["Bell", "Fly"]]))
    EFFECTS = {"Hum": (HUM, mapped("Fly")), "Once": (ONCE, mapped("Lamp"))}

    def made(self, effects=None, banks=None, data=None, levels=None, calls=None, preset=PRESET):
        data = data or self.MAP
        return sounds.index("AO", GAME, effects or self.EFFECTS, banks or {"LOUD": BANK, "MUTE": BARE},
                            levels or self.LEVELS, 100, preset, data, calls or census(data))

    def refused(self, *args):
        with self.assertRaises(SystemExit) as caught:
            self.made(*args)
        return str(caught.exception)

    def test_it_holds_its_format_game_volume_reverb_levels_each_bank_s_file_each_sound_s_row_and_banks_and_what_is_unbuilt(
            self):
        doc, texts, files = self.made()
        self.assertEqual(list(doc), ["format", "game", "volume", "reverb", "levels", "banks", "sounds", "unbuilt"])
        self.assertEqual((doc["format"], doc["game"], doc["volume"]), (6, "AO", 100))
        self.assertEqual(doc["reverb"], sounds.reverb(PRESET))
        self.assertEqual(list(doc["levels"].items()), [("BB", {"bank": "LOUD", "reverb": 23}), ("AA", None),
                                                      ("CC", {"bank": "MUTE", "reverb": 16})])
        self.assertEqual(list(doc["sounds"]), ["Hum", "Once"])
        self.assertEqual(doc["sounds"]["Hum"], {"block": 0, "program": 2, "note": 57, "volume": 50, "pitch_min": -127,
                                                "pitch_max": 127, "in": ["LOUD"], "silent": ["MUTE"],
                                                "recordings": [["LOUD"]]})
        self.assertEqual(doc["sounds"]["Once"], {"block": 0, "program": 5, "note": 60, "volume": 127, "pitch_min": 0,
                                                 "pitch_max": 0, "in": ["LOUD"], "silent": [],
                                                 "recordings": [["LOUD"]]})
        self.assertEqual(list(doc["banks"]), ["LOUD"])
        self.assertEqual(list(texts), [doc["banks"]["LOUD"]])
        self.assertEqual(json.loads(texts[doc["banks"]["LOUD"]]), {
            "format": 6, "game": "AO", "bank": "LOUD",
            "tones": [{**FLY._asdict(), "file": name(THREE), "repeat": False},
                      {**LOW._asdict(), "file": name(TWO), "repeat": False},
                      {**BANK.tones[5][0]._asdict(), "file": name(ONE), "repeat": False}],
            "keys": {"2/57": [0, 1], "5/60": [2]}})
        self.assertEqual(doc["unbuilt"], {})
        self.assertEqual(files, {name(ONE): ONE, name(TWO): TWO, name(THREE): THREE})

    def test_a_note_is_keyed_in_the_bank_a_level_s_loader_opens_first_whatever_bank_its_records_stand_under(self):
        hum = HUM._replace(name="note/hum", volume=0, pitch_min=0, pitch_max=0)

        def noted(row, kinds, opened=BANK, calls=None, around=None, asks=None):
            return sounds.index("AO", GAME, self.EFFECTS, {"LOUD": BANK, "MUTE": BARE}, self.LEVELS, 100, PRESET,
                                self.MAP, calls or census(self.MAP), None, None, None, around,
                                {"note/hum": (row, asks or mapped(*kinds))}, opened)
        doc, texts, _ = noted(hum, ["Bell"])
        self.assertEqual(list(doc["sounds"]["note/hum"].items()), [("bank", "MONK"), ("program", 2), ("note", 57),
                                                                    ("in", ["MONK"]), ("silent", []),
                                                                    ("recordings", [["MONK"]])])
        self.assertEqual((list(doc["banks"]), banked(texts)["MONK"]["keys"]), (["LOUD", "MONK"], {"2/57": [0, 1]}))
        quiet = noted(hum._replace(program=3), ["Fly"])[0]["sounds"]["note/hum"]
        self.assertEqual((quiet["in"], quiet["silent"], quiet["recordings"]), ([], ["MONK"], []))
        self.assertEqual(noted(hum, ["Bell"], calls=census(self.MAP, never={("CC", 1, "Bell")}))[0]["unbuilt"],
                         {"Bell": {"CC": [1]}})
        call = {"call": "f@8", "routine": "note", "effect": "note/hum", "volume": 90, "pitch": -300}
        doc = noted(ONCE._replace(name="note/hum", volume=0), [], toned(BANK, 5, centre=120), around={-38: 0x1234},
                    asks=[("Lamp", {"map": True, "calls": [call]})])[0]
        self.assertEqual(doc["around"], {"-38": 0x1234}, "a pitch its call hands read off the table where it lands")
        for row, kinds, opened, said in ((hum, ["Moth"], BANK, "note/hum is asked for under no bank"),
                                         (hum, ["Ghost"], BANK, "Ghost is to ask for note/hum, and the map's data "
                                                                "places none"),
                                         (hum, ["Fly"], toned(BANK, 2, volume=200),
                                          "note/hum in MONK: a tone of volume"),
                                         (hum._replace(note=128), ["Fly"], BANK, "note/hum in MONK: a row of program 2 "
                                                                                  "and note 128")):
            with self.subTest(said=said), self.assertRaises(SystemExit) as caught:
                noted(row, kinds, opened)
            self.assertIn(f"sound: {said}", str(caught.exception))

    def test_a_note_s_id_stands_for_the_bank_program_and_note_every_call_naming_it_is_handed_of_bank_0_alone(self):
        def row(at, routine="note", **held):
            return {"function": "f", "at": at, "routine": routine, "bank": 0, "program": 0, "note": 36, **held}
        calls = {"calls": [row(1), row(2), row(3, note=37), row(4, bank=1), row(5, program="arg1"), row(6, "plain")]}

        def asks(*ats):
            return [("AbeStart", {"calls": [{"call": f"f@{at}", "effect": "note/hum"} for at in ats]
                                  + [{"call": "f@6", "effect": "Once"}]})]
        self.assertEqual(sounds.note_of(calls, "note/hum", asks(1, 2)), sound.Effect("note/hum", 0, 0, 36, 0, 0, 0))
        for ats, said in (((1, 3), "names calls of 2 notes, where a note's id is one"),
                          ((), "names calls of 0 notes, where a note's id is one"),
                          ((4,), "is a note of bank 1, where only bank 0 is known to be MONK"),
                          ((5,), "is a note of a bank, a program or a note the census reads as no number"),
                          ((6,), "is named by the call f@6, which is no call of the player of a note with no row"),
                          ((9,), "is named by the call f@9")):
            with self.subTest(ats=ats), self.assertRaisesRegex(SystemExit, f"sound: note/hum {said}"):
                sounds.note_of(calls, "note/hum", asks(*ats))

    def test_a_note_s_id_is_note_and_a_name_as_the_viewer_reads_one(self):
        for sid in ("note/hum", "note/level-change"):
            self.assertTrue(sounds.NOTE.fullmatch(sid), sid)
        for sid in ("note/", "note/Hum", "note/1", "note/-hum", "note/hum/2", "seq/HUM", "hum"):
            self.assertFalse(sounds.NOTE.fullmatch(sid), sid)

    def test_a_sound_s_banks_are_grouped_by_the_recordings_they_hold(self):
        sums = {b"a": [1, 2, 3, 4, 5, 6], b"b": [2, 4, 6, 8, 10, 12], b"c": [6, -5, 4, -3, 2, -1]}

        def toned(*bodies, **tone):
            return [(FLY._replace(**tone), body) for body in bodies]
        with mock.patch.object(sounds, "summed", side_effect=lambda body, phase=0: sums[body]):
            self.assertEqual(sounds.recordings([("A", toned(b"a")), ("B", toned(b"b")), ("C", toned(b"c")),
                                                ("D", toned(b"a"))]), [["A", "B", "D"], ["C"]])
            self.assertEqual(sounds.recordings([("A", toned(b"c")), ("B", toned(b"a")), ("C", toned(b"b"))]),
                             [["A"], ["B", "C"]], "a bank with the first of a group")
            for other, why in ((toned(b"a", centre=61), "a centre"), (toned(b"a", shift=1), "a shift"),
                               (toned(b"a", b"a"), "a tone more")):
                self.assertEqual(sounds.recordings([("A", toned(b"a")), ("B", other)]), [["A"], ["B"]], why)
            self.assertEqual(sounds.recordings([]), [])
        self.assertEqual(sounds.correlation([1, 2, 3], [2, 4, 6]), 1.0)
        self.assertEqual(sounds.correlation([0, 0, 1, 2, 3], [1, 2, 3, 0, 0]), 1.0, "at a shift")
        self.assertLess(sounds.correlation([0, 0, 0, 1, 2, 3], [1, 2, 3, 0, 0, 0], 2), 1.0, "past the lag")
        self.assertLess(sounds.correlation([5, 1, 2, 3, 4, 5], [5, 4, 3, 2, 1, 1]), 1.0,
                        "nor at a shift where the two share less than half the shorter run")
        self.assertEqual(sounds.correlation([1, -1], [-1, 1], 0), -1.0)
        self.assertEqual(sounds.correlation([0, 0], [1, 2]), -1.0, "nothing to correlate")
        samples = spu.decode(ONE).samples
        self.assertEqual(sounds.summed(ONE), [sum(samples[at:at + 4]) for at in range(0, len(samples) - 3, 4)])
        self.assertEqual(sounds.summed(ONE, 3), [sum(samples[at:at + 4]) for at in range(3, len(samples) - 3, 4)])
        with mock.patch.object(sounds, "correlation", return_value=0.0):
            doc = self.made({"Hum": (HUM, mapped("Fly"))}, {"LOUD": BANK, "MUTE": toned_bank()})[0]
        self.assertEqual(doc["sounds"]["Hum"]["recordings"], [["LOUD"], ["MUTE"]])
        with mock.patch.object(sounds, "correlation", return_value=0.85):
            doc = self.made({"Hum": (HUM, mapped("Fly"))}, {"LOUD": BANK, "MUTE": toned_bank()})[0]
        self.assertEqual(doc["sounds"]["Hum"]["recordings"], [["LOUD", "MUTE"]])

    def test_a_recording_and_itself_some_samples_later_that_are_no_multiple_of_a_sum_are_one(self):
        # a chirp, whose samples correlate at one lag alone, and it again 29 samples later
        chirp = [round(4000 * math.sin(0.003 * n * n) * math.exp(-n / 600)) for n in range(1200)]
        decoded = {b"a": chirp, b"b": [0] * 29 + chirp[:-29]}
        with mock.patch.object(sounds.spu, "decode", side_effect=lambda held: SimpleNamespace(samples=decoded[held])):
            self.assertLess(sounds.correlation(sounds.summed(b"a"), sounds.summed(b"b")), sounds.ONE)
            self.assertEqual(sounds.recordings([("A", [(FLY, b"a")]), ("B", [(FLY, b"b")])]), [["A", "B"]])

    def test_a_bank_s_file_is_named_for_its_bank_and_its_bytes_and_written_as_the_other_generated_files_are(self):
        doc, texts, _ = self.made()
        for bank, file in doc["banks"].items():
            text = texts[file]
            self.assertEqual(file, f"sounds/zz/banks/{bank}.{hashlib.sha1(text.encode()).hexdigest()[:12]}.json")
            self.assertEqual(sounds.bank_file(GAME, bank, text), file)
            self.assertEqual(text, json.dumps(json.loads(text), indent=1))
        self.assertNotEqual(sounds.bank_file(GAME, "LOUD", "{}"), sounds.bank_file(GAME, "LOUD", "{ }"))
        self.assertNotEqual(sounds.bank_file(GAME, "LOUD", "{}"), sounds.bank_file(GAME, "MUTE", "{}"))

    def test_rows_of_one_program_and_note_share_a_key_and_a_tone_two_keys_name_is_held_once(self):
        echo = HUM._replace(name="Echo", volume=20, pitch_min=0, pitch_max=0)
        near = HUM._replace(name="Near", note=56)
        doc, texts, _ = self.made({"Hum": (HUM, mapped("Fly")), "Echo": (echo, mapped("Lamp")), "Near": (near, mapped("Fly"))})
        held = banked(texts)["LOUD"]
        self.assertEqual(held["keys"], {"2/56": [0, 1], "2/57": [0, 1]})
        self.assertEqual(list(held["keys"]), ["2/56", "2/57"])
        self.assertEqual(len(held["tones"]), 2)
        self.assertEqual([doc["sounds"][word]["in"] for word in ("Echo", "Hum", "Near")], [["LOUD"]] * 3)

    def test_a_sound_is_asked_for_under_exactly_the_banks_under_which_the_map_places_an_object_that_asks_for_it(self):
        def banks(kinds, data=None):
            doc, texts, files = self.made({"Once": (ONCE, mapped(*kinds))}, None, data)
            held = doc["sounds"]["Once"]
            return held["in"], held["silent"], sorted(files)
        self.assertEqual(banks(["Lamp"]), (["LOUD"], [], [name(ONE)]))
        self.assertEqual(banks(["Fly"]), (["LOUD"], ["MUTE"], [name(ONE)]))
        self.assertEqual(banks(["Bell", "Lamp"]), (["LOUD"], ["MUTE"], [name(ONE)]))
        self.assertEqual(banks(["Lamp", "Moth"]), (["LOUD"], [], [name(ONE)]))
        self.assertEqual(banks(["Bell"], placed(("BB", [[], ["Bell"]]), ("AA", [[]]), ("CC", [["Fly"]]))),
                         (["LOUD"], [], [name(ONE)]))

    def test_the_levels_are_as_they_are_read_and_a_section_s_paths_are_answered_for_under_their_ender_s_bank(self):
        levels = {"BB": {"bank": "MUTE", "reverb": 23, "ender": {"bank": "LOUD", "reverb": 5}}, "AA": None,
                  "CC": {"bank": "MUTE", "reverb": 16, "ender": None}}
        data = placed(("BB", [["Bell"], ("Late", ["Lamp"])]), ("CC", [("Late", ["Lamp"]), ["Fly"]]))
        doc, _, _ = self.made({"Once": (ONCE, mapped("Lamp")), "Hum": (HUM, mapped("Lamp", "Fly"))}, None, data, levels)
        self.assertEqual(json.dumps(doc["levels"]), json.dumps(levels))
        self.assertEqual({word: held["in"] + held["silent"] for word, held in doc["sounds"].items()},
                         {"Hum": ["LOUD", "MUTE"], "Once": ["LOUD"]})
        once = self.made({"Once": (ONCE, mapped("Lamp"))}, None, placed(("BB", [["Lamp"]])), levels)[0]
        self.assertEqual((once["sounds"]["Once"]["in"], once["sounds"]["Once"]["silent"]), ([], ["MUTE"]))

    def test_a_sound_no_bank_its_records_stand_under_keys_is_silent_in_each_and_one_under_no_bank_is_refused(self):
        for kinds, silent in ((["Bell"], ["MUTE"]), (["Bell", "Moth"], ["MUTE"])):
            with self.subTest(kinds=kinds):
                held = self.made({"Hum": (HUM, mapped("Fly")), "Once": (ONCE, mapped(*kinds))})[0]["sounds"]["Once"]
                self.assertEqual((held["in"], held["silent"], held["recordings"]), ([], silent, []))
        nothing = self.made({"Hum": (HUM, mapped("Fly")), "Nothing": (HUM._replace(program=3), mapped("Fly"))})[0]
        self.assertEqual(nothing["sounds"]["Nothing"]["silent"], ["LOUD", "MUTE"])
        self.assertIn("Once is asked for under no bank, none of its records standing under one",
                      self.refused({"Hum": (HUM, mapped("Fly")), "Once": (ONCE, mapped("Moth"))}))

    def test_a_maker_s_sounds_are_asked_for_where_it_stands_and_the_paths_built_of_the_types_it_stands_by_held(self):
        effects = {"Hum": (HUM, [("Maker", {})]), "Once": (ONCE, [("Ring", {}), ("Bell", {})])}
        stood = {"Maker": {"from": ["Fly", "Bell"]}, "Ring": {"except": ["AA"]}}
        doc, _, _ = sounds.index("AO", GAME, effects, {"LOUD": BANK, "MUTE": BARE}, self.LEVELS, 100, PRESET,
                                 self.MAP, census(self.MAP, never={("CC", 1, "Bell")}), stood)
        self.assertEqual({word: held["in"] + held["silent"] for word, held in doc["sounds"].items()},
                         {"Hum": ["LOUD", "MUTE"], "Once": ["LOUD", "MUTE"]})
        self.assertEqual(doc["unbuilt"], {"Bell": {"CC": [1]}}, "the types a maker stands by, and none of one "
                         "that stands everywhere")
        self.assertEqual(sounds.kinds_asking(effects, stood), {"Fly", "Bell"})
        self.assertEqual(sounds.kinds_asking(effects, {**stood, "Maker": {"paths": {"AA": [1]}}}), {"Bell"},
                         "none for a maker that stands on paths alone")

    def test_a_maker_standing_where_a_type_the_map_places_nowhere_stands_or_on_a_path_it_lacks_is_refused(self):
        effects = {"Hum": (HUM, [("Maker", {})])}
        for stand in ({"from": ["Fly", "Rock"]}, {"from": ["Rock"]}):
            with self.subTest(stand=stand), self.assertRaises(SystemExit) as caught:
                sounds.index("AO", GAME, effects, {"LOUD": BANK, "MUTE": BARE}, self.LEVELS, 100, PRESET, self.MAP,
                             census(self.MAP), {"Maker": stand})
            self.assertIn("Maker is to ask for Hum where Rock stands, and the map's data places none",
                          str(caught.exception))
        doc, _, _ = sounds.index("AO", GAME, effects, {"LOUD": BANK, "MUTE": BARE}, self.LEVELS, 100, PRESET,
                                 self.MAP, census(self.MAP), {"Maker": {"except": ["AA"]}})
        self.assertEqual(doc["sounds"]["Hum"]["in"] + doc["sounds"]["Hum"]["silent"], ["LOUD", "MUTE"],
                         "a maker no record of which is placed, standing everywhere but one place")
        with self.assertRaises(SystemExit) as caught:
            sounds.index("AO", GAME, effects, {"LOUD": BANK, "MUTE": BARE}, self.LEVELS, 100, PRESET, self.MAP,
                         census(self.MAP), {"Maker": {"paths": {"AA": [1, 9]}}})
        self.assertIn("Maker stands on AA P9, and the map's data has no such path", str(caught.exception))

    def test_a_type_the_map_places_nowhere_is_refused_with_the_effect_it_is_to_ask_for(self):
        for kinds in (["Ghost"], ["Fly", "Ghost"], ["Ghost", "Fly"], []):
            said = self.refused({"Hum": (HUM, mapped(*kinds))})
            with self.subTest(kinds=kinds):
                self.assertIn("Ghost is to ask for Hum, and the map's data places none" if kinds else
                              "Hum is asked for under no bank, none of its records standing under one", said)

    def test_a_bank_is_keyed_and_refused_only_where_an_object_asks_for_the_effect_under_it(self):
        odd = {"LOUD": BANK, "MUTE": toned(BANK, 5, volume=200)}
        self.assertEqual(self.made({"Once": (ONCE, mapped("Lamp"))}, odd)[0]["sounds"]["Once"]["in"], ["LOUD"])
        self.assertIn("sound: Once in MUTE: a tone of volume 200", self.refused({"Once": (ONCE, mapped("Bell", "Lamp"))}, odd))
        self.assertIn("sound: Hum in MUTE: a tone of volume 200",
                      self.refused(None, {"LOUD": BANK, "MUTE": toned(BANK, 2, volume=200)}))

    def test_a_tone_is_its_bank_s_whole_record_under_the_reader_s_names_with_its_body_s_file_and_whether_it_goes_round(self):
        tone = banked(self.made()[1])["LOUD"]["tones"][1]
        self.assertEqual(tone, {
            "priority": 7, "mode": 0, "volume": 64, "pan": 32, "centre": 60, "shift": 20, "key_min": 55, "key_max": 127,
            "vibrato_width": 0, "vibrato_time": 0, "portamento_width": 0, "portamento_time": 0, "bend_min": 0,
            "bend_max": 0, "reserved1": 0xB1, "reserved2": 0xB2, "adsr1": 0x00BF, "adsr2": 0x1FC1, "program": 2,
            "body": 0, "reserved3": 0xC0, "reserved4": 0xC1, "reserved5": 0xC2, "reserved6": 0xC3,
            "file": "sounds/zz/" + hashlib.sha1(TWO).hexdigest()[:12] + ".vb", "repeat": False})
        self.assertEqual(list(tone), [*sound.Tone._fields, "file", "repeat"])

    def test_a_body_is_named_for_its_bytes_in_its_game_s_folder(self):
        self.assertEqual(sounds.body_file(GAME, b"abc"), "sounds/zz/a9993e364706.vb")
        self.assertEqual(sounds.body_file({"sounds_dir": "sounds/ao"}, ONE), name(ONE).replace("/zz/", "/ao/"))
        self.assertNotEqual(sounds.body_file(GAME, ONE), sounds.body_file(GAME, ONE + bytes(16)))

    def test_a_body_two_tones_play_is_one_file_and_two_bodies_of_one_name_are_refused(self):
        twice = BANK._replace(bodies=[b"", ONE, THREE, THREE])
        doc, texts, files = self.made({"Hum": (HUM, mapped("Fly"))}, {"LOUD": twice, "MUTE": twice})
        self.assertEqual(files, {name(THREE): THREE})
        self.assertEqual([tone["file"] for held in banked(texts).values() for tone in held["tones"]], [name(THREE)] * 4)
        with mock.patch.object(sounds, "NAMED", 0):
            self.assertIn("two bodies would share the name sounds/zz/.vb", self.refused({"Hum": (HUM, mapped("Fly"))}))

    def test_the_banks_the_effects_and_the_map_in_another_order_make_the_same_index(self):
        doc, texts, files = self.made()
        data = placed(("CC", [["Fly", "Bell"]]), ("AA", [["Moth", "Fly"]]), ("BB", [[], ["Lamp", "Fly"]]))
        again = sounds.index("AO", GAME, {"Once": (ONCE, mapped("Lamp")), "Hum": (HUM, mapped("Fly"))},
                             {"MUTE": BARE, "LOUD": BANK}, dict(self.LEVELS), 100, PRESET, data, census(data))
        self.assertEqual(json.dumps(again[0]), json.dumps(doc))
        self.assertEqual(again[1:], (texts, files))

    def test_the_paths_whose_factories_build_none_of_a_type_that_asks_are_held_by_level_and_path(self):
        data = placed(("BB", [["Fly", "Lamp"], ["Fly"], ["Lamp"]]), ("AA", [["Fly", "Moth"]]), ("CC", [["Bell", "Fly"]]))
        never = {("BB", 2, "Fly"), ("BB", 3, "Lamp"), ("AA", 1, "Moth"), ("CC", 1, "Fly")}
        doc = self.made(None, None, data, None, census(data, never))[0]
        self.assertEqual(doc["unbuilt"], {"Fly": {"BB": [2], "CC": [1]}, "Lamp": {"BB": [3]}})
        self.assertEqual(sounds.unbuilt(data, census(data, never), ["Moth"]), {"Moth": {"AA": [1]}})
        missing = census(data)
        del missing["paths"]["BB"]["3"]
        self.assertIn("BB P3 is in no census of the game's calls", self.refused(None, None, data, None, missing))


class Named(unittest.TestCase):
    def test_a_document_names_every_string_that_is_a_path_under_the_folder(self):
        document = {"a": "sounds/zz/1.vb", "b": [{"c": ["sounds/zz/2.vb", 3, None, True]}, "sounds/zz/3.vb"],
                    "sounds/zz/key.vb": "sounds/zzz/4.vb", "d": "x/sounds/zz/5.vb", "e": "sounds/zz", "f": {}, "g": []}
        self.assertEqual(sounds.named(document, "sounds/zz"), {"sounds/zz/1.vb", "sounds/zz/2.vb", "sounds/zz/3.vb"})
        self.assertEqual(sounds.named(document, "sounds/zzz"), {"sounds/zzz/4.vb"})
        self.assertEqual(sounds.named("sounds/zz/1.vb", "sounds/zz"), {"sounds/zz/1.vb"})
        self.assertEqual(sounds.named([], "sounds/zz"), set())

class Catalogue(unittest.TestCase):
    """the site's catalogue as the emit reads it"""

    def test_a_game_s_types_are_its_entries_and_a_game_it_lists_nothing_of_has_none(self):
        with tempfile.TemporaryDirectory() as site:
            (Path(site) / sounds.CATALOGUE).write_text(json.dumps({"ZZ": {"Lamp": {"sounds": [1]},
                                                                          "Fly": {"sounds": [2]}}}))
            self.assertEqual(list(sounds.catalogue("ZZ", Path(site)).items()), [("Fly", [2]), ("Lamp", [1])])
            self.assertEqual(sounds.catalogue("YY", Path(site)), {})
        shipped = json.loads((SITE / sounds.CATALOGUE).read_text())
        self.assertEqual(sounds.catalogue("AO"), {kind: held["sounds"] for kind, held in shipped["AO"].items()})

    def test_where_a_game_s_makers_stand_is_each_one_s_stand_and_none_of_a_type_of_its_own_records(self):
        with tempfile.TemporaryDirectory() as site:
            (Path(site) / sounds.CATALOGUE).write_text(json.dumps({"ZZ": {
                "Lamp": {"sounds": [1]}, "Fly": {"name": "Flies", "stands": {"from": ["Lamp"]}, "sounds": [2]},
                "Abe": {"stands": {"except": ["AA"]}, "sounds": [3]}}}))
            self.assertEqual(list(sounds.stands("ZZ", Path(site)).items()),
                             [("Abe", {"except": ["AA"]}), ("Fly", {"from": ["Lamp"]})])
            self.assertEqual(sounds.stands("YY", Path(site)), {})

    def test_each_sound_is_asked_for_by_the_entries_whose_calls_name_it_or_may_key_it_but_one_a_milestone_is_to_bring(self):
        lamp = {"id": "once", "calls": [{"effect": "Once"}, {"effect": "Once"}]}
        fly = {"id": "both", "calls": [{"effect": "Once"}, {"effect": "Hum"}]}
        later = {"id": "later", "pending": "M5", "calls": [{"effect": "Ho"}]}
        self.assertEqual(sounds.asking({"Lamp": [lamp], "Fly": [fly, later]}),
                         {"Hum": [("Fly", fly)], "Once": [("Fly", fly), ("Lamp", lamp)]})
        self.assertEqual(list(sounds.asking({"Lamp": [lamp], "Fly": [fly]})), ["Hum", "Once"])
        self.assertEqual(sounds.asking({"Fly": [later]}), {})
        bat = {"id": "flap", "calls": [{"effect": {"roll": ["Hum", "Ho"]}}, {"effect": {"of": ["Once", "Hum"]}}]}
        self.assertEqual(sounds.asking({"Bat": [bat]}), {"Ho": [("Bat", bat)], "Hum": [("Bat", bat)],
                                                         "Once": [("Bat", bat)]})
        self.assertEqual([sounds.effects_of(call) for call in bat["calls"]], [["Hum", "Ho"], ["Once", "Hum"]])
        mine = {"id": "blows", "calls": [{"effect": "seq/BOOM"}, {"effect": "seq/TICK"}]}
        self.assertEqual(sounds.asking({"Mine": [mine]}), {"seq/BOOM": [("Mine", mine)], "seq/TICK": [("Mine", mine)]})

    def test_an_id_names_a_row_of_the_main_table_by_its_word_and_by_its_place_as_its_own_number_where_rows_share_it(self):
        rows = [HUM, ONCE, HUM._replace(note=60)]
        self.assertEqual((sounds.row_of(rows, "Once"), sounds.row_of(rows, "Hum#2")), (ONCE, rows[2]))
        self.assertEqual(sounds.row_of(rows, "Hum#0"), HUM)
        for sid in ("Hum", "Once#1", "Hum#1", "Hum#3", "Ho"):
            with self.subTest(sid=sid), self.assertRaisesRegex(SystemExit, "is not the id of one row"):
                sounds.row_of(rows, sid)
        for sid in ("seq/BELL", "note/hum", "2Hum", "Hum#x", "#2", "Hum#02", "Hum#", "Hum#²", "Hüm"):
            with self.subTest(sid=sid), self.assertRaisesRegex(SystemExit, f"{sid} is no row of the main table"):
                sounds.row_of(rows, sid)

    def test_an_id_names_a_row_of_a_class_s_table_as_the_discs_hold_it_by_its_short_name_and_its_place(self):
        rows, said = [HUM, ONCE], [HUM._replace(name="Hello"), ONCE._replace(name=None), HUM._replace(note=60)]
        classes = {"voice": sound.Class(said, set(), {}), "slog": sound.Class([ONCE], set(), {})}
        self.assertEqual([sounds.row_of(rows, f"voice/{k}", classes) for k in range(3)], said)
        self.assertEqual((sounds.row_of(rows, "slog/0", classes), sounds.row_of(rows, "Once", classes)), (ONCE, ONCE))
        with self.assertRaisesRegex(SystemExit, "voice/3 is past its table: no row 3 of voice, whose table holds 3"):
            sounds.row_of(rows, "voice/3", classes)
        for sid, held in (("spoken/0", classes), ("voice/0", None), ("voice/0", {})):
            with self.subTest(sid=sid, held=held), self.assertRaisesRegex(SystemExit, f"{sid} is no row of a table"):
                sounds.row_of(rows, sid, held)
        for sid in ("voice/01", "Voice/1", "voice/-1", "voice/x", "voice/", "2voice/1", "voice/1/2"):
            with self.subTest(sid=sid), self.assertRaisesRegex(SystemExit, "is no row of the main table or of a class"):
                sounds.row_of(rows, sid, classes)

    def test_each_sound_the_shipped_catalogue_asks_for_is_a_row_of_a_table_as_the_decomp_has_it_or_a_sequence(self):
        for game_key, game in games.GAMES.items():
            known = sound.load_effects(game_key, game)
            census = json.loads((HERE / "data" / game["sound_calls_file"]).read_text())
            classes = {short: sound.Class(known[short][:len(rows)], set(), {}) for short, rows in census["classes"].items()}
            asking = sounds.asking(sounds.catalogue(game_key))
            for sid in asking:
                with self.subTest(game=game_key, sid=sid):
                    named = sounds.SEQUENCE.fullmatch(sid)
                    if named:
                        self.assertIn(named[1], census["sequences"])
                        continue
                    if sounds.NOTE.fullmatch(sid):
                        self.assertEqual(sounds.note_of(census, sid, asking[sid]).block, 0)
                        continue
                    row = sounds.row_of(known["SoundEffect"], sid, classes)
                    self.assertTrue(sounds.CLASS.fullmatch(sid) or row.name == sid.partition("#")[0])


class Committed(unittest.TestCase):
    """the committed indexes, banks' files and bodies, as far as the tree holds them without a disc"""

    def test_the_bell_hammer_s_two_takes_a_lag_apart_that_is_no_multiple_of_a_sum_are_one_recording(self):
        bell, later = ((SITE / "sounds" / "ao" / f"{name}.vb").read_bytes() for name in ("a2b60f993065", "c9055511fc5f"))
        self.assertLess(sounds.correlation(sounds.summed(bell), sounds.summed(later)), sounds.ONE)
        self.assertGreaterEqual(max(sounds.correlation(sounds.summed(bell), sounds.summed(later, phase))
                                    for phase in range(sounds.SPREAD)), sounds.ONE)
        index = json.loads((SITE / "sounds_ao.json").read_text())
        self.assertEqual(index["sounds"]["RingBellHammer"]["recordings"], [["D1SNDFX", "F1SNDFX"]])

    def test_a_game_ships_an_index_of_exactly_the_sounds_its_catalogue_asks_for_and_none_where_it_asks_for_none(self):
        for game_key, game in games.GAMES.items():
            with self.subTest(game=game_key):
                words = list(sounds.asking(sounds.catalogue(game_key)))
                side = SITE / game["sounds_file"]
                self.assertEqual(side.exists(), bool(words))
                self.assertEqual((SITE / game["sounds_dir"]).exists(), bool(words))
                if words:
                    self.assertEqual(list(json.loads(side.read_text())["sounds"]), words,
                                     f"{side.name} is not of the catalogue's sounds: emit the sound again")

    def test_each_game_s_reverb_is_the_published_studio_large_as_the_index_carries_a_preset(self):
        large = Reverb.LARGE
        for game_key, game in games.GAMES.items():
            side = SITE / game["sounds_file"]
            if side.exists():
                with self.subTest(game=game_key):
                    self.assertEqual(json.loads(side.read_text())["reverb"], sounds.reverb(large),
                                     f"{side.name} carries no preset of Studio Large: emit the sound again")

    def test_a_sound_is_asked_for_under_exactly_the_banks_its_records_stand_under_as_its_entries_ask(self):
        for game_key, game in games.GAMES.items():
            side = SITE / game["sounds_file"]
            if not side.exists():
                continue
            doc = json.loads(side.read_text())
            data = json.loads((SITE / game["data_file"]).read_text())
            calls = sounds.census(game_key, game)
            asking, stood = sounds.asking(sounds.catalogue(game_key)), sounds.stands(game_key)
            for word, asks in asking.items():
                with self.subTest(game=game_key, word=word):
                    held = doc["sounds"][word]
                    asked, under = sorted(held["in"] + held["silent"]), sounds.asked(data, doc["levels"], calls, asks,
                                                                                    stood)
                    if sounds.NOTE.fullmatch(word):
                        asked, under = (asked, bool(under)), ([sounds.OPENED], True)
                    self.assertEqual(asked, under, f"{side.name} is not of the map's records: emit the sound again")
            kinds = sounds.kinds_asking({word: (None, asks) for word, asks in asking.items()}, stood)
            self.assertEqual(doc["unbuilt"], sounds.unbuilt(data, calls, kinds),
                             f"{side.name} is not of the census's builds: emit the sound again")

    def test_an_index_and_its_banks_files_are_as_the_emit_writes_them_and_name_each_file_for_bytes_a_model_plays(self):
        for game_key, game in games.GAMES.items():
            side = SITE / game["sounds_file"]
            if not side.exists():
                continue
            doc = json.loads(side.read_text())
            self.assertEqual(side.read_text(), json.dumps(doc, indent=1))
            self.assertEqual((doc.get("format"), doc.get("game")), (sounds.FORMAT, game_key),
                             f"{side.name} is of another format or game: emit the sound again")
            sequences = {held["file"] for sid, held in doc["sounds"].items()
                         if sounds.SEQUENCE.fullmatch(sid) and held["file"]}
            self.assertEqual(sorted(sounds.named(doc, game["sounds_dir"])),
                             sorted({*doc["banks"].values(), *sequences}))
            for file in sequences:
                with self.subTest(file=file):
                    held = (SITE / file).read_bytes()
                    self.assertEqual(sounds.sequence_file(game, held), file)
                    self.assertTrue(sounds.noted(game_key, held))
            bodies = set()
            for bank, file in doc["banks"].items():
                with self.subTest(file=file):
                    text = (SITE / file).read_text()
                    held = json.loads(text)
                    self.assertEqual(text, json.dumps(held, indent=1))
                    self.assertEqual(sounds.bank_file(game, bank, text), file)
                    self.assertEqual((held["format"], held["game"], held["bank"]), (sounds.FORMAT, game_key, bank))
                    bodies |= sounds.named(held, game["sounds_dir"])
            self.assertTrue(bodies, side.name)
            for file in bodies:
                with self.subTest(file=file):
                    held = (SITE / file).read_bytes()
                    self.assertEqual(sounds.body_file(game, held), file)
                    self.assertEqual(len(held) % sounds.spu.BLOCK, 0)
                    self.assertTrue(sounds.spu.decode(held).samples)


if __name__ == "__main__":
    unittest.main()
