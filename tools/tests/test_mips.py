"""The disassembler, over the instructions the tests assemble and those the
interpreter runs: stdlib only, no disc."""

import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

from oddmap.mips import REGISTERS, dis  # noqa: E402
from oddmap.r3000 import Fault, Machine  # noqa: E402
from linked import A0, A1, A2, AT, RA, S0, SP, V0, ZERO, andi, beq, bne, move, sll, sra  # noqa: E402
from synthetic import (JR_RA, JR_V0, NOP, addiu, addu, j, jal, lb, lbu, lh, lhu, lui, lw, or_, ori,  # noqa: E402
                       sb, sh, slti, sltiu, sw)

PC = 0x80010000


class Disassembler(unittest.TestCase):
    def reads(self, *rows):
        for word, text in rows:
            self.assertEqual(dis(word, PC)[0], text, hex(word))

    def test_an_assembled_instruction_reads_back(self):
        self.reads((lui(AT, 0x8009), "lui at, 0x8009"), (addiu(SP, SP, -24), "addiu sp, sp, -24"),
                   (slti(V0, A0, -1), "slti v0, a0, -1"), (sltiu(V0, A0, 24), "sltiu v0, a0, 24"),
                   (ori(V0, A1, 0x8001), "ori v0, a1, 0x8001"), (andi(V0, A1, 0xFFFF), "andi v0, a1, 0xffff"),
                   (lw(RA, 16, SP), "lw ra, 16(sp)"), (lh(V0, -0x3CB4, AT), "lh v0, -15540(at)"),
                   (lb(V0, -1, A0), "lb v0, -1(a0)"), (lbu(V0, 0, A0), "lbu v0, 0(a0)"),
                   (lhu(A2, 0x7FFF, S0), "lhu a2, 32767(s0)"), (sb(ZERO, 1, A0), "sb zero, 1(a0)"),
                   (sh(A1, -0x8000, A0), "sh a1, -32768(a0)"), (sw(S0, 192, A0), "sw s0, 192(a0)"),
                   (addu(V0, A0, A1), "addu v0, a0, a1"), (or_(V0, A0, A1), "or v0, a0, a1"),
                   (sll(V0, A0, 2), "sll v0, a0, 2"), (sra(V0, A0, 31), "sra v0, a0, 31"),
                   (jal(0x8004F7FC), "jal 0x8004f7fc"), (j(0x80010008), "j 0x80010008"),
                   (beq(A0, A1, 3), "beq a0, a1, 0x80010010"), (bne(A0, A1, -1), "bne a0, a1, 0x80010000"),
                   (JR_RA, "jr ra"), (JR_V0, "jr v0"))

    def test_a_move_a_number_a_negation_and_a_branch_on_zero_go_by_their_short_names(self):
        self.reads((NOP, "nop"), (move(A0, S0), "move a0, s0"), (addu(A0, ZERO, S0), "move a0, s0"),
                   (or_(A0, S0, ZERO), "move a0, s0"), (addu(A0, ZERO, ZERO), "move a0, zero"),
                   (addiu(V0, ZERO, -1), "li v0, -1"), (ori(V0, ZERO, 0x7FFF), "li v0, 0x7fff"),
                   (A1 << 16 | A0 << 11 | 35, "negu a0, a1"), (beq(ZERO, ZERO, 1), "b 0x80010008"),
                   (beq(A0, ZERO, 1), "beqz a0, 0x80010008"), (bne(A0, ZERO, 1), "bnez a0, 0x80010008"),
                   (bne(ZERO, ZERO, 1), "bnez zero, 0x80010008"))
        self.reads((or_(A0, ZERO, S0), "or a0, zero, s0"), (S0 << 21 | A0 << 11 | 35, "subu a0, s0, zero"),
                   (beq(ZERO, A0, 1), "beq zero, a0, 0x80010008"), (addiu(ZERO, ZERO, 0), "li zero, 0"))

    def test_an_instruction_of_two_registers_names_them_in_the_order_it_takes_them(self):
        def special(fn, s=A0, t=A1, d=V0):
            return s << 21 | t << 16 | d << 11 | fn
        self.reads((special(4), "sllv v0, a1, a0"), (special(6), "srlv v0, a1, a0"), (special(7), "srav v0, a1, a0"),
                   (special(9), "jalr v0, a0"), (special(35), "subu v0, a0, a1"), (special(42), "slt v0, a0, a1"),
                   (special(24), "mult a0, a1"), (special(27), "divu a0, a1"), (special(18), "mflo v0"),
                   (special(17), "mthi a0"), (0x1C00 << 6 | 13, "break 0x1c00"))
        self.reads((special(32), "add v0, a0, a1"), (special(34), "sub v0, a0, a1"), (special(36), "and v0, a0, a1"),
                   (special(38), "xor v0, a0, a1"), (special(39), "nor v0, a0, a1"), (special(43), "sltu v0, a0, a1"),
                   (special(25), "multu a0, a1"), (special(26), "div a0, a1"), (special(16), "mfhi v0"),
                   (special(19), "mtlo a0"), (special(31 << 6 | 2), "srl v0, a1, 31"),
                   (0x1C00 << 6 | 12, "syscall 0x1c00"))

    def test_a_number_is_signed_where_the_console_adds_or_compares_it(self):
        def immediate(op):
            return op << 26 | A0 << 21 | A1 << 16 | 0xFFF8
        self.reads(*((immediate(op), f"{name} a1, -8(a0)") for op, name in (
            (32, "lb"), (33, "lh"), (34, "lwl"), (35, "lw"), (36, "lbu"), (37, "lhu"), (38, "lwr"), (40, "sb"),
            (41, "sh"), (42, "swl"), (43, "sw"), (46, "swr"))))
        self.reads(*((immediate(op), f"{name} a1, a0, -8") for op, name in (
            (8, "addi"), (9, "addiu"), (10, "slti"), (11, "sltiu"))))
        self.reads(*((immediate(op), f"{name} a1, a0, 0xfff8") for op, name in (
            (12, "andi"), (13, "ori"), (14, "xori"))))
        self.reads((immediate(50), "lwc2 $5, -8(a0)"), (immediate(58), "swc2 $5, -8(a0)"))

    def test_a_branch_and_a_jump_say_where_they_go(self):
        for word, name, to in ((beq(A0, A1, 0x7FFF), "beq a0, a1,", PC + 4 + 0x1FFFC),
                               (bne(A0, ZERO, -0x8000), "bnez a0,", PC + 4 - 0x20000),
                               (6 << 26 | A0 << 21 | 2, "blez a0,", PC + 12),
                               (7 << 26 | A0 << 21 | 2, "bgtz a0,", PC + 12),
                               *((1 << 26 | A0 << 21 | rt << 16 | 2, f"{name} a0,", PC + 12) for rt, name in (
                                   (0, "bltz"), (1, "bgez"), (16, "bltzal"), (17, "bgezal"))),
                               (jal(0x8004F7FC), "jal", 0x8004F7FC), (j(PC), "j", PC)):
            self.assertEqual(dis(word, PC), (f"{name} {to:#010x}", to))
        self.assertEqual(dis(j(0x10), 0x7FFFFFFC)[1], 0x80000010, "a jump keeps the place after it by its upper four bits")
        for word in (NOP, JR_RA, V0 << 21 | RA << 11 | 9, lw(RA, 16, SP), 0xFFFFFFFF):
            self.assertIsNone(dis(word, PC)[1])

    def test_every_register_goes_by_its_name(self):
        self.assertEqual([dis(lw(k, 4 * k, k), PC)[0] for k in range(32)],
                         [f"lw {name}, {4 * k}({name})" for k, name in enumerate(REGISTERS)])
        self.assertEqual([REGISTERS[k] for k in (ZERO, AT, V0, A0, 8, S0, 24, 26, 28, SP, 30, RA)],
                         ["zero", "at", "v0", "a0", "t0", "s0", "t8", "k0", "gp", "sp", "fp", "ra"])

    def test_a_coprocessors_registers_go_by_number(self):
        for word, text in ((16 << 26 | V0 << 16 | 12 << 11, "mfc0 v0, $12"),
                           (16 << 26 | 4 << 21 | V0 << 16 | 12 << 11, "mtc0 v0, $12"), (0x42000010, "rfe"),
                           (18 << 26 | V0 << 16 | 25 << 11, "mfc2 v0, $25"),
                           (18 << 26 | 2 << 21 | V0 << 16 | 31 << 11, "cfc2 v0, $31"),
                           (18 << 26 | 4 << 21 | V0 << 16 | 8 << 11, "mtc2 v0, $8"),
                           (18 << 26 | 6 << 21 | V0 << 16 | 8 << 11, "ctc2 v0, $8"),
                           (50 << 26 | A0 << 21 | 2 << 16 | 4, "lwc2 $2, 4(a0)"),
                           (58 << 26 | A0 << 21 | 14 << 16 | 4, "swc2 $14, 4(a0)"), (0x4A180001, "cop2 0x0180001"),
                           (0x4B180001, "cop2 0x1180001")):
            self.assertEqual(dis(word, PC), (text, None))

    def test_what_the_interpreter_runs_has_a_name_of_its_own_and_what_is_no_instruction_is_its_word(self):
        machine, ran, refused = Machine(), [], []
        for word in [op << 26 | A0 << 21 | A1 << 16 | 0x1234 for op in range(2, 64)] \
                + [1 << 26 | A0 << 21 | rt << 16 | 4 for rt in range(32)] \
                + [A0 << 21 | A1 << 16 | A2 << 11 | fn for fn in range(64)]:
            machine.w32(PC, word)
            name = dis(word, PC)[0].split()[0]
            try:
                machine.decode(PC)
                ran.append(name)
            except Fault:
                refused.append(name)
        self.assertNotIn(".word", ran)
        self.assertEqual(len(ran), len(set(ran)))
        self.assertEqual(set(refused), {".word", "syscall", "break", "mtc0", "mtc2", "lwc2", "swc2"})
        self.assertEqual(dis(0xFFFF0000, PC), (".word 0xffff0000", None))


if __name__ == "__main__":
    unittest.main()
