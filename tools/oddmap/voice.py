"""The PlayStation's voicing of an effect in Abe's Oddysee and in Abe's
Exoddus: a model of a game's calls for an effect, of its players over a row
of a table of effects and of a note with no row and of the library beneath
them, from the tones a note keys and the voice each is given to the words
kept for the SPU's registers and what a vertical blank hands over. The two
games link other builds of the sound library, and where the builds part the
model takes the game.

The model is the routines as the discs have them, which is not the decomp's
PC code, and is right only as far as a disc's own code agrees with it. What
the SPU makes of a word is the hardware's and on no disc: `rate` and `gain`
follow its published description, but for where a pitch is held."""
import collections
import functools
import operator
import struct

from oddmap.fixed import FP, s16
from oddmap.sound import HEADER, PROGRAM, PROGRAMS, SLOTS, TONE, Bank, Effect, Header, Program, Tone

VOICES = 24                         # the voices the library is set up with
BANKS = 16                          # the banks it holds open at once
SEQUENCES = 16                      # the slots of its table of sequences
ROUND = 16                          # the blanks it counts to a round
UNPITCHED = 0x7FFF                  # the pitch a player takes for its row's own
QUIET, LOUD = 10, 127               # what a player holds a side between
HALF = FP // 2                      # the scale of an object drawn at half size
CENTRE = 64                         # the pan of two sides alike, from the left's 0 to the right's 127
FULL = 0x3FFF                       # a side at its fullest
SOUNDING = 0x7FFF                   # the level a voice's envelope is taken to stand at as it is keyed
MIDDLE = 60                         # the note a tone sounds its centre at
STEPS = 16                          # the halves of the pitch table to a semitone
REVERB = 4                          # the bit of a tone's mode that sends its voice to the reverb
NOISE = 255                         # the body a tone of noise names
EFFECT = 0x21                       # the kind of voice a key-on of the library's own keys, an effect's
UNKEYED = -1                        # the kind the voices' set-up leaves a voice of
HERTZ = 44100                       # the rate the SPU plays a pitch of 0x1000 at
M32 = 0xFFFFFFFF

# the pitch a note sounds at over an octave, a sixteenth of a semitone a half
PITCHES = tuple(int(0x1000 * 2 ** (place / (12 * STEPS))) for place in range(12 * STEPS))
BEFORE, AFTER = 11 * STEPS, STEPS   # how far off either end of that table a pitch can be read

# what a game's build of the library has apart from the other's
Build = collections.namedtuple("Build", (
    "signed "                       # it reads signed the bytes of a row, a program and a tone the other reads whole
    "least "                        # the least its mono player holds a volume to
    "given "                        # its calls ask two thirds of a volume they are given
    "squared "                      # it squares an effect's sides
    "fifteen "                      # a blank hands a side in fifteen bits
    "scaled "                       # its call by the camera is handed the scale of the object that sounds
    "words"))                       # the words of the machine its law reads beside what a call hands it
BUILDS = {"AO": Build(False, QUIET, False, True, False, False, ("mono", "damper", "varied", "holding")),
          "AE": Build(True, 1, True, False, True, True, ("mono", "damper", "varied", "holding", "reserved"))}
RECORD = ("on", "level", "priority", "age", "bank", "program", "note", "slot", "pan", "kind", "velocity")
KEPT = ("left", "right", "pitch", "body", "adsr1", "adsr2")
SIDES = KEPT[:2]
Handed = collections.namedtuple("Handed", "voices on off reverb")


def build(game):
    """a game's build of the library, by what it has apart from the other's"""
    if game not in BUILDS:
        raise ValueError(f"{game}'s is no build of the library the model knows")
    return BUILDS[game]


def _signed(game, byte):
    """a byte where the builds part in reading it: Oddysee's library takes
    it as it is, Exoddus's as a signed one"""
    byte &= 0xFF
    return byte - 0x100 if build(game).signed and byte >> 7 else byte


def clamp(volume, least=QUIET):
    """a volume as a player hands it on, held between the least it takes
    and 127"""
    return least if volume < least else LOUD if volume >= LOUD else volume


def thirds(volume):
    """two thirds of a volume, cut toward zero"""
    return abs(2 * volume) // 3 * (-1 if volume < 0 else 1)


def balance(left, right):
    """(the volume, the pan) the library makes of two sides: the larger, and
    how far the smaller falls short of it"""
    if left == right:
        return left, CENTRE
    if right < left:
        return left, (right << 6) // left
    return right, 127 - (left << 6) // right


def tones(game, bank, program, note):
    """the slots of a program a note keys, in their order: of its first
    slots, as many as the program counts tones, each whose key range holds
    the note. Exoddus's library reads the count and the note signed, so
    that either past 127 keys nothing"""
    counted, note = _signed(game, bank.programs[program].tones), _signed(game, note)
    if counted > SLOTS:
        raise ValueError(f"a program counting {counted} tones, where the console reads the next program's past its "
                         f"own {SLOTS}")
    held = bank.tones.get(program, ())[:max(counted, 0)]
    return [slot for slot, tone in enumerate(held) if tone.key_min <= note <= tone.key_max]


def body(bank, tone):
    """the body a tone's voice is given, by its number in the bank: the one
    the tone names by its low byte, and for a tone that names none the
    second"""
    number = tone.body & 0xFF or 2
    if number == NOISE:
        raise ValueError("a tone of noise, for which an effect's key-on reads a sequence's volumes")
    if number >= len(bank.bodies):
        raise ValueError(f"a tone of body {number} in a bank of {len(bank.bodies) - 1}, where the console reads "
                         "an address the bank's opening never wrote")
    return number


def half(place, around):
    """the half of the pitch table at a place or, off either end of it, of
    whatever the executable holds there"""
    if 0 <= place < len(PITCHES):
        return PITCHES[place]
    if place not in around:
        raise ValueError(f"a pitch read {place} halves off its table, where the console reads whatever lies there")
    return around[place]


def _whole(steps):
    """the octaves in a count of semitones, cut toward zero"""
    return abs(steps) // 12 * (-1 if steps < 0 else 1)


def _raised(word, steps):
    """a half of the pitch table's octave moved to the octave a count of
    semitones lies in, the fifth being the table's own, by a shift of which
    the processor takes the low five bits"""
    by = _whole(steps) - 5
    if by > 0:
        return word << (by & 31) & 0xFFFF
    return word >> (-by & 31)


def pitch(game, note, tone, around=()):
    """the pitch a tone is keyed at: its centre sounds the middle note, and
    its shift is counted in sixteenths of a semitone, fifteen at most.
    Exoddus's library reads the note, the centre and the shift signed, and
    a shift under none, as it reads one past 127, comes to fifteen
    sixteenths, but for the seven nearest none, which come to none"""
    steps = _signed(game, note) + MIDDLE - _signed(game, tone.centre)
    shift = _signed(game, tone.shift)
    sixteenths = min(((shift + 7 if shift < 0 else shift) & M32) >> 3 & 0xFFFF, STEPS - 1)
    return _raised(half((steps - 12 * _whole(steps)) * STEPS + sixteenths, around), steps)


def repitch(note, fine, tone, around=()):
    """the pitch a voice of a tone is changed to: a note and 128ths of a
    semitone above it, counted with the tone's shift in sixteenths, of which
    sixteen and more carry one semitone"""
    sixteenths = ((fine & 0xFFFF) + tone.shift) >> 3
    carry = sixteenths >= STEPS
    steps = s16(note + MIDDLE - tone.centre + carry)
    return _raised(half((steps - 12 * _whole(steps)) * STEPS + sixteenths - STEPS * carry, around), steps)


def bend(pitch):
    """(the semitones, the 128ths of one above them) a player makes of a
    pitch in 128ths of a semitone: one under zero comes out a 128th low"""
    if pitch >= 0:
        return pitch >> 7, pitch & 127
    return ~(-pitch >> 7), (pitch - 1) & 127


def sides(game, volume, pan, bank, program, tone, mono=0, two=None):
    """(the left, the right) a voice is keyed at: the volume through the
    bank's, the program's and the tone's, each a part of 127, then for a
    sequence's note each side through one of the sequence's two volumes,
    then through the tone's pan, the program's and the caller's, each of
    which lowers one side, both taken for the larger where the library's
    mono word is one. Oddysee's library then squares each side over the
    fullest. Exoddus's squares a note's sides and leaves an effect's as they
    are, and reads the volume, the program's and the tone's signed, the
    first quotient cut toward zero"""
    held = bank.programs[program]
    level = _signed(game, volume) * bank.header.volume * FULL
    level = abs(level) // (127 * 127) * (-1 if level < 0 else 1)
    level = (level * _signed(game, held.volume) * _signed(game, tone.volume) & M32) // (127 * 127)
    left, right = (level, level) if two is None else ((level * side & M32) // 127 for side in two)
    for across in (tone.pan, held.pan, pan):
        if across < CENTRE:
            right = (right * across & M32) // (CENTRE - 1)
        else:
            left = (left * (127 - across) & M32) // (CENTRE - 1)
    if mono == 1:
        left = right = max(left, right)
    if build(game).squared or two is not None:
        left, right = (left * left & M32) // FULL, (right * right & M32) // FULL
    return left & 0xFFFF, right & 0xFFFF


def main(volume):
    """the word the SPU's main volume is set to, for a side, by the volume
    the game hands the library"""
    return volume * 129 & 0x7FFF


def depth(word):
    """the word the SPU's reverb output volume is set to, for a side, by the
    depth the game hands the library: the depth by its low sixteen bits,
    signed, times 0x7FFF over 127, cut toward zero, in sixteen bits"""
    word = s16(word)
    return abs(word) * 0x7FFF // 127 * (-1 if word < 0 else 1) & 0xFFFF


def rate(word):
    """the samples a second a voice is played at, by its pitch: the SPU's
    published description, but that a pitch is held to 0x3FFF, as a test
    suite run on consoles has it, where the description's line says 0x4000"""
    return min(word, 0x3FFF) * HERTZ / 0x1000


def gain(word):
    """what a side or a main volume multiplies a sample by: the SPU's
    published description of a word below 0x4000, which is a fixed volume"""
    if not 0 <= word <= FULL:
        raise ValueError(f"{word:#x} is no fixed volume: the SPU takes it for a negative one or for a sweep")
    return word / 0x4000


def _row(rows, number):
    """the row of a table a call names by its number's low byte"""
    if number & 0xFF >= len(rows):
        raise ValueError(f"effect {number & 0xFF} of a table of {len(rows)}, where the console reads past it")
    return rows[number & 0xFF]


class Voice:
    """a voice as the library keeps one: whether it is on, the level its
    envelope last stood at, its tone's priority and the key-ons since its
    own; the bank, program, note and slot it was keyed with, the pan its
    caller's two sides came to, the kind of key-on that keyed it and the
    velocity of the last sequence's note that keyed it; and the words kept
    for the SPU's registers, with the ones a blank has yet to hand over"""
    __slots__ = RECORD + KEPT + ("changed",)

    def __init__(self):
        self.on, self.level, self.priority, self.age = False, 0, 0, VOICES
        self.bank = self.program = self.note = self.velocity = 0
        self.slot, self.body, self.pan, self.kind = None, None, CENTRE, UNKEYED
        self.left = self.right = self.pitch = self.adsr1 = self.adsr2 = 0
        self.changed = set()


class World:
    """what a call for an effect shares with a game and its library: the
    dice and the cursor every roll of the engine's moves, what the
    executable holds about its pitch table, the banks opened, by number, and
    the ones a row's block counts, the voices, the voices a blank is to key
    on and off and the ones sent to the reverb, and the blanks each voice
    has stood silent at; and the words of the machine no call hands the
    law, as the voices' set-up leaves them: the library's mono word, its
    damper and its hold on silent voices at none and the game's word for a
    varied pitch at one, with Exoddus's mask of reserved voices at none"""
    def __init__(self, game, dice, cursor=0, around=()):
        self.game, self.build = game, build(game)
        self.dice, self.cursor, self.around = dice, cursor & 255, dict(around)
        self.banks, self.blocks = {}, []
        self.voices = [Voice() for _ in range(VOICES)]
        self.on = self.off = self.reverb = 0
        self.turn, self.silent = 1, [0] * ROUND
        self.mono, self.damper, self.varied, self.holding, self.reserved = 0, 0, 1, 0, 0

    def byte(self):
        """the next byte of the dice"""
        value = self.dice[self.cursor]
        self.cursor = (self.cursor + 1) & 255
        return value

    def roll(self, low, high):
        """the engine's roll between two ends, taken either way round: none
        of the dice where they meet, a byte for a span under 256, and else
        two, read as one signed number whose remainder keeps its sign"""
        if high < low:
            low, high = high, low
        elif high == low:
            return low
        if high - low < 256:
            return low + self.byte() % (high - low + 1)
        pair = s16(self.byte() << 8 | self.byte())
        return low + abs(pair) % (high - low + 1) * (-1 if pair < 0 else 1)

    def open(self, bank):
        """a bank opened, under the first number free"""
        number = next((number for number in range(BANKS) if number not in self.banks), None)
        if number is None:
            raise ValueError(f"a bank opened past the library's {BANKS}")
        self.banks[number] = bank
        return number

    def asked(self, row, volume, scale):
        """the volume a call asks its player for, for an object of a scale.
        Oddysee's call asks two thirds of the row's own where it is given
        none for an object at half scale. Exoddus's takes a volume of none
        for the row's own and asks two thirds of whichever stands"""
        if self.build.given:
            volume = volume if volume & 0xFFFF else self.own(row)
            return thirds(s16(volume)) if scale & M32 == HALF else volume
        return thirds(self.own(row)) if not volume & 0xFFFF and scale & M32 == HALF else volume

    def own(self, row):
        """a row's own volume: Exoddus's row keeps it in a byte, which its
        build reads signed"""
        return _signed(self.game, row.volume) if self.build.signed else row.volume

    def effect(self, rows, number, volume=0, scale=0):
        """the game's call for an effect at its row's own pitch"""
        row = _row(rows, number)
        return self.play(row, self.asked(row, volume, scale))

    def effect_at(self, rows, number, volume, pitch, scale=0):
        """the game's call for an effect at a pitch"""
        row = _row(rows, number)
        return self.play(row, self.asked(row, volume, scale), pitch, pitch)

    @staticmethod
    def asked_sides(left, right, scale):
        """the two sides the call at two sides asks its player for, each of
        which an object at half scale has at two thirds"""
        return (thirds(s16(left)), thirds(s16(right))) if scale & M32 == HALF else (left, right)

    def effect_sides(self, rows, number, left, right, scale=0):
        """the game's call for an effect at two sides"""
        return self.play_sides(_row(rows, number), *self.asked_sides(left, right, scale))

    def effect_camera(self, rows, number, volume=0, scale=0):
        """the game's call for an effect by the camera, as the camera's own
        screen hears it: its mono player at the row's own pitch, asked as
        the other calls ask where the call is handed the object's scale, and
        else handed the volume given"""
        row = _row(rows, number)
        return self.play(row, self.asked(row, volume, scale) if self.build.scaled else volume)

    def play(self, row, volume=0, low=UNPITCHED, high=UNPITCHED):
        """the game's mono player over a row: at the volume given, or for
        none the row's own, held between the least the game's takes and 127"""
        volume = clamp(s16(volume if volume & 0xFFFF else self.own(row)), self.build.least)
        return self.keyed(row, volume, volume, low, high)

    def play_sides(self, row, left, right, low=UNPITCHED, high=UNPITCHED):
        """the game's player over a row at two sides, each held between 10
        and 127"""
        return self.keyed(row, clamp(s16(left)), clamp(s16(right)), low, high)

    def play_note(self, number, program, note, volume, low=0, high=0):
        """the game's player of a note with no row, in either game: the bank
        by the number the library opened it under, handed the key-on above
        the program, which a program past a byte runs into, and read there by
        its low sixteen bits and signed, at a volume held between 10 and 127
        for both sides, and then, where either end of its pitch is not none
        in its low sixteen bits, each voice keyed changed in pitch by a roll
        between them. The voices keyed, a bit each, or -1; where the game's
        word for a varied pitch is none there is no roll and no change, and
        the answer is nothing"""
        word = (number << 8 | program) & M32
        volume = clamp(s16(volume))
        mask = self.key_on(s16(word >> 8), word & 0xFF, note, volume, volume)
        if not self.varied:
            return 0
        if low & 0xFFFF or high & 0xFFFF:
            semitones, fine = bend(s16(self.roll(s16(low), s16(high))))
            for index in range(VOICES):
                if mask >> index & 1:
                    self.change(index, s16(number), s16(program), note, note + semitones, fine)
        return mask

    def keyed(self, row, left, right, low, high):
        """a row keyed at two sides and then, where either end of its pitch
        is not zero, each voice keyed changed in pitch by a roll between
        them; an end not given is the row's own. The voices keyed, a bit
        each, or -1; where the game's word for a varied pitch is none there
        is no roll and no change, and the answer is nothing. Exoddus's
        players read a row's block, program and note signed, and a program
        under none runs into its bank's number, which then names no bank"""
        low = row.pitch_min if s16(low) == UNPITCHED else s16(low)
        high = row.pitch_max if s16(high) == UNPITCHED else s16(high)
        block, program, note = row.block, row.program, row.note
        if self.build.signed:
            block, program, note = (_signed(self.game, part) for part in (block, program, note))
        elif not 0 <= program < 256:
            raise ValueError(f"a row of program {program}, which runs into its bank's number")
        if not 0 <= block < len(self.blocks):
            raise ValueError(f"a row of block {block}, where the level's list holds {len(self.blocks)}")
        number = self.blocks[block]
        mask = self.key_on(number if program >= 0 else -1, program & 0xFF, note, left, right)
        if not self.varied:
            return 0
        if low or high:
            semitones, fine = bend(s16(self.roll(low, high)))
            for index in range(VOICES):
                if mask >> index & 1:
                    self.change(index, number, program, note, note + semitones, fine)
        return mask

    def key_on(self, number, program, note, left, right):
        """the library's key-on of a program's note at two sides: the key-on
        proper of an effect's kind, at the volume and the pan the two sides
        come to"""
        volume, pan = balance(left & 0xFFFF, right & 0xFFFF)
        return self._key_on(EFFECT, number, program, note, volume, pan, volume)

    def key_on_note(self, kind, number, program, note, velocity, pan, channel, left, right):
        """the library's key-on of a sequence's note, handed the kind its
        sequence's voices are keyed under, the sequence's slot with its
        track's number above it, the bank, the program, the note, the
        velocity and the channel's pan, with what the sequence's record holds
        of the channel's volume and of the sequence's own two: the key-on
        proper at the velocity times the channel's volume over 127, cut
        toward zero and kept in a byte, its voices of the sequence's kind,
        keeping the velocity, and their sides through the two volumes. A
        slot past the table of sequences is refused"""
        if kind & 0xFF >= SEQUENCES:
            raise ValueError(f"a note of a sequence in slot {kind & 0xFF}, where the console reads past its table of "
                             f"{SEQUENCES}")
        product = (velocity & 0xFFFF) * s16(channel)
        volume = abs(product) // 127 * (-1 if product < 0 else 1) & 0xFF
        return self._key_on(s16(kind), s16(number), s16(program), note, volume, pan & 0xFF, velocity & 0xFFFF,
                            (left & 0xFFFF, right & 0xFFFF))

    def _key_on(self, kind, number, program, note, volume, pan, velocity, two=None):
        """the library's key-on proper: each tone the note keys is given a
        voice of the kind and the words the SPU is to have of it, the second
        of its envelope with the library's damper added, to be keyed on at
        the next blank, where no voice to be keyed on is to be keyed off; a
        sequence's note, handed its sequence's two volumes, keeps its
        velocity in each voice. The voices given, a bit each, or -1 where
        the bank or the program is not there or a tone found no voice; at
        no velocity the note is keyed off instead, and the answer is how
        many voices were"""
        bank = self.banks.get(number)
        if bank is None or sum(1 for held in bank.programs[:program] if held.tones) >= bank.header.programs:
            return -1
        if not velocity:
            return self.key_off_note(kind, number, program, note)
        slots = tones(self.game, bank, program, note)
        bodies = [body(bank, bank.tones[program][slot]) for slot in slots]
        mask = 0
        for slot, held in zip(slots, bodies):
            tone = bank.tones[program][slot]
            index = self.allot(_signed(self.game, tone.priority))
            if index is None:
                mask = -1
                continue
            voice, bit = self.voices[index], 1 << index
            voice.on, voice.level, voice.kind = True, SOUNDING, kind
            voice.bank, voice.program, voice.note, voice.slot, voice.pan = number, program, note & 0xFFFF, slot, pan
            if two is not None:
                voice.velocity = velocity
            self.silent = [seen & ~bit for seen in self.silent]
            voice.body, voice.adsr1, voice.adsr2 = held, tone.adsr1, (tone.adsr2 + self.damper) & 0xFFFF
            voice.pitch = pitch(self.game, note, tone, self.around)
            voice.left, voice.right = sides(self.game, volume, pan, bank, program, tone, self.mono, two)
            voice.changed = set(KEPT)
            self.reverb = self.reverb | bit if tone.mode & REVERB else self.reverb & ~bit
            self.on |= bit
            self.off &= ~self.on
            mask |= bit
        return mask

    def allot(self, priority):
        """the voice a tone is given: the first that is off and silent; else,
        of the voices whose priority is no higher than the tone's, the lowest
        in priority, then in level, then the one keyed longest ago; none
        where every voice ranks higher. Every voice ages by the key-on, and
        the one given starts over at the tone's priority. A voice Exoddus's
        mask reserves is passed over, and does not age. A priority is told
        from the tone's by its low sixteen bits, so that one under none, as
        Exoddus's reads a byte past 127, ranks above every voice"""
        chosen, bar, low, oldest = None, priority & 0xFFFF, 0xFFFF, 0
        free = [index for index in range(VOICES) if not self.reserved >> index & 1]
        for index in free:
            voice = self.voices[index]
            if not voice.on and not voice.level:
                chosen = index
                break
            if voice.priority < bar:
                chosen, bar, low, oldest = index, voice.priority & 0xFFFF, voice.level, voice.age
            elif voice.priority == bar:
                if voice.level < low:
                    chosen, low, oldest = index, voice.level, voice.age
                elif voice.level == low and oldest < s16(voice.age):
                    chosen, oldest = index, s16(voice.age)
        if chosen is not None:
            for index in free:
                self.voices[index].age = (self.voices[index].age + 1) & 0xFFFF
            self.voices[chosen].age, self.voices[chosen].priority = 0, priority
        return chosen

    def change(self, index, number, program, note, to, fine):
        """the library's change of a voice's pitch to a note and 128ths of a
        semitone above it, made only where the voice was keyed with the bank,
        the program and the note named, sounding or not"""
        if not 0 <= index < VOICES:
            return
        voice = self.voices[index]
        if (voice.bank, voice.program, voice.note) != (number, program, note & 0xFFFF):
            return
        if voice.slot is None:
            raise ValueError("a change of pitch reaches a voice never keyed, whose tone the console reads off its bank")
        tone = self.banks[voice.bank].tones[voice.program][voice.slot]
        voice.pitch = repitch(to, fine, tone, self.around)
        voice.changed.add("pitch")

    def _off(self, index):
        """the library's key-off of a voice: it is no longer on, it is to be
        keyed off at the next blank, and no voice to be keyed off is to be
        keyed on. Its level is the SPU's to bring down"""
        self.voices[index].on = False
        self.off |= 1 << index
        self.on &= ~self.off

    def key_off(self, index):
        """the library's key-off of a voice by its place: none, and the
        answer -1, for a place past the last by its low sixteen bits; else
        the voice is keyed off and the answer is none"""
        if index & 0xFFFF >= VOICES:
            return -1
        self._off(index & 0xFFFF)
        return 0

    def key_off_note(self, kind, bank, program, note):
        """the library's key-off of a note: every voice keyed by a key-on of
        the kind, with the bank, the program and the note named, each told
        by its low sixteen bits, is keyed off, and how many were is the
        answer. A voice's note is read signed and the one named not, so that
        no voice of a note past 0x7FFF is ever keyed off so. Exoddus's
        passes over the voices its mask reserves"""
        out = 0
        for index, voice in enumerate(self.voices):
            if not self.reserved >> index & 1 and (voice.kind, voice.bank, voice.program, s16(voice.note)) == (
                    s16(kind), s16(bank), s16(program), note & 0xFFFF):
                self._off(index)
                out += 1
        return out

    def key_off_kind(self, kind):
        """the library's key-off of a sequence's voices: every voice keyed
        under the kind, told by its low sixteen bits, is keyed off. Exoddus's
        passes over the voices its mask reserves"""
        for index, voice in enumerate(self.voices):
            if not self.reserved >> index & 1 and voice.kind == s16(kind):
                self._off(index)

    def stop(self, mask):
        """the game's stop of the voices of a mask, each of the library's 24
        whose bit is set keyed off by its place"""
        for index in range(VOICES):
            if mask >> index & 1:
                self.key_off(index)

    def blank(self, levels):
        """a vertical blank, handed the level the SPU reports of each voice's
        envelope: a voice that stood silent at the last blank of each of a
        round's first fifteen places is let go, none where the library's
        hold on silent voices is not none, and the SPU is handed the words
        that changed of each voice, the voices to key off, the voices to key
        on of the rest and the ones sent to the reverb. Exoddus's library
        hands a side in fifteen bits"""
        self.turn = (self.turn + 1) % ROUND
        self.silent[self.turn] = 0
        for index, (voice, level) in enumerate(zip(self.voices, levels)):
            voice.level = level
            if not level:
                self.silent[self.turn] |= 1 << index
        spent = 0 if self.holding else functools.reduce(operator.and_, self.silent[:ROUND - 1])
        handed = {}
        for index, voice in enumerate(self.voices):
            if spent >> index & 1:
                voice.on = False
            if voice.changed:
                handed[index] = {name: getattr(voice, name) for name in KEPT if name in voice.changed}
                if self.build.fifteen:
                    handed[index].update({side: handed[index][side] & 0x7FFF for side in SIDES
                                          if side in handed[index]})
                voice.changed = set()
        on, off, self.on, self.off = self.on & ~self.off, self.off, 0, 0
        return Handed(handed, on, off, self.reverb)


def drawn(seed):
    """numbers of fifteen bits drawn from a seed, the same every time"""
    while True:
        seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
        yield seed >> 16


def _tone(program, low=0, high=127, priority=0, mode=REVERB, volume=127, pan=CENTRE, centre=MIDDLE, shift=0,
          adsr1=0x80FF, adsr2=0x5FC0, body=1):
    return Tone(priority, mode, volume, pan, centre, shift, low, high, 0, 0, 0, 0, 0, 0, 0xB1, 0xB2, adsr1, adsr2,
                program, body, 0xC0, 0xC1, 0xC2, 0xC3)


def made_up(programs, sizes, volume=127):
    """a bank made up: its programs by number, each (its volume, its pan,
    how many tones it counts, its tones by what sets each apart from a
    plain one), bodies of the sizes given, and its own volume"""
    table, tones = [Program(0, 0, 0, 0, 0, 0, 0, M32, M32)] * PROGRAMS, {}
    for number, (loud, pan, counted, held) in programs.items():
        table[number] = Program(counted, loud, 0, 0, pan, 0, 0, M32, M32)
        tones[number] = [_tone(number, **fields) for fields in held] + [_tone(number, body=0)] * (SLOTS - len(held))
    header = Header(b"pBAV", 7, 0, 0, 0xEEEE, len(programs), sum(held[2] for held in programs.values()), len(sizes),
                    volume, CENTRE, 0, 0, M32)
    return Bank(header, table, tones, [b""] + [bytes(size) for size in sizes])


def written(bank):
    """the header of a bank as a disc would hold it"""
    sizes = [len(held) >> 3 for held in bank.bodies]
    return (HEADER.pack(*bank.header) + b"".join(PROGRAM.pack(*held) for held in bank.programs)
            + b"".join(TONE.pack(*tone) for number in sorted(bank.tones) for tone in bank.tones[number])
            + struct.pack("<256H", *sizes, *[0] * (256 - len(sizes))))


def by_hand(game, seed=1):
    """(a bank made up, the steps taken over it) for what the rows and banks
    of a game's discs cannot be relied on to reach, the bank being the
    second opened. The bank is one for both games, and so are the steps but
    for the last, which are of what Exoddus's build alone has.

    The bank's own volume and its programs' are other than full, its own
    past 127. One program has three tones whose ranges meet on a note, of
    every priority, pan and mode between them, and a slot past its count
    that holds the note. One has tones that sound their centres at the top
    note and at the bottom, shifted past a semitone and by what reads either
    half of the word before the pitch table, of a volume and a pan past 127,
    one of them naming no body. One has sixteen tones that every note keys,
    one has none, and one has no volume. One, of a volume past 127, has
    tones of what the builds read apart: ranges that end past note 127,
    centres, volumes and priorities past 127, and shifts either side of
    where a signed one comes to none. And two count more tones than a
    program has, 255 and 128, which Exoddus's library reads as none.

    The steps open on a key-on whose pitch is read off the front of the
    pitch table, before any blank. Then every call and player over rows of
    those programs, of a program past the bank's last, of one past 127 and
    of a block whose bank is not open, at volumes either side of what a
    player holds one to and past sixteen bits, at ends of a pitch that meet,
    lie the wrong way round, span 255, 256 and all of sixteen bits and reach
    the greatest and the least, and at every seventh pitch of two octaves;
    the game's player of a note with no row, of every program and of none,
    of a bank not open and of the one opened first, at numbers past a byte,
    past sixteen bits and under none, a program past a byte running into the
    bank, at a note past sixteen bits and at volumes either side of what it
    holds one to and past sixteen bits, at ends that meet, lie the wrong way
    round, span 255 and 256, come to none in their low sixteen bits alone and
    reach the greatest and the least, and at every 49th pitch of two octaves;
    the library's key-on at sides apart either way, of none, past a byte and
    past sixteen bits, at both of none, which keys a note off, and at every
    note; its change of pitch at a voice past the last, at one of another
    note, program or bank, at one let go, by more octaves than a shift
    counts, by a shift that carries on to the octave below, by numbers past
    sixteen bits, and with a blank between it and the key-on; its key-off of
    a voice by its place, past the last, at places past it whose low byte
    names a voice, and by sixteen bits, after a key-on of sixteen tones; the
    game's stop of the voices of a mask, of the one a player answered, of
    none, one, every other and all, past the last and of every bit, each
    between two key-ons the later of which may take the voices it keyed off;
    the library's key-off of a note, of an effect's kind and of others, at
    notes past 0x7FFF and past sixteen bits, at banks and programs past
    them, and at a kind, a bank and a program whose low byte is a keyed
    voice's and whose low sixteen bits are not, the voices of those notes
    keyed before; the library's key-on of a sequence's note, at notes of
    four of those programs, at a channel's volume of none, of one, past 127
    and under none and at the sequence's two volumes apart either way, past
    127 and past sixteen bits, at velocities and pans drawn, then at
    velocities of none, one, past a byte and past sixteen bits, each before
    a player, and at banks and programs past a byte and past sixteen bits,
    and its key-off of a sequence's voices, of a kind whose low sixteen bits
    are a keyed voice's and of ones whose low byte alone is, of every kind
    and of an effect's; voices stood by hand before a key-on of the three
    tones, at every mix of on and off, of levels and priorities that tie and
    do not and of ages either side of sixteen bits' sign, then all on at the
    two highest levels, and all at the highest and no older than none, a
    fourth of them keyed two tones by the player of a note with no row
    first, each table's voices then stopped as the player answered or one
    keyed off by its place; blanks of silence run past a round after a
    key-on at each of its places; and each of the words the law reads beside
    a call set to one, to more and to none, under both players, the call at
    two sides, the library's key-on, its key-on of a sequence's note and the
    player of a note with no row.

    Then what the builds read apart: rows of a volume and a note past 127
    through both players, the tones of the program made for it keyed at
    notes either side of 127 and changed in pitch, and voices stood by hand
    at priorities either side of none before a key-on of them; the calls at
    volumes of one and two and past sixteen bits for an object at half
    scale, and at scales that are half a scale's in their low sixteen bits
    alone; and the key-on of a bank and a program past the last a library
    can hold, at two sides and at none, and of a bank not open at none.
    Last, for Exoddus, the two programs that count past a program's tones,
    and its mask of reserved voices set to one voice, to every other, to all
    but one, to all, past the last and to none, each after a key-on of a
    note and of a sequence's, whose voices are keyed off at once, and under
    each a voice changed to the two pitches read off the front of the pitch
    table where the base discs' library keeps the mask, that note keyed off
    and the voices a player answered stopped, and two more of the
    sequence's notes keyed and its voices keyed off, with tables of voices
    stood by hand under masks drawn.

    A stop of None is of the mask the call before it answered."""
    bank = made_up({
        0: (127, CENTRE, 3, [dict(high=63), dict(low=60, priority=5, mode=0, volume=100, pan=0, centre=72, shift=8,
                                                 adsr1=0x1234, adsr2=0xFFFF, body=0x102),
                             dict(low=60, high=60, priority=9, volume=80, pan=127, centre=48, shift=127, body=3),
                             dict()]),
        1: (90, 20, 3, [dict(priority=3, mode=0, pan=100, centre=127, shift=200, body=0),
                        dict(priority=3, volume=255, pan=200, centre=0, shift=255, body=4),
                        dict(priority=3, pan=63, centre=127, shift=113)]),
        2: (255, 127, SLOTS, [dict(priority=slot, mode=REVERB * (slot % 2), volume=255 - 8 * slot, pan=17 * slot,
                                   centre=MIDDLE + slot, shift=16 * slot, body=1 + slot % 4) for slot in range(SLOTS)]),
        4: (0, CENTRE, 1, [dict()]),
        5: (200, 70, 4, [dict(high=255, priority=200, volume=200, pan=130, centre=250, shift=248, body=2),
                         dict(low=100, high=200, priority=128, volume=128, centre=110, shift=249),
                         dict(low=128, high=255, priority=127, mode=0, centre=200, shift=128, body=3),
                         dict(high=40, priority=255, volume=255, centre=128, shift=120)]),
        100: (127, CENTRE, 255, [dict()]),
        101: (127, CENTRE, 128, [dict()]),
    }, (16, 32, 48, 64), volume=200)
    three, pair, all_of, bare, mute = (Effect("", 0, program, 60, 50, low, high) for program, low, high in
                                       ((0, 0, 0), (1, -300, 300), (2, 0, 0), (3, -5, 5), (4, 0, 0)))
    past, far, shut = (Effect("", block, program, 60, 100, at, at) for block, program, at in ((0, 120, 0), (0, 200, 1),
                                                                                             (1, 0, 0)))
    numbers, steps, silence = drawn(seed), [("key_on", 1, 1, 0, 90, 90)], [0] * VOICES

    def levels():
        return [next(numbers) % (SOUNDING + 1) * (next(numbers) % 3 > 0) for _ in range(VOICES)]

    def stood(on, level, priority, age):
        return [("stand", index, dict(on=on[next(numbers) % len(on)], level=level[next(numbers) % len(level)],
                                      priority=priority[next(numbers) % len(priority)],
                                      age=age[next(numbers) % len(age)])) for index in range(VOICES)]

    for row in (three, pair, all_of, bare, mute, past, far, shut):
        for volume in (0, 1, QUIET - 1, QUIET, 64, LOUD - 1, LOUD, LOUD + 1, 200, -3, 0xFFFD, 0x10000, 0x10032):
            steps += [("play", row, volume, UNPITCHED, UNPITCHED), ("play_sides", row, volume, 77, UNPITCHED, 0),
                      ("play_sides", row, 30, volume, 0, UNPITCHED), ("blank", levels())]
        steps += [("blank", silence)] * (ROUND + 1)
    for number, scale in ((0, 0), (1, HALF), (258, FP), (259, HALF), (5, HALF), (6, 0), (263, HALF)):
        steps += [("effect", number, 0, scale), ("effect", number, 33, scale), ("effect", number, 0x10000, scale),
                  ("effect_at", number, 0, 5, scale), ("effect_at", number, 99, -700, scale),
                  ("effect_at", number, 0x10000, 0, scale), ("effect_sides", number, 0, 90, scale),
                  ("effect_sides", number, 91, -300, scale), ("effect_sides", number, 0x1005A, 0x1001E, scale),
                  ("effect_camera", number, 0, scale), ("effect_camera", number, 33, scale),
                  ("effect_camera", number, 0x10000, scale)]
        steps += [("blank", silence)] * (ROUND + 1)
    for low, high in ((5, 5), (-5, -5), (300, -300), (0, 255), (0, 256), (-128, 127), (1, UNPITCHED), (UNPITCHED, -1),
                      (-0x8000, -0x8000), (0x7FFE, 0x7FFE), (-0x8000, 0x7FFE), (0, 1), (-1, 0), (127, 128),
                      (-129, -128), (0x10005, 5)):
        for row in (three, pair, all_of, bare):
            steps += [("play", row, 100, low, high), ("play_sides", row, 100, 40, low, high), ("blank", levels())]
        steps += [("blank", silence)] * (ROUND + 1)
    for at in range(-1536, 1537, 7):
        steps += [("play", pair, 100, at, at), ("blank", silence if at % 5 else levels())]
    for number, program, note in ((1, 0, 61), (1, 1, 66), (1, 2, 1), (1, 3, 60), (1, 5, 30), (0, 0, 36), (0, 0, 35),
                                  (2, 0, 60), (0x101, 0, 61), (0x10001, 1, 66), (-1, 0, 61), (0x8001, 0, 61),
                                  (1, 0x100, 66), (1, 0x200, 66), (1, -1, 66), (1, 1, 0x10142), (1, 120, 60)):
        for volume in (0, 1, QUIET - 1, QUIET, 64, LOUD - 1, LOUD, LOUD + 1, -3, 0x10032):
            steps += [("play_note", number, program, note, volume, 0, 0), ("blank", levels())]
        steps += [("blank", silence)] * (ROUND + 1)
    for low, high in ((5, 5), (-5, -5), (300, -300), (0, 255), (0, 256), (-128, 127), (UNPITCHED, UNPITCHED),
                      (0x10000, 0), (0, 0x10000), (0x10005, 5), (-0x8000, 0x7FFE), (1, 0), (0, -1)):
        steps += [("play_note", 1, 1, 66, 90, low, high), ("play_note", 1, 0, 61, 100, low, high),
                  ("play_note", 2, 0, 60, 90, low, high), ("play_note", 0x10001, 1, 66, 90, low, high),
                  ("play_note", 1, 0x101, 66, 90, low, high), ("blank", levels())]
    steps += [("blank", silence)] * (ROUND + 1)
    for at in range(-1536, 1537, 49):
        steps += [("play_note", 1, 1, 66, 100, at, at), ("blank", silence if at % 5 else levels())]
    for left, right in ((127, 127), (127, 10), (10, 127), (64, 65), (65, 64), (0, 50), (50, 0), (300, 7), (7, 300),
                        (0x7FFF, 1), (1, 0xFFFF), (255, 255), (256, 256), (0x14D, 0x14D), (1, 1), (0x10005, 9),
                        (9, 0x10005), (0, 0), (0x10000, 0x20000)):
        for program, note in ((0, 59), (0, 60), (0, 61), (0, 63), (0, 64), (0, 127), (0, 0), (0, 0x1013C), (1, 66),
                              (2, 1)):
            steps += [("key_on", 1, program, note, left, right), ("blank", levels())]
        steps += [("blank", silence)] * (ROUND + 1)
    for note in range(256):
        steps += [("key_on", 1, 1, note, 90, 90)] + [("blank", silence)] * (note % 5)
    steps += [("blank", silence)] * (ROUND + 1) + [("key_on", 1, 0, 61, 80, 80), ("blank", levels())]
    for index in (VOICES, VOICES + 1, 0xFFFF, -1, *range(VOICES)):
        steps += [("change", index, 1, 0, 61, 73, 100), ("change", index, 1, 0, 62, 40, 9),
                  ("change", index, 1, 1, 61, 40, 9), ("change", index, 0, 0, 61, 40, 9),
                  ("change", index, 1, 0, 0x1003D, 444, 0x10028), ("change", index, 1, 0, 61, -324, 0),
                  ("change", index, 1, 0, 61, 0x10046, 0)]
    steps += [("blank", silence)] * (ROUND + 1) + [("key_on", 1, 1, 66, 80, 80)]
    steps += [("change", index, 1, 1, 66, 55, 20) for index in range(VOICES)] + [("blank", silence)] * (ROUND + 1)
    steps += [("change", index, 1, 1, 66, 70, 3) for index in range(VOICES)] + [("blank", levels())]
    for index in (VOICES, VOICES + 1, 0x103, 0x8005, 0xFFFF, -1, 0x10003, *range(0, VOICES, 5)):
        steps += [("play", all_of, 100, 0, 0), ("key_off", index), ("blank", levels())]
    for mask in (None, 0, 1, 0xAAAAAA, 0xFFFFFF, 1 << VOICES, -1, 0x1000001):
        steps += [("play", three, 100, 0, 0), ("stop", mask), ("play", pair, 100, 0, 0), ("blank", levels())]
    steps += [("key_on", 1, 0, note, 80, 80) for note in (61, 0x803D, 0x1003D)] + [("key_on", 1, 1, 66, 80, 80)]
    for kind, number, program, note in ((EFFECT + 0x100, 1, 0, 61), (EFFECT, 0x101, 0, 61), (EFFECT, 1, 0x100, 61),
                                        (EFFECT, 1, 0, 61), (EFFECT, 1, 0, 0x803D), (EFFECT, 0x10001, 0x10000, 61),
                                        (EFFECT + 0x10000, 1, 0, 0x1003D), (0, 1, 1, 66), (UNKEYED, 1, 1, 66),
                                        (EFFECT, 0, 1, 66), (EFFECT, 1, 2, 66), (EFFECT, 1, 1, 66)):
        steps += [("key_off_note", kind, number, program, note), ("blank", levels())]
    steps += [("blank", silence)] * (ROUND + 1)
    for program, notes in ((0, (59, 60, 61, 63)), (1, (66, 30)), (2, (1, 60, 127)), (5, (30, 60, 150, 200, 255))):
        for note in notes:
            for channel, left, right in ((127, 127, 127), (1, 127, 1), (100, 1, 127), (0, 60, 13), (127, 300, 200),
                                         (200, 90, 0x1012C), (0xFFF0, 127, 127)):
                steps += [("key_on_note", 3 | next(numbers) % 2 << 8, 1, program, note, 1 + next(numbers) % 127,
                           next(numbers) % 256, channel, left, right), ("blank", levels())]
        steps += [("blank", silence)] * (ROUND + 1)
    for velocity in (0, 1, 300, 0x10000, 0x10005, 0xFFFF):
        steps += [("key_on_note", 3, 1, 0, 60, velocity, 0x140, 100, 127, 127), ("play", three, 100, 0, 0),
                  ("blank", levels())]
    steps += [("key_on_note", 3, number, program, 60, 100, 64, 127, 127, 127)
              for number, program in ((0x101, 0), (0x8001, 0), (0x10001, 0), (1, 0x100), (1, 0x10000))]
    steps += [("blank", levels())]
    steps += [("key_on_note", kind, 1, 1, 66, 90, 64, 127, 127, 127) for kind in (3, 0x103, 0x10003, 15, 0x20F)]
    steps += [("key_off_note", 0x103, 1, 1, 66), ("key_off_kind", 0x10003), ("key_off_kind", 0x203),
              ("key_off_kind", 15), ("key_off_kind", -1), ("blank", levels()), ("key_off_kind", EFFECT),
              ("blank", levels())] + [("blank", silence)] * (ROUND + 1)
    ages = (0, 1, VOICES, 0x7FFF, 0x8000, 0xFFFF)
    for on, level, priority, age, tables in (
            ((False, True, True, True), (0, 0, 1, 0x100, SOUNDING, 0xFFFF), (0, 3, 5, 9, 200), ages, 400),
            ((True,), (SOUNDING, 0xFFFF), (3, 5, 9), ages, 200),
            ((True,), (0xFFFF,), (5, 9), (0, 0, 0x8000, 0xFFFF, 1), 60),
            ((True,), (0xFFFF,), (5,), (0, 0x8000, 0xFFFF), 20)):
        for table in range(tables):
            steps += stood(on, level, priority, age) + [("play_note", 1, 0, 61, 100, -1, 1)] * (table % 4 == 0)
            steps += [("play", three, 100, -1, 1), ("stop", None) if table % 2 else ("key_off", table % (VOICES + 2)),
                      ("blank", levels())]
    for place in range(ROUND):
        steps += [("blank", silence)] * (ROUND + 1 + place) + [("play", three, 100, 0, 0)]
    steps += [("blank", silence)] * (2 * ROUND)
    words = [("mono", (1, 2, 0xFFFF, 0)), ("damper", (2, 1, 0xFFFF, 0)), ("varied", (0, 2, 0x8000, 1)),
             ("holding", (1, 2, 0x80, 0))]
    for word, values in words:
        for value in values:
            steps += [("word", word, value), ("play", three, 100, -1, 1), ("play", three, 100, 0, 0),
                      ("play_sides", pair, 30, 90, UNPITCHED, 0), ("play", past, 100, -1, 1),
                      ("effect_sides", 1, 91, -300, HALF), ("key_on", 1, 1, 66, 15, 106),
                      ("key_on_note", 7, 1, 0, 60, 100, 20, 127, 90, 30), ("play_note", 1, 1, 66, 90, -1, 1),
                      ("blank", levels())]
            steps += [("blank", silence)] * (ROUND + 1)
    apart = [Effect("", 0, 5, note, volume, low, high) for note, volume, low, high in
             ((30, 200, 0, 0), (60, 128, -40, 40), (150, 255, 0, 0), (200, 100, -3, 300), (255, 127, 0, 0))]
    for row in apart:
        for volume in (0, 1, 60, 0x10000):
            steps += [("play", row, volume, UNPITCHED, UNPITCHED), ("play_sides", row, volume, 70, UNPITCHED, 0),
                      ("blank", levels())]
        steps += [("blank", silence)] * (ROUND + 1)
    for note in (*range(0, 256, 5), 127, 128, 255):
        steps += [("key_on", 1, 5, note, 100, 60), ("blank", levels() if note % 3 else silence)]
    steps += [("blank", silence)] * (ROUND + 1) + [("key_on", 1, 5, 30, 90, 90)]
    steps += [("change", index, 1, 5, 30, 28 + index % 5, 9 * index) for index in range(VOICES)] + [("blank", levels())]
    for _ in range(80):
        steps += stood((True,), (0x100, SOUNDING), (-128, -56, -1, 0, 5, 127, 128, 200), (0, 1, VOICES))
        steps += [("play", apart[next(numbers) % 2], 100, 0, 0), ("blank", levels())]
    for number, scale in ((0, HALF), (1, FP + HALF), (258, HALF - 1), (5, -HALF), (6, HALF)):
        steps += [(kind, number, volume, scale) for kind in ("effect", "effect_camera")
                  for volume in (0, 1, 2, 3, 127, 128, 0x10032)]
        steps += [("effect_at", number, 1, 40, scale), ("effect_at", number, 0x1FFFD, -40, scale),
                  ("effect_sides", number, 1, 2, scale), ("effect_sides", number, 90, 30, scale), ("blank", levels())]
    for number, program in ((16, 0), (100, 0), (0xFF, 0), (1, 128), (1, 255)):
        steps += [("key_on", number, program, 60, 80, 80), ("key_on", number, program, 60, 0, 0)]
    steps += [("key_on", 2, 0, 60, 0, 0)] + [("blank", silence)] * (ROUND + 1)
    if "reserved" in build(game).words:
        many, more = (Effect("", 0, program, 60, 100, -3, 3) for program in (100, 101))
        steps += [("play", many, 100, UNPITCHED, UNPITCHED), ("play_sides", more, 90, 30, 0, 0),
                  ("key_on", 1, 100, 60, 80, 80), ("key_on", 1, 101, 0, 80, 80), ("blank", levels())]
        for value in (1, 0xAAAAAA, 0xFFFFFE, 0xFFFFFF, 1 << VOICES, 0):
            steps += [("key_on", 1, 1, 66, 80, 80), ("key_on_note", 5, 1, 0, 60, 90, 40, 127, 100, 60),
                      ("word", "reserved", value), ("key_off_kind", 5), ("play", three, 100, -1, 1),
                      ("play", three, 100, 0, 0),
                      ("play_sides", pair, 30, 90, UNPITCHED, 0), ("play", all_of, 100, 0, 0),
                      ("key_on", 1, 1, 66, 15, 106)]
            steps += [("change", index, 1, 1, 66, 63, fine) for fine in (20, 28) for index in range(VOICES)]
            steps += [("key_off_note", EFFECT, 1, 1, 66), ("play", pair, 100, 0, 0), ("stop", None),
                      ("key_on_note", 5, 1, 1, 66, 90, 40, 127, 100, 60), ("key_on_note", 5, 1, 0, 61, 90, 40, 127,
                                                                            100, 60), ("key_off_kind", 5)]
            steps += [("blank", levels())] + [("blank", silence)] * (ROUND + 1)
        for _ in range(120):
            steps += [("word", "reserved", next(numbers) | next(numbers) % (1 << VOICES - 15) << 15)]
            steps += stood((False, True, True), (0, 1, SOUNDING, 0xFFFF), (0, 3, 5, 9), (0, 1, VOICES, 0x8000))
            steps += [("play", three, 100, -1, 1), ("blank", levels())]
        steps += [("word", "reserved", 0)]
    return bank, steps
