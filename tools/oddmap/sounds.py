"""What of a game's sound the site serves: an index a game, a file a bank
named for its bytes, and a file for each sample body a bank's file names and
for each sequence the index names, the disc's own bytes named for them. Only
the sounds the site's catalogue lists a card offering ship, each for the banks
under which a record that makes it stands, and where the map's brains and
cycles state it for the banks of the paths whose factories build its object,
and of a bank only the tones their rows and notes key and the bodies those
play.

The viewer voices an effect, a note and a sequence from the index and a bank's
file alone. The index carries the preset the game's reverb is set to, each
sound's row, a sequence's file and volume or a note's bank, program and note,
the banks whose file keys it and those it is silent in, the recordings the
first hold, and the paths whose factories build none of a type that asks; a
bank's file carries each tone a carried row, a note with no row or a
sequence's note keys there as its bank's whole record, with its body and
whether that body goes round, and the tones each row's or note's program and
note key. Whatever the models of the voice, the sequencer and the reverb read
is refused here, failing the emit, wherever it is not what a port of them
takes for granted."""
import collections
import hashlib
import json
import math
import re
import struct

from oddmap import objects, published, r3000, records, reverbcode, sequencer, sound, soundcode, spu, voice, voicecode
from oddmap.exe import Image, executable, one, stored
from oddmap.fixed import s16
from oddmap.paths import HERE, SITE

CATALOGUE = "soundcards.json"       # the site's file of the sounds each type's card offers
STATED = "stated_{}.json"           # a game's file of the sounds its brains and cycles state, by its key in small
FORMAT = 6                          # what a loader may take for granted of the index and a bank's file
PLAYED = "SoundEffect"              # the table the game's calls for an effect index, which its players are found by
NAMED = 12                          # the hexadecimal characters of a body's name
NOTES = 128                         # the notes a row may name
WHOLE = 127                         # a volume or a pan at its most, and the volume that lowers nothing
WIDE = 256                          # the span of pitch from which a roll takes two bytes of the dice
CLASS = re.compile(r"([a-z][a-z0-9]*)/(0|[1-9][0-9]*)")  # a class's row by its table's short name and its place
SEQUENCE = re.compile(r"seq/([A-Z0-9_]+)")  # a sequence by its name
NOTE = re.compile(r"note/[a-z][a-z0-9-]*")  # a note keyed with no row, by a name of its own
OPENED = "MONK"                     # the bank a level's loader opens first and never closes, number 0
ONE = 0.85                          # the least two bodies' samples correlate at to be one recording
SPREAD = 4                          # the samples summed into one where two bodies are compared
LAG = 75                            # the sums one body may be shifted against another by
BEGUN = 256                         # the instructions from its entry within which a program's start calls first
LAPS = 2                            # the laps a sequence is played over for its notes, a lap's programs standing past it

Read = collections.namedtuple("Read", "tables banks levels volume preset sequences chunks around opened",
                              defaults=({}, {}, {}, None))


def catalogue(game_key, site=SITE):
    """{a type: its entries} of a game, as the site's catalogue lists the
    sounds a type's card offers"""
    cards = json.loads((site / CATALOGUE).read_text()).get(game_key, {})
    return {kind: held["sounds"] for kind, held in sorted(cards.items())}


def stands(game_key, site=SITE):
    """{a type: where its maker stands} of a game, for each maker the
    catalogue says stands where no record of it is placed: in every place
    but some, or where the records of other types stand, on the paths a
    level's own code makes it on, or both"""
    cards = json.loads((site / CATALOGUE).read_text()).get(game_key, {})
    return {kind: held["stands"] for kind, held in sorted(cards.items()) if "stands" in held}


def stated(game_key):
    """{a sound: the types whose records state it} for the sounds a game's
    brains and cycles state, which the map plays for a record wherever an
    edit places it, as the committed list has them, none for a game with no
    list"""
    held = HERE / "data" / STATED.format(game_key.lower())
    return json.loads(held.read_text()) if held.exists() else {}


def effects_of(call):
    """the sounds a call of an entry may key: its effect, those the dice
    pick it among, or none for a call that names none"""
    effect = call.get("effect")
    if effect is None:
        return []
    return [effect] if isinstance(effect, str) else effect.get("roll") or effect["of"]


def asking(cards):
    """{a sound's id: [(a type, an entry)]}, by the sounds each call of an
    entry names"""
    out = collections.defaultdict(list)
    for kind, entries in sorted(cards.items()):
        for entry in entries:
            for call in entry["calls"]:
                for sid in effects_of(call):
                    if (kind, entry) not in out[sid]:
                        out[sid].append((kind, entry))
    return dict(sorted(out.items()))


def row_of(rows, sid, classes=None):
    """the row a sound's id names: of the main table by its word, and by its
    place where rows share the word; or of a class's table, as the discs
    hold it, by the table's short name and its place, refused past its
    length"""
    table = CLASS.fullmatch(sid)
    if table:
        short, place = table.group(1), int(table.group(2))
        if short not in (classes or {}):
            raise SystemExit(f"sound: {sid} is no row of a table the discs hold")
        try:
            return sound.class_row(classes, short, place)
        except RuntimeError as refused:
            raise SystemExit(f"sound: {sid} is past its table: {refused}") from None
    named = re.fullmatch(r"([A-Za-z][A-Za-z0-9_]*)(?:#(0|[1-9][0-9]*))?", sid)
    if not named:
        raise SystemExit(f"sound: {sid} is no row of the main table or of a class's")
    word, place = named.groups()
    held = [row for at, row in enumerate(rows) if row.name == word and (place is None or at == int(place))]
    if len(held) != 1 or (sum(row.name == word for row in rows) > 1) != (place is not None):
        raise SystemExit(f"sound: {sid} is not the id of one row of the main table, its place given where rows "
                         "share its word and only there")
    return held[0]


def sequence_of(records, sid):
    """the record of the table of sequences a sound's id names, by its name"""
    name = f"{SEQUENCE.fullmatch(sid).group(1)}.SEQ"
    held = [record for record in records if record.name == name]
    if len(held) != 1:
        raise SystemExit(f"sound: {sid} is not the name of one record of the table of sequences")
    return held[0]


def noted(game_key, body):
    """[(a program, a note)] of the notes a sequence keys over its first
    laps, each once, in the order it is first keyed, as the model of the
    sequencer plays the sequence once it is played.

    A port of the sequencer meets nothing the model refuses, and a port of
    the voice keys a note and keys it off, so a sequence is refused where
    the model refuses it, at its open or as it plays, and where it bends a
    channel or changes a channel's volume, what the voices do with either
    being held by no model"""
    try:
        calls, _ = sequencer.run(game_key, body, LAPS)
    except sequencer.Refused as refused:
        raise ValueError(f"a sequence the model of the sequencer refuses: {refused}") from None
    out = []
    for _, call in calls:
        if call[0] == "bend":
            raise ValueError("a sequence that bends a channel, which no model of the voice holds")
        if call[0] == "volume":
            raise ValueError("a sequence that changes a channel's volume, which no model of the voice holds")
        if call[0] == "key_on" and call[3:5] not in out:
            out.append(call[3:5])
    return out


def note_of(calls, sid, asks):
    """the row a note's id stands for, of the bank, the program and the note
    the census's rows of the calls naming it are handed: one for every call
    of the id, each the player of a note with no row's, and of bank 0, the
    only one known to be the one a level's loader opens first"""
    rows = {f"{row['function']}@{row['at']}": row for row in calls["calls"]}
    held = set()
    for _kind, entry in asks:
        for call in entry["calls"]:
            if sid not in effects_of(call):
                continue
            row = rows.get(call.get("call"))
            if not row or row["routine"] != "note":
                raise SystemExit(f"sound: {sid} is named by the call {call.get('call')}, which is no call of the "
                                 "player of a note with no row")
            held.add(tuple(row[name] for name in ("bank", "program", "note")))
    if len(held) != 1:
        raise SystemExit(f"sound: {sid} names calls of {len(held)} notes, where a note's id is one")
    number, program, note = held.pop()
    if not all(isinstance(part, int) for part in (number, program, note)):
        raise SystemExit(f"sound: {sid} is a note of a bank, a program or a note the census reads as no number")
    if number:
        raise SystemExit(f"sound: {sid} is a note of bank {number}, where only bank 0 is known to be {OPENED}, the "
                         "one a level's loader opens first")
    return sound.Effect(sid, 0, program, note, 0, 0, 0)


def class_tables(game_key, discs):
    """{a class's short name: its table as the discs hold it, at its
    length}, found in the game's linked code where the census finds it"""
    return soundcode.tables(objects.Linked.read(discs, game_key), soundcode.HANDED[game_key])[1]


def census(game_key, game):
    """the committed census of a game's calls for a sound, which says which
    types a path's factories build"""
    return json.loads((HERE / "data" / game["sound_calls_file"]).read_text())


def body_file(game, body):
    """where the site keeps a body, as its bank's sizes cut it: in the game's
    folder, named for its bytes"""
    return f"{game['sounds_dir']}/{hashlib.sha1(body).hexdigest()[:NAMED]}.vb"


def sequence_file(game, body):
    """where the site keeps a sequence, as its level's sequence file holds
    it: in the game's folder, named for its bytes"""
    return f"{game['sounds_dir']}/{hashlib.sha1(body).hexdigest()[:NAMED]}.seq"


def bank_file(game, name, text):
    """where the site keeps a bank's file: under the game's folder of banks,
    named for the bank and for the file's bytes"""
    return f"{game['sounds_dir']}/banks/{name}.{hashlib.sha1(text.encode()).hexdigest()[:NAMED]}.json"


class Called(Exception):
    """the program's start reaching its first call"""


def started(exe):
    """(the machine, its entry, its first call's address) of an executable
    whose start has run in the interpreter from its entry to its first
    call, which works out words of the program's own before anything else
    runs, the heap's base and size among them; none for code with no
    header, for a start that calls nothing within its first instructions
    and for one that does not reach its call"""
    if not exe.head:
        return None
    entry = struct.unpack_from("<I", exe.data, 16)[0]
    call = next((at for at in range(entry, entry + 4 * BEGUN, 4) if exe.holds(at) and exe.word(at) >> 26 == 3), None)
    if call is None:
        return None

    def reached(machine):
        raise Called

    machine = r3000.Machine()
    machine.load(exe.load, exe.data[exe.head:])
    machine.stores, machine.stubs = set(), {call & 0xF0000000 | (exe.word(call) & 0x3FFFFFF) << 2: reached}
    try:
        machine.call(entry)
    except Called:
        return machine, entry, call
    except r3000.Fault:
        pass
    return None


def neighbours(exe, table):
    """the half-words an executable holds about its pitch table at an
    address, by the place a pitch read off either end of the table reads,
    each where no store its code makes by name writes it, or where each
    that does writes the half-word it holds there; a place the library
    writes a word of its own at as the game runs is left out, but one that
    the program's start alone writes, before its first call, which holds
    the half-word the start leaves there"""
    places = (*range(-voice.BEFORE, 0), *range(len(voice.PITCHES), len(voice.PITCHES) + voice.AFTER))
    held = {place: struct.unpack_from("<H", exe.data, exe.offset(table + 2 * place))[0] for place in places}
    low, high = table - 2 * voice.BEFORE, table + 2 * (len(voice.PITCHES) + voice.AFTER)
    written = collections.defaultdict(set)
    for site, addr, width, value in stored(exe, low, high):
        for at in range(max(addr, low), min(addr + width, high)):
            written[(at - table) // 2].add((site, addr))
            if value is None or (value >> 8 * (at - addr) & 0xFF) != exe.data[exe.offset(at)]:
                held.pop((at - table) // 2, None)
    begun = started(exe) if set(written) - set(held) else None
    if begun:
        machine, entry, call = begun
        for place in sorted(set(written) - set(held)):
            if all(entry <= site < call and addr in machine.stores for site, addr in written[place]):
                held[place] = machine.r16(table + 2 * place)
    return held


def handed(pitch):
    """the pitches a call hands its player, as an entry states them: a
    number, a roll's ends, which for a span of 256 or more reach as far under
    the low end as above it, the values a byte picks among, a record's
    field's default, a roll from a pitch its object is made with, itself a
    roll, up to so much above it, or a roll stepped, or none, less a record's
    field's default, none for a call that hands none. A record's field may
    hold any pitch, and the emit reads its default alone"""
    if pitch is None:
        return []
    if isinstance(pitch, int):
        return [pitch]
    if isinstance(pitch, list):
        low, high = sorted(pitch)
        return range(low - (high - low) if high - low >= WIDE else low, high + 1)
    if "from" in pitch:
        return sorted({to for made in handed(pitch["from"]) for to in handed([made, made + pitch["up"]])})
    if "less" in pitch:
        steps = [step * pitch["times"] for step in handed(pitch["roll"])] if "roll" in pitch else [0]
        return sorted({s16(step - pitch["else"]) for step in steps})
    return pitch["of"] if "of" in pitch else [pitch["else"]]


def keyed(game_key, row, bank, around=(), pitches=()):
    """[(a tone, the body its voice plays)] for the tones a row keys in a
    bank of a game's, in their order, as the model of the voice has them,
    a pitch read off the pitch table reading the executable's words around
    it, at the row's own pitches and at those its calls hand its player.

    A port of the law has the row, each tone's record and its body, and
    takes the rest for granted, so the rest is refused where it is
    otherwise: a row of another block than the level's own bank's, or of a
    program or a note past the last; a bank or a program of less than the whole volume
    and a program panned off the centre; a tone of a volume or a pan past
    the most; a pitch that reads off the pitch table where the words around
    it given hold none, at the row's note or anywhere its roll or a pitch
    its calls hand its player lands, a roll's span of 256 or more reaching
    as far under its low end as above it, which leaves such a place to the
    pitch a record's field holds alone; and a body that is no whole blocks
    or that the SPU's model refuses. Where a game's build reads a tone's
    priority, its centre and its shift signed, one of them past the most is
    refused too, so that no reading of a byte signed matters. What the
    model of the voice refuses is refused with it."""
    low, high = sorted((row.pitch_min, row.pitch_max))
    lowest = low - (high - low) if high - low >= WIDE else low
    signed = voice.build(game_key).signed
    if row.block:
        raise ValueError(f"a row of block {row.block}, where only block 0 is known to be the level's own bank")
    if not (0 <= row.program < sound.PROGRAMS and 0 <= row.note < NOTES):
        raise ValueError(f"a row of program {row.program} and note {row.note}, past the last of either")
    slots = voice.tones(game_key, bank, row.program, row.note)
    program = bank.programs[row.program]
    if slots and (bank.header.volume, program.volume, program.pan) != (WHOLE, WHOLE, voice.CENTRE):
        raise ValueError(f"a bank of volume {bank.header.volume} and a program of volume {program.volume} and pan "
                         f"{program.pan}, where a port takes the whole of both and the centre")
    out = []
    for slot in slots:
        tone = bank.tones[row.program][slot]
        if tone.volume > WHOLE or tone.pan > WHOLE:
            raise ValueError(f"a tone of volume {tone.volume} and pan {tone.pan}, past the most of either")
        if signed and max(tone.priority, tone.centre, tone.shift) > WHOLE:
            raise ValueError(f"a tone of priority {tone.priority}, centre {tone.centre} and shift {tone.shift}, of "
                             "which its game's build reads one past 127 as a number under none")
        voice.pitch(game_key, row.note, tone, around)
        for pitch in sorted({*range(lowest, high + 1), *pitches}):
            semitones, fine = voice.bend(pitch)
            voice.repitch(row.note + semitones, fine, tone, around)
        body = bank.bodies[voice.body(bank, tone)]
        if len(body) % spu.BLOCK:
            raise ValueError(f"a body of {len(body)} bytes, which is no whole blocks")
        spu.decode(body)
        out.append((tone, body))
    return out


def reverb(preset):
    """the preset a game's start sets its reverb to, as the index carries it:
    the mode of the library's table it is, its work area's start in eights of
    bytes and its 32 registers by their published names, each the word the
    SPU holds.

    A port of the network takes for granted what the model reads with no
    choice of its own, so a preset is refused where the model makes one: a
    vIIR of -0x8000, whose writes the published description has negated and
    which the model refuses, and a place the network reads or writes past a
    whole ring of its work area from the buffer's, by an address or by a
    filter's displacement back from its own, which the model takes round the
    ring again where the description says only that an address is wrapped
    within the area. What the model of the network refuses is refused with it."""
    registers = dict(zip(published.REGISTERS.values(), preset.registers))
    spu.Reverb(registers, preset.start)
    size = (spu.MEMORY - 8 * preset.start) // 2
    halves = {name: 4 * word for name, word in registers.items() if name[0] in "md"}
    places = [half for name, half in halves.items() if not name.startswith("dAPF")]
    places += [halves[f"m{side}APF{k}"] - halves[f"dAPF{k}"] for side in "LR" for k in (1, 2)]
    for place in places:
        if not -size <= place <= size:
            raise ValueError(f"a place {place} halves from the buffer's, past a whole ring of a work area of {size}, "
                             "which the model takes round again where the published description says only that an "
                             "address is wrapped within the area")
    return {"mode": preset.mode, "start": preset.start, "registers": registers}


def bank_of(levels, short, path):
    """the bank a path plays through: its level's, or its level's ender's
    where it carries a section, or None for a level with no record"""
    if short not in levels:
        raise SystemExit(f"sound: the map's data lists {short}, of which the discs given hold no archive")
    held = levels[short]
    if path.get("section"):
        if not held or "ender" not in held:
            raise SystemExit(f"sound: {short} P{path['id']} carries a section, and {short} has no ender")
        held = held["ender"]
    return held and held["bank"]


def summed(body, phase=0):
    """a body's decoded samples, summed so many at a time from the one given"""
    samples = spu.decode(body).samples
    return [sum(samples[at:at + SPREAD]) for at in range(phase, len(samples) - SPREAD + 1, SPREAD)]


def correlation(a, b, lag=LAG):
    """the most two runs of numbers correlate, one shifted against the other
    by up to so many places, over what the two share at that shift where
    they share half the shorter run at least"""
    best = -1.0
    for shift in range(-lag, lag + 1):
        low, high = max(0, -shift), min(len(a), len(b) - shift)
        if 2 * (high - low) < min(len(a), len(b)):
            continue
        ab = sum(a[i] * b[i + shift] for i in range(low, high))
        aa = sum(a[i] * a[i] for i in range(low, high))
        bb = sum(b[i + shift] * b[i + shift] for i in range(low, high))
        if aa and bb:
            best = max(best, ab / math.sqrt(aa * bb))
    return best


def recordings(toned):
    """the banks a sound keys tones in, by the tones and bodies of each in
    order, a sequence's note by note with a pair of none after each note's,
    as the recordings they hold: a bank with the first one before it whose
    tones it keys as many of, in its notes alike, each at the same centre and
    shift and its body the same or one whose samples correlate at ONE or more
    at some lag of the samples, the other's sums taken from each sample a sum
    may start on, and else on its own"""
    groups, sums = [], {}

    def sum_of(body, phase):
        if (body, phase) not in sums:
            sums[body, phase] = summed(body, phase)
        return sums[body, phase]

    def alike(x, y):
        return x == y or max(correlation(sum_of(x, 0), sum_of(y, phase)) for phase in range(SPREAD)) >= ONE

    def same(a, b, x, y):
        if a is None or b is None:
            return a is b
        return (a.centre, a.shift) == (b.centre, b.shift) and alike(x, y)
    for name, held in toned:
        for names, first in groups:
            if len(first) == len(held) and all(same(a, b, x, y) for (a, x), (b, y) in zip(first, held)):
                names.append(name)
                break
        else:
            groups.append(([name], held))
    return [names for names, _ in groups]


def standing(data, levels):
    """{a bank: the types of the objects placed on the paths played through
    it}, by a game's map data and its levels as the index has them, what
    is placed on a path that plays through no bank standing under none"""
    out = {}
    for level in data["levels"]:
        for path in level["paths"]:
            out.setdefault(bank_of(levels, level["short"], path), set()).update(
                placed["name"] for placed in path["tlvs"])
    return out


def meets(condition, record):
    """whether a record holds what an entry's condition asks of its fields:
    every field of a set, the value or one of the values, and any one of
    several sets"""
    sets = condition if isinstance(condition, list) else [condition or {}]
    return any(all(record.get("fields", {}).get(field) in (value if isinstance(value, list) else [value])
                   for field, value in held.items()) for held in sets)


def made_in(entry, key):
    """whether an entry is made in a level, or its ender's part"""
    return key in entry.get("levels", [key]) and key not in entry.get("except", [])


def tracked(calls):
    """the types whose building the census of a game's calls can tell: those
    some call belongs to, which a factory's list names where it makes one"""
    return set().union(*calls["builds"].values())


def places(data, levels, calls, asks, stood=None, stating=()):
    """{a bank: the places, each a level or its ender's part, in which a
    sound is asked for under it}, in order: for a sound the map states, the
    place of every path whose factories build a type stating it, where the
    console's code makes the sound whatever an edit places there, and of
    every path on which the map places one, a type the census cannot tell
    the building of being taken as built wherever placed and a record the
    console builds none for being sounded by the map all the same; and for
    each entry asking for it, those under which a record of its type the
    console builds meets its condition in a place it is made in. A maker
    that stands where other types' records do is asked for under theirs, an
    entry naming types or paths of its own under those in place of its
    maker's, a type the census cannot tell the building of taken as built
    wherever placed, one a level's own code makes on some of its paths under
    each of those it is made in, whatever its condition, and one that stands
    in every place but some under every other place it is made in, where no
    record's field can meet a condition"""
    out, told = collections.defaultdict(set), tracked(calls)
    for level in data["levels"]:
        short = level["short"]
        for path in level["paths"]:
            at = calls["paths"].get(short, {}).get(str(path["id"]))
            if not at:
                raise SystemExit(f"sound: {short} P{path['id']} is in no census of the game's calls")
            key, built = short + (" ender" if path.get("section") else ""), calls["builds"].get(at["factories"], ())
            if set(stating) & {*built, *(placed["name"] for placed in path["tlvs"])}:
                out[bank_of(levels, short, path)].add(key)
                continue
            for kind, entry in asks:
                stand = (stood or {}).get(kind, {})
                if "except" in stand:
                    if key not in stand["except"] and made_in(entry, key) and "record" not in entry:
                        out[bank_of(levels, short, path)].add(key)
                    continue
                if made_in(entry, key) and path["id"] in entry.get("paths", stand.get("paths", {})).get(short, ()):
                    out[bank_of(levels, short, path)].add(key)
                    continue
                kinds = entry.get("from", stand.get("from", [] if "paths" in stand else [kind]))
                placed = [record for record in path["tlvs"] if record["name"] in kinds]
                if placed and made_in(entry, key) and any(
                        (record["name"] in built or record["name"] not in told) and meets(entry.get("record"), record)
                        for record in placed):
                    out[bank_of(levels, short, path)].add(key)
    return {name: sorted(out[name]) for name in sorted(name for name in out if name)}


def asked(data, levels, calls, asks, stood=None, stating=()):
    """the banks under which a sound is asked for, in order, as `places`
    finds them"""
    return list(places(data, levels, calls, asks, stood, stating))


def unbuilt(data, calls, kinds):
    """{a type: {a level: [the paths]}} for the types given whose building
    the census can tell: each path where the map places one and whose
    factories, as the census of the game's calls has them, make no object for
    it, which the console never builds. A path the census does not hold is
    refused"""
    out, told = {}, tracked(calls)
    for level in data["levels"]:
        for path in level["paths"]:
            at = calls["paths"].get(level["short"], {}).get(str(path["id"]))
            if not at:
                raise SystemExit(f"sound: {level['short']} P{path['id']} is in no census of the game's calls")
            for kind in sorted(set(kinds) & told & {placed["name"] for placed in path["tlvs"]}):
                if kind not in calls["builds"].get(at["factories"], ()):
                    out.setdefault(kind, {}).setdefault(level["short"], []).append(path["id"])
    return {kind: out[kind] for kind in sorted(out)}


def index(game_key, game, effects, banks, levels, volume, preset, data, calls, stood=None, sequences=None,
          chunks=None, around=None, lone=None, opened=None, stated=None):
    """(the index, {a bank's file: its text}, {a body's or a sequence's file:
    its bytes}).

    The index holds the game it is of, by its key, which is whose law voices
    it; the game's main volume; the preset its reverb is set to; the words
    given of the executable's around its pitch table, by their places, which
    a pitch read off the table reads; its levels as they are read; each bank's
    file by the bank; each sound by its id, its row, or a sequence's file and
    the volume the table of sequences gives it, with the banks under which a
    record that makes it stands split into those whose file keys it and those
    it is silent in, and the banks whose file keys it grouped by the
    recordings they hold, or a note's bank, the one a level's loader opens
    first, its program and its note, keyed in that bank's file or silent there
    whatever bank its records stand under; and the paths whose factories build
    none of a type that asks.
    A bank's file holds each tone a carried row, a note or a sequence's note
    keys there once, its bank's whole record with its body's file and whether
    that body goes round, and by each row's or note's program and note the
    tones it keys, in the order the key-on takes them.
    A sound is its row with the entries asking for it, each with its type, or
    a sequence, its record of the table of sequences with them, and the chunks
    each place's sequence file holds by its name, or a note, the row of its
    bank's program and note its id stands for with them, keyed in the bank
    `opened`. A sequence keys in a bank what its notes key there where the
    sequence file of every place it is asked for in under the bank holds its
    chunk, none where none does, and its file is named where a bank keys it, a
    sequence of another block than the level's own bank's and one the places
    under a bank hold apart being refused. A note is refused what a row is, of
    its program and its note in the bank it keys in. A type the data places
    nowhere asks for nothing and is refused, as is a maker standing where the
    records of a type it places nowhere do or on a path it does not have, and
    a sound asked for under no bank, which would ship nothing; one that keys
    nothing under any is silent in each. A sound of those `stated`, which the
    map's brains and cycles state, each with the types stating it, is asked
    for as well under the bank of every path whose factories build such a
    type or on which the map places one, and one of them no entry asks for
    is refused.
    What a port takes for granted is not read of a sound."""
    try:
        held = reverb(preset)
    except ValueError as refused:
        raise SystemExit(f"sound: the reverb's preset: {refused}") from None
    around, stated = dict(around or {}), stated or {}
    doc = {"format": FORMAT, "game": game_key, "volume": volume, "reverb": held, "levels": levels, "banks": {},
           "sounds": {}}
    stood, placed, sequences, lone = stood or {}, set().union(*standing(data, levels).values()), sequences or {}, \
        lone or {}
    paths = {(level["short"], path["id"]) for level in data["levels"] for path in level["paths"]}
    for sid in sorted(set(stated) - {*effects, *sequences, *lone}):
        raise SystemExit(f"sound: {sid} is stated by the map's brains or cycles, and no entry of the catalogue asks "
                         "for it")
    for kind, stand in sorted(stood.items()):
        for short, ids in sorted(stand.get("paths", {}).items()):
            for at in ids:
                if (short, at) not in paths:
                    raise SystemExit(f"sound: {kind} stands on {short} P{at}, and the map's data has no such path")
    keys, files = collections.defaultdict(dict), {}
    for sid, (_own, asks) in sorted({**effects, **sequences, **lone}.items()):
        for kind, _entry in asks:
            for other in sorted(kinds_asking({sid: (_own, [(kind, _entry)])}, stood) - placed):
                where = "" if other == kind else f" where {other} stands"
                raise SystemExit(f"sound: {kind} is to ask for {sid}{where}, and the map's data places none")

    def carried(name, program, note, toned):
        for tone, body in toned:
            file = body_file(game, body)
            if files.setdefault(file, body) != body:
                raise SystemExit(f"sound: two bodies would share the name {file}")
        if toned:
            keys[name][program, note] = [{**tone._asdict(), "file": body_file(game, body),
                                          "repeat": spu.shape(body).repeat} for tone, body in toned]
    for word, (row, asks) in sorted(effects.items()):
        held, sounding = {"in": [], "silent": []}, []
        pitches = {pitch for _kind, entry in asks for call in entry.get("calls", []) if word in effects_of(call)
                   for pitch in handed(call.get("pitch"))}
        for name in asked(data, levels, calls, asks, stood, stated.get(word, ())):
            try:
                toned = keyed(game_key, row, banks[name], around, pitches)
            except ValueError as refused:
                raise SystemExit(f"sound: {word} in {name}: {refused}") from None
            held["in" if toned else "silent"].append(name)
            sounding += [(name, toned)] if toned else []
            carried(name, row.program, row.note, toned)
        if not (held["in"] or held["silent"]):
            raise SystemExit(f"sound: {word} is asked for under no bank, none of its records standing under one")
        own = {field: value for field, value in row._asdict().items() if field != "name"}
        doc["sounds"][word] = {**own, **held, "recordings": recordings(sounding)}
    for sid, (record, asks) in sorted(sequences.items()):
        if record.block:
            raise SystemExit(f"sound: {sid} is a sequence of block {record.block}, where only block 0 is known to "
                             "be the level's own bank")
        held, sounding, body, notes = {"in": [], "silent": []}, [], None, None
        for name, keyed_in in places(data, levels, calls, asks, stood, stated.get(sid, ())).items():
            bodies = {(chunks or {}).get(key, {}).get(record.name) for key in keyed_in}
            if len(bodies) > 1:
                raise SystemExit(f"sound: {sid} in {name}: the sequence files of the places it is asked for in under "
                                 "the bank hold it apart")
            own, toned = bodies.pop(), []
            if own is not None and body is not None and own != body:
                raise SystemExit(f"sound: {sid}: two sequence files hold other chunks under its name")
            if own is not None:
                body = own
                try:
                    notes = noted(game_key, own) if notes is None else notes
                    toned = [keyed(game_key, sound.Effect(sid, 0, program, note, 0, 0, 0), banks[name], around)
                             for program, note in notes]
                except ValueError as refused:
                    raise SystemExit(f"sound: {sid} in {name}: {refused}") from None
            held["in" if any(toned) else "silent"].append(name)
            if any(toned):
                sounding.append((name, [pair for tones in toned for pair in tones + [(None, None)]]))
            for (program, note), tones in zip(notes or (), toned):
                carried(name, program, note, tones)
        if not (held["in"] or held["silent"]):
            raise SystemExit(f"sound: {sid} is asked for under no bank, none of its records standing under one")
        file = sequence_file(game, body) if held["in"] else None
        if file and files.setdefault(file, body) != body:
            raise SystemExit(f"sound: two files would share the name {file}")
        doc["sounds"][sid] = {"file": file, "volume": record.volume, **held, "recordings": recordings(sounding)}
    for sid, (row, asks) in sorted(lone.items()):
        if not places(data, levels, calls, asks, stood, stated.get(sid, ())):
            raise SystemExit(f"sound: {sid} is asked for under no bank, none of its records standing under one")
        pitches = {pitch for _kind, entry in asks for call in entry.get("calls", []) if sid in effects_of(call)
                   for pitch in handed(call.get("pitch"))}
        try:
            toned = keyed(game_key, row, opened, around, pitches)
        except ValueError as refused:
            raise SystemExit(f"sound: {sid} in {OPENED}: {refused}") from None
        carried(OPENED, row.program, row.note, toned)
        doc["sounds"][sid] = {"bank": OPENED, "program": row.program, "note": row.note,
                              "in": [OPENED] if toned else [], "silent": [] if toned else [OPENED],
                              "recordings": recordings([(OPENED, toned)] if toned else [])}
    doc["sounds"] = dict(sorted(doc["sounds"].items()))
    if around:
        doc = {**{key: doc[key] for key in ("format", "game", "volume", "reverb")},
               "around": {str(place): around[place] for place in sorted(around)},
               **{key: value for key, value in doc.items() if key not in ("format", "game", "volume", "reverb")}}
    texts = {}
    for name in sorted(keys):
        tones, kept = [], {}
        for (program, note), toned in sorted(keys[name].items()):
            kept[f"{program}/{note}"] = [tones.index(record) if record in tones else tones.append(record) or
                                         len(tones) - 1 for record in toned]
        text = json.dumps({"format": FORMAT, "game": game_key, "bank": name, "tones": tones, "keys": kept}, indent=1)
        doc["banks"][name] = bank_file(game, name, text)
        texts[doc["banks"][name]] = text
    doc["unbuilt"] = unbuilt(data, calls, kinds_asking({**effects, **sequences, **lone}, stood))
    return doc, texts, files


def kinds_asking(effects, stood):
    """the types whose records a sound is asked for by: each type an entry
    asking for one is of, or for a maker that stands where other types'
    records do, those types, and none for one that stands on paths alone or
    in every place but some"""
    return {other for _, asks in effects.values() for kind, _entry in asks
            for other in stood.get(kind, {}).get("from", [] if stood.get(kind) else [kind])}


def named(document, folder):
    """the files of a folder that a document names: every string in it that
    is a path under the folder"""
    if isinstance(document, str):
        return {document} if document.startswith(f"{folder}/") else set()
    if isinstance(document, dict):
        document = list(document.values())
    if isinstance(document, list):
        return set().union(*(named(held, folder) for held in document))
    return set()


def read_sound(game_key, game, discs, tables, sequenced=False, noted=False):
    """what the emit reads of a game's sound: the named tables of effects as
    the discs hold them; each level's bank and reverb depth by the level's
    short name, in the game's order, for the levels that have an archive,
    none for one with no record, and with them, under `ender`, those of the
    ender that shares the level's archive, or none where that has no
    record; the banks those name, each read from every copy of its level's
    archive that holds it; the main volume the game's start hands the
    library; the preset its start sets the reverb to; the words it holds
    around its pitch table, by place; and where a sequence is
    asked for, the records of the table of sequences, and by each place, a
    level or its ender's part, the chunks of the sequence file its record
    names, each by its name, read from every copy of the level's archive; and
    where a note is asked for, the bank a level's loader opens first, read
    from every archive that holds it. The discs' executables must agree, and
    so must every copy of a bank and of a sequence file."""
    known = sound.load_effects(game_key, game)
    said = set()
    for disc in discs:
        data = executable(disc)[1]
        rows = {name: tuple(sound.table(data, known[name], game["effect_row"])) for name in sorted({PLAYED, *tables})}
        exe = Image(data)
        code = voicecode.code(game_key, exe, rows[PLAYED], game["effect_row"])
        if code.count != voice.VOICES:
            raise SystemExit(f"sound: the library is set up with {code.count} voices, not the model's {voice.VOICES}")
        preset = reverbcode.preset(exe, reverbcode.code(exe, code))
        table = tuple(sound.sequences(data, game["sequence_row"])[1]) if sequenced else ()
        said.add((tuple(rows.items()), tuple(sorted(sound.levels(data, game["level_short"]).items())), code.volumes,
                  preset, table, tuple(sorted(neighbours(exe, code.pitches).items()))))
    rows, by_id, (left, right), preset, table, around = one(said, "what the discs' executables hold of the game's "
                                                                  "sound")
    if left != right:
        raise SystemExit(f"sound: a main volume of {left} and {right}, where the index has one for both sides")
    by_id, held = dict(by_id), [records.archives([disc], game) for disc in discs]
    banks, copies, levels, chunks = {}, {}, {}, {}

    def filed(short, record, key):
        """the chunks of the sequence file a record names, read from every
        copy of the level's archive that holds it"""
        read = {lvl.read(record.bsq) for lvl in (archives[short] for archives in held if short in archives)
                if record.bsq in lvl.files}
        if len(read) != 1:
            raise SystemExit(f"sound: {'no' if not read else 'not every'} archive of {short}'s on the discs given "
                             f"holds {'its' if not read else 'one'} sequence file {record.bsq}")
        chunks[key] = sound.chunks(read.pop(), [sequence.name for sequence in table])

    def named(short, record):
        """a record as the index has it, its bank read from every copy of
        the level's archive that holds it"""
        name = record.vh.rsplit(".", 1)[0]
        if (record.vh, record.vb) != (f"{name}.VH", f"{name}.VB"):
            raise SystemExit(f"sound: {short}'s bank is {record.vh} with {record.vb}, no one name's two files")
        found = False
        for lvl in (archives[short] for archives in held if short in archives):
            if (record.vh in lvl.files) != (record.vb in lvl.files):
                raise SystemExit(f"sound: a copy of {short}'s archive holds one of {name}'s two files")
            if record.vh not in lvl.files:
                continue
            found, copy = True, (lvl.read(record.vh), lvl.read(record.vb))
            if copies.setdefault(name, copy) != copy:
                raise SystemExit(f"sound: a copy of {name} in an archive of {short}'s is not the one read before it")
        if not found:
            raise SystemExit(f"sound: no archive of {short}'s on the discs given holds its bank {name}")
        banks[name] = sound.bank(*copies[name])
        return {"bank": name, "reverb": record.reverb}

    for lid, short, _name in game["levels"]:
        if not any(short in archives for archives in held):
            continue
        enders = sorted(other for other, shared in game["level_short"].items() if shared == short and other != lid)
        if len(enders) > 1 or enders and lid not in by_id:
            raise SystemExit(f"sound: {short} shares its archive with the levels {enders}, where the index has a "
                             "place for one ender beside a level's own record")
        levels[short] = by_id.get(lid) and named(short, by_id[lid])
        for ender in enders:
            levels[short]["ender"] = by_id.get(ender) and named(short, by_id[ender])
        if sequenced:
            for key, record in [(short, by_id.get(lid))] + [(f"{short} ender", by_id.get(ender)) for ender in enders]:
                if record:
                    filed(short, record, key)
    opened = None
    if noted:
        found = {(lvl.read(f"{OPENED}.VH"), lvl.read(f"{OPENED}.VB")) for archives in held for lvl in archives.values()
                 if f"{OPENED}.VH" in lvl.files and f"{OPENED}.VB" in lvl.files}
        if any((f"{OPENED}.VH" in lvl.files) != (f"{OPENED}.VB" in lvl.files) for archives in held
               for lvl in archives.values()):
            raise SystemExit(f"sound: an archive on the discs given holds one of {OPENED}'s two files")
        if len(found) != 1:
            raise SystemExit(f"sound: {'no' if not found else 'not every'} archive on the discs given holds "
                             f"{'the bank' if not found else 'one'} {OPENED}, the one a level's loader opens first")
        opened = sound.bank(*found.pop())
    return Read({name: list(held) for name, held in rows if name in tables}, banks, levels, left, preset, list(table),
                chunks, dict(around), opened)


def write_sounds(game_key, game, discs, out, site=SITE):
    """the game's index of its sound, a file for each bank the index names
    and a file for each body and each sequence those name, in the game's
    folder of sounds, from which whatever neither they nor an overlay beside
    them names goes first. What ships is read off the site's own catalogue,
    which records stand where off its own map data, wherever the sound is
    written, which a path's factories build off the census of the game's
    calls, and which sounds the map states off the committed list of them;
    the rows of the classes' tables are read off the discs' linked code, and
    the table of sequences and the levels' sequence files off the discs, and
    the bank a level's loader opens first, each only where the catalogue
    asks for one, and a note's bank, program and note off the census's rows
    of the calls naming it."""
    asks = asking(catalogue(game_key, site))
    sequenced = {sid for sid in asks if SEQUENCE.fullmatch(sid)}
    noted = {sid for sid in asks if NOTE.fullmatch(sid)}
    try:
        read = read_sound(game_key, game, discs, {PLAYED}, bool(sequenced), bool(noted))
        classes = class_tables(game_key, discs) if any(CLASS.fullmatch(sid) for sid in asks) else {}
    except (RuntimeError, ValueError) as refused:
        raise SystemExit(f"sound: {refused}") from None
    effects = {sid: (row_of(read.tables[PLAYED], sid, classes), held) for sid, held in asks.items()
               if sid not in sequenced | noted}
    sequences = {sid: (sequence_of(read.sequences, sid), asks[sid]) for sid in sorted(sequenced)}
    calls = census(game_key, game)
    notes = {sid: (note_of(calls, sid, asks[sid]), asks[sid]) for sid in sorted(noted)}
    data = json.loads((site / game["data_file"]).read_text())
    doc, texts, files = index(game_key, game, effects, read.banks, read.levels, read.volume, read.preset, data,
                              calls, stands(game_key, site), sequences, read.chunks, read.around, notes, read.opened,
                              stated(game_key))
    folder = out / game["sounds_dir"]
    kept = set(files) | set(texts)
    for overlay in sorted(out.glob(f"release_{game_key.lower()}_*.json")):
        kept |= named(json.loads(overlay.read_text()), game["sounds_dir"])
    gone = 0
    for old in sorted(folder.rglob("*"), reverse=True) if folder.is_dir() else ():
        if old.is_dir():
            if not any(old.iterdir()):
                old.rmdir()
        elif old.relative_to(out).as_posix() not in kept:
            old.unlink()
            gone += 1
    for file, body in files.items():
        (out / file).parent.mkdir(parents=True, exist_ok=True)
        (out / file).write_bytes(body)
    for file, text in texts.items():
        (out / file).parent.mkdir(parents=True, exist_ok=True)
        (out / file).write_text(text)
    dst = out / game["sounds_file"]
    dst.write_text(json.dumps(doc, indent=1))
    bodies = {file: body for file, body in files.items() if file.endswith(".vb")}
    print(f"sound -> {dst} (sounds: {len(doc['sounds'])}; banks: {len(texts)}; bodies: {len(bodies)}, "
          f"{sum(map(len, bodies.values())):,} bytes; sequences: {len(files) - len(bodies)}, "
          f"{sum(map(len, files.values())) - sum(map(len, bodies.values())):,} bytes; in {folder}; removed from it: "
          f"{gone})")
    return dst
