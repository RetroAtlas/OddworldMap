"""The sequencer's routines found in a synthetic executable, with each shape
the finder refuses: stdlib only, no disc."""

import collections
import struct
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

from oddmap import seqcode  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from linked import A0, A1, A2, A3, AT, S0, V0, ZERO, move, routine  # noqa: E402
from synthetic import JR_RA, NOP, Assembly, addiu, jal, lui, lw, named, ori, sw  # noqa: E402

LOAD = 0x80010000
T0, T1 = 8, 9
Voices = collections.namedtuple("Voices", "tick blank key_on key_off set_up")


def beq(rs, rt, words): return 4 << 26 | rs << 21 | rt << 16 | words & 0xFFFF


def stored(addr, value, reg=T0):
    """the words that store an address built in a register at an address by name"""
    return (*named(reg, value), lui(AT, (addr + 0x8000) >> 16), sw(reg, addr, AT))


def executable(ticks=9, tempo=True, plays=1, counts=1, deltas=1, slots=5, running=True, handlers=5, headers=1,
               seven=True, filled=True, changes=1, bends=1, shared=1, chains=1, built=1, sizes=1, area=True, modes=1,
               videos=1, scored=True, hashes=1, lengths=1, reports=1):
    """(a synthetic executable's image, what seqcode.code is to find in it,
    the voices the finder is handed and where its table of sequences lies):
    the game's players of a sequence about a table of them and the library's
    sequencer beneath, each part of the shape set by an argument"""
    code, held = Assembly(LOAD, bytes(4)), {}
    for name in ("OHM.SEQ", "GUN.SEQ"):
        held[name] = code.at + len(code.data)
        code.data += name.encode() + bytes(4 - len(name) % 4)
    table = code.at + len(code.data)
    code.data += b"".join(struct.pack("<IiHHIh2x", held[name], 0, 0, 90, 0, -1) for name in held)
    word, words, score, area_at = (code.at + len(code.data) + at for at in (4, 16, 64, 128))
    code.data += bytes(256)
    emit = code.emit
    (length, query, halt, close, delta, flush, f2, f3, tempo_at, f6, f7, off, chain, _report, key_on, key_off, bend,
     change, video, set_up, blank, meta, note, program, volumes, start) = (emit(JR_RA, NOP) for _ in range(26))
    spare = [emit(JR_RA, NOP) for _ in range(16)]
    reporter = emit(*routine(jal(spare[6]), NOP))
    hashed = emit(*routine(*(w for target in [length, spare[2]][:lengths] for w in (jal(target), NOP))))
    loader = emit(*routine(lui(AT, (word + 0x8000) >> 16), sw(A0, word, AT),
                           *(w for target in [hashed, spare[15]][:2 * hashes] for w in (jal(target), NOP))))
    emit(*routine(*named(A0, table), jal(loader), NOP))
    header = emit(*routine(*((jal(delta), NOP) * headers)))
    volume7 = emit(*routine(*(w for target in [change, spare[3]][:changes] for w in (jal(target), NOP)), jal(delta), NOP))
    seventh = words + 32
    control = emit(*routine(ori(T1, ZERO, 7 if seven else 8), beq(T0, T1, 2), NOP, (ZERO, "out"), NOP,
                            lui(V0, (seventh + 0x8000) >> 16), lw(V0, seventh, V0)))
    bent = emit(*routine(*(w for target in [bend, spare[4]][:bends] for w in (jal(target), NOP)), jal(delta), NOP))
    filling = [note, program, bent, meta, control][:handlers]
    opened = emit(*routine(*(w for k, target in enumerate(filling) for w in stored(words + 4 * k, target)),
                           *(stored(seventh, volume7) if filled else ()), jal(header), NOP,
                           *(w for target in [reporter, spare[5]][:reports] for w in (jal(target), NOP))))
    seven_calls = [query, halt, query, close, opened]
    players = [emit(*routine(move(S0, A3), lui(V0, (word + 0x8000) >> 16), lw(V0, word, V0),
                             *(w for target in seven_calls for w in (jal(target), NOP)), jal(volumes),
                             move(A2, S0) if sides else ori(A2, ZERO, 127), jal(start), NOP)) for sides in (False, True)]
    stop = emit(*routine(lui(V0, (word + 0x8000) >> 16), lw(V0, word, V0), jal(query), NOP, jal(halt), NOP))
    volume = emit(*routine(lui(V0, (word + 0x8000) >> 16), lw(V0, word, V0), jal(query), NOP, jal(volumes), NOP))
    end = emit(*routine(*(w for target in [off][:shared] + [chain, spare[8]][:chains] for w in (jal(target), NOP))))
    loads = [w for k in range(slots) for w in (lui(V0, (words + 4 * k * (1 if running else 2) + 0x8000) >> 16),
                                               lw(V0, words + 4 * k * (1 if running else 2), V0))]
    dispatch = emit(*routine(*loads, *(w for target in [delta, spare[9]][:deltas] for w in (jal(target), NOP)), jal(end),
                             NOP))
    countdown = emit(*routine(*(w for target in [dispatch, spare[10]][:counts] for w in (jal(target), NOP))))
    play = emit(*routine(*(w for target in [countdown, spare[11]][:plays] for w in (jal(target), NOP))))
    ender = emit(*routine(jal(off), NOP))
    made = [flush, play, f2, f3, tempo_at, tempo_at if tempo else spare[12], f6, f7, ender, spare[13]][:ticks]
    tick = emit(*routine(*(named(T0, score) if scored else ()), *(w for target in made for w in (jal(target), NOP))))
    sized = emit(*routine(*named(T1, score), addiu(A0, A0, 172)))
    mode = emit(*routine(*(w for target in [video, spare[14]][:videos] for w in (jal(target), NOP))))
    emit(*routine(*(named(T0, blank) * bool(built)), *(named(A0, area_at) if area else (lw(A0, 0, A0),)),
                  *((ori(A1, ZERO, 16), jal(sized), ori(A2, ZERO, 1)) * sizes), *((jal(mode), ori(A0, ZERO, 0x1000)) * modes),
                  ori(A0, ZERO, 3), ori(A1, ZERO, 16), jal(spare[1]), ori(A2, ZERO, 2)))
    for _ in range(built - 1):
        emit(*routine(*named(T0, blank)))
    head = bytearray(0x800)
    struct.pack_into("<I", head, 0x18, LOAD)
    want = seqcode.Code(loader=loader, word=word, hash=hashed, length=length, seq=players[0], seqsides=players[1],
                        stop=stop, volume=volume, query=query, halt=halt, close=close, open=opened, header=header,
                        volumes=volumes, start=start, set_up=set_up, size=sized, mode=mode, video=video,
                        area=area_at, score=score, tick=tick, flush=flush, play=play, countdown=countdown,
                        dispatch=dispatch, delta=delta, end=end,
                        handlers=dict(zip(seqcode.HANDLERS, [note, program, bent, meta, control])), volume7=volume7,
                        ender=ender, key_on=key_on, key_off=key_off, bend=bend, change=change, off=off, report=reporter,
                        chain=chain)
    return Image(bytes(head + code.data)), want, Voices(tick, blank, key_on, key_off, set_up), table


class Routines(unittest.TestCase):
    def found(self, **shape):
        img, want, voices, table = executable(**shape)
        return seqcode.code("AO", img, voices, table), want

    def test_the_sequencer_and_the_games_routines_about_it_are_found_by_their_shape(self):
        got, want = self.found()
        self.assertEqual(got._asdict(), want._asdict())

    def test_an_executable_of_another_shape_is_refused_by_the_part_that_is_off(self):
        for shape, refusal in [
            (dict(hashes=0), "the loader makes no call to hash a record's name by"),
            (dict(lengths=0), "0 candidates for the length of a name, the hash's one call"),
            (dict(lengths=2), "2 candidates for the length of a name"),
            (dict(ticks=8), "the library's tick makes 8 calls, not nine with the tempo's routine twice"),
            (dict(ticks=10), "the library's tick makes 10 calls"),
            (dict(tempo=False), "the library's tick makes 9 calls, not nine with the tempo's routine twice"),
            (dict(plays=0), "0 candidates for the countdown, the step's one call"),
            (dict(plays=2), "2 candidates for the countdown"),
            (dict(counts=2), "2 candidates for the dispatcher, the countdown's one call"),
            (dict(deltas=0), "0 candidates for the reader of a delta, the dispatcher's call that makes none"),
            (dict(deltas=2), "2 candidates for the reader of a delta"),
            (dict(slots=4), "the dispatcher loads 4 words by name, not five handlers running"),
            (dict(running=False), "the dispatcher loads 5 words by name, not five handlers running"),
            (dict(handlers=4), "the players' fifth call stores not every handler the dispatcher loads"),
            (dict(headers=0), "0 candidates for the reader of a header, the open's call that reads a delta"),
            (dict(seven=False), "no branch of the controller's handler for controller 7 loads a handler the open"),
            (dict(filled=False), "no branch of the controller's handler for controller 7"),
            (dict(changes=0), "0 candidates for the voices' change of a program's volume, controller 7's call"),
            (dict(changes=2), "2 candidates for the voices' change of a program's volume"),
            (dict(bends=0), "0 candidates for the voices' bend, the bend's call"),
            (dict(bends=2), "2 candidates for the voices' bend"),
            (dict(shared=0), "0 candidates for the key-off of a sequence's voices, the call the stop and the end"),
            (dict(chains=0), "0 candidates for the chaining of a sequence, the end's other call"),
            (dict(chains=2), "2 candidates for the chaining of a sequence"),
            (dict(built=0), "0 candidates for the game's sound start, the routine that builds the blank routine's"),
            (dict(built=2), "2 candidates for the game's sound start"),
            (dict(sizes=0), "0 candidates for the size of the library's table of sequences, the start's call"),
            (dict(sizes=2), "2 candidates for the size of the library's table of sequences"),
            (dict(area=False), "the start hands the size of the table of sequences no area by name"),
            (dict(modes=0), "0 candidates for the tick mode, the start's call handed 0x1000"),
            (dict(videos=0), "0 candidates for the video mode, the tick mode's one call"),
            (dict(videos=2), "2 candidates for the video mode"),
            (dict(scored=False), "0 candidates for the table of the sequences' records, the address the table's"),
            (dict(reports=0), "0 candidates for the open's report, its call that is not the header's"),
            (dict(reports=2), "2 candidates for the open's report"),
        ]:
            with self.assertRaises(RuntimeError, msg=shape) as raised:
                self.found(**shape)
            self.assertIn(refusal, str(raised.exception), shape)


if __name__ == "__main__":
    unittest.main()
