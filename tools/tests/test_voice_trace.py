"""What the voice's trace adds to the two models it prints: stdlib only, no disc."""

import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import voice_trace  # noqa: E402
from oddmap import sounds, spu, voice  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402
from oddmap.sound import Effect  # noqa: E402

ROW = Effect("Bell", 0, 5, 60, 50, -8, 8)


def tone(file, **fields):
    """a tone as a bank's file lists one, plain but for the fields given"""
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
                         {"game": "AO", "effect": "Bell", "bank": "ONE", "grid": 2, "half": False})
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

    def test_a_call_for_an_object_at_half_scale_asks_its_player_for_two_thirds_as_its_game_s_law_has_it(self):
        theirs = TABLES._replace(game="AE")
        for tables, volume, asked in ((TABLES, 0, 33), (TABLES, 30, 30), (TABLES, 0x10000, 33), (theirs, 0, 33),
                                      (theirs, 30, 20), (theirs, 2, 1), (theirs, 1, 0), (theirs, 0x10032, 33)):
            with self.subTest(game=tables.game, volume=volume):
                self.assertEqual(voice_trace.call(tables, "Bell", "ONE", volume, half=True),
                                 voice_trace.call(tables, "Bell", "ONE", asked))
        self.assertNotEqual(voice_trace.call(theirs, "Bell", "ONE", 30, half=True),
                            voice_trace.call(theirs, "Bell", "ONE", 30))
        self.assertEqual(voice_trace.call(TABLES, "Bell", "ONE", 0, 16, 2, True),
                         voice_trace.call(TABLES, "Bell", "ONE", 33, 16, 2))
        got = voice_trace.calls(theirs, "Bell", "ONE", [30], [None, 16], 2, True)
        self.assertEqual((got["half"], [made["voices"] for made in got["calls"]]),
                         (True, [voice_trace.call(theirs, "Bell", "ONE", 20, to, 2) for to in (None, 16)]))

    def test_a_call_at_two_sides_is_the_models_player_at_two_sides_of_what_the_call_asks_for(self):
        theirs = TABLES._replace(game="AE")
        for tables in (TABLES, theirs):
            with self.subTest(game=tables.game):
                left, right = voice_trace.call(tables, "Bell", "ONE", sides=(90, 15))[0], \
                    voice_trace.call(tables, "Bell", "ONE", sides=(15, 90))[0]
                self.assertEqual((left["left"], left["right"]), (right["right"], right["left"]))
                self.assertGreater(left["left"], left["right"])
                self.assertEqual(voice_trace.call(tables, "Bell", "ONE", sides=(90, 15), half=True),
                                 voice_trace.call(tables, "Bell", "ONE", sides=(60, 10)))
                self.assertEqual(voice_trace.call(tables, "Bell", "ONE", 50, 16, sides=None),
                                 voice_trace.call(tables, "Bell", "ONE", to=16, sides=(50, 50)))
        self.assertNotEqual(voice_trace.call(theirs, "Bell", "ONE", sides=(1, 1)),
                            voice_trace.call(theirs, "Bell", "ONE", 1))
        got = voice_trace.calls(theirs, "Bell", "ONE", pitches=[None, 16], half=True, sides=(90, 15))
        self.assertEqual([(made["sides"], made["pitch"]) for made in got["calls"]], [([90, 15], None), ([90, 15], 16)])
        self.assertEqual([made["voices"] for made in got["calls"]],
                         [voice_trace.call(theirs, "Bell", "ONE", to=to, sides=(60, 10)) for to in (None, 16)])

    def test_a_note_is_the_librarys_key_on_of_the_tones_its_banks_file_lists_for_its_program_and_note(self):
        keyed = voice_trace.Tables("AO", 100, {}, {}, {"ONE": {"5/60": ONE}})

        def told(game, *asked, note=60):
            return [(held["file"], held["pitch"], held["left"], held["right"], held["reverb"], held["priority"])
                    for held in voice_trace.note(keyed._replace(game=game), "ONE", 5, note, *asked)]
        self.assertEqual(told("AO", 100, 64, 127, 127, 127), [("sounds/zz/a.vb", 4096, 10157, 10157, True, 3),
                                                              ("sounds/zz/b.vb", 2161, 6297, 634, False, 9)])
        self.assertEqual(told("AO", 100, 64, 127, 0, 127)[0][2:4], (0, 10157))
        self.assertEqual(told("AO", 100, 0, 64, 127, 127)[0][2:4], (2539, 0))
        self.assertEqual(told("AE", 100, 64, 127, 127, 127)[1][1:4], (2048, 6297, 634))
        self.assertEqual(told("AO", 0, 64, 127, 127, 127), [])
        self.assertEqual(told("AO", 100, 64, 127, 127, 127, note=61), [])
        self.assertEqual(voice_trace.note(keyed, "ONE", 5, 60, 100, 64, 127, 127, 127, finer=2)[0]["rate"], 2.0)

    def test_a_note_with_no_row_is_its_player_s_key_on_in_the_bank_opened_first_its_volume_held_from_10_in_both(self):
        keyed = voice_trace.Tables("AO", 100, {"Bell": (ROW, {"ONE": ONE})}, {}, {"ONE": {"5/60": ONE}})

        def lone(game, volume, to=None, note=60):
            return voice_trace.lone(keyed._replace(game=game), "ONE", 5, note, volume, to)

        def called(game, volume, to=None):
            return voice_trace.call(keyed._replace(game=game), "Bell", "ONE", volume, to)
        self.assertEqual(lone("AO", 50), [PLAIN, OTHER])
        for game in ("AO", "AE"):
            with self.subTest(game=game):
                for to in (None, 0, 16, -40):
                    self.assertEqual(lone(game, 50, to), called(game, 50, to), "the mono player's at a volume it keeps")
                self.assertEqual(lone(game, 3), lone(game, 10), "a volume held from 10")
                self.assertEqual(lone(game, 0x10032), lone(game, 50), "read by its low sixteen bits")
                self.assertEqual(lone(game, 200), lone(game, 127))
                self.assertEqual(lone(game, 50, note=61), [])
        self.assertNotEqual(lone("AE", 3), called("AE", 3), "where Exoddus's mono player keeps a volume from 1")
        self.assertEqual(lone("AO", 3), called("AO", 3), "as Oddysee's holds one from 10")
        self.assertEqual(voice_trace.lone(keyed, "ONE", 5, 60, 50, finer=2)[0]["rate"], 2.0)

    def test_a_note_read_off_the_pitch_table_keys_at_the_word_the_index_carries_there_and_none_is_refused(self):
        low = [tone("sounds/zz/a.vb", centre=127)]
        keyed = voice_trace.Tables("AO", 100, {}, {}, {"ONE": {"5/0": low}}, {-112: 0x1234})
        made = voice_trace.note(keyed, "ONE", 5, 0, 100, 64, 127, 127, 127)
        self.assertEqual([held["pitch"] for held in made],
                         [voice.pitch("AO", 0, voice_trace.bank(ROW, low).tones[5][0], {-112: 0x1234})])
        with self.assertRaisesRegex(ValueError, "a pitch read -112 halves off its table"):
            voice_trace.note(keyed._replace(around={}), "ONE", 5, 0, 100, 64, 127, 127, 127)
        rowed = keyed._replace(effects={"Low": (ROW._replace(note=0), {"ONE": low})})
        self.assertEqual([held["pitch"] for held in voice_trace.call(rowed, "Low", "ONE", 50)],
                         [held["pitch"] for held in made])
        with self.assertRaisesRegex(ValueError, "a pitch read -112 halves off its table"):
            voice_trace.call(rowed._replace(around={}), "Low", "ONE", 50)
        shipped = json.loads((voice_trace.SITE / "sounds_ao.json").read_text())["around"]
        self.assertEqual(voice_trace.committed("AO").around, {int(place): word for place, word in shipped.items()})

    def test_samples_are_told_by_their_count_their_digest_the_first_that_sounds_and_their_ends(self):
        self.assertEqual(voice_trace.told([0, 0, 5, -3, 7]), {
            "count": 5, "digest": "3c2fe7db7e6bc10cc83c100f20c2e63614a67d33", "sounds": 2, "first": [5, -3, 7],
            "last": [0, 5, -3, 7]})
        self.assertEqual(voice_trace.told([0, 0]), {
            "count": 2, "digest": "9069ca78e7450a285173431b3e52c5c25299e473", "sounds": None, "first": [],
            "last": [0, 0]})
        long = voice_trace.told(list(range(-2, 30)))
        self.assertEqual((long["sounds"], long["first"], long["last"]), (0, list(range(-2, 10)), [26, 27, 28, 29]))

    def test_a_body_is_its_samples_a_voice_at_each_pitch_and_where_it_ends_a_grid_at_each_count_of_frames_to_a_sample(self):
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
        self.assertEqual(voice_trace.body(TABLES, "sounds/zz/b.vb")["grids"], {})
        self.assertEqual(voice_trace.sampled(ROUND, grids=())["loop"], 0)

    def test_an_envelope_is_its_level_each_frame_and_each_frame_its_level_moves_at(self):
        got = voice_trace.enveloped(0xB0FF, 0xDFE6, 400, 5, 300)
        levels = spu.envelope(0xB0FF, 0xDFE6, 400, 5, 300)
        self.assertEqual({key: held for key, held in got.items() if key != "steps"},
                         {"envelope": [0xB0FF, 0xDFE6], "frames": 400, "clock": 5, "off": 300,
                          "levels": voice_trace.told(levels)})
        self.assertEqual([frame for frame, _ in got["steps"]],
                         [frame for frame in range(400) if levels[frame] != (levels[frame - 1] if frame else 0)])
        self.assertEqual([levels[frame] for frame, _ in got["steps"]], [level for _, level in got["steps"]])
        self.assertEqual(got["steps"][:3], [[3, 7], [5, 14], [7, 21]])
        plain = voice_trace.enveloped(0x80FF, 0xDFE0, 20)
        self.assertEqual(plain["steps"], [[2, 0x3800], [3, 0x7000], [4, 0x7E00], [5, 0x7FFF], [18, 0x7FF7]])
        self.assertEqual((plain["clock"], plain["off"]), (0, None))
        self.assertEqual(voice_trace.enveloped(0x80FF, 0xDFE0, 20, 12)["steps"][-1], [6, 0x7FF7])
        self.assertEqual(voice_trace.enveloped(0x80FF, 0xDFE0, 2)["steps"], [])

    def test_a_body_heard_is_each_voice_at_the_levels_of_its_envelope(self):
        heard = (0xB0FF, 0xDFE6, None, 0, None)
        got = voice_trace.body(TABLES, "sounds/zz/a.vb", [0x2000, 0x400], [4], heard)
        self.assertEqual(got["heard"], {pitch: voice_trace.told(spu.heard(ONCE, pitch, 0xB0FF, 0xDFE6))
                                        for pitch in (0x2000, 0x400)})
        self.assertEqual([held["count"] for held in got["heard"].values()],
                         [held["count"] for held in got["voices"].values()])
        self.assertNotEqual(got["heard"][0x400], got["voices"][0x400])
        held = voice_trace.body(TABLES, "sounds/zz/b.vb", [0x1000], (), (0xB0FF, 0xDFE6, 300, 7, 200))
        self.assertEqual(held["heard"][0x1000], voice_trace.told(spu.heard(ROUND, 0x1000, 0xB0FF, 0xDFE6, 300, 7, 200)))
        self.assertEqual(held["voices"][0x1000], voice_trace.told(spu.voice(ROUND, 0x1000, 300)))
        self.assertEqual(held["heard"][0x1000]["count"], 300)
        self.assertNotIn("heard", voice_trace.body(TABLES, "sounds/zz/a.vb", [0x400]))
        with self.assertRaisesRegex(ValueError, "never ends"):
            voice_trace.body(TABLES, "sounds/zz/b.vb", [0x1000], (), (0x80FF, 0xDFE0, None, 0, None))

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
        index = json.loads((voice_trace.SITE / "sounds_ao.json").read_text())
        self.assertEqual((shipped.game, shipped.volume, list(shipped.effects)),
                         ("AO", 127, [sid for sid in index["sounds"] if not sid.startswith(("seq/", "note/"))]))
        row, banks = shipped.effects["HintFly"]
        self.assertEqual(row, Effect("HintFly", 0, 27, 60, 50, -127, 127))
        self.assertEqual((len(banks), banks["D2ENDER"], len(banks["E1SNDFX"])), (9, [], 1))
        self.assertEqual(list(shipped.bodies),
                         sorted(f"sounds/ao/{body.name}" for body in (voice_trace.SITE / "sounds" / "ao").glob("*.vb")))
        self.assertEqual(banks["MLSNDFX"][0]["file"], "sounds/ao/70dce2fd71b6.vb")
        held = json.loads((voice_trace.SITE / index["banks"]["E1SNDFX"]).read_text())
        self.assertEqual(list(shipped.keys), list(index["banks"]))
        self.assertEqual(shipped.keys["E1SNDFX"]["2/60"], [held["tones"][at] for at in held["keys"]["2/60"]])
        self.assertEqual(len(shipped.keys["E1SNDFX"]["2/60"]), 4)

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
        theirs = voice_trace.committed("AE")
        got = self.printed("AE", "MenuNavigation", "MINES", "--half", "--volume", "0,30")
        self.assertEqual(got, read(voice_trace.calls(theirs, "MenuNavigation", "MINES", [0, 30], half=True)))
        self.assertEqual([made["voices"][0]["left"] for made in got["calls"]], [0x810, 0xA14])
        got = self.printed("AO", "HintFly", "E1SNDFX", "--volume", "22,0x18", "--pitch=-122..-120,5", "--grid", "2")
        self.assertEqual(got, read(voice_trace.calls(shipped, "HintFly", "E1SNDFX", [22, 24], [-122, -121, -120, 5],
                                                     2)))
        self.assertEqual([(made["volume"], made["pitch"]) for made in got["calls"]],
                         [(volume, to) for volume in (22, 24) for to in (-122, -121, -120, 5)])
        got = self.printed("AO", "RedTick", "E1SNDFX", "--sides", "90,15", "--half")
        self.assertEqual(got, read(voice_trace.calls(shipped, "RedTick", "E1SNDFX", half=True, sides=(90, 15))))
        self.assertEqual([made["voices"][0]["left"] for made in got["calls"]], [3656])
        got = self.printed("AO", long, "--at", "0x1000,16382..16383", "--grid", "4,1")
        self.assertEqual(got, read(voice_trace.body(shipped, long, [0x1000, 0x3FFE, 0x3FFF], [4, 1])))
        self.assertEqual((list(got["voices"]), list(got["grids"])), (["4096", "16382", "16383"], ["4", "1"]))
        self.assertEqual(got["grids"]["1"], got["voices"]["4096"])
        self.assertEqual(self.printed("AO", long), read(voice_trace.body(shipped, long)))
        got = self.printed("AO", "--envelope", "0xb0ff,0xdfe6", "--frames", "400", "--off", "300", "--clock", "5")
        self.assertEqual(got, read(voice_trace.enveloped(0xB0FF, 0xDFE6, 400, 5, 300)))
        self.assertEqual(self.printed("AE", "--envelope", "0x80ff,0xdfe0", "--frames", "20", "--off", "9"),
                         read(voice_trace.enveloped(0x80FF, 0xDFE0, 20, off=9)))
        self.assertEqual(self.printed("AO", "--envelope", "0xb0ff,0xdfe6", "--frames", "40"),
                         read(voice_trace.enveloped(0xB0FF, 0xDFE6, 40)))
        got = self.printed("AO", long, "--at", "0x400", "--envelope", "0xb0ff,0xdfe6", "--off", "9000")
        self.assertEqual(got, read(voice_trace.body(shipped, long, [0x400], [4], (0xB0FF, 0xDFE6, None, 0, 9000))))
        got = self.printed("AO", long, "--at", "0x400", "--envelope", "0x80ff,0xdfe0", "--frames", "99", "--clock", "2")
        self.assertEqual(got, read(voice_trace.body(shipped, long, [0x400], [4], (0x80FF, 0xDFE0, 99, 2, None))))

    def test_the_runs_a_port_is_held_to_take_no_game_go_by_their_file_s_name_and_are_the_files_committed(self):
        for name in voice_trace.PORTS:
            with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
                voice_trace.main(["--fixture", str(Path(tmp) / name)])
                fresh = (Path(tmp) / name).read_bytes()
            self.assertEqual(fresh, (ROOT / "tests/fixtures" / name).read_bytes(),
                             f"{name} differs from a fresh run: rerun "
                             f"`python3 tools/voice_trace.py --fixture tests/fixtures/{name}`")
        self.assertIn("--fixture takes a file named roll-runs.json", self.refused("--fixture", "runs.json"))
        self.assertIn("a game comes first", self.refused("--volume", "5"))
        self.assertEqual(voice_trace.rolled()["rolls"][-1], {"low": 5, "high": 5, "dice": [], "rolled": 5, "moved": 0})

    def test_the_trace_refuses_what_is_no_run_of_the_models(self):
        call, held = ("AO", "HintFly", "E1SNDFX"), ("AO", "sounds/ao/e65f2a6fe42f.vb")
        for argv, why in [
            (("AO", "HintFly", "E1SNDFX", "now"), "after the game comes nothing, an effect's word and a bank, or a"),
            (("AO", "--volume", "5"), "a game's effects and bodies take --grid alone, and one"),
            (("AO", "--pitch", "5"), "a game's effects and bodies take --grid alone, and one"),
            (("AO", "--at", "5"), "a game's effects and bodies take --grid alone, and one"),
            (("AO", "--half"), "a game's effects and bodies take --grid alone, and one"),
            (("AO", "--grid", "4,2"), "a game's effects and bodies take --grid alone, and one"),
            (("AO", "--grid", "3"), "--grid takes counts of frames to a sample that divide"),
            (("AO", "--grid", "0"), "--grid takes counts of frames to a sample that divide"),
            (("AO", "--grid", "8192"), "--grid takes counts of frames to a sample that divide"),
            ((*held, "--grid", "4,3"), "--grid takes counts of frames to a sample that divide"),
            ((*call, "--at", "5"), "a call takes --volume or --sides, --pitch, --half and one --grid"),
            ((*call, "--grid", "4,2"), "a call takes --volume or --sides, --pitch, --half and one --grid"),
            ((*call, "--sides", "90"), "--sides takes two whole numbers, the left and the right"),
            ((*call, "--sides", "90,15", "--volume", "5"), "--sides takes two whole numbers, the left and the right"),
            (("AO", "--sides", "90,15"), "a game's effects and bodies take --grid alone, and one"),
            ((*call, "--volume", "loud"), "--volume takes whole numbers between commas"),
            ((*call, "--pitch", "5..3"), "--pitch takes whole numbers between commas"),
            ((*call, "--pitch", "5.."), "--pitch takes whole numbers between commas"),
            ((*call, "--pitch", "..5"), "--pitch takes whole numbers between commas"),
            ((*held, "--volume", "5"), "a body takes --at and --grid"),
            ((*held, "--pitch", "5"), "a body takes --at and --grid"),
            ((*held, "--half"), "a body takes --at and --grid"),
            ((*held, "--sides", "90,15"), "a body takes --at and --grid"),
            ((*held, "--at", "1.5"), "--at takes whole numbers between commas"),
            ((*held, "--at", "0"), "a voice that never ends, asked for all its frames"),
            (("AO", "--envelope", "1"), "--envelope takes two whole numbers, a voice's two envelope words"),
            (("AO", "--envelope", "1,2,3"), "--envelope takes two whole numbers, a voice's two envelope words"),
            (("AO", "--frames", "3"), "--frames, --off and --clock are an envelope's, and come with --envelope"),
            ((*held, "--off", "3"), "--frames, --off and --clock are an envelope's, and come with --envelope"),
            (("AO", "--envelope", "1,2"), "an envelope alone takes --frames, and --off and --clock"),
            (("AO", "--envelope", "1,2", "--frames", "3", "--at", "5"), "an envelope alone takes --frames"),
            (("AO", "--envelope", "1,2", "--frames", "3", "--grid", "4"), "an envelope alone takes --frames"),
            (("AO", "--envelope", "1,2", "--frames", "3,4"), "--frames, --off and --clock take one whole number each"),
            (("AO", "--envelope", "1,2", "--frames", "3", "--clock", "0..1"), "take one whole number each"),
            ((*call, "--envelope", "1,2"), "a call takes --volume or --sides, --pitch, --half and one --grid"),
            (("AO", "HintFly", "NOWHERE"), "the index lists no sound HintFly in a bank NOWHERE"),
            (("AO", "Bell", "E1SNDFX"), "the index lists no sound Bell in a bank E1SNDFX"),
            (("AO", "sounds/ao/none.vb"), "the bank files name no body sounds/ao/none.vb"),
            (("ZZ",), "invalid choice"),
        ]:
            with self.subTest(argv=argv):
                self.assertIn(why, self.refused(*argv))
        with tempfile.TemporaryDirectory() as bare, mock.patch.object(voice_trace, "SITE", Path(bare)):
            self.assertEqual(self.refused("AO"), "the site ships no sound of AO's")
            index = {"format": sounds.FORMAT, "game": "AE", "volume": 100, "levels": {}, "banks": {}, "sounds": {},
                     "unbuilt": {}}
            (Path(bare) / "sounds_ao.json").write_text(json.dumps({**index, "format": 1}))
            self.assertEqual(self.refused("AO"), f"the index the site ships for AO is of format 1, not {sounds.FORMAT}")
            (Path(bare) / "sounds_ao.json").write_text(json.dumps(index))
            self.assertEqual(self.refused("AO"), "the index the site ships for AO says it is AE's")
            (Path(bare) / "sounds" / "ao" / "banks").mkdir(parents=True)
            for held, file in (({"bank": "E2SNDFX"}, "A"), ({"game": "AE"}, "B"), ({"format": 1}, "C")):
                bank = {"format": sounds.FORMAT, "game": "AO", "bank": "E1SNDFX", "tones": [], "keys": {}, **held}
                (Path(bare) / f"sounds/ao/banks/{file}.json").write_text(json.dumps(bank))
                (Path(bare) / "sounds_ao.json").write_text(json.dumps(
                    {**index, "game": "AO", "banks": {"E1SNDFX": f"sounds/ao/banks/{file}.json"}}))
                self.assertEqual(self.refused("AO"), f"sounds/ao/banks/{file}.json is no file of AO's bank E1SNDFX")
            tune = {"file": None, "volume": 40, "in": [], "silent": [], "recordings": []}
            (Path(bare) / "sounds_ao.json").write_text(json.dumps({**index, "game": "AO", "sounds": {"seq/GUN": tune}}))
            self.assertEqual(voice_trace.committed("AO"), voice_trace.Tables("AO", 100, {}, {}),
                             "a sequence is no row")
            hum = {"bank": "MONK", "program": 0, "note": 36, "in": [], "silent": [], "recordings": []}
            (Path(bare) / "sounds_ao.json").write_text(json.dumps({**index, "game": "AO", "sounds": {"note/hum": hum}}))
            self.assertEqual(voice_trace.committed("AO"), voice_trace.Tables("AO", 100, {}, {}),
                             "nor a note with no row")
            (Path(bare) / "sounds_ao.json").write_text(json.dumps({**index, "game": "AO", "around": {"-112": 4660}}))
            self.assertEqual(voice_trace.committed("AO").around, {-112: 4660}, "the words about the table by place")


if __name__ == "__main__":
    unittest.main()
