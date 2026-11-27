"""What the voice's trace adds to the two models it prints, and the numbers
the viewer's tests hold its port of them to: stdlib only, no disc."""

import collections
import contextlib
import io
import itertools
import json
import re
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import hintfly_trace  # noqa: E402
import voice_trace  # noqa: E402
from oddmap import spu, voice  # noqa: E402
from oddmap.fixed import s16  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402
from oddmap.sound import Effect  # noqa: E402

ROW = Effect("Bell", 0, 5, 60, 50, -8, 8)


def tone(file, **fields):
    """a tone as a sidecar lists one, plain but for the fields given"""
    return {"priority": 0, "mode": 4, "volume": 127, "pan": 64, "centre": 60, "shift": 0, "key_min": 0, "key_max": 127,
            "vibrato_width": 0, "vibrato_time": 0, "portamento_width": 0, "portamento_time": 0, "bend_min": 0,
            "bend_max": 0, "reserved1": 0xB1, "reserved2": 0xB2, "adsr1": 0x80FF, "adsr2": 0x5FC0, "program": 5,
            "body": 1, "reserved3": 0xC0, "reserved4": 0xC1, "reserved5": 0xC2, "reserved6": 0xC3, "file": file,
            **fields}


def body(*blocks):
    """a body of blocks, each (its header, its flags, its fourteen bytes in hexadecimal)"""
    return b"".join(bytes([header, flags]) + bytes.fromhex(nibbles) for header, flags, nibbles in blocks)


RAMP, ODD = "1032547698badcfe1032547698ba", "5a3c9e1f70b2d4865a3c9e1f70b2"
ONCE = body((0x04, 4, RAMP), (0x14, 1, ODD), (0x00, 0, "77" * 14))
ROUND = body((0x04, 6, RAMP), (0x14, 0, ODD), (0x23, 2, RAMP), (0x02, 3, ODD))
# a plain tone, and one quieter, to the left, its centre an octave up, shifted past a semitone and off the reverb
ONE = [tone("sounds/zz/a.vb", priority=3),
       tone("sounds/zz/b.vb", priority=9, mode=0, volume=100, pan=20, centre=72, shift=255, adsr1=0x1234, adsr2=0xFEDC,
            body=0)]
TABLES = voice_trace.Tables("AO", 100, {"Bell": (ROW, {"NONE": [], "ONE": ONE})},
                            {"sounds/zz/a.vb": ONCE, "sounds/zz/b.vb": ROUND})
PLAIN = {"file": "sounds/zz/a.vb", "pitch": 4096, "left": 2539, "right": 2539, "adsr1": 0x80FF, "adsr2": 0x5FC0,
         "reverb": True, "priority": 3, "rate": 4.0, "gains": [0.12201480567455292, 0.12201480567455292]}
OTHER = {"file": "sounds/zz/b.vb", "pitch": 2161, "left": 1573, "right": 158, "adsr1": 0x1234, "adsr2": 0xFEDC,
         "reverb": False, "priority": 9, "rate": 2.1103515625, "gains": [0.07559247314929962, 0.007592886686325073]}


class Trace(unittest.TestCase):
    def test_a_bank_is_the_rows_program_alone_counting_the_tones_listed_whole_and_centred(self):
        made = voice_trace.bank(ROW, ONE)
        self.assertEqual((made.header.programs, made.header.volume, made.header.pan), (1, 127, 64))
        self.assertEqual([number for number, held in enumerate(made.programs) if held.tones], [5])
        self.assertEqual((made.programs[5].tones, made.programs[5].volume, made.programs[5].pan), (2, 127, 64))
        self.assertEqual([(held.centre, held.shift, held.body) for held in made.tones[5]], [(60, 0, 1), (72, 255, 0)])
        self.assertEqual(voice.tones("AO", made, 5, 60), [0, 1])
        empty = voice_trace.bank(ROW, ())
        self.assertEqual((empty.header.programs, empty.tones, [held.tones for held in empty.programs]),
                         (0, {}, [0] * 128))

    def test_a_call_is_the_models_player_in_the_second_bank_opened_each_tone_a_voice_in_their_order(self):
        self.assertEqual(voice_trace.call(TABLES, "Bell", "ONE", 50), [PLAIN, OTHER])
        self.assertEqual(voice_trace.call(TABLES, "Bell", "ONE"), [PLAIN, OTHER])
        loud = voice_trace.call(TABLES, "Bell", "ONE", 200)
        self.assertEqual([(held["left"], held["right"]) for held in loud], [(16383, 16383), (10157, 1023)])
        swapped = voice_trace.Tables("AO", 100, {"Bell": (ROW, {"ONE": ONE[::-1]})}, {})
        self.assertEqual(voice_trace.call(swapped, "Bell", "ONE", 50), [OTHER, PLAIN])
        for to in (None, 16, 0):
            self.assertEqual(voice_trace.call(TABLES, "Bell", "NONE", 50, to), [])
        low = voice_trace.Tables("AO", 100, {"Bell": (ROW._replace(program=0, note=0), {"NONE": []})}, {})
        self.assertEqual(voice_trace.call(low, "Bell", "NONE", 50, 16), [])

    def rolled(self, dice, low, high):
        """the pitches the model's own player leaves the row's voices at, its roll made on the dice given"""
        world = voice.World("AO", dice)
        world.open(voice_trace.bank(ROW, ()))
        world.blocks = [world.open(voice_trace.bank(ROW, ONE))]
        mask = world.play(ROW, 50, low, high)
        return [held.pitch for index, held in enumerate(world.voices) if mask >> index & 1]

    def test_a_calls_pitch_is_what_the_players_roll_comes_to_and_none_changes_no_voice(self):
        def pitches(to):
            return [held["pitch"] for held in voice_trace.call(TABLES, "Bell", "ONE", 50, to)]

        self.assertEqual([pitches(to) for to in (None, 0, 16, -40)],
                         [[4096, 2161], [4096, 2290], [4125, 2307], [4008, 2249]])
        self.assertEqual(self.rolled((), 0, 0), pitches(None))
        self.assertEqual(self.rolled([0] * 256, 0, 1), pitches(0))
        self.assertEqual(self.rolled((), 16, 16), pitches(16))
        self.assertEqual(self.rolled((), -40, -40), pitches(-40))
        self.assertEqual(self.rolled([3] * 256, voice.UNPITCHED, voice.UNPITCHED), pitches(-5))
        self.assertNotEqual(pitches(-5), pitches(-40))
        self.assertEqual(pitches(0x7FFF), [0, 0])
        self.assertEqual(pitches(0x10010), pitches(16))

    def test_a_browser_plays_a_voice_at_its_rate_over_its_grids_and_each_side_at_its_gain_and_the_main_volumes(self):
        coarse = voice_trace.call(TABLES, "Bell", "ONE", 50, 16, 2)
        self.assertEqual([held["rate"] for held in coarse], [2.01416015625, 1.12646484375])
        self.assertEqual([held["gains"] for held in coarse], [PLAIN["gains"], OTHER["gains"]])
        raw = voice_trace.call(TABLES, "Bell", "ONE", 50, 16, 1)
        self.assertEqual([held["rate"] for held in raw], [1.007080078125, 0.563232421875])
        full = voice_trace.call(TABLES._replace(volume=127), "Bell", "ONE", 50)
        self.assertEqual([held["gains"] for held in full],
                         [[0.1549588032066822, 0.1549588032066822], [0.09600244089961052, 0.009642966091632843]])
        self.assertEqual([held["rate"] for held in full], [PLAIN["rate"], OTHER["rate"]])

    def test_calls_are_each_volume_at_each_pitch_and_one_the_model_refuses_is_told_in_its_words(self):
        got = voice_trace.calls(TABLES, "Bell", "ONE", [50, 200], [-7809, 16], 2)
        self.assertEqual({key: held for key, held in got.items() if key != "calls"},
                         {"game": "AO", "effect": "Bell", "bank": "ONE", "grid": 2})
        self.assertEqual([(made["volume"], made["pitch"], sorted(made)[1]) for made in got["calls"]],
                         [(50, -7809, "refused"), (50, 16, "voices"), (200, -7809, "refused"), (200, 16, "voices")])
        self.assertEqual(got["calls"][0]["refused"],
                         "a pitch read -17 halves off its table, where the console reads whatever lies there")
        self.assertEqual(got["calls"][1]["voices"], voice_trace.call(TABLES, "Bell", "ONE", 50, 16, 2))
        self.assertEqual(got["calls"][3]["voices"], voice_trace.call(TABLES, "Bell", "ONE", 200, 16, 2))
        self.assertEqual(voice_trace.calls(TABLES, "Bell", "NONE")["calls"],
                         [{"volume": 0, "pitch": None, "voices": []}])
        with self.assertRaisesRegex(ValueError, "off its table"):
            voice_trace.call(TABLES, "Bell", "ONE", 50, -7809)
        with self.assertRaisesRegex(ValueError, "ZZ's is no build of the library the model knows"):
            voice_trace.call(TABLES._replace(game="ZZ"), "Bell", "ONE", 50)

    def test_a_call_is_its_own_game_s_player_and_library_over_the_same_readings(self):
        theirs = TABLES._replace(game="AE")
        plain, other = voice_trace.call(theirs, "Bell", "ONE", 50)
        self.assertEqual(plain, {**PLAIN, "left": 6450, "right": 6450,
                                 "gains": [0.30996277928352356, 0.30996277928352356]})
        self.assertEqual(other, {**OTHER, "pitch": 2048, "left": 5078, "right": 1612, "rate": 2.0,
                                 "gains": [0.24402961134910583, 0.07746666669845581]})
        self.assertEqual(voice_trace.call(theirs, "Bell", "ONE"), [plain, other])
        self.assertEqual([[(held["left"], held["right"]) for held in voice_trace.call(tables, "Bell", "ONE", 6)]
                          for tables in (theirs, TABLES)], [[(774, 774), (609, 193)], [(101, 101), (62, 6)]])
        self.assertEqual([held["pitch"] for held in voice_trace.call(theirs, "Bell", "ONE", 50, 16)], [4125, 2307])
        self.assertEqual(voice_trace.calls(theirs, "Bell", "ONE", [6])["game"], "AE")

    def test_samples_are_told_by_their_count_their_digest_the_first_that_sounds_and_their_ends(self):
        self.assertEqual(voice_trace.told([0, 0, 5, -3, 7]), {
            "count": 5, "digest": "3c2fe7db7e6bc10cc83c100f20c2e63614a67d33", "sounds": 2, "first": [5, -3, 7],
            "last": [0, 5, -3, 7]})
        self.assertEqual(voice_trace.told([0, 0]), {
            "count": 2, "digest": "9069ca78e7450a285173431b3e52c5c25299e473", "sounds": None, "first": [],
            "last": [0, 0]})
        long = voice_trace.told(list(range(-2, 30)))
        self.assertEqual((long["sounds"], long["first"], long["last"]), (0, list(range(-2, 10)), [26, 27, 28, 29]))

    def test_a_body_is_its_samples_a_voice_at_each_pitch_and_a_grid_at_each_count_of_frames_to_a_sample(self):
        got = voice_trace.body(TABLES, "sounds/zz/a.vb", [0x2000, 0x3FFF], [4, 2, 1])
        self.assertEqual({key: held for key, held in got.items() if key not in ("samples", "voices", "grids")},
                         {"game": "AO", "body": "sounds/zz/a.vb", "bytes": 48, "end": 1, "repeat": False, "start": 0,
                          "loop": None})
        self.assertEqual(got["samples"], {
            "count": 56, "digest": "0346ae97dbddb1a869617a11fe18a9d0f9299b57", "sounds": 1,
            "first": [256, 512, 768, 1024, 1280, 1536, 1792, -2048, -1792, -1536, -1280, -1024],
            "last": [-3018, -1038, -462, -1714], "peak": [50, -3706]})
        voices = {pitch: voice_trace.told(spu.voice(ONCE, pitch)) for pitch in (0x2000, 0x3FFF, 0x400, 0x800, 0x1000)}
        self.assertEqual(got["voices"], {pitch: voices[pitch] for pitch in (0x2000, 0x3FFF)})
        self.assertEqual([(held["count"], held["first"][:4]) for held in got["voices"].values()],
                         [(23, [254, 764, 1274, 1176]), (13, [254, 1273, -1787, -767])])
        self.assertEqual(got["grids"], {4: voices[0x400], 2: voices[0x800], 1: voices[0x1000]})
        self.assertEqual([held["count"] for held in got["grids"].values()], [177, 89, 45])
        self.assertEqual(voice_trace.sampled(body((0x00, 1, "77" * 14)), grids=())["samples"]["peak"], [0, 0x7000])
        plain = voice_trace.body(TABLES, "sounds/zz/a.vb")
        self.assertEqual((plain["voices"], plain["grids"]), ({}, {4: got["grids"][4]}))
        with self.assertRaisesRegex(ValueError, "never ends"):
            voice_trace.body(TABLES, "sounds/zz/b.vb")
        self.assertEqual(voice_trace.sampled(ROUND, grids=())["loop"], 0)

    def test_a_sweep_is_every_effect_in_every_bank_at_its_rows_volume_and_every_body(self):
        once = voice_trace.Tables("AO", 100, TABLES.effects, {"sounds/zz/a.vb": ONCE})
        got = voice_trace.sweep(once)
        self.assertEqual(got, {"game": "AO", "volume": 100, "grid": 4,
                               "effects": {"Bell": {"NONE": [], "ONE": [PLAIN, OTHER]}},
                               "bodies": {"sounds/zz/a.vb": voice_trace.sampled(ONCE)}})
        self.assertEqual(voice_trace.sweep(once, 2), {
            "game": "AO", "volume": 100, "grid": 2,
            "effects": {"Bell": {"NONE": [], "ONE": voice_trace.call(TABLES, "Bell", "ONE", finer=2)}},
            "bodies": {"sounds/zz/a.vb": voice_trace.sampled(ONCE, grids=(2,))}})

    def test_the_shipped_tables_are_a_games_main_volume_its_effects_by_bank_and_the_bodies_they_name(self):
        shipped = voice_trace.committed("AO")
        self.assertEqual((shipped.game, shipped.volume, list(shipped.effects)),
                         ("AO", 127, ["GreenTick", "HintFly", "LCDScreen", "MenuNavigation", "RedTick"]))
        row, banks = shipped.effects["HintFly"]
        self.assertEqual(row, Effect("HintFly", 0, 27, 60, 50, -127, 127))
        self.assertEqual((len(banks), banks["D2ENDER"], len(banks["E1SNDFX"])), (7, [], 1))
        self.assertEqual([(file, len(data)) for file, data in shipped.bodies.items()],
                         [("sounds/ao/53dadcc3cf51.vb", 2128), ("sounds/ao/70dce2fd71b6.vb", 2240),
                          ("sounds/ao/98d040cbc914.vb", 3584), ("sounds/ao/ace85db58d6d.vb", 3008),
                          ("sounds/ao/c26623e8284f.vb", 3152), ("sounds/ao/e65f2a6fe42f.vb", 2272)])
        self.assertEqual(banks["MLSNDFX"][0]["file"], "sounds/ao/70dce2fd71b6.vb")

    def test_a_sweep_of_each_games_shipped_tables_keys_a_voice_for_every_tone_listed_by_its_own_build(self):
        for game_key in sorted(voice_trace.GAMES):
            shipped = voice_trace.committed(game_key)
            swept = voice_trace.sweep(shipped)["effects"]
            self.assertEqual(shipped.game, game_key)
            for word, (_, banks) in shipped.effects.items():
                for bank, tones in banks.items():
                    with self.subTest(game=game_key, word=word, bank=bank):
                        self.assertEqual([held["file"] for held in swept[word][bank]],
                                         [tone["file"] for tone in tones])
        ticked = voice_trace.call(voice_trace.committed("AE"), "RedTick", "MINES", 35)
        self.assertEqual([(held["pitch"], held["left"], held["right"]) for held in ticked], [(0x1000, 0xDE3, 0xDE3)])
        ticked = voice_trace.call(voice_trace.committed("AO"), "RedTick", "RFSNDFX", 35)
        self.assertEqual([(held["pitch"], held["left"], held["right"]) for held in ticked], [(0x1000, 0x303, 0x303)])

    def printed(self, *argv):
        """what the trace prints for its arguments, read back"""
        said = io.StringIO()
        with contextlib.redirect_stdout(said):
            voice_trace.main(list(argv))
        return json.loads(said.getvalue())

    def refused(self, *argv):
        """what the trace says of arguments it will not take"""
        said = io.StringIO()
        with contextlib.redirect_stderr(said), self.assertRaises(SystemExit) as stopped:
            voice_trace.main(list(argv))
        return f"{said.getvalue()}{stopped.exception.code}"

    def test_the_trace_prints_the_run_its_arguments_name(self):
        shipped = voice_trace.committed("AO")
        long = "sounds/ao/e65f2a6fe42f.vb"

        def read(out):
            return json.loads(json.dumps(out))

        self.assertEqual(self.printed("AO"), read(voice_trace.sweep(shipped)))
        self.assertEqual(self.printed("AO", "--grid", "2"), read(voice_trace.sweep(shipped, 2)))
        self.assertEqual(self.printed("AO", "HintFly", "D2ENDER"),
                         read(voice_trace.calls(shipped, "HintFly", "D2ENDER")))
        got = self.printed("AO", "HintFly", "E1SNDFX", "--volume", "22,0x18", "--pitch=-122..-120,5", "--grid", "2")
        self.assertEqual(got, read(voice_trace.calls(shipped, "HintFly", "E1SNDFX", [22, 24], [-122, -121, -120, 5],
                                                     2)))
        self.assertEqual([(made["volume"], made["pitch"]) for made in got["calls"]],
                         [(volume, to) for volume in (22, 24) for to in (-122, -121, -120, 5)])
        got = self.printed("AO", long, "--at", "0x1000,16382..16383", "--grid", "4,1")
        self.assertEqual(got, read(voice_trace.body(shipped, long, [0x1000, 0x3FFE, 0x3FFF], [4, 1])))
        self.assertEqual((list(got["voices"]), list(got["grids"])), (["4096", "16382", "16383"], ["4", "1"]))
        self.assertEqual(got["grids"]["1"], got["voices"]["4096"])
        self.assertEqual(self.printed("AO", long), read(voice_trace.body(shipped, long)))

    def test_the_trace_refuses_what_is_no_run_of_the_models(self):
        call, held = ("AO", "HintFly", "E1SNDFX"), ("AO", "sounds/ao/e65f2a6fe42f.vb")
        for argv, why in [
            (("AO", "HintFly", "E1SNDFX", "now"), "after the game comes nothing, an effect's word and a bank, or a"),
            (("AO", "--volume", "5"), "a game's effects and bodies take --grid alone, and one"),
            (("AO", "--pitch", "5"), "a game's effects and bodies take --grid alone, and one"),
            (("AO", "--at", "5"), "a game's effects and bodies take --grid alone, and one"),
            (("AO", "--grid", "4,2"), "a game's effects and bodies take --grid alone, and one"),
            (("AO", "--grid", "3"), "--grid takes counts of frames to a sample that divide"),
            (("AO", "--grid", "0"), "--grid takes counts of frames to a sample that divide"),
            (("AO", "--grid", "8192"), "--grid takes counts of frames to a sample that divide"),
            ((*held, "--grid", "4,3"), "--grid takes counts of frames to a sample that divide"),
            ((*call, "--at", "5"), "a call takes --volume, --pitch and one --grid"),
            ((*call, "--grid", "4,2"), "a call takes --volume, --pitch and one --grid"),
            ((*call, "--volume", "loud"), "--volume takes whole numbers between commas"),
            ((*call, "--pitch", "5..3"), "--pitch takes whole numbers between commas"),
            ((*call, "--pitch", "5.."), "--pitch takes whole numbers between commas"),
            ((*call, "--pitch", "..5"), "--pitch takes whole numbers between commas"),
            ((*held, "--volume", "5"), "a body takes --at and --grid"),
            ((*held, "--pitch", "5"), "a body takes --at and --grid"),
            ((*held, "--at", "1.5"), "--at takes whole numbers between commas"),
            ((*held, "--at", "0"), "a voice that never ends, asked for all its frames"),
            (("AO", "HintFly", "NOWHERE"), "the sidecar lists no effect HintFly in a bank NOWHERE"),
            (("AO", "Bell", "E1SNDFX"), "the sidecar lists no effect Bell in a bank E1SNDFX"),
            (("AO", "sounds/ao/none.vb"), "the sidecar names no body sounds/ao/none.vb"),
            (("ZZ",), "invalid choice"),
        ]:
            with self.subTest(argv=argv):
                self.assertIn(why, self.refused(*argv))
        with tempfile.TemporaryDirectory() as bare, mock.patch.object(voice_trace, "SITE", Path(bare)):
            self.assertEqual(self.refused("AO"), "the site ships no sound of AO's")


def source(name):
    """a unit test's source on one line, its brackets closed up"""
    text = " ".join((ROOT / "tests" / "unit" / name).read_text().split())
    for old, new in (("[ ", "["), (", ]", "]"), ("{ ", "{"), (", }", "}"), (" }", "}"), ("( ", "("), (", )", ")")):
        text = text.replace(old, new)
    return text


def text(value):
    """a number or a list as a test writes it: a whole number bare"""
    return re.sub(r"(\d)\.0(?!\d)", r"\1", json.dumps(value))


def bodies(held):
    """(the bodies a unit test's source makes up, by name, each block its header, its flags and the fourteen
    bytes it names; those bytes by name)"""
    nibbles = dict(re.findall(r'const (\w+) = "([0-9a-f]{28})";', held))
    for names, pairs, times in re.findall(r'const \[([\w, ]+)\] = \[("[\w", ]+")\]\.map\(\(byte\) => '
                                          r"byte\.repeat\((\d+)\)\);", held):
        nibbles.update(zip(names.split(", "), (json.loads(pair) * int(times) for pair in pairs.split(", "))))
    made = re.findall(r"const (\w+) = body\(((?:\[0x[0-9a-f]{2}, \d, \w+\](?:, )?)+)\);", held)
    return {name: b"".join(bytes([int(header, 16), int(flags)]) + bytes.fromhex(nibbles[part])
                           for header, flags, part in re.findall(r"\[(0x[0-9a-f]{2}), (\d), (\w+)\]", blocks))
            for name, blocks in made}, nibbles


def tones(held):
    """what sets apart each tone a unit test's source makes of the hum's, by the tone's name"""
    return {name: {key: json.loads(value) if value[0] == '"' else int(value, 0)
                   for key, value in re.findall(r'(\w+): ("[^"]*"|0x[0-9a-f]+|-?\d+)', fields)}
            for name, fields in re.findall(r"const (\w+) = \{\.\.\.HUM, ([^{}]*)\};", held)}


class PortLiterals(unittest.TestCase):
    """the numbers the viewer's tests hold its port of the two models to are
    the models', over the sidecar and the bodies the viewer ships and over
    the bodies and tones the tests make up"""
    WORD, BANK = "HintFly", "E1SNDFX"
    # each call the two tests make over what the site ships, as written, and how often: one more is a run to make here
    KEYED = {"keyed(ROW, bank, 0)": 2, "keyed(ROW, bank, 0, null)": 1, 'keyed(ROW, "NOWHERE", 50, 7)': 1,
             'keyed(ROW, "E1SNDFX", volume)': 2, 'keyed(ROW, "E1SNDFX", 24, to)': 3, "keyed(ROW, bank, 24, to)": 1,
             'keyed(ROW, "E1SNDFX", volume, to)': 1}
    VOICED = {'voices(heard, SOUNDS, "E1SNDFX")': 2, 'voices(heard, SOUNDS, "MLSNDFX")': 1,
              'voices(heard, SOUNDS, "D1SNDFX")': 1, 'voices(heard, SOUNDS, "D2ENDER")': 1,
              'voices(heard, SOUNDS, "NOWHERE")': 1, "voices(heard, SOUNDS, null)": 1,
              'voices([{...heard[0], effect}], SOUNDS, "E1SNDFX")': 1}
    READ, HEARD, PLAYED = 7, 2, 4   # the bodies the one reads off the site; the other's swarms and its banks' files
    # how often each test asks each thing a model answers: once more is a run for a test here to make
    ASKED = ({"balance": 1, "bend": 1, "clamp": 1, "decode": 8, "ends": 4, "gain": 2, "gauss": 1, "grid": 6,
              "keyed": 16, "main": 1, "pitch": 5, "place": 1, "rate": 1, "repitch": 9, "shape": 5, "sides": 7,
              "sounded": 10, "step": 1, "stream": 2, "taken": 3, "voice": 17},
             {"bodyBuffer": 1, "bodyFiles": 6, "grid": 1, "keyed": 4, "sounded": 4, "voices": 11})

    @classmethod
    def setUpClass(cls):
        cls.tables = voice_trace.committed("AO")
        cls.flies = hintfly_trace.committed()
        cls.spu, cls.mix = source("spu.test.js"), source("soundmix.test.js")
        cls.bodies, cls.nibbles = bodies(cls.spu)
        cls.row, banks = cls.tables.effects[cls.WORD]
        cls.hum = banks[cls.BANK][0]

    def stands(self, held, literal):
        self.assertEqual(held.count(literal), 1, f"{literal[:90]} in the test's source")

    def one(self, held, pattern):
        """what a pattern holds of a test's source, which it is to match once"""
        found = re.findall(pattern, held)
        self.assertEqual(len(found), 1, f"{pattern} in the test's source")
        return found[0]

    def table(self, held, before, after, rows):
        """the one array a test's source holds between two texts, read, of so many rows"""
        found = json.loads(self.one(held, re.escape(before) + r"(\[[^;(){}=]*?\])" + re.escape(after)))
        self.assertEqual(len(found), rows, before)
        return found

    def refused(self, why, answer, *args):
        """a model's words for what it refuses, which are to hold a text"""
        with self.assertRaises(ValueError) as refusal:
            answer(*args)
        self.assertIn(why, str(refusal.exception))

    def answers(self, held, why, answer, *args):
        """a model answers what the test holds, or refuses where the test holds none"""
        if held is None:
            self.refused(why, answer, *args)
        else:
            self.assertEqual(answer(*args), held, args[:-1])

    def flagged(self, *flags):
        """a body of blocks of no sound, each flagged as given, as the test makes one"""
        return b"".join(bytes([0, flag]) + bytes.fromhex(self.nibbles["NONE"]) for flag in flags)

    def toned(self, *given):
        """(a bank whole and centred, its one tone) for the tone the test makes of a centre, a shift, a volume
        and a pan, each the test's own where none is given"""
        own = self.one(self.spu, r"const tone = \(centre = (\d+), shift = (\d+), volume = (\d+), pan = (\d+)\) => "
                       r"\(\{centre, shift, volume, pan\}\);")
        fields = dict(zip(("centre", "shift", "volume", "pan"), [*given, *map(int, own[len(given):])]))
        made = voice_trace.bank(self.row, [{**self.hum, **fields}])
        return made, made.tones[self.row.program][0]

    def sidecar(self, held, names, main=None, **row):
        """the tables of a sidecar whose one row keys, in a bank of its own, tones a test makes of the hum's"""
        made = dict(tones(held), HUM={})
        return voice_trace.Tables("AO", self.tables.volume if main is None else main,
                                  {"Row": (self.row._replace(**row), {"BANK": [{**self.hum, **made[name]}
                                                                               for name in names]})}, {})

    def voice(self, bank, volume=0, to=None, finer=voice_trace.GRID):
        """the one voice a call for the hint fly's row keys in a bank, its two sides alike"""
        (held,) = voice_trace.call(self.tables, self.WORD, bank, volume, to, finer)
        self.assertEqual((held["left"], held["gains"][0]), (held["right"], held["gains"][1]))
        return held

    def test_the_calls_the_tests_make_and_the_bodies_they_read_are_the_ones_made_here(self):
        self.assertEqual(collections.Counter(re.findall(r"\bkeyed\(ROW, [^()]*\)", self.spu)), self.KEYED)
        self.assertEqual(len(re.findall(r"\bshipped\(", self.spu)), self.READ)
        self.assertEqual(collections.Counter(re.findall(r"\bvoices\([^()]*SOUNDS, [^()]*\)", self.mix)), self.VOICED)
        self.assertEqual(len(re.findall(r"= heardOf\(", self.mix)), self.HEARD)
        self.assertEqual(len(re.findall(r"\bbodyFiles\(SOUNDS, ", self.mix)), self.PLAYED)
        for held, asked in zip((self.spu, self.mix), self.ASKED):
            self.assertEqual(collections.Counter(re.findall(rf"\b({'|'.join(asked)})\(", held)), asked)
        file = voice_trace.GAMES[self.tables.game]["sounds_file"]
        self.stands(self.spu, 'const site = new URL("../../public/", import.meta.url); '
                    f'const SOUNDS = JSON.parse(readFileSync(new URL("{file}", site), "utf8"));')
        self.stands(self.mix, f'const SOUNDS = pub("{file}");')
        self.stands(self.spu, f"const ROW = SOUNDS.effects.{self.WORD};")
        self.stands(self.spu, f"assert.equal(SOUND_GRID, {voice_trace.GRID});")
        config = " ".join((ROOT / "public" / "js" / "config.js").read_text().split())
        self.stands(config, f"export const SOUND_GRID = {voice_trace.GRID};")

    def test_the_samples_the_test_decodes_a_shipped_body_to_are_the_models(self):
        for row in self.table(self.spu, "const DECODED = ", ";", 2):
            got = voice_trace.body(self.tables, row[0], grids=())
            samples = got["samples"]
            self.assertEqual(row, [row[0], got["end"], got["start"], samples["count"], samples["digest"],
                                   samples["sounds"], samples["first"], *samples["peak"], samples["last"]])
            self.assertEqual((got["repeat"], got["loop"]), (False, None), row[0])
        self.stands(self.spu, 'const digest = (samples) => createHash("sha1") '
                    '.update(new Uint8Array(Int16Array.from(samples).buffer)) .digest("hex");')
        self.stands(self.spu, "assert.deepEqual(shape(held), {end, repeat: false, start}, file); "
                    "const {samples, loop} = decode(held); "
                    "assert.deepEqual([samples.length, loop, digest(samples)], [count, null, sha], file); "
                    "assert.equal(samples.findIndex((sample) => sample !== 0), sounds, file); "
                    "assert.deepEqual([...samples.subarray(sounds, sounds + 12)], first, file); "
                    "assert.deepEqual([samples[peak], Math.max(...[...samples].map(Math.abs))], [loudest, loudest], "
                    "file); assert.deepEqual([...samples.subarray(-4)], last, file); "
                    "assert.deepEqual(taken(held, count), [...samples], file);")
        for data in self.tables.bodies.values():
            self.assertEqual(list(spu.stream(data)), spu.decode(data).samples)

    def test_the_grids_the_test_draws_of_a_shipped_body_are_the_models_voice_at_each_grids_pitch(self):
        coarse = int(self.one(self.spu, r"const half = grid\(held, (\d+)\);"))
        pad = int(self.one(self.spu, r"assert\.equal\(drawn\.length, count \+ (\d+), file\);"))
        self.stands(self.spu, "const drawn = grid(held); assert.ok(drawn instanceof Float32Array, file); "
                    "const frames = drawn.subarray(0, count).map((part) => part * 0x8000); "
                    "assert.ok(frames.every(Number.isInteger), file); assert.equal(digest(frames), sha, file); "
                    "assert.equal(frames.findIndex((frame) => frame !== 0), sounds, file); "
                    "assert.deepEqual([...frames.subarray(sounds, sounds + 12)], first, file); "
                    "assert.deepEqual([...frames.subarray(-4)], last, file); "
                    f"assert.deepEqual([...grid(held, {voice_trace.GRID})], [...drawn], file); "
                    f"const half = grid(held, {coarse}); "
                    "assert.equal(digest(half.subarray(0, fewer).map((part) => part * 0x8000)), coarser, file); "
                    f"assert.equal(half.length, fewer + {pad}, file);")
        pitch = 0x1000 // voice_trace.GRID
        self.stands(self.spu, f"const whole = voice(held, {pitch:#x});")
        some = int(self.one(self.spu, rf"assert\.deepEqual\(\[\.\.\.voice\(held, {pitch:#x}, (\d+)\)\], "
                            r"\[\.\.\.whole\.subarray\(0, \1\)\], file\);"))
        more = int(self.one(self.spu, rf"const longer = voice\(held, {pitch:#x}, count \+ (\d+)\);"))
        self.stands(self.spu, f"assert.equal(longer.length, count + {more}, file); "
                    "assert.equal(digest(longer.subarray(0, count)), sha, file); "
                    "assert.ok(longer.subarray(count).every((frame) => frame === 0), file);")
        for row in self.table(self.spu, "const GRIDS = ", ";", 2):
            fine, half = voice_trace.body(self.tables, row[0], grids=(voice_trace.GRID, coarse))["grids"].values()
            self.assertEqual(row, [row[0], fine["count"], fine["digest"], fine["sounds"], fine["first"], fine["last"],
                                   half["count"], half["digest"]])
            data = self.tables.bodies[row[0]]
            whole = spu.voice(data, pitch)
            self.assertEqual(spu.voice(data, pitch, some), whole[:some], row[0])
            self.assertEqual(spu.voice(data, pitch, len(whole) + more), whole + [0] * more, row[0])

    def test_the_buffer_the_test_makes_of_a_shipped_body_is_as_long_as_the_models_grid_and_at_the_spus_rate(self):
        pad = int(self.one(self.spu, r"assert\.equal\(drawn\.length, count \+ (\d+), file\);"))
        self.stands(self.spu, f"assert.equal(HERTZ, {voice.HERTZ});")
        long = self.one(self.mix, r"const bytes = new Uint8Array\(readFileSync\(new URL\(`\.\./\.\./public/"
                        r"\$\{(\w+)\}`, import\.meta\.url\)\)\); const made = bodyBuffer\(bytes\);")
        file = self.one(self.mix, rf'\b{long} = "([^"]+)"')
        frames = voice_trace.body(self.tables, file)["grids"][voice_trace.GRID]["count"] + pad
        self.stands(self.mix, f"const BUFFER = {{length: {frames}}};")
        self.stands(self.mix, f"assert.deepEqual(made.shape, {{length: {frames}, sampleRate: {voice.HERTZ}}});")

    def test_the_voices_the_test_draws_of_a_shipped_body_are_the_models_at_each_pitch(self):
        fastest = int(self.one(self.spu, r"VOICES\.filter\(\(\[, at\]\) => at === (\w+)\)"), 0)
        faster = self.one(self.spu, r"for \(const faster of \[(0x[0-9a-f]+(?:, 0x[0-9a-f]+)*)\]\)").split(", ")
        wrapped = int(self.one(self.spu, r"voice\(shipped\(file\), (0x[0-9a-f]+)\)\), sha, file\)"), 0)
        held = 0
        for file, at, count, sha in self.table(self.spu, "const VOICES = ", ";", 8):
            pitches = [at] + [int(past, 0) for past in faster] * (at == fastest)
            for got in voice_trace.body(self.tables, file, pitches, ())["voices"].values():
                self.assertEqual((got["count"], got["digest"]), (count, sha), (file, at))
            held += len(pitches) > 1
        self.assertEqual((held, len(faster)), (2, 3))
        for file, _, sha, *_ in self.table(self.spu, "const GRIDS = ", ";", 2):
            self.assertEqual(voice_trace.body(self.tables, file, [wrapped], ())["voices"][wrapped]["digest"], sha)

    def test_the_voice_the_test_holds_the_rows_own_call_to_in_every_bank_is_the_models(self):
        banks = voice_trace.sweep(self.tables)["effects"][self.WORD]
        keys = [bank for bank, held in banks.items() if held]
        self.assertEqual((len(keys), len(banks)), (6, 7))
        self.stands(self.spu, f"tones(ROW, bank).length), {json.dumps(keys)});")
        self.stands(self.spu, "assert.equal(voices.length, held.length ? 1 : 0, bank);")
        own = self.voice(self.BANK)
        self.stands(self.spu, "const [word, left, right, adsr1, adsr2, reverb, priority] = "
                    + text([own[part] for part in ("pitch", "left", "right", "adsr1", "adsr2", "reverb", "priority")])
                    + ";")
        self.stands(self.spu, f"const [speed, part] = {text([own['rate'], own['gains'][0]])};")
        other = {}
        for bank in keys:
            held = self.voice(bank)
            self.assertEqual(banks[bank], [held])
            self.assertEqual(held, {**own, "file": held["file"], "adsr2": held["adsr2"]}, bank)
            if held["adsr2"] != own["adsr2"]:
                other[bank] = held["adsr2"]
        (bank, second), = other.items()
        self.stands(self.spu, f'const second = bank === "{bank}" ? {second} : adsr2;')

    def test_the_sides_the_test_holds_a_volume_to_are_the_models(self):
        after = f') {{const [held] = keyed(ROW, "{self.BANK}", volume);'
        for volume, side in self.table(self.spu, "for (const [volume, side] of ", after, 25):
            self.assertEqual(self.voice(self.BANK, volume)["left"], side, volume)

    def test_the_pitches_the_test_holds_a_changed_voice_to_are_the_models(self):
        low, high, volume = -260, 260, 24
        self.stands(self.spu, f"for (let to = {low}; to <= {high}; to++) {{if (to === 0) continue; "
                    f'const [{{pitch: word}}] = keyed(ROW, "{self.BANK}", {volume}, to); '
                    "if (runs.at(-1) !== word) runs.push(to, word);}")
        runs = []
        for to in (to for to in range(low, high + 1) if to):
            word = self.voice(self.BANK, volume, to)["pitch"]
            if runs[-1:] != [word]:
                runs += [to, word]
        self.stands(self.spu, f"assert.deepEqual(runs, {json.dumps(runs)});")
        after = (f') if (word === null) assert.throws(() => keyed(ROW, "{self.BANK}", {volume}, to), /off its table/, '
                 f'`${{to}}`); else assert.equal(keyed(ROW, "{self.BANK}", {volume}, to)[0].pitch, word, `${{to}}`);')
        far = self.table(self.spu, "for (const [to, word] of ", after, 11)
        made = voice_trace.calls(self.tables, self.WORD, self.BANK, [volume], [to for to, _ in far])["calls"]
        for (to, word), got in zip(far, made):
            if word is None:
                self.assertIn("off its table", got["refused"], to)
            else:
                self.assertEqual([held["pitch"] for held in got["voices"]], [word], to)

    def test_the_words_the_test_digests_of_the_hum_at_every_pitch_that_reads_its_table_are_the_models(self):
        low, high, volume = -4607, 0x7FFF, 24
        after = (f") {{const words = []; for (let to = {low}; to <= {high:#x}; to++) {{const [{{pitch: word}}] = "
                 f"keyed(ROW, bank, {volume}, to);")
        sha = self.one(self.spu, r'const sha = "([0-9a-f]{40})"; for \(const bank of ')
        for bank in self.table(self.spu, "for (const bank of ", after, 3):
            made = voice_trace.calls(self.tables, self.WORD, bank, [volume], range(low, high + 1))["calls"]
            self.assertEqual([got for got in made if len(got.get("voices", ())) != 1], [], bank)
            words = [got["voices"][0]["pitch"] for got in made]
            self.assertEqual([word for word in words if not 0 <= word <= 0xFFFF], [], bank)
            self.assertEqual(spu.digest([s16(word) for word in words]), sha, bank)
        self.stands(self.spu, "assert.ok(Number.isInteger(word) && word >= 0 && word <= 0xffff, "
                    "`${bank} at ${to}: ${word}`); words.push(word);} assert.equal(digest(words), sha, bank);")

    def test_what_the_test_has_a_browser_play_of_a_voice_is_the_models(self):
        volume, to, word, side, speed, part = self.table(
            self.spu, "const [volume, to, word, side, speed, part] = ", ";", 6)
        got = self.voice(self.BANK, volume, to)
        self.assertEqual([got["pitch"], got["left"], got["rate"], got["gains"][0]], [word, side, speed, part])
        coarse = int(self.one(self.spu, r"sounded\(held, SOUNDS\.volume, (\d+)\)\.rate"))
        self.stands(self.spu, f"assert.equal(sounded(held, SOUNDS.volume, {coarse}).rate, "
                    f"{text(self.voice(self.BANK, volume, to, coarse)['rate'])});")
        self.stands(self.spu, f'assert.equal(sounded(keyed(ROW, "{self.BANK}", volume)[0], SOUNDS.volume).rate, '
                    f"{text(self.voice(self.BANK, volume)['rate'])});")

    def askings(self, seed, ticks):
        """[tick, volume, pitch] of every asking of a swarm at rest, its cursors from a seed"""
        rest = hintfly_trace.trace(self.flies, 0, ticks, seed=seed)["sounds"]
        return [[int(part) for part in asked.split(":")] for asked in rest.get(self.WORD, "").split()]

    def swarms(self):
        """the swarms the test has a pass hear as a path places them: each its name there, its place among its
        path's objects, the bank of its level, the ticks it is heard through and the askings the test holds"""
        runs = re.findall(r'const (\w+) = placed\("\w+", \d+, (\d+)\); assert\.deepEqual\(\[\1\.cam\.name, '
                          r'bankOf\(SOUNDS, \1\.lvl\)\], \["\w+", "(\w+)"\]\); const heard = heardOf\(\1, (\d+)\); '
                          r"assert\.deepEqual\(told\(heard\), (\[.*?\])\);", self.mix)
        self.assertEqual(len(runs), self.HEARD)
        return [(name, int(place), bank, int(ticks), json.loads(held)) for name, place, bank, ticks, held in runs]

    def test_the_askings_the_test_has_a_pass_hear_of_a_swarm_are_the_hint_flys_models(self):
        seed = int(self.one(self.mix, r"const swarm = \(seed = (\d+)\) =>"))
        ticks = int(self.one(self.mix, r"for \(let tick = 1; tick <= (\d+); tick\+\+\) for \(let pass = 0;"))
        self.stands(self.mix, f"const ASKINGS = {json.dumps(self.askings(seed, ticks))};")
        for name, place, _, ticks, held in self.swarms():
            self.assertEqual(held, self.askings(place & 255, ticks), name)

    def test_the_voices_the_test_has_a_pass_start_of_an_asking_are_the_models(self):
        files = dict(zip(("LONG", "SHORT"), self.one(self.mix, r'const LONG = "([^"]+)", SHORT = "([^"]+)";')))
        sounding = self.table(self.mix, "const SOUNDING = ", ";", 7)
        heard = []
        for name, _, bank, _, asked in self.swarms():
            made = [voice_trace.call(self.tables, self.WORD, bank, volume, to) for _, volume, to in asked]
            heard.append(any(made))
            if not any(made):
                self.stands(self.mix, f'assert.deepEqual(voices(heard, SOUNDS, "{bank}"), []);')
                continue
            self.stands(self.mix, f'voices(heard, SOUNDS, "{bank}"), '
                        f"SOUNDING.map(([rate, gain]) => voiced({name}.record, LONG, rate, gain)));")
            self.assertEqual([[(held["file"], held["rate"], *held["gains"]) for held in voices] for voices in made],
                             [[(files["LONG"], rate, gain, gain)] for rate, gain in sounding], name)
        self.assertEqual(heard, [True, False])
        rate, gain = self.table(self.mix, "const [rate, gain] = ", ";", 2)
        volume = int(self.one(self.mix, r"const heard = \[\{record, effect, tick: 1, pitch: null, volume: (\d+)\}\];"))
        self.stands(self.mix, f'const [record, effect] = [{{}}, "{self.WORD}"];')
        loud = re.findall(r'assert\.deepEqual\(voices\(heard, SOUNDS, "(\w+)"\), '
                          r"\[voiced\(record, (LONG|SHORT), rate, gain(?:, (\w+))?\)\]\);", self.mix)
        self.assertEqual([(file, named) for _, file, named in loud], [("SHORT", ""), ("LONG", "d1")])
        words = ("priority", "adsr1", "adsr2")
        for bank, file, named in loud:
            held, tone = self.voice(bank, volume), self.hum
            if named:
                self.stands(self.mix, f"const {named} = SOUNDS.effects.{self.WORD}.tones.{bank}[0]; "
                            f"assert.notEqual({named}.adsr2, HUM.adsr2);")
                tone = self.tables.effects[self.WORD][1][bank][0]
                self.assertNotEqual(tone["adsr2"], self.hum["adsr2"])
            self.assertEqual([held["file"], held["rate"], held["gains"][0], held["reverb"]],
                             [files[file], rate, gain, True], bank)
            self.assertEqual([held[word] for word in words], [tone[word] for word in words], bank)
        to, volume, bank, count = self.one(
            self.mix, r'const heard = \[\{record: \{\}, effect: "HintFly", tick: 1, pitch: (-?\d+), volume: (\d+)\}\]; '
            r'assert\.equal\(voices\(heard, SOUNDS, "(\w+)"\)\.length, (\d+)\);')
        self.assertEqual(len(voice_trace.call(self.tables, self.WORD, bank, int(volume), int(to))), int(count))

    def test_the_files_the_test_has_a_bank_play_are_the_ones_the_models_voices_play_there_of_the_effects_heard(self):
        files = dict(zip(("LONG", "SHORT"), self.one(self.mix, r'const LONG = "([^"]+)", SHORT = "([^"]+)";')))
        hearing = " ".join((ROOT / "public" / "js" / "engine" / "hearing.js").read_text().split())
        heard = re.findall(r"(\w+): \w+", self.one(hearing, r"const TESTS = \{([^{}]*)\};"))
        self.assertIn(self.WORD, heard)
        swept = [banks for word, banks in voice_trace.sweep(self.tables)["effects"].items() if word in heard]
        played = re.findall(r'bodyFiles\(SOUNDS, "(\w+)"\), \[(LONG|SHORT)?\]\)', self.mix)
        self.assertEqual(len(played), self.PLAYED)
        for bank, file in played:
            keyed = dict.fromkeys(held["file"] for banks in swept for held in banks.get(bank, ()))
            self.assertEqual(list(keyed), [files[file]] if file else [], bank)

    def test_the_bodies_the_test_makes_up_decode_as_the_models(self):
        self.stands(self.spu, "const body = (...blocks) => new Uint8Array(blocks.flatMap(([header, flags, nibbles]) => "
                    '[header, flags, ...Buffer.from(nibbles, "hex")]));')
        self.assertEqual(sorted(self.bodies), ["FILTERS", "HELD", "LATER", "ONCE", "OPENS", "WAVE"])
        after = "; const {samples, loop} = decode(FILTERS);"
        count, sha, opens = self.table(self.spu, "const [count, sha, opens] = ", after, 3)
        self.stands(self.spu, "opens.map((_, block) => [...samples.subarray(28 * block, 28 * block + 4)])")
        got = spu.decode(self.bodies["FILTERS"])
        self.assertEqual([len(got.samples), spu.digest(got.samples), got.loop, len(opens)],
                         [count, sha, None, len(self.bodies["FILTERS"]) // spu.BLOCK])
        self.assertEqual([got.samples[28 * at:28 * at + 4] for at in range(len(opens))], opens)
        after = "; const {samples} = decode(HELD);"
        count, sha, around = self.table(self.spu, "const [count, sha, around] = ", after, 3)
        self.stands(self.spu, "around.map(([at]) => [at, [...samples.subarray(at, at + 3)]])")
        got = spu.decode(self.bodies["HELD"])
        self.assertEqual([len(got.samples), spu.digest(got.samples), len(around)],
                         [count, sha, len(self.bodies["HELD"]) // spu.BLOCK])
        self.assertEqual([[at, got.samples[at:at + 3]] for at, _ in around], around)
        after = "; const {samples, loop} = decode(ONCE);"
        count, sha, joined = self.table(self.spu, "const [count, sha, joined] = ", after, 3)
        self.stands(self.spu, "assert.deepEqual([...samples.subarray(26, 30)], joined);")
        self.stands(self.spu, "assert.deepEqual(taken(ONCE, count + 2).slice(count), [undefined, undefined]);")
        got = spu.decode(self.bodies["ONCE"])
        self.assertEqual([len(got.samples), spu.digest(got.samples), got.loop, got.samples[26:30]],
                         [count, sha, None, joined])
        self.assertEqual(len(list(spu.stream(self.bodies["ONCE"]))), count)
        name, count, opened = self.one(self.spu, r"assert\.deepEqual\(\[\.\.\.decode\((\w+)\)\.samples"
                                       r"\.subarray\(0, (\d+)\)\], (\[[-\d, ]*\])\);")
        self.assertEqual(spu.decode(self.bodies[name]).samples[:int(count)], json.loads(opened))

    def test_the_loops_the_test_makes_up_go_round_as_the_models(self):
        rounds = json.loads(re.sub(r"\[([A-Z]+), \[", r'["\1", [', self.one(self.spu, r"const ROUND = (\[.*?\]);")))
        self.stands(self.spu, "const on = taken(held, more); assert.equal(digest(on), round); "
                    "const lap = count - back; "
                    "assert.deepEqual(laps.map((_, n) => on.slice(back + n * lap, back + n * lap + 4)), laps);")
        self.assertEqual([name for name, _ in rounds], ["WAVE", "LATER"])
        for name, (count, back, sha, more, round_, laps) in rounds:
            got, lap = spu.decode(self.bodies[name]), count - back
            on = list(itertools.islice(spu.stream(self.bodies[name]), more))
            self.assertEqual([len(got.samples), got.loop, spu.digest(got.samples), spu.digest(on), len(laps)],
                             [count, back, sha, round_, (more - back) // lap], name)
            self.assertEqual([on[back + n * lap:back + n * lap + 4] for n in range(len(laps))], laps, name)

    def test_the_voices_the_test_draws_of_a_body_it_makes_up_are_the_models(self):
        held = self.table(self.spu, "assert.deepEqual([...voice(HELD, 0x3fff)], ", ");", 34)
        self.assertEqual(spu.voice(self.bodies["HELD"], 0x3FFF), held)
        after = ") {assert.deepEqual([...voice(ONCE, at)], frames, `at ${at}`);"
        self.stands(self.spu, "assert.deepEqual([...voice(ONCE, at, frames.length + 3)], [...frames, 0, 0, 0], "
                    "`at ${at}`);")
        for at, frames in self.table(self.spu, "for (const [at, frames] of ", after, 2):
            self.assertEqual(spu.voice(self.bodies["ONCE"], at), frames, at)
            self.assertEqual(spu.voice(self.bodies["ONCE"], at, len(frames) + 3), frames + [0, 0, 0], at)
        for name in ("WAVE", "LATER"):
            after = f") assert.deepEqual([...voice({name}, at, frames.length)], frames, `at ${{at}}`);"
            for at, frames in self.table(self.spu, "for (const [at, frames] of ", after, 4):
                self.assertEqual(spu.voice(self.bodies[name], at, len(frames)), frames, (name, at))
        far = re.findall(r'assert\.equal\(digest\(voice\((\w+), (\w+), (\d+)\)\), "([0-9a-f]{40})"\);', self.spu)
        self.assertEqual([name for name, *_ in far], ["WAVE", "LATER"])
        for name, at, frames, sha in far:
            self.assertEqual(spu.digest(spu.voice(self.bodies[name], int(at, 0), int(frames))), sha, name)
        name, at, frames, still = self.one(self.spu, r"assert\.deepEqual\(\[\.\.\.voice\((\w+), (\w+), (\d+)\)\], "
                                           r"(\[[-\d, ]*\])\);")
        self.assertEqual(spu.voice(self.bodies[name], int(at, 0), int(frames)), json.loads(still))
        endless = re.findall(r"assert\.throws\(\(\) => voice\((\w+), (\w+)\), /never ends/\);", self.spu)
        self.assertEqual(endless, [("ONCE", "0"), ("WAVE", "0x400")])
        for name, at in endless:
            self.refused("never ends", spu.voice, self.bodies[name], int(at, 0))
        self.stands(self.spu, "assert.throws(() => grid(WAVE), /never ends/);")
        self.refused("never ends", spu.voice, self.bodies["WAVE"], 0x1000 // voice_trace.GRID)

    def test_the_shapes_and_the_refusals_the_test_holds_of_flags_alone_are_the_models(self):
        self.stands(self.spu, "const flagged = (...flags) => body(...flags.map((flag) => [0, flag, NONE]));")
        after = ") assert.deepEqual(shape(flagged(...flags)), {end, repeat, start},"
        for flags, end, repeat, start in self.table(self.spu, "for (const [flags, end, repeat, start] of ", after, 7):
            self.assertEqual(list(spu.shape(self.flagged(*flags))), [end, repeat, start], flags)
        asked = " ".join(f"assert.throws(() => {answer}, why, `${{flags}}`);" for answer in (
            "shape(flagged(...flags))", "decode(flagged(...flags))", "voice(flagged(...flags), 0x1000)",
            "stream(flagged(...flags)).next()"))
        cases = re.findall(r"\[\[([^\]]*)\], /([^/]+)/\]", self.one(
            self.spu, r"for \(const \[flags, why\] of \[(.*?)\]\) \{" + re.escape(asked)))
        self.assertEqual(len(cases), 5)
        answers = (spu.shape, spu.decode, lambda held: spu.voice(held, 0x1000), lambda held: next(spu.stream(held)))
        for flags, why in cases:
            body = self.flagged(*(int(flag, 0) for flag in flags.split(", ") if flag))
            # the model writes a flag it does not know in hexadecimal
            words = re.sub(r"flagged (\d+)", lambda flag: f"flagged {int(flag[1]):#x}", why)
            for answer in answers:
                self.refused(words, answer, body)
        cut = r"shape\(new Uint8Array\(\[\.\.\.flagged\(([\d, ]*)\), ([\d, ]*)\]\)\)"
        flags, tail, why = self.one(self.spu, rf"assert\.throws\(\(\) => {cut}, /([^/]+)/\);")
        self.refused(why, spu.shape, self.flagged(*json.loads(f"[{flags}]")) + bytes(json.loads(f"[{tail}]")))
        flags, tail, held = self.one(self.spu, rf"assert\.deepEqual\({cut}, "
                                     r"\{end: (\d+, repeat: \w+, start: \w+)\}\);")
        got = spu.shape(self.flagged(*json.loads(f"[{flags}]")) + bytes(json.loads(f"[{tail}]")))
        self.assertEqual(f"{got.end}, repeat: {json.dumps(got.repeat)}, start: {json.dumps(got.start)}", held)

    def test_the_interpolator_the_counter_and_the_end_the_test_asks_by_numbers_are_the_models(self):
        before = "for (const [oldest, older, old, newest, index, sample] of "
        after = ") assert.equal(gauss(oldest, older, old, newest, index), sample,"
        for *four, index, sample in self.table(self.spu, before, after, 12):
            self.assertEqual(spu.gauss(*four, index), sample, (four, index))
        for at, by in self.table(self.spu, "for (const [at, by] of ", ") assert.equal(step(at), by,", 8):
            self.assertEqual(spu.step(at), by, at)
        after = ") assert.deepEqual(place(frame, at), [newest, index],"
        for frame, at, newest, index in self.table(self.spu, "for (const [frame, at, newest, index] of ", after, 8):
            self.assertEqual(spu.place(frame, at), (newest, index), (frame, at))
        asked = re.findall(r"assert\.equal\(ends\((\d+), (\w+)\), (\w+)\);", self.spu)
        self.assertEqual(len(asked), 3)
        for samples, pitch, frame in asked:
            self.assertEqual(spu.ends(int(samples), int(pitch, 0)), json.loads(frame), (samples, pitch))

    def test_the_pitches_the_test_asks_of_tones_of_its_own_are_the_models(self):
        sha, first, second, last = self.table(self.spu, "const [sha, first, second, last] = ", "; const table = [];", 4)
        self.stands(self.spu, "for (let note = 60; note < 72; note++) for (let shift = 0; shift < 128; shift += 8) "
                    "table.push(pitch(note, tone(60, shift))); assert.equal(digest(table), sha); "
                    "assert.deepEqual([table[0], table[1], table[191]], [first, second, last]);")
        table = [voice.pitch("AO", note, self.toned(60, shift)[1])
                 for note in range(60, 72) for shift in range(0, 128, 8)]
        self.assertEqual([spu.digest(table), table[0], table[1], table[191]], [sha, first, second, last])
        after = ") if (word === null) assert.throws(() => pitch(note, tone(centre, shift)), /off its table/);"
        for note, centre, shift, word in self.table(self.spu, "for (const [note, centre, shift, word] of ", after, 18):
            self.answers(word, "off its table", voice.pitch, "AO", note, self.toned(centre, shift)[1])
        before = "for (const [note, fine, centre, shift, word] of "
        after = ") if (word === null) assert.throws(() => repitch(note, fine, tone(centre, shift)), /off its table/);"
        for note, fine, centre, shift, word in self.table(self.spu, before, after, 20):
            self.answers(word, "off its table", voice.repitch, note, fine, self.toned(centre, shift)[1])
        after = ") assert.deepEqual(bend(to), [semitones, fine],"
        for to, semitones, fine in self.table(self.spu, "for (const [to, semitones, fine] of ", after, 12):
            self.assertEqual(voice.bend(to), (semitones, fine), to)

    def test_the_volumes_and_the_sides_the_test_asks_of_tones_of_its_own_are_the_models(self):
        after = ") assert.equal(clamp(volume), held,"
        for volume, held in self.table(self.spu, "for (const [volume, held] of ", after, 9):
            self.assertEqual(voice.clamp(volume), held, volume)
        after = ") assert.deepEqual(balance(left, right), [volume, pan],"
        for left, right, volume, pan in self.table(self.spu, "for (const [left, right, volume, pan] of ", after, 10):
            self.assertEqual(voice.balance(left, right), (volume, pan), (left, right))
        before = "for (const [volume, pan, loud, across, left, right] of "
        after = ") assert.deepEqual(sides(volume, pan, tone(60, 0, loud, across)), [left, right],"
        for volume, pan, loud, across, left, right in self.table(self.spu, before, after, 24):
            made, held = self.toned(60, 0, loud, across)
            self.assertEqual(voice.sides("AO", volume, pan, made, self.row.program, held), (left, right),
                             (volume, pan, loud, across))
        after = ") assert.equal(main(volume), word,"
        for volume, word in self.table(self.spu, "for (const [volume, word] of ", after, 6):
            self.assertEqual(voice.main(volume), word, volume)
        for word, hertz in self.table(self.spu, "for (const [word, hertz] of ", ") assert.equal(rate(word), hertz,", 6):
            self.assertEqual(voice.rate(word), hertz, word)
        for word, part in self.table(self.spu, "for (const [word, part] of ", ") assert.equal(gain(word), part,", 3):
            self.assertEqual(voice.gain(word), part, word)
        *words, none = self.one(self.spu, r"for \(const word of \[([^\]]*)\]\) assert\.throws\(\(\) => gain\(word\), "
                                r"/no fixed volume/\);").split(", ")
        self.assertEqual((len(words), none), (3, "NaN"))
        for word in words:
            self.refused("no fixed volume", voice.gain, int(word, 0))

    def rows(self):
        """the three rows the test makes of tones of its own, each from its making to the next one's"""
        self.stands(self.spu, f"const HUM = ROW.tones.{self.BANK}[0];")
        self.assertEqual(sorted(tones(self.spu)), ["one", "shifted", "two", "under"])
        made = self.spu.split("const row = ")[1:]
        self.assertEqual(len(made), 3)
        return made

    def tone(self, name):
        """(a bank whole and centred, its one tone) for a tone the test makes of the hum's"""
        made = voice_trace.bank(self.row, [{**self.hum, **tones(self.spu)[name]}])
        return made, made.tones[self.row.program][0]

    def test_the_voices_the_test_holds_of_a_row_of_two_tones_of_its_own_are_the_models(self):
        text = self.rows()[0]
        names = self.one(text, r"^\{\.\.\.ROW, tones: \{BANK: \[(\w+(?:, \w+)*)\]\}\};").split(", ")
        volume, to, held = self.one(text, r'assert\.deepEqual\(keyed\(row, "BANK", (\d+), (-?\d+)\), \[(.*?)\]\); '
                                    r"assert\.notDeepEqual")
        held = re.findall(r'\{file: "(\w+)", pitch: repitch\((\d+), (\d+), (\w+)\), left: sides\((\d+), (\d+), \4\)'
                          r"\[0\], right: sides\(\5, \6, \4\)\[1\], adsr1: ([\w.]+), adsr2: ([\w.]+), reverb: (\w+), "
                          r"priority: (\d+)\}", held)
        got = voice_trace.call(self.sidecar(self.spu, names), "Row", "BANK", int(volume), int(to))
        self.assertEqual(([name for _, _, _, name, *_ in held], len(got)), (names, 2))

        def word(named):
            return self.hum[named[4:]] if named.startswith("HUM.") else int(named, 0)

        parts = ("file", "pitch", "left", "right", "adsr1", "adsr2", "reverb", "priority")
        for (file, note, fine, name, loud, pan, adsr1, adsr2, reverb, priority), keyed in zip(held, got):
            bank, toned = self.tone(name)
            self.assertEqual([keyed[part] for part in parts],
                             [file, voice.repitch(int(note), int(fine), toned),
                              *voice.sides("AO", int(loud), int(pan), bank, self.row.program, toned),
                              word(adsr1), word(adsr2), json.loads(reverb), int(priority)], name)
        self.stands(text, "assert.notDeepEqual(sides(50, 64, two), sides(50, 64, one)); "
                    "assert.notEqual(repitch(60, 16, two), repitch(60, 16, one));")
        self.assertNotEqual((got[0]["left"], got[0]["right"]), (got[1]["left"], got[1]["right"]))
        self.assertNotEqual(got[0]["pitch"], got[1]["pitch"])

    def test_a_pitch_of_none_and_one_of_zero_part_on_the_model_as_the_test_has_them_part(self):
        text = self.rows()[1]
        made = self.sidecar(self.spu, [self.one(text, r"^\{\.\.\.ROW, tones: \{BANK: \[(\w+)\]\}\};")])
        volume, to, note, fine, name = self.one(text, r'assert\.equal\(keyed\(row, "BANK", (\d+), (-?\d+)\)\[0\]'
                                                r"\.pitch, repitch\((\d+), (-?\d+), (\w+)\)\);")
        changed = voice_trace.call(made, "Row", "BANK", int(volume), int(to))[0]["pitch"]
        self.assertEqual(changed, voice.repitch(int(note), int(fine), self.tone(name)[1]))
        self.stands(text, f'assert.equal(keyed(row, "BANK", {volume})[0].pitch, pitch({note}, {name})); '
                    f"assert.notEqual(repitch({note}, {fine}, {name}), pitch({note}, {name}));")
        keyed = voice_trace.call(made, "Row", "BANK", int(volume))[0]["pitch"]
        self.assertEqual(keyed, voice.pitch("AO", int(note), self.tone(name)[1]))
        self.assertNotEqual(changed, keyed)

    def test_a_tone_that_reads_off_the_table_as_keyed_is_refused_by_the_model_as_the_test_has_it(self):
        text = self.rows()[2]
        note, name = self.one(text, r"^\{\.\.\.ROW, note: (\d+), tones: \{BANK: \[(\w+)\]\}\};")
        made = self.sidecar(self.spu, [name], note=int(note))
        above, fine = self.one(text, rf"assert\.doesNotThrow\(\(\) => repitch\((\d+), (\d+), {name}\)\);")
        voice.repitch(int(above), int(fine), self.tone(name)[1])
        refusals = re.findall(r'assert\.throws\(\(\) => keyed\(row, "BANK", (\d+)(?:, (\d+) \* (\d+))?\), '
                              r"/off its table/\);", text)
        self.assertEqual([bool(by) for _, _, by in refusals], [True, False])
        for volume, semitones, by in refusals:
            to = int(semitones) * int(by) if by else None
            self.refused("off its table", voice_trace.call, made, "Row", "BANK", int(volume), to)

    def test_what_the_test_has_a_browser_play_of_a_voice_it_alters_is_the_models(self):
        _, _, word, side, speed, _ = self.table(self.spu, "const [volume, to, word, side, speed, part] = ", ";", 6)

        def played(volume=self.tables.volume, **altered):
            held = types.SimpleNamespace(**{"pitch": word, "left": side, "right": side, **altered})
            return voice_trace.played(held, volume, voice_trace.GRID)

        self.stands(self.spu, f"assert.deepEqual(sounded(held, SOUNDS.volume, {voice_trace.GRID}), "
                    "sounded(held, SOUNDS.volume));")
        right, main, left, none = self.one(self.spu, r"assert\.deepEqual\(sounded\(\{\.\.\.held, right: (\d+)\}, "
                                           r"(\d+)\), \{rate: speed, left: ([\d.]+), right: (\d+)\}\);")
        self.assertEqual(played(int(main), right=int(right)), {"rate": speed, "gains": [float(left), float(none)]})
        fast, rate = self.one(self.spu, r"assert\.equal\(sounded\(\{\.\.\.held, pitch: (0x[0-9a-f]+)\}, "
                              r"SOUNDS\.volume\)\.rate, ([\d.]+)\);")
        self.assertEqual(played(pitch=int(fast, 0))["rate"], float(rate))
        full = re.findall(r"assert\.throws\(\(\) => sounded\(\{\.\.\.held, (left|right): (0x[0-9a-f]+)\}, "
                          r"SOUNDS\.volume\), /no fixed volume/\);", self.spu)
        self.assertEqual([name for name, _ in full], ["left", "right"])
        for name, value in full:
            self.refused("no fixed volume", lambda: played(**{name: int(value, 0)}))

    def test_the_voices_the_test_has_a_pass_start_of_a_bank_of_two_tones_it_makes_up_are_the_models(self):
        self.stands(self.mix, f"const HUM = SOUNDS.effects.{self.WORD}.tones.{self.BANK}[0];")
        self.stands(self.mix, "const voiced = (record, file, rate, gain, tone = HUM) => ({record, file, rate, "
                    "left: gain, right: gain, reverb: true, priority: tone.priority, adsr1: tone.adsr1, "
                    "adsr2: tone.adsr2});")
        self.assertEqual(sorted(tones(self.mix)), ["marked", "panned", "shifted"])
        long = self.one(self.mix, r'const LONG = "([^"]+)",')
        rate, gain = self.table(self.mix, "const [rate, gain] = ", ";", 2)
        volume = int(self.one(self.mix, r"const heard = \[\{record, effect, tick: 1, pitch: null, volume: (\d+)\}\];"))
        marked = {**self.hum, **tones(self.mix)["marked"]}
        self.stands(self.mix, "const sounds = {...SOUNDS, effects: {HintFly: {...SOUNDS.effects.HintFly, tones: "
                    '{BANK: [marked, HUM]}}}}; assert.deepEqual(voices(heard, sounds, "BANK"), '
                    f'[{{...voiced(record, "{marked["file"]}", rate, gain, marked), reverb: false}}, '
                    "voiced(record, LONG, rate, gain)]);")
        got = voice_trace.call(self.sidecar(self.mix, ["marked", "HUM"]), "Row", "BANK", volume)
        parts = ("file", "rate", "reverb", "priority", "adsr1", "adsr2")
        self.assertEqual([[held[part] for part in parts] + held["gains"] for held in got],
                         [[tone["file"], rate, reverb, tone["priority"], tone["adsr1"], tone["adsr2"], gain, gain]
                          for tone, reverb in ((marked, False), ({**self.hum, "file": long}, True))])

    def test_the_voices_the_test_has_a_pass_start_of_an_effect_it_makes_up_part_as_the_models(self):
        file = tones(self.mix)["shifted"]["file"]
        own = int(self.one(self.mix, r"const bell = \{\.\.\.SOUNDS\.effects\.HintFly, volume: (\d+), "
                           r"tones: \{BANK: \[shifted\]\}\};"))
        bell = self.sidecar(self.mix, ["shifted"], volume=own)
        self.stands(self.mix, "const sounds = {...SOUNDS, effects: {...SOUNDS.effects, Bell: bell}}; "
                    'const asked = (volume, pitch) => voices([{record: {}, effect: "Bell", tick: 1, pitch, volume}], '
                    'sounds, "BANK"); const want = (volume, pitch) => keyed(bell, "BANK", volume, pitch)'
                    ".map((word) => sounded(word, sounds.volume));")
        self.stands(self.mix, f'assert.equal(voice.file, "{file}"); assert.deepEqual('
                    "[{rate: voice.rate, left: voice.left, right: voice.right}], want(volume, pitch));")
        after = ") {const [voice] = asked(volume, pitch);"
        for volume, to in self.table(self.mix, "for (const [volume, pitch] of ", after, 4):
            self.assertEqual([held["file"] for held in voice_trace.call(bell, "Row", "BANK", volume, to)], [file])
        volumes, pitches, size = self.one(self.mix, r"new Set\(\[([\d, ]+)\]\.flatMap\(\(volume\) => \[([\w, ]+)\]"
                                          r"\.map\(\(pitch\) => JSON\.stringify\(want\(volume, pitch\)\)\)\)\)\.size, "
                                          r"(\d+)\);")
        wants = {json.dumps(voice_trace.call(bell, "Row", "BANK", volume, to))
                 for volume in json.loads(f"[{volumes}]") for to in json.loads(f"[{pitches}]")}
        self.assertEqual(len(wants), int(size))

    def test_the_sides_the_test_has_a_pass_start_a_panned_tone_at_part_as_the_models(self):
        main = int(self.one(self.mix, r"const row = \{\.\.\.SOUNDS\.effects\.HintFly, tones: \{BANK: \[panned\]\}\}; "
                            r"const sounds = \{\.\.\.SOUNDS, volume: (\d+), effects: \{HintFly: row\}\};"))
        to, volume = self.one(self.mix, r"const \[voice\] = voices\(\[\{record: \{\}, "
                              rf'effect: "{self.WORD}", tick: 1, pitch: (-?\d+), volume: (\d+)\}}\], sounds, "BANK"\); '
                              r'const \[word\] = keyed\(row, "BANK", \2, \1\);')
        more = self.one(self.mix, rf'assert\.notEqual\(word\.left, keyed\(row, "BANK", (\d+), {to}\)\[0\]\.left\);')
        self.stands(self.mix, "assert.deepEqual([voice.rate, voice.left, voice.right], "
                    f"Object.values(sounded(word, {main}))); assert.ok(voice.left > voice.right && voice.right > 0); "
                    f"assert.notDeepEqual(sounded(word, {main}), sounded(word, SOUNDS.volume)); "
                    f'assert.notEqual(word.pitch, keyed(row, "BANK", {volume})[0].pitch);')
        panned, full = self.sidecar(self.mix, ["panned"], main=main), self.sidecar(self.mix, ["panned"])
        (held,) = voice_trace.call(panned, "Row", "BANK", int(volume), int(to))
        self.assertTrue(held["gains"][0] > held["gains"][1] > 0)
        self.assertNotEqual(held["gains"], voice_trace.call(full, "Row", "BANK", int(volume), int(to))[0]["gains"])
        self.assertNotEqual(held["pitch"], voice_trace.call(panned, "Row", "BANK", int(volume))[0]["pitch"])
        self.assertNotEqual(held["left"], voice_trace.call(panned, "Row", "BANK", int(more), int(to))[0]["left"])

if __name__ == "__main__":
    unittest.main()
