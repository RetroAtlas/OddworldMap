"""The SPU's envelope over words, levels and clocks worked by hand, and what
the tool adds to hold it: its reader of the tests of the envelope over
sources written here, the reads it takes as their helper takes them, the
timelines it searches and the test of two voices keyed apart. Stdlib only,
no disc; the two tests that read the suite skip where no checkout of it is
found beside the repo or at $ODDWORLD_NUGGET, and fail where the variable
names a path that holds none."""

import contextlib
import io
import os
import random
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1])]

import spu_verify  # noqa: E402
from oddmap import spu  # noqa: E402
from oddmap.paths import NUGGET, NUGGET_ENV  # noqa: E402
from oddmap.spu import ATTACK, DECAY, RELEASE, SUSTAIN  # noqa: E402

needs_checkout = unittest.skipUnless(os.environ.get(NUGGET_ENV) or NUGGET.exists(),
                                     f"no checkout of the suite at {NUGGET}: clone it there or set ${NUGGET_ENV}")


def attack(step, shift, exponential=0):
    return step << 8 | shift << 10 | exponential << 15


def decay(shift):
    return shift << 4


def sustain(step, shift, level, falls=0, exponential=0):
    return step << 22 | shift << 24 | level | falls << 30 | exponential << 31


def release(shift, exponential=0):
    return shift << 16 | exponential << 21


def split(adsr):
    return adsr & 0xFFFF, adsr >> 16


HOLD = decay(0) | sustain(3, 31, 15)                # a sustain of all ones after a decay of one step
CAPTURED = (0x000F, 0x1FC0)                         # the words the captures' voices are keyed at
HUM = (0x80FF, 0xDFE0)                              # the hint fly's


def course(adsr, samples, clock=0, phase=ATTACK, level=0):
    """[the level after each of so many samples] of an envelope from a state"""
    held = spu.Envelope(*split(adsr), clock)
    held.phase, held.level = phase, level
    return [held.tick() for _ in range(samples)]


class Rate(unittest.TestCase):
    def test_a_step_is_seven_less_its_field_rising_and_the_field_less_eight_falling_moved_up_short_of_eleven(self):
        self.assertEqual([spu.rate(*split(attack(step, shift)), ATTACK, 0) for step, shift in
                          ((0, 0), (3, 0), (1, 10), (0, 11), (2, 12), (1, 23), (0, 24))],
                         [(0x3800, 1), (0x2000, 1), (12, 1), (7, 1), (5, 2), (6, 4096), (7, 8192)])
        self.assertEqual([spu.rate(*split(sustain(step, shift, 0, 1)), SUSTAIN, 0) for step, shift in
                          ((0, 10), (3, 12), (0, 0))], [(-16, 1), (-5, 2), (-0x4000, 1)])
        self.assertEqual([spu.rate(*split(release(shift)), RELEASE, 0) for shift in (0, 12, 16)],
                         [(-0x4000, 1), (-8, 2), (-8, 32)])

    def test_past_shift_eleven_steps_come_two_to_its_excess_apart_and_never_further_than_0x8000(self):
        self.assertEqual([spu.rate(*split(attack(0, shift)), ATTACK, 0)[1] for shift in (11, 12, 16, 26, 27, 30)],
                         [1, 2, 32, 0x8000, 0x8000, 0x8000])
        self.assertEqual([spu.rate(*split(decay(shift)), DECAY, 0)[1] for shift in (11, 14, 15)], [1, 8, 16])

    def test_an_exponential_rise_past_0x6000_slows_to_a_quarter_by_its_step_both_halved_or_its_period(self):
        self.assertEqual([spu.rate(*split(attack(0, 0, 1)), ATTACK, level) for level in (0x5FFF, 0x6000, 0x6001)],
                         [(0x3800, 1), (0x3800, 1), (0xE00, 1)])
        self.assertEqual([spu.rate(*split(attack(0, shift, 1)), ATTACK, 0x7000) for shift in (9, 10, 11, 12, 24, 25)],
                         [(7, 1), (7, 2), (7, 4), (7, 8), (7, 0x8000), (7, 0x8000)])
        self.assertEqual(spu.rate(*split(sustain(1, 12, 15, 0, 1)), SUSTAIN, 0x7000), (6, 8))
        self.assertEqual(spu.rate(*split(attack(0, 12)), ATTACK, 0x7000), (7, 2))

    def test_an_exponential_fall_takes_the_level_s_share_of_its_step_cut_down(self):
        """-0x4000 times 0x7FFF over 0x8000 is -0x3FFF and a half, cut down to -0x4000; -8 times it is -7.99,
        cut down to -8; and of a level of one, -1."""
        self.assertEqual([spu.rate(*split(decay(shift)), DECAY, 0x7FFF) for shift in (0, 15)],
                         [(-0x4000, 1), (-8, 16)])
        self.assertEqual([spu.rate(*split(release(12, 1)), RELEASE, level) for level in (1, 0)], [(-1, 2), (0, 2)])
        self.assertEqual(spu.rate(*split(sustain(0, 12, 0, 1, 1)), SUSTAIN, 0x4000), (-4, 2))
        self.assertEqual(spu.rate(*split(sustain(0, 12, 0, 1)), SUSTAIN, 0x4000), (-8, 2))

    def test_a_rate_of_all_ones_never_steps_and_a_release_of_a_shift_of_31_is_one(self):
        self.assertEqual([spu.rate(*split(words), phase, 0) for words, phase in
                          ((attack(3, 31), ATTACK), (sustain(3, 31, 0), SUSTAIN), (release(31), RELEASE),
                           (release(31, 1), RELEASE))], [None] * 4)
        self.assertEqual([spu.rate(*split(words), phase, 0) for words, phase in
                          ((attack(2, 31), ATTACK), (sustain(3, 30, 0, 1), SUSTAIN), (release(30), RELEASE))],
                         [(5, 0x8000), (-5, 0x8000), (-8, 0x8000)])
        self.assertEqual(spu.Envelope(*split(attack(3, 31))).run(0x30000), [])


class Envelope(unittest.TestCase):
    def test_the_captures_words_give_none_for_two_frames_three_steps_up_and_the_half_they_stay_at(self):
        """A step of 7 moved up eleven bits is 0x3800, the third held at 0x7FFF; the decay of no shift takes
        0x4000 of it cut down, and 0x3FFF is under (15 + 1) * 0x800, where a sustain of all ones stays."""
        self.assertEqual(spu.envelope(*CAPTURED, 8), [0, 0, 0x3800, 0x7000, 0x7FFF, 0x3FFF, 0x3FFF, 0x3FFF])
        self.assertEqual((spu.QUIET, spu.LATCH), (2, 4))

    def test_steps_fall_where_the_clock_every_voice_shares_comes_to_a_whole_number_of_periods(self):
        rising = attack(0, 13) | HOLD
        self.assertEqual([spu.Envelope(*split(rising), clock).run(10) for clock in (0, 1, 3, 4)],
                         [[(1, 7), (5, 14), (9, 21)], [(4, 7), (8, 14)], [(2, 7), (6, 14), (10, 21)],
                          [(1, 7), (5, 14), (9, 21)]])
        early, later = spu.Envelope(*split(rising), 100), spu.Envelope(*split(rising), 105)
        self.assertEqual([at + 5 for at, _ in later.run(20)], [at for at, _ in early.run(25)][2:])

    def test_a_level_is_held_to_0x7fff_rising_and_to_none_falling(self):
        """The decay of no shift halves 0x3FFF, 0x1FFF and 0xFFF a step, each cut down, to 0x7FF, under the
        sustain level of 0x800; the sustain then rises 0x3800 a step to the top and stays."""
        self.assertEqual(course(attack(0, 0) | decay(0) | sustain(0, 0, 0), 11),
                         [0x3800, 0x7000, 0x7FFF, 0x3FFF, 0x1FFF, 0xFFF, 0x7FF, 0x3FFF, 0x77FF, 0x7FFF, 0x7FFF])
        self.assertEqual(course(attack(0, 0) | decay(0) | sustain(0, 0, 15, 1), 6),
                         [0x3800, 0x7000, 0x7FFF, 0x3FFF, 0, 0])

    def test_the_attack_hands_over_on_the_sample_after_it_reaches_the_top(self):
        """The hum's attack reaches 0x7FFF on its fourth sample, 0x7000 being past 0x6000, and its decay steps
        every sixteen samples of the clock: with the clock at 0 on the first, the fourth stands at 3 and the
        decay's step falls at 16, the seventeenth sample; at 1, the sixteenth; at 15, the eighteenth."""
        for clock, held in ((0, 13), (1, 12), (15, 14), (12, 1), (13, 16)):
            self.assertEqual(spu.envelope(*HUM, 40, clock),
                             [0, 0, 0x3800, 0x7000, 0x7E00] + [0x7FFF] * held + [0x7FF7] * (35 - held), clock)
        self.assertEqual(course(attack(0, 11) | decay(15) | sustain(3, 31, 15), 3, level=0x7FF8), [0x7FFF] * 3)

    def test_the_decay_ends_after_a_step_that_leaves_the_level_under_the_sustain_level(self):
        held = spu.Envelope(*split(attack(0, 0) | decay(11) | sustain(3, 31, 0)))
        held.phase, held.level = DECAY, 0x802
        self.assertEqual([(held.tick(), held.phase) for _ in range(4)],
                         [(0x801, DECAY), (0x800, DECAY), (0x7FF, SUSTAIN), (0x7FF, SUSTAIN)])
        self.assertEqual([course(attack(0, 0) | decay(10) | sustain(3, 31, level), 0x2000)[-1]
                          for level in (14, 7)], [0x77FF, 0x3FFA])

    def test_a_key_off_starts_the_release_on_the_next_sample_whatever_the_phase(self):
        for phase, level in ((ATTACK, 0x7000), (DECAY, 0x7000), (SUSTAIN, 0x7000), (RELEASE, 0x7000)):
            held = spu.Envelope(*split(attack(0, 0) | HOLD | release(0)))
            held.phase, held.level = phase, level
            held.key_off()
            self.assertEqual(([held.tick() for _ in range(2)], held.phase), ([0x3000, 0], RELEASE), phase)
        self.assertEqual(spu.envelope(*CAPTURED, 8, off=4), [0, 0, 0x3800, 0x7000, 0x3000, 0, 0, 0])
        self.assertEqual(spu.envelope(*CAPTURED, 5, off=0), [0] * 5)

    def test_a_body_that_ends_mutes_its_voice_on_the_frame_its_voice_falls_silent(self):
        self.assertEqual(spu.envelope(*CAPTURED, 8, end=6), [0, 0, 0x3800, 0x7000, 0x7FFF, 0x3FFF, 0, 0])
        self.assertEqual(spu.envelope(*CAPTURED, 8, off=6, end=6), spu.envelope(*CAPTURED, 8, end=6))
        held = spu.Envelope(*CAPTURED)
        held.run(10)
        held.mute()
        self.assertEqual((held.level, held.phase, held.run(100)), (0, RELEASE, []))

    def test_a_run_is_what_as_many_single_samples_come_to(self):
        made = random.Random(19)
        shifts = (0, 1, 9, 10, 11, 12, 14, 31)
        for _ in range(300):
            adsr = made.getrandbits(32) & ~(31 << 10 | 31 << 24 | 31 << 16)
            adsr |= made.choice(shifts) << 10 | made.choice(shifts) << 24 | made.choice(shifts) << 16
            clock, samples = made.randrange(0x10000), made.choice((40, 700, 3000))
            off = made.choice((None, made.randrange(samples)))
            one, many = spu.Envelope(*split(adsr), clock), spu.Envelope(*split(adsr), clock)
            singly = []
            for at in range(samples):
                if at == off:
                    one.key_off()
                singly.append(one.tick())
            changes = many.run(samples if off is None else off)
            if off is not None:
                many.key_off()
                changes += [(at + off, level) for at, level in many.run(samples - off)]
            levels = dict(changes)
            apart = next((at for at, (level, before) in enumerate(zip(singly, [0] + singly), 1)
                          if levels.get(at) != (level if level != before else None)), None)
            self.assertIsNone(apart, f"{adsr:#010x} at {clock}, a key-off at {off}")
            self.assertEqual((one.phase, one.level, one.clock), (many.phase, many.level, many.clock), hex(adsr))

    def test_a_voice_is_heard_at_its_envelope_s_level_and_muted_where_it_ends(self):
        once = bytes([0x04, 4]) + bytes.fromhex("1032547698badcfe1032547698ba") + bytes([0x14, 1]) + bytes(14)
        drawn, levels = spu.voice(once, 0x1000), spu.envelope(*CAPTURED, 45, end=45)
        self.assertEqual(spu.heard(once, 0x1000, *CAPTURED),
                         [spu.levelled(sample, level) for sample, level in zip(drawn, levels)])
        self.assertEqual((len(spu.heard(once, 0x1000, *CAPTURED)), spu.heard(once, 0x1000, *CAPTURED, 48)[45:]),
                         (45, [0, 0, 0]))
        self.assertEqual(spu.heard(once, 0x1000, *CAPTURED, 8, off=3)[3:5], [0, 0])


SUITE = """
#define ATTACK(step, shift, exp) ((((step) & 3) << 8) | (((shift) & 31) << 10) | (!!(exp) << 15))
#define DECAY(shift) ((((shift) & 15) << 4))
#define SUSTAIN(step, shift, level, direction, exp) \\
    ((((step) & 3) << 22) | (((shift) & 31) << 24) | (((level) & 15) << 0) | (!!(direction) << 30) | (!!(exp) << 31))
#define RELEASE(shift, exp) ((((shift) & 31) << 16) | (!!(exp) << 21))
#define ENVX_KON_GRID 2   // samples between key-on service points
#define ENVX_INCREMENT 8
#define ENVX_MARGIN(step) (ENVX_KON_GRID * ((step) < ENVX_INCREMENT ? ENVX_INCREMENT : (step)))
#define ASSERT_ENVX_NEAR(nominal, step, got) \\
    cester_assert_true(spu_envx_near((nominal), ENVX_MARGIN(step), (got)))
CESTER_TEST(rising, spu_tests,
    int i;
    uint16_t envx[0x10];
    const uint32_t base = DECAY(0) | SUSTAIN(3, 0x1f, 15, 0, 0) | RELEASE(0, 0);
    spu_adsr_capture(ATTACK(0, 0, 0) | base, envx, 1);
    cester_assert_uint_eq(0x3800, envx[0]);
    spu_adsr_capture(ATTACK(2, 12, 0) | base, envx, 3);
    cester_assert_uint_eq(0x0005, envx[0]);
    ASSERT_ENVX_NEAR(0x04f1, 5, envx[1]);
    ASSERT_ENVX_NEAR(0x09f1, 12, envx[2]);
    ramsyscall_printf("OBS (a, b");
    for (unsigned i = 0; i < 3; i++) ramsyscall_printf(" %04x", envx[i]);
)
CESTER_TEST(released, spu_tests,
    uint16_t envx[0x10];
    spu_adsr_capture_with_keyoff(
        ATTACK(0, 1, 0) | DECAY(15) | SUSTAIN(3, 0x1f, 15, 0, 0) | RELEASE(12, 0),
        envx, 6, 2);
    for (i = 1; i < 3; i++)
        cester_assert_uint_eq(0x7ff7, envx[i]);
    ASSERT_ENVX_NEAR(0x77fb, 0x04, envx[3]);
    for (unsigned i = 5; i < 6; i++) cester_assert_uint_eq(0x67ff, envx[i]);
)
CESTER_TEST(other, spu_tests, run_voice1_with_sample(kWave, 0x1000); SPU_ASSERT_GOLDEN(wave);)
"""
STEADY = attack(2, 12) | decay(0) | sustain(3, 31, 15)
RELEASING = attack(0, 1) | decay(15) | sustain(3, 31, 15) | release(12)
READS = [spu_verify.Read("rising", 0x1FC0000F, 1, None, ((0, 0x3800, 0),)),
         spu_verify.Read("rising", STEADY, 3, None, ((0, 5, 0), (1, 0x4F1, 16), (2, 0x9F1, 24))),
         spu_verify.Read("released", RELEASING, 6, 2,
                         ((1, 0x7FF7, 0), (2, 0x7FF7, 0), (3, 0x77FB, 16), (5, 0x67FF, 0)))]


def suite(text):
    """(the sources of a suite written here as the tool reads them, its macros)"""
    folder = Path(tempfile.mkdtemp(prefix="suite-"))
    try:
        (folder / "adsr.c").write_text(text)
        return spu_verify.source(folder), spu_verify.defines(spu_verify.read(folder))
    finally:
        shutil.rmtree(folder)


class Reader(unittest.TestCase):
    def test_an_expression_takes_not_times_and_less_than_as_the_compiler_does(self):
        self.assertEqual([spu_verify.value(text) for text in ("!!(5) << 15", "!0", "!!0", "2 * 3 << 1", "1 << 2 * 3",
                                                               "1 < 2 == 1", "2 < 2", "6 & 3 | 8", "(5) < 8 ? 8 : (5)",
                                                               "1 << 2 < 3")],
                         [0x8000, 1, 0, 12, 64, 1, 0, 10, 8, 0])
        for text in ("1 && 2", "1 != 2", "1 > 2", "-1", "~1", "1 <= 2", "1 >> 2"):
            with self.assertRaisesRegex(ValueError, "does not know"):
                spu_verify.value(text)

    def test_the_macros_are_read_and_written_out_each_parameter_given_its_argument_at_once(self):
        _, macros = suite("#define TWO 2 // two\n#define TWICE(x) (TWO * (x))\n#define BOTH(a, b) ((a) | (b) << 4)\n"
                          "#define LONG(a) \\\n    ((a) + 1)\n#if X\n#define ONE 1\n#else\n#define ONE 2\n#endif\n")
        self.assertEqual({name: macros[name] for name in ("TWO", "TWICE", "BOTH", "LONG")},
                         {"TWO": [(None, "2")], "TWICE": [(("x",), "(TWO * (x))")],
                          "BOTH": [(("a", "b"), "((a) | (b) << 4)")], "LONG": [(("a",), "((a) + 1)")]})
        self.assertEqual([spu_verify.value(text, {"a": 1, "b": 2}, macros) for text in
                          ("TWICE(3)", "TWICE(TWICE(1))", "BOTH(b, a)", "BOTH(a, TWO)")], [6, 4, 18, 33])
        for text, why in (("ONE", "define 2 ways: ONE"), ("TWICE", "used with no arguments: TWICE"),
                          ("BOTH(1)", "given 1 arguments, where it takes 2"),
                          ("BOTH(1, 2, 3)", "given 3 arguments, where it takes 2"), ("LONG(1)", "does not know")):
            with self.assertRaisesRegex(ValueError, why):
                spu_verify.value(text, {}, macros)
        with self.assertRaisesRegex(ValueError, "written out past 64"):
            spu_verify.value("SELF", {}, {"SELF": [(None, "(SELF)")]})

    def test_a_test_is_all_its_macro_is_handed_past_its_name_and_suite(self):
        self.assertEqual(spu_verify.tests("CESTER_TEST(a, s, int d[] = {1, 2}; f(d, 3);)\n"
                                          "CESTER_MAYBE_TEST(b, s, g();)"),
                         [("a", "int d[] = {1, 2}; f(d, 3);"), ("b", "g();")])

    def test_the_captures_of_the_envelope_s_tests_are_read_with_their_asserts_round_by_round(self):
        self.assertEqual(spu_verify.envelopes(*suite(SUITE)), READS)
        head = SUITE[:SUITE.index("CESTER_TEST")]
        (held,) = spu_verify.envelopes(*suite(f"{head}CESTER_TEST(t, s, spu_adsr_capture(0, envx, 3); "
                                              "for (int i = 1; i < 3; i++) cester_assert_uint_eq(5, envx[0]);)"))
        self.assertEqual(held.bounds, ((0, 5, 0),))

    def test_a_capture_or_an_assert_of_another_form_is_refused(self):
        head = SUITE[:SUITE.index("CESTER_TEST")]
        for body, why in (
                ("for (i = 0; i <= 3; i++) cester_assert_uint_eq(5, envx[i]);", "a loop the reader does not know"),
                ("for (i = 0; i < 3; i++) { cester_assert_uint_eq(5, envx[i]); }", "a loop the reader does not know"),
                ("cester_assert_uint_le(5, envx[0]);", "an assert the reader does not know"),
                ("cester_assert_uint_eq(5, other[0]);", "asserts of other, no capture's reads"),
                ("cester_assert_uint_eq(5, 7);", "an assert of no level read"),
                ("cester_assert_uint_eq(5, envx[3]);", "asserts read 3 of a capture that takes 3"),
                ("cester_assert_uint_eq(5, envx[i]);", "does not know: i"),
                ("for (int i = 0; i < 2; i++) spu_adsr_capture(0, envx, 3);", "a capture the reader does not know"),
                ("spu_adsr_capture_with_keyoff(0, envx, 3);", "a capture the reader does not know")):
            with self.subTest(body=body), self.assertRaisesRegex(ValueError, why):
                spu_verify.envelopes(*suite(f"{head}CESTER_TEST(t, s, spu_adsr_capture(0, envx, 3); {body})"))
        with self.assertRaisesRegex(ValueError, "asserts of envx, no capture's reads"):
            spu_verify.envelopes(*suite(f"{head}CESTER_TEST(t, s, cester_assert_uint_eq(5, envx[0]); "
                                        "spu_adsr_capture(0, envx, 3);)"))


class Reads(unittest.TestCase):
    def test_a_capture_is_read_where_its_level_leaves_none_and_then_at_each_edge(self):
        """Serviced two samples past the edge, the first step is due on the sixth, where a clock at 0 at the edge
        stands even and a step of 5 falls every two samples: 5 there, then 253 steps up to the sample before the
        edge at 512 and 509 before 1024; a read that finds the edge's own sample stepped has one more; serviced a
        sample later, the seventh stands odd, the first step waits a sample more and each edge finds one fewer;
        and a clock at 1 has its steps on the odd samples, which come to as many by each edge."""
        steady, cache = READS[1], {}
        self.assertEqual([spu_verify.taken(steady, spu_verify.Timeline(serviced, sees, 1, clock), cache)
                          for serviced, sees, clock in ((2, 0, 0), (2, 1, 0), (3, 0, 0), (2, 0, 1))],
                         [[5, 0x4F1, 0x9F1], [5, 0x4F6, 0x9F6], [5, 0x4EC, 0x9EC], [5, 0x4F1, 0x9F1]])

    def test_a_key_off_written_after_a_read_takes_effect_so_many_samples_on(self):
        """The attack rises 0x1C00 a sample to the top on its fifth and the decay takes one step of 8; the key-off
        after the read at 1024 starts a release of 8 every two samples a sample on, 255 steps by the sample before
        1536, 511 by the one before 2048 and 767 by the one before 2560; three samples on, 254 and 766 of them."""
        cache = {}
        self.assertEqual(spu_verify.taken(READS[2], spu_verify.Timeline(0, 0, 1, 0), cache),
                         [0x1C00, 0x7FF7, 0x7FF7, 0x77FF, 0x6FFF, 0x67FF])
        self.assertEqual(spu_verify.taken(READS[2], spu_verify.Timeline(0, 0, 3, 0), cache)[3::2], [0x7807, 0x6807])
        self.assertEqual(spu_verify.missed(READS[2], spu_verify.Timeline(0, 0, 3, 0), cache),
                         [(5, 0x67FF, 0, 0x6807)])
        self.assertEqual(spu_verify.missed(READS[2], spu_verify.Timeline(0, 0, 1, 0), cache), [])

    def test_a_first_step_due_far_past_the_reads_is_waited_for_as_the_helper_waits(self):
        slow = READS[0]._replace(adsr=attack(0, 26))
        self.assertEqual(spu_verify.taken(slow, spu_verify.Timeline(2, 0, 1, 5), {}), [7])

    def test_an_envelope_that_never_leaves_none_is_refused(self):
        with self.assertRaisesRegex(ValueError, "never leaves none"):
            spu_verify.taken(READS[0]._replace(adsr=attack(3, 31)), spu_verify.Timeline(0, 0, 1, 0), {})

    def test_a_capture_holds_under_the_timelines_that_leave_none_of_its_asserts_missed(self):
        steady, released = (spu_verify.holding(held) for held in READS[1:])
        self.assertEqual(len(steady), len(spu_verify.SERVICED) * 2 * len(spu_verify.RELEASED) * len(spu_verify.CLOCKS))
        with mock.patch.object(spu_verify, "SERVICED", range(12)):
            wider = spu_verify.holding(READS[1])
        self.assertEqual((spu_verify.Timeline(2, 0, 1, 0) in wider, spu_verify.Timeline(11, 0, 1, 0) in wider),
                         (True, False))
        self.assertEqual({timeline._replace(released=1) for timeline in wider}, {
            timeline for timeline in wider if timeline.released == 1})
        self.assertEqual(len(wider) % len(spu_verify.RELEASED), 0)
        self.assertEqual({timeline.released for timeline in released}, {1, 2, 3, 4})
        self.assertNotIn(spu_verify.Timeline(2, 0, 3, 0), released)
        self.assertIn(spu_verify.Timeline(2, 1, 3, 0), released)
        lines, held = spu_verify.timelines(READS[1:], [steady, released])
        common = steady & released
        self.assertEqual((held, lines), (True, [
            f"2 captures of the envelope's tests, 7 asserts of their reads, 4 of them exact: {len(common):,} of 896 "
            "timelines hold every one, the key-on serviced 2, 3 samples past the edge, a key-off taking effect 1 to 4 "
            "samples past the edge of the read it follows, a read at an edge finding the edge's own sample unstepped "
            "and stepped, the step clock at 32 of 32 places in a period of 32 samples"]))

    def test_a_capture_held_under_no_timeline_and_captures_held_under_none_together_are_named(self):
        made = READS[1]._replace(bounds=((1, 0x500, 0),))
        lines, held = spu_verify.timelines([READS[0], made], [{spu_verify.Timeline(0, 0, 1, 0)}, set()])
        self.assertFalse(held)
        self.assertEqual(lines[0], "rising, the capture at 0x1fc0320f: no timeline holds every assert, the fewest "
                                   "missed 1 of 1, the first read 1: 0x4f1 where 0x500 and 0 either side is asserted")
        lines, held = spu_verify.timelines(READS[:2], [{spu_verify.Timeline(0, 0, 1, 0)},
                                                       {spu_verify.Timeline(1, 0, 1, 0)}], each=True)
        self.assertEqual((held, lines[:3]), (False, [
            " rising, the capture at 0x1fc0000f: 1 reads, 1 asserts, held under 1 timelines",
            " rising, the capture at 0x1fc0320f: 3 reads, 3 asserts, held under 1 timelines",
            "no timeline holds every assert of every capture, though each capture's are held under some"]))
        self.assertTrue(lines[3].endswith("0 of 896 timelines hold every one"))


GRID = """
#define ATTACK(step, shift, exp) ((((step) & 3) << 8) | (((shift) & 31) << 10) | (!!(exp) << 15))
#define DECAY(shift) ((((shift) & 15) << 4))
#define SUSTAIN(step, shift, level, direction, exp) \\
    ((((step) & 3) << 22) | (((shift) & 31) << 24) | (((level) & 15) << 0) | (!!(direction) << 30) | (!!(exp) << 31))
#define RELEASE(shift, exp) ((((shift) & 31) << 16) | (!!(exp) << 21))
CESTER_BODY(
#define ADSR_GRID_POLL 338u
#define ADSR_GRID_MAX_LAG 700u
#define ADSR_GRID_STEPS_A 24
#define ADSR_GRID_STEPS_B 8
    static int adsr_grid_run(uint32_t adsr, uint32_t delay, uint32_t *worst) {
        uint32_t t = 0, next = 0;
        while (t < 2000000 && (na < ADSR_GRID_STEPS_A || nb < ADSR_GRID_STEPS_B)) { t += 1; }
        return checked;
    })
CESTER_TEST(
    adsr_voices_share_step_grid, spu_tests, static const uint32_t delays[] = {1536, 3840};
    const uint32_t hold = DECAY(0) | SUSTAIN(3, 0x1f, 15, 0, 0) | RELEASE(0, 0);
    for (int shift = 15; shift <= 16; shift++) {
        for (unsigned k = 0; k < sizeof(delays) / sizeof(delays[0]); k++) {
            uint32_t worst;
            int checked = adsr_grid_run(ATTACK(0, shift, 0) | hold, delays[k], &worst);
            if (checked < 4 || worst > ADSR_GRID_MAX_LAG) { ramsyscall_printf("(", shift); putchar(')'); }
            cester_assert_int_ge(checked, 4);
            cester_assert_uint_le(worst, ADSR_GRID_MAX_LAG);
        }
    } muteSpu();)
"""
TWO = spu_verify.Grid([0x1FC03C0F, 0x1FC0400F], [1536, 3840], 338, 700, 24, 8, 4, 2000000)


class Voices(unittest.TestCase):
    def test_the_test_of_two_voices_keyed_apart_is_read_for_its_runs_and_its_asserts(self):
        self.assertEqual(spu_verify.stepping(*suite(GRID)), TWO)

    def test_a_test_of_two_voices_of_another_form_is_refused(self):
        for old, new, why in (
                ("muteSpu();)",
                 "muteSpu();)\nCESTER_TEST(again, s, int checked = adsr_grid_run(1, delays[0], &worst);)",
                 "2 tests run adsr_grid_run"),
                ("int checked = adsr_grid_run", "checked = adsr_grid_run", "0 tests run adsr_grid_run"),
                (", &worst)", ")", "a run of adsr_grid_run the reader does not know"),
                ("cester_assert_int_ge(checked, 4);", "", "a test of adsr_grid_run the reader does not know"),
                ("shift <= 16", "shift < 17", "a test of adsr_grid_run the reader does not know"),
                ("t < 2000000 &&", "t < 2000000 ||", "a test of adsr_grid_run the reader does not know"),
                ("worst, ADSR_GRID_MAX_LAG", "worst, 699", "asserts a lag its run does not take")):
            with self.subTest(old=old), self.assertRaisesRegex(ValueError, why):
                spu_verify.stepping(*suite(GRID.replace(old, new, 1)))

    def test_two_voices_on_the_clock_they_share_step_together_where_each_of_its_own_would_lag(self):
        """The first voice is serviced on the second sample and steps from the sixth, the second, keyed on the
        second sample, is serviced on the fourth and steps from the eighth: on one clock their steps fall on the
        same samples and are polled together, where a clock of each voice's own from its first step puts the
        second's two samples, some 1,536 ticks, after the first's."""
        self.assertEqual([spu_verify.polled(TWO, words, 1536, clock) for words in TWO.words for clock in (0, 7)],
                         [(8, 0)] * 4)

        class Own(spu.Envelope):
            def __init__(self, adsr1, adsr2, clock=0):
                super().__init__(adsr1, adsr2, 0)

        with mock.patch.object(spu, "Envelope", Own):
            checked, worst = spu_verify.polled(TWO, TWO.words[0], 1536, 0)
        self.assertEqual((checked, worst > TWO.lag), (8, True))

    def test_the_runs_line_says_what_was_checked_and_whether_every_run_holds(self):
        self.assertEqual(spu_verify.scenario(TWO), (
            "4 runs of two voices keyed 2 and 5 samples apart at the envelope words 0x1fc03c0f and 0x1fc0400f, at "
            "each of 32 places of the step clock in a period of 32 samples: the second's steps checked 8 times at the "
            "fewest, 4 asserted, and their greatest lag 0 of the timer's ticks, 700 asserted", True))
        runs = len(TWO.words) * len(TWO.delays) * len(spu_verify.CLOCKS)
        for missing in ((3, 0), (8, 701)):
            with mock.patch.object(spu_verify, "polled", side_effect=[(8, 0)] * (runs - 1) + [missing]):
                self.assertEqual(spu_verify.scenario(TWO), (
                    "4 runs of two voices keyed 2 and 5 samples apart at the envelope words 0x1fc03c0f and "
                    "0x1fc0400f, at each of 32 places of the step clock in a period of 32 samples: the second's steps "
                    f"checked {missing[0]} times at the fewest, 4 asserted, and their greatest lag {missing[1]} of the "
                    "timer's ticks, 700 asserted", False))


class Tool(unittest.TestCase):
    def ran(self, text, *argv):
        """what the tool prints of a suite written here, the captures of the voice left out, and how it exits, over
        a few timelines"""
        folder = Path(tempfile.mkdtemp(prefix="suite-"))
        self.addCleanup(shutil.rmtree, folder)
        (folder / "adsr.c").write_text(text)
        said = io.StringIO()
        with mock.patch.object(spu_verify, "pinned", return_value=folder), \
                mock.patch.object(spu_verify, "check", return_value=[]), \
                mock.patch.object(spu_verify, "timed", lambda reads: list(map(spu_verify.holding, reads))), \
                mock.patch.multiple(spu_verify, SERVICED=range(1, 4), RELEASED=range(1, 3), CLOCKS=range(2)), \
                contextlib.redirect_stdout(said):
            try:
                spu_verify.main(list(argv))
            except SystemExit as stopped:
                return said.getvalue().splitlines(), stopped.code
        return said.getvalue().splitlines(), None

    def test_the_tool_prints_the_tests_of_the_envelope_and_of_two_voices_and_exits_on_either_failing(self):
        both = SUITE + GRID[GRID.index("CESTER_BODY"):]
        lines, code = self.ran(both)
        self.assertEqual((len(lines), lines[-2][:45], lines[-1][:30], code),
                         (9, "3 captures of the envelope's tests, 8 asserts", "4 runs of two voices keyed 2 a", None))
        self.assertEqual(self.ran(both, "--each")[0][7:10], [
            " rising, the capture at 0x1fc0000f: 1 reads, 1 asserts, held under 24 timelines",
            " rising, the capture at 0x1fc0320f: 3 reads, 3 asserts, held under 24 timelines",
            " released, the capture at 0x1fcc04ff: 6 reads, 4 asserts, held under 12 timelines"])
        self.assertEqual(self.ran(both.replace("0x3800, envx[0]", "0x3801, envx[0]"))[1],
                         "no timeline holds every assert of the envelope's tests")
        with mock.patch.object(spu_verify, "polled", return_value=(3, 0)):
            self.assertEqual(self.ran(both)[1], "the test of two voices keyed apart fails its asserts")
        self.assertEqual(self.ran(SUITE)[1], "0 tests run adsr_grid_run, where the reader takes one")


class Pinned(unittest.TestCase):
    @needs_checkout
    def test_one_timeline_holds_every_assert_of_the_envelope_s_tests_at_the_pinned_revision(self):
        folder = spu_verify.pinned(NUGGET)
        reads = spu_verify.envelopes(spu_verify.source(folder), spu_verify.defines(spu_verify.read(folder)))
        self.assertEqual((len(reads), sum(len(held.bounds) for held in reads), sum(held.off is not None
                                                                                  for held in reads)), (39, 690, 4))
        self.assertEqual(spu_verify.timelines(reads, spu_verify.timed(reads)), ([
            "39 captures of the envelope's tests, 690 asserts of their reads, 421 of them exact: 376 of 896 "
            "timelines hold every one, the key-on serviced 2, 3 samples past the edge, a key-off taking effect 1 to "
            "4 samples past the edge of the read it follows, a read at an edge finding the edge's own sample "
            "unstepped and stepped, the step clock at 32 of 32 places in a period of 32 samples"], True))

    @needs_checkout
    def test_the_test_of_two_voices_keyed_apart_holds_at_the_pinned_revision(self):
        folder = spu_verify.pinned(NUGGET)
        grid = spu_verify.stepping(spu_verify.source(folder), spu_verify.defines(spu_verify.read(folder)))
        self.assertEqual(grid, TWO._replace(delays=[1536, 3840, 8448, 16128]))
        self.assertEqual(spu_verify.scenario(grid), (
            "8 runs of two voices keyed 2, 5, 11 and 21 samples apart at the envelope words 0x1fc03c0f and "
            "0x1fc0400f, at each of 32 places of the step clock in a period of 32 samples: the second's steps "
            "checked 8 times at the fewest, 4 asserted, and their greatest lag 0 of the timer's ticks, 700 "
            "asserted", True))


if __name__ == "__main__":
    unittest.main()
