#!/usr/bin/env python3
"""Write what the PlayStation's sound chip makes of bodies, pitches and
envelope words, off the model in tools/oddmap/spu.py: the runs
tests/unit/spu.test.js holds the viewer's port of the SPU's model to.

    python3 tools/spu_trace.py --fixture tests/fixtures/spu-runs.json

Over what the site ships, by tools/voice_trace.py's readings of it: the two
bodies of the hint fly's hum as decoded, as drawn onto their grids and as
voices at pitches of the hum's range and past the fastest, every body either
game's banks' files name as decoded and as drawn, every pair of envelope
words they carry keyed off halfway through a run, the courses of the pairs
the cards' sounds that swell, ring out or are held take, and the hum heard at
its tones' words. And over bodies and words made up, a rule each: every
filter and shift, samples held to sixteen bits, loops and the lap one comes
again at, a body that ends, the shapes and the refusals flags alone give, the
interpolator, a voice's counter, the envelope's rules, its steps, and how
long a voice sounds.

The file is JSON, a case a line under each name, each row in the order its
table's comment below gives. A count of frames a voice sounds for is the
map's reading and lives here, not in the model: a voice followed a frame at
a time to its body's end or to the first frame its level is none at after it
has sounded, and for a minute where it goes round and does neither. So is
the lap a body that goes round comes again at, and with it the frames its
grid is drawn through.
"""
import argparse
import itertools
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import voice_trace  # noqa: E402
from oddmap import fixture, spu  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.paths import SITE  # noqa: E402

LONGEST = 60 * 44100                # the frames a voice that goes round is followed for to its none
LAPS = 8                            # the laps a body that goes round is read through for one that comes again
PAD = 2                             # the frames of the lap a loop goes on with that its grid holds past its last

# nibbles 0 to 7 and -8 to -1, low first, then round again as far as a block goes; mixed ones; and one byte over
RAMP, ODD = "1032547698badcfe1032547698ba", "5a3c9e1f70b2d4865a3c9e1f70b2"
SEVENS, EIGHTS, ONES, NONE = ("77" * 14, "88" * 14, "11" * 14, "00" * 14)


def body(*blocks):
    """a body of blocks, each its header, its flags and its fourteen bytes in hexadecimal"""
    return b"".join(bytes([header, flags]) + bytes.fromhex(nibbles) for header, flags, nibbles in blocks)


def flagged(*flags):
    """a body of blocks of no sound, each flagged as given"""
    return body(*((0, flag, NONE) for flag in flags))


# every filter, the five and then three past the fifth, over shifts either side of the deepest
FILTERS = body((0x04, 0, RAMP), (0x14, 0, ODD), (0x23, 0, RAMP), (0x32, 0, ODD), (0x41, 0, RAMP), (0x50, 0, ODD),
               (0x96, 0, RAMP), (0xC5, 0, ODD), (0x1C, 0, ODD), (0x2D, 0, RAMP), (0x3F, 0, ODD), (0x40, 1, RAMP))
# samples driven past both ends of sixteen bits, and on from the held ones
HELD = body((0x00, 0, SEVENS), (0x10, 0, SEVENS), (0x40, 0, EIGHTS), (0x10, 0, EIGHTS), (0x4C, 1, ONES))
# a loop back to its first block, past a block flagged to repeat and not to end
WAVE = body((0x04, 6, RAMP), (0x14, 0, ODD), (0x23, 2, RAMP), (0x02, 3, ODD))
# a loop back to the later of two blocks flagged as a start, which a filter opens
LATER = body((0x03, 4, ODD), (0x14, 4, RAMP), (0x12, 3, ODD))
# a body that ends, with a block of sound after its end
ONCE = body((0x04, 4, RAMP), (0x14, 1, ODD), (0x00, 0, SEVENS))
# a body whose first block a filter opens
OPENS = body((0x24, 1, RAMP))
# loops of a block a filter opens: one whose eighth lap is its seventh, one whose ninth is its eighth, and one whose
# every other lap is the same
EIGHTH = body((0x25, 0, "6bf16e054022aa0149476a37cd7a"), (0x3B, 7, "b3058d7282a94a7cf43384e89c03"))
NINTH = body((0x42, 0, "3c26c9d21da60bdd5c71f6cb23b8"), (0x26, 7, "1c00000022000000000000006e00"))
OTHER = body((0x1B, 0, "d27d5f303bc6dceedb8014b3f3f8"), (0x41, 7, "1a7d5497e342bbf4ea20a03d8d12"))
BODIES = {"FILTERS": FILTERS, "HELD": HELD, "WAVE": WAVE, "LATER": LATER, "ONCE": ONCE, "OPENS": OPENS,
          "EIGHTH": EIGHTH, "NINTH": NINTH, "OTHER": OTHER}

HUM = ("sounds/ao/e65f2a6fe42f.vb", "sounds/ao/70dce2fd71b6.vb")     # the two bodies of the hint fly's hum
COARSE = 2                          # the frames to a sample of the coarser grid a hum's body is drawn at
HUMMED = 0x1000 // voice_trace.GRID  # the pitch a body's grid is its voice at
PITCHES = (966, 1080, 0x1000, 0x3FFF)                                # the ends of the hum's range, and faster
# a pitch past the fastest or past sixteen bits, and the pitch it plays as
PAST = ((0x4000, 0x3FFF), (0xFFFF, 0x3FFF), (0x13FFF, 0x3FFF), (0x10400, HUMMED))
ENDS = ((3948, 1), (12, 0x1000), (3948, 0))                          # samples and a pitch, for the frame they end at
AROUND = (26, 54, 82, 110, 137)     # the samples of HELD read three at a time, about each block's end
ONCE_AT = (0x2000, 0x3FFF)          # the pitches ONCE's voice is drawn whole at
MORE = {"WAVE": 448, "LATER": 252}  # the samples a loop is read on for, four laps past its first
LOOPED = ((0x1000, 12), (0x400, 12), (0x3FFF, 40), (679, 30))        # a pitch and a count of frames, round a loop
FAR = (0x3FFF, 300)                 # the pitch and the frames a loop's voice is digested at
NEVER = "never ends"                # what the model's words for a voice asked whole that goes round hold
AGAIN = ("WAVE", "LATER", "EIGHTH", "OTHER", "ONCE")                 # the bodies each drawn onto its grid
UNSETTLED = "NINTH"                 # the body none of whose laps comes again
# the flags of bodies of no sound, for the block each ends on, whether it goes round and the block it goes back to
SHAPES = ((0, 4, 0, 1, 7), (4, 0, 4, 3, 3), (6, 2, 0, 3), (7,), (4, 7), (0, 1), (0, 5, 0))
# flags the model refuses, with what its words hold or the flag it does not know
REFUSED = (((4, 0, 2), "no end"), ((0, 0, 3), "no block of its own"), ((4, 8, 3), 8), ((0x84,), 0x84), ((), "no end"))
# flags and the bytes of a part of a block after them
CUT = (((0,), (0, 1, 0, 0, 0)), ((0, 1), (0, 3, 0)))
GAUSS = ((0, 32767, 0, 0, 0), (0, 0, 32767, 0, 0), (0, 0, 32767, 0, 255), (32767, 0, 0, 0, 0), (0, 0, 0, 32767, 255),
         (-32768, 32767, -32768, 32767, 0), (-32768, 32767, -32768, 32767, 128), (1000, -2000, 3000, -4000, 1),
         (1000, -2000, 3000, -4000, 77), (-1, -1, -1, -1, 200), (32767, 32767, 32767, 32767, 128),
         (-32768, -32768, -32768, -32768, 37))
STEPS = (0, 1, 1024, 16383, 16384, 33792, 65535, 66560)
PLACES = ((0, 1024), (5, 1024), (4, 4096), (7, 679), (131073, 16383), (300000, 16383), (300000, 65535), (9, 66560))
RUN, OFF = 0x4000, 0x2000           # the frames a pair the site ships is run for, and the frame it is keyed off at
# the pairs the cards' sounds that swell, ring out or are held take: the words, the frames and the key-off's frame
COURSES = (
    (0x80FF, 0xDAEB, 145530, None), (0x80FF, 0xCEAB, 110000, None), (0x80FF, 0xCEAB, 30000, 19110),
    (0x80C0, 0xC020, 20000, None), (0x80C0, 0xC026, 20000, None), (0x80C0, 0xC0A3, 20000, None),
    (0x80CF, 0xC020, 100, None), (0x80E3, 0xC9A0, 45000, None), (0x80E3, 0xC9A3, 45000, None),
    (0x80E3, 0xC9A6, 45000, None), (0xAAFF, 0xDFE6, 10000, None), (0xAFFF, 0xDFE6, 20000, None),
    (0xB0FF, 0xDFE6, 20000, None), (0xB477, 0xD16D, 640000, None), (0xBEBF, 0x5170, 500000, None),
    (0xBEBF, 0x51F0, 620000, None), (0xBEBF, 0xD170, 980000, None), (0x80FF, 0x5FEB, 44768, 32768),
    (0x80FF, 0xDFEB, 44768, 32768), (0x80FF, 0xDFF0, 394768, 32768), (0x80FF, 0x5FCB, 37768, 32768),
    (0x80FF, 0xDFED, 78768, 32768), (0x80FF, 0x5FCD, 49768, 32768))
# pairs made up, a rule each: the rule, the words, the frames, the clock, the key-off's frame and the mute's
RULES = (
    ("an exponential rise under shift 10", 0xA0FF, 0x1FC0, 2000, 0, None, None),
    ("an exponential rise that comes to 0x6000 goes on at its whole step", 0x81FF, 0x1FC0, 40, 0, None, None),
    ("an exponential rise at shift 10", 0xA8FF, 0x1FC0, 4000, 0, None, None),
    ("an exponential rise from shift 11", 0xACFF, 0x1FC0, 9000, 0, None, None),
    ("a linear rise at shift 0", 0xFF, 0x1FC0, 40, 0, None, None),
    ("a linear rise past shift 11", 0x38FF, 0x1FC0, 40000, 0, None, None),
    ("a rise of field 3", 0x3FF, 0x1FC0, 20, 0, None, None),
    ("an attack of all ones", 0x7FFF, 0x1FC0, 100, 0, None, None),
    ("shift 31 of a lesser field", 0x7CFF, 0x1FC0, 70000, 0, None, None),
    ("an exponential fall cut down", 0x8000, 0x1FC0, 60, 0, None, None),
    ("a decay under its sustain level", 0x8037, 0x1FC0, 2000, 0, None, None),
    ("a sustain rising linear", 0x8000, 0xC00, 3000, 0, None, None),
    ("a sustain rising exponential", 0x8000, 0x8C00, 6000, 0, None, None),
    ("a sustain falling linear", 0x80FF, 0x4C00, 70000, 0, None, None),
    ("a sustain falling exponential", 0x80FF, 0xCC00, 20000, 0, None, None),
    ("a rate past shift 26", 0x80FF, 0xDC00, 100000, 0, None, None),
    ("a linear release", 0x80FF, 0x1FC5, 700, 0, 100, None),
    ("an exponential release", 0x80FF, 0x1FE5, 2000, 0, 100, None),
    ("a release of shift 31", 0x80FF, 0x1FDF, 400, 0, 100, None),
    ("a key-off in the attack", 0xB0FF, 0x1FC5, 1000, 0, 300, None),
    ("a key-off in the decay", 0x8070, 0x1FC5, 1000, 0, 30, None),
    ("a key-off in the sustain", 0x80FF, 0x4C05, 9000, 0, 5000, None),
    ("a key-off before the first step", 0x80FF, 0x1FC5, 20, 0, 0, None),
    ("the mute", 0x80FF, 0x1FC0, 100, 0, None, 50),
    ("a mute and a key-off on one frame, the mute", 0x80FF, 0x1FC5, 100, 0, 50, 50),
    ("a slow attack on the clock at none", 0xB0FF, 0x1FC0, 500, 0, None, None),
    ("a slow attack on the clock a sample on", 0xB0FF, 0x1FC0, 500, 1, None, None))
RELEASED = (0x80FF, 0x1FC0, 100)    # a pair's words and the frames it is run for before its key-off
# words, a phase and a level, for the step the phase takes there and how often
RATES = ((0x80FF, 0x1FC0, 0, 0x0), (0x80FF, 0x1FC0, 0, 0x7000), (0xA8FF, 0x1FC0, 0, 0x7000), (0xACFF, 0x1FC0, 0, 0x7000),
         (0xB0FF, 0x1FC0, 0, 0x5000), (0x80FF, 0x1FC0, 1, 0x7FFF), (0x80FF, 0x1FC0, 1, 0x1), (0x80FF, 0x1FC0, 2, 0x7FF7),
         (0x80FF, 0x1FDF, 3, 0x7FF7), (0x80FF, 0x1FE5, 3, 0x4000), (0x80FF, 0x5F80, 2, 0x64), (0x80FF, 0xDC00, 2, 0x7FFF),
         (0x7FFF, 0x1FC0, 0, 0x0), (0x7CFF, 0x1FC0, 0, 0x0))
LEVELLED = ((32767, 0x7FFF), (-32768, 0x7FFF), (-1, 0x1), (1000, 0x4000), (12345, 0x7FF7), (-3, 0x5555), (0, 0x7FFF))
# a body of the hum's, its tone's words and the frame keyed off at, heard at the hum's pitch
HEARD = ((HUM[0], 0x80FF, 0xDFE0, None), (HUM[0], 0x80FF, 0xDFE3, 9000), (HUM[1], 0x80FF, 0xDFE0, None))
# a body made up, a pitch, words, the frames asked for, the clock and the frame keyed off at
HEARD_OWN = (("WAVE", 0x1000, 0xB0FF, 0x1FE5, 3000, 0, 2000), ("ONCE", 0x2000, 0x80FF, 0x1FC0, None, 0, None),
             ("ONCE", 0x2000, 0x80FF, 0x1FC0, 30, 0, None), ("LATER", 0x3FFF, 0xB0FF, 0x1FC0, 400, 3, 300))
ENDED = ("ONCE", 0x2000, 0x80FF, 0x1FC0, 30)   # a voice asked for past its end, for the frame it is silent from
# a body, shipped or made up, a pitch, words and the frame keyed off at, for the frames it sounds
LASTING = ((HUM[0], 0x400, 0x80FF, 0xDFE0, None), (HUM[0], 0x400, 0x80FF, 0xDFE3, 9000),
           ("ONCE", 0x2000, 0x80FF, 0x1FC0, None), ("ONCE", 0x800, 0x80FF, 0xC000, None),
           ("ONCE", 0x800, 0x80FF, 0xC000, 1), ("WAVE", 0x1000, 0x80FF, 0xDFE0, None),
           ("WAVE", 0x1000, 0x80FF, 0xDFE0, 100), ("WAVE", 0x1000, 0x80FF, 0xCEAB, None),
           ("WAVE", 0x400, 0x80FF, 0x1FDF, 300), ("LATER", 0x3FFF, 0xBEBF, 0xD170, None))


def sounding(data, pitch, adsr1, adsr2, off=None):
    """[the level each frame of a voice of a body is drawn at, keyed off at a
    frame or never], by the model's envelope a frame at a time as far as the
    voice sounds: to its body's end or the first frame its level is none at
    after it has sounded, from which a release or a mute keeps it none; None
    for a voice that does neither within the minute a voice is followed for"""
    form = spu.shape(data)
    end = None if form.repeat else spu.ends(spu.SAMPLES * (form.end + 1), pitch)
    held, levels, sounded = spu.Envelope(adsr1, adsr2), [], False
    for frame in range(LONGEST if end is None else end):
        if frame == off:
            held.key_off()
        level = held.tick() if frame >= spu.QUIET else 0
        if sounded and not level:
            return levels
        sounded = sounded or level > 0
        levels.append(level)
    return None if end is None else levels


def lasting(data, pitch, adsr1, adsr2, off=None):
    """the frames a voice of a body sounds at a pitch, keyed off at a frame or
    never, by the model's levels; None for a voice that never ends"""
    levels = sounding(data, pitch, adsr1, adsr2, off)
    return None if levels is None else len(levels)


def again(data):
    """[the sample a body that goes round comes again from, the sample it comes
    again at]: the first of the earliest lap a later one is, sample for sample,
    and that later one's first, by the model's stream over LAPS laps, none of
    which coming again is an error; None for a body that ends"""
    form = spu.shape(data)
    if not form.repeat:
        return None
    back = spu.SAMPLES * form.start
    lap = spu.SAMPLES * (form.end + 1) - back
    source, laps = itertools.islice(spu.stream(data), back, None), []
    for later in range(LAPS):
        laps.append(list(itertools.islice(source, lap)))
        if laps[later] in laps[:later]:
            return [back + laps.index(laps[later]) * lap, back + later * lap]
    raise ValueError(f"a body that goes round and comes again within no {LAPS} laps")


def gridded(data, finer=voice_trace.GRID):
    """the frames of a body's grid at so many to a sample: the model's voice of
    it at the pitch that gives, to its end or, of one that goes round, to the
    sample it comes again at and PAD frames of the lap it goes on with"""
    round_ = again(data)
    return spu.voice(data, 0x1000 // finer, round_ and finer * round_[1] + PAD)


def steps(levels):
    """the frames whose level is not the one before it, each with that level"""
    return [[frame, level] for frame, level in enumerate(levels) if level != (levels[frame - 1] if frame else 0)]


def refuses(why, answer, *args):
    """a model's words for what it refuses, which are to hold a text"""
    try:
        answer(*args)
    except ValueError as refused:
        if why in str(refused):
            return why
    raise ValueError(f"the model does not refuse {args[1:]} in the words kept: {why}")


def shipped(tables):
    """a line a body a game's banks' files name: its file, the block it ends
    on, whether it goes round, the block flagged as a start, the sample its
    loop goes back to, its samples and their digest, the samples it comes
    again between, and the frames of its grid and their digest"""
    for file, data in tables.bodies.items():
        got = voice_trace.body(tables, file, grids=())
        samples, frames = got["samples"], gridded(data)
        yield [file, got["end"], got["repeat"], got["start"], got["loop"], samples["count"], samples["digest"],
               again(data), len(frames), spu.digest(frames)]


def carried(game_key):
    """a line a pair of envelope words a game's banks' files carry: the game,
    the words, and the digest of its levels over RUN frames keyed off at OFF"""
    index = json.loads((SITE / GAMES[game_key]["sounds_file"]).read_text())
    banks = [json.loads((SITE / file).read_text()) for file in index["banks"].values()]
    for adsr1, adsr2 in sorted({(tone["adsr1"], tone["adsr2"]) for bank in banks for tone in bank["tones"]}):
        yield [game_key, adsr1, adsr2, voice_trace.enveloped(adsr1, adsr2, RUN, 0, OFF)["levels"]["digest"]]


def looped(name):
    """a loop made up: its samples, the sample it goes back to, their digest,
    how many more it is read on for, the digest of those, and the first four
    of each lap"""
    got, more = spu.decode(BODIES[name]), MORE[name]
    count, back = len(got.samples), got.loop
    lap = count - back
    on = list(itertools.islice(spu.stream(BODIES[name]), more))
    return [count, back, spu.digest(got.samples), more, spu.digest(on),
            [on[back + n * lap:back + n * lap + 4] for n in range((more - back) // lap)]]


def port_runs():
    """the runs the viewer's port is held to, each name's rows as its table's
    comment gives them"""
    tables = {game_key: voice_trace.committed(game_key) for game_key in GAMES}
    ao = tables["AO"]

    def named(held):
        return BODIES[held] if held in BODIES else ao.bodies[held]

    decoded, grids, voices, past = [], [], [], []
    for file in HUM:
        got = voice_trace.body(ao, file, (*PITCHES, *(at for at, _ in PAST)), (voice_trace.GRID, COARSE))
        samples, (fine, half) = got["samples"], got["grids"].values()
        if got["repeat"] or got["loop"] is not None:
            raise ValueError(f"{file} goes round")
        decoded.append([file, got["end"], got["start"], samples["count"], samples["digest"], samples["sounds"],
                        samples["first"], *samples["peak"], samples["last"]])
        grids.append([file, fine["count"], fine["digest"], fine["sounds"], fine["first"], fine["last"], half["count"],
                      half["digest"]])
        voices += [[file, at, got["voices"][at]["count"], got["voices"][at]["digest"]] for at in PITCHES]
        for at, plays in PAST:
            as_ = got["voices"].get(plays) or fine
            if (got["voices"][at]["count"], got["voices"][at]["digest"]) != (as_["count"], as_["digest"]):
                raise ValueError(f"{file} at {at:#x} is not its voice at {plays:#x}")
            past.append([file, at, plays, got["voices"][at]["count"], got["voices"][at]["digest"]])
    filters, held, once = (spu.decode(BODIES[name]) for name in ("FILTERS", "HELD", "ONCE"))
    for name, at in (("ONCE", 0), ("WAVE", HUMMED)):
        refuses(NEVER, spu.voice, BODIES[name], at)
    refuses(NEVER, spu.heard, BODIES["WAVE"], 0x1000, 0x80FF, 0x1FC0)
    refuses(f"no {LAPS} laps", again, BODIES[UNSETTLED])
    refused = []
    for flags, why in REFUSED:
        words = why if isinstance(why, str) else f"flagged {why:#x}"
        for answer in (spu.shape, spu.decode, lambda data: spu.voice(data, 0x1000), lambda data: next(spu.stream(data))):
            refuses(words, answer, flagged(*flags))
        refused.append([list(flags), why])
    (short, tail), (whole, rest) = CUT
    refuses("no end", spu.shape, flagged(*short) + bytes(tail))
    released = spu.Envelope(*RELEASED[:2])
    released.run(RELEASED[2])
    released.key_off()
    ended = spu.heard(BODIES[ENDED[0]], *ENDED[1:])
    silent = next(at for at in range(len(ended), -1, -1) if at == 0 or ended[at - 1])
    rules = []
    for why, adsr1, adsr2, frames, clock, off, end in RULES:
        levels = spu.envelope(adsr1, adsr2, frames, clock, off, end)
        rules.append([why, adsr1, adsr2, frames, clock, off, end, len(steps(levels)), spu.digest(levels)])
    courses = []
    for adsr1, adsr2, frames, off in COURSES:
        got = voice_trace.enveloped(adsr1, adsr2, frames, 0, off)
        at = {level: frame for frame, level in reversed(got["steps"])}
        courses.append([adsr1, adsr2, frames, off, len(got["steps"]), got["levels"]["digest"], at.get(spu.LOUDEST),
                        at.get(0)])
    heard_own = []
    for name, at, adsr1, adsr2, frames, clock, off in HEARD_OWN:
        got = spu.heard(BODIES[name], at, adsr1, adsr2, frames, clock, off)
        heard_own.append([name, at, adsr1, adsr2, frames, clock, off, len(got), spu.digest(got)])
    return {
        "grid": voice_trace.GRID,
        "bodies": {name: data.hex() for name, data in BODIES.items()},
        "never": NEVER,
        "decoded": decoded, "grids": grids, "voices": voices, "past": past,
        "shipped": [line for game_key in GAMES for line in shipped(tables[game_key])],
        "ends": [[samples, pitch, spu.ends(samples, pitch)] for samples, pitch in ENDS],
        "filters": {"count": len(filters.samples), "digest": spu.digest(filters.samples),
                    "opens": [filters.samples[28 * at:28 * at + 4] for at in range(len(BODIES["FILTERS"]) // spu.BLOCK)]},
        "opens": spu.decode(BODIES["OPENS"]).samples[:6],
        "held": {"count": len(held.samples), "digest": spu.digest(held.samples),
                 "around": [[at, held.samples[at:at + 3]] for at in AROUND],
                 "voice": spu.voice(BODIES["HELD"], 0x3FFF)},
        "shapes": [[list(flags), *spu.shape(flagged(*flags))] for flags in SHAPES],
        "refused": refused,
        "cut": {"refused": [list(short), list(tail), "no end"],
                "shape": [list(whole), list(rest), *spu.shape(flagged(*whole) + bytes(rest))]},
        "once": {"count": len(once.samples), "digest": spu.digest(once.samples), "joined": once.samples[26:30],
                 "voices": [[at, spu.voice(BODIES["ONCE"], at)] for at in ONCE_AT],
                 "still": spu.voice(BODIES["ONCE"], 0, 3)},
        "round": [[name, looped(name)] for name in MORE],
        "looped": [[name, at, spu.voice(BODIES[name], at, count)] for name in MORE for at, count in LOOPED],
        "far": [[name, *FAR, spu.digest(spu.voice(BODIES[name], *FAR))] for name in MORE],
        "again": [[name, again(BODIES[name]), len(gridded(BODIES[name])), spu.digest(gridded(BODIES[name]))]
                  for name in AGAIN],
        "unsettled": [UNSETTLED, LAPS],
        "gauss": [[*four, index, spu.gauss(*four, index)] for *four, index in GAUSS],
        "steps": [[at, spu.step(at)] for at in STEPS],
        "places": [[frame, at, *spu.place(frame, at)] for frame, at in PLACES],
        "run": [RUN, OFF],
        "carried": [line for game_key in GAMES for line in carried(game_key)],
        "courses": courses, "rules": rules,
        "released": {"words": list(RELEASED[:2]), "ran": RELEASED[2], "level": released.level},
        "rates": [[adsr1, adsr2, phase, level, (lambda got: got and list(got))(spu.rate(adsr1, adsr2, phase, level))]
                  for adsr1, adsr2, phase, level in RATES],
        "levelled": [[sample, level, spu.levelled(sample, level)] for sample, level in LEVELLED],
        "heard": [[file, adsr1, adsr2, off, *(lambda got: (got["count"], got["digest"]))(
            voice_trace.body(ao, file, [HUMMED], (), (adsr1, adsr2, None, 0, off))["heard"][HUMMED])]
            for file, adsr1, adsr2, off in HEARD],
        "heard_own": heard_own,
        "ended": {"body": ENDED[0], "at": ENDED[1], "words": list(ENDED[2:4]), "frames": ENDED[4], "silent": silent},
        "lasting": [[held_, at, adsr1, adsr2, off, lasting(named(held_), at, adsr1, adsr2, off)]
                    for held_, at, adsr1, adsr2, off in LASTING]}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fixture", metavar="FILE", required=True, help="write the runs the viewer's port is held to")
    args = ap.parse_args(argv)
    fixture.write(args.fixture, port_runs())
    print(f"the port's runs -> {args.fixture}")


if __name__ == "__main__":
    main()
