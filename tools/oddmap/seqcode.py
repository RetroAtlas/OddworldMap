"""Where an executable holds the sound library's sequencer in Abe's Oddysee
or Abe's Exoddus, the routines tools/oddmap/sequencer.py is the model of,
and the game's own routines about it: each found by its shape, from the
game's players of a sequence and the library's tick down, so that no
release needs an address given."""
import collections

from oddmap import flow
from oddmap.exe import argument, calls, end, entry, first_argument, one, references, words_loaded, A1
from oddmap.objects import Unit
from oddmap.soundcalls import sequenced

A2 = 6
TICKING = 0x1000                    # the tick mode the game's start sets, the library's own count of blanks
HANDLERS = ("note", "program", "bend", "meta", "control")  # the dispatcher's words, in the order it keeps them

Code = collections.namedtuple("Code", "loader word hash length seq seqsides stop volume query halt close open header "
                                      "volumes start set_up size mode video area score tick flush play countdown "
                                      "dispatch delta end handlers volume7 ender key_on key_off bend change off "
                                      "report chain")


def _targets(img, start):
    """what the function at start calls, in the order of its calls"""
    return [target for _, target in calls(img, start)]


def _built(img, start):
    """the addresses the function at start builds whole: a `lui` and the
    `addiu` of the same register after it"""
    out = set()
    for a in range(start, end(img, start), 4):
        hi, lo = img.word(a), img.word(a + 4)
        if hi >> 26 == 15 and lo >> 26 == 9 and lo >> 21 & 31 == lo >> 16 & 31 == hi >> 16 & 31:
            out.add(((hi & 0xFFFF) << 16) + (lo & 0xFFFF) - (lo & 0x8000) * 2)
    return out


def _stored(img, start):
    """{an address: the word stored there} for each store by name the
    function at start makes of an address it builds into a register, the
    store through a register a `lui` has set or through a base it builds"""
    out, regs = {}, {}
    for a in range(start, end(img, start), 4):
        w = img.word(a)
        op, rs, rt, imm = w >> 26, w >> 21 & 31, w >> 16 & 31, w & 0xFFFF
        if op == 15:
            regs[rt] = imm << 16
        elif op == 9 and rs in regs:
            regs[rt] = (regs[rs] + imm - (imm & 0x8000) * 2) & 0xFFFFFFFF
        elif op == 43 and rs in regs and rt in regs:
            out[(regs[rs] + imm - (imm & 0x8000) * 2) & 0xFFFFFFFF] = regs[rt]
    return out


def code(game, img, voices, table):
    """where a game's executable holds its sequencer, given its image, what
    voicecode.code finds of its voices and where its table of sequences
    lies.

    The game's side is soundcalls.sequenced's: the loader of a level's
    sequences, whose first call is the hash it gives a record by its name,
    which makes one call, for the name's length, the word it keeps the
    table at, the two players, the game's stop and its change of a
    sequence's volumes. The players' seven calls are the library's test
    that a sequence plays, its stop, the test again, its close, its open,
    its change of a sequence's two volumes and its play.

    The library's tick, the one call of the game's routine for a vertical
    blank, makes nine: its flush, then one for each flag of a sequence's
    record it tests, the routine of the tempo twice, the first of the rest
    stepping a sequence that plays and the last stopping one that ended.
    The step's one call is the countdown, and the countdown's the
    dispatcher, of whose calls the one that makes none reads a delta and
    the other ends a track. The dispatcher loads five words by name,
    running, the handlers of a note, a program, a bend, a meta event and a
    controller, which the open stores, and the open's call that reads a
    delta reads a header. The bend's handler's call beside the delta's
    reader is the voices' bend, and the word the controller's handler loads
    on its branch for controller 7 that controller's handler, whose other
    call is the voices' change of a program's volume. The call the stop and
    the end of a track share keys off a sequence's voices, the end's other
    call chains a sequence to the next, and the open's call that is not the
    header's reports what it is handed is no sequence.

    The routine that builds the blank routine's address starts the game's
    sound: of its calls, the one handed sixteen sequences and a track sets
    the size of the library's table of them, at the area it is handed, and
    the one handed 0x1000 the tick mode, whose one call is the video mode.
    The address the table's size and the tick both build is the table of
    the sequences' records. A shape that is off is refused by naming the
    part."""
    unit = Unit("EXE", img)
    played = sequenced(unit, table)
    hashed = _targets(img, played.loader)
    if not hashed:
        raise RuntimeError("the loader makes no call to hash a record's name by")
    query, halt, _again, close, opened, volumes, start = _targets(img, played.seq)
    made = _targets(img, voices.tick)
    if len(made) != 9 or made[4] != made[5]:
        raise RuntimeError(f"the library's tick makes {len(made)} calls, not nine with the tempo's routine twice")
    flush, play, ender = made[0], made[1], made[8]
    countdown = one(set(_targets(img, play)), "the countdown, the step's one call")
    dispatch = one(set(_targets(img, countdown)), "the dispatcher, the countdown's one call")
    under = set(_targets(img, dispatch))
    delta = one({target for target in under if not calls(img, target)},
                "the reader of a delta, the dispatcher's call that makes none")
    finish = one(under - {delta}, "the end of a track, the dispatcher's other call")
    slots = sorted(words_loaded(img, dispatch))
    if len(slots) != len(HANDLERS) or slots[-1] - slots[0] != 4 * (len(HANDLERS) - 1):
        raise RuntimeError(f"the dispatcher loads {len(slots)} words by name, not five handlers running")
    filled = _stored(img, opened)
    if not set(slots) <= set(filled):
        raise RuntimeError("the players' fifth call stores not every handler the dispatcher loads, as the "
                           "library's open does")
    handlers = dict(zip(HANDLERS, (filled[slot] for slot in slots)))
    header = one({target for target in _targets(img, opened) if delta in _targets(img, target)},
                 "the reader of a header, the open's call that reads a delta")
    volume7, control = None, handlers["control"]
    for a in range(control, end(img, control), 4):
        w, after = img.word(a), img.word(a + 4)
        if w >> 26 in (9, 13) and w & 0xFFFF == 7 and not w >> 21 & 31 and after >> 26 == 4:
            branch = a + 8 + ((after & 0xFFFF) - (after & 0x8000) * 2) * 4
            for b in range(branch, branch + 24, 4):
                hi, lo = img.word(b), img.word(b + 4)
                if hi >> 26 == 15 and lo >> 26 == 35:
                    volume7 = filled.get(((hi & 0xFFFF) << 16) + (lo & 0xFFFF) - (lo & 0x8000) * 2)
                    break
            break
    if volume7 is None:
        raise RuntimeError("no branch of the controller's handler for controller 7 loads a handler the open stores")
    begun = one({entry(img, site) for site in references(img, voices.blank)},
                "the game's sound start, the routine that builds the blank routine's address")
    site, size = one([(site, target) for site, target in calls(img, begun)
                      if argument(img, site, A1) == 16 and argument(img, site, A2) == 1],
                     "the size of the library's table of sequences, the start's call handed sixteen and one")
    area = flow.argument(unit.flow(begun).calls[site][1], 0)
    if area[0] != "lit":
        raise RuntimeError("the start hands the size of the table of sequences no area by name")
    mode = one({target for at, target in calls(img, begun) if first_argument(img, at) == TICKING},
               "the tick mode, the start's call handed 0x1000")
    off = one(set(_targets(img, ender)) & set(_targets(img, finish)),
              "the key-off of a sequence's voices, the call the stop and the end of a track share")
    return Code(loader=played.loader, word=played.word, hash=hashed[0],
                length=one(set(_targets(img, hashed[0])), "the length of a name, the hash's one call"),
                seq=played.seq, seqsides=played.seqsides,
                stop=played.seqstop, volume=played.seqvolume, query=query, halt=halt, close=close, open=opened,
                header=header, volumes=volumes, start=start, set_up=voices.set_up, size=size, mode=mode,
                video=one(set(_targets(img, mode)), "the video mode, the tick mode's one call"), area=area[1],
                score=one(_built(img, size) & _built(img, voices.tick),
                          "the table of the sequences' records, the address the table's size and the tick build"),
                tick=voices.tick, flush=flush, play=play, countdown=countdown, dispatch=dispatch, delta=delta,
                end=finish, handlers=handlers, volume7=volume7, ender=ender, key_on=voices.key_on,
                key_off=voices.key_off,
                bend=one(set(_targets(img, handlers["bend"])) - {delta}, "the voices' bend, the bend's call"),
                change=one(set(_targets(img, volume7)) - {delta},
                           "the voices' change of a program's volume, controller 7's call"),
                off=off, report=one(set(_targets(img, opened)) - {header},
                                    "the open's report, its call that is not the header's"),
                chain=one(set(_targets(img, finish)) - {off}, "the chaining of a sequence, the end's other call"))
