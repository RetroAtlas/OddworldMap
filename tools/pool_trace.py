#!/usr/bin/env python3
"""Print what the sound library's allocator makes of a pool of voices put
through steps, off the model in tools/oddmap/voice.py: the runs
tests/unit/spu-pool.test.js holds the viewer's port of the allocator to.

    python3 tools/pool_trace.py AO "5 5 7@0/66/61 x0 ~6*2"
    python3 tools/pool_trace.py AE "x1 s4" --mask 6 --rest 1,32767,5,3
    python3 tools/pool_trace.py AO 3 --rest 1,9,0,5 --stood 4,1,0,0,5,6,0,9,0,5
    python3 tools/pool_trace.py --fixture tests/fixtures/pool-runs.json

A game and the steps of a run, a space between them, over the library as its
set-up leaves it. A step is a tone's priority, a tone keyed through a program
of its priority's own and answered by the place of the voice it is given, or
none; after `@` the kind, the program and the note it is keyed under as a
sequence's note is, with `/` between them; `x` and a place, the library's
key-off of the voice there, answered too; `n` and a kind, a program and a
note, its key-off of the note, answered by how many voices it keys off; `k`
and a kind, its key-off of a sequence's voices; `m` and in hexadecimal a mask,
the voices kept from the library from then on; `s` and in hexadecimal a mask,
the game's stop of its voices; or a blank: `~` and in hexadecimal the voices
it finds sounding, a bit each, the rest silent, then `@` and their level where
it is not the one a voice is keyed at, then `*` and how many such blanks run.
--mask is the voices kept from the library from the start, a bit each, --rest
what every voice not named stands as before the steps, whether it is on, its
level, its priority and its age, and --stood the voices named, each its place
and those four, end to end.

Prints JSON: the `answers` of the steps that answer and the `voices` the run
leaves, each whether it is on, its level, its priority and its age, end to
end. --fixture takes no game and writes the runs the viewer's port is held to
into the file named: the level a voice is keyed at, a pool as each game's
set-up leaves it, the games the model has no build of the library for with
its words for them, two pools of one game given voices apart, and the runs
below, each by what it shows and what it is handed.
"""
import argparse
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import fixture, voice  # noqa: E402
from oddmap.games import GAMES  # noqa: E402

BLANK = r"~([0-9a-f]+)(?:@(\d+))?(?:\*(\d+))?"     # a step that is a blank

# the games the model is to refuse a library of, none among them, and what its words for one hold
UNBUILT, REFUSED = (None, "ae", "ZZ", "constructor"), "no build of the library"

# the tones two pools of a game are given apart: two of the first's and one of the second's
APART = ("AE", 127, 0, 5)

# the runs the port is held to: what a run shows, its game, the voices kept from the library, every voice not
# named as it stands before the steps, the voices named, each its place and what it stands as, and the steps
RUNS = (
    ("a key-off of a note keys off every voice keyed under its kind, its program and its note",
     "AO", 0, None, (), "5@0/64/60 5@0/64/60 5@0/65/60 5@1/64/60 7@0/66/61 n0/64/60 ~1f"),
    ("a key-off of a note tells a kind, a program and a note by their low sixteen bits",
     "AE", 0, None, (), "5@0/64/60 5@256/64/60 n256/65600/60 n0/64/65596 n0/64/60"),
    ("a key-off of a sequence's voices keys off every voice keyed under its kind, by its low sixteen bits",
     "AO", 0, None, (), "5@0/64/60 5@256/64/61 5@1/64/62 5 k0 ~f k65792"),
    ("a voice keeps the kind and the program it is keyed under by their low sixteen bits, so that a key-off by those finds it",
     "AO", 0, None, (), "5@65536/64/60 5@0/65600/60 k0 n0/64/60"),
    ("Exoddus's key-offs of a note and of a sequence's voices pass over the voices kept from the library",
     "AE", 0, None, (), "5@0/64/60 5@0/64/60 5@3/64/60 m5 n0/64/60 k3 ~7"),
    ("a pool as the set-up leaves it gives its voices in their order",
     "AO", 0, None, (), "5 127 0"),
    ("the first voice that is off and silent is given, whatever ranks lower",
     "AO", 0, (1, 9, 0, 5), ((4, 1, 0, 0, 5), (6, 0, 9, 0, 5), (9, 0, 0, 0, 5), (12, 0, 0, 0, 5)), "3"),
    ("of the voices that rank no higher than a tone it is given the lowest in priority, then in level, then the oldest",
     "AO", 0, (1, 32767, 5, 3), ((7, 1, 32767, 2, 3), (9, 1, 256, 2, 3), (11, 1, 256, 2, 9), (13, 1, 256, 2, 9)), "2 5 5 200"),
    ("a tone that every voice ranks higher than is given none, and ages none",
     "AO", 0, (1, 32767, 5, 3), ((7, 1, 32767, 2, 3), (9, 1, 256, 2, 3)), "1"),
    ("a voice of a lower priority is taken with its own level, whatever went before",
     "AO", 0, (1, 256, 5, 3), ((7, 1, 32767, 2, 3), (9, 1, 512, 2, 3)), "5"),
    ("a voice of a lower priority is taken with its own age, whatever went before",
     "AO", 0, (1, 256, 5, 9), ((7, 1, 256, 2, 3), (9, 1, 256, 2, 5)), "5"),
    ("voices at the tone's own priority are told apart by their level, whatever their age",
     "AO", 0, (1, 32767, 5, 3), ((20, 1, 32766, 5, 3), (4, 1, 32767, 5, 4), (22, 1, 32767, 5, 9)), "5 5"),
    ("voices at the tone's own priority and one level are told apart by their age",
     "AO", 0, (1, 32767, 5, 3), ((4, 1, 32767, 5, 4),), "5 5 5"),
    ("every voice ages by a tone given a voice, an age coming round past sixteen bits",
     "AO", 0, None, ((5, 0, 0, 0, 65535),), "0"),
    ("an age past fifteen bits is older than none",
     "AO", 0, (1, 32767, 9, 3), ((0, 1, 32767, 4, 32768), (1, 1, 32767, 4, 5)), "4"),
    ("an age past fifteen bits is older than none where its voice ranks lower than the tone too",
     "AO", 0, (1, 32767, 9, 3), ((0, 1, 32767, 4, 32768), (1, 1, 32767, 4, 5)), "5"),
    ("an age past fifteen bits is younger than any",
     "AO", 0, (1, 32767, 9, 3), ((0, 1, 32767, 4, 5), (1, 1, 32767, 4, 32768)), "4"),
    ("the oldest age is the greatest of fifteen bits",
     "AO", 0, (1, 32767, 9, 3), ((0, 1, 32767, 4, 5), (1, 1, 32767, 4, 32767)), "4"),
    ("an age of sixteen bits set is younger than none",
     "AO", 0, (1, 32767, 9, 3), ((0, 1, 32767, 4, 0), (1, 1, 32767, 4, 65535)), "4"),
    ("of voices alike the first is given",
     "AO", 0, (1, 32767, 9, 3), ((0, 1, 32767, 4, 0), (1, 1, 32767, 4, 0)), "4"),
    ("a voice at the highest level and of no age is not taken at the tone's own priority",
     "AO", 0, (1, 65535, 4, 0), (), "4"),
    ("a voice at the highest level is taken at the tone's own priority once it has an age",
     "AO", 0, (1, 65535, 4, 0), ((3, 1, 65535, 4, 1),), "4"),
    ("a voice the mask keeps is passed over and does not age",
     "AE", 5, None, (), "7 7"),
    ("a mask of every voice gives none",
     "AE", 0xffffff, None, (), "7"),
    ("a mask's bit past the last voice keeps none",
     "AE", 0x1000000, None, (), "7"),
    ("a mask set in a pool of Oddysee's is kept as Exoddus's is",
     "AO", 5, None, (), "7 7"),
    ("a voice the mask keeps is passed over though it ranks lowest, and the places count it",
     "AE", 0x80, (1, 32767, 5, 3), ((7, 1, 32767, 0, 9), (9, 1, 32767, 2, 3)), "5 5"),
    ("Exoddus's reads a tone's priority signed, and one past 127 ranks above every voice",
     "AE", 0, (1, 32767, 127, 3), (), "128 127 200 0"),
    ("Oddysee's reads a tone's priority as it is",
     "AO", 0, (1, 32767, 127, 3), (), "128 127 200 0"),
    ("a priority under none is a bar every voice after it ranks under",
     "AE", 0, (1, 32767, 250, 3), ((7, 1, 32767, -1, 3),), "200 0 128 128"),
    ("a priority under none is a bar every voice after it ranks under, in Oddysee's pool too",
     "AO", 0, (1, 32767, 250, 3), ((7, 1, 32767, -1, 3),), "200 0 128 128"),
    ("a priority is read by its low byte",
     "AO", 0, None, (), "456 456"),
    ("a priority is read by its low byte, signed in Exoddus's",
     "AE", 0, None, (), "456 456"),
    ("a voice silent at fifteen blanks running is still held",
     "AO", 0, None, (), "0 ~0*15"),
    ("a voice silent at sixteen blanks running is let go",
     "AO", 0, None, (), "0 ~0*16"),
    ("every voice silent at sixteen blanks running is let go, whatever its place",
     "AO", 0, None, (), "0 0 ~0*16"),
    ("a voice keyed at the round's fifteenth place is still held at fourteen blanks of silence",
     "AO", 0, None, (), "~0*14 0 ~0*14"),
    ("a voice keyed at the round's fifteenth place is let go at fifteen blanks of silence",
     "AO", 0, None, (), "~0*14 0 ~0*15"),
    ("a voice that sounds at a blank is held until it has stood silent at every place but the last again",
     "AO", 0, None, (), "0 ~0*10 ~1 ~0*15"),
    ("a voice that sounded at a blank is let go a round of silence later",
     "AO", 0, None, (), "0 ~0*10 ~1 ~0*16"),
    ("a voice that sounds at the round's first place is held until it has stood silent there again",
     "AO", 0, None, (), "0 ~0*14 ~1 ~0*15"),
    ("a place of the round a voice sounds at forgets its silence there a round before",
     "AO", 0, None, (), "0 0 ~0*14 ~2*15 ~0*3"),
    ("a voice let go is given again, off and silent",
     "AO", 0, None, (), "0 0 ~2*16 9"),
    ("a tone given a voice leaves every other voice its silence",
     "AO", 0, None, (), "0 ~0*10 9 ~0*6"),
    ("a voice given again begins its silence again",
     "AO", 0, (1, 32767, 9, 3), ((0, 1, 32767, 0, 3),), "~fffffe*12 0 ~fffffe*15"),
    ("a voice given again is let go a round of silence after it",
     "AO", 0, (1, 32767, 9, 3), ((0, 1, 32767, 0, 3),), "~fffffe*12 0 ~fffffe*16"),
    ("a blank says the level each voice stands at, which the next tone weighs",
     "AO", 0, (1, 32767, 5, 3), (), "~ffffff@256 ~fffffb@256 5 5"),
    ("a voice silent at a blank and still held is not the first off and silent",
     "AO", 0, (1, 32767, 5, 3), (), "~fffdff 3"),
    ("a voice kept by the mask is let go as any other",
     "AE", 1, None, ((0, 1, 0, 3, 5),), "~0*16 7"),
    ("a voice keyed off is no longer on, and is given again only once the blanks have let it go",
     "AO", 0, None, (), "5 5 5 x1 5 ~d*16 5"),
    ("a key-off past the last voice keys none off, and one past sixteen bits keys off the voice its low sixteen name",
     "AO", 0, None, (), "5 5 x24 x65537 x65560 5"),
    ("a voice keyed off and still sounding ranks by its priority, its level and its age as one on does",
     "AE", 0, (1, 32767, 5, 3), ((3, 1, 32767, 5, 9),), "x7 5"),
    ("the game's stop keys off every voice its mask sets, and a bit past the last voice none",
     "AO", 0, None, (), "5 5 5 5 s1000005 ~a*16 5 5 5"),
    ("Exoddus's key-off by place and its stop key off the voices its mask keeps",
     "AE", 6, (1, 32767, 5, 3), (), "x1 s4"),
    ("a voice keyed off again answers none and stays off",
     "AO", 0, None, (), "5 x0 x0 ~0*16 5"),
    ("the game's stop of every voice keys each off, the last among them",
     "AO", 0, (1, 32767, 5, 3), (), "sffffff"),
)


def told(world):
    """every voice of a model's library, end to end: whether it is on, its level, its priority and its age"""
    return [word for held in world.voices for word in (int(held.on), held.level, held.priority, held.age)]


def replay(game, steps, mask=0, rest=None, stood=()):
    """(the model's library, what each step answers) for a run: the voices
    kept from the library, the voices stood by hand, then each step, a tone
    keyed through a program of its priority's own and answered by the place it
    is given, or None, or a sequence's note keyed under a kind through the
    program named, of one tone of its priority, answered so; a voice keyed off
    by its place and answered by the key-off; a note keyed off and answered by
    how many voices were; a sequence's voices keyed off; the voices kept from
    the library from then on; the game's stop of the voices of a mask; or a
    blank at the levels the step says"""
    tokens = steps.split(" ")
    noting = [token for token in tokens if "@" in token and token[0] != "~"]
    tones = sorted({int(token) for token in tokens if token[0] not in "~xsnkm" and token not in noting})
    noted = {voice.s16(int(token.split("@")[1].split("/")[1])): int(token.split("@")[0]) for token in noting}
    programs = {number: (127, voice.CENTRE, 1, [dict(priority=priority)]) for number, priority in enumerate(tones)}
    programs.update({number: (127, voice.CENTRE, 1, [dict(priority=priority)]) for number, priority in noted.items()})
    world = voice.World(game, ())
    number = world.open(voice.made_up(programs, (16,)))
    if mask:
        world.reserved = mask
    named = {place: fields for place, *fields in stood}
    for place, held in enumerate(world.voices):
        fields = named.get(place, rest)
        if fields:
            held.on, held.level, held.priority, held.age = fields[0] == 1, *fields[1:]
    given = []
    for token in tokens:
        blank = re.fullmatch(BLANK, token)
        if token[0] == "x":
            given.append(world.key_off(int(token[1:])))
        elif token[0] == "s":
            world.stop(int(token[1:], 16))
        elif token[0] == "n":
            kind, *rest_of = (int(part) for part in token[1:].split("/"))
            given.append(world.key_off_note(kind, number, *rest_of))
        elif token[0] == "k":
            world.key_off_kind(int(token[1:]))
        elif token[0] == "m":
            world.reserved = int(token[1:], 16)
        elif token in noting:
            kind, program, note = (int(part) for part in token.split("@")[1].split("/"))
            keyed = world.key_on_note(kind, number, program, note, 100, voice.CENTRE, 127, 127, 127)
            given.append(None if keyed in (-1, 0) else keyed.bit_length() - 1)
        elif not blank:
            keyed = world.key_on(number, tones.index(int(token)), 60, 100, 100)
            given.append(None if keyed == -1 else keyed.bit_length() - 1)
        else:
            sounding, level, times = int(blank[1], 16), int(blank[2] or voice.SOUNDING), int(blank[3] or 1)
            for _ in range(times):
                world.blank([level if sounding >> place & 1 else 0 for place in range(voice.VOICES)])
    return world, given


def run(game, steps, mask=0, rest=None, stood=()):
    """a run as the JSON tells it: what its steps answer and the voices it leaves"""
    world, given = replay(game, steps, mask, rest, stood)
    return {"answers": given, "voices": told(world)}


def port_runs():
    """the runs the viewer's port is held to: the level a voice is keyed at,
    a pool as each game's set-up leaves it, the games the model has no build
    of the library for with its words for them, two pools of one game given
    voices apart, and each of the runs with what it is handed"""
    for unbuilt in UNBUILT:
        try:
            voice.World(unbuilt, ())
        except ValueError as refused:
            if REFUSED in str(refused):
                continue
        raise ValueError(f"the model does not refuse a library of {unbuilt}'s in the words kept")
    game, first, second, third = APART
    effects, placed = replay(game, f"{first} {second} ~0")
    music, other = replay(game, str(third))
    return {
        "sounding": voice.SOUNDING,
        "idle": [{"game": game_key, "voices": told(voice.World(game_key, ()))} for game_key in GAMES],
        "unbuilt": {"games": list(UNBUILT), "refused": REFUSED},
        "apart": {"game": game, "tones": [first, second, third], "answers": placed + other,
                  "effects": told(effects)[:12], "music": told(music)[:8]},
        "runs": [{"for": why, "game": game_key, "mask": mask, "rest": rest and list(rest),
                  "stood": [list(held) for held in stood], "steps": steps, **run(game_key, steps, mask, rest, stood)}
                 for why, game_key, mask, rest, stood, steps in RUNS]}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("game", nargs="?", choices=sorted(GAMES))
    ap.add_argument("steps", nargs="?")
    ap.add_argument("--mask", default="0", help="the voices kept from the library, in hexadecimal")
    ap.add_argument("--rest", default="", help="every voice not named: on, level, priority, age")
    ap.add_argument("--stood", default="", help="the voices named: place, on, level, priority, age, end to end")
    ap.add_argument("--fixture", metavar="FILE", help="write the runs the viewer's port is held to")
    args = ap.parse_args(argv)
    if args.fixture:
        fixture.write(args.fixture, port_runs())
        print(f"the port's runs -> {args.fixture}")
        return
    if not args.game or not args.steps:
        ap.error("a game and the steps of a run")
    try:
        rest = [int(part) for part in filter(None, args.rest.split(","))]
        stood = [int(part) for part in filter(None, args.stood.split(","))]
        mask = int(args.mask, 16)
    except ValueError:
        ap.error("--mask takes a hexadecimal number, --rest and --stood whole numbers between commas")
    if len(rest) not in (0, 4) or len(stood) % 5:
        ap.error("--rest takes four numbers and --stood five a voice")
    named = [stood[at:at + 5] for at in range(0, len(stood), 5)]
    print(json.dumps({"game": args.game, "steps": args.steps, **run(args.game, args.steps, mask, rest or None, named)},
                     indent=1))


if __name__ == "__main__":
    main()
