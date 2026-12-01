"""The SPU's reverb as the model has it, over the preset the discs set and
presets made up: stdlib only, no disc."""

import itertools
import math
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from oddmap import published, spu  # noqa: E402
from oddmap.spu import FIR, REVERB, Reverb  # noqa: E402

# the preset every disc's start sets, the published Studio Large, and its work area's start
STUDIO_LARGE = dict(zip(REVERB, published.STUDIO_LARGE.registers))
LARGE = (spu.MEMORY - published.STUDIO_LARGE.size) // 8
SMALL = 0xFF00                      # a work area of 0x400 samples
# a preset of no volume, a side's taps a little behind its reflections and each all-pass filter a delay of 8 frames
SILENT = {**dict.fromkeys(REVERB, 0),
          **{f"m{side}{tap}": place + apart for side, apart in (("L", 0), ("R", 0x80))
             for tap, place in (("SAME", 0x20), ("DIFF", 0x20), ("COMB1", 0x1C), ("COMB2", 0x1C), ("COMB3", 0x1C),
                                ("COMB4", 0x1C))},
          "mLAPF1": 0x0A, "mLAPF2": 0x07, "mRAPF1": 0xFA, "mRAPF2": 0xF7, "dAPF1": 1, "dAPF2": 1,
          "dLSAME": 0x18, "dRDIFF": 0x18, "dRSAME": 0x98, "dLDIFF": 0x98}
HELD = 8 * (SILENT["dAPF1"] + SILENT["dAPF2"])  # the frames SILENT's two filters hold a sample back
QUIET = 1 / 0x8000
LOUDER = 0x7FFF * 0x1000 / 0x8000   # a sample of 0x1000 through an input volume of 0x7FFF


def made(**words):
    """a preset made up, of the words given and none else"""
    return {**SILENT, **words}


def first(channel):
    """the frame of a channel's first sample that is not none"""
    return next(frame for frame, sample in enumerate(channel) if sample)


def parted(ours, theirs):
    """the frame two runs of samples first part at, or None where they are one"""
    return next((frame for frame, (one, other) in enumerate(itertools.zip_longest(ours, theirs)) if one != other),
                None)


def turns(reverb, inputs, frames, phase=0):
    """[(the side, the sample of its input)] of each turn a reverb takes
    over a run of frames"""
    seen, tick = [], reverb.tick

    def kept(side, sample):
        seen.append((side, sample))
        return tick(side, sample)

    reverb.tick = kept
    list(itertools.islice(spu.outputs(reverb, inputs, phase=phase, volumes=None if reverb.linear else (0, 0)),
                          frames))
    return seen


class Taps(unittest.TestCase):
    def test_the_taps_are_the_published_39_even_about_their_middle_and_summing_to_two_short_of_0x8000(self):
        self.assertEqual(FIR, published.TAPS)
        self.assertEqual((len(FIR), FIR[::-1], FIR[19], sum(FIR)), (39, FIR, 0x4000, 0x7FFE))
        self.assertEqual({tap for place, tap in enumerate(FIR) if place % 2 and place != 19}, {0})

    def test_a_sides_input_is_taken_through_the_taps_on_its_own_turns_the_left_on_the_even_frames_from_the_phase(self):
        inputs = [[0x2000], [0x1000]]
        seen = turns(Reverb(SILENT, SMALL, linear=True), inputs, 44)
        self.assertEqual([side for side, _ in seen], [0, 1] * 22)
        self.assertEqual([sample for side, sample in seen if not side],
                         [FIR[place] * 0x2000 / 0x8000 for place in range(0, 39, 2)] + [0, 0])
        self.assertEqual([sample for side, sample in seen if side][9:11], [0x800, 0])
        self.assertEqual([round(sample * 0x8000) for side, sample in seen if side and sample], [0x4000 * 0x1000])
        seen = turns(Reverb(SILENT, SMALL, linear=True), inputs, 44, phase=1)
        self.assertEqual(([side for side, _ in seen][:4], [sample for side, sample in seen if side][:2]),
                         ([1, 0, 1, 0], [-0x1000 / 0x8000, 0x2000 / 0x8000]))

    def test_a_sides_input_is_held_to_sixteen_bits_and_cut_down_but_where_the_network_is_linear(self):
        loud = [[0x10000] * 40, [-0x10000] * 40]
        self.assertEqual(turns(Reverb(SILENT, SMALL), loud, 40)[38:], [(0, 0x7FFF), (1, -0x8000)])
        self.assertEqual(turns(Reverb(SILENT, SMALL), [[0x7FFF] * 40, [-0x8000] * 40], 40)[38:],
                         [(0, 0x7FFD), (1, -0x7FFE)])
        self.assertEqual([sample for _, sample in turns(Reverb(SILENT, SMALL), [[3], [-3]], 2)], [-1, 0])
        self.assertEqual(turns(Reverb(SILENT, SMALL, linear=True), loud, 40)[38:], [(0, 0xFFFC), (1, -0xFFFC)])

    def test_what_a_side_gives_is_cut_by_its_output_volume_then_doubled_on_its_turn_and_comes_back_at_unity(self):
        reverb = Reverb(SILENT, SMALL, linear=True)
        reverb.tick = lambda side, sample: (0x1000, -0x2000)[side]
        run = list(itertools.islice(spu.outputs(reverb, [[], []]), 100))
        self.assertEqual(run[98], [0x1000 * 0x7FFC / 0x8000, -0x2000])
        self.assertEqual(run[99], [0x1000, -0x2000 * 0x7FFC / 0x8000])
        reverb = Reverb(SILENT, SMALL)
        reverb.tick = lambda side, sample: (0x1001, -0x2001)[side]
        run = list(itertools.islice(spu.outputs(reverb, [[], []], (0x4000, 0xC000)), 100))
        self.assertEqual(run[98:], [[0x800 * 0x7FFC >> 15, 0x1000], [0x800, 0x1000 * 0x7FFC >> 15]])

    def test_what_comes_back_through_the_taps_is_never_held_so_that_a_full_step_passes_sixteen_bits(self):
        reverb, turned = Reverb(SILENT, SMALL), itertools.count()
        reverb.tick = lambda side, sample: 0x7FFF if next(turned) >= 80 else -0x7FFF
        left = [frame[0] for frame in itertools.islice(spu.outputs(reverb, [[], []], (0x7FFF, 0x7FFF)), 160)]
        rising = sum(FIR[place] for place in range(18, 39, 2)) - sum(FIR[place] for place in range(0, 18, 2))
        self.assertEqual(max(left), 2 * (0x7FFF * 0x7FFF >> 15) * rising >> 15)
        self.assertGreater(max(left), 0x7FFF)


class Network(unittest.TestCase):
    def test_the_registers_stand_by_their_published_names_at_their_published_addresses(self):
        self.assertEqual({0x1F801DC0 + 2 * place: name for place, name in enumerate(REVERB)}, published.REGISTERS)

    def test_a_work_area_runs_from_its_start_to_the_end_of_the_spus_memory_and_the_buffer_wraps_there(self):
        reverb = Reverb(SILENT, SMALL)
        self.assertEqual((reverb.size, Reverb(STUDIO_LARGE, LARGE).size, reverb.at), (0x400, 0x37F0, 0))
        for _ in range(0x3FF):
            reverb.step()
        self.assertEqual(reverb.at, 0x3FF)
        reverb.step()
        self.assertEqual(reverb.at, 0)

    def test_an_address_counts_eights_of_bytes_from_the_buffers_place_and_wraps_at_the_work_areas_end(self):
        reverb = Reverb(made(vLIN=0x4000, vIIR=0x4000, mLSAME=0x10, mLDIFF=0x10), SMALL)
        reverb.tick(0, 0x1000)
        self.assertEqual([place for place, sample in enumerate(reverb.ring) if sample], [0x40])
        reverb = Reverb(made(vLIN=0x4000, vIIR=0x4000, mLSAME=0x10, mLDIFF=0x10), SMALL)
        for _ in range(0x3F0):
            reverb.step()
        reverb.tick(0, 0x1000)
        self.assertEqual([place for place, sample in enumerate(reverb.ring) if sample], [0x30])

    def test_a_volume_is_signed_and_an_address_whole_and_one_past_a_whole_ring_goes_round_it_again(self):
        reverb = Reverb(made(vLIN=0x8000, vIIR=0x7FFF, mLSAME=0xFFFF, mLDIFF=0xFFFF), SMALL)
        reverb.tick(0, 0x1000)
        self.assertEqual({place: sample for place, sample in enumerate(reverb.ring) if sample},
                         {(0xFFFF * 4) % 0x400: -0x1000 * 0x7FFF >> 15})

    def test_a_product_is_cut_down_by_fifteen_bits_and_a_sum_stands_whole_until_it_is_written(self):
        for sample, written in ((3, 1), (-3, -2)):
            reverb = Reverb(made(vLIN=0x7FFF, vIIR=0x4000, mLSAME=2), SMALL)
            reverb.tick(0, sample)
            self.assertEqual(reverb.ring[8], written)
        reverb = Reverb(made(vLIN=0x7FFF, vIIR=0x4000, vWALL=0x7FFF, mLSAME=2, dLSAME=1), SMALL)
        reverb.ring[4] = 0x7FFF
        reverb.tick(0, 0x7FFF)
        self.assertEqual(reverb.ring[8], 0x7FFE)

    def test_the_early_echo_and_both_filters_carry_their_sums_whole_past_sixteen_bits_holding_only_what_they_write(
            self):
        reverb = Reverb(made(vCOMB1=0x7FFF, vCOMB2=0x7FFF, vAPF1=0x4000, vAPF2=0x4000, mLCOMB1=1, mLCOMB2=2), SMALL)
        reverb.ring[4], reverb.ring[8] = 0x7FFF, 0x7FFF
        self.assertEqual(reverb.tick(0, 0), 0x3FFF)
        self.assertEqual((reverb.ring[4 * SILENT["mLAPF1"]], reverb.ring[4 * SILENT["mLAPF2"]]), (0x7FFF, 0x7FFE))

    def test_a_write_is_held_to_sixteen_bits_so_that_a_louder_input_past_it_writes_the_same(self):
        written = []
        for sample in (0x6000, 0x7FFF, -0x6000, -0x8000):
            reverb = Reverb(made(vLIN=0x7FFF, vIIR=0x7FFF, vWALL=0x7FFF, mLSAME=2, dLSAME=1), SMALL)
            reverb.ring[4] = 0x7FFF if sample > 0 else -0x8000
            reverb.tick(0, sample)
            written.append(reverb.ring[8])
        self.assertEqual(written, [0x7FFF, 0x7FFF, -0x8000, -0x8000])
        reverb = Reverb(made(vLIN=0x7FFF, vIIR=0x7FFF, vWALL=0x7FFF, mLSAME=2, dLSAME=1), SMALL, linear=True)
        reverb.ring[4] = 0x7FFF
        reverb.tick(0, 0x7FFF)
        self.assertEqual(reverb.ring[8], (0x7FFF * 0x7FFF / 0x8000 * 2) * 0x7FFF / 0x8000)

    def test_what_a_side_gives_is_held_to_sixteen_bits_but_where_the_network_is_linear(self):
        loud = made(vCOMB1=0x7FFF, vAPF1=0x7FFF, vAPF2=0x4000, mLCOMB1=1, mLAPF2=0x20, dAPF2=8)
        given = []
        for linear in (False, True):
            reverb = Reverb(loud, SMALL, linear)
            reverb.ring[4], reverb.ring[0x60] = 0x7FFF, 0x7FFF
            given.append(reverb.tick(0, 0))
        apf = 0x7FFF * 0x7FFF / 0x8000 * 0x7FFF / 0x8000
        self.assertEqual(given, [0x7FFF, (apf - 0x7FFF / 2) / 2 + 0x7FFF])

    def test_a_reflection_reads_the_sample_before_its_own_and_the_other_side_reads_the_others_displacement(self):
        reverb = Reverb(made(vRIN=0x7FFF, vIIR=0x4000, vWALL=0x4000, mRSAME=0x80, mRDIFF=0x90, dLDIFF=0x20,
                             dRDIFF=0x30), SMALL, linear=True)
        reverb.ring[0x80 * 4 - 1], reverb.ring[0x20 * 4], reverb.ring[0x30 * 4] = 0x100, 0x400, 0x2000
        reverb.tick(1, 0x1000)
        self.assertEqual((reverb.ring[0x200], reverb.ring[0x240]),
                         ((0x1000 * 0x7FFF / 0x8000 - 0x100) / 2 + 0x100, (0x1000 * 0x7FFF / 0x8000 + 0x200) / 2))

    def test_a_turn_reads_and_writes_in_the_published_order_each_read_seeing_only_the_writes_before_it(self):
        reverb = Reverb(made(vLIN=0x7FFF, vIIR=0x4000, vWALL=0x4000, mLSAME=0x40, mLDIFF=0x60, dRDIFF=0x40), SMALL,
                        linear=True)
        reverb.ring[0x100] = 0x800
        reverb.tick(0, 0x1000)
        self.assertEqual((reverb.ring[0x100], reverb.ring[0x180]), (LOUDER / 2, LOUDER / 2 + 0x200))
        reverb = Reverb(made(vLIN=0x7FFF, vIIR=0x4000, vWALL=0x4000, mLSAME=0x40, mLDIFF=0x60, dLSAME=0x60), SMALL,
                        linear=True)
        reverb.ring[0x180] = 0x800
        reverb.tick(0, 0x1000)
        self.assertEqual((reverb.ring[0x100], reverb.ring[0x180]), (LOUDER / 2 + 0x200, LOUDER / 2))
        reverb = Reverb(made(vLIN=0x7FFF, vIIR=0x4000, vCOMB1=0x4000, vCOMB2=0x2000, mLSAME=0x40, mLDIFF=0x60,
                             mLCOMB1=0x60, mLCOMB2=0x60), SMALL, linear=True)
        reverb.ring[0x180] = 0x400
        reverb.tick(0, 0x1000)
        self.assertEqual(reverb.ring[4 * SILENT["mLAPF1"]], 0x400 / 2 + LOUDER / 2 / 4)
        reverb = Reverb(made(vCOMB1=0x7FFF, vAPF1=0x4000, vAPF2=0x4000, mLCOMB1=0x70, mLAPF1=0x50, mLAPF2=0x58,
                             dAPF1=0x10, dAPF2=8), SMALL, linear=True)
        reverb.ring[0x1C0], reverb.ring[0x140] = 0x1000, 0x800
        self.assertEqual((reverb.tick(0, 0), reverb.ring[0x140], reverb.ring[0x160]),
                         (LOUDER / 4 + 0x600, LOUDER, LOUDER / 2 - 0x400))

    def test_a_round_of_the_same_sides_reflection_takes_vwall_times_viir_of_what_it_reflects(self):
        reverb = Reverb(made(vLIN=0x7FFF, vIIR=0x4000, vWALL=0x6000, mLSAME=0x50, dLSAME=0x40), SMALL, linear=True)
        for frame in range(0x81):
            reverb.tick(frame % 2, 0x1000 if frame == 0 else 0)
            if frame % 2:
                reverb.step()
        once = reverb.ring[0x140]
        self.assertAlmostEqual(reverb.ring[0x140 + 0x40] / once, 0.5 * 0.75, places=12)
        self.assertEqual(once, 0x1000 * 0x7FFF / 0x8000 / 2)

    def test_the_early_echo_and_the_all_pass_filters_take_the_published_shares(self):
        reverb = Reverb(made(vCOMB1=0x4000, vCOMB3=-0x2000 & 0xFFFF, vAPF1=0x4000, vAPF2=0x2000, mLCOMB1=1, mLCOMB3=2,
                             mLAPF1=0x10, mLAPF2=0x34, dAPF1=8, dAPF2=0x20), SMALL, linear=True)
        reverb.ring[4], reverb.ring[8], reverb.ring[0x20], reverb.ring[0x50] = 0x1000, 0x800, 0x40, 0x80
        comb = 0x1000 / 2 - 0x800 / 4
        first_ = comb - 0x40 / 2
        second = first_ / 2 + 0x40 - 0x80 / 4
        self.assertEqual((reverb.tick(0, 0), reverb.ring[0x40], reverb.ring[0xD0]), (second / 4 + 0x80, first_, second))

    def test_the_reverb_off_writes_nothing_and_passes_its_reflections_over_its_reads_going_on(self):
        reverb = Reverb(made(vLIN=0x7FFF, vIIR=0x7FFF, vCOMB1=0x4000, vAPF1=0x4000, vAPF2=0x4000, mLSAME=4,
                             mLCOMB1=1, mLAPF1=0x10, mLAPF2=0x20, dAPF1=8, dAPF2=0x14), SMALL, linear=True)
        reverb.on, reverb.ring[4], reverb.ring[0x20], reverb.ring[0x30] = False, 0x1000, 0x40, 0x80
        ring = list(reverb.ring)
        self.assertEqual((reverb.tick(0, 0x7FFF), reverb.ring), ((0x40 + (0x800 - 0x20) / 2 - 0x40) / 2 + 0x80, ring))

    def test_a_viir_of_minus_0x8000_and_a_work_area_off_the_spus_memory_are_refused(self):
        with self.assertRaisesRegex(ValueError, "a vIIR of -0x8000, whose writes the published description has "
                                                "negated, which the model does not follow"):
            Reverb(made(vIIR=0x8000), SMALL)
        for start in (0x10000, -1):
            with self.assertRaisesRegex(ValueError, "off the SPU's memory"):
                Reverb(SILENT, start)
        self.assertEqual(Reverb(made(vLIN=0x8000, vRIN=0x8000), SMALL).sides[0][0], -0x8000)


class Unit(unittest.TestCase):
    def test_the_buffer_steps_a_sample_after_the_rights_turn(self):
        for phase, frames, at in ((0, 3, 1), (1, 3, 2), (0, 4, 2), (1, 4, 2)):
            reverb = Reverb(SILENT, SMALL)
            list(itertools.islice(spu.outputs(reverb, [[], []], (0, 0), phase), frames))
            self.assertEqual(reverb.at, at, (phase, frames))

    def test_a_first_sound_comes_the_nearest_combs_distance_and_the_filters_delays_on_19_frames_later_off_its_turn(
            self):
        heard = [[first(frame[side] for frame in itertools.islice(spu.outputs(
            Reverb(STUDIO_LARGE, LARGE, linear=True), [[1 - side], [side]], phase=phase), 2400))
            for phase in (0, 1)] for side in (0, 1)]
        self.assertEqual(heard, [[1896, 1915], [2291, 2272]])
        distance = [8 * min(write - comb for write in (STUDIO_LARGE[f"m{side}SAME"], STUDIO_LARGE[f"m{side}DIFF"])
                            for comb in (STUDIO_LARGE[f"m{side}COMB{k}"] for k in (1, 2, 3, 4)) if write > comb)
                    for side in "LR"]
        self.assertEqual(distance, [1896, 2272])
        echo = made(vLIN=0x7FFF, vIIR=0x7FFF, vCOMB2=0x7FFF, mLSAME=0x30, mLCOMB2=0x2C)
        self.assertEqual([first(spu.response(echo, SMALL, 0, phase)[0]) for phase in (0, 1)],
                         [8 * (0x30 - 0x2C) + HELD, 8 * (0x30 - 0x2C) + HELD + 19])
        late = made(vLIN=0x7FFF, vIIR=0x7FFF, vCOMB1=0x7FFF, mLSAME=0xC0, mLDIFF=0xC0, mLCOMB1=0x14, mRSAME=4,
                    mRDIFF=4)
        self.assertEqual(first(spu.response(late, SMALL, 0)[0]), 8 * (0xC0 - 0x14) + HELD)

    def test_an_input_reaches_the_other_side_through_the_reflection_reading_its_displacement(self):
        apart = made(vLIN=0x7FFF, vRIN=0x7FFF, vIIR=0x7FFF, vCOMB1=0x7FFF, mLSAME=0x30, mLDIFF=0x38, mRSAME=0xB0,
                     mRDIFF=0xB8, mLCOMB1=0x2C, mRCOMB1=0xB4, dLDIFF=0x34)
        heard = spu.response(apart, SMALL, 0)
        self.assertEqual((first(heard[0]), parted(heard[1], [0] * len(heard[0]))), (8 * (0x30 - 0x2C) + HELD, None))
        self.assertEqual(first(spu.response({**apart, "vWALL": 0x4000}, SMALL, 0)[1]),
                         8 * (0x38 - 0x34) + 1 + 8 * (0xB8 - 0xB4) + HELD)

    def test_a_response_is_the_linear_networks_answer_to_a_sample_of_one_cut_where_a_ring_stays_under_the_floor(self):
        echo = made(vLIN=0x7FFF, vIIR=0x6000, vWALL=0x4000, vCOMB1=0x7FFF, mLSAME=0x30, dLSAME=0x20, mLCOMB1=0x2C)
        heard = spu.response(echo, SMALL, 0, 1)
        run = list(itertools.islice(spu.outputs(Reverb(echo, SMALL, linear=True), [[1], [0]], phase=1),
                                    len(heard[0]) + 0x800))
        self.assertEqual([parted(heard[0], [frame[0] for frame in run[:len(heard[0])]]),
                          parted(heard[1], [0] * len(heard[0]))], [None, None])
        self.assertGreaterEqual(abs(heard[0][-1]), QUIET)
        self.assertLess(max(abs(frame[0]) for frame in run[len(heard[0]):]), QUIET)
        deeper = spu.response(echo, SMALL, 0, 1, floor=QUIET / 16)
        self.assertEqual((parted(deeper[0][:len(heard[0])], heard[0]), len(deeper[0]) > len(heard[0])), (None, True))
        self.assertEqual(len(spu.response(echo, SMALL, 0, 1, floor=abs(heard[0][-1]))[0]), len(heard[0]))

    def test_a_response_heard_past_the_longest_is_refused_and_an_output_volume_of_one_is_the_linear_networks(self):
        ringing = made(vLIN=0x7FFF, vIIR=0x7FFF, vWALL=0x7FFF, vCOMB1=0x7FFF, mLSAME=0x30, dLSAME=0x10, mLCOMB1=0x2C)
        with self.assertRaisesRegex(ValueError, "a response heard past 5000 frames"):
            spu.response(ringing, SMALL, 0, longest=5000)
        with self.assertRaisesRegex(ValueError, "an output volume of one, which the SPU's words do not hold"):
            next(spu.outputs(Reverb(SILENT, SMALL), [[1], [0]]))

    def test_the_whole_network_keeps_to_the_linear_within_its_cuts_for_a_quiet_input_and_holds_a_loud_one(self):
        burst = [(-1) ** frame * (frame % 7) * 300 for frame in range(64)]
        inputs = [burst, burst[::-1]]
        integer = spu.unit(STUDIO_LARGE, LARGE, inputs, (0x7FFF, 0x7FFF), frames=6000)
        linear = spu.unit(STUDIO_LARGE, LARGE, inputs, (0x7FFF, 0x7FFF), frames=6000, linear=True)
        apart = max(abs(ours - theirs) for side in (0, 1) for ours, theirs in zip(integer[side], linear[side]))
        self.assertTrue(0 < apart < 4, apart)
        self.assertGreater(max(map(abs, integer[0][1896:])), 50)
        loud = [[sample * 100 for sample in side] for side in inputs]
        integer = spu.unit(STUDIO_LARGE, LARGE, loud, (0x7FFF, 0x7FFF), frames=6000)
        linear = spu.unit(STUDIO_LARGE, LARGE, loud, (0x7FFF, 0x7FFF), frames=6000, linear=True)
        self.assertGreater(max(abs(ours - theirs) for side in (0, 1)
                               for ours, theirs in zip(integer[side], linear[side])), 1000)
        self.assertIsNone(parted(spu.unit(STUDIO_LARGE, LARGE, inputs, (0x4000, 0), frames=3000)[1], [0] * 3000))
        self.assertEqual([len(side) for side in spu.unit(STUDIO_LARGE, LARGE, [burst, burst[:10]], (0, 0))], [64, 64])

    def test_the_discs_preset_answers_a_loud_low_burst_and_a_sample_of_one_on_either_side_and_turn_as_pinned(self):
        square = [(0x6000, -0x6000)[frame // 200 % 2] for frame in range(2000)]
        integer = spu.unit(STUDIO_LARGE, LARGE, [square, [-sample // 2 for sample in square[100:]]], (0x2040, 0x2040),
                           frames=12000)
        self.assertEqual([(spu.digest(side), max(side), min(side)) for side in integer],
                         [("a0e093b739169035942e435919d9acc76dbd65f9", 8271, -8273),
                          ("b304214091258104612e348c182e46f3c98723db", 5505, -5110)])
        answers = []
        for side, phase in itertools.product((0, 1), (0, 1)):
            heard = spu.response(STUDIO_LARGE, LARGE, side, phase)
            answers.append((len(heard[0]), first(heard[0]), first(heard[1]),
                            [round(math.fsum(sample * sample for sample in channel), 12) for channel in heard]))
        self.assertEqual(answers, [(111404, 1896, 8513, [0.60307479228, 0.090981193898]),
                                   (111404, 1915, 8532, [0.643884518437, 0.095675113863]),
                                   (111764, 7642, 2291, [0.095675119906, 0.643884552472]),
                                   (111764, 7623, 2272, [0.090981199941, 0.603074639549])])


class Capture(unittest.TestCase):
    # the preset and the size of the work area of the captures' suite's spu-revread at its pin
    READOUT = (0x0080, 0x0300, 0x7FFF, 0, 0, 0, 0, 0, 0, 0, 0x0040, 0x0038, 0x0080, 0x0078, 0x0070, 0x0068, 0x0030,
               0x0028, 0x0020, 0x0018, 0x0060, 0x0058, 0x0050, 0x0048, 0x0010, 0x0008, 0x00A0, 0x0098, 0x03F0, 0x03E8,
               0, 0)
    SIZE = 0x2000

    def pattern(self):
        made, lfsr = [], 0xACE1
        for _ in range(self.SIZE // 2):
            lfsr = lfsr >> 1 ^ (0xB400 if lfsr & 1 else 0)
            made.append(0x2000 if lfsr & 1 else -0x2000)
        return made

    def test_its_work_area_read_with_the_reverb_off_comes_to_rms_3956_and_1978_and_peaks_7762_and_3881(self):
        for phase in (0, 1):
            reverb = Reverb(dict(zip(REVERB, self.READOUT)), (spu.MEMORY - self.SIZE) // 8)
            reverb.on, reverb.ring = False, self.pattern()
            run = list(itertools.islice(spu.outputs(reverb, [[], []], (0x4000, 0x2000), phase), 2 * self.SIZE))
            heard = [[frame[side] for frame in run[self.SIZE:]] for side in (0, 1)]
            self.assertEqual([(round(math.sqrt(sum(sample * sample for sample in samples) / len(samples)), 2),
                               max(map(abs, samples)), {abs(sample) for sample in samples[(phase + side + 1) % 2::2]})
                              for side, samples in enumerate(heard)],
                             [(3956.47, 7762, {4096}), (1978.23, 3881, {2048})], phase)
            self.assertEqual(run[:self.SIZE // 2][100:], run[self.SIZE:self.SIZE + self.SIZE // 2][100:])



if __name__ == "__main__":
    unittest.main()
