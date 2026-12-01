#!/usr/bin/env python3
"""Run each class routine of a game's discs in the interpreter beside the
model of what it makes of a word (tools/oddmap/classes.py), and name the
first place they differ.

    python3 tools/class_verify.py --game AO
    python3 tools/class_verify.py --game AE --disc <disc 1> <disc 2>
    python3 tools/class_verify.py --game AO --table voice slog    # those classes alone

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE, the latter holding
both of Exoddus's images, whose two executables are each run. No address is
written down: the class routines are found as the census finds them, by the
rows they hand a player, and what they call is told by what it is handed.
Every copy of every class's routine is run over every word, at both scales
and for no object where some call hands none, at the volumes and pitches it
is handed, the Scrab's direction both ways, the hero and not, every level,
and the dice at three places and, for a word that rolls, at all 256, with
the volumes each executable's voice
routine plays a sequence at read off its code, and a line for each that is
not the base discs', a difference on a base disc. A class with no run is a
difference, and so is a word the model answers with nothing below the one
`classes.UNSET` names; docs/ps1-code.md has what a run compares and what it
leaves open.
"""
import argparse
import collections
import itertools
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import classes, flow, r3000, sound, voice  # noqa: E402
from oddmap.classes import FULL, HALF, Call  # noqa: E402
from oddmap.disc import Disc  # noqa: E402
from oddmap.exe import Image, executable, one  # noqa: E402
from oddmap.fixed import s16, s32  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.objects import RAM, Linked, Unit  # noqa: E402
from oddmap.releases import load_releases, sha1_file  # noqa: E402
from oddmap.soundcalls import Census  # noqa: E402

OBJECT, OTHER = 0x801E0000, 0x801E8000  # the object that asks, and one that stands for the hero where it is not
LIMIT = 200_000
# where each game's objects keep what a class's routine reads of them
LAYOUTS = {"AO": {"scale": 0xB4}, "AE": {"scale": 0xCC, "speed": 0xC4, "steps": 0x216, "invisible": 0x114}}
# the classes some call hands an object of none, as the census reads them
NONE = {"AO": {"voice", "move", "sligspeak", "elum"}, "AE": {"voice", "move", "sligspeak", "glukspeak"}}
VOLUMES, PITCHES = (0, 100, 1, -100), (0, 300, -400)
ODD = 0xC000                        # a scale neither whole nor half
SPEEDS = ((0, 0), (3 << 16, 4 << 16), (20 << 16, 0), (-6 << 16, -2 << 16), (0, -9 << 16), (0x18000, -0x8000))
STEPS = (0, 5, 12, 13, 17, 30, -3)
CURSORS = (0, 77, 255)

Found = collections.namedtuple("Found", "census rows copies recorded query rect level hero controlled sequences "
                                        "cases")


def code(census):
    """what a run needs of a game's code, found by shape from the census's:
    the class tables' rows and copies; the routines a run records, the two
    players, the game's calls for an effect and the sequence player, the one
    the voice routine hands a number and a repeat of 1; the direction query,
    the one callee of the classes' routines handed the map's address and a
    field of the routine's own object, and the camera's rect, the other
    handed the map's address; the level, the half at the map's address; the
    hero, the one word the voice routine loads by name, and the creature Abe
    controls, the one other word a class's routine loads by name; the volume
    of each sequence a class's routine plays at a byte it loads by name; and
    how many cases each routine that switches on its word takes it through"""
    linked, found = census.linked, census.code
    exe = linked.exe
    calls = []
    for (name, entry), short in sorted(census.classes.items()):
        unit = linked.units[name]
        for _site, (target, state) in sorted(unit.flow(entry).calls.items()):
            if target is not None and exe.img.holds(target) and target not in found.routines and target != found.roll:
                calls.append((short, name, entry, target, state))
    mapped, fielded = collections.defaultdict(set), set()
    for short, name, entry, target, state in calls:
        first = flow.argument(state, 0)
        if first[0] == "lit" and first[1] in RAM:
            mapped[target].add(first[1])
            if any(part[0] == "load" and part[2][0] == "arg" for part in flow.alternatives(flow.argument(state, 1))):
                fielded.add(target)
    query = one(fielded & set(mapped), "the direction query, handed the map's address and a field of the object")
    level = one(mapped[query], "the map's address the direction query is handed")
    rect = one({target for target, held in mapped.items() if target != query and held == {level}},
               "the camera's rect, the other callee handed the map's address")
    sequence = one({target for short, _name, _entry, target, state in calls if short == "voice"
                    and flow.argument(state, 1) == flow.lit(1)
                    and all(part[0] == "lit" for part in flow.alternatives(flow.argument(state, 0)))},
                   "the sequence player, handed a number and a repeat of 1")
    named = collections.defaultdict(set)
    for (name, entry), short in census.classes.items():
        for value in linked.units[name].flow(entry).loads.values():
            named[short] |= {part[1:3] for part in flow.alternatives(value) if part[0] == "at" and exe.img.holds(part[2])}
    hero = one({at for kind, at in named["voice"] if kind == "w"}, "the hero, the word the voice routine loads by name")
    others = {at for short, held in named.items() if short != "voice" for kind, at in held if kind == "w"} - {hero}
    controlled = one(others, "the creature Abe controls, the other word loaded by name") if others else None
    sequences = {}
    for _short, _name, _entry, target, state in calls:
        if target == sequence:
            for part in flow.leaves(flow.argument(state, 2)):
                if part[0] == "at" and part[1] in ("b", "bu") and exe.img.holds(part[2]):
                    held = exe.img.data[exe.img.offset(part[2])]
                    for number in flow.alternatives(flow.argument(state, 0)):
                        sequences[number[1]] = held - 256 if part[1] == "b" and held > 127 else held
    rows = {short: [(row.volume, row.pitch_min, row.pitch_max) for row in table.rows]
            for short, table in census.tables.items()}
    copies = {(name, base): short for short, table in census.tables.items() for name, base in table.copies}
    recorded = {**{at: role for at, (role, _handed) in found.routines.items()}, sequence: "seq"}
    cases = {}
    for (name, entry), short in census.classes.items():
        unit, made = linked.units[name], linked.units[name].flow(entry)
        word = census.tables[short].routines[name, entry]
        for value in made.loads.values():
            for part in flow.alternatives(value):
                at = part[2] if part[0] == "tab" and part[1] == "w" and word in sound._arguments(part[3]) else None
                for count in itertools.count():
                    if at is None or not unit.holds(at) or not made.start <= unit.word(at) <= made.end:
                        if count:
                            cases[name, entry] = max(cases.get((name, entry), 0), count)
                        break
                    at += 4
    return Found(census, rows, copies, recorded, query, rect, level, hero, controlled, sequences, cases)


def played(found, executable_data=None):
    """the volumes the voice routine plays each sequence at, by the
    sequence's number, read off each way to its calls of the sequence
    player in the executable of the bytes given or the census's: the
    louder and the softer of its left side, which the runs hold to full
    scale and half and to both sides"""
    census, held = found.census, collections.defaultdict(set)
    player = next(at for at, role in found.recorded.items() if role == "seq")
    for (name, entry), short in sorted(census.classes.items()):
        if short != "voice":
            continue
        unit = census.linked.units[name]
        if name == "EXE" and executable_data:
            unit = Unit(name, Image(executable_data))
        made = unit.flow(entry)
        for site, (target, _state) in sorted(made.calls.items()):
            ways = flow.ways(unit, made, site) if target == player else []
            if ways is None:
                raise RuntimeError(f"{name}: the ways to the sequence player at {site:#x} pass {flow.WAYS} walks")
            for state in ways:
                number, left = flow.argument(state, 0), flow.argument(state, 2)
                if number[0] != "lit" or left[0] != "lit":
                    raise RuntimeError(f"{name}: a way to the sequence player at {site:#x} plays "
                                       f"{flow.text(number)} at {flow.text(left)}, where the model plays a "
                                       "sequence by its number at a number")
                held[number[1]].add(s16(left[1]))
    return {number: (max(volumes), min(volumes)) for number, volumes in sorted(held.items())}


class Console:
    """a class's routine in a machine with the code it is loaded beside:
    the players, the game's calls for an effect and the sequence player
    recorded as they are called, the direction query answered with the
    camera's own screen and the camera's rect with nothing, and everything
    else run as the disc's code"""
    def __init__(self, found, unit, executable_data=None):
        self.found, self.unit, self.events = found, unit, []
        self.m = m = r3000.Machine()
        chain = []
        while unit is not None:
            chain.insert(0, unit)
            unit = unit.under
        for held in chain:
            data = executable_data if held.name == "EXE" and executable_data else held.img.data
            m.load(held.img.load, data[held.img.head:])
        for at, role in found.recorded.items():
            m.stubs[at] = self._recorder(role)
        m.stubs[found.query] = lambda m: 0
        m.stubs[found.rect] = lambda m: 0
        self.snapshot = bytes(m.mem)

    def _recorder(self, role):
        def stub(m):
            args = [m.r[4 + k] for k in range(4)]
            if role in ("stereo", "note"):
                args.append(m.r32(m.r[29] + 16))
            self.events.append((role, args))
            return 1
        return stub

    def run(self, entry, handed, call, cursor, game_key):
        """the events of a run of the routine at entry and the dice's cursor after"""
        m, found, layout = self.m, self.found, LAYOUTS[game_key]
        m.mem[:] = self.snapshot
        m.w8(found.census.code.cursor, cursor)
        self.events = []
        if call.scale is not None:
            m.w32(OBJECT + layout["scale"], call.scale)
            if "speed" in layout:
                m.w32(OBJECT + layout["speed"], call.speed[0] & 0xFFFFFFFF)
                m.w32(OBJECT + layout["speed"] + 4, call.speed[1] & 0xFFFFFFFF)
                m.w16(OBJECT + layout["steps"], call.steps & 0xFFFF)
                m.w32(OBJECT + layout["invisible"], 0xFFFFFFFF if call.invisible else 0)
        thing = OBJECT if call.scale is not None else 0
        m.w32(found.hero, thing if call.hero else OTHER)
        m.w16(found.level, call.level)
        if found.controlled is not None:
            m.w32(found.controlled, thing if call.controlled else OTHER)
        given = {"word": call.word, "volume": call.volume, "pitch": call.pitch, "object": thing,
                 "direction": call.direction}
        args = [given[what] for what in handed]
        for k, value in enumerate(args[4:]):
            m.w32(r3000.STACK + 16 + 4 * k, value & 0xFFFFFFFF)
        m.call(entry, *args[:4], limit=LIMIT)
        return self.events, m.r8(found.census.code.cursor)


def said(found, name, events, width):
    """events as the model says calls: a player's row by its class and place"""
    out = []
    for role, args in events:
        sx = [s16(a) for a in args]
        if role in ("mono", "stereo"):
            row = args[0]
            where = next(((short, (row - base) // width) for (unit, base), short in found.copies.items()
                          if unit in ("EXE", name) and base <= row < base + width * len(found.rows[short])
                          and not (row - base) % width), (hex(row), None))
            out.append((role, *where, *sx[1:]))
        elif role == "seq":
            out.append(("seq", *sx))
        elif role == "plain":
            out.append(("plain", args[0] & 0xFF, sx[1], s32(args[2])))
        else:
            out.append((role, *sx))
    return out


def inputs(game_key, short, handed, found):
    """the calls a routine is run on: both scales, one neither, and none
    where some call hands it none, the volumes and pitches it takes, the
    direction both ways where it takes one, the hero and not where it loads
    the hero, the creature Abe controls and not where it loads that, the
    speeds, step counts and invisibility its game's objects hold, and for
    the voices and the movement the levels the model tests at every one of
    those and every level at whole scale"""
    scales = [FULL, HALF, ODD] + ([None] if short in NONE[game_key] else [])
    volumes = VOLUMES if "volume" in handed else (0,)
    pitches = PITCHES if "pitch" in handed else (0,)
    heroes = (False, True) if short in ("voice", "move") else (False,)
    directions = (1, 0) if "direction" in handed else (1,)
    controls = (False, True) if found.controlled is not None and short == "paramite" else (False,)
    more = [{}]
    if "speed" in LAYOUTS[game_key]:
        if short == "sligmove":
            more = [{"speed": speed} for speed in SPEEDS]
        elif short == "glukstep":
            more = [{"steps": steps} for steps in STEPS]
        elif short == "move":
            more = [{"invisible": False}, {"invisible": True}]
    levels = sorted({0, *classes.LAUGHS[game_key], *classes.KNOCKED[game_key]}) if short in ("voice", "move") else (0,)
    for scale, level, hero, control, volume, pitch, direction, extra in itertools.product(
            scales, levels, heroes, controls, volumes, pitches, directions, more):
        if hero and scale is None:
            continue
        yield Call(0, volume, pitch, scale, hero, control, level, direction=direction, **extra)
    if short in ("voice", "move"):
        for level, hero in itertools.product(range(1, max(found.census.linked.game["level_short"]) + 1),
                                             (False, True)):
            yield Call(0, 0, 0, FULL, hero, False, level)


def verify(found, game_key, wanted=None, executable_data=None, heard=None):
    """{a class: (runs, rolls, sequences, its first difference or None)},
    the model told the volumes the executable's voice routine plays each
    sequence at, those `heard` or read off it; a word the model answers
    with nothing below the one `classes.UNSET` names is a difference, as is
    a class with no run"""
    census, width = found.census, found.census.code.width
    dice = bytes(census.linked.exe.img.data[census.linked.exe.img.offset(census.code.dice):][:256])
    heard = played(found, executable_data) if heard is None else heard
    out = {}
    for short, handed in census.handing.items():
        if wanted and short not in wanted:
            continue
        table = census.tables[short]
        runs = rolls = sequences = 0
        first = None
        for name, entry in sorted(table.routines):
            unit = census.linked.units[name]
            console = Console(found, unit, executable_data)
            words = range(max(len(found.rows[short]), found.cases.get((name, entry), 0) + 2))
            for word in words:
                for call in inputs(game_key, short, handed, found):
                    call = call._replace(word=word)
                    rolled = _rolls(game_key, short, call, found, dice, heard)
                    places = range(256) if rolled and call.scale == FULL and not call.volume else CURSORS
                    for cursor in places:
                        events, after = console.run(entry, handed, call, cursor, game_key)
                        want = _model(game_key, short, call, found, dice, cursor, heard)
                        if want is None:
                            if word & 0xFF < classes.UNSET.get(game_key, {}).get(short, 256) and first is None:
                                first = dict(unit=name, entry=hex(entry), word=word, call=call._asdict(), cursor=cursor,
                                             disc=(said(found, name, events, width), after), model=None)
                            continue
                        runs += 1
                        rolls += want[1] != cursor
                        got = said(found, name, events, width)
                        sequences += any(event[0] == "seq" for event in got)
                        if (got, after) != want and first is None:
                            first = dict(unit=name, entry=hex(entry), word=word, call=call._asdict(), cursor=cursor,
                                         disc=(got, after), model=want)
        out[short] = (runs, rolls, sequences, first if runs or first else {"runs": 0})
    return out


def _model(game_key, short, call, found, dice, cursor, heard):
    """the model's calls of a run with the dice's cursor after, or None"""
    world = voice.World(game_key, dice, cursor)
    held = classes.calls(game_key, short, call, found.rows, world, found.sequences, heard)
    return None if held is None else (held, world.cursor)


def _rolls(game_key, short, call, found, dice, heard):
    """whether the model rolls the dice for a call"""
    held = _model(game_key, short, call, found, dice, 0, heard)
    return held is not None and held[1] != 0


def based(game_key, image):
    """whether an image is one of the game's base discs, by its SHA-1"""
    return sha1_file(image) in {disc["sha1"] for disc in load_releases()[game_key]["base"]["discs"]}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--game", choices=sorted(GAMES), required=True)
    ap.add_argument("--disc", nargs="+", help="the game's disc images, both of Exoddus's "
                    "(default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    ap.add_argument("--table", nargs="+", metavar="CLASS", help="run these classes' routines alone")
    args = ap.parse_args(argv)
    env = GAMES[args.game]["env"]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    discs = [Disc(image) for image in images]
    try:
        found = code(Census(Linked.read(discs, args.game)))
    except RuntimeError as e:
        sys.exit(f"{args.game}: {e}")
    failed = False
    for k, disc in enumerate(discs):
        data = executable(disc)[1] if k else None
        try:
            heard = played(found, data)
        except RuntimeError as e:
            sys.exit(f"{args.game} executable {k + 1}: {e}")
        own = based(args.game, images[k])
        for number, (full, half) in heard.items():
            base = classes.PLAYED[args.game].get(number)
            if (full, half) != base and own:
                print(f"{args.game} executable {k + 1}: the voice routine plays sequence {number} at {full} and "
                      f"{half}, where PLAYED has " + (f"{base[0]} and {base[1]}" if base else "none") +
                      ": DIFFERS on a base disc", flush=True)
                failed = True
            elif (full, half) != base:
                print(f"{args.game} executable {k + 1}: the voice routine plays sequence {number} at {full} and "
                      f"{half}, " + (f"the base discs' at {base[0]} and {base[1]}" if base else
                                     "which the base discs' does not play"), flush=True)
        for short, (runs, rolls, sequences, first) in verify(found, args.game, args.table, data, heard).items():
            copies = len(found.census.tables[short].routines)
            verdict = "agrees" if first is None else f"DIFFERS first at {first}"
            print(f"{args.game} executable {k + 1} {short}: {copies} copies, {runs} runs, {rolls} rolled, "
                  f"{sequences} sequences: {verdict}", flush=True)
            failed |= first is not None
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
