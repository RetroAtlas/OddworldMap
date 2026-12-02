#!/usr/bin/env python3
"""Run a disc's own sequencer beside the model of it: the library's player
of a sequence, found in the executable by its shape and run in
tools/oddmap/r3000.py's interpreter, against tools/oddmap/sequencer.py over
every sequence the disc's own archives hold, comparing after the open, the
play and every vertical blank each call the sequencer makes of the
library's voices, in its order, and every field of the sequence's record
the model names; and the loader's hash beside the model's over every name
of the table of sequences.

    python3 tools/sequencer_verify.py --game AO               # every sequence of every level
    python3 tools/sequencer_verify.py --game AE --sequence OHM GUN --seed 7
    python3 tools/sequencer_verify.py --game AO --disc <a release's image>

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE. Exoddus takes both
of its discs, each disc's executable run over the sequences its own archives
hold, a sequence's bytes to be alike in every level's file that holds it.
The library is set up as the game's start sets it up: the voices by their
own routine, the table of sequences at the game's own area, and the tick
mode, the video mode answered as an NTSC console's or a PAL one's. A
sequence is laid in RAM, opened, given its volumes, played and stepped, the
library's own tick called each blank, and the voices' entries answered by
recording what each is handed. Each sequence is run five times: once at
full volumes; twice over, at volumes drawn from --seed past a byte, past
127 or of none, behind sequences opened ahead of it and in a bank drawn,
and played again at a blank drawn while it plays; for good, stopped by
the library's stop after two laps and a half and played once more after
it stands still; once at a PAL console's rate; and once stopped and played
again in a blank drawn. What the discs' sequences do not reach is run over
chunks made up, each run failing where the model refuses it otherwise than
its chunk says it is to: see by_hand in oddmap/sequencer.py. The loader's
hash is run over names made up besides, where the decomp's would part from
it.

The disc's code is what answers here: the model is right as far as the two
agree, and the first thing they differ on is named with its sequence, run
and blank.
"""
import argparse
import collections
import functools
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import records, seqcode, sequencer, sound, voice, voicecode  # noqa: E402
from oddmap.sequencer import Plan  # noqa: E402
from oddmap.disc import Disc  # noqa: E402
from oddmap.exe import Image, executable, steps  # noqa: E402
from oddmap.games import GAMES, game_setup  # noqa: E402
from oddmap.r3000 import RAM, Fault, signed  # noqa: E402
from voice_verify import PAGE, Wired  # noqa: E402

CHUNK, AHEAD, NAME = 0x80140000, 0x80150000, 0x801C0000
APART = 0x400                       # the room each sequence opened ahead of the one checked is given
PAL = 50                            # the blanks a second a PAL console's tick mode counts
MADE_UP = ("OHMS", "O", "ABCDEFGH", "ohms", "0AB", "A0B.SEQ", "")  # no table's, the decomp's hash parting on the first five
# a sequence's record in a game's build of the library: its size, and where it keeps what the model names with how
# each is read
Layout = collections.namedtuple("Layout", "size record")
LAYOUTS = {
    "AO": Layout(172, {"at": (4, "w"), "first": (8, "w"), "status": (17, "b"), "channel": (18, "b"),
                       "pan": (23, "b16"), "program": (44, "b16"), "repeat": (70, "h"), "played": (72, "h"),
                       "resolution": (74, "h"), "bank": (76, "h"), "volume": (78, "h16"), "slow": (110, "h"),
                       "step": (112, "h"), "base_step": (114, "h"), "left": (116, "hu"), "right": (118, "hu"),
                       "first_delta": (124, "w"), "bpm": (132, "w"), "countdown": (136, "w"), "base_bpm": (140, "w"),
                       "flags": (144, "w"), "playing": (43, "b"), "mute": (170, "hu"), "next": (60, "b")}),
    "AE": Layout(176, {"at": (0, "w"), "first": (4, "w"), "status": (22, "b"), "channel": (23, "b"),
                       "pan": (39, "b16"), "program": (55, "b16"), "repeat": (32, "sb"), "played": (33, "sb"),
                       "resolution": (80, "h"), "bank": (38, "sb"), "volume": (96, "h16"), "slow": (82, "h"),
                       "step": (84, "h"), "base_step": (86, "h"), "left": (88, "hu"), "right": (90, "hu"),
                       "first_delta": (132, "w"), "bpm": (140, "w"), "countdown": (144, "w"), "base_bpm": (148, "w"),
                       "flags": (152, "w"), "playing": (20, "b"), "mute": (128, "hu"), "next": (34, "b")}),
}
POINTERS = ("at", "first")          # the fields that hold an address in the sequence's bytes
Tally = collections.namedtuple("Tally", "runs blanks calls keyed off ended stops")


class Differs(Exception):
    """the disc's code and the model part ways"""


class Console:
    """a disc's sequencer in a machine of its own: the library set up as
    the game's start sets it up, and the voices' entries answered by
    recording what each is handed"""
    def __init__(self, game, data):
        settings, exe = game_setup(game), Image(data)
        rows = sound.table(data, sound.load_effects(game, settings)["SoundEffect"], settings["effect_row"])
        voices = voicecode.code(game, exe, rows, settings["effect_row"])
        if voices.count != voice.VOICES:
            raise RuntimeError(f"the library is set up with {voices.count} voices, not the model's {voice.VOICES}")
        table, self.names = sound.sequences(data, settings["sequence_row"])
        self.game, self.code, self.layout = game, seqcode.code(game, exe, voices, table), LAYOUTS[game]
        if self.layout.size not in steps(exe, self.code.size):
            raise RuntimeError(f"the table's size steps by no record of {self.layout.size} bytes, the size the "
                               "layout gives a sequence's record")
        self.m = Wired(voices.pointers)
        self.m.load(exe.load, data[exe.head:])
        for pointer in voices.pointers:
            self.m.w32(pointer, PAGE)
        self.loaded, self.count, self.heard = bytes(self.m.mem), voices.count, []
        code = self.code
        self.stubs = {code.flush: self.nothing, code.report: self.nothing, code.key_on: self.key_on,
                      code.key_off: self.key_off, code.bend: self.bend, code.change: self.change,
                      code.off: self.off, code.chain: self.chained}

    def nothing(self, m):
        return 0

    def chained(self, m):
        raise Differs("the disc's code chains a sequence to another")

    def key_on(self, m):
        self.heard.append(("key_on", m.r[4] & 0xFFFF, m.r[5] & 0xFFFF, m.r[6] & 0xFF, m.r[7] & 0xFF,
                           m.r32(m.r[29] + 16) & 0xFF, m.r32(m.r[29] + 20) & 0xFF))
        return 0

    def key_off(self, m):
        self.heard.append(("key_off", m.r[4] & 0xFFFF, m.r[5] & 0xFFFF, m.r[6] & 0xFF, m.r[7] & 0xFF))
        return 0

    def bend(self, m):
        self.heard.append(("bend", m.r[4] & 0xFFFF, m.r[5] & 0xFFFF, m.r[6] & 0xFF, m.r[7] & 0xFF))
        return 0

    def change(self, m):
        self.heard.append(("volume", m.r[4] & 0xFFFF, m.r[5] & 0xFFFF, m.r[6] & 0xFF, m.r[7] & 0xFF,
                           m.r32(m.r[29] + 16) & 0xFF))
        return 0

    def off(self, m):
        self.heard.append(("off", m.r[4] & 0xFFFF))
        return 0

    def call(self, routine, *args, stubs=None):
        self.m.stubs = self.stubs if stubs is None else stubs
        return signed(self.m.call(routine, *args))

    def fresh(self, rate):
        """the memory as the disc loads it, the voices set up, the table of
        sequences sized at the game's own area and the tick mode set, an
        NTSC console's video mode answered for 60 blanks a second and a PAL
        one's for 50"""
        self.m.mem[:] = self.loaded
        self.heard = []
        self.call(self.code.set_up, self.count, stubs={})
        self.call(self.code.size, self.code.area, 16, 1, stubs={})
        self.call(self.code.mode, seqcode.TICKING, stubs={self.code.video: lambda m: {sequencer.RATE: 0, PAL: 1}[rate]})

    def open(self, body, bank, at=CHUNK):
        """a sequence's bytes laid and opened: the slot the library gives it"""
        self.m.mem[at - RAM:at - RAM + len(body)] = body
        return self.call(self.code.open, at, bank)

    def volumes(self, slot, left, right):
        self.call(self.code.volumes, slot, left, right)

    def play(self, slot, repeat):
        self.call(self.code.start, slot, 1, repeat)

    def stop(self, slot):
        self.call(self.code.halt, slot)

    def tick(self):
        self.call(self.code.tick)

    def record(self, slot):
        return self.m.r32(self.code.score + 4 * slot)

    def stand(self, slot, field, value):
        """a field of a sequence's record set by hand, a channel's by its
        name and the channel"""
        (field, channel), at = (field if isinstance(field, tuple) else (field, 0)), self.record(slot)
        off, how = self.layout.record[field]
        if how == "b16":
            self.m.w8(at + off + channel, value)
        elif how == "h16":
            self.m.w16(at + off + 2 * channel, value)
        else:
            {"h": self.m.w16, "hu": self.m.w16, "b": self.m.w8, "sb": self.m.w8, "w": self.m.w32}[how](at + off, value)

    def state(self, slot, base=CHUNK):
        """what the record of the sequence in a slot holds, by the model's
        names, an address by its place in the sequence's bytes"""
        m, at, out = self.m, self.record(slot), {}
        read = {"w": m.r32, "h": m.s16, "hu": m.r16, "b": m.r8, "sb": lambda addr: signed(m.r8(addr), 8)}
        for name, (off, how) in self.layout.record.items():
            if how == "b16":
                out[name] = [m.r8(at + off + k) for k in range(sequencer.CHANNELS)]
            elif how == "h16":
                out[name] = [m.s16(at + off + 2 * k) for k in range(sequencer.CHANNELS)]
            else:
                out[name] = read[how](at + off)
        out.update({name: out[name] - base for name in POINTERS}, countdown=signed(out["countdown"]))
        return out

    def hash(self, name):
        """the loader's hash of a name, its one call answered with the
        name's length"""
        self.m.mem[NAME - RAM:NAME - RAM + len(name) + 1] = name.encode() + b"\0"
        return self.call(self.code.hash, NAME, stubs={self.code.length: lambda m: len(name)})


def model_state(seq):
    """the model's sequence by the names of the record's fields, its repeat
    count left out where its open sets none"""
    bits = 8 if seq.build.repeat_byte else 16
    out = {"at": seq.at, "first": seq.first, "status": seq.status, "channel": seq.channel, "pan": list(seq.pan),
           "program": list(seq.program), "repeat": seq.repeat, "played": sequencer._signed(seq.played, bits),
           "resolution": seq.resolution, "bank": seq.bank, "volume": list(seq.volume), "slow": seq.slow,
           "step": seq.step, "base_step": seq.base_step, "left": seq.left, "right": seq.right,
           "first_delta": seq.first_delta, "bpm": seq.bpm, "countdown": seq.countdown, "base_bpm": seq.base_bpm,
           "flags": seq.flags, "playing": int(seq.playing), "mute": seq.mute, "next": seq.next}
    return {name: held for name, held in out.items() if held is not None}


def compare(console, seq, slot, where):
    disc = console.state(slot)
    for name, ours in model_state(seq).items():
        if disc[name] != ours:
            raise Differs(f"{where}: the record's {name}: the disc's {disc[name]}, the model's {ours}")


def one_run(console, game, body, plan, name):
    """a sequence run on the disc's code and on the model under a Plan, the
    library's stop and a play again each done before its blank's tick and
    the record compared after a play: what it came to, or the model's
    refusal of it at its open with the slot the disc's open answered"""
    repeat, left, right, rate, ahead, bank, limit, hand, later = plan
    console.fresh(rate)
    for k in range(ahead):
        if console.open(body, bank, AHEAD + APART * k) != k:
            raise Differs(f"{name}: the disc opens the sequence ahead of it {k} in another slot")
    slot = console.open(body, bank)
    try:
        seq = sequencer.Sequence(game, body, slot, bank, rate)
    except sequencer.Refused as e:
        if slot != (ahead if e.answer is None else e.answer):
            raise Differs(f"{name}: the model refuses it at the open, which {e}, and the disc's open answers "
                          f"{slot}") from None
        return "refused", str(e), slot
    where = f"{name} at {repeat} times, {left} and {right}, {rate} blanks a second"
    if slot != ahead:
        raise Differs(f"{where}: the disc opens it in slot {slot}, not {ahead}")
    compare(console, seq, slot, f"{where}, opened")
    console.volumes(slot, left, right)
    seq.volumes(left, right)
    console.play(slot, repeat)
    seq.play(repeat)
    for field, value in hand:
        console.stand(slot, field, value)
        if isinstance(field, tuple):
            getattr(seq, field[0])[field[1]] = value
        else:
            setattr(seq, field, value)
    compare(console, seq, slot, f"{where}, played")
    if console.heard:
        raise Differs(f"{where}: the disc's open, volumes and play ask the voices {console.heard}")
    tally = collections.Counter(runs=1)
    for tick in range(limit):
        console.heard, ours = [], []
        for at, what, count in later:
            if at != tick:
                continue
            if what == "stop":
                console.stop(slot)
                ours += seq.stop()
                tally["stops"] += 1
            else:
                console.play(slot, count)
                seq.play(count)
                tally["plays"] += 1
                compare(console, seq, slot, f"{where}, played again at blank {tick}")
        console.tick()
        ours += seq.tick()
        if console.heard != ours:
            first = next((k for k, (a, b) in enumerate(zip(console.heard, ours)) if a != b),
                         min(len(console.heard), len(ours)))
            raise Differs(f"{where}, blank {tick}: the voices are asked otherwise from call {first}: the disc's "
                          f"{console.heard[first:first + 3]}, the model's {ours[first:first + 3]}")
        compare(console, seq, slot, f"{where}, blank {tick}")
        tally["calls"] += len(ours)
        for call in ours:
            tally[{"key_on": "keyed", "key_off": "off", "off": "ended"}.get(call[0], call[0])] += 1
        if not seq.flags and all(at <= tick for at, _what, _count in later):
            break
    tally["blanks"] += tick + 1
    return "ran", tally, tick + 1


def lap(game, body):
    """the blanks a sequence's one lap takes by the model, at 60 a second"""
    return sequencer.run(game, body, limit=1_000_000)[1]


def plans(game, body, seed):
    """a sequence's five runs: once at full volumes; twice over, at volumes
    drawn past a byte, past 127 or of none, behind sequences opened ahead of
    it and in a bank drawn, and played again at a blank drawn while it
    plays; for good, stopped by the library's stop after two laps and a
    half and played once more after it stands still; once at a PAL
    console's rate, behind one opened ahead; and once stopped and played
    again in a blank drawn"""
    numbers, laps = voice.drawn(seed), lap(game, body)

    def pick(*among):
        return among[next(numbers) % len(among)]
    stop = max(1, 5 * laps // 2)
    yield Plan(1, 127, 127, sequencer.RATE, 0, 1, laps + 8, (), ())
    yield Plan(2, pick(0, 1, 10, 64, 127, 128, 200, 0x10005), pick(0, 1, 77, 127, 0x7FFF), sequencer.RATE,
               next(numbers) % 4, next(numbers) % 16, 3 * laps + 16, (), ((next(numbers) % max(laps, 1), "play", 2),))
    yield Plan(0, 90, 40, sequencer.RATE, 0, 3, 4 * laps + 16, (), ((stop, "stop", None), (stop + 2, "play", 1)))
    yield Plan(1, 127, 127, PAL, 1, 1, laps * 6 // 5 + 16, (), ())
    again = next(numbers) % max(laps, 1)
    yield Plan(1, 100, 100, sequencer.RATE, 0, 1, 2 * laps + 8, (), ((again, "stop", None), (again, "play", 1)))


@functools.lru_cache(maxsize=None)
def console_for(image, game):
    return Console(game, executable(Disc(image))[1])


def check(job):
    """a sequence's five runs on a disc: what they came to, or how they failed"""
    image, game, name, body, seed = job
    try:
        console, out = console_for(image, game), collections.Counter()
        before = console.m.steps
        for plan in plans(game, body, seed):
            got = one_run(console, game, body, plan, name)
            if got[0] == "refused":
                return f"{name}: the model refuses it: {got[1]}"
            out.update(got[1])
        out["steps"] = console.m.steps - before
        return out
    except (Differs, Fault, RuntimeError, ValueError, IndexError) as e:
        return f"{type(e).__name__}: {e}"


def held(image, game, data):
    """{a sequence's name less its file's extension: its bytes} for every
    chunk of every sequence file a level names that the disc's own archives
    hold, a name's bytes to be alike in every file that holds it"""
    settings, out = game_setup(game), {}
    names = [record.name for record in sound.sequences(data, settings["sequence_row"])[1]]
    archives = records.archives([Disc(image)], settings)
    for level in sound.levels(data, settings["level_short"]).values():
        archive = archives.get(level.short)
        if archive is None or level.bsq not in archive.files:
            continue
        for name, body in sound.chunks(archive.read(level.bsq), names).items():
            if out.setdefault(name[:-len(".SEQ")], body) != body:
                raise Differs(f"{name} is not the same bytes in every sequence file that holds it")
    return out


def by_hand(console, game):
    """the runs over the chunks made up: (what those that agree came to,
    how many the model refuses at the open, as the disc's open answers, and
    as they play, each where its chunk says the model is to, and how each of
    the rest differs, a refusal its chunk does not say among them)"""
    tally, refused, differ = collections.Counter(), collections.Counter(), []
    for name, body, made, refusal in sequencer.by_hand():
        for plan in made:
            try:
                got = one_run(console, game, body, plan, name)
            except sequencer.Refused as e:
                if refusal == "play":
                    refused["played"] += 1
                else:
                    differ.append(f"Refused: {name}: the model refuses as it plays a run it is to play: {e}")
                continue
            except (Differs, Fault, RuntimeError, ValueError, IndexError) as e:
                differ.append(f"{type(e).__name__}: {e}")
                continue
            if got[0] == "refused" and refusal == "open":
                refused["opened"] += 1
            elif got[0] == "refused":
                differ.append(f"Refused: {name}: the model refuses at the open a run it is to open: {got[1]}")
            elif refusal:
                differ.append(f"Differs: {name}: the model plays a run it is to refuse "
                              f"{'at the open' if refusal == 'open' else 'as it plays'}")
            else:
                tally.update(got[1])
    return tally, refused, differ


def hashes(console):
    """(the names of the table whose hash by the loader is not the model's,
    the names made up whose hash is not)"""
    return tuple([name for name in names if console.hash(name) != sound.seq_hash(name)]
                 for names in (dict.fromkeys(record.name for record in console.names), MADE_UP))


def report(tally):
    """what runs that agree came to"""
    return (f"agree in every call to the voices and every field of the record over {tally['runs']:,} runs and "
            f"{tally['blanks']:,} blanks: {tally['calls']:,} calls, {tally['keyed']:,} notes keyed, {tally['off']:,} "
            f"keyed off, {tally['ended']:,} sequences' voices keyed off, {tally['stops']:,} stops and "
            f"{tally['plays']:,} plays again, in {tally['steps']:,} instructions")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--game", choices=sorted(GAMES), required=True)
    ap.add_argument("--disc", nargs="+", help="the game's disc images (default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    ap.add_argument("--sequence", nargs="+", metavar="NAME", help="run these sequences alone, by their names")
    ap.add_argument("--seed", type=int, default=1)
    args = ap.parse_args(argv)
    env = GAMES[args.game]["env"]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    failed = 0
    for image in images:
        name, data = executable(Disc(image))
        try:
            console = console_for(image, args.game)
            chunks = held(image, args.game, data)
        except (Differs, RuntimeError) as e:
            print(f"{name}: {e}")
            failed += 1
            continue
        chosen = sorted(held for held in chunks if not args.sequence or held in args.sequence)
        jobs = [(image, args.game, held, chunks[held], args.seed + k) for k, held in enumerate(chosen)]
        total, differ = collections.Counter(), 0
        with ProcessPoolExecutor() as pool:
            for job, got in zip(jobs, pool.map(check, jobs)):
                if isinstance(got, str):
                    print(f"{name} {job[2]}: {got}")
                    differ += 1
                else:
                    total.update(got)
        print(f"{name}: {len(jobs) - differ} of its {len(jobs)} sequences {report(total)}", flush=True)
        before = console.m.steps
        tally, refused, apart = by_hand(console, args.game)
        tally["steps"] = console.m.steps - before
        for line in apart:
            print(f"{name}, by hand: {line}")
        print(f"{name}, by hand: {tally['runs']} runs over {len(list(sequencer.by_hand()))} chunks made up "
              f"{report(tally)}, the model refusing {refused['opened']} at the open as the disc's open answers and "
              f"{refused['played']} as they play" + (f"; {len(apart)} differ" if apart else ""), flush=True)
        wrong, made = hashes(console)
        names = sorted({record.name for record in console.names})
        print(f"{name}: the loader's hash is the model's for {len(names) - len(wrong)} of the table's {len(names)} "
              f"names and {len(MADE_UP) - len(made)} of {len(MADE_UP)} made up" +
              (f", not for {', '.join(map(repr, wrong + made))}" if wrong or made else ""), flush=True)
        failed += differ + len(apart) + bool(wrong) + bool(made)
    if failed:
        sys.exit(f"{failed} runs differ from the model or would not run")


if __name__ == "__main__":
    main()
