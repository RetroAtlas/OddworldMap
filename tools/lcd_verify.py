#!/usr/bin/env python3
"""Run a disc's own LCD screens beside the model of them: the routines of
every overlay the paths load that holds them, found by their shape and run in
tools/oddmap/r3000.py's interpreter over every screen a game places, against
tools/oddmap/lcd.py over the same dice, comparing every field of the screen
after every tick, the dice's cursor and what the game's call for a sound is
handed, and holding the update to store nowhere else in the screen.

    python3 tools/lcd_verify.py --game AO                    # every screen, in every overlay the paths load
    python3 tools/lcd_verify.py --game AE --disc <disc 1> <disc 2>
    python3 tools/lcd_verify.py --game AE --overlay MI.OVL --ticks 1000

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE, the latter holding
both of Exoddus's images, of which each is run with its own executable and the
overlays its paths load. A screen is built by the overlay's constructor from
its record's own bytes, under the camera whose list holds it, and ticked
--ticks times from a place of the dice drawn from --seed.

What placed screens do not reach is put there by hand: each message of the
table alone on a screen, shown twice through; a range of ids the wrong way
round, and a pick of the dice's last byte, after which the cursor comes
round; a panel wider than a message's lead and one of no width; a camera a
part of a unit off its screen's, one left of the path's origin and one past
the panel, and in Oddysee a screen manager that takes an offset from its
camera's place; in Exoddus a screen on the switch that always reads on, on
the switch of none, on the table's last and on one written on at its start
and as it runs; and a message made up of every code the font's table answers,
which opens on a glyph.

The disc's code is what answers here: the model is right as far as the two
agree, and the first thing they differ on, or that the model refuses, is
named with its screen and tick.
"""
import argparse
import collections
import functools
import os
import struct
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import lcd  # noqa: E402
from oddmap.disc import Disc  # noqa: E402
from oddmap.exe import Image, calls, executable  # noqa: E402
from oddmap.fixed import FP  # noqa: E402
from oddmap.games import GAMES, game_setup  # noqa: E402
from oddmap.messages import MESSAGE_BUTTONS, lead_place  # noqa: E402
from oddmap.r3000 import RAM, RUN, Fault, Machine  # noqa: E402
from oddmap.sprites import read_dice  # noqa: E402

THIS, RECORD, SPARE, MANAGER, CAMERA, BANK, TEXT = (0x80180000 + 0x1000 * k for k in range(7))
INFO = 0x5000                       # what a constructor is handed of where its record lies in its path
# where a screen keeps what the model names, and how each is read
SCREEN = {"AO": dict(message=(0x88, "r32"), cut=(0x8C, "r32"), offset=(0x98, "s32"), width=(0x9C, "s32"),
                     picked=(0xBC, "s32")),
          "AE": dict(message=(0x88, "r32"), cut=(0x8C, "r32"), odd=(0x90, "s16"), offset=(0x94, "s16"),
                     width=(0x96, "s16"), picked=(0x9C, "s16"))}
PALETTES = (0x70, 0x80)             # where it keeps the palette its font draws through and its other, six bytes each
TABLE = {"AO": 0x0C, "AE": 0x1C}    # and its table of functions
# where the screen manager keeps the pointer to the camera's place and, in Oddysee, what it takes from that
STAGE = {"AO": dict(camera=16, offset=20), "AE": dict(camera=32)}
# a record's fields as the builder names them, by the model's names
FIELDS = dict(first="message_1_id", low="random_message_min_id", high="random_message_max_id",
              second="message_2_id", switch="toggle_message_switch_id")
WIDE, OFFSET = 368, 184             # a panel a screen wide, and an offset for Oddysee's screen manager
Job = collections.namedtuple("Job", "name record words camera offset seed on later text ticks made")
Tally = collections.namedtuple("Tally", "placed made_up ticks begun texts table moves asked ends spaces passed rolls "
                               "keyed steps code")


class Differs(Exception):
    """the disc's code and the model part ways"""


class Console:
    """a disc's LCD screen: its overlay over the executable in a machine of
    its own. The constructor runs over a record with its base's constructor
    and its font's two set-ups beneath it, and the update with the
    executable's measure, cut and product, the engine's roll of the dice,
    Exoddus's query of a switch, and the game's call for a sound with the
    engine's player. Answered: the event, with none; the library's key-on,
    with one voice, and its change of a voice's pitch; the room for a
    palette, with a rect of the tool's; and whatever else the constructor
    and the three beneath it call, with spare memory. Every screen starts
    from the memory the disc loads."""
    def __init__(self, game, exe, blob, base, found, table):
        self.m, self.game, self.code, self.table = Machine(), game, found, table
        self.m.load(exe.load, exe.data[exe.head:])
        self.m.load(base, blob)
        self.loaded = bytes(self.m.mem)
        called = {target for _, target in calls(Image(blob, base), found.construct)}
        called |= {target for routine in found.beneath for _, target in calls(exe, routine)}
        called -= set(found.beneath) | {found.measure, found.switch}
        self.building = {routine: self.other for routine in called}
        self.building[found.palette] = self.room
        self.updating = {found.event: self.none, found.sound: self.sound, found.key_on: self.key_on,
                         found.change: self.change}
        named = [(at, int(read[1:]) // 8) for at, read in SCREEN[game].values()] + [(at, 6) for at in PALETTES]
        self.named = {THIS + at + k for at, size in named for k in range(size)}

    def none(self, m):
        return 0

    def other(self, m):
        return SPARE

    def room(self, m):
        """a palette's room: a rect unlike the last one given"""
        self.rooms += 1
        m.w16(m.r[4], self.rooms)
        return 1

    def sound(self, m):
        self.asked.append(tuple(m.r[4:7]))
        return RUN

    def key_on(self, m):
        self.keyed.append((m.r[6], m.r[7]))
        return 1

    def change(self, m):
        self.changed += 1

    def stand(self, camera, offset):
        """the camera where the screen manager keeps it: the left edge of
        its screen, 16.16, past what Oddysee's manager takes from it"""
        m, at = self.m, STAGE[self.game]
        m.w32(self.code.manager, MANAGER)
        m.w32(MANAGER + at["camera"], CAMERA)
        m.w32(CAMERA, camera + offset * FP)
        if "offset" in at:
            m.w16(MANAGER + at["offset"], offset)
        elif offset:
            raise RuntimeError("Exoddus's screen manager takes nothing from its camera's place")

    def write(self, switch):
        self.m.w8(self.code.switches + switch, 1)

    def build(self, job):
        """a screen as the disc's constructor leaves it over a record's
        bytes, in the memory the disc loads: the camera stood, the dice's
        cursor on its seed, the switches written on, and a message made up
        where an entry of the table is pointed at one"""
        m, found = self.m, self.code
        m.mem[:] = self.loaded
        m.w32(SPARE, SPARE + 16)
        m.w32(found.bank, BANK)
        m.w8(found.cursor, job.seed)
        self.stand(job.camera, job.offset)
        for switch in job.on:
            self.write(switch)
        for message, text in job.text:
            m.load(TEXT, text)
            m.w32(self.table + 4 * message, TEXT)
        m.load(RECORD, job.words)
        self.rooms, self.asked, self.keyed, self.changed, self.stray = 0, [], [], 0, []
        m.stubs, m.stores = self.building, None
        m.call(found.construct, THIS, RECORD, INFO)
        if m.r32(THIS + TABLE[self.game]) != found.table:
            raise Differs("the constructor leaves the screen another table of functions than the update's")
        self.palettes = tuple(bytes(m.mem[THIS + at - RAM:THIS + at - RAM + 6]) for at in PALETTES)
        if self.rooms != 2 or self.palettes[0] == self.palettes[1]:
            raise RuntimeError(f"the constructor asks for {self.rooms} palettes' room and leaves the screen "
                               f"{len(set(self.palettes))} unlike, not two")

    def tick(self):
        """an update of the screen, and where it stores in the screen beside
        the fields the model names"""
        self.asked, self.keyed, self.changed = [], [], 0
        self.m.stubs, self.m.stores = self.updating, set()
        self.m.call(self.code.update, THIS)
        self.stray = sorted(at - THIS for at in self.m.stores - self.named if THIS <= at < RECORD)

    def fields(self):
        """what the screen holds of what the model names: `palette` is which
        of its two the font draws through, or none where the two it holds
        are no longer the two it was built with"""
        m = self.m
        got = {name: getattr(m, read)(THIS + at) for name, (at, read) in SCREEN[self.game].items()}
        held = tuple(bytes(m.mem[THIS + at - RAM:THIS + at - RAM + 6]) for at in PALETTES)
        return dict(got, palette={self.palettes: 0, self.palettes[::-1]: 1}.get(held))


def edited(game_key, placed, **fields):
    """a screen's record and its bytes with some of its fields, or sides of
    its rect, set; Oddysee keeps a copy of the corner before the rect"""
    game = game_setup(game_key)
    fmt, out, record = game["tlv"], bytearray(placed.words), placed.record._replace(**fields)
    layout = {name: word for word, name, *_ in game["schema"][struct.unpack_from("<I", out, 4)[0] & 0xFFFF]}
    for name in fields:
        if FIELDS.get(name) in layout:
            struct.pack_into("<h", out, fmt["header_len"] + 2 * layout[FIELDS[name]], getattr(record, name))
    if game_key == "AO":
        struct.pack_into("<h", out, fmt["rect_off"] - 4, record.x1)
    struct.pack_into("<h", out, fmt["rect_off"], record.x1)
    struct.pack_into("<h", out, fmt["rect_off"] + 4, record.x2)
    return record, bytes(out)


def length(game_key, held, text):
    """the tick a message shown from a screen's first ends on: the one that
    steps past the last of its characters, or past the end of a blank one"""
    world = lcd.World(game_key, held)
    return sum(world.measure(code) for code in text or b"\0") // lcd.SPEED[game_key] + 1


def made_up(game_key, screens, held):
    """the jobs of the screens set by hand to what no placed one holds, over
    the tables an overlay holds"""
    spare = max(at for at, text in enumerate(held.messages) if not text)
    ranged = next(placed for placed in screens if placed.record.low < placed.record.high)
    first = next(placed for placed in screens if held.messages[placed.record.first])
    codes = bytes(code for code in (*range(0x21, 256), *range(1, 0x21))
                  if not max(MESSAGE_BUTTONS) < code <= lcd.LAST_BUTTON)

    def job(name, placed, ticks=2000, camera=None, offset=0, seed=None, on=(), later=(), text=(), **fields):
        record, words = edited(game_key, placed, **fields)
        return Job(name, record, words, placed.left * FP if camera is None else camera, offset, seed, on, later, text,
                   ticks, True)

    def twice(text):
        """the ticks a message is shown twice through in, or a made-up
        screen's own where the model refuses to measure it, which its run
        names"""
        try:
            return 2 * length(game_key, held, text) + 8
        except ValueError:
            return 2000

    out = [job(f"a screen on message {at} alone", screens[at % len(screens)], twice(text), first=at, low=at, high=at,
               second=at, switch=0)
           for at, text in enumerate(held.messages) if text]
    out += [job("a screen whose range of ids lies the wrong way round", ranged, 4000, low=ranged.record.high,
                high=ranged.record.low),
            job("a screen whose first pick is of the dice's last byte", ranged, 4000, seed=255),
            job("a screen a screen wide", first, x2=first.record.x1 + WIDE),
            job("a screen of no width", first, x2=first.record.x1),
            job("a screen under a camera half a unit right of its own", first, camera=first.left * FP + FP // 2),
            job("a screen under a camera a quarter unit left of its own", first, camera=first.left * FP - FP // 4),
            job("a screen under a camera left of the path's origin", first,
                camera=-(first.record.x2 - first.record.x1) * FP // 3 - FP // 2,
                x1=5, x2=5 + first.record.x2 - first.record.x1),
            job("a screen under a camera past its panel", first, camera=first.record.x2 * FP + 3 * FP // 4),
            job("a screen on a message made up of every code the font answers", first, twice(codes),
                text=((spare, codes),), first=spare, low=spare, high=spare, second=spare, switch=0)]
    if game_key == "AO":
        out.append(job("a screen under a screen manager that takes an offset from its camera", first, offset=OFFSET))
    else:
        toggled = next(placed for placed in screens if placed.record.switch > lcd.ALWAYS
                       and held.messages[placed.record.first] and held.messages[placed.record.second])
        switch = toggled.record.switch
        out += [job("a screen whose switch is written on", toggled, on=(switch,)),
                job("a screen whose switch is written on as it runs", toggled, 4000, later=((700, switch),)),
                job("a screen on the switch that always reads on", toggled, switch=lcd.ALWAYS),
                job("a screen on the switch of none, written on", toggled, on=(lcd.NONE,), switch=lcd.NONE),
                job("a screen on the table's last switch, written on", toggled, on=(255,), switch=255)]
    return [made if made.seed is not None else made._replace(seed=(100 + 7 * k) & 255) for k, made in enumerate(out)]


def run(game_key, console, held, job):
    """a screen's run on the disc's code and on the model: what it covered"""
    own = set(held.places)
    for message, text in job.text:
        held = held._replace(places=held.places[:message] + [TEXT] + held.places[message + 1:],
                             messages=held.messages[:message] + [text] + held.messages[message + 1:])
    world = lcd.World(game_key, held, job.seed, job.camera, job.on)

    def differ(when, what, disc, ours):
        if disc != ours:
            raise Differs(f"{job.name}, {when}: {what}: the disc's {disc}, the model's {ours}")

    def compare(when):
        for name, value in console.fields().items():
            differ(when, f"the screen's {name}", value, getattr(model, name))
        differ(when, "the dice's cursor", console.m.r8(console.code.cursor), world.dice)
        differ(when, "what the game's call for a sound is handed", console.asked, world.sounds)
        differ(when, "where the update stores in the screen beside what the model names", console.stray, [])
        if len(console.keyed) != len(console.asked) or console.changed:
            raise Differs(f"{job.name}, {when}: the engine's player keys {len(console.keyed)} times for "
                          f"{len(console.asked)} askings and changes a voice's pitch {console.changed} times")

    before, when = console.m.steps, "as constructed"
    try:
        console.build(job)
        model = lcd.Screen(world, job.record)
        compare(when)
        seen, texts, keyed = collections.Counter(begun=1), {model.message}, set()
        for tick in range(1, job.ticks + 1):
            when = f"tick {tick}"
            for at, switch in job.later:
                if at == tick:
                    console.write(switch)
                    world.on.add(switch)
            cut, palette, dice, world.sounds = model.cut, model.palette, world.dice, []
            console.tick()
            model.update()
            compare(when)
            keyed |= set(console.keyed)
            code = world.char(model.cut)
            if model.palette != palette:
                seen["begun"] += 1
                texts.add(model.message)
            if model.cut != cut:
                seen["moves"] += 1
                seen["spaces" if code == lcd.SPACE else "asked" if world.sounds else "passed"] += 1
                seen["ends"] += bool(world.sounds) and not code
            seen["rolls"] += (world.dice - dice) & 255
    except Fault as e:
        raise Fault(f"{job.name}: {e}") from None
    except ValueError as e:
        raise Differs(f"{job.name}, {when}: {e}") from None
    return Tally(int(not job.made), int(job.made), job.ticks, texts=frozenset(texts & own), table=len(own),
                 keyed=frozenset(keyed), steps=console.m.steps - before, code=console.code,
                 **{name: seen[name] for name in ("begun", "moves", "asked", "ends", "spaces", "passed", "rolls")})


@functools.lru_cache(maxsize=None)
def opened(image, game_key, ovl, base):
    """an overlay's screens in a machine, kept between a worker's jobs, with
    the tables it holds"""
    disc = Disc(image)
    exe, blob = Image(executable(disc)[1]), disc.read(*disc.files[ovl])
    held = lcd.tables(game_key, read_dice(disc), exe, blob, base)
    if not lcd.merged(held):
        raise RuntimeError("ids of one text lie in two places, or two texts in one")
    table = base + 4 * lead_place(blob, len(held.places))[0]
    return Console(game_key, exe, blob, base, lcd.code(game_key, blob, base, exe), table), held


def check(work):
    """a screen's run in an overlay: what it covered, or how it failed"""
    image, game_key, ovl, base, job = work
    try:
        return run(game_key, *opened(image, game_key, ovl, base), job)
    except (Differs, Fault, RuntimeError, ValueError) as e:
        return str(e)


def report(disc, ovl, got):
    """an overlay's line of the report, and whether its runs agree"""
    errors = [r for r in got if isinstance(r, str)]
    if errors or not got:
        return f"{disc} {ovl}: {errors[0] if errors else 'no screen was run'}", False
    total = {name: sum(getattr(r, name) for r in got) for name in Tally._fields
             if name not in ("texts", "table", "keyed", "code")}
    shown, keyed, code = set().union(*(r.texts for r in got)), set().union(*(r.keyed for r in got)), got[0].code
    sides = [str(left) if left == right else f"{left} and {right}" for left, right in sorted(keyed)]
    return (f"{disc} {ovl}: the disc's code and the model agree over {total['placed']} placed screens and "
            f"{total['made_up']} made up, {total['ticks']:,} ticks, {total['begun']:,} messages begun, "
            f"{len(shown)} of the table's {got[0].table} texts among them, {total['moves']:,} moves of the cut, "
            f"{total['asked']:,} of them asked for the sound, {total['ends']:,} at a message's end, "
            f"{total['spaces']:,} onto a space and {total['passed']:,} left unasked on an even one, "
            f"{total['rolls']:,} bytes of the dice rolled, each asking keyed at {' or '.join(sides) or 'nothing'} a "
            f"side, in {total['steps']:,} instructions; constructor {code.construct:#x}, update {code.update:#x}"), True


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--game", choices=sorted(GAMES), required=True)
    ap.add_argument("--disc", nargs="+", help="the game's disc images, both of Exoddus's "
                    "(default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    ap.add_argument("--overlay", action="append",
                    help="an overlay to run, as often as wanted (default every one holding the routines)")
    ap.add_argument("--ticks", type=int, default=4000,
                    help="the ticks a placed screen is run for, at least one (default 4000)")
    ap.add_argument("--seed", type=int, default=1)
    args = ap.parse_args(argv)
    env = GAMES[args.game]["env"]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    if args.ticks < 1:
        ap.error("--ticks is at least one")
    discs = [Disc(image) for image in images]
    screens = lcd.placed(discs, args.game)
    if not screens:
        sys.exit(f"the discs place no {lcd.NAMES[args.game]}")
    jobs = [Job(f"{placed.short} P{placed.path} #{placed.place}", placed.record, placed.words, placed.left * FP, 0,
                (args.seed * 31 + 7 * k) & 255, (), (), (), args.ticks, False) for k, placed in enumerate(screens)]
    holders, tables = [], None
    for image, disc in zip(images, discs):
        name = executable(disc)[0]
        try:
            blobs, base = lcd.overlays(disc, args.game)
        except RuntimeError as e:
            sys.exit(f"{name}: {e}")
        holders += [(image, name, ovl, base) for ovl in blobs if not args.overlay or ovl in args.overlay]
        if tables is None and blobs:
            ovl = next(iter(blobs))
            tables = lcd.tables(args.game, read_dice(disc), Image(executable(disc)[1]), blobs[ovl], base)
    missing = sorted(set(args.overlay or ()) - {ovl for _, _, ovl, _ in holders})
    if missing or not holders:
        sys.exit(f"no LCD screen in {', '.join(missing) or 'any overlay of the discs'}")
    jobs += made_up(args.game, screens, tables)
    with ProcessPoolExecutor() as pool:
        results = list(pool.map(check, [(image, args.game, ovl, base, job) for image, _, ovl, base in holders
                                        for job in jobs], chunksize=1))
    lines = [report(name, ovl, results[k * len(jobs):(k + 1) * len(jobs)])
             for k, (_, name, ovl, _) in enumerate(holders)]
    for line, _ in lines:
        print(line)
    failed = sum(not ok for _, ok in lines)
    if failed:
        sys.exit(f"{failed} of {len(lines)} overlays differ from the model or would not run")


if __name__ == "__main__":
    main()
