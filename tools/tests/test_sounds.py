"""The emit of a game's sound over banks, rows, levels, a map, a census and a
site made up by hand: what a row keys and what is refused of it, which objects
stand under which bank, the index and the banks' files, the paths the console
builds none of a type on, what a document names, the catalogue as it is read
and the committed index. Stdlib only, no disc."""

import hashlib
import json
import math
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

from madeup import (BANK, BARE, FLY, GAME, HUM, LOW, ONCE, ONE, THREE, TWO, banked, body, census,  # noqa: E402
                    mapped, name, placed, programmed, toned, toned_bank)
from oddmap import games, sound, sounds, spu, voice  # noqa: E402
from oddmap.paths import SITE  # noqa: E402


class Keyed(unittest.TestCase):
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

    def test_a_pitch_whose_roll_takes_two_bytes_of_the_dice_is_no_row_a_port_voices_yet_either_way_round(self):
        for low, high in ((-128, 127), (127, -128), (0, 255), (0, 0)):
            self.assertIsNone(sounds.wide(HUM._replace(pitch_min=low, pitch_max=high)), (low, high))
            for game in voice.BUILDS:
                self.assertEqual(len(sounds.keyed(game, HUM._replace(pitch_min=low, pitch_max=high), BANK)), 2)
        for low, high in ((-128, 128), (128, -128), (0, 256), (-32768, 32767)):
            self.assertEqual(sounds.wide(HUM._replace(pitch_min=low, pitch_max=high)),
                             f"a pitch rolled between {min(low, high)} and {max(low, high)}, which takes two bytes of "
                             "the dice")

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


class Refusals(unittest.TestCase):
    """what a port cannot voice yet as the console does, each a function of one record answering why or none"""

    def test_the_format_stands_with_the_refusals_so_that_lifting_one_moves_it(self):
        # an index's `in` is what a loader of its format may play as the console does
        refused = (sounds.wide(HUM._replace(pitch_min=0, pitch_max=256)),
                   sounds.moving(FLY._replace(adsr1=0x84FF, adsr2=0xDFE0)), sounds.looping(body(4, 3)))
        self.assertEqual((sounds.FORMAT, [why is not None for why in refused]), (3, [True, True, True]))

    def test_a_tone_held_flat_is_voiced_and_one_whose_level_moves_before_a_key_off_is_not_yet(self):
        flat = [(0x80FF, 0xDFE0), (0x00FF, 0xDFE0), (0x80FF, 0x5FE3), (0x80BF, 0xDFE0), (0x80FF, 0x1FC0),
                (0x80FF, 0x9FC0), (0x80FF, 0x0000), (0x7C00 ^ 0x7CFF, 0xDFFF)]
        for adsr1, adsr2 in flat:
            self.assertIsNone(sounds.moving(FLY._replace(adsr1=adsr1, adsr2=adsr2)), (hex(adsr1), hex(adsr2)))
        # an attack of shift 1, of step 6 and slower, a decay of shift 10, the sustain level 14, a sustain falling
        # at shift 26, at shift 31 with step 2 and at shift 30 with step 3, and a decay of shift none
        moved = [(0x84FF, 0xDFE0), (0x81FF, 0xDFE0), (0xB0FF, 0xDFE6), (0x80AF, 0xDFE0), (0x80FE, 0xDFE0),
                 (0x80FF, 0xDAEB), (0x80FF, 0xDFA0), (0x80FF, 0x5EE0), (0x000F, 0x1FC0)]
        for adsr1, adsr2 in moved:
            self.assertEqual(sounds.moving(FLY._replace(adsr1=adsr1, adsr2=adsr2)),
                             f"an envelope of words {adsr1:#06x} and {adsr2:#06x}, which moves before a key-off")

    def test_a_body_that_goes_round_is_no_body_a_port_voices_yet(self):
        for held in (ONE, TWO, THREE, body(4, 1), body(0, 2, 1)):
            self.assertIsNone(sounds.looping(held))
        for held in (body(4, 3), body(0, 4, 0, 3), body(4, 0, 4, 3)):
            self.assertEqual(sounds.looping(held), "a body that goes round")

    def test_the_index_records_why_of_each_bank_a_sound_is_refused_in_and_carries_nothing_of_it_there(self):
        made = Index.MAP

        def written(effects, banks):
            return sounds.index("AO", GAME, effects, banks, Index.LEVELS, 100, made, census(made))

        moved = toned(BANK, 2, adsr2=0xDAEB)
        doc, texts, files = written(Index.EFFECTS, {"LOUD": moved, "MUTE": BARE})
        envelope = "an envelope of words 0x80ff and 0xdaeb, which moves before a key-off"
        self.assertEqual({word: (held["in"], held["silent"], held["refused"]) for word, held in doc["sounds"].items()},
                         {"Hum": ([], ["MUTE"], {"LOUD": envelope}), "Once": (["LOUD"], [], {})})
        self.assertEqual(banked(texts)["LOUD"]["keys"], {"5/60": [0]})
        self.assertEqual(files, {name(ONE): ONE})
        tones = dict(BANK.tones)
        tones[2] = [tones[2][0], tones[2][1]._replace(adsr1=0x84FF), *tones[2][2:]]
        later = written(Index.EFFECTS, {"LOUD": BANK._replace(tones=tones), "MUTE": BARE})[0]
        self.assertEqual(later["sounds"]["Hum"]["refused"],
                         {"LOUD": "an envelope of words 0x84ff and 0x1fc1, which moves before a key-off"})
        rounded = BANK._replace(bodies=[b"", body(4, 3), TWO, THREE])
        doc = written({"Once": (ONCE, mapped("Lamp"))}, {"LOUD": rounded, "MUTE": BARE})[0]
        self.assertEqual(doc["sounds"]["Once"]["refused"], {"LOUD": "a body that goes round"})
        self.assertEqual(doc["banks"], {})
        rolled = HUM._replace(pitch_min=-200, pitch_max=200)
        loud = toned(BANK, 2, volume=200)
        doc, texts, files = written({"Hum": (rolled, mapped("Fly"))}, {"LOUD": loud, "MUTE": BARE})
        why = "a pitch rolled between -200 and 200, which takes two bytes of the dice"
        self.assertEqual(doc["sounds"]["Hum"]["refused"], {"LOUD": why, "MUTE": why})
        self.assertEqual((doc["sounds"]["Hum"]["in"], doc["sounds"]["Hum"]["silent"], texts, files), ([], [], {}, {}))
        with self.assertRaises(SystemExit) as caught:
            written({"Hum": (HUM, mapped("Fly"))}, {"LOUD": loud, "MUTE": BARE})
        self.assertIn("sound: Hum in LOUD: a tone of volume 200", str(caught.exception))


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


class Index(unittest.TestCase):
    LEVELS = {"BB": {"bank": "LOUD", "reverb": 23}, "AA": None, "CC": {"bank": "MUTE", "reverb": 16}}
    # Fly and Lamp under the one bank, Fly and Bell under the other, and a Fly and a Moth where no bank is played through
    MAP = placed(("BB", [["Fly", "Lamp"], []]), ("AA", [["Fly", "Moth"]]), ("CC", [["Bell", "Fly"]]))
    EFFECTS = {"Hum": (HUM, mapped("Fly")), "Once": (ONCE, mapped("Lamp"))}

    def made(self, effects=None, banks=None, data=None, levels=None, calls=None):
        data = data or self.MAP
        return sounds.index("AO", GAME, effects or self.EFFECTS, banks or {"LOUD": BANK, "MUTE": BARE},
                            levels or self.LEVELS, 100, data, calls or census(data))

    def refused(self, *args):
        with self.assertRaises(SystemExit) as caught:
            self.made(*args)
        return str(caught.exception)

    def test_it_holds_its_format_game_volume_levels_each_bank_s_file_each_sound_s_row_and_banks_and_what_is_unbuilt(self):
        doc, texts, files = self.made()
        self.assertEqual(list(doc), ["format", "game", "volume", "levels", "banks", "sounds", "unbuilt"])
        self.assertEqual((doc["format"], doc["game"], doc["volume"]), (3, "AO", 100))
        self.assertEqual(list(doc["levels"].items()), [("BB", {"bank": "LOUD", "reverb": 23}), ("AA", None),
                                                      ("CC", {"bank": "MUTE", "reverb": 16})])
        self.assertEqual(list(doc["sounds"]), ["Hum", "Once"])
        self.assertEqual(doc["sounds"]["Hum"], {"block": 0, "program": 2, "note": 57, "volume": 50, "pitch_min": -127,
                                                "pitch_max": 127, "in": ["LOUD"], "silent": ["MUTE"], "refused": {},
                                                "recordings": [["LOUD"]]})
        self.assertEqual(doc["sounds"]["Once"], {"block": 0, "program": 5, "note": 60, "volume": 127, "pitch_min": 0,
                                                 "pitch_max": 0, "in": ["LOUD"], "silent": [], "refused": {},
                                                 "recordings": [["LOUD"]]})
        self.assertEqual(list(doc["banks"]), ["LOUD"])
        self.assertEqual(list(texts), [doc["banks"]["LOUD"]])
        self.assertEqual(json.loads(texts[doc["banks"]["LOUD"]]), {
            "format": 3, "game": "AO", "bank": "LOUD",
            "tones": [{**FLY._asdict(), "file": name(THREE), "repeat": False},
                      {**LOW._asdict(), "file": name(TWO), "repeat": False},
                      {**BANK.tones[5][0]._asdict(), "file": name(ONE), "repeat": False}],
            "keys": {"2/57": [0, 1], "5/60": [2]}})
        self.assertEqual(doc["unbuilt"], {})
        self.assertEqual(files, {name(ONE): ONE, name(TWO): TWO, name(THREE): THREE})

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

    def test_a_tone_whose_body_goes_round_is_said_so_in_its_bank_s_file(self):
        rounded = BANK._replace(bodies=[b"", body(4, 3), TWO, THREE])
        with mock.patch.object(sounds, "looping", return_value=None):
            texts = self.made({"Once": (ONCE, mapped("Lamp"))}, {"LOUD": rounded, "MUTE": BARE})[1]
        self.assertEqual([tone["repeat"] for tone in banked(texts)["LOUD"]["tones"]], [True])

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
                             {"MUTE": BARE, "LOUD": BANK}, dict(self.LEVELS), 100, data, census(data))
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

    def test_an_id_names_a_row_of_the_main_table_by_its_word_and_by_its_place_as_its_own_number_where_rows_share_it(self):
        rows = [HUM, ONCE, HUM._replace(note=60)]
        self.assertEqual((sounds.row_of(rows, "Once"), sounds.row_of(rows, "Hum#2")), (ONCE, rows[2]))
        self.assertEqual(sounds.row_of(rows, "Hum#0"), HUM)
        for sid in ("Hum", "Once#1", "Hum#1", "Hum#3", "Ho"):
            with self.subTest(sid=sid), self.assertRaisesRegex(SystemExit, "is not the id of one row"):
                sounds.row_of(rows, sid)
        for sid in ("spoken/0", "seq/BELL", "note/hum", "2Hum", "Hum#x", "#2", "Hum#02", "Hum#", "Hum#²", "Hüm"):
            with self.subTest(sid=sid), self.assertRaisesRegex(SystemExit, f"{sid} is no row of the main table"):
                sounds.row_of(rows, sid)

    def test_each_sound_the_shipped_catalogue_asks_for_is_a_row_of_the_main_table_as_the_decomp_has_it(self):
        for game_key, game in games.GAMES.items():
            known = sound.load_effects(game_key, game)["SoundEffect"]
            for sid in sounds.asking(sounds.catalogue(game_key)):
                with self.subTest(game=game_key, sid=sid):
                    self.assertEqual(sounds.row_of(known, sid).name, sid.partition("#")[0])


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

    def test_a_sound_is_asked_for_under_exactly_the_banks_its_records_stand_under_as_its_entries_ask(self):
        for game_key, game in games.GAMES.items():
            side = SITE / game["sounds_file"]
            if not side.exists():
                continue
            doc = json.loads(side.read_text())
            data = json.loads((SITE / game["data_file"]).read_text())
            calls = sounds.census(game_key, game)
            asking = sounds.asking(sounds.catalogue(game_key))
            for word, asks in asking.items():
                with self.subTest(game=game_key, word=word):
                    held = doc["sounds"][word]
                    asked = sorted(held["in"] + held["silent"] + list(held["refused"]))
                    self.assertEqual(asked, sounds.asked(data, doc["levels"], calls, asks),
                                     f"{side.name} is not of the map's records: emit the sound again")
            kinds = {kind for asks in asking.values() for kind, _entry in asks}
            self.assertEqual(doc["unbuilt"], sounds.unbuilt(data, calls, kinds),
                             f"{side.name} is not of the census's builds: emit the sound again")

    def test_an_index_and_its_banks_files_are_as_the_emit_writes_them_and_name_each_body_for_bytes_the_spu_s_model_plays(self):
        for game_key, game in games.GAMES.items():
            side = SITE / game["sounds_file"]
            if not side.exists():
                continue
            doc = json.loads(side.read_text())
            self.assertEqual(side.read_text(), json.dumps(doc, indent=1))
            self.assertEqual((doc.get("format"), doc.get("game")), (sounds.FORMAT, game_key),
                             f"{side.name} is of another format or game: emit the sound again")
            self.assertEqual(sorted(sounds.named(doc, game["sounds_dir"])), sorted(doc["banks"].values()))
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
