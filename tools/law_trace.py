#!/usr/bin/env python3
"""Write what each game's sound library makes of a call for a sound, of a
sequence's note and of a note with no row, off the model in
tools/oddmap/voice.py: the runs tests/unit/spu-law.test.js holds the viewer's
port of the voice's law to.

    python3 tools/law_trace.py --fixture tests/fixtures/law-runs.json

Over what the site ships, by tools/voice_trace.py's readings of it: every
sound either game's index carries in every bank it is asked for under, the
voices of the row's own call with what a browser plays of each, a line a
pair; every program and note a bank's file keys, keyed as a sequence's note
and as a note with no row at five calls each, a line a bank; calls at the
volumes and the sides the games' code hands them; and the hint fly's hum at
volumes, at pitches near its own and far from it, and at every pitch that
reads its table. And over tones, rows, volumes and pitches made up, a rule
each: the pitch table, a keyed pitch and a changed one under each game's
law, a volume held, two sides and the pan they come to, what a call asks its
player for, a voice's sides, the main volume's word, a pitch's rate and a
word's gain, and rows of tones made of the hum's for what no shipped row
shows.

The file is JSON, a case a line under each name, each row in the order its
table's comment below gives, with none where the model refuses. A tone made
up stands in a bank of its own, whole and centred, as voice_trace.py's bank
is, and a line a digest is taken of is written as JSON.stringify writes it.
"""
import argparse
import sys
import types
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import voice_trace  # noqa: E402
from oddmap import fixture, spu, voice  # noqa: E402
from oddmap.fixed import s16  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from spu_trace import refuses  # noqa: E402

GAME, WORD, BANK = "AO", "HintFly", "E1SNDFX"      # the hum: the sound most is asked of, and the bank it is asked in
OFF, FIXED, BUILD = "off its table", "no fixed volume", "no build of the library"   # what the model's refusals hold
TOLD = ("file", "pitch", "left", "right", "adsr1", "adsr2", "reverb", "priority", "rate")
HANDED = ("pitch", "left", "right")              # what the SPU is handed of a voice

TABLE = (range(60, 72), range(0, 128, 8))          # the notes and the shifts the pitch table is read at
# a note, a tone's centre and its shift, for the pitch Oddysee keys
PITCHES = (
    (60, 60, 0), (60, 84, 0), (61, 60, 0), (71, 60, 127), (60, 60, 8), (60, 60, 7), (60, 60, 255), (72, 60, 0),
    (127, 0, 0), (120, 0, 0), (0, 60, 0), (0, 120, 0), (0, 127, 0), (59, 120, 0), (316, 84, 0), (60, 61, 0),
    (188, 127, 0), (444, 127, 0))
# a note, a tone's centre and its shift, for the pitch each game keys where Exoddus reads one of them signed
APART = (
    (60, 60, 0), (60, 84, 0), (73, 133, 0), (72, 133, 0), (74, 133, 0), (6, 250, 0), (0, 250, 0), (127, 128, 0),
    (60, 255, 0), (60, 128, 0), (84, 84, 7), (84, 84, 8), (84, 84, 127), (84, 84, 128), (84, 84, 247), (84, 84, 248),
    (84, 84, 249), (84, 84, 255), (127, 0, 0), (128, 60, 0), (128, 0, 0), (200, 60, 0), (255, 60, 0), (196, 0, 0),
    (316, 84, 0), (188, 127, 0), (0, 127, 0))
# a note, the 128ths above it, a tone's centre and its shift, for the pitch a voice is changed to
REPITCHED = (
    (60, 7, 84, 0), (60, 8, 84, 0), (60, 127, 84, 0), (59, 126, 84, 0), (60, 0, 60, 255), (60, 127, 60, 255),
    (71, 127, 60, 255), (70, 127, 60, 255), (70, 127, 60, 129), (60, 121, 60, 7), (71, 121, 60, 7), (100, 0, 0, 0),
    (-257, 127, 127, 0), (500, 0, 60, 0), (65596, 0, 84, 0), (60, 65536, 84, 0), (60, -1, 84, 0), (0, 0, 61, 0),
    (-300, 5, 60, 0), (400, 5, 60, 0))
BENDS = (0, 1, 127, 128, 239, -1, -127, -128, -129, -251, -32768, 32767)        # pitches a player is handed
CLAMPED = (-3, 0, 1, 2, 9, 10, 11, 126, 127, 128, 200)                          # volumes a player holds
BALANCED = ((127, 127), (127, 10), (10, 127), (64, 65), (65, 64), (0, 50), (50, 0), (300, 7), (7, 300), (1, 65535))
THIRDS = (0, 1, 2, 3, 4, 5, 50, 127, -1, -2, -3, -4, -5, -128, 32767, -32768)
# a volume, a pan, a tone's volume and its pan, for the two sides Oddysee keys
SIDES_AO = (
    (24, 64, 127, 64), (50, 64, 100, 64), (50, 64, 127, 0), (50, 64, 127, 63), (50, 64, 127, 65), (50, 64, 127, 127),
    (50, 0, 127, 64), (50, 20, 127, 64), (50, 100, 127, 64), (50, 127, 127, 64), (50, 5, 80, 100), (50, 122, 80, 20),
    (24, 40, 127, 40), (24, 20, 126, 64), (24, 90, 127, 100), (24, 100, 127, 90), (255, 64, 127, 64),
    (255, 64, 255, 64), (256, 64, 127, 64), (128, 64, 127, 64), (1, 0, 255, 200), (50, 64, 255, 200),
    (127, 200, 127, 64), (200, 255, 127, 255))
# the same, for the two sides Exoddus keys
SIDES_AE = (
    (24, 64, 127, 64), (35, 64, 100, 64), (127, 64, 127, 64), (1, 64, 127, 64), (6, 64, 32, 64), (50, 64, 127, 0),
    (50, 64, 127, 63), (50, 64, 127, 65), (50, 64, 127, 127), (50, 0, 127, 64), (50, 20, 127, 64), (50, 100, 127, 64),
    (50, 127, 127, 64), (50, 5, 80, 100), (50, 122, 80, 20), (128, 64, 127, 64), (200, 64, 127, 64),
    (255, 64, 127, 64), (256, 64, 127, 64), (127, 64, 128, 64), (127, 64, 200, 64), (127, 64, 255, 64),
    (200, 64, 200, 64), (24, 64, 127, 200), (1, 0, 255, 200), (127, 200, 127, 64), (200, 255, 127, 255),
    (50, 64, 255, 200))
MAINS = (127, 100, 0, 128, 255, 256)               # main volumes, for the word of each
RATES = (0, 1024, 966, 4096, 16383, 16384, 65535)  # pitches, for the rate of each
GAINS, UNGAINED = (0, 329, 16383), (0x4000, 0xFFFF, -1)                          # a side's words, and words that are none
UNBUILT = ("ae", "ZZ", "constructor")              # games the model knows no build of, as it knows none of no game

# a hum under its centre sent to the reverb, a bank keying none of it, a dry tick, and each game's blip and screen tick
PAIRS = (
    ("AO", "HintFly", "E1SNDFX"), ("AO", "HintFly", "D2ENDER"), ("AO", "RedTick", "E1SNDFX"),
    ("AO", "MenuNavigation", "E1SNDFX"), ("AE", "MenuNavigation", "MINES"), ("AE", "LCDScreen", "MINES"))
# a sequence's notes: a velocity, its channel's pan and volume and the sequence's two volumes
NOTES = (
    (100, 64, 127, 127, 127), (127, 20, 90, 60, 110), (1, 110, 127, 10, 127), (1, 64, 64, 127, 127),
    (256, 64, 127, 127, 127))
LONES = ((90, None), (70, 0), (3, None), (0x10050, 384), (-1, 1536))             # a note with no row: a volume, a pitch
# notes of the hum's program: of no velocity, whole, at a channel's volume of none and at the sequence's left of none
MUTED = ((0, 64, 127, 127, 127), (100, 64, 127, 127, 127), (100, 64, 0, 127, 127), (100, 64, 127, 0, 127))
UNKEYED = {"program": 127, "note": 0}              # a program and a note the hum's bank keys nothing at

# tones made of the hum's, each by what sets it apart, the last three by what the builds read apart
TONES = {
    "one": {"file": "a", "adsr1": 0x1234, "adsr2": 0xFEDC, "mode": 0xFB, "priority": 9},
    "two": {"file": "b", "centre": 72, "volume": 100, "pan": 20},
    "shifted": {"centre": 60, "shift": 255},
    "below": {"centre": 127},
    "falls": {"centre": 133},
    "sharp": {"shift": 249},
    "loud": {"volume": 255}}
ORDER = {"tones": ["one", "two"], "volume": 50, "to": 16}                        # two tones of one row, and its call
VOLUMES = (
    18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 1, 9, 10, 11, 126, 127, 128, 200, 256, 65536, 65586, 65533)
MOVED = {"volume": 24, "low": -260, "high": 260}   # the pitches about the hum's own, every one but none
ZERO = (("shifted", 24, 0), ("shifted", 24, None))                               # a tone, a volume and a pitch
FAR = (24, (-32768, -6144, -6143, -6016, -6015, -4608, -4607, 1536, 12800, 32766, 65541))    # a volume, and pitches
READS = (("E1SNDFX", "MLSNDFX", "D1SNDFX"), 24, -0x8000, 0x7FFF)                 # banks, a volume, the ends of pitches
UNWORDED = -4632                                   # the highest pitch the hum reads no word of the index's at
BELOW = {"tone": "below", "note": 0, "volume": 24, "to": 67 * 128}               # a tone keyed before the table
AROUND = {-112: 0x1234, -16: 0x4321, 192: 0x2468, 207: 0x0F0F}                   # words about the table, by place
READ_KEYED = ((0, 127, 0), (59, 120, 0), (60, 60, 0))                            # a note, a tone's centre and shift
READ_CHANGED = ((70, 127, 60, 129), (70, 127, 60, 255), (0, 0, 61, 0))           # and the 128ths above the note
UNREAD = {"note": 0, "centre": 127, "shift": 0, "around": {-111: 1}, "refused": "a pitch read -112 halves"}
CARRIED = {"tone": "below", "note": 0, "volume": 24}                             # a row of an index that carries them
SEQUENCED = {"velocity": 100, "pan": 64, "channel": 127, "left": 127, "right": 127}
PLAYED = {"volume": 22, "to": -122}                # the hum's call a browser plays
# what is altered of its voice, the main volume or none for the index's, and the frames to a sample of its grid
SOUNDED = (({}, None, voice_trace.GRID), ({}, None, 2), ({"right": 0}, 100, voice_trace.GRID),
           ({"pitch": 0x8000}, None, voice_trace.GRID))
UNSOUNDED = ({"left": 0x4000}, {"right": 0x4000})  # sides that are no fixed volume

# a game, a sound, a bank, the volume a call is handed and whether its object is drawn at half scale
CALLS = (
    ("AO", "RedTick", "RFSNDFX", 35, False), ("AO", "RedTick", "E1SNDFX", 35, False),
    ("AO", "GreenTick", "RFSNDFX", 35, False), ("AO", "LCDScreen", "RFSNDFX", 0, False),
    ("AO", "MenuNavigation", "E1SNDFX", 0, False), ("AO", "MenuNavigation", "E1SNDFX", 0, True),
    ("AO", "RedTick", "RFSNDFX", 35, True), ("AE", "RedTick", "MINES", 35, False),
    ("AE", "GreenTick", "MINES", 35, False), ("AE", "LCDScreen", "MINES", 0, False),
    ("AE", "MenuNavigation", "MINES", 0, False), ("AE", "MenuNavigation", "MINES", 0, True),
    ("AE", "RedTick", "MINES", 35, True), ("AE", "RedTick", "MINES", 1, True), ("AE", "RedTick", "MINES", 2, True))
# a call at two sides: from one side, a side past sixteen bits, at half scale, a side held from 10, then Exoddus's
SIDED = (
    ("AO", "RedTick", "E1SNDFX", 90, 15, False, None), ("AO", "RedTick", "E1SNDFX", 65626, 15, False, None),
    ("AO", "MenuNavigation", "E1SNDFX", 60, 60, True, None), ("AO", "HintFly", "E1SNDFX", 3, 127, False, 77),
    ("AE", "RedTick", "MINES", 105, 25, False, None), ("AE", "LCDScreen", "MINES", 1, 1, False, None),
    ("AE", "MenuNavigation", "MINES", 90, 15, True, None))
LEAST = ("AE", "LCDScreen", "MINES", 1)            # a call whose player at two sides holds a side from more than its mono
ALIKE = (50, 7)                    # a volume and a pitch of the hum's, for two sides alike against the mono player
ASKED_SIDES = ((90, 15, True), (90, 15, False), (1, 2, True), (65626, 3, True))  # two sides, and whether at half scale
# a row's own volume, the volume a call is handed and whether its object is drawn at half scale
ASKED = (
    (50, 0, False), (50, 0, True), (50, 30, False), (50, 30, True), (50, 1, True), (50, 2, True), (50, 300, True),
    (50, 65536, False), (50, 65536, True), (50, 65586, False), (50, 65586, True), (50, 65533, False),
    (50, 65533, True), (50, 65535, True), (50, -3, True), (1, 0, True), (2, 0, True), (0, 0, False), (-56, 0, False),
    (-56, 0, True), (200, 0, False), (200, 0, True))
THEIRS = ("RedTick", "MINES", (0, 1, 2, 9, 10, 11, 35, 126, 127, 128, 200, 256, 65536, 65586, 65533))
SIGNED = {"note": 73, "tones": ["falls", "sharp", "loud"]}                       # a row of tones the builds read apart
# a game, the row's own volume, and the volume and the pitch of a call for it
BUILT = (
    ("AE", 200, 0, None), ("AE", -56, 0, None), ("AO", 200, 0, None), ("AE", 200, 50, None), ("AO", 200, 50, None),
    ("AE", 200, 50, 0), ("AO", 200, 50, 0), ("AE", 200, 50, 16), ("AO", 200, 50, 16), ("AE", 200, 300, None),
    ("AE", 200, 65533, None), ("AO", 200, 65533, None))
HALVED = {"game": "AE", "own": 200, "volume": 1}   # the row called for an object at half scale
NONE = {"game": "AE", "note": 73, "tone": "falls", "volume": 0, "main": 100}     # a row keyed at a pitch of none
STILL = (None, 0)                  # the pitches it is called at


def told(held):
    """a voice of a call's run with what a browser plays of it, as a line tells it"""
    return [held[part] for part in TOLD] + held["gains"]


def answered(why, answer, *args):
    """what a model answers, or None where it refuses in words that hold a text"""
    try:
        return answer(*args)
    except ValueError as refused:
        if why not in str(refused):
            raise
        return None


def holds(said, held):
    """what a test of the port's holds with no number of the model's, which the model is to hold as well"""
    if not held:
        raise ValueError(f"the model does not hold that {said}")


def swept(tables):
    """a line a pair of a sound a game's index carries and a bank it is asked for under: the game, the
    sound, the bank and the voices of the row's own call there, each as told"""
    for word, (_, banks) in tables.effects.items():
        for name in banks:
            yield [tables.game, word, name, [told(held) for held in voice_trace.call(tables, word, name)]]


def banked(tables, name, calls, answer):
    """a line a bank: the game, the bank, how many lines its file's programs and notes come to, one a
    call of each, and the digest of the lines, each the bank, the program and note, which call, and
    the voices keyed, as told"""
    lines = [fixture.js([name, held, n, [told(got) for got in answer(tables, name, *map(int, held.split("/")), *call)]])
             for held in tables.keys[name] for n, call in enumerate(calls)]
    return [tables.game, name, len(lines), fixture.digest(lines)]


class Hum:
    """the tables the site ships with the hum's row and its tone, and what is made of the two"""

    def __init__(self):
        self.games = {game_key: voice_trace.committed(game_key) for game_key in GAMES}
        self.tables = self.games[GAME]
        self.row, banks = self.tables.effects[WORD]
        self.tone = banks[BANK][0]

    def bare(self, centre=voice.MIDDLE, shift=0, volume=voice_trace.WHOLE, pan=voice.CENTRE):
        """(a bank whole and centred, its one tone) for a tone of a centre, a shift, a volume and a pan"""
        return self.made(centre=centre, shift=shift, volume=volume, pan=pan)

    def made(self, **apart):
        """(a bank whole and centred, its one tone) for a tone made of the hum's"""
        bank = voice_trace.bank(self.row, [{**self.tone, **apart}])
        return bank, bank.tones[self.row.program][0]

    def indexed(self, names, game=GAME, main=None, around=(), made=None, **changed):
        """the tables of a game's index whose one row, the hum's changed, keys tones made up in a bank
        of its own, each by its name among TONES or among those handed"""
        row = self.row._replace(**changed)
        tones = [{**self.tone, **(TONES if made is None else made)[name]} for name in names]
        return voice_trace.Tables(game, self.tables.volume if main is None else main, {"Row": (row, {"BANK": tones})},
                                  {}, {"BANK": {f"{row.program}/{row.note}": tones}}, around)

    def keyed(self, name=BANK, volume=0, to=None, finer=voice_trace.GRID):
        """the one voice the hum's call keys in a bank, its two sides alike"""
        (held,) = voice_trace.call(self.tables, WORD, name, volume, to, finer)
        holds("the hum's two sides are alike", (held["left"], held["gains"][0]) == (held["right"], held["gains"][1]))
        return held

    def read(self, name, volume, low, high):
        """the digest of the hum's words in a bank at every pitch between two ends, a word of none
        where the model refuses a pitch read off the table at a place the index carries no word of"""
        calls = voice_trace.calls(self.tables, WORD, name, [volume], range(low, high + 1))["calls"]
        holds(f"the hum keys one voice at every pitch in {name}, or reads no word",
              all(len(got["voices"]) == 1 if "voices" in got else OFF in got["refused"] for got in calls))
        words = [got["voices"][0]["pitch"] if "voices" in got else 0 for got in calls]
        holds(f"each of the hum's words in {name} is of sixteen bits", all(0 <= word <= 0xFFFF for word in words))
        return spu.digest([s16(word) for word in words])


def laws(hum):
    """the laws asked by numbers and of tones made up, by each table's name"""
    notes, shifts = TABLE
    least = voice.build("AE").least
    holds("Oddysee's player holds a volume from the least a player holds one from", voice.build("AO").least == voice.QUIET)
    for word in UNGAINED:
        refuses(FIXED, voice.gain, word)
    for game in (None, *UNBUILT):
        refuses(BUILD, voice.build, game)

    def sides(game, plan):
        return [[volume, pan, loud, across, *voice.sides(game, volume, pan, bank, hum.row.program, tone)]
                for volume, pan, loud, across in plan
                for bank, tone in [hum.bare(volume=loud, pan=across)]]

    table = [[game, note, voice.MIDDLE, shift, voice.pitch(game, note, hum.bare(shift=shift)[1])]
             for game in GAMES for note in notes for shift in shifts]
    holds("the pitch table is one in either game",
          len({tuple(tuple(row[1:]) for row in table if row[0] == game) for game in GAMES}) == 1)
    return {
        "table": table,
        "pitches": [[note, centre, shift, answered(OFF, voice.pitch, "AO", note, hum.bare(centre, shift)[1])]
                    for note, centre, shift in PITCHES],
        "apart": [[note, centre, shift, *(answered(OFF, voice.pitch, game, note, hum.bare(centre, shift)[1])
                                          for game in ("AE", "AO"))] for note, centre, shift in APART],
        "repitched": [[note, fine, centre, shift, answered(OFF, voice.repitch, note, fine, hum.bare(centre, shift)[1])]
                      for note, fine, centre, shift in REPITCHED],
        "bends": [[to, *voice.bend(to)] for to in BENDS],
        "least": least,
        "clamped": [[volume, voice.clamp(volume), voice.clamp(volume, least)] for volume in CLAMPED],
        "balanced": [[left, right, *voice.balance(left, right)] for left, right in BALANCED],
        "thirds": [[volume, voice.thirds(volume)] for volume in THIRDS],
        "sides_ao": sides("AO", SIDES_AO), "sides_ae": sides("AE", SIDES_AE),
        "mains": [[volume, voice.main(volume)] for volume in MAINS],
        "hertz": voice.HERTZ,
        "rates": [[word, voice.rate(word)] for word in RATES],
        "gains": [[word, voice.gain(word)] for word in GAINS],
        "ungained": list(UNGAINED), "unbuilt": list(UNBUILT)}


def shipped(hum):
    """every sound and every key of the two games, the pairs chosen and the notes of the hum's program"""
    def pair(game, word, name):
        voices = voice_trace.call(hum.games[game], word, name)
        holds(f"{word} keys one voice in {name} or none", len(voices) < 2)
        return [game, word, name, *(part for held in voices for part in told(held))]

    program, note = hum.row.program, hum.row.note
    muted = [[*asked, [[got["left"], got["right"]] for got in voice_trace.note(hum.tables, BANK, program, note, *asked)]]
             for asked in MUTED]
    none, whole, channel, sequence = (sides for *_, sides in muted)
    holds("a note of no velocity keys nothing", none == [])
    holds("a whole note sounds on both sides", whole and all(left and right for left, right in whole))
    holds("a note at a channel's volume of none sounds on neither", channel and not any(map(any, channel)))
    holds("a note at the sequence's left of none sounds on the right alone",
          sequence and all(not left and right for left, right in sequence))
    holds("a program and note the bank keys nothing at keys nothing",
          voice_trace.note(hum.tables, BANK, *UNKEYED.values(), *MUTED[1]) == [])
    return {
        "swept": [line for tables in hum.games.values() for line in swept(tables)],
        "pairs": [pair(*chosen) for chosen in PAIRS],
        "notes": [list(asked) for asked in NOTES],
        "noted": [banked(tables, name, NOTES, voice_trace.note) for tables in hum.games.values() for name in tables.keys],
        "lones": [list(asked) for asked in LONES],
        "lone": [banked(tables, name, LONES, voice_trace.lone) for tables in hum.games.values() for name in tables.keys],
        "muted": muted, "unkeyed": UNKEYED}


def hummed(hum):
    """the hum's own call at volumes and pitches, and rows of tones made of the hum's"""
    ordered = voice_trace.call(hum.indexed(ORDER["tones"]), "Row", "BANK", ORDER["volume"], ORDER["to"])
    holds("two tones of one row key voices of other sides and pitches",
          len({(held["left"], held["right"]) for held in ordered}) == len({held["pitch"] for held in ordered}) == 2)
    runs = []
    for to in (to for to in range(MOVED["low"], MOVED["high"] + 1) if to):
        word = hum.keyed(BANK, MOVED["volume"], to)["pitch"]
        if not runs or runs[-1][1] != word:
            runs.append([to, word])
    zero = [[name, volume, to, voice_trace.call(hum.indexed([name]), "Row", "BANK", volume, to)[0]["pitch"]]
            for name, volume, to in ZERO]
    holds("a pitch of zero and one of none part", len({word for *_, word in zero}) == len(zero))
    names, *ends = READS
    holds("the hum reads no word at a pitch within the ends it is read between",
          all(answered(OFF, hum.keyed, name, ends[0], UNWORDED) is None for name in names))
    volume, pitches = FAR
    below = hum.indexed([BELOW["tone"]], note=BELOW["note"])
    for to in (BELOW["to"], None):
        refuses(OFF, voice_trace.call, below, "Row", "BANK", BELOW["volume"], to)
    semitones, fine = voice.bend(BELOW["to"])
    changed = voice.repitch(BELOW["note"] + semitones, fine, hum.made(**TONES[BELOW["tone"]])[1])
    return {
        "tones": TONES,
        "order": ORDER,
        "ordered": [[held[part] for part in TOLD[:-1]] for held in ordered],
        "volumes": [[volume, hum.keyed(BANK, volume)["left"]] for volume in VOLUMES],
        "moved": MOVED, "runs": runs,
        "zero": zero,
        "far": [[volume, to, (lambda held: held and held["pitch"])(
            answered(OFF, hum.keyed, BANK, volume, to))] for to in pitches],
        "reads": [[name, *ends, hum.read(name, *ends)] for name in names],
        "below": {**BELOW, "changed": [BELOW["note"] + semitones, fine, changed]}}


def around(hum):
    """a pitch read off either end of the table, at the words an index carries about it"""
    note, centre, shift = (UNREAD[part] for part in ("note", "centre", "shift"))
    refuses(UNREAD["refused"], voice.pitch, GAME, note, hum.bare(centre, shift)[1], UNREAD["around"])
    name, note, volume = CARRIED.values()
    carried = hum.indexed([name], around=AROUND, note=note)
    words = [voice_trace.call(carried, "Row", "BANK", volume, to)[0]["pitch"] for to in (None, 0)]
    words += [held["pitch"] for held in voice_trace.note(carried, "BANK", hum.row.program, note, *SEQUENCED.values())]
    holds("a tone read off the table is keyed one word by a call, changed to the pitch of none and by a sequence",
          len(words) == 3 and len(set(words)) == 1)
    refuses(OFF, voice_trace.note, hum.indexed([name], note=note), "BANK", hum.row.program, note, *SEQUENCED.values())
    return {
        "around": {str(place): word for place, word in AROUND.items()},
        "read_keyed": [[note, centre, shift, voice.pitch(GAME, note, hum.bare(centre, shift)[1], AROUND)]
                       for note, centre, shift in READ_KEYED],
        "read_changed": [[note, fine, centre, shift, voice.repitch(note, fine, hum.bare(centre, shift)[1], AROUND)]
                         for note, fine, centre, shift in READ_CHANGED],
        "unread": {**{part: UNREAD[part] for part in ("note", "centre", "shift")},
                   "around": {str(place): word for place, word in UNREAD["around"].items()}},
        "carried": {**CARRIED, "sequenced": SEQUENCED, "word": words[0]}}


def played(hum):
    """what a browser plays of the hum's voice, as keyed and altered"""
    held = hum.keyed(BANK, PLAYED["volume"], PLAYED["to"])

    def sounded(altered, main, finer):
        over = types.SimpleNamespace(**{**{part: held[part] for part in HANDED}, **altered})
        return voice_trace.played(over, hum.tables.volume if main is None else main, finer)

    for altered in UNSOUNDED:
        refuses(FIXED, sounded, altered, None, voice_trace.GRID)
    return {
        "grid": voice_trace.GRID,
        "played": {**PLAYED, "pitch": held["pitch"], "side": held["left"],
                   "unchanged": hum.keyed(BANK, PLAYED["volume"])["rate"]},
        "sounded": [[altered, main, finer, got["rate"], *got["gains"]] for altered, main, finer in SOUNDED
                    for got in [sounded(altered, main, finer)]],
        "unsounded": list(UNSOUNDED)}


def called(hum):
    """the games' calls: the volume or the sides each asks its player for, and what the player keys"""
    def scale(half):
        return voice.HALF if half else 0

    calls = []
    for game, word, name, volume, half in CALLS:
        tables = hum.games[game]
        handed = voice.World(game, ()).asked(tables.effects[word][0], volume, scale(half))
        (held,) = voice_trace.call(tables, word, name, volume, half=half)
        holds("a call's two sides are alike", held["left"] == held["right"])
        holds("a player handed what a call asks it for keys the call's voice",
              voice_trace.call(tables, word, name, handed) == [held])
        calls.append([game, word, name, volume, half, handed, held["left"]])
    sided = []
    for game, word, name, left, right, half, to in SIDED:
        (held,) = voice_trace.call(hum.games[game], word, name, to=to, half=half, sides=(left, right))
        sided.append([game, word, name, left, right, half, to, *(held[part] for part in HANDED)])
    game, word, name, least = LEAST
    holds("a player at two sides holds a side from more than its mono player holds a volume from",
          voice_trace.call(hum.games[game], word, name, sides=(least, least))
          != voice_trace.call(hum.games[game], word, name, least))
    volume, to = ALIKE
    holds("a call at two sides alike keys what the mono player keys",
          voice_trace.call(hum.tables, WORD, BANK, to=to, sides=(volume, volume))
          == voice_trace.call(hum.tables, WORD, BANK, volume, to))
    word, name, volumes = THEIRS
    ours = hum.games["AE"]

    def side(tables, volume):
        (held,) = voice_trace.call(tables, word, name, volume)
        holds("a call's two sides are alike", held["left"] == held["right"])
        return held["left"]

    def apart(game, own):
        return hum.indexed(SIGNED["tones"], game=game, note=SIGNED["note"], volume=own)

    still = hum.indexed([NONE["tone"]], game=NONE["game"], main=NONE["main"], note=NONE["note"])
    return {
        "calls": calls,
        "sided": sided,
        "asked_sides": [[left, right, half, *voice.World.asked_sides(left, right, scale(half))]
                        for left, right, half in ASKED_SIDES],
        "asked": [[own, volume, half, *(voice.World(game, ()).asked(hum.row._replace(volume=own), volume, scale(half))
                                        for game in ("AO", "AE"))] for own, volume, half in ASKED],
        "theirs": [[volume, side(ours, volume), side(ours._replace(game="AO"), volume)] for volume in volumes],
        "signed": SIGNED,
        "built": [[game, own, volume, to, *(held[part] for held in voice_trace.call(
            apart(game, own), "Row", "BANK", volume, to) for part in HANDED)] for game, own, volume, to in BUILT],
        "halved": {**HALVED, "lefts": [held["left"] for held in voice_trace.call(
            apart(HALVED["game"], HALVED["own"]), "Row", "BANK", HALVED["volume"], half=True)]},
        "none": NONE,
        "still": [[to, *(held[part] for part in HANDED), held["rate"], *held["gains"]] for to in STILL
                  for held in voice_trace.call(still, "Row", "BANK", NONE["volume"], to)]}


def port_runs():
    """the runs the viewer's port is held to, each name's rows as its table's comment gives them"""
    hum = Hum()
    return {**laws(hum), **shipped(hum), **hummed(hum), **around(hum), **played(hum), **called(hum)}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fixture", metavar="FILE", required=True, help="write the runs the viewer's port is held to")
    args = ap.parse_args(argv)
    fixture.write(args.fixture, port_runs())
    print(f"the port's runs -> {args.fixture}")


if __name__ == "__main__":
    main()
