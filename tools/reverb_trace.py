#!/usr/bin/env python3
"""Print what the PlayStation's reverb makes of the sound the site ships, off
the models in tools/oddmap/spu.py and tools/oddmap/voice.py: what
tests/unit/reverb.test.js holds the viewer's port of the reverb to.

    python3 tools/reverb_trace.py AO
    python3 tools/reverb_trace.py AE FallingItemLand BONEWERK --phase 0,1 --tail 44100
    python3 tools/reverb_trace.py AO --depth 16,23,-64
    python3 tools/reverb_trace.py --fixture tests/fixtures/reverb-runs.json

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
numbers between commas. --fixture takes no game and writes the runs the
viewer's port is held to into the file named: the frames a voice is drawn
for, keyed off at and run past, the frames Studio Large's response to a
sample lasts, the output volume of each of some depths and of the depth each
bank's levels name, the word of each game's main volume, runs of the trace's
own over inputs it makes up, and the unit's run over some of the site's
calls, samples told by their count, digest, first that sounds and peak.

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
from oddmap import fixture, spu, voice  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.paths import SITE  # noqa: E402

FRAMES, OFF = 110250, 66150         # the frames a voice that would sound longer is drawn for, and keyed off at
TAIL = 44100                        # the frames the unit is run for past its input
FULL = 0x4000                       # a voice's side that multiplies its frames by one

# the words of a level's depth the port's file gives the output volume of
DEPTHS = (16, 23, 24, 32, 0, 1, 64, -64, 127, 128, 255, -1, 32767, 65552)

# a preset of the trace's own, in a ring of 0x400 halves
SMALL = {"vLIN": 32767, "vRIN": 32767, "vIIR": 32767, "vWALL": 32767, "vCOMB1": 32767, "vCOMB3": 16384,
         "vAPF1": 16384, "vAPF2": 57344, "mLSAME": 64, "mRSAME": 192, "dLSAME": 60, "dRSAME": 188,
         "mLCOMB1": 48, "mRCOMB1": 176, "mLCOMB3": 68, "mRCOMB3": 196, "mLDIFF": 80, "mRDIFF": 208,
         "dLDIFF": 204, "dRDIFF": 76, "mLAPF1": 16, "mRAPF1": 144, "mLAPF2": 24, "mRAPF2": 152, "dAPF1": 4,
         "dAPF2": 2}

# runs of the trace's own, a rule each that Studio Large cannot show beside Studio Large's own: what a run is for,
# the words of its registers, none else, or the game's preset, the work area's start, the input it makes up, the
# output volume's two words, the frames and the parity of the left's turns
OWN = (
    ("Studio Large's answer to a sample on the left, on the left's turn",
     "LARGE", "LARGE",
     ("impulse", 0, 32767), (32767, 32767), 6000, 0),
    ("Studio Large's answer to a sample on the left, on the right's turn",
     "LARGE", "LARGE",
     ("impulse", 0, 32767), (32767, 32767), 6000, 1),
    ("Studio Large's answer to a sample on the right",
     "LARGE", "LARGE",
     ("impulse", 1, 32767), (32767, 32767), 6000, 0),
    ("Studio Large over a loud low square at the deepest depth",
     "LARGE", "LARGE",
     ("square", 24576, 200, 2000, 100), (8256, 8256), 12000, 0),
    ("Studio Large over noise on both sides, the right's output volume negative",
     "LARGE", "LARGE",
     ("noise", 3000, 3000, 7), (8256, 49152), 9000, 1),
    ("reflections and filters a loud square holds to sixteen bits",
     SMALL, 0xFF00,
     ("square", 32767, 50, 600, 0), (32767, 32767), 3000, 0),
    ("echoes of the places their turn writes before them, a filter's back of the place the other filter writes after it",
     {**SMALL, "vIIR": 16384, "vWALL": 8192, "vCOMB3": 0, "mLCOMB1": 64, "mRCOMB1": 192, "mLAPF2": 18,
      "mRAPF2": 146, "vCOMB2": 16384, "mLCOMB2": 80, "mRCOMB2": 208}, 0xFF00,
     ("square", 12288, 40, 400, 20), (32767, 32767), 3000, 1),
    ("the other side's displacement read before the same side's reflection is written, where each side's two coincide",
     {**SMALL, "vIIR": 16384, "vWALL": 8192, "vCOMB2": 16384, "vCOMB3": 12000, "vCOMB4": 9000, "mLCOMB2": 52,
      "mRCOMB2": 180, "mLCOMB4": 72, "mRCOMB4": 200, "dLDIFF": 192, "dRDIFF": 64}, 0xFF00,
     ("square", 12288, 50, 600, 0), (32767, 32767), 3000, 0),
    ("the first echo read before the other side's reflection is written, where the two coincide",
     {**SMALL, "vIIR": 16384, "vWALL": 8192, "vCOMB2": 16384, "vCOMB3": 12000, "vCOMB4": 9000, "mLCOMB1": 80,
      "mLCOMB2": 52, "mRCOMB2": 180, "mLCOMB4": 72, "mRCOMB4": 200}, 0xFF00,
     ("square", 12288, 50, 600, 0), (32767, 32767), 3000, 0),
    ("the third echo read after the other side's reflection is written, where the two coincide",
     {**SMALL, "vIIR": 16384, "vWALL": 8192, "vCOMB2": 16384, "vCOMB3": 12000, "vCOMB4": 9000, "mLCOMB2": 52,
      "mRCOMB2": 180, "mLCOMB3": 80, "mLCOMB4": 72, "mRCOMB4": 200}, 0xFF00,
     ("square", 12288, 50, 600, 0), (32767, 32767), 3000, 0),
    ("the fourth echo read after the other side's reflection is written, where the two coincide",
     {**SMALL, "vIIR": 16384, "vWALL": 8192, "vCOMB2": 16384, "vCOMB3": 12000, "vCOMB4": 9000, "mLCOMB2": 52,
      "mRCOMB2": 180, "mLCOMB4": 80, "mRCOMB4": 200}, 0xFF00,
     ("square", 12288, 50, 600, 0), (32767, 32767), 3000, 0),
    ("an address past a whole ring, which goes round it again",
     {**SMALL, "mLSAME": 384, "mRDIFF": 464}, 0xFF00,
     ("square", 8192, 60, 600, 30), (32767, 32767), 3000, 0),
    ("a filter's back before the buffer's place",
     {**SMALL, "mLAPF1": 2, "dAPF1": 32}, 0xFF00,
     ("square", 8192, 60, 600, 30), (32767, 32767), 3000, 0),
    ("input volumes of -0x8000, which turn the wet over",
     {**SMALL, "vLIN": 32768, "vRIN": 32768}, 0xFF00,
     ("square", 8192, 60, 600, 30), (32767, 32767), 3000, 0),
    ("a vIIR of -0x7FFF, the least the model takes",
     {**SMALL, "vIIR": 32769}, 0xFF00,
     ("square", 8192, 60, 600, 30), (16384, 16384), 3000, 1),
    ("an input past sixteen bits, held after the taps",
     SMALL, 0xFF00,
     ("impulse", 0, 131072), (32767, 32767), 3000, 0),
)

# the calls of the site's the unit is run over, the loudest that pass sixteen bits in it among them: a game, an
# effect's word, a bank and the parity of the left's turns
VOICES = (("AE", "FallingItemLand", "BONEWERK", 0), ("AE", "FallingItemLand", "BONEWERK", 1),
          ("AO", "FallingItemLand", "D2ENDER", 0), ("AO", "FallingItemLand", "D2ENDER", 1),
          ("AE", "FallingItemHit", "BAENDER", 1), ("AO", "RingBellHammer", "D1SNDFX", 0),
          ("AE", "LCDScreen", "BONEWERK", 1), ("AO", "HintFly", "E1SNDFX", 0))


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


def made(kind, *args):
    """[the left, the right] of an input a run makes up: a sample on one side
    on the first frame, a square wave on the left with the right its negated
    half a run of frames later, or noise of an amplitude on both"""
    if kind == "impulse":
        side, value = args
        return [[value], [0]] if side == 0 else [[0], [value]]
    if kind == "square":
        level, half, count, late = args
        left = [(level, -level)[frame // half % 2] for frame in range(count)]
        return [left, [-sample // 2 for sample in left[late:]]]
    level, count, seed = args
    out = [[], []]
    for frame in range(count):
        for side in (0, 1):
            seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
            out[side].append(seed % (2 * level + 1) - level)
    return out


def brief(samples):
    """samples as the port's file tells them: how many, their digest, the place
    of the first that sounds and the most of any"""
    held = told(samples)
    return {key: held[key] for key in ("count", "digest", "sounds", "peak")}


def port_runs():
    """the runs the viewer's port is held to: the frames a voice is drawn for,
    keyed off at and run past, the frames Studio Large's response to a sample
    lasts, the output volume of each depth and of each bank's, a game's banks
    in its index's order, each game's main volume's word, the runs of the
    trace's own and the unit's run over the site's calls at the depth of
    their bank's levels"""
    docs = {game: index(game) for game in GAMES}
    tables = {game: voice_trace.committed(game) for game in docs}
    preset = docs["AO"]["reverb"]
    own, voices = [], []
    for why, words, start, makes, volumes, frames, phase in OWN:
        registers = preset["registers"] if words == "LARGE" else {**dict.fromkeys(spu.REVERB, 0), **words}
        sides = spu.unit(registers, preset["start"] if start == "LARGE" else start, made(*makes), volumes,
                         frames=frames, phase=phase)
        own.append({"for": why, "registers": words, "start": start, "input": list(makes), "volumes": list(volumes),
                    "frames": frames, "phase": phase, "left": brief(sides[0]), "right": brief(sides[1])})
    for game, word, name, phase in VOICES:
        _, sent = voiced(tables[game], word, name)
        volume = voice.depth(depths(docs[game])[name])
        sides = reverbed(docs[game]["reverb"], sent, volume, max(map(len, sent)) + TAIL, phase)
        voices.append({"game": game, "effect": word, "bank": name, "phase": phase, "left": brief(sides[0]),
                       "right": brief(sides[1])})
    return {"drawn": {"frames": FRAMES, "off": OFF, "tail": TAIL},
            "response": len(spu.response(preset["registers"], preset["start"], 1)[0]),
            "depths": [{"word": word, "volume": voice.depth(word)} for word in DEPTHS],
            "banks": [{"game": game, "bank": name, "volume": voice.depth(named[name])}
                      for game, doc in docs.items() for named in [depths(doc)] for name in doc["banks"] if name in named],
            "mains": [{"game": game, "main": voice.main(doc["volume"])} for game, doc in docs.items()],
            "own": own, "voices": voices}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("game", nargs="?", choices=sorted(GAMES))
    ap.add_argument("what", nargs="*", help="an effect's word and a bank")
    ap.add_argument("--phase", default="0,1")
    ap.add_argument("--tail", default=str(TAIL))
    ap.add_argument("--frames", default=str(FRAMES))
    ap.add_argument("--off", default=str(OFF))
    ap.add_argument("--depth", default="")
    ap.add_argument("--fixture", metavar="FILE", help="write the runs the viewer's port is held to")
    args = ap.parse_args(argv)
    if args.fixture:
        fixture.write(args.fixture, port_runs())
        print(f"the port's runs -> {args.fixture}")
        return
    if not args.game:
        ap.error("a game comes first")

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
