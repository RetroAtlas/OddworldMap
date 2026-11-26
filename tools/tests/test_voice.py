"""The voice's model over a bank, rows and dice of its own, its routines found
in a synthetic executable, and what the tool adds to the model: stdlib only,
no disc."""

import ast
import collections
import contextlib
import io
import struct
import sys
import types
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import voice_verify  # noqa: E402
from synthetic import (JR_RA, NOP, Assembly, addiu, addu, jal, lbu, lh, lhu, lui, lw, named, ori, sh,  # noqa: E402
                       sw, word_at)
from oddmap import sound, voice  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from oddmap.fixed import FP  # noqa: E402
from oddmap.sound import Effect  # noqa: E402
from oddmap.voice import KEPT, PITCHES, SOUNDING, UNPITCHED, VOICES  # noqa: E402

# a program of two tones that meet on five notes, with a slot past its count, and one of a single note
BANK = voice.made_up({
    2: (127, 64, 2, [dict(high=59, priority=1, centre=84, adsr2=0xDFE0),
                     dict(low=55, priority=7, mode=0, volume=64, pan=32, shift=20, adsr1=0x1111, adsr2=0x2222, body=0),
                     dict()]),
    5: (100, 96, 1, [dict(low=60, high=60, centre=66, body=3)]),
}, (16, 32, 48))
FLY, LOW, ONE = BANK.tones[2][0], BANK.tones[2][1], BANK.tones[5][0]
DICE = list(range(256))
HUM = Effect("Hum", 0, 2, 57, 50, -127, 127)
ROWS = [HUM, Effect("Deep", 0, 2, 40, 90, 0, 0), Effect("One", 0, 5, 60, 127, 0, 0)]


def world(cursor=0, around=()):
    made = voice.World("AO", DICE, cursor, around)
    made.blocks = [made.open(BANK)]
    return made


def words(made, index, names=("left", "right", "pitch")):
    return tuple(getattr(made.voices[index], name) for name in names)


class Law(unittest.TestCase):
    def test_a_note_keys_the_tones_whose_range_holds_it_of_the_slots_its_program_counts(self):
        self.assertEqual([voice.tones(BANK, 2, note) for note in (54, 55, 59, 60, 127, 128, 256 + 57)],
                         [[0], [0, 1], [0, 1], [1], [1], [], [0, 1]])
        self.assertEqual([voice.tones(BANK, 5, note) for note in (59, 60, 61)], [[], [0], []])
        self.assertEqual([voice.tones(BANK, program, 60) for program in (3, 127)], [[], []])
        past = BANK.tones[2][2]
        self.assertEqual((past.key_min, past.key_max, BANK.programs[2].tones), (0, 127, 2))

    def test_a_program_counting_more_tones_than_its_sixteen_is_refused(self):
        counts = BANK._replace(programs=[held._replace(tones=held.tones and count) for held, count
                                         in zip(BANK.programs, [16] * 5 + [17] * 123)])
        self.assertEqual(voice.tones(counts, 2, 57), list(range(16)))
        with self.assertRaisesRegex(ValueError, "a program counting 17 tones, where the console reads the next"):
            voice.tones(counts, 5, 60)

    def test_a_tones_body_is_the_one_its_low_byte_names_and_the_second_for_none(self):
        self.assertEqual([voice.body(BANK, tone) for tone in (FLY, LOW, ONE, FLY._replace(body=0x103))], [1, 2, 3, 3])
        with self.assertRaisesRegex(ValueError, "a tone of noise"):
            voice.body(BANK, FLY._replace(body=255))
        with self.assertRaisesRegex(ValueError, "a tone of body 4 in a bank of 3"):
            voice.body(BANK, FLY._replace(body=4))
        with self.assertRaisesRegex(ValueError, "a tone of body 2 in a bank of 1"):
            voice.body(BANK._replace(bodies=BANK.bodies[:2]), LOW)

    def test_the_pitch_table_is_an_octave_of_sixteenths_of_a_semitone_cut_down(self):
        self.assertEqual((len(PITCHES), PITCHES[:4], PITCHES[-2:]), (192, (4096, 4110, 4125, 4140), (8133, 8162)))
        self.assertEqual([PITCHES[place] for place in (15, 16, 18, 47, 100, 176)], [4323, 4339, 4371, 4853, 5876, 7732])

    def test_a_tone_sounds_its_centre_at_the_middle_note_and_an_octave_of_the_table_at_the_fifth(self):
        self.assertEqual([voice.pitch(note, FLY) for note in (60, 59, 72, 84, 96, 256 + 60)],
                         [0x400, 966, 0x800, 0x1000, 0x2000, 0x400])
        self.assertEqual([voice.pitch(note, LOW) for note in (60, 61, 72)], [4125, 4371, 8250])

    def test_a_shift_is_sixteenths_of_a_semitone_cut_down_and_fifteen_at_most(self):
        self.assertEqual([voice.pitch(84, FLY._replace(shift=shift)) for shift in (7, 8, 127, 128, 255)],
                         [4096, 4110, 4323, 4323, 4323])

    def test_a_pitch_raised_past_sixteen_bits_keeps_its_low_sixteen(self):
        self.assertEqual([voice.pitch(60, FLY._replace(centre=centre)) for centre in (24, 12, 23, 11)],
                         [0x8000, 0, 34712, 3888])

    def test_a_note_under_its_tones_centre_by_more_than_five_octaves_reads_before_the_table(self):
        under, about = FLY._replace(centre=127), {-16: 0x8000, -2: 0x1C00, -1: 0x1F80}
        self.assertEqual([voice.pitch(66, under._replace(shift=shift), about) for shift in (0, 113, 127, 200)],
                         [0x400, 0xE0, 0xFC, 0xFC])
        self.assertEqual(voice.pitch(54, under, about), 0x200)
        with self.assertRaisesRegex(ValueError, "a pitch read -16 halves off its table"):
            voice.pitch(66, under)

    def test_a_changed_pitch_is_a_note_and_128ths_above_it_in_sixteenths_with_the_shift(self):
        self.assertEqual([voice.repitch(note, fine, FLY) for note, fine in ((60, 0), (59, 0), (59, 126), (60, 127),
                                                                            (59, 128))],
                         [0x400, 966, 1020, 1080, 0x400])
        self.assertEqual([voice.repitch(60, fine, LOW) for fine in (107, 108, 127)], [4323, 4339, 4371])

    def test_a_changed_pitch_is_not_held_to_fifteen_sixteenths_and_reads_past_the_table(self):
        sharp = FLY._replace(shift=255)
        self.assertEqual(voice.repitch(60, 127, sharp), 1213)
        self.assertEqual(voice.repitch(60, 127, sharp._replace(centre=62), {207: 0x4000}), 0x2000)
        self.assertEqual(voice.repitch(-70, 0, FLY, {-160: 0xF000}), 0xF)
        with self.assertRaisesRegex(ValueError, "a pitch read 207 halves off its table"):
            voice.repitch(60, 127, sharp._replace(centre=62))

    def test_a_shift_of_octaves_is_taken_by_its_low_five_bits_and_a_number_by_its_low_sixteen(self):
        self.assertEqual([voice.repitch(note, 0, FLY) for note in (468, -300, 0x10000 + 60)], [0x1000, 0x1000, 0x400])
        self.assertEqual(voice.repitch(59, 0x10000 + 126, FLY), 1020)

    def test_a_pitch_under_zero_comes_out_a_128th_low(self):
        self.assertEqual([voice.bend(pitch) for pitch in (0, 127, 128, 300, -1, -127, -128, -129, -255, -256)],
                         [(0, 0), (0, 127), (1, 0), (2, 44), (-1, 126), (-1, 0), (-2, 127), (-2, 126), (-2, 0),
                          (-3, 127)])

    def test_two_thirds_of_a_volume_are_cut_toward_zero(self):
        self.assertEqual([voice.thirds(volume) for volume in (90, 91, 1, 0, -2, -301)], [60, 60, 0, 0, -1, -200])

    def test_two_sides_are_the_larger_and_how_far_the_smaller_falls_short(self):
        self.assertEqual([voice.balance(*pair) for pair in ((50, 50), (127, 10), (10, 127), (64, 65), (65, 64), (0, 50),
                                                            (50, 0))],
                         [(50, 64), (127, 5), (127, 122), (65, 64), (65, 63), (50, 127), (50, 0)])

    def test_a_side_is_the_volume_through_three_volumes_and_three_pans_squared(self):
        self.assertEqual([voice.sides(volume, pan, BANK, 2, FLY) for volume, pan in
                          ((24, 64), (127, 64), (10, 64), (256 + 24, 64), (24, 0), (24, 127), (24, 32), (24, 96),
                           (24, 63))],
                         [(585, 585), (0x3FFF, 0x3FFF), (101, 101), (585, 585), (585, 0), (0, 585), (585, 150),
                          (141, 585), (585, 585)])
        self.assertEqual(voice.sides(127, 64, BANK, 2, LOW), (4160, 1073))
        self.assertEqual(voice.sides(127, 64, BANK, 5, ONE), (2458, 10157))
        quiet = BANK._replace(header=BANK.header._replace(volume=100))
        self.assertEqual(voice.sides(127, 64, quiet, 2, FLY), (10157, 10157))

    def test_a_side_is_cut_down_at_each_volume_and_each_pan_in_their_order(self):
        quiet = BANK._replace(header=BANK.header._replace(volume=100))
        self.assertEqual(voice.sides(81, 64, quiet, 2, LOW), (1048, 270))
        self.assertEqual(voice.sides(24, 62, BANK, 2, FLY._replace(pan=13)), (585, 23))

    def test_both_sides_are_the_larger_where_the_mono_word_is_one_and_at_no_other(self):
        self.assertEqual([voice.sides(127, 64, BANK, 2, LOW, mono) for mono in (1, 2, 0xFFFF, 0)],
                         [(4160, 4160), (4160, 1073), (4160, 1073), (4160, 1073)])
        self.assertEqual(voice.sides(127, 64, BANK, 5, ONE, 1), (10157, 10157))
        self.assertEqual([voice.sides(41, 64, BANK, 2, FLY._replace(pan=200), mono) for mono in (0, 1)],
                         [(1000, 1707), (1000, 1000)])

    def test_a_side_past_what_a_bank_of_full_volumes_gives_comes_round(self):
        loud = voice.made_up({0: (255, 64, 1, [dict(volume=255)])}, (16,), volume=255)
        self.assertEqual(voice.sides(255, 64, loud, 0, loud.tones[0][0]), (2332, 2332))
        self.assertEqual(voice.sides(24, 64, BANK, 2, FLY._replace(pan=200)), (43178, 585))

    def test_the_main_volume_is_129_to_one_in_fifteen_bits(self):
        self.assertEqual([voice.main(volume) for volume in (127, 100, 0, 255, -1)], [0x3FFF, 0x3264, 0, 127, 0x7F7F])

    def test_a_pitch_of_0x1000_is_44100_samples_a_second_and_a_side_is_a_part_of_0x4000(self):
        self.assertEqual([voice.rate(word) for word in (0x1000, 0x400, 966, 0x3FFF, 0x4000, 0x8000)],
                         [44100, 11025, 10400.537109375] + [176389.2333984375] * 3)
        self.assertEqual([voice.gain(word) for word in (0, 0x2000, 0x3FFF)], [0, 0.5, 0.99993896484375])
        for word in (0x4000, 0x8000, -1):
            with self.assertRaisesRegex(ValueError, "is no fixed volume"):
                voice.gain(word)


class Players(unittest.TestCase):
    def test_a_roll_takes_no_byte_where_its_ends_meet_one_under_a_span_of_256_and_else_two(self):
        made = world(7)
        self.assertEqual((made.roll(5, 5), made.cursor, made.roll(-127, 127), made.cursor), (5, 7, -120, 8))
        made = world(3)
        self.assertEqual((made.roll(10, 265), made.cursor, made.roll(10, 266), made.cursor), (13, 4, 11, 6))

    def test_two_bytes_are_one_signed_number_whose_remainder_keeps_its_sign_under_the_low_end(self):
        made = world(200)
        self.assertEqual((made.roll(-300, 300), made.cursor), (-612, 202))
        made = world(255)
        self.assertEqual((made.roll(0, 300), made.cursor), (-256, 1))

    def test_a_roll_under_sixteen_bits_comes_round_and_an_end_past_them_is_cut_to_them(self):
        made = world(200)
        self.assertEqual((made.play(HUM, 24, -0x8000, 0x7FFE), made.cursor, made.voices[0].pitch), (3, 202, 58880))
        made = world(9)
        self.assertEqual((made.play(HUM, 24, 0x10000 + 300, 0x20000 + 300), made.cursor, made.voices[0].pitch),
                         (3, 9, 984))

    def test_ends_the_wrong_way_round_are_turned(self):
        made = world(200)
        self.assertEqual((made.roll(300, -300), made.roll(4, -4), made.cursor), (-612, 0, 203))

    def test_a_player_keys_its_row_at_the_rows_volume_and_changes_each_voice_by_a_roll_of_its_range(self):
        made = world()
        self.assertEqual((made.play(HUM), made.cursor), (3, 1))
        self.assertEqual((words(made, 0), words(made, 1)), ((2539, 2539, 812), (644, 166, 3274)))
        self.assertEqual([made.voices[index].changed for index in (0, 1, 2)], [set(KEPT), set(KEPT), set()])

    def test_a_volume_is_held_between_10_and_127_and_none_in_sixteen_bits_is_the_rows(self):
        for volume, side in ((5, 101), (10, 101), (-3, 101), (126, 16126), (127, 0x3FFF), (300, 0x3FFF),
                             (0x10000, 2539), (0x10000 + 24, 585)):
            made = world()
            made.play(HUM, volume, 0, 0)
            self.assertEqual(words(made, 0)[:2], (side, side), volume)

    def test_ends_of_none_roll_nothing_and_an_end_not_given_is_the_rows(self):
        made = world(9)
        self.assertEqual((made.play(HUM, 24, 0, 0), made.cursor, words(made, 0), words(made, 1)),
                         (3, 9, (585, 585, 861), (148, 38, 3469)))
        made = world(9)
        self.assertEqual((made.play(HUM, 24, 300, 300), made.cursor, words(made, 0)[2], words(made, 1)[2]),
                         (3, 9, 984, 3979))
        for low, high, rolled in ((5, UNPITCHED, 5 + 9 % 123), (UNPITCHED, 0, -127 + 9 % 128), (0, 1, 1)):
            made, plain = world(9), world()
            made.play(HUM, 24, low, high)
            plain.play(HUM, 24, rolled, rolled)
            self.assertEqual((made.cursor, words(made, 0), words(made, 1)), (10, words(plain, 0), words(plain, 1)))

    def test_ends_of_none_leave_a_voice_the_pitch_it_was_keyed_at(self):
        sharp = BANK._replace(tones={**BANK.tones, 2: [FLY._replace(shift=255)] + BANK.tones[2][1:]})
        made = voice.World("AO", DICE)
        made.blocks = [made.open(sharp)]
        self.assertEqual((made.play(HUM._replace(note=54), 24, 0, 0), made.voices[0].pitch), (1, 764))
        self.assertEqual((made.play(HUM._replace(note=54), 24, 1, 1), made.voices[1].pitch), (2, 812))

    def test_a_player_neither_rolls_nor_changes_and_answers_nothing_where_the_varied_word_is_none(self):
        made = world(9)
        made.varied = 0
        self.assertEqual((made.play(HUM, 24), made.cursor, words(made, 0), words(made, 1)),
                         (0, 9, (585, 585, 861), (148, 38, 3469)))
        self.assertEqual((made.play_sides(HUM, 90, 30), made.cursor, made.voices[2].pitch), (0, 9, 861))
        self.assertEqual((made.play(Effect("", 0, 9, 60, 50, -1, 1)), made.cursor), (0, 9))
        made.varied = 0x8000
        self.assertEqual((made.play(HUM, 24), made.cursor, made.voices[4].pitch), (0b110000, 10, 815))

    def test_a_row_that_keys_nothing_rolls_all_the_same(self):
        made = world()
        self.assertEqual((made.play(Effect("", 0, 3, 60, 50, -1, 1)), made.cursor), (0, 1))
        self.assertEqual((made.play(Effect("", 0, 9, 60, 50, -1, 1)), made.cursor), (-1, 2))
        self.assertEqual((made.play(Effect("", 0, 200, 60, 50, 0, 0)), made.cursor), (-1, 2))

    def test_a_call_answered_with_none_changes_every_voice_keyed_with_its_bank_program_and_note(self):
        made = world()
        made.play(HUM, 24, 0, 0)
        made.blank([SOUNDING] * VOICES)
        for held in made.voices:
            held.on, held.level, held.priority = True, 1, 9
        self.assertEqual(made.play(HUM, 24, 300, 300), -1)
        self.assertEqual([(held.pitch, held.changed) for held in made.voices[:3]],
                         [(984, {"pitch"}), (3979, {"pitch"}), (0, set())])

    def test_the_player_at_two_sides_holds_each_and_takes_none_for_the_least(self):
        made = world()
        self.assertEqual((made.play_sides(HUM, 90, 30, 0, 0), words(made, 0)[:2]), (3, (8227, 914)))
        made = world()
        self.assertEqual((made.play_sides(HUM, 0x10000 + 90, 0x20000 + 30, 0, 0), words(made, 0)[:2]), (3, (8227, 914)))
        made = world()
        made.play_sides(HUM, 0, 300, 0, 0)
        self.assertEqual((words(made, 0)[:2], words(made, 1)[:2]), ((103, 0x3FFF), (26, 1073)))

    def test_a_call_of_no_volume_for_an_object_at_half_scale_is_two_thirds_of_its_rows(self):
        for scale, volume, side in ((FP // 2, 0, 3656), (FP, 0, 8227), (0, 0, 8227), (FP // 2, 12, 146),
                                    (FP // 2, 0x10000, 3656)):
            made, pitched = world(), world()
            self.assertEqual((made.effect(ROWS, 1, volume, scale), pitched.effect_at(ROWS, 1, volume, 0, scale)),
                             (1, 1))
            self.assertEqual((words(made, 0), words(pitched, 0)), ((side, side, 322),) * 2, (scale, volume))

    def test_a_call_names_its_row_by_its_numbers_low_byte_and_the_one_at_a_pitch_hands_it_as_both_ends(self):
        made = world()
        self.assertEqual((made.effect(ROWS, 256 + 2, 127), words(made, 0)), (1, (2458, 10157, 0xB50)))
        made = world(5)
        self.assertEqual((made.effect_at(ROWS, 0, 24, 300), made.cursor, words(made, 0)), (3, 5, (585, 585, 984)))
        with self.assertRaisesRegex(ValueError, "effect 3 of a table of 3"):
            made.effect(ROWS, 3)

    def test_a_call_at_two_sides_has_two_thirds_of_each_for_an_object_at_half_scale(self):
        made = world()
        self.assertEqual((made.effect_sides(ROWS, 1, 90, 30, FP), words(made, 0)[:2]), (1, (8227, 914)))
        made = world()
        self.assertEqual((made.effect_sides(ROWS, 1, 90, 30, FP // 2), words(made, 0)[:2]), (1, (3656, 406)))
        made = world()
        self.assertEqual((made.effect_sides(ROWS, 1, -300, 91, FP // 2), words(made, 0)[:2]), (1, (92, 3656)))
        made = world()
        self.assertEqual((made.effect_sides(ROWS, 1, 0x10000 + 90, 0x20000 + 30, FP // 2), words(made, 0)[:2]),
                         (1, (3656, 406)))

    def test_a_row_of_a_block_the_level_does_not_list_or_of_a_program_past_a_byte_is_refused(self):
        with self.assertRaisesRegex(ValueError, "a row of block 1, where the level's list holds 1"):
            world().play(HUM._replace(block=1))
        with self.assertRaisesRegex(ValueError, "a row of program 258, which runs into its bank's number"):
            world().play(HUM._replace(program=258))
        with self.assertRaisesRegex(ValueError, "AE's is another build of the library"):
            voice.World("AE", DICE)


class Library(unittest.TestCase):
    def test_a_fresh_library_gives_its_voices_in_order_and_leaves_each_the_words_of_its_tone(self):
        made = world()
        self.assertEqual([made.key_on(0, 2, note, 24, 24) for note in (57, 60, 54)], [0b11, 0b100, 0b1000])
        first, second = made.voices[:2]
        self.assertEqual([getattr(first, name) for name in voice.RECORD + KEPT],
                         [True, SOUNDING, 1, 3, 0, 2, 57, 0, 64, 585, 585, 861, 1, 0x80FF, 0xDFE0])
        self.assertEqual([getattr(second, name) for name in voice.RECORD + KEPT],
                         [True, SOUNDING, 7, 2, 0, 2, 57, 1, 64, 148, 38, 3469, 2, 0x1111, 0x2222])
        self.assertEqual((made.on, made.reverb), (0b1111, 0b1001))
        self.assertEqual([getattr(made.voices[4], name) for name in voice.RECORD + KEPT + ("changed",)],
                         [False, 0, 0, VOICES + 4, 0, 0, 0, None, 64, 0, 0, 0, None, 0, 0, set()])

    def test_a_library_whose_mono_word_is_one_keys_both_sides_of_a_voice_alike(self):
        made = world()
        made.mono = 1
        made.key_on(0, 2, 57, 24, 24)
        self.assertEqual((words(made, 0)[:2], words(made, 1)[:2]), ((585, 585), (148, 148)))

    def test_the_damper_is_added_to_a_voices_second_envelope_word_in_sixteen_bits(self):
        made = world()
        made.damper = 2
        made.key_on(0, 2, 57, 24, 24)
        self.assertEqual([(held.adsr1, held.adsr2) for held in made.voices[:2]], [(0x80FF, 0xDFE2), (0x1111, 0x2224)])
        made.damper = 0x2021
        self.assertEqual((made.key_on(0, 2, 54, 24, 24), made.voices[2].adsr2), (0b100, 1))

    def test_a_voice_keeps_the_pan_its_callers_two_sides_came_to(self):
        made = world()
        made.key_on(0, 2, 54, 90, 30)
        made.key_on(0, 2, 54, 10, 127)
        self.assertEqual([made.voices[index].pan for index in (0, 1, 2)], [21, 122, 64])

    def test_a_voice_keeps_sixteen_bits_of_its_note_and_is_keyed_by_eight(self):
        made = world()
        self.assertEqual((made.key_on(0, 2, 0x10000 + 256 + 57, 24, 24), made.voices[0].note, made.voices[0].pitch),
                         (3, 256 + 57, 861))

    def test_a_bank_not_open_or_a_program_past_the_last_with_tones_answers_none_and_one_without_tones_nothing(self):
        made = world()
        self.assertEqual([made.key_on(*call, 60, 24, 24) for call in ((1, 2), (0, 6), (0, 127), (0, 200), (0, 3),
                                                                      (0, 4))], [-1, -1, -1, -1, 0, 0])
        self.assertEqual((made.on, made.voices[0].on), (0, False))

    def test_a_key_on_of_no_volume_is_refused_and_one_side_of_none_is_the_other_alone(self):
        made = world()
        with self.assertRaisesRegex(ValueError, "a key-on of no volume keys off instead"):
            made.key_on(0, 2, 57, 0x10000, 0)
        self.assertEqual((made.key_on(0, 2, 54, 0, 24), words(made, 0)[:2]), (1, (0, 585)))
        self.assertEqual((made.key_on(0, 2, 54, 0x10000 + 24, 0x20000), words(made, 1)[:2]), (2, (585, 0)))

    def test_a_tone_is_given_the_first_voice_off_and_silent_whatever_ranks_lower(self):
        made = world()
        for held in made.voices:
            held.on, held.level, held.priority, held.age = True, 9, 0, 5
        made.voices[6].on, made.voices[9].on, made.voices[9].level, made.voices[12].level = False, False, 0, 0
        self.assertEqual((made.allot(3), made.voices[9].priority, made.voices[9].age, made.voices[6].age), (9, 3, 0, 6))

    def test_else_the_lowest_priority_then_the_lowest_level_then_the_oldest_and_none_where_all_rank_higher(self):
        made = world()
        for held in made.voices:
            held.on, held.level, held.priority, held.age = True, SOUNDING, 5, 3
        for index, priority, level, age in ((7, 2, SOUNDING, 3), (9, 2, 0x100, 3), (11, 2, 0x100, 9),
                                            (13, 2, 0x100, 9)):
            held = made.voices[index]
            held.priority, held.level, held.age = priority, level, age
        self.assertEqual((made.allot(1), [held.age for held in made.voices[:2]]), (None, [3, 3]))
        self.assertEqual((made.allot(2), made.voices[11].age, made.voices[9].age), (11, 0, 4))
        self.assertEqual((made.allot(5), made.allot(5), made.allot(200)), (13, 9, 11))
        self.assertEqual([made.voices[index].priority for index in (7, 9, 11, 13)], [2, 5, 200, 5])

    def test_a_voice_of_a_lower_priority_is_taken_with_its_own_level_and_age_whatever_went_before(self):
        for level, age, others in ((0x200, 3, (0x100, 3)), (0x100, 5, (0x100, 9))):
            made = world()
            for held in made.voices:
                held.on, held.priority, held.level, held.age = True, 5, *others
            for index, low, old in ((7, SOUNDING if level == 0x200 else 0x100, 3), (9, level, age)):
                made.voices[index].priority, made.voices[index].level, made.voices[index].age = 2, low, old
            self.assertEqual(made.allot(5), 9, level)

    def test_an_age_comes_round_past_sixteen_bits(self):
        made = world()
        made.voices[5].age = 0xFFFF
        self.assertEqual((made.allot(0), made.voices[5].age, made.voices[6].age), (0, 0, VOICES + 1))

    def test_a_tone_refused_a_voice_leaves_the_tones_after_it_theirs(self):
        made = world()
        for held in made.voices:
            held.on, held.level, held.priority = True, SOUNDING, 5
        self.assertEqual((made.key_on(0, 2, 57, 24, 24), made.voices[0].slot, made.voices[0].priority, made.on),
                         (-1, 1, 7, 1))

    def test_voices_that_tie_at_the_tones_own_priority_are_told_apart_the_same_way(self):
        made = world()
        for held in made.voices:
            held.on, held.level, held.priority, held.age = True, SOUNDING, 5, 3
        made.voices[20].level, made.voices[4].age = 0x7FFE, 4
        self.assertEqual((made.allot(5), made.allot(5)), (20, 20))
        made.voices[20].level = SOUNDING
        self.assertEqual((made.allot(5), made.allot(5), made.allot(5)), (4, 0, 1))

    def test_an_age_past_fifteen_bits_is_older_than_none_and_younger_than_any(self):
        for ages, chosen in (((0x8000, 5), 0), ((5, 0x8000), 0), ((5, 0x7FFF), 1), ((0, 0xFFFF), 0), ((0, 0), 0)):
            made = world()
            for held in made.voices:
                held.on, held.level, held.priority = True, SOUNDING, 9
            for held, age in zip(made.voices, ages):
                held.priority, held.age = 4, age
            self.assertEqual(made.allot(4), chosen, ages)
        made = world()
        for held in made.voices:
            held.on, held.level, held.priority, held.age = True, 0xFFFF, 4, 0
        self.assertEqual((made.allot(4), made.voices[0].age), (None, 0))

    def test_a_later_tone_of_a_key_on_can_take_the_voice_of_an_earlier_one(self):
        made = world()
        for held in made.voices:
            held.on, held.level, held.priority = True, SOUNDING, 9
        made.voices[3].priority = 0
        self.assertEqual((made.key_on(0, 2, 57, 24, 24), made.voices[3].slot, made.voices[3].priority), (8, 1, 7))

    def test_a_pitch_is_changed_only_of_a_voice_keyed_with_the_bank_program_and_note_named(self):
        made = world()
        made.key_on(0, 2, 57, 24, 24)
        made.blank([0] * VOICES)
        for call in ((0, 1, 2, 57), (0, 0, 5, 57), (0, 0, 2, 58), (VOICES, 0, 2, 57), (-1, 0, 2, 57), (2, 0, 2, 57)):
            made.change(*call, 59, 126)
        self.assertEqual([(held.pitch, held.changed) for held in made.voices[:3]],
                         [(861, set()), (3469, set()), (0, set())])
        made.change(0, 0, 2, 0x10000 + 57, 59, 126)
        made.change(1, 0, 2, 57, 59, 44)
        self.assertEqual([(held.pitch, held.changed) for held in made.voices[:2]],
                         [(1020, {"pitch"}), (3979, {"pitch"})])
        with self.assertRaisesRegex(ValueError, "a change of pitch reaches a voice never keyed"):
            made.change(5, 0, 0, 0, 59, 126)

    def test_a_blank_hands_over_the_words_that_changed_once_and_the_voices_to_key_on(self):
        made = world()
        made.key_on(0, 2, 57, 24, 24)
        handed = made.blank([0, 77] + [0] * 22)
        self.assertEqual(handed, voice.Handed({
            0: dict(left=585, right=585, pitch=861, body=1, adsr1=0x80FF, adsr2=0xDFE0),
            1: dict(left=148, right=38, pitch=3469, body=2, adsr1=0x1111, adsr2=0x2222)}, 0b11, 0b01))
        self.assertEqual(([held.level for held in made.voices[:2]], [held.on for held in made.voices[:2]]),
                         ([0, 77], [True, True]))
        made.change(1, 0, 2, 57, 59, 44)
        self.assertEqual(made.blank([0] * VOICES), voice.Handed({1: dict(pitch=3979)}, 0, 0b01))
        self.assertEqual(made.blank([0] * VOICES), voice.Handed({}, 0, 0b01))
        made.key_on(0, 2, 60, 24, 24)
        self.assertEqual(made.blank([0] * VOICES).reverb, 0b01)
        made.key_on(0, 2, 54, 24, 24)
        self.assertEqual((made.blank([0] * VOICES).reverb, made.voices[3].slot), (0b1001, 0))
        made.voices[0].on = False
        self.assertEqual((made.key_on(0, 2, 60, 24, 24), made.blank([0] * VOICES).reverb), (1, 0b1000))

    def test_a_voice_is_let_go_at_the_sixteenth_blank_it_stands_silent_at_or_the_fifteenth(self):
        for before, lasts in ((0, 16), (13, 16), (14, 15), (15, 16), (16, 16), (30, 15)):
            made = world()
            for _ in range(before):
                made.blank([0] * VOICES)
            made.key_on(0, 2, 54, 24, 24)
            heard = []
            for _ in range(17):
                made.blank([0] * VOICES)
                heard.append(made.voices[0].on)
            self.assertEqual(heard.index(False) + 1, lasts, before)

    def test_a_voice_that_sounds_at_a_blank_stays_until_it_has_stood_silent_at_every_place_but_the_last_again(self):
        made = world()
        made.key_on(0, 2, 54, 24, 24)
        for level in [0] * 10 + [5] + [0] * 15:
            made.blank([level] + [0] * 23)
        self.assertEqual((made.voices[0].on, made.voices[0].level), (True, 0))
        made.blank([0] * VOICES)
        self.assertEqual((made.voices[0].on, made.voices[0].age, made.allot(0)), (False, 0, 0))

    def test_a_place_of_the_round_a_voice_sounds_at_forgets_its_silence_there_a_round_before(self):
        made = world()
        made.key_on(0, 2, 54, 24, 24)
        made.key_on(0, 2, 60, 24, 24)
        for level in [0] * 14 + [5] * 15 + [0] * 3:
            made.blank([0, level] + [0] * 22)
        self.assertEqual([(held.on, held.age) for held in made.voices[:2]], [(False, 1), (True, 0)])

    def test_a_voice_keyed_again_begins_its_silence_again(self):
        made = world()
        made.key_on(0, 2, 54, 24, 24)
        for _ in range(12):
            made.blank([0] * VOICES)
        made.voices[0].on = False
        self.assertEqual(made.key_on(0, 2, 54, 24, 24), 1)
        for _ in range(15):
            made.blank([0] * VOICES)
        self.assertTrue(made.voices[0].on)
        made.blank([0] * VOICES)
        self.assertFalse(made.voices[0].on)

    def test_banks_take_the_numbers_free_in_order_and_sixteen_at_most(self):
        made = world()
        self.assertEqual([made.open(BANK) for _ in range(15)], list(range(1, 16)))
        with self.assertRaisesRegex(ValueError, "a bank opened past the library's 16"):
            made.open(BANK)


LOAD, AWAY = 0x80010000, 0x80100000
BANKED, CURSOR, RECORDS, HELD, CHANGED = AWAY + 0x8100, AWAY + 0x8200, AWAY + 0x8300, AWAY + 0x8400, AWAY + 0x8500
MONO, DAMPER, VARIED = AWAY + 0x9000, AWAY + 0xA100, AWAY + 0xB000
AT, V0, V1, A0, A1, A2, S0, T0 = 1, 2, 3, 4, 5, 6, 16, 8
TABLED = [Effect("First", 0, 3, 60, 100, -5, 5), Effect("Second", 0, 4, 61, 90, 0, 0),
          Effect("Third", 0, 5, 62, 80, 1, 1)]
ROW = "<3i3h2x"


def executable(tables=1, lone=2, sided=1, unpitched=1, made=3, alike=True, rolls=1, enters=1, third=True, changes=2,
               turned=False, balanced=1, under=8, shared=True, tabled=True, tuned=True, hushes=1, flushes=1, ticks=1,
               set_ups=1, blanks=1, starts=1, handed=True, counted=True, heard=True, sets=1, banks=1, loaders=1,
               twice=True, forms=1, opens=True, after=2, cursors=1, events=1, recorded=1, kept=True, changed=True,
               monos=1, dampers=1, varies=1):
    """(a synthetic executable's image, what voice.code is to find in it):
    the game's calls and players, the library beneath them and the loading
    of a bank in the shapes the executable compiles them to, with a table of
    effects and a pitch table, each part of the shape set by an argument"""
    head = bytearray(0x800)
    struct.pack_into("<I", head, 0x18, LOAD)
    code = Assembly(LOAD)
    emit = code.emit
    packed = b"".join(struct.pack(ROW, *row[1:]) for row in TABLED)
    table = LOAD + 0x40
    code.data += bytes(0x40) + packed * tables + bytes(0x40 + len(packed) * (1 - tables))
    code.data += struct.pack("<8H", *range(0x100, 0x108))
    pitches = LOAD + len(code.data)
    code.data += struct.pack("<192H", *(PITCHES if tuned else PITCHES[:100] + (0,) + PITCHES[101:]))
    code.data += struct.pack("<4H2I", 0x200, 0x201, 0x202, 0x203, voice.SPU, voice.SPU)
    pointers = [LOAD + len(code.data) - 8, LOAD + len(code.data) - 4]
    index = (lui(AT, (pitches + 0x8000) >> 16), addu(AT, AT, V1), lhu(V1, pitches, AT),
             lui(AT, (AWAY + 0x8000) >> 16), addu(AT, AT, V1), lbu(V0, AWAY, AT),
             lui(AT, (AWAY + 0x8040) >> 16), NOP, lhu(V0, AWAY + 0x40, AT))

    def loads(*halves):
        """each half loaded by name, the ones at an odd 0x100 unsigned"""
        return [w for at in halves for w in (lui(V0, (at + 0x8000) >> 16), (lhu if at & 0x100 else lh)(V0, at, V0))]

    def stores(*halves):
        """each half stored by name"""
        return [w for at in halves for w in (lui(AT, (at + 0x8000) >> 16), sh(0, at, AT))]

    leaf = [emit(JR_RA, NOP) for _ in range(9)]
    other, banked, toned, hush, main, event, install, send, freed = leaf
    single, damped = [MONO + 0x10 * k for k in range(monos)], [DAMPER + 0x10 * k for k in range(dampers)]
    assign = emit(*loads(*damped, DAMPER + 0x100, DAMPER + 0x200), JR_RA, NOP)
    noise = emit(*loads(*single, MONO + 0x100, MONO + 0x200, MONO + 0x400), JR_RA, NOP)
    sides = emit(*loads(*single, MONO + 0x100, MONO + 0x200, MONO + 0x300), JR_RA, NOP)
    cleared = stores(MONO, MONO + 0x10, MONO + 0x100, MONO + 0x300, MONO + 0x400, DAMPER, DAMPER + 0x10, DAMPER + 0x100)
    roll = emit(*(w for k in range(cursors) for w in (lui(V0, (CURSOR + 0x8000 + 8 * k) >> 16),
                                                      lbu(V0, CURSOR + 8 * k, V0))),
                *((jal(other), NOP, jal(other), NOP, jal(other), NOP) if not rolls else ()), JR_RA, NOP)
    keyed = emit(*(index if tabled else ()), JR_RA, NOP)
    repitch = emit(*index, JR_RA, NOP)
    key_off = emit(jal(other), NOP, JR_RA, NOP)
    allot = emit(*(w for k in range(recorded) for w in named(A1, RECORDS + 0x40 * k)),
                 lui(A1, (AWAY + 0x8000) >> 16), addiu(V0, A1, AWAY),
                 *(w for _ in range(hushes) for w in (jal(hush), NOP)), JR_RA, NOP)
    key_on = emit(*loads(DAMPER + 0x100),
                  *(w for target in ([banked if shared else other, key_off, toned, allot, assign, noise, keyed, sides]
                                     + [other])[:under] for w in (jal(target), NOP)), JR_RA, NOP)
    balance = emit(*(w for target in (key_on, other)[:balanced] for w in (jal(target), NOP)), JR_RA, NOP)
    enter = emit(jal(balance), NOP, JR_RA, NOP)
    change = emit(*(w for target in ((repitch, banked) if turned else (banked, repitch, other)[:changes])
                    for w in (jal(target), NOP)), JR_RA, NOP)
    second = emit(jal(balance), NOP, JR_RA, NOP)
    order = [enter if enters else change, roll, other if rolls == 2 else second if enters == 2 else
             change if third else roll, other][:made]
    listed = [w for k in range(banks) for w in word_at(V1, BANKED + 0x10 * k)]
    listed += loads(*(VARIED + 0x10 * k for k in range(varies)))
    mono = emit(*(w for target in order for w in (jal(target), NOP)), *listed, JR_RA, NOP)
    stereo = emit(*(w for target in (order[:3] if alike else order[:2] + [other]) for w in (jal(target), NOP)), *listed,
                  JR_RA, NOP)
    plain = emit(*named(V0, table), ori(A2, 0, UNPITCHED) if unpitched else NOP, jal(mono), NOP, JR_RA, NOP)
    pitched = [emit(*named(V0, table), ori(A2, 0, UNPITCHED if unpitched == 2 else 0x1234), addiu(A1, A1, UNPITCHED),
                    jal(mono), NOP, JR_RA, NOP) for _ in range(lone - 1)]
    two = [emit(*named(V0, table), jal(stereo), NOP, JR_RA, NOP) for _ in range(sided)]
    emit(*named(V0, table), jal(mono), NOP, jal(stereo), NOP, jal(mono), NOP, JR_RA, NOP)
    builds = (*(named(V0, HELD) if kept else ()), *named(A1, CHANGED),
              *(named(V1, CHANGED + VOICES) if changed else ()))
    flush = [emit(*builds, *loads(MONO + 0x100), jal(hush), NOP, JR_RA, NOP) for _ in range(flushes)]
    drain = flush[0] if flush else other
    tick = [emit(jal(drain), NOP, jal(other), NOP, JR_RA, NOP) for _ in range(ticks)]
    set_up = [emit(*named(V1, HELD), *cleared, jal(other), NOP, jal(drain), NOP, JR_RA, NOP) for _ in range(set_ups)]
    for _ in range(sets):
        emit(jal(set_up[0] if set_up else other), addiu(A0, 0, 16) if counted else lw(A0, 8, A1), JR_RA, NOP)
    blank = [emit(jal(tick[0] if tick else other), NOP, JR_RA, NOP) for _ in range(blanks)]
    for _ in range(starts):
        sets_main = (jal(install), NOP, ori(A0, 0, 127), jal(main), ori(A1, 0, 100) if heard else NOP)
        emit(*named(A0, blank[0] if blank else LOAD), *(sets_main if handed else ()), JR_RA, NOP)
    form = [emit(lui(V1, 0x56), lw(A1, 0, A0), ori(V1, V1, 0x4142), JR_RA, NOP) for _ in range(forms)]
    opened = emit(jal(form[0] if form else other), NOP, JR_RA, NOP)
    wait = emit(*(w for k in range(events) for w in (jal(event if not k else other), NOP)), JR_RA, NOP)
    end = emit(jal(wait), NOP, JR_RA, NOP)
    each = emit(jal(other), NOP, *(w for target in ([opened] if opens else []) + [send, end, freed][:after]
                                   for w in (jal(target), NOP)), JR_RA, NOP)
    for _ in range(loaders):
        emit(lui(AT, (BANKED + 0x8000) >> 16), sw(S0, BANKED, AT), jal(other), NOP, jal(each), NOP,
             *((jal(each), NOP) if twice else ()), jal(other), NOP, JR_RA, NOP)
    emit(lui(AT, (BANKED + 0x8000) >> 16), sw(0, BANKED, AT), jal(each), NOP, JR_RA, NOP)
    return Image(bytes(head + code.data)), voice.Code(
        table=table, plain=plain, pitched=pitched[0] if pitched else None, sided=two[0] if two else None, mono=mono,
        stereo=stereo, roll=roll, cursor=CURSOR, enter=enter, change=change, balance=balance, key_on=key_on,
        banked=banked, key_off=key_off, tones=toned, allot=allot, assign=assign, noise=noise, pitch=keyed, sides=sides,
        repitch=repitch, pitches=pitches, hush=hush, flush=drain, tick=tick[0] if tick else None,
        blank=blank[0] if blank else None,
        set_up=set_up[0] if set_up else None, count=16, open=opened, send=send, end=end, event=event,
        bank=BANKED, main=main, volumes=(127, 100), records=RECORDS, kept=HELD, changed=CHANGED, pointers=pointers,
        words=(MONO, DAMPER, VARIED))


class Routines(unittest.TestCase):
    def found(self, **shape):
        """(what voice.code finds in an executable of a shape, what it was built to hold)"""
        image, want = executable(**shape)
        return voice.code(image, TABLED, ROW), want

    def test_the_routines_are_found_by_what_they_build_call_load_and_store(self):
        self.assertEqual(*self.found())

    def test_the_change_of_pitch_makes_its_two_calls_in_either_order(self):
        self.assertEqual(*self.found(turned=True))

    def test_an_executable_of_another_shape_is_refused_by_the_part_that_is_off(self):
        for shape, refusal in [
            (dict(tables=0), "0 places hold the table of effects"),
            (dict(tables=2), "2 places hold the table of effects"),
            (dict(lone=1), "0 candidates for the mono player, the one two of the game's calls call alone"),
            (dict(lone=3), "0 candidates for the mono player"),
            (dict(lone=1, sided=2), "0 candidates for the call at a row's own pitch"),
            (dict(sided=0), "0 candidates for the player at two sides"),
            (dict(sided=2), "2 candidates for the mono player"),
            (dict(sided=3), "0 candidates for the player at two sides"),
            (dict(unpitched=0), "0 candidates for the call at a row's own pitch"),
            (dict(unpitched=2), "2 candidates for the call at a row's own pitch"),
            (dict(made=2), "the mono player makes 2 calls, not the three"),
            (dict(made=4), "the mono player makes 4 calls, not the three"),
            (dict(alike=False), "the mono player makes 3 calls, not the three the player at two sides makes"),
            (dict(rolls=0), "0 candidates for the roll of the dice, a player's call that makes none"),
            (dict(rolls=2), "2 candidates for the roll of the dice"),
            (dict(enters=0), "0 candidates for the library's key-on, a player's call that makes one"),
            (dict(enters=2), "2 candidates for the library's key-on"),
            (dict(balanced=0), "0 candidates for the key-on proper"),
            (dict(balanced=2), "2 candidates for the key-on proper"),
            (dict(under=7), "the key-on makes 7 calls, not eight"),
            (dict(under=9), "the key-on makes 9 calls, not eight"),
            (dict(shared=False), "the key-on makes 8 calls, not eight that open on the bank's set-up"),
            (dict(third=False), "0 candidates for the change of pitch, a player's third call"),
            (dict(changes=1), "2 candidates for the library's key-on"),
            (dict(changes=3), "2 candidates for the pitch of a change"),
            (dict(tabled=False), "0 candidates for the pitch table, the halves both pitches load by an index"),
            (dict(tuned=False), "the pitch table is not the model's"),
            (dict(hushes=0), "0 candidates for the noise's silencing, the allocator's one call"),
            (dict(flushes=0), "0 candidates for the flush, what else silences the noise"),
            (dict(flushes=2), "2 candidates for the flush"),
            (dict(ticks=0), "0 candidates for the library's tick, the flush's caller that opens on it"),
            (dict(ticks=2), "2 candidates for the library's tick"),
            (dict(set_ups=0), "0 candidates for the voices' set-up, the flush's caller that ends on it"),
            (dict(set_ups=2), "2 candidates for the voices' set-up"),
            (dict(blanks=0), "0 candidates for the game's routine for a vertical blank"),
            (dict(blanks=2), "2 candidates for the game's routine for a vertical blank"),
            (dict(starts=0), "0 candidates for the start of the game's sound"),
            (dict(starts=2), "2 candidates for the start of the game's sound"),
            (dict(handed=False), "the start of the game's sound makes no call to set the main volume by"),
            (dict(sets=0), "0 candidates for the call that sets the voices up"),
            (dict(sets=2), "2 candidates for the call that sets the voices up"),
            (dict(counted=False), "the voices' count or a side of the main volume is handed as no number"),
            (dict(heard=False), "the voices' count or a side of the main volume is handed as no number"),
            (dict(banks=0), "0 candidates for where the level's banks are listed"),
            (dict(banks=2), "2 candidates for where the level's banks are listed"),
            (dict(monos=0), "0 candidates for the library's mono word, the half the set-up stores that the two sides"),
            (dict(monos=2), "2 candidates for the library's mono word"),
            (dict(dampers=0), "0 candidates for the library's damper, the half the set-up stores that the sample"),
            (dict(dampers=2), "2 candidates for the library's damper"),
            (dict(varies=0), "0 candidates for the game's word for a varied pitch, the half the players load"),
            (dict(varies=2), "2 candidates for the game's word for a varied pitch"),
            (dict(loaders=0), "0 candidates for the loader of a level's banks"),
            (dict(loaders=2), "2 candidates for the loader of a level's banks"),
            (dict(twice=False), "0 candidates for the loading of a bank, the routine the loader calls twice running"),
            (dict(forms=0), "0 candidates for the test of a header's form"),
            (dict(forms=2), "2 candidates for the test of a header's form"),
            (dict(opens=False), "0 candidates for a bank's opening"),
            (dict(after=1), "the loading of a bank makes no two calls after its opening"),
            (dict(cursors=0), "0 candidates for the dice's cursor"),
            (dict(cursors=2), "2 candidates for the dice's cursor"),
            (dict(events=0), "0 candidates for the BIOS's test of an event"),
            (dict(events=2), "2 candidates for the BIOS's test of an event"),
            (dict(recorded=0), "0 candidates for the voices' records"),
            (dict(recorded=2), "2 candidates for the voices' records"),
            (dict(kept=False), "0 candidates for the words kept for the SPU"),
            (dict(changed=False), "0 candidates for what changed of each voice"),
        ]:
            with self.subTest(shape=shape):
                with self.assertRaisesRegex(RuntimeError, refusal):
                    self.found(**shape)

    def test_what_lies_about_the_pitch_table_is_read_by_the_place_a_pitch_reads_it_at(self):
        image, want = executable()
        about = voice.around(image, want.pitches)
        self.assertEqual((sorted(about)[0], sorted(about)[-1], len(about)), (-176, 207, 192))
        self.assertEqual([about[place] for place in (-8, -1, 192, 195, 196, 197)],
                         [0x100, 0x107, 0x200, 0x203, voice.SPU & 0xFFFF, voice.SPU >> 16])


class Double:
    """a console that answers as a model of its own does, some word of it
    turned if told to"""
    def __init__(self, made, lie=None):
        self.world, self.lie, self.code = made, lie, types.SimpleNamespace(cursor=0)
        self.m = types.SimpleNamespace(steps=0, code={}, r8=lambda addr: made.cursor ^ (lie == "cursor"),
                                       w8=lambda addr, value: setattr(made, "cursor", value))

    def address(self, number, body):
        return 0 if body is None else 0x100 * number + body

    def stand(self, index, **fields):
        for name, value in fields.items():
            setattr(self.world.voices[index], name, value)

    def word(self, name, value):
        setattr(self.world, name, value)

    def main(self, left, right):
        return voice.main(left), voice.main(right) ^ (self.lie == "main")

    def blank(self, levels):
        handed = self.world.blank(levels)
        held = [{name: handed.voices.get(index, {}).get(name, voice_verify.UNSET) for name in KEPT}
                for index in range(VOICES)]
        for index, now in enumerate(held):
            if now["body"] != voice_verify.UNSET:
                now["body"] = self.address(self.world.voices[index].bank, now["body"])
        if self.lie == "handed" and handed.voices:
            held[min(handed.voices)]["adsr2"] ^= 1
        return held, [handed.on ^ (self.lie == "keyed"), int(self.lie == "off"), handed.reverb ^ (self.lie == "sent")]

    def voices(self):
        out = []
        for index, held in enumerate(self.world.voices):
            now = {name: getattr(held, name) for name in voice.RECORD + KEPT}
            now.update(body=self.address(held.bank, held.body), slot=0xFF if held.slot is None else held.slot,
                       changed=set(held.changed))
            if index == 1 and self.lie in now and (held.on or self.lie == "age"):
                now[self.lie] = now[self.lie] ^ {"pitch"} if self.lie == "changed" else int(now[self.lie]) ^ 1
            out.append(now)
        return out

    def __getattr__(self, kind):
        def call(*args):
            got = getattr(self.world, kind)(*args)
            return got ^ 1 if self.lie == "answer" and got else got
        return call


def hand():
    """(a model with the bank made up open after another, a table of rows over its programs, the steps by hand)"""
    bank, steps = voice.by_hand()
    made = voice.World("AO", DICE, 0, {place: 0x1111 for place in range(-176, 208)})
    made.open(BANK)
    made.blocks = [made.open(bank), voice.BANKS - 1]
    return made, [Effect("", 0, number % 5, 60, 50 + number, -number, number) for number in range(113)], steps


def take(made, rows, step):
    """a step of a run taken on a model alone: what it answers"""
    kind, *args = step
    if kind == "blank":
        made.blank(args[0])
    elif kind == "stand":
        for name, value in args[1].items():
            setattr(made.voices[args[0]], name, value)
    elif kind == "cursor":
        made.cursor = args[0]
    elif kind == "word":
        setattr(made, *args)
    elif kind != "main":
        return getattr(made, kind)(*((rows, *args) if kind.startswith("effect") else args))


def taken(lie=None, steps=None):
    """a run of the steps by hand, or of others, on a model beside a double of it"""
    made, rows, by_hand = hand()
    return voice_verify.run(Double(hand()[0], lie), made, rows, by_hand if steps is None else steps, "by hand")


class Verifier(unittest.TestCase):
    def test_the_bank_made_up_is_one_the_reader_reads_back_and_its_steps_are_the_same_every_time(self):
        bank, steps = voice.by_hand()
        self.assertEqual(sound.bank(voice.written(bank), b"".join(bank.bodies)), bank)
        self.assertEqual(voice.by_hand(), (bank, steps))
        self.assertNotEqual(voice.by_hand(2)[1], steps)
        self.assertEqual((bank.header.volume, {at: bank.programs[at].tones for at in bank.tones}),
                         (100, {0: 3, 1: 3, 2: 16, 4: 1}))
        self.assertEqual([step[1:] for step in steps if step[0] == "word"],
                         [("mono", 1), ("mono", 2), ("mono", 0xFFFF), ("mono", 0), ("damper", 2), ("damper", 1),
                          ("damper", 0xFFFF), ("damper", 0), ("varied", 0), ("varied", 2), ("varied", 0x8000),
                          ("varied", 1)])

    def test_the_steps_by_hand_run_every_line_of_the_law_but_its_refusals(self):
        law = {"clamp", "thirds", "balance", "tones", "body", "half", "_whole", "_raised", "pitch", "repitch", "bend",
               "sides", "_row", "effect", "effect_at", "effect_sides", "play", "play_sides", "keyed", "key_on", "allot",
               "change", "blank", "byte", "roll"}
        lines = set()
        for node in ast.walk(ast.parse(Path(voice.__file__).read_text())):
            if isinstance(node, ast.FunctionDef) and node.name in law:
                law.discard(node.name)
                lines |= {at.lineno for at in ast.walk(node) if isinstance(at, ast.stmt) and at is not node
                          and not isinstance(at, ast.Raise)
                          and not (isinstance(at, ast.Expr) and isinstance(at.value, ast.Constant))}
        self.assertEqual((law, len(lines) > 100), (set(), True))

        def trace(frame, event, arg):
            if frame.f_code.co_filename == voice.__file__:
                lines.discard(frame.f_lineno)
                return trace

        made, rows, steps = hand()
        sys.settrace(trace)
        try:
            for step in steps:
                if not lines:
                    break
                take(made, rows, step)
        finally:
            sys.settrace(None)
        self.assertEqual(sorted(lines), [])

    def test_the_model_takes_every_step_by_hand(self):
        made, rows, steps = hand()
        answers = collections.Counter()
        for step in steps:
            got = take(made, rows, step)
            answers[step[0], "keyed" if got and got > 0 else got] += 1
        self.assertEqual(answers, {
            ("stand", None): 16320, ("word", None): 12, ("blank", None): 3476, ("change", None): 244,
            ("key_on", "keyed"): 305, ("key_on", -1): 7, ("key_on", 0): 128, ("play", "keyed"): 956, ("play", -1): 351,
            ("play", 0): 32, ("play_sides", "keyed"): 104, ("play_sides", -1): 137, ("play_sides", 0): 43,
            ("effect", "keyed"): 16, ("effect", -1): 2, ("effect", 0): 3, ("effect_at", "keyed"): 12,
            ("effect_at", -1): 6, ("effect_at", 0): 3, ("effect_sides", "keyed"): 23, ("effect_sides", -1): 6,
            ("effect_sides", 0): 4})

    def test_a_run_counts_what_its_steps_came_to(self):
        steps = [("main", 127, 127), ("cursor", 9), ("word", "damper", 2),
                 ("play", HUM._replace(program=0), 24, UNPITCHED, UNPITCHED),
                 ("blank", [0] * VOICES), ("change", 0, 1, 0, 57, 58, 0), ("change", 1, 1, 0, 57, 58, 0)]
        steps += [("stand", index, dict(on=False, level=1)) for index in range(VOICES)]
        steps += [("play", HUM._replace(program=0), 24, 0, 300), ("key_on", 1, 9, 60, 24, 24), ("effect", 3, 0, 0)]
        steps += [("blank", [0] * VOICES)] * 17
        got = taken(steps=steps)
        self.assertEqual(got._asdict(), dict(calls=6, blanks=18, keyed=2, taken=1, none=1, rolled=3, bytes=4, changed=1,
                                             let_go=1, steps=0, ran=frozenset()))

    def test_a_run_names_the_first_word_the_disc_and_the_model_differ_on(self):
        for lie, said in (("answer", "by hand, step 1, play .*: what the call answers: the disc's 6, the model's 7"),
                          ("cursor", "by hand, step 1, play .*: the dice's cursor: the disc's 1, the model's 0"),
                          ("on", "voice 1's on: the disc's 0, the model's True"),
                          ("level", "voice 1's level: the disc's 32766, the model's 32767"),
                          ("priority", "voice 1's priority"), ("age", "voice 1's age: the disc's 0, the model's 1"),
                          ("bank", "voice 1's bank"), ("program", "voice 1's program"), ("note", "voice 1's note"),
                          ("slot", "voice 1's slot"), ("pan", "voice 1's pan: the disc's 65, the model's 64"),
                          ("left", "voice 1's left"), ("right", "voice 1's right"),
                          ("pitch", "voice 1's pitch"), ("body", "voice 1's body"), ("adsr1", "voice 1's adsr1"),
                          ("adsr2", "voice 1's adsr2"), ("changed", "voice 1's changed"),
                          ("handed", "step 4, blank : what the SPU is handed for voice 0's adsr2"),
                          ("keyed", "step 4, blank : the voices the SPU is handed to key on"),
                          ("off", "the voices the SPU is handed to key off: the disc's 1, the model's 0"),
                          ("sent", "the voices the SPU is handed for its reverb")):
            with self.subTest(lie=lie):
                with self.assertRaisesRegex(voice_verify.Differs, said):
                    taken(lie)
        with self.assertRaisesRegex(voice_verify.Differs, "step 1, main .*: the main volume the SPU is handed"):
            taken("main", steps=[("main", 127, 127)])

    def test_a_banks_run_calls_every_row_at_every_volume_and_from_every_place_of_the_dice_where_it_has_a_range(self):
        steps = list(voice_verify.sweep(TABLED, 3, (127, 100)))
        self.assertEqual(steps, list(voice_verify.sweep(TABLED, 3, (127, 100))))
        self.assertNotEqual(steps, list(voice_verify.sweep(TABLED, 4, (127, 100))))
        self.assertEqual(steps[0], ("main", 127, 100))
        calls = [step for step in steps if step[0] == "effect"]
        for number in range(3):
            self.assertEqual([step[2] for step in calls if step[1] == number][:125],
                             [0, 1, 9, *range(10, 128), 128, 300, -5, 0])
            self.assertIn(("effect", number, 0, FP // 2), steps)
            self.assertIn(("effect_at", number, 0, 0, FP // 2), steps)
            for kind in ("effect_at", "effect_sides"):
                self.assertEqual(sum(step[0] == kind and step[1] == number for step in steps),
                                 4 + (kind == "effect_at"))
        self.assertEqual([step[1] for step in steps if step[0] == "cursor"], list(range(256)))
        at = [place for place, step in enumerate(steps) if step[0] == "cursor"]
        self.assertEqual({steps[place + 1][:2] for place in at}, {("effect", 0)})
        self.assertEqual({kind: sum(step[0] == kind for step in steps) for kind in ("main", "play", "play_sides")},
                         dict(main=4, play=12, play_sides=12))
        blanks = [step[1] for step in steps if step[0] == "blank"]
        self.assertEqual(({len(levels) for levels in blanks}, max(map(max, blanks)) <= SOUNDING, min(map(min, blanks))),
                         ({VOICES}, True, 0))
        self.assertEqual({sum(not level for level in levels) for levels in blanks}, {8})

    def test_the_fourth_row_of_four_finds_no_voice_silent(self):
        rows = TABLED + [Effect("Fourth", 0, 6, 63, 70, 0, 0)]
        steps = list(voice_verify.sweep(rows, 1, (127, 127)))
        last = max(place for place, step in enumerate(steps) if step[0] == "main")
        self.assertEqual({min(step[1]) > 0 for step in steps[last:] if step[0] == "blank"}, {True})

    def test_a_word_that_holds_the_spus_address_reads_by_halves_as_the_consoles(self):
        m = voice_verify.Wired([voice_verify.RAM + 0x100])
        m.w32(voice_verify.RAM + 0x100, voice_verify.PAGE)
        m.w32(voice_verify.RAM + 0x104, voice_verify.PAGE)
        self.assertEqual([m.r32(voice_verify.RAM + at) for at in (0x100, 0x104)], [voice_verify.PAGE] * 2)
        self.assertEqual([m.r16(voice_verify.RAM + at) for at in (0x100, 0x102, 0x104, 0x106)],
                         [0x1C00, 0x1F80, voice_verify.PAGE & 0xFFFF, voice_verify.PAGE >> 16])

    def test_a_runs_line_says_what_it_covered_or_the_first_thing_that_differed(self):
        got = voice_verify.Tally(1200, 300, 900, 40, 7, 60, 75, 8, 5, 123456, frozenset())
        self.assertEqual(voice_verify.report("SLUS_000.00", "F1SNDFX", got), (
            "SLUS_000.00 F1SNDFX: the disc's code and the model agree over 1,200 calls and 300 blanks, 900 voices "
            "keyed, 40 of them taken from a voice not yet let go, 7 calls answered with none, 60 rolls of 75 bytes of "
            "the dice, 8 voices of earlier calls changed in pitch and 5 let go, in 123,456 instructions", True))
        self.assertEqual(voice_verify.report("SLUS_000.00", "", got)[0][:60],
                         "SLUS_000.00, by hand over a bank made up: the disc's code an")
        self.assertEqual(voice_verify.report("SLUS_000.00", "F1SNDFX", "step 3: voice 0's left"),
                         ("SLUS_000.00 F1SNDFX: step 3: voice 0's left", False))

    def test_a_discs_last_line_counts_the_instructions_its_runs_reached_and_can_list_the_rest(self):
        image, code = executable()
        ran = frozenset(range(LOAD, LOAD + 0x4000, 4)) - {code.mono + 8, code.mono + 12, code.mono + 24, code.flush,
                                                          code.main + 4}
        total = sum(voice_verify.end(image, getattr(code, name)) + 8 - getattr(code, name)
                    for name in voice_verify.MODELLED) // 4
        lines = voice_verify.reached("SLUS_000.00", image, code, ran, True)
        self.assertEqual(lines, [
            f"SLUS_000.00: the runs reach {total - 5} of the {total} instructions of the 19 routines the model stands "
            "for; the game's start sets the main volume to 127 and 100",
            f"   mono {code.mono:#x}: {code.mono + 8:#x} to {code.mono + 12:#x}, {code.mono + 24:#x}",
            f"   flush {code.flush:#x}: {code.flush:#x}", f"   main {code.main:#x}: {code.main + 4:#x}"])
        self.assertEqual(voice_verify.reached("SLUS_000.00", image, code, ran, False), lines[:1])

    def refused(self, *argv):
        """what the tool says of arguments it will not take"""
        said = io.StringIO()
        with contextlib.redirect_stderr(said), self.assertRaises(SystemExit) as stopped:
            voice_verify.main(list(argv))
        return f"{said.getvalue()}{stopped.exception.code}"

    def test_the_tool_asks_for_a_game_and_a_disc(self):
        self.assertIn("--game", self.refused())
        with mock.patch.dict(voice_verify.os.environ, {"ODDWORLD_DISC_AO": ""}):
            self.assertIn("no disc image: pass --disc or set $ODDWORLD_DISC_AO", self.refused("--game", "AO"))


if __name__ == "__main__":
    unittest.main()
