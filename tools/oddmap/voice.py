"""The PlayStation's voicing of an effect in Abe's Oddysee: a model of the
game's calls for an effect, of its players over a row of a table of effects
and of the library beneath them, from the tones a note keys and the voice
each is given to the words kept for the SPU's registers and what a vertical
blank hands over; and where an executable holds those routines, each found
by its shape so that no release needs an address given.

The model is the routines as the disc has them, which is not the decomp's PC
code, and is right only as far as a disc's own code agrees with it. What the
SPU makes of a word is the hardware's and on no disc: `rate` and `gain`
follow its published description, but for where a pitch is held."""
import collections
import functools
import operator
import struct

from oddmap.exe import (A1, argument, bytes_loaded, callers, calls, end, entry, first_argument, halves_loaded,
                        halves_stored, one, references, words_loaded)
from oddmap.fixed import FP, s16
from oddmap.sound import HEADER, PROGRAM, PROGRAMS, SLOTS, TONE, Bank, Effect, Header, Program, Tone

VOICES = 24                         # the voices the library is set up with
BANKS = 16                          # the banks it holds open at once
ROUND = 16                          # the blanks it counts to a round
UNPITCHED = 0x7FFF                  # the pitch a player takes for its row's own
QUIET, LOUD = 10, 127               # what a player holds a volume between
CENTRE = 64                         # the pan of two sides alike, from the left's 0 to the right's 127
FULL = 0x3FFF                       # a side at its fullest
SOUNDING = 0x7FFF                   # the level a voice's envelope is taken to stand at as it is keyed
MIDDLE = 60                         # the note a tone sounds its centre at
STEPS = 16                          # the halves of the pitch table to a semitone
REVERB = 4                          # the bit of a tone's mode that sends its voice to the reverb
NOISE = 255                         # the body a tone of noise names
HERTZ = 44100                       # the rate the SPU plays a pitch of 0x1000 at
SPU = 0x1F801C00                    # where a console's SPU has its registers
FORM = 0x564142                     # the form of a bank's header past its first letter
M32 = 0xFFFFFFFF

# the pitch a note sounds at over an octave, a sixteenth of a semitone a half
PITCHES = tuple(int(0x1000 * 2 ** (place / (12 * STEPS))) for place in range(12 * STEPS))
BEFORE, AFTER = 11 * STEPS, STEPS   # how far off either end of that table a pitch can be read

# the words of the machine the law reads beside what a call hands it, as a World names them
WORDS = ("mono", "damper", "varied")
RECORD = ("on", "level", "priority", "age", "bank", "program", "note", "slot", "pan")
KEPT = ("left", "right", "pitch", "body", "adsr1", "adsr2")
Handed = collections.namedtuple("Handed", "voices on reverb")
Code = collections.namedtuple("Code", "table plain pitched sided mono stereo roll cursor enter change balance key_on "
                              "banked key_off tones allot assign noise pitch sides repitch pitches hush flush tick "
                              "blank set_up count open send end event bank main volumes records kept changed "
                              "pointers words")


def clamp(volume):
    """a volume as a player hands it on"""
    return QUIET if volume < QUIET else LOUD if volume >= LOUD else volume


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


def tones(bank, program, note):
    """the slots of a program a note keys, in their order: of its first
    slots, as many as the program counts tones, each whose key range holds
    the note"""
    counted = bank.programs[program].tones
    if counted > SLOTS:
        raise ValueError(f"a program counting {counted} tones, where the console reads the next program's past its "
                         f"own {SLOTS}")
    held = bank.tones.get(program, ())[:counted]
    return [slot for slot, tone in enumerate(held) if tone.key_min <= note & 0xFF <= tone.key_max]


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


def pitch(note, tone, around=()):
    """the pitch a tone is keyed at: its centre sounds the middle note, and
    its shift is counted in sixteenths of a semitone, fifteen at most"""
    steps = (note & 0xFF) + MIDDLE - tone.centre
    return _raised(half((steps - 12 * _whole(steps)) * STEPS + min(tone.shift >> 3, STEPS - 1), around), steps)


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


def sides(volume, pan, bank, program, tone, mono=0):
    """(the left, the right) a voice is keyed at: the volume through the
    bank's, the program's and the tone's, each a part of 127, then through
    the tone's pan, the program's and the caller's, each of which lowers one
    side, both taken for the larger where the library's mono word is one,
    and each side squared over the fullest"""
    level = (volume & 0xFF) * bank.header.volume * FULL // (127 * 127)
    level = level * bank.programs[program].volume * tone.volume // (127 * 127)
    left = right = level
    for across in (tone.pan, bank.programs[program].pan, pan):
        if across < CENTRE:
            right = right * across // (CENTRE - 1)
        else:
            left = (left * (127 - across) & M32) // (CENTRE - 1)
    if mono == 1:
        left = right = max(left, right)
    return (left * left & M32) // FULL & 0xFFFF, (right * right & M32) // FULL & 0xFFFF


def main(volume):
    """the word the SPU's main volume is set to, for a side, by the volume
    the game hands the library"""
    return volume * 129 & 0x7FFF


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
    own; the bank, program, note and slot it was keyed with, and the pan its
    caller's two sides came to; and the words kept for the SPU's registers,
    with the ones a blank has yet to hand over"""
    __slots__ = RECORD + KEPT + ("changed",)

    def __init__(self):
        self.on, self.level, self.priority, self.age = False, 0, 0, VOICES
        self.bank = self.program = self.note = 0
        self.slot, self.body, self.pan = None, None, CENTRE
        self.left = self.right = self.pitch = self.adsr1 = self.adsr2 = 0
        self.changed = set()


class World:
    """what a call for an effect shares with the game and the library: the
    dice and the cursor every roll of the engine's moves, what the executable
    holds about its pitch table, the banks opened, by number, and the ones a
    row's block counts, the voices, the voices a blank is to key on and the
    ones sent to the reverb, and the blanks each voice has stood silent at;
    and three words of the machine as the voices' set-up leaves them, the
    library's mono word and its damper at none and the game's word for a
    varied pitch at one"""
    def __init__(self, game, dice, cursor=0, around=()):
        if game != "AO":
            raise ValueError(f"{game}'s is another build of the library, and none of it has run beside a model")
        self.dice, self.cursor, self.around = dice, cursor & 255, dict(around)
        self.banks, self.blocks = {}, []
        self.voices = [Voice() for _ in range(VOICES)]
        self.on = self.reverb = 0
        self.turn, self.silent = 1, [0] * ROUND
        self.mono, self.damper, self.varied = 0, 0, 1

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

    def effect(self, rows, number, volume=0, scale=0):
        """the game's call for an effect at its row's own pitch: one given no
        volume, for an object at half scale, is played at two thirds of its
        row's"""
        row = _row(rows, number)
        if not volume & 0xFFFF and scale == FP // 2:
            volume = thirds(row.volume)
        return self.play(row, volume)

    def effect_at(self, rows, number, volume, pitch, scale=0):
        """the game's call for an effect at a pitch"""
        row = _row(rows, number)
        if not volume & 0xFFFF and scale == FP // 2:
            volume = thirds(row.volume)
        return self.play(row, volume, pitch, pitch)

    def effect_sides(self, rows, number, left, right, scale=0):
        """the game's call for an effect at two sides, each of which an
        object at half scale has at two thirds"""
        if scale == FP // 2:
            left, right = thirds(s16(left)), thirds(s16(right))
        return self.play_sides(_row(rows, number), left, right)

    def play(self, row, volume=0, low=UNPITCHED, high=UNPITCHED):
        """the game's player over a row: at the volume given, or for none the
        row's own, held between 10 and 127"""
        volume = clamp(s16(volume if volume & 0xFFFF else row.volume))
        return self.keyed(row, volume, volume, low, high)

    def play_sides(self, row, left, right, low=UNPITCHED, high=UNPITCHED):
        """the game's player over a row at two sides, each held between 10
        and 127"""
        return self.keyed(row, clamp(s16(left)), clamp(s16(right)), low, high)

    def keyed(self, row, left, right, low, high):
        """a row keyed at two sides and then, where either end of its pitch
        is not zero, each voice keyed changed in pitch by a roll between
        them; an end not given is the row's own. The voices keyed, a bit
        each, or -1; where the game's word for a varied pitch is none there
        is no roll and no change, and the answer is nothing"""
        low = row.pitch_min if s16(low) == UNPITCHED else s16(low)
        high = row.pitch_max if s16(high) == UNPITCHED else s16(high)
        if not 0 <= row.block < len(self.blocks):
            raise ValueError(f"a row of block {row.block}, where the level's list holds {len(self.blocks)}")
        if not 0 <= row.program < 256:
            raise ValueError(f"a row of program {row.program}, which runs into its bank's number")
        number = self.blocks[row.block]
        mask = self.key_on(number, row.program, row.note, left, right)
        if not self.varied:
            return 0
        if low or high:
            semitones, fine = bend(s16(self.roll(low, high)))
            for index in range(VOICES):
                if mask >> index & 1:
                    self.change(index, number, row.program, row.note, row.note + semitones, fine)
        return mask

    def key_on(self, number, program, note, left, right):
        """the library's key-on of a program's note at two sides: each tone
        the note keys is given a voice and the words the SPU is to have of
        it, the second of its envelope with the library's damper added. The
        voices given, a bit each, or -1 where the bank or the program is not
        there or a tone found no voice"""
        volume, pan = balance(left & 0xFFFF, right & 0xFFFF)
        bank = self.banks.get(number)
        if bank is None or sum(1 for held in bank.programs[:program] if held.tones) >= bank.header.programs:
            return -1
        if not volume:
            raise ValueError("a key-on of no volume keys off instead, which is the sequencer's and not modelled")
        slots = tones(bank, program, note)
        bodies = [body(bank, bank.tones[program][slot]) for slot in slots]
        mask = 0
        for slot, held in zip(slots, bodies):
            tone = bank.tones[program][slot]
            index = self.allot(tone.priority)
            if index is None:
                mask = -1
                continue
            voice, bit = self.voices[index], 1 << index
            voice.on, voice.level = True, SOUNDING
            voice.bank, voice.program, voice.note, voice.slot, voice.pan = number, program, note & 0xFFFF, slot, pan
            self.silent = [seen & ~bit for seen in self.silent]
            voice.body, voice.adsr1, voice.adsr2 = held, tone.adsr1, (tone.adsr2 + self.damper) & 0xFFFF
            voice.pitch = pitch(note, tone, self.around)
            voice.left, voice.right = sides(volume, pan, bank, program, tone, self.mono)
            voice.changed = set(KEPT)
            self.reverb = self.reverb | bit if tone.mode & REVERB else self.reverb & ~bit
            self.on |= bit
            mask |= bit
        return mask

    def allot(self, priority):
        """the voice a tone is given: the first that is off and silent; else,
        of the voices whose priority is no higher than the tone's, the lowest
        in priority, then in level, then the one keyed longest ago; none
        where every voice ranks higher. Every voice ages by the key-on, and
        the one given starts over at the tone's priority"""
        chosen, bar, low, oldest = None, priority, 0xFFFF, 0
        for index, voice in enumerate(self.voices):
            if not voice.on and not voice.level:
                chosen = index
                break
            if voice.priority < bar:
                chosen, bar, low, oldest = index, voice.priority, voice.level, voice.age
            elif voice.priority == bar:
                if voice.level < low:
                    chosen, low, oldest = index, voice.level, voice.age
                elif voice.level == low and oldest < s16(voice.age):
                    chosen, oldest = index, s16(voice.age)
        if chosen is not None:
            for voice in self.voices:
                voice.age = (voice.age + 1) & 0xFFFF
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

    def blank(self, levels):
        """a vertical blank, handed the level the SPU reports of each voice's
        envelope: a voice that stood silent at the last blank of each of a
        round's first fifteen places is let go, and the SPU is handed the
        words that changed of each voice, the voices to key on and the ones
        sent to the reverb"""
        self.turn = (self.turn + 1) % ROUND
        self.silent[self.turn] = 0
        for index, (voice, level) in enumerate(zip(self.voices, levels)):
            voice.level = level
            if not level:
                self.silent[self.turn] |= 1 << index
        spent = functools.reduce(operator.and_, self.silent[:ROUND - 1])
        handed = {}
        for index, voice in enumerate(self.voices):
            if spent >> index & 1:
                voice.on = False
            if voice.changed:
                handed[index] = {name: getattr(voice, name) for name in KEPT if name in voice.changed}
                voice.changed = set()
        on, self.on = self.on, 0
        return Handed(handed, on, self.reverb)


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


def by_hand(seed=1):
    """(a bank made up, the steps taken over it) for what the rows and banks
    of a disc cannot be relied on to reach, the bank being the second opened.

    The bank's own volume and its programs' are other than full. One
    program has three tones whose ranges meet on a note, of every priority,
    pan and mode between them, and a slot past its count that holds the
    note. One has tones that sound their centres at the top note and at the
    bottom, shifted past a semitone and by what reads either half of the
    word before the pitch table, of a volume and a pan past 127, one of them
    naming no body. One has sixteen tones that every note keys, one has none,
    and one has no volume.

    The steps are every call and player over rows of those programs, of a
    program past the bank's last, of one past 127 and of a block whose bank
    is not open, at volumes either side of what a player holds one to and
    past sixteen bits, at ends of a pitch that meet, lie the wrong way round,
    span 255, 256 and all of sixteen bits and reach the greatest and the
    least, and at every seventh pitch of two octaves; the library's key-on
    at sides apart either way, of none, past a byte and past sixteen bits,
    and at every note; its change of pitch at a voice past the last, at one
    of another note, program or bank, at one let go, by more octaves than a
    shift counts, by a shift that carries on to the octave below, by numbers
    past sixteen bits, and with a blank between it and the key-on; voices
    stood by hand before a key-on of the three tones, at every mix of on and
    off, of levels and priorities that tie and do not and of ages either
    side of sixteen bits' sign, then all on at the two highest levels, and
    all at the highest and no older than none; blanks of silence run past a
    round after a key-on at each of its places; and each of the three words
    the law reads beside a call set to one, to more and to none, under both
    players, the call at two sides and the library's key-on."""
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
    }, (16, 32, 48, 64), volume=100)
    three, pair, all_of, bare, mute = (Effect("", 0, program, 60, 50, low, high) for program, low, high in
                                       ((0, 0, 0), (1, -300, 300), (2, 0, 0), (3, -5, 5), (4, 0, 0)))
    past, far, shut = (Effect("", block, program, 60, 100, at, at) for block, program, at in ((0, 9, 0), (0, 200, 1),
                                                                                             (1, 0, 0)))
    numbers, steps, silence = drawn(seed), [], [0] * VOICES

    def levels():
        return [next(numbers) % (SOUNDING + 1) * (next(numbers) % 3 > 0) for _ in range(VOICES)]

    for row in (three, pair, all_of, bare, mute, past, far, shut):
        for volume in (0, 1, QUIET - 1, QUIET, 64, LOUD - 1, LOUD, LOUD + 1, 200, -3, 0xFFFD, 0x10000, 0x10032):
            steps += [("play", row, volume, UNPITCHED, UNPITCHED), ("play_sides", row, volume, 77, UNPITCHED, 0),
                      ("play_sides", row, 30, volume, 0, UNPITCHED), ("blank", levels())]
        steps += [("blank", silence)] * (ROUND + 1)
    for number, scale in ((0, 0), (1, FP // 2), (258, FP), (259, FP // 2), (5, FP // 2), (6, 0), (263, FP // 2)):
        steps += [("effect", number, 0, scale), ("effect", number, 33, scale), ("effect", number, 0x10000, scale),
                  ("effect_at", number, 0, 5, scale), ("effect_at", number, 99, -700, scale),
                  ("effect_at", number, 0x10000, 0, scale), ("effect_sides", number, 0, 90, scale),
                  ("effect_sides", number, 91, -300, scale), ("effect_sides", number, 0x1005A, 0x1001E, scale)]
        steps += [("blank", silence)] * (ROUND + 1)
    for low, high in ((5, 5), (-5, -5), (300, -300), (0, 255), (0, 256), (-128, 127), (1, UNPITCHED), (UNPITCHED, -1),
                      (-0x8000, -0x8000), (0x7FFE, 0x7FFE), (-0x8000, 0x7FFE), (0, 1), (-1, 0), (127, 128),
                      (-129, -128), (0x10005, 5)):
        for row in (three, pair, all_of, bare):
            steps += [("play", row, 100, low, high), ("play_sides", row, 100, 40, low, high), ("blank", levels())]
        steps += [("blank", silence)] * (ROUND + 1)
    for at in range(-1536, 1537, 7):
        steps += [("play", pair, 100, at, at), ("blank", silence if at % 5 else levels())]
    for left, right in ((127, 127), (127, 10), (10, 127), (64, 65), (65, 64), (0, 50), (50, 0), (300, 7), (7, 300),
                        (0x7FFF, 1), (1, 0xFFFF), (255, 255), (256, 256), (0x14D, 0x14D), (1, 1), (0x10005, 9),
                        (9, 0x10005)):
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
    ages = (0, 1, VOICES, 0x7FFF, 0x8000, 0xFFFF)
    for on, level, priority, age, tables in (
            ((False, True, True, True), (0, 0, 1, 0x100, SOUNDING, 0xFFFF), (0, 3, 5, 9, 200), ages, 400),
            ((True,), (SOUNDING, 0xFFFF), (3, 5, 9), ages, 200),
            ((True,), (0xFFFF,), (5, 9), (0, 0, 0x8000, 0xFFFF, 1), 60),
            ((True,), (0xFFFF,), (5,), (0, 0x8000, 0xFFFF), 20)):
        for _ in range(tables):
            for index in range(VOICES):
                steps.append(("stand", index, dict(
                    on=on[next(numbers) % len(on)], level=level[next(numbers) % len(level)],
                    priority=priority[next(numbers) % len(priority)], age=age[next(numbers) % len(age)])))
            steps += [("play", three, 100, -1, 1), ("blank", levels())]
    for place in range(ROUND):
        steps += [("blank", silence)] * (ROUND + 1 + place) + [("play", three, 100, 0, 0)]
    steps += [("blank", silence)] * (2 * ROUND)
    for word, values in (("mono", (1, 2, 0xFFFF, 0)), ("damper", (2, 1, 0xFFFF, 0)), ("varied", (0, 2, 0x8000, 1))):
        for value in values:
            steps += [("word", word, value), ("play", three, 100, -1, 1), ("play", three, 100, 0, 0),
                      ("play_sides", pair, 30, 90, UNPITCHED, 0), ("play", past, 100, -1, 1),
                      ("effect_sides", 1, 91, -300, FP // 2), ("key_on", 1, 1, 66, 15, 106), ("blank", levels())]
            steps += [("blank", silence)] * (ROUND + 1)
    return bank, steps


def _targets(img, start):
    """what the function at start calls, in the order of its calls"""
    return [target for _, target in calls(img, start)]


def _makers(img, routine):
    """the routines that call one"""
    return {entry(img, site) for site in callers(img, routine)}


def _built(img, start):
    """the addresses the function at start builds whole: a `lui` and the
    `addiu` of the same register after it"""
    out = set()
    for a in range(start, end(img, start), 4):
        hi, lo = img.word(a), img.word(a + 4)
        if hi >> 26 == 15 and lo >> 26 == 9 and lo >> 21 & 31 == lo >> 16 & 31 == hi >> 16 & 31:
            out.add(((hi & 0xFFFF) << 16) + (lo & 0xFFFF) - (lo & 0x8000) * 2)
    return out


def _indexed(img, start):
    """the tables the function at start loads a half from by an index: an
    `lhu` through the assembler's register, a `lui` and an `addu` before it"""
    out = set()
    for a in range(start, end(img, start), 4):
        hi, add, lo = img.word(a), img.word(a + 4), img.word(a + 8)
        if hi >> 16 == 0x3C01 and add >> 26 == 0 and add & 0x7FF == 33 and add >> 11 & 31 == 1 and lo >> 21 == 0x4A1:
            out.add(((hi & 0xFFFF) << 16) + (lo & 0xFFFF) - (lo & 0x8000) * 2)
    return out


def _storing(img, addr):
    """the routines that store a register's word at an address by name: an
    `sw` of any but the zero register through the one a `lui` has just set"""
    hi, lo = (addr + 0x8000) >> 16 & 0xFFFF, addr & 0xFFFF
    out = set()
    for at in range(img.head, len(img.data) - 7, 4):
        first, store = struct.unpack_from("<2I", img.data, at)
        if (first >> 26 == 15 and first & 0xFFFF == hi and store >> 26 == 43 and store & 0xFFFF == lo
                and store >> 21 & 31 == first >> 16 & 31 and store >> 16 & 31):
            out.add(entry(img, img.addr(at)))
    return out


def around(exe, table):
    """what an executable holds about its pitch table, by the place a pitch
    read off either end of the table reads it at"""
    places = list(range(-BEFORE, 0)) + list(range(len(PITCHES), len(PITCHES) + AFTER))
    return {place: struct.unpack_from("<H", exe.data, exe.offset(table + 2 * place))[0] for place in places}


def code(exe, rows, fmt):
    """where an executable holds the routines that voice an effect, given
    its image and the rows of its table of effects as the disc has them, in
    the layout `fmt`.

    The routines that build the table's address are the game's calls for an
    effect, and what they call are its two players: the mono player, which
    two of them call and nothing else, the one of the two that builds the
    pitch asking for a row's own being the call at that pitch, and the
    player at two sides, which a third calls and nothing else. Both players
    make the same three calls: the roll of the dice calls nothing, the
    library's key-on makes one call and the change of pitch two, the one
    word they load is where the level's banks are listed, and the one half
    the game's word for a varied pitch. The key-on's call is the routine
    that makes a volume and a pan of two sides, and its one call the key-on
    proper, which makes eight: the bank's set-up, which the change of pitch
    calls too, the key-off, the choice of tones, the allocator, the sample
    and envelope, the noise, the pitch and the two sides. The change of
    pitch's other call is its pitch, and the table of halves it loads by an
    index, which the key-on's pitch loads too, is the pitch table, held to
    the model's.

    The allocator's one call silences the noise, and what else calls that is
    the flush. Of the flush's two callers the one that opens on it is the
    library's tick, whose one caller is the game's routine for a vertical
    blank, and the one that ends on it sets the voices up, handed their count
    by its one caller. The one routine that builds the blank routine's
    address starts the game's sound, and its last call sets the main volume,
    with the two sides it hands it. Of the halves the set-up stores by name,
    the one that the two sides and the noise both load and the flush does
    not is the library's mono word, and the one that the sample and envelope
    load and the key-on proper does not is its damper.

    The one routine that stores a register at the word the players load
    loads a level's banks, each by the routine it calls twice running; of
    that one's calls the one that goes on to test a header's form opens a
    bank, and the two after it send its bodies and wait for the sending's
    end, which asks the BIOS for an event. The voices' records are the table
    the allocator builds the address of, the words kept for the SPU the one
    both the flush and the set-up build, what changed of each voice the one
    the flush builds with its end, and the dice's cursor the byte the roll
    loads by name."""
    packed = b"".join(struct.pack(fmt, *row[1:]) for row in rows)
    if exe.data.count(packed) != 1:
        raise RuntimeError(f"{exe.data.count(packed)} places hold the table of effects, expected one")
    table = exe.addr(exe.data.find(packed))
    asked = {routine: _targets(exe, routine) for routine in {entry(exe, site) for site in references(exe, table)}}
    alone = {routine: made[0] for routine, made in asked.items() if len(made) == 1}
    by = collections.Counter(alone.values())
    mono = one({player for player, callers_ in by.items() if callers_ == 2},
               "the mono player, the one two of the game's calls call alone")
    stereo = one({player for player, callers_ in by.items() if callers_ == 1},
                 "the player at two sides, the one a single call of the game's calls alone")
    plain = one({routine for routine, player in alone.items() if player == mono and any(
        exe.word(at) >> 21 == 0x1A0 and exe.word(at) & 0xFFFF == UNPITCHED for at
        in range(routine, end(exe, routine), 4))},
        "the call at a row's own pitch, the mono player's caller that builds the pitch asking for it")
    (pitched,) = (routine for routine, player in alone.items() if player == mono and routine != plain)
    (sided,) = (routine for routine, player in alone.items() if player == stereo)
    made = _targets(exe, mono)
    if len(made) != 3 or set(made) != set(_targets(exe, stereo)):
        raise RuntimeError(f"the mono player makes {len(made)} calls, not the three the player at two sides makes")
    roll = one({target for target in made if not calls(exe, target)},
               "the roll of the dice, a player's call that makes none")
    enter = one({target for target in made if len(calls(exe, target)) == 1},
                "the library's key-on, a player's call that makes one")
    change = one(set(made) - {roll, enter}, "the change of pitch, a player's third call")
    balance_ = _targets(exe, enter)[0]
    key_on = one(set(_targets(exe, balance_)), "the key-on proper, what the routine of the two sides calls")
    under = _targets(exe, key_on)
    if len(under) != 8 or under[0] not in _targets(exe, change):
        raise RuntimeError(f"the key-on makes {len(under)} calls, not eight that open on the bank's set-up, which "
                           "the change of pitch calls too")
    banked, key_off, toned, allot, assign, noise, keyed, sides_ = under
    repitch_ = one(set(_targets(exe, change)) - {banked}, "the pitch of a change, the change of pitch's other call")
    pitches = one(_indexed(exe, repitch_) & _indexed(exe, keyed),
                  "the pitch table, the halves both pitches load by an index")
    if struct.unpack_from(f"<{len(PITCHES)}H", exe.data, exe.offset(pitches)) != PITCHES:
        raise RuntimeError("the pitch table is not the model's")
    hush = one(set(_targets(exe, allot)), "the noise's silencing, the allocator's one call")
    flush = one(_makers(exe, hush) - {allot}, "the flush, what else silences the noise")
    tick = one({routine for routine in _makers(exe, flush) if _targets(exe, routine)[0] == flush},
               "the library's tick, the flush's caller that opens on it")
    set_up = one({routine for routine in _makers(exe, flush) if _targets(exe, routine)[-1] == flush},
                 "the voices' set-up, the flush's caller that ends on it")
    blank = one(_makers(exe, tick), "the game's routine for a vertical blank, the tick's caller")
    start = one({entry(exe, site) for site in references(exe, blank)},
                "the start of the game's sound, the routine that builds the blank routine's address")
    if not calls(exe, start):
        raise RuntimeError("the start of the game's sound makes no call to set the main volume by")
    site, main_ = calls(exe, start)[-1]
    count = first_argument(exe, one(callers(exe, set_up), "the call that sets the voices up"))
    volumes = first_argument(exe, site), argument(exe, site, A1)
    if None in (count, *volumes):
        raise RuntimeError("the voices' count or a side of the main volume is handed as no number")
    bank = one(words_loaded(exe, mono), "where the level's banks are listed, the word the players load")
    quiet = halves_stored(exe, set_up)
    words = (one((quiet & halves_loaded(exe, sides_) & halves_loaded(exe, noise)) - halves_loaded(exe, flush),
                 "the library's mono word, the half the set-up stores that the two sides and the noise load"),
             one((quiet & halves_loaded(exe, assign)) - halves_loaded(exe, key_on),
                 "the library's damper, the half the set-up stores that the sample and envelope load"),
             one(halves_loaded(exe, mono), "the game's word for a varied pitch, the half the players load"))
    load = _targets(exe, one(_storing(exe, bank), "the loader of a level's banks, which stores that word"))
    each = one({target for target, after in zip(load, load[1:]) if target == after},
               "the loading of a bank, the routine the loader calls twice running")
    form = one({entry(exe, site) for site in references(exe, FORM)}, "the test of a header's form")
    opened = _targets(exe, each)
    open_ = one(_makers(exe, form) & set(opened), "a bank's opening, the loading's call that tests a header's form")
    after = opened[opened.index(open_) + 1:opened.index(open_) + 3]
    if len(after) != 2:
        raise RuntimeError("the loading of a bank makes no two calls after its opening, to send and to wait")
    return Code(table=table, plain=plain, pitched=pitched, sided=sided, mono=mono, stereo=stereo, roll=roll,
                cursor=one(bytes_loaded(exe, roll), "the dice's cursor, the byte the roll loads by name"),
                enter=enter, change=change, balance=balance_, key_on=key_on, banked=banked, key_off=key_off,
                tones=toned, allot=allot, assign=assign, noise=noise, pitch=keyed, sides=sides_, repitch=repitch_,
                pitches=pitches, hush=hush, flush=flush, tick=tick, blank=blank, set_up=set_up, count=count,
                open=open_, send=after[0], end=after[1],
                event=one({target for inner in _targets(exe, after[1]) for target in _targets(exe, inner)},
                          "the BIOS's test of an event, what the wait for a sending's end asks"),
                bank=bank, main=main_, volumes=volumes,
                records=one(_built(exe, allot), "the voices' records, the table the allocator builds"),
                kept=one(_built(exe, flush) & _built(exe, set_up),
                         "the words kept for the SPU, a table the flush and the set-up build"),
                changed=one({addr for addr in _built(exe, flush) if addr + VOICES in _built(exe, flush)},
                            "what changed of each voice, the table the flush builds with its end"),
                pointers=exe.words_equal(SPU), words=words)
