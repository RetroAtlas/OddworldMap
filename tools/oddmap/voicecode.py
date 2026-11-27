"""Where an executable holds the routines that voice an effect in Abe's
Oddysee, the ones tools/oddmap/voice.py is the model of: each found by its
shape, from the table of effects down, so that no release needs an address
given."""
import collections
import struct

from oddmap.exe import (A1, argument, bytes_loaded, bytes_stored, callers, calls, end, entry, first_argument,
                        halves_loaded, halves_stored, one, references, words_loaded)
from oddmap.voice import AFTER, BEFORE, PITCHES, UNPITCHED, VOICES

SPU = 0x1F801C00                    # where a console's SPU has its registers
FORM = 0x564142                     # the form of a bank's header past its first letter

Code = collections.namedtuple("Code", "table plain pitched sided mono stereo roll cursor enter change balance key_on "
                              "banked key_off tones allot assign noise pitch sides repitch pitches hush flush tick "
                              "blank set_up count open send end event bank main volumes records kept changed "
                              "pointers words")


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


def _indexed(img, start):
    """the tables the function at start loads a half from by an index: an
    `lhu` through the assembler's register, a `lui` and an `addu` before it"""
    out = set()
    for a in range(start, end(img, start), 4):
        hi, add, lo = img.word(a), img.word(a + 4), img.word(a + 8)
        if hi >> 16 == 0x3C01 and add >> 26 == 0 and add & 0x7FF == 33 and add >> 11 & 31 == 1 and lo >> 21 == 0x4A1:
            out.add(((hi & 0xFFFF) << 16) + (lo & 0xFFFF) - (lo & 0x8000) * 2)
    return out


def _storing(img, addr):
    """the routines that store a register's word at an address by name: an
    `sw` of any but the zero register through the one a `lui` has just set"""
    hi, lo = (addr + 0x8000) >> 16 & 0xFFFF, addr & 0xFFFF
    out = set()
    for at in range(img.head, len(img.data) - 7, 4):
        first, store = struct.unpack_from("<2I", img.data, at)
        if (first >> 26 == 15 and first & 0xFFFF == hi and store >> 26 == 43 and store & 0xFFFF == lo
                and store >> 21 & 31 == first >> 16 & 31 and store >> 16 & 31):
            out.add(entry(img, img.addr(at)))
    return out


def around(exe, table):
    """what an executable holds about its pitch table, by the place a pitch
    read off either end of the table reads it at"""
    places = list(range(-BEFORE, 0)) + list(range(len(PITCHES), len(PITCHES) + AFTER))
    return {place: struct.unpack_from("<H", exe.data, exe.offset(table + 2 * place))[0] for place in places}


def code(exe, rows, fmt):
    """where an executable holds the routines that voice an effect, given
    its image and the rows of its table of effects as the disc has them, in
    the layout `fmt`.

    The routines that build the table's address are the game's calls for an
    effect, and what they call are its two players: the mono player, which
    two of them call and nothing else, the one of the two that builds the
    pitch asking for a row's own being the call at that pitch, and the
    player at two sides, which a third calls and nothing else. Both players
    make the same three calls: the roll of the dice calls nothing, the
    library's key-on makes one call and the change of pitch two, the one
    word they load is where the level's banks are listed, and the one half
    the game's word for a varied pitch. The key-on's call is the routine
    that makes a volume and a pan of two sides, and its one call the key-on
    proper, which makes eight: the bank's set-up, which the change of pitch
    calls too, the key-off, the choice of tones, the allocator, the sample
    and envelope, the noise, the pitch and the two sides. The change of
    pitch's other call is its pitch, and the table of halves it loads by an
    index, which the key-on's pitch loads too, is the pitch table, held to
    the model's.

    The allocator's one call silences the noise, and what else calls that is
    the flush. Of the flush's two callers the one that opens on it is the
    library's tick, whose one caller is the game's routine for a vertical
    blank, and the one that ends on it sets the voices up, handed their count
    by its one caller. The one routine that builds the blank routine's
    address starts the game's sound, and its last call sets the main volume,
    with the two sides it hands it. Of the halves the set-up stores by name,
    the one that the two sides and the noise both load and the flush does
    not is the library's mono word, and the one that the sample and envelope
    load and the key-on proper does not is its damper. Of the bytes it
    stores by name, the one that the flush loads and the allocator does not
    is the library's hold on silent voices.

    The one routine that stores a register at the word the players load
    loads a level's banks, each by the routine it calls twice running; of
    that one's calls the one that goes on to test a header's form opens a
    bank, and the two after it send its bodies and wait for the sending's
    end, which asks the BIOS for an event. The voices' records are the table
    the allocator builds the address of, the words kept for the SPU the one
    both the flush and the set-up build, what changed of each voice the one
    the flush builds with its end, and the dice's cursor the byte the roll
    loads by name."""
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
    made = _targets(exe, mono)
    if len(made) != 3 or set(made) != set(_targets(exe, stereo)):
        raise RuntimeError(f"the mono player makes {len(made)} calls, not the three the player at two sides makes")
    roll = one({target for target in made if not calls(exe, target)},
               "the roll of the dice, a player's call that makes none")
    enter = one({target for target in made if len(calls(exe, target)) == 1},
                "the library's key-on, a player's call that makes one")
    change = one(set(made) - {roll, enter}, "the change of pitch, a player's third call")
    balance_ = _targets(exe, enter)[0]
    key_on = one(set(_targets(exe, balance_)), "the key-on proper, what the routine of the two sides calls")
    under = _targets(exe, key_on)
    if len(under) != 8 or under[0] not in _targets(exe, change):
        raise RuntimeError(f"the key-on makes {len(under)} calls, not eight that open on the bank's set-up, which "
                           "the change of pitch calls too")
    banked, key_off, toned, allot, assign, noise, keyed, sides_ = under
    repitch_ = one(set(_targets(exe, change)) - {banked}, "the pitch of a change, the change of pitch's other call")
    pitches = one(_indexed(exe, repitch_) & _indexed(exe, keyed),
                  "the pitch table, the halves both pitches load by an index")
    if struct.unpack_from(f"<{len(PITCHES)}H", exe.data, exe.offset(pitches)) != PITCHES:
        raise RuntimeError("the pitch table is not the model's")
    hush = one(set(_targets(exe, allot)), "the noise's silencing, the allocator's one call")
    flush = one(_makers(exe, hush) - {allot}, "the flush, what else silences the noise")
    tick = one({routine for routine in _makers(exe, flush) if _targets(exe, routine)[0] == flush},
               "the library's tick, the flush's caller that opens on it")
    set_up = one({routine for routine in _makers(exe, flush) if _targets(exe, routine)[-1] == flush},
                 "the voices' set-up, the flush's caller that ends on it")
    blank = one(_makers(exe, tick), "the game's routine for a vertical blank, the tick's caller")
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
    words = (one((quiet & halves_loaded(exe, sides_) & halves_loaded(exe, noise)) - halves_loaded(exe, flush),
                 "the library's mono word, the half the set-up stores that the two sides and the noise load"),
             one((quiet & halves_loaded(exe, assign)) - halves_loaded(exe, key_on),
                 "the library's damper, the half the set-up stores that the sample and envelope load"),
             one(halves_loaded(exe, mono), "the game's word for a varied pitch, the half the players load"),
             one((bytes_stored(exe, set_up) & bytes_loaded(exe, flush)) - bytes_loaded(exe, allot),
                 "the library's hold on silent voices, the byte the set-up stores that the flush loads"))
    load = _targets(exe, one(_storing(exe, bank), "the loader of a level's banks, which stores that word"))
    each = one({target for target, after in zip(load, load[1:]) if target == after},
               "the loading of a bank, the routine the loader calls twice running")
    form = one({entry(exe, site) for site in references(exe, FORM)}, "the test of a header's form")
    opened = _targets(exe, each)
    open_ = one(_makers(exe, form) & set(opened), "a bank's opening, the loading's call that tests a header's form")
    after = opened[opened.index(open_) + 1:opened.index(open_) + 3]
    if len(after) != 2:
        raise RuntimeError("the loading of a bank makes no two calls after its opening, to send and to wait")
    return Code(table=table, plain=plain, pitched=pitched, sided=sided, mono=mono, stereo=stereo, roll=roll,
                cursor=one(bytes_loaded(exe, roll), "the dice's cursor, the byte the roll loads by name"),
                enter=enter, change=change, balance=balance_, key_on=key_on, banked=banked, key_off=key_off,
                tones=toned, allot=allot, assign=assign, noise=noise, pitch=keyed, sides=sides_, repitch=repitch_,
                pitches=pitches, hush=hush, flush=flush, tick=tick, blank=blank, set_up=set_up, count=count,
                open=open_, send=after[0], end=after[1],
                event=one({target for inner in _targets(exe, after[1]) for target in _targets(exe, inner)},
                          "the BIOS's test of an event, what the wait for a sending's end asks"),
                bank=bank, main=main_, volumes=volumes,
                records=one(_built(exe, allot), "the voices' records, the table the allocator builds"),
                kept=one(_built(exe, flush) & _built(exe, set_up),
                         "the words kept for the SPU, a table the flush and the set-up build"),
                changed=one({addr for addr in _built(exe, flush) if addr + VOICES in _built(exe, flush)},
                            "what changed of each voice, the table the flush builds with its end"),
                pointers=exe.words_equal(SPU), words=words)
