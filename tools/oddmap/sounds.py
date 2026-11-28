"""What of a game's sound the site serves: the sidecar the viewer voices an
effect from, and a file for each sample body it names, the disc's own bytes
named for them. Only the effects tools/data/sound_effects.json names ship,
each for the banks under which the map places an object that asks for it,
and of a bank only the bodies that the tones their rows key play.

The viewer voices an effect from the sidecar alone. It carries a row, each
tone the row keys as its bank's whole record and each tone's body; what else
the model of the voice reads is refused here wherever it is not what a port
of the law takes for granted."""
import collections
import hashlib
import json
import shutil

from oddmap import records, sound, spu, voice, voicecode
from oddmap.exe import Image, executable, one
from oddmap.paths import HERE, SITE

SOUND_EFFECTS = HERE / "data" / "sound_effects.json"
PLAYED = "SoundEffect"              # the table the game's calls for an effect index, which its players are found by
NAMED = 12                          # the hexadecimal characters of a body's name
NOTES = 128                         # the notes a row may name
WHOLE = 127                         # a volume or a pan at its most, and the volume that lowers nothing
WIDE = 256                          # the span of pitch from which a roll takes two bytes of the dice

Read = collections.namedtuple("Read", "tables banks levels volume")


def curated(game_key):
    """{a table of effects: {the word of a row that ships: the types of
    object that ask for it}} for a game, as the curated file names them"""
    return json.loads(SOUND_EFFECTS.read_text())[game_key]


def body_file(game, body):
    """where the site keeps a body, as its bank's sizes cut it: in the game's
    folder, named for its bytes"""
    return f"{game['sounds_dir']}/{hashlib.sha1(body).hexdigest()[:NAMED]}.vb"


def keyed(game_key, row, bank):
    """[(a tone, the body its voice plays)] for the tones a row keys in a
    bank of a game's, in their order, as the model of the voice has them.

    A port of the law has the row, each tone's record and its body, and
    takes the rest for granted, so the rest is refused where it is
    otherwise: a row of another block than the level's own bank's, of a
    program or a note past the last, or of a pitch whose roll takes two
    bytes of the dice; a bank or a program of less than the whole volume
    and a program panned off the centre; a tone of a volume or a pan past
    the most; a pitch that reads off the pitch table, at the row's note or
    anywhere in its range; and a body that is no whole blocks or that the
    SPU's model refuses. Where a game's build reads a tone's priority, its
    centre and its shift signed, one of them past the most is refused too,
    so that no reading of a byte signed matters. What the model of the
    voice refuses is refused with it."""
    low, high = sorted((row.pitch_min, row.pitch_max))
    signed = voice.build(game_key).signed
    if row.block:
        raise ValueError(f"a row of block {row.block}, where only block 0 is known to be the level's own bank")
    if not (0 <= row.program < sound.PROGRAMS and 0 <= row.note < NOTES):
        raise ValueError(f"a row of program {row.program} and note {row.note}, past the last of either")
    if high - low >= WIDE:
        raise ValueError(f"a pitch rolled between {low} and {high}, a span the viewer rolls as the PC build does")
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
        for pitch in range(low, high + 1):
            semitones, fine = voice.bend(pitch)
            voice.repitch(row.note + semitones, fine, tone)
        body = bank.bodies[voice.body(bank, tone)]
        if len(body) % spu.BLOCK:
            raise ValueError(f"a body of {len(body)} bytes, which is no whole blocks")
        spu.decode(body)
        out.append((tone, body))
    return out


def standing(data, levels):
    """{a bank: the types of the objects placed on the paths played through
    it}, by a game's map data and its levels as the sidecar has them, what
    is placed on a path that plays through no bank standing under none. A
    path plays through its level's bank, or through its level's ender's
    where it carries a section."""
    out = {}
    for level in data["levels"]:
        short = level["short"]
        if short not in levels:
            raise SystemExit(f"sound: the map's data lists {short}, of which the discs given hold no archive")
        for path in level["paths"]:
            held = levels[short]
            if path.get("section"):
                if not held or "ender" not in held:
                    raise SystemExit(f"sound: {short} P{path['id']} carries a section, and {short} has no ender")
                held = held["ender"]
            out.setdefault(held and held["bank"], set()).update(placed["name"] for placed in path["tlvs"])
    return out


def asked(stood, kinds):
    """the banks under which an object of one of the types given is placed,
    in order"""
    return sorted(name for name, placed in stood.items() if name and placed.intersection(kinds))


def sidecar(game_key, game, effects, banks, levels, volume, data):
    """(the sidecar, {a body's file: its bytes}): the game it is of, by
    its key, which is whose law voices it; the game's main volume; its
    levels as they are read; and each effect by its word, its row and the
    tones it keys in each bank under which the map's data places an object
    that asks for it, a tone its bank's whole record with its body's file.
    An effect is its row with the types of object that ask for it. A type
    the data places nowhere asks for nothing and is refused, as is an effect
    that keys nothing under any of its objects, which would ship nothing."""
    doc = {"game": game_key, "volume": volume, "levels": levels, "effects": {}}
    stood = standing(data, levels)
    files = {}
    for word, (row, kinds) in sorted(effects.items()):
        for kind in kinds:
            if not any(kind in placed for placed in stood.values()):
                raise SystemExit(f"sound: {kind} is to ask for {word}, and the map's data places none")
        tones = {}
        for name in asked(stood, kinds):
            try:
                held = keyed(game_key, row, banks[name])
            except ValueError as refused:
                raise SystemExit(f"sound: {word} in {name}: {refused}") from None
            tones[name] = []
            for tone, body in held:
                file = body_file(game, body)
                if files.setdefault(file, body) != body:
                    raise SystemExit(f"sound: two bodies would share the name {file}")
                tones[name].append({**tone._asdict(), "file": file})
        if not any(tones.values()):
            raise SystemExit(f"sound: {word} keys no tone in any bank its objects stand under")
        doc["effects"][word] = {**{field: value for field, value in row._asdict().items() if field != "name"},
                                "tones": tones}
    return doc, files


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
    archive that holds it; and the main volume the game's start hands the
    library. The discs' executables must agree, and so must every copy of a
    bank."""
    known = sound.load_effects(game_key, game)
    said = set()
    for disc in discs:
        data = executable(disc)[1]
        rows = {name: tuple(sound.table(data, known[name], game["effect_row"])) for name in sorted({PLAYED, *tables})}
        code = voicecode.code(game_key, Image(data), rows[PLAYED], game["effect_row"])
        if code.count != voice.VOICES:
            raise SystemExit(f"sound: the library is set up with {code.count} voices, not the model's {voice.VOICES}")
        said.add((tuple(rows.items()), tuple(sorted(sound.levels(data, game["level_short"]).items())), code.volumes))
    rows, by_id, (left, right) = one(said, "what the discs' executables hold of the game's sound")
    if left != right:
        raise SystemExit(f"sound: a main volume of {left} and {right}, where the sidecar has one for both sides")
    by_id, held = dict(by_id), [records.archives([disc], game) for disc in discs]
    banks, copies, levels = {}, {}, {}

    def named(short, record):
        """a record as the sidecar has it, its bank read from every copy of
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
            raise SystemExit(f"sound: {short} shares its archive with the levels {enders}, where the sidecar has a "
                             "place for one ender beside a level's own record")
        levels[short] = by_id.get(lid) and named(short, by_id[lid])
        for ender in enders:
            levels[short]["ender"] = by_id.get(ender) and named(short, by_id[ender])
    return Read({name: list(held) for name, held in rows if name in tables}, banks, levels, left)


def write_sounds(game_key, game, discs, out, site=SITE):
    """the game's sound sidecar and a file for each body it names in the
    game's folder of sounds, from which whatever neither it nor an overlay
    beside it names goes first. Which objects stand where is read off the
    site's own map data, wherever the sound is written."""
    tables = curated(game_key)
    try:
        read = read_sound(game_key, game, discs, tables)
    except RuntimeError as refused:
        raise SystemExit(f"sound: {refused}") from None
    effects = {}
    for name, words in sorted(tables.items()):
        for word, kinds in words.items():
            if word in effects:
                raise SystemExit(f"sound: {SOUND_EFFECTS.name} names {word} twice")
            effects[word] = sound.effect(read.tables[name], word), kinds
    data = json.loads((site / game["data_file"]).read_text())
    doc, files = sidecar(game_key, game, effects, read.banks, read.levels, read.volume, data)
    folder = out / game["sounds_dir"]
    kept = set(files)
    for overlay in sorted(out.glob(f"release_{game_key.lower()}_*.json")):
        kept |= named(json.loads(overlay.read_text()), game["sounds_dir"])
    gone = 0
    for old in sorted(folder.iterdir()) if folder.is_dir() else ():
        if old.is_dir():
            shutil.rmtree(old)
        elif f"{game['sounds_dir']}/{old.name}" not in kept:
            old.unlink()
        else:
            continue
        gone += 1
    folder.mkdir(parents=True, exist_ok=True)
    for file, body in files.items():
        (out / file).write_bytes(body)
    dst = out / game["sounds_file"]
    dst.write_text(json.dumps(doc, indent=1))
    print(f"sound -> {dst} (effects: {len(effects)}; bodies: {len(files)}, "
          f"{sum(len(body) for body in files.values()):,} bytes, in {folder}; removed from it: {gone})")
    return dst
