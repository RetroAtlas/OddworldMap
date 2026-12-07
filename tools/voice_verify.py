#!/usr/bin/env python3
"""Run a disc's own voicing of an effect beside the model of it: the game's
calls for an effect, its players and the library's key-on beneath them, its
player of a note with no row, the library's key-on of a sequence's note, its
key-offs and the game's stop of the voices of a mask, found in the
executable by their shape and run in tools/oddmap/r3000.py's interpreter,
against tools/oddmap/voice.py over the same banks, rows, notes and dice,
comparing after every call what it answers, the dice's cursor, what the
model names of every voice's record and the words kept for the SPU, and
after every vertical blank what the SPU's registers were handed.

    python3 tools/voice_verify.py --game AO               # every bank the levels load
    python3 tools/voice_verify.py --game AE --bank MINES --seed 7
    python3 tools/voice_verify.py --game AO --disc <a release's image> --unrun

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE. Exoddus takes
both of its discs: each disc's executable is run over the banks its own
archives hold, and a bank no disc holds is refused. The two games link other
builds of the sound library, which the model answers for alike and the tool
lays out apart: a voice's record, the row a player is handed and what a call
is handed of the object that sounds. The SPU's registers are a page of the
machine's RAM, the library's voices are set up by its own routine, and a
bank is opened as the game's loader opens one, after the bank the loader
keeps open beside every level's, with the sending of its bodies to the SPU
and the BIOS's event answered. A bank's run is every row of the table of
effects called for at every volume the game's player hands on, at its own
pitch, by a roll from every place of the dice where its row's range is one,
and through each of the game's calls and players at volumes, sides and
pitches drawn from --seed, a player's voices stopped now and then as the
game stops them, under a main volume that changes and blanks that find some
voices silent and others not; then each call of the player of a note with no
row the census of the game's calls names, its voices stopped as the game
stops them, and the player over every row's program and note at volumes and
ends drawn; then every note of every sequence the census of the game's calls
names, keyed as the sequencer keys one under kinds, channel volumes, the
sequence's two volumes, velocities and pans drawn, its record laid where the
key-on reads it, and keyed off now and then by its note or with every voice
of its sequence. What the machine holds about the pitch table is handed to
the model again after every blank and every word set by hand, a library
keeping words of its own there.

What the discs' rows and banks do not reach is put there by hand, over a
bank made up: see by_hand in oddmap/voice.py. The last line counts the
instructions of the routines the model stands for that the runs reached, and
--unrun lists the ones they did not.

The disc's code is what answers here: the model is right as far as the two
agree, and the first thing they differ on is named with its bank and call.
"""
import argparse
import collections
import functools
import itertools
import json
import os
import struct
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import records, seqcode, sequencer, sound, voice, voicecode  # noqa: E402
from oddmap.disc import Disc  # noqa: E402
from oddmap.exe import Image, calls, end, executable  # noqa: E402
from oddmap.fixed import FP  # noqa: E402
from oddmap.games import GAMES, game_setup  # noqa: E402
from oddmap.r3000 import M32, RAM, STACK, Fault, Machine, signed  # noqa: E402
from oddmap.sprites import read_dice  # noqa: E402
from oddmap.voice import (AFTER, BEFORE, BUILDS, KEPT, LOUD, PITCHES, ROUND, SOUNDING, UNPITCHED,  # noqa: E402
                          VOICES, drawn)
from oddmap.voicecode import SPU  # noqa: E402

ROW, LIST, THING, PAGE, HEADERS, BODIES = 0x80100000, 0x80100100, 0x80100200, 0x80110000, 0x80120000, 0x801D0000
APART = 0x10000                     # the room a bank's header is given
SCORES = 0x80101000                 # where the records a note is keyed for are laid
SLOTTED = 0x400                     # how far apart each slot's records lie
ASIDE = 3                           # the volume laid for every channel but the one a note is keyed on
# a sequence's record as each build lays it out: its size and where it keeps its channel, their volumes and its two
NOTED = {"AO": (172, 18, 78, 116), "AE": (176, 23, 96, 88)}
SCALE = 0xB4                        # where an object of Oddysee's keeps its scale
OWN = 0                             # the direction the call by the camera is handed for the camera's own screen
OTHERS = "MONK"                     # the bank the game's loader opens once, before any level's own
# a voice's record in a game's build of the library: its size, and where it keeps what the model names with how
# each is read
Layout = collections.namedtuple("Layout", "size record")
LAYOUTS = {
    "AO": Layout(52, {"on": (27, "r8"), "level": (6, "r16"), "priority": (24, "s16"), "age": (2, "r16"),
                      "bank": (22, "s16"), "program": (18, "s16"), "note": (12, "r16"), "slot": (20, "r16"),
                      "pan": (10, "r8"), "kind": (14, "s16"), "velocity": (8, "r16")}),
    "AE": Layout(54, {"on": (29, "r8"), "level": (6, "r16"), "priority": (26, "s16"), "age": (2, "r16"),
                      "bank": (24, "s16"), "program": (20, "s16"), "note": (14, "r16"), "slot": (22, "r16"),
                      "pan": (10, "r8"), "kind": (16, "s16"), "velocity": (8, "r16")}),
}
# a voice's registers, as the library keeps a word for each and as the SPU has them, with the level it reports
REGISTERS = {"left": 0, "right": 2, "pitch": 4, "body": 6, "adsr1": 8, "adsr2": 10}
LEVEL, WIDE = 12, 16
# the bits of what changed of a voice, by the words a blank hands over for each
CHANGED = {1: ("left", "right"), 4: ("pitch",), 8: ("body",), 16: ("adsr1", "adsr2")}
MAIN, KEY_ON, KEY_OFF, REVERB = 0x180, 0x188, 0x18C, 0x198
UNSET = 0xA5A5                      # what a register holds that no blank handed a word
# how the machine keeps each word the law reads beside a call
WIDTHS = {"mono": "w16", "damper": "w16", "varied": "w16", "holding": "w8", "reserved": "w32"}
HEARD = (0, 1, 64, 100, 126, 127, 128, 255, 256, -1, 0x7FFF)       # the main volumes set by hand
# the routines the model stands for
MODELLED = ("plain", "pitched", "sided", "camera", "mono", "stereo", "note", "roll", "enter", "balance", "key_on",
            "banked", "key_off", "voice_off", "place_off", "stop", "tones", "allot", "assign", "pitch", "sides",
            "change", "repitch", "flush", "main")
# the calls whose answer is a mask of voices
MASKS = ("effect", "effect_at", "effect_sides", "effect_camera", "play", "play_sides", "play_note")
# what the game's player of a note with no row is handed, as the census of its calls names each
HANDED = ("bank", "program", "note", "volume", "low", "high")
Tally = collections.namedtuple("Tally", "calls notes lone blanks keyed taken off none rolled bytes changed let_go "
                                        "steps ran")


class Differs(Exception):
    """the disc's code and the model part ways"""


class Wired(Machine):
    """a machine whose SPU is a page of its RAM: the words of the image that
    hold the SPU's address hold the page's, and where one is read by halves,
    which only a pitch off the front of its table does, it reads as the
    console's"""
    def __init__(self, pointers):
        Machine.__init__(self)
        self.pointers = set(pointers)

    def r16(self, addr):
        if addr & M32 & ~2 in self.pointers:
            return SPU >> 8 * (addr & 2) & 0xFFFF
        return Machine.r16(self, addr)


class Console:
    """a disc's sound: its game's executable in a machine of its own, the
    voices set up and a bank opened by the library's own routines, and every
    call run as the disc's code down to the words it keeps for the SPU.
    Answered are the calls a bank's sending makes, with nothing, and the
    BIOS's test of the event that ends it, with its having come; the noise,
    Oddysee's silencing of the noise and the key-off's silencing of a voice
    of noise are refused, the model having no voice of noise. A sequence's
    note is keyed given where the library keeps its table of sequences, and
    its voices keyed off given the library's key-off of them."""
    def __init__(self, game, exe, code, fmt, score=None, off=None):
        self.m, self.game, self.code, self.fmt = Wired(code.pointers), game, code, fmt
        self.layout, self.score, self.off = LAYOUTS[game], score, off
        self.records = code.levels - self.layout.record["level"][0]
        self.m.load(exe.load, exe.data[exe.head:])
        for pointer in code.pointers:
            self.m.w32(pointer, PAGE)
        self.loaded, self.first, self.sizes = bytes(self.m.mem), {}, {}
        self.refused = {routine: self.unmodelled for routine in (code.noise, code.silence, code.hush) if routine}
        self.sending = {target: self.nothing for _, target in calls(exe, code.send)}

    def nothing(self, m):
        return 0

    def come(self, m):
        return 1

    def unmodelled(self, m):
        raise Differs("the disc's code reaches the noise, which the model holds none of")

    def call(self, routine, *args, stack=(), stubs=None):
        m = self.m
        for at, value in enumerate(stack):
            m.w32(STACK + 16 + 4 * at, value)
        m.stubs = self.refused if stubs is None else stubs
        return signed(m.call(routine, *args))

    def fresh(self):
        """the memory as the disc loads it, the voices set up"""
        self.m.mem[:] = self.loaded
        self.first, self.sizes = {}, {}
        self.call(self.code.set_up, self.code.count, stubs={})

    def open(self, header, bank):
        """a bank opened as the game's loader opens one, by its header's
        bytes: the number the library gives it"""
        m, code, at = self.m, self.code, HEADERS + APART * len(self.first)
        if len(header) > APART or at + APART > BODIES:
            raise RuntimeError("the banks outgrow the room kept for their headers")
        m.mem[at - RAM:at - RAM + len(header)] = header
        number = self.call(code.open, at, -1, stubs={})
        if number < 0 or self.call(code.send, BODIES, number, stubs=self.sending) != number:
            raise RuntimeError("the disc's own opening refuses the bank")
        self.call(code.end, 1, stubs={code.event: self.come})
        self.first[number] = m.r16(at + sound.HEADER.size + 12)
        self.sizes[number] = [len(held) for held in bank.bodies]
        return number

    def level(self, numbers):
        """the banks a row's block counts, listed as the game's loader leaves
        a level's"""
        for block, number in enumerate(numbers):
            self.m.w32(LIST + 16 * block + 8, number)
        self.m.w32(self.code.bank, LIST)

    def address(self, number, body):
        """the word a voice of a bank's body is to be given for its address:
        the body's place in the bank's bodies, in eights of bytes, past the
        first one's"""
        if body is None:
            return 0
        return (self.first[number] + (sum(self.sizes[number][:body]) >> 3)) & 0xFFFF

    def thing(self, scale):
        """what a call is handed of the object that sounds: Oddysee's the
        object, of a scale, or none, and Exoddus's the scale"""
        if self.game == "AE":
            return scale
        self.m.w32(THING + SCALE, scale)
        return THING if scale else 0

    def row(self, row):
        """a row laid where a player is handed one, a byte of Exoddus's by
        its low eight bits"""
        fields = row[1:]
        if self.game == "AE":
            fields = [*(field & 0xFF for field in fields[:4]), *fields[4:]]
        packed = struct.pack(self.fmt.replace("b", "B"), *fields)
        self.m.mem[ROW - RAM:ROW - RAM + len(packed)] = packed
        return ROW

    def around(self):
        """what the machine holds about the pitch table, by the place a
        pitch read off either end of the table reads it at"""
        places = (*range(-BEFORE, 0), *range(len(PITCHES), len(PITCHES) + AFTER))
        return {place: self.m.r16(self.code.pitches + 2 * place) for place in places}

    def effect(self, rows, number, volume=0, scale=0):
        return self.call(self.code.plain, number, volume, self.thing(scale))

    def effect_at(self, rows, number, volume, pitch, scale=0):
        return self.call(self.code.pitched, number, volume, pitch, self.thing(scale))

    def effect_sides(self, rows, number, left, right, scale=0):
        return self.call(self.code.sided, number, left, right, self.thing(scale))

    def effect_camera(self, rows, number, volume=0, scale=0):
        return self.call(self.code.camera, number, volume, OWN, *((scale,) if self.game == "AE" else ()))

    def play(self, row, volume=0, low=UNPITCHED, high=UNPITCHED):
        return self.call(self.code.mono, self.row(row), volume, low, high)

    def play_sides(self, row, left, right, low=UNPITCHED, high=UNPITCHED):
        return self.call(self.code.stereo, self.row(row), left, right, low, stack=(high,))

    def play_note(self, number, program, note, volume, low=0, high=0):
        return self.call(self.code.note, number, program, note, volume, stack=(low, high))

    def key_on(self, number, program, note, left, right):
        return self.call(self.code.enter, program | number << 8, note << 8, left, right)

    def change(self, index, number, program, note, to, fine):
        self.call(self.code.change, index, number, program, note, stack=(0, to, fine))

    def key_off(self, index):
        return self.call(self.code.place_off, index)

    def key_off_note(self, kind, number, program, note):
        return self.call(self.code.key_off, kind, number, program, note)

    def key_on_note(self, kind, number, program, note, velocity, pan, channel, left, right):
        """a sequence's note keyed by the library's key-on proper as the
        sequencer keys one, the sequence's record laid where the table of
        sequences names it for the kind: the channel the note is of, by its
        slot and the note, at the volume given and every other at ASIDE, and
        the sequence's two volumes"""
        size, at_channel, at_volumes, at_sides = NOTED[self.game]
        slot, track = kind & 0xFF, kind >> 8 & 0xFF
        self.m.w32(self.score + 4 * slot, SCORES + SLOTTED * slot)
        record, which = SCORES + SLOTTED * slot + size * track, (slot + note) % sequencer.CHANNELS
        self.m.w8(record + at_channel, which)
        for held in range(sequencer.CHANNELS):
            self.m.w16(record + at_volumes + 2 * held, channel if held == which else ASIDE)
        self.m.w16(record + at_sides, left)
        self.m.w16(record + at_sides + 2, right)
        return self.call(self.code.key_on, kind, number, program, note, stack=(velocity, pan))

    def key_off_kind(self, kind):
        self.call(self.off, kind)

    def stop(self, mask):
        self.call(self.code.stop, mask)

    def stand(self, index, **fields):
        """a voice's record set by hand"""
        for name, value in fields.items():
            at, read = self.layout.record[name]
            getattr(self.m, "w8" if read == "r8" else "w16")(self.records + self.layout.size * index + at, int(value))

    def word(self, name, value):
        """a word of the machine the law reads, set by hand"""
        getattr(self.m, WIDTHS[name])(self.code.words[BUILDS[self.game].words.index(name)], value)

    def blank(self, levels):
        """a vertical blank as the game's routine answers one, the SPU
        reporting the levels given: what its registers hold after, a voice's
        by their names, UNSET where it was handed none, then the voices
        keyed on, the ones keyed off and the ones sent to the reverb"""
        m = self.m
        for index, level in enumerate(levels):
            for at in REGISTERS.values():
                m.w16(PAGE + WIDE * index + at, UNSET)
            m.w16(PAGE + WIDE * index + LEVEL, level)
        self.call(self.code.blank, stubs={})
        held = [{name: m.r16(PAGE + WIDE * index + at) for name, at in REGISTERS.items()} for index in range(VOICES)]
        return held, [m.r16(PAGE + at) | m.r16(PAGE + at + 2) << 16 for at in (KEY_ON, KEY_OFF, REVERB)]

    def main(self, left, right):
        """the main volume set as the game's start sets it: the two words
        the SPU holds for it after"""
        self.call(self.code.main, left, right, stubs={})
        return self.m.r16(PAGE + MAIN), self.m.r16(PAGE + MAIN + 2)

    def voices(self):
        """what the library holds of each voice, by the model's names: its
        record, the words kept for the SPU and which of them changed"""
        m, code, out = self.m, self.code, []
        for index in range(VOICES):
            held = {name: getattr(m, read)(self.records + self.layout.size * index + at)
                    for name, (at, read) in self.layout.record.items()}
            held.update({name: m.r16(code.kept + WIDE * index + at) for name, at in REGISTERS.items()})
            bits = m.r8(code.changed + index)
            held["changed"] = {name for bit, names in CHANGED.items() if bits & bit for name in names}
            out.append(held)
        return out


def sweep(game, rows, seed, heard):
    """the steps of a bank's run: the main volume as the game's start sets
    it; then for every row a main volume drawn, the game's call at every
    volume its player hands on and at volumes either side of them, at its own
    pitch from every place of the dice where its range is one, and each of
    the game's calls and players at volumes, sides and pitches drawn from
    the seed, a third of the mono player's calls followed by the game's stop
    of the voices it answered; and between them blanks, a third of the
    voices found silent under three rows of four and none under the fourth"""
    numbers, blanks = drawn(seed), 0

    def blank(crowded):
        nonlocal blanks
        blanks += 1
        return ("blank", [0 if not crowded and not (blanks // (2 * ROUND) + index) % 3 else 1 + next(numbers) % SOUNDING
                          for index in range(VOICES)])

    def pick(*among):
        return among[next(numbers) % len(among)]

    yield ("main", *heard)
    for number, row in enumerate(rows):
        crowded = number % 4 == 3
        yield ("main", next(numbers) % 128, next(numbers) % 128)
        least = BUILDS[game].least
        for volume in (*sorted({0, 1, least - 1, *range(least, LOUD + 1)}), LOUD + 1, 300, -5):
            yield ("effect", number, volume, pick(0, 0, FP, FP // 2))
            if not next(numbers) % 3:
                yield blank(crowded)
        yield ("effect", number, 0, FP // 2)
        yield ("effect_at", number, 0, 0, FP // 2)
        yield ("effect_camera", number, 0, FP // 2)
        if row.pitch_min != row.pitch_max:
            for cursor in range(256):
                yield ("cursor", cursor)
                yield ("effect", number, pick(0, 40, 127), 0)
                if not next(numbers) % 3:
                    yield blank(crowded)
        for _ in range(4):
            volume, pitch = next(numbers) % 150 - 10, pick(0, next(numbers) % 600 - 300, next(numbers) % 4200 - 2100)
            yield ("effect_at", number, volume, pitch, pick(0, FP // 2, FP))
            low = next(numbers) % 1200 - 600
            high = low + pick(0, 1, 255, 256, 700, -3, -300)
            yield ("play", row, volume, pick(low, UNPITCHED), pick(high, UNPITCHED))
            if not next(numbers) % 3:
                yield ("stop", None)
            yield blank(crowded)
            left, right = next(numbers) % 150 - 10, next(numbers) % 150 - 10
            yield ("play_sides", row, left, right, pick(low, UNPITCHED), pick(high, UNPITCHED))
            yield ("effect_sides", number, right, left, pick(0, FP // 2, FP))
            yield ("effect_camera", number, volume, pick(0, FP // 2, FP))
            if next(numbers) % 2:
                yield blank(crowded)
        yield blank(crowded)


def noted(notes, seed, number):
    """the steps of a bank's run over the notes of the sequences the census
    names: each note keyed in the bank three times, under a kind, a channel's
    volume, the sequence's two volumes, a velocity and a pan drawn from the
    seed, now and then keyed off by its note or with every voice of its
    sequence, and a blank after each that finds a third of the voices
    silent"""
    numbers, blanks = drawn(seed), 0

    def pick(*among):
        return among[next(numbers) % len(among)]

    for program, note, velocity, pan in notes:
        for _ in range(3):
            kind = pick(0, 1, 5, 15) | pick(0, 0, 0, 1) << 8
            yield ("key_on_note", kind, number, program, note, pick(velocity, velocity, 127, 64, 1, 0),
                   pick(pan, pan, 0, 127, 30, 100), pick(127, 100, 64, 1, 0), pick(127, 60, 40, 13, 10, 1),
                   pick(127, 60, 40, 13, 10, 1))
            if not next(numbers) % 3:
                yield ("key_off_note", kind, number, program, note)
            if not next(numbers) % 4:
                yield ("key_off_kind", kind)
            blanks += 1
            yield ("blank", [0 if not (blanks + index) % 3 else 1 + next(numbers) % SOUNDING for index in range(VOICES)])


def lone(called, rows, seed, number):
    """the steps of a bank's run over the game's player of a note with no row: each call of it the census
    names, as the game makes it, and the game's stop of the voices it answered, as the game stops them; then
    the player over the program and note of every row of the table in the bank, at a volume and the ends of
    a pitch drawn from the seed, a third of them stopped so, and a blank after each that finds a third of
    the voices silent"""
    numbers, blanks = drawn(seed), 0

    def blank():
        nonlocal blanks
        blanks += 1
        return ("blank", [0 if not (blanks + index) % 3 else 1 + next(numbers) % SOUNDING for index in range(VOICES)])

    def pick(*among):
        return among[next(numbers) % len(among)]

    for call in called:
        yield ("play_note", *call)
        yield blank()
        yield ("stop", None)
        yield blank()
    for row in rows:
        low = next(numbers) % 1200 - 600
        high = low + pick(0, 1, 255, 256, 700, -3, -300)
        yield ("play_note", number, row.program, row.note, next(numbers) % 150 - 10, pick(0, low), pick(0, high))
        if not next(numbers) % 3:
            yield ("stop", None)
        yield blank()


def run(console, world, rows, steps, where):
    """steps taken on the disc's code and on the model, everything compared
    after each, a stop of None being of what the call before it answered:
    what they came to"""
    m, code = console.m, console.code
    seen, before, answered = collections.Counter(), m.steps, None

    def differ(what, disc, ours):
        if disc != ours:
            raise Differs(f"{where}, step {seen['steps']}, {step[0]} {step[1:] if step[0] != 'blank' else ''}: "
                          f"{what}: the disc's {disc}, the model's {ours}")

    def compare():
        differ("the dice's cursor", m.r8(code.cursor), world.cursor)
        for index, (held, ours) in enumerate(zip(console.voices(), world.voices)):
            for name in voice.RECORD + KEPT + ("changed",):
                want = getattr(ours, name)
                if name == "body":
                    want = console.address(ours.bank, want)
                elif name == "slot" and want is None:
                    want = 0xFF
                differ(f"voice {index}'s {name}", held[name], want)

    for step in steps:
        kind, *args = step
        seen["steps"] += 1
        if kind == "cursor":
            m.w8(code.cursor, args[0])
            world.cursor = args[0]
        elif kind == "stand":
            console.stand(args[0], **args[1])
            for name, value in args[1].items():
                setattr(world.voices[args[0]], name, value)
        elif kind == "word":
            console.word(*args)
            setattr(world, *args)
            world.around = console.around()
        elif kind == "main":
            differ("the main volume the SPU is handed", console.main(*args), tuple(map(voice.main, args)))
        elif kind == "blank":
            was = [held.on for held in world.voices]
            handed = world.blank(args[0])
            held, (on, off, reverb) = console.blank(args[0])
            for index in range(VOICES):
                for name in KEPT:
                    want = handed.voices.get(index, {}).get(name, UNSET)
                    if name == "body" and want != UNSET:
                        want = console.address(world.voices[index].bank, want)
                    differ(f"what the SPU is handed for voice {index}'s {name}", held[index][name], want)
            differ("the voices the SPU is handed to key on", on, handed.on)
            differ("the voices the SPU is handed to key off", off, handed.off)
            differ("the voices the SPU is handed for its reverb", reverb, handed.reverb)
            seen["blanks"] += 1
            seen["let_go"] += sum(on and not held.on for on, held in zip(was, world.voices))
            world.around = console.around()
        else:
            if kind == "stop" and args[0] is None:
                args, step = [answered], (kind, answered)
            cursor, off = world.cursor, world.off
            was = [(held.on or held.level, held.pitch, set(held.changed)) for held in world.voices]
            handed = (rows, *args) if kind.startswith("effect") else args
            ours = getattr(world, kind)(*handed)
            try:
                disc = getattr(console, kind)(*handed)
            except Fault as e:
                raise Fault(f"{where}, step {seen['steps']}, {step}: {e}") from None
            differ("what the call answers", disc, ours)
            seen["calls"] += 1
            seen["notes"] += kind == "key_on_note"
            seen["lone"] += kind == "play_note"
            masked = (kind in MASKS or kind == "key_on" and (args[3] | args[4]) & 0xFFFF
                      or kind == "key_on_note" and args[4] & 0xFFFF)
            for index, (busy, pitch, changed) in enumerate(was):
                if masked and ours >= 0 and ours >> index & 1:
                    seen["keyed"] += 1
                    seen["taken"] += bool(busy)
                elif world.voices[index].pitch != pitch or "pitch" in world.voices[index].changed - changed:
                    seen["changed"] += 1
            seen["off"] += bin(world.off & ~off).count("1")
            seen["none"] += ours == -1
            seen["rolled"] += world.cursor != cursor
            seen["bytes"] += (world.cursor - cursor) & 255
            answered = ours
        compare()
    return Tally(seen["calls"], seen["notes"], seen["lone"], seen["blanks"], seen["keyed"], seen["taken"], seen["off"],
                 seen["none"], seen["rolled"], seen["bytes"], seen["changed"], seen["let_go"], m.steps - before,
                 frozenset(m.code))


def notes_of(game_key, data, game, archives):
    """the notes of the sequences the census of the game's calls names, each
    (its program, note, velocity and pan) once, in the order the sequencer
    keys them, of every one a level's sequence file in the archives holds"""
    named = json.loads((HERE / "data" / f"sound_calls_{game_key.lower()}.json").read_text())["sequences"]
    names, bodies = [record.name for record in sound.sequences(data, game["sequence_row"])[1]], {}
    for level in sound.levels(data, game["level_short"]).values():
        archive = archives.get(level.short)
        if archive is not None and level.bsq in archive.files:
            for name, body in sound.chunks(archive.read(level.bsq), names).items():
                if name[:-len(".SEQ")] in named:
                    bodies.setdefault(name, body)
    keyed = (call[3:] for _, body in sorted(bodies.items()) for _, call in sequencer.run(game_key, body)[0]
             if call[0] == "key_on")
    return list(dict.fromkeys(keyed))


def called(game_key):
    """the calls of the game's player of a note with no row the census of its calls names, each as it is
    handed its bank, program, note, volume and the ends of its pitch, once"""
    census = json.loads((HERE / "data" / f"sound_calls_{game_key.lower()}.json").read_text())
    out = [tuple(call[name] for name in HANDED) for call in census["calls"] if call["routine"] == "note"]
    if not all(isinstance(value, int) for call in out for value in call):
        raise RuntimeError("a call of the player of a note with no row is handed what the census reads as no number")
    return list(dict.fromkeys(out))


@functools.lru_cache(maxsize=None)
def opened(image, game_key):
    """a disc's sound in a machine, kept between a worker's banks: (the
    console, the rows of the table of effects, the dice, every bank of the
    disc's archives, each its header's bytes and as the reader has it, the
    notes of the sequences the census names that the archives hold, and the
    census's calls of the player of a note with no row)"""
    disc = Disc(image)
    data = executable(disc)[1]
    game, exe = game_setup(game_key), Image(data)
    rows = sound.table(data, sound.load_effects(game_key, game)["SoundEffect"], game["effect_row"])
    code = voicecode.code(game_key, exe, rows, game["effect_row"])
    if code.count != VOICES:
        raise RuntimeError(f"the library is set up with {code.count} voices, not the model's {VOICES}")
    played = seqcode.code(game_key, exe, code, sound.sequences(data, game["sequence_row"])[0])
    banks, archives = {}, records.archives([disc], game)
    for lvl in archives.values():
        for held in lvl.files:
            if held.endswith(".VH") and held[:-3] not in banks and f"{held[:-3]}.VB" in lvl.files:
                header = lvl.read(held)
                banks[held[:-3]] = header, sound.bank(header, lvl.read(f"{held[:-3]}.VB"))
    return (Console(game_key, exe, code, game["effect_row"], played.score, played.off), rows, read_dice(disc), banks,
            notes_of(game_key, data, game, archives), called(game_key))


def check(job):
    """a bank's run, or with no bank the run by hand: what it covered, or
    how it failed"""
    image, game_key, name, seed = job
    try:
        console, rows, dice, banks, notes, asked = opened(image, game_key)
        console.fresh()
        world = voice.World(game_key, dice, console.m.r8(console.code.cursor), console.around())
        steps = sweep(game_key, rows, seed, console.code.volumes)
        if not name:
            made, steps = voice.by_hand(game_key, seed)
            banks = {**banks, name: (voice.written(made), made)}
            steps = [("main", volume, HEARD[-1 - place]) for place, volume in enumerate(HEARD)] + steps
        for held in (OTHERS, name):
            number = console.open(*banks[held])
            if world.open(banks[held][1]) != number:
                raise Differs(f"the disc opens {held or 'a bank made up'} as bank {number}, the model otherwise")
        console.level([number, voice.BANKS - 1])
        world.blocks = [number, voice.BANKS - 1]
        if name:
            steps = itertools.chain(steps, lone(asked, rows, seed, number), noted(notes, seed, number))
        return run(console, world, rows, steps, name or "by hand")
    except (Differs, Fault, RuntimeError, ValueError) as e:
        return str(e)


def spread(asked, held):
    """(the banks each disc runs, the ones asked for that no disc holds): a
    disc runs the banks its archives hold of the ones asked for, and the run
    by hand where that is asked for"""
    runs = [[bank for bank in asked if not bank or bank in banks] for banks in held]
    return runs, sorted(set(asked) - set().union(*runs))


def report(disc, name, got):
    """a run's line of the report, and whether it agrees"""
    where = f"{disc} {name}" if name else f"{disc}, by hand over a bank made up"
    if isinstance(got, str):
        return f"{where}: {got}", False
    return (f"{where}: the disc's code and the model agree over {got.calls:,} calls, {got.notes:,} of them a "
            f"sequence's note and {got.lone:,} a note with no row, and {got.blanks:,} blanks, {got.keyed:,} voices "
            f"keyed, {got.taken:,} of them taken from "
            f"a voice not yet let go, {got.off:,} keyed off, {got.none:,} calls answered with none, {got.rolled:,} "
            f"rolls of {got.bytes:,} bytes of the dice, {got.changed:,} voices of earlier calls changed in pitch and "
            f"{got.let_go:,} let go, in {got.steps:,} instructions"), True


def reached(disc, exe, code, off, ran, listed):
    """a disc's line on what its runs reached of the routines the model
    stands for, the library's key-off of a sequence's voices among them,
    and the lines of the instructions they did not"""
    lines, total, run_ = [], 0, 0
    for name, start in [(name, getattr(code, name)) for name in MODELLED] + [("off", off)]:
        body = range(start, end(exe, start) + 8, 4)
        unrun = [addr for addr in body if addr not in ran]
        total, run_ = total + len(body), run_ + len(body) - len(unrun)
        spans = [addr for addr in unrun if addr - 4 not in unrun]
        ends = [addr for addr in unrun if addr + 4 not in unrun]
        lines += [f"   {name} {start:#x}: " + ", ".join(f"{first:#x}" + (f" to {last:#x}" if last != first else "")
                                                   for first, last in zip(spans, ends))] if unrun else []
    left, right = code.volumes
    return [f"{disc}: the runs reach {run_:,} of the {total:,} instructions of the {len(MODELLED) + 1} routines the "
            f"model stands for; the game's start sets the main volume to {left} and {right}"] + lines * listed


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--game", choices=sorted(GAMES), required=True)
    ap.add_argument("--disc", nargs="+", help="the game's disc images (default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    ap.add_argument("--bank", action="append",
                    help="a bank to run, by its name less the .VH, as often as wanted, an empty name being the run "
                         "by hand (default every one a level loads, and the run by hand)")
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--unrun", action="store_true", help="list the instructions the runs did not reach")
    args = ap.parse_args(argv)
    env = GAMES[args.game]["env"]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    lines, found = [], []
    for image in images:
        name, data = executable(Disc(image))
        try:
            console, _, _, banks, _, _ = opened(image, args.game)
            levels = sound.levels(data, game_setup(args.game)["level_short"])
            named = sorted({level.vh[:-3] for level in levels.values()})
        except RuntimeError as e:
            lines.append((image, name, None, f"{name}: {e}"))
            continue
        if OTHERS not in banks:
            sys.exit(f"{name}: no bank {OTHERS} in the disc's archives")
        found.append((image, name, console, set(banks), list(dict.fromkeys(args.bank or named + [""]))))
    runs, missing = spread(found[0][4], [banks for _, _, _, banks, _ in found]) if found else ([], [])
    if missing:
        sys.exit(f"no bank {', '.join(missing)} in the archives of the discs given")
    jobs = [(image, args.game, bank, args.seed) for (image, *_), wanted in zip(found, runs) for bank in wanted]
    for (image, name, console, _, _), wanted in zip(found, runs):
        lines += [(image, name, bank, None) for bank in wanted] + [(image, name, None, console)]
    with ProcessPoolExecutor() as pool:
        results = dict(zip(jobs, pool.map(check, jobs)))
    failed = 0
    for image, name, bank, last in lines:
        if isinstance(last, str):
            print(last)
            failed += 1
        elif last is None:
            line, ok = report(name, bank, results[image, args.game, bank, args.seed])
            print(line)
            failed += not ok
        else:
            ran = frozenset().union(*(got.ran for job, got in results.items()
                                      if job[0] == image and not isinstance(got, str)))
            for line in reached(name, Image(executable(Disc(image))[1]), last.code, last.off, ran, args.unrun):
                print(line)
    if failed:
        sys.exit(f"{failed} lines differ from the model or would not run")


if __name__ == "__main__":
    main()
