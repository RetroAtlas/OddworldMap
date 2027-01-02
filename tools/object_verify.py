#!/usr/bin/env python3
"""Hold what the map draws of an object to what the discs' own code draws of
its record, picture by picture and tick by tick.

    python3 tools/object_verify.py --game AE                       # every type it holds, over $ODDWORLD_DISC_AE
    python3 tools/object_verify.py --game AO --type Bees Hoist     # these alone, of those it holds or not
    python3 tools/object_verify.py --game AO --type Slig --ticks 9 # for so many ticks

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE, the latter holding
both of Exoddus's images, and the discs are the base ones. Each record a level
places of a type is built by its path's own factory and run as oddmap/world.py
runs one, and beside it tools/objects.js tells what the map draws of the same
record at each tick. Of the types HELD says to, records made up of the placed
ones are run as well: a field at a time at each of a few values, those placed
ones hold among them, and stood a few units either way of each edge of their
screen, on both planes.

A picture agrees in its kind, its animation and its frame, the place of a
glyph in the font, which way it faces, its layer, its colour, its blending and
its corners. HELD says how each type is run, and what of it the map is known
not to draw or to stand a row lower; a type with no row there is run and told
the same and held to nothing. Prints a line a type, and under one that parts
each way it does with the first record that does so, and exits non-zero where
a type held does.
"""
import argparse
import collections
import itertools
import json
import os
import re
import struct
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from oddmap import records, render, world  # noqa: E402
from oddmap.disc import Disc  # noqa: E402
from oddmap.games import GAMES, game_setup  # noqa: E402
from oddmap.paths import SITE  # noqa: E402
from oddmap.r3000 import Fault  # noqa: E402
from oddmap.tlv import walk_obj_region  # noqa: E402

SIDE = Path(__file__).with_name("objects.js")      # what tells the map's side
SITE_DATA = "map_data", "sprites", "field_types", "enum_labels", "messages"     # and what it reads of the site's
TICKS = 60
ROLLED = (0, 1, 128, 255)           # what every roll comes to, in turn, where the console rolls beneath a sound
LEFT, RIGHT = (-300, -140), (600, -140)     # where by its screen Abe stands for what sleeps far from him or faces him
ABOUT = range(-12, 13, 4)           # how far either way of an edge a record is stood
MANY = 9                            # the most values of a field that are tried
BATCH = 24                          # how many cases a worker takes at a time
HIGHER = ((0, -1),)                 # how far off the map's column and row a raycast of the console's stands a picture,
RIDES = tuple((x, y) for x in (-1, 0, 1) for y in (-1, 0, 1) if x or y)     # and one that goes on from there
# how a type is held: what its rolls come to, its own dice where that is None; where Abe stands by its screen where he is
# to be near; how far off a raycast stands its pictures; the types it is built with where they share its screen; what of
# it the map leaves out, by kind or by animation; whether a record the map draws nothing of is another's to draw; whether
# the console keeps its tint in its palette; whether records are made up of it; and what of it is not held, by path or by
# field, which docs/ps1-objects.md has the why of
Held = collections.namedtuple("Held", "dice abe stands beside less apart tinted made but",
                              defaults=((None,), None, (), (), (), False, False, False, ()))
STILL, LOUD, MADE = Held(), Held(dice=ROLLED), Held(made=True)
STANDS = Held(stands=HIGHER, beside=("TrapDoor",))      # a shut one lays a floor its path's lines do not hold
WALKS, FACES = Held(dice=ROLLED, abe=LEFT, stands=RIDES), Held(dice=ROLLED, abe=RIGHT, stands=RIDES)
ROCKS = Held(dice=(None, 2), beside=("TrapDoor",), made=True, but=("hoist_type=0", "hoist_type=1"))
HELD = {
    "AO": {
        "BackgroundAnimation": STILL, "BeeSwarmHole": Held(dice=ROLLED, made=True, but=("movement_type=1",)),
        "Bees": Held(dice=ROLLED, made=True, but=("switch_id=1",)),
        "BellHammer": STILL, "BoomMachine": STILL, "ChimeLock": STILL, "DeathClock": MADE, "Door": STANDS,
        "FallingItem": STANDS, "FlintLockFire": STILL, "FootSwitch": STILL,
        "Glukkon": LOUD._replace(beside=("Glukkon",)), "Honey": STILL,
        "Hoist": ROCKS, "HoneySack": Held(dice=ROLLED, made=True), "LCDStatusBoard": Held(beside=("KillUnsavedMuds",)),
        "LiftMudokon": STANDS._replace(made=True), "LiftPoint": Held(apart=True),
        "LightEffect": Held(dice=ROLLED, but=("F2 P2", "R2 P16")), "MeatSack": STILL, "Mine": STILL,
        "MotionDetector": Held(beside=("SecurityClaw",), less=("face",)),
        "MovingBomb": Held(stands=RIDES, but=("D1 P8", "D1 P9", "D2 P3", "E2 P4", "R2 P5")),
        "Paramite": FACES._replace(beside=("Paramite", "TrapDoor"), but=("F4 P9",)), "PullRingRope": STILL,
        "RingMudokon": STANDS._replace(made=True, but=("give_ring_without_password=1",)),
        "RockSack": LOUD, "RollingBall": STANDS, "RollingBallStopper": STILL,
        "Scrab": WALKS._replace(beside=("Scrab",), but=("D2 P8", "D7 P11")),
        "SecurityClaw": Held(beside=("MotionDetector",), less=("face",)), "SecurityOrb": STILL,
        "SlingMudokon": FACES._replace(dice=(None,), made=True), "Slog": WALKS._replace(beside=("Slog", "TrapDoor")),
        "SlogHut": STILL, "Switch": STILL, "TimedMine": STILL, "TrapDoor": STILL, "UXB": STILL, "ZBall": STILL,
    },
    "AE": {
        "Alarm": MADE, "BackgroundAnimation": Held(but=("BR P8",)), "BoneBag": LOUD, "BoomMachine": STILL,
        "ColourfulMeter": Held(dice=ROLLED, beside=("ColourfulMeter",), made=True),
        "CrawlingSligButton": STILL, "Door": STANDS, "DoorBlocker": STILL, "FallingItem": STANDS._replace(but=("BW P4",)),
        "GasCountdown": Held(dice=ROLLED, less=("face",), made=True),
        "Glukkon": WALKS._replace(beside=("Glukkon", "TrapDoor"), tinted=True, but=("BR P16",)),
        "Hoist": ROCKS, "LCDStatusBoard": STILL, "Lever": STANDS, "LiftPoint": Held(apart=True), "MeatSack": STILL, "Mine": STANDS,
        "MineCar": STANDS, "MotionDetector": Held(less=("face",)), "MovingBomb": Held(stands=RIDES),
        "Paramite": FACES._replace(beside=("Paramite", "TrapDoor")), "ParamiteWebLine": MADE, "PullRingRope": STILL,
        "RockSack": LOUD, "Scrab": WALKS._replace(beside=("Scrab", "TrapDoor"), but=("SV P2", "SV P5")),
        "SecurityClaw": STILL, "SecurityOrb": STILL,
        "SlamDoor": STANDS, "SlapLock": MADE, "SligGetPants": STILL, "SligGetWings": STILL,
        "Slurg": WALKS._replace(beside=("Slurg", "TrapDoor")),
        "TorturedMudokon": Held(dice=ROLLED, less=("tile",), made=True), "TrainDoor": MADE, "TrapDoor": STILL, "UXB": STANDS,
        "WorkWheel": STANDS, "ZzzSpawner": LOUD._replace(stands=RIDES),
    },
}

# a record to run, its bytes, what of them is not the placed one's, those built with it, itself among them in the
# order their camera lists them, what the rolls come to and for how many ticks
Case = collections.namedtuple("Case", "placed words said beside dice ticks")
# what came of one: how it parts and when, how many pictures a raycast stands off, and how many it was held for
Ran = collections.namedtuple("Ran", "case off stood pictures")
ready = {}


def seen(p):
    """whether a picture shows: it reaches the screen, further than the last
    corner where a rope and a web line set their texture up, and one that adds
    its colour to what is behind has one to add"""
    across, down = p.at[::2], p.at[1::2]
    return (max(across) > 0 and min(across) < render.WIDE and max(down) > 0 and min(down) < render.HIGH
            and (p.kind not in ("sprite", "tile") or p.at[0] < p.at[2] and p.at[1] < p.at[3])
            and not (min(across) >= render.WIDE - 3 and max(down) >= render.HIGH - 1)
            and not (p.rgb == (0, 0, 0) and p.blend in (1, 3)))


def filled(p):
    """a polygon as the GPU fills it: its triangles, two where it has four
    corners, each the same from whichever corner it is told and each corner
    with its colour"""
    if p.kind != "face" or len(p.at) == 4:
        return p
    corners = list(zip(zip(p.at[::2], p.at[1::2]), p.rgb if isinstance(p.rgb[0], tuple) else itertools.repeat(p.rgb)))
    return p._replace(rgb=None, at=tuple(sorted(tuple(sorted(three)) for three in zip(corners, corners[1:], corners[2:]))))


def shifted(p, across, down):
    """a picture so far across and down, a polygon's corners among them"""
    if p.kind == "face" and isinstance(p.at[0], tuple):
        return p._replace(at=tuple(tuple(((x + across, y + down), rgb) for (x, y), rgb in three) for three in p.at))
    return p._replace(at=tuple(v + (down if k % 2 else across) for k, v in enumerate(p.at)))


def ours(p, arts):
    """a picture as tools/objects.js tells it, as a disc's is read"""
    shaded = isinstance(p["rgb"][0], list)
    return world.Picture(p["kind"], p["art"] and arts[p["art"]], p["frame"], p["flip"], p["cut"] and tuple(p["cut"]),
                         p["layer"], tuple(map(tuple, p["rgb"])) if shaded else tuple(p["rgb"]), p["blend"], tuple(p["at"]))


def parted(disc, drawn, shifts):
    """how a tick's pictures part and how many stand off by a shift allowed
    them: each left over once those alike are paired, by what it has otherwise
    than the nearest left of the other side's, or as one side's alone"""
    left, right = (collections.Counter(map(filled, side)) for side in (disc, drawn))
    lone, out, stood = list((right - left).elements()), [], 0
    for p in (left - right).elements():
        off = next((q for q in lone if q._replace(at=p.at) == p and any(shifted(q, *by).at == p.at for by in shifts)), None)
        if off:
            lone.remove(off)
            stood += 1
            continue
        alike = [q for q in lone if (q.kind, q.art) == (p.kind, p.art)]
        if not alike:
            out.append((f"the disc alone draws {name(p)}", p, None))
            continue
        q = min(alike, key=lambda q: sum(a != b for a, b in zip(p, q)))
        lone.remove(q)
        out.append((f"{name(p)} has another {' and '.join(f for f in p._fields if getattr(p, f) != getattr(q, f))}", p, q))
    return out + [(f"the map alone draws {name(q)}", None, q) for q in lone], stood


def name(p):
    """a picture's animation, as the site names it, or what else it is"""
    return ready["names"].get(p.art, [f"{p.art[0]} {p.art[1]}"])[0] if p.art else "a glyph" if p.cut else f"a {p.kind}"


def begin(game_key, images):
    """a worker's screens, read once"""
    names = world.names(game_key)
    ready.update(screen=world.World.read([Disc(image) for image in images], game_key), names=names,
                 arts={one: art for art, held in names.items() for one in held})


def asked(game_key, **what):
    """what the map's side answers, a line of JSON each"""
    done = subprocess.run(["node", str(SIDE)], text=True, capture_output=True, input=json.dumps(dict(game=game_key, **what)))
    if done.returncode:
        raise RuntimeError(done.stderr.strip() or "the map's side would not run")
    return [json.loads(line) for line in done.stdout.splitlines()]


def drawn(game_key, cases):
    """what the map draws of each case at each of its ticks"""
    game, sent = game_setup(game_key), []
    for c in cases:
        q = c.placed
        other = {} if c.words == q.words else walk_obj_region(c.words, 0, len(c.words), game, {})[0]
        sent.append(dict(short=q.short, path=q.path, place=q.place, cell=q.cell, dice=c.dice, ticks=c.ticks,
                         beside=[one.place for one in c.beside],
                         object={k: v for k, v in other.items() if k != "extra"}))
    return asked(game_key, cases=sent)


def run(case, held, shown):
    """a case on the disc beside what the map draws of it: how its first
    unlike tick parts, how many pictures a raycast stands off, and how many
    there were"""
    screen, q = ready["screen"], case.placed
    abe = world.AWAY if held.abe is None else tuple(a + b for a, b in zip(world.corner(screen.game, q), held.abe))
    screen.enter(q, seed=q.place & 255, dice=case.dice, abe=abe)
    for one in case.beside:
        screen.build(one.object["name"], one, case.words if one is q else None)
    pictures = stood = 0
    for tick, made in enumerate(shown, 1):
        disc, map_ = screen.tick().pictures, [ours(p, ready["arts"]) for p in made]
        disc, map_ = ([p._replace(rgb=None) if held.tinted and p.art else p for p in side
                       if seen(p) and not {p.kind, name(p)} & set(held.less)] for side in (disc, map_))
        off, by = parted(disc, map_, held.stands)
        pictures, stood = pictures + len(disc), stood + by
        if off:
            return (tick, off[0]), stood, pictures
    return None, stood, pictures


def check(work):
    """a batch of cases run, the map's side of them at once, but for those the
    map files under another screen and those made up that the disc's own code
    runs off the rails on"""
    game_key, cases, held = work
    out = []
    for case, shown in zip(cases, drawn(game_key, cases)):
        if shown is None or held.apart and not any(shown):
            continue
        try:
            out.append(Ran(case, *run(case, held, shown)))
        except (Fault, RuntimeError) as e:
            if not case.said:
                out.append(Ran(case, (0, (str(e), None, None)), 0, 0))
    return out


def made_up(game_key, kind, placed, but):
    """records made of the placed ones of a type, each (the placed one, its
    bytes, what of them is another): of the first on each plane, or of the
    first set to a plane none is placed on, a field at a time, at each value
    the editor offers it by name or else at a few, those the placed ones hold
    most among them, and the picture the map draws first a few units either
    way of each edge"""
    game, firsts, bases = game_setup(game_key), {}, []
    offered = asked(game_key, types=[kind])[0][kind]
    number = struct.unpack_from("<I", placed[0].words, 4)[0] & 0xFFFF
    for q in placed:
        firsts.setdefault(q.object.get("fields", {}).get("scale"), q)
    for scale in offered.get("scale", firsts):
        bases.append((firsts.get(scale, placed[0]), {} if scale in firsts else {"scale": scale}))
    yield from ((q, world.edited(game, q.words, **of), told(of)) for q, of in bases if of)
    for field in [field for _word, field, *_ in game["schema"].get(number, ()) if field != "scale"]:
        had = collections.Counter(q.object["fields"][field] for q in placed if field in q.object.get("fields", {}))
        few = dict.fromkeys([0, 1, 2, -1, *(value for value, _count in had.most_common(MANY))])
        for value in offered.get(field, list(few)[:MANY]):
            for q, of in bases:
                if q.object["fields"][field] != value and f"{field}={value}" not in but:
                    made = {**of, field: value}
                    yield q, world.edited(game, q.words, **made), told(made)
    shown = drawn(game_key, [Case(q, world.edited(game, q.words, **of), "", (q,), None, TICKS) for q, of in bases])
    for (q, of), ticks in zip(bases, shown):
        first = next((made[0]["at"] for made in ticks or () if made), None)
        if first is None:
            continue
        x1, x2, y1, y2 = min(first[::2]), max(first[::2]), min(first[1::2]), max(first[1::2])
        for off in ABOUT:
            for across, down in ((off - x2, 0), (render.WIDE + off - x1, 0), (0, off - y2), (0, render.HIGH + off - y1)):
                made = {**of, "x1": q.object["x1"] + across, "y1": q.object["y1"] + down}
                yield q, world.edited(game, q.words, **made), told(made)


def told(of):
    """what a record made up has otherwise, in words"""
    return " ".join(f"{field}={value}" for field, value in of.items())


def modules(start):
    """every module a module reaches by its imports, each read here as well
    so that what this is run on is known to hold them"""
    held, todo = {}, [start.resolve()]
    while todo:
        path = todo.pop()
        if path not in held:
            held[path] = path.read_text()
            todo += [(path.parent / name).resolve() for name in re.findall(r'(?:from|import) "(\.[^"]+)"', held[path])]
    return held


def line(kind, rans, held):
    """a type's line of the report with one under it for each way it parts,
    and whether it does"""
    made = sum(bool(ran.case.said) for ran in rans)
    total = f"{len(rans) - made} placed" + (f" and {made} made up of them" if made else "")
    parts = collections.defaultdict(list)
    for ran in rans:
        if ran.off:
            parts[ran.off[1][0]].append(ran)
    if not parts:
        stood = sum(ran.stood > 0 for ran in rans)
        return (f"{kind}: {total} agree over {sum(ran.case.ticks for ran in rans):,} ticks and "
                f"{sum(ran.pictures for ran in rans):,} pictures"
                + (f", {stood} of them stood a row off by a raycast" if stood else "")), False
    out = [f"{kind}: {sum(map(len, parts.values()))} of {total} part" + ("" if held else ", and nothing holds them")]
    for why, several in sorted(parts.items(), key=lambda item: -len(item[1])):
        case, (tick, (_why, disc, map_)) = several[0].case, several[0].off
        q = case.placed
        where = f"{q.short} P{q.path} #{q.place}" + (f" with {case.said}" if case.said else "") + (
            "" if case.dice is None else f", every roll {case.dice}")
        out.append(f"    {len(several)}: {why}, first {where} at tick {tick}")
        out += [f"        the {side}'s {tuple(p)}" for side, p in (("disc", disc), ("map", map_)) if p]
    return "\n".join(out), True


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--game", choices=sorted(GAMES), required=True)
    ap.add_argument("--disc", nargs="+", help="the game's base disc images, both of Exoddus's "
                    "(default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    ap.add_argument("--type", nargs="+", help="run these types alone, held or not")
    ap.add_argument("--ticks", type=int, default=TICKS, help=f"how many ticks each is run for (default {TICKS})")
    args = ap.parse_args(argv)
    env, held = GAMES[args.game]["env"], HELD[args.game]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    kinds, placed, screens = args.type or list(held), collections.defaultdict(list), collections.defaultdict(list)
    beside = {other for kind in kinds for other in held.get(kind, Held()).beside}
    for q in records.placed([Disc(image) for image in images], args.game, {*kinds, *beside}):
        placed[q.object["name"]].append(q)
        screens[q.short, q.path, q.cell].append(q)
    if set(kinds) - set(placed):
        sys.exit(f"{args.game}: the discs place no {', '.join(sorted(set(kinds) - set(placed)))}")
    for path in (*modules(SIDE), *(SITE / f"{name}_{args.game.lower()}.json" for name in SITE_DATA)):
        path.read_bytes()
    ready["names"] = world.names(args.game)
    work = []
    for kind in kinds:
        how = held.get(kind, Held())
        mine = [q for q in placed[kind] if f"{q.short} P{q.path}" not in how.but
                and not {f"{field}={value}" for field, value in q.object.get("fields", {}).items()} & set(how.but)]
        runs = [(q, q.words, "") for q in mine] + (list(made_up(args.game, kind, mine, how.but)) if how.made else [])
        cases = [Case(q, words, said, tuple(one for one in screens[q.short, q.path, q.cell] if one is q or
                                            one.object["name"] in how.beside), dice, args.ticks)
                 for q, words, said in runs for dice in how.dice]
        work += [(args.game, cases[k:k + BATCH], how) for k in range(0, len(cases), BATCH)]
    workers = max(1, min(len(work), os.cpu_count() or 1))
    with ProcessPoolExecutor(workers, initializer=begin, initargs=(args.game, images)) as pool:
        rans = [ran for batch in pool.map(check, work, chunksize=1) for ran in batch]
    failed = False
    for kind in kinds:
        said, parts = line(kind, [ran for ran in rans if ran.case.placed.object["name"] == kind], kind in held)
        print(said)
        failed |= parts and kind in held
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
