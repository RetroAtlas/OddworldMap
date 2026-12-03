"""What of a game's sound the site serves: an index a game, a file a bank
named for its bytes, and a file for each sample body a bank's file names, the
disc's own bytes named for them. Only the sounds the site's catalogue lists a
card offering ship, each for the banks under which a record that makes it
stands, and of a bank only the tones their rows key and the bodies those play.

The viewer voices an effect from the index and a bank's file alone. The index
carries the preset the game's reverb is set to, each sound's row, the banks
whose file keys it and those it is silent in, the recordings the first hold,
and the paths whose factories build none of a type that asks; a bank's file
carries each tone a carried row keys there as its bank's whole record, with
its body and whether that body goes round, and the tones each row's program
and note key. Whatever the models of the voice and the reverb read is refused
here, failing the emit, wherever it is not what a port of them takes for
granted."""
import collections
import hashlib
import json
import math
import re

from oddmap import objects, published, records, reverbcode, sound, soundcalls, spu, voice, voicecode
from oddmap.exe import Image, executable, one
from oddmap.paths import HERE, SITE

CATALOGUE = "soundcards.json"       # the site's file of the sounds each type's card offers
FORMAT = 4                          # what a loader may take for granted of the index and a bank's file
PLAYED = "SoundEffect"              # the table the game's calls for an effect index, which its players are found by
NAMED = 12                          # the hexadecimal characters of a body's name
NOTES = 128                         # the notes a row may name
WHOLE = 127                         # a volume or a pan at its most, and the volume that lowers nothing
WIDE = 256                          # the span of pitch from which a roll takes two bytes of the dice
CLASS = re.compile(r"([a-z][a-z0-9]*)/(0|[1-9][0-9]*)")  # a class's row by its table's short name and its place
ONE = 0.85                          # the least two bodies' samples correlate at to be one recording
SPREAD = 4                          # the samples summed into one where two bodies are compared
LAG = 75                            # the sums one body may be shifted against another by

Read = collections.namedtuple("Read", "tables banks levels volume preset")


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


def effects_of(call):
    """the sounds a call of an entry may key: its effect, those the dice pick
    it among, or none for a call an entry waits on by its row alone"""
    effect = call.get("effect")
    if effect is None:
        return []
    return [effect] if isinstance(effect, str) else effect.get("roll") or effect["of"]


def asking(cards):
    """{a sound's id: [(a type, an entry)]}, by the sounds each call of an
    entry names, for every entry a milestone is not to bring"""
    out = collections.defaultdict(list)
    for kind, entries in sorted(cards.items()):
        for entry in entries:
            for call in [] if entry.get("pending") else entry["calls"]:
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


def class_tables(game_key, discs):
    """{a class's short name: its table as the discs hold it, at its
    length}, found in the game's linked code where the census finds it"""
    return soundcalls.tables(objects.Linked.read(discs, game_key), soundcalls.HANDED[game_key])[1]


def census(game_key, game):
    """the committed census of a game's calls for a sound, which says which
    types a path's factories build"""
    return json.loads((HERE / "data" / game["sound_calls_file"]).read_text())


def body_file(game, body):
    """where the site keeps a body, as its bank's sizes cut it: in the game's
    folder, named for its bytes"""
    return f"{game['sounds_dir']}/{hashlib.sha1(body).hexdigest()[:NAMED]}.vb"


def bank_file(game, name, text):
    """where the site keeps a bank's file: under the game's folder of banks,
    named for the bank and for the file's bytes"""
    return f"{game['sounds_dir']}/banks/{name}.{hashlib.sha1(text.encode()).hexdigest()[:NAMED]}.json"


def keyed(game_key, row, bank):
    """[(a tone, the body its voice plays)] for the tones a row keys in a
    bank of a game's, in their order, as the model of the voice has them.

    A port of the law has the row, each tone's record and its body, and
    takes the rest for granted, so the rest is refused where it is
    otherwise: a row of another block than the level's own bank's, or of a
    program or a note past the last; a bank or a program of less than the whole volume
    and a program panned off the centre; a tone of a volume or a pan past
    the most; a pitch that reads off the pitch table, at the row's note or
    anywhere its roll lands, which for a span of 256 or more reaches as far
    under its low end as above it; and a body that is no whole blocks or that the
    SPU's model refuses. Where a game's build reads a tone's priority, its
    centre and its shift signed, one of them past the most is refused too,
    so that no reading of a byte signed matters. What the model of the
    voice refuses is refused with it."""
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
        voice.pitch(game_key, row.note, tone)
        for pitch in range(lowest, high + 1):
            semitones, fine = voice.bend(pitch)
            voice.repitch(row.note + semitones, fine, tone)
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
    order, as the recordings they hold: a bank with the first one before it
    whose tones it keys as many of, each at the same centre and shift and
    its body the same or one whose samples correlate at ONE or more at some
    lag of the samples, the other's sums taken from each sample a sum may
    start on, and else on its own"""
    groups, sums = [], {}

    def sum_of(body, phase):
        if (body, phase) not in sums:
            sums[body, phase] = summed(body, phase)
        return sums[body, phase]

    def alike(x, y):
        return x == y or max(correlation(sum_of(x, 0), sum_of(y, phase)) for phase in range(SPREAD)) >= ONE
    for name, held in toned:
        for names, first in groups:
            if len(first) == len(held) and all((a.centre, a.shift) == (b.centre, b.shift) and alike(x, y)
                                               for (a, x), (b, y) in zip(first, held)):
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


def asked(data, levels, calls, asks, stood=None):
    """the banks under which a sound is asked for, in order: for each entry
    asking for it, those under which a record of its type the console builds
    meets its condition in a place it is made in, and for an entry the map
    plays, those under which the map places a record of its type at all, as
    the map's own brains sound every one. A maker that stands where other
    types' records do is asked for under theirs, a type the census cannot
    tell the building of taken as built wherever placed, one a level's own
    code makes on some of its paths under each of those it is made in,
    whatever its condition, and one that stands in every place but some
    under every other place it is made in, where no record's field can meet
    a condition"""
    out, told = set(), tracked(calls)
    for level in data["levels"]:
        short = level["short"]
        for path in level["paths"]:
            at = calls["paths"].get(short, {}).get(str(path["id"]))
            if not at:
                raise SystemExit(f"sound: {short} P{path['id']} is in no census of the game's calls")
            key, built = short + (" ender" if path.get("section") else ""), calls["builds"].get(at["factories"], ())
            for kind, entry in asks:
                stand = (stood or {}).get(kind, {})
                if "except" in stand:
                    if key not in stand["except"] and made_in(entry, key) and "record" not in entry:
                        out.add(bank_of(levels, short, path))
                    continue
                if made_in(entry, key) and path["id"] in stand.get("paths", {}).get(short, ()):
                    out.add(bank_of(levels, short, path))
                    continue
                kinds = stand.get("from", [] if "paths" in stand else [kind])
                placed = [record for record in path["tlvs"] if record["name"] in kinds]
                if placed and (entry.get("map") or made_in(entry, key) and any(
                        (record["name"] in built or record["name"] not in told) and meets(entry.get("record"), record)
                        for record in placed)):
                    out.add(bank_of(levels, short, path))
    return sorted(name for name in out if name)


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


def index(game_key, game, effects, banks, levels, volume, preset, data, calls, stood=None):
    """(the index, {a bank's file: its text}, {a body's file: its bytes}).

    The index holds the game it is of, by its key, which is whose law voices
    it; the game's main volume; the preset its reverb is set to; its levels as
    they are read; each bank's file by the bank; each sound by its id, its row
    with the banks under which a record that makes it stands split into those
    whose file keys it and those it is silent in, and the banks whose file
    keys it grouped by the recordings they hold; and the paths whose factories
    build none of a type that asks.
    A bank's file holds each tone a carried row keys there once, its bank's
    whole record with its body's file and whether that body goes round, and
    by each row's program and note the tones it keys, in the order the
    key-on takes them.
    A sound is its row with the entries asking for it, each with its type. A
    type the data places nowhere asks for nothing and is refused, as is a
    maker standing where the records of a type it places nowhere do or on a
    path it does not have, and a sound asked for under no bank, which would
    ship nothing; one that keys
    nothing under any is silent in each. What a port takes for granted is not
    read of a sound."""
    try:
        held = reverb(preset)
    except ValueError as refused:
        raise SystemExit(f"sound: the reverb's preset: {refused}") from None
    doc = {"format": FORMAT, "game": game_key, "volume": volume, "reverb": held, "levels": levels, "banks": {},
           "sounds": {}}
    stood, placed = stood or {}, set().union(*standing(data, levels).values())
    paths = {(level["short"], path["id"]) for level in data["levels"] for path in level["paths"]}
    for kind, stand in sorted(stood.items()):
        for short, ids in sorted(stand.get("paths", {}).items()):
            for at in ids:
                if (short, at) not in paths:
                    raise SystemExit(f"sound: {kind} stands on {short} P{at}, and the map's data has no such path")
    keys, files = collections.defaultdict(dict), {}
    for word, (row, asks) in sorted(effects.items()):
        for kind, _entry in asks:
            for other in sorted(kinds_asking({word: (row, [(kind, _entry)])}, stood) - placed):
                where = "" if other == kind else f" where {other} stands"
                raise SystemExit(f"sound: {kind} is to ask for {word}{where}, and the map's data places none")
        held, sounding = {"in": [], "silent": []}, []
        for name in asked(data, levels, calls, asks, stood):
            try:
                toned = keyed(game_key, row, banks[name])
            except ValueError as refused:
                raise SystemExit(f"sound: {word} in {name}: {refused}") from None
            held["in" if toned else "silent"].append(name)
            sounding += [(name, toned)] if toned else []
            for tone, body in toned:
                file = body_file(game, body)
                if files.setdefault(file, body) != body:
                    raise SystemExit(f"sound: two bodies would share the name {file}")
            if toned:
                keys[name][row.program, row.note] = [{**tone._asdict(), "file": body_file(game, body),
                                                      "repeat": spu.shape(body).repeat} for tone, body in toned]
        if not (held["in"] or held["silent"]):
            raise SystemExit(f"sound: {word} is asked for under no bank, none of its records standing under one")
        own = {field: value for field, value in row._asdict().items() if field != "name"}
        doc["sounds"][word] = {**own, **held, "recordings": recordings(sounding)}
    texts = {}
    for name in sorted(keys):
        tones, kept = [], {}
        for (program, note), toned in sorted(keys[name].items()):
            kept[f"{program}/{note}"] = [tones.index(record) if record in tones else tones.append(record) or
                                         len(tones) - 1 for record in toned]
        text = json.dumps({"format": FORMAT, "game": game_key, "bank": name, "tones": tones, "keys": kept}, indent=1)
        doc["banks"][name] = bank_file(game, name, text)
        texts[doc["banks"][name]] = text
    doc["unbuilt"] = unbuilt(data, calls, kinds_asking(effects, stood))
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


def read_sound(game_key, game, discs, tables):
    """what the emit reads of a game's sound: the named tables of effects as
    the discs hold them; each level's bank and reverb depth by the level's
    short name, in the game's order, for the levels that have an archive,
    none for one with no record, and with them, under `ender`, those of the
    ender that shares the level's archive, or none where that has no
    record; the banks those name, each read from every copy of its level's
    archive that holds it; the main volume the game's start hands the
    library; and the preset its start sets the reverb to. The discs'
    executables must agree, and so must every copy of a bank."""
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
        said.add((tuple(rows.items()), tuple(sorted(sound.levels(data, game["level_short"]).items())), code.volumes,
                  preset))
    rows, by_id, (left, right), preset = one(said, "what the discs' executables hold of the game's sound")
    if left != right:
        raise SystemExit(f"sound: a main volume of {left} and {right}, where the index has one for both sides")
    by_id, held = dict(by_id), [records.archives([disc], game) for disc in discs]
    banks, copies, levels = {}, {}, {}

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
    return Read({name: list(held) for name, held in rows if name in tables}, banks, levels, left, preset)


def write_sounds(game_key, game, discs, out, site=SITE):
    """the game's index of its sound, a file for each bank the index names
    and a file for each body those name, in the game's folder of sounds, from
    which whatever neither they nor an overlay beside them names goes first.
    What ships is read off the site's own catalogue, which records stand
    where off its own map data, wherever the sound is written, and which a
    path's factories build off the census of the game's calls; the rows of
    the classes' tables are read off the discs' linked code, and only where
    the catalogue asks for one."""
    asks = asking(catalogue(game_key, site))
    try:
        read = read_sound(game_key, game, discs, {PLAYED})
        classes = class_tables(game_key, discs) if any(CLASS.fullmatch(sid) for sid in asks) else {}
    except (RuntimeError, ValueError) as refused:
        raise SystemExit(f"sound: {refused}") from None
    effects = {sid: (row_of(read.tables[PLAYED], sid, classes), held) for sid, held in asks.items()}
    data = json.loads((site / game["data_file"]).read_text())
    doc, texts, files = index(game_key, game, effects, read.banks, read.levels, read.volume, read.preset, data,
                              census(game_key, game), stands(game_key, site))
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
    print(f"sound -> {dst} (sounds: {len(doc['sounds'])}; banks: {len(texts)}; bodies: {len(files)}, "
          f"{sum(len(body) for body in files.values()):,} bytes, in {folder}; removed from it: {gone})")
    return dst
