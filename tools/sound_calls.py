#!/usr/bin/env python3
"""Read off a game's discs every call its code makes for a sound effect, and
write the table of them: tools/data/sound_calls_ao.json or
tools/data/sound_calls_ae.json.

    python3 tools/sound_calls.py --game AO
    python3 tools/sound_calls.py --game AE --disc <disc 1> <disc 2>
    python3 tools/sound_calls.py --game AO --out /tmp/calls       # write there, to compare with the committed table
    python3 tools/sound_calls.py --game AE --where UXB RedTick    # where the calls of an object or an effect lie
    python3 tools/sound_calls.py --game AO --where voice          # where the calls of a class's routine lie

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE, the latter holding
both of Exoddus's images. The routines that play an effect are found in the
executable by their shape, from the table of effects down, and every call to
them is read in the executable and in each overlay a path's record names,
and so is every call to the routine of a class's table, which hands a player
a row of its class's own: what the call is handed, as far as compiled code
says it, the dice its routine takes on the way to it, and the object the
routine belongs to. A call is told apart by the words of its routine and its
place in them, so a routine many overlays link is one row. docs/sound.md has
what a row holds and what it does not.

--where prints, for each row an object owns, that names an effect or that
calls a class's routine, every place the call lies at: the unit, the
routine's address and the call's.
"""
import argparse
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap.disc import Disc  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.objects import Linked  # noqa: E402
from oddmap.soundcalls import Census, written  # noqa: E402


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--game", choices=sorted(GAMES), required=True)
    ap.add_argument("--disc", nargs="+", help="the game's disc images, both of Exoddus's "
                    "(default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    ap.add_argument("--out", type=Path, default=HERE / "data", help="the directory to write the table in "
                    "(default tools/data)")
    ap.add_argument("--where", nargs="+", metavar="WORD", help="print where the calls of these objects or "
                    "effects lie, and write nothing")
    args = ap.parse_args(argv)
    env = GAMES[args.game]["env"]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    try:
        census = Census(Linked.read([Disc(image) for image in images], args.game))
        table = census.table()
    except RuntimeError as e:
        sys.exit(f"{args.game}: {e}")
    calls = table["calls"]
    if args.where:
        for row, places in census.where(args.where):
            print(", ".join(row["owners"]) or "no object", row["routine"], row.get("effect", row.get("row", "")),
                  f"{row['function']}+{row['at']}")
            for name, entry, site in places:
                print(f"    {name} {entry:#x} {site:#x}")
        return
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / GAMES[args.game]["sound_calls_file"]).write_text(written(table))
    print(f"{args.game}: {sum(census.counted.values())} calls in {len(census.counted)} units, "
          f"{len(calls)} told apart in {len({row['function'] for row in calls})} routines; "
          f"{sum(bool(row['owners']) for row in calls)} belong to an object")


if __name__ == "__main__":
    main()
