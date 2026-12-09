#!/usr/bin/env python3
"""Print what the PlayStation makes of the sound the site ships, off the models
in tools/oddmap/voice.py and tools/oddmap/spu.py: what tests/unit/spu.test.js,
tests/unit/spu-law.test.js and tests/unit/soundmix-pass.test.js hold the
viewer's port of the two to.

    python3 tools/voice_trace.py AO
    python3 tools/voice_trace.py AO HintFly E1SNDFX --volume 22 --pitch=-122
    python3 tools/voice_trace.py AO HintFly E1SNDFX --volume 24 --pitch=-260..-1,1..260
    python3 tools/voice_trace.py AE MenuNavigation MINES --half
    python3 tools/voice_trace.py AO RedTick E1SNDFX --sides 90,15
    python3 tools/voice_trace.py AO sounds/ao/e65f2a6fe42f.vb --at 0x3c6,0x438 --grid 4,2
    python3 tools/voice_trace.py AO --envelope 0x80ff,0xdfe0 --frames 2000 --off 1500 --clock 3
    python3 tools/voice_trace.py AO sounds/ao/e65f2a6fe42f.vb --at 0x400 --envelope 0x80ff,0xdfe0
    python3 tools/voice_trace.py --fixture tests/fixtures/roll-runs.json

A game, then one of three. Nothing, for every effect in every bank, at its
row's own volume with its voices left as keyed, and every body. An effect's
word and a bank, for the game's call for the effect there: --volume, the
volumes the call is handed (default 0, which is the row's own), --pitch, the
pitches its voices are changed to, in 128ths of a semitone (default none, which
changes no voice), --sides, the two sides of the game's call at two sides in
place of a volume, and --half for an object drawn at half scale, of whose
volume or sides the call asks its player for two thirds as the game's law has
it. Or a body's file: --at, the pitches a voice of it is drawn at, as the SPU
is handed one, 0x1000 a sample. --grid is how many frames to a sample a body is
drawn at for a browser (default 4, the viewer's), one for a call and any for a
body. A list is numbers between commas, a run of them its two ends about two
dots. The tables are the ones the viewer ships: the game's index of its sound,
the files of its banks and the bodies they name.

--envelope is a voice's two envelope words, which is the SPU's whichever game:
with the game alone, the level its envelope stands at in each of --frames
frames, and with a body's file, its voice at each --at pitch heard at those
levels, as far as its end or for --frames frames. --off is the frame a key-off
reaches the voice at (default none) and --clock where the clock every voice's
steps fall by stands at its first step (default 0).

--fixture takes no game and writes into the file named the runs a port of the
viewer's is held to, which the file's name chooses: `roll-runs.json`, the
engine's roll between two ends on dice made up, with how far it moves the
dice's cursor.

Four readings in it are the map's and live here, not in the models. A bank is
what a bank's file carries of one: the row's program alone, counting the tones
its key lists for the row in their order, the bank's own volume and the
program's whole and centred, as the emit refuses any that is not, the second
bank opened, as a level's is, and a voice's body the file listed with its tone.
A call is the game's call at its row's own pitch, at one or at two sides, and
the player beneath it, in a library that sounds nothing else, so every tone
finds a voice of its own, as every tone has in the page. Its pitch is not
rolled here: a brain of the map's settles a sound's pitch on dice of its own,
so the player's roll comes to the pitch given, and for none it is handed ends
at which it changes no voice. And what a browser plays of a voice is the
page's: the rate of its body's grid, which is the voice's rate over the rate of
the pitch the grid is drawn at, 0x1000 over its frames to a sample, and each
side's gain with the gain of the game's main volume.

Prints JSON. For a call, `half`, whether its object is drawn at half scale, and
`calls`, each its `volume`, or its two `sides`, its `pitch` and its `voices` in
the key-on's order, or `refused` with the model's words for it: a voice is its
body's `file`, the `pitch`, `left` and `right` the SPU is handed, the tone's
`adsr1` and `adsr2`, whether it is sent to the `reverb`, its `priority`, and of
what a browser plays the `rate` and the two `gains`. For a body, its `bytes`,
the block it ends on (`end`), whether it goes round from there (`repeat`), the
block it goes back to (`start`) and the sample (`loop`); its `samples`, with
the place and the size of their `peak`; and `voices` by pitch and `grids` by
frames to a sample. Samples and frames are told alike: their `count`, their
`digest`, the place of the first that `sounds`, the twelve from there (`first`)
and the `last` four. For a game, the main `volume` the index has; `effects`, by
word and by bank, the call's voices; and `bodies`, by file. For an envelope,
its `envelope` words, `frames`, `clock` and `off`, its `levels`, told as frames
are, and its `steps`, each frame whose level is not the one before it with
that level; and for a body heard at it, `heard` by pitch, beside its voices.
"""
import argparse
import collections
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import fixture, spu, voice  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.paths import SITE  # noqa: E402
from oddmap.sound import PROGRAMS, Bank, Effect, Header, Program, Tone  # noqa: E402
from oddmap.sounds import FORMAT, NOTE, SEQUENCE  # noqa: E402

GRID = 4                            # the frames to a sample the viewer draws a body at
WHOLE = 127                         # a volume that lowers nothing
NONE, ROLLED = (0, 0), (0, 1)       # the ends of a pitch a player changes no voice at, and ends it rolls between

# the rolls a port is held to: the two ends and the dice from the cursor on
ROLLS = ((0, 1000, (0x12, 0x34)), (0, 1000, (0x92, 0x34)), (-255, 255, (0xFF, 0xFF)), (-255, 255, (0x7F, 0xFF)),
         (2667, 3175, (0x80, 0x00)), (300, -300, (0xFE, 0x00)), (-500, 500, (0xC0, 0x01)), (0, 256, (0x01, 0x01)),
         (0, 255, (0xFF,)), (0, 100, (0x37,)), (5, 5, ()))

Tables = collections.namedtuple("Tables", "game volume effects bodies keys around", defaults=({}, {}))


def committed(game_key):
    """the tables the viewer ships for a game: its main volume, each sound's
    row with the tones its index and its banks' files have it key by bank,
    none in a bank it is silent in, and every body its banks' files name, a
    sequence and a note being no row; each bank's tones by the program and note that
    key them, as its file lists them; and the words of the executable's
    around the pitch table its tones read, by place. The index and every
    bank's file are to say they are the game's, and a file the bank its
    index names it for"""
    doc = json.loads((SITE / GAMES[game_key]["sounds_file"]).read_text())
    if doc.get("format") != FORMAT:
        raise ValueError(f"the index the site ships for {game_key} is of format {doc.get('format')}, not {FORMAT}")
    if doc["game"] != game_key:
        raise ValueError(f"the index the site ships for {game_key} says it is {doc['game']}'s")
    banks = {}
    for name, file in doc["banks"].items():
        held = json.loads((SITE / file).read_text())
        if (held.get("format"), held.get("game"), held.get("bank")) != (FORMAT, game_key, name):
            raise ValueError(f"{file} is no file of {game_key}'s bank {name}")
        banks[name] = held
    effects = {}
    for word, held in doc["sounds"].items():
        if SEQUENCE.fullmatch(word) or NOTE.fullmatch(word):
            continue
        row = Effect(word, *(held[field] for field in Effect._fields[1:]))
        key = f"{row.program}/{row.note}"
        toned = {name: [banks[name]["tones"][at] for at in banks[name]["keys"][key]] for name in held["in"]}
        effects[word] = row, dict(sorted({**toned, **{name: [] for name in held["silent"]}}.items()))
    files = dict.fromkeys(tone["file"] for held in banks.values() for tone in held["tones"])
    keys = {name: {key: [held["tones"][at] for at in places] for key, places in held["keys"].items()}
            for name, held in banks.items()}
    around = {int(place): word for place, word in doc.get("around", {}).items()}
    return Tables(game_key, doc["volume"], effects, {file: (SITE / file).read_bytes() for file in sorted(files)}, keys,
                  around)


def bank(row, tones):
    """a bank as the model opens one, of what a bank's file carries of it: the
    row's program alone, counting the tones listed for the row, the bank's
    own volume and the program's whole and centred"""
    held = [Tone(**{field: tone[field] for field in Tone._fields}) for tone in tones]
    programs = [Program(0, 0, 0, 0, 0, 0, 0, voice.M32, voice.M32)] * PROGRAMS
    if held:
        programs[row.program] = Program(len(held), WHOLE, 0, 0, voice.CENTRE, 0, 0, voice.M32, voice.M32)
    header = Header(b"pBAV", 7, 0, 0, 0, int(bool(held)), len(held), 255, WHOLE, voice.CENTRE, 0, 0, voice.M32)
    return Bank(header, programs, {row.program: held} if held else {}, [b""] * 256)


class Rolled(voice.World):
    """the model's world for one call, whose pitch a brain of the map's has
    settled: the player's roll comes to that pitch"""
    def __init__(self, game_key, to, around=()):
        super().__init__(game_key, (), 0, around)
        self.to = to

    def roll(self, low, high):
        return self.to


def played(keyed, volume, finer):
    """what a browser plays of a voice: the rate of its body's grid, drawn at
    so many frames to a sample, and each side's gain with the gain of the
    game's main volume"""
    over = voice.gain(voice.main(volume))
    return {"rate": voice.rate(keyed.pitch) / voice.rate(0x1000 // finer),
            "gains": [voice.gain(keyed.left) * over, voice.gain(keyed.right) * over]}


def call(tables, word, name, volume=0, to=None, finer=GRID, half=False, sides=None):
    """the voices the game's call keys of an effect's row in a bank through
    its player, in the key-on's order, at a volume, or at two sides through
    the player at two sides, and changed to a pitch, or to none, for an
    object drawn at half scale or not"""
    row, banks = tables.effects[word]
    world = Rolled(tables.game, to, tables.around)
    world.open(bank(row, ()))
    world.blocks = [world.open(bank(row, banks[name]))]
    scale, ends = voice.HALF if half else 0, NONE if to is None else ROLLED
    if sides is None:
        mask = world.play(row, world.asked(row, volume, scale), *ends)
    else:
        mask = world.play_sides(row, *world.asked_sides(*sides, scale), *ends)
    return [{"file": banks[name][keyed.slot]["file"], "pitch": keyed.pitch, "left": keyed.left, "right": keyed.right,
             "adsr1": keyed.adsr1, "adsr2": keyed.adsr2, "reverb": bool(world.reverb >> index & 1),
             "priority": keyed.priority, **played(keyed, tables.volume, finer)}
            for index, keyed in enumerate(world.voices) if mask != -1 and mask >> index & 1]


def note(tables, name, program, key, velocity, pan, channel, left, right, finer=GRID):
    """the voices the library's key-on of a sequence's note keys in a bank, in the key-on's order, at a
    velocity and its channel's pan and volume, through the sequence's two volumes, as the bank's file lists
    the tones its program and note key, in a library that sounds nothing else"""
    toned = tables.keys[name].get(f"{program}/{key}", [])
    row = Effect("", 0, program, key, 0, 0, 0)
    world = voice.World(tables.game, (), 0, tables.around)
    world.open(bank(row, ()))
    mask = world.key_on_note(0, world.open(bank(row, toned)), program, key, velocity, pan, channel, left, right)
    return [{"file": toned[keyed.slot]["file"], "pitch": keyed.pitch, "left": keyed.left, "right": keyed.right,
             "adsr1": keyed.adsr1, "adsr2": keyed.adsr2, "reverb": bool(world.reverb >> index & 1),
             "priority": keyed.priority, **played(keyed, tables.volume, finer)}
            for index, keyed in enumerate(world.voices) if mask > 0 and mask >> index & 1]


def lone(tables, name, program, key, volume, to=None, finer=GRID):
    """the voices the game's player of a note with no row keys of a program's note in a bank, in the key-on's
    order, at a volume and changed to a pitch, or to none, as the bank's file lists the tones its program and
    note key, the bank opened first as the game's loader opens the one the player keys in, in a library that
    sounds nothing else"""
    toned = tables.keys[name].get(f"{program}/{key}", [])
    world = Rolled(tables.game, to, tables.around)
    world.open(bank(Effect("", 0, program, key, 0, 0, 0), toned))
    mask = world.play_note(0, program, key, volume, *(NONE if to is None else ROLLED))
    return [{"file": toned[keyed.slot]["file"], "pitch": keyed.pitch, "left": keyed.left, "right": keyed.right,
             "adsr1": keyed.adsr1, "adsr2": keyed.adsr2, "reverb": bool(world.reverb >> index & 1),
             "priority": keyed.priority, **played(keyed, tables.volume, finer)}
            for index, keyed in enumerate(world.voices) if mask > 0 and mask >> index & 1]


def calls(tables, word, name, volumes=(0,), pitches=(None,), finer=GRID, half=False, sides=None):
    """the calls for an effect in a bank at each volume, or at two sides, and
    at each pitch, as the JSON's object"""
    out = []
    for volume in volumes if sides is None else (None,):
        for to in pitches:
            said = {"volume": volume} if sides is None else {"sides": list(sides)}
            try:
                out.append({**said, "pitch": to, "voices": call(tables, word, name, volume, to, finer, half, sides)})
            except ValueError as refused:
                out.append({**said, "pitch": to, "refused": str(refused)})
    return {"game": tables.game, "effect": word, "bank": name, "grid": finer, "half": half, "calls": out}


def told(samples):
    """samples or frames as the JSON tells them: how many, their digest, the
    place of the first that sounds, the twelve from there and the last four"""
    sounds = next((at for at, sample in enumerate(samples) if sample), None)
    return {"count": len(samples), "digest": spu.digest(samples), "sounds": sounds,
            "first": [] if sounds is None else samples[sounds:sounds + 12], "last": samples[-4:]}


def sampled(data, pitches=(), grids=(GRID,), heard=None):
    """a body's bytes under the SPU's model: how a voice goes through it, its
    samples, a voice of it at each pitch and, for a body that ends, its grid at
    each count of frames to a sample; and where it is heard, by an envelope's
    two words, a count of frames or none, a clock and a key-off, each voice at
    its levels, as many frames as its voice is drawn for"""
    form, got = spu.shape(data), spu.decode(data)
    peak = max(range(len(got.samples)), key=lambda at: abs(got.samples[at]))
    frames = heard[2] if heard else None
    out = {"bytes": len(data), "end": form.end, "repeat": form.repeat, "start": form.start, "loop": got.loop,
           "samples": {**told(got.samples), "peak": [peak, got.samples[peak]]},
           "voices": {pitch: told(spu.voice(data, pitch, frames)) for pitch in pitches},
           "grids": {} if form.repeat else {finer: told(spu.voice(data, 0x1000 // finer)) for finer in grids}}
    if heard:
        adsr1, adsr2, frames, clock, off = heard
        out["heard"] = {pitch: told(spu.heard(data, pitch, adsr1, adsr2, frames, clock, off)) for pitch in pitches}
    return out


def body(tables, file, pitches=(), grids=(GRID,), heard=None):
    """a shipped body, as the JSON's object"""
    return {"game": tables.game, "body": file, **sampled(tables.bodies[file], pitches, grids, heard)}


def enveloped(adsr1, adsr2, frames, clock=0, off=None):
    """a voice's envelope over so many frames, from a clock and with a
    key-off as given, as the JSON's object: the level of each frame, and
    each frame whose level is not the one before it"""
    levels = spu.envelope(adsr1, adsr2, frames, clock, off)
    steps = [[frame, level] for frame, level in enumerate(levels) if level != (levels[frame - 1] if frame else 0)]
    return {"envelope": [adsr1, adsr2], "frames": frames, "clock": clock, "off": off, "levels": told(levels),
            "steps": steps}


def sweep(tables, finer=GRID):
    """every effect in every bank, at its row's own volume with its voices
    left as keyed, and every body, as the JSON's object"""
    return {"game": tables.game, "volume": tables.volume, "grid": finer,
            "effects": {word: {name: call(tables, word, name, finer=finer) for name in banks}
                        for word, (_, banks) in tables.effects.items()},
            "bodies": {file: sampled(data, grids=(finer,)) for file, data in tables.bodies.items()}}


def rolled():
    """the engine's roll over each of ROLLS: its ends, the dice from the cursor
    on, what it comes to and how far it moves the cursor"""
    out = []
    for low, high, dice in ROLLS:
        world = voice.World("AO", [*dice] + [0] * (256 - len(dice)))
        out.append({"low": low, "high": high, "dice": list(dice), "rolled": world.roll(low, high),
                    "moved": world.cursor})
    return {"rolls": out}


# the files of runs a port is held to, each by its name
PORTS = {"roll-runs.json": rolled}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("game", nargs="?", choices=sorted(GAMES))
    ap.add_argument("what", nargs="*", help="an effect's word and a bank, or a body's file")
    ap.add_argument("--volume", default="")
    ap.add_argument("--pitch", default="")
    ap.add_argument("--at", default="")
    ap.add_argument("--grid", default="")
    ap.add_argument("--half", action="store_true")
    ap.add_argument("--sides", default="")
    ap.add_argument("--envelope", default="")
    ap.add_argument("--frames", default="")
    ap.add_argument("--off", default="")
    ap.add_argument("--clock", default="")
    ap.add_argument("--fixture", metavar="FILE", help="write the runs a port is held to that the file's name chooses")
    args = ap.parse_args(argv)
    if args.fixture:
        if Path(args.fixture).name not in PORTS:
            ap.error(f"--fixture takes a file named {' or '.join(PORTS)}")
        fixture.write(args.fixture, PORTS[Path(args.fixture).name]())
        print(f"a port's runs -> {args.fixture}")
        return
    if not args.game:
        ap.error("a game comes first")

    def numbers(option):
        out = []
        try:
            for part in filter(None, getattr(args, option).split(",")):
                low, dots, high = part.partition("..")
                run = range(int(low, 0), int(high if dots else low, 0) + 1)
                if not run:
                    raise ValueError
                out += run
        except ValueError:
            ap.error(f"--{option} takes whole numbers between commas, a run of them as its two ends about two dots")
        return out

    volumes, pitches, at, grids, sides = (numbers(option) for option in ("volume", "pitch", "at", "grid", "sides"))
    words, frames, off, clock = (numbers(option) for option in ("envelope", "frames", "off", "clock"))
    if sides and (len(sides) != 2 or volumes):
        ap.error("--sides takes two whole numbers, the left and the right, in place of --volume")
    if words and len(words) != 2:
        ap.error("--envelope takes two whole numbers, a voice's two envelope words")
    if max(len(frames), len(off), len(clock)) > 1:
        ap.error("--frames, --off and --clock take one whole number each")
    if (frames or off or clock) and not words:
        ap.error("--frames, --off and --clock are an envelope's, and come with --envelope")
    grids = grids or [GRID]
    if any(finer < 1 or 0x1000 % finer for finer in grids):
        ap.error("--grid takes counts of frames to a sample that divide the 0x1000 a sample is")
    if not (SITE / GAMES[args.game]["sounds_file"]).is_file():
        sys.exit(f"the site ships no sound of {args.game}'s")
    try:
        tables = committed(args.game)
        if not args.what and words:
            if volumes or pitches or at or args.half or sides or args.grid or not frames:
                ap.error("an envelope alone takes --frames, and --off and --clock")
            out = enveloped(*words, *frames, clock=(clock or [0])[0], off=(off or [None])[0])
        elif not args.what:
            if volumes or pitches or at or args.half or sides or len(grids) > 1:
                ap.error("a game's effects and bodies take --grid alone, and one")
            out = sweep(tables, *grids)
        elif len(args.what) == 2:
            word, name = args.what
            if at or len(grids) > 1 or words:
                ap.error("a call takes --volume or --sides, --pitch, --half and one --grid")
            if name not in tables.effects.get(word, (None, ()))[1]:
                sys.exit(f"the index lists no sound {word} in a bank {name}")
            out = calls(tables, word, name, volumes or [0], pitches or [None], *grids, args.half, sides or None)
        elif len(args.what) == 1:
            if volumes or pitches or args.half or sides:
                ap.error("a body takes --at and --grid, and --envelope with --frames, --off and --clock")
            if args.what[0] not in tables.bodies:
                sys.exit(f"the bank files name no body {args.what[0]}")
            heard = words and (*words, (frames or [None])[0], (clock or [0])[0], (off or [None])[0])
            out = body(tables, args.what[0], at, grids, heard or None)
        else:
            ap.error("after the game comes nothing, an effect's word and a bank, or a body's file")
    except ValueError as refused:
        sys.exit(str(refused))
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
