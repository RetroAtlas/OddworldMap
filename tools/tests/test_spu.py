"""The SPU's model over blocks, bodies and voices worked by hand, and what the
tool adds to it: its reader over sources and captures written here, its run
over a folder of them, and the pin. Stdlib only, no disc; the one test that
reads a console's captures skips where no nugget checkout is found beside the
repo or at $ODDWORLD_NUGGET, and fails where the variable names a path that
holds none."""

import contextlib
import io
import itertools
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1])]

import spu_verify  # noqa: E402
from oddmap import spu, voice  # noqa: E402
from oddmap.paths import NUGGET, NUGGET_ENV  # noqa: E402

needs_nugget = unittest.skipUnless(os.environ.get(NUGGET_ENV) or NUGGET.exists(),
                                   f"no nugget checkout at {NUGGET}: clone it there or set ${NUGGET_ENV}")

# nibbles 0 to 7 and -8 to -1, low first, then round again as far as a block goes
RAMP = bytes.fromhex("1032547698badcfe1032547698ba")
SEVENS, FOURS, ONES, NONE = bytes([0x77] * 14), bytes([0x44] * 14), bytes([0x11] * 14), bytes(14)
ODD = bytes.fromhex("5a3c9e1f70b2d4865a3c9e1f70b2")


def body(*blocks):
    """a body of blocks, each (its header, its flags, its fourteen bytes)"""
    return b"".join(bytes([header, flags]) + payload for header, flags, payload in blocks)


def first(header, payload=NONE, old=0, older=0, count=4):
    """the first samples of one block"""
    return spu.block(bytes([header, 0]) + payload, old, older)[:count]


def taken(held, count):
    """the first samples a voice decodes of a body"""
    return list(itertools.islice(spu.stream(held), count))


WAVE = body((0x04, 6, RAMP), (0x14, 0, ODD), (0x23, 0, RAMP), (0x02, 3, ODD))
ONCE = body((0x04, 4, RAMP), (0x14, 1, ODD), (0x00, 0, SEVENS))
LATER = body((0x03, 0, ODD), (0x04, 4, RAMP), (0x12, 3, ODD))
ROUGH = body((0x35, 4, RAMP), (0x35, 0, RAMP), (0x35, 0, RAMP), (0x35, 3, RAMP))


class Decode(unittest.TestCase):
    def test_a_nibble_is_signed_stands_in_a_samples_top_four_bits_and_is_moved_down_by_the_shift(self):
        low_first = bytes([0x17, 0x8F]) + bytes(12)
        self.assertEqual([first(shift, low_first) for shift in (0, 4, 12)],
                         [[0x7000, 0x1000, -0x1000, -0x8000], [1792, 256, -256, -2048], [7, 1, -1, -8]])
        self.assertEqual(spu.block(bytes([0x04, 0]) + RAMP, 0, 0),
                         [256 * (at % 16 - 16 * (at % 16 > 7)) for at in range(28)])

    def test_of_a_shift_past_twelve_a_nibbles_top_bit_alone_is_read_moved_down_eight(self):
        for shift in (13, 14, 15):
            self.assertEqual(first(shift, bytes([0x78, 0xF1]) + bytes(12)), [-128, 0, 0, -128], shift)

    def test_a_filter_takes_its_share_of_the_two_samples_before_a_bit_kept_under_each_product(self):
        """Each sample here is its filter's share alone, the nibble being none.
        Of -1186, 60 64ths: -71160 >> 5 is -2224, and half of it -1112.
        Of 1000 and 3001, 115 and -52: 3593 and -4877, whose sum halved is -642, where each cut by six gives -643
        and their sum with 32 added -641.
        Of 4804 and 7936, 98 and -55: 14712 and -13640, 536; of -301 and 777: -922 and -1336, -1129.
        Of 9433 and 13400, 122 and -60: 35963 and -25125, 5419, where each cut by six gives 5418; of -333 and
        -2529: -1270 and 4741, 1735, where their sum cut by six gives 1736.
        And on from 5419 after 9433: 20659 and -17687, 1486; then 5665 and -10161, -2248; then -8571 and -2787,
        -5679."""
        self.assertEqual(first(0x1C, old=-1186, count=1), [-1112])
        self.assertEqual(first(0x2C, old=1000, older=3001, count=1), [-642])
        self.assertEqual([first(0x3C, old=old, older=older, count=1) for old, older in ((4804, 7936), (-301, 777))],
                         [[536], [-1129]])
        self.assertEqual([first(0x4C, old=old, older=older, count=1) for old, older in ((9433, 13400), (-333, -2529))],
                         [[5419], [1735]])
        self.assertEqual(first(0x4C, old=9433, older=13400), [5419, 1486, -2248, -5679])

    def test_a_sample_is_what_the_next_two_read(self):
        """After 16384 twice, a filter of 60 64ths over nibbles of 1 at a shift of twelve: 1 + 15360, then
        1 + (15361 * 60 >> 6), and so on down. After 1000 and then none, 122 and -60 64ths over no nibbles:
        -1875 halved is -938; of -938 alone -3577, halved -1789; of -1789 and -938, -6821 and 1758, halved
        -2532."""
        self.assertEqual(first(0x1C, ONES, 16384, 16384), [15361, 14401, 13501, 12658])
        self.assertEqual(first(0x4C, old=0, older=1000, count=3), [-938, -1789, -2532])

    def test_a_filter_past_the_fifth_adds_nothing(self):
        for which in range(5, 16):
            self.assertEqual(first(which << 4 | 4, RAMP, 30000, -30000), [0, 256, 512, 768], which)
        self.assertEqual(first(0x04, RAMP, 30000, -30000), [0, 256, 512, 768])

    def test_a_sample_is_held_to_sixteen_bits_and_the_held_one_is_what_the_next_reads(self):
        """A nibble of 7 at no shift after 30000 comes to 85859 and is held; the nibble of -8 after it then
        comes to 1569, where the sample unheld would have left it at the top again. And the other way."""
        self.assertEqual(first(0x40, bytes([0x87]) + bytes(13), 30000, 0, 2), [0x7FFF, 1569])
        self.assertEqual(first(0x40, bytes([0x78]) + bytes(13), -30000, 0, 2), [-0x8000, -5667])
        self.assertEqual([spu.held(sample) for sample in (0x7FFF, 0x8000, -0x8000, -0x8001, 5)],
                         [0x7FFF, 0x7FFF, -0x8000, -0x8000, 5])

    def test_a_voice_ends_on_the_first_block_flagged_to_and_goes_back_to_the_last_flagged_as_a_start(self):
        def flagged(*flags):
            return spu.shape(body(*((0, flag, NONE) for flag in flags)))
        self.assertEqual(flagged(0, 4, 0, 1, 7), spu.Shape(3, False, 1))
        self.assertEqual(flagged(4, 0, 4, 3, 3), spu.Shape(3, True, 2))
        self.assertEqual(flagged(6, 2, 0, 3), spu.Shape(3, True, 0))
        self.assertEqual((flagged(7), flagged(4, 7)), (spu.Shape(0, True, 0), spu.Shape(1, True, 1)))
        self.assertEqual(flagged(0, 1), spu.Shape(1, False, None))

    def test_a_body_with_no_end_one_that_goes_round_to_no_block_of_its_own_and_a_flag_unknown_are_refused(self):
        for flags, why in (((4, 0, 2), "no end"), ((0, 0, 3), "no block of its own"), ((4, 8, 3), "flagged 0x8"),
                           ((0x84,), "flagged 0x84")):
            with self.assertRaisesRegex(ValueError, why):
                spu.shape(body(*((0, flag, NONE) for flag in flags)))
        with self.assertRaisesRegex(ValueError, "no end"):
            spu.shape(b"")

    def test_a_body_is_decoded_through_the_block_it_ends_on(self):
        """The second block's first nibbles are -6 and 5 at a shift of four, after the ramp's -1536 and
        -1280: -1536 and 60 64ths of -1280, then 1280 and 60 64ths of -2736."""
        once = spu.decode(ONCE)
        self.assertEqual((len(once.samples), once.loop, once.samples[:4], once.samples[26:30]),
                         (56, None, [0, 256, 512, 768], [-1536, -1280, -2736, -1285]))
        self.assertEqual(list(spu.stream(ONCE)), once.samples)
        self.assertEqual((len(spu.decode(WAVE).samples), spu.decode(WAVE).loop), (112, 0))
        self.assertEqual((len(spu.decode(LATER).samples), spu.decode(LATER).loop), (84, 28))

    def test_a_loop_goes_back_to_its_start_with_the_filters_two_samples_carried_over_the_jump(self):
        """A block of 60 64ths over nibbles of 1 at a shift of twelve, then one of no filter whose samples are
        all 16384: the first lap opens on 1, 1, 1, 1 and every later one as worked above."""
        loop = body((0x1C, 4, ONES), (0x00, 3, FOURS))
        voiced = spu.stream(loop)
        laps = [[next(voiced) for _ in range(56)] for _ in range(3)]
        self.assertEqual([lap[:4] for lap in laps], [[1, 1, 1, 1], [15361, 14401, 13501, 12658],
                                                     [15361, 14401, 13501, 12658]])
        self.assertEqual({tuple(lap[28:]) for lap in laps}, {(16384,) * 28})
        moved = spu.stream(body((0x00, 0, FOURS), (0x1C, 4, ONES), (0x00, 3, SEVENS)))
        self.assertEqual([next(moved) for _ in range(88)][84:], [1 + (28672 * 60 >> 6), 25201, 23626, 22150])

    def test_a_key_on_leaves_the_filter_the_two_samples_the_voice_last_decoded(self):
        loop = body((0x1C, 4, ONES), (0x00, 3, FOURS))
        self.assertEqual(spu.decode(loop, (16384, 16384)).samples[:4], [15361, 14401, 13501, 12658])
        self.assertEqual(spu.decode(loop).samples[:4], [1, 1, 1, 1])
        bare = body((0x4C, 7, NONE))
        self.assertEqual(spu.decode(bare, (9433, 13400)).samples[:4], [5419, 1486, -2248, -5679])
        self.assertEqual((spu.decode(bare).samples, next(spu.stream(bare)), spu.STILL), ([0] * 28, 0, (0, 0)))
        self.assertEqual(spu.decode(WAVE, (30000, -30000)), spu.decode(WAVE))
        self.assertNotEqual(spu.decode(ROUGH, (30000, -30000)).samples[:28], spu.decode(ROUGH).samples[:28])


class Voice(unittest.TestCase):
    def test_the_table_is_the_published_one(self):
        self.assertEqual((len(spu.GAUSS), spu.GAUSS[:17], spu.GAUSS[-3:]),
                         (512, (-1,) * 16 + (0,), (22960, 22962, 22963)))
        self.assertEqual([spu.GAUSS[at] for at in (0x40, 0x7F, 0x80, 0xBF, 0xFF, 0x100, 0x140, 0x17F, 0x180, 0x1BF)],
                         [39, 412, 424, 1756, 4807, 4871, 9901, 15855, 15948, 20944])
        sums = {spu.GAUSS[0xFF - at] + spu.GAUSS[0x1FF - at] + spu.GAUSS[0x100 + at] + spu.GAUSS[at]
                for at in range(256)}
        self.assertEqual((min(sums), max(sums)), (0x7F7F, 0x7F81))
        self.assertEqual(spu.digest(spu.GAUSS), "03cd36a66e9195873a45fdea621e1adb8b0d09ba")

    def test_the_interpolator_keeps_a_bit_under_each_product_and_drops_it_from_their_sum(self):
        """1792 times 4807, 22963, 4871 and -1, each cut by fourteen, is 525, 2511, 532 and -1: 3567, halved
        1783, where each cut by fifteen sums to 1782 and the sum cut by fifteen is 1785.
        1000, -2000, 3000 and -4000 times 1756, 20944, 9901 and 39: 107, -2557, 1812 and -10, halved -324, where
        each cut by fifteen sums to -325."""
        self.assertEqual(spu.gauss(1792, 1792, 1792, 1792, 0), 1783)
        self.assertEqual(spu.gauss(1000, -2000, 3000, -4000, 0x40), -324)
        self.assertEqual([spu.gauss(0, 256, 512, 768, index) for index in (0, 0x80)], [254, 382])
        self.assertEqual(spu.gauss(0, 0, 0x7FFF, 0, 0xFF), 22963 * 0x7FFF >> 15)
        self.assertEqual([spu.taps(index) for index in (0, 0x40, 0xFF)],
                         [(0xFF, 0x1FF, 0x100, 0), (0xBF, 0x1BF, 0x140, 0x40), (0, 0x100, 0x1FF, 0xFF)])

    def test_a_pitch_is_held_under_0x4000(self):
        words = (0, 1, 0x400, 0x3FFF, 0x4000, 0x4001, 0x8000, 0xFFFF)
        self.assertEqual([spu.step(word) for word in words], [0, 1, 0x400, 0x3FFF, 0x3FFF, 0x3FFF, 0x3FFF, 0x3FFF])
        self.assertEqual(spu.step(0x10400), 0x400)
        self.assertEqual([voice.rate(word) for word in words], [spu.step(word) * 44100 / 0x1000 for word in words])

    def test_a_frame_is_drawn_from_the_four_samples_its_counter_has_come_to(self):
        self.assertEqual([spu.place(frame, 0x1000) for frame in (0, 1, 44)], [(3, 0), (4, 0), (47, 0)])
        self.assertEqual([spu.place(frame, 0x800) for frame in (0, 1, 2, 3)], [(3, 0), (3, 0x80), (4, 0), (4, 0x80)])
        self.assertEqual([spu.place(frame, 0x1300) for frame in (1, 3, 5)], [(4, 0x30), (6, 0x90), (8, 0xF0)])
        self.assertEqual([spu.place(frame, 0x4000) for frame in (1, 5)], [(6, 0xFF), (22, 0xFF)])
        self.assertEqual(spu.place(9, 0), (3, 0))

    def test_a_voice_is_its_bodys_samples_through_the_interpolator_as_the_counter_steps(self):
        """The ramp at a shift of four is 0, 256, 512 and so on to 1792, then -2048 up to -256, and round. At
        a pitch of 0x1000 a frame is a sample on from the last; at 0x800 every second frame stands halfway."""
        ramp = body((0x04, 7, RAMP))
        self.assertEqual(spu.voice(ramp, 0x1000, 8), [254, 509, 764, 1019, 1274, 1529, 1176, -1440])
        self.assertEqual(spu.voice(ramp, 0x800, 8), [254, 382, 509, 637, 764, 892, 1019, 1146])
        self.assertEqual(spu.voice(ramp, 0x1300, 6), [254, 557, 860, 1163, 1466, 1280])
        self.assertEqual(spu.voice(ramp, 0, 3), [254, 254, 254])
        self.assertEqual(spu.voice(ramp, 0x5000, 3), spu.voice(ramp, 0x3FFF, 3))
        self.assertEqual(spu.voice(ramp, 0x1000, 40)[28:36], spu.voice(ramp, 0x1000, 8))

    def test_a_voice_carries_what_its_filter_held_at_the_key_on(self):
        self.assertEqual(spu.voice(body((0x4C, 7, NONE)), 0x1000, 1, (9433, 13400)),
                         [spu.gauss(5419, 1486, -2248, -5679, 0)])

    def test_a_voice_that_ends_is_silent_once_its_counter_has_passed_all_but_twelve_samples(self):
        """Of 56 samples the counter has passed 44 at frame 44 of a pitch of 0x1000 and frame 88 of 0x800; at
        0x1300 it stands at 43 at frame 37 and at 45 at frame 38. The voice is silent from the frame after."""
        self.assertEqual([spu.ends(56, pitch) for pitch in (0x1000, 0x800, 0x1300, 0x400, 0x4000)],
                         [45, 89, 39, 177, 13])
        self.assertEqual([spu.ends(count, 0x400) for count in (28, 3892, 3948)], [65, 15521, 15745])
        self.assertIsNone(spu.ends(56, 0))
        whole, samples = spu.voice(ONCE, 0x1000), spu.decode(ONCE).samples
        self.assertEqual((len(whole), whole[44], spu.voice(ONCE, 0x1000, 48)[44:]),
                         (45, spu.gauss(*samples[44:48], 0), [whole[44], 0, 0, 0]))
        self.assertTrue(whole[44])
        self.assertEqual(spu.voice(ONCE, 0x1000, 30), whole[:30])
        self.assertEqual(len(spu.voice(ONCE, 0x4000)), 13)

    def test_a_voice_that_never_ends_has_no_count_of_frames_of_its_own(self):
        for held, pitch in ((WAVE, 0x1000), (ONCE, 0)):
            with self.assertRaisesRegex(ValueError, "never ends"):
                spu.voice(held, pitch)
        self.assertEqual(len(spu.voice(ONCE, 0, 5)), 5)

    def test_a_level_takes_its_share_of_0x8000_cut_down(self):
        self.assertEqual([spu.levelled(sample, level) for sample, level in ((1783, 0x3FFF), (-1783, 0x3FFF),
                                                                           (30455, 0x7FFF), (-1, 0x3800), (500, 0))],
                         [891, -892, 30454, -1, 0])

    def test_a_digest_is_of_the_samples_as_sixteen_bits_low_byte_first(self):
        self.assertEqual(spu.digest([0, 1, -1, 0x7FFF, -0x8000]), "e3e03d9684f6961136c82f015d218d7238e868c1")
        self.assertEqual(spu.digest([]), "da39a3ee5e6b4b0d3255bfef95601890afd80709")


def table(name, held):
    """an array of bytes as the suite's sources write one"""
    return f"static const uint8_t {name}[{len(held)}] __attribute__((aligned(4))) = {{\n    " \
           + ", ".join(f"0x{byte:02x}" for byte in held) + ",\n};\n"


KEYS = """
static void spu_voice1_keyon(uint32_t spuAddr, uint16_t pitch) {
    SPU_VOICES[1].sampleRate = pitch;
    SPU_VOICES[1].adsrLo = 0x000f;  // instant attack
    SPU_VOICES[1].adsrHi = 0x1fc0;
    SPU_KEY_ON_LOW = 1u << 1;
}
static void run_voice1_with_sample(const uint8_t *sample64, uint16_t pitch) {
    spu_voice1_keyon(SPU_UPLOAD_ADDR, pitch);
}
static void spu_adpcm_edge_run_capture_keep_on(const uint8_t *sample64,
                                               uint16_t pitch) {
    if (pitch) { spu_voice1_keyon(SPU_UPLOAD_ADDR, pitch); }
}
"""
# a suite of this file's own, in the forms the reader knows
SOURCES = "/* a comment\n   over two lines, with a CESTER_TEST(in, it, ) */\n" + table("kWave", WAVE) \
    + table("kOnce", ONCE) + table("kRamp", RAMP) + table("kOdd", ODD) + KEYS + """
static uint8_t s_upload[64 + 64];
#define BUILT_TEST(N, PITCH) \\
CESTER_TEST(built_##N, spu_tests, \\
    uint8_t sample[64]; \\
    for (int i = 0; i < 4; i++) \\
        spu_adpcm_edge_block(sample, i, ((N) << 4) | 5, i == 0 ? 0x04 : (i == 3 ? 0x03 : 0x00), kRamp); \\
    run_voice1_with_sample(sample, (PITCH)); \\
    SPU_ADPCM_EDGE_ASSERT_GOLDEN(rough_##N); \\
)
#define SPU_ASSERT_GOLDEN(name) cester_assert_int_eq(0, spu_compare_golden(#name, s_capture, name))

CESTER_TEST(plain, spu_tests,
    run_voice1_with_sample(kWave, 0x1000);  // keyed as it stands
    SPU_ASSERT_GOLDEN(wave);
    SPU_KEY_OFF_LOW = 0xffff;
    spu_voice1_keyon(SPU_UPLOAD_ADDR, 0x0800u);
    spu_busy_wait(15000000);
    SPU_ASSERT_GOLDEN(wave_long_after);
)
CESTER_MAYBE_TEST(twice, spu_tests, run_voice1_with_sample(kWave, 0x1400); SPU_ASSERT_GOLDEN(wave_fast);
                  run_voice1_with_sample(kWave, 0x1000); SPU_ASSERT_GOLDEN(wave);)
BUILT_TEST(3, 0x1000)
CESTER_TEST(called, spu_tests,
    uint8_t sample[64];
    spu_adpcm_edge_block(sample, 0, 0x03, 0x00, kOdd);
    spu_adpcm_edge_block(sample, 2, (1 << 4) | 2, 0x03, kOdd);
    spu_adpcm_edge_block(sample, 1, 0x04, 0x04, kRamp);
    spu_adpcm_edge_run_capture_keep_on(sample, 0x1000);
    if (spu_capture_is_silent()) spu_wait();
    SPU_ADPCM_EDGE_ASSERT_GOLDEN(later);
)
CESTER_TEST(once, spu_tests, run_voice1_with_sample(kOnce, 0x1000); SPU_ASSERT_GOLDEN(once);)
CESTER_TEST(other, spu_tests, run_two_voices(kWave, 0x400, kOnce, 0x1000, 1); SPU_PITCH_EDGE_ASSERT_GOLDEN(two);)
CESTER_TEST(nowhere, spu_tests, run_voice1_with_sample(kWave, 0x1000); run_voice1_with_sample(kNowhere, 0x1000);
            SPU_ASSERT_GOLDEN(strange);)
CESTER_TEST(no_capture, spu_tests,
    for (int shift = 15; shift <= 16; shift++) { run_voice1_with_sample(kWave, shift); }
)
"""


class Reader(unittest.TestCase):
    def test_an_expression_is_read_as_the_compiler_reads_it(self):
        self.assertEqual([spu_verify.value(text) for text in ("0x10", " 12 ", "0x0800u", "((3) << 4) | 5", "1 << 4 | 2",
                                                               "1 == 1 ? 7 : 9", "2 == 1 << 1", "(0x0000)")],
                         [16, 12, 0x800, 0x35, 0x12, 7, 1, 0])
        self.assertEqual([spu_verify.value("i == 0 ? 0x04 : (i == 3 ? 0x03 : 0x00)", {"i": number})
                          for number in range(4)], [4, 0, 0, 3])
        self.assertEqual(spu_verify.value("0 ? 1 : 0 ? 2 : 3"), 3)

    def test_an_expression_of_anything_else_is_refused(self):
        for text in ("1 + 2", "i", "(1", "1 2", "1 ? 2", "", "0x", "3 |", "sizeof(x)"):
            with self.assertRaisesRegex(ValueError, "does not know"):
                spu_verify.value(text)

    def test_a_calls_arguments_part_at_the_commas_outside_brackets(self):
        self.assertEqual(spu_verify.parts("a, f(b, c), (d ? e : g(h, i)) , j"),
                         ["a", "f(b, c)", "(d ? e : g(h, i))", "j"])
        self.assertEqual(spu_verify.parts("a,b,(c,d)"), ["a", "b", "(c,d)"])
        self.assertEqual((spu_verify.closing("f(a(b)c)d)", 1), spu_verify.closing("((x))", 1)), (7, 3))
        with self.assertRaisesRegex(ValueError, "never close"):
            spu_verify.closing("f(a(b)", 1)

    def sources(self, text=SOURCES, more=None):
        folder = Path(tempfile.mkdtemp(prefix="suite-"))
        self.addCleanup(shutil.rmtree, folder)
        (folder / "b.c").write_text(text)
        for name, held in (more or {}).items():
            (folder / name).write_text(held)
        return folder

    def test_the_sources_are_joined_with_comments_gone_and_the_macros_that_write_a_test_written_out(self):
        text = spu_verify.source(self.sources(more={"a.c": "// first\nint a; /* gone */ int b;\n", "c.h": "int no;"}))
        self.assertTrue(text.startswith("\nint a;   int b;\n"))
        for gone in ("comment", "keyed as it stands", "#define", "BUILT_TEST", "int no", "first"):
            self.assertNotIn(gone, text)
        self.assertIn("CESTER_TEST(built_3, spu_tests,", text)
        self.assertIn("spu_adpcm_edge_block(sample, i, ((3) << 4) | 5, i == 0 ? 0x04 : (i == 3 ? 0x03 : 0x00), kRamp);",
                      text)
        self.assertIn("run_voice1_with_sample(sample, (0x1000));", text)
        self.assertTrue(re.search(r"SPU_ADPCM_EDGE_ASSERT_GOLDEN\(rough_3\);\s*\)\nCESTER_TEST\(called,", text))
        self.assertEqual(text.count("CESTER_TEST(") + text.count("CESTER_MAYBE_TEST("), 8)

    def test_the_arrays_of_bytes_are_read_by_name(self):
        named = spu_verify.arrays(spu_verify.source(self.sources()))
        self.assertEqual(named, {"kWave": WAVE, "kOnce": ONCE, "kRamp": RAMP, "kOdd": ODD})

    def test_a_capture_is_keyed_with_the_body_and_the_pitch_of_the_voice_checked_against_it(self):
        self.assertEqual(spu_verify.keyed(spu_verify.source(self.sources())), {
            "wave": (WAVE, 0x1000), "wave_long_after": (WAVE, 0x800), "wave_fast": (WAVE, 0x1400),
            "rough_3": (ROUGH, 0x1000), "later": (LATER + bytes(16), 0x1000), "once": (ONCE, 0x1000), "two": None,
            "strange": None})

    def test_a_capture_keyed_two_ways_and_a_loop_of_another_form_are_refused(self):
        for text, why in (
                ("CESTER_TEST(a, s, run_voice1_with_sample(kWave, 1); SPU_ASSERT_GOLDEN(x);)\n"
                 "CESTER_TEST(b, s, run_voice1_with_sample(kWave, 2); SPU_ASSERT_GOLDEN(x);)",
                 "key the capture x apart"),
                ("CESTER_TEST(a, s, for (int i = 0; i <= 3; i++) spu_adpcm_edge_block(sample, i, 0, 0, kRamp);\n"
                 "run_voice1_with_sample(sample, 1); SPU_ASSERT_GOLDEN(x);)", "a loop the reader does not know"),
                ("CESTER_TEST(a, s, for (int i = 0; i < 3; i++) { spu_adpcm_edge_block(sample, i, 0, 0, kRamp); }\n"
                 "run_voice1_with_sample(sample, 1); SPU_ASSERT_GOLDEN(x);)", "a loop the reader does not know"),
                ("CESTER_TEST(a, s, for (int i = 0; i < 3; i++){spu_adpcm_edge_block(sample, i, 0, 0, kRamp);}\n"
                 "run_voice1_with_sample(sample, 1); SPU_ASSERT_GOLDEN(x);)", "a loop the reader does not know"),
                ("CESTER_TEST(a, s, for (int i = 0; i < 2; i++) spu_adpcm_edge_block(sample, i, 0, 0, kRamp);\n"
                 "spu_adpcm_edge_block(sample, i, 0, 0, kRamp); SPU_ASSERT_GOLDEN(x);)", "does not know: i"),
                ("CESTER_TEST(a, s, spu_adpcm_edge_block(sample, 0, 0, 0, kNowhere); SPU_ASSERT_GOLDEN(x);)",
                 "do not name: kNowhere"),
                ("CESTER_TEST(a, s, run_voice1_with_sample(kWave, 1 + 1); SPU_ASSERT_GOLDEN(x);)", "does not know")):
            with self.assertRaisesRegex(ValueError, why):
                spu_verify.keyed(table("kWave", WAVE) + table("kRamp", RAMP) + text)

    def test_a_loop_counts_only_the_call_right_after_it(self):
        text = table("kRamp", RAMP) + table("kOdd", ODD) + """CESTER_TEST(a, s,
            for (int i = 1; i < 3; i++) spu_adpcm_edge_block(sample, i, 0x04, i == 2 ? 3 : 4, kRamp);
            spu_adpcm_edge_block(sample, 0, 0x03, 0, kOdd);
            for (int i = 0; i < 9; i++) s_ref[i] = s_capture[i];
            spu_adpcm_edge_block(sample, 3, 0x02, 0, kOdd);
            run_voice1_with_sample(sample, 0x2000); SPU_ASSERT_GOLDEN(x);)"""
        self.assertEqual(spu_verify.keyed(text), {"x": (body((0x03, 0, ODD), (0x04, 4, RAMP), (0x04, 3, RAMP),
                                                             (0x02, 0, ODD)), 0x2000)})

    def test_a_capture_is_its_lead_in_and_one_period_as_its_header_counts_them(self):
        folder = self.sources()
        (folder / "x.test.pcm").write_bytes(written([5, -6, 7, -8, 0x7FFF, -0x8000], period=2))
        self.assertEqual(spu_verify.capture(folder / "x.test.pcm"), [5, -6, 7, -8, 0x7FFF, -0x8000])
        (folder / "wide.test.pcm").write_bytes(struct.pack("<4s4I2h", b"PCMT", 20, 2, 2, 99, 3, -4))
        self.assertEqual(spu_verify.capture(folder / "wide.test.pcm"), [3, -4])
        good = written([1, 2, 3], period=1)
        for bad in (b"", good[:15], good[:16], b"PCMX" + good[4:], good + b"\0\0", good[:-2],
                    good[:4] + bytes([8]) + good[5:], struct.pack("<4s3I", b"PCMT", 16, 3, 3) + bytes(6),
                    struct.pack("<4s3I", b"PCMT", 16, 3, 2) + bytes(5), struct.pack("<4s3I", b"PCMT", 16, 0, 0)):
            (folder / "x.test.pcm").write_bytes(bad)
            with self.assertRaisesRegex(ValueError, "x.test.pcm is no capture"):
                spu_verify.capture(folder / "x.test.pcm")


def written(samples, period=28):
    """a capture's file: its header, and the samples as its lead-in and one period"""
    return struct.pack(f"<4s3I{len(samples)}h", b"PCMT", 16, 2 * (len(samples) - period), 2 * period, *samples)


def ring(held, pitch, first, before=(0, 0), kept=512, levels=None):
    """the head of the ring of 512 a console would leave of a voice whose
    first frame stood so many frames into it, or before it: silence up to
    that frame, the voice at the levels given or else at none for two
    frames, at 0x3800, 0x7000 and 0x7FFF and then at 0x3FFF, and the SPU
    come round to the ring's first place by the time it is read"""
    count = 513 - min(first, 0)
    levels = levels or [(0, 0, 0x3800, 0x7000, 0x7FFF)[frame] if frame < 5 else 0x3FFF for frame in range(count)]
    frames = [spu.levelled(sample, level) for sample, level in zip(spu.voice(held, pitch, count, before), levels)]
    out = [0] * 512
    for at in range(513):
        out[at % 512] = frames[at - first] if at >= first else 0
    return out[:kept]


class Check(unittest.TestCase):
    def folder(self, captures, text=SOURCES):
        made = Path(tempfile.mkdtemp(prefix="suite-"))
        self.addCleanup(shutil.rmtree, made)
        (made / "suite.c").write_text(text)
        for name, samples in captures.items():
            (made / f"{name}.test.pcm").write_bytes(written(samples, min(28, len(samples))))
        return made

    def captures(self):
        """a capture of each kind: from a key-on at three pitches and three places of the ring, of a loop that
        goes back past its first block, of a voice that ends, taken long after a key-on, silent, and of a body
        whose first block is filtered, keyed as the voice had last decoded the end of a word of its loop"""
        stood = taken(ROUGH, 400)
        self.assertEqual(stood[112:224], stood[224:336])
        return {"wave": ring(WAVE, 0x1000, 7, kept=200), "wave_fast": ring(WAVE, 0x1400, 5, kept=150),
                "later": ring(LATER, 0x1000, 9, kept=130), "once": ring(ONCE, 0x1000, 7, kept=60),
                "wave_long_after": ring(WAVE, 0x800, -0x4321, kept=120),
                "rough_3": ring(ROUGH, 0x1000, 6, (stood[151], stood[150]), kept=140)}

    def test_a_capture_is_the_model_s_at_the_place_its_first_frame_stands(self):
        results = {held.name: held for held in spu_verify.check(self.folder(self.captures()))}
        self.assertEqual([name for name, held in results.items() if held.why or held.fit.off], [])
        self.assertEqual({name: held.fit.first for name, held in results.items()},
                         {"wave": 7, "wave_fast": 5, "later": 9, "once": 7, "wave_long_after": -0x4000 - 0x321 % 224,
                          "rough_3": 6})
        self.assertEqual({name: held.pitch for name, held in results.items()},
                         {"wave": 0x1000, "wave_fast": 0x1400, "later": 0x1000, "once": 0x1000,
                          "wave_long_after": 0x800, "rough_3": 0x1000})
        stood, rough = taken(ROUGH, 400), results["rough_3"].fit
        self.assertEqual((rough.before, rough.where[0], {(stood[place], stood[place - 1]) for place in rough.where}),
                         ((stood[151], stood[150]), 151, {rough.before}))
        self.assertEqual({held.fit.before for name, held in results.items() if name != "rough_3"}, {(0, 0)})
        self.assertEqual({held.fit.where for name, held in results.items() if name != "rough_3"}, {()})

    def test_a_first_frame_is_looked_for_in_the_first_sixteen_places_of_the_ring(self):
        for first in (0, 15):
            (held,) = spu_verify.check(self.folder({"wave": ring(WAVE, 0x1000, first, kept=200)}))
            self.assertEqual((held.fit.off, held.fit.first), ([], first))
        results = spu_verify.check(self.folder({"wave": ring(WAVE, 0x1000, 0, kept=200)}))
        lines, failed = spu_verify.report(results, each=True)
        self.assertEqual((lines[0], lines[2], failed), (
            " wave at 0x1000, 200 kept: its first frame 0 frames into the ring",
            " 1 from a key-on, the first frame so many frames into the ring: 0 in 1; 0 taken long after its key-on; "
            "0 silent", 0))
        (held,) = spu_verify.check(self.folder({"wave": ring(WAVE, 0x1000, 16, kept=200)}))
        self.assertTrue(held.fit.off)

    def test_numbers_are_listed_in_their_order_a_run_of_three_or_more_by_its_ends(self):
        self.assertEqual(spu_verify.listed({12, 0, 1, 2, 5, 6, 7, 9, 11}), "0 to 2, 5 to 7, 9, 11, 12")
        self.assertEqual((spu_verify.listed({0x1000, 0x800}, hex), spu_verify.listed(set())), ("0x800, 0x1000", ""))

    def test_what_a_capture_reaches_is_told_by_the_frames_it_keeps(self):
        results = {held.name: held.reach for held in spu_verify.check(self.folder(self.captures()))}
        self.assertEqual(results["wave"], spu_verify.Reach({0, 1, 2}, {2, 3, 4}, {0, 3, 6}, {0},
                                                           {spu_verify.KEY_ON, spu_verify.JUMP}))
        self.assertEqual(results["wave_fast"].indices, {0, 0x40, 0x80, 0xC0})
        self.assertEqual(results["later"], spu_verify.Reach({0, 1}, {2, 3, 4}, {0, 3, 4}, {0},
                                                            {spu_verify.KEY_ON, spu_verify.JUMP, spu_verify.MOVED}))
        self.assertEqual(results["once"], spu_verify.Reach({0, 1}, {4}, {1, 4}, {0},
                                                           {spu_verify.KEY_ON, spu_verify.ENDS}))
        self.assertEqual(results["wave_long_after"], spu_verify.Reach({0, 1}, {2, 4}, {0, 3, 6}, {0, 0x80},
                                                                      {spu_verify.JUMP}))
        self.assertEqual(results["rough_3"].edges, {spu_verify.KEY_ON, spu_verify.JUMP})
        short = {held.name: held.reach for held in spu_verify.check(self.folder(
            {"wave": ring(WAVE, 0x1000, 7, kept=100), "once": ring(ONCE, 0x1000, 7, kept=52)}))}
        self.assertEqual((short["wave"].edges, short["wave"].filters, short["once"].edges),
                         ({spu_verify.KEY_ON, spu_verify.JUMP}, {0, 1, 2}, {spu_verify.KEY_ON}))

    def test_a_frame_past_a_loop_s_first_lap_has_come_to_a_block_of_the_loop(self):
        """Three blocks go round after a first; the frames of twenty samples kept long after the key-on, and
        the one a lap of the ring on, are all drawn from the third of the four."""
        looped = body((0x03, 0, ODD), (0x04, 4, RAMP), (0x12, 0, ODD), (0x21, 3, RAMP))
        late = spu_verify.Fit([], -(112 + 84 * 200 + 28), (0, 0), ())
        self.assertEqual(spu_verify.reached([1] * 20, looped, 0x1000, (0x000F, 0x1FC0), late),
                         spu_verify.Reach({1}, {2}, {0}, {0}, {spu_verify.JUMP, spu_verify.MOVED}))

    def test_a_capture_s_voice_is_keyed_at_the_envelope_words_the_suite_s_key_on_writes(self):
        text = spu_verify.source(self.folder({}))
        self.assertEqual(spu_verify.words(text), (0x000F, 0x1FC0))
        self.assertEqual(spu.heard(body((0x04, 7, RAMP)), 0x1000, *spu_verify.words(text), 8),
                         [0, 0, 334, 891, 1273, 764, 587, -720])
        for old, new, why in (("adsrHi = 0x1fc0", "adsrHi = 1 + 2", "does not know: 1 \\+ 2"),
                              ("adsrHi = 0x1fc0;", "", "writes adsrHi 0 times, where the reader takes it once"),
                              ("adsrLo = 0x000f;", "adsrLo = 1; SPU_VOICES[1].adsrLo = 2;", "writes adsrLo 2 times"),
                              ("{\n    spu_voice1_keyon", "{\n    other", "run_voice1_with_sample keys its voice "
                                                                        "other than through spu_voice1_keyon"),
                              ("static void run_voice1", "static void ran_voice1", "define run_voice1_with_sample 0"),
                              ("static uint8_t", f"{KEYS}static uint8_t", "define run_voice1_with_sample 2 times")):
            with self.subTest(old=old), self.assertRaisesRegex(ValueError, why):
                spu_verify.words(text.replace(old, new, 1))

    def test_a_capture_is_levelled_by_the_envelope_words_its_suite_keys_it_at(self):
        slower = SOURCES.replace("adsrLo = 0x000f;", "adsrLo = 0x0c0f;")
        levels = spu.envelope(0x0C0F, 0x1FC0, 513)
        self.assertEqual(levels[:6], [0, 0, 0x700, 0xE00, 0x1500, 0x1C00])
        for text, adsr, off in ((slower, (0x0C0F, 0x1FC0), False), (SOURCES, (0x000F, 0x1FC0), True)):
            (held,) = spu_verify.check(self.folder({"wave": ring(WAVE, 0x1000, 7, kept=200, levels=levels)}, text))
            self.assertEqual((held.adsr, bool(held.fit.off)), (adsr, off))
        falling = SOURCES.replace("adsrHi = 0x1fc0;", "adsrHi = 0x4000;")
        levels = spu.envelope(0x000F, 0x4000, 513)
        self.assertEqual(levels[:8], [0, 0, 0x3800, 0x7000, 0x7FFF, 0x3FFF, 0, 0])
        (held,) = spu_verify.check(self.folder({"wave": ring(WAVE, 0x1000, 7, kept=200, levels=levels)}, falling))
        self.assertEqual((held.fit.off, held.reach),
                         ([], spu_verify.Reach({0}, {4}, {6}, {0}, {spu_verify.KEY_ON})))
        self.assertEqual(spu_verify.reached(held.kept, WAVE, 0x1000, (0x000F, 0x1FC0), held.fit),
                         spu_verify.Reach({0, 1, 2}, {2, 3, 4}, {0, 3, 6}, {0}, {spu_verify.KEY_ON, spu_verify.JUMP}))

    def test_a_silent_capture_reaches_nothing(self):
        quiet = table("kNone", body((0, 6, NONE), (0, 3, NONE))) + KEYS + \
            "CESTER_TEST(a, s, run_voice1_with_sample(kNone, 0x1000); SPU_ASSERT_GOLDEN(quiet);)"
        (held,) = spu_verify.check(self.folder({"quiet": [0]}, quiet))
        self.assertEqual((held.fit.off, held.reach),
                         ([], spu_verify.Reach(set(), set(), set(), set(), {spu_verify.SILENT})))

    def test_the_run_s_lines_count_what_was_compared_and_reached(self):
        captures = self.captures()
        lines, failed = spu_verify.report(spu_verify.check(self.folder(captures)))
        sounding = sum(sum(map(bool, kept)) for kept in captures.values())
        self.assertEqual((lines, failed), ([
            f"6 of 6 captures are the model's in every sample: 800 samples, {sounding} of them not silent",
            " 5 from a key-on, the first frame so many frames into the ring: 7 in 2, 5 in 1, 6 in 1, 9 in 1; 1 taken "
            "long after its key-on; 0 silent",
            " keyed at the envelope words 0xf and 0x1fc0, a voice's level none for 2 frames, 0x3800, 0x7000, 0x7fff "
            "and 0x3fff from frame 5 on",
            " pitches 0x800, 0x1000, 0x1400; 4 of the interpolator's 256 indices, 16 of its 512 words",
            " filters 0 to 3; shifts 2 to 5; flags 0, 1, 3, 4, 6",
            " a loop's jump in 5, a jump past the first block in 1; an end without repeat in 1",
            " two samples carried into the key-on in 1, the last two of a word of four of the body's own loop in 1",
        ], 0))
        each, _ = spu_verify.report(spu_verify.check(self.folder(captures)), each=True)
        stood = taken(ROUGH, 400)
        self.assertEqual(each[:6], [
            " later at 0x1000, 130 kept: its first frame 9 frames into the ring",
            " once at 0x1000, 60 kept: its first frame 7 frames into the ring",
            f" rough_3 at 0x1000, 140 kept: its first frame 6 frames into the ring, {stood[150]} and {stood[151]} "
            "carried into the key-on, the samples 150 and 151 on from its body's first",
            " wave at 0x1000, 200 kept: its first frame 7 frames into the ring",
            " wave_fast at 0x1400, 150 kept: its first frame 5 frames into the ring",
            " wave_long_after at 0x800, 120 kept: taken long after its key-on"])
        self.assertEqual(each[6:], lines)

    def test_two_samples_carried_in_from_the_middle_of_a_word_are_found_and_counted_apart(self):
        stood = taken(ROUGH, 400)
        results = spu_verify.check(self.folder({"rough_3": ring(ROUGH, 0x1000, 7, (stood[146], stood[145]), kept=140)}))
        self.assertEqual((results[0].fit.off, results[0].fit.before, results[0].fit.where[0]),
                         ([], (stood[146], stood[145]), 146))
        self.assertEqual({place % 4 for place in results[0].fit.where}, {2})
        self.assertEqual(spu_verify.report(results)[0][-1], " two samples carried into the key-on in 1, the last two "
                         "of a word of four of the body's own loop in 0")

    def test_the_two_samples_a_key_on_may_find_are_every_two_running_of_the_loop_until_it_comes_round(self):
        stood = taken(ROUGH, 400)
        pairs = spu_verify.carried(ROUGH)
        self.assertEqual(sum(map(len, pairs.values())), 223)
        self.assertEqual(stood[110:112], stood[222:224])
        self.assertEqual(pairs[(stood[151], stood[150])][0], 151)
        self.assertEqual((pairs[(stood[1], stood[0])], pairs[(stood[223], stood[222])][::2]), ([1], [111, 223]))
        self.assertEqual([spu_verify.carried(held) for held in (WAVE, ONCE, body((0x54, 7, RAMP)))], [{}, {}, {}])
        self.assertEqual(spu_verify.carried(body((0x1C, 7, ONES)))[(1, 1)][:3], [1, 2, 3])
        moved = body((0x35, 0, RAMP), (0x35, 4, ODD), (0x35, 3, RAMP))
        stood = taken(moved, 84 + 56 * 8)
        ends = [tuple(stood[84 + 56 * lap - 2:84 + 56 * lap]) for lap in range(9)]
        laps = next(lap for lap in range(1, 9) if ends[lap] in ends[:lap])
        self.assertEqual(sum(map(len, spu_verify.carried(moved).values())), 84 + 56 * laps - 1)
        with mock.patch.object(spu_verify, "LAPS", 0), self.assertRaisesRegex(RuntimeError, "has not come round"):
            spu_verify.carried(ROUGH)

    def test_a_sample_that_is_not_the_model_s_is_named_with_its_capture(self):
        captures = self.captures()
        told = captures["wave"][50]
        captures["wave"][50] += 1
        captures["once"][0] = 1
        captures["later"] = [0] * 20 + captures["later"][:-20]
        results = {held.name: held for held in spu_verify.check(self.folder(captures))}
        self.assertEqual({name: held.fit.off[:1] for name, held in results.items() if held.fit.off and name != "later"},
                         {"wave": [(50, told)], "once": [(0, 0)]})
        self.assertEqual((results["wave"].reach, results["wave"].fit.first, len(results["once"].fit.off)), (None, 7, 1))
        self.assertGreater(len(results["later"].fit.off), 50)
        lines, failed = spu_verify.report(results.values())
        self.assertEqual(failed, 3)
        self.assertIn(f"wave: 1 of 200 samples differ where the model fits best, the first of them sample 50: the "
                      f"capture's {told + 1}, the model's {told}", lines)
        self.assertIn("3 of 6 captures are the model's in every sample: 410 samples", lines[3])

    def test_a_voice_keyed_at_another_pitch_or_from_a_still_filter_is_not_the_capture_s(self):
        captures = self.captures()
        for name, pitch in (("wave", 0x1001), ("wave_fast", 0x1300), ("wave_long_after", 0x801)):
            with mock.patch.dict(spu_verify.__dict__, {"keyed": lambda text, name=name, pitch=pitch:
                                                       {name: (WAVE, pitch)}}):
                results = {held.name: held for held in spu_verify.check(self.folder(captures))}
            self.assertTrue(results[name].fit.off, name)
        with mock.patch.object(spu_verify, "carried", return_value={}):
            (rough,) = [held for held in spu_verify.check(self.folder(captures)) if held.name == "rough_3"]
        self.assertGreater(len(rough.fit.off), 20)

    def test_a_capture_no_test_keys_and_one_that_is_none_are_named_and_the_rest_still_run(self):
        made = self.folder({**self.captures(), "stray": [0, 1, 2], "two": [0, 0]})
        (made / "torn.test.pcm").write_bytes(b"PCMT")
        results = {held.name: held for held in spu_verify.check(made)}
        self.assertEqual({name: held.why for name, held in results.items() if held.why},
                         {"stray": "stray is a capture of no voice the reader sees keyed",
                          "two": "two is a capture of no voice the reader sees keyed",
                          "torn": "torn.test.pcm is no capture: its header does not count what it keeps"})
        lines, failed = spu_verify.report(results.values())
        self.assertEqual((failed, lines[3][:15]), (3, "6 of 9 captures"))

    def test_the_tool_exits_on_a_capture_that_differs_and_on_a_checkout_it_will_not_read(self):
        captures = self.captures()
        made = self.folder(captures)
        envelope = mock.patch.multiple(spu_verify, envelopes=mock.DEFAULT, timed=mock.DEFAULT, stepping=mock.DEFAULT,
                                       timelines=mock.Mock(return_value=(["the envelope's line"], True)),
                                       scenario=mock.Mock(return_value=("two voices' line", True)))
        with mock.patch.object(spu_verify, "pinned", return_value=made) as asked, envelope, \
                contextlib.redirect_stdout(io.StringIO()) as said:
            spu_verify.main(["--checkout", "/somewhere"])
        asked.assert_called_once_with(Path("/somewhere"))
        self.assertEqual(said.getvalue().splitlines()[:2] + said.getvalue().splitlines()[-2:],
                         [f"nugget at {spu_verify.NUGGET_COMMIT[:9]}, tests/spu/spu:",
                          "6 of 6 captures are the model's in every sample: 800 samples, "
                          f"{sum(sum(map(bool, kept)) for kept in captures.values())} of them not silent",
                          "the envelope's line", "two voices' line"])
        self.assertEqual(len(said.getvalue().splitlines()), 10)
        with mock.patch.object(spu_verify, "pinned", return_value=made) as asked, envelope, \
                mock.patch.object(sys, "argv", ["spu_verify.py", "--each"]), \
                contextlib.redirect_stdout(io.StringIO()) as said:
            spu_verify.main()
        asked.assert_called_once_with(NUGGET)
        self.assertEqual(len(said.getvalue().splitlines()), 16)
        captures["once"][30] ^= 1
        with mock.patch.object(spu_verify, "pinned", return_value=self.folder(captures)), envelope, \
                contextlib.redirect_stdout(io.StringIO()) as said, self.assertRaises(SystemExit) as left:
            spu_verify.main([])
        self.assertEqual(left.exception.code, "1 captures differ from the model or would not be read")
        self.assertIn("once: 1 of 60 samples differ", said.getvalue())
        with mock.patch.object(spu_verify, "pinned", side_effect=RuntimeError("no checkout there")), \
                self.assertRaises(SystemExit) as left:
            spu_verify.main([])
        self.assertEqual(left.exception.code, "no checkout there")
        loop = "CESTER_TEST(a, s, for (;;) run_voice1_with_sample(kWave, 1); SPU_ASSERT_GOLDEN(x);)"
        with mock.patch.object(spu_verify, "pinned", return_value=self.folder({}, loop)), \
                self.assertRaises(SystemExit) as left:
            spu_verify.main([])
        self.assertIn("a loop the reader does not know", left.exception.code)


class Pinned(unittest.TestCase):
    """the captures are the pinned revision's own or the check does not run"""

    def checkout(self):
        made = Path(tempfile.mkdtemp(prefix="pin-"))
        self.addCleanup(shutil.rmtree, made, ignore_errors=True)
        (made / spu_verify.SUITE).mkdir(parents=True)
        (made / spu_verify.SUITE / "suite.c").write_text("int a;\n")
        (made / "other.c").write_text("int b;\n")
        (made / ".gitignore").write_text("*.o\n")
        git = ["git", "-C", str(made)]
        subprocess.run([*git, "init", "-q"], check=True)
        for key, held in (("user.name", "t"), ("user.email", "t@t"), ("commit.gpgsign", "false"),
                          ("core.hooksPath", os.devnull)):
            subprocess.run([*git, "config", key, held], check=True)
        subprocess.run([*git, "add", "-A"], check=True)
        subprocess.run([*git, "commit", "-q", "-m", "one"], check=True)
        head = subprocess.run([*git, "rev-parse", "HEAD"], check=True, stdout=subprocess.PIPE, text=True).stdout.strip()
        return made, head

    def test_a_clean_checkout_at_the_pin_gives_the_suite_s_folder(self):
        made, head = self.checkout()
        (made / "other.c").write_text("int changed;\n")
        with mock.patch.object(spu_verify, "NUGGET_COMMIT", head):
            self.assertEqual(spu_verify.pinned(made), made / "tests/spu/spu")

    def test_a_checkout_off_the_pin_is_refused_naming_both_revisions(self):
        made, head = self.checkout()
        with mock.patch.object(spu_verify, "NUGGET_COMMIT", "f" * 40), \
                self.assertRaisesRegex(RuntimeError, f"at {head[:9]} but.*pinned to fffffffff"):
            spu_verify.pinned(made)

    def test_a_change_in_the_suite_s_folder_is_refused(self):
        for change in (lambda at: (at / "suite.c").write_text("int c;\n"), lambda at: (at / "suite.c").unlink(),
                       lambda at: (at / "new.test.pcm").write_bytes(b"PCMT"),
                       lambda at: (at / "built.o").write_text("")):
            made, head = self.checkout()
            change(made / spu_verify.SUITE)
            with mock.patch.object(spu_verify, "NUGGET_COMMIT", head), \
                    self.assertRaisesRegex(RuntimeError, r"(?s)local changes under tests/spu/spu.*tests/spu/spu/"):
                spu_verify.pinned(made)

    def test_a_directory_that_is_no_checkout_and_one_with_no_commit_are_refused(self):
        bare = Path(tempfile.mkdtemp(prefix="pin-"))
        self.addCleanup(shutil.rmtree, bare, ignore_errors=True)
        made, _ = self.checkout()
        for root in (bare, bare / "missing", made / "tests"):
            with self.assertRaisesRegex(RuntimeError, "no git checkout of nugget at .*clone https://github.com/"):
                spu_verify.pinned(root)
        subprocess.run(["git", "-C", str(bare), "init", "-q"], check=True)
        with self.assertRaisesRegex(RuntimeError, "no commit checked out"):
            spu_verify.pinned(bare)


class Captures(unittest.TestCase):
    @needs_nugget
    def test_the_model_has_every_sample_of_every_capture_at_the_pinned_revision(self):
        results = spu_verify.check(spu_verify.pinned(NUGGET))
        self.assertEqual([held.why or held.name for held in results if held.why or held.fit.off], [])
        self.assertEqual((len(results), sum(len(held.kept) for held in results)), (31, 4128))
        self.assertEqual({held.pitch for held in results}, {0x800, 0x1000, 0x1300, 0x1400, 0x1500, 0x2000, 0x3000})
        self.assertEqual(sorted(held.fit.before for held in results if held.fit.where),
                         [(-13615, -12648), (-10858, -7170), (-1186, -3176), (4804, 7936)])
        self.assertTrue(all(place % 4 == 3 for held in results for place in held.fit.where))
        self.assertEqual(sorted(held.fit.first for held in results if held.fit.first), [-16397] + [6] * 3 + [7] * 26)
        self.assertEqual(set().union(*(held.reach.indices for held in results)), set(range(0, 256, 16)))
        self.assertEqual(spu_verify.report(results), ([
            "31 of 31 captures are the model's in every sample: 4,128 samples, 3,762 of them not silent",
            " 29 from a key-on, the first frame so many frames into the ring: 7 in 26, 6 in 3; 1 taken long after its "
            "key-on; 1 silent",
            " keyed at the envelope words 0xf and 0x1fc0, a voice's level none for 2 frames, 0x3800, 0x7000, 0x7fff "
            "and 0x3fff from frame 5 on",
            " pitches 0x800, 0x1000, 0x1300, 0x1400, 0x1500, 0x2000, 0x3000; 16 of the interpolator's 256 indices, 64 "
            "of its 512 words",
            " filters 0 to 7, 15; shifts 0 to 15; flags 0 to 4, 6",
            " a loop's jump in 29, a jump past the first block in 1; an end without repeat in 1",
            " two samples carried into the key-on in 4, the last two of a word of four of the body's own loop in 4",
        ], 0))


if __name__ == "__main__":
    unittest.main()
