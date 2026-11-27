"""A census of the calls a game's code makes for a sound effect, read off its
discs: the routines that play one, found in the executable by their shape
from the table of effects down; every call to them in the executable and in
each overlay a path's record names; what each call is handed, as far as
compiled code says it; the dice its routine takes on the way to it; and the
object the routine belongs to.

A call is told apart by the words of the routine it lies in, what linking
moves masked, and by its place in them, so that a routine linked into many
overlays is one row naming them."""
import collections
import json
import struct

from oddmap import flow, sound
from oddmap.exe import bytes_loaded, one
from oddmap.objects import RAM, members
from oddmap.sprites import permutation_windows

UNPITCHED = 0x7FFF                  # the pitch that asks a player for its row's own
ORDERS = 8                          # the orders the dice may be taken in before a call is said to have many
SLOTS = ("destructor", "update", "render", "screen change", "stop audio")  # what every object's table opens on
NEAR = 4                            # the calls a routine may lie under an object's own
# what each routine is handed: an Oddysee call ends on the object that asks, an Exoddus one on its scale
CALLS = {
    "AO": {"plain": ("effect", "volume", "object"), "pitched": ("effect", "volume", "pitch", "object"),
           "sided": ("effect", "left", "right", "object"), "camera": ("effect", "volume", "direction")},
    "AE": {"plain": ("effect", "volume", "scale"), "pitched": ("effect", "volume", "pitch", "scale"),
           "sided": ("effect", "left", "right", "scale"), "camera": ("effect", "volume", "direction", "scale")},
}
PLAYERS = {"mono": ("row", "volume", "low", "high"), "stereo": ("row", "left", "right", "low", "high"),
           "note": ("block", "program", "note", "volume", "low", "high")}
WHOLE = {"s8": range(-0x80, 0x80), "u8": range(0x100), "s16": range(-0x8000, 0x8000), "u16": range(0x10000)}

Code = collections.namedtuple("Code", "table rows width routines roll cursor dice")


def code(exe, rows, fmt, game_key):
    """where an executable holds what plays an effect, given its unit and
    the rows of its table of effects as the disc has them, in the layout
    `fmt`.

    The routines that build the table's address are the game's calls for an
    effect, and what they call are its two players: the mono player, which
    two of them call and nothing else, the one of the two that hands it the
    pitch asking for a row's own being the plain call and the other the call
    at a pitch; the player at two sides, which a third calls and nothing
    else; and the fourth, which calls both, is the call that sides a sound
    by the camera. Both players make the same three calls, of which the
    first is the library's key-on and the one that makes no call the roll of
    the dice. What else calls the key-on plays a note with no row: the one
    that rolls is the player of a note, and nothing is to call another. The
    byte the roll loads by name is the dice's cursor, and the dice are the
    one run of 256 bytes that holds every byte once."""
    packed = b"".join(struct.pack(fmt, *row[1:]) for row in rows)
    if exe.img.data.count(packed) != 1:
        raise RuntimeError(f"{exe.img.data.count(packed)} places hold the table of effects, expected one")
    table = exe.img.addr(exe.img.data.find(packed))
    asked = {routine: [target for _site, target in exe.calls.get(routine, ())] for routine in exe.builders(table)}
    alone = {routine: made[0] for routine, made in asked.items() if len(set(made)) == 1}
    by = collections.Counter(alone.values())
    mono = one({player for player, callers in by.items() if callers == 2},
               "the mono player, the one two of the game's calls call alone")
    stereo = one({player for player, callers in by.items() if callers == 1},
                 "the player at two sides, the one a single call of the game's calls alone")

    def ends(routine):
        state = exe.flow(routine).calls[exe.calls[routine][0][0]][1]
        return flow.argument(state, 2), flow.argument(state, 3)
    plain = one({routine for routine, player in alone.items()
                 if player == mono and ends(routine) == (flow.lit(UNPITCHED),) * 2},
                "the plain call, the mono player's caller that hands it the pitch asking for a row's own")
    pitched = one({routine for routine, player in alone.items() if player == mono and routine != plain},
                  "the call at a pitch, the mono player's other caller")
    sided = one({routine for routine, player in alone.items() if player == stereo}, "the call at two sides")
    camera = one(set(asked) - set(alone), "the call by the camera, the one that calls more than one routine")
    if set(asked[camera]) != {mono, stereo}:
        raise RuntimeError("the call by the camera does not call the two players and nothing else")
    made = [target for _site, target in exe.calls.get(mono, ())]
    if len(made) != 3 or set(made) != {target for _site, target in exe.calls.get(stereo, ())}:
        raise RuntimeError(f"the mono player makes {len(made)} calls, not the three the player at two sides makes")
    roll = one({target for target in made if not exe.calls.get(target)},
               "the roll of the dice, a player's call that makes none")
    others = {entry for entry, _site in exe.callers.get(made[0], ())} - {mono, stereo}
    note = one({routine for routine in others if roll in [target for _site, target in exe.calls.get(routine, ())]},
               "the player of a note with no row, what else calls the key-on and rolls")
    for bare in sorted(others - {note}):
        if exe.callers.get(bare):
            raise RuntimeError(f"{len(exe.callers[bare])} calls are made to a key-on with no row and no roll, "
                               "which the census reads none of")
    dice = one(permutation_windows(exe.img.data), "the dice, the run of 256 bytes that holds every byte once")
    return Code(table=table, rows=rows, width=struct.calcsize(fmt),
                routines={**{routine: (name, CALLS[game_key][name]) for routine, name in
                             ((plain, "plain"), (pitched, "pitched"), (sided, "sided"), (camera, "camera"))},
                          **{routine: (name, PLAYERS[name]) for routine, name in
                             ((mono, "mono"), (stereo, "stereo"), (note, "note"))}},
                roll=roll, dice=exe.img.addr(dice),
                cursor=one(bytes_loaded(exe.img, roll), "the dice's cursor, the byte the roll loads by name"))


def orders(made, events, site):
    """the orders in which a routine takes the dice on the way to a call:
    the events, each an address of the routine with what is taken there, in
    the order of every path that leads from the entry to the call through
    each block at most once; None where the paths take them in more orders
    than the census keeps"""
    block = {first: sorted(a for a in events if first <= a <= last) for first, last in made.spans.items()}
    seen, order, stack = {made.start}, [], [(made.start, iter(made.edges[made.start]))]
    while stack:
        first, leads = stack[-1]
        lead = next((lead for lead in leads if lead not in seen), None)
        if lead is None:
            order.append(stack.pop()[0])
        else:
            seen.add(lead)
            stack.append((lead, iter(made.edges[lead])))
    taken = {made.start: {()}}
    for first in reversed(order):
        held = taken[first]
        if first <= site <= made.spans[first]:
            return held and sorted({path + tuple(events[a] for a in block[first] if a <= site + 4) for path in held})
        out = held and {path + tuple(events[a] for a in block[first]) for path in held}
        for lead in made.edges[first]:
            known = taken.get(lead, set())
            taken[lead] = None if None in (out, known) or len(known | out) > ORDERS else known | out
    raise RuntimeError(f"no path of the routine at {made.start:#x} reaches {site:#x}")


class Census:
    """the calls for a sound in a game's linked code"""
    def __init__(self, linked):
        self.linked, self.fmt = linked, linked.game["effect_row"]
        known = sound.load_effects(linked.key, linked.game)["SoundEffect"]
        self.code = code(linked.exe, sound.table(linked.executables[0], known, self.fmt), self.fmt, linked.key)
        self.words = collections.Counter(row.name for row in self.code.rows)
        self._lead()
        self.dicing = self._dicing()

    def _holder(self, name, target):
        """(the unit a unit's call lands in, the target), or None"""
        unit = self.linked.units[name]
        while unit is not None and not unit.img.holds(target):
            unit = unit.under
        return unit and (unit.name, target)

    def _bytes(self, name, entry, named):
        """the places a routine reads a byte of the dice by the engine's
        cursor, as `named` says a value"""
        return [at for at, value in self.linked.units[name].flow(entry).loads.items()
                if any(named(part) == "byte" for part in flow.alternatives(value))]

    def _dicing(self):
        """the routines that take the engine's dice, each with its unit's
        name: one that reads a byte of the dice by the engine's cursor, one
        that calls the roll and one that calls such a routine, but for the
        routines that play an effect, whose roll a row of their own says"""
        units, found = self.linked.units, self.code
        out = {("EXE", found.roll)} | {(name, entry) for name, unit in units.items()
                                       for entry in unit.namers(found.cursor)
                                       if self._bytes(name, entry, self.reader(name, entry)[0])}
        callers = collections.defaultdict(set)
        for name, unit in units.items():
            for entry, made in unit.calls.items():
                for _site, target in made:
                    callers[self._holder(name, target)].add((name, entry))
        front = list(out)
        while front:
            for caller in callers[front.pop()] - out:
                if caller[0] != "EXE" or caller[1] not in found.routines:
                    out.add(caller)
                    front.append(caller)
        return out - {("EXE", found.roll)}

    def _lead(self):
        """what leads to each routine: the tables of virtual functions that
        name it, the makers of those tables, and the routines that name a
        table of an object's own routines it lies in"""
        linked = self.linked
        self.own = collections.defaultdict(set)
        for (name, table), held in linked.tables.items():
            unit, said = linked.units[name], linked.names(name, table)
            for slot, routine in enumerate(held):
                home = name if unit.img.holds(routine) else "EXE" if linked.exe.img.holds(routine) else None
                part = SLOTS[slot] if slot < len(SLOTS) else f"slot {slot + 1}"
                self.own[home, routine] |= {(word, part) for word in said}
            undone = {held[0]} | {target for _site, target in unit.calls.get(held[0], ())} if held else set()
            for maker in linked.makers[name]:
                if maker.table == table and maker.own and maker.entry not in undone:
                    self.own[name, maker.entry] |= {(word, "constructor") for word in said}
        self.namers = collections.defaultdict(set)
        for name, unit in linked.units.items():
            for run, held in members(unit).items():
                named = collections.defaultdict(set)
                for place in range(2 * len(held)):
                    named[place >> 1] |= unit.namers(run + 4 * place)
                cuts = sorted(place for place, by in named.items() if by)
                for cut, after in zip(cuts, cuts[1:] + [len(held)]):
                    for routine in held[cut:after]:
                        self.namers[name, routine] |= {(name, namer) for namer in named[cut]}

    def _before(self, name, routine):
        """the routines that lead to one: its callers, in its unit and, for
        one of the executable's, in every overlay, and what names a table
        of an object's own routines it lies in"""
        return self._callers(name, routine) | self.namers.get((name, routine), set()) | {
            (name, entry) for entry in self.linked.units[name].builders(routine)}

    def _callers(self, name, routine):
        units = self.linked.units
        out = {(name, entry) for entry, _site in units[name].callers.get(routine, ())}
        if name == "EXE":
            out |= {(other, entry) for other, unit in units.items() for entry, _site in unit.callers.get(routine, ())}
        return out

    def owners(self, name, routine):
        """the objects a routine belongs to: the ones whose tables of
        virtual functions name it or that it makes, or else the ones whose
        such routines lead to it, by the fewest calls"""
        if self.own.get((name, routine)):
            return sorted(f"{word}: {part}" for word, part in self.own[name, routine])
        front = {(name, routine)}
        for _ in range(NEAR):
            front = {before for at in front for before in self._before(*at)}
            found = {f"{word}: under {part}" for at in front for word, part in self.own.get(at, ())}
            if found or not front:
                return sorted(found)
        return []

    def _rolls(self, unit, entry):
        """{a call of the roll in a routine: its two ends}"""
        return {site: (flow.argument(state, 0), flow.argument(state, 1))
                for site, (target, state) in unit.flow(entry).calls.items() if target == self.code.roll}

    def _handed(self, name, entry, k, deep=2):
        """what the callers of a routine hand it as its k-th argument: the
        numbers and the rolls between two numbers, and the argument itself
        for whatever else a caller hands or where nothing calls by name"""
        out = None
        for other, caller in sorted(self._callers(name, entry)):
            unit = self.linked.units[other]
            made, rolls = unit.flow(caller), self._rolls(unit, caller)
            for site, (target, state) in sorted(made.calls.items()):
                if target != entry:
                    continue
                for value in flow.alternatives(flow.argument(state, k)):
                    cut, inner = (value[1], value[2]) if value[0] == "cut" else (None, value)
                    ends = rolls.get(inner[1]) if inner[0] == "ret" else None
                    if inner[0] == "lit":
                        got = inner
                    elif ends and ends[0][0] == ends[1][0] == "lit":
                        got = ("roll", flow.signed(ends[0][1]), flow.signed(ends[1][1]))
                    elif inner[0] == "arg" and deep > 1:
                        got = None
                        for up in flow.alternatives(self._handed(other, caller, inner[1], deep - 1)):
                            up = ("arg", k) if "arg" in (up[0], up[2][0] if up[0] == "cut" else "") else up
                            got = up if got is None else flow.join(got, up)
                    else:
                        got = ("arg", k)
                    got = flow.cut(cut, got) if cut else got
                    out = got if out is None else flow.join(out, got)
        return ("arg", k) if out is None else out

    def followed(self, name, entry, value):
        """a value with each argument of its routine's own that stands alone
        in it replaced by what the routine's callers hand it"""
        out = None
        for part in flow.alternatives(value):
            cut, inner = (part[1], part[2]) if part[0] == "cut" else (None, part)
            if inner[0] == "arg":
                part = self._handed(name, entry, inner[1])
                part = flow.cut(cut, part) if cut else part
            out = part if out is None else flow.join(out, part)
        return out

    def reader(self, name, entry):
        """how a value of a routine is said: a roll by its ends, a byte of
        the dice read through the engine's cursor as `byte`, another call by
        its place in the routine, and an address in an overlay, which every
        overlay links elsewhere, as `overlay`"""
        unit = self.linked.units[name]
        lies = unit.img if name != "EXE" else None
        ends, rolls = self._rolls(unit, entry), {}

        def within(cut, ends):
            if not ends or not ends[0][0] == ends[1][0] == "lit":
                return False
            low, high = sorted(flow.signed(end[1]) for end in ends)
            span = high - low if high - low >= 256 else 0
            return low - span in WHOLE[cut] and high + span in WHOLE[cut]

        def named(value):
            kind = value[0]
            if kind == "ret":
                return rolls.get(value[1], f"call@{value[1] - entry}")
            if kind == "roll":
                return f"roll({value[1]}, {value[2]})"
            if kind == "cut" and value[2][0] == "roll" and within(value[1], [flow.lit(end) for end in value[2][1:]]):
                return named(value[2])
            if kind == "cut" and value[2][0] == "ret" and within(value[1], ends.get(value[2][1])):
                return named(value[2])
            if kind == "tab" and value[1:3] == ("bu", self.code.dice) \
                    and ("at", "bu", self.code.cursor) in flow.leaves(value[3]):
                return "byte"
            if lies is not None and kind in ("at", "tab") and lies.holds(value[2]):
                return f"{value[1]}[overlay" + (f" + {flow.text(value[3], named)}]" if kind == "tab" else "]")
            if lies is not None and kind == "lit" and lies.holds(value[1]):
                return "overlay"
            return None
        for site, (low, high) in sorted(ends.items()):
            rolls[site] = f"roll({flow.text(low, named)}, {flow.text(high, named)})"
        return named, rolls

    def said(self, name, value, named, what):
        """a value as the table holds it: a number, words, or a list of the
        several it is one of; an effect's number as the effect's word, and
        the row a player is handed as the word of a row of the table of
        effects, or as the row itself"""
        unit, found, out = self.linked.units[name], self.code, set()
        for part in flow.alternatives(value):
            tables = {leaf[1] for leaf in flow.leaves(part) if leaf[0] == "lit" and leaf[1] in RAM}
            if part[0] != "lit" and what == "row" and len(tables) == 1:
                out.add(f"rows[{named(flow.lit(min(tables))) or hex(min(tables))}]")
            elif part[0] != "lit":
                out.add(flow.text(part, named))
            elif what == "effect":
                out.add(self.word(part[1] & 0xFF))
            elif what == "row" and unit.holds(part[1]):
                place, off = divmod(part[1] - found.table, found.width)
                while not unit.img.holds(part[1]):
                    unit = unit.under
                held = struct.unpack_from(self.fmt, unit.img.data, unit.img.offset(part[1]))
                out.add(self.word(place) if 0 <= place < len(found.rows) and not off
                        else f"row({', '.join(map(str, held))})")
            else:
                out.add(flow.text(part, named) if part[1] in RAM else flow.signed(part[1]))
        out = [part for kind in (int, str) for part in sorted(part for part in out if isinstance(part, kind))]
        return out[0] if len(out) == 1 else out

    def word(self, place):
        """the word a row of the table of effects goes by, with its place
        where several rows go by the word, and the place alone past the table"""
        if place >= len(self.code.rows):
            return place
        name = self.code.rows[place].name
        return name if self.words[name] == 1 else f"{name}#{place}"

    def sites(self):
        """(a unit's name, a routine of it, a call it makes for a sound, the
        routine called) for every such call in the units, the calls the
        routines themselves make left out. A routine reached any other way
        is refused: jumped to, or its address held as a word or built."""
        for name, unit in sorted(self.linked.units.items()):
            for routine in sorted(self.code.routines):
                jumped = 2 << 26 | routine >> 2 & 0x3FFFFFF
                if routine in unit.built or routine in unit.words or jumped in unit.words:
                    raise RuntimeError(f"{name} reaches {self.code.routines[routine][0]}, a routine that plays "
                                       "an effect, otherwise than by a call, which the census cannot read")
                for entry, site in sorted(unit.callers.get(routine, ())):
                    if name != "EXE" or entry not in self.code.routines:
                        yield name, entry, site, routine

    def row(self, name, entry, site, routine):
        """a call as a row of the table, less the units it lies in"""
        unit = self.linked.units[name]
        if any(not _coded(unit.word(at)) for at in range(entry, unit.end(entry), 4)):
            raise RuntimeError(f"{name}: the routine at {entry:#x} holds a word that is no instruction of "
                               "compiled code, so where it begins is not known")
        made = unit.flow(entry)
        if site not in made.calls:
            raise RuntimeError(f"{name}: no path of the routine at {entry:#x} reaches its call at {site:#x}")
        role, handed = self.code.routines[routine]
        named, rolls = self.reader(name, entry)
        state = made.calls[site][1]
        row = {"owners": self.owners(name, entry), "routine": role}
        for k, what in enumerate(handed):
            row[what] = self.said(name, self.followed(name, entry, flow.argument(state, k)), named, what)
        events = {**rolls, **dict.fromkeys(self._bytes(name, entry, named), "byte")}
        beneath = {at: "beneath" for at, (target, _state) in made.calls.items()
                   if at != site and target is not None and self._holder(name, target) in self.dicing}
        taken = orders(made, {**events, **beneath}, site)
        if taken and any("beneath" in order for order in taken):
            taken = None
        if taken != [()]:
            row["dice"] = taken if taken is None else [list(order) for order in taken]
        row["function"], row["at"] = unit.shape(entry), site - entry
        return row

    def table(self):
        """the census as the table a run writes: the effects its calls name,
        each as its row of the disc's table has it; each path's overlays as
        its record names them; the records each overlay of factories builds
        an object for, of those some call belongs to; and the calls, each
        with the units it lies in"""
        linked = self.linked
        for other in linked.executables[1:]:
            apart = {at for at in range(0, len(other), 4) if other[at:at + 4] != linked.executables[0][at:at + 4]}
            for name, entry, _site, _routine in self.sites():
                if name == "EXE" and any(linked.exe.img.offset(entry) <= at <= linked.exe.img.offset(
                        linked.exe.end(entry)) + 4 for at in apart):
                    raise RuntimeError(f"the discs' executables differ in the routine at {entry:#x}, which calls "
                                       "for a sound")
        self.places, self.counted = collections.defaultdict(list), collections.Counter()
        rows = {}
        for name, entry, site, routine in self.sites():
            row = self.row(name, entry, site, routine)
            rows.setdefault((row["function"], row["at"], row["routine"]), []).append((name, row))
            self.places[row["function"], row["at"]].append((name, entry, site))
            self.counted[name] += 1
        calls = sorted((_one(held) for held in rows.values()),
                       key=lambda row: (row["owners"] or ["~"], row["function"], row["at"]))
        self.calls = calls
        said = {word for row in calls for what in ("effect", "row") for word in (
            row[what] if isinstance(row.get(what), list) else [row.get(what)]) if isinstance(word, str)}
        owning = {owner.split(": ")[0] for row in calls for owner in row["owners"]}
        return {
            "effects": {self.word(place): {"volume": row.volume, "pitch": [row.pitch_min, row.pitch_max]}
                        for place, row in enumerate(self.code.rows) if self.word(place) in said},
            "paths": {short: {str(path): {"classes": names[0], "factories": linked.factories[level, path][0].name}
                              for (level, path), names in sorted(linked.paths.items()) if level == short}
                      for short in sorted({short for short, _path in linked.paths})},
            "builds": {name: sorted(built & owning) for name, built in sorted(linked.builds.items())},
            "calls": calls,
        }

    def where(self, words):
        """(a row, the places its call lies at) for the rows of a table
        made that an object named owns or that name an effect named"""
        for row in self.calls:
            said = {owner.split(": ")[0] for owner in row["owners"]}
            said |= {word for what in ("effect", "row") for word in (
                row[what] if isinstance(row.get(what), list) else [row.get(what)])}
            if said & set(words):
                yield row, self.places[row["function"], row["at"]]


def _coded(w):
    """whether a word could be an instruction of compiled code: one the
    console has, and no load or store through the register that holds
    nothing, which is what a pointer among a routine's words reads as"""
    op = w >> 26
    return op < 16 or op == 18 or ((32 <= op <= 38 or op in (40, 41, 42, 43, 46)) and w >> 21 & 31 != 0) \
        or op in (50, 58)


def _one(held):
    """the rows a call comes to in the units that link its routine, as one:
    whatever they differ in, owners by the routines that lead to it there
    and an argument by what its callers there hand it, is all of them
    together"""
    row = {}
    for what in held[0][1]:
        parts = [part for _name, other in held for part in (
            other[what] if isinstance(other[what], list) else [other[what]])]
        if what == "dice":
            row[what] = None if None in parts else [list(order) for order in sorted(set(map(tuple, parts)))]
        elif what in ("function", "at", "routine"):
            row[what] = held[0][1][what]
        else:
            parts = sorted({part for part in parts if isinstance(part, int)}) + sorted(
                {part for part in parts if isinstance(part, str)})
            row[what] = parts if what == "owners" or len(parts) != 1 else parts[0]
    row["linked"] = sorted({name for name, _other in held})
    return row


def written(table):
    """a table as the bytes of its file"""
    return json.dumps(table, indent=1) + "\n"
