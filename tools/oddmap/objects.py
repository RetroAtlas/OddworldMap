"""The objects a game's code links, as far as the code tells them. A table of
virtual functions is a word of nothing twice and then pairs of a small word
and a routine's address; a routine that stores one into an object, at the
place every object keeps its table, makes that object, and stores the
object's type at its start; a path's table of factories names, for each type
of record, the routine that builds the record's object; and a table of an
object's own routines is a run of pairs of the word that marks a routine of
its class and the routine's address.

An object goes by the names the decomp has for it: a record's type by its
name, and where no path's factory builds it the type its maker stores, by
the decomp's word for that type, a type of none naming nothing."""
import bisect
import collections
import hashlib
import re
import struct

from oddmap import flow, records
from oddmap.exe import JR_RA, Image, executable, one, path_overlays
from oddmap.games import game_setup
from oddmap.schema import load_enum_labels

MEMBER = 0xFFFF0000                 # the word before each routine in a table of an object's own
RAM = range(0x80010000, 0x80200000)
OPENS = 0x27BD8000 >> 15            # an instruction that opens a frame, less the frame's size
TYPES = {"AO": "Types", "AE": "AETypes"}    # the decomp's enum of the types an object stores

Maker = collections.namedtuple("Maker", "entry table kind own")


def linking(words):
    """what linking leaves in a run of code, word by word: (the address a
    word names, None where it names none, whether it builds that address
    whole, the word with what linking moves masked). A `lui` gives a
    register the upper half of an address, and an instruction through that
    register completes it, building it whole or loading or storing there;
    masked are both halves and the target of a jump or a call."""
    out, high, called, returned = [], {}, False, False
    for w in words:
        op, rs, rt, rd = w >> 26, w >> 21 & 31, w >> 16 & 31, w >> 11 & 31
        after, called = called, op == 3 or (op == 0 and w & 63 == 9)
        ended, returned = returned, w == JR_RA
        addr = None
        if op in (2, 3):
            w &= 0xFC000000
        elif op == 15:
            high.pop(rt, None)
            if 0x8001 <= w & 0xFFFF <= 0x8020:
                high[rt] = (w & 0xFFFF) << 16
                w &= 0xFFFF0000
        elif op == 0:
            if rd in high and not (w & 63 == 33 and rd in (rs, rt)):
                del high[rd]
        elif op in (9, 13) or 32 <= op <= 46:
            if rs in high:
                addr = (high[rs] + (w & 0xFFFF if op == 13 else flow.signed(w & 0xFFFF, 16))) & flow.M32
                w &= 0xFFFF0000
            if op < 40:
                high.pop(rt, None)
        elif 8 <= op <= 14:
            high.pop(rt, None)
        if after:
            for reg in flow.SCRATCH:
                high.pop(reg, None)
        if ended:
            high.clear()
        out.append((addr, op in (9, 13), w))
    return out


class Unit:
    """an image of code with what a reader of its routines asks first: where
    each begins and returns, the calls each makes, who calls what, and the
    addresses each names. Over another, an overlay over what it is loaded
    beside, it reads as one address space with it. A routine begins past
    the return of the one before it and the words of nothing after that,
    where a call that opens a frame lands, or where it is told one does."""
    def __init__(self, name, img, under=None, begun=()):
        self.name, self.img, self.under = name, img, under
        count = (len(img.data) - img.head) // 4
        self.words = words = struct.unpack_from(f"<{count}I", img.data, img.head)
        starts, returns, called = {0} | {(addr - img.load) >> 2 for addr in begun if img.holds(addr)}, [], []
        self.built, self.named, self.masked = collections.defaultdict(set), collections.defaultdict(set), []
        for i, (w, (addr, whole, masked)) in enumerate(zip(words, linking(words))):
            self.masked.append(masked)
            if addr is not None:
                (self.built if whole else self.named)[addr].add(i)
            if w == JR_RA:
                returns.append(i)
                starts.add(_past(words, i))
            elif w >> 26 == 3:
                target = img.load & 0xF0000000 | (w & 0x3FFFFFF) << 2
                called.append((i, target))
                if img.holds(target) and img.word(target) >> 15 == OPENS:
                    starts.add((target - img.load) >> 2)
        self.starts, self.returns = sorted(starts - {count}), returns
        self.calls, self.callers = collections.defaultdict(list), collections.defaultdict(list)
        for i, target in called:
            entry = self.entry(self.address(i))
            self.calls[entry].append((self.address(i), target))
            self.callers[target].append((entry, self.address(i)))
        self.flows = {}

    def address(self, index):
        return self.img.load + 4 * index

    def holds(self, addr):
        return self.img.holds(addr) or (self.under is not None and self.under.holds(addr))

    def word(self, addr):
        return self.img.word(addr) if self.img.holds(addr) else self.under.word(addr)

    def entry(self, addr):
        """where the routine holding an address begins"""
        return self.address(self.starts[bisect.bisect_right(self.starts, (addr - self.img.load) >> 2) - 1])

    def end(self, entry):
        """the address of the return of the routine at entry"""
        at = bisect.bisect_left(self.returns, (entry - self.img.load) >> 2)
        if at == len(self.returns):
            raise RuntimeError(f"{self.name}: the routine at {entry:#x} does not return")
        return self.address(self.returns[at])

    def flow(self, entry):
        """the pass over the routine at entry, made once"""
        if entry not in self.flows:
            self.flows[entry] = flow.run(self, entry, self.end(entry))
        return self.flows[entry]

    def kept(self, target):
        """what the routine at target stores through the address it is handed
        first, as (offset, value) in its own arguments in the order it stores
        them, where it makes no call and stores nowhere else off its frame,
        and takes one path or is the engine's quotient of two 16.16 numbers,
        its second argument by its third; or None"""
        unit = self
        while unit is not None and not unit.img.holds(target):
            unit = unit.under
        if unit is None or unit.calls.get(target):
            return None
        try:
            made = unit.flow(target)
        except RuntimeError:
            return None
        if made.calls or any(base != ("arg", 0) for base, _offset, _value, _width in made.stores.values()):
            return None
        if quotient(unit, made):
            return [(0, ("op", "/.", ("arg", 1), ("arg", 2)))]
        if any(len(leads) > 1 for leads in made.edges.values()):
            return None
        return [(offset, value) for _at, (_base, offset, value, _width) in sorted(made.stores.items())] or None

    def returned(self, target):
        """what the routine at target returns, in its own arguments, where it
        makes no call and takes one path; or None"""
        unit = self
        while unit is not None and not unit.img.holds(target):
            unit = unit.under
        if unit is None or unit.calls.get(target):
            return None
        try:
            return flow.returned(unit, unit.flow(target))
        except RuntimeError:
            return None

    def builders(self, addr):
        """the routines that build an address whole"""
        return {self.entry(self.address(i)) for i in self.built.get(addr, ())}

    def namers(self, addr):
        """the routines that name an address: build it whole, or load or
        store there"""
        return self.builders(addr) | {self.entry(self.address(i)) for i in self.named.get(addr, ())}

    def shape(self, entry):
        """a routine by its own words, as a name for it wherever it is
        linked: twelve characters of the SHA-1 of its words with what
        linking moves masked"""
        held = self.masked[(entry - self.img.load) >> 2:((self.end(entry) - self.img.load) >> 2) + 2]
        return hashlib.sha1(struct.pack(f"<{len(held)}I", *held)).hexdigest()[:12]


def quotient(unit, made):
    """whether a routine the pass made, which makes no call and stores off its
    frame through its first argument alone, is the engine's quotient of two
    16.16 numbers: one that stores there once, divides unsigned and builds
    the 24 bits past which it takes a divisor a byte at a time"""
    words = [unit.word(at) for at in range(made.start, made.end + 4, 4)]
    built = any(w >> 26 == 15 and w & 0xFFFF == 0xFF and nxt >> 26 == 13 and nxt & 0xFFFF == 0xFFFF
                for w, nxt in zip(words, words[1:]))
    return built and len(made.stores) == 1 and any(not w >> 26 and w & 63 == 27 for w in words)


def slots(unit, addr):
    """the routines a table of virtual functions at addr names, by slot from
    the first, or none where no such table lies there"""
    if not (unit.img.holds(addr) and unit.img.holds(addr + 12)) or unit.word(addr) or unit.word(addr + 4):
        return []
    out, at = [], addr + 8
    while unit.img.holds(at + 4) and unit.word(at) >> 16 in (0, 0xFFFF) and unit.word(at + 4) in RAM \
            and not unit.word(at + 4) & 3:
        out.append(unit.word(at + 4))
        at += 8
    return out


def kept_at(units):
    """the place every object keeps its table of virtual functions: the
    offset most of the stores of one into an object are made at"""
    seen = collections.Counter()
    for unit in units:
        for addr in unit.built:
            if len(slots(unit, addr)) > 1:
                for entry in unit.builders(addr):
                    seen.update(offset for _base, offset, value, width in unit.flow(entry).stores.values()
                                if width == 4 and value == flow.lit(addr))
    return one({offset for offset, count in seen.items() if 2 * count > sum(seen.values())},
               "the place an object keeps its table of virtual functions")


def makers(unit, offset):
    """the routines of a unit that store a table of virtual functions into
    an object: each with the table, the type it stores at the object's start
    where it stores a number there, and whether the object is the one it is
    handed, as a constructor's is"""
    out = []
    for addr in sorted(unit.built):
        if len(slots(unit, addr)) < 2:
            continue
        for entry in sorted(unit.builders(addr)):
            stores = unit.flow(entry).stores
            for base in sorted({base for base, at, value, width in stores.values()
                                if width == 4 and at == offset and value == flow.lit(addr)}, key=flow.text):
                kinds = [value[1] for _site, (to, at, value, width) in sorted(stores.items())
                         if to == base and at == 0 and width == 2 and value[0] == "lit"]
                out.append(Maker(entry, addr, kinds[-1] if kinds else None, base == ("arg", 0)))
    return out


def members(unit):
    """{where a table of an object's own routines begins: the routines}"""
    out, words, i = {}, unit.words, 0
    while i < len(words):
        start = i
        while i < len(words) - 1 and words[i] == MEMBER and words[i + 1] in RAM:
            i += 2
        if i > start:
            out[unit.address(start)] = list(words[start + 1:i:2])
        else:
            i += 1
    return out


def _past(words, at):
    """the place past a return's delay slot and the words of nothing after it"""
    at += 2
    while at < len(words) and not words[at]:
        at += 1
    return at


def _beside(blob, table):
    """where an overlay of factories loads, by a table that names factories
    in it: the one address at which the most of the table's factories begin
    a routine, more than half of them, or None where there is no such one"""
    words = struct.unpack_from(f"<{len(blob) // 4}I", blob, 0)
    starts = {4 * _past(words, i) for i, w in enumerate(words) if w == JR_RA} - {4 * len(words)}
    votes = collections.Counter(factory - start for factory in set(table) for start in starts)
    most = max(votes.values(), default=0)
    best = [load for load, count in votes.items() if count == most]
    return best[0] if len(best) == 1 and 2 * most > len(set(table)) else None


def _landing(blob, load):
    """the addresses the calls among the words of code that loads at `load`
    land on"""
    words = struct.unpack_from(f"<{len(blob) // 4}I", blob, 0)
    return {load & 0xF0000000 | (w & 0x3FFFFFF) << 2 for w in words if w >> 26 == 3}


class Linked:
    """a game's code as its discs link it: the executable, every overlay a
    path's record names, each a unit over what it is loaded beside, the
    overlays of each path, the classes' first, with the unit its factories
    lie in and the table that names them, and the objects the code makes,
    named"""
    @classmethod
    def read(cls, discs, game_key):
        """a game's code off its discs: each disc's executable, and every
        overlay, which the discs that hold one hold alike and load at one
        address"""
        blobs, load = {}, set()
        for disc in discs:
            held, at = records.overlays(disc, game_key)
            load.add(at)
            for name, blob in held.items():
                if blobs.setdefault(name, blob) != blob:
                    raise RuntimeError(f"{name} is not the same overlay on every disc")
        return cls(game_key, [executable(disc)[1] for disc in discs], blobs,
                   one(load, "the address the overlays load at"))

    def __init__(self, game_key, executables, blobs, load):
        self.key, self.game, self.executables = game_key, game_setup(game_key), executables
        layout, self.kinds = self.game["path_record"], self.game["tlv_names"]
        data = executables[0]
        self.exe = Unit("EXE", Image(data))
        tabled = {}
        for m in re.finditer(rb"([A-Z0-9]{2})P(\d{1,2})\.BLY\0", data):
            record = one(self.exe.img.words_equal(self.exe.img.addr(m.start())),
                         f"the record of {m.group(0)[:-1].decode()}")
            tabled[m.group(1).decode(), int(m.group(2))] = self.exe.word(record + 4) + layout["factories"]
        self.paths = path_overlays(data, layout)
        named = {name for names in self.paths.values() for name in names}
        if named - set(blobs):
            raise RuntimeError(f"no disc holds {', '.join(sorted(named - set(blobs)))}, which a path's record names")
        count, beside = max(self.kinds) + 1, layout.get("factories_in")
        classes = {names[0]: Image(blobs[names[0]], load) for names in self.paths.values()}
        if beside is None:
            tables = {key: [self.exe.word(tabled[key] + 4 * k) for k in range(count)] for key in self.paths}
        else:
            tables = {key: [classes[names[0]].word(self.exe.word(tabled[key]) + 4 * k) for k in range(count)]
                      for key, names in self.paths.items()}
        held = collections.defaultdict(list)
        for key, names in self.paths.items():
            held[names[beside or 0]].append(tables[key])
        begun = {name: {factory for table in held[name] for factory in table} for name in classes}
        small, over = {}, {}
        if beside is not None:
            over = {names[beside]: names[0] for names in self.paths.values()}
            lies = one({_beside(blobs[name], table) for name in over for table in held[name]},
                       "the address the overlays of factories load at")
            if lies is None:
                raise RuntimeError("a table's factories begin routines of their overlay at no one address")
            small = {name: Image(blobs[name], lies) for name in sorted(named - set(classes))}
            for names in self.paths.values():
                begun[names[0]] |= _landing(blobs[names[beside]], lies)
        self.units = {"EXE": self.exe}
        for name, img in classes.items():
            self.units[name] = Unit(name, img, self.exe, {addr for addr in begun[name] if img.holds(addr)})
        for name, img in small.items():
            self.units[name] = Unit(name, img, self.units[over.get(name, "EXE")], {
                factory for table in held[name] for factory in table if img.holds(factory)})
        self.factories = {key: (self.units[names[beside or 0]], tables[key]) for key, names in self.paths.items()}
        self._name()

    def _name(self):
        """the tables of virtual functions the units make, each under the
        records whose factories make its object and the type its maker
        stores; and for each unit of factories, the records it builds an
        object for. A factory makes the object it is the maker of, the
        object of a constructor it calls and what another factory of its
        table that it calls makes; where those are of several types, its
        record goes by the type of the one whose constructor it calls last.
        A table is the same object's in every unit that links it: the one
        whose routines are the same, a routine of an overlay by its words
        and one of the executable's by its address."""
        labels = load_enum_labels(self.key, self.game)[0][TYPES[self.key]]
        self.kept = kept_at(self.units.values())
        self.makers = {name: makers(unit, self.kept) for name, unit in self.units.items()}
        self.tables = {(name, maker.table): slots(self.units[name], maker.table)
                       for name, made in self.makers.items() for maker in made}
        self.same = {}
        for (name, table), held in self.tables.items():
            unit = self.units[name]
            self.same[name, table] = (name, table) if name == "EXE" else tuple(
                unit.shape(routine) if unit.img.holds(routine) else routine if self.exe.img.holds(routine) else None
                for routine in held)
        self.records, self.types, self.builds = collections.defaultdict(set), {}, collections.defaultdict(set)
        for name, made in self.makers.items():
            for maker in made:
                if maker.own and maker.kind and maker.kind in labels:
                    self.types[self.same[name, maker.table]] = labels[maker.kind]
        distinct = {(unit.name, tuple(table)): (unit, table) for unit, table in self.factories.values()}
        for unit, table in distinct.values():
            for kind, factory in enumerate(table):
                if kind not in self.kinds:
                    continue
                for above, maker in self._last(unit, factory, self._made(unit, factory, set(table))):
                    self.records[self.same[above.name, maker.table]].add(self.kinds[kind])
                    self.builds[unit.name].add(self.kinds[kind])

    def _last(self, unit, factory, made):
        """of the makers of what a factory makes, those of the type of the
        one whose constructor it calls last, where they are of several"""
        typed = [self.types.get(self.same[above.name, maker.table]) for above, maker in made]
        if len(set(typed)) < 2:
            return made
        called = [target for _site, target in unit.calls.get(factory, ())]
        last = max(range(len(made)), key=lambda k: max(
            (at for at, target in enumerate(called) if target == made[k][1].entry), default=-1))
        return [pair for pair, word in zip(made, typed) if word == typed[last]]

    def _made(self, unit, factory, table):
        """the makers of what a factory of a unit makes, each with its unit"""
        asked, above, out = {target for _site, target in unit.calls.get(factory, ())}, unit, []
        while above is not None:
            out += [(above, maker) for maker in self.makers[above.name]
                    if (maker.own and maker.entry in asked) or (above is unit and maker.entry == factory)]
            above = above.under
        for other in asked & (table - {factory}):
            out += self._made(unit, other, table - {factory})
        return out

    def names(self, name, table):
        """what a table of virtual functions goes by: the records its object
        is built for, or else the decomp's word for the type its maker stores"""
        same = self.same[name, table]
        return sorted(self.records.get(same, ())) or [label for label in [self.types.get(same)] if label]
