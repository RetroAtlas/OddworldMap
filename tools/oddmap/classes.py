"""What each class's routine makes of a word it is handed, on the camera's
own screen: the calls it makes of the two players of a row, of the game's
plain call for an effect and of the sequence player, each with what it is
handed, in their order. The decomp is the PC build's, and each place where
the discs' code parts from it is the disc's here; tools/class_verify.py
holds the model to the discs' own routines.

A call is a `Call` of what the routine is handed and what it reads of the
game; the tables are each class's rows as (volume, low end, high end) by its
short name, and the dice the engine's, a `voice.World`'s. An answer is a
list of:

    ("mono", table, place, volume, low, high)
    ("stereo", table, place, left, right, low, high)
    ("plain", effect, volume, object)       the game's call at a row's own pitch
    ("seq", id, repeat, left, right)        the sequence player"""
import collections

from oddmap.fixed import fpdiv, fpmul, s16, whole

UNPITCHED = 0x7FFF                  # the end of a pitch that asks a player for its row's own
FULL, HALF = 0x10000, 0x8000        # an object's scale, whole and half

# what a routine is handed and reads of the game, the scale None for no object and a speed two 16.16 numbers
Call = collections.namedtuple("Call", "word volume pitch scale hero controlled level speed steps invisible direction",
                              defaults=(0, 0, FULL, False, False, 0, (0, 0), 0, False, 1))
# the game's effect a movement routine's word for a plain move asks for, by its place in the main table
MOVEMENT = {"AO": 37, "AE": 32}
LAUGHS = {"AO": (12, 13), "AE": (10,)}        # the levels where the hero's laugh is the other
KNOCKED = {"AO": (1, 12, 13), "AE": (1, 5, 6, 8, 9)}  # the levels where a knockback lands soft
UNSET = {"AO": {"slog": 17}}       # the word from which a class's routine reads what no call sets
# the volumes the base discs' voice routine plays each sequence at, by the sequence's number, at full scale and half
PLAYED = {"AO": {19: (127, 90), 20: (127, 90), 23: (110, 85)}, "AE": {16: (127, 90), 18: (115, 80)}}


def thirds(v):
    """two thirds of a volume, cut toward zero, as `2 * v / 3` compiles and
    as the whole part of the engine's 16.16 quotient comes to"""
    q = abs(2 * v) // 3
    return q if v >= 0 else -q


def distance(x, y):
    """the engine's distance of a point from none: the larger of the two
    sizes and half the smaller"""
    x, y = abs(x), abs(y)
    return x + y // 2 if x > y else y + x // 2


def _ao(table, call, rows, dice, played):
    w, half, there = call.word & 0xFF, call.scale == HALF, call.scale is not None
    vol, pitch = s16(call.volume), s16(call.pitch)
    if table == "voice":
        if w == 8 and there and call.hero and call.level in LAUGHS["AO"]:
            w = 11
        if w in (1, 2, 16):
            number = {1: 20, 2: 19, 16: 23}[w]
            loud = played[number][there and half]
            return [("seq", number, 1, loud, loud)]
        vol = vol or rows["voice"][w][0]
        return [("mono", "voice", w, s16(thirds(vol) if there and half else vol), pitch, pitch)]
    if table == "move":
        place = 0
        if w == 0:
            place, vol = 11, 40
        elif w == 1:
            place = dice.roll(10, 12)
            vol = vol or dice.roll(54, 58)
        elif w == 2:
            place = dice.roll(13, 15)
            vol = vol or dice.roll(66, 70)
        elif w in (3, 4, 6, 7, 8, 10, 12, 14, 16, 17, 18, 19, 20, 21):
            place = {3: 5, 4: 4, 6: 2, 7: 16, 8: 6, 10: 19, 12: 25, 14: 17, 16: 19, 17: 20, 18: 21, 19: 22, 20: 23,
                     21: 24}[w]
        elif w == 5:
            if vol or not there or not half:
                return [("mono", "move", 2, vol, pitch, UNPITCHED), ("mono", "voice", 18, vol, pitch, UNPITCHED)]
            return [("mono", "move", 2, rows["move"][2][0] // 2, pitch, UNPITCHED),
                    ("mono", "voice", 18, rows["move"][18][0] // 2, pitch, UNPITCHED)]
        elif w in (9, 11):
            return [("plain", MOVEMENT["AO"], 20 if there and half else 35, 0)]
        elif w == 13:
            place = 2 if call.level in KNOCKED["AO"] else 9
        elif w == 15:
            return []
        vol = vol or rows["move"][place][0]
        return [("mono", "move", place, s16(thirds(vol) if there and half else vol), pitch, UNPITCHED)]
    if table == "sligmove":
        side = rows["sligmove"][w][0] if call.scale == FULL else rows["sligmove"][w][0] // 2
        side = thirds(side) if half else side
        low = dice.roll(rows["sligmove"][w][1], rows["sligmove"][w][1])
        return [("stereo", "sligmove", w, side, side, low, low)]
    if table == "sligspeak":
        vol = vol or rows["sligspeak"][w][0]
        return [("mono", "sligspeak", w, s16(thirds(vol) if there and half else vol), pitch, pitch)]
    if table == "slog":
        if w == 16:
            w = dice.roll(16, 19)
        elif w > 16:
            return None                                         # a register its caller left
        side = rows["slog"][w][0]
        return [("stereo", "slog", w, side, side, rows["slog"][w][1], rows["slog"][w][2])]
    if table == "scrab":
        side = vol if vol > 0 else rows["scrab"][w][0]
        side = int(side / 2) if half else side
        return [("stereo", "scrab", w, side, side, pitch, pitch)]
    if table == "paramite":
        side = rows["paramite"][w][0]
        return [("stereo", "paramite", w, side, side, -520, -520)]
    if table == "elum":
        if w in (0, 1):
            place = dice.roll(0, 2)
            loud = dice.roll(54, 58) if w == 0 else dice.roll(66, 70)
            return [("mono", "elum", place, loud, *((-700, -573) if w == 0 else (-573, -446)))]
        if w == 2:
            return [("stereo", "elum", 3, 118, 118, 0, 0)]
        if w == 5:
            return [("mono", "move", 4, rows["move"][4][0], UNPITCHED, UNPITCHED)]
        if w == 8:
            return [("mono", "elum", dice.roll(8, 10), 0, UNPITCHED, UNPITCHED)]
        if w in (3, 4, 6, 7):
            return [("mono", "elum", {3: 4, 4: 7, 6: 5, 7: 6}[w], 0, UNPITCHED, UNPITCHED)]
        return []
    raise KeyError(table)


def _ae(table, call, rows, dice, sequences, played):
    w, half, there = call.word & 0xFF, call.scale == HALF, call.scale is not None
    vol, pitch = s16(call.volume), s16(call.pitch)
    if table == "voice":
        if w in (14, 26):
            number = {14: 16, 26: 18}[w]
            loud = played[number][there and half]
            return [("seq", number, 1, loud, loud)]
        if w == 8 and there and call.hero and call.level in LAUGHS["AE"]:
            w = 10
        vol = vol or rows["voice"][w][0]
        return [("mono", "voice", w, s16(thirds(vol) if there and half else vol), pitch, pitch)]
    if table == "move":
        place, given = 0, vol
        if w == 0:
            place, vol = 11, 40
        elif w in (1, 2):
            place = dice.roll(10, 12) if w == 1 else dice.roll(13, 15)
            if not vol:
                vol = dice.roll(54, 58) if w == 1 else dice.roll(66, 70)
                vol *= 3 if there and call.invisible else 1
        elif w in (3, 4, 6, 7, 8, 10, 12, 14):
            place = {3: 5, 4: 4, 6: 2, 7: 16, 8: 6, 10: 19, 12: 25, 14: 17}[w]
        elif w == 5:
            if given or not there or not half:
                return [("mono", "move", 2, given, pitch, UNPITCHED), ("mono", "voice", 16, given, pitch, UNPITCHED)]
            return [("mono", "move", 2, rows["move"][2][0] // 2, pitch, UNPITCHED),
                    ("mono", "voice", 16, rows["move"][16][0] // 2, pitch, UNPITCHED)]
        elif w in (9, 11):
            return [("plain", MOVEMENT["AE"], 20 if there and half else 35, FULL)]
        elif w == 13:
            place = 2 if call.level in KNOCKED["AE"] else 9
        elif w == 15:
            return []
        vol = vol or rows["move"][place][0]
        return [("mono", "move", place, s16(thirds(vol) if there and half else vol), pitch, UNPITCHED)]
    if table in ("sligmove", "sligspeak"):
        side = (vol if table == "sligspeak" else 0) or rows[table][w][0]
        side = thirds(side) if there and call.scale != FULL else side
        if table == "sligspeak":
            return [("stereo", table, w, s16(side), s16(side), pitch, pitch)]
        if w in (9, 10, 11):
            far = min(abs(distance(whole(call.speed[0]), whole(call.speed[1]))) << 16, 8 << 16)
            low = dice.roll(-127, 127) + whole(fpmul(fpdiv(far, 8 << 16), 768 << 16)) + 512
        else:
            low = dice.roll(rows[table][w][1], rows[table][w][2])
        return [("stereo", table, w, s16(side), s16(side), s16(low), s16(low))]
    if table == "slog":
        side, (low, high) = rows["slog"][w][0], rows["slog"][w][1:]
        low, high = (low + 1524, high + 1524) if half else (low, high)
        return [("stereo", "slog", w, side, side, s16(low), s16(high))]
    if table == "scrab":
        side = vol if vol > 0 else rows["scrab"][w][0]
        side = int(side / 2) if half else side
        return [("stereo", "scrab", w, side, side, pitch, pitch)]
    if table == "paramite":
        side = sequences.get(20) if w == 9 else rows["paramite"][w][0] * (3 if w == 5 and call.controlled else 1)
        side = thirds(side) if half and side is not None else side
        if w == 9:
            return [("seq", 20, 1, side, side)]
        pitch = pitch if pitch else -520
        return [("stereo", "paramite", w, side, side, pitch, pitch)]
    if table == "fleech":
        place, side = w, rows["fleech"][w][0]
        if w == 14:
            place = dice.roll(14, 16)
            side = rows["fleech"][place][0] + dice.roll(-10, 10)
        side = thirds(side) if half else side
        return [("stereo", "fleech", place, s16(side), s16(side), *rows["fleech"][place][1:])]
    if table == "glukstep":
        side = rows["glukstep"][w][0]
        if w or not there:
            low = dice.roll(*rows["glukstep"][w][1:])
        else:
            steps = call.steps
            low = 127 * (int(steps - int(steps / 4) * 4) + 12 if steps > 12 else steps)
        side = side if call.scale == FULL else side // 2
        side = thirds(side) if half else side
        return [("stereo", "glukstep", w, side, side, s16(low), s16(low))]
    if table == "glukspeak":
        vol = vol or rows["glukspeak"][w][0]
        return [("mono", "glukspeak", w, s16(thirds(vol) if there and half else vol), pitch, pitch)]
    raise KeyError(table)


def calls(game_key, table, call, rows, dice, sequences=None, played=None):
    """the calls a class's routine makes of a word, given its game, its
    table's short name, the call, every class's rows, the dice, the volume
    of each sequence a word plays at the sequence table's own, and the
    volumes the voice routine plays each sequence at as PLAYED has them,
    the base discs' for a sequence given none; None for a word whose
    routine reads what no call sets"""
    played = {**PLAYED[game_key], **(played or {})}
    if game_key == "AO":
        return _ao(table, call, rows, dice, played)
    return _ae(table, call, rows, dice, sequences or {}, played)
