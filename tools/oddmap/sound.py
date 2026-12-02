"""A game's sound as its discs hold it: a bank, the programs and tones of its
VH and the bodies of its VB; the record of each level in the executable,
which names the bank and the sequence file the level loads and its reverb
depth; the executable's table of sequences, each named by a file, and the
chunks of a level's sequence file, each a sequence by the id its name
hashes to; a table of effects, each row a program and a note of whichever
bank is loaded, found in a disc's code by the rows the decomp has for it;
and the tables of a class of objects, each found where the routine that
plays its rows indexes it.

The decomp's rows are cached under tools/data/ with the pathdata/objects
discipline: re-parsed only when deleted, and only from the checkout at the
pin."""
import collections
import itertools
import json
import re
import struct

from oddmap import flow
from oddmap.decomp import cached
from oddmap.disc import parse_chunks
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
Sequence = collections.namedtuple("Sequence", "name id block volume data open")
SEQ = "Seq "                        # the tag of a sequence's chunk in a BSQ
Effect = collections.namedtuple("Effect", "name block program note volume pitch_min pitch_max")

# a table of effects, by the enum that numbers its rows: the header declaring
# the enum, and the source and name of the array
TABLES = {"SoundEffect": ("Sfx.hpp", "Sfx.cpp", "sSfxEntries")}
# a class's table by its short name: the decomp's source and array, the slice of it, and the enum naming its rows
CLASSES = {
    "AO": {
        "move": ("Abe.cpp", "sSFXList_4C6638", 0, 30, None, None),
        "voice": ("Abe.cpp", "sSFXList_4C6638", 30, None, "Abe.hpp", "MudSounds"),
        "sligmove": ("Slig.cpp", "sSligSounds_4CFB30", 0, None, "Slig.hpp", "SligSfx"),
        "sligspeak": ("Slig.cpp", "sSligSounds2", 0, None, "Slig.hpp", "SligSpeak"),
        "slog": ("Slog.cpp", "sSlogSfx_4CFE40", 0, None, None, None),
        "scrab": ("Scrab.cpp", "sScrabSfx_4CF798", 0, None, "Scrab.hpp", "ScrabSounds"),
        "paramite": ("Paramite.cpp", "stru_4CDD98", 0, None, "Paramite.hpp", "ParamiteSpeak"),
        "elum": ("Elum.cpp", "sElumSfx_4C5398", 0, None, None, None),
    },
    "AE": {
        "move": ("Abe.cpp", "sSFXList_555160", 0, None, None, None),
        "voice": ("Abe.cpp", "sAbeSFXList_555250", 0, None, "Abe.hpp", "MudSounds"),
        "sligmove": ("Slig.cpp", "kSfxInfoTable_5607E0", 0, None, "Slig.hpp", "SligSfx"),
        "sligspeak": ("Sfx.cpp", "sSligGameSpeakEntries_560868", 0, None, "Sfx.hpp", "SligSpeak"),
        "slog": ("Slog.cpp", "sSlogSFXList_560B00", 0, None, "Slog.hpp", "SlogSound"),
        "scrab": ("Scrab.cpp", "scrab_sScrabSfx_560330", 0, None, "Scrab.hpp", "ScrabSounds"),
        "paramite": ("Paramite.cpp", "paramite_stru_55D7C0", 0, None, "Paramite.hpp", "ParamiteSpeak"),
        "fleech": ("Fleech.cpp", "stru_5518E0", 0, None, "Fleech.hpp", "FleechSound"),
        "glukstep": ("Glukkon.cpp", "stepSfx_554840", 0, None, None, None),
        "glukspeak": ("Glukkon.cpp", "gameSpeak_554858", 0, None, "Glukkon.hpp", "GlukkonSpeak"),
    },
}
NAMES = HERE / "data" / "class_names.json"  # the words of the rows of a class's table the decomp names none of
Class = collections.namedtuple("Class", "rows copies routines")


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


def sequences(data, row):
    """(where the executable keeps its table of sequences, its records), the
    table found as the longest run of words a record's width apart, each
    the address of a sequence file's name, a `NAME.SEQ` string. A record is
    every field the game packs into one, `row` its packing with the names of
    its fields, and its name the string it points at"""
    fmt, fields = row
    width, img = struct.calcsize(fmt), Image(data)
    names = {img.addr(m.start()): m.group(1).decode("ascii") for m in re.finditer(rb"([A-Z0-9_]+\.SEQ)\0", data)}
    sites = sorted(site for at in names for site in img.words_equal(at))
    if not sites:
        raise RuntimeError("no word of the executable names a sequence file")
    runs = [[sites[0]]]
    for site in sites[1:]:
        if site - runs[-1][-1] == width:
            runs[-1].append(site)
        else:
            runs.append([site])
    longest = max(map(len, runs))
    run = one([run for run in runs if len(run) == longest], "the table of sequences, the longest run of records")
    out = []
    for at in run:
        held = dict(zip(fields.split(), struct.unpack_from(fmt, data, img.offset(at))))
        out.append(Sequence(**{**held, "name": names[held["name"]]}))
    return run[0], out


def seq_hash(name):
    """the id a game's loader gives a sequence by the name of its file, by
    which the sequence's chunk goes in a BSQ: of the name's first eight
    letters, up to a full stop, each a digit by its value and any other by
    its capital's code less every ten, a nought first by nine, each added to
    ten times what the ones before it came to"""
    out = 0
    for place, letter in enumerate(name[:8]):
        if letter == ".":
            break
        code = ord(letter) - 32 * ("a" <= letter <= "z")
        digit = "0" <= letter <= "9"
        out = 10 * out + (code % 10 if not digit else 9 if not place and letter == "0" else code - 48)
    return out


def chunks(bsq, names):
    """{a sequence's name: its chunk} for each chunk of a BSQ, every one of
    which is a sequence's, by the name of those given whose hash is its id;
    a chunk of another tag, one no name hashes to and one whose id two
    names hash to are refused"""
    hashed = collections.defaultdict(set)
    for name in names:
        hashed[seq_hash(name)].add(name)
    out = {}
    for (tag, rid), body in parse_chunks(bsq).items():
        if tag != SEQ:
            raise RuntimeError(f"a chunk {tag!r} in a sequence file, where every chunk is a sequence's")
        out[one(hashed.get(rid, ()), f"the name of the sequence {rid}, the one whose hash is its id")] = body
    return out


def held(levels, archives, names):
    """{a sequence's name: the sequence files levels name that hold its
    chunk}, given the levels' records, their archives by short name and the
    names of the table of sequences; a level whose archive holds no file of
    the name its record gives is refused"""
    out = collections.defaultdict(set)
    for level in levels.values():
        archive = archives.get(level.short)
        if archive is None or level.bsq not in archive.files:
            raise RuntimeError(f"{level.short}'s archive holds no {level.bsq}, the sequence file its record names")
        for name in chunks(archive.read(level.bsq), names):
            out[name].add(level.bsq)
    return {name: sorted(files) for name, files in sorted(out.items())}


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


def class_rows(cpp, array, first, last, hpp=None, enum=None):
    """a class's table as the decomp has it: its array's rows from `first` up
    to `last`, each under the word of the enumerator that numbers its place
    in the table, the enumerator less the number it ends on, that number its
    value; under none where no enumerator names the place"""
    rows = re.search(rf"\b{array}\s*\[\d*\]\s*=\s*\{{(.*?)\}}\s*;", _strip_comments(cpp), re.S)
    if rows is None:
        raise RuntimeError(f"no array {array}")
    words = {}
    if enum is not None:
        body = re.search(rf"\benum\s+(?:class\s+)?{enum}\b[^{{;]*\{{(.*?)\}}", _strip_comments(hpp), re.S)
        if body is None:
            raise RuntimeError(f"no enum {enum}")
        for word, ended, number in re.findall(r"(\w+?)_(\d+)\s*=\s*(-?\d+)", body.group(1)):
            if int(ended) != int(number):
                raise RuntimeError(f"{enum}'s {word}_{ended} is not numbered by its place, {number}")
            words[int(number)] = word
    out = []
    for place, row in enumerate(re.findall(r"\{([^{}]*)\}", rows.group(1))[first:last]):
        row = [int(number.strip().rstrip("uU"), 0) for number in row.split(",") if number.strip()]
        if len(row) < 6 or any(row[6:]):
            raise RuntimeError(f"{array}'s row {first + place} is no effect's: {row}")
        out.append(Effect(words.get(place), *row[:6])._asdict())
    return out


def parse_effects(game_key):
    """every table's rows, read off the checkout: the main table's under the
    enum that numbers them, and each class's under its short name"""
    lib = REPO / f"Source/AliveLib{game_key}"
    out = {enum: effect_rows((lib / hpp).read_text(), (lib / cpp).read_text(), enum, array)
           for enum, (hpp, cpp, array) in TABLES.items()}
    for short, (cpp, array, first, last, hpp, enum) in CLASSES[game_key].items():
        out[short] = class_rows((lib / cpp).read_text(), array, first, last, hpp and (lib / hpp).read_text(), enum)
    return out


def load_effects(game_key, game):
    """{a table's name: its rows as the decomp has them}, the rows of a
    class's table the decomp names none of under the words the curated file
    gives them"""
    raw = cached(HERE / "data" / game["effects_cache"], lambda: parse_effects(game_key))
    named = json.loads(NAMES.read_text())[game_key]
    out = {}
    for name, rows in raw.items():
        words = named.get(name, [row["name"] for row in rows])
        if len(words) != len(rows):
            raise RuntimeError(f"{len(words)} words for the {len(rows)} rows of {game_key}'s {name}")
        out[name] = [Effect(**{**row, "name": word}) for row, word in zip(rows, words)]
    return out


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


def _arguments(index):
    """the routine's own arguments an index is made of, through its
    arithmetic and cuts and not through what it loads"""
    out, front = set(), [index]
    while front:
        value = front.pop()
        if value[0] == "arg":
            out.add(value[1])
        elif value[0] in ("op", "cut", "one"):
            front += [part for part in (value[1] if value[0] == "one" else value[2:]) if isinstance(part, tuple)]
    return out


def _indexing(unit, entry, players):
    """(the tables a routine indexes, each with the argument its index is
    made of; the rows it hands a player whole): a row it hands a player at a
    table's address plus an index made of one of its own arguments, or plus
    one made of none of them and of nothing it loads where it takes an
    argument through a switch, a jump through a table of its own addresses
    that the argument indexes"""
    made = unit.flow(entry)
    switched = {k for value in made.loads.values() for part in flow.alternatives(value)
                if part[0] == "tab" and part[1] == "w" and unit.holds(part[2])
                and made.start <= unit.word(part[2]) <= made.end for k in _arguments(part[3])}
    tables, whole = collections.defaultdict(set), set()
    for target, state in made.calls.values():
        if target not in players:
            continue
        for row in flow.alternatives(flow.argument(state, 0)):
            if row[0] == "lit":
                whole.add(row[1])
            elif row[0] == "op" and row[1] == "+":
                for base, index in ((row[2], row[3]), (row[3], row[2])):
                    if base[0] == "lit" and unit.holds(base[1]):
                        loaded = any(part[0] in ("load", "at", "tab") for part in flow.leaves(index))
                        tables[base[1]] |= _arguments(index) or (set() if loaded else switched)
    return {base: held for base, held in tables.items() if held}, whole


def _length(unit, base, own, whole, width):
    """how many rows a table runs, from its address to the first past its
    first row that the unit's code names, built whole or loaded or stored
    there by name, but for what its own routines alone name and what lies in
    a row a routine hands a player whole; an overlay's last runs to its end"""
    for at in sorted(at for at in set(unit.built) | set(unit.named) if at >= base + width):
        if unit.namers(at) <= own or any(row <= at < row + width for row in whole):
            continue
        return (at - base) // width
    return (unit.img.end - base) // width


def classes(units, players, effects, fmt, known):
    """{a class's short name: its table as the disc holds it}, given the
    units of a game's linked code by name, the addresses of the two players
    of a row and of the table of effects, the layout of a row and {a class's
    short name: its rows as the decomp has them}: the disc's rows under the
    decomp's names, every copy's unit and address, and the routines that
    index it, each with the argument its word is. A table is found where a
    routine indexes it, as `_indexing` says, in the unit whose own image
    holds it, but for the table of effects, which the game's calls for an
    effect index; it runs as `_length` says, and is the class's whose decomp
    rows more than half of its rows are; each copy of a class's table is to
    hold the same rows."""
    width = struct.calcsize(fmt)
    found, whole = collections.defaultdict(dict), collections.defaultdict(set)
    for name, unit in units.items():
        for entry in sorted({entry for player in players for entry, _site in unit.callers.get(player, ())}):
            tables, rows = _indexing(unit, entry, players)
            tables.pop(effects, None)
            if len(tables) > 1 or any(len(held) > 1 for held in tables.values()):
                raise RuntimeError(f"{name}: the routine at {entry:#x} indexes {len(tables)} tables by "
                                   f"{sorted(set().union(*tables.values()))}, where a class's indexes one by its word")
            for base, (k,) in tables.items():
                home = unit
                while not home.img.holds(base):
                    home = home.under
                found[home.name, base][name, entry] = k
                whole[home.name] |= rows
    out = {}
    for (name, base), routines in sorted(found.items()):
        unit = units[name]
        own = {entry for (other, entry) in routines if other == name}
        count = _length(unit, base, own, whole[name], width)
        rows = [struct.unpack_from(fmt, unit.img.data, unit.img.offset(base + place * width)) for place in range(count)]
        short = one({short for short, held in known.items() if 2 * sum(
            tuple(row[1:]) == disc for row, disc in zip(held, rows)) > count},
            f"the class whose decomp rows the table at {name} {base:#x} holds")
        rows = [Effect(held[place].name if place < len(held) else None, *row) for held in [known[short]]
                for place, row in enumerate(rows)]
        if short in out and out[short].rows != rows:
            other, at = min(out[short].copies)
            raise RuntimeError(f"the table of {short} at {name} {base:#x} is not the one at {other} {at:#x}")
        held = out.setdefault(short, Class(rows, set(), {}))
        held.copies.add((name, base))
        held.routines.update(routines)
    if set(known) - set(out):
        raise RuntimeError(f"no routine indexes the table of {', '.join(sorted(set(known) - set(out)))}")
    return out


def class_row(tables, short, place):
    """a row of a class's table, refused past the table's length"""
    rows = tables[short].rows
    if not 0 <= place < len(rows):
        raise RuntimeError(f"no row {place} of {short}, whose table holds {len(rows)}")
    return rows[place]
