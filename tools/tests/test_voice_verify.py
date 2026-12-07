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

import sequencer_verify  # noqa: E402
import voice_verify  # noqa: E402
from synthetic import (JR_RA, NOP, Assembly, addiu, addu, jal, lb, lbu, lh, lhu, lui, lw, named, or_,  # noqa: E402
                       ori, sb, sh, slti, sltiu, sw, word_at)
from oddmap import sequencer, sound, voice, voicecode  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from oddmap.fixed import FP  # noqa: E402
from oddmap.sound import Effect  # noqa: E402
from oddmap.voice import KEPT, PITCHES, SOUNDING, UNPITCHED, VOICES  # noqa: E402

DICE = list(range(256))
HUM = Effect("Hum", 0, 2, 57, 50, -127, 127)
# a bank of one tone, opened before the one made up as the check opens the one the game's loader keeps
MONK = voice.made_up({0: (127, 64, 1, [dict()])}, (16,))

LOAD, AWAY = 0x80010000, 0x80100000
BANKED, CURSOR, LEVELS, HELD, CHANGED = AWAY + 0x8100, AWAY + 0x8200, AWAY + 0x8306, AWAY + 0x8400, AWAY + 0x8500
MONO, DAMPER, VARIED, HOLD, COUNT = AWAY + 0x9000, AWAY + 0xA100, AWAY + 0xB000, AWAY + 0xC000, AWAY + 0xC100
GUARD, RESERVED, CURRENT = AWAY + 0xD100, AWAY + 0xE000, AWAY + 0xF100
MASKED = -48                        # the place about the pitch table a double keeps its mask of reserved voices at
ABOUT = {place: 0x1111 for place in range(-176, 208)}
AT, V0, V1, A0, A1, A2, S0, T0 = 1, 2, 3, 4, 5, 6, 16, 8
ZERO = 0
TABLED = [Effect("First", 0, 3, 60, 100, -5, 5), Effect("Second", 0, 4, 61, 90, 0, 0),
          Effect("Third", 0, 5, 62, 80, 1, 1)]
NOTES = [(0, 57, 100, 64), (1, 66, 90, 64), (5, 200, 127, 64)]
CALLED = [(0, 0, 36, 90, 0, 0)]
ROW = "<3i3h2x"


def executable(game="AO", tables=1, lone=2, sided=1, cameras=1, unpitched=1, made=3, alike=True, rolls=1, enters=1,
               third=True, changes=2, turned=False, balanced=1, under=8, shared=True, tabled=True, tuned=True, guards=1,
               blanks=1, ticks=1, flushed=True, set_ups=1, starts=1, handed=True, counted=True, heard=True, sets=1,
               banks=1, loaders=1, twice=True, forms=1, opens=True, after=2, cursors=1, events=1, levelled=1, kept=True,
               stepping=True, changed=1, monos=1, dampers=1, varies=1, holds=1, bytes_=True, hushes=None,
               reserves=None, walks=2, silences=1, currents=1, placed=A0, copied=addu, places=1, decoys=False,
               stops=1, compared=slti, counts=VOICES, notes=1, bares=1):
    """(a synthetic executable's image, what voicecode.code is to find in it):
    the game's calls and players, the library beneath them and the loading
    of a bank in the shapes a game's executable compiles them to, with a
    table of effects and a pitch table, each part of the shape set by an
    argument. Exoddus's pads a routine with words of nothing, reaches the
    pitch table through another register as it keys, loads signed the bytes
    Oddysee's loads as they are, and has an allocator that makes no call and
    loads its mask of reserved voices. Beside the players the key-on is
    called by the player of a note with no row, which rolls, and by a
    routine that does not. A flush that does not step along the
    voices' levels from their table's address stores each by an index, and a
    key-off by place that copies its argument to another register stores
    that one"""
    theirs = game == "AE"
    hushes, reserves = int(not theirs) if hushes is None else hushes, int(theirs) if reserves is None else reserves
    head = bytearray(0x800)
    struct.pack_into("<I", head, 0x18, LOAD)
    code = Assembly(LOAD)
    packed = b"".join(struct.pack(ROW, *row[1:]) for row in TABLED)
    table = LOAD + 0x40
    code.data += bytes(0x40) + packed * tables + bytes(0x40 + len(packed) * (1 - tables))
    code.data += struct.pack("<8H", *range(0x100, 0x108))
    pitches = LOAD + len(code.data)
    code.data += struct.pack("<192H", *(PITCHES if tuned else PITCHES[:100] + (0,) + PITCHES[101:]))
    code.data += struct.pack("<4H2I", 0x200, 0x201, 0x202, 0x203, voicecode.SPU, voicecode.SPU)
    pointers = [LOAD + len(code.data) - 8, LOAD + len(code.data) - 4]

    def emit(*words):
        """a routine, past the words of nothing Exoddus's build pads one with"""
        code.emit(*[NOP] * (2 * theirs))
        return code.emit(*words)

    def index(base):
        """the pitch table reached by an index through a register, beside a
        table of bytes so reached and a half loaded by name"""
        return (lui(base, (pitches + 0x8000) >> 16), addu(base, base, V1), lhu(V1, pitches, base),
                lui(AT, (AWAY + 0x8000) >> 16), addu(AT, AT, V1), lbu(V0, AWAY, AT),
                lui(AT, (AWAY + 0x8040) >> 16), NOP, lhu(V0, AWAY + 0x40, AT))

    def indexed(op, at):
        """a table reached by an index with a load or a store"""
        return lui(AT, (at + 0x8000) >> 16), addu(AT, AT, V1), op(V0, at, AT)

    def loads(*halves):
        """each half loaded by name, the ones at an odd 0x100 unsigned"""
        return [w for at in halves for w in (lui(V0, (at + 0x8000) >> 16), (lhu if at & 0x100 else lh)(V0, at, V0))]

    def stores(*halves):
        """each half stored by name"""
        return [w for at in halves for w in (lui(AT, (at + 0x8000) >> 16), sh(0, at, AT))]

    def byte_loads(*at, signed=False):
        """each byte loaded by name"""
        return [w for a in at for w in (lui(V0, (a + 0x8000) >> 16), (lb if signed else lbu)(V0, a, V0))]

    leaf = [emit(JR_RA, NOP) for _ in range(9)]
    other, banked, toned, hush, main, event, install, send, freed = leaf
    single, damped = [MONO + 0x10 * k for k in range(monos)], [DAMPER + 0x10 * k for k in range(dampers)]
    held = [COUNT] + [HOLD + 0x10 * k for k in range(holds)]
    assign = emit(*loads(*damped, DAMPER + 0x100, DAMPER + 0x200),
                  *(w for k in range(levelled) for w in indexed(sh, LEVELS + 0x40 * k)), *indexed(sh, HELD + 6),
                  *(w for k in range(changed) for w in indexed(lbu, CHANGED + 0x40 * k)), *indexed(sb, CHANGED),
                  JR_RA, NOP)
    noise = emit(*loads(*single, MONO + 0x100, MONO + 0x200, MONO + 0x400, MONO + 0x500), JR_RA, NOP)
    sides = emit(*loads(*single, MONO + 0x100, MONO + 0x200, MONO + 0x300, MONO + 0x500), JR_RA, NOP)
    cleared = stores(MONO, MONO + 0x10, MONO + 0x100, MONO + 0x300, MONO + 0x400, MONO + 0x500, DAMPER, DAMPER + 0x10,
                     DAMPER + 0x100)
    cleared += [w for at in held + [HOLD + 0x200] for w in (lui(AT, (at + 0x8000) >> 16), sb(0, at, AT))]
    roll = emit(*(w for k in range(cursors) for w in (lui(V0, (CURSOR + 0x8000 + 8 * k) >> 16),
                                                      lbu(V0, CURSOR + 8 * k, V0))),
                *((jal(other), NOP, jal(other), NOP, jal(other), NOP) if not rolls else ()), JR_RA, NOP)
    keyed = emit(*(index(V1 if theirs else AT) if tabled else ()), *indexed(lhu, AWAY + 0x80), JR_RA, NOP)
    repitch = emit(*index(AT), *indexed(lhu, AWAY + 0xC0), JR_RA, NOP)
    silence = emit(JR_RA, NOP)
    voice_off = emit(*loads(CURRENT, CURRENT + 0x10), JR_RA, NOP)
    key_off = emit(*(w for target in (silence, voice_off, other)[:walks] for w in (jal(target), NOP)),
                   *(w for k in range(currents) for w in (lui(AT, (CURRENT + 0x10 * k + 0x8000) >> 16),
                                                          sh(V0, CURRENT + 0x10 * k, AT))), JR_RA, NOP)
    for _ in range(silences - 1):
        emit(jal(silence), NOP, JR_RA, NOP)
    place_off = [emit(*(copied(A1, A0, ZERO),) * (placed == A1), lui(AT, (CURRENT + 0x8000) >> 16),
                      sh(placed, CURRENT, AT), jal(voice_off), NOP, JR_RA, NOP) for _ in range(places)]
    upper = (CURRENT + 0x8000) >> 16
    for decoy in ((addu(A1, A0, A0), lui(AT, upper), sh(A1, CURRENT, AT)), (lui(AT, upper), sh(A0, CURRENT, V1)),
                  (addiu(A0, ZERO, 5), lui(AT, upper), sh(A0, CURRENT, AT)),
                  (lui(A0, upper), sh(A0, CURRENT, A0)))[:4 * decoys]:
        emit(*decoy, jal(voice_off), NOP, JR_RA, NOP)
    stop = [emit(compared(V0, S0, counts), jal(place_off[0] if place_off else other), NOP, JR_RA, NOP)
            for _ in range(stops)]
    allot = emit(*byte_loads(COUNT, signed=theirs),
                 *(w for k in range(reserves) for w in word_at(V0, RESERVED + 16 * k)),
                 lui(A1, (AWAY + 0x8000) >> 16), addiu(V0, A1, AWAY),
                 *(w for target in (hush, other)[:hushes] for w in (jal(target), NOP)), JR_RA, NOP)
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
    listed += loads(*(VARIED + 0x10 * k for k in range(varies))) + stores(*(GUARD + 0x10 * k for k in range(guards)))
    mono = emit(*(w for target in order for w in (jal(target), NOP)), *listed, *stores(GUARD + 0x200), JR_RA, NOP)
    stereo = emit(*(w for target in (order[:3] if alike else order[:2] + [other]) for w in (jal(target), NOP)), *listed,
                  *stores(GUARD + 0x300), JR_RA, NOP)
    guarded = loads(*(VARIED + 0x10 * k for k in range(varies))) + stores(*(GUARD + 0x10 * k for k in range(guards)))
    note = [emit(jal(order[0]), NOP, jal(roll), NOP, jal(change), NOP, *guarded, JR_RA, NOP) for _ in range(notes)]
    for _ in range(bares):
        emit(jal(order[0]), NOP, JR_RA, NOP)
    plain = emit(*named(V0, table), ori(A2, 0, UNPITCHED) if unpitched else NOP, jal(mono), NOP, JR_RA, NOP)
    pitched = [emit(*named(V0, table), ori(A2, 0, UNPITCHED if unpitched == 2 else 0x1234), addiu(A1, A1, UNPITCHED),
                    jal(mono), NOP, JR_RA, NOP) for _ in range(lone - 1)]
    two = [emit(*named(V0, table), jal(stereo), NOP, JR_RA, NOP) for _ in range(sided)]
    camera = [emit(*named(V0, table), jal(mono), NOP, jal(stereo), NOP, jal(mono), NOP, JR_RA, NOP)
              for _ in range(cameras)]
    builds = (*(named(V0, HELD) if kept else ()), *named(A1, CHANGED), *named(V1, CHANGED + VOICES),
              *(w for k in range(max(levelled, 1))
                for w in (named(S0, LEVELS + 0x40 * k) if stepping else indexed(sh, LEVELS + 0x40 * k))))
    flush = emit(*builds, *loads(MONO + 0x100), *byte_loads(*held, HOLD + 0x300, signed=theirs),
                 *(byte_loads(MONO + 0x500) if bytes_ else ()), jal(other), NOP, JR_RA, NOP)
    tick = [emit(*((jal(flush), NOP) if flushed else ()), *((jal(other), NOP) if flushed else ()), JR_RA, NOP)
            for _ in range(2)]
    set_up = [emit(*named(V1, HELD), *cleared, jal(other), NOP, jal(voice_off), NOP, jal(flush), NOP, JR_RA, NOP)
              for _ in range(set_ups)]
    for _ in range(sets):
        emit(jal(set_up[0] if set_up else other), addiu(A0, 0, 16) if counted else lw(A0, 8, A1), JR_RA, NOP)
    blank = [emit(lui(V0, (GUARD + 0x8000) >> 16), (lhu if theirs else lh)(V0, GUARD, V0),
                  *(w for target in tick[:ticks] for w in (jal(target), NOP)), JR_RA, NOP) for _ in range(blanks)]
    sets_main = (jal(install), NOP, ori(A0, 0, 127), jal(main), ori(A1, 0, 100) if heard else NOP)
    start = [emit(*named(A0, blank[0] if blank else LOAD), *(sets_main if handed else ()), JR_RA, NOP)
             for _ in range(starts)]
    form = [emit(lui(V1, 0x56), lw(A1, 0, A0), ori(V1, V1, 0x4142), JR_RA, NOP) for _ in range(forms)]
    opened = emit(jal(form[0] if form else other), NOP, JR_RA, NOP)
    wait = emit(*(w for k in range(events) for w in (jal(event if not k else other), NOP)), JR_RA, NOP)
    end = emit(jal(wait), NOP, JR_RA, NOP)
    each = emit(jal(other), NOP, *(w for target in ([opened] if opens else []) + [send, end, freed][:after]
                                   for w in (jal(target), NOP)), JR_RA, NOP)
    loader = [emit(lui(AT, (BANKED + 0x8000) >> 16), sw(S0, BANKED, AT), jal(other), NOP, jal(each), NOP,
                   *((jal(each), NOP) if twice else ()), jal(other), NOP, JR_RA, NOP) for _ in range(loaders)]
    emit(lui(AT, (BANKED + 0x8000) >> 16), sw(0, BANKED, AT), jal(each), NOP, JR_RA, NOP)
    return Image(bytes(head + code.data)), voicecode.Code(
        table=table, plain=plain, pitched=pitched[0] if pitched else None, sided=two[0] if two else None,
        camera=camera[0] if camera else None, mono=mono,
        stereo=stereo, note=note[0] if note else None, roll=roll, cursor=CURSOR, enter=enter, change=change,
        balance=balance, key_on=key_on,
        banked=banked, key_off=key_off, silence=silence, voice_off=voice_off,
        place_off=place_off[0] if place_off else None,
        stop=stop[0] if stop else None, tones=toned, allot=allot, assign=assign, noise=noise, pitch=keyed, sides=sides,
        repitch=repitch, pitches=pitches, hush=None if theirs else hush, flush=flush, tick=tick[0],
        blank=blank[0] if blank else None,
        set_up=set_up[0] if set_up else None, count=16, loader=loader[0] if loader else None, open=opened, send=send,
        end=end, event=event, bank=BANKED, start=start[0] if start else None, main=main, volumes=(127, 100),
        levels=LEVELS, kept=HELD, changed=CHANGED, pointers=pointers,
        words=(MONO, DAMPER, VARIED, HOLD) + (RESERVED,) * theirs)


class Routines(unittest.TestCase):
    def found(self, game="AO", **shape):
        """(what voicecode.code finds in a game's executable of a shape, what it was built to hold)"""
        image, want = executable(game, **shape)
        return voicecode.code(game, image, TABLED, ROW), want

    def test_the_routines_are_found_by_what_they_build_call_load_and_store_in_either_build(self):
        self.assertEqual(*self.found())
        self.assertEqual(*self.found("AE"))
        self.assertEqual((self.found()[0].hush is None, self.found("AE")[0].hush, len(self.found("AE")[0].words)),
                         (False, None, 5))

    def test_the_change_of_pitch_makes_its_two_calls_in_either_order(self):
        self.assertEqual(*self.found(turned=True))

    def test_the_flush_steps_along_the_voices_levels_or_stores_each_by_an_index(self):
        self.assertEqual(*self.found(stepping=False))
        self.assertEqual(*self.found("AE", stepping=False))

    def test_a_key_off_by_place_stores_its_argument_from_its_own_register_or_one_it_copies_it_to(self):
        for shape in (dict(placed=A1), dict(placed=A1, copied=or_), dict(decoys=True)):
            self.assertEqual(*self.found(**shape))
            self.assertEqual(*self.found("AE", **shape))

    def test_the_games_stop_compares_with_the_24_voices_signed_or_not(self):
        self.assertEqual(*self.found(compared=sltiu))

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
            (dict(cameras=0), "0 candidates for the call by the camera, the one of the game's calls that calls both "
                              "players"),
            (dict(cameras=2), "2 candidates for the call by the camera"),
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
            (dict(walks=1), "the key-off of a note makes 1 calls, not two"),
            (dict(walks=3), "the key-off of a note makes 3 calls, not two"),
            (dict(silences=2), "0 candidates for the silencing of a voice of noise, the call of the key-off of a "
                               "note's that nothing else makes"),
            (dict(currents=0), "0 candidates for the voice a key-off of a voice keys off, the half it loads by name"),
            (dict(currents=2), "2 candidates for the voice a key-off of a voice keys off"),
            (dict(placed=V0), "0 candidates for the key-off of a voice by its place, the caller of the key-off of a "
                              "voice that stores its first argument"),
            (dict(places=2), "2 candidates for the key-off of a voice by its place"),
            (dict(stops=0), "0 candidates for the game's stop of a mask, the caller of the key-off by place that "
                            "compares a number with the 24 voices"),
            (dict(stops=2), "2 candidates for the game's stop of a mask"),
            (dict(counts=23), "0 candidates for the game's stop of a mask"),
            (dict(third=False), "0 candidates for the change of pitch, a player's third call"),
            (dict(changes=1), "2 candidates for the library's key-on"),
            (dict(changes=3), "2 candidates for the pitch of a change"),
            (dict(tabled=False), "0 candidates for the pitch table, the halves both pitches load by an index"),
            (dict(tuned=False), "the pitch table is not the model's"),
            (dict(guards=0), "0 candidates for the guard about a key-on, the half both players store by name"),
            (dict(guards=2), "2 candidates for the guard about a key-on"),
            (dict(blanks=0), "0 candidates for the game's routine for a vertical blank, the one that loads the guard"),
            (dict(blanks=2), "2 candidates for the game's routine for a vertical blank"),
            (dict(ticks=0), "0 candidates for the library's tick, the blank routine's one call"),
            (dict(ticks=2), "2 candidates for the library's tick"),
            (dict(flushed=False), "the library's tick makes no call to open on the flush by"),
            (dict(set_ups=0), "0 candidates for the voices' set-up, the flush's caller that ends on it"),
            (dict(set_ups=2), "2 candidates for the voices' set-up"),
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
            (dict(bytes_=False), "2 candidates for the library's mono word"),
            (dict(dampers=0), "0 candidates for the library's damper, the half the set-up stores that the sample"),
            (dict(dampers=2), "2 candidates for the library's damper"),
            (dict(varies=0), "0 candidates for the game's word for a varied pitch, the half the players load"),
            (dict(varies=2), "2 candidates for the game's word for a varied pitch"),
            (dict(holds=0), "0 candidates for the library's hold on silent voices, the byte the set-up stores that"),
            (dict(holds=2), "2 candidates for the library's hold on silent voices"),
            (dict(hushes=0), "the allocator makes 0 calls and loads 0 words by name, where Oddysee's makes one call"),
            (dict(hushes=2), "the allocator makes 2 calls and loads 0 words by name"),
            (dict(reserves=1), "the allocator makes 1 calls and loads 1 words by name"),
            (dict(game="AE", reserves=0), "the allocator makes 0 calls and loads 0 words by name"),
            (dict(game="AE", reserves=2), "the allocator makes 0 calls and loads 2 words by name"),
            (dict(game="AE", hushes=1), "the allocator makes 1 calls and loads 1 words by name"),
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
            (dict(levelled=0), "0 candidates for the voices' levels, the table the flush builds or stores at by an "
                               "index that the sample"),
            (dict(levelled=2), "2 candidates for the voices' levels"),
            (dict(levelled=0, stepping=False), "0 candidates for the voices' levels"),
            (dict(levelled=2, stepping=False), "2 candidates for the voices' levels"),
            (dict(kept=False), "0 candidates for the words kept for the SPU"),
            (dict(changed=0), "0 candidates for what changed of each voice, the bytes the sample and envelope load"),
            (dict(changed=2), "2 candidates for what changed of each voice"),
            (dict(notes=0), "0 candidates for the player of a note with no row, the caller of the library's key-on "
                            "besides the players that rolls"),
            (dict(notes=2), "2 candidates for the player of a note with no row"),
        ]:
            with self.subTest(shape=shape):
                with self.assertRaisesRegex(RuntimeError, refusal):
                    self.found(**shape)

    def test_a_build_of_the_library_is_found_under_its_own_game_alone(self):
        for game, other in (("AO", "AE"), ("AE", "AO")):
            with self.assertRaisesRegex(RuntimeError, "the allocator makes"):
                voicecode.code(other, executable(game)[0], TABLED, ROW)
        with self.assertRaisesRegex(RuntimeError, "ZZ's is no build of the library the finder knows"):
            voicecode.code("ZZ", executable()[0], TABLED, ROW)


class Double:
    """a console that answers as a model of its own does, some word of it
    turned if told to"""
    def __init__(self, made, lie=None):
        self.world, self.lie, self.code = made, lie, types.SimpleNamespace(cursor=0, volumes=(127, 100))
        self.m = types.SimpleNamespace(steps=0, code={}, r8=lambda addr: made.cursor ^ (lie == "cursor"),
                                       w8=lambda addr, value: setattr(made, "cursor", value))

    def address(self, number, body):
        return 0 if body is None else 0x100 * number + body

    def stand(self, index, **fields):
        for name, value in fields.items():
            setattr(self.world.voices[index], name, value)

    def word(self, name, value):
        setattr(self.world, name, value)
        if name == "reserved":
            self.world.around.update({MASKED: value & 0xFFFF, MASKED + 1: value >> 16 & 0xFFFF})

    def fresh(self):
        pass

    def open(self, header, bank):
        return self.world.open(bank)

    def level(self, numbers):
        self.world.blocks = list(numbers)

    def around(self):
        return {place: held ^ (self.lie == "about") for place, held in self.world.around.items()}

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
        return held, [handed.on ^ (self.lie == "keyed"), handed.off ^ (self.lie == "off"),
                      handed.reverb ^ (self.lie == "sent")]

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


def hand(game="AO"):
    """(a game's model with the bank made up open after another, a table of rows over its programs, the steps by
    hand)"""
    bank, steps = voice.by_hand(game)
    made = voice.World(game, DICE, 0, ABOUT)
    made.open(MONK)
    made.blocks = [made.open(bank), voice.BANKS - 1]
    return made, [Effect("", 0, number % 5, 60, 50 + number, -number, number) for number in range(113)], steps


def take(made, rows, step, answered=None):
    """a step of a run taken on a model alone, a stop of None being of what
    the call before it answered: what it answers"""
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
        args = [answered] if kind == "stop" and args[0] is None else args
        return getattr(made, kind)(*((rows, *args) if kind.startswith("effect") else args))


def taking(made, rows, steps):
    """[what each step of a run taken on a model alone answers]"""
    out, answered = [], None
    for step in steps:
        out.append(take(made, rows, step, answered))
        answered = out[-1] if step[0] not in ("blank", "stand", "cursor", "word", "main") else answered
    return out


def taken(lie=None, steps=None, game="AO"):
    """a run of a game's steps by hand, or of others, on a model beside a double of it"""
    made, rows, by_hand = hand(game)
    return voice_verify.run(Double(hand(game)[0], lie), made, rows, by_hand if steps is None else steps, "by hand")


class Verifier(unittest.TestCase):
    def test_the_bank_made_up_is_one_the_reader_reads_back_and_its_steps_are_the_same_every_time(self):
        bank, steps = voice.by_hand("AO")
        self.assertEqual(sound.bank(voice.written(bank), b"".join(bank.bodies)), bank)
        self.assertEqual(voice.by_hand("AO"), (bank, steps))
        self.assertNotEqual(voice.by_hand("AO", 2)[1], steps)
        self.assertEqual(steps[0], ("key_on", 1, 1, 0, 90, 90))
        for game in ("AO", "AE"):
            made = hand(game)[0]
            made.around = {}
            with self.assertRaisesRegex(ValueError, "a pitch read -97 halves off its table"):
                take(made, [], steps[0])
        self.assertEqual((bank.header.volume, {at: bank.programs[at].tones for at in bank.tones}),
                         (200, {0: 3, 1: 3, 2: 16, 4: 1, 5: 4, 100: 255, 101: 128}))
        self.assertEqual([step[1:] for step in steps if step[0] == "word"],
                         [("mono", 1), ("mono", 2), ("mono", 0xFFFF), ("mono", 0), ("damper", 2), ("damper", 1),
                          ("damper", 0xFFFF), ("damper", 0), ("varied", 0), ("varied", 2), ("varied", 0x8000),
                          ("varied", 1), ("holding", 1), ("holding", 2), ("holding", 0x80), ("holding", 0)])

    def test_exodduss_steps_are_oddysees_and_then_its_two_long_programs_and_its_mask_of_reserved_voices(self):
        (bank, steps), (theirs, more) = voice.by_hand("AO"), voice.by_hand("AE")
        self.assertEqual((theirs, more[:len(steps)]), (bank, steps))
        self.assertEqual([step for step in more[len(steps):] if step[0] not in ("blank", "stand", "word")][:4],
                         [("play", Effect("", 0, 100, 60, 100, -3, 3), 100, UNPITCHED, UNPITCHED),
                          ("play_sides", Effect("", 0, 101, 60, 100, -3, 3), 90, 30, 0, 0),
                          ("key_on", 1, 100, 60, 80, 80), ("key_on", 1, 101, 0, 80, 80)])
        words = [step[1:] for step in more if step[0] == "word"]
        self.assertEqual(words[16:22], [("reserved", value) for value in (1, 0xAAAAAA, 0xFFFFFE, 0xFFFFFF, 1 << 24, 0)])
        self.assertEqual((len(words), {name for name, _ in words[22:]}, words[-1]),
                         (143, {"reserved"}, ("reserved", 0)))
        masks = [value for _, value in words[22:-1]]
        self.assertEqual((len(set(masks)), max(masks) < 1 << 24, min(masks) > 0), (120, True, True))
        self.assertEqual([step for step in more[len(steps):] if step[0] == "change"],
                         [("change", index, 1, 1, 66, 63, fine) for fine in (20, 28) for index in range(VOICES)] * 6)
        self.assertEqual([voice.repitch(63, fine, theirs.tones[1][2], {place: 0x8000})
                          for fine, place in ((20, MASKED), (28, MASKED + 1))], [0x400, 0x400])

    def test_the_steps_by_hand_run_every_line_of_the_law_but_its_refusals(self):
        law = {"build", "_signed", "clamp", "thirds", "balance", "tones", "body", "half", "_whole", "_raised", "pitch",
               "repitch", "bend", "sides", "_row", "asked", "own", "effect", "effect_at", "effect_sides", "effect_camera",
               "play", "play_sides", "play_note", "keyed", "key_on", "key_on_note", "_key_on", "allot", "change",
               "_off", "key_off",
               "key_off_note", "key_off_kind", "stop", "blank", "byte", "roll"}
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

        sys.settrace(trace)
        try:
            for game in ("AO", "AE"):
                made, rows, steps = hand(game)
                taking(made, rows, steps)
        finally:
            sys.settrace(None)
        self.assertEqual(sorted(lines), [])

    def test_each_games_model_takes_every_step_by_hand(self):
        both = {("stand", None): 18240, ("effect", "keyed"): 51, ("effect", -1): 2, ("effect", 0): 3,
                ("effect_at", "keyed"): 22, ("effect_at", -1): 6, ("effect_at", 0): 3,
                ("effect_sides", "keyed"): 37, ("effect_sides", -1): 6, ("effect_sides", 0): 4,
                ("effect_camera", "keyed"): 47, ("effect_camera", -1): 6, ("effect_camera", 0): 3,
                ("key_off", -1): 30, ("key_off", 0): 322, ("play_note", "keyed"): 290, ("play_note", -1): 183,
                ("play_note", 0): 11}
        for game, apart in (
                ("AO", {("word", None): 16, ("blank", None): 4675, ("change", None): 268, ("key_on", "keyed"): 349,
                        ("key_on", -1): 53, ("key_on", 0): 134, ("play", "keyed"): 1080, ("play", -1): 373,
                        ("play", 0): 32, ("play_sides", "keyed"): 127, ("play_sides", -1): 138,
                        ("play_sides", 0): 43, ("stop", None): 348, ("key_off_note", "keyed"): 4,
                        ("key_off_note", 0): 9, ("key_on_note", "keyed"): 81, ("key_on_note", -1): 48,
                        ("key_on_note", 0): 1, ("key_off_kind", None): 5}),
                ("AE", {("word", None): 143, ("blank", None): 4904, ("change", None): 556, ("key_on", "keyed"): 364,
                        ("key_on", -1): 22, ("key_on", 0): 164, ("play", "keyed"): 1198, ("play", -1): 387,
                        ("play", 0): 45, ("play_sides", "keyed"): 119, ("play_sides", -1): 140,
                        ("play_sides", 0): 56, ("stand", None): 21120, ("stop", None): 354,
                        ("key_off_note", "keyed"): 7, ("key_off_note", 0): 12, ("key_on_note", "keyed"): 88,
                        ("key_on_note", -1): 38, ("key_on_note", 0): 22, ("key_off_kind", None): 17})):
            made, rows, steps = hand(game)
            answers = collections.Counter((step[0], "keyed" if got and got > 0 else got)
                                          for step, got in zip(steps, taking(made, rows, steps)))
            self.assertEqual(answers, {**both, **apart}, game)

    def checked(self, game, bank, lie=None):
        """a game's check of a bank, or with none of the steps by hand, over a double of its console"""
        banks = {"MONK": (b"", MONK), "ONE": (b"", voice.by_hand(game)[0])}
        double, rows = Double(voice.World(game, DICE, 0, ABOUT), lie), TABLED if bank else hand(game)[1]
        made = (double, rows, DICE, banks, NOTES, CALLED)
        with mock.patch.object(voice_verify, "opened", return_value=made) as opened:
            got = voice_verify.check(("a disc", game, bank, 3))
        opened.assert_called_once_with("a disc", game)
        return got

    def test_a_check_takes_its_games_steps_on_its_games_model(self):
        for game, by_hand, swept in (("AO", (4119, 4675), (720, 244)), ("AE", (4615, 4904), (739, 246))):
            got = self.checked(game, "")
            self.assertEqual((got.calls, got.blanks), by_hand, game)
            got = self.checked(game, "ONE")
            self.assertEqual((got.calls, got.blanks), swept, game)
        self.assertRegex(self.checked("AE", "", "pitch"),
                         "^by hand, step 12, key_on .*: voice 1's pitch: the disc's 4097, the model's 4096$")
        self.assertRegex(self.checked("AO", "ONE", "answer"), "^ONE, step 797, effect .*: what the call answers: ")

    def test_a_run_counts_what_its_steps_came_to(self):
        steps = [("main", 127, 127), ("cursor", 9), ("word", "damper", 2),
                 ("play", HUM._replace(program=0), 24, UNPITCHED, UNPITCHED),
                 ("blank", [0] * VOICES), ("change", 0, 1, 0, 57, 58, 0), ("change", 1, 1, 0, 57, 58, 0)]
        steps += [("stand", index, dict(on=False, level=1)) for index in range(VOICES)]
        steps += [("play", HUM._replace(program=0), 24, 0, 300), ("key_on", 1, 120, 60, 24, 24), ("effect", 3, 0, 0),
                  ("effect_camera", 4, 0, 0)]
        steps += [("blank", [0] * VOICES)] * 17
        steps += [("key_on", 1, 0, 57, 24, 24), ("stop", None), ("blank", [0] * VOICES), ("key_on", 1, 0, 57, 0, 0),
                  ("key_off", 30), ("key_on_note", 3, 1, 0, 57, 100, 64, 127, 127, 127),
                  ("key_on_note", 3, 1, 0, 57, 0, 64, 127, 127, 127), ("key_off_kind", 3),
                  ("play_note", 1, 0, 57, 24, 0, 300)]
        got = taken(steps=steps)
        self.assertEqual(got._asdict(), dict(calls=15, notes=2, lone=1, blanks=19, keyed=6, taken=2, off=4, none=2,
                                             rolled=5, bytes=7, changed=1, let_go=2, steps=0, ran=frozenset()))

    def test_a_run_names_the_first_word_the_disc_and_the_model_differ_on(self):
        for lie, said in (("answer", "by hand, step 1, key_on .*: what the call answers: the disc's 6, the model's 7"),
                          ("cursor", "by hand, step 1, key_on .*: the dice's cursor: the disc's 1, the model's 0"),
                          ("on", "voice 1's on: the disc's 0, the model's True"),
                          ("level", "voice 1's level: the disc's 32766, the model's 32767"),
                          ("priority", "voice 1's priority"), ("age", "voice 1's age: the disc's 0, the model's 1"),
                          ("bank", "voice 1's bank"), ("program", "voice 1's program"), ("note", "voice 1's note"),
                          ("slot", "voice 1's slot"), ("pan", "voice 1's pan: the disc's 65, the model's 64"),
                          ("kind", "voice 1's kind: the disc's 32, the model's 33"),
                          ("velocity", "step 1, key_on .*: voice 1's velocity: the disc's 1, the model's 0"),
                          ("left", "voice 1's left"), ("right", "voice 1's right"),
                          ("pitch", "voice 1's pitch"), ("body", "voice 1's body"), ("adsr1", "voice 1's adsr1"),
                          ("adsr2", "voice 1's adsr2"), ("changed", "voice 1's changed"),
                          ("handed", "step 5, blank : what the SPU is handed for voice 0's adsr2"),
                          ("keyed", "step 5, blank : the voices the SPU is handed to key on"),
                          ("off", "the voices the SPU is handed to key off: the disc's 1, the model's 0"),
                          ("sent", "the voices the SPU is handed for its reverb"),
                          ("about", "by hand, step 79, play .*: voice 6's pitch: the disc's 4368, the model's 4352")):
            with self.subTest(lie=lie):
                with self.assertRaisesRegex(voice_verify.Differs, said):
                    taken(lie)
        with self.assertRaisesRegex(voice_verify.Differs, "step 1, main .*: the main volume the SPU is handed"):
            taken("main", steps=[("main", 127, 127)])

    def test_a_banks_run_calls_every_row_at_every_volume_and_from_every_place_of_the_dice_where_it_has_a_range(self):
        steps = list(voice_verify.sweep("AO", TABLED, 3, (127, 100)))
        self.assertEqual(steps, list(voice_verify.sweep("AO", TABLED, 3, (127, 100))))
        self.assertNotEqual(steps, list(voice_verify.sweep("AO", TABLED, 4, (127, 100))))
        self.assertEqual(steps[0], ("main", 127, 100))
        calls = [step for step in steps if step[0] == "effect"]
        theirs = [step for step in voice_verify.sweep("AE", TABLED, 3, (127, 100)) if step[0] == "effect"]
        for number in range(3):
            self.assertEqual([step[2] for step in calls if step[1] == number][:125],
                             [0, 1, 9, *range(10, 128), 128, 300, -5, 0])
            self.assertEqual([step[2] for step in theirs if step[1] == number][:132],
                             [*range(128), 128, 300, -5, 0])
            self.assertIn(("effect", number, 0, FP // 2), steps)
            self.assertIn(("effect_at", number, 0, 0, FP // 2), steps)
            self.assertIn(("effect_camera", number, 0, FP // 2), steps)
            for kind in ("effect_at", "effect_sides", "effect_camera"):
                self.assertEqual(sum(step[0] == kind and step[1] == number for step in steps),
                                 4 + (kind != "effect_sides"))
        self.assertEqual([step[1] for step in steps if step[0] == "cursor"], list(range(256)))
        at = [place for place, step in enumerate(steps) if step[0] == "cursor"]
        self.assertEqual({steps[place + 1][:2] for place in at}, {("effect", 0)})
        self.assertEqual({kind: sum(step[0] == kind for step in steps) for kind in ("main", "play", "play_sides")},
                         dict(main=4, play=12, play_sides=12))
        stops = [place for place, step in enumerate(steps) if step[0] == "stop"]
        self.assertEqual(({steps[place - 1][0] for place in stops}, {steps[place] for place in stops}, len(stops)),
                         ({"play"}, {("stop", None)}, 4))
        blanks = [step[1] for step in steps if step[0] == "blank"]
        self.assertEqual(({len(levels) for levels in blanks}, max(map(max, blanks)) <= SOUNDING, min(map(min, blanks))),
                         ({VOICES}, True, 0))
        self.assertEqual({sum(not level for level in levels) for levels in blanks}, {8})

    def test_the_fourth_row_of_four_finds_no_voice_silent(self):
        rows = TABLED + [Effect("Fourth", 0, 6, 63, 70, 0, 0)]
        steps = list(voice_verify.sweep("AO", rows, 1, (127, 127)))
        last = max(place for place, step in enumerate(steps) if step[0] == "main")
        self.assertEqual({min(step[1]) > 0 for step in steps[last:] if step[0] == "blank"}, {True})

    def test_a_word_that_holds_the_spus_address_reads_by_halves_as_the_consoles(self):
        m = voice_verify.Wired([voice_verify.RAM + 0x100])
        m.w32(voice_verify.RAM + 0x100, voice_verify.PAGE)
        m.w32(voice_verify.RAM + 0x104, voice_verify.PAGE)
        self.assertEqual([m.r32(voice_verify.RAM + at) for at in (0x100, 0x104)], [voice_verify.PAGE] * 2)
        self.assertEqual([m.r16(voice_verify.RAM + at) for at in (0x100, 0x102, 0x104, 0x106)],
                         [0x1C00, 0x1F80, voice_verify.PAGE & 0xFFFF, voice_verify.PAGE >> 16])

    def console(self, game, fmt=ROW):
        """(a game's console over its synthetic executable, what the executable was built to hold)"""
        image, code = executable(game)
        return voice_verify.Console(game, image, code, fmt), code

    def test_a_word_set_by_hand_is_stored_as_wide_as_the_machine_keeps_it(self):
        for game, held in (("AO", [0x1234, 0x1234, 0x1234, 0x34]), ("AE", [0x1234, 0x1234, 0x1234, 0x34, 0x5678])):
            console, code = self.console(game)
            for name in voice.BUILDS[game].words:
                console.word(name, 0x12345678 if name == "reserved" else 0x1234)
            self.assertEqual([console.m.r16(at) for at in code.words], held)
        self.assertEqual(console.m.r32(code.words[4]), 0x12345678)

    def test_the_noise_and_the_silencing_of_a_voice_of_noise_are_refused_where_a_call_reaches_one(self):
        for game, refused in (("AO", ("noise", "silence", "hush")), ("AE", ("noise", "silence"))):
            console, code = self.console(game)
            self.assertEqual(set(console.refused), {getattr(code, name) for name in refused}, game)
            for routine in (code.key_off, code.key_on, code.allot)[:len(refused)]:
                with self.assertRaisesRegex(voice_verify.Differs, "reaches the noise, which the model holds none of"):
                    console.call(routine)
            self.assertEqual(console.call(code.voice_off) & voice_verify.M32, 0)
        self.assertEqual(console.call(code.allot) & voice_verify.M32, AWAY)

    def test_a_key_off_by_place_and_a_stop_are_called_as_the_game_calls_them_and_a_stop_answers_nothing(self):
        console, code = self.console("AO")
        made = {}
        with mock.patch.object(console, "call", side_effect=lambda routine, *args, **_: made.setdefault(routine, args)
                               and 7):
            self.assertEqual((console.key_off(3), console.key_off_note(33, 1, 2, 60), console.stop(0x810005)),
                             (7, 7, None))
        self.assertEqual(made, {code.place_off: (3,), code.key_off: (33, 1, 2, 60), code.stop: (0x810005,)})

    def test_the_player_of_a_note_is_called_as_the_game_calls_it_its_ends_on_the_stack(self):
        console, code = self.console("AE")
        made = {}
        with mock.patch.object(console, "call", side_effect=lambda routine, *args, **kept: made.setdefault(
                routine, (args, kept)) and 7):
            self.assertEqual(console.play_note(0, 1, 36, 70, 5, -9), 7)
        self.assertEqual(made, {code.note: ((0, 1, 36, 70), dict(stack=(5, -9)))})

    def test_a_voices_record_is_read_and_stood_where_its_games_build_keeps_each_word(self):
        fields = dict(on=True, level=0x7654, priority=-56, age=0x8001, bank=3, program=5, note=0x1234, slot=2, pan=77,
                      kind=-3)
        for game, size, places in (
                ("AO", 52, dict(on=27, level=6, priority=24, age=2, bank=22, program=18, note=12, slot=20, pan=10,
                                kind=14)),
                ("AE", 54, dict(on=29, level=6, priority=26, age=2, bank=24, program=20, note=14, slot=22, pan=10,
                                kind=16))):
            console, code = self.console(game)
            mine = code.levels - 6 + 2 * size
            for name in ("on", "pan"):
                console.m.w8(mine + places[name] + 1, 0xEE)
            console.stand(2, **fields)
            self.assertEqual({name: (console.m.r8 if name in ("on", "pan") else console.m.r16)(mine + at)
                              for name, at in places.items()}, {**fields, "on": 1, "priority": 0xFFC8, "kind": 0xFFFD},
                             game)
            self.assertEqual([console.m.r8(mine + places[name] + 1) for name in ("on", "pan")], [0xEE, 0xEE], game)
            held = console.voices()
            self.assertEqual({name: held[2][name] for name in fields}, fields, game)
            self.assertEqual({name: held[index][name] for index in (1, 3) for name in fields},
                             dict.fromkeys(fields, 0), game)

    def test_a_row_is_laid_as_its_game_packs_one_and_a_call_is_handed_an_object_or_a_scale(self):
        ours, _ = self.console("AO")
        ours.row(Effect("", 0, 200, 60, 100, -300, 300))
        self.assertEqual(struct.unpack_from(ROW, ours.m.mem, voice_verify.ROW - voice_verify.RAM),
                         (0, 200, 60, 100, -300, 300))
        self.assertEqual((ours.thing(0), ours.thing(0x8000), ours.m.r32(voice_verify.THING + 0xB4)),
                         (0, voice_verify.THING, 0x8000))
        theirs, _ = self.console("AE", "<4b2h")
        for row in (Effect("", 0, 200, 255, 128, -300, 300), Effect("", 0, -56, -1, -128, -300, 300)):
            theirs.row(row)
            self.assertEqual(struct.unpack_from("<4B2h", theirs.m.mem, voice_verify.ROW - voice_verify.RAM),
                             (0, 200, 255, 128, -300, 300))
        self.assertEqual((theirs.thing(0), theirs.thing(0x8000), theirs.m.r32(voice_verify.THING + 0xB4)),
                         (0, 0x8000, 0))

    def test_what_lies_about_the_pitch_table_is_read_off_the_machine_by_the_place_a_pitch_reads_it_at(self):
        console, code = self.console("AO")
        about = console.around()
        self.assertEqual((sorted(about)[0], sorted(about)[-1], len(about)), (-176, 207, 192))
        self.assertEqual([about[place] for place in (-8, -1, 192, 195, 196, 197)],
                         [0x100, 0x107, 0x200, 0x203, voicecode.SPU & 0xFFFF, voicecode.SPU >> 16])
        console.m.w16(code.pitches - 2, 0x4321)
        self.assertEqual(console.around()[-1], 0x4321)

    def test_a_note_is_keyed_over_its_sequences_record_laid_where_the_table_of_sequences_names_it(self):
        for game, size, places in (("AO", 172, (18, 78, 116)), ("AE", 176, (23, 96, 88))):
            image, code = executable(game)
            console, made = voice_verify.Console(game, image, code, ROW, AWAY + 0x7000, code.silence), {}
            with mock.patch.object(console, "call", side_effect=lambda routine, *args, **kept: made.setdefault(
                    routine, (args, kept)) and 7):
                self.assertEqual((console.key_on_note(0x105, 1, 2, 60, 100, 70, 90, 127, 40),
                                  console.key_off_kind(0x105)), (7, None))
            self.assertEqual(made, {code.key_on: ((0x105, 1, 2, 60), dict(stack=(100, 70))),
                                    code.silence: ((0x105,), {})}, game)
            slot = voice_verify.SCORES + voice_verify.SLOTTED * 5
            record, (channel, volumes, sides) = slot + size, places
            self.assertEqual((console.m.r32(AWAY + 0x7000 + 4 * 5), console.m.r8(record + channel)), (slot, 1), game)
            self.assertEqual([console.m.r16(record + volumes + 2 * held) for held in range(16)],
                             [voice_verify.ASIDE, 90] + [voice_verify.ASIDE] * 14, game)
            self.assertEqual((console.m.r16(record + sides), console.m.r16(record + sides + 2)), (127, 40), game)

    def test_a_sequences_record_is_laid_where_the_sequencers_check_reads_it(self):
        for game, (size, channel, volumes, sides) in voice_verify.NOTED.items():
            layout = sequencer_verify.LAYOUTS[game]
            self.assertEqual((size, channel, volumes, sides, sides + 2),
                             (layout.size, *(layout.record[name][0] for name in ("channel", "volume", "left", "right"))))

    def test_a_banks_run_keys_each_note_three_times_under_kinds_volumes_velocities_and_pans_drawn(self):
        steps = list(voice_verify.noted(NOTES, 3, 1))
        self.assertEqual(steps, list(voice_verify.noted(NOTES, 3, 1)))
        self.assertNotEqual(steps, list(voice_verify.noted(NOTES, 4, 1)))
        keyed = [step for step in steps if step[0] == "key_on_note"]
        self.assertEqual([step[2:5] for step in keyed], [(1, 0, 57)] * 3 + [(1, 1, 66)] * 3 + [(1, 5, 200)] * 3)
        self.assertEqual(({step[1] & 0xFF for step in keyed} <= {0, 1, 5, 15}, {step[1] >> 8 for step in keyed} <= {0, 1},
                          {step[7] for step in keyed} <= {127, 100, 64, 1, 0}), (True, True, True))
        for place, step in enumerate(steps):
            if step[0] in ("key_off_note", "key_off_kind"):
                before = next(held for held in reversed(steps[:place]) if held[0] == "key_on_note")
                self.assertEqual(step[1:], before[1:2] if step[0] == "key_off_kind" else before[1:5])
        self.assertEqual([step[0] for step in steps if step[0] != "key_on_note"].count("blank"), 9)
        self.assertEqual({sum(not level for level in step[1]) for step in steps if step[0] == "blank"}, {8})

    def test_a_banks_run_plays_each_note_the_census_names_and_stops_it_then_the_player_over_every_rows_note(self):
        steps = list(voice_verify.lone(CALLED, TABLED, 3, 1))
        self.assertEqual(steps, list(voice_verify.lone(CALLED, TABLED, 3, 1)))
        self.assertNotEqual(steps, list(voice_verify.lone(CALLED, TABLED, 4, 1)))
        self.assertEqual([steps[0], steps[1][0], steps[2], steps[3][0]],
                         [("play_note", 0, 0, 36, 90, 0, 0), "blank", ("stop", None), "blank"])
        played = [step for step in steps[4:] if step[0] == "play_note"]
        self.assertEqual([step[1:4] for step in played], [(1, row.program, row.note) for row in TABLED])
        self.assertEqual(({-10 <= step[4] < 140 for step in played}, {step[6] for step in played} - {0} != set()),
                         ({True}, True))
        drawn = [step for step in voice_verify.lone(CALLED, TABLED * 40, 3, 1) if step[0] == "play_note"]
        self.assertEqual({high - low for *_, low, high in drawn if low and high}, {0, 1, 255, 256, 700, -3, -300})
        self.assertEqual({steps[place - 1][0] for place, step in enumerate(steps) if step[0] == "stop"}, {"blank",
                                                                                                         "play_note"})
        self.assertEqual({sum(not level for level in step[1]) for step in steps if step[0] == "blank"}, {8})

    def test_the_notes_with_no_row_are_the_calls_of_their_player_the_census_names_once_each(self):
        self.assertEqual((voice_verify.called("AO"), voice_verify.called("AE")),
                         ([(0, 0, 36, 90, 0, 0)], [(0, 0, 36, 70, 0, 0)]))
        census = {"calls": [{"routine": "note", "bank": 0, "program": 0, "note": "arg1", "volume": 9, "low": 0,
                             "high": 0}]}
        with mock.patch.object(voice_verify.json, "loads", return_value=census), \
                self.assertRaisesRegex(RuntimeError, "is handed what the census reads as no number"):
            voice_verify.called("AO")

    def test_the_notes_are_those_the_sequencer_keys_of_each_sequence_the_census_names_once_each(self):
        gun = sequencer.chunk(sequencer.notes(2, program=4) + sequencer.notes(1, program=4))
        other, music = (sequencer.chunk(sequencer.notes(1, channel=1, program=program)) for program in (9, 11))
        levels = {short: types.SimpleNamespace(short=short, bsq=f"{short}.BSQ") for short in ("A", "B", "C")}
        archives = {short: types.SimpleNamespace(files={f"{short}.BSQ"}, read=lambda name: name) for short in "AB"}
        chunks = {"A.BSQ": {"GUN.SEQ": gun, "MUSIC.SEQ": music}, "B.BSQ": {"GUN.SEQ": gun, "OHM.SEQ": other}}
        with mock.patch.object(voice_verify.sound, "sequences", return_value=(0, [])), \
                mock.patch.object(voice_verify.sound, "levels", return_value=levels), \
                mock.patch.object(voice_verify.sound, "chunks", side_effect=lambda bsq, names: chunks[bsq]):
            got = voice_verify.notes_of("AO", b"", {"sequence_row": None, "level_short": None}, archives)
        self.assertEqual(got, [(4, 48, 100, 64), (4, 49, 100, 64), (9, 48, 100, 64)])

    def test_a_disc_runs_the_banks_its_archives_hold_and_a_bank_on_no_disc_is_missed(self):
        asked = ["ONE", "TWO", "BOTH", ""]
        self.assertEqual(voice_verify.spread(asked, [{"ONE", "BOTH", "MONK"}, {"TWO", "BOTH", "MONK"}]),
                         ([["ONE", "BOTH", ""], ["TWO", "BOTH", ""]], []))
        self.assertEqual(voice_verify.spread(asked, [{"ONE", "MONK"}, {"BOTH"}]),
                         ([["ONE", ""], ["BOTH", ""]], ["TWO"]))
        self.assertEqual(voice_verify.spread([""], [set()]), ([[""]], []))

    def test_a_runs_line_says_what_it_covered_or_the_first_thing_that_differed(self):
        got = voice_verify.Tally(1200, 50, 12, 300, 900, 40, 33, 7, 60, 75, 8, 5, 123456, frozenset())
        self.assertEqual(voice_verify.report("SLUS_000.00", "F1SNDFX", got), (
            "SLUS_000.00 F1SNDFX: the disc's code and the model agree over 1,200 calls, 50 of them a sequence's note "
            "and 12 a note with no row, and 300 blanks, 900 voices keyed, 40 of them taken from a voice not yet let "
            "go, 33 keyed off, 7 calls answered with none, 60 rolls of 75 bytes of the dice, 8 voices of earlier calls "
            "changed in pitch and 5 let go, in 123,456 instructions", True))
        self.assertEqual(voice_verify.report("SLUS_000.00", "", got)[0][:60],
                         "SLUS_000.00, by hand over a bank made up: the disc's code an")
        self.assertEqual(voice_verify.report("SLUS_000.00", "F1SNDFX", "step 3: voice 0's left"),
                         ("SLUS_000.00 F1SNDFX: step 3: voice 0's left", False))

    def test_a_discs_last_line_counts_the_instructions_its_runs_reached_and_can_list_the_rest(self):
        image, code = executable()
        ran = frozenset(range(LOAD, LOAD + 0x4000, 4)) - {code.mono + 8, code.mono + 12, code.mono + 24, code.flush,
                                                          code.main + 4}
        off = code.silence
        ran -= {off}
        total = sum(voice_verify.end(image, start) + 8 - start
                    for start in [getattr(code, name) for name in voice_verify.MODELLED] + [off]) // 4
        lines = voice_verify.reached("SLUS_000.00", image, code, off, ran, True)
        self.assertEqual(lines, [
            f"SLUS_000.00: the runs reach {total - 6} of the {total} instructions of the 26 routines the model stands "
            "for; the game's start sets the main volume to 127 and 100",
            f"   mono {code.mono:#x}: {code.mono + 8:#x} to {code.mono + 12:#x}, {code.mono + 24:#x}",
            f"   flush {code.flush:#x}: {code.flush:#x}", f"   main {code.main:#x}: {code.main + 4:#x}",
            f"   off {off:#x}: {off:#x}"])
        self.assertEqual(voice_verify.reached("SLUS_000.00", image, code, off, ran, False), lines[:1])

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
