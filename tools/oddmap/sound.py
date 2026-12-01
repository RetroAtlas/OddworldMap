"""A game's sound as its discs hold it: a bank, the programs and tones of its
VH and the bodies of its VB; the record of each level in the executable,
which names the bank and the sequence file the level loads and its reverb
depth; and a table of effects, each row a program and a note of whichever
bank is loaded, found in a disc's code by the rows the decomp has for it.

The decomp's rows are cached under tools/data/ with the pathdata/objects
discipline: re-parsed only when deleted, and only from the checkout at the
pin."""
import collections
import itertools
import re
import struct

from oddmap.decomp import cached
from oddmap.exe import Image, one
from oddmap.paths import HERE, REPO
from oddmap.schema import _strip_comments

HEADER = struct.Struct("<4s3I4H4BI")
PROGRAM = struct.Struct("<6BH2I")
TONE = struct.Struct("<16B8H")
PROGRAMS, SLOTS = 128, 16           # the programs of a bank, and the tones of a program
# of a level's record, the words naming its banks, its sequence file, its
# reverb depth and itself; where it names the file; the size of a bank's entry
LEVEL, NAMED, ENTRY = struct.Struct("<8x2IH2xI36x"), 12, 16

Header = collections.namedtuple("Header", "form version id size reserved0 programs tones bodies volume pan "
                                "attribute1 attribute2 reserved1")
Program = collections.namedtuple("Program", "tones volume priority mode pan reserved0 attribute reserved1 reserved2")
Tone = collections.namedtuple("Tone", "priority mode volume pan centre shift key_min key_max vibrato_width "
                              "vibrato_time portamento_width portamento_time bend_min bend_max reserved1 "
                              "reserved2 adsr1 adsr2 program body reserved3 reserved4 reserved5 reserved6")
Bank = collections.namedtuple("Bank", "header programs tones bodies")
Level = collections.namedtuple("Level", "short vh vb bsq reverb")
Effect = collections.namedtuple("Effect", "name block program note volume pitch_min pitch_max")

# a table of effects, by the enum that numbers its rows: the header declaring
# the enum, and the source and name of the array
TABLES = {"SoundEffect": ("Sfx.hpp", "Sfx.cpp", "sSfxEntries")}


def bank(vh, vb):
    """a bank as the PlayStation's library opens one: its header, its 128
    programs, the sixteen tones of each program that has any, by the
    program's number, and its bodies by the number a tone names one by. The
    tones lie a block a program, in the order of the programs that have
    them, and a body lies where the sizes before it end."""
    header = Header._make(HEADER.unpack_from(vh))
    if header.form != b"pBAV" or header.version < 5:
        raise ValueError(f"no bank the library reads this way: {header.form!r}, version {header.version}")
    at = HEADER.size + PROGRAMS * PROGRAM.size
    programs = [Program._make(fields) for fields in PROGRAM.iter_unpack(vh[HEADER.size:at])]
    used = [number for number, program in enumerate(programs) if program.tones]
    if len(used) != header.programs:
        raise ValueError(f"a bank of {header.programs} programs, {len(used)} of which have tones")
    tones = {}
    for number in used:
        tones[number] = [Tone._make(fields) for fields in TONE.iter_unpack(vh[at:at + SLOTS * TONE.size])]
        if any(tone.program != number for tone in tones[number]):
            raise ValueError(f"the tones of program {number} name another")
        at += SLOTS * TONE.size
    sizes = [size << 3 for size in struct.unpack_from(f"<{header.bodies + 1}H", vh, at)]
    if sum(sizes) != len(vb):
        raise ValueError(f"bodies of {sum(sizes)} bytes in a VB of {len(vb)}")
    bodies = [vb[end - size:end] for size, end in zip(sizes, itertools.accumulate(sizes))]
    return Bank(header, programs, tones, bodies)


def records(data):
    """{a level's id: where its record lies in the executable}, the records
    found through the sequence file each names. They lie an array and a
    level's id is its record's place in it, counted from the first one
    found"""
    img = Image(data)
    sites = sorted({site for name in re.finditer(rb"[A-Z0-9]+\.BSQ\0", data)
                    for site in img.words_equal(img.addr(name.start()))})
    if not sites:
        raise RuntimeError("no record names a level's sequence file")
    out = {}
    for site in sites:
        place, off = divmod(site - sites[0], LEVEL.size)
        if off:
            raise RuntimeError("a level's record lies off the array of them")
        out[place] = site - NAMED
    return out


def levels(data, shorts):
    """{a level's id: what its record in the executable names of its sound,
    its bank, its sequence file and its reverb depth}, each record held to
    the name the game numbers its place by. A level names one bank."""
    img, out = Image(data), {}
    for place, record in records(data).items():
        entry, bsq, reverb, short = LEVEL.unpack_from(data, img.offset(record))
        short, banks = img.cstring(short).decode("ascii"), []
        if shorts.get(place) != short:
            raise RuntimeError(f"the record in place {place} is {short}'s, which the game numbers otherwise")
        while img.word(entry):
            banks.append([img.cstring(img.word(entry + 4 * part)).decode("ascii") for part in range(2)])
            entry += ENTRY
        vh, vb = one(banks, f"the bank of level {place}")
        out[place] = Level(short, vh, vb, img.cstring(bsq).decode("ascii"), reverb)
    return out


def effect_rows(hpp, cpp, enum, array):
    """a table's rows as the decomp has them, each under the word its
    enumerator names it by: the enumerator less the number it ends on, which
    is the row's place"""
    names = re.search(rf"\benum\s+(?:class\s+)?{enum}\b[^{{;]*\{{(.*?)\}}", _strip_comments(hpp), re.S)
    rows = re.search(rf"\bSfxDefinition\s+{array}\w*\s*\[\d*\]\s*=\s*\{{(.*?)\}}\s*;", _strip_comments(cpp), re.S)
    names = re.findall(r"(\w+?)_(\d+)\s*=\s*(\d+)", names.group(1))
    rows = [[int(number.strip().rstrip("uU"), 0) for number in row.split(",")]
            for row in re.findall(r"\{([^{}]*)\}", rows.group(1))]
    if len(names) != len(rows):
        raise RuntimeError(f"{enum} numbers {len(names)} effects and {array} holds {len(rows)}")
    out = []
    for place, ((word, ended, number), row) in enumerate(zip(names, rows)):
        if not int(ended) == int(number) == place:
            raise RuntimeError(f"{enum}'s {word}_{ended} is not numbered by its place, {place}")
        if len(row) < 6 or any(row[6:]):
            raise RuntimeError(f"{array}'s row {place} is no effect's: {row}")
        out.append(Effect(word, *row[:6])._asdict())
    return out


def parse_effects(game_key):
    """every table's rows, read off the checkout"""
    lib = REPO / f"Source/AliveLib{game_key}"
    return {enum: effect_rows((lib / hpp).read_text(), (lib / cpp).read_text(), enum, array)
            for enum, (hpp, cpp, array) in TABLES.items()}


def load_effects(game_key, game):
    """{a table's name: its rows as the decomp has them}"""
    raw = cached(HERE / "data" / game["effects_cache"], lambda: parse_effects(game_key))
    return {name: [Effect(**row) for row in rows] for name, rows in raw.items()}


def table(blob, known, fmt):
    """a table of effects as a disc holds it, found by its rows as the decomp
    has them: at the one place where more than half of them lie, each a
    row's width after the last. Every row is the disc's, under the decomp's
    name for it."""
    width, starts = struct.calcsize(fmt), collections.Counter()
    for place, row in enumerate(known):
        packed = struct.pack(fmt, *row[1:])
        at = blob.find(packed)
        while at >= 0:
            starts[at - place * width] += 1
            at = blob.find(packed, at + 1)
    at = one({start for start, lying in starts.items()
              if 2 * lying > len(known) and 0 <= start <= len(blob) - width * len(known)}, "a table of effects")
    return [Effect(row.name, *struct.unpack_from(fmt, blob, at + place * width)) for place, row in enumerate(known)]


def effect(rows, word):
    """the row of a table that goes by a word"""
    return one([row for row in rows if row.name == word], f"the effect {word}")
