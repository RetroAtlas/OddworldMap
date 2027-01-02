#!/usr/bin/env python3
"""Run an object on a disc's own code with nobody playing, and say what it
draws, what it asks the sound player for and what it makes, a tick at a time.

    python3 tools/object_run.py --game AE BA 1 TrainDoor                 # the first of a type a path places
    python3 tools/object_run.py --game AO E1 1 LightEffect --place 12    # one by its place among the path's objects
    python3 tools/object_run.py --game AE NE 4 SlapLock --at 180 120     # one stood with its corner there on its screen
    python3 tools/object_run.py --game AE BW 4 ColourfulMeter --set number_of_meter_bars=5     # one edited
    python3 tools/object_run.py --game AO F1 5 Bees --on 20 --ticks 200  # with a switch on, and for how long
    python3 tools/object_run.py --game AO E1 6 Scrab --abe -300 -140     # with Abe near enough to wake it

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE, the latter holding
both of Exoddus's images; the run is of the base discs' code alone. The
screen is the one whose camera lists the record, and by its corner --at stands
the record and --abe Abe. A tick has a line of its own where what it draws is
not what the tick before it drew, or where the object asks, makes or ends
anything: a picture by its animation, as the site names it or by its
resource's id and its ordinal there, and its frame, or by what it is, then its
layer, its colour, how it is blended and its corners on the screen; and a call
for a sound by the routine, as oddmap/soundcode.py names it, what it was handed
and the voice it is answered. The dice start from --seed, the object's place
unless it says otherwise, and --dice has every roll come to one number.
docs/ps1-objects.md has what a run does not show.
"""
import argparse
import os
import signal
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from oddmap import records, soundcode, world  # noqa: E402
from oddmap.disc import Disc  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.objects import TYPES  # noqa: E402
from oddmap.r3000 import Fault  # noqa: E402
from oddmap.schema import load_enum_labels  # noqa: E402

BLENDS = ("half of both", "added", "taken away", "a quarter added")     # the GPU's modes for what is half clear


def points(at):
    return " ".join(f"{x},{y}" for x, y in zip(at[::2], at[1::2]))


def told(p, names):
    """a picture in words"""
    what = p.kind
    if p.art:
        what = f"{names.get(p.art, [f'{p.art[0]} {p.art[1]}'])[0]} frame {p.frame}" + " mirrored" * p.flip
    elif p.cut:
        what = f"texels at {points(p.cut)}"
    colours = [p.rgb] if isinstance(p.rgb[0], int) else p.rgb
    return (f"{what}, layer {p.layer}, {' '.join(','.join(map(str, rgb)) for rgb in colours)}"
            f"{'' if p.blend is None else ', ' + BLENDS[p.blend]}, at {points(p.at)}")


def called(kinds, labels):
    """objects by the decomp's words for the types they store"""
    return [str(labels.get(kind, kind)) if kind else "an object of no type" for kind in kinds]


def heard(one, game_key):
    """a call for a sound in words: what it was handed, an object by no more"""
    handed = {**soundcode.CALLS[game_key], **soundcode.PLAYERS, **soundcode.SEQUENCED, **soundcode.HANDED[game_key]}
    told = (name if name == "object" else f"{name} {value}" for name, value in zip(handed.get(one.call, ()), one.handed))
    return f"asks {one.call}({', '.join(told)}) in {one.voice:#x}"


def lines(ticks, labels, names, game_key):
    """a run's lines, a tick's number ahead of the first of its own"""
    was = None
    for tick, got in enumerate(ticks, 1):
        out = [f"makes {name}" for name in called(got.made, labels)]
        out += [heard(one, game_key) for one in got.asked]
        if got.pictures != was:
            out += [told(p, names) for p in got.pictures] or ["draws nothing"]
        out += [f"ends {name}" for name in called(got.ended, labels)]
        was = got.pictures
        yield from (f"{tick if not k else '':>5}  {line}" for k, line in enumerate(out))


def setting(text):
    name, _, value = text.partition("=")
    try:
        return name, int(value, 0)
    except ValueError:
        raise argparse.ArgumentTypeError(f"{text} sets no field to a number") from None


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("level", help="the level's short name, as the map's links have it")
    ap.add_argument("path", type=int)
    ap.add_argument("type", help="the type of the record, by the name the map has for it")
    ap.add_argument("--game", choices=sorted(GAMES), required=True)
    ap.add_argument("--disc", nargs="+", help="the game's disc images, both of Exoddus's "
                    "(default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    ap.add_argument("--place", type=int, help="the object's place among its path's (default the type's first)")
    ap.add_argument("--ticks", type=int, default=60, help="how many ticks to run (default 60)")
    ap.add_argument("--set", nargs="+", type=setting, default=[], metavar="FIELD=VALUE",
                    help="fields the record is to have otherwise, by the names the map has for them")
    ap.add_argument("--at", nargs=2, type=int, metavar=("X", "Y"), help="where on its screen the record's corner is "
                    "to stand")
    ap.add_argument("--abe", nargs=2, type=int, metavar=("X", "Y"), help="where by its screen's corner Abe is to stand "
                    "(default far off the path)")
    ap.add_argument("--on", nargs="+", type=int, default=[], metavar="SWITCH", help="switches that are on")
    ap.add_argument("--seed", type=int, help="where in their table the dice start (default the object's place)")
    ap.add_argument("--dice", type=int, metavar="BYTE", help="what every roll is to come to")
    args = ap.parse_args(argv)
    env = GAMES[args.game]["env"]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    discs = [Disc(image) for image in images]
    there = [q for q in records.placed(discs, args.game, [args.type]) if (q.short, q.path) == (args.level, args.path)
             and args.place in (None, q.place)]
    if not there:
        sys.exit(f"{args.game}: {args.level} P{args.path} places no {args.type}"
                 + ("" if args.place is None else f" at {args.place}"))
    try:
        screen, placed = world.World.read(discs, args.game), there[0]
        corner = world.corner(screen.game, placed)
        abe = {"abe": tuple(a + b for a, b in zip(corner, args.abe))} if args.abe else {}
        screen.enter(placed, seed=placed.place if args.seed is None else args.seed, on=args.on, dice=args.dice, **abe)
        corner = dict(zip(("x1", "y1"), (a + b for a, b in zip(corner, args.at)))) if args.at else {}
        words = world.edited(screen.game, placed.words, **corner, **dict(args.set))
        labels = load_enum_labels(args.game, screen.game)[0][TYPES[args.game]]
        built = screen.build(args.type, placed, words)
        print(f"{args.level} P{args.path} #{placed.place} {args.type} builds "
              + (", ".join(called(built, labels)) or "nothing"))
        for line in lines((screen.tick() for _ in range(args.ticks)), labels, world.names(args.game), args.game):
            print(line)
        if screen.lacking:
            print(f"asked for and in no file its screen loads: {', '.join(screen.lacking)}")
    except (Fault, RuntimeError) as e:
        sys.exit(f"{args.game}: {e}")


if __name__ == "__main__":
    signal.signal(signal.SIGPIPE, signal.SIG_DFL)  # a listing piped to `head` ends there quietly
    main()
