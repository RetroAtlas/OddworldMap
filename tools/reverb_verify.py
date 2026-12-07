#!/usr/bin/env python3
"""Run a disc's own set-up of the SPU's reverb beside the model of it: the
start of the game's sound and the loader of a level's banks, found in the
executable by their shape and run whole in tools/oddmap/r3000.py's
interpreter, comparing after each call they make of the reverb's routines
what the SPU's registers hold with what the model says they hold: the
preset of the mode the start sets, as tools/oddmap/reverbcode.py reads it
off the executable's table, the depth a level's record names, written as
voice.depth has it, the reverb turned off and on, and its work area cleared.

    python3 tools/reverb_verify.py --game AO
    python3 tools/reverb_verify.py --game AE --disc <disc 1> <disc 2> --unrun

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE. Each disc runs
the level records whose banks its own archives hold, and a record whose bank
no disc holds is refused. The SPU's registers are a page of the machine's
RAM, as tools/voice_verify.py lays one out, the library's voices are set up
by its own routine and the control register stands as the library's
initialisation of the SPU leaves it. The start and the loader run as the
disc's code, every call they make but the reverb's answered with nothing,
and the clearing's transfers to the SPU's memory answered, each recorded
with what it is handed. The preset the start sets is held to the published
Studio Large. For each level record the start runs, then the bank the
loader keeps and the level's own are opened as the game's loader opens
them, so that the guard on the work area sees what the game's own allocator
handed out, then the loader runs, handed the level's list of banks and its
depth as the level change reads them off the level's record, and runs again
on the same list, which it is to skip. Then on one machine the loader runs
level after level, every pair of levels that share a bank, a sequence file
or a name among the changes, and is to reload at every change of level, each
record naming a list of its own; the type runs after a depth that is not
none; and the depth runs at every word a side.

The disc's code is what answers here: the model is right as far as the two
agree, and the first thing they differ on is named with its level and call.
"""
import argparse
import collections
import functools
import itertools
import os
import struct
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import voice_verify  # noqa: E402
from oddmap import published, reverbcode, sound, voice  # noqa: E402
from oddmap.disc import Disc  # noqa: E402
from oddmap.exe import A0, Image, calls, end, executable  # noqa: E402
from oddmap.fixed import s16  # noqa: E402
from oddmap.games import GAMES, game_setup  # noqa: E402
from oddmap.r3000 import RAM, RUN, SIZE, Fault, signed  # noqa: E402
from oddmap.voicecode import SPU  # noqa: E402
from voice_verify import OTHERS, PAGE, UNSET, Differs  # noqa: E402

# where the SPU's registers hold the reverb's output volume, its work area's start, the control register and the
# first of the reverb's 32
EVOL, ESA, CONTROL, REGISTERS = 0x184, 0x1A2, 0x1AA, 0x1C0
WIDTH = 0x200                       # the SPU's registers, in bytes
ON = 0x80                           # the control register's bit that turns the reverb on
STARTED = 0xC000                    # the control register as the library's initialisation of the SPU leaves it
END = reverbcode.SPAN * 8           # the end of the SPU's memory, in bytes
WRITE, ADDRESS, SEND = 1, 2, 3      # what the transfer is handed first: a write, its address, its bytes
WORDS = 0x10000                     # the words of sixteen bits the depth is run at
# the routines of the reverb the start and the loader call, with the arguments each takes
TAKES = {"depth": 2, "type": 1, "on": 0, "off": 0, "clear": 1}
NAMED = {EVOL: "the reverb's output volume on the left", EVOL + 2: "the reverb's output volume on the right",
         ESA: "the work area's start", CONTROL: "the control register"}
# the routines the model stands for
MODELLED = ("depth", "type", "on", "off", "clear", "parameters", "writer", "enable", "guard")
Seen = collections.namedtuple("Seen", "calls pages page sent")
Tally = collections.namedtuple("Tally", "transfers bytes spare")


class Reverb:
    """a disc's reverb in a console of tools/voice_verify.py: its start of
    the game's sound and its loader of a level's banks run whole as the
    disc's code, every call they make but the reverb's answered with
    nothing, and the clearing's transfers answered, each recorded with what
    it is handed, the bytes of a write's by how many of them are not none"""
    def __init__(self, console, exe, found):
        self.console, self.exe, self.found = console, exe, found
        self.named = {getattr(found, name): name for name in TAKES}
        self.others = {routine: {target for _, target in calls(exe, routine)} - set(self.named)
                       for routine in (found.start, found.loader)}

    def page(self):
        """the SPU's registers, a half each"""
        return struct.unpack_from(f"<{WIDTH // 2}H", self.console.m.mem, PAGE - RAM)

    def reset(self):
        """the SPU's registers unset, but the control register as the
        library's initialisation of the SPU leaves it"""
        m = self.console.m
        m.mem[PAGE - RAM:PAGE - RAM + WIDTH] = struct.pack("<H", UNSET) * (WIDTH // 2)
        m.w16(PAGE + CONTROL, STARTED)

    def walk(self, routine, *args):
        """the start or the loader run whole: the calls it made of the
        reverb's routines, in their order, the SPU's registers after each,
        the registers after it and the clearing's transfers"""
        made, pages, sent = [], [], []

        def entered(name):
            def stub(m):
                pages.append(self.page())
                made.append((name, *(signed(m.r[A0 + at]) for at in range(TAKES[name]))))
                return RUN
            return stub

        def transferred(m):
            mode, at, size = m.r[A0], m.r[A0 + 1], m.r[A0 + 2]
            if mode == SEND:
                if not RAM <= at <= at + size <= RAM + SIZE:
                    raise Fault(f"a transfer of {size} bytes from {at:#x}, which lie outside RAM")
                at, size = size, size - m.mem[at - RAM:at - RAM + size].count(0)
            sent.append((mode, at, size))
            return 0

        stubs = {target: lambda m: 0 for target in self.others[routine]}
        stubs.update({target: entered(name) for target, name in self.named.items()})
        stubs.update({self.found.transfer: transferred, self.found.wait: lambda m: 1})
        self.console.call(routine, *args, stubs=stubs)
        return Seen(made, pages[1:] + [self.page()] * bool(made), self.page(), sent)

    def call(self, name, *args):
        """a routine of the reverb's called by itself"""
        self.console.call(getattr(self.found, name), *args, stubs={})


def register(at):
    """a half of the SPU's registers, by what it holds or by the published
    name of the reverb's register"""
    if SPU + at in published.REGISTERS:
        return f"the register {published.REGISTERS[SPU + at]}"
    return NAMED.get(at) or f"the SPU's register {SPU + at:X}h"


def pinned(where, preset):
    """the preset the start sets held to the published Studio Large, its
    32 words and the size of its work area"""
    for at, (disc, ours) in enumerate(zip(preset.registers, published.STUDIO_LARGE.registers)):
        if disc != ours:
            raise Differs(f"{where}, the preset of mode {preset.mode}: {register(REGISTERS + 2 * at)}: the disc's "
                          f"{disc:04X}, the published Studio Large's {ours:04X}")
    if END - preset.start * 8 != published.STUDIO_LARGE.size:
        raise Differs(f"{where}, the preset of mode {preset.mode}: a work area of {END - preset.start * 8:#x} bytes, "
                      f"the published Studio Large's of {published.STUDIO_LARGE.size:#x}")


def said(call):
    """a call of the reverb's routines, as a line names it"""
    return f"{call[0]}({', '.join(map(str, call[1:]))})"


def holds(page, call, preset):
    """what the SPU's registers hold after a call of the reverb's routines,
    as the model has it: a depth writes each side's output volume, the type
    writes the preset's registers and its work area's start and leaves the
    output volume at none, the turning on and off set and clear the
    control register's bit, and the clearing writes none of them"""
    page = list(page)
    name, *args = call
    if name == "depth":
        page[EVOL // 2:EVOL // 2 + 2] = map(voice.depth, args)
    elif name == "type":
        page[EVOL // 2:EVOL // 2 + 2] = 0, 0
        page[REGISTERS // 2:REGISTERS // 2 + len(preset.registers)] = preset.registers
        page[ESA // 2] = preset.start
    elif name == "on":
        page[CONTROL // 2] |= ON
    elif name == "off":
        page[CONTROL // 2] &= ~ON
    return tuple(page)


def started(preset):
    """the calls the start makes of the reverb's routines: the depth at
    none, the type at the preset's mode and the reverb on"""
    return [("depth", 0, 0), ("type", preset.mode), ("on",)]


def loading(preset, depth):
    """the calls the loader makes of the reverb's routines for a level of
    a depth: the reverb off, the depth at none, the work area of the
    preset's mode cleared, the level's depth, by its low sixteen bits, and
    the reverb on"""
    return [("off",), ("depth", 0, 0), ("clear", preset.mode), ("depth", s16(depth), s16(depth)), ("on",)]


def compare(where, seen, page, want, preset):
    """the calls a run made of the reverb's routines and the SPU's
    registers after each, held to the calls the model has it make, from the
    registers given: the registers after the last"""
    for at, ours in enumerate(want):
        if at == len(seen.calls):
            raise Differs(f"{where}: call {at + 1}: the disc's none, the model's {said(ours)}")
        if seen.calls[at] != ours:
            raise Differs(f"{where}: call {at + 1}: the disc's {said(seen.calls[at])}, the model's {said(ours)}")
        page = holds(page, ours, preset)
        alike(f"{where}, after {said(ours)}", seen.pages[at], page)
    if len(seen.calls) > len(want):
        raise Differs(f"{where}: call {len(want) + 1}: the disc's {said(seen.calls[len(want)])}, the model's none")
    alike(f"{where}, at its end", seen.page, page)
    return page


def alike(where, disc, ours):
    """the SPU's registers held to the model's, the first that differs named"""
    if disc != ours:
        half = next(at for at, (theirs, mine) in enumerate(zip(disc, ours)) if theirs != mine)
        raise Differs(f"{where}: {register(2 * half)}: the disc's {disc[half]:04X}, the model's {ours[half]:04X}")


def cleared(where, sent, preset):
    """the clearing's transfers held to the work area cleared: in rounds of
    an address, a write and its bytes, from the work area's start to the end
    of the SPU's memory, every byte of them none: (how many rounds, how many
    bytes)"""
    first = at = preset.start * 8
    if not sent:
        raise Differs(f"{where}: the clearing sends nothing, where the model clears the work area")
    for place in range(0, len(sent), 3):
        rounded = sent[place:place + 3]
        if [mode for mode, _, _ in rounded] != [ADDRESS, WRITE, SEND]:
            raise Differs(f"{where}: the clearing's transfer {place // 3 + 1} is handed {rounded}, where the model's "
                          "is an address, a write and its bytes")
        if rounded[0][1] != at:
            raise Differs(f"{where}: the clearing's transfer {place // 3 + 1} sends to {rounded[0][1]:X}h, where the "
                          f"model's work area goes on at {at:X}h")
        if rounded[2][2]:
            raise Differs(f"{where}: the clearing's transfer {place // 3 + 1} sends bytes that are not none, "
                          f"{rounded[2][2]:,} of its {rounded[2][1]:,}")
        at += rounded[2][1]
    if at != END:
        raise Differs(f"{where}: the clearing's transfers end at {at:X}h, where the model's work area ends at {END:X}h")
    return len(sent) // 3, at - first


def level(reverb, preset, banks, bank, listed, depth, where):
    """a level's run: the start from the SPU's registers as its
    initialisation leaves them, the bank the loader keeps and the level's
    opened, the loader handed the level's list and depth, and the loader
    again on the same list, each held to the model"""
    console = reverb.console
    console.fresh()
    reverb.reset()
    page = reverb.page()
    page = compare(f"{where}, the start", reverb.walk(reverb.found.start), page, started(preset), preset)
    numbers = [console.open(*banks[stem]) for stem in (OTHERS, bank)]
    alike(f"{where}, the banks opened", reverb.page(), page)
    seen = reverb.walk(reverb.found.loader, listed, depth)
    page = compare(f"{where}, the loader", seen, page, loading(preset, depth), preset)
    transfers, length = cleared(f"{where}, the loader", seen.sent, preset)
    compare(f"{where}, the loader again", reverb.walk(reverb.found.loader, listed, depth), page, [], preset)
    ends = max(console.first[number] + (sum(console.sizes[number]) >> 3) for number in numbers)
    return Tally(transfers, length, preset.start - ends)


def visits(levels, places):
    """the order of the levels a run of changes visits: each after the one
    before it, then of each two that share a bank, a sequence file or a
    name, the second after the first, no level visited twice running"""
    order = list(places)
    for first, second in itertools.combinations(places, 2):
        one, other = levels[first], levels[second]
        if one.vh == other.vh or one.bsq == other.bsq or one.short == other.short:
            order += [first, second][order[-1] == first:]
    return order


def changes(reverb, preset, levels, lists, places, where):
    """level after level on one machine: the start and the loader handed
    each level's list and depth in the order `visits` gives, each held to
    the model, which has every change of level reload the reverb, each
    record naming a list of its own: how many changes of level"""
    reverb.console.fresh()
    reverb.reset()
    page = reverb.page()
    page = compare(f"{where}, the start before the changes of level", reverb.walk(reverb.found.start), page,
                   started(preset), preset)
    order = visits(levels, places)
    for before, place in zip([None, *order], order):
        record = levels[place]
        here = f"{where}, the loader for {record.short} {record.vh[:-3]}"
        if before is not None:
            here += f" after {levels[before].short} {levels[before].vh[:-3]}"
        seen = reverb.walk(reverb.found.loader, lists[place], record.reverb)
        page = compare(here, seen, page, loading(preset, record.reverb), preset)
        cleared(here, seen.sent, preset)
    return len(order) - 1


def typed(reverb, preset, where):
    """the depth called by itself at two sides that are not none and then
    the type at the preset's mode, each held to the model"""
    reverb.console.fresh()
    reverb.reset()
    page = reverb.page()
    for call in (("depth", 16, 32), ("type", preset.mode)):
        reverb.call(*call)
        page = holds(page, call, preset)
        alike(f"{where}, {said(call)} by itself", reverb.page(), page)


def swept(reverb, preset, where):
    """the depth run at every word a side, what lies above each side's
    sixteenth bit the other's word, each held to the model"""
    for word in range(WORDS):
        left, right = word | (~word & 0xFFFF) << 16, ~word & 0xFFFF | word << 16
        want = holds(reverb.page(), ("depth", left, right), preset)
        reverb.call("depth", left, right)
        alike(f"{where}, the depth at {left:#x} and {right:#x}", reverb.page(), want)


@functools.lru_cache(maxsize=None)
def opened(image, game_key):
    """a disc's reverb in a machine: (its executable's name, the reverb, the
    preset the start sets, the level records, the list of banks each
    names by its address, every bank of the disc's archives)"""
    console, _, _, banks, *_ = voice_verify.opened(image, game_key)
    name, data = executable(Disc(image))
    exe = Image(data)
    found = reverbcode.code(exe, console.code)
    levels = sound.levels(data, game_setup(game_key)["level_short"])
    lists = {place: sound.LEVEL.unpack_from(data, exe.offset(record))[0]
             for place, record in sound.records(data).items() if place in levels}
    return name, Reverb(console, exe, found), reverbcode.preset(exe, found), levels, lists, banks


def reached(disc, exe, found, ran, listed):
    """a disc's line on what its runs reached of the routines the model
    stands for, and the lines of the instructions they did not"""
    lines, total, run_ = [], 0, 0
    for name in MODELLED:
        start = getattr(found, name)
        body = range(start, end(exe, start) + 8, 4)
        unrun = [addr for addr in body if addr not in ran]
        total, run_ = total + len(body), run_ + len(body) - len(unrun)
        spans = [addr for addr in unrun if addr - 4 not in unrun]
        ends = [addr for addr in unrun if addr + 4 not in unrun]
        lines += [f"   {name} {start:#x}: " + ", ".join(f"{first:#x}" + (f" to {last:#x}" if last != first else "")
                                                   for first, last in zip(spans, ends))] if unrun else []
    return [f"{disc}: the runs reach {run_:,} of the {total:,} instructions of the {len(MODELLED)} routines the model "
            "stands for"] + lines * listed


def check(image, game_key, places, unrun):
    """a disc's runs over the level records given: the lines of its report,
    and how many of them differ"""
    name, reverb, preset, levels, lists, banks = opened(image, game_key)
    lines, failed = [], 0
    try:
        pinned(name, preset)
        lines.append(f"{name}: the start sets the reverb's type to {preset.mode}, whose row is the published Studio "
                     f"Large word for word and whose work area, from {preset.start * 8:X}h, is its published "
                     f"{END - preset.start * 8:,} bytes")
    except Differs as e:
        lines.append(str(e))
        failed += 1
    for place in places:
        record = levels[place]
        where = f"{name} {record.short} {record.vh[:-3]}"
        try:
            got = level(reverb, preset, banks, record.vh[:-3], lists[place], record.reverb, where)
        except (Differs, Fault, RuntimeError, ValueError) as e:
            lines.append(str(e))
            failed += 1
            continue
        lines.append(f"{where} at a depth of {record.reverb}: the start and the loader set the reverb up as the model "
                     f"has it, the output volume {voice.depth(record.reverb):04X}h a side and the work area cleared in "
                     f"{got.transfers} transfers of {got.bytes:,} bytes of none, and the loader run again on the same "
                     f"list touches nothing; the banks end {got.spare:,} eights of bytes under the work area")
    try:
        moved = changes(reverb, preset, levels, lists, places, name)
        lines.append(f"{name}: the loader run level after level on one machine makes {moved} changes of level, every "
                     "two levels that share a bank, a sequence file or a name among them, and at every one, each "
                     "record naming a list of its own, it turns the reverb off, clears its work area and writes the "
                     "level's depth, as the model has it")
    except (Differs, Fault, RuntimeError, ValueError) as e:
        lines.append(str(e))
        failed += 1
    try:
        typed(reverb, preset, name)
        lines.append(f"{name}: the type after a depth that is not none leaves the output volume at none, as the model "
                     "has it")
    except (Differs, Fault) as e:
        lines.append(str(e))
        failed += 1
    try:
        reverb.console.fresh()
        reverb.reset()
        swept(reverb, preset, name)
        lines.append(f"{name}: the depth writes both sides as the model has it at each of {WORDS:,} words a side")
    except (Differs, Fault) as e:
        lines.append(str(e))
        failed += 1
    lines += reached(name, reverb.exe, reverb.found, frozenset(reverb.console.m.code), unrun)
    return lines, failed


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--game", choices=sorted(GAMES), required=True)
    ap.add_argument("--disc", nargs="+", help="the game's disc images (default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    ap.add_argument("--unrun", action="store_true", help="list the instructions the runs did not reach")
    args = ap.parse_args(argv)
    env = GAMES[args.game]["env"]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    found, failed, named, kept = [], 0, set(), set()
    for image in images:
        try:
            name, _, _, levels, _, banks = opened(image, args.game)
        except (RuntimeError, ValueError) as e:
            print(f"{executable(Disc(image))[0]}: {e}")
            failed += 1
            continue
        if OTHERS not in banks:
            sys.exit(f"{name}: no bank {OTHERS} in the disc's archives")
        found.append((image, sorted(place for place, level in levels.items() if level.vh[:-3] in banks)))
        named |= {level.vh[:-3] for level in levels.values()}
        kept |= set(banks)
    if named - kept:
        sys.exit(f"no bank {', '.join(sorted(named - kept))} in the archives of the discs given")
    for image, places in found:
        lines, differ = check(image, args.game, places, args.unrun)
        print("\n".join(lines))
        failed += differ
    if failed:
        sys.exit(f"{failed} lines differ from the model or would not run")


if __name__ == "__main__":
    main()
