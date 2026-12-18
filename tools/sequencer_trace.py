#!/usr/bin/env python3
"""Print what the PlayStation's sequencer makes of a sequence, off the model in
tools/oddmap/sequencer.py: the runs a port of the sequencer is to be held to.

    python3 tools/sequencer_trace.py --game AO
    python3 tools/sequencer_trace.py --game AE --sequence OHM GUN --repeat 2 --left 90 --right 40 --rate 50
    python3 tools/sequencer_trace.py --game AO --hand
    python3 tools/sequencer_trace.py --fixture tests/fixtures/sequencer-runs.json

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE, Exoddus taking both
of its discs: a sequence is its chunk in the sequence files a level names that
the discs' archives hold, its bytes to be alike wherever it lies. With
--sequence, a run of each sequence named: --repeat, the count its play is
handed (default 1, none for good), --left and --right, its two volumes
(default 127), --rate, the blanks a second (default 60, a PAL console's 50),
and --stop, the blank the library's stop is called at (default none). With
--hand, the runs over the chunks made up for what the discs' do not reach,
which need no disc. With --fixture, the runs the viewer's port is held to,
written to the file named, which needs neither a disc nor a game: four
timings, the chunk cut short of its track's end with the model's words for
it, the chunks made up, each game's runs by hand over them with the runs
beside those, and every sequence the site ships run the seven ways an
exemplar is, a run by what it is handed and its calls by their count and
digest. With none of them, every sequence the census of the game's
calls names that the discs hold, each by its plain run's digest, and in full
the runs of each exemplar the discs hold: plain, twice over, played again
halfway through its first lap while it plays, stopped and played again in
one blank there, for good stopped by the library's stop after two laps and a
half, at a PAL console's rate, and at volumes past a byte.

The sequence is opened in the library's first slot, so its voices are keyed
under kind none, and its bank is the caller's, which the calls leave out.

Prints JSON. A run is the beats a minute and a blank's step its open sets
(`bpm`, `step`), the two volumes its play is left with (`left`, `right`), the
blank it stood still at (`blanks`), how often the library's test answered
that it plays, asked after each thing done to it later and after each blank's
tick (`plays`), its `calls`, each the blank it is made at, what it asks of the
library's voices and what it hands them: a note keyed on its program, note,
velocity and pan (`key_on`), a note keyed off its program and note (`key_off`),
a bend its program and value (`bend`), a change of a program's volume its
program, value and pan (`volume`), and every voice of the sequence keyed off
nothing (`off`); and the `digest`, the SHA-1 of the calls as compact JSON. A
run the model refuses is what it says (`refused`). Of every sequence the census
names, a run is its `blanks`, how many `calls` and their `digest`. A run by
hand carries what it is for, the plan it is run under, what is done to it later
each a blank and a stop or a play with its count, and the refusal its chunk
says the model is to make of it (`refusal`).
"""
import argparse
import hashlib
import json
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import fixture, sequencer  # noqa: E402
from oddmap.disc import Disc  # noqa: E402
from oddmap.exe import executable  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.paths import SITE  # noqa: E402
from sequencer_verify import held, lap  # noqa: E402

EXEMPLARS = {
    "GUN": "a delay before its first note",
    "OHM": "three channels",
    "POSITIV9": "nine notes at once",
    "FLEECHES": "a first delay",
    "D1AMB": "bends",
    "SV_2_1": "controller 7",
}

# the timings the port is held to, each a resolution, a tempo and a rate, none for a console's own
TIMINGS = ((480, 500000, None), (480, 500000, 50), (89, 15000000, None), (9, 1000000, None))

# the model's runs beside those by hand: what each is for, the run by hand whose chunk it takes, its plan
BESIDE = (
    ("a volume of none handed to the library's change of volumes", "a volume of none",
     sequencer.Plan(1, 0, 0, sequencer.RATE, 0, 1, 4000, (), ())),
    ("a first delta waited again after a stop and a play in one blank", "a first delta waited",
     sequencer.Plan(1, 127, 127, sequencer.RATE, 0, 1, 4000, (), ((60, "stop", None), (60, "play", 1)))),
)


def run(game, body, repeat=1, left=127, right=127, rate=sequencer.RATE, later=(), limit=1_000_000, hand=()):
    """a sequence's run by the model: opened, given its two volumes, played,
    the fields of its record stood by hand, each a name, or a name and a
    channel, with its number, and stepped until it stands still with nothing
    more to be done to it or `limit` blanks have passed, each of `later`, a
    blank and the library's stop or a play with its count, done before that
    blank's tick, the library's test that it plays asked after each of them
    and after each blank's tick"""
    try:
        seq = sequencer.Sequence(game, body, rate=rate)
        seq.volumes(left, right)
        seq.play(repeat)
        for field, value in hand:
            if isinstance(field, tuple):
                getattr(seq, field[0])[field[1]] = value
            else:
                setattr(seq, field, value)
        out, blanks = {"bpm": seq.bpm, "step": seq.step, "left": seq.left, "right": seq.right}, limit
        calls, plays = [], 0
        for tick in range(limit):
            for at, what, count in later:
                if at != tick:
                    continue
                if what == "stop":
                    calls += [[tick, call[0], *call[3:]] for call in seq.stop()]
                else:
                    seq.play(count)
                plays += seq.playing
            calls += [[tick, call[0], *call[3:]] for call in seq.tick()]
            plays += seq.playing
            if not seq.flags and all(at <= tick for at, _what, _count in later):
                blanks = tick + 1
                break
    except sequencer.Refused as e:
        return {"refused": str(e)}
    return {**out, "blanks": blanks, "plays": plays, "calls": calls, "digest": digest(calls)}


def digest(calls):
    """the SHA-1 of a run's calls as compact JSON"""
    return hashlib.sha1(json.dumps(calls, separators=(",", ":")).encode()).hexdigest()


def handed(repeat=1, left=127, right=127, rate=sequencer.RATE, hand=(), later=(), limit=1_000_000):
    """what a run is handed, by name"""
    return {"repeat": repeat, "left": left, "right": right, "rate": rate, "hand": hand, "later": later,
            "limit": limit}


def ways(game, body):
    """the seven ways an exemplar is run, each by its name and what its run is
    handed: plain, twice over, played again halfway through its first lap
    while it plays, stopped and played again in one blank there, for good
    stopped after two laps and a half, at a PAL console's rate and at
    volumes past a byte"""
    laps = lap(game, body)
    half = max(1, laps // 2)
    return [("plain", handed()), ("twice", handed(2)),
            ("played again", handed(2, later=((half, "play", 2),))),
            ("stopped and played", handed(later=((half, "stop", None), (half, "play", 1)))),
            ("for good", handed(0, later=((max(1, 5 * laps // 2), "stop", None),))),
            ("PAL", handed(rate=50)), ("past a byte", handed(left=0x10000, right=300))]


def exemplar(game, body):
    """an exemplar's runs, by the name of each of the ways it is run"""
    return {name: run(game, body, **made) for name, made in ways(game, body)}


def by_hand(game):
    """the runs over the chunks made up, each with what it is for, its plan
    and the refusal its chunk says the model is to make of it"""
    out = []
    for name, body, made, refusal in sequencer.by_hand():
        for plan in made:
            out.append({"for": name, "refusal": refusal, "repeat": plan.repeat, "left": plan.left,
                        "right": plan.right, "rate": plan.rate,
                        "hand": [[*field, value] if isinstance(field, tuple) else [field, value]
                                 for field, value in plan.hand], "later": [list(event) for event in plan.later],
                        **run(game, body, plan.repeat, plan.left, plan.right, plan.rate, plan.later, plan.limit,
                              plan.hand)})
    return out


def under(plan):
    """what a run under a plan of the model's is handed"""
    return handed(plan.repeat, plan.left, plan.right, plan.rate, plan.hand, plan.later, plan.limit)


def case(why, game, bytes_at, made, body, **said):
    """a run as the port's file holds it: what it is for, its game, where its
    bytes are, what it is handed, whatever else is said of it, and what the
    model makes of it, its calls by their count and their digest, or the
    words it is refused in"""
    got = run(game, body, **made)
    if "refused" not in got:
        got = {**got, "calls": len(got["calls"])}
    hand = [[*field, value] if isinstance(field, tuple) else [field, value] for field, value in made["hand"]]
    return {"for": why, "game": game, **bytes_at, **made, "hand": hand,
            "later": [list(event) for event in made["later"]], **said, "run": got}


def port_runs():
    """the runs the viewer's port is held to: four timings, the chunk cut short
    of its track's end with the model's words for it, the chunks made up,
    each game's runs by hand over them and the runs beside those, and every
    sequence the site ships run the ways an exemplar is"""
    made_up = list(sequencer.by_hand())
    bodies = list(dict.fromkeys(body.hex() for _name, body, _plans, _refusal in made_up))
    at = {name: bodies.index(body.hex()) for name, body, _plans, _refusal in made_up}
    hand = [case(name, game, {"chunk": at[name]}, under(plan), body, refusal=refusal)
            for game in GAMES for name, body, plans, refusal in made_up for plan in plans]
    beside = [case(why, game, {"chunk": at[of]}, under(plan), bytes.fromhex(bodies[at[of]]))
              for game in GAMES for why, of, plan in BESIDE]
    shipped = []
    for game in GAMES:
        index = json.loads((SITE / f"sounds_{game.lower()}.json").read_text())
        for file in dict.fromkeys(sound["file"] for sound in index["sounds"].values() if sound.get("file")):
            body = (SITE / file).read_bytes()
            shipped += [case(name, game, {"file": file}, made, body) for name, made in ways(game, body)]
    return {
        "timings": [{"resolution": resolution, "tempo": tempo, "rate": rate,
                     "timing": list(sequencer.timing(resolution, tempo, *([] if rate is None else [rate])))}
                    for resolution, tempo, rate in TIMINGS],
        "cut": {"chunk": sequencer.chunk(sequencer.notes(2))[:-4].hex(), "refused": sequencer.RUN_OUT},
        "chunks": bodies, "hand": hand, "beside": beside, "shipped": shipped}


def chunks(images, game):
    """{a sequence's name: its bytes} over every disc given, alike on each"""
    out = {}
    for image in images:
        for name, body in held(image, game, executable(Disc(image))[1]).items():
            if out.setdefault(name, body) != body:
                raise SystemExit(f"{name} is not the same bytes on every disc")
    return out


def named(game):
    """the sequences the census of the game's calls names"""
    return json.loads((HERE / "data" / f"sound_calls_{game.lower()}.json").read_text())["sequences"]


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--game", choices=sorted(GAMES), help="required but with --fixture")
    ap.add_argument("--disc", nargs="+", help="the game's disc images (default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    ap.add_argument("--sequence", nargs="+", metavar="NAME", help="run these sequences, by their names")
    ap.add_argument("--hand", action="store_true", help="the runs over the chunks made up")
    ap.add_argument("--fixture", metavar="FILE", help="write the runs the viewer's port is held to")
    ap.add_argument("--repeat", type=int, default=1)
    ap.add_argument("--left", type=int, default=127)
    ap.add_argument("--right", type=int, default=127)
    ap.add_argument("--rate", type=int, default=sequencer.RATE)
    ap.add_argument("--stop", type=int)
    args = ap.parse_args(argv)
    if args.fixture:
        fixture.write(args.fixture, port_runs())
        print(f"the port's runs -> {args.fixture}")
        return
    if not args.game:
        ap.error("no game: pass --game")
    if args.hand:
        print(json.dumps({"game": args.game, "hand": by_hand(args.game)}, indent=1))
        return
    env = GAMES[args.game]["env"]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    held_ = chunks(images, args.game)
    if args.sequence:
        missing = [name for name in args.sequence if name not in held_]
        if missing:
            ap.error(f"no sequence {', '.join(missing)} in the discs' archives")
        print(json.dumps({"game": args.game, "runs": {
            name: run(args.game, held_[name], args.repeat, args.left, args.right, args.rate,
                      () if args.stop is None else ((args.stop, "stop", None),))
            for name in args.sequence}}, indent=1))
        return
    sequences = {}
    for name in named(args.game):
        if name in held_:
            got = run(args.game, held_[name])
            sequences[name] = got if "refused" in got else {"blanks": got["blanks"], "calls": len(got["calls"]),
                                                            "digest": got["digest"]}
    print(json.dumps({"game": args.game, "sequences": sequences,
                      "exemplars": {name: {"for": why, **exemplar(args.game, held_[name])}
                                    for name, why in EXEMPLARS.items() if name in held_}}, indent=1))


if __name__ == "__main__":
    main()
