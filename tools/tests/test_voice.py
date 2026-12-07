"""The voice's model over banks, rows and dice of its own, for each game's
build of the library: stdlib only, no disc."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from oddmap import voice  # noqa: E402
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
        self.assertEqual([voice.tones("AO", BANK, 2, note) for note in (54, 55, 59, 60, 127, 128, 256 + 57)],
                         [[0], [0, 1], [0, 1], [1], [1], [], [0, 1]])
        self.assertEqual([voice.tones("AO", BANK, 5, note) for note in (59, 60, 61)], [[], [0], []])
        self.assertEqual([voice.tones("AO", BANK, program, 60) for program in (3, 127)], [[], []])
        past = BANK.tones[2][2]
        self.assertEqual((past.key_min, past.key_max, BANK.programs[2].tones), (0, 127, 2))

    def test_a_program_counting_more_tones_than_its_sixteen_is_refused(self):
        counts = BANK._replace(programs=[held._replace(tones=held.tones and count) for held, count
                                         in zip(BANK.programs, [16] * 5 + [17] * 123)])
        self.assertEqual(voice.tones("AO", counts, 2, 57), list(range(16)))
        with self.assertRaisesRegex(ValueError, "a program counting 17 tones, where the console reads the next"):
            voice.tones("AO", counts, 5, 60)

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
        self.assertEqual([voice.pitch("AO", note, FLY) for note in (60, 59, 72, 84, 96, 256 + 60)],
                         [0x400, 966, 0x800, 0x1000, 0x2000, 0x400])
        self.assertEqual([voice.pitch("AO", note, LOW) for note in (60, 61, 72)], [4125, 4371, 8250])

    def test_a_shift_is_sixteenths_of_a_semitone_cut_down_and_fifteen_at_most(self):
        self.assertEqual([voice.pitch("AO", 84, FLY._replace(shift=shift)) for shift in (7, 8, 127, 128, 255)],
                         [4096, 4110, 4323, 4323, 4323])

    def test_a_pitch_raised_past_sixteen_bits_keeps_its_low_sixteen(self):
        self.assertEqual([voice.pitch("AO", 60, FLY._replace(centre=centre)) for centre in (24, 12, 23, 11)],
                         [0x8000, 0, 34712, 3888])

    def test_a_note_under_its_tones_centre_by_more_than_five_octaves_reads_before_the_table(self):
        under, about = FLY._replace(centre=127), {-16: 0x8000, -2: 0x1C00, -1: 0x1F80}
        self.assertEqual([voice.pitch("AO", 66, under._replace(shift=shift), about) for shift in (0, 113, 127, 200)],
                         [0x400, 0xE0, 0xFC, 0xFC])
        self.assertEqual(voice.pitch("AO", 54, under, about), 0x200)
        with self.assertRaisesRegex(ValueError, "a pitch read -16 halves off its table"):
            voice.pitch("AO", 66, under)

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
        self.assertEqual(voice.repitch(200, 0, FLY._replace(centre=200)), 0x1000)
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
        self.assertEqual([voice.sides("AO", volume, pan, BANK, 2, FLY) for volume, pan in
                          ((24, 64), (127, 64), (10, 64), (256 + 24, 64), (24, 0), (24, 127), (24, 32), (24, 96),
                           (24, 63))],
                         [(585, 585), (0x3FFF, 0x3FFF), (101, 101), (585, 585), (585, 0), (0, 585), (585, 150),
                          (141, 585), (585, 585)])
        self.assertEqual(voice.sides("AO", 127, 64, BANK, 2, LOW), (4160, 1073))
        self.assertEqual(voice.sides("AO", 127, 64, BANK, 5, ONE), (2458, 10157))
        quiet = BANK._replace(header=BANK.header._replace(volume=100))
        self.assertEqual(voice.sides("AO", 127, 64, quiet, 2, FLY), (10157, 10157))

    def test_a_side_is_cut_down_at_each_volume_and_each_pan_in_their_order(self):
        quiet = BANK._replace(header=BANK.header._replace(volume=100))
        self.assertEqual(voice.sides("AO", 81, 64, quiet, 2, LOW), (1048, 270))
        self.assertEqual(voice.sides("AO", 24, 62, BANK, 2, FLY._replace(pan=13)), (585, 23))

    def test_both_sides_are_the_larger_where_the_mono_word_is_one_and_at_no_other(self):
        self.assertEqual([voice.sides("AO", 127, 64, BANK, 2, LOW, mono) for mono in (1, 2, 0xFFFF, 0)],
                         [(4160, 4160), (4160, 1073), (4160, 1073), (4160, 1073)])
        self.assertEqual(voice.sides("AO", 127, 64, BANK, 5, ONE, 1), (10157, 10157))
        self.assertEqual([voice.sides("AO", 41, 64, BANK, 2, FLY._replace(pan=200), mono) for mono in (0, 1)],
                         [(1000, 1707), (1000, 1000)])

    def test_a_notes_side_is_taken_through_one_of_its_sequences_two_volumes_and_squared_in_both_builds(self):
        self.assertEqual([voice.sides("AO", 24, 64, BANK, 2, FLY, two=two) for two in
                          ((127, 127), (127, 60), (60, 127), (0, 13), (200, 64))],
                         [(585, 585), (585, 130), (130, 585), (0, 6), (1450, 148)])
        self.assertEqual([voice.sides("AE", 24, 64, BANK, 2, FLY, two=two) for two in ((127, 127), (127, 60))],
                         [(585, 585), (585, 130)])
        self.assertEqual((voice.sides("AO", 24, 64, BANK, 2, FLY, 1, (127, 60)),
                          voice.sides("AO", 24, 32, BANK, 2, FLY, 0, (127, 60))), ((585, 585), (585, 33)))

    def test_a_side_past_what_a_bank_of_full_volumes_gives_comes_round(self):
        loud = voice.made_up({0: (255, 64, 1, [dict(volume=255)])}, (16,), volume=255)
        self.assertEqual(voice.sides("AO", 255, 64, loud, 0, loud.tones[0][0]), (2332, 2332))
        self.assertEqual(voice.sides("AO", 24, 64, BANK, 2, FLY._replace(pan=200)), (43178, 585))

    def test_the_main_volume_is_129_to_one_in_fifteen_bits(self):
        self.assertEqual([voice.main(volume) for volume in (127, 100, 0, 255, -1)], [0x3FFF, 0x3264, 0, 127, 0x7F7F])

    def test_a_depth_by_its_low_sixteen_bits_signed_is_0x7fff_over_127_cut_toward_zero_in_sixteen_bits(self):
        self.assertEqual([voice.depth(word) for word in (0, 1, 16, 23, 24, 32, 64, 127, 128, 255, 0x7FFF, 0x10010)],
                         [0, 0x102, 0x1020, 0x172E, 0x1830, 0x2040, 0x4080, 0x7FFF, 0x8101, 0x100, 0, 0x1020])
        self.assertEqual([voice.depth(word) for word in (0x8000, 0xFFFF, -1, -64, -127)],
                         [0xFEFE, 0xFEFE, 0xFEFE, 0xBF80, 0x8001])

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

    def test_the_player_of_a_note_keys_its_bank_program_and_note_at_a_volume_held_between_10_and_127_and_none_too(self):
        for volume, side in ((0, 101), (5, 101), (10, 101), (-3, 101), (126, 16126), (127, 0x3FFF), (300, 0x3FFF),
                             (0x10000, 101), (0x10000 + 24, 585)):
            made = world()
            self.assertEqual((made.play_note(0, 2, 57, volume), words(made, 0)[:2]), (3, (side, side)), volume)

    def test_the_player_of_a_note_rolls_where_an_end_is_not_none_in_its_low_sixteen_bits_and_takes_0x7fff_as_one(self):
        made = world(9)
        self.assertEqual((made.play_note(0, 2, 57, 24), made.cursor, words(made, 0), words(made, 1)),
                         (3, 9, (585, 585, 861), (148, 38, 3469)))
        made = world(9)
        self.assertEqual((made.play_note(0, 2, 57, 24, 0x10000, 0x20000), made.cursor, words(made, 0)[2]), (3, 9, 861))
        made = world(9)
        self.assertEqual((made.play_note(0, 2, 57, 24, 300, 300), made.cursor, words(made, 0)[2], words(made, 1)[2]),
                         (3, 9, 984, 3979))
        made, plain = world(9), world(9)
        made.play_note(0, 2, 57, 24, -127, 127)
        plain.play(HUM, 24)
        self.assertEqual((made.cursor, words(made, 0), words(made, 1)),
                         (plain.cursor, words(plain, 0), words(plain, 1)))
        made = world(9)
        self.assertEqual((made.play_note(0, 2, 57, 24, 5, UNPITCHED), made.cursor, words(made, 0)[2]), (3, 11, 2444))
        sharp = voice.World("AO", DICE)
        sharp.open(BANK._replace(tones={**BANK.tones, 2: [FLY._replace(shift=255)] + BANK.tones[2][1:]}))
        self.assertEqual((sharp.play_note(0, 2, 54, 24, 0x10000, 0), sharp.voices[0].pitch), (1, 764))
        made = world(200)
        self.assertEqual((made.play_note(0, 2, 57, 24, -0x8000, 0x7FFE), made.cursor, made.voices[0].pitch),
                         (3, 202, 58880))

    def test_the_player_of_a_note_hands_the_key_on_its_bank_above_its_program_and_changes_what_it_names(self):
        made = voice.World("AO", DICE)
        made.open(voice.made_up({0: (127, 64, 1, [dict()])}, (16,)))
        made.open(BANK)
        self.assertEqual((made.play_note(0, 0x102, 57, 24, 300, 300),
                          [(held.bank, held.program, held.pitch) for held in made.voices[:2]]),
                         (3, [(1, 2, 861), (1, 2, 3469)]))
        self.assertEqual([world().play_note(number, program, 57, 24)
                          for number, program in ((-1, 2), (0x10000, 2), (1, 2), (0, -1), (0, 0x200))],
                         [-1, 3, -1, -1, -1])
        made = world()
        self.assertEqual((made.play_note(0, 2, 0x10000 + 57, 24, 300, 300),
                          [(held.note, held.pitch) for held in made.voices[:2]]), (3, [(57, 984), (57, 3979)]))
        for number, program, pitches in ((0x10001, 2, [984, 3979]), (1, 0x102, [861, 3469])):
            made = voice.World("AO", DICE)
            made.open(voice.made_up({0: (127, 64, 1, [dict()])}, (16,)))
            made.open(BANK)
            self.assertEqual((made.play_note(number, program, 57, 24, 300, 300),
                              [held.pitch for held in made.voices[:2]]), (3, pitches), (number, program))

    def test_the_player_of_a_note_answered_with_none_changes_every_voice_keyed_with_its_bank_program_and_note(self):
        made = world()
        made.play_note(0, 2, 57, 24)
        made.blank([SOUNDING] * VOICES)
        for held in made.voices:
            held.on, held.level, held.priority = True, 1, 9
        self.assertEqual(made.play_note(0, 2, 57, 24, 300, 300), -1)
        self.assertEqual([(held.pitch, held.changed) for held in made.voices[:3]],
                         [(984, {"pitch"}), (3979, {"pitch"}), (0, set())])

    def test_the_player_of_a_note_neither_rolls_nor_changes_and_answers_nothing_where_the_varied_word_is_none(self):
        made = world(9)
        made.varied = 0
        self.assertEqual((made.play_note(0, 2, 57, 24, -127, 127), made.cursor, words(made, 0)),
                         (0, 9, (585, 585, 861)))

    def test_a_call_of_no_volume_for_an_object_at_half_scale_is_two_thirds_of_its_rows(self):
        for scale, volume, side in ((FP // 2, 0, 3656), (FP, 0, 8227), (0, 0, 8227), (FP + FP // 2, 0, 8227),
                                    (FP // 2, 12, 146), (FP // 2, 0x10000, 3656)):
            made, pitched = world(), world()
            self.assertEqual((made.effect(ROWS, 1, volume, scale), pitched.effect_at(ROWS, 1, volume, 0, scale)),
                             (1, 1))
            self.assertEqual((words(made, 0), words(pitched, 0)), ((side, side, 322),) * 2, (scale, volume))

    def test_a_call_by_the_camera_on_its_own_screen_hands_its_player_the_volume_it_is_given_and_no_object(self):
        for scale, volume, side in ((FP // 2, 0, 8227), (FP, 0, 8227), (0, 0, 8227), (FP // 2, 12, 146),
                                    (FP // 2, 0x10000, 8227)):
            made, plain = world(), world()
            self.assertEqual((made.effect_camera(ROWS, 1, volume, scale), plain.effect(ROWS, 1, volume)), (1, 1))
            self.assertEqual((words(made, 0), words(plain, 0)), ((side, side, 322),) * 2, (scale, volume))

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
        for left, right, scale, asked in ((90, 30, FP // 2, (60, 20)), (90, 30, FP, (90, 30)), (90, 30, 0, (90, 30)),
                                          (-300, 91, FP // 2, (-200, 60)), (0x10000 + 90, 3, FP // 2, (60, 2))):
            self.assertEqual(voice.World.asked_sides(left, right, scale), asked, (left, right, scale))

    def test_a_row_of_a_block_the_level_does_not_list_or_of_a_program_past_a_byte_is_refused(self):
        with self.assertRaisesRegex(ValueError, "a row of block 1, where the level's list holds 1"):
            world().play(HUM._replace(block=1))
        with self.assertRaisesRegex(ValueError, "a row of program 258, which runs into its bank's number"):
            world().play(HUM._replace(program=258))
        with self.assertRaisesRegex(ValueError, "ZZ's is no build of the library the model knows"):
            voice.World("ZZ", DICE)


class Library(unittest.TestCase):
    def test_a_fresh_library_gives_its_voices_in_order_and_leaves_each_the_words_of_its_tone(self):
        made = world()
        self.assertEqual([made.key_on(0, 2, note, 24, 24) for note in (57, 60, 54)], [0b11, 0b100, 0b1000])
        first, second = made.voices[:2]
        self.assertEqual([getattr(first, name) for name in voice.RECORD + KEPT],
                         [True, SOUNDING, 1, 3, 0, 2, 57, 0, 64, 0x21, 0, 585, 585, 861, 1, 0x80FF, 0xDFE0])
        self.assertEqual([getattr(second, name) for name in voice.RECORD + KEPT],
                         [True, SOUNDING, 7, 2, 0, 2, 57, 1, 64, 0x21, 0, 148, 38, 3469, 2, 0x1111, 0x2222])
        self.assertEqual((made.on, made.off, made.reverb), (0b1111, 0, 0b1001))
        self.assertEqual([getattr(made.voices[4], name) for name in voice.RECORD + KEPT + ("changed",)],
                         [False, 0, 0, VOICES + 4, 0, 0, 0, None, 64, -1, 0, 0, 0, 0, None, 0, 0, set()])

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

    def test_a_key_on_of_no_volume_keys_its_note_off_and_one_side_of_none_is_the_other_alone(self):
        made = world()
        self.assertEqual((made.key_on(0, 2, 54, 0, 24), words(made, 0)[:2]), (1, (0, 585)))
        self.assertEqual((made.key_on(0, 2, 54, 0x10000 + 24, 0x20000), words(made, 1)[:2]), (2, (585, 0)))
        self.assertEqual((made.key_on(0, 2, 57, 0x10000, 0), made.on, made.off), (0, 0b11, 0))
        self.assertEqual((made.key_on(0, 2, 0x100 + 54, 0, 0), made.on, made.off), (0, 0b11, 0))
        self.assertEqual((made.key_on(0, 2, 54, 0, 0), made.on, made.off), (2, 0, 0b11))
        self.assertEqual([made.key_on(*call, 60, 0, 0) for call in ((1, 2), (0, 6))], [-1, -1])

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
            1: dict(left=148, right=38, pitch=3469, body=2, adsr1=0x1111, adsr2=0x2222)}, 0b11, 0, 0b01))
        self.assertEqual(([held.level for held in made.voices[:2]], [held.on for held in made.voices[:2]]),
                         ([0, 77], [True, True]))
        made.change(1, 0, 2, 57, 59, 44)
        self.assertEqual(made.blank([0] * VOICES), voice.Handed({1: dict(pitch=3979)}, 0, 0, 0b01))
        self.assertEqual(made.blank([0] * VOICES), voice.Handed({}, 0, 0, 0b01))
        made.key_on(0, 2, 60, 24, 24)
        self.assertEqual(made.blank([0] * VOICES).reverb, 0b01)
        made.key_on(0, 2, 54, 24, 24)
        self.assertEqual((made.blank([0] * VOICES).reverb, made.voices[3].slot), (0b1001, 0))
        made.voices[0].on = False
        self.assertEqual((made.key_on(0, 2, 60, 24, 24), made.blank([0] * VOICES).reverb), (1, 0b1000))

    def test_a_key_off_by_place_keys_its_voice_off_at_the_next_blank_and_refuses_a_place_past_the_last(self):
        made = world()
        made.key_on(0, 2, 57, 24, 24)
        self.assertEqual([made.key_off(index) for index in (1, VOICES, 0x103, 0x8005, 0xFFFF, -1, 0x10000 + 3)],
                         [0, -1, -1, -1, -1, -1, 0])
        self.assertEqual(([held.on for held in made.voices[:4]], made.on, made.off),
                         ([True, False, False, False], 0b1, 0b1010))
        handed = made.blank([SOUNDING, 5] + [0] * 22)
        self.assertEqual((handed.on, handed.off, made.on, made.off), (0b1, 0b1010, 0, 0))
        self.assertEqual([held.level for held in made.voices[:2]], [SOUNDING, 5])

    def test_within_a_blank_the_later_of_a_key_on_and_a_key_off_of_a_voice_is_what_is_handed(self):
        made = world()
        made.key_on(0, 2, 54, 24, 24)
        made.key_off(0)
        self.assertEqual((made.on, made.off), (0, 0b1))
        made.voices[0].level = 0
        self.assertEqual((made.key_on(0, 2, 54, 24, 24), made.on, made.off), (0b1, 0b1, 0))
        made.key_off(0)
        self.assertEqual(made.blank([0] * VOICES)[1:3], (0, 0b1))

    def test_a_voice_keyed_off_is_given_again_only_once_it_stands_silent(self):
        made = world()
        made.key_on(0, 2, 54, 24, 24)
        made.key_off(0)
        self.assertEqual(made.key_on(0, 2, 54, 24, 24), 0b10)
        made.blank([0] * VOICES)
        self.assertEqual(made.key_on(0, 2, 54, 24, 24), 0b1)

    def test_a_key_off_of_a_note_keys_off_every_voice_of_the_kind_bank_program_and_note_each_time(self):
        made = world()
        made.key_on(0, 2, 57, 24, 24)
        made.key_on(0, 2, 0x10000 + 54, 24, 24)
        made.key_on(0, 2, 0x8000 + 54, 24, 24)
        self.assertEqual([held.note for held in made.voices[:4]], [57, 57, 54, 0x8036])
        self.assertEqual([made.key_off_note(*call) for call in (
            (0x121, 0, 2, 57), (0x21, 0x100, 2, 57), (0x21, 0, 0x102, 57), (0x21, 0, 2, 0x8036), (0x20, 0, 2, 57),
            (0x21, 1, 2, 57), (0x21, 0, 3, 57), (0x10021, 0x10000, 0x10002, 0x10039), (0x21, 0, 2, 54))],
            [0, 0, 0, 0, 0, 0, 0, 2, 1])
        self.assertEqual((made.on, made.off), (0b1000, 0b111))
        self.assertEqual((made.key_off_note(0x21, 0, 2, 57), made.off), (2, 0b111))
        self.assertEqual(made.key_off_note(0xFFFF, 0, 0, 0), VOICES - 4)

    def test_a_sequences_note_is_keyed_at_its_velocity_times_its_channels_volume_under_the_sequences_kind(self):
        made = world()
        self.assertEqual(made.key_on_note(3, 0, 2, 57, 100, 64, 127, 127, 127), 0b11)
        self.assertEqual([(held.kind, held.velocity, held.pan) + words(made, index)
                          for index, held in enumerate(made.voices[:2])],
                         [(3, 100, 64, 10157, 10157, 861), (3, 100, 64, 2578, 665, 3469)])
        for channel, side in ((100, 6179), (1, 0), (0, 0), (200, 25037), (0xFFF0, 60473)):
            made = world()
            self.assertEqual((made.key_on_note(0x10105, 0, 2, 57, 100, 64, channel, 127, 127), words(made, 0)[:2],
                              made.voices[0].kind), (0b11, (side, side), 0x105), channel)

    def test_a_notes_velocity_pan_and_volumes_are_read_as_halves_and_a_byte_and_none_keys_it_off(self):
        made = world()
        self.assertEqual(made.key_on_note(3, 0, 2, 57, 0x10164, 0x114, 64, 0x1007F, 300), 0b11)
        self.assertEqual((words(made, 0), made.voices[0].pan, made.voices[0].velocity), ((32545, 18300, 861), 20, 356))
        self.assertEqual([made.key_on_note(3, 0, 2, 57, velocity, 64, 127, 127, 127) for velocity in (0, 0x10000)],
                         [2, 2])
        self.assertEqual((made.on, made.off), (0, 0b11))

    def test_a_note_is_refused_a_bank_or_a_program_as_an_effect_is_and_a_slot_past_the_table_of_sequences(self):
        made = world()
        self.assertEqual([made.key_on_note(3, number, program, 57, 100, 64, 127, 127, 127)
                          for number, program in ((1, 2), (0, 3), (0x10000, 2), (0x100, 2), (0x8000, 2), (0, 0x102),
                                                  (0, 0x10002))], [-1, 0, 0b11, -1, -1, -1, 0b1100])
        with self.assertRaisesRegex(ValueError, "a note of a sequence in slot 16, where the console reads past its "
                                                "table of 16"):
            made.key_on_note(16, 0, 2, 57, 100, 64, 127, 127, 127)

    def test_a_voice_keeps_the_velocity_of_the_last_note_that_keyed_it_and_an_effect_leaves_it(self):
        made = world()
        made.key_on_note(3, 0, 2, 57, 100, 64, 127, 127, 127)
        for held in made.voices[:2]:
            held.on, held.level = False, 0
        self.assertEqual(made.key_on(0, 2, 57, 24, 24), 0b11)
        self.assertEqual([(held.kind, held.velocity) for held in made.voices[:2]], [(0x21, 100), (0x21, 100)])

    def test_a_key_off_of_a_sequences_voices_keys_off_every_voice_of_its_kind_by_its_low_sixteen_bits(self):
        made = world()
        made.key_on_note(3, 0, 2, 57, 100, 64, 127, 127, 127)
        made.key_on_note(0x103, 0, 5, 60, 100, 64, 127, 127, 127)
        made.key_on(0, 2, 54, 24, 24)
        self.assertEqual([held.kind for held in made.voices[:5]], [3, 3, 0x103, 0x21, -1])
        self.assertIsNone(made.key_off_kind(0x203))
        self.assertEqual(made.off, 0)
        made.key_off_kind(0x10003)
        self.assertEqual((made.on, made.off), (0b1100, 0b11))
        made.key_off_kind(0x21)
        self.assertEqual(made.off, 0b1011)

    def test_the_games_stop_keys_off_by_its_place_each_of_the_24_voices_its_mask_sets(self):
        made = world()
        made.key_on(0, 2, 57, 24, 24)
        self.assertIsNone(made.stop(0b1 | 1 << VOICES | 1 << 30))
        self.assertEqual((made.on, made.off), (0b10, 0b1))
        made.stop(-1)
        self.assertEqual((made.on, made.off), (0, (1 << VOICES) - 1))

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

    def test_a_library_that_holds_on_to_silent_voices_lets_none_go_and_counts_their_silence_all_the_same(self):
        made = world()
        made.key_on(0, 2, 54, 24, 24)
        made.holding = 0x80
        self.assertEqual(sorted(made.blank([0] * VOICES).voices[0]), sorted(KEPT))
        for _ in range(19):
            made.blank([0] * VOICES)
        self.assertEqual((made.voices[0].on, made.voices[0].level), (True, 0))
        made.key_on(0, 2, 60, 24, 24)
        made.holding = 0
        made.blank([0] * VOICES)
        self.assertEqual([held.on for held in made.voices[:2]], [False, True])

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

# a program of what the two builds read apart: a range, a centre, a shift, a volume and a priority past 127; and
# two that count more tones than a program has
APART = voice.made_up({3: (200, 64, 3, [dict(high=255, priority=200, volume=200, centre=250, shift=248),
                                        dict(low=128, high=255, priority=127, centre=60),
                                        dict(high=127, volume=100, body=2)]),
                       6: (127, 64, 255, [dict()]), 7: (127, 64, 128, [dict()])}, (16, 32), volume=200)


def exoddus(bank=BANK, cursor=0):
    made = voice.World("AE", DICE, cursor)
    made.blocks = [made.open(bank)]
    return made


class Exoddus(unittest.TestCase):
    def test_a_count_of_tones_and_a_note_are_read_signed_so_that_either_past_127_keys_nothing(self):
        notes = (54, 55, 59, 60, 127, 128, 256 + 57)
        self.assertEqual([voice.tones("AE", BANK, 2, note) for note in notes],
                         [voice.tones("AO", BANK, 2, note) for note in notes])
        self.assertEqual([(voice.tones("AO", APART, 3, note), voice.tones("AE", APART, 3, note))
                          for note in (100, 127, 128, 200, 255)],
                         [([0, 2], [0, 2]), ([0, 2], [0, 2]), ([0, 1], []), ([0, 1], []), ([0, 1], [])])
        self.assertEqual([voice.tones("AE", APART, program, 60) for program in (6, 7)], [[], []])
        for game, counted in (("AO", 255), ("AO", 128), ("AE", 17)):
            counts = APART._replace(programs=[held._replace(tones=held.tones and counted) for held in APART.programs])
            with self.assertRaisesRegex(ValueError, f"a program counting {counted} tones"):
                voice.tones(game, counts, 6, 60)

    def test_a_note_a_centre_and_a_shift_are_read_signed_as_a_tone_is_keyed(self):
        notes = (60, 59, 72, 84, 96, 256 + 60)
        self.assertEqual([voice.pitch("AE", note, FLY) for note in notes],
                         [voice.pitch("AO", note, FLY) for note in notes])
        shifts = (7, 8, 127, 128, 248, 249, 255)
        self.assertEqual([[voice.pitch(game, 84, FLY._replace(shift=shift)) for shift in shifts]
                          for game in ("AE", "AO")],
                         [[4096, 4110, 4323, 4323, 4323, 4096, 4096], [4096, 4110, 4323, 4323, 4323, 4323, 4323]])
        self.assertEqual([voice.pitch("AE", note, FLY._replace(centre=centre))
                          for note, centre in ((6, 250), (0, 250), (60, 133), (127, 128))], [0x2000, 5792, 0, 0])
        self.assertEqual(voice.pitch("AE", 200, FLY._replace(centre=60), {-128: 0x4400}), 0x22)
        with self.assertRaisesRegex(ValueError, "a pitch read -64 halves off its table"):
            voice.pitch("AO", 6, FLY._replace(centre=250))

    def test_a_voice_keyed_by_a_shift_read_signed_is_changed_by_the_shift_as_it_is(self):
        for game, keyed in (("AE", 4096), ("AO", 4323)):
            made = voice.World(game, DICE)
            made.open(voice.made_up({0: (127, 64, 1, [dict(shift=249)])}, (16,)))
            self.assertEqual((made.key_on(0, 0, 60, 24, 24), made.voices[0].pitch), (1, keyed))
            made.change(0, 0, 0, 60, 60, 0)
            self.assertEqual(made.voices[0].pitch, 4581)

    def test_an_effects_side_is_the_level_through_the_pans_and_is_not_squared(self):
        self.assertEqual([voice.sides("AE", volume, pan, BANK, 2, FLY) for volume, pan in
                          ((24, 64), (127, 64), (1, 64), (256 + 24, 64), (24, 0), (24, 127), (24, 32), (24, 96))],
                         [(3096, 3096), (0x3FFF, 0x3FFF), (129, 129), (3096, 3096), (3096, 0), (0, 3096),
                          (3096, 1572), (1523, 3096)])
        self.assertEqual(voice.sides("AE", 35, 64, BANK, 2, FLY._replace(volume=100)), (0xDE3, 0xDE3))
        self.assertEqual((voice.sides("AE", 127, 64, BANK, 2, LOW), voice.sides("AE", 127, 64, BANK, 5, ONE)),
                         ((8256, 4193), (6347, 12900)))
        self.assertEqual([voice.sides("AE", 127, 64, BANK, 2, LOW, mono) for mono in (1, 2, 0)],
                         [(8256, 8256), (8256, 4193), (8256, 4193)])

    def test_a_volume_a_programs_and_a_tones_are_read_signed_and_the_first_quotient_is_cut_toward_zero(self):
        self.assertEqual([voice.sides("AE", volume, 64, BANK, 2, FLY) for volume in (200, 255)],
                         [(62456, 62456), (4015, 4015)])
        self.assertEqual(voice.sides("AE", 127, 64, BANK, 2, FLY._replace(volume=255)), (4015, 4015))
        loud, plain = APART.tones[3][0], APART.tones[3][2]
        self.assertEqual((voice.sides("AE", 24, 64, APART, 3, loud), voice.sides("AO", 24, 64, APART, 3, loud)),
                         ((947, 947), (8921, 8921)))
        self.assertEqual(voice.sides("AE", 200, 64, APART, 3, plain), (3949, 3949))
        self.assertEqual(voice.sides("AE", 24, 64, BANK, 2, FLY._replace(pan=200)), (13056, 3096))

    def test_a_call_takes_none_for_its_rows_volume_and_asks_two_thirds_of_whichever_stands_at_half_scale(self):
        for scale, volume, side in ((FP // 2, 0, 7740), (FP // 2, 12, 1032), (FP // 2, 0x10000, 7740),
                                    (FP // 2, 0x10032, 4257), (FP // 2, 300, 0x3FFF), (FP // 2, -3, 129),
                                    (FP, 0, 11610), (0, 0, 11610), (FP + FP // 2, 0, 11610)):
            made, pitched = exoddus(), exoddus()
            self.assertEqual((made.effect(ROWS, 1, volume, scale), pitched.effect_at(ROWS, 1, volume, 0, scale)),
                             (1, 1))
            self.assertEqual((words(made, 0), words(pitched, 0)), ((side, side, 322),) * 2, (scale, volume))

    def test_a_call_by_the_camera_on_its_own_screen_asks_as_the_other_calls_do(self):
        for scale, volume in ((FP // 2, 0), (FP // 2, 12), (FP // 2, 0x10032), (FP, 0), (0, -3), (FP + FP // 2, 0)):
            made, plain = exoddus(), exoddus()
            self.assertEqual((made.effect_camera(ROWS, 1, volume, scale), plain.effect(ROWS, 1, volume, scale)), (1, 1))
            self.assertEqual(words(made, 0), words(plain, 0), (scale, volume))

    def test_two_thirds_that_come_to_none_are_the_rows_volume_again(self):
        for volume, side in ((1, 11610), (2, 129)):
            made = exoddus()
            made.effect(ROWS, 1, volume, FP // 2)
            self.assertEqual(words(made, 0)[:2], (side, side))

    def test_a_call_at_two_sides_has_two_thirds_of_each_at_half_scale_as_oddysees(self):
        for sides, scale, heard in (((90, 30), FP, (11610, 3870)), ((90, 30), FP // 2, (7740, 2580)),
                                    ((90, 30), FP + FP // 2, (11610, 3870)), ((-300, 91), FP // 2, (1228, 7740))):
            made = exoddus()
            self.assertEqual((made.effect_sides(ROWS, 1, *sides, scale), words(made, 0)[:2]), (1, heard))

    def test_the_mono_player_holds_a_volume_between_1_and_127_and_the_player_at_two_sides_between_10_and_127(self):
        for volume, side in ((5, 645), (1, 129), (-3, 129), (0, 6450), (0x10000, 6450), (126, 16254),
                             (127, 0x3FFF), (300, 0x3FFF)):
            made = exoddus()
            made.play(HUM, volume, 0, 0)
            self.assertEqual(words(made, 0)[:2], (side, side), volume)
        made = exoddus()
        self.assertEqual((made.play_sides(HUM, 5, 300, 0, 0), words(made, 0)[:2]), (3, (1300, 0x3FFF)))

    def test_the_player_of_a_note_holds_a_volume_between_10_and_127_as_oddysees_does(self):
        for volume, side in ((0, 1290), (1, 1290), (5, 1290), (126, 16254), (127, 0x3FFF), (0x10000, 1290),
                             (0x10000 + 24, 3096)):
            made = exoddus()
            self.assertEqual((made.play_note(0, 2, 57, volume), words(made, 0)[:2]), (3, (side, side)), volume)

    def test_a_rows_volume_program_and_note_are_read_signed(self):
        for volume, side in ((200, 129), (128, 129), (127, 0x3FFF)):
            made = exoddus()
            made.play(HUM._replace(volume=volume), 0, 0, 0)
            self.assertEqual(words(made, 0)[:2], (side, side), volume)
        made, other = exoddus(APART), voice.World("AO", DICE)
        other.blocks = [other.open(APART)]
        self.assertEqual([made.play(Effect("", 0, 3, note, 50, 0, 0)) for note in (200, 100)], [0, 0b11])
        self.assertEqual(other.play(Effect("", 0, 3, 200, 50, 0, 0)), 0b11)
        self.assertEqual((made.play(Effect("", 0, 200, 60, 50, -1, 1)), made.cursor), (-1, 1))
        self.assertEqual(made.play(Effect("", 0, 6, 60, 50, 0, 0)), 0)
        with self.assertRaisesRegex(ValueError, "a row of block -1, where the level's list holds 1"):
            made.play(HUM._replace(block=255))

    def test_a_reserved_voice_is_passed_over_and_does_not_age(self):
        made = exoddus()
        made.reserved = 0b101
        self.assertEqual((made.key_on(0, 2, 57, 24, 24), [held.age for held in made.voices[:5]]),
                         (0b1010, [VOICES, 1, VOICES, 0, VOICES + 2]))
        made.reserved = (1 << VOICES) - 1
        self.assertEqual((made.key_on(0, 2, 54, 24, 24), [held.age for held in made.voices[:5]]),
                         (-1, [VOICES, 1, VOICES, 0, VOICES + 2]))
        other = world()
        other.reserved = 0b101
        self.assertEqual(other.key_on(0, 2, 57, 24, 24), 0b1010)
        self.assertEqual([exoddus().key_on(0, 2, 57, 24, 24) for _ in range(12)][-1], 0b11)
        fresh = exoddus()
        self.assertEqual([fresh.key_on(0, 2, 57, 24, 24) for _ in range(12)][-1], 0b11 << 22)

    def test_a_key_off_of_a_note_passes_over_a_reserved_voice_where_a_stop_does_not(self):
        made = exoddus()
        made.key_on(0, 2, 57, 24, 24)
        made.reserved = 0b1
        self.assertEqual((made.key_off_note(0x21, 0, 2, 57), made.off), (1, 0b10))
        made.stop(0b11)
        self.assertEqual(made.off, 0b11)

    def test_a_tones_priority_is_read_signed_and_one_under_none_ranks_above_every_voice(self):
        made = exoddus(APART)
        for held in made.voices:
            held.on, held.level, held.priority, held.age = True, SOUNDING, 5, 3
        made.voices[7].priority = -1
        self.assertEqual(made.key_on(0, 3, 100, 24, 24), 0b11 << 8)
        self.assertEqual([(index, held.priority) for index, held in enumerate(made.voices) if held.priority != 5],
                         [(7, -1), (8, -56), (9, 0)])
        self.assertEqual((made.allot(0), made.allot(-128), made.allot(-128)), (9, 9, 10))

    def test_a_blank_hands_a_side_in_fifteen_bits(self):
        made, other = exoddus(), world()
        for held in (made, other):
            held.key_on(0, 2, 54, 200, 200)
        self.assertEqual((words(made, 0)[:2], words(other, 0)[:2]), ((62456, 62456), (40629, 40629)))
        handed = made.blank([0] * VOICES).voices[0]
        self.assertEqual((handed["left"], handed["right"], handed["pitch"]), (29688, 29688, 724))
        self.assertEqual((handed["adsr1"], handed["adsr2"], words(made, 0)[:2]), (0x80FF, 0xDFE0, (62456, 62456)))
        self.assertEqual(other.blank([0] * VOICES).voices[0]["left"], 40629)

    def test_a_notes_sides_are_squared_and_its_volume_read_signed(self):
        made = exoddus()
        self.assertEqual(made.key_on_note(3, 0, 2, 57, 100, 64, 127, 127, 60), 0b11)
        self.assertEqual((words(made, 0), words(made, 1)), ((10157, 2266, 861), (2578, 148, 3469)))
        for channel, side, other in ((200, 33101, 40629), (255, 63935, 513)):
            made, plain = exoddus(), world()
            for held in (made, plain):
                held.key_on_note(3, 0, 2, 57, 127, 64, channel, 127, 127)
            self.assertEqual((words(made, 0)[:2], words(plain, 0)[:2]), ((side, side), (other, other)), channel)

    def test_a_key_off_of_a_sequences_voices_passes_over_a_reserved_voice(self):
        made = exoddus()
        made.key_on_note(3, 0, 2, 57, 100, 64, 127, 127, 127)
        made.reserved = 0b1
        made.key_off_kind(3)
        self.assertEqual(made.off, 0b10)


if __name__ == "__main__":
    unittest.main()
