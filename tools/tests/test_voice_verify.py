"""The voice's routines found in a synthetic executable, and what the tool adds
to the model: stdlib only, no disc."""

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
from synthetic import (JR_RA, NOP, Assembly, addiu, addu, jal, lbu, lh, lhu, lui, lw, named, ori, sb,  # noqa: E402
                       sh, sw, word_at)
from oddmap import sound, voice, voicecode  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from oddmap.fixed import FP  # noqa: E402
from oddmap.sound import Effect  # noqa: E402
from oddmap.voice import KEPT, PITCHES, SOUNDING, UNPITCHED, VOICES  # noqa: E402

DICE = list(range(256))
HUM = Effect("Hum", 0, 2, 57, 50, -127, 127)
# a bank of one tone, opened before the one made up as the check opens the one the game's loader keeps
MONK = voice.made_up({0: (127, 64, 1, [dict()])}, (16,))

LOAD, AWAY = 0x80010000, 0x80100000
BANKED, CURSOR, RECORDS, HELD, CHANGED = AWAY + 0x8100, AWAY + 0x8200, AWAY + 0x8300, AWAY + 0x8400, AWAY + 0x8500
MONO, DAMPER, VARIED, HOLD, COUNT = AWAY + 0x9000, AWAY + 0xA100, AWAY + 0xB000, AWAY + 0xC000, AWAY + 0xC100
AT, V0, V1, A0, A1, A2, S0, T0 = 1, 2, 3, 4, 5, 6, 16, 8
TABLED = [Effect("First", 0, 3, 60, 100, -5, 5), Effect("Second", 0, 4, 61, 90, 0, 0),
          Effect("Third", 0, 5, 62, 80, 1, 1)]
ROW = "<3i3h2x"


def executable(tables=1, lone=2, sided=1, unpitched=1, made=3, alike=True, rolls=1, enters=1, third=True, changes=2,
               turned=False, balanced=1, under=8, shared=True, tabled=True, tuned=True, hushes=1, flushes=1, ticks=1,
               set_ups=1, blanks=1, starts=1, handed=True, counted=True, heard=True, sets=1, banks=1, loaders=1,
               twice=True, forms=1, opens=True, after=2, cursors=1, events=1, recorded=1, kept=True, changed=True,
               monos=1, dampers=1, varies=1, holds=1):
    """(a synthetic executable's image, what voicecode.code is to find in it):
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
    code.data += struct.pack("<4H2I", 0x200, 0x201, 0x202, 0x203, voicecode.SPU, voicecode.SPU)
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

    def byte_loads(*at):
        """each byte loaded by name"""
        return [w for a in at for w in (lui(V0, (a + 0x8000) >> 16), lbu(V0, a, V0))]

    leaf = [emit(JR_RA, NOP) for _ in range(9)]
    other, banked, toned, hush, main, event, install, send, freed = leaf
    single, damped = [MONO + 0x10 * k for k in range(monos)], [DAMPER + 0x10 * k for k in range(dampers)]
    held = [COUNT] + [HOLD + 0x10 * k for k in range(holds)]
    assign = emit(*loads(*damped, DAMPER + 0x100, DAMPER + 0x200), JR_RA, NOP)
    noise = emit(*loads(*single, MONO + 0x100, MONO + 0x200, MONO + 0x400), JR_RA, NOP)
    sides = emit(*loads(*single, MONO + 0x100, MONO + 0x200, MONO + 0x300), JR_RA, NOP)
    cleared = stores(MONO, MONO + 0x10, MONO + 0x100, MONO + 0x300, MONO + 0x400, DAMPER, DAMPER + 0x10, DAMPER + 0x100)
    cleared += [w for at in held + [HOLD + 0x200] for w in (lui(AT, (at + 0x8000) >> 16), sb(0, at, AT))]
    roll = emit(*(w for k in range(cursors) for w in (lui(V0, (CURSOR + 0x8000 + 8 * k) >> 16),
                                                      lbu(V0, CURSOR + 8 * k, V0))),
                *((jal(other), NOP, jal(other), NOP, jal(other), NOP) if not rolls else ()), JR_RA, NOP)
    keyed = emit(*(index if tabled else ()), JR_RA, NOP)
    repitch = emit(*index, JR_RA, NOP)
    key_off = emit(jal(other), NOP, JR_RA, NOP)
    allot = emit(*byte_loads(COUNT), *(w for k in range(recorded) for w in named(A1, RECORDS + 0x40 * k)),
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
    flush = [emit(*builds, *loads(MONO + 0x100), *byte_loads(*held, HOLD + 0x300), jal(hush), NOP, JR_RA, NOP)
             for _ in range(flushes)]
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
    return Image(bytes(head + code.data)), voicecode.Code(
        table=table, plain=plain, pitched=pitched[0] if pitched else None, sided=two[0] if two else None, mono=mono,
        stereo=stereo, roll=roll, cursor=CURSOR, enter=enter, change=change, balance=balance, key_on=key_on,
        banked=banked, key_off=key_off, tones=toned, allot=allot, assign=assign, noise=noise, pitch=keyed, sides=sides,
        repitch=repitch, pitches=pitches, hush=hush, flush=drain, tick=tick[0] if tick else None,
        blank=blank[0] if blank else None,
        set_up=set_up[0] if set_up else None, count=16, open=opened, send=send, end=end, event=event,
        bank=BANKED, main=main, volumes=(127, 100), records=RECORDS, kept=HELD, changed=CHANGED, pointers=pointers,
        words=(MONO, DAMPER, VARIED, HOLD))


class Routines(unittest.TestCase):
    def found(self, **shape):
        """(what voicecode.code finds in an executable of a shape, what it was built to hold)"""
        image, want = executable(**shape)
        return voicecode.code(image, TABLED, ROW), want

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
            (dict(holds=0), "0 candidates for the library's hold on silent voices, the byte the set-up stores that"),
            (dict(holds=2), "2 candidates for the library's hold on silent voices"),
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
        about = voicecode.around(image, want.pitches)
        self.assertEqual((sorted(about)[0], sorted(about)[-1], len(about)), (-176, 207, 192))
        self.assertEqual([about[place] for place in (-8, -1, 192, 195, 196, 197)],
                         [0x100, 0x107, 0x200, 0x203, voicecode.SPU & 0xFFFF, voicecode.SPU >> 16])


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
    made.open(MONK)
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
                          ("varied", 1), ("holding", 1), ("holding", 2), ("holding", 0x80), ("holding", 0)])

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
            ("stand", None): 16320, ("word", None): 16, ("blank", None): 3548, ("change", None): 244,
            ("key_on", "keyed"): 309, ("key_on", -1): 7, ("key_on", 0): 128, ("play", "keyed"): 960, ("play", -1): 359,
            ("play", 0): 32, ("play_sides", "keyed"): 108, ("play_sides", -1): 137, ("play_sides", 0): 43,
            ("effect", "keyed"): 16, ("effect", -1): 2, ("effect", 0): 3, ("effect_at", "keyed"): 12,
            ("effect_at", -1): 6, ("effect_at", 0): 3, ("effect_sides", "keyed"): 27, ("effect_sides", -1): 6,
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

    def test_a_word_set_by_hand_is_stored_as_wide_as_the_machine_keeps_it(self):
        image, code = executable()
        console = voice_verify.Console(image, code, ROW)
        for name in voice.WORDS:
            console.word(name, 0x1234)
        self.assertEqual([console.m.r16(at) for at in code.words], [0x1234, 0x1234, 0x1234, 0x34])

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
