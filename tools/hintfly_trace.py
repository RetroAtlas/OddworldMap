#!/usr/bin/env python3
"""Print a run of the PlayStation's hint fly under the map's chant, off the
model in tools/oddmap/hintfly.py: what tests/unit/hintfly.test.js holds the
viewer's hint flies to.

    python3 tools/hintfly_trace.py 10 150 --chant 10 --shots 54,120
    python3 tools/hintfly_trace.py 5 200 --chant 10,70,95
    python3 tools/hintfly_trace.py 1 200 --chant 2 --seed 136
    python3 tools/hintfly_trace.py 5 300 --at 6,4 --shots 1,64,300
    python3 tools/hintfly_trace.py 23 260 --chant 10 --release jp
    python3 tools/hintfly_trace.py --fixture tests/fixtures/hintfly-runs.json

A message id and a count of ticks, then: --chant, the ticks the chant flips
on, rising from 2, the first the map can hear one on; --shots, the ticks to
print every sprite's corner at, about the hint's point and in fly order;
--seed, the byte both dice cursors start from (default 37, where the overlays
start the flies'); --at, the hint's point on its screen (default 180,120,
and --at=-6,4 for one left of its screen's corner). The tables are the ones
the viewer ships for the base game, or with --release for the release of that
code, or a disc's own with --disc, read off the first overlay holding them or
the one --overlay names, the numbers it spells by off its code.

The chant is the map's, not the console's: a hint with no message hears none,
and one that has spelled every word of its message lets go by itself as the
last word's hold ends and is heard again once the swarm is at rest, where the
console's goes on for as long as Abe chants.

Prints JSON: the message; `line`, the object's state and its count of flies by
the ticks each lasts; `words`, each word with the tick it forms on; `sum`,
folded over every corner of every tick; `rolls`, folded over both dice cursors
after every tick; `own` and `dice`, where the two cursors end; `shots`; and
`sounds`, under the word the flies' sound goes by, every asking of it: its
tick, the volume the engine's player is handed and, where the player changes
its voice's pitch, the pitch.

--fixture takes no message and writes the runs the viewer's port is held to
into the file named: each by what it is for and what it is run under, a hint
with no message, a release's tables and a number of the base's changed among
them, with its words by the tick each forms on.
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import fixture, hintfly  # noqa: E402
from oddmap.disc import Disc  # noqa: E402
from oddmap.exe import Image, executable  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.paths import SITE  # noqa: E402
from oddmap.sound import load_effects  # noqa: E402
from oddmap.sprites import read_dice  # noqa: E402


def committed(release=None):
    """the tables the viewer ships for the base game, or for a release over it"""
    dice = json.loads((SITE / "sprites_ao.json").read_text())["dice"]
    messages = json.loads((SITE / "messages_ao.json").read_text())
    if release:
        overlay = json.loads((SITE / f"release_ao_{release}.json").read_text())
        dice, messages = overlay.get("dice", dice), {**messages, **overlay.get("messages", {})}
    return hintfly.Tables(dice, [bytes.fromhex(dots) for dots in messages["alphabet"]], messages["hintfly"],
                          hintfly.BASE_SPELLING._replace(**messages.get("spelling", {})))


# the runs the port is held to: what a run is for, its message, none for a hint with none, its ticks, the ticks
# its chant flips on, the ticks its corners are read at, its seed, the hint's point on its screen, and the
# release whose tables it spells by or the numbers it spells the base's by
RUNS = (
    ("a swarm at rest", 5, 300, (), (1, 64, 300), 37, (180, 120), None),
    ("a swarm at rest by its screen's corner", 5, 300, (), (1, 64, 300), 37, (6, 4), None),
    ("DROP IN, spelled a word at a time", 10, 150, (10,), (54, 120), 37, (180, 120), None),
    ("DROP IN, three times round", 10, 400, (10,), (), 37, (180, 120), None),
    ("YOU CAN HOIST WHERE YOU SEE FALLING DEBRIS, twice", 14, 900, (5,), (), 37, (180, 120), None),
    ("a chant that breaks", 5, 220, (10, 70), (60, 75, 110), 37, (180, 120), None),
    ("a chant that comes back", 5, 200, (10, 70, 95), (), 37, (180, 120), None),
    ("flies a pixel short across", 29, 150, (10,), (), 37, (180, 120), None),
    ("flies a pixel short down", 1, 200, (2,), (), 136, (180, 120), None),
    ("a chant that breaks on the tick its message is spelled", 10, 220, (10, 122, 130), (), 37, (180, 120), None),
    ("a hint with no message", None, 100, (10,), (), 37, (180, 120), None),
    ("a release's own numbers", 23, 260, (10,), (60, 155), 37, (180, 120), "jp"),
    ("a number a release leaves alone", 10, 200, (10,), (), 37, (180, 120), {"hold": 75}),
)


def effect():
    """the word the flies' sound goes by, the decomp's for the effect the
    engine numbers it"""
    return load_effects("AO", GAMES["AO"])["SoundEffect"][hintfly.SOUND].name


def trace(tables, message, ticks, flips=(), shots=(), seed=37, at=(180, 120)):
    """a run of the model under the map's chant, as the JSON's object"""
    world = hintfly.World(tables, seed, seed)
    model = hintfly.HintFly(world, at[0], at[1], message)
    words = model.message.split(" ") if model.message else []
    spelled, begun, line, total, rolls, shot, asked = False, 0, [], 0, 0, {}, []
    for frame in range(1, ticks + 1):
        world.frame, world.sounds = frame, []
        held = bool(words) and sum(flip <= frame for flip in flips) % 2 == 1
        if (held and model.state == hintfly.HOLD and model.timer < frame
                and len(model.words) - begun >= len(words)):
            spelled = True
        world.chant = held and not spelled
        model.update()
        if model.state == hintfly.IDLE:
            spelled, begun = False, len(model.words)
        key = f"{model.state}:{model.count}"
        if line and line[-1][0] == key:
            line[-1][1] += 1
        else:
            line.append([key, 1])
        corners = [(x - at[0], y - at[1]) for x, y in model.sprites()]
        for i, (x, y) in enumerate(corners):
            total = (total * 31 + (x & 0xFFFF) * 7 + (y & 0xFFFF) + i) & 0xFFFFFFFF
        rolls = (rolls * 31 + world.own * 256 + world.dice) & 0xFFFFFFFF
        if frame in shots:
            shot[frame] = " ".join(f"{x},{y}" for x, y in corners)
        for sound in world.sounds:
            asked.append(f"{frame}:{sound.volume}" + ("" if sound.pitch is None else f":{sound.pitch}"))
    return {"message": model.message, "line": " ".join(f"{key}x{n}" for key, n in line),
            "words": [[frame, word] for frame, word in model.words], "sum": total, "rolls": rolls,
            "own": world.own, "dice": world.dice, "shots": shot, "sounds": {effect(): " ".join(asked)} if asked else {}}


def port_runs():
    """the runs the viewer's port is held to: each of RUNS by what it is run
    under and what the model makes of it, its words by the tick each forms on"""
    runs = []
    for why, message, ticks, flips, shots, seed, at, by in RUNS:
        tables = committed(by if isinstance(by, str) else None)
        if isinstance(by, dict):
            tables = tables._replace(spelling=tables.spelling._replace(**by))
        if message is None:
            tables = tables._replace(messages=[""])
        got = trace(tables, message or 0, ticks, flips, shots, seed, at)
        runs.append({"for": why, "message": message, "ticks": ticks, "flips": list(flips), "seed": seed,
                     "at": list(at), "by": by, "line": got["line"], "words": [frame for frame, _ in got["words"]],
                     "shots": got["shots"], "sum": got["sum"], "rolls": got["rolls"], "own": got["own"],
                     "dice": got["dice"], "sounds": got["sounds"]})
    return {"runs": runs}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("message", type=int, nargs="?")
    ap.add_argument("ticks", type=int, nargs="?")
    ap.add_argument("--chant", default="")
    ap.add_argument("--shots", default="")
    ap.add_argument("--seed", type=int, default=37)
    ap.add_argument("--at", default="180,120")
    ap.add_argument("--release", help="the code of an Oddysee release to take the viewer's tables for")
    ap.add_argument("--disc", help="an Oddysee disc image to read the tables off, in place of the viewer's")
    ap.add_argument("--overlay", help="with --disc, the overlay to read them off")
    ap.add_argument("--fixture", metavar="FILE", help="write the runs the viewer's port is held to")
    args = ap.parse_args(argv)
    if args.fixture:
        fixture.write(args.fixture, port_runs())
        print(f"the port's runs -> {args.fixture}")
        return
    if args.message is None or args.ticks is None:
        ap.error("a message's id and a count of ticks")

    def numbers(option):
        try:
            return [int(v) for v in getattr(args, option).split(",") if v]
        except ValueError:
            ap.error(f"--{option} takes whole numbers between commas")

    flips, shots, at = numbers("chant"), numbers("shots"), numbers("at")
    if args.ticks < 1:
        ap.error("ticks is at least one")
    if flips != sorted(set(flips)) or flips and flips[0] < 2:
        ap.error("--chant takes ticks that rise from 2, the first tick the map can hear a chant on")
    if any(not 1 <= tick <= args.ticks for tick in shots):
        ap.error("--shots takes ticks of the run")
    if not 0 <= args.seed <= 255:
        ap.error("--seed is a byte")
    if len(at) != 2 or any(abs(v) > 0x4000 for v in at):
        ap.error("--at takes a point as x,y, of a screen or near one")
    if args.overlay and not args.disc:
        ap.error("--overlay names an overlay of the disc --disc gives")
    if args.release and args.disc:
        ap.error("--release and --disc each name the tables")
    if args.release and not (SITE / f"release_ao_{args.release}.json").is_file():
        ap.error(f"the viewer ships no Oddysee release {args.release}")
    try:
        if args.disc:
            disc = Disc(args.disc)
            blobs, base = hintfly.overlays(disc)
            ovl = args.overlay or next(iter(blobs), None)
            if ovl not in blobs:
                sys.exit(f"no hint fly in {ovl or 'any overlay the paths load'}")
            code = hintfly.code(blobs[ovl], base, Image(executable(disc)[1]))
            numbers = hintfly.spelling(blobs[ovl], base, code)
            tables = hintfly.tables(read_dice(disc), blobs[ovl], base, numbers)
        else:
            tables = committed(args.release)
        if not 0 <= args.message < len(tables.messages):
            sys.exit(f"there is no message {args.message}")
        out = trace(tables, args.message, args.ticks, flips, shots, args.seed, at)
    except (RuntimeError, ValueError) as e:
        sys.exit(str(e))
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
