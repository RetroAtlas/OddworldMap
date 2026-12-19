#!/usr/bin/env python3
"""Write what a pass of the map's sound hears and starts, off the models: the
runs tests/unit/soundmix.test.js, tests/unit/soundmix-objects.test.js and
tests/unit/soundmix-pass.test.js hold the viewer's pass to.

    python3 tools/pass_trace.py --fixture tests/fixtures/pass-runs.json

Over what the site ships: the askings of a swarm at rest and of two swarms a
path places, by tools/hintfly_trace.py's runs, a placed swarm's cursors from
its place among its path's objects; the ticks of two LCD screens, by
tools/lcd_trace.py's; and by tools/voice_trace.py's calls the voices those
askings and the things that tick come to in their paths' banks, with the
bodies a bank plays of the sounds that can be heard and the frames of the
grid a body's buffer is made of. And over tones made of the hum's, a rule
each: two tones of one row, an effect of a row and a tone of its own, and a
tone panned off the middle under another main volume.

The file is JSON, a case a line under each name, each row in the order its
table's comment below gives. Which envelopes the map plays is the map's
rule and is stated here, not asked of a model: the model is asked only that
each one the map plays rests at its top once its attack has ended, of an
attack that rises for the levels the map draws its rise by, and of a voice
keyed off for the levels it draws its release by. Which releases end a
voice that goes round is stated here too, and asked of the model, word by
word.
"""
import argparse
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import hintfly_trace  # noqa: E402
import lcd_trace  # noqa: E402
import spu_trace  # noqa: E402
import voice_trace  # noqa: E402
from law_trace import BANK, WORD, Hum, holds  # noqa: E402
from oddmap import fixture, spu, voice  # noqa: E402

SETTLED = 32                        # the frames past its attack's end by which a tone the map plays has come to rest
UNDER = 8                           # how far under the top it may rest
FOLLOWED = 60                       # the seconds an attack is followed for to its end
POINTS = 256                        # the most steps a rise's curve or a release's is drawn in, and a sustain's first
BOUND = 49                          # how far, of the top, a sustain's curve's line may lie from the level it follows
REST = {"seed": 37, "ticks": 80}    # a swarm at rest: where its cursors start, and the ticks it is heard through
# a swarm a path places: its level, its path, its place among the path's objects, its level's bank and the ticks
SWARMS = (("E1", 1, 44, "E1SNDFX", 20), ("D7", 11, 113, "D2ENDER", 20))
# an LCD screen: its game, level, path, place and camera, and the tick it is heard through
SCREENS = (("AO", "R1", 15, 3, "R1P15C01", 60), ("AE", "MI", 1, 19, "MIP01C09", 100))
# the sounds that can be heard
HEARD = ("AirStream", "Bat1", "Bat2", "BirdPortalSpark", "Chisel", "Clean1", "Clean2", "Dove", "DrillCollision",
         "DrillMovement", "ElectricGateLoud", "Empty#105",
         "Empty#106", "FallingItemHit", "FallingItemLand", "GlukkonKillHim1", "GlukkonKillHim2", "GreenTick",
         "HintFly", "KillEffect",
         "LCDScreen", "Leaf", "MeatsawDown", "MeatsawIdle", "MeatsawOffscreen", "MeatsawUp", "MenuNavigation",
         "ParticleBurst", "RedTick", "SecurityOrb", "SlurgStop", "WheelSqueak", "ZPop", "fleech/0", "fleech/11",
         "fleech/14", "fleech/15", "fleech/16",
         "fleech/3", "fleech/4", "fleech/9",
         "glukspeak/5", "glukspeak/7", "glukstep/0", "move/2", "paramite/4", "scrab/0", "scrab/4", "scrab/6", "scrab/8",
         "seq/BATSQUEK", "seq/CHIPPER", "seq/MUDOHM", "seq/PANTING", "seq/PARAPANT", "seq/PIGEONS", "seq/SSCRATCH",
         "sligmove/1", "sligmove/10", "sligmove/11", "sligmove/2", "sligmove/4", "sligmove/5", "sligmove/6",
         "sligmove/7", "sligmove/9",
         "sligspeak/0", "sligspeak/1", "sligspeak/2", "sligspeak/3", "slog/10", "slog/11", "slog/2", "slog/3", "slog/4",
         "voice/28", "voice/5")
# an asking: its game, its sound, a bank and its volume; the hum where a bank plays another body or other words
OWN = (("AO", "HintFly", "MLSNDFX", 30), ("AO", "HintFly", "D1SNDFX", 30))
LAWS = (("AE", "RedTick", "MINES", 35), ("AO", "RedTick", "RFSNDFX", 35))        # one asking under each game's law
# what ticks, each sound of each game's that can be heard but the hum
TICKED = (
    ("AO", "RedTick", "RFSNDFX", 35), ("AO", "RedTick", "E1SNDFX", 35), ("AO", "GreenTick", "RFENDER", 35),
    ("AO", "GreenTick", "F1SNDFX", 35), ("AO", "LCDScreen", "RFSNDFX", 0), ("AO", "MenuNavigation", "E2SNDFX", 0),
    ("AO", "Clean1", "RFSNDFX", 0), ("AO", "Clean2", "E1SNDFX", 0),
    ("AE", "RedTick", "BAENDER", 35), ("AE", "GreenTick", "NECRUM", 35), ("AE", "LCDScreen", "MINES", 0),
    ("AE", "MenuNavigation", "BWENDER", 0), ("AE", "Clean1", "BARRACKS", 0), ("AE", "Clean2", "FEECO", 0),
    ("AE", "Chisel", "MINES", 0), ("AO", "ZPop", "RFSNDFX", 0), ("AE", "ZPop", "MINES", 0),
    ("AE", "SlurgStop", "NECRUM", 0), ("AO", "Bat1", "E1SNDFX", 20), ("AO", "Bat2", "D1SNDFX", 26),
    ("AE", "glukspeak/5", "BREWERY", 127), ("AE", "glukspeak/7", "BAENDER", 127),
    ("AO", "GlukkonKillHim1", "RFENDER", 110), ("AO", "GlukkonKillHim2", "RFENDER", 127),
    ("AO", "Empty#105", "RFENDER", 115), ("AO", "Empty#106", "RFENDER", 122),
    ("AE", "voice/28", "MINES", 90), ("AE", "voice/5", "BREWERY", 127),
    ("AE", "voice/28", "BREWERY", 60), ("AE", "voice/5", "MINES", 84),
    ("AO", "Leaf", "MLSNDFX", 19), ("AO", "Leaf", "D2SNDFX", 24), ("AE", "Leaf", "NECRUM", 24),
    ("AE", "Leaf", "SCRVAULT", 12), ("AO", "KillEffect", "RFSNDFX", 50), ("AO", "ParticleBurst", "RFSNDFX", 46),
    ("AE", "ParticleBurst", "PARVAULT", 54), ("AE", "ParticleBurst", "BONEWERK", 64),
    ("AO", "MeatsawOffscreen", "RFSNDFX", 45), ("AO", "MeatsawIdle", "RFENDER", 45),
    ("AO", "MeatsawDown", "RFSNDFX", 50), ("AO", "MeatsawUp", "RFENDER", 50),
    ("AE", "DrillCollision", "MINES", 50), ("AE", "DrillCollision", "BONEWERK", 50),
    ("AE", "DrillMovement", "MINES", 25), ("AE", "DrillMovement", "NECRUM", 25),
    ("AO", "AirStream", "RFSNDFX", 50), ("AE", "AirStream", "BONEWERK", 50), ("AE", "AirStream", "PARVAULT", 25),
    ("AO", "FallingItemHit", "RFSNDFX", 33), ("AE", "FallingItemHit", "BONEWERK", 110),
    ("AE", "FallingItemHit", "PARVAULT", 55), ("AE", "FallingItemLand", "BONEWERK", 0),
    ("AE", "FallingItemLand", "PARVAULT", 0), ("AO", "FallingItemLand", "D1SNDFX", 0),
    ("AE", "move/2", "SCRVAULT", 80), ("AE", "move/2", "SVENDER", 53),
    ("AE", "WheelSqueak", "NECRUM", 10), ("AE", "WheelSqueak", "BREWERY", 10),
    ("AO", "Dove", "E1SNDFX", 35), ("AE", "Dove", "BARRACKS", 35),
    ("AO", "SecurityOrb", "D1SNDFX", 80), ("AO", "SecurityOrb", "D1SNDFX", 55),
    ("AE", "SecurityOrb", "BARRACKS", 80), ("AE", "SecurityOrb", "BRENDER", 80),
    ("AO", "BirdPortalSpark", "RFSNDFX", 45), ("AE", "BirdPortalSpark", "BONEWERK", 45),
    ("AO", "ElectricGateLoud", "RFSNDFX", 45), ("AE", "ElectricGateLoud", "BARRACKS", 45))
# an asking at two sides: its game, its sound, a bank, its sides, whether it is made for an object at half scale
# and, where its routine changes its pitch, the pitch, a roll by its low end
SIDED = (("AO", "sligmove/2", "RFSNDFX", (60, 60), False), ("AO", "sligmove/1", "E1SNDFX", (50, 50), False),
         ("AO", "sligmove/2", "D2SNDFX", (20, 20), True), ("AO", "sligmove/1", "D2SNDFX", (16, 16), True),
         ("AE", "sligmove/2", "BARRACKS", (55, 55), False), ("AE", "sligmove/1", "MINES", (35, 35), False),
         ("AE", "sligmove/2", "MINES", (36, 36), True), ("AE", "sligmove/1", "BARRACKS", (23, 23), True),
         ("AO", "sligmove/4", "RFSNDFX", (60, 60), False), ("AO", "sligmove/5", "E1SNDFX", (60, 60), False),
         ("AO", "sligmove/4", "E1SNDFX", (20, 20), True), ("AO", "sligmove/5", "RFSNDFX", (20, 20), True),
         ("AE", "sligmove/4", "MINES", (60, 60), False), ("AE", "sligmove/5", "BARRACKS", (60, 60), False),
         ("AE", "sligmove/4", "BONEWERK", (40, 40), True), ("AE", "sligmove/5", "MINES", (40, 40), True),
         ("AE", "sligmove/6", "BONEWERK", (60, 60), False), ("AE", "sligmove/7", "BWENDER", (60, 60), False),
         ("AE", "sligmove/6", "FEECO", (40, 40), True), ("AE", "sligmove/7", "BARRACKS", (40, 40), True),
         ("AE", "fleech/3", "NECRUM", (35, 35), False), ("AE", "fleech/4", "PARVAULT", (35, 35), False),
         ("AE", "fleech/3", "SCRVAULT", (23, 23), True), ("AE", "fleech/4", "SVENDER", (23, 23), True),
         ("AE", "fleech/0", "NECRUM", (30, 30), False, -127), ("AE", "fleech/0", "SCRVAULT", (20, 20), True, -127),
         ("AE", "fleech/14", "PARVAULT", (60, 60), False, -127), ("AE", "fleech/14", "SCRVAULT", (40, 40), True, -127),
         ("AE", "fleech/15", "PVENDER", (60, 60), False, -127), ("AE", "fleech/15", "SCRVAULT", (40, 40), True, -127),
         ("AE", "fleech/16", "SVENDER", (60, 60), False, -127), ("AE", "fleech/16", "SCRVAULT", (40, 40), True, -127),
         ("AE", "fleech/9", "PARVAULT", (100, 100), False, 256), ("AE", "fleech/9", "SCRVAULT", (66, 66), True, 256),
         ("AE", "fleech/11", "PARVAULT", (55, 55), False, 0), ("AE", "fleech/11", "SCRVAULT", (36, 36), True, 0),
         ("AO", "slog/10", "RFSNDFX", (70, 70), False), ("AO", "slog/11", "E1SNDFX", (70, 70), False),
         ("AE", "slog/10", "BONEWERK", (70, 70), False), ("AE", "slog/11", "BREWERY", (70, 70), False),
         ("AE", "slog/10", "MINES", (70, 70), True, 1524), ("AE", "slog/11", "MINES", (70, 70), True, 1524),
         ("AO", "slog/2", "E1SNDFX", (100, 100), False, -256), ("AO", "slog/3", "D1SNDFX", (60, 60), False),
         ("AO", "slog/4", "F2SNDFX", (50, 50), False), ("AE", "slog/2", "BREWERY", (100, 100), False, -256),
         ("AE", "slog/3", "BONEWERK", (60, 60), False), ("AE", "slog/4", "FEECO", (50, 50), False),
         ("AE", "slog/2", "FEECO", (100, 100), True, 1268), ("AE", "slog/3", "BREWERY", (60, 60), True, 1524),
         ("AE", "slog/4", "BONEWERK", (50, 50), True, 1524),
         ("AO", "paramite/4", "F2SNDFX", (40, 40), False, -520),
         ("AE", "paramite/4", "PARVAULT", (40, 40), False, -520),
         ("AE", "paramite/4", "PVENDER", (26, 26), True, -520),
         ("AO", "scrab/6", "E1SNDFX", (40, 40), False, -511), ("AO", "scrab/6", "D2SNDFX", (20, 20), True, -511),
         ("AO", "scrab/8", "D2ENDER", (110, 110), False, -1600), ("AO", "scrab/8", "D2SNDFX", (55, 55), True, -1600),
         ("AE", "scrab/6", "SCRVAULT", (40, 40), False, -511), ("AE", "scrab/6", "SVENDER", (20, 20), True, -511),
         ("AE", "scrab/8", "SVENDER", (110, 110), False, -1600), ("AE", "scrab/8", "SCRVAULT", (55, 55), True, -1600),
         ("AE", "scrab/0", "SCRVAULT", (55, 55), False), ("AE", "scrab/0", "SVENDER", (27, 27), True),
         ("AE", "scrab/4", "SCRVAULT", (60, 60), False, -127), ("AE", "scrab/4", "SVENDER", (30, 30), True, -127),
         ("AE", "sligspeak/0", "NECRUM", (100, 100), False, 700),
         ("AE", "sligspeak/1", "FEECO", (100, 100), False, 700),
         ("AE", "sligspeak/2", "BAENDER", (100, 100), False, 700),
         ("AE", "sligspeak/3", "BREWERY", (100, 100), False, 700),
         ("AE", "sligspeak/0", "BREWERY", (66, 66), True, 700), ("AE", "sligspeak/1", "BREWERY", (66, 66), True, 700),
         ("AE", "sligspeak/2", "BREWERY", (66, 66), True, 700), ("AE", "sligspeak/3", "BREWERY", (66, 66), True, 700),
         ("AE", "glukstep/0", "BAENDER", (25, 25), False), ("AE", "glukstep/0", "BREWERY", (8, 8), True),
         ("AE", "sligmove/9", "BARRACKS", (90, 90), False, 385), ("AE", "sligmove/10", "FEECO", (90, 90), False, 385),
         ("AE", "sligmove/11", "MINES", (90, 90), False, 385), ("AE", "sligmove/9", "BONEWERK", (90, 90), False),
         ("AE", "sligmove/10", "BREWERY", (90, 90), False), ("AE", "sligmove/11", "BRENDER", (90, 90), False),
         ("AE", "sligmove/9", "FEENDER", (60, 60), True, 385), ("AE", "sligmove/10", "BONEWERK", (60, 60), True, 385),
         ("AE", "sligmove/11", "FEECO", (60, 60), True, 385), ("AE", "sligmove/9", "FEECO", (60, 60), True),
         ("AE", "sligmove/10", "FEENDER", (60, 60), True), ("AE", "sligmove/11", "BONEWERK", (60, 60), True),
         ("AO", "ParticleBurst", "RFSNDFX", (34, 11), False, -1), ("AO", "ParticleBurst", "RFSNDFX", (10, 30), False, -1),
         ("AE", "ParticleBurst", "PARVAULT", (9, 28), False, -1), ("AE", "ParticleBurst", "BONEWERK", (38, 12), False, -1))
# what is asked at two sides in front alone: Oddysee's Slog's routine and its Paramite's read no scale, and a
# burst's bounce is called by the camera from a side whatever its burst's scale
FRONT_ALONE = {("AO", "slog/10"), ("AO", "slog/11"), ("AO", "slog/2"), ("AO", "slog/3"), ("AO", "slog/4"),
               ("AO", "paramite/4"), ("AO", "ParticleBurst"), ("AE", "ParticleBurst")}
# what can be heard that a game's map never asks for: Oddysee's patrol never shrieks nor is knocked back, it has
# no Greeter and it places no worker in a mood, and Exoddus's bursts throw no meat
UNASKED = {("AO", "scrab/0"), ("AO", "scrab/4"), ("AO", "move/2"), ("AO", "sligspeak/0"), ("AO", "sligspeak/1"),
           ("AO", "sligspeak/2"), ("AO", "sligspeak/3"), ("AO", "voice/5"), ("AO", "WheelSqueak"),
           ("AE", "KillEffect")}
# askings of what ticks made for an object at half scale, and whether each game's call lowers them
HALVED = ((("AE", "MenuNavigation", "BWENDER", 0), True), (("AE", "RedTick", "BAENDER", 35), True),
          (("AO", "MenuNavigation", "E2SNDFX", 0), True), (("AO", "RedTick", "RFSNDFX", 35), False),
          (("AE", "Chisel", "MINES", 0), True), (("AE", "WheelSqueak", "BREWERY", 10), True),
          (("AE", "Dove", "BARRACKS", 35), True), (("AE", "FallingItemLand", "PARVAULT", 0), True),
          (("AE", "BirdPortalSpark", "BONEWERK", 45), True), (("AE", "ElectricGateLoud", "BARRACKS", 45), True),
          (("AE", "SecurityOrb", "BARRACKS", 80), True))
# a game, a bank and the sounds asked of it, none for those that can be heard
FILES = (
    ("AO", "E1SNDFX", None), ("AO", "MLSNDFX", None), ("AO", "RFSNDFX", None), ("AE", "MINES", None),
    ("AE", "BARRACKS", None), ("AE", "BAENDER", None), ("AO", "D2ENDER", None),
    ("AO", "E1SNDFX", ("SligShoot", "RedTick")))
# the bodies a test names: the game, the sound and the bank whose one voice plays each
BODIES = {"LONG": ("AO", "HintFly", "E1SNDFX"), "GREEN": ("AO", "GreenTick", "E1SNDFX"),
          "RED": ("AO", "RedTick", "E1SNDFX"), "ORB": ("AO", "SecurityOrb", "E1SNDFX")}
BUFFERED = "LONG"                   # the body a buffer is made of
ROUND = "ORB"                       # the body that goes round a buffer is made of
# tones made of the hum's, each by what sets it apart, and the hum's own
TONES = {"marked": {"mode": 0, "priority": 7, "adsr1": 1, "adsr2": 2, "file": "x"},
         "shifted": {"centre": 60, "shift": 255, "file": "bell"}, "panned": {"pan": 20}, "HUM": {}}
MARKED = {"tones": ["marked", "HUM"], "volume": 30}                             # two tones of one row, and its asking
BELL = {"tone": "shifted", "own": 90}                                           # an effect of a row and a tone of its own
BELLED = ((30, None), (30, 0), (30, 77), (0, None), (0, 0), (0, 77))            # the volumes and pitches it is asked at
PANNED = {"tone": "panned", "main": 100, "volume": 24, "pitch": -40}            # a panned tone under a main volume
# a tone's envelope words, by why, and whether no gain the map plays a voice under follows its envelope
MOVING = (
    ("a sustain that falls at the rate of all ones, which never steps", 0x80FF, 0xDFE0, False),
    ("the same, its step's field all ones", 0x80FF, 0x5FE3, False),
    ("a sustain that rises", 0x80FF, 0x1FC0, False),
    ("a decay at shift 11", 0x80BF, 0xDFE0, False),
    ("an attack at its fastest that rises in a line", 0x00FF, 0xDFE0, False),
    ("an attack a step slower", 0x81FF, 0xDFE0, False),
    ("an attack a shift slower", 0x84FF, 0xDFE0, False),
    ("an attack at shift 16, which takes seconds to rise", 0xC0FF, 0xDFE0, False),
    ("an attack at the rate of all ones, which never steps", 0xFFFF, 0xDFE0, True),
    ("a decay at shift 10", 0x80AF, 0xDFE0, False),
    ("the same after an attack a step slower than the fastest", 0x81AF, 0xDFE0, True),
    ("a sustain level under the top", 0x80FE, 0xDFE0, False),
    ("the same after such an attack", 0x81FE, 0xDFE0, True),
    ("one that rises from a sustain level under the top", 0x80F0, 0x0E80, False),
    ("a layer of a falling item's landing, a decay to the lowest level and a fall at its fastest", 0x80C0, 0xC026,
     False),
    ("another, a decay to a quarter and a slower fall", 0x80E3, 0xC9A6, False),
    ("a sustain that falls a step at a time", 0x80FF, 0xDFA0, False),
    ("the security orb's, which rings out", 0x80FF, 0xCEAB, False),
    ("a sustain that falls at its fastest", 0x80FF, 0xC000, False),
    ("one that falls after a decay at shift 12", 0x80CF, 0xC020, False),
    ("one that falls after an attack a step slower than the fastest", 0x81FF, 0xDFA0, True),
    ("one that falls in a line after such an attack", 0x81FF, 0x4A2B, True),
    ("one that rises ever slower after such an attack", 0x81FF, 0x9FC0, False),
    ("one that falls after an attack at shift 16", 0xC0FF, 0xDAEB, True),
    ("one that falls from a sustain level under the top", 0x80FE, 0xDAEB, False))
# a tone's second envelope word, by why, and whether its release brings a level at the top to none within no
# minute, a voice of a body that goes round under it being one the map could not end
UNENDING = (
    ("the drill's, an exponential release at shift 13", 0xDFED, False),
    ("the same in a line", 0x5FCD, False),
    ("the security orb's, at shift 11", 0xCEAB, False),
    ("the slowest the banks hold round a body, at shift 16", 0xDFF0, False),
    ("an exponential release at shift 18, over in half a minute", 0xDFF2, False),
    ("one at shift 19", 0xDFF3, True),
    ("a release in a line at shift 20, over in three quarters of a minute", 0xDFD4, False),
    ("one at shift 21", 0xDFD5, True),
    ("an exponential release at the rate of all ones, which never steps", 0xDFFF, True),
    ("one in a line at it", 0xDFDF, True))
# an attack that rises, by why: the first envelope word of a tone the map plays under a rise
RISING = (
    ("a step slower than the fastest, over in a few frames", 0x81FF),
    ("one that slows past the level its rise is slowed at", 0xAAFF),
    ("the same at a shift slower", 0xAFFF),
    ("one that rises in a line, a step every four samples", 0x34FF),
    ("one at shift 16, which takes seconds to rise", 0xC0FF))
# a level that moves after an attack at its fastest, by why: a tone's two envelope words and the frames its
# body lasts
SUSTAINED = (
    ("the Slig's shot's low layer, five parts in 32,767 at a step", 0x80FF, 0xDAEB, 150000),
    ("one that falls a step at a time", 0x80FF, 0xDFA0, 735000),
    ("the security orb's, which rings out to none within its body", 0x80FF, 0xCEAB, 300000),
    ("one that falls at its fastest, to none in a few thousand frames", 0x80FF, 0xC000, 44100),
    ("one that falls after a decay at shift 12", 0x80CF, 0xC020, 30000),
    ("one that falls in a line", 0x80FF, 0x4A2B, 100000),
    ("one whose body outlasts the time a voice is followed for", 0x80FF, 0xDAEB, 3000000),
    ("one whose body is a dozen frames", 0x80FF, 0xDFA0, 12),
    ("a fall at its fastest from a decay's end, which wants a point a frame", 0x8080, 0xC026, 2000),
    ("a layer of a falling item's landing, whose decay meets its fall at a knee", 0x80E3, 0xC9A6, 60000),
    ("the security orb's, its body over within a step of the frame it rings out at", 0x80FF, 0xCEAB, 107000),
    ("one whose line lies between the bound and twice it from its level at the most steps", 0x80FF, 0xC800, 1078),
    ("one whose line lies off its level on the frame before a move alone", 0x8080, 0xDAEB, 1548),
    ("one whose line lies off its level on the frame of a move alone", 0x80A3, 0x4900, 3864),
    ("one whose line lies by the level after a move on the frame before it", 0x80FF, 0x4800, 260),
    ("one that moves on the frame after its last point", 0x8087, 0x4000, 356),
    ("the landing's layer again, its body over within its decay", 0x80E3, 0xC9A6, 30000),
    ("one that rests under the top", 0x80FE, 0xDFE0, 20000),
    ("one that rises from a sustain level under the top", 0x80F0, 0x0E80, 100000))
# a release, by why: a tone's two envelope words, the frames from its key-on to its key-off and the frames it has
# left then
FALLING = (
    ("Exoddus's air stream's, over in a few hundred frames", 0x80FF, 0xDFE6, 16170, 30000),
    ("Oddysee's, which its body's end finds where the key-off did", 0x80FF, 0xDFFE, 33810, 3675),
    ("one that falls in a line", 0x80FF, 0xDFC8, 5000, 20000),
    ("one its body's end cuts short", 0x80FF, 0xDFEE, 5000, 500),
    ("one that comes within a rise", 0xC0FF, 0xDFE6, 20000, 10000),
    ("one that comes ahead of the envelope's first step", 0x80FF, 0xDFE6, 0, 300))


def started(held):
    """a voice a pass starts, as the port tells one: its body, pitch and rate, its two gains, its send to
    the reverb, its priority and its two envelope words"""
    return [held["file"], held["pitch"], held["rate"], *held["gains"], held["reverb"], held["priority"],
            held["adsr1"], held["adsr2"]]


def askings(flies, seed, ticks):
    """[tick, volume, pitch] of every asking of a swarm at rest through so many ticks, its cursors from a seed"""
    rest = hintfly_trace.trace(flies, 0, ticks, seed=seed)["sounds"]
    return [[int(part) for part in asked.split(":")] for asked in rest.get(WORD, "").split()]


def ticks(game_key, level, path, place, last):
    """the ticks an LCD screen a path places asks for its sound on, through a tick"""
    tables, screens = lcd_trace.committed(game_key)
    record = next(record for *named, record in screens if named == [level, path, place])
    asked = lcd_trace.trace(game_key, tables, place, record, last)["sounds"]
    holds("an LCD screen asks for its own sound alone, at no volume",
          list(asked) == ["LCDScreen"] and all(tick.endswith(":0") for tick in asked["LCDScreen"].split()))
    return [int(tick.split(":")[0]) for tick in asked["LCDScreen"].split()]


def files(tables, name, effects):
    """the bodies a bank plays of the sounds given that can be heard, each once, in the sounds' order"""
    keyed = (word for word in effects if word in HEARD and name in tables.effects.get(word, (None, ()))[1])
    return list(dict.fromkeys(held["file"] for word in keyed for held in voice_trace.call(tables, word, name)))


def risen(adsr1, adsr2=0):
    """the frame the model's attack brings a tone's envelope to the top at, from a clock of none, or None
    where it has not within the time an attack is followed for"""
    steps = spu.Envelope(adsr1, adsr2).run(FOLLOWED * voice.HERTZ)
    return next((spu.QUIET + done - 1 for done, level in steps if level == spu.LOUDEST), None)


def rests(adsr1, adsr2):
    """whether the model brings a tone's envelope to the top and, within a few frames of its attack's end, to
    rest near it, never to move again"""
    top = risen(adsr1, adsr2)
    if top is None:
        return False
    *_, (last, level) = spu.Envelope(adsr1, adsr2).run(FOLLOWED * voice.HERTZ)
    return spu.QUIET + last - 1 <= top + SETTLED and level >= spu.LOUDEST - UNDER


def struck(adsr1, adsr2):
    """whether the model brings a tone's envelope to the top within a few frames of its key-on"""
    top = risen(adsr1, adsr2)
    return top is not None and top <= spu.QUIET + SETTLED


def unending(adsr2):
    """whether the model's release brings a tone's level, at the top as it is keyed off, to none within no
    time a voice is followed for"""
    held = spu.Envelope(0, adsr2)
    held.level = spu.LOUDEST
    held.key_off()
    return not any(not level for _, level in held.run(FOLLOWED * voice.HERTZ))


def follows(levels, top, step, last):
    """whether the line between a curve's points, a step apart, lies by the model's level at every frame before
    the last point's, the level taken as the top through the attack's end"""
    def level(at):
        return levels[max(at, top)]

    return all(abs(level(at - at % step) * (step - at % step) + level(at - at % step + step) * (at % step)
                   - level(at) * step) <= BOUND * step for at in range(last))


def sustain(adsr1, adsr2, frames):
    """[the frame an attack ends at, the frames between two points of a sustain's curve, the model's level at
    each point from the key-on, the top through the attack's end, to the frame the level comes to none or the
    last of the body's frames], the frames between two halved until the line between them lies by the level"""
    span = min(frames, FOLLOWED * voice.HERTZ)
    top = risen(adsr1, adsr2)
    levels = spu.envelope(adsr1, adsr2, span - -span // POINTS + 1)
    length = next((at for at in range(top + 1, span + 1) if not levels[at]), span)
    step = -(-length // POINTS)
    while step > 1 and not follows(levels, top, step, -(-length // step) * step):
        step = -(-step // 2)
    return [top, step, [levels[max(at, top)] for at in range(0, length + step, step)]]


def rise(adsr1):
    """[the frame an attack ends at, the frames between two points of its rise's curve, the model's level at
    each point from the key-on, the top from the attack's end]"""
    top = risen(adsr1)
    step = -(-top // POINTS)
    levels = spu.envelope(adsr1, 0, top)
    return [top, step, [levels[at] if at < top else spu.LOUDEST for at in range(0, top + step, step)]]


def fall(adsr1, adsr2, frames, left):
    """[the frames between two points of a release's curve, [the model's level, its level with no key-off] at
    each point from a key-off so many frames after the key-on to the frame the release ends at none, or the
    last of the frames left]"""
    span = min(left, FOLLOWED * voice.HERTZ)
    reach = frames + span - -span // POINTS
    on, off = spu.envelope(adsr1, adsr2, reach), spu.envelope(adsr1, adsr2, reach, off=frames)

    def level(levels, past):
        return levels[frames - 1 + past] if frames + past else 0

    length = next((past for past in range(1, span + 1) if not level(off, past)), span)
    step = -(-length // POINTS)
    return [step, [[level(off, past), level(on, past)] for past in range(0, length + step, step)]]


def heard(hum):
    """what a pass hears: a swarm's askings, at rest and placed, with the voices they come to, and the ticks
    of the LCD screens"""
    flies = hintfly_trace.committed()
    swarms = []
    for level, path, place, name, through in SWARMS:
        asked = askings(flies, place & 255, through)
        swarms.append([level, path, place, name, through, asked,
                       [started(held) for _, volume, to in asked
                        for held in voice_trace.call(hum.tables, WORD, name, volume, to)]])
    holds("the first swarm's bank plays its askings and the second's keys none of them",
          [bool(voices) for *_, voices in swarms] == [True, False] and all(asked for *_, asked, _ in swarms))
    return {
        "rest": REST,
        "askings": askings(flies, REST["seed"], REST["ticks"]),
        "screens": [[game_key, level, path, place, camera, last, ticks(game_key, level, path, place, last)]
                    for game_key, level, path, place, camera, last in SCREENS],
        "swarms": swarms}


def voiced(hum):
    """the voices an asking comes to in a bank, over what the site ships and over tones made up"""
    def asked(plan, half=False):
        return [[game_key, word, name, volume,
                 [started(held) for held in voice_trace.call(hum.games[game_key], word, name, volume, half=half)]]
                for game_key, word, name, volume in plan]

    own, laws, ticked = asked(OWN), asked(LAWS), asked(TICKED)
    halved = asked([row for row, _ in HALVED], half=True)
    holds("an asking at half scale is voiced lower where its game's call lowers it, and as it is where not",
          [row not in ticked for row in halved] == [lowered for _, lowered in HALVED]
          and all([*row[:4]] in [made[:4] for made in ticked] for row in halved))
    holds("the hum's tone carries other envelope words in the second of its banks",
          own[0][4][0][-1] == hum.tone["adsr2"] != own[1][4][0][-1])
    holds("each game's law is asked", {game_key for game_key, *_ in laws} == set(hum.games))
    sided = [[game_key, word, name, list(sides), half, to,
              [started(held) for held in voice_trace.call(hum.games[game_key], word, name, 0, to, sides=sides)]]
             for game_key, word, name, sides, half, to in ((*row, None) if len(row) == 5 else row for row in SIDED)]
    holds("a sound asked at two sides is asked in front and, but where it is asked in front alone, for an object at "
          "half scale",
          {(key, word, half) for key, word, _, _, half, *_ in sided}
          == {(key, word, half) for key, word, *_ in sided for half in (False, True)
              if not half or (key, word) not in FRONT_ALONE})
    for game_key, tables in hum.games.items():
        holds(f"every sound of {game_key}'s that can be heard but the hum ticks in a bank, or is asked at two sides",
              {word for key, word, *_ in (*ticked, *sided) if key == game_key}
              == set(tables.effects) & set(HEARD) - {WORD} - {word for key, word in UNASKED if key == game_key})
    holds("an asking at two sides starts a voice in its bank", all(voices for *_, voices in sided))
    marked = hum.indexed(MARKED["tones"], made=TONES)
    bell = hum.indexed([BELL["tone"]], made=TONES, volume=BELL["own"])
    belled = [[volume, to, [started(held) for held in voice_trace.call(bell, "Row", "BANK", volume, to)]]
              for volume, to in BELLED]
    holds("an effect of its own is voiced apart at each volume and pitch",
          len({repr(voices) for *_, voices in belled}) == len(BELLED))
    panned = hum.indexed([PANNED["tone"]], made=TONES, main=PANNED["main"])
    volume, to = PANNED["volume"], PANNED["pitch"]
    (held,) = voice_trace.call(panned, "Row", "BANK", volume, to)
    (plain,) = voice_trace.call(hum.indexed([PANNED["tone"]], made=TONES), "Row", "BANK", volume, to)
    holds("a panned tone is louder on one side, and quieter under a lower main volume",
          held["gains"][0] > held["gains"][1] > 0 and held["gains"] != plain["gains"])
    holds("a panned tone's pitch is its asking's and its side its volume's",
          held["pitch"] != voice_trace.call(panned, "Row", "BANK", volume)[0]["pitch"]
          and held["left"] != voice_trace.call(panned, "Row", "BANK", volume + 1, to)[0]["left"])
    return {
        "own": own, "laws": laws, "ticked": ticked, "halved": halved, "sided": sided,
        "tones": {name: apart for name, apart in TONES.items() if apart},
        "marked": {**MARKED, "voices": [started(held) for held in voice_trace.call(
            marked, "Row", "BANK", MARKED["volume"])]},
        "bell": BELL, "belled": belled,
        "panned": {**PANNED, "voice": started(held)}}


def played(hum):
    """the bodies a bank plays, the ones a test names, the buffer of one and the envelopes the map plays"""
    bodies = {}
    for said, (game_key, word, name) in BODIES.items():
        (held,) = voice_trace.call(hum.games[game_key], word, name)
        bodies[said] = held["file"]
    for why, adsr1, adsr2, moves in MOVING:
        holds(f"the model rests {why} at its top once its attack has ended, or brings it there within a few "
              "frames of its key-on",
              moves or rests(adsr1, adsr2) or struck(adsr1, adsr2))
    holds("the model's release brings a level at the top to none within the time a voice is followed for, or "
          "does not, as each word is said to",
          all(unending(adsr2) == never for _, adsr2, never in UNENDING))
    rising = [[why, adsr1, *rise(adsr1)] for why, adsr1 in RISING]
    holds("an attack that rises is drawn in no more steps than the most, each a level no lower than the last",
          all(len(levels) <= POINTS + 1 and levels == sorted(levels) for *_, levels in rising))
    sustained = [[*row, *sustain(*row[1:])] for row in SUSTAINED]
    holds("a sustain is drawn from the top to none or to the last of its body's frames within the time a voice is "
          "followed for",
          all(levels[0] == spu.LOUDEST
              and (not levels[-1] or (len(levels) - 1) * step >= min(frames, FOLLOWED * voice.HERTZ))
              for *_, frames, _top, step, levels in sustained))
    falling = [[*row, *fall(*row[1:])] for row in FALLING]
    holds("a release is drawn in no more steps than the most, from the level its key-off finds, no step above "
          "the last, to none or to the last of the frames left",
          all(len(levels) <= POINTS + 1 and levels[0][0] == levels[0][1]
              and [off for off, _ in levels] == sorted((off for off, _ in levels), reverse=True)
              and (not levels[-1][0] or (len(levels) - 1) * step >= left)
              for *_, left, step, levels in falling))
    frames = voice_trace.body(hum.tables, bodies[BUFFERED])["grids"][voice_trace.GRID]["count"]
    round_ = hum.games[BODIES[ROUND][0]].bodies[bodies[ROUND]]
    return {
        "heard": list(HEARD),
        "files": [[game_key, name, effects and list(effects), files(hum.games[game_key], name, effects or HEARD)]
                  for game_key, name, effects in FILES],
        "bodies": bodies,
        "buffer": {"file": bodies[BUFFERED], "frames": frames, "rate": voice.HERTZ},
        "round": {"file": bodies[ROUND], "frames": len(spu_trace.gridded(round_)),
                  "loop": [voice_trace.GRID * at for at in spu_trace.again(round_)]},
        "moving": [list(row) for row in MOVING],
        "unending": [list(row) for row in UNENDING],
        "rising": rising,
        "sustained": sustained,
        "falling": falling}


def port_runs():
    """the runs the viewer's pass is held to, each name's rows as its table's comment gives them"""
    hum = Hum()
    holds("the hum is asked in the first swarm's bank", SWARMS[0][3] == BANK)
    return {**heard(hum), **voiced(hum), **played(hum)}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fixture", metavar="FILE", required=True, help="write the runs the viewer's pass is held to")
    args = ap.parse_args(argv)
    fixture.write(args.fixture, port_runs())
    print(f"the pass's runs -> {args.fixture}")


if __name__ == "__main__":
    main()
