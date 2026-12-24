"""A game's code as text, a line an instruction: the routine that holds an
address or that a shape names, its calls with what each is handed, the
instructions a pattern finds, what reaches an address, and the words that lie
at one.

A line says where the instruction lies and how far into its routine, the
instruction, and, where it completes an address, the address, with the text
that lies there where it builds the address whole and text does. A place is
named by the shape of its routine and how far into it the place lies, so what
many overlays link is told once where it reads the same, with how many more
places hold it."""
import re
import struct

from oddmap import flow, mips
from oddmap.objects import Linked, kept_at, makers

TEXT = re.compile(rb"[ -~]{4,}\0")
SIZES = {"words": (4, "I"), "halves": (2, "h"), "bytes": (1, "B")}
ROW = 16


class Code(Linked):
    """a game's code read with none of its objects named, the naming being
    most of the time a whole reading takes"""
    def _name(self):
        pass

    def unit(self, name, *addresses):
        """the unit of a name, which is to hold each address"""
        if name not in self.units:
            raise RuntimeError(f"there is no unit {name}, only {', '.join(self.units)}")
        img = self.units[name].img
        for addr in addresses:
            if not img.holds(addr):
                raise RuntimeError(f"{name} lies from {img.load:#x} to {img.end:#x}, which leaves {addr:#x} out")
        return self.units[name]

    def seers(self, unit, addr):
        """the units in which an address of a unit can be that unit's: every
        one for the executable's, and for an overlay's the executable, whose
        tables name routines of whichever overlay is loaded, and those of the
        paths that load it, less any overlay that holds the address itself"""
        beside = {name for names in self.paths.values() if unit.name in names for name in names}
        return [other for name, other in self.units.items() if other in (unit, self.exe)
                or (unit is self.exe or name in beside) and not other.img.holds(addr)]

    def factory(self, short, path, kind):
        """(the unit, the address) of the factory of a type of record on a
        path, the type by its name or its number, and what makes the objects
        it makes, a unit and a maker each"""
        if (short, path) not in self.factories:
            raise RuntimeError(f"there is no path {short} {path} that loads an overlay")
        unit, table = self.factories[short, path]
        numbers = [k for k in range(len(table)) if kind in (str(k), self.kinds.get(k))]
        if not numbers:
            raise RuntimeError(f"there is no type of record {kind}, only {', '.join(self.kinds.values())}")
        if numbers[1:]:
            raise RuntimeError(f"{kind} is a name of the types {', '.join(map(str, numbers))}: ask by the number")
        kept, factory = kept_at(reach(unit)), table[numbers[0]]
        self.makers = {held.name: [maker for maker in makers(held, kept) if left(held, maker, kept)]
                       for held in reach(unit)}
        return unit, factory, self._made(unit, factory, set(table))


def reach(unit):
    """a unit and each it is loaded over, whose code its own can call"""
    return [unit, *(reach(unit.under) if unit.under is not None else ())]


def left(unit, maker, kept):
    """whether the table a maker stores is the one it leaves in its object,
    and no table of a class that the object's is built on"""
    into = {}
    for _site, (base, offset, value, _width) in sorted(unit.flow(maker.entry).stores.items()):
        if offset == kept:
            into[base] = value
    return any(value == flow.lit(maker.table) and (base == ("arg", 0)) == maker.own for base, value in into.items())


def routine(unit, addr):
    """where the routine that holds an address begins, and the place past it"""
    entry = unit.entry(addr)
    return entry, unit.end(entry) + 8


def routines(unit):
    """where each routine of a unit begins, but for the data past the last
    return, which is none"""
    return [unit.address(i) for i in unit.starts if unit.returns and i <= unit.returns[-1]]


def place(unit, addr):
    """an address as the shape of the routine that holds it and how far into
    it the address lies, or in data past the last return as no place"""
    entry = unit.entry(addr)
    if not unit.returns or entry > unit.address(unit.returns[-1]):
        return "in no routine"
    return f"{unit.shape(entry)}@{addr - entry}"


def quoted(unit, addr):
    """the text that lies at an address, or none"""
    while unit is not None and not unit.img.holds(addr):
        unit = unit.under
    found = unit and TEXT.match(unit.img.data, unit.img.offset(addr))
    return f'"{found.group()[:-1].decode()}"' if found else None


def notes(unit):
    """{an instruction's index: the address it completes, and the text there}"""
    out = {i: f"  ; {addr:#x}" for addr, held in unit.named.items() for i in held}
    for addr, held in unit.built.items():
        text = quoted(unit, addr)
        out.update(dict.fromkeys(held, f"  ; {addr:#x}" + (f" {text}" if text else "")))
    return out


def head(unit, start, stop):
    """what a listing opens with: where it runs and how long, and for a whole
    routine its shape"""
    whole = start in routines(unit) and stop == unit.end(start) + 8
    return f"{unit.name} {start:#x} to {stop:#x}, {(stop - start) // 4} words" + (
        f", {unit.shape(start)}" if whole else "")


def lines(unit, start, stop, asked=(), begins=0):
    """the instructions from one address up to another, `>` before one that
    another of them branches to and `*` before one asked for, each with how
    far it lies into its routine, or into one said to begin past there"""
    noted, read = notes(unit), [(at, *mips.dis(unit.word(at), at)) for at in range(start, stop, 4)]
    aims = {to for at, _text, to in read if unit.word(at) >> 26 != 3}
    return [f"{at:#x} {f'+{at - max(begins, unit.entry(at))}':>6} {'*' if at in asked else '>' if at in aims else ' '} "
            f"{text}{noted.get((at - unit.img.load) >> 2, '')}" for at, text, _to in read]


def handed(unit, state):
    """the arguments of a call made in a state as far as the pass has them:
    of the first four each it has, and of the words at the foot of the frame
    those up to the first it has not or that is stored in parts"""
    def named(value):
        text = quoted(unit, value[1]) if value[0] == "lit" else None
        return text and f"{value[1]:#x} {text}"

    said, sp, parts = [], state.get(flow.SP), {delta & ~3 for delta in state.slots if delta & 3}
    for k in range(max(4, -sp[1] // 4 if sp[0] == "sp" else 0)):
        text = "computed" if k > 3 and sp[1] + 4 * k in parts else flow.text(flow.argument(state, k), named)
        if text != "computed":
            said.append(f"{f'a{k}' if k < 4 else f'{4 * k}(sp)'} = {text}")
        elif k > 3:
            break
    return ", ".join(said)


def calls(unit, start, asked=()):
    """the calls of the routine that begins at an address, each with what it
    is handed, and bare where the pass over the routine never comes to it"""
    made, stop, out = unit.flow(start).calls, unit.end(start) + 8, []
    for line, at in zip(lines(unit, start, stop, asked, start), range(start, stop, 4)):
        w = unit.word(at)
        if w >> 26 == 3 or not w >> 26 and w & 63 == 9:
            out.append(f"{line}  ({handed(unit, made[at][1])})" if at in made else line)
    return out


def told(found):
    """instructions, each a unit, an address and what is said there, a line
    for those that lie at one place of a routine and are said to be the same"""
    held = {}
    for unit, at, text in found:
        held.setdefault((place(unit, at), text), []).append(f"{unit.name} {at:#x}")
    return [f"{where[0]}  {name}  {text}" + (f"  and {len(where) - 1} more" if where[1:] else "")
            for (name, text), where in held.items()]


def find(units, pattern):
    """the instructions a regular expression finds in what a listing says"""
    found, seen = [], {}
    for unit in units:
        noted = notes(unit)
        for i, w in enumerate(unit.words):
            placed = i in noted or 0 < w >> 26 < 8
            if placed or w not in seen:
                text = mips.dis(w, unit.address(i))[0] + noted.get(i, "")
                text = text if pattern.search(text) else None
                if not placed:
                    seen[w] = text
            else:
                text = seen[w]
            if text:
                found.append((unit, unit.address(i), text))
    return told(found)


def reaches(code, unit, addr):
    """what reaches an address of a unit: the paths whose table names it the
    factory of a type of record, the words that hold it, a line a unit, and
    every instruction that calls it, jumps to it, completes it or, in the
    unit itself, branches to it"""
    made, held, found = {}, [], []
    for path, (holder, table) in code.factories.items():
        kinds = [code.kinds.get(k, str(k)) for k, factory in enumerate(table) if factory == addr]
        if holder is unit and kinds:
            made.setdefault(", ".join(kinds), []).append(" ".join(map(str, path)))
    for other in code.seers(unit, addr):
        goes = range(1, 8) if other is unit else (2, 3)
        words = [f"{other.address(i):#x}" for i, w in enumerate(other.words) if w == addr]
        if words:
            held.append(f"{other.name} holds it at {', '.join(words)}")
        completed = other.built.get(addr, set()) | other.named.get(addr, set())
        noted = notes(other) if completed else {}
        for i in sorted(completed.union(i for i, w in enumerate(other.words)
                                        if w >> 26 in goes and mips.dis(w, other.address(i))[1] == addr)):
            found.append((other, other.address(i), mips.dis(other.words[i], other.address(i))[0] + noted.get(i, "")))
    return [f"the factory of {kinds} on {', '.join(paths)}" for kinds, paths in made.items()] + held + told(found)


def stands(shape, places):
    """where a routine of a shape stands, as `standing` tells it"""
    return f"{shape} stands at {', '.join(f'{unit.name} {entry:#x}' for unit, entry in places)}"


def standing(code, shape, *known):
    """each unit that links a routine of a shape, with where it begins
    there. A unit's first routine, which is cut with the data ahead of it, is
    told by its last words, as many as the routine has in another unit, but
    for one of two words, a bare return's or alike, which any can end on, and
    where it is known to begin, a unit and an address, at that."""
    size = next((unit.end(entry) + 8 - entry for unit in code.units.values() for entry in routines(unit)
                 if unit.shape(entry) == shape), None)
    if size is None:
        raise RuntimeError(f"no unit links a routine of the shape {shape}")
    out = []
    for unit in code.units.values():
        begun = {*routines(unit), *(entry for held, entry in known if held is unit)}
        if begun and size > 8:
            begun.add(max(unit.img.load, unit.end(unit.img.load) + 8 - size))
        out += [(unit, entry) for entry in sorted(begun) if unit.shape(entry) == shape]
    return out


def values(unit, addr, count, kind):
    """the words, halves or bytes from an address on, a row of sixteen bytes
    a line, a number in decimal where it is a small one"""
    size, code = SIZES[kind]
    held = struct.unpack_from(f"<{count}{code}", unit.img.data, unit.img.offset(addr))
    said = [flow.text(flow.lit(n)) if size == 4 else str(n) for n in held]
    wide = ROW // size
    return [f"{addr + k * size:#x}  {' '.join(said[k:k + wide])}" for k in range(0, count, wide)]
