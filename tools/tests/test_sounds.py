"""The emit of a game's sound over banks, rows, levels, a map, a census and a
site made up by hand: what a row keys and what is refused of it, which objects
stand under which bank, the index and the banks' files, the paths the console
builds none of a type on, what a document names, what is read of the discs,
what is written and removed, the tool's switch, the catalogue as it is read and the
committed index. Stdlib only, no disc."""

import contextlib
import hashlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1])]

import build_map  # noqa: E402
from oddmap import games, sound, sounds, voice  # noqa: E402
from oddmap.paths import SITE  # noqa: E402
from oddmap.sound import Effect, Level  # noqa: E402


def body(*flags, fill=0):
    """a body of a block a flag given, each of fourteen bytes alike"""
    return b"".join(bytes([0, flag]) + bytes([fill]) * 14 for flag in flags)


# three bodies that end, the first with a block past its end as most of a disc's have
ONE, TWO, THREE = body(0, 4, 1, 7, fill=1), body(0, 1, fill=2), body(0, 0, 1, fill=3)
# a program of two tones that meet on five notes, the second naming no body, and one of a single note
BANK = voice.made_up({
    2: (127, 64, 2, [dict(high=59, centre=84, adsr2=0xDFE0, body=3),
                     dict(low=55, priority=7, mode=0, volume=64, pan=32, shift=20, adsr1=0x00BF, adsr2=0x1FC1, body=0),
                     dict()]),
    5: (127, 64, 1, [dict(low=60, high=60, centre=66)]),
}, (0, 0, 0))._replace(bodies=[b"", ONE, TWO, THREE])
BARE = voice.made_up({9: (127, 64, 1, [dict()])}, (0,))._replace(bodies=[b"", ONE])
FLY, LOW = BANK.tones[2][0], BANK.tones[2][1]
HUM = Effect("Hum", 0, 2, 57, 50, -127, 127)
ONCE = Effect("Once", 0, 5, 60, 127, 0, 0)
GAME = {"levels": [(4, "AA", "First"), (9, "BB", "Second"), (2, "CC", "Third"), (7, "DD", "Fourth")],
        "level_short": {4: "AA", 9: "BB", 2: "CC", 7: "DD"}, "effect_row": "<3i3h2x", "sounds_dir": "sounds/zz",
        "sounds_file": "sounds_zz.json", "data_file": "map_data_zz.json"}


def placed(*levels):
    """a game's map data: each level its short name and its paths, a path the types of the objects placed on it,
    after the section it carries where it carries one"""
    def path(at, kinds):
        section, kinds = kinds if isinstance(kinds, tuple) else (None, kinds)
        return {"id": at + 1, "tlvs": [{"name": kind} for kind in kinds], **({"section": section} if section else {})}
    return {"levels": [{"short": short, "paths": [path(at, kinds) for at, kinds in enumerate(paths)]}
                       for short, paths in levels]}


def name(held):
    return f"sounds/zz/{hashlib.sha1(held).hexdigest()[:12]}.vb"


def census(data, never=()):
    """the census of a map's game whose every path's factories build every type the map places, but for the
    (level, path, type) given, which they build none of"""
    paths, builds = {}, {}
    for level in data["levels"]:
        for path in level["paths"]:
            unit = f"{level['short']}{path['id']}.OVL"
            paths.setdefault(level["short"], {})[str(path["id"])] = {"classes": unit, "factories": unit}
            kinds = {placed["name"] for placed in path["tlvs"]}
            builds[unit] = sorted(kind for kind in kinds if (level["short"], path["id"], kind) not in never)
    return {"paths": paths, "builds": builds}


def mapped(*kinds):
    """the entries asking for a sound as the map plays it, one a type, which every record of it placed asks"""
    return [(kind, {"map": True}) for kind in kinds]


def banked(texts):
    """{a bank: what its file holds} for the files an index's emit wrote"""
    return {json.loads(text)["bank"]: json.loads(text) for text in texts.values()}


def toned(bank, program, **fields):
    """a bank with the first tone of a program changed"""
    tones = dict(bank.tones)
    tones[program] = [tones[program][0]._replace(**fields)] + tones[program][1:]
    return bank._replace(tones=tones)


def programmed(bank, program, **fields):
    """a bank with a program changed"""
    programs = list(bank.programs)
    programs[program] = programs[program]._replace(**fields)
    return bank._replace(programs=programs)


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
        self.assertEqual((sounds.FORMAT, [why is not None for why in refused]), (2, [True, True, True]))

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
        self.assertEqual((doc["format"], doc["game"], doc["volume"]), (2, "AO", 100))
        self.assertEqual(list(doc["levels"].items()), [("BB", {"bank": "LOUD", "reverb": 23}), ("AA", None),
                                                      ("CC", {"bank": "MUTE", "reverb": 16})])
        self.assertEqual(list(doc["sounds"]), ["Hum", "Once"])
        self.assertEqual(doc["sounds"]["Hum"], {"block": 0, "program": 2, "note": 57, "volume": 50, "pitch_min": -127,
                                                "pitch_max": 127, "in": ["LOUD"], "silent": ["MUTE"], "refused": {}})
        self.assertEqual(doc["sounds"]["Once"], {"block": 0, "program": 5, "note": 60, "volume": 127, "pitch_min": 0,
                                                 "pitch_max": 0, "in": ["LOUD"], "silent": [], "refused": {}})
        self.assertEqual(list(doc["banks"]), ["LOUD"])
        self.assertEqual(list(texts), [doc["banks"]["LOUD"]])
        self.assertEqual(json.loads(texts[doc["banks"]["LOUD"]]), {
            "format": 2, "game": "AO", "bank": "LOUD",
            "tones": [{**FLY._asdict(), "file": name(THREE)}, {**LOW._asdict(), "file": name(TWO)},
                      {**BANK.tones[5][0]._asdict(), "file": name(ONE)}],
            "keys": {"2/57": [0, 1], "5/60": [2]}})
        self.assertEqual(doc["unbuilt"], {})
        self.assertEqual(files, {name(ONE): ONE, name(TWO): TWO, name(THREE): THREE})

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
        self.assertIn("Once keys no tone in any bank its objects stand under",
                      self.refused({"Once": (ONCE, mapped("Lamp"))}, None, placed(("BB", [["Lamp"]])), levels))

    def test_an_effect_whose_objects_stand_under_no_bank_that_keys_it_is_refused_by_its_word(self):
        for kinds in (["Bell"], ["Moth"], ["Bell", "Moth"]):
            with self.subTest(kinds=kinds):
                self.assertIn("Once keys no tone in any bank its objects stand under",
                              self.refused({"Hum": (HUM, mapped("Fly")), "Once": (ONCE, mapped(*kinds))}))
        self.assertIn("Nothing keys no tone in any bank its objects stand under",
                      self.refused({"Hum": (HUM, mapped("Fly")), "Nothing": (HUM._replace(program=3), mapped("Fly"))}))

    def test_a_type_the_map_places_nowhere_is_refused_with_the_effect_it_is_to_ask_for(self):
        for kinds in (["Ghost"], ["Fly", "Ghost"], ["Ghost", "Fly"], []):
            said = self.refused({"Hum": (HUM, mapped(*kinds))})
            with self.subTest(kinds=kinds):
                self.assertIn("Ghost is to ask for Hum, and the map's data places none" if kinds else
                              "Hum keys no tone in any bank its objects stand under", said)

    def test_a_bank_is_keyed_and_refused_only_where_an_object_asks_for_the_effect_under_it(self):
        odd = {"LOUD": BANK, "MUTE": toned(BANK, 5, volume=200)}
        self.assertEqual(self.made({"Once": (ONCE, mapped("Lamp"))}, odd)[0]["sounds"]["Once"]["in"], ["LOUD"])
        self.assertIn("sound: Once in MUTE: a tone of volume 200", self.refused({"Once": (ONCE, mapped("Bell", "Lamp"))}, odd))
        self.assertIn("sound: Hum in MUTE: a tone of volume 200",
                      self.refused(None, {"LOUD": BANK, "MUTE": toned(BANK, 2, volume=200)}))

    def test_a_tone_is_its_bank_s_whole_record_under_the_reader_s_names_with_its_body_s_file(self):
        tone = banked(self.made()[1])["LOUD"]["tones"][1]
        self.assertEqual(tone, {
            "priority": 7, "mode": 0, "volume": 64, "pan": 32, "centre": 60, "shift": 20, "key_min": 55, "key_max": 127,
            "vibrato_width": 0, "vibrato_time": 0, "portamento_width": 0, "portamento_time": 0, "bend_min": 0,
            "bend_max": 0, "reserved1": 0xB1, "reserved2": 0xB2, "adsr1": 0x00BF, "adsr2": 0x1FC1, "program": 2,
            "body": 0, "reserved3": 0xC0, "reserved4": 0xC1, "reserved5": 0xC2, "reserved6": 0xC3,
            "file": "sounds/zz/" + hashlib.sha1(TWO).hexdigest()[:12] + ".vb"})
        self.assertEqual(list(tone), [*sound.Tone._fields, "file"])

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


class Lvl:
    def __init__(self, **files):
        self.files = files

    def read(self, held):
        return self.files[held]


def bank_files(stem, bank):
    return {f"{stem}.VH": voice.written(bank), f"{stem}.VB": b"".join(bank.bodies)}


class Reading(unittest.TestCase):
    """what is read of the discs, the readers of the executable answered by hand: a disc is the byte its
    executable holds, by which each reader tells one from another"""
    RECORDS = {4: Level("AA", "LOUD.VH", "LOUD.VB", "AASEQ.BSQ", 23), 2: Level("CC", "MUTE.VH", "MUTE.VB", "CC.BSQ", 16),
               7: Level("DD", "LOUD.VH", "LOUD.VB", "DDSEQ.BSQ", 16), 5: Level("EE", "GONE.VH", "GONE.VB", "EE.BSQ", 1)}
    KNOWN = {"SoundEffect": [HUM, ONCE], "Spoken": [HUM._replace(name="Hi")], "Unread": [ONCE]}

    ENDED = {**GAME, "level_short": {**GAME["level_short"], 11: "AA"}}
    SOFT = Level("AA", "SOFT.VH", "SOFT.VB", "AESEQ.BSQ", 5)

    def read(self, tables=("Spoken",), discs=(1,), records=None, code=None, archives=None, rows=None, game=GAME):
        """archives are a disc's by its number, or one set that every disc holds"""
        records = records or {disc: self.RECORDS for disc in discs}
        code = code or {disc: SimpleNamespace(count=24, volumes=(100, 100)) for disc in discs}
        rows = rows or {}
        if archives is None:
            archives = {"AA": Lvl(**bank_files("LOUD", BANK)), "BB": Lvl(), "CC": Lvl(**bank_files("MUTE", BARE)),
                        "DD": Lvl(**bank_files("LOUD", BANK))}
        if not all(isinstance(key, int) for key in archives):
            archives = {disc: archives for disc in discs}
        asked, opened = [], []

        def which(data):
            self.assertEqual(data, bytes([data[0]]) * 0x800)
            return data[0]
        with mock.patch.object(sounds, "executable", side_effect=lambda disc: ("EXE", bytes([disc]) * 0x800)), \
                mock.patch.object(sounds.sound, "load_effects", return_value=self.KNOWN) as loaded, \
                mock.patch.object(sounds.sound, "table", side_effect=lambda data, known, fmt:
                                  asked.append((which(data), known[0].name, fmt)) or
                                  rows.get((data[0], known[0].name), known)), \
                mock.patch.object(sounds.sound, "levels", side_effect=lambda data, shorts:
                                  asked.append((which(data), shorts)) or records[data[0]]), \
                mock.patch.object(sounds.voicecode, "code", side_effect=lambda game, exe, played, fmt:
                                  asked.append((game, which(exe.data), played, fmt)) or code[exe.data[0]]), \
                mock.patch.object(sounds.records, "archives", side_effect=lambda given, of:
                                  opened.append((given, of)) or archives[given[0]]):
            read = sounds.read_sound("ZZ", game, list(discs), list(tables))
        loaded.assert_called_once_with("ZZ", game)
        self.assertEqual(opened, [([disc], game) for disc in discs])
        return read, asked

    def refused(self, **given):
        with self.assertRaises(SystemExit) as caught:
            self.read(**given)
        return str(caught.exception)

    def test_a_level_is_listed_in_the_game_s_order_where_it_has_an_archive_with_none_for_one_of_no_record(self):
        read, _ = self.read()
        self.assertEqual(list(read.levels.items()), [("AA", {"bank": "LOUD", "reverb": 23}), ("BB", None),
                                                    ("CC", {"bank": "MUTE", "reverb": 16}),
                                                    ("DD", {"bank": "LOUD", "reverb": 16})])
        self.assertEqual(self.read(archives={"CC": Lvl(**bank_files("MUTE", BARE))})[0].levels,
                         {"CC": {"bank": "MUTE", "reverb": 16}})

    def test_the_banks_are_the_ones_the_listed_levels_name_each_read_from_its_level_s_own_archive(self):
        read, _ = self.read()
        self.assertEqual(read.banks, {"LOUD": BANK, "MUTE": BARE})
        self.assertEqual(self.read(archives={"CC": Lvl(**bank_files("MUTE", BARE))})[0].banks, {"MUTE": BARE})
        swapped = {"AA": Lvl(**bank_files("LOUD", BARE)), "CC": Lvl(**bank_files("MUTE", BANK))}
        self.assertEqual(self.read(archives=swapped)[0].banks, {"LOUD": BARE, "MUTE": BANK})

    def test_two_copies_of_a_bank_that_differ_are_refused_in_two_levels_archives_or_in_two_discs_of_one(self):
        for other in (bank_files("LOUD", BARE), {**bank_files("LOUD", BANK), "LOUD.VB": b"".join(BARE.bodies)}):
            with self.subTest(other=sorted(other)):
                self.assertIn("a copy of LOUD in an archive of DD's is not the one read before it",
                              self.refused(archives={"AA": Lvl(**bank_files("LOUD", BANK)), "DD": Lvl(**other)}))
                self.assertIn("a copy of LOUD in an archive of AA's is not the one read before it",
                              self.refused(discs=(1, 2), archives={1: {"AA": Lvl(**bank_files("LOUD", BANK))},
                                                                   2: {"AA": Lvl(**other)}}))

    def test_a_bank_is_read_from_every_disc_s_copy_of_its_level_s_archive_that_holds_it(self):
        whole, bare = {"AA": Lvl(**bank_files("LOUD", BANK))}, {"AA": Lvl()}
        for archives in ({1: whole, 2: bare}, {1: bare, 2: whole}, {1: whole, 2: {}}, {1: {}, 2: whole}):
            read, _ = self.read(discs=(1, 2), archives=archives)
            self.assertEqual((read.banks, read.levels), ({"LOUD": BANK}, {"AA": {"bank": "LOUD", "reverb": 23}}))
        self.assertIn("no archive of AA's on the discs given holds its bank LOUD",
                      self.refused(discs=(1, 2), archives={1: bare, 2: bare}))
        self.assertIn("no archive of DD's on the discs given holds its bank LOUD",
                      self.refused(discs=(1, 2), archives={1: {**whole, "DD": Lvl()}, 2: bare}))
        for half in ("LOUD.VH", "LOUD.VB"):
            files = bank_files("LOUD", BANK)
            del files[half]
            self.assertIn("a copy of AA's archive holds one of LOUD's two files",
                          self.refused(discs=(1, 2), archives={1: whole, 2: {"AA": Lvl(**files)}}))

    def test_a_level_s_ender_is_read_beside_it_from_the_archive_they_share(self):
        both = {"AA": Lvl(**bank_files("LOUD", BANK), **bank_files("SOFT", BARE)),
                "CC": Lvl(**bank_files("MUTE", BARE))}
        read, _ = self.read(records={1: {**self.RECORDS, 11: self.SOFT}}, archives=both, game=self.ENDED)
        self.assertEqual(list(read.levels.items()),
                         [("AA", {"bank": "LOUD", "reverb": 23, "ender": {"bank": "SOFT", "reverb": 5}}),
                          ("CC", {"bank": "MUTE", "reverb": 16})])
        self.assertEqual(list(read.levels["AA"]), ["bank", "reverb", "ender"])
        self.assertEqual(read.banks, {"LOUD": BANK, "SOFT": BARE, "MUTE": BARE})
        apart = {1: {"AA": Lvl(**bank_files("LOUD", BANK))}, 2: {"AA": Lvl(**bank_files("SOFT", BARE))}}
        read, _ = self.read(discs=(1, 2), records={disc: {**self.RECORDS, 11: self.SOFT} for disc in (1, 2)},
                            archives=apart, game=self.ENDED)
        self.assertEqual(read.levels, {"AA": {"bank": "LOUD", "reverb": 23, "ender": {"bank": "SOFT", "reverb": 5}}})
        self.assertEqual(read.banks, {"LOUD": BANK, "SOFT": BARE})
        self.assertIn("no archive of AA's on the discs given holds its bank SOFT",
                      self.refused(records={1: {**self.RECORDS, 11: self.SOFT}}, game=self.ENDED))

    def test_an_ender_with_no_record_is_said_to_have_none_and_a_level_has_a_place_for_one_beside_its_own(self):
        read, _ = self.read(game=self.ENDED)
        self.assertEqual(read.levels["AA"], {"bank": "LOUD", "reverb": 23, "ender": None})
        self.assertEqual([short for short, held in read.levels.items() if held and "ender" in held], ["AA"])
        two = {**GAME, "level_short": {**GAME["level_short"], 11: "AA", 12: "AA"}}
        self.assertIn("AA shares its archive with the levels [11, 12]", self.refused(game=two))
        no_own = {**GAME, "level_short": {**GAME["level_short"], 11: "BB"}}
        self.assertIn("BB shares its archive with the levels [11]",
                      self.refused(records={1: {**self.RECORDS, 11: self.SOFT._replace(short="BB")}}, game=no_own))

    def test_a_bank_whose_two_files_go_by_two_names_is_refused(self):
        for vh, vb in (("LOUD.VH", "MUTE.VB"), ("LOUD.VB", "LOUD.VB"), ("LOUD.VH", "LOUD.VH")):
            records = {1: {4: Level("AA", vh, vb, "AASEQ.BSQ", 23)}}
            with self.subTest(vh=vh, vb=vb), self.assertRaises(SystemExit) as caught:
                self.read(records=records, archives={"AA": Lvl(**bank_files("LOUD", BANK))})
            self.assertIn(f"AA's bank is {vh} with {vb}", str(caught.exception))

    def test_the_tables_named_come_back_as_the_discs_hold_them_and_the_players_are_found_by_the_one_they_index(self):
        disc_s, played = [HUM._replace(name="Hi", volume=99)], [ONCE._replace(volume=98)]
        read, asked = self.read(rows={(1, "Hi"): disc_s, (1, "Hum"): played})
        self.assertEqual(read.tables, {"Spoken": disc_s})
        self.assertEqual([what for what in asked if len(what) == 3], [(1, "Hum", "<3i3h2x"), (1, "Hi", "<3i3h2x")])
        self.assertEqual([what for what in asked if len(what) == 4], [("ZZ", 1, tuple(played), "<3i3h2x")])
        self.assertEqual([what for what in asked if len(what) == 2], [(1, GAME["level_short"])])
        self.assertEqual(self.read(tables=("SoundEffect",))[0].tables, {"SoundEffect": [HUM, ONCE]})
        self.assertEqual(self.read(tables=())[0].tables, {})

    def test_the_main_volume_is_the_one_both_sides_are_handed(self):
        self.assertEqual(self.read()[0].volume, 100)
        for volumes in ((100, 127), (127, 100)):
            with self.subTest(volumes=volumes), self.assertRaises(SystemExit) as caught:
                self.read(code={1: SimpleNamespace(count=24, volumes=volumes)})
            self.assertIn(f"a main volume of {volumes[0]} and {volumes[1]}", str(caught.exception))

    def test_a_library_set_up_with_other_voices_than_the_model_s_is_refused(self):
        with self.assertRaises(SystemExit) as caught:
            self.read(code={1: SimpleNamespace(count=16, volumes=(100, 100))})
        self.assertIn("set up with 16 voices, not the model's 24", str(caught.exception))

    def test_discs_whose_executables_differ_on_the_sound_are_refused(self):
        code = SimpleNamespace(count=24, volumes=(100, 100))
        self.assertEqual(self.read(discs=(1, 2), records={1: self.RECORDS, 2: dict(self.RECORDS)},
                                   code={1: code, 2: code})[0].volume, 100)
        moved = {**self.RECORDS, 4: self.RECORDS[4]._replace(reverb=24)}
        for records, codes, rows in (({1: self.RECORDS, 2: moved}, {1: code, 2: code}, {}),
                                     ({1: self.RECORDS, 2: self.RECORDS}, {1: code, 2: code}, {(2, "Hi"): [ONCE]}),
                                     ({1: self.RECORDS, 2: self.RECORDS},
                                      {1: code, 2: SimpleNamespace(count=24, volumes=(90, 90))}, {})):
            with self.subTest(records=records, codes=codes, rows=rows), \
                    self.assertRaisesRegex(RuntimeError, "2 candidates for what the discs' executables hold"):
                self.read(discs=(1, 2), records=records, code=codes, rows=rows)


class Writing(unittest.TestCase):
    """what is written, the discs' reading answered by hand"""
    HI = HUM._replace(name="Hi", note=60)
    READ = sounds.Read({"SoundEffect": [HUM, ONCE, HI]}, {"LOUD": BANK, "MUTE": BARE},
                       {"AA": {"bank": "LOUD", "reverb": 23}, "BB": None, "DD": {"bank": "LOUD", "reverb": 16}}, 100)
    MAP = placed(("AA", [["Lamp"]]), ("BB", [["Fly"]]), ("DD", [[], ["Fly"]]))

    @staticmethod
    def entry(sid, **more):
        return {"id": sid.lower(), "map": True, "calls": [{"effect": sid}], **more}

    def write(self, out, cards=None, read=None, data=None):
        cards = {"Fly": [self.entry("Hi")], "Lamp": [self.entry("Once")]} if cards is None else cards
        asked, said = [], io.StringIO()
        with tempfile.TemporaryDirectory() as site, \
                mock.patch.object(sounds, "read_sound", side_effect=lambda *args: asked.append(args) or
                                  (read or self.READ)), \
                mock.patch.object(sounds, "census", return_value=census(data or self.MAP)), \
                mock.patch.dict(voice.BUILDS, {"ZZ": voice.BUILDS["AO"]}), contextlib.redirect_stdout(said):
            (Path(site) / "map_data_zz.json").write_text(json.dumps(data or self.MAP))
            (Path(site) / sounds.CATALOGUE).write_text(json.dumps(
                {"ZZ": {kind: {"sounds": entries} for kind, entries in cards.items()}}))
            dst = sounds.write_sounds("ZZ", GAME, ["one", "two"], out, Path(site))
        self.assertEqual(asked, [("ZZ", GAME, ["one", "two"], {"SoundEffect"})])
        return dst, said.getvalue()

    @staticmethod
    def held(out):
        return {p.relative_to(out).as_posix(): p.read_bytes() for p in sorted(out.rglob("*")) if p.is_file()}

    def test_it_writes_the_index_a_file_for_each_bank_it_names_and_a_file_for_each_body_those_name(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "site"
            dst, said = self.write(out)
            self.assertEqual(dst, out / "sounds_zz.json")
            with mock.patch.dict(voice.BUILDS, {"ZZ": voice.BUILDS["AO"]}):
                doc, texts, files = sounds.index("ZZ", GAME, {"Once": (ONCE, mapped("Lamp")),
                                                              "Hi": (self.HI, mapped("Fly"))},
                                                 self.READ.banks, self.READ.levels, 100, self.MAP, census(self.MAP))
            self.assertEqual(self.held(out), {"sounds_zz.json": json.dumps(doc, indent=1).encode(), **files,
                                              **{file: text.encode() for file, text in texts.items()}})
            self.assertEqual(files, {name(ONE): ONE, name(TWO): TWO})
            self.assertEqual((list(doc["sounds"]), list(doc["banks"])), (["Hi", "Once"], ["LOUD"]))
            self.assertIn("sounds: 2; banks: 1; bodies: 2, 96 bytes", said)
            self.assertIn("removed from it: 0", said)
            self.assertIn("sounds: 1; banks: 1; bodies: 2, 80 bytes", self.write(out, {"Fly": [self.entry("Hum")]})[1])

    def test_which_objects_stand_where_is_read_off_the_site_s_map_wherever_the_sound_is_written(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            (out / "map_data_zz.json").write_text(json.dumps(placed(("AA", [[]]), ("BB", [[]]))))
            self.write(out)
            self.assertEqual(sorted(json.loads((out / "sounds_zz.json").read_text())["sounds"]), ["Hi", "Once"])
            with self.assertRaises(SystemExit) as caught:
                self.write(out, data=placed(("AA", [["Fly"]]), ("BB", [[]])))
            self.assertIn("Lamp is to ask for Once, and the map's data places none", str(caught.exception))
            with mock.patch.object(sounds, "catalogue", return_value={"Lamp": [self.entry("Once")]}), \
                    mock.patch.object(sounds, "read_sound", return_value=self.READ), \
                    mock.patch.object(sounds, "census", return_value=census(self.MAP)), \
                    self.assertRaises(FileNotFoundError) as missed:
                sounds.write_sounds("ZZ", GAME, ["one", "two"], out)
            self.assertEqual(Path(missed.exception.filename), SITE / "map_data_zz.json")

    def test_it_leaves_the_folder_what_it_names_and_what_an_overlay_of_the_game_beside_it_names(self):
        kept, theirs, other = "sounds/zz/aaaaaaaaaaaa.vb", "sounds/zz/bbbbbbbbbbbb.vb", "sounds/yy/cccccccccccc.vb"
        stale = ["sounds/zz/000000000000.vb", "sounds/zz/deep/000000000000.vb", "sounds/zz/notes.txt", theirs,
                 "sounds/zz/cccccccccccc.vb", name(ONE).upper().replace("SOUNDS/ZZ", "sounds/zz").replace(".VB", ".vb")]
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            for rel in [kept, other, name(TWO), *stale]:
                (out / rel).parent.mkdir(parents=True, exist_ok=True)
                (out / rel).write_bytes(b"old")
            (out / "release_zz_eu.json").write_text(json.dumps({"paths": {"AA/1": {"sounds": [{"file": kept}]}},
                                                                "other": other}))
            (out / "release_yy_eu.json").write_text(json.dumps({"file": theirs}))
            (out / "music_zz.json").write_text(json.dumps({"file": "sounds/zz/000000000000.vb"}))
            before = self.held(out)
            _, said = self.write(out)
            after = self.held(out)
            index = json.loads(after["sounds_zz.json"])
            banks = set(index["banks"].values())
            self.assertEqual({rel for rel in after if rel.startswith("sounds/")},
                             {kept, other, name(ONE), name(TWO), *banks})
            self.assertEqual(sorted(p.name for p in (out / "sounds/zz").iterdir()),
                             sorted(Path(rel).name for rel in (kept, name(ONE), name(TWO), "banks")))
            self.assertEqual((after[kept], after[other], after[name(ONE)], after[name(TWO)]), (b"old", b"old", ONE, TWO))
            for rel in ("release_zz_eu.json", "release_yy_eu.json", "music_zz.json"):
                self.assertEqual(after[rel], before[rel])
            self.assertIn("removed from it: 6", said)

    def test_a_run_that_writes_no_bank_leaves_no_folder_of_banks(self):
        rolled = HUM._replace(name="Rolled", pitch_min=-200, pitch_max=200)
        read = sounds.Read({"SoundEffect": [rolled]}, self.READ.banks, self.READ.levels, 100)
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            self.write(out)
            self.assertTrue((out / "sounds/zz/banks").is_dir())
            _, said = self.write(out, {"Fly": [self.entry("Rolled")]}, read)
            index = json.loads((out / "sounds_zz.json").read_text())
            self.assertEqual((index["banks"], list(index["sounds"]["Rolled"]["refused"])), ({}, ["LOUD"]))
            self.assertEqual(list((out / "sounds/zz").iterdir()), [])
            self.assertIn("sounds: 1; banks: 0; bodies: 0, 0 bytes", said)

    def test_a_second_run_writes_the_same_bytes_and_removes_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            self.write(out)
            first = self.held(out)
            _, said = self.write(out)
            self.assertEqual(self.held(out), first)
            self.assertIn("removed from it: 0", said)

    def test_a_sound_is_the_row_of_the_main_table_its_id_names_and_a_pending_entry_asks_for_none(self):
        twice = sounds.Read({"SoundEffect": [HUM, ONCE, HUM._replace(note=60)]}, self.READ.banks, self.READ.levels,
                            100)
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            self.write(out, {"Fly": [self.entry("Hi"), self.entry("Ho", pending="M5")]})
            self.assertEqual(list(json.loads((out / "sounds_zz.json").read_text())["sounds"]), ["Hi"])
            self.write(out, {"Fly": [self.entry("Hum#2")]}, twice)
            self.assertEqual(json.loads((out / "sounds_zz.json").read_text())["sounds"]["Hum#2"]["note"], 60)
            for sid, read in (("Ho", None), ("Hum", twice), ("Hum#0", None), ("Hum#1", twice), ("Hum#9", twice),
                              ("spoken/0", None), ("seq/BELL", None), ("note/hum", None)):
                with self.subTest(sid=sid), self.assertRaises(SystemExit) as caught:
                    self.write(out, {"Fly": [self.entry(sid)]}, read)
                self.assertIn(f"sound: {sid} is", str(caught.exception))

    def test_what_the_reading_of_the_discs_refuses_is_refused_with_why_and_nothing_is_written(self):
        refusal = "0 candidates for the voices' levels, expected one"
        with tempfile.TemporaryDirectory() as tmp:
            with mock.patch.object(sounds, "catalogue", return_value={"Lamp": [self.entry("Once")]}), \
                    mock.patch.object(sounds, "read_sound", side_effect=RuntimeError(refusal)), \
                    self.assertRaises(SystemExit) as caught:
                sounds.write_sounds("ZZ", GAME, ["one"], Path(tmp))
            self.assertEqual(list(Path(tmp).iterdir()), [])
        self.assertEqual(str(caught.exception), f"sound: {refusal}")


class Switch(unittest.TestCase):
    """build_map.py --emit-sound"""
    MINE = {"AE": {"Mine": [{"id": "tick", "calls": [{"effect": "RedTick"}]}]}}

    def run_tool(self, *argv, cards=None):
        calls, said = [], io.StringIO()
        with mock.patch.object(sys, "argv", ["build_map.py", *argv]), \
                mock.patch.dict("os.environ", {"ODDWORLD_DISC_AO": "", "ODDWORLD_DISC_AE": ""}), \
                mock.patch.object(build_map, "catalogue", side_effect=lambda game_key: (cards or {}).get(game_key, {})), \
                mock.patch.object(build_map, "Disc", side_effect=lambda image: f"disc of {image}"), \
                mock.patch.object(build_map, "write_sounds", side_effect=lambda *args: calls.append(args)), \
                mock.patch.object(build_map, "ensure_tools", side_effect=AssertionError("a build went on")), \
                contextlib.redirect_stdout(said), contextlib.redirect_stderr(io.StringIO()):
            build_map.main()
        return calls, said.getvalue()

    def test_a_game_whose_catalogue_asks_for_no_sound_is_said_to_write_nothing_before_a_disc_is_asked_for(self):
        pending = {"AE": {"Mine": [{"id": "later", "pending": "M5", "calls": [{"effect": "RedTick"}]}]}}
        for cards in ({"AO": {"HintFly": [{"id": "hum", "calls": [{"effect": "HintFly"}]}]}}, pending):
            calls, said = self.run_tool("--game", "AE", "--emit-sound", cards=cards)
            self.assertEqual(calls, [])
            self.assertEqual(said, "AE: soundcards.json lists no sound of it a card offers, so no sound is written\n")

    def test_a_game_whose_catalogue_asks_for_a_sound_is_written_from_its_discs_and_nothing_else_is_built(self):
        with tempfile.TemporaryDirectory() as tmp:
            calls, said = self.run_tool("--game", "AE", "--emit-sound", "--disc", "one.bin", "two.bin", "--out", tmp,
                                        cards=self.MINE)
            self.assertEqual(said, "")
            self.assertEqual(len(calls), 1)
            game_key, game, discs, out = calls[0]
            self.assertEqual((game_key, discs, out), ("AE", ["disc of one.bin", "disc of two.bin"], Path(tmp)))
            self.assertEqual((game["sounds_file"], game["sounds_dir"]), ("sounds_ae.json", "sounds/ae"))
        with self.assertRaises(SystemExit) as caught:
            self.run_tool("--game", "AE", "--emit-sound", cards=self.MINE)
        self.assertEqual(caught.exception.code, 2)

    def test_a_build_goes_on_whatever_the_catalogue_asks_for(self):
        for cards in ({}, self.MINE):
            with self.subTest(cards=cards), self.assertRaisesRegex(AssertionError, "a build went on"):
                self.run_tool("--game", "AE", "--disc", "one.bin", "two.bin", cards=cards)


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

    def test_each_sound_is_asked_for_by_the_entries_whose_calls_name_it_but_one_a_milestone_is_to_bring(self):
        lamp = {"id": "once", "calls": [{"effect": "Once"}, {"effect": "Once"}]}
        fly = {"id": "both", "calls": [{"effect": "Once"}, {"effect": "Hum"}]}
        later = {"id": "later", "pending": "M5", "calls": [{"effect": "Ho"}]}
        self.assertEqual(sounds.asking({"Lamp": [lamp], "Fly": [fly, later]}),
                         {"Hum": [("Fly", fly)], "Once": [("Fly", fly), ("Lamp", lamp)]})
        self.assertEqual(list(sounds.asking({"Lamp": [lamp], "Fly": [fly]})), ["Hum", "Once"])
        self.assertEqual(sounds.asking({"Fly": [later]}), {})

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
