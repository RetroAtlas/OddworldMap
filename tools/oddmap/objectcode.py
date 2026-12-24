"""An object as a game's code links it, as text: the factory of its type of
record on a path with what makes the object, its table of virtual functions,
the tables of its own routines, each numbered as the code picks from it, and
where a routine stands in every overlay."""
import collections

from oddmap import flow
from oddmap.exe import JR_RA
from oddmap.listing import place, reach, stands, standing
from oddmap.objects import TYPES, kept_at, members, slots
from oddmap.schema import load_enum_labels
from oddmap.soundcalls import SLOTS

TRAP = 0x0000000D                   # a `break`, what a table names for a function its class leaves out


def holder(unit, addr):
    """the unit that holds an address, one or what it is loaded over, or None"""
    while unit is not None and not unit.img.holds(addr):
        unit = unit.under
    return unit


def bare(unit, addr):
    """whether the routine at an address does nothing but return"""
    return (unit.word(addr), unit.word(addr + 4)) == (JR_RA, 0)


def formed(unit, addr):
    """the shape of the routine at an address, or None where it does nothing
    or lies in no unit the code reaches"""
    held = holder(unit, addr)
    return held.shape(addr) if held and not bare(held, addr) else None


def entered(unit, addr):
    """a routine that a table of a unit names: its unit where that is
    another, its address, and its shape or what stands for one"""
    held = holder(unit, addr)
    if held is None:
        return f"{addr:#x}  in an overlay loaded beside it"
    what = "a trap" if held.word(addr) == TRAP else formed(held, addr) or "a bare return"
    return ("" if held is unit else f"{held.name} ") + f"{addr:#x}  {what}"


def slotted(unit, routines, names=SLOTS):
    """the routines of a table of virtual functions, each with how far into
    the table it is named and what an object has it for"""
    return [f"{f'+{12 + 8 * k}':>6}  {names[k] if k < len(names) else f'slot {k + 1}':<13}  {entered(unit, routine)}"
            for k, routine in enumerate(routines)]


def virtual(unit, addr):
    """the tables of virtual functions that lie at an address of a unit or
    name the routine that holds it, each with the unit's routines that store
    it, and its functions named where one stores it as an object's"""
    out, sought, kept = [], {addr, unit.entry(addr)}, kept_at(reach(unit))
    for at in sorted({addr, *unit.built}):
        routines = slots(unit, at)
        if routines and (at == addr or sought & set(routines)):
            storing = sorted(unit.builders(at))
            stored = {(offset, value) for entry in storing
                      for _base, offset, value, _width in unit.flow(entry).stores.values()}
            out += [f"{unit.name} {at:#x}, stored in {unit.name} by "
                    f"{', '.join(f'{entry:#x}' for entry in storing) or 'nothing'}",
                    *slotted(unit, routines, SLOTS if (kept, flow.lit(at)) in stored else ())]
    if not out:
        raise RuntimeError(f"no table of virtual functions of {unit.name} lies at {addr:#x} or names it")
    return out


def made(code, makers):
    """what makes each object a factory makes, as `Code.factory` finds it:
    the routine that stores the object's table, the type it stores, and the
    table"""
    labels, out = load_enum_labels(code.key, code.game)[0][TYPES[code.key]], []
    for held, maker in makers:
        kind = "storing no type itself" if maker.kind is None else f"of the type {labels.get(maker.kind, maker.kind)}"
        out += [f"made by {held.name} {maker.entry:#x}, {held.shape(maker.entry)}, {kind}, its table at "
                f"{maker.table:#x}", *slotted(held, slots(held, maker.table))]
    return out or ["it makes no object itself and calls no constructor"]


def picked(unit, start, stop):
    """{where in a run of an object's own routines the code picks one from by
    a number: (the number, where it loads the routine's address)}, an entry
    eight bytes with the address its second word"""
    named = range(start + 4, stop, 8)
    return {value[2] - 4: (flow.text(value[3][2]), site)
            for entry in {entry for addr in named for entry in unit.namers(addr)}
            for site, value in unit.flow(entry).loads.items()
            if value[:2] == ("tab", "w") and value[2] in named
            and value[3][:2] == ("op", "<<") and value[3][3] == flow.lit(3)}


def own(unit, addr):
    """the tables of an object's own routines that hold an address of a unit,
    or that name the routine that holds it or are picked from by it: each
    where it lies, its routines, and what `picked` tells of it or None. Tables
    stand end to end as one run of entries, so a run is cut at each entry the
    code picks from."""
    out, sought = [], {addr, unit.entry(addr)}
    for start, routines in members(unit).items():
        stop = start + 8 * len(routines)
        picks = picked(unit, start, stop)
        cuts = sorted({start, *picks})
        for at, end in zip(cuts, [*cuts[1:], stop]):
            held, pick = routines[(at - start) // 8:(end - start) // 8], picks.get(at)
            if addr in range(at, end) or sought & set(held) or pick and unit.entry(pick[1]) in sought:
                out.append((at, held, pick))
    if not out:
        raise RuntimeError(f"no table of an object's own routines of {unit.name} holds {addr:#x}, names it or is "
                           "picked from there")
    return out


def alike(code, unit, site):
    """{each unit that links the routine that picks from a table: where the
    table lies that it picks from at the same place}"""
    entry, out = unit.entry(site), {}
    for other, begins in standing(code, unit.shape(entry)):
        load = (begins + site - entry - other.img.load) >> 2
        out.update({other.name: addr - 4 for addr, held in other.named.items() if load in held})
    return out


def elsewhere(code, unit, routines, pick):
    """{which of a table of an object's own routines does nothing: the other
    overlays whose table of the same object has a routine there}. A table is
    of the same object where the same place of the same routine picks from
    it, or where more than half of the routines that do something stand in
    it, each as far on as the others."""
    mine, out = [formed(unit, routine) for routine in routines], collections.defaultdict(list)
    lies = alike(code, unit, pick[1]) if pick else {}
    for other in code.units.values():
        for start, held in members(other).items():
            theirs = {j: formed(other, routine) for j, routine in enumerate(held)}
            ahead = collections.Counter(j - i for i, shape in enumerate(mine) if shape
                                        for j, their in theirs.items() if their == shape)
            on, count = max(ahead.items(), key=lambda pair: pair[1], default=(0, 0))
            if lies.get(other.name) in range(start, start + 8 * len(held)):
                on, count = (lies[other.name] - start) // 8, len(mine)
            if 2 * count > sum(map(bool, mine)):
                for i, shape in enumerate(mine):
                    if not shape and theirs.get(i + on):
                        out[i].append(other.name)
    return out


def motions(code, unit, addr):
    """the tables of an object's own routines that an address of a unit asks
    for, a routine a line by the number the code picks it by, and of one that
    does nothing the overlays that have a routine there"""
    out = []
    for at, routines, pick in own(unit, addr):
        out.append(f"{unit.name} {at:#x}, {len(routines)} routines, " + (
            f"picked by {pick[0]} at {place(unit, pick[1])}" if pick else f"no pick from it found in {unit.name}"))
        there = elsewhere(code, unit, routines, pick)
        for k, routine in enumerate(routines):
            others = there.get(k, ())
            out.append(f"{k:>6}  {entered(unit, routine)}" + (f", a routine in {others[0]}" if others else "")
                       + (f" and {len(others) - 1} more" if others[1:] else ""))
    return out


def copies(code, unit, addr):
    """where the routine that holds an address stands, and which overlays
    loaded where its own is have none. A unit's first routine, which is cut
    with the data ahead of it, is taken to begin at the address."""
    begins = addr if unit.entry(addr) == unit.img.load else unit.entry(addr)
    shape = unit.shape(begins)
    places = standing(code, shape, (unit, begins))
    having = {held.name for held, _entry in places}
    lacking = [name for name, held in code.units.items() if held.img.load == unit.img.load and name not in having]
    return stands(shape, places) + (f", and in none of {', '.join(lacking)}" if lacking else "")
