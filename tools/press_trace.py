#!/usr/bin/env python3
"""Write what a press of a card's sound plays, by the models in
tools/oddmap/voice.py, tools/oddmap/sequencer.py and tools/oddmap/spu.py: the
runs tests/unit/soundmix-press.test.js and tests/unit/soundmix-edges.test.js
hold the viewer's press to.

    python3 tools/press_trace.py --fixture tests/fixtures/press-runs.json
    python3 tools/press_trace.py --fixture tests/fixtures/press-edges-runs.json

The file's name chooses what is written. `press-runs.json`: every sound of
the cards' catalogue in every bank that keys one of its calls or whose index
carries the sequence a call plays, at the low end of its rolls and, where it
rolls, at the high, a line a press, the banks it is the same in named
together; each voice those presses play drawn once, by the digest of its
frames; and calls and sequences made up, a rule each: a call held, re-keyed
and made some frames into its moment, a body that goes round keyed off, and
sequences played in Oddysee's Stock Yards bank, a line a voice.
`press-edges-runs.json`: a bank made up for the rules of a press's pool that
no shipped bank shows, with the voices of its sequences, a rule each.

How a press schedules its voices is the map's and no rule of the console's,
and its reading lives here: a press makes each of its calls at its blank in
one library of the model's, a row through the game's player, a note with no
row through the game's player of one, a sequence started under a kind of its
own, each tone of each of its notes a key-on at the blank the sequencer keys
it at; a place is told free or taken by the level the SPU reports a blank
behind; a voice is keyed off at its hold, at its note's key-off or at its
sequence's, cut where a later tone takes its place, and drawn for as many
frames as it sounds or to its cut; and a press's dice bring each of its rolls
to an end. What the ports beneath a press make of those calls is the models'.

The files are JSON, a case a line under each name, each row in the order its
table's comment below gives.
"""
import argparse
import collections
import concurrent.futures
import functools
import itertools
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import voice_trace  # noqa: E402
from law_trace import holds  # noqa: E402
from oddmap import fixture, sequencer, sounds, spu, voice  # noqa: E402
from oddmap.fixed import s16  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.paths import SITE  # noqa: E402
from oddmap.sound import Effect, Tone  # noqa: E402
from spu_trace import LONGEST, refuses  # noqa: E402

KIND = 0                            # the kind a press's sequence keys its voices under, its slot's and its track's
CHANNEL = 127                       # a channel's volume, which no sequence the emit carries changes
BLANKS = 2                          # the vertical blanks to a tick of the engine's
BLANK = voice.HERTZ // (BLANKS * 30)    # the frames the SPU gives from one blank to the next
MINUTE = 3600                       # the blanks a press follows a sequence through
ROWS, NOTES = 2, 1                  # the numbers a press opens a row's bank and a sequence's note's under
LONE = 0                            # the number it opens a note with no row's under, as the game's loader does
GAME, WORD, BANK = "AO", "HintFly", "E1SNDFX"      # the game, the sound and the bank the calls made up are of

# a call held, and what sets apart the same re-keyed and made some ticks into its moment
HELD = {"routine": "plain", "effect": WORD, "volume": 30, "pitch": 0, "hold": 300}
APART = ({}, {"hold": None, "rekey": 5}, {"hold": None, "tick": 4})
# a body that goes round, which only a key-off ends, a pitch and the frame it is keyed off at
LOOPED = {"body": bytes([0, 6] + [0] * 14 + [0, 3] + [0] * 14).hex(), "pitch": 0x1000, "off": 1470}
# sequences made up: four tones a note, a burst that fills the pool, a loop, and a note keyed off as it cuts
TUNES = {
    "tune": "705145530000000101e007a120040200c00200c10400c20900c30d00c40c00903c641091247010912570109227500092270010933"
            "c7f1094285a0494295b04942a5c04942c5d0494285e0494295f04942a6004942c61049428620494296304942a6404942c65049428"
            "660494296704942a6804942c690494286a0494296b04942a6c04942c6d0494286e0494296f04942a7004942c71049428720494297"
            "310903c00009124000091250000933c00029428000294290002942a0002942c00029428000294290002942a0002942c0002942800"
            "0294290002942a0002942c00029428000294290002942a0002942c00029428000294290002942a0002942c0002942800029429000"
            "2942a0002942c000294280002942900836091246410912664409124000091260000ff2f0000",
    "loop": "705145530000000101e007a120040200c10400912464289124000091265a2891260000ff2f0000",
    "refused": "705145530000000101e007a120040200c00200c10400c20900c30d00c40c00903c6410912470109125701092275000922700109"
               "33c7f1094285a0494295b04942a5c04942c5d0494285e0494295f04942a6004942c61049428620494296304942a6404942c6504"
               "9428660494296704942a6804942c690494286a0494296b04942a6c04942c6d0494286e0494296f04942a7004942c71049428720"
               "494297304903c00009124000091250000933c00029428000294290002942a0002942c00029428000294290002942a0002942c00"
               "029428000294290002942a0002942c00029428000294290002942a0002942c00029428000294290002942a0002942c000294280"
               "00294290002942a0002942c000294280002942900836091246410912664409124000091260000ff2f0000"}
SEQUENCES = (("tune", {"sides": [127, 127], "repeat": 1}), ("loop", {"sides": [5, 200], "repeat": 0, "hold": 15}))
REFUSED = {"tune": "refused", "call": {"sides": [127, 127], "repeat": 1},
           "why": "a note keyed off in the blank it took a sounding voice's place in"}

# a bank made up: bodies, a plain tone, each tone's body and what sets it apart, the tones a key keys, sequences
MADE = {
    "bodies": {"short": [4, False], "round": [4, True], "long": [105, False], "fit": [56, False]},
    "plain": {"priority": 0, "mode": 0, "volume": 127, "pan": 64, "centre": 60, "shift": 0, "adsr1": 15,
              "adsr2": 8138},
    "tones": {
        "holder": ["round", {"priority": 40}], "filler": ["round", {"priority": 50}],
        "low": ["short", {"priority": 20}], "high": ["short", {"priority": 30}],
        "brief": ["short", {"priority": 30}], "ending": ["long", {"priority": 60, "adsr2": 8148}],
        "fitted": ["fit", {"priority": 60, "adsr2": 8148}], "taker": ["short", {"priority": 45}],
        "falling": ["round", {"priority": 30, "adsr1": 16}],
        "rising": ["round", {"priority": 30, "adsr1": 12815, "adsr2": 8128}], "chooser": ["short", {"priority": 35}]},
    "keys": {
        "0/60": [["holder", 22]], "1/60": [["filler", 1]], "2/60": [["low", 1], ["high", 1]], "3/60": [["brief", 1]],
        "4/60": [["brief", 1]], "5/60": [["ending", 1]], "6/60": [["taker", 1]], "7/61": [["fitted", 1]],
        "8/60": [["falling", 1]], "9/60": [["rising", 1]], "10/60": [["chooser", 1]]},
    "sequences": {
        "cut": [[0, 0, "program", 0], [0, 1, "program", 1], [0, 2, "program", 2], [0, 0, "on", 60], [0, 1, "on", 60],
                [2, 2, "on", 60], [3, 2, "off", 60], [5, 0, "off", 60]],
        "unkeyed": [[0, 0, "program", 0], [0, 1, "program", 1], [0, 2, "program", 3], [0, 3, "program", 4],
                    [0, 0, "on", 60], [0, 1, "on", 60], [2, 2, "on", 60], [3, 2, "off", 60], [10, 3, "on", 60],
                    [10, 3, "off", 60], [12, 3, "on", 60], [14, 3, "off", 60], [16, 0, "off", 60]],
        "late": [[0, 0, "program", 0], [0, 1, "program", 1], [0, 2, "program", 5], [0, 3, "program", 6],
                 [0, 0, "on", 60], [0, 1, "on", 60], [2, 2, "on", 60], [3, 2, "off", 60], [6, 3, "on", 60],
                 [7, 3, "off", 60], [9, 0, "off", 60]],
        "end": [[0, 0, "program", 0], [0, 1, "program", 1], [0, 2, "program", 7], [0, 3, "program", 6],
                [0, 0, "on", 60], [0, 1, "on", 60], [2, 2, "on", 61], [3, 2, "off", 61], [5, 3, "on", 60],
                [6, 3, "off", 60], [8, 0, "off", 60]],
        "release": [[0, 0, "program", 0], [0, 2, "program", 8], [0, 3, "program", 9], [0, 4, "program", 10],
                    [0, 0, "on", 60], [2, 2, "on", 60], [2, 3, "on", 60], [3, 2, "off", 60], [4, 4, "on", 60],
                    [5, 4, "off", 60], [7, 0, "off", 60]]}}
EDGE = {"sides": [127, 127], "repeat": 1}          # the call each of its sequences is played by


def lasting(data, pitch, adsr1, adsr2, off=None):
    """the frames a voice of a body sounds at a pitch, keyed off at a frame or never: to its body's end or to
    the first frame its level is none at after it has sounded, none for a voice that does neither within the
    minute a voice is followed for; the frames as the SPU's trace counts them a frame at a time, read off the
    steps the model's envelope runs"""
    form = spu.shape(data)
    end = None if form.repeat else spu.ends(spu.SAMPLES * (form.end + 1), pitch)
    ticks = (LONGEST if end is None else end) - spu.QUIET
    held, steps = spu.Envelope(adsr1, adsr2), []
    keyed = None if off is None else max(0, off - spu.QUIET)
    if keyed is not None and keyed < ticks:
        steps += held.run(keyed)
        held.key_off()
        steps += [(keyed + done, level) for done, level in held.run(ticks - keyed)]
    else:
        steps += held.run(max(ticks, 0))
    sounded = next((done for done, level in steps if level), None)
    if sounded is not None:
        silent = next((done for done, level in steps if done > sounded and not level), None)
        if silent is not None:
            return spu.QUIET - 1 + silent
    return None if end is None else end


def drawn(voiced):
    """the digest of the frames a voice of a press is drawn for by the model: its body's file, its pitch, its
    envelope words, its key-off and the frames its schedule gives it"""
    file, pitch, adsr1, adsr2, off, frames = voiced
    return spu.digest(spu.heard((SITE / file).read_bytes(), pitch, adsr1, adsr2, frames, 0, off))


def level_of(held, frame):
    """a voice's level at a frame of its own: its envelope run on to it and keyed off at its own frame, none
    from its body's end"""
    if (held["end"] is not None and frame >= held["end"]) or frame < spu.QUIET:
        return 0
    to = frame - spu.QUIET + 1
    keyed_at = None if held["off"] is None else max(0, held["off"] - spu.QUIET)
    if keyed_at is not None and not held["keyed"] and to >= keyed_at:
        held["envelope"].run(keyed_at - held["ran"])
        held["ran"] = keyed_at
        held["envelope"].key_off()
        held["keyed"] = True
    held["envelope"].run(to - held["ran"])
    held["ran"] = to
    return held["envelope"].level


def occupant(held, at):
    """the voice the SPU holds in a place at a blank: the last keyed there that a blank before handed it"""
    while held is not None:
        if held["at"] <= at - 2 and not held.get("unkeyed"):
            return held
        held = held["over"]
    return None


def reported(held, at):
    voice_ = occupant(held, at)
    return level_of(voice_, (at - voice_["at"] - 1) * BLANK) if voice_ else 0


def keyed_off(held, place, at):
    voice_ = held.get(place)
    if voice_ is None or voice_["off"] is not None:
        return
    if voice_["at"] < at:
        voice_["off"] = (at - voice_["at"]) * BLANK
        return
    if voice_["cutting"] and reported(voice_["cutting"], at + 1):
        raise ValueError("a note keyed off in the blank it took a sounding voice's place in")
    voice_["unkeyed"] = True
    if voice_["cutting"]:
        voice_["cutting"]["cut"] = None


class Library(voice.World):
    """the model's library for a press, keeping the places each key-on gives in the order it gives them, a row's
    pitch rolled to the one the press settles"""
    def __init__(self, game, around):
        super().__init__(game, (), 0, around)
        self.given, self.to = [], None

    def allot(self, priority):
        place = super().allot(priority)
        self.given.append(place)
        return place

    def roll(self, low, high):
        return self.to


def press(game, plays, bodies=None, around=()):
    """[[(a voice's file, pitch, sides, envelope words, reverb, start, key-off, cut, and the frames it is drawn
    for)] of each call] of a press in a bank, on one library of the model's, each call made at its blank: a row
    called through the game's player at its volume or its two sides, for an object at half scale where it says
    so, and the pitch the press settles, or a note with no row through the game's player of one at its volume
    and that pitch, its tones keyed there and keyed off at its hold, or a sequence started there at its volumes
    under a kind of its own, the order it is called in, each tone of each note a key-on of its own at the blank
    the sequencer keys it at, keyed off at its note's key-off or the sequence's; the sequences already playing
    ticked at a blank ahead of the calls made at it, a pitch off the pitch table read at the words around it
    given. A call is a dict: a row's `row`, `tones`, `volume`, `pitch`, `sides` and `half`, its `at` and `off_at`
    in blanks, a note with no row's `lone`, its program and note as a row, `tones`, `volume`, `pitch`, `at` and
    `off_at`, or a sequence's `body`, `sides`, `repeat`, `hold`, `keys` and `at`, its notes keying the tones
    `keys` lists for their program and note"""
    bodies = bodies or {}
    world = Library(game, around)
    empty = Effect("", 0, 0, 0, 0, 0, 0)
    world.open(voice_trace.bank(empty, ()))
    world.open(voice_trace.bank(empty, ()))
    held, made, playing = {}, [[] for _ in plays], []

    def key_on(n, file, place, at, off_at):
        over = held.get(place)
        cutting = occupant(over, at + 2)
        if cutting and cutting["cut"] is None:
            cutting["cut"] = (at - cutting["at"]) * BLANK
        keyed = world.voices[place]
        data = bodies.get(file)
        form = data and spu.shape(data)
        end = None if not data or form.repeat else spu.ends(spu.SAMPLES * (form.end + 1), keyed.pitch)
        one = {"file": file, "pitch": keyed.pitch, "left": keyed.left, "right": keyed.right, "adsr1": keyed.adsr1,
               "adsr2": keyed.adsr2, "reverb": bool(world.reverb >> place & 1), "at": at, "place": place,
               "off_at": off_at, "over": over, "cutting": cutting, "end": end,
               "off": None if off_at is None else (off_at - at) * BLANK, "cut": None, "keyed": False, "ran": 0,
               "envelope": spu.Envelope(keyed.adsr1, keyed.adsr2)}
        held[place] = one
        made[n].append(one)

    def step(sequence, at):
        seq, n, kind, keys = sequence["seq"], sequence["n"], sequence["kind"], sequence["keys"]
        if at - sequence["from"] > MINUTE:
            raise ValueError("a sequence that plays past a minute")
        for call in (seq.stop() if at - sequence["from"] == sequence["until"] else []) + seq.tick():
            if call[0] == "key_on":
                _, _, _, program, note, velocity, pan = call
                for tone in keys.get(f"{program}/{note}", []):
                    world.banks[NOTES] = voice_trace.bank(Effect("", 0, program, note, 0, 0, 0), [tone])
                    mask = world.key_on_note(kind, NOTES, program, note, velocity, pan, CHANNEL, seq.left, seq.right)
                    if mask > 0:
                        key_on(n, tone["file"], mask.bit_length() - 1, at, None)
            elif call[0] in ("key_off", "off"):
                program, note = call[3:5] if call[0] == "key_off" else (None, None)
                places = [place for place, keyed in enumerate(world.voices) if not world.reserved >> place & 1 and (
                    keyed.kind == kind and (call[0] == "off" or (keyed.bank, keyed.program, s16(keyed.note)) ==
                                            (NOTES, s16(program), note & 0xFFFF)))]
                if call[0] == "off":
                    world.key_off_kind(kind)
                else:
                    world.key_off_note(kind, NOTES, program, note)
                for place in places:
                    keyed_off(held, place, at)

    at = 0
    while any(one["at"] >= at for one in plays) or any(sequence["seq"].flags for sequence in playing):
        world.blank([reported(held.get(place), at) for place in range(voice.VOICES)])
        for sequence in playing:
            if sequence["seq"].flags:
                step(sequence, at)
        for one in (one for voiced in made for one in voiced):
            if one["off_at"] == at and held.get(one["place"]) is one:
                world.key_off(one["place"])
        for n, one in enumerate(plays):
            if one["at"] != at:
                continue
            if "lone" in one:
                row, tones = one["lone"], one["tones"]
                world.to, world.given = one["pitch"], []
                world.banks[LONE] = voice_trace.bank(row, tones)
                ends = voice_trace.NONE if one["pitch"] is None else voice_trace.ROLLED
                world.play_note(LONE, row.program, row.note, one["volume"], *ends)
                for place in world.given:
                    if place is not None:
                        key_on(n, tones[world.voices[place].slot]["file"], place, at, one["off_at"])
                continue
            if "row" in one:
                row, tones = one["row"], one["tones"]
                world.to, world.given = one["pitch"], []
                world.banks[ROWS], world.blocks = voice_trace.bank(row, tones), [ROWS]
                ends = voice_trace.NONE if one["pitch"] is None else voice_trace.ROLLED
                scale = voice.HALF if one.get("half") else 0
                if one["sides"] is None:
                    world.play(row, world.asked(row, one["volume"], scale), *ends)
                else:
                    world.play_sides(row, *world.asked_sides(*one["sides"], scale), *ends)
                for place in world.given:
                    if place is not None:
                        key_on(n, tones[world.voices[place].slot]["file"], place, at, one["off_at"])
                continue
            seq = sequencer.Sequence(game, one["body"])
            seq.volumes(*(voice.clamp(s16(side)) for side in one["sides"]))
            seq.play(one["repeat"])
            sequence = {"seq": seq, "n": n, "kind": KIND + len(playing), "from": at, "keys": one["keys"],
                        "until": None if one["hold"] is None else one["hold"] * BLANKS}
            playing.append(sequence)
            step(sequence, at)
        at += 1
    out = []
    for voiced in made:
        lines = []
        for one in voiced:
            if one.get("unkeyed") or one["cut"] == 0:
                continue
            data = bodies.get(one["file"])
            frames = None
            if data is not None:
                lasts = lasting(data, one["pitch"], one["adsr1"], one["adsr2"], one["off"])
                frames = one["cut"] if lasts is None else lasts if one["cut"] is None else min(lasts, one["cut"])
            lines.append([one["file"], one["pitch"], one["left"], one["right"], one["adsr1"], one["adsr2"],
                          one["reverb"], one["at"] * BLANK, one["off"], one["cut"], frames])
        out.append(lines)
    return out


def sequenced(game, keys, body, sides, repeat, hold=None, bodies=None, around=()):
    """[(a voice's file, pitch, sides, envelope words, reverb, start, key-off, cut, and the frames it is drawn
    for)] of a sequence's press in a bank whose tones by program and note are `keys`, its notes keyed in a
    library of the model's at the sequence's volumes with nothing else keyed in it, each tone of a note a key-on
    of its own as the library's key-on gives each its voice in turn, a pitch off the pitch table read at the
    words around it given"""
    played = {"at": 0, "body": body, "sides": sides, "repeat": repeat, "hold": hold, "keys": keys}
    return press(game, [played], bodies, around)[0]


def rolled(low, high, dice):
    """the engine's roll between two ends on a press's dice, or the end where they meet, as the model rolls"""
    world = voice.World("AO", ())
    world.byte = lambda: next(dice)
    return world.roll(low, high)


def ends(call):
    """[(the bytes that bring a roll to its low end, those that bring it to its high)] for each roll of a
    call's in the order its rolls take them: the roll that parts two effects and the one between rows, the
    volume's, a byte naming an effect, the byte sending a call by the camera to its first side and to the
    next, the quieter and the louder, and the pitch's, two bytes for a span past a byte, the span's signed
    number below and above, for a pick of values the byte naming the last, and the roll a pitch is stepped
    from"""
    def spanned(ends):
        span = abs(ends[1] - ends[0])
        return ([0], [span]) if span < sounds.WIDE else ([-span >> 8 & 255, -span & 255], [span >> 8, span & 255])

    def ranged(v):
        return isinstance(v, list) and v[0] != v[1]
    effect, pitch = call["effect"], call.get("pitch")
    among = effect if isinstance(effect, dict) else {}
    return ([spanned(call["before"][-1])] if "parted" in among else []) + \
        ([([0], [len(among["roll"]) - 1])] if "roll" in among else []) + \
        [spanned(v) for v in [call.get("volume", call.get("left"))] if ranged(v)] + \
        ([([0], [len(among["of"]) - 1])] if "of" in among and "parted" not in among else []) + \
        ([([0], [call["direction"]["parted"][0]])] if "direction" in call else []) + \
        [spanned(v) for v in [pitch] if ranged(v)] + \
        ([([0], [len(pitch["of"]) - 1])] if isinstance(pitch, dict) and "of" in pitch else []) + \
        ([spanned([0, pitch["up"]])] if isinstance(pitch, dict) and "from" in pitch else []) + \
        ([spanned(pitch["roll"])] if isinstance(pitch, dict) and "less" in pitch and "roll" in pitch else [])


def asks(calls, dice):
    """[(the effect, the volume, the pitch or None, the sides or None)] a press asks of an entry's calls on
    dice of its own, each volume rolled where it is a roll, the side of the screen the next byte picks for a
    call by the camera, its left or right at two thirds and two ninths of the volume, and then its pitch as
    the player settles it, one stepped from a roll, or none, less a field's value rolled there, or the one of
    its values the next byte names, a call at two sides, a class's routine's among them, with its sides,
    rolled once for both where they are a roll, and a sequence's player its sequence and its sides, none for
    its table's volume"""
    dice = itertools.cycle(dice)
    out = []
    risen = next((call["pitch"]["from"] for call in calls if isinstance(call.get("pitch"), dict)
                  and "from" in call["pitch"]), None)
    made = rolled(*risen, dice) if risen else None
    for call in calls:
        if "repeat" in call:
            effect = call["effect"]
            side = call.get("left", call.get("volume"))
            one = rolled(*side, dice) if isinstance(side, list) else side
            sides = None if side is None else [one, one] if "right" not in call or isinstance(call["left"], list) \
                else [call["left"], call["right"]]
            out.append((effect, None, None, sides))
            continue
        sided = "left" in call
        both = sided and isinstance(call["left"], list)
        volume = (call["left"] if both else 0) if sided else call["volume"]
        pitch, effect = call.get("pitch", 0), call["effect"]
        among = effect if isinstance(effect, dict) else {}
        came = rolled(*call["before"][-1], dice) if "parted" in among else None
        if "roll" in among:
            effect = among["roll"][rolled(0, len(among["roll"]) - 1, dice)]
        loud = rolled(*volume, dice) if isinstance(volume, list) else volume
        if "of" in among:
            effect = among["of"][next(dice) % len(among["of"]) if came is None else int(came >= among["parted"])]
        side = 0
        if "direction" in call:
            byte, parted = next(dice), call["direction"]["parted"]
            side = call["direction"]["of"][next((k for k, end in enumerate(parted) if byte < end), len(parted))]
        near, far = int(2 * loud / 3), int(2 * loud / 9)
        if isinstance(pitch, dict) and "from" in pitch:
            to = rolled(made, made + pitch["up"], dice)
        elif isinstance(pitch, dict) and "less" in pitch:
            step = rolled(*pitch["roll"], dice) * pitch["times"] if "roll" in pitch else 0
            to = s16(step - pitch["less"]) or None
        elif isinstance(pitch, dict):
            to = pitch["of"][next(dice) % len(pitch["of"])]
        else:
            low, high = pitch if isinstance(pitch, list) else (pitch, pitch)
            to = rolled(low, high, dice) if low or high else None
        aside = ([near, far] if side == 3 else [far, near]) if side else None
        out.append((effect, 0 if sided or side else loud, to,
                    ([loud, loud] if both else [call["left"], call["right"]]) if sided else aside))
    return out


@functools.lru_cache(maxsize=None)
def tables(game_key):
    """the tables the viewer ships for a game"""
    return voice_trace.committed(game_key)


@functools.lru_cache(maxsize=None)
def index(game_key):
    """the index the site ships for a game"""
    return json.loads((SITE / GAMES[game_key]["sounds_file"]).read_text())


@functools.lru_cache(maxsize=None)
def places(game_key):
    """the places of the paths the game plays, by the bank each sounds through"""
    levels = index(game_key)["levels"]
    out = collections.defaultdict(set)
    for lvl in json.loads((SITE / f"map_data_{game_key.lower()}.json").read_text())["levels"]:
        level = levels.get(lvl["short"]) or {}
        for path in lvl["paths"]:
            if not any(tlv["name"] == "DemoSpawnPoint" for tlv in path["tlvs"]):
                bank = ((level.get("ender") if path.get("section") else level) or {}).get("bank")
                out[bank].add(f"{lvl['short']} ender" if path.get("section") else lvl["short"])
    return out


def held_through(game_key, bank):
    """a call as a press in a bank holds it: a hold of each place the one number it names for the places played
    through the bank, a median stroke its number, and a pitch a record's field holds, or one stepped less
    what it holds, at the default a card opened from no record voices it at"""
    keys = places(game_key)[bank]

    def held(call):
        if isinstance(call.get("pitch"), dict) and "field" in call["pitch"]:
            call = {**call, "pitch": call["pitch"]["else"]}
        elif isinstance(call.get("pitch"), dict) and "less" in call["pitch"]:
            pitch = call["pitch"]
            call = {**call, "pitch": {**{k: pitch[k] for k in ("roll", "times") if k in pitch}, "less": pitch["else"]}}
        hold = call.get("hold")
        if not isinstance(hold, dict):
            return call
        if "stroke" in hold:
            return {**call, "hold": hold["stroke"]}
        values = {hold[key] for key in keys if key in hold}
        return {**call, "hold": values.pop()} if len(values) == 1 else call
    return held


def voiced(game_key, bank, asked, calls):
    """the voices a press of an entry's calls plays in a bank on one library, each as a line of the file tells
    it: its body's file, its pitch, its envelope words, its key-off, the frames it is drawn for, its two gains
    under the game's main volume, its send to the reverb, then its start where it has one and its cut where it
    is a sequence's or has one; a row's call's at full scale, or at half where the call says so, as the
    camera's own screen hears it, and a note's with no row, a held or re-keyed one's keyed off at its frames,
    and a sequence's, none keyed at a pitch of none or too slow to fall silent within the press's minute and
    none of a call whose effect the index does not carry in the bank"""
    held, shipped = tables(game_key), index(game_key)["sounds"]
    bodies = {tone["file"]: held.bodies.get(tone["file"]) or (SITE / tone["file"]).read_bytes()
              for toned in held.keys[bank].values() for tone in toned}
    plays = []
    for (effect, volume, pitch, sides), call in zip(asked, calls):
        if bank not in shipped.get(effect, {}).get("in", []):
            continue
        at = call.get("tick", 0) * BLANKS
        if "repeat" in call:
            plays.append({"at": at, "body": (SITE / shipped[effect]["file"]).read_bytes(),
                          "sides": sides or [shipped[effect]["volume"]] * 2, "repeat": call["repeat"],
                          "hold": call.get("hold"), "keys": held.keys[bank]})
            continue
        keyed = call["hold"] if isinstance(call.get("hold"), int) else call.get("rekey")
        off_at = None if keyed is None else at + keyed * BLANKS
        if sounds.NOTE.fullmatch(effect):
            program, note = shipped[effect]["program"], shipped[effect]["note"]
            plays.append({"at": at, "off_at": off_at, "lone": Effect(effect, 0, program, note, 0, 0, 0),
                          "tones": held.keys[bank][f"{program}/{note}"], "volume": volume, "pitch": pitch})
            continue
        row, banks = held.effects[effect]
        plays.append({"at": at, "off_at": off_at, "row": row, "tones": banks[bank], "volume": volume,
                      "pitch": pitch, "sides": sides, "half": call.get("half", False) and "word" not in call})
    over = voice.gain(voice.main(held.volume))
    out = []
    for play, voices in zip(plays, press(game_key, plays, bodies, held.around)):
        for file, pitch, left, right, adsr1, adsr2, reverb, start, off, cut, frames in voices:
            rowed = "row" in play or "lone" in play
            if not pitch or frames is not None and start + frames > LONGEST:
                continue
            holds(f"a voice of {file} a press plays in {bank} ends", frames is not None)
            out.append([file, pitch, adsr1, adsr2, off, frames, voice.gain(left) * over, voice.gain(right) * over,
                        reverb, *([start] if start else []), *([cut] if not rowed or cut is not None else [])])
    return out


def voicing(asked):
    """the voices a press plays in a bank, in a process of a pool"""
    return voiced(*asked)


def pressings(cards=None):
    """every press of every sound of a catalogue, the site's where none is given: [its game, its type, its
    id, a bank, the dice, the volume or the sides and the pitch each call asks, its voices], the voices of the
    presses made in a pool of processes"""
    cards = json.loads((SITE / "soundcards.json").read_text()) if cards is None else cards
    heads, asked = [], []
    for game_key, kinds in cards.items():
        held, shipped = tables(game_key), index(game_key)["sounds"]
        for kind, of in kinds.items():
            for entry in of["sounds"]:
                banks = sorted({bank for call in entry["calls"] for effect in sounds.effects_of(call)
                                for bank in ([bank for bank, toned in held.effects[effect][1].items() if toned]
                                             if effect in held.effects else shipped.get(effect, {}).get("in", []))})
                risen = next((call["pitch"]["from"] for call in entry["calls"]
                              if isinstance(call.get("pitch"), dict) and "from" in call["pitch"]), None)
                rolls = (ends({"effect": "", "pitch": risen}) if risen else []) + \
                    [both for call in entry["calls"] for both in ends(call)]
                low, high = ([byte for both in rolls for byte in both[end]] for end in (0, 1))
                for bank in banks:
                    calls = [*map(held_through(game_key, bank), entry["calls"])]
                    each = [call for call in calls for _ in range(call.get("pieces", 1))]
                    for dice in (low, high) if rolls else ([0],):
                        heads.append([game_key, kind, entry["id"], bank, dice,
                                      [[sides or volume, pitch] for _, volume, pitch, sides in asks(calls, dice)]])
                        asked.append((game_key, bank, asks(each, dice), each))
    with concurrent.futures.ProcessPoolExecutor() as pool:
        return [[*head, voices] for head, voices in zip(heads, pool.map(voicing, asked, chunksize=32))]


def digested(lines):
    """a line a voice the presses given draw, each once: its body's file, its pitch, its envelope words, its
    key-off, its frames and the digest of them, the voices drawn in a pool of processes, the longest first"""
    voices = sorted({tuple(drawn_[:6]) for *_, voiced_ in lines for drawn_ in voiced_},
                    key=lambda one: (-one[5], repr(one)))
    with concurrent.futures.ProcessPoolExecutor() as pool:
        made = dict(zip(voices, pool.map(drawn, voices)))
    return [[*one, made[one]] for one in sorted(made, key=lambda one: (
        one[0], one[1:4], -1 if one[4] is None else one[4], one[5]))]


def alike(lines):
    """the presses given, those of one sound that ask and play the same named together: [its game, its type,
    its id, the banks, the dice, what each call asks, its voices], a sound's in the order its first is made"""
    out = collections.OrderedDict()
    for game_key, kind, name, bank, *press_ in lines:
        out.setdefault((game_key, kind, name), collections.OrderedDict()).setdefault(json.dumps(press_), []).append(bank)
    return [[*entry, banks, *json.loads(press_)] for entry, groups in out.items() for press_, banks in groups.items()]


def presses():
    """the runs soundmix-press.test.js holds the press to, by each table's name"""
    held = tables(GAME)
    hum = held.effects[WORD][1][BANK][0]
    keys = held.keys[BANK]
    bodies = {tone["file"]: (SITE / tone["file"]).read_bytes() for toned in keys.values() for tone in toned}
    calls = [{key: value for key, value in {**HELD, **apart}.items() if value is not None} for apart in APART]
    round_ = bytes.fromhex(LOOPED["body"])
    words = (LOOPED["pitch"], hum["adsr1"], hum["adsr2"])
    holds("a body that goes round sounds for no count of frames until it is keyed off",
          lasting(round_, *words) is None)
    sung = []
    for name, call in SEQUENCES:
        sung += [[name, *line] for line in sequenced(GAME, keys, bytes.fromhex(TUNES[name]), call["sides"],
                                                     call["repeat"], call.get("hold"), bodies)]
    refuses(REFUSED["why"], sequenced, GAME, keys, bytes.fromhex(TUNES[REFUSED["tune"]]), REFUSED["call"]["sides"],
            REFUSED["call"]["repeat"], None, bodies)
    lines = pressings()
    return {
        "held": [[call, voiced(GAME, BANK, asks([call], [0]), [call])] for call in calls],
        "looped": {**LOOPED, "frames": lasting(round_, *words, LOOPED["off"])},
        "tunes": TUNES,
        "sequences": [[name, call] for name, call in SEQUENCES],
        "sequenced": sung,
        "refused": REFUSED,
        "drawn": digested(lines),
        "pressed": alike(lines)}


def made_bank():
    """(the tones each program and note of the bank made up keys, its bodies by their files)"""
    rest = {field: 0 for field in Tone._fields}
    tones = {name: {**rest, "key_max": 127, **MADE["plain"], **apart, "file": f"made/{body}.vb"}
             for name, (body, apart) in MADE["tones"].items()}
    keys = {key: [tones[name] for name, count in listed for _ in range(count)] for key, listed in MADE["keys"].items()}
    bodies = {}
    for name, (blocks, round_) in MADE["bodies"].items():
        bodies[f"made/{name}.vb"] = b"".join(
            bytes([0, (4 if n == 0 and round_ else 0) | ((3 if round_ else 1) if n == blocks - 1 else 0)])
            + bytes(range(1, 15)) for n in range(blocks))
    return keys, bodies


def chunk(events):
    """a sequence's bytes of events made up, [the blank of each, its channel, what, its byte], 16 ticks a
    blank: a program's change, a note's key-on or its key-off"""
    return sequencer.chunk([
        ((events[at + 1][0] - blank) * 16 if at + 1 < len(events) else 0,
         bytes([0xC0 | channel, byte]) if what == "program" else bytes([0x90 | channel, byte, 100 if what == "on" else 0]))
        for at, (blank, channel, what, byte) in enumerate(events)])


def edges():
    """the runs soundmix-edges.test.js holds the press to: the bank made up, a table a part of it, and a line a
    voice each of its sequences plays"""
    keys, bodies = made_bank()
    return {
        "bodies": [[name, *body] for name, body in MADE["bodies"].items()],
        "plain": MADE["plain"],
        "tones": [[name, *tone] for name, tone in MADE["tones"].items()],
        "keys": [[key, listed] for key, listed in MADE["keys"].items()],
        "call": EDGE,
        "sequences": [[name, events] for name, events in MADE["sequences"].items()],
        "edged": [[name, *line] for name, events in MADE["sequences"].items()
                  for line in sequenced(GAME, keys, chunk(events), EDGE["sides"], EDGE["repeat"], None, bodies)]}


# the files of runs the press is held to, each by its name
PORTS = {"press-runs.json": presses, "press-edges-runs.json": edges}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fixture", metavar="FILE", required=True,
                    help="write the runs the press is held to that the file's name chooses")
    args = ap.parse_args(argv)
    if Path(args.fixture).name not in PORTS:
        ap.error(f"--fixture takes a file named {' or '.join(PORTS)}")
    fixture.write(args.fixture, PORTS[Path(args.fixture).name]())
    print(f"the press's runs -> {args.fixture}")


if __name__ == "__main__":
    main()
