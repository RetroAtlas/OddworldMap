#!/usr/bin/env python3
"""Print what the wells a game places let go, off the model in
tools/oddmap/well.py: what the tests of tests/unit/well.test.js that read the
shipped data hold the viewer's leaves to.

    python3 tools/well_trace.py AE
    python3 tools/well_trace.py AO L1 1 3 --ticks 17,18,19,20
    python3 tools/well_trace.py AE SV 1 43,44,49,50 --ticks 300,600,1024
    python3 tools/well_trace.py --fixture tests/fixtures/well-runs.json
    python3 tools/well_trace.py --fixture tests/fixtures/collide-runs.json

A game, then either nothing, for every camera whose wells let leaves go, or a
level, a path and the places of wells among that path's objects, for those
wells' own leaves at the ticks --ticks names. The tables are the ones the
viewer ships: the records, lines and cells of map_data_*.json and the dice
and Abe's starts of sprites_*.json.

Three readings in it are the map's and live here, not in the model. A camera
is read as freshly loaded, both cursors started from the place among its
path's objects of the first of its wells that lets leaves go, where an overlay
starts them at 4 and 8. A well lets leaves go where a fresh game has it do so,
told to and on no switch or the one that always reads on. And a leaf is its
well's own, which the game's list of objects does not say.

Prints JSON. For a game: `ticks`, how long each camera is watched (default
1024, four turns of the dice); `wells` and `cameras`, how many let leaves go
and how many screens they stand on; `screens`, how many of those hold one such
well, two, three and four; `made`, the leaves let go; `flown`, how many leaves
the ticks end with between them, and the sums of those leaves' x and y in
16.16; `never`, the wells none of whose leaves outlives the tick that makes
it; `down`, the wells whose leaves leave downward or level; and `grounded`,
the others one of whose leaves never rises above where it is let go. For
wells: `leaves`, by tick and then by well, each of the well's own leaves as x
and y in 16.16, in the order of the game's list; and `sums`, by tick, how many
those are and the sums of their x and y.

--fixture takes no game and writes into the file named the runs a port of the
viewer's is held to, which the file's name chooses. `well-runs.json`: each
game's cameras watched as above, five flights of a well's first leaf move by
move, the last tick two wells fly none at, the place a leaf of Oddysee's is
drawn at, lower than it flies, and the leaves of two cameras of several wells
summed at three ticks. `collide-runs.json`: the rays set by hand over lines of
their own that a check asks both games' executables for, the first group,
each with the kinds of line it asks for and where the model's raycast has it
cross.
"""
import argparse
import collections
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import collide, fixture, render, well  # noqa: E402
from oddmap.fallingitem import DOWN  # noqa: E402
from oddmap.fixed import FP  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.paths import SITE  # noqa: E402
from oddmap.tlv import filed_cell  # noqa: E402

TICKS = 1024

# the flights the port is held to move by move: what each shows, the well's game, level, path and place among
# its path's objects, and the ticks its first leaf is read at
FLIGHTS = (
    ("Monsaic Lines' first well lets its first leaf go on tick 17, which moves at once",
     "AO", "L1", 1, 3, (17, 18, 19, 20)),
    ("onto the floor at 320 and through it", "AO", "L1", 1, 3, (52, 53, 54, 55)),
    ("the Mines' first express well lets one go on tick 3, where it stands that tick",
     "AE", "MI", 1, 50, (3, 4, 5, 6)),
    ("onto the floor at 960 and through it", "AE", "MI", 1, 50, (37, 38, 39, 40)),
    ("a Mudomo Vault well stands five above its floor's line: its leaf rests where it is let go",
     "AE", "PV", 4, 25, (89, 90, 91)),
)
# the last tick a well flies no leaf at, and the tick a leaf of Oddysee's is drawn at: each the well and the tick
QUIET = (("AO", "L1", 1, 3, 16), ("AE", "MI", 1, 50, 2))
DRAWN = ("AO", "L1", 1, 3, 17)
# the cameras of several wells whose leaves are summed at each of SUMMED: what each is, its game, level and
# path, and its wells' places
SUMS = (("four wells on a screen of Mudanchee Vault's first path", "AE", "SV", 1, (43, 44, 49, 50)),
        ("three on a screen of the Scrabanian Temple's ninth", "AO", "D2", 9, (37, 39, 41)))
SUMMED = (300, 600, 1024)

Tables = collections.namedtuple("Tables", "screens dice abe")


class Owning(well.Well):
    """a well that knows the leaves it lets go"""
    def __init__(self, *args):
        super().__init__(*args)
        self.let = []

    def update(self):
        before = len(self.world.objects)
        super().update()
        self.let += self.world.objects[before:]


def committed(game_key):
    """the tables the viewer ships for a game: the cameras whose wells let
    leaves go, each well the object the map holds, the dice, and Abe's start
    by level and path"""
    lower = game_key.lower()
    data = json.loads((SITE / f"map_data_{lower}.json").read_text())
    sprites = json.loads((SITE / f"sprites_{lower}.json").read_text())
    paths = []
    for lvl in data["levels"]:
        for path in lvl["paths"]:
            wells = [(place, filed_cell(t, path["w"], GAMES[game_key]), well.record(t), t)
                     for place, t in enumerate(path["tlvs"]) if t["name"] in well.NAMES[game_key]]
            if wells:
                paths.append((lvl["short"], path["id"], path["w"], path["lines"], wells))
    return Tables(well.screens(game_key, paths), sprites["dice"], sprites.get("abe") or {})


def camera(tables, game_key, screen):
    """(a camera's world, its wells) as the model builds them"""
    abe = tables.abe.get(screen.short, {}).get(str(screen.path), (0, 0))
    world = well.World(game_key, tables.dice, screen.floors, render.Stage(screen.left, screen.top, path=screen.path),
                       tuple(abe), screen.seed, screen.seed)
    return world, [Owning(world, held, *well.handed(game_key, held)) for _, _, held, _ in screen.wells]


def named(game_key, screen, t):
    return f"{game_key} {screen.short} P{screen.path} ({t['x1']},{t['y1']})"


def sweep(tables, game_key, ticks=TICKS):
    """every camera of a game under the model, as the JSON's object"""
    screens, made, every, never, down, grounded = [0, 0, 0, 0], 0, [0, 0, 0], [], [], []
    held_for = int(game_key == "AE")
    for screen in tables.screens:
        world, wells = camera(tables, game_key, screen)
        letting = [(model, t) for model, (_, _, held, t) in zip(wells, screen.wells) if well.lets(held)]
        screens[len(letting) - 1] += 1
        seen, top = {}, {}
        for _ in range(ticks):
            world.tick()
            for leaf in world.objects[len(wells):]:
                seen[leaf] = seen.get(leaf, 0) + 1
                top[leaf] = min(top.get(leaf, leaf.y), leaf.y)
                every = [every[0] + 1, every[1] + leaf.x, every[2] + leaf.y]
        for model, t in letting:
            made += len(model.let)
            flown = [leaf for leaf in model.let if seen.get(leaf, 0) > held_for]
            if not any(leaf in seen for leaf in model.let):
                never.append(named(game_key, screen, t))
            if (model.exit_y if game_key == "AO" else well.THROWN[1]) >= 0:
                down.append(named(game_key, screen, t))
            elif flown and min(model.leaf_y - top[leaf] for leaf in flown) <= 0:
                grounded.append(named(game_key, screen, t))
    return {"game": game_key, "ticks": ticks, "wells": sum(n * (k + 1) for k, n in enumerate(screens)),
            "cameras": len(tables.screens), "screens": screens, "made": made, "flown": every, "never": never,
            "down": down, "grounded": grounded}


def trace(tables, game_key, short, path, places, ticks):
    """the leaves of some wells of one camera at the ticks asked for, as the
    JSON's object"""
    screen = next((screen for screen in tables.screens if (screen.short, screen.path) == (short, path)
                   and places[0] in [place for place, *_ in screen.wells]), None)
    if screen is None or not set(places) <= {place for place, _, held, _ in screen.wells if well.lets(held)}:
        raise ValueError(f"{short} P{path} holds no camera whose wells at {places} all let leaves go")
    world, wells = camera(tables, game_key, screen)
    own = {place: model for model, (place, *_) in zip(wells, screen.wells)}
    leaves, sums = {}, {}
    for tick in range(1, max(ticks) + 1):
        world.tick()
        if tick in ticks:
            flying = {place: [[leaf.x, leaf.y] for leaf in world.objects[len(wells):] if leaf in own[place].let]
                      for place in places}
            leaves[tick] = flying
            every = [point for place in places for point in flying[place]]
            sums[tick] = [len(every), sum(x for x, _ in every), sum(y for _, y in every)]
    return {"game": game_key, "camera": f"{short} P{path} cell {screen.cell}", "seed": screen.seed,
            "leaves": leaves, "sums": sums}


def rays():
    """the first group of rays set by hand over lines of their own: the lines,
    and each ray by its two ends in 16.16, the kinds of line it asks for and
    where the model's raycast has it cross, or None"""
    floors, asked = collide.by_hand()[0]
    out = []
    for ray, kinds in asked:
        hit = collide.raycast(floors, *ray, kinds)
        out.append({"ray": list(ray), "kinds": [kind for kind in range(32) if kinds >> kind & 1],
                    "hit": hit and {"line": hit.line, "x": hit.x, "y": hit.y}})
    return {"lines": [list(line) for line in floors], "rays": out}


def flights():
    """the wells' runs the viewer's port is held to: each game's cameras
    watched for TICKS ticks, each of FLIGHTS by its first leaf at each tick,
    each of QUIET by the leaves it flies, the leaf of DRAWN where it is drawn,
    which is its game's offset down from where it flies, and each of SUMS by
    how many leaves its wells fly at each of SUMMED and the sums of their x
    and y"""
    tables = {game: committed(game) for game in GAMES}

    def flown(game, short, path, places, ticks):
        return trace(tables[game], game, short, path, list(places), list(ticks))

    def named(game, short, path):
        return {"game": game, "level": short, "path": path}

    game, short, path, place, tick = DRAWN
    (x, y), = flown(game, short, path, [place], [tick])["leaves"][tick][place]
    return {
        "turns": TICKS,
        "sweep": [{"game": game_key, **sweep(tables[game_key], game_key)} for game_key in GAMES],
        "flights": [{"for": why, **named(*well_at), "place": at, "ticks": list(ticks),
                     "leaves": [leaves[at][0] for leaves in flown(*well_at, [at], ticks)["leaves"].values()]}
                    for why, *well_at, at, ticks in FLIGHTS],
        "quiet": [{**named(*well_at), "place": at, "tick": still,
                   "leaves": flown(*well_at, [at], [still])["leaves"][still][at]}
                  for *well_at, at, still in QUIET],
        "drawn": {**named(game, short, path), "place": place, "tick": tick, "at": [x, y + DOWN[game] * FP]},
        "sums": [{"for": why, **named(*camera_at), "places": list(places), "ticks": list(SUMMED),
                  "sums": list(flown(*camera_at, places, SUMMED)["sums"].values())}
                 for why, *camera_at, places in SUMS]}


# the files of runs a port is held to, each by its name
PORTS = {"well-runs.json": flights, "collide-runs.json": rays}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("game", nargs="?", choices=sorted(GAMES))
    ap.add_argument("well", nargs="*", help="a level, a path and the places of wells among its objects, by commas")
    ap.add_argument("--ticks", default="")
    ap.add_argument("--fixture", metavar="FILE", help="write the runs a port is held to that the file's name chooses")
    args = ap.parse_args(argv)
    if args.fixture:
        if Path(args.fixture).name not in PORTS:
            ap.error(f"--fixture takes a file named {' or '.join(PORTS)}")
        fixture.write(args.fixture, PORTS[Path(args.fixture).name]())
        print(f"a port's runs -> {args.fixture}")
        return
    if not args.game:
        ap.error("a game comes first")

    def numbers(text, what):
        try:
            return [int(v) for v in text.split(",") if v]
        except ValueError:
            ap.error(f"{what} takes whole numbers between commas")

    ticks = numbers(args.ticks, "--ticks")
    if any(tick < 1 for tick in ticks):
        ap.error("--ticks takes ticks from the first")
    tables = committed(args.game)
    if not args.well:
        if len(ticks) > 1:
            ap.error("a game's cameras are watched for one count of ticks")
        out = sweep(tables, args.game, *ticks)
    elif len(args.well) != 3 or not args.well[1].isdigit() or not ticks:
        ap.error("wells are named by a level, a path and their places, with --ticks to read them at")
    else:
        try:
            out = trace(tables, args.game, args.well[0], int(args.well[1]), numbers(args.well[2], "a place"), ticks)
        except ValueError as e:
            sys.exit(str(e))
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
