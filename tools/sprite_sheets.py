#!/usr/bin/env python3
"""Hold the sprite sheets the site ships, and the table of their animations,
to the game's discs.

    python3 tools/sprite_sheets.py --game AO
    python3 tools/sprite_sheets.py --game AE --disc <disc 1> <disc 2>

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE, the latter holding
both of Exoddus's images. The builder cuts the sheets and writes their table
into a folder thrown away after, so the site is only read; it encodes them
with the release of oxipng the committed images are encoded with, and refuses
another. The two parts of the table that come of the map's data, where Abe
starts on a path and the links of its lines, are taken as the site has them.

Names each file that is not the site's byte for byte, and the parts of the
table that differ, and exits non-zero where there is one.
"""
import argparse
import json
import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from oddmap import image, records, sprites  # noqa: E402
from oddmap.disc import Disc  # noqa: E402
from oddmap.games import GAMES, game_setup  # noqa: E402
from oddmap.paths import SITE  # noqa: E402


def parts(table):
    """{the name of a part of a table: the part}, each animation and each sheet a part of its own"""
    return {f"{key} {name}".strip(): part for key, held in table.items()
            for name, part in (held.items() if isinstance(held, dict) else [("", held)])}


def differing(cut, site, table, sheets):
    """a line for the table and for each sheet of either folder that the two do not both hold byte for byte"""
    names = {path.name for root in (cut, site) for path in (root / sheets).iterdir()}
    for name in [table, *(f"{sheets}/{name}" for name in sorted(names))]:
        made, kept = ((root / name).read_bytes() if (root / name).is_file() else None for root in (cut, site))
        if made is None or kept is None:
            yield f"{name}: {'the site' if made is None else 'the discs'} alone"
        elif made != kept and name == table:
            made, kept = parts(json.loads(made)), parts(json.loads(kept))
            moved = [part for part in {**made, **kept} if made.get(part) != kept.get(part)]
            yield f"{name}: {', '.join(moved) or 'the order of its parts'}"
        elif made != kept:
            yield f"{name}: other bytes"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--game", choices=sorted(GAMES), required=True)
    ap.add_argument("--disc", nargs="+", help="the game's disc images, both of Exoddus's "
                    "(default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    args = ap.parse_args(argv)
    env = GAMES[args.game]["env"]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    image.ensure_oxipng()
    setup = game_setup(args.game)
    levels = sorted(records.archives([Disc(p) for p in images], setup).items())
    sheets, table = f"{setup['cams_dir']}/{sprites.SHEETS_DIR}", f"sprites_{args.game.lower()}.json"
    given = json.loads((SITE / table).read_text())
    with tempfile.TemporaryDirectory() as tmp:
        sprites.write_sprites(args.game, levels, Path(tmp), sheets, given.get("abe"), given.get("links"))
        off = list(differing(Path(tmp), SITE, table, sheets))
    if off:
        sys.exit("\n".join([*off, f"{args.game}: {len(off)} files are not what the discs give"]))
    print(f"{args.game}: the sheets and their table are what the discs give, byte for byte")


if __name__ == "__main__":
    main()
