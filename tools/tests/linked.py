"""A game's code made up for the tests of the readers of linked code: an
executable and three overlays in Oddysee's layout, with the routines that
play an effect, a class of the executable's, a class two of the overlays
link, a class with a table of its own routines, and the paths whose
factories build them or do not; and where asked, a class's table of rows
with the routine that plays them, of the executable's and of two overlays."""

import struct

from oddmap import sound
from oddmap.games import game_setup
from synthetic import JR_RA, NOP, Assembly, addiu, addu, jal, lbu, lh, lhu, lui, lw, named, ori, sh, sw

LOAD, OVERLAYS = 0x80010000, 0x800A0000
ZERO, AT, V0, V1, A0, A1, A2, A3, T0, T1, S0, S1, SP, RA = 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 16, 17, 29, 31
GAME = game_setup("AO")
KNOWN = sound.load_effects("AO", GAME)
ROWS = KNOWN["SoundEffect"]
KINDS = max(GAME["tlv_names"]) + 1
PLACE = {row.name: place for place, row in enumerate(ROWS)}
DICE = bytes([7, *range(1, 7), 0, *range(8, 256)])
UXB, BAT, PAUSE = 99, 6, 61          # the types the decomp has for the classes that store one
MENU = ((0, 3), (1, 5), (0, 7), (0, -1), (1, 6))  # a menu's entries, each a speaker and a word
ANSWERS = (3, 5, 7, -1)              # the words of a table a pointer of the Mudokon's points into, an entry each
UNNAMED = 9                         # a type of record the game has none of
STATE, KEPT = 0x1E, 0x40            # where a UXB's record holds its start state and where its object keeps it
SEQUENCES = (("OHM.SEQ", 127), ("GUN.SEQ", 40), ("WHISTLE1.SEQ", 90), ("MYSTERY1.SEQ", 60))  # each with its volume


def sll(rd, rt, shift): return rt << 16 | rd << 11 | shift << 6
def sra(rd, rt, shift): return rt << 16 | rd << 11 | shift << 6 | 3
def move(rd, rs): return rs << 21 | rd << 11 | 33
def andi(rt, rs, value): return 12 << 26 | rs << 21 | rt << 16 | value & 0xFFFF
def beq(rs, rt, words): return 4 << 26 | rs << 21 | rt << 16 | words & 0xFFFF
def bne(rs, rt, words): return 5 << 26 | rs << 21 | rt << 16 | words & 0xFFFF


def rows(table):
    """a class's table as Oddysee's decomp has it, packed as the disc packs a row"""
    return b"".join(struct.pack(GAME["effect_row"], *row[1:]) for row in KNOWN[table])


def class_routine(base, word, player, after=()):
    """a class's routine: the row at a table's address plus twenty times the
    low byte of its argument `word`, handed to a player, and then the words
    `after` gives"""
    return routine(andi(T0, word, 0xFF), sll(A0, T0, 2), addu(A0, A0, T0), sll(A0, A0, 2), *named(AT, base),
                   addu(A0, AT, A0), jal(player), NOP, *after)


def routine(*parts, frame=24):
    """a routine's words: a frame about its parts, of which a string marks
    a place and a pair of a register and a place is a branch there where
    the register holds nothing, or always for the register that never does,
    and a triple of two registers and a place one where the two are equal"""
    parts = [addiu(SP, SP, -frame), sw(RA, frame - 8, SP), *parts, "out", lw(RA, frame - 8, SP), JR_RA,
             addiu(SP, SP, frame)]
    places, at = {}, 0
    for part in parts:
        if isinstance(part, str):
            places[part] = at
        else:
            at += 1
    words = [part for part in parts if not isinstance(part, str)]
    return [4 << 26 | word[0] << 21 | (word[1] << 16 if len(word) == 3 else 0) | (places[word[-1]] - at - 1) & 0xFFFF
            if isinstance(word, tuple) else word for at, word in enumerate(words)]


def room(code, words):
    """room for a table among an assembly's data, ahead of its code: its address"""
    code.data += bytes(4 * words + 8)
    return code.at + len(code.data) - 4 * words - 4


def table(code, at, routines):
    """a table of virtual functions laid in the room kept for it"""
    struct.pack_into(f"<{2 + 2 * len(routines)}I", code.data, at - code.at, 0, 0,
                     *(w for routine in routines for w in (0, routine)))


def maker(code, held, kind=None, kept=()):
    """a routine that stores a table of virtual functions into the object
    it is handed, with the object's type where it has one, and then the
    words `kept` gives"""
    typed = (ori(V0, ZERO, kind), sh(V0, 0, A0)) if kind is not None else ()
    return code.emit(*named(V0, held), sw(V0, 12, A0), *typed, *kept, JR_RA, NOP)


def executable(tables=1, unpitched=True, lone=2, camera=2, made=3, alike=True, rolling=True, noted=True, bare=False,
               dice=1, cursors=1, held=None, volume=35, kind=UXB, beneath=False, classes=False, paused=False,
               paired=False, loaders=1, keeps=1, players=2, apart=False, handing=1, stops=1, volumes=1,
               recorded=False):
    """(a synthetic executable's text, what the readers are to find in it),
    each part of its shape set by an argument: with a table of sequences,
    the loader its caller hands it, which keeps it at a word and its second
    argument at another, and of the routines that load the word, two
    players that make the same seven calls, of which one hands the sixth
    its fourth argument, the game's stop and its change of a sequence's
    volumes, one that makes the test that a sequence plays and another
    call, one that makes seven calls, the first and the third apart, and
    one that makes another call and the change of volumes, with a routine
    that calls them for a sequence of the table by two ways and for one
    past it, and a routine handed the table second; where `beneath`, routines
    that call for an effect after or before calling one that takes the
    dice, by the roll a call or two down or by reading a byte, or another
    call for an effect; where `classes`, Oddysee's voice table, its
    routine, which takes its word first and after its player asks a
    direction query with the map's address and a field of its object where
    it has one, a rect with the map's address and a sequence by number with
    a repeat of 1, quieter at half scale, and loads the hero and the map's
    first half by name, all but the
    parts `classes` names where it is a set, a routine that hands it word 3,
    and one that names the word past the table; where `paused`, the maker of
    an object of another type with a table of its own; and where `paired`,
    calls at a pitch handed two effects and two pitches by two ways, each
    effect with its pitch past a roll of the dice, by a way and one back
    through a block it passed, and with one pitch loaded, a call of the mono
    player handed a row and its pitch's two ends together by two ways, and
    with `classes` a call of the voice routine handed its word and volume
    so; and where `recorded`, a constructor of the UXB that keeps its
    record's start state in its object and an update that calls only where
    the state kept is 2"""
    code = Assembly(LOAD)
    emit = code.emit
    packed = b"".join(struct.pack(GAME["effect_row"], *row[1:]) for row in ROWS)
    voiced = code.at + 16 if classes else None
    code.data += (bytes(16) + rows("voice") + bytes(16)) * bool(classes)
    hero, mapped = (code.at + len(code.data) - 16, code.at + len(code.data) - 12) if classes else (None, None)
    code.data += bytes(16) + packed * tables + bytes(16) + (DICE + bytes(16)) * dice
    effects = LOAD + 16 + (len(rows("voice")) + 32 if classes else 0)
    rolled = effects + 16 + len(packed) * tables
    cursor = LOAD + len(code.data)
    code.data += bytes(16) + b"".join(struct.pack(GAME["effect_row"], *row) for row in (
        (0, 3, 59, 67, -1, 1), (0, 5, 61, 118, 0, 0)))
    spoken, uxb = cursor + 16, room(code, 14)
    pause = room(code, 4) if paused else None
    files = {}
    for name, _volume in SEQUENCES:
        files[name] = code.at + len(code.data)
        code.data += name.encode() + bytes(4 - len(name) % 4)
    sequences = code.at + len(code.data)
    code.data += b"".join(struct.pack("<IiHHIh2x", files[name], 0, 0, loud, 0, -1) for name, loud in SEQUENCES)
    kept = code.at + len(code.data) + 4
    code.data += bytes(16)
    leaf = emit(JR_RA, NOP)
    roll = emit(*(w for k in range(cursors) for w in (lui(V0, (cursor + 8 * k + 0x8000) >> 16),
                                                      lbu(V0, cursor + 8 * k, V0))),
                lui(AT, (rolled + 0x8000) >> 16), addu(AT, AT, V0), lbu(V0, rolled, AT),
                *(() if rolling else (jal(leaf), NOP)), JR_RA, NOP)
    abyss = emit(JR_RA, NOP)
    pit = emit(*routine(jal(abyss), NOP))
    enter, change = emit(*routine(jal(pit), NOP)), emit(*routine(jal(leaf), NOP))
    order = [enter, roll, change, leaf][:made]
    mono = emit(*routine(*(w for target in order for w in (jal(target), NOP))))
    stereo = emit(*routine(*(w for target in (order if alike else order[:2] + [leaf]) for w in (jal(target), NOP))))
    note = emit(*routine(jal(enter), NOP, *((jal(roll), NOP) if noted else ())))
    lone_key = emit(*routine(jal(enter), NOP))
    plain = emit(*routine(*named(V0, effects), ori(A2, ZERO, 0x7FFF if unpitched else 0x1234), jal(mono),
                          ori(A3, ZERO, 0x7FFF)))
    pitched = [emit(*routine(*named(V0, effects), jal(mono), move(A3, A2))) for _ in range(lone - 1)]
    sided = emit(*routine(*named(V0, effects), jal(stereo), NOP))
    by_camera = emit(*routine(*named(V0, effects), *(w for target in (mono, stereo, leaf)[:camera]
                                                     for w in (jal(target), NOP))))
    plays, halts, closes, opens, turns, starts = (emit(JR_RA, NOP) for _ in range(6))
    word = (lui(V0, (kept + 0x8000) >> 16), lw(V0, kept, V0))
    loader = emit(*routine(*(w for k in range(keeps) for w in (lui(AT, (kept + 4 * k + 0x8000) >> 16),
                                                               sw(A0, kept + 4 * k, AT))),
                           lui(AT, (kept - 4 + 0x8000) >> 16), sw(A1, kept - 4, AT)))
    others = [loader] + [emit(*routine(lui(AT, (kept + 0x8000) >> 16), sw(A0, kept, AT))) for _ in range(loaders - 1)]
    for k in range(loaders):
        emit(*routine(*named(A0, sequences), jal(others[k]), NOP))
    made = []
    for k in range(players):
        hands = k >= players - handing
        made.append((emit(*routine(move(S0, A3), *word, *(w for target in (plays, halts, plays, closes, opens)
                                                         for w in (jal(target), NOP)),
                                   jal(turns), move(A2, S0) if hands else ori(A2, ZERO, 127),
                                   jal(leaf if apart and k == players - 1 else starts), NOP)), hands))
    seq, seqsides = (next((at for at, hands in made if hands == wanted), leaf) for wanted in (False, True))
    seqstop = [emit(*routine(*word, jal(plays), NOP, jal(halts), NOP)) for _ in range(stops)][:1] or [leaf]
    seqvolume = [emit(*routine(*word, jal(plays), NOP, jal(turns), NOP)) for _ in range(volumes)][:1] or [leaf]
    emit(*routine(*word, jal(plays), NOP, jal(leaf), NOP))
    if bare:
        emit(*routine(jal(lone_key), NOP))
    guard = (lh(V0, KEPT, A0), ori(AT, ZERO, 2), (V0, AT, "on"), NOP, (ZERO, "out"), NOP, "on") * recorded
    update = emit(*routine(*guard, ori(A0, ZERO, PLACE["GreenTick"]), (A1, "red"), NOP,
                           ori(A0, ZERO, PLACE["RedTick"]), "red", ori(A1, ZERO, volume), jal(plain), move(A2, ZERO)))
    slapped = emit(*routine(ori(A0, ZERO, 21), ori(A1, ZERO, 35), jal(plain), move(A2, ZERO)))
    sung = emit(*routine(lhu(A0, 0x26, A0), ori(A1, ZERO, 90), jal(seqvolume[0]), ori(A2, ZERO, 40),
                         ori(A0, ZERO, 0), ori(A1, ZERO, 0), jal(seq), ori(A2, ZERO, 1),
                         ori(A0, ZERO, 0), jal(seqstop[0]), NOP,
                         (A3, "other"), ori(A0, ZERO, 1), ori(A2, ZERO, 95), (ZERO, "call"), ori(A3, ZERO, 65),
                         "other", ori(A0, ZERO, 2), ori(A2, ZERO, 127), ori(A3, ZERO, 127),
                         "call", jal(seqsides), ori(A1, ZERO, 1),
                         ori(A0, ZERO, 7), ori(A1, ZERO, 0), jal(seq), move(A2, ZERO)))
    dead = emit(*routine(lui(V0, (cursor + 0x8000) >> 16), lbu(V0, cursor, V0), lui(AT, (rolled + 0x8000) >> 16),
                         addu(AT, AT, V0), lbu(A1, rolled, AT), ori(A0, ZERO, PLACE["Alarm"]), ori(A2, ZERO, 300),
                         jal(pitched[0] if pitched else leaf), move(A3, ZERO)))
    menu = emit(*routine(
        ori(V0, ZERO, 0x7FFF), sw(V0, 16, SP), sw(ZERO, 20, SP), ori(A0, ZERO, 0), ori(A1, ZERO, 0),
        ori(A2, ZERO, 36), jal(note), ori(A3, ZERO, 90),
        ori(V0, ZERO, 400), sw(V0, 16, SP), *named(A0, effects + 20 * PLACE["LeverPull"]), ori(A1, ZERO, 80),
        ori(A2, ZERO, 90), jal(stereo), ori(A3, ZERO, 0x7FFF),
        *named(A0, spoken + 20), ori(A1, ZERO, 0), ori(A2, ZERO, 0x7FFF), jal(mono), ori(A3, ZERO, 0x7FFF),
        sll(V0, S0, 2), addu(V0, V0, S0), sll(V0, V0, 2), *named(A0, spoken), addu(A0, A0, V0), ori(A1, ZERO, 0),
        ori(A2, ZERO, 0), jal(mono), ori(A3, ZERO, 0),
        ori(A0, ZERO, 0), ori(A1, ZERO, 1), ori(A2, ZERO, 2), jal(mono), ori(A3, ZERO, 3), frame=40))
    gamble = emit(*routine(*(w for n in range(4) for w in ((A1, f"past{n}"), NOP, jal(roll), ori(A0, ZERO, n),
                                                           f"past{n}")),
                           ori(A0, ZERO, PLACE["Leaf"]), ori(A1, ZERO, 5), jal(plain), move(A2, ZERO)))
    echo = emit(*routine(jal(leaf), NOP, sll(A1, V0, 16), sra(A1, A1, 16), ori(A0, ZERO, PLACE["Dove"]), jal(plain),
                         move(A2, ZERO)))
    taken = {}
    if paired:
        called = ("call", ori(A1, ZERO, 50), jal(pitched[0]), ori(A3, ZERO, 0))
        taken["paired"] = emit(*routine(ori(A0, ZERO, 0), jal(roll), ori(A1, ZERO, 9), (A0, "other"), NOP,
                                        ori(A0, ZERO, PLACE["GreenTick"]), (ZERO, "call"),
                                        ori(A2, ZERO, 720), "other", ori(A0, ZERO, PLACE["RedTick"]),
                                        ori(A2, ZERO, 700), *called))
        taken["looped"] = emit(*routine(ori(A0, ZERO, PLACE["GreenTick"]), ori(A2, ZERO, 700), "head", (A1, "call"),
                                        NOP, ori(A0, ZERO, PLACE["RedTick"]), (ZERO, "head"), ori(A2, ZERO, 720),
                                        *called))
        taken["loaded"] = emit(*routine((A0, "other"), NOP, ori(A0, ZERO, PLACE["GreenTick"]), (ZERO, "call"),
                                        ori(A2, ZERO, 720), "other", ori(A0, ZERO, PLACE["RedTick"]),
                                        lh(A2, 0x12, A3), *called))
        taken["ended"] = emit(*routine((A1, "other"), NOP, *named(A0, effects + 20 * PLACE["LeverPull"]),
                                       ori(A2, ZERO, 64), (ZERO, "call"), ori(A3, ZERO, 64), "other",
                                       *named(A0, effects + 20 * PLACE["RedTick"]), ori(A2, ZERO, 0x7FFF),
                                       ori(A3, ZERO, 0x7FFF), "call", jal(mono), ori(A1, ZERO, 50)))
    if beneath:
        bat1 = (ori(A0, ZERO, PLACE["Bat1"]), ori(A1, ZERO, 40), jal(plain), move(A2, ZERO))
        bat2 = (ori(A0, ZERO, PLACE["Bat2"]), ori(A1, ZERO, 40), jal(plain), move(A2, ZERO))
        taken["dicer"] = emit(*routine(jal(roll), NOP))
        taken["deeper"] = emit(*routine(jal(taken["dicer"]), NOP))
        taken["reader"] = emit(lui(V0, (cursor + 0x8000) >> 16), lbu(V0, cursor, V0), lui(AT, (rolled + 0x8000) >> 16),
                               addu(AT, AT, V0), lbu(V0, rolled, AT), JR_RA, NOP)
        taken["under"] = emit(*routine(jal(taken["deeper"]), NOP, *bat1))
        taken["aside"] = emit(*routine((A1, "past"), NOP, jal(taken["reader"]), NOP, "past", *bat2))
        taken["after"] = emit(*routine(*bat1, jal(taken["dicer"]), NOP))
        taken["twice"] = emit(*routine(*bat1, *bat2))
    if classes:
        taken["query"], taken["rect"], taken["sequenced"] = emit(JR_RA, NOP), emit(JR_RA, NOP), seqsides
        speak = class_routine(voiced, A0, mono)
        parts = {"query": (beq(S0, ZERO, 5), NOP, *named(A0, mapped), jal(taken["query"]), lh(A1, 0xAA, S0)),
                 "rect": (*named(A0, mapped), jal(taken["rect"]), NOP),
                 "sequence": (ori(A2, ZERO, 127), beq(S0, ZERO, 6), NOP, lw(T0, 0xB4, S0), ori(AT, ZERO, 0x8000),
                              bne(T0, AT, 2), NOP, ori(A2, ZERO, 90), ori(A0, ZERO, 20), ori(A1, ZERO, 1),
                              jal(taken["sequenced"]), move(A3, A2)),
                 "hero": (lui(V0, (hero + 0x8000) >> 16), lw(V0, hero, V0))}
        kept = [w for part, words in parts.items() if part not in (classes if isinstance(classes, set) else ())
                for w in words]
        taken["speak"] = emit(move(S0, A3), *speak[:-3], *kept, lui(V0, (mapped + 0x8000) >> 16), lhu(V0, mapped, V0),
                              *speak[-3:])
        taken["hail"] = emit(*routine(ori(A0, ZERO, 3), ori(A1, ZERO, 0), ori(A2, ZERO, 0), jal(taken["speak"]),
                                      move(A3, ZERO)))
        if paired:
            taken["told"] = emit(*routine((A0, "other"), NOP, ori(A0, ZERO, 3), (ZERO, "call"), ori(A1, ZERO, 9),
                                            "other", ori(A0, ZERO, 5), ori(A1, ZERO, 0), "call", ori(A2, ZERO, 0),
                                            jal(taken["speak"]), move(A3, ZERO)))
        taken["past"] = emit(*routine(*named(V0, voiced + len(rows("voice"))), lw(V0, 0, V0)))
        taken["poke"] = emit(*routine(sw(A1, 0x158, A0)))
        taken["voiced"], taken["hero"], taken["map"] = voiced, hero, mapped
        if held == "class":
            code.data += struct.pack("<I", taken["speak"])
    undo = maker(code, uxb)
    undone = emit(*routine(*named(V0, uxb), sw(V0, 12, A0), jal(undo), NOP))
    table(code, uxb, [undone, update, leaf, leaf, leaf, slapped])
    built = maker(code, uxb, kind, (lh(T0, STATE, A1), NOP, sh(T0, KEPT, A0)) * recorded)
    if paused:
        table(code, pause, [leaf, leaf])
        taken["pause"], taken["pauser"] = pause, maker(code, pause, PAUSE)
    emit(*routine(*word, *(w for target in (plays, halts, closes, plays, opens, turns, starts)
                           for w in (jal(target), NOP))))
    emit(*routine(*word, jal(closes), NOP, jal(turns), NOP))
    handed = emit(JR_RA, NOP)
    emit(*routine(*named(A1, sequences), jal(handed), NOP))
    if held == "word":
        code.data += struct.pack("<I", plain)
    elif held == "built":
        emit(*named(V0, plain), JR_RA, NOP)
    elif held == "jumped":
        emit(2 << 26 | plain >> 2 & 0x3FFFFFF, NOP, JR_RA, NOP)
    return bytes(code.data), dict(table=effects, plain=plain, pitched=pitched[0] if pitched else None, sided=sided,
                                  camera=by_camera, mono=mono, stereo=stereo, note=note, roll=roll, cursor=cursor,
                                  dice=rolled, leaf=leaf, uxb=uxb, built=built, undo=undo, undone=undone, update=update,
                                  slapped=slapped, dead=dead, menu=menu, spoken=spoken, gamble=gamble, echo=echo,
                                  pit=pit, abyss=abyss, sequences=sequences, kept=kept, loader=loader, seq=seq,
                                  seqsides=seqsides, seqstop=seqstop[0], seqvolume=seqvolume[0], sung=sung, **taken)


def overlay(found, pad=0, flies=True, coded=True, reached=True, shrill=False, far=False, orbs=False, balls=None,
            classes=False, abe=None, menu=False, pointer=False, walker=None):
    """(an overlay of the classes a level links, its factories by the type
    of record): the hint fly's class, whose update calls the routine that
    sounds, a class with a table of its own routines, one of which sounds,
    and the factories of those two and of the executable's class, which
    follows the overlay's data and stands under a type no record has too;
    where `orbs`, the security orb's class with the factories of the orb,
    of the claw, which calls the orb's, and of the boom machine, which calls
    a routine that makes an orb of its own; and where `balls`, the Z ball's
    class, whose update hands what it is handed to a routine that sounds at
    a pitch it loads from it, with a constructor that stores -800 or -400
    there, or for "any" what its factory hands it, and one nothing calls
    that stores that; for "stray" with a routine that hands the sounding
    one something else, for "hut" with a factory that hands 5 and the
    class of a hut, which makes a ball whose pitch its own field holds, 7
    as its constructor makes it, and for "relay" with the pitch loaded by
    the routine its update calls and handed on to the one that sounds; and
    where `classes`, Oddysee's table of the Slog's, its routine, which takes
    its word second and then plays the table's fourth sequence at sides of
    the byte that holds its volume, a routine that hands it word 2, and one
    that names the word past the table; and where `abe`, the factory of Abe's record, which
    makes the executable's object of another type and its UXB, that one
    first, or for "late" last; and where `menu`, a table of five entries of
    twelve bytes, a half at four naming a speaker and a byte at six a word,
    with a routine that switches on the half of the entry its object's half
    at 0x20 picks, its first case handing the executable's voice routine the
    entry's word, which reads the word's half by that entry and another
    field by another, and the third entry's word by its address, for
    "halves" another half by that entry, for "guarded" leaving before its
    switch where the index is none or the entry's word half -1, and for
    "tested" where the field by the other index is none, the index 2 or the
    word half -1, with -1 the first register, and on the entry's word half
    as 7 to where it leads either way and on its 3 where some way goes
    around; for "rows" its second case handing the player at two sides the
    row of the Slog's table at the entry's word half and the row's volume
    as both sides; for "foreign" the index the half at 0x20 of what the
    routine is handed fourth, and for "wide" reading the entry's half at
    none by its index too, the word past the table named six bytes on, in a
    fifth entry's word; for "lone", "open" and "twofold" a routine handing
    the entry's word with no switch, "lone" leaving where the index is 2,
    "open" handing the entry's speaker as the volume, and "twofold" the
    word of the entry the half at 0x22 picks, reading both entries'
    speakers and leaving where the one index is 2 or the other 3; and one
    that names the word past the table; and where `pointer`, the Mudokon's
    class, whose update stores what a routine of one path returns, a
    table's address plus 24 times its first argument and sixteen times its
    second, as a pointer at 0x158 and 0x154 of its object, with none stored
    at 0x158 as the object is made and an argument by a routine nothing
    calls, and hands a routine of its object the half two bytes past where
    that pointer points, the half at 0x15A, 11, a byte of the table by the
    half at 0x15E and the half two bytes past where its second argument's
    pointer at 0x154 points, and with no object the half at 0x15C, which
    hands the executable's voice routine the low byte of what it is handed;
    for "stray" storing its second argument there too, for "far" having a
    routine of the executable's store one, for "split" storing what another
    such routine returns, into another table, for "bare" a routine that
    adds no table's address, for "half" storing a half of its second
    argument there too and for "short" loading the pointer from there as a
    half; and where `walker`, a run of two tables of a class's own routines,
    two brains that the half at 0x1B0 of its object picks, the second of
    which returns 1 and does no more, and five motions that the half at 0xF4
    does, the first and the third the one the Bat has and the last doing
    nothing, with a motion's address loaded by no number and words loaded by
    others from tables before the run, in it and past it, and for "stubbed"
    the second and the fourth motion doing nothing too"""
    code = Assembly(OVERLAYS, bytes(16 + 4 * pad))
    emit = code.emit
    plain, pitched, roll, leaf, mono = (found[name] for name in ("plain", "pitched", "roll", "leaf", "mono"))
    fly, bat, own, sung = room(code, 6), room(code, 8), room(code, 6), room(code, 10)
    orb = room(code, 6) if orbs else None
    ball = room(code, 4) if balls else None
    hut = room(code, 4) if balls == "hut" else None
    mud = room(code, 6) if pointer else None
    walk = room(code, 18) if walker else None
    slid = code.at + len(code.data) if classes else None
    code.data += (rows("slog") + bytes(8)) * bool(classes)
    framed = code.at + len(code.data) if menu else None
    code.data += (b"".join(struct.pack("<I4h", 0, speaker, word, 0, 0) for speaker, word in MENU) + bytes(16)) * bool(menu)
    answers = code.at + len(code.data) if pointer else None
    code.data += (b"".join(struct.pack("<4h", 0, word, 0, 0) for word in ANSWERS) + bytes(16)) * bool(pointer)
    struct.pack_into(GAME["effect_row"], code.data, sung - code.at, 0, 7, 62, 99, -2, 2)
    hum, factories = PLACE["HintFly"], {}
    factories["UXB"] = emit(*routine(jal(leaf), ori(A0, ZERO, 0x1B0), jal(found["built"]), move(A0, V0)))
    bare = emit(JR_RA, NOP)
    if flies:
        tick = emit(*routine(
            (A1, "bound") if reached else NOP, NOP,
            ori(A0, ZERO, 0), jal(roll), ori(A1, ZERO, 100),
            ori(A0, ZERO, 18), jal(roll), ori(A1, ZERO, 24),
            sll(A1, V0, 16), sra(A1, A1, 16), ori(A0, ZERO, hum), jal(plain), move(A2, ZERO),
            (ZERO, "out"), NOP if coded else OVERLAYS,
            "bound", ori(A0, ZERO, 0), jal(roll), ori(A1, ZERO, 100),
            ori(A0, ZERO, 24), jal(roll), ori(A1, ZERO, 30),
            move(A1, V0), lh(A2, 0x2C, S0), (A3, "own"), NOP, move(A2, ZERO),
            "own", ori(A0, ZERO, hum), jal(pitched), move(A3, ZERO)))
        update = emit(*routine(jal(tick), NOP))
        table(code, fly, [leaf, update])
        hint = maker(code, fly)
        factories["HintFly"] = emit(*routine(jal(leaf), NOP, jal(hint), move(A0, V0)))
    cry = emit(*routine(jal(plain), move(A2, ZERO)))
    passed = emit(*routine(jal(cry), NOP))
    squeak = emit(*routine(ori(A0, ZERO, PLACE["Bat1"]), jal(cry), ori(A1, ZERO, 40)))
    shriek = emit(*routine(ori(A0, ZERO, PLACE["Bat2"]), jal(passed), ori(A1, ZERO, 90)))
    if shrill:
        emit(*routine(ori(A0, ZERO, 100), jal(roll), ori(A1, ZERO, 120), sll(A1, V0, 16), sra(A1, A1, 16), jal(cry),
                      lh(A0, 8, S0)))
        emit(*routine(ori(A0, ZERO, 100), jal(roll), move(A1, S0), move(A1, V0), jal(cry),
                      ori(A0, ZERO, PLACE["Bat1"])))
        emit(*routine(ori(A0, ZERO, PLACE["Bat1"]), jal(cry), ori(A1, ZERO, 300)))
        emit(*routine(move(A0, S0), jal(roll), ori(A1, ZERO, 120), sll(A1, V0, 16), sra(A1, A1, 16), jal(cry),
                      ori(A0, ZERO, PLACE["Bat2"])))
    if far:
        emit(*routine(jal(emit(*routine(jal(passed), NOP))), ori(A1, ZERO, 70)))
        relay = emit(*routine(jal(cry), move(A1, A2)))
        emit(*routine(ori(A2, ZERO, 55), jal(relay), ori(A0, ZERO, PLACE["Bat1"])))
        emit(*routine(sll(A2, A3, 16), sra(A2, A2, 16), jal(relay), NOP))
        emit(*routine(jal(relay), NOP))
    quiet = emit(JR_RA, NOP)
    struct.pack_into("<6I", code.data, own - code.at, 0xFFFF0000, quiet, 0xFFFF0000, squeak, 0xFFFF0000, shriek)
    flap = emit(*routine(lui(AT, (own + 0x8000) >> 16), addu(AT, AT, A1), lw(V0, own + 4, AT), NOP,
                         V0 << 21 | RA << 11 | 9, NOP))
    peck = emit(*routine(lui(AT, (own + 0x8000) >> 16), lw(V0, own + 20, AT), NOP, V0 << 21 | RA << 11 | 9, NOP))
    table(code, bat, [leaf, flap, peck])
    if walker:
        does = [emit(*routine(ori(V0, ZERO, 70 + k))) for k in range(3)]
        brains, stubs = [does[0], emit(JR_RA, ori(V0, ZERO, 1))], [emit(JR_RA, NOP) for _ in range(3)]
        steps = [squeak, stubs[0], squeak, stubs[1], stubs[2]]
        if walker != "stubbed":
            steps[1], steps[3] = does[1:]
        struct.pack_into("<14I", code.data, walk - code.at, *(w for step in brains + steps for w in (0xFFFF0000, step)))
        picks = {at: (lui(AT, (at + 0x8000) >> 16), addu(AT, AT, T0), lw(A1, at, AT)) for at in (
            sung + 4, walk + 4, walk + 20, walk + 24, walk + 28, walk + 36, walk + 60)}
        emit(*routine(lhu(T0, 0x1B0, A0), sll(T0, T0, 3), *picks[walk + 4], *picks[walk + 4][:2], lh(A2, walk + 4, AT),
                      *picks[walk + 24]))
        emit(*routine(lh(T0, 0xF4, A0), sll(T0, T0, 3), *picks[walk + 20], *picks[walk + 60], *picks[sung + 4],
                      lh(T0, 0x108, A0), sll(T0, T0, 2), *picks[walk + 28], andi(T0, T0, 3), *picks[walk + 36],
                      lui(AT, (walk + 0x8000) >> 16), lw(A1, walk + 28, AT)))
    hung = maker(code, bat, BAT)
    emit(*routine(
        lui(AT, (sung + 0x8000) >> 16), addu(AT, AT, A1), lhu(A1, sung + 12, AT), ori(A0, ZERO, PLACE["Dove"]),
        ori(A2, ZERO, 0), jal(pitched), move(A3, ZERO),
        lui(V0, (sung + 0x8000) >> 16), lh(A1, sung + 12, V0), ori(A0, ZERO, PLACE["Dove"]), jal(plain), move(A2, ZERO),
        *named(A0, sung), ori(A1, ZERO, 0), ori(A2, ZERO, 0x7FFF), jal(mono), ori(A3, ZERO, 0x7FFF),
        *named(A0, found["spoken"]), ori(A1, ZERO, 0), ori(A2, ZERO, 0x7FFF), jal(mono), ori(A3, ZERO, 0x7FFF),
        sll(V0, S0, 2), *named(A0, sung), addu(A0, A0, V0), ori(A1, ZERO, 0), ori(A2, ZERO, 0), jal(mono),
        ori(A3, ZERO, 0)))
    factories["Bat"] = emit(*routine(jal(leaf), NOP, jal(hung), move(A0, V0)))
    if menu:
        picked = (lh(V1, 0x20, A3 if menu == "foreign" else A0), sll(V0, V1, 1), addu(V0, V0, V1), sll(V0, V0, 2))
        jumps = framed + 12 * len(MENU) + 8
        aside = (lh(V1, 0x24, A0), sll(V0, V1, 1), addu(V0, V0, V1), sll(V0, V0, 2), lui(AT, (framed + 0x8008) >> 16),
                 addu(AT, AT, V0), lh(T0, framed + 8, AT), lui(AT, (framed + 0x801E) >> 16), lh(T0, framed + 30, AT))
        twice = (*picked, lui(AT, (framed + 0x800A) >> 16), addu(AT, AT, V0), lh(T0, framed + 10, AT))
        guards = {"guarded": (((V1, "out"), NOP), (addiu(T1, ZERO, -1), (T0, T1, "out"), NOP)),
                  "tested": ((addiu(T1, ZERO, 2), (V1, T1, "out"), NOP),
                             (addiu(T1, ZERO, -1), (T1, T0, "out"), NOP, addiu(T1, ZERO, 7), (T0, T1, "on"), NOP, "on",
                              (A2, "around"), NOP, addiu(T1, ZERO, 3), (T0, T1, "out"), NOP, "around"))}
        guards = guards.get(menu, ((), ()))
        if menu == "tested":
            aside = (*aside[:7], (T0, "out"), NOP, *aside[7:])
        rowed = (ZERO, "out"), NOP, ori(T1, ZERO, 0x7FFF), *picked, lui(AT, (framed + 0x8006) >> 16), \
            addu(AT, AT, V0), lh(T0, framed + 6, AT), sll(A0, T0, 2), addu(A0, A0, T0), sll(A0, A0, 2), \
            *named(AT, slid or 0), addu(A0, AT, A0), lh(A1, 12, A0), move(A2, A1), ori(A3, ZERO, 0x7FFF), \
            jal(found["stereo"]), sw(T1, 16, SP)
        wide = (*picked, lui(AT, (framed + 0x8000) >> 16), addu(AT, AT, V0), lh(T1, framed, AT))
        switched = routine(*aside, *(wide if menu == "wide" else ()), *(twice if menu == "halves" else ()), *picked,
                           *guards[0], lui(AT, (framed + 0x8006) >> 16), addu(AT, AT, V0), lh(T0, framed + 6, AT),
                           *guards[1], *picked, lui(AT, (framed + 0x8004) >> 16), addu(AT, AT, V0),
                           lh(A1, framed + 4, AT), sll(A2, A1, 2), lui(AT, (jumps + 0x8000) >> 16), addu(AT, AT, A2),
                           lw(V0, jumps, AT), NOP, V0 << 21 | 8, NOP, *picked, lui(AT, (framed + 0x8006) >> 16),
                           addu(AT, AT, V0), lbu(A0, framed + 6, AT), ori(A1, ZERO, 0), ori(A2, ZERO, 0),
                           jal(found["speak"]), move(A3, ZERO), *(rowed if menu == "rows" else ()))
        speaker = (lui(AT, (framed + 0x8004) >> 16), addu(AT, AT, V0), lh(T1, framed + 4, AT))
        flat = {"lone": (*picked, addiu(T1, ZERO, 2), (V1, T1, "out"), NOP, ori(A1, ZERO, 0)),
                "open": (*picked, *speaker[:2], lh(A1, framed + 4, AT)),
                "twofold": (lh(T0, 0x22, A0), addiu(T1, ZERO, 3), (T0, T1, "out"), NOP, sll(V0, T0, 1),
                            addu(V0, V0, T0), sll(V0, V0, 2), *speaker, lui(AT, (framed + 0x8006) >> 16),
                            addu(AT, AT, V0), lbu(A1, framed + 6, AT), *picked, addiu(T1, ZERO, 2), (V1, T1, "out"),
                            NOP, *speaker)}
        if menu in flat:
            emit(*routine(*flat[menu], lui(AT, (framed + 0x8006) >> 16), addu(AT, AT, V0), lbu(A0, framed + 6, AT),
                          ori(A2, ZERO, 0), jal(found["speak"]), move(A3, ZERO)))
        else:
            at = emit(*switched)
            second = switched.index(rowed[2]) if menu == "rows" else len(switched) - 3
            struct.pack_into("<2I", code.data, jumps - code.at, at + 4 * (switched.index(V0 << 21 | 8) + 2),
                             at + 4 * second)
        emit(*routine(*named(V0, framed + 12 * len(MENU) + 6 * (menu == "wide")), lw(V0, 0, V0)))
    if pointer:
        based = () if pointer == "bare" else (addu(V0, V0, A1), *named(A1, answers))
        index = emit(sll(V0, A0, 4), sll(T1, A0, 3), addu(V0, V0, T1), sll(A1, A1, 4), *based, JR_RA, addu(V0, V0, A1))
        other = emit(sll(V0, A0, 3), *named(A1, answers + 16), JR_RA, addu(V0, V0, A1))
        spoken = emit(*routine(andi(A0, A1, 0xFF), ori(A1, ZERO, 0), ori(A2, ZERO, 0), jal(found["speak"]),
                               move(A3, ZERO)))
        emit(*routine(sw(A1, 0x158, A0)))
        stored = {"stray": (sw(A1, 0x158, S0),), "split": (jal(other), NOP, sw(V0, 0x158, S0)),
                  "far": (jal(found["poke"]), move(A0, S0)), "half": (sh(S1, 0x158, S0),)}.get(pointer, ())
        kept = lh if pointer == "short" else lw
        update = emit(*routine(move(S0, A0), move(S1, A1), ori(A0, ZERO, 1), jal(index), ori(A1, ZERO, 0),
                               sw(V0, 0x158, S0), sw(V0, 0x154, S0), *stored, lw(T0, 0x154, S1), NOP, lh(A1, 2, T0),
                               jal(spoken), move(A0, S0),
                               kept(T0, 0x158, S0), NOP, lh(A1, 2, T0), jal(spoken), move(A0, S0),
                               lh(A1, 0x15A, S0), jal(spoken), move(A0, S0), ori(A1, ZERO, 11), jal(spoken),
                               move(A0, S0), lh(A1, 0x15C, S0), jal(spoken), move(A0, ZERO), lh(T1, 0x15E, S0),
                               lui(AT, (answers + 0x8000) >> 16), addu(AT, AT, T1), lbu(A1, answers, AT), jal(spoken),
                               move(A0, S0)))
        table(code, mud, [leaf, update])
        born = maker(code, mud, kept=(sw(ZERO, 0x158, A0),))
        factories["Mudokon"] = emit(*routine(jal(leaf), NOP, jal(born), move(A0, V0)))
    if abe:
        both = [(jal(leaf), NOP, jal(found["pauser"]), move(A0, V0)), (jal(leaf), NOP, jal(found["built"]), move(A0, V0))]
        factories["AbeStart"] = emit(*routine(*(w for part in (both[::-1] if abe == "late" else both) for w in part)))
    if classes:
        loud = found["sequences"] + 20 * 3 + 10
        slide = emit(*class_routine(slid, A1, found["stereo"], (
            lui(V0, (loud + 0x8000) >> 16), lbu(A2, loud, V0), ori(A0, ZERO, 3), ori(A1, ZERO, 1),
            jal(found["seqsides"]), move(A3, A2), move(A2, ZERO), move(A3, ZERO))))
        emit(*routine(move(A0, S0), ori(A1, ZERO, 2), jal(slide), NOP))
        emit(*routine(*named(V0, slid + len(rows("slog"))), lw(V0, 0, V0)))
    if orbs:
        table(code, orb, [leaf, leaf])
        guard = maker(code, orb)
        factories["SecurityOrb"] = emit(*routine(jal(leaf), NOP, jal(guard), move(A0, V0)))
        factories["SecurityClaw"] = emit(*routine(jal(factories["SecurityOrb"]), NOP))
        spawn = emit(*routine(jal(leaf), NOP, move(A1, V0), *named(V0, orb), sw(V0, 12, A1)))
        factories["BoomMachine"] = emit(*routine(jal(spawn), NOP))
    if balls == "relay":
        relay = emit(*routine(ori(A0, ZERO, PLACE["ZBall"]), ori(A1, ZERO, 50), jal(pitched), move(A3, ZERO)))
        swing = emit(*routine(lh(A2, 0xE2, A0), jal(relay), NOP))
    elif balls:
        swing = emit(*routine(lh(A2, 0xE2, A0), ori(A0, ZERO, PLACE["ZBall"]), ori(A1, ZERO, 50), jal(pitched),
                              move(A3, ZERO)))
    if balls:
        table(code, ball, [leaf, emit(*routine(jal(swing), NOP, ori(V0, ZERO, 1)))])
        stored = (sh(A1, 0xE2, A0),) if balls in ("any", "hut") else (
            (A1, "slow"), addiu(V0, ZERO, -800), addiu(V0, ZERO, -400), "slow", sh(V0, 0xE2, A0))
        built = emit(*routine(*named(V0, ball), sw(V0, 12, A0), *stored))
        emit(*routine(*named(V0, ball), sw(V0, 12, A0), sh(A1, 0xE2, A0)))
        speed = ori(A1, ZERO, 5) if balls == "hut" else lh(A1, 8, S0)
        factories["ZBall"] = emit(*routine(jal(leaf), NOP, speed, jal(built), move(A0, V0)))
        if balls == "stray":
            emit(*routine(lw(A0, 8, S0), jal(swing), NOP))
        if balls == "hut":
            table(code, hut, [leaf, emit(*routine(move(S1, A0), jal(leaf), NOP, lh(A1, 0x40, S1), jal(built),
                                                  move(A0, V0)))])
            raised = emit(*routine(*named(V0, hut), sw(V0, 12, A0), ori(V0, ZERO, 7), sh(V0, 0x40, A0)))
            factories["SlogHut"] = emit(*routine(jal(leaf), NOP, jal(raised), move(A0, V0)))
    return bytes(code.data), [factories["UXB"] if kind == UNNAMED else factories.get(GAME["tlv_names"].get(kind), bare)
                              for kind in range(KINDS)]


def game(paths=(("R1", 1, "R1.OVL"), ("R1", 2, "R1.OVL"), ("D1", 1, "D1.OVL"), ("F1", 3, "F1.OVL")), named=None,
         overlays=None, **shape):
    """(the executables of a game's discs, its overlays, where they load,
    what the readers are to find): the paths given, each loading an overlay,
    of which D1.OVL links the classes of R1.OVL elsewhere and F1.OVL links
    no hint fly"""
    text, found = executable(**shape)
    blobs, tables = {}, {}
    for name, made in (overlays or {"R1.OVL": {}, "D1.OVL": {"pad": 5}, "F1.OVL": {"flies": False}}).items():
        blobs[name], tables[name] = overlay(found, **made)
    code = Assembly(LOAD, text)
    files = ["S1.OVL"] + sorted({name for _short, _path, name in paths} | set((named or {}).values()))
    at = {name: code.at + len(code.data) + 16 * k for k, name in enumerate(files)}
    code.data += b"".join(f"\\{name};1".encode().ljust(16, b"\0") for name in files)
    code.data += b"".join(struct.pack("<II", at[name], 0) for name in files) + bytes(8)
    for short, path, name in paths:
        bly = code.at + len(code.data)
        code.data += f"{short}P{path}.BLY".encode().ljust(12, b"\0")
        pathed = code.at + len(code.data)
        code.data += bytes(28) + struct.pack(f"<{KINDS}I", *tables[name])
        code.data += struct.pack("<3IH2x", bly, pathed, pathed, files.index((named or {}).get((short, path), name)))
    head = bytearray(0x800)
    struct.pack_into("<I", head, 0x18, LOAD)
    return [bytes(head + code.data)], blobs, OVERLAYS, found


def exoddus(first=True, apart=0):
    """(the executables, the overlays, where the classes' load, where the
    small ones are to be found to, what the readers are to find) of a game
    in Exoddus's layout: a path's record names four overlays, the classes'
    and three small ones, the first of which holds the factories that a
    table in the classes' overlay names. The classes' code opens on the
    door's constructor, which only its factory calls."""
    small, kinds = OVERLAYS + 0x3E000, game_setup("AE")["tlv_names"]
    count = max(kinds) + 1
    classes = Assembly(OVERLAYS, bytes(16))
    held, tabled, door = room(classes, 6), room(classes, count), room(classes, 6)
    opened = maker(classes, door)
    leaf = classes.emit(JR_RA, NOP)
    update = classes.emit(*routine(jal(leaf), NOP))
    swung = classes.emit(*routine(jal(leaf), NOP, jal(leaf), NOP))
    table(classes, held, [leaf, update])
    table(classes, door, [leaf, swung])
    built = maker(classes, held, 143)
    factories = Assembly(small, b"ABEHOIST.BAN\0\0\0\0")
    lead = factories.emit(*routine(jal(leaf), NOP)) if first else factories.emit(JR_RA, NOP)
    bare = factories.emit(JR_RA, NOP)
    mine = factories.emit(*routine(jal(leaf), NOP, jal(built), move(A0, V0)))
    made = {"UXB": mine, "Mine": lead, "Door": factories.emit(*routine(jal(leaf), NOP, jal(opened), move(A0, V0)))}
    struct.pack_into(f"<{count}I", classes.data, tabled - OVERLAYS,
                     *(made.get(kinds.get(kind), bare) + apart * (kind % 3) for kind in range(count)))
    code = Assembly(LOAD)
    files = ["ST.OVL", "MI.OVL", "L1.OVL", "L2.OVL", "L3.OVL"]
    at = {name: LOAD + 16 * k for k, name in enumerate(files)}
    code.data += b"".join(f"\\{name[:2]}\\{name};1".encode().ljust(16, b"\0") for name in files)
    code.data += b"".join(struct.pack("<4I", at[name], 0, 0, 0) for name in files) + bytes(16)
    bly = code.at + len(code.data)
    code.data += b"MIP4.BLY".ljust(12, b"\0")
    pathed = code.at + len(code.data)
    code.data += bytes(24) + struct.pack("<I", tabled)
    code.data += struct.pack("<3I4B", bly, pathed, pathed, 1, 2, 3, 4)
    head = bytearray(0x800)
    struct.pack_into("<I", head, 0x18, LOAD)
    blobs = {"MI.OVL": bytes(classes.data), "L1.OVL": bytes(factories.data), "L2.OVL": bytes(64), "L3.OVL": bytes(32)}
    return [bytes(head + code.data)], blobs, OVERLAYS, small, dict(table=held, built=built, lead=lead, mine=mine,
                                                                   door=door, opened=opened)
