#!/usr/bin/env python3
"""Print what the LCD screens a game places step and sound, off the model in
tools/oddmap/lcd.py: what the tests of tests/unit/lcd.test.js that read the
shipped data hold the viewer's screens to.

    python3 tools/lcd_trace.py AE
    python3 tools/lcd_trace.py AO R1 15 3 --ticks 600
    python3 tools/lcd_trace.py --fixture tests/fixtures/lcd-runs.json

A game, then either nothing, for every screen the game places that shows
anything, or a level, a path and a screen's place among that path's objects.
--ticks is how long a screen is watched (default 2400). The tables are the
ones the viewer ships: the records of map_data_*.json, the messages of
messages_*.json, and the dice and the font's widths of sprites_*.json.

Five readings in it are the map's and live here, not in the model. A screen
rolls from a cursor of its own, started on its place among its path's
objects, where the console has one cursor that everything moves. After each
update that cursor moves three bytes for every glyph the map draws of the
screen, the colours its render rolls: every character from the message's
place that the measure reads as a glyph, while its pen lies short of the
panel's right edge. The switches are a fresh game's, none written on. The
camera stands at the path's origin, a whole camera's place changing nothing.
And a message lies where the text before it ends, every id of one text in one
place, as the overlays lay theirs.

Prints JSON. For a screen: `messages`, each message it shows by the first id
of its text and the ticks it lasts; `sum`, folded over the step and the place
in its message after every tick; `rolls`, folded over the dice's cursor after
every tick, and `dice`, where it ends; and `sounds`, under the word the
screen's sound goes by, every asking of it: its tick and the volume the
game's call is handed. For a game: `ticks`; `screens`, how many show
anything, and `dark`, how many show nothing, which the map draws none of;
`asked`, the askings of them all; and `sum`, folded over every asking's tick
and then each screen's count of them, in the order the map holds the screens.

--fixture takes no game and writes the runs the viewer's port is held to into
the file named: four screens' runs, each by what it shows, and each game's
screens watched for 1,500 ticks.
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import fixture, lcd  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.messages import MESSAGE_LEAD  # noqa: E402
from oddmap.paths import SITE  # noqa: E402
from oddmap.sound import load_effects  # noqa: E402

TICKS = 2400

# the screens' runs the port is held to: what each shows, its game, level, path and place among its path's
# objects, and the ticks it is watched for
RUNS = (
    ("a Rupture Farms screen whose message names a button, then its one other message", "AO", "R1", 15, 3, 1000),
    ("one whose fixed message is blank, over the picks its dice make of eleven", "AO", "R1", 15, 211, 1000),
    ("the Mines board, its second message behind a switch that reads off", "AE", "MI", 1, 19, 1000),
    ("a Bonewerkz one, blank by turns with a pick of sixteen", "AE", "BW", 7, 55, 1000),
)
SWEPT = 1500                        # the ticks each game's screens are watched for in the port's file
PLACE = 0x80100000                  # where the first message is laid


def committed(game_key):
    """(the tables the viewer ships for a game, the screens its map places,
    each its level, path, place among the path's objects and record)"""
    low = game_key.lower()
    sprites = json.loads((SITE / f"sprites_{low}.json").read_text())
    texts = [(MESSAGE_LEAD + text if text else "").encode("latin1")
             for text in json.loads((SITE / f"messages_{low}.json").read_text())["lcd"]]
    laid = {}
    for text in texts:
        laid.setdefault(text, PLACE + sum(len(before) + 4 & ~3 for before in laid))
    tables = lcd.Tables(sprites["dice"], [glyph[2] for glyph in sprites["font"]["glyphs"]],
                        [laid[text] for text in texts], texts)
    data = json.loads((SITE / f"map_data_{low}.json").read_text())
    return tables, [(level["short"], path["id"], place, lcd.record(t)) for level in data["levels"]
                    for path in level["paths"] for place, t in enumerate(path["tlvs"])
                    if t["name"] == lcd.NAMES[game_key]]


def effect(game_key):
    """the word the screen's sound goes by, the decomp's for the effect the
    engine numbers it"""
    return load_effects(game_key, GAMES[game_key])["SoundEffect"][lcd.SOUND[game_key]].name


def shows(game_key, tables, record):
    """whether a screen shows anything: its fixed message, or any of its range"""
    low, high = sorted((record.low, record.high))
    ids = [lcd.World(game_key, tables).fixed(record), *range(low, high + 1)]
    return any(tables.messages[at] for at in ids if 0 <= at < len(tables.messages))


def drawn(world, screen):
    """how many glyphs the map draws of a screen"""
    at, x, glyphs = screen.message, screen.record.x1 - screen.offset, 0
    while world.char(at) and x < screen.record.x2:
        glyphs += world.entry(world.char(at), lcd.PRINTED, lcd.PAST) is not None
        x += world.measure(world.char(at))
        at += 1
    return glyphs


def trace(game_key, tables, place, record, ticks):
    """a screen's run of the model under the map's readings, as the JSON's
    object"""
    world = lcd.World(game_key, tables, place)
    screen = lcd.Screen(world, record)
    start, total, rolls, asked = screen.message, 0, 0, []
    shown = [[tables.places.index(start), 0]]
    for tick in range(1, ticks + 1):
        world.sounds, palette = [], screen.palette
        screen.update()
        if screen.palette != palette:
            start = screen.message
            shown.append([tables.places.index(start), 0])
        shown[-1][1] += 1
        world.dice = (world.dice + 3 * drawn(world, screen)) & 255
        total = (total * 31 + screen.offset * 7 + screen.message - start) & 0xFFFFFFFF
        rolls = (rolls * 31 + world.dice) & 0xFFFFFFFF
        asked += [f"{tick}:{volume}" for _, volume, _ in world.sounds]
    return {"messages": " ".join(f"{message}x{lasts}" for message, lasts in shown), "sum": total, "rolls": rolls,
            "dice": world.dice, "sounds": {effect(game_key): " ".join(asked)} if asked else {}}


def sweep(game_key, tables, screens, ticks=TICKS):
    """every screen that shows anything, watched for as many ticks, as the
    JSON's object"""
    lit = dark = asked = total = 0
    for _, _, place, record in screens:
        if not shows(game_key, tables, record):
            dark += 1
            continue
        said = trace(game_key, tables, place, record, ticks)["sounds"].get(effect(game_key), "").split()
        for asking in said:
            total = (total * 31 + int(asking.split(":")[0])) & 0xFFFFFFFF
        total = (total * 31 + len(said)) & 0xFFFFFFFF
        lit, asked = lit + 1, asked + len(said)
    return {"ticks": ticks, "screens": lit, "dark": dark, "asked": asked, "sum": total}


def port_runs():
    """the runs the viewer's port is held to: each of RUNS with what the model
    makes of its screen, and each game's screens watched for SWEPT ticks"""
    shipped = {game_key: committed(game_key) for game_key in GAMES}
    runs = []
    for why, game_key, short, path, place, ticks in RUNS:
        tables, screens = shipped[game_key]
        record = next(record for *named, record in screens if named == [short, path, place])
        runs.append({"for": why, "game": game_key, "level": short, "path": path, "place": place, "ticks": ticks,
                     **trace(game_key, tables, place, record, ticks)})
    return {"runs": runs,
            "sweeps": [{"game": game_key, **sweep(game_key, *shipped[game_key], SWEPT)} for game_key in GAMES]}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("game", nargs="?", choices=sorted(GAMES))
    ap.add_argument("screen", nargs="*", help="a level, a path and a screen's place among the path's objects")
    ap.add_argument("--ticks", type=int, default=TICKS)
    ap.add_argument("--fixture", metavar="FILE", help="write the runs the viewer's port is held to")
    args = ap.parse_args(argv)
    if args.fixture:
        fixture.write(args.fixture, port_runs())
        print(f"the port's runs -> {args.fixture}")
        return
    if not args.game:
        ap.error("a game comes first")
    if args.ticks < 1:
        ap.error("--ticks is at least one")
    tables, screens = committed(args.game)
    try:
        if not args.screen:
            out = sweep(args.game, tables, screens, args.ticks)
        else:
            if len(args.screen) != 3 or not all(part.isdigit() for part in args.screen[1:]):
                ap.error("a screen is named by a level, a path and its place among the path's objects")
            short, path, place = args.screen[0], int(args.screen[1]), int(args.screen[2])
            held = [record for *named, record in screens if named == [short, path, place]]
            if not held:
                sys.exit(f"{args.game} places no {lcd.NAMES[args.game]} at {short} P{path} #{place}")
            out = trace(args.game, tables, place, held[0], args.ticks)
    except ValueError as e:
        sys.exit(str(e))
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
