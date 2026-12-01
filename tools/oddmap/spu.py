"""What the PlayStation's SPU makes of a sample body, a pitch and a voice's two
envelope words: the samples a body's ADPCM decodes to, where a voice of it
ends or goes round, the voice a frame at a time, drawn through the SPU's
interpolator as its counter steps, and the level its envelope multiplies each
frame by, in the integers the SPU keeps; and what its reverb makes of the
voices sent to it.

None of it is on a game's disc. The model is right only as far as a
console's own voice agrees with it: tools/spu_verify.py holds it to the
captures of one and to the asserts of its envelope that another project's
test suite keeps, and what they do not reach is the SPU's published
description or the model's alone. No capture of a console's reverb is kept,
so its network is the published description's and the model's alone."""
import collections
import hashlib
import itertools
import struct

BLOCK, SAMPLES = 16, 28             # the bytes of a body's block, and the samples it holds
END, REPEAT, START = 1, 2, 4        # a block's flags: a voice ends on it, goes round from it, is to come back to it
# what a filter takes of the sample before and of the one before that, in 64ths
FILTERS = ((0, 0), (60, 0), (115, -52), (98, -55), (122, -60))
DEEPEST = 12                        # the greatest shift a nibble is moved down whole by
FASTEST = 0x3FFF                    # the step a pitch is held to
SHORT = 12                          # how many samples before a body's last a voice's end is taken up
STILL = (0, 0)                      # the two samples a filter that has decoded nothing reads
ATTACK, DECAY, SUSTAIN, RELEASE = range(4)  # an envelope's phases
LOUDEST = 0x7FFF                    # the level an envelope rises to
SLOWED = 0x6000                     # the level past which an exponential rise slows
COUNTED = 0x8000                    # what a step's counter comes to, by its gain a sample
LATCH = 4                           # the samples from a key-on's service to its envelope's first step
QUIET = 2                           # the frames a voice is drawn at no level before that step
# the interpolator's table, by which a frame's four samples are weighed
GAUSS = (
    -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
    0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3,
    3, 4, 4, 5, 5, 6, 7, 7, 8, 9, 9, 10, 11, 12, 13, 14,
    15, 16, 17, 18, 19, 21, 22, 24, 25, 27, 28, 30, 32, 33, 35, 37,
    39, 41, 44, 46, 48, 51, 53, 56, 58, 61, 64, 67, 70, 73, 77, 80,
    84, 87, 91, 95, 99, 103, 107, 111, 116, 120, 125, 130, 135, 140, 145, 150,
    156, 161, 167, 173, 179, 186, 192, 199, 205, 212, 219, 227, 234, 242, 250, 257,
    266, 274, 283, 291, 300, 309, 319, 328, 338, 348, 358, 369, 379, 390, 401, 412,
    424, 436, 448, 460, 473, 485, 498, 512, 525, 539, 553, 567, 582, 597, 612, 627,
    643, 659, 675, 692, 708, 726, 743, 761, 779, 797, 816, 835, 854, 874, 894, 914,
    935, 956, 977, 999, 1020, 1043, 1066, 1089, 1112, 1136, 1160, 1184, 1209, 1234, 1260, 1286,
    1312, 1339, 1366, 1394, 1422, 1450, 1479, 1508, 1537, 1567, 1598, 1628, 1660, 1691, 1723, 1756,
    1789, 1822, 1856, 1890, 1924, 1959, 1995, 2031, 2067, 2104, 2141, 2179, 2217, 2256, 2295, 2334,
    2374, 2415, 2456, 2497, 2539, 2582, 2624, 2668, 2712, 2756, 2801, 2846, 2892, 2938, 2985, 3032,
    3079, 3128, 3176, 3225, 3275, 3325, 3376, 3427, 3479, 3531, 3584, 3637, 3691, 3745, 3799, 3855,
    3910, 3967, 4023, 4081, 4138, 4197, 4255, 4315, 4374, 4435, 4495, 4557, 4619, 4681, 4744, 4807,
    4871, 4935, 5000, 5065, 5131, 5197, 5264, 5332, 5399, 5468, 5536, 5606, 5676, 5746, 5817, 5888,
    5959, 6032, 6104, 6177, 6251, 6325, 6400, 6475, 6550, 6626, 6702, 6779, 6856, 6934, 7012, 7091,
    7170, 7249, 7329, 7409, 7490, 7571, 7653, 7735, 7817, 7900, 7983, 8066, 8150, 8234, 8319, 8404,
    8489, 8575, 8661, 8748, 8834, 8922, 9009, 9097, 9185, 9273, 9362, 9451, 9541, 9630, 9720, 9811,
    9901, 9992, 10083, 10174, 10266, 10358, 10450, 10542, 10635, 10727, 10820, 10913, 11007, 11100, 11194, 11288,
    11382, 11476, 11571, 11665, 11760, 11855, 11950, 12045, 12140, 12236, 12331, 12427, 12522, 12618, 12714, 12809,
    12905, 13001, 13097, 13193, 13289, 13385, 13481, 13577, 13673, 13769, 13865, 13961, 14056, 14152, 14248, 14343,
    14439, 14534, 14630, 14725, 14820, 14915, 15010, 15104, 15199, 15293, 15387, 15481, 15575, 15669, 15762, 15855,
    15948, 16041, 16133, 16226, 16317, 16409, 16500, 16592, 16682, 16773, 16863, 16953, 17042, 17131, 17220, 17308,
    17396, 17484, 17571, 17658, 17744, 17830, 17916, 18001, 18086, 18170, 18254, 18337, 18420, 18502, 18584, 18665,
    18746, 18826, 18905, 18985, 19063, 19141, 19219, 19295, 19372, 19447, 19522, 19597, 19671, 19744, 19816, 19888,
    19959, 20030, 20100, 20169, 20238, 20306, 20373, 20439, 20505, 20570, 20634, 20698, 20760, 20822, 20884, 20944,
    21004, 21063, 21121, 21178, 21235, 21290, 21345, 21399, 21452, 21505, 21556, 21607, 21657, 21706, 21754, 21801,
    21848, 21893, 21938, 21982, 22025, 22066, 22107, 22148, 22187, 22225, 22262, 22299, 22334, 22369, 22402, 22435,
    22467, 22498, 22527, 22556, 22584, 22611, 22637, 22662, 22686, 22709, 22731, 22752, 22772, 22791, 22809, 22826,
    22842, 22857, 22872, 22885, 22897, 22908, 22918, 22927, 22935, 22942, 22948, 22953, 22957, 22960, 22962, 22963,
)

# the reverb's 32 registers in the order the SPU has them from 0x1F801DC0, by the published description's names
REVERB = ("dAPF1", "dAPF2", "vIIR", "vCOMB1", "vCOMB2", "vCOMB3", "vCOMB4", "vWALL", "vAPF1", "vAPF2", "mLSAME",
          "mRSAME", "mLCOMB1", "mRCOMB1", "mLCOMB2", "mRCOMB2", "dLSAME", "dRSAME", "mLDIFF", "mRDIFF", "mLCOMB3",
          "mRCOMB3", "mLCOMB4", "mRCOMB4", "dLDIFF", "dRDIFF", "mLAPF1", "mRAPF1", "mLAPF2", "mRAPF2", "vLIN", "vRIN")
# the 39 taps the published description resamples the reverb's input and output by, each a part of 0x8000 (the
# model's scale, the description giving the taps alone)
FIR = (-0x0001, 0, 0x0002, 0, -0x000A, 0, 0x0023, 0, -0x0067, 0, 0x010A, 0, -0x0268, 0, 0x0534, 0, -0x0B90, 0, 0x2806,
       0x4000, 0x2806, 0, -0x0B90, 0, 0x0534, 0, -0x0268, 0, 0x010A, 0, -0x0067, 0, 0x0023, 0, -0x000A, 0, 0x0002, 0,
       -0x0001)
TAPS = tuple((place, tap) for place, tap in enumerate(FIR) if tap)
MEMORY = 0x80000                    # the bytes of the SPU's memory, at whose end a work area ends
LONGEST = 20 * 44100                # the frames a response is heard for at the most (the model's)

Shape = collections.namedtuple("Shape", "end repeat start")
Decoded = collections.namedtuple("Decoded", "samples loop")


def held(sample):
    """a sample held to sixteen bits"""
    return max(-0x8000, min(0x7FFF, sample))


def block(data, old, older):
    """the 28 samples of a block, after the two before it, the later first.
    A nibble is signed, stands in a sample's top four bits and is moved down
    by the block's shift; of a shift past twelve its top bit alone is read,
    moved down eight. A filter adds what it takes of the two samples before,
    a bit kept under each product and dropped from their sum, and one past
    the fifth adds nothing. The sample is then held to sixteen bits, and is
    what the next two read"""
    shift, which = data[0] & 15, data[0] >> 4
    near, far = FILTERS[which] if which < len(FILTERS) else (0, 0)
    out = []
    for at in range(SAMPLES):
        nibble = data[2 + at // 2] >> 4 * (at % 2) & 15
        if shift > DEEPEST:
            sample = -0x80 if nibble & 8 else 0
        else:
            sample = (nibble - 16 if nibble & 8 else nibble) << 12 >> shift
        sample = held(sample + (((old * near >> 5) + (older * far >> 5)) >> 1))
        out.append(sample)
        old, older = sample, old
    return out


def shape(body):
    """how a voice goes through a body: the block it ends on, whether it goes
    round from there, and the block it goes back to, the last flagged as a
    start by then. A block flagged to repeat and not to end is passed like
    any other"""
    start = None
    for at in range(len(body) // BLOCK):
        flags = body[BLOCK * at + 1]
        if flags & ~(END | REPEAT | START):
            raise ValueError(f"a block flagged {flags:#x}, of which only the low three bits are known")
        if flags & START:
            start = at
        if flags & END:
            if flags & REPEAT and start is None:
                raise ValueError("a body that goes round to no block of its own, where a voice goes back to "
                                 "wherever it was last sent")
            return Shape(at, bool(flags & REPEAT), start)
    raise ValueError("a body with no end, past which a voice plays whatever lies after it")


def stream(body, before=STILL):
    """a body's samples as a voice decodes them, one after another: through
    the block it ends on and, where it goes round, on from the block it goes
    back to without end, the two samples a filter reads carried over the
    jump. `before` is the two the voice last decoded, the later first, which
    a key-on leaves as they were"""
    form, at = shape(body), 0
    old, older = before
    while True:
        samples = block(body[BLOCK * at:BLOCK * (at + 1)], old, older)
        old, older = samples[-1], samples[-2]
        yield from samples
        if at != form.end:
            at += 1
        elif form.repeat:
            at = form.start
        else:
            return


def decode(body, before=STILL):
    """(a body's samples through the block it ends on, the sample a voice
    goes back to after the last, or None where it ends there)"""
    form = shape(body)
    samples = list(itertools.islice(stream(body, before), SAMPLES * (form.end + 1)))
    return Decoded(samples, SAMPLES * form.start if form.repeat else None)


def taps(index):
    """the four places of the table an index weighs a frame's samples by,
    the oldest sample's first"""
    return 0xFF - index, 0x1FF - index, 0x100 + index, index


def gauss(oldest, older, old, new, index):
    """the interpolator's sample of four of a body's, at an index of 256
    from the second of them to the third: each times its word of the table,
    a bit kept under each product and dropped from their sum"""
    return sum(GAUSS[place] * sample >> 14 for place, sample in zip(taps(index), (oldest, older, old, new))) >> 1


def step(pitch):
    """what a pitch adds to a voice's counter a frame, 0x1000 being a sample"""
    return min(pitch & 0xFFFF, FASTEST)


def place(frame, pitch):
    """(the last of the four samples a frame is drawn from, counted from the
    body's first, and the frame's index into the interpolator's table): a
    voice's counter starts at none and steps after each frame's sample, its
    bits from the twelfth up the samples passed and the eight under them the
    index"""
    counter = frame * step(pitch)
    return 3 + (counter >> 12), counter >> 4 & 0xFF


def ends(samples, pitch):
    """the frame from which a voice whose body ends, without repeating, on
    the last of a count of samples is silent: the one after the first whose
    counter has passed all but twelve of them. None at no pitch, where the
    counter never moves"""
    by = step(pitch)
    return -(-(samples - SHORT << 12) // by) + 1 if by else None


def voice(body, pitch, frames=None, before=STILL):
    """[what a voice of a body gives a frame at a pitch, before its level],
    from the frame drawn from the body's first four samples. A voice that
    ends is silent from the frame `ends` gives, and with no count of frames
    is given as far as there"""
    form = shape(body)
    last = None if form.repeat else ends(SAMPLES * (form.end + 1), pitch)
    if frames is None:
        if last is None:
            raise ValueError("a voice that never ends, asked for all its frames")
        frames = last
    source, decoded, out = stream(body, before), [], []
    for frame in range(frames if last is None else min(frames, last)):
        newest, index = place(frame, pitch)
        while len(decoded) <= newest:
            decoded.append(next(source))
        out.append(gauss(*decoded[-4:], index))
    return out + [0] * (frames - len(out))


def rate(adsr1, adsr2, phase, level):
    """(what a step of an envelope's phase adds to its level, the samples
    from one of its steps to the next), or None for a rate of all ones,
    which never steps. A step is 7 less its field where the level rises and
    the field less 8 where it falls, moved up as many bits as the shift
    falls short of eleven, and one comes every 2 ** (shift - 11) samples
    past eleven, a gain of COUNTED over the period, held to one. An
    exponential rise past SLOWED is slowed to a quarter: by its step under a
    shift of ten, by its step and its gain halved at ten, and by its gain
    from eleven. An exponential fall takes the level's share of its step,
    cut down"""
    if phase == ATTACK:
        shift, field, exponential, falls = adsr1 >> 10 & 31, adsr1 >> 8 & 3, adsr1 >> 15 & 1, False
    elif phase == DECAY:
        shift, field, exponential, falls = adsr1 >> 4 & 15, 0, 1, True
    elif phase == SUSTAIN:
        shift, field, exponential, falls = adsr2 >> 8 & 31, adsr2 >> 6 & 3, adsr2 >> 15 & 1, bool(adsr2 >> 14 & 1)
    else:
        shift, field, exponential, falls = adsr2 & 31, 0, adsr2 >> 5 & 1, True
    if shift == 31 and (field == 3 or phase == RELEASE):
        return None
    step = (field - 8 if falls else 7 - field) << max(0, 11 - shift)
    gain = COUNTED >> max(0, shift - 11)
    if exponential and not falls and level > SLOWED:
        if shift < 10:
            step >>= 2
        elif shift > 10:
            gain >>= 2
        else:
            step, gain = step >> 1, gain >> 1
    elif exponential and falls:
        step = step * level >> 15
    return step, COUNTED // max(gain, 1)


class Envelope:
    """a voice's envelope as the SPU keeps it, from its first step on: its
    phase and its level, which a key-on leaves at the attack and none, and
    the clock every voice's steps fall by, which stands at `clock` at the
    first"""
    def __init__(self, adsr1, adsr2, clock=0):
        self.adsr1, self.adsr2, self.clock = adsr1, adsr2, clock
        self.phase, self.level = ATTACK, 0

    def key_off(self):
        """the release from the next sample, whatever the phase"""
        self.phase = RELEASE

    def mute(self):
        """a body's end without repeat: the level none, and the release"""
        self.phase, self.level = RELEASE, 0

    def run(self, samples):
        """so many samples on: [(the samples run, the level after them) at
        each step that changes the level]. A step falls where the clock
        comes to a whole number of its phase's periods, and the level is
        held between none and LOUDEST. The attack hands over to the decay
        on the sample after it reaches LOUDEST, and the decay to the sustain
        after a step that leaves the level under the sustain level, (N + 1)
        * 0x800. The samples between steps are passed over, and once a step
        leaves the phase and the level as they stood nothing changes until a
        key-off or a mute, so a run is what as many single samples come to"""
        out, done = [], 0
        while done < samples:
            if self.phase == ATTACK and self.level == LOUDEST:
                self.phase = DECAY
            stepped = rate(self.adsr1, self.adsr2, self.phase, self.level)
            if stepped is None:
                break
            step, ahead = stepped[0], -self.clock % stepped[1] + 1
            if done + ahead > samples:
                break
            done, self.clock, was = done + ahead, self.clock + ahead, (self.phase, self.level)
            self.level = max(0, min(LOUDEST, self.level + step))
            if self.phase == DECAY and self.level < (self.adsr1 & 15) + 1 << 11:
                self.phase = SUSTAIN
            if (self.phase, self.level) == was:
                break
            if self.level != was[1]:
                out.append((done, self.level))
        self.clock += samples - done
        return out

    def tick(self):
        """a sample on: the level after it"""
        self.run(1)
        return self.level


def envelope(adsr1, adsr2, frames, clock=0, off=None, end=None):
    """[the level each of a voice's frames is drawn at], from the frame
    drawn from its body's first four samples: none for the first QUIET, the
    envelope's first step falling on the next, with its clock at `clock`,
    and the level after each sample from there. A key-off that reaches the
    voice at the frame `off`, and a body that ends without repeat at the
    frame `end`, take effect before that frame's sample"""
    held, out = Envelope(adsr1, adsr2, clock), []
    for frame in range(frames):
        if frame == end:
            held.mute()
        elif frame == off:
            held.key_off()
        out.append(held.tick() if frame >= QUIET else 0)
    return out


def levelled(sample, level):
    """a frame's sample at the level its voice's envelope stands at, of 0x8000"""
    return sample * level >> 15


def heard(body, pitch, adsr1, adsr2, frames=None, clock=0, off=None, before=STILL):
    """[a voice's frames at a pitch, each at the level its envelope stands
    at], the envelope muted on the frame from which a voice that ends is
    silent; with no count of frames as far as there"""
    form = shape(body)
    drawn = voice(body, pitch, frames, before)
    end = None if form.repeat else ends(SAMPLES * (form.end + 1), pitch)
    return [levelled(sample, level) for sample, level
            in zip(drawn, envelope(adsr1, adsr2, len(drawn), clock, off, end))]


def digest(samples):
    """the SHA-1 of samples as sixteen bits each, the low byte first"""
    return hashlib.sha1(struct.pack(f"<{len(samples)}h", *samples)).hexdigest()


class Reverb:
    """the reverb's network over its work area, a side's turn at a time: its
    registers by their names, each the word the SPU holds, and its work
    area's start, in eights of bytes. A volume is signed and an address
    counts eights of bytes, and the work area is a ring of samples from the
    start to the end of the SPU's memory, the buffer's place in it beginning
    at the start, each address counted from that place and wrapping at the
    area's end, a write held to sixteen bits and a product divided by 0x8000
    (the published description's); an address past a whole ring wrapping
    round it again, the division an arithmetic shift down fifteen bits,
    every sum standing whole until it is written, and a volume of -0x8000,
    at which every published example but Reverb off has vLIN and vRIN,
    multiplying as minus one, though the description's note on vIIR's bug
    has it that it might not (the model's). A linear network keeps every
    product whole and holds no write, what a convolution can take of it (the
    model's). With the reverb off nothing is written and the two reflections
    are passed over, the rest reading as ever (the published description's)"""
    def __init__(self, registers, start, linear=False):
        words = {name: registers[name] & 0xFFFF for name in REVERB}
        v = {name: (word ^ 0x8000) - 0x8000 for name, word in words.items() if name[0] == "v"}
        m = {name: 4 * word for name, word in words.items() if name[0] != "v"}
        if v["vIIR"] == -0x8000:
            raise ValueError("a vIIR of -0x8000, whose writes the published description has negated, which the model "
                             "does not follow")
        if not 0 <= 8 * start < MEMORY:
            raise ValueError(f"a work area from {start:#x}, off the SPU's memory")
        self.size, self.at, self.on, self.linear = (MEMORY - 8 * start) // 2, 0, True, linear
        self.ring = [0] * self.size
        self.comb, self.apf = [v[f"vCOMB{k}"] for k in (1, 2, 3, 4)], [(v[f"vAPF{k}"], m[f"dAPF{k}"]) for k in (1, 2)]
        self.wall, self.iir = v["vWALL"], v["vIIR"]
        self.sides = [(v[f"v{own}IN"], ((m[f"m{own}SAME"], m[f"d{own}SAME"]), (m[f"m{own}DIFF"], m[f"d{other}DIFF"])),
                       [m[f"m{own}COMB{k}"] for k in (1, 2, 3, 4)], [m[f"m{own}APF{k}"] for k in (1, 2)])
                      for own, other in ("LR", "RL")]

    def times(self, a, b):
        """a product, divided by 0x8000"""
        return a * b / 0x8000 if self.linear else a * b >> 15

    def write(self, place, sample):
        """a sample written a place of halves on from the buffer's, held to
        sixteen bits, where the reverb is on"""
        if self.on:
            self.ring[(self.at + place) % self.size] = sample if self.linear else held(sample)

    def read(self, place):
        """the sample a place of halves on from the buffer's"""
        return self.ring[(self.at + place) % self.size]

    def tick(self, side, sample):
        """a side's turn, the left 0, at a sample of its input: the same side's
        and the other's reflection, the early echo of four taps and the two
        all-pass filters by the published formula, each read and write of the
        work area in the order the published description has the SPU's
        memory see them, the other side's displacement read before the same
        side's reflection is written, the first echo before the other side's
        is, and both filters' taps before either filter writes; what the side
        gives, before its output volume and held to sixteen bits but where
        the network is linear (the model's)"""
        heard, ((same, own), (diff, other)), combs, (first, second) = self.sides[side]
        heard = self.times(heard, sample)
        own, before, other = self.read(own), self.read(same - 1), self.read(other)
        self.reflect(same, heard, own, before)
        before, echo = self.read(diff - 1), self.read(combs[0])
        self.reflect(diff, heard, other, before)
        out = sum(self.times(volume, sample) for volume, sample in
                  zip(self.comb, [echo] + [self.read(at) for at in combs[1:]]))
        backs = [self.read(at - distance) for at, (_, distance) in zip((first, second), self.apf)]
        for at, (volume, _), back in zip((first, second), self.apf, backs):
            out -= self.times(volume, back)
            self.write(at, out)
            out = self.times(out, volume) + back
        return out if self.linear else held(out)

    def reflect(self, into, heard, wall, before):
        """a reflection written, where the reverb is on, of the input and the
        samples read at its wall and before it"""
        if self.on:
            self.write(into, self.times(heard + self.times(wall, self.wall) - before, self.iir) + before)

    def step(self):
        """the buffer a sample on, back to the start past the end (the
        published description's)"""
        self.at = (self.at + 1) % self.size


def outputs(reverb, inputs, volumes=None, phase=0):
    """[the left, the right] a reverb gives at 44,100 Hz, a frame at a time
    without end, of its two inputs at 44,100 Hz, past their ends none, and
    its output volume's two words, or none for an output volume of one,
    which only a linear network takes. Each side takes its turn on its own
    cycle of 44,100 Hz and the buffer steps on after the right's (the
    published description's), the left's being the even ones counting the
    first as `phase` (the model's). A side's input is resampled to 22,050
    Hz by the published taps over its samples up to its turn, the voices'
    sum taken whole, and held to sixteen bits (the model's, the description
    giving the taps alone); what the side gives is multiplied by its output
    volume (the published description's, the cut the model's) and stands
    doubled on its turn and at none on the other side's, to be resampled
    back by the taps and never held (the model's)"""
    if volumes is None and not reverb.linear:
        raise ValueError("an output volume of one, which the SPU's words do not hold")
    gains = volumes and [((word & 0xFFFF) ^ 0x8000) - 0x8000 for word in volumes]
    cut = (lambda value: value / 0x8000) if reverb.linear else (lambda value: value >> 15)
    late, frame = [[0] * len(FIR) for _ in range(2)], 0
    while True:
        side = (frame + phase) & 1
        samples = inputs[side]
        sample = cut(sum(tap * samples[frame - place] for place, tap in TAPS if 0 <= frame - place < len(samples)))
        out = reverb.tick(side, sample if reverb.linear else held(sample))
        if side:
            reverb.step()
        late[side][frame % len(FIR)] = 2 * (out if gains is None else cut(out * gains[side]))
        late[1 - side][frame % len(FIR)] = 0
        yield [cut(sum(tap * late[each][(frame - place) % len(FIR)] for place, tap in TAPS)) for each in (0, 1)]
        frame += 1


def unit(registers, start, inputs, volumes, frames=None, phase=0, linear=False):
    """[the left, the right] the reverb gives at 44,100 Hz of its two inputs
    and its output volume's two words, before the main volume, as far as
    the longer input or a count of frames"""
    heard = outputs(Reverb(registers, start, linear), inputs, volumes, phase)
    run = list(itertools.islice(heard, max(map(len, inputs)) if frames is None else frames))
    return [[frame[0] for frame in run], [frame[1] for frame in run]]


def response(registers, start, side, phase=0, floor=1 / 0x8000, longest=LONGEST):
    """[the left, the right] of the linear reverb's answer at 44,100 Hz, at an
    output volume of one, to a sample of one on a side's input on the first
    frame, `phase` that frame's parity: as far as its last sample at or over
    the floor, after which a whole ring of the work area's samples stays
    under it, and refused where it is heard past the longest (the model's
    end)"""
    reverb, impulse = Reverb(registers, start, linear=True), [[0], [0]]
    impulse[side] = [1]
    out, last = [[], []], -1
    for frame, heard in enumerate(outputs(reverb, impulse, phase=phase)):
        for each in (0, 1):
            out[each].append(heard[each])
        if max(map(abs, heard)) >= floor:
            last = frame
        elif frame - last > 2 * reverb.size:
            return [out[0][:last + 1], out[1][:last + 1]]
        if frame >= longest:
            raise ValueError(f"a response heard past {longest} frames")
