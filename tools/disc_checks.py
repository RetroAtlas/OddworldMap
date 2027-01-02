#!/usr/bin/env python3
"""Run every check that reads a disc over the discs a folder holds, and say
what each made of them.

    python3 tools/disc_checks.py ~/discs
    python3 tools/disc_checks.py ~/discs --releases --jobs 3
    python3 tools/disc_checks.py ~/discs --check voice reverb --game AO --set base eu
    python3 tools/disc_checks.py ~/discs --releases --record --logs /tmp/checks
    python3 tools/disc_checks.py ~/discs --quick --jobs 8
    python3 tools/disc_checks.py --stale

A folder of disc images, each found by its SHA-1 whatever it is named, as
tools/data/releases.json lists them: the base discs of both games, and with
--releases every release of them the folder holds. --game, --set and --check
narrow what runs, a set being `base` or a release's code. Each check is its
own tool run as by hand, --jobs of them at a time and one that spreads itself
over the cores alone, and --logs keeps what each printed, a file a check and
a set of discs.

The checks are the ones that run a disc's own routines beside the models of
them, tools/*_verify.py, over every set of discs, and over the base discs the
one that holds what the map draws of an object to what the discs' code draws
of it, and those that make again what the site keeps: the census of the calls
a game's code makes for a sound, the emit of its sound and its sprite sheets,
each to give the committed files, byte for byte.

Prints a line a check and a set of discs, the set by its discs' Redump
entries: `agrees`, or `differs` where the table below says a check differs
by design and it does so in the words the table gives, with the seconds it
took. Anything else is told with the last lines the check printed, and the
run exits non-zero: a check that fails, one that will not start, and one that
agrees where the table has it differ.

--quick runs each that runs a disc's code over the base discs by its cheapest
real path, one overlay, table, bank or sequence, which says in a minute or
two that a check still starts on a disc and little of what it holds; a
quick run is none to record.

--record writes what ran into tools/data/disc_checks.json, a line a check
and a set of discs: its verdict, the data it opened under tools/data and
public, and the digest of its sources, its tool's file, every module under
tools/ that imports reach from it and that data. A run of some checks or sets
replaces their lines alone. --stale takes no folder and names each check whose
sources are no longer the ones a line of the record was run on, which a change
to a model, to a finder or to the data leaves so until the check is run again.
"""
import argparse
import ast
import collections
import concurrent.futures
import functools
import hashlib
import itertools
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import fixture  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.paths import SITE  # noqa: E402
from oddmap.releases import find_discs, load_releases  # noqa: E402

RECORD = HERE / "data" / "disc_checks.json"
BASE = "base"                       # the set of discs the map is built from, among the codes of a game's releases
GAME, DISCS, OUT = "<game>", "<discs>", "<out>"    # what a check's arguments take of the set of discs it runs on

# a check: its name, tool, games and arguments, whether it runs on the base discs alone, and whether it takes every core
Check = collections.namedtuple("Check", "name tool games argv base wide")
VERIFY = ("--game", GAME, "--disc", DISCS)
CHECKS = (
    Check("hintfly", "hintfly_verify.py", ("AO",), ("--disc", DISCS), False, True),
    Check("fallingitem", "fallingitem_verify.py", ("AO", "AE"), VERIFY, False, False),
    Check("well", "well_verify.py", ("AO", "AE"), VERIFY, False, True),
    Check("lcd", "lcd_verify.py", ("AO", "AE"), VERIFY, False, True),
    Check("flight", "flight_verify.py", ("AO", "AE"), VERIFY, False, False),
    Check("voice", "voice_verify.py", ("AO", "AE"), VERIFY, False, True),
    Check("reverb", "reverb_verify.py", ("AO", "AE"), VERIFY, False, False),
    Check("classes", "class_verify.py", ("AO", "AE"), VERIFY, False, False),
    Check("sequencer", "sequencer_verify.py", ("AO", "AE"), VERIFY, False, True),
    Check("objects", "object_verify.py", ("AO", "AE"), VERIFY, True, True),
    Check("census", "sound_calls.py", ("AO", "AE"), (*VERIFY, "--out", OUT), True, False),
    Check("emit", "build_map.py", ("AO", "AE"), (*VERIFY, "--emit-sound", "--out", OUT), True, False),
    Check("sheets", "sprite_sheets.py", ("AO", "AE"), VERIFY, True, False))

# what a check's arguments take besides for its cheapest real path, by game
QUICK = {
    "hintfly": {"AO": ("--overlay", "E1.OVL", "--message", "1", "--ticks", "20")},
    "fallingitem": {"AO": ("--overlay", "R1.OVL"), "AE": ("--overlay", "BR.OVL")},
    "well": {"AO": ("--overlay", "F1.OVL", "--ticks", "8"), "AE": ("--overlay", "MI.OVL", "--ticks", "8")},
    "lcd": {"AO": ("--overlay", "R1.OVL", "--ticks", "40"), "AE": ("--overlay", "MI.OVL", "--ticks", "40")},
    "flight": {"AO": ("--overlay", "R1.OVL", "--places", "1"), "AE": ("--overlay", "MI.OVL", "--places", "1")},
    "voice": {"AO": ("--bank", ""), "AE": ("--bank", "")},
    "reverb": {"AO": (), "AE": ()},
    "classes": {"AO": ("--table", "paramite"), "AE": ("--table", "glukstep")},
    "sequencer": {"AO": ("--sequence", "OOPS"), "AE": ("--sequence", "OOPS")},
    "objects": {"AO": ("--type", "BellHammer"), "AE": ("--type", "MeatSack")}}

# where a check differs by design: the last line it prints there, counting the lines that hold a text, and why
Differs = collections.namedtuple("Differs", "last each why")
MUTED = Differs(r"(3) runs differ from the model or would not run", "by hand: Differs: a muted channel",
                "an older build of the library keeps a channel's mute mask elsewhere, which three runs by hand "
                "that mute a channel show and no game does")
CODES = Differs(r"(\d+) of \1 overlays differ from the model or would not run", "the screen's cut",
                "the executable measures and cuts a message by codes of its own, which the model does not take")
DIFFER = {("sequencer", "AO", "us-r1"): MUTED, ("sequencer", "AO", "eu"): MUTED, ("sequencer", "AO", "jp"): MUTED,
          ("lcd", "AO", "jp"): CODES, ("lcd", "AE", "jp"): CODES._replace(each="is past the font's table")}

Cell = collections.namedtuple("Cell", "check game code redump images")
Ran = collections.namedtuple("Ran", "cell verdict seconds said data")

READ = ("tools/data/", "public/", "tools/objects.js")      # where what a check may open beside its own sources lies
NAMED = re.compile(r"\.[0-9a-f]{12}\.")    # in a file's name, the digest of its bytes, which the table naming it has
# run as each Python of a check starts, a pool's among them: a line to a file for each one it opens there
WATCH = """\
import os, sys
into, *under = os.environ["DISC_CHECKS_WATCH"].split(os.pathsep)
def watch(event, args):
    if event == "open" and isinstance(args[0], str) and os.path.abspath(args[0]).startswith(tuple(under)):
        line = os.open(into, os.O_WRONLY | os.O_CREAT | os.O_APPEND)
        os.write(line, (os.path.abspath(args[0]) + "\\n").encode())
        os.close(line)
sys.addaudithook(watch)
"""


def sets(table, directory, games, codes, releases):
    """(a game, a set's code, its discs' Redump entries, its images) for each set of discs asked for that a
    folder holds: the base discs, and a game's releases where they are asked for"""
    for game_key in games:
        held = {BASE: table[game_key]["base"], **(table[game_key]["releases"] if releases or codes else {})}
        for code, entry in held.items():
            if codes and code not in codes:
                continue
            try:
                images = find_discs(directory, entry, f"{game_key} {code}")
            except SystemExit:
                continue
            yield game_key, code, [disc["redump"] for disc in entry["discs"]], images


def cells(found, checks):
    """every check asked for over every set of discs found, a check that makes again what the site keeps over the
    base discs alone"""
    for check in CHECKS:
        for game_key, code, redump, images in found:
            if check.name in checks and game_key in check.games and (code == BASE or not check.base):
                yield Cell(check, game_key, code, redump, images)


def quick(asked):
    """the cells of the checks that have a cheapest real path, each narrowed to it and to run beside others"""
    for cell in asked:
        more = QUICK.get(cell.check.name, {}).get(cell.game)
        if more is not None:
            yield cell._replace(check=cell.check._replace(argv=(*cell.check.argv, *more), wide=False))


def command(cell, out):
    """a check's command over a set of discs, what it writes going to a folder"""
    filled = {GAME: [cell.game], DISCS: [str(image) for image in cell.images], OUT: [str(out)]}
    return [sys.executable, str(HERE / cell.check.tool), *(part for arg in cell.check.argv
                                                           for part in filled.get(arg, [arg]))]


def kept(cell, out):
    """(a file a check wrote, the committed file it is to be) for a check that writes what the site keeps,
    each file of either folder once"""
    if cell.check.name == "census":
        name = f"sound_calls_{cell.game.lower()}.json"
        return [(out / name, HERE / "data" / name)]
    if cell.check.name != "emit":
        return []
    folder = Path("sounds") / cell.game.lower()
    files = {path.relative_to(root) for root in (out, SITE) for path in (root / folder).rglob("*") if path.is_file()}
    return [(out / name, SITE / name) for name in sorted({Path(GAMES[cell.game]["sounds_file"]), *files})]


def reproduces(pairs):
    """the first file a check wrote that is not the committed one, or none"""
    for made, committed in pairs:
        if not (made.is_file() and committed.is_file() and made.read_bytes() == committed.read_bytes()):
            return committed
    return None


def verdict(cell, status, said, off):
    """`agrees` for a check that exits 0 and writes the committed files, `differs` for one that differs where
    the table says it does, its last line counting the lines that hold the table's text, and else none"""
    expected = DIFFER.get((cell.check.name, cell.game, cell.code))
    lines = said.splitlines()
    if expected is None:
        return "agrees" if status == 0 and off is None else None
    counted = re.fullmatch(expected.last, lines[-1]) if status == 1 and lines else None
    if counted and int(counted[1]) == sum(expected.each in line for line in lines[:-1]):
        return "differs"
    return None


def run(cell):
    """a check run over a set of discs: its verdict, the seconds it took, what it printed and the data it opened"""
    root = HERE.parent
    with tempfile.TemporaryDirectory() as tmp, tempfile.TemporaryDirectory() as watch:
        opened = Path(watch) / "opened"
        opened.touch()
        (Path(watch) / "sitecustomize.py").write_text(WATCH)
        env = {**os.environ, "PYTHONPATH": os.pathsep.join([watch, *filter(None, [os.environ.get("PYTHONPATH")])]),
               "DISC_CHECKS_WATCH": os.pathsep.join([str(opened), *(f"{root}{os.sep}{part}" for part in READ)])}
        began = time.monotonic()
        done = subprocess.run(command(cell, tmp), capture_output=True, text=True, env=env)
        said = done.stdout + done.stderr
        off = reproduces(kept(cell, Path(tmp))) if done.returncode == 0 else None
        if off is not None:
            said += f"what it wrote is not the committed {off.relative_to(root)}\n"
        data = sorted({Path(line).relative_to(root).as_posix() for line in opened.read_text().splitlines()
                       if Path(line).is_file() and not NAMED.search(line)})
        return Ran(cell, verdict(cell, done.returncode, said, off), time.monotonic() - began, said, data)


def runs(asked, jobs):
    """each check's run in the order asked, so many at a time and one that takes every core alone"""
    for wide, group in itertools.groupby(asked, key=lambda cell: cell.check.wide):
        with concurrent.futures.ThreadPoolExecutor(1 if wide else max(1, jobs)) as pool:
            yield from pool.map(run, group)


@functools.lru_cache(maxsize=None)
def imported(path, digest, root):
    """the modules under a folder that a source file of the bytes a digest names imports, by their files"""
    out = []
    for node in ast.walk(ast.parse(path.read_text())):
        names = []
        if isinstance(node, ast.Import):
            names = [alias.name for alias in node.names]
        elif isinstance(node, ast.ImportFrom) and node.module and not node.level:
            names = [node.module, *(f"{node.module}.{alias.name}" for alias in node.names)]
        for name in names:
            module = root.joinpath(*name.split("."))
            out += [found for found in (module.with_suffix(".py"), module / "__init__.py") if found.is_file()]
    return out


def sources(tool, root=HERE, data=()):
    """the digest of a check's sources: its tool's file, every module under tools/ its imports reach and the data
    it opened, one that stands no more by its name alone"""
    seen, todo = {}, [root / tool]
    while todo:
        path = todo.pop()
        if path not in seen:
            seen[path] = hashlib.sha1(path.read_bytes()).hexdigest()
            todo += imported(path, seen[path], root)
    listed = sorted(f"{path.relative_to(root).as_posix()} {digest}" for path, digest in seen.items())
    for name in data:
        path = root.parent / name
        listed.append(f"{name} {hashlib.sha1(path.read_bytes()).hexdigest() if path.is_file() else None}")
    return hashlib.sha1("\n".join(listed).encode()).hexdigest()


def told(ran):
    """a line of the record: a check, a game, its discs' Redump entries, its verdict, the data it opened and its
    sources' digest"""
    return {"check": ran.cell.check.name, "game": ran.cell.game, "discs": ran.cell.redump, "verdict": ran.verdict,
            "data": ran.data, "sources": sources(ran.cell.check.tool, data=ran.data)}


def recorded(path):
    """the lines of the record, none where there is none yet"""
    return json.loads(path.read_text())["ran"] if path.is_file() else []


def record(rans, table, path):
    """write what ran into the record: each run's line in place of the one of its check and discs, the lines in
    the order of the checks, the games and each game's sets of discs"""
    lines = {(line["check"], line["game"], tuple(line["discs"])): line for line in recorded(path)}
    for ran in rans:
        lines[ran.cell.check.name, ran.cell.game, tuple(ran.cell.redump)] = told(ran)
    names = [check.name for check in CHECKS]
    discs = {game_key: [tuple(disc["redump"] for disc in entry["discs"])
                        for entry in (held["base"], *held["releases"].values())] for game_key, held in table.items()}
    fixture.write(path, {"ran": sorted(lines.values(), key=lambda line: (
        names.index(line["check"]), list(table).index(line["game"]),
        discs[line["game"]].index(tuple(line["discs"]))))})


def stale(lines):
    """{a check: the sets of discs, by their Redump entries, it ran on with other sources than it has now}"""
    tools = {check.name: check.tool for check in CHECKS}
    out = collections.defaultdict(list)
    for line in lines:
        tool = tools.get(line["check"])
        if tool is None or line["sources"] != sources(tool, data=line["data"]):
            out[line["check"]].append(line["discs"])
    return dict(out)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("discs", nargs="?", type=Path, help="a folder of disc images, each found by its SHA-1")
    ap.add_argument("--releases", action="store_true", help="every release the folder holds, beside the base discs")
    ap.add_argument("--game", nargs="+", choices=sorted(GAMES), help="these games alone")
    ap.add_argument("--set", nargs="+", metavar="CODE", help="these sets of discs alone: base, or a release's code")
    ap.add_argument("--check", nargs="+", choices=[check.name for check in CHECKS], help="these checks alone")
    ap.add_argument("--quick", action="store_true", help="each check's cheapest real path, over the base discs")
    ap.add_argument("--jobs", type=int, default=1, help="how many checks run at a time (default 1)")
    ap.add_argument("--logs", type=Path, help="a folder to keep what each check printed in")
    ap.add_argument("--record", action="store_true", help="write what ran into tools/data/disc_checks.json")
    ap.add_argument("--stale", action="store_true", help="name the checks whose sources have moved since they ran")
    args = ap.parse_args(argv)
    if args.stale:
        moved = stale(recorded(RECORD))
        for name, discs in moved.items():
            print(f"{name}: its sources have moved since it ran on {len(discs)} of its sets of discs")
        if not moved:
            print("every check's sources are the ones it ran on")
        return 0
    if args.discs is None or not args.discs.is_dir():
        ap.error("a folder of disc images comes first")
    if args.quick and (args.releases or args.set or args.record):
        ap.error("--quick runs the base discs alone and records nothing")
    table = load_releases()
    found = list(sets(table, args.discs, args.game or list(table), args.set, args.releases))
    asked = list(cells(found, args.check or [check.name for check in CHECKS]))
    asked = list(quick(asked)) if args.quick else asked
    if not asked:
        ap.error("the folder holds no set of discs asked for")
    if args.logs:
        args.logs.mkdir(parents=True, exist_ok=True)
    rans = []
    for ran in runs(asked, args.jobs):
        cell = ran.cell
        where = f"{cell.check.name} {cell.game} {cell.code} ({', '.join(map(str, cell.redump))})"
        print(f"{where}: {ran.verdict or 'FAILS'} in {ran.seconds:.0f} s", flush=True)
        if ran.verdict is None:
            print("".join(f"    {line}\n" for line in ran.said.splitlines()[-4:]), end="", flush=True)
        if args.logs:
            (args.logs / f"{cell.check.name}-{cell.game.lower()}-{cell.code}.log").write_text(ran.said)
        rans.append(ran)
    failed = [ran for ran in rans if ran.verdict is None]
    if args.record:
        record([ran for ran in rans if ran.verdict], table, RECORD)
    print(f"{len(rans) - len(failed)} of {len(rans)} runs are as expected, over {len(found)} sets of discs")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
