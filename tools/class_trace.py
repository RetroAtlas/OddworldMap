#!/usr/bin/env python3
"""Print what a class's routine makes of a word, off the model in
tools/oddmap/classes.py, over the tables the site ships: each class's rows as
the committed census of the game's calls has them, and the dice of the
game's sprite sidecar. That is what a call of a class's routine comes to: the
calls of the players, each with its row and its numbers.

    python3 tools/class_trace.py AO voice 3
    python3 tools/class_trace.py AO move 5 --scale half
    python3 tools/class_trace.py AE sligmove 9 --speed 3,4 --cursor 77
    python3 tools/class_trace.py AE glukstep 0 --steps 13

A game, a class's short name and a word, and what the routine is handed and
reads of the game: --volume and --pitch, the volume and pitch it is handed
(default 0), --scale, its object's scale, `full`, `half`, `none` for no
object or a 16.16 number (default full), --hero and --controlled, for an
object that is the hero or the creature Abe controls, --level, the level's
id (default 0), --speed, a flying Slig's speed as two whole numbers, --steps,
a Glukkon's step count, --invisible, and --cursor, the dice's place (default
0). A sequence is named as the census names the sequence at its place in
the table of sequences, the one the voice routine plays at the volumes the
base discs' plays it at and the one a Paramite's word plays at the volume
the census's table gives it.

Prints JSON: the game, the class, the word, the `call` as the model takes
it, and `calls`, each a player's `mono` or `stereo` row by its id,
`<class>/<place>`, with its `volume`, or its `left` and `right`, and the
`low` and `high` ends of its pitch; the game's `plain` call by its effect's
word with its `volume` and the `object` it is handed; or a `sequence` by
its name with its `repeat`, `left` and `right`; null where the routine reads what no call
sets; and `cursor`, the dice's place after.
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import classes, sound  # noqa: E402
from oddmap.classes import FULL, HALF, Call  # noqa: E402
from oddmap.games import GAMES, game_setup  # noqa: E402
from oddmap.paths import SITE  # noqa: E402
from oddmap.voice import World  # noqa: E402


def tables(game_key):
    """(each class's rows as the committed census has them, the dice the site ships, the main table's words,
    and each sequence the census names by its place in the table of sequences, its name and volume)"""
    census = json.loads((HERE / "data" / GAMES[game_key]["sound_calls_file"]).read_text())
    rows = {short: [(row["volume"], *row["pitch"]) for row in held] for short, held in census["classes"].items()}
    dice = bytes(json.loads((SITE / f"sprites_{game_key.lower()}.json").read_text())["dice"])
    words = [row.name for row in sound.load_effects(game_key, game_setup(game_key))["SoundEffect"]]
    sequences = {held["place"]: (name, held["volume"]) for name, held in census["sequences"].items()}
    return rows, dice, words, sequences


def said(held, words, sequences):
    """a call of the model's as the trace prints it"""
    if held[0] in ("mono", "stereo"):
        sides = ("volume",) if held[0] == "mono" else ("left", "right")
        return {held[0]: f"{held[1]}/{held[2]}", **dict(zip((*sides, "low", "high"), held[3:]))}
    if held[0] == "plain":
        return {"plain": words[held[1]], "volume": held[2], "object": held[3]}
    return {"sequence": sequences.get(held[1], (held[1],))[0], "repeat": held[2], "left": held[3], "right": held[4]}


def trace(game_key, table, call, cursor=0, held=None):
    """what the model makes of a call over the site's tables, or `held`'s"""
    rows, dice, words, *named = held or tables(game_key)
    sequences = named[0] if named else {}
    if table not in rows:
        raise SystemExit(f"{game_key} has no class {table!r}: {', '.join(rows)}")
    world = World(game_key, dice, cursor)
    volumes = {place: volume for place, (_name, volume) in sequences.items()}
    made = classes.calls(game_key, table, call, rows, world, volumes)
    return {"game": game_key, "table": table, "word": call.word, "call": call._asdict(),
            "calls": None if made is None else [said(one, words, sequences) for one in made], "cursor": world.cursor}


def scale(text):
    return {"full": FULL, "half": HALF, "none": None}.get(text) if text in ("full", "half", "none") else int(text, 0)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("game", choices=sorted(GAMES))
    ap.add_argument("table")
    ap.add_argument("word", type=lambda text: int(text, 0))
    ap.add_argument("--volume", type=int, default=0)
    ap.add_argument("--pitch", type=int, default=0)
    ap.add_argument("--scale", type=scale, default=FULL)
    ap.add_argument("--hero", action="store_true")
    ap.add_argument("--controlled", action="store_true")
    ap.add_argument("--level", type=int, default=0)
    ap.add_argument("--speed", type=lambda text: tuple(int(part) << 16 for part in text.split(",")), default=(0, 0))
    ap.add_argument("--steps", type=int, default=0)
    ap.add_argument("--invisible", action="store_true")
    ap.add_argument("--cursor", type=int, default=0)
    args = ap.parse_args(argv)
    call = Call(args.word, args.volume, args.pitch, args.scale, args.hero, args.controlled, args.level, args.speed,
                args.steps, args.invisible)
    print(json.dumps(trace(args.game, args.table, call, args.cursor), indent=1))


if __name__ == "__main__":
    main()
