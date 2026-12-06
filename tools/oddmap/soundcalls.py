"""A census of the calls a game's code makes for a sound effect or a
sequence, read off its discs: the routines that play one, found in the
executable by their shape from the table of effects and the table of
sequences down; every call to them in the executable and in each overlay a
path's record names; what each call is handed, as far as compiled code says
it; the dice its routine takes on the way to it; and the object the routine
belongs to.

A call is told apart by the words of the routine it lies in, what linking
moves masked, and by its place in them, so that a routine linked into many
overlays is one row naming them."""
import collections
import itertools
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
# what the game's routines over a sequence are handed
SEQUENCED = {"seq": ("sequence", "repeat", "restart"), "seqsides": ("sequence", "repeat", "left", "right"),
             "seqstop": ("sequence",), "seqvolume": ("sequence", "left", "right")}
# what each class's routine is handed, by its table's short name: a member routine opens on its object
HANDED = {
    "AO": {"move": ("word", "volume", "pitch", "object"), "voice": ("word", "volume", "pitch", "object"),
           "sligmove": ("object", "word"), "sligspeak": ("word", "volume", "pitch", "object"),
           "slog": ("object", "word"), "scrab": ("object", "word", "volume", "pitch", "direction"),
           "paramite": ("object", "word"), "elum": ("word", "object")},
    "AE": {"move": ("word", "volume", "pitch", "object"), "voice": ("word", "volume", "pitch", "object"),
           "sligmove": ("word", "object"), "sligspeak": ("word", "volume", "pitch", "object"),
           "slog": ("object", "word"), "scrab": ("object", "word", "volume", "pitch", "direction"),
           "paramite": ("object", "word", "pitch"), "fleech": ("object", "word"), "glukstep": ("word", "object"),
           "glukspeak": ("word", "volume", "pitch", "object")},
}
WHOLE = {"s8": range(-0x80, 0x80), "u8": range(0x100), "s16": range(-0x8000, 0x8000), "u16": range(0x10000)}
WIDTHS = {"b": 1, "bu": 1, "h": 2, "hu": 2, "w": 4}
SAID = ("volume", "pitch", "left", "right")  # the numbers of a sound, which a row also gives as its object is made
# what of a call a row may give together, a way each
JOINT = ("effect", "row", "word", "sequence", *SAID, "low", "high")

Code = collections.namedtuple("Code", "table rows width routines roll cursor dice sequences")
Sequenced = collections.namedtuple("Sequenced", "loader word seq seqsides seqstop seqvolume")


def sequenced(exe, table):
    """the game's routines over a sequence, given its executable's unit and
    where it keeps its table of sequences: the loader of a level's
    sequences and the word it keeps the table at, the player of a sequence
    at the volume its table gives it and the player at two sides, its stop
    of a sequence and its change of a sequence's volumes.

    The loader of a level's sequences is the routine called with the
    table's address, which it keeps at a word, storing its first argument
    there by name. Of the routines that load the word by name, the two whose
    calls are seven, the first and the third alike, are the game's two
    players, which make the same seven; the one of them that hands the
    sixth, the library's change of a sequence's volumes, its own fourth
    argument is the player at two sides, and the other the player at the
    table's volume. Of the others, the one whose calls are the players'
    first and second, the library's test that a sequence plays and its
    stop, is the game's stop, and the one whose calls are their first and
    sixth its change of a sequence's volumes."""
    loader = one({target for builder in exe.builders(table) for _site, (target, state) in exe.flow(builder).calls.items()
                  if flow.argument(state, 0) == flow.lit(table)},
                 "the loader of a level's sequences, the routine called with the table's address")
    word = one({(base[1] + offset) & 0xFFFFFFFF for base, offset, value, width in exe.flow(loader).stores.values()
                if base[0] == "lit" and value == ("arg", 0) and width == 4},
               "the word the loader keeps the table at, where it stores its first argument by name")
    readers = {entry: [target for _site, target in exe.calls.get(entry, ())] for entry in exe.namers(word) - {loader}}
    players = sorted(entry for entry, made in readers.items() if len(made) == 7 and made[0] == made[2])
    if len(players) != 2 or readers[players[0]] != readers[players[1]]:
        raise RuntimeError(f"{len(players)} routines that load the table and make seven calls, the first and the "
                           "third alike, where the game's two players make the same seven")
    made = readers[players[0]]

    def sides(player):
        site, _target = exe.calls[player][5]
        return ("arg", 3) in flow.leaves(flow.argument(exe.flow(player).calls[site][1], 2))
    both = one({player for player in players if sides(player)},
               "the player at two sides, the one that hands the change of volume its fourth argument")
    stop = one({entry for entry, held in readers.items() if held == made[:2]},
               "the game's stop of a sequence, the routine that loads the table and makes the players' first two calls")
    volume = one({entry for entry, held in readers.items() if held == [made[0], made[5]]},
                 "the game's change of a sequence's volumes, the routine that loads the table and makes the players' "
                 "first and sixth calls")
    return Sequenced(loader, word, one(set(players) - {both}, "the player at the table's volume"), both, stop, volume)


def code(exe, rows, fmt, game_key, sequences):
    """where an executable holds what plays an effect or a sequence, given
    its unit, the rows of its table of effects as the disc has them, in the
    layout `fmt`, and its table of sequences, where it lies and its records,
    whose routines `sequenced` finds.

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
    played = sequenced(exe, sequences[0])
    return Code(table=table, rows=rows, width=struct.calcsize(fmt),
                routines={**{routine: (name, CALLS[game_key][name]) for routine, name in
                             ((plain, "plain"), (pitched, "pitched"), (sided, "sided"), (camera, "camera"))},
                          **{routine: (name, PLAYERS[name]) for routine, name in
                             ((mono, "mono"), (stereo, "stereo"), (note, "note"))},
                          **{getattr(played, name): (name, handed) for name, handed in SEQUENCED.items()}},
                roll=roll, dice=exe.img.addr(dice),
                cursor=one(bytes_loaded(exe.img, roll), "the dice's cursor, the byte the roll loads by name"),
                sequences=[record.name[:-len(".SEQ")] for record in sequences[1]])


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


def tables(linked, handing):
    """(the routines that play a sound, found from a game's linked code, and
    {a class's short name: its table as the discs hold it}, for the classes
    `handing` names)"""
    fmt = linked.game["effect_row"]
    known = sound.load_effects(linked.key, linked.game)
    found = code(linked.exe, sound.table(linked.executables[0], known["SoundEffect"], fmt), fmt, linked.key,
                 sound.sequences(linked.executables[0], linked.game["sequence_row"]))
    players = {routine for routine, (name, _handed) in found.routines.items() if name in ("mono", "stereo")}
    return found, sound.classes(linked.units, players, found.table, fmt, {short: known[short] for short in handing})


class Census:
    """the calls for a sound in a game's linked code, `handing` saying what
    each class's routine is handed by its table's short name and `held` the
    sequence files each sequence's chunk lies in, by its file's name"""
    def __init__(self, linked, handing=None, held=None):
        self.linked, self.fmt = linked, linked.game["effect_row"]
        self.handing = HANDED[linked.key] if handing is None else handing
        self.held = held or {}
        self.code, self.tables = tables(linked, self.handing)
        self.words = collections.Counter(row.name for row in self.code.rows)
        self.classes = {}
        for short, table in self.tables.items():
            for (name, entry), k in sorted(table.routines.items()):
                if self.handing[short].index("word") != k:
                    raise RuntimeError(f"{name}: the routine at {entry:#x} indexes the table of {short} by argument "
                                       f"{k}, where the census reads its word as {self.handing[short].index('word')}")
                self.classes[name, entry] = short
        self._lead()
        self.dicing = self._dicing()
        self._handed_to, self._made, self._recorded = {}, {}, {}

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
        """the routines that lead to one: its callers, in its unit and in
        every unit loaded above it, what builds its address, and what names
        a table of an object's own routines it lies in"""
        return self._callers(name, routine) | self.namers.get((name, routine), set()) | {
            (name, entry) for entry in self.linked.units[name].builders(routine)}

    def reached(self, name, routine):
        """whether any code names a routine: leads to it, as `_before` has
        it, or holds its address as a word or builds it, in its unit or in
        one loaded above it"""
        return bool(self._before(name, routine)) or any(
            self._holder(other, routine) == (name, routine) and (unit.img.words_equal(routine) or unit.builders(routine))
            for other, unit in self.linked.units.items())

    def handed(self, name, routine):
        """the objects a routine is handed first, by their words: an object's
        own, which its tables name or which makes it, that object; and the
        objects of every routine that leads to it, a caller by name that
        hands it its own first argument, and for one that is no object's own,
        a routine that builds its address or names the table of an object's
        own routines it lies in, a caller by name that hands it anything else
        leaving it unknown. A routine nothing leads to, and a constructor
        nothing calls by name, are handed nothing. None where that is not
        known"""
        key = (name, routine)
        if key not in self._handed_to:
            self._handed_to[key] = self._led(key)
        return self._handed_to[key]

    def _led(self, key):
        out, seen, front = set(), {key}, [key]
        while front:
            at = front.pop()
            own = {word for word, part in self.own.get(at, ()) if part != "constructor" or self._callers(*at)}
            out |= own
            steps = []
            for other, caller, state in self._calling(*at):
                if flow.argument(state, 0) == ("arg", 0):
                    steps.append((other, caller))
                elif not own:
                    return None
            if not own:
                steps += sorted(self.namers.get(at, set()) |
                                {(at[0], entry) for entry in self.linked.units[at[0]].builders(at[1])})
            front += [step for step in steps if step not in seen]
            seen.update(steps)
        return out

    def _calling(self, name, routine):
        """(a unit, a routine of it, the state it calls a routine in) for each
        call by name to the routine"""
        return [(other, caller, state) for other, caller in sorted(self._callers(name, routine))
                for _site, (target, state) in sorted(self.linked.units[other].flow(caller).calls.items())
                if target is not None and self._holder(other, target) == (name, routine)]

    def made(self, word):
        """{(offset, width): the numbers there, or None} for the fields of an
        object as its constructors make it, the ones something calls by
        name: the stores they make through what they are handed first, and
        those of the routines they hand that to, at any depth, each value
        followed to what its routine is handed, a field of a caller's object
        as that object is made; None where a routine of theirs cannot be
        read"""
        if word in self._made:
            return self._made[word]
        self._made[word], units, seen = None, self.linked.units, set()
        front = sorted(at for at, held in self.own.items() if at[0] is not None and self._callers(*at) and any(
            (w, part) == (word, "constructor") for w, part in held))
        out = {}
        try:
            while front:
                at = front.pop()
                if at in seen:
                    continue
                seen.add(at)
                for _site, (target, state) in sorted(units[at[0]].flow(at[1]).calls.items()):
                    held = target is not None and flow.argument(state, 0) == ("arg", 0) and self._holder(at[0], target)
                    front += [held] if held else []
            for name, routine in sorted(seen):
                for base, offset, value, width in units[name].flow(routine).stores.values():
                    if base == ("arg", 0):
                        value = self.followed(name, routine, value, made=True)
                        known = out.get((offset, width), value) is not None
                        out[offset, width] = flow.join(out.get((offset, width), value), value) if known and all(
                            part[0] == "lit" for part in flow.alternatives(value)) else None
        except RuntimeError:
            return None
        self._made[word] = out
        return out

    def recorded(self, word):
        """{(offset, width): the field}: the fields of an object, by its
        type's word, that its constructors store a half of the record they are
        handed second in, each by the name the type's schema gives that half"""
        if word not in self._recorded:
            game = self.linked.game
            layout = {w: field for tid, name in game["tlv_names"].items() if name == word
                      for w, field, *_ in game["schema"].get(tid, ())}
            head, out = game["tlv"]["header_len"], {}
            for at, held in sorted(self.own.items(), key=lambda item: (item[0][0] or "", item[0][1])):
                if at[0] is None or (word, "constructor") not in held:
                    continue
                for base, offset, value, width in self.linked.units[at[0]].flow(at[1]).stores.values():
                    parts = list(flow.alternatives(value))
                    inner = parts[0][2] if len(parts) == 1 and parts[0][0] == "cut" else parts[0]
                    if base != ("arg", 0) or len(parts) > 1 or inner[0] != "load" or inner[2] != ("arg", 1):
                        continue
                    half, odd = divmod(inner[3] - head, 2)
                    if inner[1] in ("h", "hu") and not odd and half in layout:
                        out[offset, width] = layout[half]
            self._recorded[word] = out
        return self._recorded[word]

    def under(self, name, entry, site):
        """the conditions on its object's record every way to a call passes:
        (the field, "is" or "not", the number) for each comparison with a
        number of a field its routine's object keeps of its record, on the
        side that leads to the call"""
        made = self.linked.units[name].flow(entry)
        block = next((first for first, last in made.spans.items() if first <= site <= last), None)
        fields = collections.defaultdict(set)
        for word in sorted(self.handed(name, entry) or ()):
            for key, field in self.recorded(word).items():
                fields[key].add(field)
        out = set()
        for value, number, equal in _held(made, block):
            inner = value[2] if value[0] == "cut" else value
            named = inner[0] == "load" and inner[2] == ("arg", 0) and fields.get((inner[3], WIDTHS[inner[1]]))
            if named and len(named) == 1:
                out.add((next(iter(named)), "is" if equal else "not", flow.signed(number)))
        return sorted(out)

    def as_made(self, name, routine, kind, offset):
        """what a routine loads from a field of what it is handed first, as
        the objects it is handed are made, cut to the load; None where the
        field of any of them is not known so or another store overlaps it"""
        width, out = WIDTHS[kind], None
        for word in sorted(self.handed(name, routine) or ()):
            held = self.made(word)
            if held is None or held.get((offset, width)) is None or any(
                    (at, size) != (offset, width) and at < offset + width and offset < at + size for at, size in held):
                return None
            got = held[offset, width] if kind == "w" else flow.cut(flow.CUTS[kind], held[offset, width])
            out = got if out is None else flow.join(out, got)
        return out

    def constructed(self, name, routine, value):
        """a value with each field it loads of what its routine is handed
        first as the objects it is handed are made, where that comes to
        numbers alone and is not the value itself; or None"""
        def given(part):
            return self.as_made(name, routine, part[1], part[3]) if part[0] == "load" and part[2] == ("arg", 0) \
                else None
        got = flow.substituted(value, given)
        return got if got != value and all(part[0] == "lit" for part in flow.alternatives(got)) else None

    def _callers(self, name, routine):
        """the routines that call one by name, in its unit and in every unit
        loaded above it"""
        return {(other, entry) for other, unit in self.linked.units.items() if routine in unit.callers
                and self._holder(other, routine) == (name, routine) for entry, _site in unit.callers[routine]}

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

    def _handed(self, name, entry, k, deep=2, made=False):
        """what the callers of a routine hand it as its k-th argument: the
        numbers and the rolls between two numbers, and, for the fields of an
        object as it is made, a field of a caller's object as that object is
        made, and the argument itself for whatever else a caller hands or
        where nothing calls by name"""
        out = None
        for other, caller in sorted(self._callers(name, entry)):
            unit = self.linked.units[other]
            walked, rolls = unit.flow(caller), self._rolls(unit, caller)
            for site, (target, state) in sorted(walked.calls.items()):
                if target != entry:
                    continue
                for value in flow.alternatives(flow.argument(state, k)):
                    cut, inner = (value[1], value[2]) if value[0] == "cut" else (None, value)
                    ends = rolls.get(inner[1]) if inner[0] == "ret" else None
                    if inner[0] == "lit":
                        got = inner
                    elif ends and ends[0][0] == ends[1][0] == "lit":
                        got = ("roll", flow.signed(ends[0][1]), flow.signed(ends[1][1]))
                    elif made and inner[0] == "load" and inner[2] == ("arg", 0) and \
                            self.as_made(other, caller, inner[1], inner[3]) is not None:
                        got = self.as_made(other, caller, inner[1], inner[3])
                    elif inner[0] == "arg" and deep > 1:
                        got = None
                        for up in flow.alternatives(self._handed(other, caller, inner[1], deep - 1, made)):
                            up = ("arg", k) if "arg" in (up[0], up[2][0] if up[0] == "cut" else "") else up
                            got = up if got is None else flow.join(got, up)
                    else:
                        got = ("arg", k)
                    got = flow.cut(cut, got) if cut else got
                    out = got if out is None else flow.join(out, got)
        return ("arg", k) if out is None else out

    def followed(self, name, entry, value, made=False):
        """a value with each argument of its routine's own that stands alone
        in it replaced by what the routine's callers hand it, a field of a
        caller's object as that object is made where `made` holds"""
        out = None
        for part in flow.alternatives(value):
            cut, inner = (part[1], part[2]) if part[0] == "cut" else (None, part)
            if inner[0] == "arg":
                part = self._handed(name, entry, inner[1], made=made)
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
        several it is one of; an effect's number as the effect's word, the
        row a player is handed as the word of a row of the table of effects,
        or as the row itself, and a sequence's number as its name"""
        unit, found, out = self.linked.units[name], self.code, set()
        for part in flow.alternatives(value):
            tables = {leaf[1] for leaf in flow.leaves(part) if leaf[0] == "lit" and leaf[1] in RAM}
            if part[0] != "lit" and what == "row" and len(tables) == 1:
                out.add(f"rows[{named(flow.lit(min(tables))) or hex(min(tables))}]")
            elif part[0] != "lit":
                out.add(flow.text(part, named))
            elif what == "effect":
                out.add(self.word(part[1] & 0xFF))
            elif what == "sequence":
                out.add(self.sequence(part[1] & 0xFFFF))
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

    def sequence(self, place):
        """the name a sequence of the table goes by, less its file's
        extension, and the place alone past the table"""
        return self.code.sequences[place] if place < len(self.code.sequences) else place

    def sites(self):
        """(a unit's name, a routine of it, a call it makes for a sound, the
        routine called) for every such call in the units, the calls the
        routines that play an effect themselves make left out: to those, in
        every unit, and to a class's routine, by (its unit, its address), in
        its unit and every unit loaded above it. A routine reached any other
        way is refused: jumped to, or its address held as a word or built."""
        for name, unit in sorted(self.linked.units.items()):
            for routine in sorted(self.code.routines):
                jumped = 2 << 26 | routine >> 2 & 0x3FFFFFF
                if routine in unit.built or routine in unit.words or jumped in unit.words:
                    raise RuntimeError(f"{name} reaches {self.code.routines[routine][0]}, a routine that plays "
                                       "an effect, otherwise than by a call, which the census cannot read")
                for entry, site in sorted(unit.callers.get(routine, ())):
                    if name != "EXE" or entry not in self.code.routines:
                        yield name, entry, site, routine
            for (home, routine), short in sorted(self.classes.items()):
                if self._holder(name, routine) != (home, routine):
                    continue
                jumped = 2 << 26 | routine >> 2 & 0x3FFFFFF
                if routine in unit.built or routine in unit.words or jumped in unit.words:
                    raise RuntimeError(f"{name} reaches the routine of {short} at {routine:#x} otherwise than by a "
                                       "call, which the census cannot read")
                for entry, site in sorted(unit.callers.get(routine, ())):
                    yield name, entry, site, (home, routine)

    def entries(self, name, entry, site, value):
        """the numbers a word a routine hands is where it loads it, a byte
        of a table of entries in its unit by an index made of what it loads,
        in a case of a switch on a half of the same entry: the bytes the
        entries hold there whose half is a place of the switch's table that
        names the block of the call, the table running to the first address
        past its first entry that the unit's code names, but for what the
        routine alone names, and of those the entries a way to the call can
        come with, by the comparisons of the entry's index or a field of it
        with a number that every way to the call passes; None for a word of
        any other shape"""
        unit, made = self.linked.units[name], self.linked.units[name].flow(entry)
        (part, *more) = flow.alternatives(value)
        if more or part[0] != "tab" or part[1] not in ("b", "bu") or not unit.img.holds(part[2]):
            return None
        word, index = part[2], part[3]
        stride = flow.substituted(index, lambda inner: flow.lit(1) if inner[0] in ("load", "at", "tab") else None)
        loaded = {inner for held in made.loads.values() for inner in flow.alternatives(held)}
        halves = {inner[1:3] for inner in loaded if inner[0] == "tab" and inner[1] in ("h", "hu") and
                  inner[3] == index and inner[2] != word and stride[0] == "lit" and abs(inner[2] - word) < stride[1]}
        block = next((first for first, last in made.spans.items() if first <= site <= last), None)
        places = set()
        for inner in loaded:
            at = inner[2] if inner[0] == "tab" and inner[1] == "w" else None
            for place in itertools.count():
                if at is None or not unit.holds(at) or not made.start <= unit.word(at) <= made.end:
                    break
                places |= {place} if unit.word(at) == block else set()
                at += 4
        if len(halves) != 1 or not places:
            return None
        (kind, half), stride = halves.pop(), stride[1]
        start = min(word, half)
        bound = next((at for at in sorted(set(unit.built) | set(unit.named)) if at >= start + stride
                      and not unit.namers(at) <= {entry}), unit.img.end)
        picked = {inner for inner in flow.leaves(index) if inner[0] in ("load", "at", "tab")}
        tested = [(value, number, equal) for value, number, equal in _held(made, block)
                  if value in picked and len(picked) == 1 or value[0] == "tab" and value[1] in WIDTHS
                  and value[3] == index and abs(value[2] - word) < stride]

        def reached(at):
            for value, number, equal in tested:
                got = at // stride if value in picked else _read(unit.img, value[1], value[2] + at)
                if ((got - number) % (1 << 32) == 0) != equal:
                    return False
            return True
        out = None
        for at in range(0, bound - max(word + 1, half + 2) + 1, stride):
            if _read(unit.img, kind, half + at) in places and reached(at):
                held = flow.lit(_read(unit.img, part[1], word + at))
                out = held if out is None else flow.join(out, held)
        return out

    def joint(self, name, entry, site, handed, row, named):
        """what a call's arguments that are each one of several hand
        together: of those every way to the call hands a number or an
        effect of its routine's own, the values each way hands, said as the
        row says them, where two or more are such and the ways hand each the
        values the row lists; None otherwise"""
        lists = [what for what in JOINT if what in handed and isinstance(row[what], list)]
        unit = self.linked.units[name]
        ways = flow.ways(unit, unit.flow(entry), site) if len(lists) > 1 else None
        if not ways:
            return None
        of = [what for what in lists if all(flow.argument(state, handed.index(what))[0] == "lit" for state in ways)]
        values = sorted({tuple(self.said(name, flow.argument(state, handed.index(what)), named, what) for what in of)
                         for state in ways}, key=_order)
        if len(of) < 2 or any(_together([way[k] for way in values], True) != row[what] for k, what in enumerate(of)):
            return None
        return {"of": of, "values": [list(way) for way in values]}

    def row(self, name, entry, site, routine):
        """a call as a row of the table, less the units it lies in"""
        unit = self.linked.units[name]
        if any(not _coded(unit.word(at)) for at in range(entry, unit.end(entry), 4)):
            raise RuntimeError(f"{name}: the routine at {entry:#x} holds a word that is no instruction of "
                               "compiled code, so where it begins is not known")
        made = unit.flow(entry)
        if site not in made.calls:
            raise RuntimeError(f"{name}: no path of the routine at {entry:#x} reaches its call at {site:#x}")
        role = self.classes.get(routine)
        role, handed = (role, self.handing[role]) if role else self.code.routines[routine]
        named, rolls = self.reader(name, entry)
        state = made.calls[site][1]
        row = {"owners": self.owners(name, entry), "routine": role}
        built = {}
        for k, what in enumerate(handed):
            value = self.followed(name, entry, flow.argument(state, k))
            if what == "word":
                value = self.entries(name, entry, site, value) or value
            row[what] = self.said(name, value, named, what)
            given = self.constructed(name, entry, value) if what in SAID else None
            if given is not None:
                built[what] = self.said(name, given, named, what)
        if built:
            row["constructed"] = built
        joint = self.joint(name, entry, site, handed, row, named)
        if joint:
            row["joint"] = joint
        under = self.under(name, entry, site)
        if under:
            row["under"] = [list(condition) for condition in under]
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
        each as its row of the disc's table has it; the sequences they name,
        each with its place in the table of sequences, the volume the table
        gives it and the sequence files its chunk lies in; each path's overlays as its record
        names them; the records each overlay of factories builds an object
        for, of those some call belongs to; and the calls, each with the
        units it lies in"""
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
        for row in calls:
            if not row["owners"] and not any(self.reached(name, entry)
                                             for name, entry, _site in self.places[row["function"], row["at"]]):
                row["unreached"] = True
        self.calls = calls
        said = {word for row in calls for what in ("effect", "row", "sequence") for word in (
            row[what] if isinstance(row.get(what), list) else [row.get(what)]) if isinstance(word, str)}
        owning = {owner.split(": ")[0] for row in calls for owner in row["owners"]}
        records = sound.sequences(linked.executables[0], linked.game["sequence_row"])[1]
        return {
            "effects": {self.word(place): {"volume": row.volume, "pitch": [row.pitch_min, row.pitch_max]}
                        for place, row in enumerate(self.code.rows) if self.word(place) in said},
            "sequences": {name: {"place": place, "volume": record.volume, "files": self.held.get(record.name, [])}
                          for place, (name, record) in enumerate(zip(self.code.sequences, records)) if name in said},
            "classes": {short: [{"volume": row.volume, "pitch": [row.pitch_min, row.pitch_max]}
                                for row in self.tables[short].rows] for short in self.handing},
            "paths": {short: {str(path): {"classes": names[0], "factories": linked.factories[level, path][0].name}
                              for (level, path), names in sorted(linked.paths.items()) if level == short}
                      for short in sorted({short for short, _path in linked.paths})},
            "builds": {name: sorted(built & owning) for name, built in sorted(linked.builds.items())},
            "calls": calls,
        }

    def overlaid(self, key, first, last):
        """(a unit, the bytes it holds from `first` to `last` of the table of its own a call reads its word
        out of) for each unit linking the call, whose word is the first thing it is handed"""
        function, at = key.split("@")
        for name, entry, site in self.places[function, int(at)]:
            unit = self.linked.units[name]
            found = []

            def look(value):
                if isinstance(value, tuple) and value:
                    if value[0] == "tab" and unit.img.holds(value[2]):
                        found.append(value[2])
                    for part in value[1:]:
                        look(part)
            look(flow.argument(unit.flow(entry).calls[site][1], 0))
            if not found:
                raise RuntimeError(f"{key}: in {name} its word is read out of no table of the unit's")
            img = unit.img
            yield name, [img.data[img.offset(found[0] + k)] for k in range(first, last + 1)]

    def where(self, words):
        """(a row, the places its call lies at) for the rows of a table
        made that an object named owns, that name an effect or a sequence
        named or that call the routine of a class named"""
        for row in self.calls:
            said = {owner.split(": ")[0] for owner in row["owners"]} | ({row["routine"]} & set(self.handing))
            said |= {word for what in ("effect", "row", "sequence") for word in (
                row[what] if isinstance(row.get(what), list) else [row.get(what)])}
            if said & set(words):
                yield row, self.places[row["function"], row["at"]]


def _held(made, block):
    """the comparisons of a value with a number that every way to a block of
    a function passes, each on the one side of it that leads there: (the
    value, the number, whether the way finds the two equal)"""
    def after(lead):
        out, front = {lead}, [lead]
        while front:
            for led in made.edges.get(front.pop(), ()):
                if led not in out:
                    out.add(led)
                    front.append(led)
        return out
    out = []
    for at, (equal, x, y, taken, past) in sorted(made.branches.items()):
        value, number = (x, y) if y[0] == "lit" else (y, x)
        first = next(first for first, last in made.spans.items() if first <= at <= last)
        if number[0] != "lit" or value[0] == "lit" or first == block:
            continue
        around, front = {made.start}, [made.start] if made.start != first else []
        while front:
            for led in made.edges.get(front.pop(), ()):
                if led != first and led not in around:
                    around.add(led)
                    front.append(led)
        sides = [block in after(lead) for lead in (taken, past)]
        if block not in around and sides.count(True) == 1:
            out.append((value, number[1], equal == sides[0]))
    return out


def _read(img, kind, at):
    """a byte or a half of an image, signed as a load of its kind reads it"""
    held = img.data[img.offset(at):img.offset(at) + WIDTHS[kind]]
    return int.from_bytes(held, "little", signed=kind in ("b", "h"))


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
    together, and what its arguments hand together the ways of each where
    each reads the same arguments together"""
    row = {}
    for what in held[0][1]:
        if what == "joint":
            joints = [other.get(what) for _name, other in held]
            if all(joint and joint["of"] == joints[0]["of"] for joint in joints):
                ways = {tuple(way) for joint in joints for way in joint["values"]}
                row[what] = {"of": joints[0]["of"], "values": [list(way) for way in sorted(ways, key=_order)]}
            continue
        if what == "constructed":
            made = [other.get(what, {}) for _name, other in held]
            common = [said for said in SAID if all(said in each for each in made)]
            if common:
                row[what] = {said: _together([each[said] for each in made]) for said in common}
            continue
        if what == "under":
            common = set.intersection(*({tuple(each) for each in other.get(what, [])} for _name, other in held))
            if common:
                row[what] = [list(condition) for condition in sorted(common)]
            continue
        parts = [other[what] for _name, other in held]
        if what == "dice":
            parts = [order for orders in parts for order in (orders if isinstance(orders, list) else [orders])]
            row[what] = None if None in parts else [list(order) for order in sorted(set(map(tuple, parts)))]
        elif what in ("function", "at", "routine"):
            row[what] = held[0][1][what]
        else:
            row[what] = _together(parts, what == "owners")
    row["linked"] = sorted({name for name, _other in held})
    return row


def _order(way):
    """the place of a way's values among others, its numbers before its words"""
    return [(isinstance(part, str), part) for part in way]


def _together(values, listed=False):
    """the values of an argument the units say, as one: the numbers and
    then the words, or the one it is"""
    parts = [part for value in values for part in (value if isinstance(value, list) else [value])]
    parts = sorted({part for part in parts if isinstance(part, int)}) + sorted(
        {part for part in parts if isinstance(part, str)})
    return parts if listed or len(parts) != 1 else parts[0]


def written(table):
    """a table as the bytes of its file"""
    return json.dumps(table, indent=1) + "\n"
