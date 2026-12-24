"""A disassembler of the R3000 the PlayStation runs: a word of code as the text
of its instruction, each register by the name compiled code uses it under, a
move, a number loaded, a change of sign and a branch on zero by the short
names an assembler has for them, a branch and a jump by the address it goes
to, and a word that is no instruction it knows as the word."""

REGISTERS = ("zero at v0 v1 a0 a1 a2 a3 t0 t1 t2 t3 t4 t5 t6 t7 "
             "s0 s1 s2 s3 s4 s5 s6 s7 t8 t9 k0 k1 gp sp fp ra").split()

SPECIAL = {
    0: "sll {d}, {t}, {bits}", 2: "srl {d}, {t}, {bits}", 3: "sra {d}, {t}, {bits}",
    4: "sllv {d}, {t}, {s}", 6: "srlv {d}, {t}, {s}", 7: "srav {d}, {t}, {s}",
    8: "jr {s}", 9: "jalr {d}, {s}", 12: "syscall {code:#x}", 13: "break {code:#x}",
    16: "mfhi {d}", 17: "mthi {s}", 18: "mflo {d}", 19: "mtlo {s}",
    24: "mult {s}, {t}", 25: "multu {s}, {t}", 26: "div {s}, {t}", 27: "divu {s}, {t}",
    32: "add {d}, {s}, {t}", 33: "addu {d}, {s}, {t}", 34: "sub {d}, {s}, {t}", 35: "subu {d}, {s}, {t}",
    36: "and {d}, {s}, {t}", 37: "or {d}, {s}, {t}", 38: "xor {d}, {s}, {t}", 39: "nor {d}, {s}, {t}",
    42: "slt {d}, {s}, {t}", 43: "sltu {d}, {s}, {t}",
}
SIGNS = {0: "bltz {s}, {to:#010x}", 1: "bgez {s}, {to:#010x}", 16: "bltzal {s}, {to:#010x}",
         17: "bgezal {s}, {to:#010x}"}
FORMS = {
    2: "j {to:#010x}", 3: "jal {to:#010x}", 4: "beq {s}, {t}, {to:#010x}", 5: "bne {s}, {t}, {to:#010x}",
    6: "blez {s}, {to:#010x}", 7: "bgtz {s}, {to:#010x}",
    8: "addi {t}, {s}, {signed}", 9: "addiu {t}, {s}, {signed}", 10: "slti {t}, {s}, {signed}",
    11: "sltiu {t}, {s}, {signed}", 12: "andi {t}, {s}, {half:#x}", 13: "ori {t}, {s}, {half:#x}",
    14: "xori {t}, {s}, {half:#x}", 15: "lui {t}, {half:#x}",
    32: "lb {t}, {signed}({s})", 33: "lh {t}, {signed}({s})", 34: "lwl {t}, {signed}({s})",
    35: "lw {t}, {signed}({s})", 36: "lbu {t}, {signed}({s})", 37: "lhu {t}, {signed}({s})",
    38: "lwr {t}, {signed}({s})", 40: "sb {t}, {signed}({s})", 41: "sh {t}, {signed}({s})",
    42: "swl {t}, {signed}({s})", 43: "sw {t}, {signed}({s})", 46: "swr {t}, {signed}({s})",
    50: "lwc2 ${rt}, {signed}({s})", 58: "swc2 ${rt}, {signed}({s})",
}
MOVES = {(16, 0): "mfc0 {t}, ${rd}", (16, 4): "mtc0 {t}, ${rd}", (18, 0): "mfc2 {t}, ${rd}", (18, 2): "cfc2 {t}, ${rd}",
         (18, 4): "mtc2 {t}, ${rd}", (18, 6): "ctc2 {t}, ${rd}"}


def _form(op, rs, rt, fn):
    """how the instruction of these fields is written, or None"""
    if op == 0:
        if fn == 33 and not rt or fn == 37 and not rt:
            return "move {d}, {s}"
        if fn == 33 and not rs:
            return "move {d}, {t}"
        return "negu {d}, {t}" if fn == 35 and not rs else SPECIAL.get(fn)
    if op == 1:
        return SIGNS.get(rt)
    if op in (4, 5) and not rt:
        return "b {to:#010x}" if op == 4 and not rs else ("beqz" if op == 4 else "bnez") + " {s}, {to:#010x}"
    if op in (9, 13) and not rs:
        return "li {t}, {signed}" if op == 9 else "li {t}, {half:#x}"
    if op == 16 and rs == 16 and fn == 16:
        return "rfe"
    if op == 18 and rs & 16:
        return "cop2 {command:#09x}"
    return MOVES.get((op, rs)) if op in (16, 18) else FORMS.get(op)


def dis(w, pc):
    """(the text of the word at pc, the address it branches or jumps to, None
    for a word that goes nowhere it names)"""
    if not w:
        return "nop", None
    op, rs, rt, rd, half = w >> 26, w >> 21 & 31, w >> 16 & 31, w >> 11 & 31, w & 0xFFFF
    signed = half - 0x10000 if half & 0x8000 else half
    form, to = _form(op, rs, rt, w & 63), None
    if form is None:
        return f".word {w:#010x}", None
    if op in (2, 3):
        to = (pc + 4) & 0xF0000000 | (w & 0x3FFFFFF) << 2
    elif op in (1, 4, 5, 6, 7):
        to = (pc + 4 + 4 * signed) & 0xFFFFFFFF
    return form.format(s=REGISTERS[rs], t=REGISTERS[rt], d=REGISTERS[rd], rt=rt, rd=rd, bits=w >> 6 & 31, half=half,
                       signed=signed, to=to, code=w >> 6 & 0xFFFFF, command=w & 0x1FFFFFF), to
