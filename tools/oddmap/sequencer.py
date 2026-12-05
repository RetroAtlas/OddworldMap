"""The PlayStation's sequencer as Abe's Oddysee and Abe's Exoddus link it: a
model of the sound library's player of a sequence, opened over a chunk's
bytes, given its two volumes, played and stepped a vertical blank at a time,
answering what each event asks of the library's voices. The two games link
other builds of the library, and where the builds part the model takes the
game.

The model is the routines as the discs have them, and is right only as far
as a disc's own code agrees with it: tools/sequencer_verify.py runs each
disc's beside it. What it does not reach it refuses, so that a port of it
meets nothing it has not been held to."""
import collections
import struct

RATE = 60                           # the blanks a second the tick mode the games set counts on an NTSC console
CHANNELS = 16
MINUTE = 60_000_000                 # a tempo's microseconds in a minute
PLAYING, PAUSED, STOPPING, REPLAY, ENDED = 0x1, 0x2, 0x4, 0x8, 0x200
NOTE, CONTROL, PROGRAM, BEND, META = 0x90, 0xB0, 0xC0, 0xE0, 0xFF
END = 0x2F                          # the meta event that ends a track
VOLUME = 7                          # the controller of a channel's volume
UNCHAINED = 0xFF                    # a record's next sequence where none follows
FIRST = 15                          # where a chunk's first delta lies, past its header
RUN_OUT = "a sequence whose bytes end before its track does, which the library reads on past and loops on for good"

# what a game's build of the sequencer has apart from the other's
Build = collections.namedtuple("Build", (
    "gate_first "                   # a note's velocity of none keys it off before its channel's mute bit is read
    "deaf_left "                    # a note is dropped while the sequence's left volume is none
    "repeat_byte "                  # the repeat count and the plays are signed bytes, not halves
    "open_repeat "                  # the repeat count an open leaves, None where it sets none
    "quiet_one "                    # a volume of none is taken for one
    "play_rewinds"))                # a play puts the read position back to the first event
BUILDS = {"AO": Build(False, True, False, None, True, False), "AE": Build(True, False, True, 1, False, True)}

# a run of a sequence
Plan = collections.namedtuple("Plan", (
    "repeat "                       # the count its play is handed
    "left right "                   # its two volumes
    "rate "                         # the blanks a second
    "ahead "                        # the sequences opened ahead of it
    "bank "
    "limit "                        # the most blanks it is run
    "hand "                         # its record's fields stood once it plays, each a name or a name and a channel, and its number
    "later"))                       # what is done before a blank's tick, each the blank and a stop, or a play and its count


class Refused(ValueError):
    """what the model will not play: what the library does otherwise than a
    sequence of the discs reaches, with what the library's open answers
    where the open refuses it and None where the open opens it"""
    def __init__(self, why, answer=None):
        ValueError.__init__(self, why)
        self.answer = answer


def build(game):
    """a game's build of the sequencer, by what it has apart from the other's"""
    if game not in BUILDS:
        raise ValueError(f"{game}'s is no build of the library the model knows")
    return BUILDS[game]


def varlen(body, at):
    """(a delta, where the next byte lies) as the library reads one: seven
    bits a byte, for as long as a byte's top bit is set"""
    value = 0
    while True:
        if at >= len(body):
            raise Refused(RUN_OUT)
        byte = body[at]
        at += 1
        value = value << 7 | byte & 0x7F
        if not byte & 0x80:
            return value, at


def _signed(value, bits):
    value &= (1 << bits) - 1
    return value - (1 << bits) if value >> (bits - 1) else value


def timing(resolution, tempo, rate=RATE):
    """(the beats a minute, a blank's step, the blanks a slow sequence waits
    between steps or -1) as the open sets them: the beats a minute are the
    tempo's, rounded with a half going down, and a blank's step, in tenths
    of a tick, is ten times the resolution times them over a minute's
    blanks, rounded the same way; where that comes to less than a minute's
    blanks the sequence is slow, and its step is a minute's blanks, ten
    times over, over the resolution times the beats, and the blanks it
    waits as many"""
    whole, left = divmod(MINUTE, tempo)
    bpm = whole + 1 if tempo >> 1 < left else whole
    product, minute = resolution * bpm & 0xFFFFFFFF, 60 * rate
    if product * 10 & 0xFFFFFFFF < minute:
        slow = 10 * minute // product
        return bpm, slow, slow
    whole, left = divmod(product * 10 & 0xFFFFFFFF, minute)
    return bpm, whole + 1 if minute >> 1 < left else whole, -1


class Sequence:
    """a sequence as the library keeps one: its bytes and where it reads
    them, its timing, the countdown to its next event in tenths of a tick,
    each channel's program, volume and pan, its two volumes, its repeat
    count and plays, and its flags. `kind` is what its voices are keyed
    under, its slot among the library's sequences with its track's number
    above it, and `bank` the bank its notes key"""
    def __init__(self, game, body, kind=0, bank=0, rate=RATE):
        self.game, self.build, self.body = game, build(game), bytes(body)
        self.kind, self.bank, self.rate = kind, bank, rate
        if len(self.body) < FIRST:
            raise Refused(RUN_OUT)
        if self.body[0] not in b"Sp":
            raise Refused("no sequence: its first byte is neither S nor p, which the library's open reports and "
                          "opens all the same")
        if self.body[7] != 1:
            raise Refused(f"a sequence of version {self.body[7]}, which the library's open refuses", -1)
        self.resolution = struct.unpack_from(">H", self.body, 8)[0]
        self.tempo = int.from_bytes(self.body[10:13], "big")
        self.bpm, self.step, self.slow = timing(self.resolution, self.tempo, rate)
        self.base_bpm, self.base_step = self.bpm, self.step
        self.left = self.right = 127
        self.mute, self.next = 0, UNCHAINED
        self.repeat = self.build.open_repeat
        self._reset()
        delta, self.first = varlen(self.body, FIRST)
        self.at, self.countdown = self.first, 10 * delta
        self.first_delta = self.countdown
        self.flags, self.playing = 0, False

    def _reset(self):
        self.program, self.volume, self.pan = list(range(CHANNELS)), [127] * CHANNELS, [64] * CHANNELS
        self.channel = self.status = self.played = 0

    def volumes(self, left, right):
        """the library's change of a sequence's two volumes: each by its
        low sixteen bits, past 127 held to it, Oddysee's taking none for
        one"""
        least = 1 if self.build.quiet_one else 0
        self.left, self.right = (min(side & 0xFFFF or least, 127) for side in (left, right))

    def play(self, repeat):
        """the library's play of a sequence, as many times over as it is
        handed, none for good: its end and its stop cleared and its plays
        none, and in Exoddus's build its read position put back to its
        first event, the countdown left as it stands"""
        self.flags &= ~(ENDED | STOPPING)
        self.repeat = _signed(repeat, 8 if self.build.repeat_byte else 16)
        self.flags |= PLAYING
        self.played, self.playing = 0, True
        if self.build.play_rewinds:
            self.at = self.first

    def stop(self):
        """the library's stop of a sequence: it plays no more, every voice
        it keyed is keyed off, and it stands as its open left it but for its
        two volumes and its repeat count"""
        self.flags = self.flags & ~(PLAYING | PAUSED | REPLAY) | STOPPING
        self.countdown, self.bpm, self.step = self.first_delta, self.base_bpm, self.base_step
        self.at, self.playing = self.first, False
        self._reset()
        return [("off", self.kind)]

    def _byte(self):
        if self.at >= len(self.body):
            raise Refused(RUN_OUT)
        self.at += 1
        return self.body[self.at - 1]

    def _delta(self):
        delta, self.at = varlen(self.body, self.at)
        return 10 * delta

    def _note(self, calls, note, velocity):
        ch = self.channel
        if self.build.gate_first and not velocity:
            calls.append(("key_off", self.kind, self.bank, self.program[ch], note))
        elif not self.mute >> ch & 1 and not (self.build.deaf_left and not self.left):
            calls.append(("key_on", self.kind, self.bank, self.program[ch], note, velocity, self.pan[ch]) if velocity
                         else ("key_off", self.kind, self.bank, self.program[ch], note))

    def _end(self, calls):
        """the end of a track: played once more, it goes back to its first
        event at once while plays are left or it plays for good, and after
        its last it plays no more and every voice it keyed is keyed off"""
        bits = 8 if self.build.repeat_byte else 16
        self.played = (self.played + 1) & (1 << bits) - 1
        if not self.repeat or _signed(self.played, bits) < self.repeat:
            self.at, self.countdown = self.first, 0
            return
        if self.next != UNCHAINED:
            raise Refused("a sequence chained to another, which no call of the games makes")
        self.flags = self.flags & ~(PLAYING | REPLAY | PAUSED) | ENDED | STOPPING
        self.playing = False
        calls.append(("off", self.kind))
        self.countdown = self.step

    def _event(self, calls):
        """one event read and done, with running status"""
        byte = self._byte()
        if byte & 0x80:
            self.channel = byte & 15
            if byte & 0xF0 == 0xF0:
                self.status = META
                meta = self._byte()
                if meta != END:
                    raise Refused(f"a meta event {meta:#x}, whose handler no sequence of the discs reaches")
                return self._end(calls)
            if byte & 0xF0 not in (NOTE, CONTROL, PROGRAM, BEND):
                raise Refused(f"a status {byte:#x}, which the library reads and does nothing with")
            self.status, data = byte & 0xF0, self._byte()
        else:
            data = byte
            if self.status == META:
                raise Refused("a data byte under the running status of a track's end, which the library reads as a "
                              "meta event's type")
            if self.status not in (NOTE, CONTROL, PROGRAM, BEND):
                raise Refused("a data byte with no status of an event before it, which the library drops")
        if self.status == NOTE:
            velocity = self._byte()
            self.countdown = self._delta()
            self._note(calls, data, velocity)
        elif self.status == PROGRAM:
            self.program[self.channel] = data
            self.countdown = self._delta()
        elif self.status == BEND:
            calls.append(("bend", self.kind, self.bank, self.program[self.channel], self._byte()))
            self.countdown = self._delta()
        else:
            value = self._byte()
            if data != VOLUME:
                raise Refused(f"controller {data}, whose handler no sequence of the discs reaches")
            calls.append(("volume", self.kind, self.bank, self.program[self.channel], value, self.pan[self.channel]))
            self.volume[self.channel] = value
            self.countdown = self._delta()

    def tick(self):
        """a vertical blank: while it plays, the countdown less a step where
        that stays above none, a slow sequence counting its blanks instead,
        and else every event then due done, those a delta of none apart at
        once, and what is left of the step carried; then a sequence that
        ended is stopped. What the library's voices are asked, in order"""
        calls = []
        if self.flags & PLAYING:
            if self.countdown - self.step > 0:
                if self.slow > 0:
                    self.slow -= 1
                elif self.slow == 0:
                    self.slow, self.countdown = self.step, self.countdown - 1
                else:
                    self.countdown -= self.step
            else:
                due = self.countdown
                while True:
                    self._event(calls)
                    if self.countdown:
                        due += self.countdown
                        if due >= self.step:
                            break
                self.countdown = due - self.step
        if self.flags & STOPPING:
            calls += self.stop()
            self.flags = 0
        return calls


def run(game, body, repeat=1, left=127, right=127, rate=RATE, stop_at=None, limit=1_000_000, kind=0, bank=0):
    """(each call to the voices with the blank it is made at, the blank the
    sequence stood still at) of a sequence opened, given its volumes and
    played, stepped until it plays no more, the library's stop stopping it
    at the blank `stop_at` where one is given, or `limit` blanks have
    passed"""
    seq, out = Sequence(game, body, kind, bank, rate), []
    seq.volumes(left, right)
    seq.play(repeat)
    for tick in range(limit):
        if tick == stop_at:
            out += [(tick, call) for call in seq.stop()]
        out += [(tick, call) for call in seq.tick()]
        if not seq.flags:
            return out, tick + 1
    return out, limit


def vlq(number):
    """a delta's bytes, seven bits a byte, the top bit set on all but the last"""
    out = [number & 0x7F]
    number >>= 7
    while number:
        out.append(0x80 | number & 0x7F)
        number >>= 7
    return bytes(reversed(out))


def chunk(events, tempo=500_000, resolution=480, form=b"pQES", version=1, first=0):
    """a sequence's bytes: its header and its events, each a delta before
    it and its raw bytes, after the first delta given and up to the end of
    its track, with padding past the end as a chunk of the discs has"""
    head = form + struct.pack(">IH", version, resolution) + tempo.to_bytes(3, "big") + b"\x04\x02"
    return head + vlq(first) + b"".join(raw + vlq(delta) for delta, raw in events) + b"\xff\x2f\x00\x00"


def notes(count, step=120, channel=0, program=None, velocity=100):
    """the events of notes of a channel, each keyed on and then off a step
    apart, after a change of its program where one is given"""
    out = [] if program is None else [(0, bytes([PROGRAM | channel, program]))]
    for k in range(count):
        out += [(step, bytes([NOTE | channel, 48 + k % 24, velocity])), (step, bytes([NOTE | channel, 48 + k % 24, 0]))]
    return out


def by_hand():
    """[(what each is for, a chunk made up, its runs, what the model refuses
    of each run)] for what the discs' chunks do not reach: each run a Plan,
    and the refusal None, "open" where the model refuses the chunk at its
    open, as the library's open refuses it or reports it, or "play" where
    it refuses the chunk as it plays and the library goes on"""
    plain = Plan(1, 127, 127, RATE, 0, 1, 4000, (), ())
    pans = [(0, b"\xc3\x09"), (0, b"\x90\x30\x40"), (20, b"\x93\x3c\x40"), (20, b"\xb3\x07\x30"),
            (20, b"\x93\x3c\x00"), (0, b"\x90\x30\x00")]
    running = [(0, b"\xc0\x05"), (10, b"\x06"), (10, b"\x90\x3c\x40"), (10, b"\x3e\x40"), (10, b"\x3c\x00"),
               (10, b"\x3e\x00"), (10, b"\xb0\x07\x50"), (10, b"\x07\x30"), (10, b"\xe0\x00\x50"), (10, b"\x10\x30"),
               (10, b"\x91\x40\x7f"), (10, b"\x40\x00")]
    yield "a header that opens on S", chunk(notes(4), form=b"SEQp"), [plain], None
    yield "a header that opens on neither S nor p, behind two opened ahead", chunk(notes(2), form=b"XEQp"), \
        [plain._replace(ahead=2)], "open"
    yield "a version other than 1", chunk(notes(2), version=2), [plain], "open"
    yield "a slow tempo", chunk(notes(3, step=12), tempo=15_000_000, resolution=89), [plain._replace(limit=4500)], None
    yield "a step of a tenth at a PAL console's rate", chunk(notes(3, step=14), tempo=15_000_000, resolution=89), \
        [plain._replace(rate=50, limit=4500)], None
    yield "a slow tempo at a PAL console's rate", chunk(notes(3, step=12), tempo=15_000_000, resolution=74), \
        [plain._replace(rate=50, limit=4500)], None
    yield "a step's remainder of a half", chunk(notes(3, step=30), tempo=1_000_000, resolution=9), [plain], None
    yield "a tempo's remainder of a half", chunk(notes(3, step=40), tempo=8_000_000), [plain], None
    yield "a step of one blank's worth", chunk(notes(2, step=12), tempo=15_000_000, resolution=90), [plain], None
    yield "a channel's pan stood away from the centre beside one at it", chunk(pans), \
        [plain._replace(hand=((("pan", 3), pan),)) for pan in (20, 100)], None
    yield "running status of every kind", chunk(running), [plain, Plan(2, 90, 30, RATE, 1, 2, 4000, (), ())], None
    yield "a tempo's meta event", chunk([(0, b"\x90\x3c\x40"), (30, b"\x3c\x00"), (5, b"\xff\x51\x07\xa1\x20")]), \
        [plain], "play"
    yield "deltas of four bytes", chunk([(3, b"\x90\x30\x40"), (0x200000, b"\x30\x00")]), [plain._replace(limit=300)], \
        None
    yield "deltas of three bytes", chunk([(0x4000, b"\x90\x30\x40"), (0x3FFF, b"\x30\x00")]), \
        [plain._replace(limit=3000)], None
    yield "a first delta waited", chunk(notes(2), first=777), [plain, plain._replace(repeat=3)], None
    yield "sixteen channels on sixteen programs", \
        chunk([event for ch in range(CHANNELS) for event in notes(2, step=7, channel=ch, program=ch * 7)]), \
        [plain, Plan(2, 50, 100, RATE, 3, 9, 8000, (), ())], None
    yield "repeat counts past a byte", chunk(notes(2, step=30)), \
        [plain._replace(repeat=times, limit=limit) for times, limit in
         ((200, 60_000), (128, 60_000), (0x1FF, 60_000), (-1, 3000), (0x10001, 3000))], None
    yield "a muted channel and a mute bit above one that sounds", chunk(notes(3, channel=2) + notes(3, channel=5)), \
        [plain._replace(hand=(("mute", held),)) for held in (1 << 2, 0xFFFF, 1 << 5, 1 << 3 | 1 << 6)], None
    yield "a volume of none", chunk(notes(3)), [plain._replace(hand=((side, 0),)) for side in ("left", "right")], None
    yield "volumes past a byte and past fifteen bits", chunk(notes(2)), \
        [plain._replace(left=left, right=right) for left, right in ((0x7FFF, 0xFFFF), (-5, 0x10080), (0x8000, 0x18000))], \
        None
    yield "a stop at the first blank and at the second", chunk(notes(5)), \
        [plain._replace(later=((at, "stop", None),)) for at in (0, 1)], None
    yield "a stop while it plays for good", chunk(notes(5, step=3)), [plain._replace(repeat=0, later=((500, "stop", None),))], \
        None
    yield "a play while it plays, a stop and a play in one blank, and a play after a stop", chunk(notes(4, step=30)), \
        [plain._replace(repeat=3, later=((20, "play", 3),)), plain._replace(later=((5, "stop", None), (5, "play", 1))),
         plain._replace(later=((5, "stop", None), (9, "play", 2)))], None
    yield "a data byte before any status", chunk([(5, b"\x40")] + notes(1)), [plain], "play"
    yield "a note keyed off by status 0x80", chunk([(5, b"\x80\x40\x00")] + notes(1)), [plain], "play"
