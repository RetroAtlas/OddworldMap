"""The PlayStation's LCD screen as far as its sound: a model of the update an
overlay runs a screen with and of the two routines of the executable's it
stands on, the measure of a character and the cut of a message at the
panel's right edge, a step of the model to a tick of the game, where an
overlay holds the screen's routines and what they reach for in the
executable, each found by its shape so that no overlay and no release needs
an address given, and the screens a game's discs place.

The model is the routines as the discs have them, which is not how the decomp
writes them, and is right only as far as a disc's own code agrees with it."""
import collections
import struct

from oddmap import records
from oddmap.exe import Image, bytes_loaded, calls, end, entry, lcd_glyph_table, one, references, words_loaded
from oddmap.fixed import FP, s32, whole
from oddmap.games import game_setup
from oddmap.messages import MESSAGE_TABLES, lead_place, lead_table
from oddmap.sprites import GLYPH_COUNT

NAMES = {"AO": "LCDScreen", "AE": "LCD"}
SLOT = 20                           # the update's place in an object's table of virtual functions
SPEED = {"AO": 2, "AE": 3}          # the pixels a tick steps a message
SOUND = {"AO": 87, "AE": 73}        # the screen's sound, as each engine numbers it
# what a screen hands the call for its sound: the effect, no volume, and no object or a scale of one
ASKED = {"AO": (SOUND["AO"], 0, 0), "AE": (SOUND["AE"], 0, FP)}
GAP, BLANK = 0, 1                   # the entries of the font's table whose widths are the gap after a glyph and a space
FIRST, BEFORE = 0x21, 31            # the first code printed, and how far before its code a printable's entry lies
PRINTED, CUT_PRINTED = 0xAF, 0x7A   # the last code the measure prints, and the last the cut does
BUTTONS = {"AO": 0x08, "AE": 0x07}  # the first code a game reads as a button
LAST_BUTTON, PAST = 0x1F, 137       # the last, and how far past its code the measure finds a button's entry
CUT_PAST = {"AO": 84, "AE": 137}    # how far past it the cut does
SPACE = 0x20
NONE, ALWAYS = 0, 1                 # the switch that never reads on, and the one that always does
LB, LW = 32, 35

Tables = collections.namedtuple("Tables", "dice widths places messages")
Record = collections.namedtuple("Record", "x1 x2 first low high second switch")
Placed = collections.namedtuple("Placed", "short path place record words left")
Code = collections.namedtuple("Code", "construct update table beneath palette event roll cursor switch switches "
                              "measure cut sound player key_on change bank manager")


class World:
    """what a screen shares with the rest of the game: the left edge of the
    camera's screen, 16.16, the switches written on, the sounds asked for,
    each as the game's call is handed it, and the dice with the cursor every
    roll of the engine's moves. A message lies at its place with its end and
    the bytes of nothing that fill its last word."""
    def __init__(self, game, tables, dice=0, camera=0, on=()):
        self.game, self.tables, self.dice, self.camera, self.on = game, tables, dice & 255, camera, set(on)
        self.sounds, self.text = [], {}
        for place, message in zip(tables.places, tables.messages):
            self.text.update(enumerate(message + bytes(4 - len(message) % 4), place))

    def place(self, message):
        """where a message begins, by its id"""
        if not 0 <= message < len(self.tables.places):
            raise ValueError(f"message {message} is off the table's {len(self.tables.places)}, where the console "
                             "takes a pointer out of whatever lies there")
        return self.tables.places[message]

    def char(self, at):
        """the code at a place of the messages"""
        if at not in self.text:
            raise ValueError(f"{at:#x} lies in no message, where the console reads whatever does")
        return self.text[at]

    def switched(self, switch):
        """whether a switch reads on: none never, the first always, and any
        other as it was written"""
        if not 0 <= switch <= 255:
            raise ValueError(f"switch {switch} is off the table's 256, where the console reads whatever lies there")
        return switch == ALWAYS or switch != NONE and switch in self.on

    def fixed(self, record):
        """the id of a screen's fixed message, Exoddus's second while its
        switch reads on"""
        return record.second if self.game == "AE" and self.switched(record.switch) else record.first

    def roll(self, low, high):
        """the engine's roll between two ends, taken either way round: none
        of the dice where they meet, and a byte of them for a span under 256"""
        if high < low:
            low, high = high, low
        if high == low:
            return low
        if high - low > 255:
            raise ValueError(f"a roll over a span of {high - low}, for which the engine takes two bytes of the dice")
        value = self.tables.dice[self.dice]
        self.dice = (self.dice + 1) & 255
        return low + value % (high - low + 1)

    def play(self):
        """ask the engine for the screen's sound"""
        self.sounds.append(ASKED[self.game])

    def entry(self, code, printed, past):
        """the entry of the font's table a routine reads a code by, or none
        for a code it spaces: a printable's lies 31 before its code, up to the
        last code the routine prints, and a button's `past` its code"""
        if FIRST <= code <= printed:
            return code - BEFORE
        if BUTTONS[self.game] <= code <= LAST_BUTTON:
            return code + past
        return None

    def step(self, at):
        """how far a pen moves past a character: the width of its entry and
        the gap, or a space's width where it has none"""
        widths = self.tables.widths
        if at is None:
            return widths[BLANK]
        if at >= len(widths):
            raise ValueError(f"entry {at} is past the font's table of {len(widths)}, where the console reads "
                             "whatever lies there")
        return widths[at] + widths[GAP]

    def measure(self, code):
        """the executable's measure of a character, which is how far its
        draw moves the pen past one"""
        return self.step(self.entry(code, PRINTED, PAST))

    def cut(self, at, x, right):
        """the executable's cut of a message from a place, its pen at `x`:
        the place of the first character whose pen has come to `right`, or of
        the message's end. It prints fewer codes than the measure, and
        Oddysee's finds a button's entry elsewhere."""
        while self.char(at) and x < right:
            x += self.step(self.entry(self.char(at), CUT_PRINTED, CUT_PAST[self.game]))
            at += 1
        return at


class Screen:
    """an LCD screen as its constructor leaves it over a record: on its
    fixed message, nothing stepped and no place cut"""
    def __init__(self, world, record):
        self.world, self.record = world, record
        self.message = world.place(world.fixed(record))
        self.width = world.measure(world.char(self.message))
        self.offset = self.cut = self.picked = self.odd = self.palette = 0

    def update(self):
        """a tick of the game: the message stepped, its next character taken
        once the step has carried one off, or at its end the next message, a
        pick of the dice and the fixed one by turns, through the other
        palette; then the message cut at the panel's right edge, and the
        sound asked where the cut has moved and stands on no space, by
        Exoddus at every other move"""
        world, record = self.world, self.record
        self.offset += SPEED[world.game]
        if self.offset > self.width:
            self.offset -= self.width
            self.message += 1
            if not world.char(self.message):
                self.picked += 1
                if self.picked == 1:
                    message = world.roll(record.low, record.high)
                else:
                    self.picked, message = 0, world.fixed(record)
                self.message = world.place(message)
                self.palette ^= 1
            self.width = world.measure(world.char(self.message))
        left, right = record.x1 - whole(world.camera), whole(s32(record.x2 * FP - world.camera))
        cut = world.cut(self.message, left - self.offset, right)
        if cut != self.cut:
            self.cut = cut
            if world.game == "AE":
                self.odd ^= 1
            if world.char(cut) != SPACE and (self.odd or world.game == "AO"):
                world.play()


def record(obj):
    """a screen's record as the model reads one, from the object the builder
    makes of it"""
    fields = obj["fields"]
    return Record(obj["x1"], obj["x2"], fields["message_1_id"], fields["random_message_min_id"],
                  fields["random_message_max_id"], fields.get("message_2_id", 0),
                  fields.get("toggle_message_switch_id", 0))


def placed(discs, game_key):
    """every screen a game places, as its discs hold it: its level, path and
    place among the path's objects, its record as the model reads one and as
    its own bytes, and the left edge of its camera's screen"""
    geo = game_setup(game_key)["geometry"]
    return [Placed(found.short, found.path, found.place, record(found.object), found.words,
                   found.cell % found.across * geo["worldW"] + geo["winX"])
            for found in records.placed(discs, game_key, (NAMES[game_key],))]


def tables(game_key, dice, exe, blob, base):
    """the model's tables as a disc holds them: the executable's dice and
    the widths of its font's entries, and the messages of an overlay loaded
    at `base`, each with where it lies"""
    count = MESSAGE_TABLES[game_key]["lcd"][0]
    found = lead_place(blob, count)
    if found is None or found[1] != base:
        raise RuntimeError("no table of the screens' messages")
    glyphs = exe.offset(lcd_glyph_table(exe.data))
    return Tables(dice, [exe.data[glyphs + 4 * at + 2] for at in range(GLYPH_COUNT)],
                  list(struct.unpack_from(f"<{count}I", blob, 4 * found[0])),
                  [message.encode("latin1") for message in lead_table(blob, count)[0]])


def merged(held):
    """whether ids lie in one place exactly where they hold one text"""
    return len(set(zip(held.places, held.messages))) == len(set(held.places)) == len(set(held.messages))


def _indexed(img, start, load):
    """the tables the function at start loads from by an index: a load
    through the assembler's register, a `lui` and an `addu` before it"""
    out = set()
    for a in range(start, end(img, start), 4):
        hi, add, lo = img.word(a), img.word(a + 4), img.word(a + 8)
        if hi >> 16 == 0x3C01 and add >> 26 == 0 and add & 0x7FF == 33 and add >> 11 & 31 == 1 \
                and lo >> 21 == load << 5 | 1:
            out.add(((hi & 0xFFFF) << 16) + (lo & 0xFFFF) - (lo & 0x8000) * 2)
    return out


def _indexers(img, table):
    """the routines that load a word of a table by an index"""
    upper = 0x3C010000 | (table + 0x8000) >> 16 & 0xFFFF
    held = {entry(img, img.addr(at)) for at in range(img.head, len(img.data) - 3, 4)
            if struct.unpack_from("<I", img.data, at)[0] == upper}
    return {routine for routine in held if table in _indexed(img, routine, LW)}


def code(game_key, blob, base, exe):
    """where an overlay loaded at `base` holds a screen's routines, and what
    they reach for, given the executable's image.

    Of the routines that load a word of the table of messages by an index,
    the update is the one a table of virtual functions names, and the
    constructor the one that builds that table's address. The update's calls
    are all the executable's, in their order the event query, the roll of
    the dice, in Exoddus the query of a switch, the measure of a character,
    the cut of a message and the sound; and the one word it loads from
    outside the overlay is the pointer to the screen manager. The
    constructor's are its base's constructor, the two set-ups of its font,
    the room for a palette, which the second of those asks for first, a
    hand-over of a picture, then the switch where the update has one, the
    measure, and the list it joins. The roll, the measure and the query call
    nothing. The cut calls one routine, the product, and the sound one, the
    engine's player, of whose calls one is the roll and the two others the
    library's key-on and then its change of a voice's pitch; the one word
    the player loads is where its sounds are kept, the byte the roll loads
    by name is the dice's cursor, and the switch states are the table the
    query loads a signed byte from by an index."""
    img = Image(blob, base)
    found = lead_place(blob, MESSAGE_TABLES[game_key]["lcd"][0])
    if found is None or found[1] != base:
        raise RuntimeError("no table of the screens' messages")
    indexers = _indexers(img, base + 4 * found[0])
    update = one({routine for routine in indexers if img.words_equal(routine)},
                 "the update, a routine indexing the messages that a table of functions names")
    table = one(img.words_equal(update), "the update's slot") - SLOT
    construct = one(indexers & {entry(img, site) for site in references(img, table)} - {update},
                    "the constructor, a routine indexing the messages that builds the table's address")
    asked = list(dict.fromkeys(target for _, target in calls(img, update)))
    if len(asked) not in (5, 6) or any(map(img.holds, asked)):
        raise RuntimeError(f"the update calls {len(asked)} routines, not the event query, the roll of the dice, a "
                           "query of a switch at most, the measure, the cut and the sound, all the executable's")
    event, roll, *switch, measure, cut, sound = asked
    made = [target for _, target in calls(img, construct)]
    if len(made) != 7 + len(switch) or made[5:] != switch + [measure, made[-1]] or any(map(img.holds, made)):
        raise RuntimeError(f"the constructor makes {len(made)} calls, not its base's, its font's two set-ups, a "
                           "palette's room, a picture's hand-over, the update's query of a switch, the measure and "
                           "the list it joins")
    if calls(exe, roll) or calls(exe, measure) or any(calls(exe, query) for query in switch):
        raise RuntimeError("the roll of the dice, the measure or the query of a switch makes a call")
    one({target for _, target in calls(exe, cut)}, "the product, the cut's one callee")
    if [target for _, target in calls(exe, made[2])][:1] != [made[3]]:
        raise RuntimeError("the font's second set-up does not open on the palette's room")
    player = one({target for _, target in calls(exe, sound)}, "the engine's player, the sound's one callee")
    rest = [target for _, target in calls(exe, player) if target != roll]
    if len(rest) != 2 or roll not in {target for _, target in calls(exe, player)}:
        raise RuntimeError(f"the player makes {len(rest)} calls beside a roll of the dice, not the library's key-on "
                           "and then its change of pitch")
    return Code(construct=construct, update=update, table=table, beneath=made[:3], palette=made[3], event=event,
                roll=roll, cursor=one(bytes_loaded(exe, roll), "the dice's cursor, the byte the roll loads by name"),
                switch=switch[0] if switch else None,
                switches=one(_indexed(exe, switch[0], LB), "the switch states, a table a signed byte is loaded from "
                             "by an index") if switch else None,
                measure=measure, cut=cut, sound=sound, player=player, key_on=rest[0], change=rest[1],
                bank=one(words_loaded(exe, player), "where the player's sounds are kept, the word it loads"),
                manager=one({a for a in words_loaded(img, update) if not img.holds(a)},
                            "the screen manager, the word the update loads from outside the overlay"))


def overlays(disc, game_key):
    """({overlay: its bytes} for each overlay a disc's paths load that holds
    a routine indexing a table of the screens' messages, the address they
    load at)"""
    blobs, base = records.overlays(disc, game_key)
    count, held = MESSAGE_TABLES[game_key]["lcd"][0], {}
    for name, blob in blobs.items():
        found = lead_place(blob, count)
        if found and _indexers(Image(blob, base), base + 4 * found[0]):
            held[name] = blob
    return held, base
