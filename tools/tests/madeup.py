"""A game's sound made up for the tests of its emit: three bodies, two banks,
two rows, a preset of its reverb and the published one, a game's levels, a
map placed on them, a census of what its paths build, and the name a body is
written under."""

import hashlib
import json

from oddmap import published, spu, voice
from oddmap.reverbcode import Preset
from oddmap.sound import Effect


def body(*flags, fill=0):
    """a body of a block a flag given, each of fourteen bytes alike"""
    return b"".join(bytes([0, flag]) + bytes([fill]) * 14 for flag in flags)


# three bodies that end, the first with a block past its end as most of a disc's have
ONE, TWO, THREE = body(0, 4, 1, 7, fill=1), body(0, 1, fill=2), body(0, 0, 1, fill=3)
# a program of two tones that meet on five notes, the second naming no body, and one of a single note
BANK = voice.made_up({
    2: (127, 64, 2, [dict(high=59, centre=84, adsr2=0xDFE0, body=3),
                     dict(low=55, priority=7, mode=0, volume=64, pan=32, shift=20, adsr1=0x00BF, adsr2=0x1FC1, body=0),
                     dict()]),
    5: (127, 64, 1, [dict(low=60, high=60, centre=66)]),
}, (0, 0, 0))._replace(bodies=[b"", ONE, TWO, THREE])
BARE = voice.made_up({9: (127, 64, 1, [dict()])}, (0,))._replace(bodies=[b"", ONE])
FLY, LOW = BANK.tones[2][0], BANK.tones[2][1]
HUM = Effect("Hum", 0, 2, 57, 50, -127, 127)
ONCE = Effect("Once", 0, 5, 60, 127, 0, 0)
# mode 2 of a library's table, a work area of 0x400 halves at the end of the SPU's memory, its words counting up
PRESET = Preset(2, 0xFF00, tuple(range(1, 33)))
# the published Studio Large as a preset, mode 4 of the table
LARGE = PRESET._replace(mode=4, start=(spu.MEMORY - published.STUDIO_LARGE.size) // 8,
                        registers=published.STUDIO_LARGE.registers)
GAME = {"levels": [(4, "AA", "First"), (9, "BB", "Second"), (2, "CC", "Third"), (7, "DD", "Fourth")],
        "level_short": {4: "AA", 9: "BB", 2: "CC", 7: "DD"}, "effect_row": "<3i3h2x",
        "sequence_row": ("<Ii4xhh", "name id block volume"), "sounds_dir": "sounds/zz", "sounds_file": "sounds_zz.json",
        "data_file": "map_data_zz.json"}


def placed(*levels):
    """a game's map data: each level its short name and its paths, a path the types of the objects placed on it,
    after the section it carries where it carries one"""
    def path(at, kinds):
        section, kinds = kinds if isinstance(kinds, tuple) else (None, kinds)
        return {"id": at + 1, "tlvs": [{"name": kind} for kind in kinds], **({"section": section} if section else {})}
    return {"levels": [{"short": short, "paths": [path(at, kinds) for at, kinds in enumerate(paths)]}
                       for short, paths in levels]}


def name(held):
    return f"sounds/zz/{hashlib.sha1(held).hexdigest()[:12]}.vb"


def census(data, never=(), also=()):
    """the census of a map's game whose every path's factories build every type the map places, but for the
    (level, path, type) given, which they build none of, and with those of `also`, which they build though the
    map places none, and which tells the building of every type placed, as the overlays no path loads name it"""
    paths, builds = {}, {"ZZ.OVL": sorted({placed["name"] for level in data["levels"] for path in level["paths"]
                                            for placed in path["tlvs"]})}
    for level in data["levels"]:
        for path in level["paths"]:
            unit = f"{level['short']}{path['id']}.OVL"
            paths.setdefault(level["short"], {})[str(path["id"])] = {"classes": unit, "factories": unit}
            kinds = {placed["name"] for placed in path["tlvs"]}
            kinds |= {kind for short, at, kind in also if (short, at) == (level["short"], path["id"])}
            builds[unit] = sorted(kind for kind in kinds if (level["short"], path["id"], kind) not in never)
    return {"paths": paths, "builds": builds}


def toned_bank():
    """the made-up bank with its hum's tones playing other bodies"""
    return BANK._replace(bodies=[b"", ONE, THREE, TWO])


def mapped(*kinds):
    """the entries asking for a sound as the map plays it, one a type, which every record of it placed asks"""
    return [(kind, {"map": True}) for kind in kinds]


def banked(texts):
    """{a bank: what its file holds} for the files an index's emit wrote"""
    return {json.loads(text)["bank"]: json.loads(text) for text in texts.values()}


def toned(bank, program, **fields):
    """a bank with the first tone of a program changed"""
    tones = dict(bank.tones)
    tones[program] = [tones[program][0]._replace(**fields)] + tones[program][1:]
    return bank._replace(tones=tones)


def programmed(bank, program, **fields):
    """a bank with a program changed"""
    programs = list(bank.programs)
    programs[program] = programs[program]._replace(**fields)
    return bank._replace(programs=programs)
