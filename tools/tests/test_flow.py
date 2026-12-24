"""The pass that reads what a compiled function hands its calls, over code
assembled by hand: stdlib only, no disc."""

import struct
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

from oddmap import flow  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from oddmap.flow import MANY, TOP, lit  # noqa: E402
from synthetic import JR_RA, NOP, addiu, addu, jal, j, lbu, lh, lhu, lui, lw, ori, sh, sw  # noqa: E402

LOAD = 0x80100000
CALLED, OTHER, TABLE = 0x80020000, 0x80030000, 0x80108000
ZERO, AT, V0, V1, A0, A1, A2, A3, T0, T1, T2, S0, S1, SP = 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 16, 17, 29


def special(fn, rd=0, rs=0, rt=0, shift=0): return rs << 21 | rt << 16 | rd << 11 | shift << 6 | fn
def immediate(code, rt, rs, value): return code << 26 | rs << 21 | rt << 16 | value & 0xFFFF
def beq(rs, rt, words): return immediate(4, rt, rs, words)
def bne(rs, rt, words): return immediate(5, rt, rs, words)
def sll(rd, rt, shift): return special(0, rd, 0, rt, shift)
def sra(rd, rt, shift): return special(3, rd, 0, rt, shift)
def move(rd, rs): return addu(rd, rs, ZERO)


def passed(*words, data=b""):
    """(the pass over a function assembled at LOAD, with data after its
    return, the addresses of its calls in their order)"""
    code = struct.pack(f"<{len(words) + 2}I", *words, JR_RA, NOP)
    made = flow.run(Image(code + data, LOAD), LOAD, LOAD + 4 * len(words))
    return made, sorted(made.calls)


def handed(made, site, count=4):
    return [flow.text(flow.argument(made.calls[site][1], k)) for k in range(count)]


class Values(unittest.TestCase):
    def test_two_paths_leave_a_value_one_of_the_few_they_carry(self):
        self.assertEqual(flow.join(lit(5), lit(5)), lit(5))
        both = flow.join(lit(5), lit(7))
        self.assertEqual(both, ("one", frozenset({lit(5), lit(7)})))
        self.assertEqual(flow.join(both, lit(7)), both)
        self.assertEqual(flow.join(both, ("arg", 1)), ("one", frozenset({lit(5), lit(7), ("arg", 1)})))
        self.assertEqual(flow.join(lit(5), TOP), ("one", frozenset({lit(5), TOP})))

    def test_more_values_than_a_few_are_many_and_stay_so(self):
        self.assertEqual((flow.FEW, flow.DEEP, flow.JOINT), (16, 6, 16))
        held = lit(0)
        for n in range(1, flow.FEW):
            held = flow.join(held, lit(n))
        self.assertEqual(len(held[1]), flow.FEW)
        self.assertEqual(flow.join(held, lit(flow.FEW)), MANY)
        self.assertEqual(flow.join(MANY, lit(1)), MANY)
        self.assertEqual(flow.join(lit(1), MANY), MANY)
        self.assertEqual(flow.join(MANY, MANY), MANY)

    def test_arithmetic_is_worked_out_over_numbers(self):
        for name, a, b, want in [
            ("+", 5, 0xFFFFFFFF, 4), ("-", 5, 7, 0xFFFFFFFE), ("&", 0xF0F0, 0xFF00, 0xF000), ("|", 0xF0, 0x0F, 0xFF),
            ("^", 0xFF, 0x0F, 0xF0), ("nor", 0xFFFF0000, 0xFF00, 0xFF), ("<<", 0x80000001, 4, 0x10),
            (">>>", 0x80000000, 31, 1), (">>", 0x80000000, 31, 0xFFFFFFFF), ("<", 0xFFFFFFFF, 0, 1),
            ("<u", 0xFFFFFFFF, 0, 0), ("*", 0xFFFFFFFE, 3, 0xFFFFFFFA), ("*hi", 0xFFFFFFFE, 3, 0xFFFFFFFF),
            ("*u", 0xFFFFFFFE, 3, 0xFFFFFFFA), ("*uhi", 0xFFFFFFFE, 3, 2), ("*hi", 0x30000, 0x55555556, 0x10000),
            ("*.", 0x8980000, 0x8000, 0x44C0000), ("*.", 0xFFFF0000, 0x28000, 0xFFFD8000),
            ("*.", 0x18000, 0x18000, 0x24000), ("/", 0xFFFFFFF9, 2, 0xFFFFFFFD), ("%", 0xFFFFFFF9, 2, 0xFFFFFFFF),
            ("/", 7, 0xFFFFFFFE, 0xFFFFFFFD), ("/u", 0xFFFFFFF9, 2, 0x7FFFFFFC), ("%u", 0xFFFFFFF9, 2, 1),
            ("/.", 0x10000, 0x2666, 0x6AABC), ("/.", 0xFFFE0000, 0x8000, 0xFFFC0000),
            ("/.", 0xFFFF0000, 0x30000, 0xFFFFAAAB),
        ]:
            self.assertEqual(flow.op(name, lit(a), lit(b)), lit(want), name)
        for name in ("/", "%", "/u", "%u", "/."):
            self.assertEqual(flow.op(name, lit(6), lit(0)), ("op", name, lit(6), lit(0)), "a divisor of none traps")

    def test_arithmetic_over_one_of_several_is_one_of_each(self):
        both = flow.join(lit(60), lit(90))
        self.assertEqual(flow.op("+", both, lit(1)), flow.join(lit(61), lit(91)))
        self.assertEqual(flow.op("+", both, both), ("one", frozenset({lit(120), lit(150), lit(180)})))
        self.assertEqual(flow.cut("s8", flow.join(lit(0x80), lit(0x7F))), flow.join(lit(0xFFFFFF80), lit(0x7F)))
        past = flow.join(lit(0), lit(flow.FEW))
        for n in range(1, flow.FEW):
            past = flow.join(past, lit(n))
        self.assertEqual(past, MANY)
        five, four = (flow.join(flow.join(flow.join(lit(1), lit(2)), lit(4)), lit(8)), lit(16)), \
            flow.join(flow.join(flow.join(lit(1), lit(3)), lit(5)), lit(7))
        five = flow.join(*five)
        self.assertEqual(flow.op("*", five, four), MANY, "twenty products are more than a few")
        few = lit(0)
        for n in range(1, flow.FEW):
            few = flow.join(few, lit(n))
        self.assertEqual(flow.op("+", few, lit(16)), ("one", frozenset(lit(n) for n in range(16, 32))))
        self.assertEqual(flow.op("<", lit(5), lit(5)), lit(0))
        self.assertEqual(flow.op("<u", lit(5), lit(5)), lit(0))

    def test_nothing_is_added_or_shifted_away_and_a_sum_of_sums_is_one(self):
        own = ("arg", 1)
        for name in ("+", "-", "|", "^", "<<", ">>", ">>>"):
            self.assertEqual(flow.op(name, own, lit(0)), own, name)
        for name in ("+", "|", "^"):
            self.assertEqual(flow.op(name, lit(0), own), own, name)
        self.assertEqual(flow.op("&", own, lit(0)), ("op", "&", own, lit(0)))
        self.assertEqual(flow.op("+", flow.op("+", own, lit(5)), lit(0xFFFFFFFF)), ("op", "+", own, lit(4)))
        self.assertEqual(flow.op("+", ("sp", -32), lit(16)), ("sp", -16))
        self.assertEqual(flow.op("+", lit(0xFFFFFFF0), ("sp", -32)), ("sp", -48))

    def test_the_engines_product_is_told_in_the_arithmetic_compiled_code_works_it_in(self):
        x, y = ("arg", 1), ("load", "w", ("arg", 0), 0xB4)
        high, low = flow.op("<<", flow.op("*hi", x, y), lit(16)), flow.op(">>>", flow.op("*", x, y), lit(16))
        for name in ("+", "|"):
            self.assertEqual(flow.op(name, high, low), ("op", "*.", x, y), name)
            self.assertEqual(flow.op(name, low, high), ("op", "*.", x, y), name)
        self.assertEqual(flow.op("+", high, flow.op(">>>", flow.op("*", y, x), lit(16)))[1], "+",
                         "of other factors it is none")
        self.assertEqual(flow.op("+", flow.op("<<", flow.op("*hi", x, y), lit(15)), low)[1], "+")
        self.assertEqual(flow.op("+", flow.op("<<", flow.op("*", x, y), lit(16)), low)[1], "+")
        self.assertEqual(flow.op("+", flow.op("<<", flow.op("*hi", lit(0x8980000), lit(0x8000)), lit(16)),
                                 flow.op(">>>", flow.op("*", lit(0x8980000), lit(0x8000)), lit(16))), lit(0x44C0000))
        self.assertEqual(flow.text(("op", "*.", lit(0x8980000), y)), "(0x8980000 *. w[arg0+0xb4])")

    def test_a_product_by_a_number_is_one_product_however_compiled_code_works_it(self):
        x = ("load", "h", ("arg", 0), 0xE4)
        five = flow.op("+", flow.op("<<", x, lit(2)), x)
        self.assertEqual(five, ("op", "*", x, lit(5)))
        self.assertEqual(flow.op("-", flow.op("<<", five, lit(2)), x), ("op", "*", x, lit(19)))
        self.assertEqual(flow.op("-", flow.op("<<", five, lit(4)), five), ("op", "*", x, lit(75)))
        self.assertEqual(flow.op("+", x, flow.op("<<", x, lit(3))), ("op", "*", x, lit(9)), "either way round")
        self.assertEqual(flow.op("*", five, lit(3)), ("op", "*", x, lit(15)))
        self.assertEqual(flow.op("*", lit(3), five), ("op", "*", x, lit(15)))
        self.assertEqual(flow.op("-", five, flow.op("*", x, lit(5))), lit(0))
        self.assertEqual(flow.op("-", flow.op("*", x, lit(2)), x), x)
        self.assertEqual(flow.op("<<", five, lit(16)), ("op", "<<", five, lit(16)), "a cut's shift stays a shift")
        self.assertEqual(flow.op("+", x, x), ("op", "+", x, x), "of no product")
        self.assertEqual(flow.op("+", five, ("arg", 1))[1], "+", "of other values")
        self.assertEqual(flow.text(flow.op("-", lit(57), flow.op("*", x, lit(19)))), "(57 - (h[arg0+0xe4] * 19))")

    def test_a_value_shifted_up_and_down_by_a_half_or_a_byte_is_cut(self):
        x = ("arg", 1)
        self.assertEqual(flow.op(">>", flow.op("<<", x, lit(18)), lit(16)), ("cut", "s16", ("op", "<<", x, lit(2))))
        self.assertEqual(flow.op(">>>", flow.op("<<", x, lit(26)), lit(24)), ("cut", "u8", ("op", "<<", x, lit(2))))
        times = flow.op("<<", flow.op("*", x, lit(25)), lit(19))
        self.assertEqual(times, ("op", "*", x, lit(25 << 19)))
        self.assertEqual(flow.op(">>", times, lit(16)), ("cut", "s16", ("op", "*", x, lit(200))))
        self.assertEqual(flow.op(">>", flow.op("<<", flow.op("*", x, lit(3)), lit(16)), lit(16)),
                         ("cut", "s16", ("op", "*", x, lit(3))))
        self.assertEqual(flow.op(">>", flow.op("<<", x, lit(12)), lit(16))[1], ">>", "shifted down further")
        self.assertEqual(flow.op(">>", flow.op("*", x, lit(0x18000)), lit(16))[1], ">>", "a product with low bits")

    def test_a_quotient_by_a_number_is_told_in_the_product_compiled_code_works_it_in(self):
        x = ("load", "w", ("arg", 0), 0xE8)
        sign = flow.op(">>", x, lit(31))
        self.assertEqual(flow.op("-", flow.op("*hi", x, lit(0x55555556)), sign), ("op", "/", x, lit(3)))
        self.assertEqual(flow.op("-", flow.op(">>", flow.op("*hi", lit(0x38E38E39), x), lit(1)), sign),
                         ("op", "/", x, lit(9)))
        added = flow.op(">>", flow.op("+", flow.op("*hi", x, lit(0xB40B40B5)), x), lit(6))
        self.assertEqual(flow.op("-", added, sign), ("op", "/", x, lit(91)), "the dividend added past 31 bits")
        ahead = flow.op(">>", flow.op("+", x, flow.op("*hi", x, lit(0xB40B40B5))), lit(6))
        self.assertEqual(flow.op("-", ahead, sign), ("op", "/", x, lit(91)), "the dividend added ahead of it")
        self.assertEqual(flow.op("-", flow.op(">>", flow.op("*hi", x, lit(0x66666667)), lit(2)), sign),
                         ("op", "/", x, lit(10)))
        self.assertEqual(flow.op("-", flow.op("*hi", x, lit(0x55555555)), sign)[1], "-", "a number one off divides by none")
        beside = flow.op(">>", flow.op("*hi", x, lit(0x572620AF)), lit(4))
        self.assertEqual(flow.op("-", beside, sign)[1], "-", "nor one right at each multiple and wrong a step beside one")
        self.assertEqual(flow.op("-", flow.op("*hi", x, lit(0xB40B40B5)), sign)[1], "-", "nor one wanting its dividend")
        self.assertEqual(flow.op("-", flow.op("*hi", x, lit(0x55555556)), flow.op(">>", x, lit(30)))[1], "-")
        self.assertEqual(flow.op(">>>", flow.op("*uhi", x, lit(0xAAAAAAAB)), lit(1)), ("op", "/u", x, lit(3)))
        self.assertEqual(flow.op(">>>", flow.op("*uhi", lit(0xCCCCCCCD), x), lit(2)), ("op", "/u", x, lit(5)))
        self.assertEqual(flow.op("*uhi", x, lit(0xAAAAAAAB))[1], "*uhi", "unshifted it divides by none")
        self.assertEqual(flow.op(">>>", flow.op("*uhi", x, lit(0xAAAAAAAB)), lit(2)), ("op", "/u", x, lit(6)))
        self.assertEqual(flow.op(">>>", flow.op("*uhi", x, lit(0xAAAAAAAA)), lit(1))[1], ">>>", "one off, none")
        self.assertEqual(flow.op(">>", flow.op("+", x, flow.op(">>>", x, lit(31))), lit(1)), ("op", "/", x, lit(2)))
        self.assertEqual(flow.op(">>", flow.op("+", flow.op(">>>", flow.op(">>", x, lit(31)), lit(28)), x), lit(4)),
                         ("op", "/", x, lit(16)))
        self.assertEqual(flow.op(">>", flow.op("+", x, flow.op(">>>", x, lit(30))), lit(1))[1], ">>")
        self.assertEqual(flow.text(flow.op("/", x, lit(91))), "(w[arg0+0xe8] / 91)")

    def test_a_remainder_by_a_number_is_the_dividend_less_its_quotient_times_the_number(self):
        x, y = ("load", "w", ("arg", 0), 0xE8), ("load", "h", ("arg", 0), 0x18)
        third, half = flow.op("/u", x, lit(3)), flow.op("/", flow.op("+", y, lit(1)), lit(2))
        self.assertEqual(flow.op("-", x, flow.op("+", flow.op("<<", third, lit(1)), third)), ("op", "%u", x, lit(3)))
        self.assertEqual(flow.op("-", flow.op("+", y, lit(1)), flow.op("<<", half, lit(1))),
                         ("op", "%", flow.op("+", y, lit(1)), lit(2)))
        self.assertEqual(flow.op("-", y, flow.op("*", third, lit(3)))[1], "-", "of another dividend")
        self.assertEqual(flow.op("-", x, flow.op("*", third, lit(4)))[1], "-", "or another number")

    def test_two_ways_of_a_signed_quotient_by_a_power_of_two_join_as_it(self):
        x = ("op", "/.", ("arg", 1), lit(0x2666))
        plain, masked = flow.op(">>", x, lit(16)), flow.op(">>", flow.op("+", x, lit(0xFFFF)), lit(16))
        whole = ("op", "/", x, lit(0x10000))
        self.assertEqual(flow.join(plain, masked), whole)
        self.assertEqual(flow.join(masked, plain), whole)
        self.assertEqual(flow.join(whole, plain), whole, "a way joined again joins the quotient")
        self.assertEqual(flow.join(masked, whole), whole)
        self.assertEqual(flow.join(flow.join(plain, lit(5)), masked), ("one", frozenset({whole, lit(5)})))
        self.assertEqual(flow.join(plain, flow.op(">>", flow.op("+", x, lit(0x7FFF)), lit(16)))[0], "one")
        self.assertEqual(flow.text(whole), "((arg1 /. 9830) / 0x10000)")

    def test_a_value_is_worked_out_again_with_the_parts_given_it(self):
        scale = ("load", "w", ("arg", 0), 0xB4)
        product = ("op", "*.", lit(0x8980000), scale)
        smoke = flow.op(">>", flow.join(product, flow.op("+", product, lit(0xFFFF))), lit(16))
        both = flow.join(lit(0x8000), lit(0x10000))
        self.assertEqual(flow.substituted(smoke, lambda part: both if part == scale else None),
                         flow.join(lit(1100), lit(2200)))
        self.assertEqual(flow.substituted(smoke, lambda part: None), smoke)
        swing = flow.cut("s16", flow.op("+", ("load", "hu", ("arg", 0), 0xE2), lit(-2400)))
        self.assertEqual(flow.substituted(swing, lambda part: lit(0xFCE0) if part[0] == "load" else None),
                         lit(-3200))
        self.assertEqual(flow.substituted(("load", "w", ("arg", 1), 8),
                                          lambda part: lit(0x80012340) if part == ("arg", 1) else None),
                         ("at", "w", 0x80012348))
        table = ("tab", "bu", 0x80015DF8, ("arg", 2))
        self.assertEqual(flow.substituted(table, lambda part: lit(5) if part == ("arg", 2) else None),
                         ("at", "bu", 0x80015DFD))
        self.assertEqual(flow.substituted(table, lambda part: ("arg", 3) if part == ("arg", 2) else None),
                         ("tab", "bu", 0x80015DF8, ("arg", 3)))
        self.assertEqual(flow.substituted(flow.cut("u8", ("arg", 1)), lambda part: lit(0x1FF) if part == ("arg", 1)
                                          else None), lit(0xFF))
        self.assertEqual(flow.substituted(TOP, lambda part: lit(1) if part == ("arg", 0) else None), TOP)

    def test_a_value_is_cut_to_a_byte_or_a_half(self):
        own = ("arg", 1)
        self.assertEqual([flow.cut(kind, lit(0x1FF80)) for kind in ("s8", "u8", "s16", "u16")],
                         [lit(0xFFFFFF80), lit(0x80), lit(0xFFFFFF80), lit(0xFF80)])
        self.assertEqual(flow.op(">>", flow.op("<<", own, lit(16)), lit(16)), ("cut", "s16", own))
        self.assertEqual(flow.op(">>>", flow.op("<<", own, lit(16)), lit(16)), ("cut", "u16", own))
        self.assertEqual(flow.op(">>", flow.op("<<", own, lit(24)), lit(24)), ("cut", "s8", own))
        self.assertEqual(flow.op(">>>", flow.op("<<", own, lit(24)), lit(24)), ("cut", "u8", own))
        self.assertEqual(flow.op("&", own, lit(0xFF)), ("cut", "u8", own))
        self.assertEqual(flow.op("&", own, lit(0xFFFF)), ("cut", "u16", own))
        self.assertEqual(flow.op(">>", flow.op("<<", own, lit(16)), lit(15))[1], ">>", "a shift back by less is none")
        self.assertEqual(flow.op(">>", flow.op("<<", own, lit(8)), lit(8))[1], ">>")

    def test_a_cut_of_what_already_lies_within_it_is_the_value(self):
        half, byte = ("load", "h", ("arg", 0), 8), ("at", "bu", 0x80012345)
        self.assertEqual(flow.cut("s16", half), half)
        self.assertEqual(flow.cut("u16", half), ("cut", "u16", half))
        self.assertEqual(flow.cut("s16", byte), byte)
        self.assertEqual(flow.cut("u16", byte), byte)
        self.assertEqual(flow.cut("u8", byte), byte)
        self.assertEqual(flow.cut("s8", byte), ("cut", "s8", byte))
        self.assertEqual(flow.cut("s16", ("tab", "b", 0x80012345, ("arg", 1))), ("tab", "b", 0x80012345, ("arg", 1)))
        self.assertEqual(flow.cut("u8", flow.cut("u8", ("arg", 1))), ("cut", "u8", ("arg", 1)))
        self.assertEqual(flow.cut("s16", flow.cut("u8", ("arg", 1))), ("cut", "u8", ("arg", 1)))
        self.assertEqual(flow.cut("u8", flow.cut("s16", ("arg", 1))), ("cut", "u8", ("cut", "s16", ("arg", 1))))

    def test_what_the_pass_does_not_keep_is_one_value_and_takes_the_arithmetic_with_it(self):
        for lost in (TOP, MANY):
            self.assertEqual(flow.op("-", lost, lit(1)), TOP)
            self.assertEqual(flow.op("<<", lit(1), lost), TOP)
            self.assertEqual(flow.cut("s16", lost), TOP)
            self.assertEqual(flow.op("+", lost, ("arg", 0)), TOP)
            self.assertEqual(flow.op("+", lit(0x80012345), lost), ("op", "+", lit(0x80012345), TOP),
                             "but an address it is added to is kept, as a table's is")
            self.assertEqual(flow.op("+", lost, lit(0x80012345)), ("op", "+", lit(0x80012345), TOP))
            self.assertEqual(flow.op("+", lost, lit(0xFFFF)), TOP, "a number within sixteen bits is no address")
            self.assertEqual(flow.op("+", lost, lit(0x10000)), ("op", "+", lit(0x10000), TOP))
            self.assertEqual(flow.op("+", lost, lit(0)), lost)
            self.assertEqual(flow.op("|", lit(0), lost), lost)

    def test_an_expression_nested_past_the_depth_kept_is_given_up(self):
        deep = ("arg", 0)
        for _ in range(flow.DEEP):
            deep = flow.op("^", deep, ("arg", 1))
        self.assertEqual(flow.depth(deep), flow.DEEP)
        self.assertEqual(flow.op("^", deep, ("arg", 1)), TOP)
        self.assertEqual(flow.op("+", lit(0x80012345), deep), ("op", "+", lit(0x80012345), TOP))
        self.assertEqual(flow.op("+", deep, lit(0x80012345)), ("op", "+", lit(0x80012345), TOP))
        self.assertEqual(flow.op("+", deep, lit(5)), TOP)
        self.assertEqual(flow.op("+", deep, lit(0x10000)), ("op", "+", lit(0x10000), TOP))
        self.assertEqual(flow.op("-", deep, lit(0x80012345)), TOP, "a difference starts on no address")

    def test_a_load_nests_as_arithmetic_does_and_a_cut_does_not(self):
        own = ("arg", 0)
        self.assertEqual([flow.depth(value) for value in (
            own, ("load", "w", own, 4), ("load", "w", ("load", "w", own, 4), 8), ("cut", "s16", ("load", "h", own, 4)),
            ("tab", "h", 0x80012345, own), ("tab", "h", 0x80012345, ("load", "h", own, 4)),
            ("op", "+", ("load", "w", own, 4), ("op", "+", own, ("cut", "u8", ("load", "w", own, 4)))))],
            [0, 1, 2, 1, 1, 2, 3])
        deep = own
        for _ in range(flow.DEEP):
            deep = flow._load("w", deep, 4)
        self.assertEqual((flow.depth(deep), flow._load("w", deep, 4)), (flow.DEEP, TOP))
        self.assertEqual(flow._load("hu", flow.op("+", lit(0x80012345), deep), 8), ("tab", "hu", 0x8001234D, TOP),
                         "a table loaded by an index past the depth kept is still its table")
        self.assertEqual(flow._load("hu", flow.op("+", deep, lit(0x80012345)), 8), ("tab", "hu", 0x8001234D, TOP))

    def test_a_value_is_said_in_words(self):
        own = ("arg", 1)
        for value, want in [
            (lit(35), "35"), (lit(0xFFFFFF81), "-127"), (lit(0xFFFF), "65535"), (lit(0x10000), "0x10000"),
            (lit(0x80012345), "0x80012345"), (lit(0xFFFF0001), "-65535"), (lit(0xFFFF0000), "0xffff0000"),
            (own, "arg1"), (("load", "h", ("arg", 0), 0xF8), "h[arg0+0xf8]"),
            (("load", "w", ("load", "w", ("arg", 0), -4), 8), "w[w[arg0-0x4]+0x8]"),
            (("at", "bu", 0x80012345), "bu[0x80012345]"),
            (("tab", "hu", 0x80012345, own), "hu[0x80012345 + arg1]"), (("cut", "s16", own), "s16(arg1)"),
            (flow.op("*", own, lit(3)), "(arg1 * 3)"), (flow.join(lit(60), own), "one of {60, arg1}"),
            (("ret", 0x80100010), "computed"), (TOP, "computed"), (MANY, "computed"), (("in", 16), "computed"),
            (("sp", -8), "computed"), (("slot", -8), "computed"),
            (flow.op("+", ("ret", 0x80100010), lit(1)), "computed"), (("cut", "u8", TOP), "computed"),
            (("load", "h", TOP, 4), "computed"), (flow.join(lit(0), TOP), "one of {0, computed}"),
            (flow.join(("ret", 4), TOP), "computed"),
            (flow.join(flow.join(("ret", 4), lit(0)), TOP), "one of {0, computed}"),
            (("tab", "hu", 0x80012345, TOP), "hu[0x80012345 + computed]"),
        ]:
            self.assertEqual(flow.text(value), want)

    def test_a_part_of_a_value_is_said_as_it_is_named(self):
        def named(value):
            if value[0] == "ret":
                return f"call@{value[1] - 0x80100000}"
            return "the table" if value == lit(0x80012345) else None
        self.assertEqual(flow.text(("cut", "s16", ("ret", 0x80100010)), named), "s16(call@16)")
        self.assertEqual(flow.text(flow.op("+", lit(0x80012345), ("arg", 0)), named), "(the table + arg0)")
        self.assertEqual(flow.text(flow.join(lit(1), ("ret", 0x80100004)), named), "one of {1, call@4}")

    def test_an_expression_is_made_of_its_leaves(self):
        value = flow.join(("cut", "s16", ("load", "h", ("arg", 0), 4)), flow.op("+", ("ret", 8), lit(1)))
        self.assertEqual(set(flow.leaves(value)), {
            value, ("cut", "s16", ("load", "h", ("arg", 0), 4)), ("load", "h", ("arg", 0), 4), ("arg", 0),
            ("op", "+", ("ret", 8), lit(1)), ("ret", 8), lit(1)})
        self.assertEqual(list(flow.leaves(("tab", "bu", 0x80012345, ("arg", 1)))),
                         [("tab", "bu", 0x80012345, ("arg", 1)), ("arg", 1)])


class Branches(unittest.TestCase):
    def test_what_a_branch_on_two_registers_compares_is_kept_by_its_address(self):
        made, _sites = passed(addiu(V0, ZERO, -1), beq(A0, V0, 2), NOP, bne(A1, ZERO, 1), NOP, NOP, j(LOAD + 32), NOP)
        self.assertEqual({at - LOAD: (equal, flow.text(x), flow.text(y), taken - LOAD, past - LOAD)
                          for at, (equal, x, y, taken, past) in made.branches.items()},
                         {4: (True, "arg0", "-1", 16, 12), 12: (False, "arg1", "0", 20, 20)}, "a jump compares nothing")


class Ways(unittest.TestCase):
    def ways(self, *words, most=flow.WAYS):
        """(the states a function's last call to CALLED is made in, a way each, by the second and third
        arguments it is handed; what the pass joins them to)"""
        made, sites = passed(*words)
        site = max(at for at in sites if made.calls[at][0] == CALLED)
        held = flow.ways(Image(struct.pack(f"<{len(words) + 2}I", *words, JR_RA, NOP), LOAD), made, site, most)
        out = None if held is None else sorted(tuple(flow.text(flow.argument(state, k)) for k in range(1, 3))
                                               for state in held)
        return out, handed(made, site)[1:3]

    def test_the_values_one_way_to_a_call_leaves_stay_together(self):
        got = self.ways(bne(A0, ZERO, 4), NOP, ori(A1, ZERO, 35), j(LOAD + 28), ori(A2, ZERO, 720),
                        ori(A1, ZERO, 55), ori(A2, ZERO, 700), jal(CALLED), NOP)
        self.assertEqual(got, ([("35", "720"), ("55", "700")], ["one of {35, 55}", "one of {700, 720}"]))

    def test_a_block_entered_in_one_state_by_two_ways_is_one_way_past_it(self):
        got = self.ways(bne(A0, ZERO, 2), NOP, NOP, ori(A1, ZERO, 9), ori(A2, ZERO, 8), jal(CALLED), NOP)
        self.assertEqual(got[0], [("9", "8")])
        two = self.ways(bne(A0, ZERO, 2), NOP, ori(A1, ZERO, 1), ori(A2, ZERO, 8), jal(CALLED), NOP)
        self.assertEqual(two[0], [("1", "8"), ("arg1", "8")])

    def test_ways_that_part_in_a_slot_of_the_frame_alone_are_two(self):
        got = self.ways(bne(A0, ZERO, 5), NOP, ori(T0, ZERO, 7), sw(T0, 16, SP), j(LOAD + 36), ori(T0, ZERO, 0),
                        ori(T0, ZERO, 9), sw(T0, 16, SP), ori(T0, ZERO, 0), lw(A1, 16, SP), ori(A2, ZERO, 1),
                        jal(CALLED), NOP)
        self.assertEqual(got[0], [("7", "1"), ("9", "1")])

    def test_ways_alike_past_each_of_many_branches_are_walked_as_one(self):
        words = [w for _ in range(12) for w in (bne(A0, ZERO, 2), NOP, NOP)]
        self.assertEqual(self.ways(*words, ori(A1, ZERO, 3), jal(CALLED), NOP, most=100)[0], [("3", "arg2")])

    def test_a_block_entered_alike_by_ways_that_may_still_go_back_through_others_is_walked_for_each(self):
        got = self.ways(ori(A1, ZERO, 0), bne(A0, ZERO, 4), NOP, sll(A1, A1, 1), bne(A3, ZERO, 4), NOP,
                        ori(A1, ZERO, 5), bne(T0, ZERO, -5), NOP, ori(A2, ZERO, 3), jal(CALLED), NOP)
        self.assertEqual(got[0], [("0", "3"), ("10", "3"), ("5", "3")], "10 by the way back through the doubling")
        got = self.ways(bne(T1, ZERO, 4), NOP, ori(A1, ZERO, 35), j(LOAD + 4 * 15), ori(A2, ZERO, 740),
                        ori(A1, ZERO, 35), ori(A2, ZERO, 720), bne(A0, ZERO, 4), NOP, addiu(A2, A1, 685),
                        bne(A3, ZERO, 4), NOP, ori(A1, ZERO, 55), bne(T0, ZERO, -5), NOP, ori(T1, ZERO, 0),
                        jal(CALLED), NOP)
        self.assertEqual(got[0], [("35", "720"), ("35", "740"), ("55", "720"), ("55", "740")],
                         "55 with 740 by the way back through the sum, each value standing on another way too")

    def test_blocks_that_lead_nowhere_near_the_call_are_not_walked(self):
        dead = [w for _ in range(6) for w in (bne(A1, ZERO, 2), NOP, NOP)]
        got = self.ways(bne(A0, ZERO, 4), NOP, ori(A1, ZERO, 3), jal(CALLED), NOP, *dead, most=3)
        self.assertEqual(got[0], [("3", "arg2")])

    def test_a_loop_is_passed_once(self):
        got = self.ways(ori(A1, ZERO, 1), addiu(A1, A1, 1), bne(A1, A3, -2), ori(A2, ZERO, 3), jal(CALLED), NOP)
        self.assertEqual(got, ([("2", "3")], ["computed", "3"]))

    def test_more_walks_than_kept_are_none(self):
        words = []
        for k in range(3):
            words += [bne(A0, ZERO, 2), NOP, ori(A1, A1, 1 << k)]
        self.assertEqual(len(self.ways(*words, jal(CALLED), NOP)[0]), 8)
        self.assertIsNone(self.ways(*words, jal(CALLED), NOP, most=10)[0])
        self.assertEqual(flow.WAYS, 4096)

    def test_a_slot_whose_address_a_call_was_handed_is_unknown_past_it_on_every_way(self):
        got = self.ways(ori(T0, ZERO, 5), sw(T0, 16, SP), jal(OTHER), NOP, lw(A1, 16, SP), ori(A2, ZERO, 1),
                        jal(CALLED), NOP, addiu(A0, SP, 16), jal(OTHER), NOP)
        self.assertEqual(got, ([("computed", "1")], ["computed", "1"]), "as the pass has it, the address taken later")


    def settled(self, words, data, value):
        """the second argument the call to CALLED is handed on each way to it, with the function's first
        argument settled to `value`, or left as it is where that is None"""
        image = Image(struct.pack(f"<{len(words) + 2}I", *words, JR_RA, NOP) + data, LOAD)
        made, sites = passed(*words, data=data)
        site = max(at for at in sites if made.calls[at][0] == CALLED)
        settle = (lambda held: held) if value is None else \
            (lambda held: flow.substituted(held, lambda part: lit(value) if part == ("arg", 0) else None))
        return sorted(flow.text(flow.argument(state, 1)) for state in flow.ways(image, made, site, settle=settle))

    def test_a_branch_whose_two_values_settle_to_numbers_leads_where_the_comparison_takes_it(self):
        words = [bne(A0, ZERO, 4), NOP, ori(A1, ZERO, 35), j(LOAD + 28), NOP, ori(A1, ZERO, 55), NOP, jal(CALLED), NOP]
        self.assertEqual(self.settled(words, b"", 0), ["35"])
        self.assertEqual(self.settled(words, b"", 3), ["55"])
        self.assertEqual(self.settled(words, b"", None), ["35", "55"], "what settles to no number leads both ways")
        unsettled = [bne(A0, A3, 4), *words[1:]]
        self.assertEqual(self.settled(unsettled, b"", 0), ["35", "55"], "one of the two settled alone")

    def test_a_jump_through_a_register_that_settles_leads_only_to_the_place_it_names(self):
        table = struct.pack("<4I", LOAD + 28, LOAD + 40, LOAD + 28, 0x80200000)
        words = [sll(V0, A0, 2), lui(AT, (LOAD + 0x8000) >> 16), addu(AT, AT, V0), lw(V0, 60, AT), NOP,
                 special(8, 0, V0), NOP, ori(A1, ZERO, 1), j(LOAD + 44), NOP, ori(A1, ZERO, 2), jal(CALLED), NOP]
        self.assertEqual(self.settled(words, table, 1), ["2"], "the word the table holds at the settled place")
        self.assertEqual(self.settled(words, table, 2), ["1"])
        self.assertEqual(self.settled(words, table, None), ["1", "2"])
        self.assertEqual(self.settled(words, table, 3), [], "a place outside the function, where no way goes")


class Returned(unittest.TestCase):
    def returned(self, *words, slot=NOP):
        """what a function assembled at LOAD returns, `slot` in its return's delay slot"""
        code = Image(struct.pack(f"<{len(words) + 2}I", *words, JR_RA, slot), LOAD)
        return flow.returned(code, flow.run(code, LOAD, LOAD + 4 * len(words)))

    def test_what_a_function_of_one_path_returns_is_read_in_its_own_arguments(self):
        held = self.returned(sll(V0, A0, 3), addu(V0, V0, A1), lui(T0, 0x8010), addu(V0, V0, T0))
        self.assertEqual(flow.text(held), "(((arg0 << 3) + arg1) + 0x80100000)")
        self.assertEqual(flow.text(self.returned(sll(V0, A0, 3), slot=addiu(V0, V0, 100))), "((arg0 << 3) + 100)",
                         "what the return's delay slot leaves")
        self.assertEqual(flow.text(self.returned(ori(V0, ZERO, 7), j(LOAD + 16), NOP, NOP, addiu(V0, V0, 1))), "8",
                         "a jump is one path")

    def test_a_function_whose_blocks_lead_two_ways_returns_nothing_read(self):
        self.assertIsNone(self.returned(bne(A0, ZERO, 2), ori(V0, ZERO, 1), ori(V0, ZERO, 2)))


class Handed(unittest.TestCase):
    def test_a_literal_is_read_in_the_delay_slot_and_ahead_of_the_call(self):
        made, (site,) = passed(ori(A0, ZERO, 60), addiu(A2, ZERO, -127), jal(CALLED), ori(A1, ZERO, 35))
        self.assertEqual(site, LOAD + 8)
        self.assertEqual(made.calls[site][0], CALLED)
        self.assertEqual(handed(made, site), ["60", "35", "-127", "arg3"])
        entered, (site,) = passed(move(A0, T0), move(A1, V0), jal(CALLED), move(A2, S0))
        self.assertEqual([flow.argument(entered.calls[site][1], k) for k in range(3)],
                         [("in", T0), ("in", V0), ("in", S0)])

    def test_a_number_is_built_of_two_halves(self):
        made, (site,) = passed(lui(A0, 0x8001), addiu(A0, A0, -4), lui(A1, 0x5555), ori(A1, A1, 0x5556),
                               jal(CALLED), NOP)
        self.assertEqual(handed(made, site, 2), ["0x8000fffc", "0x55555556"])

    def test_an_argument_is_one_of_two_by_a_branch(self):
        made, (site,) = passed(beq(A0, ZERO, 2), ori(A1, ZERO, 60), ori(A1, ZERO, 90), jal(CALLED), NOP)
        self.assertEqual(handed(made, site, 2), ["arg0", "one of {60, 90}"])

    def test_a_branch_always_taken_leads_one_way(self):
        made, (site,) = passed(beq(ZERO, ZERO, 2), ori(A1, ZERO, 60), ori(A1, ZERO, 90), jal(CALLED), NOP)
        self.assertEqual(handed(made, site, 2)[1], "60")
        made, (site,) = passed(j(LOAD + 12), ori(A1, ZERO, 60), ori(A1, ZERO, 90), jal(CALLED), NOP)
        self.assertEqual(handed(made, site, 2)[1], "60")

    def test_a_fifth_argument_is_read_at_the_foot_of_the_frame(self):
        made, (site,) = passed(addiu(SP, SP, -32), ori(V0, ZERO, 0x7FFF), sw(V0, 16, SP), sw(A1, 20, SP),
                               jal(CALLED), sw(ZERO, 24, SP), addiu(SP, SP, 32))
        self.assertEqual(handed(made, site, 8)[4:], ["32767", "arg1", "0", "computed"])

    def test_the_functions_own_fifth_argument_is_read_past_its_frame(self):
        made, (site,) = passed(addiu(SP, SP, -40), lw(A1, 56, SP), lhu(A2, 60, SP), lw(A3, 44, SP), jal(CALLED),
                               NOP, addiu(SP, SP, 40))
        self.assertEqual(handed(made, site), ["arg0", "arg4", "u16(arg5)", "computed"])

    def test_a_frame_slot_holds_what_was_stored_there(self):
        made, (site,) = passed(addiu(SP, SP, -32), sw(A1, 24, SP), ori(A1, ZERO, 9), lw(A0, 24, SP), lh(A2, 24, SP),
                               jal(CALLED), NOP, addiu(SP, SP, 32))
        self.assertEqual(handed(made, site, 3), ["arg1", "9", "s16(arg1)"])

    def test_a_slot_whose_address_a_call_was_handed_is_no_longer_known_after_it(self):
        made, (first, second) = passed(addiu(SP, SP, -32), ori(V0, ZERO, 7), sw(V0, 24, SP), sw(V0, 28, SP),
                                       jal(OTHER), addiu(A0, SP, 24), lw(A0, 24, SP), lw(A1, 28, SP), jal(CALLED),
                                       NOP, addiu(SP, SP, 32))
        self.assertEqual(handed(made, second, 2), ["computed", "7"])
        self.assertEqual(flow.argument(made.calls[first][1], 0), ("sp", -8))

    def test_a_value_a_block_computes_from_twice_is_the_same_value_both_times(self):
        ring = (sll(A1, V1, 4), special(35, A1, A1, V1), sll(A1, A1, 2), addiu(A1, A1, 10))
        made, (site,) = passed(beq(A0, ZERO, 2), ori(V1, ZERO, 1), move(V1, ZERO), *ring, jal(CALLED), NOP)
        self.assertEqual(handed(made, site, 2)[1], "one of {10, 70}")
        made, (site,) = passed(beq(A0, ZERO, 2), ori(V1, ZERO, 1), move(V1, ZERO), move(T0, V1), sll(A1, V1, 4),
                               special(35, A1, A1, T0), jal(CALLED), NOP)
        self.assertEqual(handed(made, site, 2)[1], "one of {0, 15}", "what a block copies stays one with it")
        made, (site,) = passed(beq(A0, ZERO, 3), ori(V1, ZERO, 1), move(V1, ZERO), j(LOAD + 20), sll(T0, V1, 4),
                               special(35, A1, T0, V1), jal(CALLED), NOP)
        self.assertEqual(handed(made, site, 2)[1], "one of {-1, 0, 15, 16}",
                         "but two values the ways into a block leave are each one of their own")

    def test_a_block_is_walked_once_for_each_joint_value_of_what_it_computes_from_while_those_are_few(self):
        state = flow._entered()
        state.set(V1, flow.join(lit(0), lit(1)))
        state.set(T0, flow.join(lit(2), lit(3)))
        state.slots[-8], state.lo = flow.join(lit(4), lit(5)), flow.join(lit(6), lit(7))
        walks = flow._walks(state, {("reg", V1), ("reg", T0)})
        self.assertEqual(sorted((walk.get(V1), walk.get(T0)) for walk in walks),
                         [(lit(0), lit(2)), (lit(0), lit(3)), (lit(1), lit(2)), (lit(1), lit(3))])
        self.assertEqual({walk.slot(-8) for walk in walks}, {state.slot(-8)})
        self.assertEqual(sorted((walk.slot(-8), walk.lo) for walk in flow._walks(state, {("slot", -8), ("lo",)})),
                         [(lit(4), lit(6)), (lit(4), lit(7)), (lit(5), lit(6)), (lit(5), lit(7))])
        self.assertEqual(flow._walks(state, {("reg", A0), ("reg", S0)}), [state], "none of several")
        state.set(V1, flow.join(flow.join(flow.join(flow.join(lit(0), lit(1)), lit(2)), lit(3)), lit(4)))
        state.set(T0, flow.join(flow.join(flow.join(lit(5), lit(6)), lit(7)), lit(8)))
        self.assertEqual(flow._walks(state, {("reg", V1), ("reg", T0)}), [state], "twenty walks are more than a few")
        self.assertEqual(len(flow._walks(state, {("reg", V1)})), 5)

    def test_what_a_block_computes_from_is_what_it_reads_before_it_writes_it(self):
        def reads(*words, leaders=()):
            state = flow._entered()
            state.set(SP, ("sp", -32))
            code = dict(zip(range(LOAD, LOAD + 4 * len(words), 4), words))
            return flow._reads(code, LOAD, {LOAD + 4 * k for k in leaders}, state)
        self.assertEqual(reads(addu(A1, V1, T0), move(V1, A1), addu(A2, V1, V1), lw(A3, 48, SP), sw(A2, 52, SP),
                               lw(S1, 52, SP), special(18, T0), beq(S0, ZERO, 3), sll(T1, S1, 2), sll(T2, S0, 2)),
                         {("reg", V1), ("reg", T0), ("reg", SP), ("slot", 16), ("lo",)})
        self.assertEqual(reads(sll(T0, V1, 2), sll(T1, A2, 2), leaders=[1]), {("reg", V1)}, "a block ends at a leader")
        self.assertEqual(reads(jal(CALLED), move(A0, V1), lw(A2, 48, SP), addu(T0, A1, V0), addu(T1, S0, V0)),
                         {("reg", V1), ("reg", SP), ("reg", S0)},
                         "a call's arguments it hands on, and it leaves what it may use and the frame written")
        self.assertEqual(reads(special(8, 0, V0), addu(T0, A1, A1), sll(T1, S1, 2)), {("reg", A1)},
                         "a jump through a register reads it only to go there")

    def test_a_call_leaves_in_the_frame_what_the_routine_called_stores_through_the_address_it_hands_first(self):
        class Keeping(Image):
            def kept(self, target):
                return [(0, ("op", "*.", ("arg", 1), ("arg", 2))), (4, ("arg", 1))] if target == OTHER else None
        words = (addiu(SP, SP, -32), addiu(A0, SP, 16), lui(A1, 0x0898), jal(OTHER), ori(A2, ZERO, 0x8000),
                 lw(A0, 16, SP), lw(A1, 20, SP), lw(A2, 24, SP), jal(CALLED), NOP, addiu(SP, SP, 32))
        code = struct.pack(f"<{len(words) + 2}I", *words, JR_RA, NOP)
        made = flow.run(Keeping(code, LOAD), LOAD, LOAD + 4 * len(words))
        self.assertEqual(handed(made, LOAD + 32, 3), ["0x44c0000", "0x8980000", "computed"])
        made = flow.run(Image(code, LOAD), LOAD, LOAD + 4 * len(words))
        self.assertEqual(handed(made, LOAD + 32, 3), ["computed", "computed", "computed"])
        other = struct.pack(f"<{len(words) + 2}I", *words[:1], addiu(A0, SP, 0x40), *words[2:], JR_RA, NOP)
        made = flow.run(Keeping(other, LOAD), LOAD, LOAD + 4 * len(words))
        self.assertEqual(handed(made, LOAD + 32, 3), ["computed", "computed", "computed"],
                         "a store past the frame's own slots is what the caller's caller left there")

    def test_a_call_leaves_the_saved_registers_and_what_it_returned(self):
        made, (first, second) = passed(ori(S0, ZERO, 7), ori(T0, ZERO, 9), jal(OTHER), move(S1, A1), move(A0, S0),
                                       move(A1, T0), move(A2, S1), jal(CALLED), move(A3, V0))
        self.assertEqual(handed(made, second), ["7", "computed", "arg1", "computed"])
        self.assertEqual(flow.argument(made.calls[second][1], 3), ("ret", first))
        self.assertEqual(made.calls[first][0], OTHER)

    def test_a_call_through_a_register_is_a_call_to_nowhere_known(self):
        made, (site,) = passed(ori(A0, ZERO, 3), special(9, 31, V0), NOP, move(A0, V0))
        self.assertEqual(made.calls[site], (None, made.calls[site][1]))
        self.assertEqual(handed(made, site, 1), ["3"])

    def test_what_a_call_returned_feeds_the_next_cut_to_a_half(self):
        made, (rolled, site) = passed(ori(A0, ZERO, 18), jal(OTHER), ori(A1, ZERO, 24), sll(A1, V0, 16),
                                      sra(A1, A1, 16), jal(CALLED), ori(A0, ZERO, 60))
        self.assertEqual(flow.argument(made.calls[site][1], 1), ("cut", "s16", ("ret", rolled)))
        self.assertEqual([flow.argument(made.calls[rolled][1], k) for k in (0, 1)], [lit(18), lit(24)])

    def test_a_load_is_said_by_what_it_is_made_through(self):
        made, (site,) = passed(lh(A1, 0xF8, A0), lui(V0, 0x8009), lbu(A2, -0x1570, V0), sll(V1, A3, 1),
                               lui(AT, 0x8001), addu(AT, AT, V1), lhu(A3, 0x5DF8, AT), jal(CALLED), lw(A0, 8, A0))
        self.assertEqual(handed(made, site), ["w[arg0+0x8]", "h[arg0+0xf8]", "bu[0x8008ea90]",
                                              "hu[0x80015df8 + (arg3 << 1)]"])
        self.assertEqual(made.loads, {LOAD: ("load", "h", ("arg", 0), 0xF8), LOAD + 8: ("at", "bu", 0x8008EA90),
                                      LOAD + 24: ("tab", "hu", 0x80015DF8, ("op", "<<", ("arg", 3), lit(1))),
                                      LOAD + 32: ("load", "w", ("arg", 0), 8)})

    def test_a_store_off_the_frame_is_kept_with_what_it_is_made_through(self):
        made, _ = passed(move(S0, A0), lui(V0, 0x8001), addiu(V0, V0, 0x4EFC), sw(V0, 12, S0), ori(V0, ZERO, 99),
                         sh(V0, 0, S0), lui(AT, 0x8009), sh(ZERO, -0x252A, AT))
        self.assertEqual(made.stores, {LOAD + 12: (("arg", 0), 12, lit(0x80014EFC), 4),
                                       LOAD + 20: (("arg", 0), 0, lit(99), 2),
                                       LOAD + 28: (lit(0x80090000), -0x252A, lit(0), 2)})

    def test_what_two_ways_into_a_block_leave_is_joined_slot_by_slot(self):
        made, (site,) = passed(addiu(SP, SP, -32), ori(V0, ZERO, 6), ori(V1, ZERO, 7), beq(A0, ZERO, 4), sw(V0, 16, SP),
                               sw(V1, 16, SP), sw(V1, 20, SP), special(24, 0, V0, V1),
                               lw(A0, 16, SP), lw(A1, 20, SP), special(18, A2), jal(CALLED), NOP, addiu(SP, SP, 32))
        self.assertEqual(handed(made, site), ["one of {6, 7}", "one of {7, computed}", "one of {42, computed}", "arg3"])
        state = made.calls[site][1]
        self.assertEqual((state.slot(-12), state.get(A2)), (flow.join(lit(7), ("slot", -12)), flow.join(lit(42), TOP)))
        one, other = flow.State(), flow.State()
        one.regs, one.slots, one.lo = {8: lit(1)}, {-4: lit(2)}, lit(3)
        other.regs, other.slots, other.hi = {9: lit(1)}, {-4: lit(2), -8: lit(5)}, lit(4)
        both = one.joined(other)
        self.assertEqual((both.regs, both.slots, both.hi, both.lo),
                         ({8: flow.join(lit(1), ("in", 8)), 9: flow.join(lit(1), ("in", 9))},
                          {-4: lit(2), -8: flow.join(lit(5), ("slot", -8))}, flow.join(TOP, lit(4)),
                          flow.join(lit(3), TOP)))
        self.assertIsNone(both.joined(one))
        self.assertIsNone(both.joined(other))
        for held in ("regs", "slots"):
            more = both.copy()
            getattr(more, held)[-16 if held == "slots" else 10] = lit(9)
            self.assertIsNotNone(both.joined(more), held)
        more = both.copy()
        more.hi = lit(9)
        self.assertEqual(both.joined(more).hi, flow.join(both.hi, lit(9)))

    def test_what_changes_round_a_loop_is_at_its_head_one_of_what_it_was_and_what_it_becomes(self):
        made, (site,) = passed(ori(S0, ZERO, 7), jal(CALLED), move(A0, S0), ori(S0, ZERO, 9), bne(A1, ZERO, -4), NOP)
        self.assertEqual(handed(made, site, 1), ["one of {7, 9}"])
        made, (site,) = passed(ori(S0, ZERO, 7), jal(CALLED), move(A0, S0), ori(S0, ZERO, 9), j(LOAD + 4), NOP)
        self.assertEqual(handed(made, site, 1), ["one of {7, 9}"])

    def test_a_loop_leaves_what_it_counts_computed_and_what_it_leaves_alone_known(self):
        made, (site,) = passed(ori(S0, ZERO, 0), ori(S1, ZERO, 7), move(A0, S1), jal(CALLED), move(A1, S0),
                               addiu(S0, S0, 1), immediate(10, V0, S0, 24), bne(V0, ZERO, -6), NOP)
        self.assertEqual(handed(made, site, 2), ["7", "computed"])
        self.assertEqual(flow.argument(made.calls[site][1], 1), MANY)

    def test_a_jump_through_a_table_leads_to_each_place_the_table_names(self):
        table = struct.pack("<4I", LOAD + 28, LOAD + 40, LOAD + 28, 0x80200000)
        words = [sll(V0, A0, 2), lui(AT, (LOAD + 0x8000) >> 16), addu(AT, AT, V0), lw(V0, 60, AT), NOP,
                 special(8, 0, V0), NOP,
                 ori(A1, ZERO, 1), j(LOAD + 44), NOP,
                 ori(A1, ZERO, 2),
                 jal(CALLED), NOP]
        made, (site,) = passed(*words, data=table)
        self.assertEqual(LOAD + 4 * (len(words) + 2), LOAD + 60, "the table lies past the return and its slot")
        self.assertEqual(handed(made, site, 2)[1], "one of {1, 2}")
        self.assertEqual(made.edges[LOAD], [LOAD + 28, LOAD + 40])

    def test_a_jump_reads_no_more_of_its_table_than_its_index_is_held_under(self):
        tables = struct.pack("<3I", LOAD + 36, LOAD + 48, LOAD + 60)
        words = [immediate(11, V0, A0, 2), beq(V0, ZERO, 14), sll(V1, A0, 2), lui(AT, (LOAD + 0x8000) >> 16),
                 addu(AT, AT, V1), lw(V1, 80, AT), NOP, special(8, 0, V1), NOP,
                 ori(A1, ZERO, 1), j(LOAD + 64), NOP,
                 ori(A1, ZERO, 2), j(LOAD + 64), NOP,
                 ori(A1, ZERO, 3),
                 jal(CALLED), NOP]
        made, (site,) = passed(*words, data=tables)
        self.assertEqual(handed(made, site, 2)[1], "one of {1, 2, arg1}", "the third word is the next table's")
        self.assertEqual(made.edges[LOAD + 12], [LOAD + 36, LOAD + 48])
        unbound = [NOP, NOP, *words[2:]]
        self.assertEqual(handed(passed(*unbound, data=tables)[0], site, 2)[1], "one of {1, 2, 3}")
        signed = [immediate(10, V0, A0, 2), *words[1:]]
        self.assertEqual(handed(passed(*signed, data=tables)[0], site, 2)[1], "one of {1, 2, 3, arg1}",
                         "a signed comparison bounds nothing")
        shifted = [*words[:6], sll(T0, A1, 4), *words[7:]]
        self.assertEqual(handed(passed(*shifted, data=tables)[0], site, 2)[1], "one of {1, 2, arg1}",
                         "past a shift of another register")

    def test_a_place_a_table_names_is_joined_by_what_falls_into_it(self):
        table = struct.pack("<3I", LOAD + 28, LOAD + 32, 0)
        made, (site,) = passed(sll(V0, A0, 2), lui(AT, (LOAD + 0x8000) >> 16), addu(AT, AT, V0), lw(V0, 52, AT), NOP,
                               special(8, 0, V0), NOP,
                               ori(A1, ZERO, 1),
                               ori(A2, ZERO, 2), jal(CALLED), NOP, data=table)
        self.assertEqual(handed(made, site, 3)[1:], ["one of {1, arg1}", "2"])

    def test_a_table_may_name_the_functions_first_instruction_and_its_return(self):
        table = struct.pack("<3I", LOAD, LOAD + 28, LOAD + 36)
        made, sites = passed(sll(V0, A0, 2), lui(AT, (LOAD + 0x8000) >> 16), addu(AT, AT, V0), lw(V0, 36, AT), NOP,
                             special(8, 0, V0), NOP, data=table)
        self.assertEqual((made.end, made.edges[LOAD], sites), (LOAD + 28, [LOAD, LOAD + 28], []))

    def test_a_jump_through_a_register_that_names_no_table_leads_nowhere(self):
        for through in ((), (lw(A0, 8, A1),), (lui(AT, 0x8010), addu(AT, AT, A1), lhu(A0, 48, AT))):
            made, sites = passed(*through, special(8, 0, A0), NOP, jal(CALLED), NOP)
            self.assertEqual((sites, made.edges[LOAD]), ([], []))

    def test_the_blocks_of_a_function_lead_where_its_branches_do(self):
        made, (site,) = passed(beq(A0, ZERO, 3), NOP, jal(OTHER), NOP, bne(A1, ZERO, -5), ori(A2, ZERO, 1))
        self.assertEqual(made.edges, {LOAD: [LOAD + 16, LOAD + 8], LOAD + 8: [LOAD + 16],
                                      LOAD + 16: [LOAD, LOAD + 24], LOAD + 24: []})
        self.assertEqual(made.spans, {LOAD: LOAD + 4, LOAD + 8: LOAD + 12, LOAD + 16: LOAD + 20, LOAD + 24: LOAD + 28})
        self.assertEqual((made.start, made.end), (LOAD, LOAD + 24))

    def test_a_branch_into_a_delay_slot_runs_that_instruction_alone(self):
        made, (site,) = passed(beq(A0, ZERO, 2), ori(A1, ZERO, 1), beq(A2, ZERO, 1), ori(A1, ZERO, 2), jal(CALLED),
                               NOP)
        self.assertEqual(made.spans[LOAD + 12], LOAD + 12)
        self.assertEqual(handed(made, site, 2)[1], "2")

    def test_each_instruction_of_arithmetic_leaves_what_the_console_would(self):
        x, y = 0xFFFF8765, 3
        for word, want in [
            (special(32, A0, V0, V1), x + y), (special(33, A0, V0, V1), x + y), (special(34, A0, V0, V1), x - y),
            (special(35, A0, V0, V1), x - y), (special(36, A0, V0, V1), x & y), (special(37, A0, V0, V1), x | y),
            (special(38, A0, V0, V1), x ^ y), (special(39, A0, V0, V1), ~(x | y)), (special(42, A0, V0, V1), 1),
            (special(42, A0, V1, V0), 0), (special(43, A0, V0, V1), 0), (special(43, A0, V1, V0), 1),
            (special(0, A0, 0, V0, 4), x << 4), (special(2, A0, 0, V0, 4), x >> 4), (special(3, A0, 0, V0, 4), -1930),
            (special(4, A0, V1, V0), x << 3), (special(6, A0, V1, V0), x >> 3), (special(7, A0, V1, V0), -3860),
            (immediate(8, A0, V0, -5), x - 5), (immediate(9, A0, V0, -5), x - 5), (immediate(10, A0, V0, -5), 1),
            (immediate(10, A0, V1, -5), 0), (immediate(11, A0, V0, -5), 1), (immediate(11, A0, V1, 2), 0),
            (immediate(12, A0, V0, 0xF0F0), x & 0xF0F0), (immediate(13, A0, V0, 0xF0F0), x | 0xF0F0),
            (immediate(14, A0, V0, 0xF0F0), x ^ 0xF0F0), (lui(A0, 0x8765), 0x87650000),
        ]:
            made, (site,) = passed(lui(V0, 0xFFFF), ori(V0, V0, 0x8765), ori(V1, ZERO, 3), word, jal(CALLED), NOP)
            self.assertEqual(flow.argument(made.calls[site][1], 0), lit(want), hex(word))

    def test_the_product_the_quotient_and_the_two_registers_they_lie_in(self):
        def lies(*words):
            made, sites = passed(lui(V0, 0xFFFF), ori(V0, V0, 0xFFFE), ori(V1, ZERO, 3), *words, special(18, A0),
                                 special(16, A1), jal(CALLED), NOP)
            return [flow.argument(made.calls[sites[-1]][1], k) for k in (0, 1)]
        self.assertEqual(lies(special(24, 0, V0, V1)), [lit(-6), lit(-1)])
        self.assertEqual(lies(special(25, 0, V0, V1)), [lit(0xFFFFFFFA), lit(2)])
        self.assertEqual(lies(special(26, 0, V0, V1)), [lit(0), lit(-2)])
        self.assertEqual(lies(special(27, 0, V0, V1)), [lit(0x55555554), lit(2)])
        self.assertEqual(lies(special(17, 0, V1), special(19, 0, V0)), [lit(-2), lit(3)])
        self.assertEqual(lies(), [flow.TOP, flow.TOP])
        self.assertEqual(lies(special(24, 0, V0, V1), jal(OTHER), NOP), [flow.TOP, flow.TOP])

    def test_each_kind_of_load_and_what_no_load_says(self):
        for code, kind in ((32, "b"), (33, "h"), (35, "w"), (36, "bu"), (37, "hu")):
            made, (site,) = passed(immediate(code, A1, A0, 8), jal(CALLED), NOP)
            self.assertEqual(flow.argument(made.calls[site][1], 1), ("load", kind, ("arg", 0), 8))
        for word in (immediate(34, A1, A0, 8), immediate(38, A1, A0, 8), 16 << 26 | A1 << 16, 18 << 26 | A1 << 16,
                     16 << 26 | 2 << 21 | A1 << 16, 18 << 26 | 2 << 21 | A1 << 16):
            made, (site,) = passed(ori(A1, ZERO, 7), word, jal(CALLED), NOP)
            self.assertEqual(flow.argument(made.calls[site][1], 1), flow.TOP, hex(word))
        for word in (16 << 26 | 4 << 21 | A1 << 16, 18 << 26 | 6 << 21 | A1 << 16, immediate(50, A1, A0, 8),
                     immediate(58, A1, A0, 8), immediate(42, A1, A0, 8), special(12), special(13)):
            made, (site,) = passed(ori(A1, ZERO, 7), word, jal(CALLED), NOP)
            self.assertEqual(flow.argument(made.calls[site][1], 1), lit(7), hex(word))

    def test_a_table_is_told_whichever_way_its_address_and_its_index_are_added(self):
        for added in (addu(AT, AT, A1), addu(AT, A1, AT)):
            made, (site,) = passed(lui(AT, 0x8001), added, lbu(A0, 0x5DF8, AT), jal(CALLED), NOP)
            self.assertEqual(flow.argument(made.calls[site][1], 0), ("tab", "bu", 0x80015DF8, ("arg", 1)))
        made, (site,) = passed(lui(AT, 0x8001), special(35, AT, AT, A1), lbu(A0, 0x5DF8, AT), jal(CALLED), NOP)
        self.assertEqual(flow.argument(made.calls[site][1], 0)[0], "load", "a table less an index is none")

    def test_a_store_is_kept_by_its_width_and_a_frames_by_its_slot(self):
        made, (site,) = passed(addiu(SP, SP, -32), immediate(40, A1, A0, 3), sh(A1, 2, A0), sw(A1, 4, A0),
                               immediate(40, A2, SP, 16), sh(A3, 20, SP), immediate(32, V0, SP, 16), lhu(V1, 20, SP),
                               lbu(A1, 24, SP), jal(CALLED), lw(A0, 28, SP), addiu(SP, SP, 32))
        self.assertEqual({at - LOAD: store for at, store in made.stores.items()},
                         {4: (("arg", 0), 3, ("arg", 1), 1), 8: (("arg", 0), 2, ("arg", 1), 2),
                          12: (("arg", 0), 4, ("arg", 1), 4)})
        slots, _ = passed(beq(A0, ZERO, 1), sh(A1, 2, A0), jal(CALLED), sw(A1, 4, A0), special(8, 0, A1), sw(A2, 8, A0))
        self.assertEqual({at - LOAD: store[1] for at, store in slots.stores.items()}, {4: 2, 12: 4, 20: 8},
                         "a store in a delay slot is kept at its own address")
        state = made.calls[site][1]
        self.assertEqual([state.get(reg) for reg in (V0, V1, A0, A1)],
                         [("cut", "s8", ("arg", 2)), ("cut", "u16", ("arg", 3)), ("slot", -4), ("slot", -8)])
        self.assertEqual({at - LOAD: value for at, value in made.loads.items()},
                         {24: ("cut", "s8", ("arg", 2)), 28: ("cut", "u16", ("arg", 3)), 32: ("slot", -8),
                          40: ("slot", -4)})

    def test_a_store_to_the_frame_takes_the_place_of_the_parts_it_covers(self):
        parts = [immediate(40, A1, SP, at) for at in range(16, 24)]
        for code, covered in ((40, ()), (41, (17,)), (43, (17, 18, 19))):
            made, (site,) = passed(addiu(SP, SP, -32), *parts, immediate(code, A2, SP, 16), jal(CALLED), NOP)
            self.assertEqual(made.calls[site][1].slots, {at - 32: ("arg", 2 if at == 16 else 1)
                                                         for at in range(16, 24) if at not in covered})

    def test_a_call_leaves_no_word_in_a_register_it_may_use_and_every_word_in_one_it_saves(self):
        every = [ori(reg, ZERO, reg) for reg in range(1, 32) if reg != SP]
        made, (first, second) = passed(*every, jal(OTHER), NOP, jal(CALLED), NOP)
        state = made.calls[second][1]
        self.assertEqual({reg for reg in range(1, 32) if state.get(reg) == flow.TOP},
                         {1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 24, 25})
        self.assertEqual({reg for reg in range(1, 32) if state.get(reg) == lit(reg)},
                         {16, 17, 18, 19, 20, 21, 22, 23, 26, 27, 28, 30, 31})
        self.assertEqual((state.get(2), state.get(SP), state.get(ZERO)), (("ret", first), ("sp", 0), lit(0)))
        self.assertEqual(set(flow.SCRATCH), {1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 24, 25})

    def test_every_kind_of_branch_leads_both_ways_and_ends_its_block(self):
        for word in (beq(A0, A1, 2), bne(A0, A1, 2), immediate(6, 0, A0, 2), immediate(7, 0, A0, 2),
                     immediate(1, 0, A0, 2), immediate(1, 1, A0, 2), immediate(1, 16, A0, 2), immediate(1, 17, A0, 2)):
            made, (site,) = passed(word, ori(A1, ZERO, 60), ori(A1, ZERO, 90), jal(CALLED), NOP)
            self.assertEqual(handed(made, site, 2)[1], "one of {60, 90}", hex(word))
            self.assertEqual(made.edges[LOAD], [LOAD + 12, LOAD + 8], hex(word))

    def test_a_function_that_ends_on_a_call_or_a_branch_runs_off_into_nothing(self):
        made, (site,) = passed(jal(CALLED), ori(A0, ZERO, 5))
        self.assertEqual((handed(made, site, 1), made.edges, made.spans), (["5"], {LOAD: []}, {LOAD: LOAD + 12}))
        code = struct.pack("<3I", jal(CALLED), JR_RA, jal(OTHER))
        late = flow.run(Image(code, LOAD), LOAD, LOAD + 4)
        self.assertEqual({site: target for site, (target, _state) in late.calls.items()},
                         {LOAD: CALLED, LOAD + 8: OTHER}, "a call in the return's slot is made with a slot of nothing")


if __name__ == "__main__":
    unittest.main()
