#!/usr/bin/env python3
"""Print what the PlayStation's reverb makes of the sound the site ships, off
the models in tools/oddmap/spu.py and tools/oddmap/voice.py: what
tests/unit/reverb.test.js holds the viewer's port of the reverb to.

    python3 tools/reverb_trace.py AO
    python3 tools/reverb_trace.py AE FallingItemLand BONEWERK --phase 0,1 --tail 44100
    python3 tools/reverb_trace.py AO --depth 16,23,-64

A game, then nothing or an effect's word and a bank. Nothing, for the preset
the game's index carries and the depth of each bank's levels with the output
volume it sets. An effect's word and a bank, for the game's call for the
effect there at its row's own volume, as tools/voice_trace.py makes it: each
voice drawn at its pitch through its envelope to its end, or where it would
sound past --frames frames, keyed off at --off and drawn for --frames
(default 66,150 and 110,250, a second and a half and two and a half), each
side as the SPU's voice volume takes it, and those sent to the reverb summed
into its input; then the unit's run over that input through the index's
preset at the depth of the bank's levels, for --tail frames past it (default
44,100), its left's turns on the frames of each --phase (default 0,1).
--depth prints the library's law over the words given instead. A list is
numbers between commas.

Two readings in it are the map's and live here, not in the models: a voice's
side multiplies its frames by the side over 0x4000, cut down, as the SPU's
published description has a fixed volume; and the voices sent to the reverb
are summed whole into its input, each side apart.

Prints JSON. For a game, its `preset` as the index carries it and `depths`,
each bank's `depth` and the output `volume` it sets. For a call, the `depth`
and the output `volume`, its `voices`, each its body's `file`, its `pitch`,
`left` and `right`, `adsr1` and `adsr2`, whether it is sent to the `reverb`,
its key-off (`off`) and its `frames`; the `input`, a side each; and `runs` by
phase, a side each. Samples are told by their `count`, their `digest`, the
SHA-1 of them as 32 bits each, the low byte first, their output never being
held to sixteen bits, the place of the first that `sounds`, the twelve from
there (`first`), the `last` four and their `peak`, the most of any.
"""
import argparse
import hashlib
import json
import struct
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import voice_trace  # noqa: E402
from oddmap import spu, voice  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.paths import SITE  # noqa: E402

FRAMES, OFF = 110250, 66150         # the frames a voice that would sound longer is drawn for, and keyed off at
TAIL = 44100                        # the frames the unit is run for past its input
FULL = 0x4000                       # a voice's side that multiplies its frames by one


def index(game_key):
    """the index the site ships for a game, which tools/voice_trace.py reads too"""
    return json.loads((SITE / GAMES[game_key]["sounds_file"]).read_text())


def depths(doc):
    """{a bank: the depth its levels name} of an index's levels, an ender's
    among them, refused where two levels that load one bank name two depths"""
    out = {}
    for level in doc["levels"].values():
        for held in (level, (level or {}).get("ender")):
            if held and out.setdefault(held["bank"], held["reverb"]) != held["reverb"]:
                raise ValueError(f"the levels that load {held['bank']} name two depths")
    return out


def drawn(tables, held, frames=FRAMES, off=OFF):
    """(the frames a voice is drawn for, its key-off or None): to its body's
    end, or where it would sound past so many, keyed off at the frame given
    and drawn for that many"""
    body = tables.bodies[held["file"]]
    form = spu.shape(body)
    ends = None if form.repeat else spu.ends(spu.SAMPLES * (form.end + 1), held["pitch"])
    return (ends, None) if ends is not None and ends <= frames else (frames, off)


def sided(samples, side):
    """a voice's frames at one of its sides, as the SPU's voice volume takes them"""
    return [sample * side // FULL for sample in samples]


def voiced(tables, word, name, frames=FRAMES, off=OFF):
    """[each voice the game's call keys at its row's own volume, with the
    frames it is drawn for and its key-off], [the input the reverb is sent of
    them, the left and the right]"""
    voices, inputs = [], [[], []]
    for held in voice_trace.call(tables, word, name):
        count, cut = drawn(tables, held, frames, off)
        samples = spu.heard(tables.bodies[held["file"]], held["pitch"], held["adsr1"], held["adsr2"], count, off=cut)
        voices.append({**{key: held[key] for key in ("file", "pitch", "left", "right", "adsr1", "adsr2", "reverb")},
                       "off": cut, "frames": count})
        if held["reverb"]:
            for side, into in zip((held["left"], held["right"]), inputs):
                into.extend([0] * (count - len(into)))
                for at, sample in enumerate(sided(samples, side)):
                    into[at] += sample
    return voices, inputs


def told(samples):
    """samples as the JSON tells them: how many, the SHA-1 of them as 32 bits
    each, the place of the first that sounds, the twelve from there, the last
    four and the most of any"""
    sounds = next((at for at, sample in enumerate(samples) if sample), None)
    return {"count": len(samples), "digest": hashlib.sha1(struct.pack(f"<{len(samples)}i", *samples)).hexdigest(),
            "sounds": sounds, "first": [] if sounds is None else samples[sounds:sounds + 12], "last": samples[-4:],
            "peak": max(map(abs, samples), default=0)}


def reverbed(preset, inputs, volume, frames, phase):
    """[the left, the right] the unit gives of two inputs through a preset as
    the index carries it, at an output volume's word a side"""
    return spu.unit(preset["registers"], preset["start"], inputs, (volume, volume), frames=frames, phase=phase)


def traced(game_key, word, name, phases=(0, 1), tail=TAIL, frames=FRAMES, off=OFF):
    """the call's voices and the reverb's input of them, and the unit's run over
    it at the depth of the bank's levels at each phase, as the JSON's object"""
    doc, tables = index(game_key), voice_trace.committed(game_key)
    word_of = depths(doc)[name]
    voices, inputs = voiced(tables, word, name, frames, off)
    length = max(map(len, inputs), default=0) + tail
    runs = {phase: [told(side) for side in reverbed(doc["reverb"], inputs, voice.depth(word_of), length, phase)]
            for phase in phases}
    return {"game": game_key, "effect": word, "bank": name, "depth": word_of, "volume": voice.depth(word_of),
            "voices": voices, "input": [told(side) for side in inputs], "runs": runs}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("game", choices=sorted(GAMES))
    ap.add_argument("what", nargs="*", help="an effect's word and a bank")
    ap.add_argument("--phase", default="0,1")
    ap.add_argument("--tail", default=str(TAIL))
    ap.add_argument("--frames", default=str(FRAMES))
    ap.add_argument("--off", default=str(OFF))
    ap.add_argument("--depth", default="")
    args = ap.parse_args(argv)

    def numbers(option):
        try:
            return [int(part, 0) for part in filter(None, getattr(args, option).split(","))]
        except ValueError:
            ap.error(f"--{option} takes whole numbers between commas")

    phases, (tail,), (frames,), (off,), words = (numbers(option) for option in ("phase", "tail", "frames", "off",
                                                                              "depth"))
    if any(phase not in (0, 1) for phase in phases) or not phases:
        ap.error("--phase takes 0, 1 or both, the parity of the frames the left takes its turns on")
    if not (SITE / GAMES[args.game]["sounds_file"]).is_file():
        sys.exit(f"the site ships no sound of {args.game}'s")
    try:
        if words:
            if args.what:
                ap.error("--depth takes the game alone")
            out = {"depths": {word: voice.depth(word) for word in words}}
        elif not args.what:
            doc = index(args.game)
            out = {"game": args.game, "preset": doc["reverb"],
                   "depths": {bank: {"depth": word, "volume": voice.depth(word)}
                              for bank, word in sorted(depths(doc).items())}}
        elif len(args.what) == 2:
            word, name = args.what
            if name not in voice_trace.committed(args.game).effects.get(word, (None, ()))[1]:
                sys.exit(f"the index lists no sound {word} in a bank {name}")
            out = traced(args.game, word, name, phases, tail, frames, off)
        else:
            ap.error("after the game comes nothing or an effect's word and a bank")
    except ValueError as refused:
        sys.exit(str(refused))
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
