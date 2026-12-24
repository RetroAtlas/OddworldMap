#!/usr/bin/env python3
r"""List the code of a game's discs, its executable's and every overlay's a path
loads, and what it says of an object.

    python3 tools/disc_code.py --game AE --routine EXE 0x8004f7fc        # the routine that holds an address
    python3 tools/disc_code.py --game AE --routine EXE 0x80018fdc --calls    # its calls, with what each is handed
    python3 tools/disc_code.py --game AO --shape 53503ac28051@292        # a routine by its shape, and where it stands
    python3 tools/disc_code.py --game AE --range EXE 0x8004f7fc 0x8004f83c   # the code from an address up to another
    python3 tools/disc_code.py --game AE --reaches EXE 0x8004f7fc        # what calls an address, names it or holds it
    python3 tools/disc_code.py --game AO --find 'sh \w+, 192\(' --in D1.OVL    # the instructions a pattern finds
    python3 tools/disc_code.py --game AE --words PV.OVL 0x800d81cc 8     # words, --halves or --bytes from an address
    python3 tools/disc_code.py --game AO --factory R1 15 UXB --calls     # a type's factory on a path, what it makes
    python3 tools/disc_code.py --game AO --table EXE 0x80014efc          # an object's table of virtual functions
    python3 tools/disc_code.py --game AO --motions D1.OVL 0x800b4644     # the table of its motions, by number
    python3 tools/disc_code.py --game AO --copies D1.OVL 0x800b4644      # where a routine stands in every overlay

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE, the latter holding
both of Exoddus's images. A unit is EXE or an overlay by its file's name. A
line gives an instruction's address, how far into its routine it lies, `>`
where another line branches to it or `*` where it was asked for, the
instruction, and the address it completes with any text there. A shape is
what tools/data/sound_calls_*.json names a routine by, its own words wherever
it is linked, and with @ and a number the place that far into it.
docs/ps1-listing.md has what a listing does not say of itself.
"""
import argparse
import os
import re
import signal
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from oddmap import listing, objectcode  # noqa: E402
from oddmap.disc import Disc  # noqa: E402
from oddmap.games import GAMES  # noqa: E402

PLACE = re.compile(r"([0-9a-f]{12})(?:[@+](\d+))?")


def number(text):
    try:
        return int(text, 0)
    except ValueError:
        raise RuntimeError(f"{text} is no address or number") from None


def said(code, args):
    """the lines that answer what is asked of a game's code"""
    def listed(unit, start, stop, asked=()):
        body = listing.calls(unit, start, asked) if args.calls else listing.lines(unit, start, stop, asked, start)
        return [listing.head(unit, start, stop), *body]

    if args.routine:
        name, *addresses = args.routine
        addresses = [number(text) for text in addresses]
        unit = code.unit(name, *addresses)
        spans = dict.fromkeys(listing.routine(unit, addr) for addr in addresses)
        return [line for start, stop in spans for line in listed(unit, start, stop, set(addresses) - {start})]
    if args.shape:
        given = PLACE.fullmatch(args.shape)
        if not given:
            raise RuntimeError(f"{args.shape} is no shape: twelve characters, and @ and a number for a place")
        places, within = listing.standing(code, given.group(1)), [code.unit(name) for name in args.within or ()]
        unit, start = next((place for place in places if place[0] in within), places[0])
        return [listing.stands(given.group(1), places),
                *listed(unit, start, unit.end(start) + 8, {start + int(given.group(2))} if given.group(2) else ())]
    if args.range:
        name, start, stop = args.range[0], *(number(text) & ~3 for text in args.range[1:])
        if stop <= start:
            raise RuntimeError(f"{stop:#x} is not past {start:#x}")
        unit = code.unit(name, start, stop - 1)
        return [listing.head(unit, start, stop), *listing.lines(unit, start, stop)]
    if args.factory:
        short, path, kind = args.factory[0], number(args.factory[1]), args.factory[2]
        unit, start, makers = code.factory(short, path, kind)
        return [f"{short} path {path} loads {', '.join(code.paths[short, path])}",
                *listed(unit, *listing.routine(unit, start)), *objectcode.made(code, makers)]
    if args.copies:
        addresses = [number(text) for text in args.copies[1:]]
        unit = code.unit(args.copies[0], *addresses)
        return list(dict.fromkeys(objectcode.copies(code, unit, addr) for addr in addresses))
    if args.table:
        addr = number(args.table[1])
        return objectcode.virtual(code.unit(args.table[0], addr), addr)
    if args.motions:
        addr = number(args.motions[1])
        return objectcode.motions(code, code.unit(args.motions[0], addr), addr)
    if args.reaches:
        addr = number(args.reaches[1])
        return listing.reaches(code, code.unit(args.reaches[0], addr), addr) or [
            "no call, jump, branch, word or completed address reaches it"]
    if args.find:
        units = [code.unit(name) for name in args.within or code.units]
        try:
            return listing.find(units, re.compile(args.find)) or ["nothing found"]
        except re.error as e:
            raise RuntimeError(f"{args.find} is no pattern: {e}") from None
    kind = next(kind for kind in listing.SIZES if getattr(args, kind))
    name, addr, count = getattr(args, kind)[0], *map(number, getattr(args, kind)[1:])
    if count < 1:
        raise RuntimeError(f"{count} is no number of {kind}")
    return listing.values(code.unit(name, addr, addr + listing.SIZES[kind][0] * count - 1), addr, count, kind)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--game", choices=sorted(GAMES), required=True)
    ap.add_argument("--disc", nargs="+", help="the game's disc images, both of Exoddus's "
                    "(default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    mode = ap.add_mutually_exclusive_group(required=True)
    mode.add_argument("--routine", nargs="+", metavar=("UNIT", "ADDRESS"), help="list the routine that holds each "
                      "address")
    mode.add_argument("--shape", metavar="SHAPE[@PLACE]", help="list the routine of a shape, as --in's unit links it "
                      "or the first that does, and where every unit has it")
    mode.add_argument("--range", nargs=3, metavar=("UNIT", "FROM", "TO"), help="list the code from an address up to "
                      "another")
    mode.add_argument("--reaches", nargs=2, metavar=("UNIT", "ADDRESS"), help="print every call, jump and branch to an "
                      "address, every instruction that completes it and every word that holds it, in each unit that "
                      "can mean it, and the types of record it is the factory of")
    mode.add_argument("--find", metavar="PATTERN", help="print the instructions a regular expression finds, in --in's "
                      "units or in every one, those of a routine many units link once where they read the same; a "
                      "number an overlay loads reads as 0x68d4 there, where --calls has 26836")
    for kind in listing.SIZES:
        mode.add_argument(f"--{kind}", nargs=3, metavar=("UNIT", "ADDRESS", "COUNT"), help=f"print the {kind} from an "
                          "address on")
    mode.add_argument("--factory", nargs=3, metavar=("LEVEL", "PATH", "TYPE"), help="list the routine that a path "
                      "builds a type of record's object by, the type by its name or its number, and print what makes "
                      "the object and its table of virtual functions")
    mode.add_argument("--table", nargs=2, metavar=("UNIT", "ADDRESS"), help="print the table of virtual functions at "
                      "an address, or each that names the routine that holds it, by name where it is an object's")
    mode.add_argument("--motions", nargs=2, metavar=("UNIT", "ADDRESS"), help="print the tables of an object's own "
                      "routines, its motions or its brains, that hold an address, name the routine that does or are "
                      "picked from by it, as the object's update does")
    mode.add_argument("--copies", nargs="+", metavar=("UNIT", "ADDRESS"), help="print where the routine that holds "
                      "each address stands, and the overlays that have none; a unit's first routine is asked for by "
                      "the address it begins at")
    ap.add_argument("--calls", action="store_true", help="with --routine, --shape or --factory, its calls alone, each "
                    "with the arguments that compiled code says it is handed")
    ap.add_argument("--in", dest="within", nargs="+", metavar="UNIT", help="the units --find looks in, or the "
                    "one --shape lists")
    args = ap.parse_args(argv)
    if args.calls and not (args.routine or args.shape or args.factory):
        ap.error("--calls is of --routine, --shape or --factory")
    if args.within and not (args.find or args.shape):
        ap.error("--in is of --find or --shape")
    for name in ("routine", "copies"):
        if getattr(args, name) and not getattr(args, name)[1:]:
            ap.error(f"--{name} takes a unit and an address in it")
    env = GAMES[args.game]["env"]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    try:
        lines = said(listing.Code.read([Disc(image) for image in images], args.game), args)
    except RuntimeError as e:
        sys.exit(f"{args.game}: {e}")
    print("\n".join(lines))


if __name__ == "__main__":
    signal.signal(signal.SIGPIPE, signal.SIG_DFL)  # a listing piped to `head` ends there quietly
    main()
