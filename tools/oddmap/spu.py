"""What the PlayStation's SPU makes of a sample body and a pitch: the samples
a body's ADPCM decodes to, where a voice of it ends or goes round, and the
voice a frame at a time, drawn through the SPU's interpolator as its counter
steps, in the integers the SPU keeps.

None of it is on a game's disc. The model is right only as far as a
console's own voice agrees with it: tools/spu_verify.py holds it to the
captures of one that another project's test suite keeps, and what they do
not reach is the SPU's published description or the model's alone."""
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


def levelled(sample, level):
    """a frame's sample at the level its voice's envelope stands at, of 0x8000"""
    return sample * level >> 15


def digest(samples):
    """the SHA-1 of samples as sixteen bits each, the low byte first"""
    return hashlib.sha1(struct.pack(f"<{len(samples)}h", *samples)).hexdigest()
