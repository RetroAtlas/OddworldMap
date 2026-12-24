#!/usr/bin/env python3
"""List the animations a game's discs hold, of a file, of a resource or of
every one there is.

    python3 tools/disc_anims.py --game AE --file SLOG.BND             # those of a file, resource by resource
    python3 tools/disc_anims.py --game AE --file SLOG.BND --id 572    # those of one resource of it
    python3 tools/disc_anims.py --game AO --id 2001                   # those of a resource, whichever file holds it

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE, the latter holding
both of Exoddus's images. A resource's line names the levels whose archives
have it. An animation's gives its ordinal, which is what
tools/data/sprite_anims.json knows it by, then how far into the resource its
table lies, which is what the game's code knows it by, its frames and the
ticks each is held, the frame it loops from where it loops, and the names the
site has for it. Under it stands each frame that calls on its object as it
shows: the number of the function called, in the table the object gives its
animation, and the points that function is handed.
"""
import argparse
import os
import signal
import struct
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from oddmap import records, sprites  # noqa: E402
from oddmap.disc import Disc, parse_chunks  # noqa: E402
from oddmap.games import GAMES, game_setup  # noqa: E402


def resources(levels, file=None, rid=None):
    """{(a file, a resource's id, what it holds): the levels that have it so}, of the file or the id asked for"""
    out = defaultdict(list)
    for short, lvl in levels.items():
        for name in sorted(lvl.files):
            if name.endswith((".BAN", ".BND", ".CAM")) and file in (None, name):
                for (tag, held), data in parse_chunks(lvl.read(name)).items():
                    if tag == "Anim" and rid in (None, held):
                        out[name, held, data].append(short)
    return out


def named(game):
    """{(a file, None for a camera's, a resource's id, an ordinal): the names the site has for the animation}"""
    out = defaultdict(list)
    for name, spec in sprites.load_anim_table(game).items():
        out[spec.get("file"), spec.get("rid", spec.get("bg")), spec.get("anim", 0)].append(name)
    return out


def called(data, at, stop):
    """the functions a frame calls, each its number and the points it is handed, off the frame's record from `at` to
    `stop`: only the functions know how many they take, so the calls share alike what the record has"""
    own, count = struct.unpack_from("<hh", data, at + 4)
    handed = data[at + 8 + 4 * own:stop]
    size = len(handed) // max(count, 1)
    calls = [handed[k * size:(k + 1) * size] for k in range(count)]
    return [(struct.unpack_from("<I", call)[0], list(struct.iter_unpack("<hh", call[4:]))) for call in calls]


def counted(number, what):
    return f"{number} {what}{'' if number == 1 else 's'}"


def lines(data, names):
    """a resource's animations, a line each, with a line under it for each of its frames that calls a function"""
    _header, anims = sprites.walk(data)
    frames = sorted({at for anim in anims for at in anim["frames"]})
    stops = dict(zip(frames, [*frames[1:], anims[0]["off"]]))
    out = []
    for ordinal, anim in enumerate(anims):
        out.append(f"{ordinal:>4}  {anim['off']:#x} {anim['off']}  {counted(len(anim['frames']), 'frame')} of "
                   f"{counted(anim['fps'], 'tick')}" + (f", looping from {anim['loop_start']}" if anim["loop"] else "")
                   + "".join(f"  {name}" for name in names(ordinal)))
        for k, at in enumerate(anim["frames"]):
            out += [f"        frame {k}: function {number}, {' '.join(map(str, points))}"
                    for number, points in called(data, at, stops[at])]
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--game", choices=sorted(GAMES), required=True)
    ap.add_argument("--disc", nargs="+", help="the game's disc images, both of Exoddus's "
                    "(default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    ap.add_argument("--file", help="the file whose animations to list, by its name in the levels' archives")
    ap.add_argument("--id", type=int, help="the resource whose animations to list, by its id")
    args = ap.parse_args(argv)
    env = GAMES[args.game]["env"]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    levels = records.archives([Disc(image) for image in images], game_setup(args.game))
    found, known = resources(levels, args.file, args.id), named(args.game)
    if not found:
        asked = [str(part) for part in (args.file, args.id) if part is not None]
        sys.exit(f"{args.game}: no animation of {' '.join(asked)}")
    for (file, rid, data), shorts in found.items():
        print(f"{file} {rid}, of {', '.join(shorts)}")
        holder = None if file.endswith(".CAM") else file
        print("\n".join(lines(data, lambda ordinal: known.get((holder, rid, ordinal), ()))))


if __name__ == "__main__":
    signal.signal(signal.SIGPIPE, signal.SIG_DFL)  # a listing piped to `head` ends there quietly
    main()
