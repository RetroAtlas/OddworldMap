"""A screen of a game's level on a disc's own code, with nobody playing: an
object built of its record by the factory of its path, its updates and the
engine's step of its animations run a tick at a time, and what the engine's
loop draws read off what each render hands the GPU, with every call made for
a sound and every byte taken of the dice.

The path stands as the console loads it, its records and its collision lines
among them, so what looks for another record or casts a ray finds what the
console's would. What wants the rest of the engine is answered: room in
memory, a file asked for and what lies in it, what the video memory is asked
to hold or to clear, the screen's refresh, an event, which none raises, and a
sound, which is noted. Abe stands far off the path unless he is stood
elsewhere, and answers nothing. The answers lie at addresses of the base
discs' executables, told by their digest, and any other executable is
refused."""
import bisect
import collections
import hashlib
import struct

from oddmap import listing, records, render, soundcode, sprites
from oddmap.disc import parse_chunks
from oddmap.exe import one
from oddmap.games import game_setup
from oddmap.r3000 import RAM, RUN, SIZE, STACK, Fault, Machine, signed

UPDATES, DEAD, DRAWN = 0x20000, 0x40000, 0x80000        # an object's flags: it updates, it ends, it is drawn
BORN = 1000                         # the frame count a screen loads at, far past what a timer starts from
ON = 1                              # the switch every game has on
ROOM = 900                          # how many one of the engine's lists holds
# where what a run lays out stands in RAM, under the machine's own stack
ABE, PATH, NUMBERED, SPARE, HEAP, LISTS, CELLS, ART, TOP = (
    0x80110000, 0x80112000, 0x80113000, 0x80118000, 0x80120000, 0x80160000, 0x80168000, 0x80170000, 0x801F0000)
SCRATCH, NEAR = 0x1F800000, 0x801F8000      # the processor's own kilobyte, and where it lies here
ANSWER = ABE + 0x700                # what each of Abe's functions is
AWAY = -20000, 30000                # where he stands, far to the left and past the last cell of any path downwards
CHAINS = 64                         # how many chains the objects Exoddus numbers are found along
BIOS, COPY, MALLOC, T1 = 0xA0, 0x2A, 0x33, 9    # the BIOS's first table, two of its calls and what names one
VOICES = 24                         # how many voices the console has, each a bit of what a call for a sound answers

Engine = collections.namedtuple("Engine", "exe answers render animate unmarked frame display lists heroes path lines "
                                "moving switches events thrown numbered table delay health")
# what the engine keeps of a path: the word that points at it where it is no part of the map, and, how far in, how
# many cells it is each way, its data and what points at its chunk, a word a path in Oddysee; then how far into the
# map the cell shown is, each way, its cameras, and the number of the overlay loaded, which Exoddus keeps
Path = collections.namedtuple("Path", "held cells data chunk apart shown cameras overlay")
GONE_TO, DATA = 10, 212             # how far into the map the screen it goes to is told again, and the path's data
NEXT = (0, 0), (0, -1), (0, 1), (-1, 0), (1, 0)     # where the cameras a map holds stand: its own and the four beside it
CAMERA, STANDS = 0x40, (20, 22)     # a camera's room, and where it has its cell, each way
ENGINE = {
    "AO": Engine("d006de347f73", {
        0x8007FABC: "room", 0x80045628: "block", 0x800456B4: "block", 0x80045D0C: "resource", 0x8003E918: "file",
        0x8003EB88: "file", 0x800695A0: "had", 0x800680D4: "had", 0x8006C150: "none", 0x8006C020: "none",
        0x8006C0B4: "none", 0x8001FE78: "none", 0x8001FE4C: "none", 0x8006A0D0: "none", 0x8004BAA8: "stop",
        0x80049684: "same",
    }, render=0x80020330, animate=0x80064A18, unmarked=(0x80063E54, 0x8001A27C), frame=0x8008220C, display=0x800822C0,
        lists=(0x8008EAA4, 0x80082BB0, 0x80082BB4, 0x800801B8, 0x80082BB8, 0x80082BBC, 0x8008C330),
        heroes=(0x80082214, 0x80082218), path=Path(None, (36, 38), 212, 92, 4, (32, 34), 52, None), lines=0x80082BAC,
        moving=20, switches=0x80085210, events=0x80081A74, thrown=0x8008D780, numbered=None, table=12, delay=4, health=248),
    "AE": Engine("be36cd2eab99", {
        0x8006EC90: "room", 0x800528BC: "block", 0x80052948: "block", 0x80052E84: "resource", 0x8005DD34: "file",
        0x8005DDC0: "file", 0x8005232C: "had", 0x8004AAAC: "had", 0x8006B6C8: "none", 0x8006B5A0: "none",
        0x8006B630: "none", 0x80024EA0: "none", 0x80024E74: "none", 0x800699F0: "none", 0x80059B90: "stop",
    }, render=0x80025FB0, animate=0x80019CE8, unmarked=(0x800191A0, 0x8001CFA8, 0x8001CF4C), frame=0x8007E3F8,
        display=0x8007E4E4,
        lists=(0x8008B2B8, 0x8007EDD8, 0x8007EDDC, 0x8007E3F0, 0x8007EDE0, 0x8007EDE4, 0x8007E3F4),
        heroes=(0x8007E400, 0x8007E404), path=Path(0x8008B2B4, (6, 8), 12, 16, 0, (208, 210), 44, 34), lines=0x8007EDD4,
        moving=40, switches=0x8007EE34, events=None, thrown=0x8008757C, numbered=(0x8007E46C, 0x8002A394, 8), table=28,
        delay=24, health=268),
}
# what Abe's constructor loads and every screen after finds loaded, but for the shadows creatures cast
LOADED = ("ABEBSIC.BAN", "ABEBSIC1.BAN", "ABEEDGE.BAN", "ABEKNBK.BAN", "ABEKNFD.BAN", "ABENOELM.BND", "ABEOMM.BAN",
          "BLOODROP.BAN", "DEADFLR.BAN", "DOVBASIC.BAN", "DUST.BAN", "OMMFLARE.BAN", "SPOTLITE.BAN", "SQBSMK.BAN")

Picture = collections.namedtuple("Picture", "kind art frame flip cut layer rgb blend at")
Asked = collections.namedtuple("Asked", "call handed voice")
Tick = collections.namedtuple("Tick", "made ended pictures asked rolled")
BASES, SHOWN, MOVED = range(3)     # the first of an engine's lists: every object, those drawn and the animations
Made = collections.namedtuple("Made", "kind clear at rgb page cut")
# a primitive by its code less its flags: what it is, and where its corners and its colours lie
SHAPES = {0x20: ("face", (8, 12, 16), (4,)), 0x28: ("face", (8, 12, 16, 20), (4,)),
          0x2C: ("sprite", (8, 16, 24, 32), (4,)), 0x38: ("face", (8, 16, 24, 32), (4, 12, 20, 28)), 0x40: ("line", (8, 12), (4,)),
          0x50: ("line", (8, 16), (4, 12)), 0x5C: ("line", (8, 16, 24, 32), (4, 12, 20, 28)),
          0x60: ("tile", (8, 12), (4,)), 0x64: ("sprite", (8, 16), (4,))}
SIZED = (0x60, 0x64)                # those whose second corner is a width and a height
PAGED, CLEAR, RAW = 0x2C, 2, 1
UNTINTED = (128, 128, 128)          # the colour that leaves a texture its own
MODE, SETTINGS = 0xE1, range(0xE2, 0xE7)    # what sets the blending of those drawn after it, and what sets the rest


def primitive(m, at):
    """what a primitive is: its kind, whether what lies behind shows through
    it, its corners, the two that say it all where it stands upright, the
    colour it is drawn in or one a corner, its texture's page and where in it
    its texels lie; the mode one sets for those drawn after it; or nothing
    for another setting. One that is none of these is refused"""
    code = m.r8(at + 7)
    if code == MODE:
        return Made("mode", False, None, None, m.r16(at + 4), None)
    if code in SETTINGS:
        return None
    shape = code & ~(CLEAR | RAW)
    if shape not in SHAPES:
        raise Fault(f"a primitive of the code {code:#x} is none this reads")
    kind, corners, colours = SHAPES[shape]
    points = [(m.s16(at + c), m.s16(at + c + 2)) for c in corners]
    if shape in SIZED:
        points[1] = points[0][0] + points[1][0], points[0][1] + points[1][1]
    first, last = points[0], points[-1]
    if kind != "line" and len(points) == 4 and points[1:3] == [(last[0], first[1]), (first[0], last[1])]:
        points = [first, last]
    shaded = [tuple(m.r8(at + c + k) for k in range(3)) for c in colours]
    textured = kind == "sprite"
    return Made(kind, bool(code & CLEAR), tuple(v for point in points for v in point),
                tuple(shaded) if len(shaded) > 1 else UNTINTED if textured and code & RAW else shaded[0],
                m.r16(at + 22) if shape == PAGED else None, (m.r8(at + 12), m.r8(at + 13)) if textured else None)


def names(game_key):
    """{(a resource's id, which of its animations): the names the site has for it}"""
    out = collections.defaultdict(list)
    for name, spec in sprites.load_anim_table(game_key).items():
        out[spec.get("rid", spec.get("bg")), spec.get("anim", 0)].append(name)
    return dict(out)


def edited(game, words, **fields):
    """a record's bytes with fields of its own set otherwise, and its corner,
    `x1` and `y1`, which brings its rect along and the copy of it Oddysee's
    keeps ahead of the rect"""
    fmt, out = game["tlv"], bytearray(words)
    corner = struct.unpack_from("<2h", out, fmt["rect_off"])
    by = [fields.pop(name, was) - was for name, was in zip(("x1", "y1"), corner)]
    rect = struct.unpack_from("<4h", out, fmt["rect_off"])
    struct.pack_into("<4h", out, fmt["rect_off"], *(v + by[k % 2] for k, v in enumerate(rect)))
    if fmt["rect_off"] > 12:
        struct.pack_into("<2h", out, fmt["rect_off"] - 4, rect[0] + by[0], rect[1] + by[1])
    kind = struct.unpack_from("<I", words, 4)[0] & 0xFFFF
    places = {name: word for word, name, *_ in game["schema"].get(kind, ())}
    for name, value in fields.items():
        if name not in places:
            raise RuntimeError(f"a record of this type has no {name}, only {', '.join(places)}")
        struct.pack_into("<H", out, fmt["header_len"] + 2 * places[name], value & 0xFFFF)
    return bytes(out)


def path_data(exe, short, path):
    """where an executable keeps a path's data, by the record of its file"""
    name = exe.addr(exe.data.index(f"{short}P{path}.BLY\0".encode()))
    return exe.word(one(exe.words_equal(name), f"the record of path {path} of {short}") + 4)


def lies(placed):
    """how far into its path's objects a placed record lies, past as many as
    its place among them"""
    at = placed.meta["obj_off"]
    for _ in range(placed.place):
        at += struct.unpack_from("<h", placed.blob, at + 2)[0]
    return at - placed.meta["obj_off"]


def named(placed, cell):
    """the camera of a cell of a record's path, by its file, or nothing"""
    return placed.blob[8 * cell:8 * cell + 8].rstrip(b"\0").decode("latin1")


def corner(game, placed):
    """where on its path the screen a placed record is filed under begins"""
    geo, (down, across) = game["geometry"], divmod(placed.cell, placed.across)
    return across * geo["worldW"] + geo["winX"], down * geo["worldH"] + geo["winY"]


class Console(Machine):
    """the machine with the kilobyte the processor keeps by itself, which
    lies here past what a run lays out, and with its RAM at the foot of its
    addresses too, where a null pointer reads the console's own words and
    here reads none"""
    def at(self, addr, size=1):
        addr &= 0xFFFFFFFF
        if addr < SIZE:
            addr += RAM
        elif 0 <= addr - SCRATCH < 0x400:
            addr += NEAR - SCRATCH
        return super().at(addr, size)


class World:
    """a path's overlays over the executable, and one screen of it at a time.
    `enter` loads the screen a placed record stands in with nothing built,
    `build` hands a record of it to the path's factory and `tick` runs a tick.
    `code` is the game's code as oddmap/listing.py reads it, `levels` its
    levels' archives, and `heard` what `soundcode.tables` finds the game plays
    a sound through."""
    @classmethod
    def read(cls, discs, game_key):
        """a game's screens off its discs"""
        code = listing.Code.read(discs, game_key)
        return cls(code, records.archives(discs, game_setup(game_key)),
                   soundcode.tables(code, soundcode.HANDED[game_key]))

    def __init__(self, code, levels, heard):
        self.code, self.levels, self.game = code, levels, code.game
        self.engine, exe = ENGINE[code.key], code.exe.img
        if hashlib.sha1(code.executables[0]).hexdigest()[:12] != self.engine.exe:
            raise RuntimeError("a screen is run on the base discs' executable alone")
        self.sounds, self.classes = heard
        self.chunks, self.ordinals, self.m, self.linked = {}, {}, Console(), None
        self.m.load(exe.load, exe.data[exe.head:])
        self.bare = bytes(self.m.mem)
        self.look = render.Console(self.m, render.code(exe, self.engine.render), code.key, SPARE)
        self.layout = render.LAYOUT[code.key]
        self.number = {short: number for number, short, _name in self.game["levels"]}

    def _load(self, short, path):
        """a path's overlays: that of its classes and that of its factories"""
        beside, names = self.game["path_record"].get("factories_in"), self.code.paths[short, path]
        self.short, self.path, m = short, path, self.m
        if names != self.linked:
            self.linked, m.mem[:] = names, self.bare
            for name in dict.fromkeys(names[:1] if beside is None else (names[0], names[beside])):
                unit = self.code.units[name].img
                m.load(unit.load, unit.data)
            self.fresh = bytes(m.mem)
        m.mem[:] = self.fresh
        m.code.clear()

    def enter(self, placed, seed=0, on=(), dice=None, lines=None, abe=AWAY):
        """the screen a placed record stands in as its camera loads, with the
        dice's cursor, the switches that are on beside the one that always is,
        a byte every roll is to take, where one is, the collision lines that
        are to stand for the path's, where any are, and where Abe stands"""
        self._load(placed.short, placed.path)
        m, e = self.m, self.engine
        self.taken, self.free, self.art, self.cells, self.voice = {}, [(HEAP, LISTS)], ART, CELLS, 0
        self.held, self.ids, self.lacking, self.asked, self.known = {}, {}, [], [], {}
        self.camera = named(placed, placed.cell)
        self.files = [*LOADED, *([f"{self.camera}.CAM"] if self.camera else [])]
        for k, where in enumerate(e.lists):
            at = LISTS + 0x1000 * k
            m.w32(at, at + 16)
            for offset, value in ((4, 0), (6, ROOM), (8, 10)):
                m.w16(at + offset, value)
            m.w32(where, at)
        self._path(placed)
        self._collisions(placed, lines)
        m.w8(self.sounds.cursor, seed)
        if dice is not None:
            m.mem[self.sounds.dice - RAM:self.sounds.dice - RAM + 256] = bytes([dice]) * 256
        m.w32(e.frame, BORN)
        m.w16(e.display, render.WIDE)
        m.w16(e.display + 2, render.HIGH)
        for switch in (ON, *on):
            m.w8(e.switches + switch, 1)
        self._abe(abe)
        self.stubs = {at: getattr(self, f"_{name}") for at, name in e.answers.items()}
        self.stubs.update({ANSWER: self._answers, BIOS: self._bios})
        for at, (name, handed) in self.sounds.routines.items():
            self.stubs[at] = self._noting(name, len(handed))
        for name, table in self.classes.items():
            for unit, at in table.routines:
                if unit == self.code.exe.name or unit in self.linked:
                    self.stubs[at] = self._noting(name, len(soundcode.HANDED[self.code.key][name]))

    def _path(self, placed):
        """what the engine keeps of the path, its chunk among it, and the
        words of the map for the camera shown"""
        m, geo, words, shown = self.m, self.game["geometry"], self.engine.path, self.look.code.map
        down, across = divmod(placed.cell, placed.across)
        self.look.stage(render.Stage(*corner(self.game, placed), self.number[self.short], self.path))
        cell = self.held["Path", self.path] = self._kept("Path", self.path, placed.blob)
        self.records, at = m.r32(cell) + placed.meta["obj_off"], PATH if words.held else shown
        if words.held:
            m.w32(words.held, at)
            m.w16(at, self.number[self.short])
            m.w16(at + 2, self.path)
            m.w16(shown + words.overlay, placed.meta["overlays"][0])
        cells = [max(1, placed.meta[units] // geo[unit]) for units, unit in (("w_units", "worldW"), ("h_units", "worldH"))]
        for offset, value in zip(words.cells, cells):
            m.w16(at + offset, value)
        for where in {at + words.data, shown + DATA}:
            m.w32(where, path_data(self.code.exe.img, self.short, self.path))
        m.w32(at + words.chunk + words.apart * self.path, cell)
        for offset, value in zip(words.shown, (across, down)):
            m.w16(shown + offset, value)
        for k, value in enumerate((self.number[self.short], self.path, int(self.camera[-2:] or 0))):
            m.w16(shown + 2 * k, value)
            m.w16(shown + GONE_TO + 2 * k, value)
        for k, (right, below) in enumerate(NEXT):
            beside = across + right, down + below
            if all(0 <= v < n for v, n in zip(beside, cells)) and named(placed, beside[1] * placed.across + beside[0]):
                camera = self._taken(CAMERA)
                m.w32(shown + words.cameras + 4 * k, camera)
                for offset, value in zip(STANDS, beside):
                    m.w16(camera + offset, value)

    def _collisions(self, placed, lines):
        """the engine's list of the path's collision lines, or of those handed
        in, copied out of its chunk with room past them for the lines that
        lifts and doors bring along"""
        m, count, at = self.m, placed.meta["coll_count"], placed.meta["coll_off"]
        held = placed.blob[at:at + 20 * count] if lines is None else b"".join(lines)
        listed, room = self._taken(16), len(held) // 20 + self.engine.moving
        m.load(self._taken(20 * room), held)
        for k, value in enumerate((listed + 16, len(held) // 20, len(held) // 20, room)):
            m.w32(listed + 4 * k, value)
        m.w32(self.engine.lines, listed)

    def _abe(self, stands):
        """Abe, alive in the path's front plane, each of whose functions is one
        that answers nothing but a rect of his own, no wider than where he
        stands"""
        m, e, self.abe = self.m, self.engine, stands
        for k in range(0, 0x200, 8):
            m.w32(ABE + 0x800 + k + 4, ANSWER)
        m.w32(ABE + e.table, ABE + 0x800)
        for name, value in zip(("x", "y", "scale"), (*stands, 1)):
            m.w32(ABE + self.layout[name], value << 16)
        m.w32(ABE + e.health, 1 << 16)
        for name, value in (("level", self.number[self.short]), ("path", self.path)):
            m.w16(ABE + self.layout[name], value)
        for hero in e.heroes:
            m.w32(hero, ABE)
        m.w32(e.thrown, 0)
        if e.numbered:
            m.w32(e.numbered[0], CHAINS)
            m.w32(e.numbered[0] + 4, NUMBERED)
        if e.events:
            m.w32(e.events, ABE + 0xC00)
            m.w16(ABE + 0xC00 + 16, 0xFFFF)

    def _answers(self, m):
        out = m.r[4]
        if not ABE <= out < SPARE:
            for k, where in enumerate(self.abe * 2):
                m.w16(out + 2 * k, where)
        return 0

    def _none(self, m):
        return 0

    def _had(self, m):
        return 1

    def _same(self, m):
        return m.r[4]

    def _taken(self, size):
        """room of so many bytes, all of them nothing, after what nothing
        points at any more where there is none besides"""
        size = size + 15 & ~15
        for _ in range(2):
            for k, (at, end) in enumerate(self.free):
                if end - at >= size:
                    self.free[k], self.taken[at] = (at + size, end), size
                    self.m.mem[at - RAM:at - RAM + size] = bytes(size)
                    return at
            self._reclaim()
        raise Fault("the objects outgrow their room")

    def _reclaim(self):
        """gives back the room nothing points into: no register, no word of the
        game's own, of its lists or of the stack, and none of any room one of
        those does point into"""
        m, starts = self.m, sorted(self.taken)
        code = self.code.exe.img.load, max(self.code.units[name].img.end for name in (self.code.exe.name, *self.linked))
        kept, seen = set(), set(m.r)
        todo = [code, (ABE, SPARE), (LISTS, CELLS), (m.r[29] & ~3, STACK + 0x1000)]
        while todo:
            at, end = todo.pop()
            seen.update(struct.unpack_from(f"<{end - at >> 2}I", m.mem, at - RAM))
            for word in [word for word in seen if HEAP <= word < LISTS]:
                at = starts[bisect.bisect_right(starts, word) - 1] if starts and word >= starts[0] else None
                if at is not None and at not in kept and word < at + self.taken[at]:
                    kept.add(at)
                    todo.append((at, at + self.taken[at]))
            seen.clear()
        self.taken = {at: self.taken[at] for at in sorted(kept)}
        ends = [HEAP, *(at + size for at, size in self.taken.items())]
        self.free = [gap for gap in zip(ends, [*self.taken, LISTS]) if gap[0] < gap[1]]

    def _bios(self, m):
        if m.r[T1] == COPY:
            to, at, size = m.r[4] - RAM, m.r[5] - RAM, m.r[6]
            m.mem[to:to + size] = m.mem[at:at + size]
        return self._taken(m.r[4]) if m.r[T1] == MALLOC else m.r[4]

    def _room(self, m):
        return self._taken(m.r[4])

    def _block(self, m):
        at = self._taken(16 + m.r[6])
        m.w32(at, at + 16)
        return at

    def _file(self, m):
        end = m.mem.index(0, m.r[4] - RAM)
        self.files.append(m.mem[m.r[4] - RAM:end].decode("latin1"))
        return 0

    def _resource(self, m):
        tag, rid = struct.pack("<I", m.r[4]).decode("latin1"), m.r[5]
        if (tag, rid) not in self.held:
            data = next((found for found in (self._chunk(name).get((tag, rid)) for name in self.files) if found), None)
            self.held[tag, rid] = self._kept(tag, rid, data) if data else 0
            if not data:
                self.lacking.append(f"{tag} {rid}")
        return self.held[tag, rid]

    def _chunk(self, name):
        key = self.short, name
        if key not in self.chunks:
            level = self.levels[self.short]
            self.chunks[key] = parse_chunks(level.read(name)) if name in level.files else {}
        return self.chunks[key]

    def _kept(self, tag, rid, data):
        """what points at a chunk of a file's, laid in the room there is for them"""
        at, cell = self.art + 16, self.cells
        self.art, self.cells = at + len(data) + 31 & ~15, cell + 4
        if self.art > TOP:
            raise Fault("the art outgrows its room")
        self.m.load(at, data)
        self.m.w32(at - 4, rid)
        self.m.w32(cell, at)
        self.ids[at] = rid, data
        return cell

    def _which(self, at, table):
        """(the id of the resource that lies at an address, which of its
        animations has its table so far in, if any), and nothing of any other"""
        rid, data = self.ids.get(at, (None, None))
        if data and data not in self.ordinals:
            self.ordinals[data] = {anim["off"]: k for k, anim in enumerate(sprites.walk(data)[1])}
        return data and (rid, self.ordinals[data].get(table))

    def _noting(self, name, handed):
        """what notes a call for a sound and answers the voice it is played
        in, the next of the console's in turn"""
        def noted(m):
            held = tuple(signed(m.r[4 + k] if k < 4 else m.r32(m.r[29] + 4 * k)) for k in range(handed))
            voice, self.voice = 1 << self.voice, (self.voice + 1) % VOICES
            self.asked.append(Asked(name, held, voice))
            return voice
        return noted

    def _stop(self, m):
        self.asked.append(Asked("stop", (), m.r[4]))
        return 0

    def listed(self, which):
        m, at = self.m, self.m.r32(self.engine.lists[which])
        return [m.r32(m.r32(at) + 4 * k) for k in range(m.s16(at + 4))]

    def _met(self):
        """the types of the objects made since the last look"""
        made = {obj: self.m.s16(obj) for obj in self.listed(BASES) if obj not in self.known}
        self.known.update(made)
        return list(made.values())

    def build(self, kind, placed, words=None):
        """the types of the objects the path's factory makes of a placed
        record of a type, its files asked for first, as a screen that loads
        asks for them, with the record's bytes those given where any are"""
        m, number, at = self.m, self.number[self.short] << 16 | self.path << 24, lies(placed)
        factory = self.code.factory(self.short, self.path, kind)[1]
        if words is not None:
            m.load(self.records + at, words)
        m.stubs = self.stubs
        for mode in (1, 0):
            m.call(factory, self.records + at, self.look.code.map, number | at, mode)
        return self._met()

    def tick(self):
        """the engine's tick: each object's update in the order they were
        made, one made by another's among them, its step of every animation,
        and its render of each, and what has ended is gone"""
        m, e = self.m, self.engine
        self.asked, rolled, m.stubs = [], m.r8(self.sounds.cursor), self.stubs
        m.w32(e.frame, m.r32(e.frame) + 1)
        k = 0
        while k < len(self.listed(BASES)):
            obj = self.listed(BASES)[k]
            k += 1
            if m.r32(obj) & (UPDATES | DEAD) != UPDATES:
                continue
            delay = m.r32(obj + e.delay)
            if delay:
                m.w32(obj + e.delay, delay - 1)
            else:
                self._run(obj, 1)
        m.call(e.animate, m.r32(e.lists[MOVED]))
        drawn, made = self._pictures(), self._met()
        gone = [obj for obj in self.listed(BASES) if m.r32(obj) & DEAD]
        ended = [self.known.pop(obj) for obj in gone]
        if gone:
            self._drop(gone)
        taken = m.r8(self.sounds.cursor) - rolled & 0xFF
        return Tick(made, ended, drawn, self.asked, [m.r8(self.sounds.dice + (rolled + k & 0xFF)) for k in range(taken)])

    def _run(self, obj, slot, *handed):
        """one of an object's own functions, by its place past the destructor"""
        m, at = self.m, self.m.r32(obj + self.engine.table) + 8 + 8 * slot
        return m.call(m.r32(at + 4), obj + m.s16(at), *handed)

    def _drop(self, gone):
        """what has ended out of every list, its animations with it, which
        lie within the object's own room"""
        m, ends = self.m, {obj: obj + self.taken.get(obj, 1) for obj in gone}
        if self.engine.numbered:
            held, forgets, number = self.engine.numbered
            for obj in gone:
                m.call(forgets, held, m.r32(obj + number))
        for which, where in enumerate(self.engine.lists):
            at = m.r32(where)
            kept = [obj for obj in self.listed(which) if not any(one <= obj < end for one, end in ends.items())]
            for k, obj in enumerate(kept):
                m.w32(m.r32(at) + 4 * k, obj)
            m.w16(at + 4, len(kept))

    def _pictures(self):
        """what the engine's loop draws: of each object it lists that is
        marked to be drawn, every primitive its render hands the ordering
        table, as the render leaves it, each with the animation its frame is
        of where one is, its layer, its colour and the mode its clear part is
        blended by"""
        m, look, out = self.m, self.look, []
        art, made = [None], []

        def begun(m):
            art[0] = m.r[4]
            return RUN

        def added(m):
            made.append((m.r[5], (m.r[4] - look.order) // 4, art[0]))
            return 0

        m.stubs = {**self.stubs, **look.stubs, look.code.draw: begun, look.code.add: added,
                   **dict.fromkeys(self.engine.unmarked, self._none)}
        for obj in self.listed(SHOWN):
            if m.r32(obj) & (DRAWN | DEAD) != DRAWN:
                continue
            art[0], made[:] = None, []
            self._run(obj, 2, look.order)
            read = [(primitive(m, at), layer, over) for at, layer, over in made]
            modes = {layer: got.page for got, layer, _art in read if got and got.kind == "mode"}
            for got, layer, over in read:
                if got and got.kind != "mode":
                    drawn = self._art(over if got.kind == "sprite" else None)
                    blend = (modes.get(layer, 0) if got.page is None else got.page) >> 5 & 3
                    out.append(Picture(got.kind, *drawn, None if drawn[0] else got.cut, layer, got.rgb,
                                       blend if got.clear else None, got.at))
        m.stubs = self.stubs
        return out

    def _art(self, over):
        """(the animation a frame is of, its resource's id and which of it,
        which frame, the first where none is stepped to yet, whether it is
        mirrored)"""
        m, at = self.m, self.layout
        if over is None or not RAM <= m.r32(over + at["block"]) < TOP:
            return None, None, False
        return (self._which(m.r32(m.r32(over + at["block"])), m.r32(over + at["table"])), max(m.s16(over + at["frame"]), 0),
                bool(m.r32(over) & render.FLIPPED))
