"""Where an executable holds the routines that voice an effect in Abe's
Oddysee or Abe's Exoddus, the ones tools/oddmap/voice.py is the model of:
each found by its shape, from the table of effects down, so that no release
needs an address given. The two games link other builds of the sound
library, and a shape is one both answer to but where it names a game."""
import collections
import struct

from oddmap.exe import (A0, A1, argument, bytes_loaded, bytes_stored, callers, calls, end, entry, first_argument,
                        halves_loaded, halves_stored, one, references, words_loaded, written)
from oddmap.voice import BUILDS, PITCHES, UNPITCHED, VOICES

SPU = 0x1F801C00                    # where a console's SPU has its registers
FORM = 0x564142                     # the form of a bank's header past its first letter
SLTI, SLTIU = 10, 11                # the comparisons with a number
ADDU, OR = 33, 37                   # the operations a register is copied by
LH, LBU, LHU, SH, SW = 33, 36, 37, 41, 43     # the loads and stores a table or a word is told by

Code = collections.namedtuple("Code", "table plain pitched sided camera mono stereo note roll cursor enter change "
                              "balance key_on banked key_off silence voice_off place_off stop tones allot assign noise "
                              "pitch sides repitch pitches hush flush tick blank set_up count loader open send end "
                              "event bank start main volumes levels kept changed pointers words")


def _targets(img, start):
    """what the function at start calls, in the order of its calls"""
    return [target for _, target in calls(img, start)]


def _makers(img, routine):
    """the routines that call one"""
    return {entry(img, site) for site in callers(img, routine)}


def _built(img, start):
    """the addresses the function at start builds whole: a `lui` and the
    `addiu` of the same register after it"""
    out = set()
    for a in range(start, end(img, start), 4):
        hi, lo = img.word(a), img.word(a + 4)
        if hi >> 26 == 15 and lo >> 26 == 9 and lo >> 21 & 31 == lo >> 16 & 31 == hi >> 16 & 31:
            out.add(((hi & 0xFFFF) << 16) + (lo & 0xFFFF) - (lo & 0x8000) * 2)
    return out


def _indexed(img, start, op):
    """the tables the function at start reaches by an index with a load or
    a store: a `lui`, an `addu` of an index to its register and the load or
    store through it"""
    out = set()
    for a in range(start, end(img, start), 4):
        hi, add, lo = img.word(a), img.word(a + 4), img.word(a + 8)
        base = hi >> 16 & 31
        if (hi >> 26 == 15 and add >> 26 == 0 and add & 0x7FF == 33 and add >> 11 & 31 == base
                and base in (add >> 21 & 31, add >> 16 & 31) and lo >> 26 == op and lo >> 21 & 31 == base):
            out.add(((hi & 0xFFFF) << 16) + (lo & 0xFFFF) - (lo & 0x8000) * 2)
    return out


def _signed_or_not(img, start):
    """the addresses the function at start loads a byte from by name, signed
    or not"""
    return bytes_loaded(img, start) | bytes_loaded(img, start, signed=True)


def _handed(img, start, addr):
    """whether the function at start stores its first argument at an
    address by name: an `sh` of its register, or of one it is copied to,
    neither written over since, through the register a `lui` has just
    set"""
    hi, lo, held = (addr + 0x8000) >> 16 & 0xFFFF, addr & 0xFFFF, {A0}
    for a in range(start, end(img, start), 4):
        w, after = img.word(a), img.word(a + 4)
        sources = w >> 21 & 31, w >> 16 & 31
        if w >> 26 == 0 and w & 63 in (ADDU, OR) and 0 in sources and sources[0] | sources[1] in held:
            held.add(w >> 11 & 31)
        else:
            held.discard(written(w))
        if (w >> 26 == 15 and w & 0xFFFF == hi and after >> 26 == SH and after & 0xFFFF == lo
                and after >> 16 & 31 in held and after >> 21 & 31 == w >> 16 & 31):
            return True
    return False


def _bounds(img, start):
    """the numbers the function at start compares a register with"""
    return {img.word(a) & 0xFFFF for a in range(start, end(img, start), 4) if img.word(a) >> 26 in (SLTI, SLTIU)}


def _naming(img, addr, ops):
    """the routines that reach an address by name with one of the loads or
    stores given, of any but the zero register, through the one a `lui` has
    just set"""
    hi, lo = (addr + 0x8000) >> 16 & 0xFFFF, addr & 0xFFFF
    out = set()
    for at in range(img.head, len(img.data) - 7, 4):
        first, second = struct.unpack_from("<2I", img.data, at)
        if (first >> 26 == 15 and first & 0xFFFF == hi and second >> 26 in ops and second & 0xFFFF == lo
                and second >> 21 & 31 == first >> 16 & 31 and second >> 16 & 31):
            out.add(entry(img, img.addr(at)))
    return out


def code(game, exe, rows, fmt):
    """where a game's executable holds the routines that voice an effect,
    given its image and the rows of its table of effects as the disc has
    them, in the layout `fmt`.

    The routines that build the table's address are the game's calls for an
    effect, and what they call are its two players: the mono player, which
    two of them call and nothing else, the one of the two that builds the
    pitch asking for a row's own being the call at that pitch, and the
    player at two sides, which a third calls and nothing else; the call by
    the camera is the one of the game's calls that calls both. Both players
    make the same three calls: the roll of the dice calls nothing, the
    library's key-on makes one call and the change of pitch two, the one
    word they load is where the level's banks are listed, and the one half
    the game's word for a varied pitch. Of the key-on's other callers, the
    one that rolls is the game's player of a note with no row. The key-on's
    call is the routine that makes a volume and a pan of two sides, and its
    one call the key-on proper, which makes eight: the bank's set-up, which
    the change of pitch calls too, the key-off of a note, the choice of
    tones, the allocator, the sample and envelope, the noise, the pitch and
    the two sides. The change of pitch's other call is its pitch, and the
    table of halves it loads by an index, which the key-on's pitch loads
    too, is the pitch table, held to the model's.

    The key-off of a note makes two calls: the silencing of a voice of
    noise, which nothing else calls, and the key-off of a voice, which
    others call too and which loads by name the half that says which voice,
    the one half the key-off of a note stores by name. Of its callers, the
    one that stores its first argument at that half, or a copy of it, is the
    key-off of a voice by its place, and that one's caller that compares a
    number with the library's 24 voices is the game's stop of a mask.

    The half both players store by name is the guard they raise about a
    key-on, and the one routine that loads it is the game's routine for a
    vertical blank. Its one call is the library's tick, whose first call is
    the flush, and of the flush's callers the one that ends on it sets the
    voices up, handed their count by its one caller. The one routine that
    builds the blank routine's address starts the game's sound, and its last
    call sets the main volume, with the two sides it hands it.

    Of the halves the set-up stores by name, the one that the two sides and
    the noise both load and the flush loads neither whole nor by a byte is
    the library's mono word, and the one that the sample and envelope load
    and the key-on proper does not is its damper. Of the bytes it stores by
    name, the one that the flush loads and the allocator does not is the
    library's hold on silent voices. The allocator is where the builds
    part: Oddysee's makes one call, which silences the noise, and loads no
    word by name; Exoddus's makes none and loads one, its mask of reserved
    voices.

    The one routine that stores a register at the word the players load
    loads a level's banks, each by the routine it calls twice running; of
    that one's calls the one that goes on to test a header's form opens a
    bank, and the two after it send its bodies and wait for the sending's
    end, which asks the BIOS for an event. The table the flush builds or
    stores a half at by an index that the sample and envelope store a half
    at by an index is the voices' levels, each in its voice's record, the
    words kept for the SPU the one both the flush and the set-up build,
    what changed of each voice the bytes the sample and envelope load by an
    index, and the dice's cursor the byte the roll loads by name."""
    if game not in BUILDS:
        raise RuntimeError(f"{game}'s is no build of the library the finder knows")
    packed = b"".join(struct.pack(fmt, *row[1:]) for row in rows)
    if exe.data.count(packed) != 1:
        raise RuntimeError(f"{exe.data.count(packed)} places hold the table of effects, expected one")
    table = exe.addr(exe.data.find(packed))
    asked = {routine: _targets(exe, routine) for routine in {entry(exe, site) for site in references(exe, table)}}
    alone = {routine: made[0] for routine, made in asked.items() if len(made) == 1}
    by = collections.Counter(alone.values())
    mono = one({player for player, callers_ in by.items() if callers_ == 2},
               "the mono player, the one two of the game's calls call alone")
    stereo = one({player for player, callers_ in by.items() if callers_ == 1},
                 "the player at two sides, the one a single call of the game's calls alone")
    plain = one({routine for routine, player in alone.items() if player == mono and any(
        exe.word(at) >> 21 == 0x1A0 and exe.word(at) & 0xFFFF == UNPITCHED for at
        in range(routine, end(exe, routine), 4))},
        "the call at a row's own pitch, the mono player's caller that builds the pitch asking for it")
    (pitched,) = (routine for routine, player in alone.items() if player == mono and routine != plain)
    (sided,) = (routine for routine, player in alone.items() if player == stereo)
    camera = one({routine for routine, made in asked.items() if set(made) == {mono, stereo}},
                 "the call by the camera, the one of the game's calls that calls both players")
    made = _targets(exe, mono)
    if len(made) != 3 or set(made) != set(_targets(exe, stereo)):
        raise RuntimeError(f"the mono player makes {len(made)} calls, not the three the player at two sides makes")
    roll = one({target for target in made if not calls(exe, target)},
               "the roll of the dice, a player's call that makes none")
    enter = one({target for target in made if len(calls(exe, target)) == 1},
                "the library's key-on, a player's call that makes one")
    change = one(set(made) - {roll, enter}, "the change of pitch, a player's third call")
    note = one({routine for routine in _makers(exe, enter) - {mono, stereo} if roll in _targets(exe, routine)},
               "the player of a note with no row, the caller of the library's key-on besides the players that rolls")
    balance_ = _targets(exe, enter)[0]
    key_on = one(set(_targets(exe, balance_)), "the key-on proper, what the routine of the two sides calls")
    under = _targets(exe, key_on)
    if len(under) != 8 or under[0] not in _targets(exe, change):
        raise RuntimeError(f"the key-on makes {len(under)} calls, not eight that open on the bank's set-up, which "
                           "the change of pitch calls too")
    banked, key_off, toned, allot, assign, noise, keyed, sides_ = under
    walked = _targets(exe, key_off)
    if len(walked) != 2:
        raise RuntimeError(f"the key-off of a note makes {len(walked)} calls, not two")
    silence = one({target for target in walked if _makers(exe, target) == {key_off}},
                  "the silencing of a voice of noise, the call of the key-off of a note's that nothing else makes")
    voice_off = one(set(walked) - {silence}, "the key-off of a voice, the key-off of a note's other call")
    current = one(halves_loaded(exe, voice_off) & halves_stored(exe, key_off),
                  "the voice a key-off of a voice keys off, the half it loads by name that the key-off of a note "
                  "stores")
    place_off = one({routine for routine in _makers(exe, voice_off) if _handed(exe, routine, current)},
                    "the key-off of a voice by its place, the caller of the key-off of a voice that stores its first "
                    "argument at the half that says which voice")
    stop = one({routine for routine in _makers(exe, place_off) if VOICES in _bounds(exe, routine)},
               "the game's stop of a mask, the caller of the key-off by place that compares a number with the 24 "
               "voices")
    repitch_ = one(set(_targets(exe, change)) - {banked}, "the pitch of a change, the change of pitch's other call")
    pitches = one(_indexed(exe, repitch_, LHU) & _indexed(exe, keyed, LHU),
                  "the pitch table, the halves both pitches load by an index")
    if struct.unpack_from(f"<{len(PITCHES)}H", exe.data, exe.offset(pitches)) != PITCHES:
        raise RuntimeError("the pitch table is not the model's")
    guard = one(halves_stored(exe, mono) & halves_stored(exe, stereo),
                "the guard about a key-on, the half both players store by name")
    blank = one(_naming(exe, guard, (LH, LHU)),
                "the game's routine for a vertical blank, the one that loads the guard")
    tick = one(set(_targets(exe, blank)), "the library's tick, the blank routine's one call")
    if not calls(exe, tick):
        raise RuntimeError("the library's tick makes no call to open on the flush by")
    flush = _targets(exe, tick)[0]
    set_up = one({routine for routine in _makers(exe, flush) if _targets(exe, routine)[-1] == flush},
                 "the voices' set-up, the flush's caller that ends on it")
    start = one({entry(exe, site) for site in references(exe, blank)},
                "the start of the game's sound, the routine that builds the blank routine's address")
    if not calls(exe, start):
        raise RuntimeError("the start of the game's sound makes no call to set the main volume by")
    site, main_ = calls(exe, start)[-1]
    count = first_argument(exe, one(callers(exe, set_up), "the call that sets the voices up"))
    volumes = first_argument(exe, site), argument(exe, site, A1)
    if None in (count, *volumes):
        raise RuntimeError("the voices' count or a side of the main volume is handed as no number")
    bank = one(words_loaded(exe, mono), "where the level's banks are listed, the word the players load")
    quiet = halves_stored(exe, set_up)
    words = [one((quiet & halves_loaded(exe, sides_) & halves_loaded(exe, noise)) - halves_loaded(exe, flush)
                 - bytes_loaded(exe, flush),
                 "the library's mono word, the half the set-up stores that the two sides and the noise load"),
             one((quiet & halves_loaded(exe, assign)) - halves_loaded(exe, key_on),
                 "the library's damper, the half the set-up stores that the sample and envelope load"),
             one(halves_loaded(exe, mono), "the game's word for a varied pitch, the half the players load"),
             one((bytes_stored(exe, set_up) & _signed_or_not(exe, flush)) - _signed_or_not(exe, allot),
                 "the library's hold on silent voices, the byte the set-up stores that the flush loads")]
    silenced, reserved = set(_targets(exe, allot)), words_loaded(exe, allot)
    if (len(silenced), len(reserved)) != ((0, 1) if "reserved" in BUILDS[game].words else (1, 0)):
        raise RuntimeError(f"the allocator makes {len(silenced)} calls and loads {len(reserved)} words by name, where "
                           "Oddysee's makes one call, to silence the noise, and Exoddus's loads one word, its mask of "
                           "reserved voices")
    loader = one(_naming(exe, bank, (SW,)), "the loader of a level's banks, which stores that word")
    load = _targets(exe, loader)
    each = one({target for target, after in zip(load, load[1:]) if target == after},
               "the loading of a bank, the routine the loader calls twice running")
    form = one({entry(exe, site) for site in references(exe, FORM)}, "the test of a header's form")
    opened = _targets(exe, each)
    open_ = one(_makers(exe, form) & set(opened), "a bank's opening, the loading's call that tests a header's form")
    after = opened[opened.index(open_) + 1:opened.index(open_) + 3]
    if len(after) != 2:
        raise RuntimeError("the loading of a bank makes no two calls after its opening, to send and to wait")
    return Code(table=table, plain=plain, pitched=pitched, sided=sided, camera=camera, mono=mono, stereo=stereo,
                note=note, roll=roll,
                cursor=one(bytes_loaded(exe, roll), "the dice's cursor, the byte the roll loads by name"),
                enter=enter, change=change, balance=balance_, key_on=key_on, banked=banked, key_off=key_off,
                silence=silence, voice_off=voice_off, place_off=place_off, stop=stop,
                tones=toned, allot=allot, assign=assign, noise=noise, pitch=keyed, sides=sides_, repitch=repitch_,
                pitches=pitches, hush=next(iter(silenced), None), flush=flush, tick=tick, blank=blank, set_up=set_up,
                count=count, loader=loader, open=open_, send=after[0], end=after[1],
                event=one({target for inner in _targets(exe, after[1]) for target in _targets(exe, inner)},
                          "the BIOS's test of an event, what the wait for a sending's end asks"),
                bank=bank, start=start, main=main_, volumes=volumes,
                levels=one((_built(exe, flush) | _indexed(exe, flush, SH)) & _indexed(exe, assign, SH),
                           "the voices' levels, the table the flush builds or stores at by an index that the sample "
                           "and envelope store at"),
                kept=one(_built(exe, flush) & _built(exe, set_up),
                         "the words kept for the SPU, a table the flush and the set-up build"),
                changed=one(_indexed(exe, assign, LBU),
                            "what changed of each voice, the bytes the sample and envelope load by an index"),
                pointers=exe.words_equal(SPU), words=tuple(words) + tuple(reserved))
