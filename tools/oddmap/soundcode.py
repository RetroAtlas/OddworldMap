"""The routines a game's code plays a sound through, found in its executable
by their shape from the table of effects and the table of sequences down,
with what each is handed: the game's calls for an effect, the players of a
row and of a note, the routines over a sequence and the routines of the
class tables."""
import collections
import struct

from oddmap import flow, sound
from oddmap.exe import bytes_loaded, one
from oddmap.sprites import permutation_windows

UNPITCHED = 0x7FFF                  # the pitch that asks a player for its row's own
# what each routine is handed: an Oddysee call ends on the object that asks, an Exoddus one on its scale
CALLS = {
    "AO": {"plain": ("effect", "volume", "object"), "pitched": ("effect", "volume", "pitch", "object"),
           "sided": ("effect", "left", "right", "object"), "camera": ("effect", "volume", "direction")},
    "AE": {"plain": ("effect", "volume", "scale"), "pitched": ("effect", "volume", "pitch", "scale"),
           "sided": ("effect", "left", "right", "scale"), "camera": ("effect", "volume", "direction", "scale")},
}
PLAYERS = {"mono": ("row", "volume", "low", "high"), "stereo": ("row", "left", "right", "low", "high"),
           "note": ("bank", "program", "note", "volume", "low", "high")}
# what the game's routines over a sequence are handed
SEQUENCED = {"seq": ("sequence", "repeat", "restart"), "seqsides": ("sequence", "repeat", "left", "right"),
             "seqstop": ("sequence",), "seqvolume": ("sequence", "left", "right")}
# what each class's routine is handed, by its table's short name: a member routine opens on its object
HANDED = {
    "AO": {"move": ("word", "volume", "pitch", "object"), "voice": ("word", "volume", "pitch", "object"),
           "sligmove": ("object", "word"), "sligspeak": ("word", "volume", "pitch", "object"),
           "slog": ("object", "word"), "scrab": ("object", "word", "volume", "pitch", "direction"),
           "paramite": ("object", "word"), "elum": ("word", "object")},
    "AE": {"move": ("word", "volume", "pitch", "object"), "voice": ("word", "volume", "pitch", "object"),
           "sligmove": ("word", "object"), "sligspeak": ("word", "volume", "pitch", "object"),
           "slog": ("object", "word"), "scrab": ("object", "word", "volume", "pitch", "direction"),
           "paramite": ("object", "word", "pitch"), "fleech": ("object", "word"), "glukstep": ("word", "object"),
           "glukspeak": ("word", "volume", "pitch", "object")},
}

Code = collections.namedtuple("Code", "table rows width routines roll cursor dice sequences")
Sequenced = collections.namedtuple("Sequenced", "loader word seq seqsides seqstop seqvolume")


def sequenced(exe, table):
    """the game's routines over a sequence, given its executable's unit and
    where it keeps its table of sequences: the loader of a level's
    sequences and the word it keeps the table at, the player of a sequence
    at the volume its table gives it and the player at two sides, its stop
    of a sequence and its change of a sequence's volumes.

    The loader of a level's sequences is the routine called with the
    table's address, which it keeps at a word, storing its first argument
    there by name. Of the routines that load the word by name, the two whose
    calls are seven, the first and the third alike, are the game's two
    players, which make the same seven; the one of them that hands the
    sixth, the library's change of a sequence's volumes, its own fourth
    argument is the player at two sides, and the other the player at the
    table's volume. Of the others, the one whose calls are the players'
    first and second, the library's test that a sequence plays and its
    stop, is the game's stop, and the one whose calls are their first and
    sixth its change of a sequence's volumes."""
    loader = one({target for builder in exe.builders(table) for _site, (target, state) in exe.flow(builder).calls.items()
                  if flow.argument(state, 0) == flow.lit(table)},
                 "the loader of a level's sequences, the routine called with the table's address")
    word = one({(base[1] + offset) & 0xFFFFFFFF for base, offset, value, width in exe.flow(loader).stores.values()
                if base[0] == "lit" and value == ("arg", 0) and width == 4},
               "the word the loader keeps the table at, where it stores its first argument by name")
    readers = {entry: [target for _site, target in exe.calls.get(entry, ())] for entry in exe.namers(word) - {loader}}
    players = sorted(entry for entry, made in readers.items() if len(made) == 7 and made[0] == made[2])
    if len(players) != 2 or readers[players[0]] != readers[players[1]]:
        raise RuntimeError(f"{len(players)} routines that load the table and make seven calls, the first and the "
                           "third alike, where the game's two players make the same seven")
    made = readers[players[0]]

    def sides(player):
        site, _target = exe.calls[player][5]
        return ("arg", 3) in flow.leaves(flow.argument(exe.flow(player).calls[site][1], 2))
    both = one({player for player in players if sides(player)},
               "the player at two sides, the one that hands the change of volume its fourth argument")
    stop = one({entry for entry, held in readers.items() if held == made[:2]},
               "the game's stop of a sequence, the routine that loads the table and makes the players' first two calls")
    volume = one({entry for entry, held in readers.items() if held == [made[0], made[5]]},
                 "the game's change of a sequence's volumes, the routine that loads the table and makes the players' "
                 "first and sixth calls")
    return Sequenced(loader, word, one(set(players) - {both}, "the player at the table's volume"), both, stop, volume)


def code(exe, rows, fmt, game_key, sequences):
    """where an executable holds what plays an effect or a sequence, given
    its unit, the rows of its table of effects as the disc has them, in the
    layout `fmt`, and its table of sequences, where it lies and its records,
    whose routines `sequenced` finds.

    The routines that build the table's address are the game's calls for an
    effect, and what they call are its two players: the mono player, which
    two of them call and nothing else, the one of the two that hands it the
    pitch asking for a row's own being the plain call and the other the call
    at a pitch; the player at two sides, which a third calls and nothing
    else; and the fourth, which calls both, is the call that sides a sound
    by the camera. Both players make the same three calls, of which the
    first is the library's key-on and the one that makes no call the roll of
    the dice. What else calls the key-on plays a note with no row: the one
    that rolls is the player of a note, and nothing is to call another. The
    byte the roll loads by name is the dice's cursor, and the dice are the
    one run of 256 bytes that holds every byte once."""
    packed = b"".join(struct.pack(fmt, *row[1:]) for row in rows)
    if exe.img.data.count(packed) != 1:
        raise RuntimeError(f"{exe.img.data.count(packed)} places hold the table of effects, expected one")
    table = exe.img.addr(exe.img.data.find(packed))
    asked = {routine: [target for _site, target in exe.calls.get(routine, ())] for routine in exe.builders(table)}
    alone = {routine: made[0] for routine, made in asked.items() if len(set(made)) == 1}
    by = collections.Counter(alone.values())
    mono = one({player for player, callers in by.items() if callers == 2},
               "the mono player, the one two of the game's calls call alone")
    stereo = one({player for player, callers in by.items() if callers == 1},
                 "the player at two sides, the one a single call of the game's calls alone")

    def ends(routine):
        state = exe.flow(routine).calls[exe.calls[routine][0][0]][1]
        return flow.argument(state, 2), flow.argument(state, 3)
    plain = one({routine for routine, player in alone.items()
                 if player == mono and ends(routine) == (flow.lit(UNPITCHED),) * 2},
                "the plain call, the mono player's caller that hands it the pitch asking for a row's own")
    pitched = one({routine for routine, player in alone.items() if player == mono and routine != plain},
                  "the call at a pitch, the mono player's other caller")
    sided = one({routine for routine, player in alone.items() if player == stereo}, "the call at two sides")
    camera = one(set(asked) - set(alone), "the call by the camera, the one that calls more than one routine")
    if set(asked[camera]) != {mono, stereo}:
        raise RuntimeError("the call by the camera does not call the two players and nothing else")
    made = [target for _site, target in exe.calls.get(mono, ())]
    if len(made) != 3 or set(made) != {target for _site, target in exe.calls.get(stereo, ())}:
        raise RuntimeError(f"the mono player makes {len(made)} calls, not the three the player at two sides makes")
    roll = one({target for target in made if not exe.calls.get(target)},
               "the roll of the dice, a player's call that makes none")
    others = {entry for entry, _site in exe.callers.get(made[0], ())} - {mono, stereo}
    note = one({routine for routine in others if roll in [target for _site, target in exe.calls.get(routine, ())]},
               "the player of a note with no row, what else calls the key-on and rolls")
    for bare in sorted(others - {note}):
        if exe.callers.get(bare):
            raise RuntimeError(f"{len(exe.callers[bare])} calls are made to a key-on with no row and no roll, "
                               "which the census reads none of")
    dice = one(permutation_windows(exe.img.data), "the dice, the run of 256 bytes that holds every byte once")
    played = sequenced(exe, sequences[0])
    return Code(table=table, rows=rows, width=struct.calcsize(fmt),
                routines={**{routine: (name, CALLS[game_key][name]) for routine, name in
                             ((plain, "plain"), (pitched, "pitched"), (sided, "sided"), (camera, "camera"))},
                          **{routine: (name, PLAYERS[name]) for routine, name in
                             ((mono, "mono"), (stereo, "stereo"), (note, "note"))},
                          **{getattr(played, name): (name, handed) for name, handed in SEQUENCED.items()}},
                roll=roll, dice=exe.img.addr(dice),
                cursor=one(bytes_loaded(exe.img, roll), "the dice's cursor, the byte the roll loads by name"),
                sequences=[record.name[:-len(".SEQ")] for record in sequences[1]])


def tables(linked, handing):
    """(the routines that play a sound, found from a game's linked code, and
    {a class's short name: its table as the discs hold it}, for the classes
    `handing` names)"""
    fmt = linked.game["effect_row"]
    known = sound.load_effects(linked.key, linked.game)
    found = code(linked.exe, sound.table(linked.executables[0], known["SoundEffect"], fmt), fmt, linked.key,
                 sound.sequences(linked.executables[0], linked.game["sequence_row"]))
    players = {routine for routine, (name, _handed) in found.routines.items() if name in ("mono", "stereo")}
    return found, sound.classes(linked.units, players, found.table, fmt, {short: known[short] for short in handing})
