"""The reverb's routines found in a synthetic executable, and the check of a
disc's set-up of the reverb beside the model: stdlib only, no disc."""

import contextlib
import io
import struct
import sys
import types
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import reverb_verify  # noqa: E402
import voice_verify  # noqa: E402
from synthetic import JR_RA, NOP, Assembly, addiu, addu, jal, lui, lw, named, ori, sh, sltiu, sw, word_at  # noqa: E402
from oddmap import published, reverbcode, voice, voicecode  # noqa: E402
from oddmap.exe import Image, end  # noqa: E402
from oddmap.r3000 import M32, Fault, signed  # noqa: E402
from oddmap.sound import Level  # noqa: E402
from reverb_verify import Seen  # noqa: E402

LOAD = 0x80010000
EVOL, ESA, CONTROL, REGISTERS = 0x184, 0x1A2, 0x1AA, 0x1C0
WRITE, ADDRESS, SEND = 1, 2, 3
END = 0x80000
AT, V0, V1, A0, A1, A2, S2, SP, RA = 1, 2, 3, 4, 5, 6, 18, 29, 31
ZERO = 0
MODES, MODE = 10, 4
# each mode's work area's start and its preset's words, numbers of their own
STARTS = [0xF000 + 0x100 * mode for mode in range(MODES)]
WORDS = [[mode << 8 | place | 0x8000 * (place % 2) for place in range(32)] for mode in range(MODES)]
# where the executable holds the SPU's address, the table of starts, the presets and a kilobyte of none
POINTER, TABLE = LOAD, LOAD + 4
ROWS = TABLE + 4 * MODES
ZEROS = ROWS + reverbcode.ROW.size * MODES
UNSET = voice_verify.UNSET
BLANK = tuple(0xC000 if at == CONTROL else UNSET for at in range(0, reverb_verify.WIDTH, 2))
PRESET = reverbcode.Preset(MODE, 0xF204, tuple(0x1100 + place for place in range(32)))
LARGE = PRESET._replace(registers=published.STUDIO_LARGE.registers)


def executable(depths=1, handed=True, after=False, typed=1, numbered=True, sets=1, writers=1, enables=1, guards=1,
               transfers=1, waits=True, tabled=1, rowed=1, bounded=1, masks=(0,) * MODES, starts=STARTS,
               buffer=ZEROS):
    """(a synthetic executable's image, the start of the game's sound and
    the loader of a level's banks as voicecode.code finds them, what
    reverbcode.code is to find): the start and the loader with the reverb's
    routines beneath them in the shapes a game's executable compiles them
    to, and the table of presets, each part of the shape set by an argument.
    Beside them are calls a finder is to pass over: the start and the loader
    each call another routine handed a zero and a one, and the loader calls
    one more handed two zeros, which the depth calls too; and the
    parameters build the table of starts as well as the presets', as
    Oddysee's do. The clearing ends on its wait, on its transfer where
    waits is false, or on the guard. The routines run: the depth stores its two arguments as
    the output volume, the type its mode as the work area's start, the
    turning on and off the control register's bit and none, and the
    clearing makes one round of the transfer, of a kilobyte from the buffer
    given; the routine the depth calls besides its parameters returns where
    it is reached, and every other routine the start and the loader call,
    and the transfer and its wait, fault where they run"""
    head = bytearray(0x800)
    struct.pack_into("<I", head, 0x18, LOAD)
    code = Assembly(LOAD)
    code.emit(voicecode.SPU, *starts)
    code.data += b"".join(reverbcode.ROW.pack(mask, *words) for mask, words in zip(masks, WORDS)) + bytes(0x400)
    code.emit(JR_RA, NOP)
    guard, writer, written, spare, twin, aside = (code.emit(JR_RA, NOP) for _ in range(6))
    other, transfer, wait, unwaited = (code.emit(lw(V0, 0, ZERO), JR_RA, NOP) for _ in range(4))

    def calling(*targets):
        return [word for target in targets for word in (jal(target), NOP)]

    def framed(*words):
        """a routine that calls others, its return kept on the stack"""
        return code.emit(addiu(SP, SP, -24), sw(RA, 16, SP), *words, lw(RA, 16, SP), addiu(SP, SP, 24), JR_RA, NOP)

    def zeroed(target):
        return addu(A0, ZERO, ZERO), jal(target), addu(A1, ZERO, ZERO)

    one_zero = (addu(A0, ZERO, ZERO), jal(other), ori(A1, ZERO, 1))

    enable = framed(*calling(guard if guards else spare, *[spare] * (guards == 2)))
    indexed = [word for at in (TABLE, TABLE + 0x40)[:tabled] for word in (lui(AT, (at + 0x8000) >> 16),
                                                                           addu(AT, AT, V1), lw(A0, at, AT))]
    built = [word for at in (TABLE, *((ROWS, ZEROS)[:rowed] or (POINTER,))) for word in named(V1, at)]
    parameters = framed(addu(V1, ZERO, ZERO), *indexed, *built, *calling(guard, *(writer, written)[:writers]))
    depth = framed(*word_at(V0, POINTER), sh(A0, EVOL, V0), sh(A1, EVOL + 2, V0),
                   *calling(*(parameters, spare)[:sets], aside))
    type_ = framed(*(sltiu(V0, A0, MODES), sltiu(V0, A0, MODES + 1))[:bounded], *word_at(V0, POINTER),
                   sh(A0, ESA, V0), *calling(enable, *((parameters, spare)[:sets] or (other,))))
    on = framed(*word_at(V0, POINTER), ori(V1, ZERO, 0x80), sh(V1, CONTROL, V0), jal(enable), addiu(A0, ZERO, 1),
                *calling(*[twin] * (enables == 2)))
    off = framed(*word_at(V0, POINTER), sh(ZERO, CONTROL, V0), jal(enable if enables else spare), addu(A0, ZERO, ZERO),
                 *calling(*[twin] * (enables == 2)))
    clear = framed(*calling(guard, *[spare] * (guards == 2)), ori(A0, ZERO, ADDRESS), lui(A1, 0x7), jal(transfer),
                   ori(A1, A1, 0xFC00), jal(transfer), ori(A0, ZERO, WRITE), ori(A0, ZERO, SEND), *named(A1, buffer),
                   jal(transfer if transfers else other), ori(A2, ZERO, 0x400),
                   *calling(*[unwaited] * 3 * (transfers == 2), *[wait] * (waits is True),
                            *[guard] * (waits == "guard")))
    order = [zeroed(depth), *[(jal(type_), ori(A0, ZERO, MODE) if numbered else addu(A0, S2, ZERO)),
                              (jal(other), NOP)][:typed], (jal(on if handed else other), NOP)]
    if after:
        order = order[-1:] + order[:-1]
    start = framed(jal(other), NOP, *one_zero, *(word for step in order for word in step),
                   *(zeroed(other) if depths == 2 else ()), ori(A0, ZERO, 127), jal(other), ori(A1, ZERO, 100))
    loader = framed(addu(S2, A1, ZERO), jal(off), NOP,
                    *(zeroed(depth) if depths else (ori(A0, ZERO, 1), jal(depth), addu(A1, ZERO, ZERO))), jal(clear),
                    ori(A0, ZERO, MODE), *calling(other), *(zeroed(other) if depths == 2 else ()), *one_zero,
                    *zeroed(aside), *calling(other), addu(A0, S2, ZERO), jal(depth), addu(A1, S2, ZERO), *calling(on))
    return Image(bytes(head + code.data)), types.SimpleNamespace(start=start, loader=loader), reverbcode.Code(
        start=start, loader=loader, depth=depth, type=type_, on=on, off=off, clear=clear, parameters=parameters,
        writer=writer, enable=enable, guard=guard, transfer=transfer, wait=wait, starts=TABLE, rows=ROWS, modes=MODES,
        mode=MODE)


class Routines(unittest.TestCase):
    def found(self, **shape):
        """(what reverbcode.code finds in an executable of a shape, what it was built to hold)"""
        image, voiced, want = executable(**shape)
        return reverbcode.code(image, voiced), want

    def test_the_routines_and_the_table_are_found_from_the_start_and_the_loader_by_what_they_call(self):
        self.assertEqual(*self.found())

    def test_an_executable_of_another_shape_is_refused_by_the_part_that_is_off(self):
        for shape, refusal in [
            (dict(depths=0), "0 candidates for the reverb's depth, the routine the start and the loader both call "
                             "handed two zeros"),
            (dict(depths=2), "2 candidates for the reverb's depth"),
            (dict(handed=False), "the loader's last call is none the start makes, to turn the reverb on by"),
            (dict(after=True), "the start turns the reverb on before it sets its depth, or never"),
            (dict(typed=0), "0 candidates for the reverb's type, the start's call between its depth and its turning "
                            "on"),
            (dict(typed=2), "2 candidates for the reverb's type"),
            (dict(numbered=False), "the start hands the reverb's type no number"),
            (dict(sets=0), "0 candidates for the reverb's parameters, the depth's call that the type makes too"),
            (dict(sets=2), "2 candidates for the reverb's parameters"),
            (dict(writers=0), "0 candidates for the writer of a preset's registers, the parameters' call that nothing "
                              "else makes"),
            (dict(writers=2), "2 candidates for the writer of a preset's registers"),
            (dict(enables=0), "0 candidates for the reverb's enable, the call the turning on and off both make"),
            (dict(enables=2), "2 candidates for the reverb's enable"),
            (dict(guards=0), "0 candidates for the guard on the work area, the enable's call that the clearing makes "
                             "too"),
            (dict(guards=2), "2 candidates for the guard on the work area"),
            (dict(transfers=0), "0 candidates for the transfer to the SPU's memory, the clearing's call made three "
                                "times"),
            (dict(transfers=2), "2 candidates for the transfer to the SPU's memory"),
            (dict(waits=False), "the clearing ends on no call of its own, to wait for a transfer's end by"),
            (dict(waits="guard"), "the clearing ends on no call of its own, to wait for a transfer's end by"),
            (dict(tabled=0), "0 candidates for the work area's starts, the words the parameters load by an index"),
            (dict(tabled=2), "2 candidates for the work area's starts"),
            (dict(rowed=0), "0 candidates for the presets, the one table the parameters build past the work area's "
                            "starts"),
            (dict(rowed=2), "2 candidates for the presets"),
            (dict(bounded=0), "0 candidates for the modes, the number the type holds a mode under"),
            (dict(bounded=2), "2 candidates for the modes"),
        ]:
            with self.subTest(shape=shape):
                with self.assertRaisesRegex(RuntimeError, refusal):
                    self.found(**shape)

    def test_a_preset_is_its_rows_32_words_and_its_work_areas_start_at_the_starts_mode_by_default(self):
        image, _, found = executable()
        self.assertEqual(reverbcode.preset(image, found), reverbcode.Preset(MODE, 0xF400, tuple(WORDS[MODE])))
        self.assertEqual([reverbcode.preset(image, found, mode) for mode in (0, MODES - 1)],
                         [reverbcode.Preset(0, 0xF000, tuple(WORDS[0])), reverbcode.Preset(9, 0xF900, tuple(WORDS[9]))])

    def test_a_preset_off_the_table_of_some_registers_alone_or_off_the_spus_memory_is_refused(self):
        image, _, found = executable()
        for mode in (-1, MODES):
            with self.assertRaisesRegex(ValueError, f"mode {mode} of a table of 10, which the type refuses"):
                reverbcode.preset(image, found, mode)
        image, _, found = executable(masks=(0,) * MODE + (0x10,) + (0,) * (MODES - MODE - 1))
        with self.assertRaisesRegex(ValueError, "the preset of mode 4 writes the registers of mask 0x10 alone, the "
                                                "rest standing as they were"):
            reverbcode.preset(image, found)
        self.assertEqual(reverbcode.preset(image, found, 3).start, 0xF300)
        for start in (0, reverbcode.SPAN):
            image, _, found = executable(starts=STARTS[:MODE] + [start] + STARTS[MODE + 1:])
            with self.assertRaisesRegex(ValueError, f"the work area of mode 4 starts at {start:#x}, off the SPU's "
                                                    "memory"):
                reverbcode.preset(image, found)


def page(**halves):
    """the registers as a reset leaves them, those given by their place in bytes set"""
    held = list(BLANK)
    for at, value in halves.items():
        held[int(at[1:], 16) // 2] = value
    return tuple(held)


def written(before, after):
    """{the place of each register a page changed: what it holds}"""
    return {2 * half: now for half, (was, now) in enumerate(zip(before, after)) if was != now}


def seen(want, held=BLANK):
    """a run that makes the calls given and writes what the model has them write"""
    pages = []
    for call in want:
        held = reverb_verify.holds(held, call, PRESET)
        pages.append(held)
    return Seen(list(want), pages, held, [])


def clearing(start=PRESET.start, chunk=0x400):
    """the transfers a clearing of the work area from a start makes, in rounds of a chunk of none"""
    sent, at = [], start * 8
    while at < END:
        size = min(chunk, END - at)
        sent += [(ADDRESS, at, 0), (WRITE, at, 0), (SEND, size, 0)]
        at += size
    return sent


class Model(unittest.TestCase):
    def test_a_depth_writes_each_sides_output_volume_by_the_depths_law(self):
        self.assertEqual(written(BLANK, reverb_verify.holds(BLANK, ("depth", 16, -1), PRESET)),
                         {EVOL: 0x1020, EVOL + 2: 0xFEFE})

    def test_the_type_writes_the_presets_registers_and_its_work_areas_start_and_leaves_the_output_volume_at_none(self):
        self.assertEqual(written(BLANK, reverb_verify.holds(BLANK, ("type", MODE), PRESET)),
                         {EVOL: 0, EVOL + 2: 0, ESA: 0xF204, **{REGISTERS + 2 * place: 0x1100 + place
                                                                for place in range(32)}})

    def test_the_turning_on_and_off_set_and_clear_the_control_registers_bit_and_the_clearing_writes_nothing(self):
        on = reverb_verify.holds(BLANK, ("on",), PRESET)
        self.assertEqual((written(BLANK, on), reverb_verify.holds(on, ("on",), PRESET)), ({CONTROL: 0xC080}, on))
        self.assertEqual([reverb_verify.holds(on, call, PRESET) for call in (("off",), ("clear", MODE))], [BLANK, on])
        self.assertEqual(reverb_verify.holds(page(x1aa=0xFFFF), ("off",), PRESET), page(x1aa=0xFF7F))

    def test_the_start_sets_the_depth_at_none_and_the_presets_type_and_turns_the_reverb_on(self):
        self.assertEqual(reverb_verify.started(PRESET), [("depth", 0, 0), ("type", MODE), ("on",)])

    def test_the_loader_clears_the_presets_work_area_between_a_depth_of_none_and_the_levels_by_its_low_sixteen_bits(
            self):
        self.assertEqual(reverb_verify.loading(PRESET, 23),
                         [("off",), ("depth", 0, 0), ("clear", MODE), ("depth", 23, 23), ("on",)])
        self.assertEqual([reverb_verify.loading(PRESET._replace(mode=7), depth)[2:4] for depth in (0x10010, 0x8000)],
                         [[("clear", 7), ("depth", 16, 16)], [("clear", 7), ("depth", -0x8000, -0x8000)]])

    def test_a_run_of_the_models_calls_and_registers_comes_to_the_registers_after_its_last(self):
        made = seen(reverb_verify.started(PRESET))
        self.assertEqual(reverb_verify.compare("here", made, BLANK, reverb_verify.started(PRESET), PRESET), made.page)
        self.assertEqual(reverb_verify.compare("here", seen([]), BLANK, [], PRESET), BLANK)

    def test_a_run_names_the_first_call_or_register_the_disc_and_the_model_differ_on(self):
        want = reverb_verify.started(PRESET)
        made = seen(want)
        turned = list(made.pages[1])
        turned[REGISTERS // 2 + 3] ^= 7
        for run, said in (
                (made._replace(calls=made.calls[:2]), "^here: call 3: the disc's none, the model's on\\(\\)$"),
                (made._replace(calls=[made.calls[0], ("type", 5), made.calls[2]]),
                 "^here: call 2: the disc's type\\(5\\), the model's type\\(4\\)$"),
                (made._replace(calls=made.calls + [("off",)]),
                 "^here: call 4: the disc's off\\(\\), the model's none$"),
                (made._replace(pages=[made.pages[0], tuple(turned), made.pages[2]]),
                 "^here, after type\\(4\\): the register vCOMB1: the disc's 1104, the model's 1103$")):
            with self.subTest(said=said):
                with self.assertRaisesRegex(voice_verify.Differs, said):
                    reverb_verify.compare("here", run, BLANK, want, PRESET)
        with self.assertRaisesRegex(voice_verify.Differs,
                                    "^here, at its end: the control register: the disc's C080, the model's C000$"):
            reverb_verify.compare("here", seen([])._replace(page=page(x1aa=0xC080)), BLANK, [], PRESET)

    def test_a_register_is_named_by_what_it_holds_by_the_reverbs_published_name_or_by_its_address(self):
        self.assertEqual([reverb_verify.register(at) for at in (EVOL, EVOL + 2, ESA, CONTROL, REGISTERS, 0x1C6, 0x1FE,
                                                                0x1A0, 0)],
                         ["the reverb's output volume on the left", "the reverb's output volume on the right",
                          "the work area's start", "the control register", "the register dAPF1",
                          "the register vCOMB1", "the register vRIN", "the SPU's register 1F801DA0h",
                          "the SPU's register 1F801C00h"])

    def test_the_preset_is_held_to_the_published_studio_large_word_for_word_and_by_its_work_areas_size(self):
        reverb_verify.pinned("here", LARGE)
        for preset, said in (
                (PRESET, "^here, the preset of mode 4: the register dAPF1: the disc's 1100, the published Studio "
                         "Large's 00E3$"),
                (LARGE._replace(registers=LARGE.registers[:31] + (0x8001,)),
                 "^here, the preset of mode 4: the register vRIN: the disc's 8001, the published Studio Large's "
                 "8000$"),
                (LARGE._replace(start=0xF200), "^here, the preset of mode 4: a work area of 0x7000 bytes, the "
                                               "published Studio Large's of 0x6fe0$")):
            with self.subTest(said=said):
                with self.assertRaisesRegex(voice_verify.Differs, said):
                    reverb_verify.pinned("here", preset)

    def test_a_clearing_that_sends_none_over_the_work_area_counts_its_rounds_and_bytes(self):
        self.assertEqual([reverb_verify.cleared("here", clearing(chunk=chunk), PRESET) for chunk in (0x400, 0x6FE0)],
                         [(28, 0x6FE0), (1, 0x6FE0)])

    def test_a_clearing_that_sends_nothing_or_sends_otherwise_is_named(self):
        sent = clearing()
        for made, said in (
                ([], "^here: the clearing sends nothing, where the model clears the work area$"),
                ([sent[1], sent[0], *sent[2:]], "^here: the clearing's transfer 1 is handed \\[\\(1, 495648, 0\\), "
                                                "\\(2, 495648, 0\\), \\(3, 1024, 0\\)\\], where the model's is an "
                                                "address, a write and its bytes$"),
                (sent[:-1], "^here: the clearing's transfer 28 is handed \\[\\(2, 523296, 0\\), \\(1, 523296, 0\\)\\]"),
                (sent[:3] + [(ADDRESS, 0x79428, 0)] + sent[4:], "^here: the clearing's transfer 2 sends to 79428h, "
                                                                "where the model's work area goes on at 79420h$"),
                (sent[:5] + [(SEND, 0x400, 3)] + sent[6:], "^here: the clearing's transfer 2 sends bytes that are not "
                                                           "none, 3 of its 1,024$"),
                (sent[:-3], "^here: the clearing's transfers end at 7FC20h, where the model's work area ends at "
                            "80000h$"),
                (sent + [(ADDRESS, END, 0), (WRITE, END, 0), (SEND, 8, 0)],
                 "^here: the clearing's transfers end at 80008h, where the model's work area ends at 80000h$")):
            with self.subTest(said=said):
                with self.assertRaisesRegex(voice_verify.Differs, said):
                    reverb_verify.cleared("here", made, PRESET)


class Bare:
    """a machine holding a synthetic executable, its word of the SPU's
    address turned to the page, that calls a routine as the console of
    tools/voice_verify.py does"""
    def __init__(self, image):
        self.m = voice_verify.Wired([POINTER])
        self.m.load(image.load, image.data[image.head:])
        self.m.w32(POINTER, voice_verify.PAGE)

    def call(self, routine, *args, stubs=None):
        self.m.stubs = {} if stubs is None else stubs
        return signed(self.m.call(routine, *args))


class Runs(unittest.TestCase):
    def reverb(self, **shape):
        """(the reverb of a synthetic executable of a shape, its registers reset; what reverbcode finds in it)"""
        image, _, found = executable(**shape)
        made = reverb_verify.Reverb(Bare(image), image, found)
        made.reset()
        return made, found

    def test_a_reset_leaves_every_register_unset_but_the_control_register(self):
        made, _ = self.reverb()
        made.console.m.w16(voice_verify.PAGE + ESA, 0x1234)
        made.reset()
        self.assertEqual(made.page(), BLANK)

    def test_the_start_runs_whole_and_its_calls_of_the_reverb_are_kept_with_their_arguments_and_the_registers_after(
            self):
        made, found = self.reverb()
        run = made.walk(found.start)
        self.assertEqual(run.calls, [("depth", 0, 0), ("type", MODE), ("on",)])
        self.assertEqual([written(BLANK, held) for held in run.pages],
                         [{EVOL: 0, EVOL + 2: 0}, {EVOL: 0, EVOL + 2: 0, ESA: MODE},
                          {EVOL: 0, EVOL + 2: 0, ESA: MODE, CONTROL: 0x80}])
        self.assertEqual((run.page, run.sent), (run.pages[-1], []))

    def test_every_other_call_of_the_start_and_the_loader_is_answered_with_nothing(self):
        made, found = self.reverb()
        for routine in (found.start, found.loader, found.transfer, found.wait):
            with self.assertRaisesRegex(Fault, "0x0 is outside RAM"):
                made.console.call(routine, 1, 2)
        self.assertEqual(len(made.walk(found.start).calls), 3)

    def test_the_loader_runs_whole_and_its_clearings_transfers_are_kept_with_what_each_is_handed(self):
        made, found = self.reverb()
        run = made.walk(found.loader, 0x80012340, -5 & M32)
        self.assertEqual(run.calls, [("off",), ("depth", 0, 0), ("clear", MODE), ("depth", -5, -5), ("on",)])
        self.assertEqual(([held[0] for held in run.sent], run.sent[0][1], run.sent[2][1:]),
                         ([ADDRESS, WRITE, SEND], 0x7FC00, (0x400, 0)))
        self.assertEqual(written(BLANK, run.page), {EVOL: 0xFFFB, EVOL + 2: 0xFFFB, CONTROL: 0x80})
        self.assertEqual(made.walk(found.loader, 0x80012340, 7).calls[3], ("depth", 7, 7))

    def test_a_clearings_bytes_are_counted_by_how_many_are_not_none_and_lie_in_ram(self):
        made, found = self.reverb()
        made.console.m.w8(ZEROS + 9, 1)
        made.console.m.w8(ZEROS + 0x3FF, 0xFF)
        self.assertEqual(made.walk(found.loader, 1, 2).sent[2], (SEND, 0x400, 2))
        made, found = self.reverb(buffer=0x10)
        with self.assertRaisesRegex(Fault, "a transfer of 1024 bytes from 0x10, which lie outside RAM"):
            made.walk(found.loader, 1, 2)
        made, found = self.reverb(buffer=0x801FFE00)
        with self.assertRaisesRegex(Fault, "a transfer of 1024 bytes from 0x801ffe00, which lie outside RAM"):
            made.walk(found.loader, 1, 2)

    def test_a_routine_of_the_reverbs_is_called_by_itself(self):
        made, found = self.reverb()
        made.call("depth", 5, 0x12345)
        made.call("type", 3)
        self.assertEqual(written(BLANK, made.page()), {EVOL: 5, EVOL + 2: 0x2345, ESA: 3})


class Double:
    """a disc's reverb that answers as the model does, the one thing it is
    told turned"""
    def __init__(self, lie=None, preset=PRESET):
        image, _, self.found = executable()
        self.exe, self.lie, self.preset, self.last, self.changed = image, lie, preset, None, False
        self.registers, self.asked = list(BLANK), (set(), set())
        self.console = types.SimpleNamespace(fresh=self.fresh, open=self.open, first={}, sizes={},
                                             m=types.SimpleNamespace(code={}))

    def fresh(self):
        self.last, self.changed = None, False
        self.console.first.clear()
        self.console.sizes.clear()

    def page(self):
        return tuple(self.registers)

    def reset(self):
        self.registers = list(BLANK)

    def open(self, header, bank):
        number = len(self.console.first)
        self.console.first[number], self.console.sizes[number] = 0x202 + 0x100 * number, [0, 0x800, 0x400]
        if self.lie == "opened":
            self.registers[ESA // 2] |= 1
        return number

    def walk(self, routine, *args):
        if routine == self.found.start:
            want = reverb_verify.started(self.preset)
            want = [want[0], want[2], want[1]] if self.lie == "order" else want
        elif args[0] == self.last and self.lie != "again" or self.last is not None and self.lie == "stays":
            want = []
            if self.lie == "touched":
                self.registers[REGISTERS // 2 + 31] ^= 1
        else:
            want = reverb_verify.loading(self.preset, args[1])
            want[3] = ("depth", args[1], args[1]) if self.lie == "uncut" else want[3]
            self.last = args[0]
        pages = []
        for call in want:
            self.registers = list(reverb_verify.holds(self.registers, call, self.preset))
            if call[0] == "type" and self.lie == "type":
                self.registers[REGISTERS // 2 + 3] ^= 1
            pages.append(self.page())
        sent = clearing() if ("clear", MODE) in want else []
        if sent and (self.lie == "sent" or self.lie == "resent" and self.changed):
            sent[5] = (SEND, 0x400, 1)
        self.changed = self.changed or bool(sent)
        return Seen(want, pages, self.page(), sent)

    def call(self, name, *args):
        if name == "depth":
            self.asked[0].add(args[0] & 0xFFFF)
            self.asked[1].add(args[1] & 0xFFFF)
        kept = self.registers[EVOL // 2:EVOL // 2 + 2]
        self.registers = list(reverb_verify.holds(self.registers, (name, *args), self.preset))
        if self.lie == "word" and name == "depth" and args[0] & 0xFFFF == 0x1234:
            self.registers[EVOL // 2 + 1] ^= 1
        if self.lie == "stray" and name == "depth" and args[0] & 0xFFFF == 0x4321:
            self.registers[ESA // 2] ^= 1
        if self.lie == "kept" and name == "type":
            self.registers[EVOL // 2:EVOL // 2 + 2] = kept


BANKS = {"MONK": (b"", None), "ONE": (b"", None)}


class Levels(unittest.TestCase):
    def ran(self, lie=None, depth=16):
        return reverb_verify.level(Double(lie), PRESET, BANKS, "ONE", 0x80012340, depth, "SLUS_000.00 R1 ONE")

    def test_a_levels_run_counts_the_clearings_transfers_and_what_its_banks_leave_under_the_work_area(self):
        self.assertEqual(self.ran(), reverb_verify.Tally(28, 0x6FE0, 0xF204 - 0x482))

    def test_a_levels_run_names_the_first_thing_the_disc_and_the_model_differ_on(self):
        for lie, depth, said in (
                ("order", 16, "^SLUS_000.00 R1 ONE, the start: call 2: the disc's on\\(\\), the model's type\\(4\\)$"),
                ("type", 16, "^SLUS_000.00 R1 ONE, the start, after type\\(4\\): the register vCOMB1: the disc's "
                             "1102, the model's 1103$"),
                ("opened", 16, "^SLUS_000.00 R1 ONE, the banks opened: the work area's start: the disc's F205, the "
                               "model's F204$"),
                ("uncut", 0x8010, "^SLUS_000.00 R1 ONE, the loader: call 4: the disc's depth\\(32784, 32784\\), the "
                                  "model's depth\\(-32752, -32752\\)$"),
                ("sent", 16, "^SLUS_000.00 R1 ONE, the loader: the clearing's transfer 2 sends bytes that are not "
                             "none, 1 of its 1,024$"),
                ("again", 16, "^SLUS_000.00 R1 ONE, the loader again: call 1: the disc's off\\(\\), the model's "
                              "none$"),
                ("touched", 16, "^SLUS_000.00 R1 ONE, the loader again, at its end: the register vRIN: the disc's "
                                "111E, the model's 111F$")):
            with self.subTest(lie=lie):
                with self.assertRaisesRegex(voice_verify.Differs, said):
                    self.ran(lie, depth)

    def test_the_depth_runs_at_every_word_a_side_and_a_word_written_otherwise_is_named(self):
        made = Double()
        reverb_verify.swept(made, PRESET, "SLUS_000.00")
        self.assertEqual(made.asked, (set(range(0x10000)),) * 2)
        made = Double("word")
        with self.assertRaisesRegex(voice_verify.Differs, "^SLUS_000.00, the depth at 0xedcb1234 and 0x1234edcb: the "
                                                          "reverb's output volume on the right: the disc's "
                                                          f"{voice.depth(0xEDCB) ^ 1:04X}, the model's "
                                                          f"{voice.depth(0xEDCB):04X}$"):
            reverb_verify.swept(made, PRESET, "SLUS_000.00")
        self.assertEqual(made.registers[EVOL // 2], voice.depth(0x1234))

    def test_a_depth_that_writes_a_register_besides_its_own_is_named(self):
        with self.assertRaisesRegex(voice_verify.Differs, "^SLUS_000.00, the depth at 0xbcde4321 and 0x4321bcde: the "
                                                          "work area's start: the disc's 0001, the model's 0000$"):
            made = Double("stray")
            made.registers[ESA // 2] = 0
            reverb_verify.swept(made, PRESET, "SLUS_000.00")

    def test_the_levels_are_visited_in_turn_then_each_two_that_share_a_bank_a_sequence_file_or_a_name(self):
        levels = {**Tool.LEVELS, 6: Level("F4", "THREE.VH", "THREE.VB", "F1SEQ.BSQ", 23),
                  7: Level("F1", "FOUR.VH", "FOUR.VB", "F7SEQ.BSQ", 16),
                  8: Level("E1", "FIVE.VH", "FIVE.VB", "E1.BSQ", 0)}
        self.assertEqual(reverb_verify.visits(levels, [1, 3, 4, 6, 7, 8]), [1, 3, 4, 6, 7, 8, 1, 3, 4, 6, 4, 7])
        self.assertEqual(reverb_verify.visits(levels, [8]), [8])
        levels[4] = levels[4]._replace(bsq="R2SEQ.BSQ")
        self.assertEqual(reverb_verify.visits(levels, [1, 3, 4]), [1, 3, 4, 1, 3, 4])

    def test_the_loader_run_level_after_level_reloads_at_every_change_of_level(self):
        lists = {1: 0x80012340, 3: 0x80012350, 4: 0x80012360}
        self.assertEqual(reverb_verify.changes(Double(), PRESET, Tool.LEVELS, lists, [1, 3, 4], "SLUS_000.00"), 4)

    def test_a_change_of_level_that_does_not_reload_or_clears_otherwise_is_named_with_the_level_before_it(self):
        lists = {1: 0x80012340, 3: 0x80012350}
        for lie, held, said in (
                ("stays", lists, "call 1: the disc's none, the model's off\\(\\)$"),
                (None, {1: lists[1], 3: lists[1]}, "call 1: the disc's none, the model's off\\(\\)$"),
                ("resent", lists, "the clearing's transfer 2 sends bytes that are not none, 1 of its 1,024$")):
            with self.subTest(lie=lie, held=held):
                with self.assertRaisesRegex(voice_verify.Differs, "^SLUS_000.00, the loader for R2 ONE after R1 ONE"
                                                                  f"(: |, ){said}"):
                    reverb_verify.changes(Double(lie), PRESET, Tool.LEVELS, held, [1, 3], "SLUS_000.00")

    def test_the_type_after_a_depth_that_is_not_none_leaves_the_output_volume_at_none(self):
        reverb_verify.typed(Double(), PRESET, "SLUS_000.00")
        with self.assertRaisesRegex(voice_verify.Differs, "^SLUS_000.00, type\\(4\\) by itself: the reverb's output "
                                                          "volume on the left: the disc's 1020, the model's 0000$"):
            reverb_verify.typed(Double("kept"), PRESET, "SLUS_000.00")


class Tool(unittest.TestCase):
    LEVELS = {1: Level("R1", "ONE.VH", "ONE.VB", "R1SEQ.BSQ", 16), 3: Level("R2", "ONE.VH", "ONE.VB", "R2SEQ.BSQ", 23),
              4: Level("F1", "TWO.VH", "TWO.VB", "F1SEQ.BSQ", 23)}

    def checked(self, double, places, lists=None):
        """a disc's lines over a double of its reverb, and how many differ"""
        held = ("SLUS_000.00", double, double.preset, self.LEVELS,
                lists or {1: 0x80012340, 3: 0x80012350, 4: 0x80012360}, {**BANKS, "TWO": (b"", None)})
        with mock.patch.object(reverb_verify, "opened", return_value=held) as opened:
            got = reverb_verify.check("a disc", "AO", places, False)
        opened.assert_called_once_with("a disc", "AO")
        return got

    def test_a_discs_lines_say_what_its_start_sets_and_what_each_level_the_changes_the_type_and_the_depth_came_to(
            self):
        double = Double(preset=LARGE)
        total = sum(end(double.exe, getattr(double.found, name)) + 8 - getattr(double.found, name)
                    for name in reverb_verify.MODELLED) // 4
        self.assertEqual(self.checked(double, [1, 3]), ([
            "SLUS_000.00: the start sets the reverb's type to 4, whose row is the published Studio Large word for word "
            "and whose work area, from 79020h, is its published 28,640 bytes",
            "SLUS_000.00 R1 ONE at a depth of 16: the start and the loader set the reverb up as the model has it, the "
            "output volume 1020h a side and the work area cleared in 28 transfers of 28,640 bytes of none, and the "
            "loader run again on the same list touches nothing; the banks end 60,802 eights of bytes under the work "
            "area",
            "SLUS_000.00 R2 ONE at a depth of 23: the start and the loader set the reverb up as the model has it, the "
            "output volume 172Eh a side and the work area cleared in 28 transfers of 28,640 bytes of none, and the "
            "loader run again on the same list touches nothing; the banks end 60,802 eights of bytes under the work "
            "area",
            "SLUS_000.00: the loader run level after level on one machine makes 3 changes of level, every two levels "
            "that share a bank, a sequence file or a name among them, and at every one, each record naming a list of "
            "its own, it turns the reverb off, clears its work area and writes the level's depth, as the model has "
            "it",
            "SLUS_000.00: the type after a depth that is not none leaves the output volume at none, as the model has "
            "it",
            "SLUS_000.00: the depth writes both sides as the model has it at each of 65,536 words a side",
            f"SLUS_000.00: the runs reach 0 of the {total} instructions of the 9 routines the model stands for"], 0))

    def test_a_disc_whose_two_records_name_one_list_fails_the_run_of_levels_at_the_change_between_them(self):
        lines, failed = self.checked(Double(preset=LARGE), [1, 3, 4], {1: 0x80012340, 3: 0x80012340, 4: 0x80012360})
        self.assertEqual((lines[4], failed), ("SLUS_000.00, the loader for R2 ONE after R1 ONE: call 1: the disc's "
                                              "none, the model's off()", 1))

    def test_a_discs_line_for_the_preset_a_level_the_changes_the_type_or_the_depth_that_differs_is_what_differed(
            self):
        lines, failed = self.checked(Double(), [])
        self.assertEqual((lines[0], failed), ("SLUS_000.00, the preset of mode 4: the register dAPF1: the disc's "
                                              "1100, the published Studio Large's 00E3", 1))
        lines, failed = self.checked(Double("type", LARGE), [1])
        self.assertEqual((lines[1], failed), ("SLUS_000.00 R1 ONE, the start, after type(4): the register vCOMB1: "
                                              "the disc's 4FA9, the model's 4FA8", 2))
        for lie, places, line in (("stays", [1, 3], "SLUS_000.00, the loader for R2 ONE after R1 ONE: call 1: the "
                                                    "disc's none, the model's off()"),
                                  ("kept", [1], "SLUS_000.00, type(4) by itself: the reverb's output volume on the "
                                                "left: the disc's 1020, the model's 0000"),
                                  ("word", [1], "SLUS_000.00, the depth at 0xedcb1234 and 0x1234edcb")):
            with self.subTest(lie=lie):
                lines, failed = self.checked(Double(lie, LARGE), places)
                differed = [text for text in lines if text.startswith(line)]
                at = len(places) + ("stays", "kept", "word").index(lie) + 1
                self.assertEqual((differed, failed), ([lines[at]], 1))

    def test_a_discs_last_line_counts_the_instructions_its_runs_reached_and_can_list_the_rest(self):
        image, _, found = executable()
        ran = frozenset(range(LOAD, LOAD + 0x2000, 4)) - {found.depth + 8, found.depth + 12, found.clear}
        total = sum(end(image, getattr(found, name)) + 8 - getattr(found, name)
                    for name in reverb_verify.MODELLED) // 4
        lines = reverb_verify.reached("SLUS_000.00", image, found, ran, True)
        self.assertEqual(lines, [
            f"SLUS_000.00: the runs reach {total - 3} of the {total} instructions of the 9 routines the model "
            "stands for", f"   depth {found.depth:#x}: {found.depth + 8:#x} to {found.depth + 12:#x}",
            f"   clear {found.clear:#x}: {found.clear:#x}"])
        self.assertEqual(reverb_verify.reached("SLUS_000.00", image, found, ran, False), lines[:1])

    def said(self, *argv, held=None):
        """what the tool prints and exits with of the arguments given, a disc's reverb the double given"""
        out, said = io.StringIO(), io.StringIO()
        stopped = None
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(said), \
                mock.patch.object(reverb_verify, "opened", side_effect=held), \
                mock.patch.object(reverb_verify, "executable", return_value=("SLUS_000.00", b"")), \
                mock.patch.object(reverb_verify, "Disc"):
            try:
                reverb_verify.main(list(argv))
            except SystemExit as e:
                stopped = e.code
        return out.getvalue() + said.getvalue(), stopped

    def opening(self, banks=BANKS, refused=(), apart=None):
        """what opening each disc comes to: a double of its reverb over the banks given, or the banks the disc is
        given apart, or a refusal for the discs named"""
        def opened(image, game):
            if image in refused:
                raise RuntimeError("0 candidates for the reverb's depth")
            return ("SLUS_000.00", Double(), PRESET, self.LEVELS, {1: 0x80012340, 3: 0x80012350, 4: 0x80012360},
                    (apart or {}).get(image, banks))
        return opened

    def test_the_tool_asks_for_a_game_and_a_disc(self):
        self.assertIn("--game", self.said()[0])
        with mock.patch.dict(reverb_verify.os.environ, {"ODDWORLD_DISC_AO": ""}):
            self.assertIn("no disc image: pass --disc or set $ODDWORLD_DISC_AO", self.said("--game", "AO")[0])

    def test_each_disc_runs_the_levels_whose_banks_it_holds_and_a_bank_on_no_disc_is_refused(self):
        everything = {**BANKS, "TWO": (b"", None)}
        with mock.patch.object(reverb_verify, "check", return_value=(["a line"], 0)) as checked:
            self.assertEqual(self.said("--game", "AO", "--disc", "one", "two", "three",
                                       held=self.opening(everything, apart={"one": BANKS})),
                             ("a line\na line\na line\n", None))
        self.assertEqual([call.args for call in checked.call_args_list],
                         [("one", "AO", [1, 3], False), ("two", "AO", [1, 3, 4], False),
                          ("three", "AO", [1, 3, 4], False)])
        self.assertEqual(self.said("--game", "AO", "--disc", "one", held=self.opening()),
                         ("", "no bank TWO in the archives of the discs given"))
        self.assertEqual(self.said("--game", "AO", "--disc", "one", held=self.opening({"ONE": (b"", None)})),
                         ("", "SLUS_000.00: no bank MONK in the disc's archives"))

    def test_a_disc_the_finder_refuses_is_named_and_counted(self):
        everything = {**BANKS, "TWO": (b"", None)}
        with mock.patch.object(reverb_verify, "check", return_value=(["a line"], 1)):
            self.assertEqual(self.said("--game", "AO", "--disc", "one", "two",
                                       held=self.opening(everything, refused=("one",))),
                             ("SLUS_000.00: 0 candidates for the reverb's depth\na line\n",
                              "2 lines differ from the model or would not run"))


if __name__ == "__main__":
    unittest.main()
