#!/usr/bin/env python3
"""Run a disc's own bursts, evil farts and slap locks' whirlwinds beside the
models of them: each object's routines, found by their shape and run in
tools/oddmap/r3000.py's interpreter, against tools/oddmap/flight.py over the
same dice, comparing on every frame each call for a sound the object asks
for, with what the call is handed, the dice's cursor, and whether it is gone.

    python3 tools/flight_verify.py --game AO                    # the bursts
    python3 tools/flight_verify.py --game AE --disc <disc 1> <disc 2>
    python3 tools/flight_verify.py --game AE --overlay F2.OVL --places 16

--disc defaults to $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE, the latter holding
both of Exoddus's images. The bursts are a falling item's, as its update makes
them: in Oddysee one of stones and one of sticks after it, of 25 pieces each,
and in Exoddus one of 25 stones, or of 20 sticks in the Bonewerkz; the
Shrykull's of 20 purple sparks in both games; Oddysee's rolling ball's of 150
stones and its explosion's two of 20 sparks beside the model of it, each on
the frame it bursts into them; in Exoddus a slap lock's of 15 green sparks, an
explosion's of 20 sparks, a small explosion's of 6 and the two of 10 a
Greeter's zap makes, the slap lock's and the last two shifting a byte of their
speeds by 11 where the rest shift it by 13; and in both games a mine's blast
beside the model of it, its 35 stones as it is made and 20 sparks on each
frame it bursts into them; each at full scale and at half. An evil fart is run
as Abe lets it out, and as he takes it over, by the routine of its table that
does so, and then at rest or steered each way of the pad, held until its speed
is the top and let go. A whirlwind is a slap lock's, sent to the lock's door
and setting its switch, its constructor finding the door's own record under a
path of one camera whose list holds it, and its orb and the orb's spirits made
and updated by their own routines after it in the engine's list: each lock the
game places with a ghost once, and the first of an overlay's from every place.
Each runs from --places places of the dice spread over the 256, 16 by default.

What else an object's routines call is the engine's, and is answered: what an
update asks of the events, nothing; an allocation, a block of its own; the
frames of a spirit's animation, the count the viewer's tables hold; any other
routine a constructor calls, a block of its own whose first word points into
it, as a handle does; and one an update calls, the object it is handed, or
else a block they all share. The roll of the dice runs, as does what stores at
most one value through its first argument and calls nothing, the engine's
product and quotient among them, and the spirits' own routines.

The disc's code is what answers here: the model is right as far as the two
agree, and the first thing they differ on is named with its object, its place
of the dice and its frame.
"""
import argparse
import collections
import json
import os
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import flight, flow, records, soundcode  # noqa: E402
from oddmap.disc import Disc  # noqa: E402
from oddmap.fixed import FP, fpmul  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.objects import Linked, linking, slots  # noqa: E402
from oddmap.r3000 import RAM, SIZE, STACK, Fault, Machine, signed  # noqa: E402

THIS, PATH, SCRATCH = 0x801C0000, 0x801DF000, 0x801E0000
BLOCK, DEAD = 0x2000, 0x40000
START = 1000                        # the frame an object is made on
LONGEST = 1200                      # the frames a run follows an object for at the most
NAMES = {"burst": "particle burst", "fart": "evil fart", "whirl": "slap lock orb whirl wind"}
# what an object bursts into, by the game: each burst the frame after the object is made that it is
# made on, its pieces, its kind, how far it shifts a byte of its speeds and the share of the object's
# scale it flies at
BLAST, TWICE = "a blast's", "an explosion's two"
BURSTS = {
    "AO": {
        "a falling item's": ((0, 25, 0, 13, FP), (0, 25, 1, 13, FP)),
        "a rolling ball's": ((0, 150, flight.STONES, 13, FP),),
        "the Shrykull's": ((0, 20, flight.PURPLE, 13, FP),),
        TWICE: tuple((at, 20, flight.SPARKS, 13, flight.DRAWN) for at in flight.EXPLODED),
        BLAST: ((0, flight.BOMB, flight.STONES, 13, FP),
                *((at, 20, flight.SPARKS, 13, flight.BLAST) for at in flight.SPARKED)),
    },
    "AE": {
        "a falling item's stones": ((0, 25, 0, 13, FP),),
        "a falling item's sticks": ((0, 20, 1, 13, FP),),
        "an explosion's": ((0, 20, 3, 13, FP),),
        "a small explosion's": ((0, 6, 3, 11, FP),),
        "a Greeter's zap's": ((0, 10, 3, 11, FP), (0, 10, 3, 11, FP)),
        "a slap lock's": ((0, 15, flight.GREEN, 11, FP),),
        "the Shrykull's": ((0, 20, flight.PURPLE, 13, FP),),
        BLAST: ((0, flight.BOMB, flight.STONES, 13, FP),
                *((at, 20, flight.SPARKS, 13, flight.BLAST) for at in flight.SPARKED)),
    },
}
MODELS = {BLAST: flight.Bomb, TWICE: flight.Explosion}  # the objects a model bursts over frames, as their updates do
SPIRIT = "ChantOrb_Particle"        # the animation a spirit is drawn in
WAYS = ("right", "left", "down", "up")
LW, LH, LHU, ORI, ADDIU = 35, 33, 37, 13, 9

Tally = collections.namedtuple("Tally", "runs calls lasted steps")


class Differs(Exception):
    """the disc's code and the model part ways"""


class Console:
    """a unit's code, the executable's with an overlay over it where the
    object's routines lie in one, in a machine of its own, the engine's
    services the routines call answered and the calls for a sound gathered,
    each with the frame the engine is on"""
    def __init__(self, linked, found, voice, frame, name):
        self.linked, self.found, self.frame = linked, found, frame
        self.unit, self.exe = linked.units[name], linked.exe
        self.m = Machine()
        for unit in (self.exe, self.unit):
            self.m.load(unit.img.load, unit.img.data[unit.img.head:])
        self.base = -(-max(self.exe.img.end, self.unit.img.end) // 0x10000) * 0x10000
        self.heap, self.making, self.asked, self.special = self.base, False, [], {}
        self.dice = bytes(self.m.mem[found.dice - RAM:found.dice - RAM + 256])
        self.players = {r: name for r, (name, _handed) in found.routines.items()} | {voice: "voice"}

    def holder(self, routine):
        return self.unit if self.unit.img.holds(routine) else self.exe

    def calls(self, routine):
        return self.holder(routine).calls.get(routine, ())

    def handed(self, routine, k):
        """{each call a routine makes: (the routine called, its k-th argument)}"""
        made = self.holder(routine).flow(routine)
        return {site: (target, flow.argument(state, k)) for site, (target, state) in made.calls.items()}

    def fresh(self, handle=True):
        """a block of its own, as a handle its first word pointing into it"""
        at, self.heap = self.heap, self.heap + BLOCK
        if self.heap > THIS:
            raise Fault("the blocks handed out run into the object")
        self.m.mem[at - RAM:at - RAM + BLOCK] = bytes(BLOCK)
        if handle:
            self.m.w32(at, at + 0x100)
        return at

    def answer(self, m):
        if self.making:
            return self.fresh()
        a0 = m.r[4]
        return a0 if RAM <= a0 < RAM + SIZE else SCRATCH

    def stub(self, run):
        """answer what the routines that run call, but for what runs with
        them, and gather what plays a sound"""
        run = set(run) | {self.found.roll}
        run |= {t for r in list(run) for _s, t in self.calls(r)
                if t not in self.players and self.holder(t).kept(t) is not None}
        stubs = {t: self.answer for r in run for _s, t in self.calls(r) if t not in run}
        stubs.update({routine: self.gather(name) for routine, name in self.players.items()})
        stubs.update(self.special)
        self.m.stubs = stubs

    def gather(self, name):
        handed = (soundcode.HANDED[self.linked.key]["voice"].index("object") if name == "voice"
                  else len(soundcode.CALLS[self.linked.key].get(name) or soundcode.PLAYERS.get(name) or ()))

        def ask(m):
            self.asked.append((m.r32(self.frame), name, *(signed(v) for v in m.r[4:4 + handed])))
            return 0
        return ask

    def reset(self, cursor):
        """a run begun: the objects' memory clear, the dice at a place and the
        engine on the frame the objects are made on"""
        self.heap, self.asked = self.base, []
        self.m.mem[THIS - RAM:PATH - RAM] = bytes(PATH - THIS)
        self.m.w8(self.found.cursor, cursor)
        self.m.w32(self.frame, START)
        self.m.w32(SCRATCH, SCRATCH + 0x100)

    def make(self, routine, *args):
        """a constructor run, its arguments past the fourth on the stack"""
        for k, v in enumerate(args[4:]):
            self.m.w32(STACK + 16 + 4 * k, v)
        self.making = True
        try:
            self.m.call(routine, *args[:4])
        finally:
            self.making = False

    def dead(self, at):
        return bool(self.m.r32(at) & DEAD)


def tables(linked, word):
    """{each unit holding the object a word names: (its constructor, its update)}"""
    out = {}
    for (name, table), held in linked.tables.items():
        if word in linked.names(name, table):
            unit = linked.units[name]
            undone = {held[0]} | {t for _s, t in unit.calls.get(held[0], ())}
            made = [m.entry for m in linked.makers[name] if m.table == table and m.own and m.entry not in undone]
            out[name] = (made[0], held[1], held)
    return out


def frame_word(linked, update):
    """the word of the engine's frame count: the one the executable keeps in
    what a burst's update hands a bounce's call, its life left"""
    for _site, (_target, state) in linked.exe.flow(update).calls.items():
        for k in range(4):
            hit = re.findall(r"\bw\[(0x8[0-9a-f]+)\]", flow.text(flow.argument(state, k), answered))
            if len(hit) == 1:
                return int(hit[0], 16)
    raise RuntimeError("no call of a burst's update is handed the engine's frame count")


def answered(value):
    """a call's answer, said as one"""
    return "ret" if value[0] == "ret" else None


def named(unit, routine):
    """[(an instruction's address, its word, the address it names)] of a
    routine, each address the code builds or reaches by name"""
    words = [unit.word(addr) for addr in range(routine, unit.end(routine), 4)]
    return [(routine + 4 * k, w, addr) for k, (addr, _whole, w) in enumerate(linking(words))]


def through(unit, routine, ops):
    """[(a word the routine loads by name, the offset it then loads through
    it with one of ops)] in the routine's order"""
    out, loaded = [], {}
    for _at, w, addr in named(unit, routine):
        op, rs, rt = w >> 26, w >> 21 & 31, w >> 16 & 31
        if op in ops and rs in loaded:
            out.append((loaded[rs], signed(w & 0xFFFF, 16)))
        if op == LW and addr is not None:
            loaded[rt] = addr
        elif rt in loaded and op not in (40, 41, 43):
            loaded.pop(rt, None)
    return out


def run_bursts(console, made, places):
    """a game's bursts, from each place of the dice, a blast's and Oddysee's
    explosion's beside the models of them and the rest beside the model's
    bursts"""
    construct, update, _held = made
    console.stub([construct, update])
    runs, calls, lasted = 0, 0, collections.Counter()
    for name, schedule in BURSTS[console.linked.key].items():
        for scale in (FP, FP // 2):
            for cursor in places:
                console.reset(cursor)
                world, disc = flight.World(console.linked.key, console.dice, cursor, START), []

                def burst(frame):
                    for at, pieces, kind, shift, share in schedule:
                        if START + at == frame:
                            slot = THIS + 0x1000 * len(disc)
                            console.make(construct, slot, 100 * FP, 100 * FP, pieces, fpmul(share, scale), kind,
                                         shift)
                            disc.append(slot)

                burst(START)
                if name in MODELS:
                    bomb = MODELS[name](world, scale)
                    ours, turn = lambda: bomb.bursts, bomb.update
                else:
                    made_ = [flight.Burst(world, pieces, kind, shift, fpmul(share, scale))
                             for _at, pieces, kind, shift, share in schedule]
                    ours = lambda: made_  # noqa: E731

                    def turn(world):
                        for one in made_:
                            if not one.dead:
                                one.update(world)
                where = f"{name} bursts at scale {scale / FP}, from place {cursor} of the dice"

                def steps(frame):
                    if frame > START:
                        burst(frame)
                    for slot in disc:
                        if not console.dead(slot):
                            console.m.call(update, slot)
                    turn(world)
                lasted[compare(where, console, world, lambda: [b.dead for b in ours()],
                               lambda: [console.dead(slot) for slot in disc], steps)] += 1
                runs, calls = runs + 1, calls + len(world.asked)
    return Tally(runs, calls, lasted, console.m.steps)


def own(console, routines):
    """the routines given and what they call of the unit's own, the object's,
    but for what makes another object"""
    makers = {m.entry for m in console.linked.makers[console.unit.name]}
    out, front = set(routines), list(routines)
    while front:
        for _s, t in console.calls(front.pop()):
            if console.unit.img.holds(t) and t not in out and t not in makers:
                out.add(t)
                front.append(t)
    return out


def event(console, update):
    """what an update asks of the events first, handing it which"""
    return next(t for _s, (t, a) in sorted(console.handed(update, 0).items()) if a[0] == "lit")


def run_farts(console, made, places):
    """a unit's evil fart let out, and taken over, at rest and steered"""
    construct, update, held = made
    unit, mine = console.unit, own(console, (construct, update))
    possess = [r for r in held if r and unit.img.holds(r) and r not in mine and not unit.calls.get(r)
               and any(w >> 26 == ORI and w & 0xFFFF == flight.POSSESSED for _a, w, _n in named(unit, r))]
    if len(possess) != 1:
        raise RuntimeError(f"{len(possess)} routines of the fart's table set {flight.POSSESSED}, expected one")
    steer = [r for r in mine if any(w >> 26 == ADDIU and w & 0xFFFF == flight.STEP for _a, w, _n in named(unit, r))]
    if len(steer) != 1:
        raise RuntimeError(f"{len(steer)} of the fart's routines add {flight.STEP} to a speed, expected one")
    halves = [addr for _a, w, addr in named(unit, steer[0]) if w >> 26 == LHU and addr is not None]
    pad = next(addr for _a, w, addr in named(unit, steer[0]) if w >> 26 == ADDIU and addr is not None)
    masks = list(dict.fromkeys(addr for addr in halves if addr != halves[0] and not pad <= addr < pad + 0x100))
    if len(masks) != len(WAYS):
        raise RuntimeError(f"the fart's steering reads {len(masks)} ways of the pad, expected {len(WAYS)}")
    heroes = {word for word, _off in through(unit, update, (LH, LHU))}
    if len(heroes) != 1:
        raise RuntimeError(f"the fart's update reads a halfword through {len(heroes)} words of the executable's")
    console.special = {event(console, update): lambda m: 0}
    console.stub(mine)
    runs, calls, lasted = 0, 0, collections.Counter()
    for possessed in (False, True):
        for cursor in places:
            for way in (None,) + (WAYS if possessed else ()):
                console.reset(cursor)
                console.m.w32(next(iter(heroes)), console.fresh())
                console.m.w16(halves[0], 0)
                console.make(construct, THIS, 100 * FP, 100 * FP, 0, 0)
                if possessed:
                    console.m.call(possess[0], THIS)
                world = flight.World("AE", console.dice, cursor, START)
                model, pressed = flight.Fart(world, possessed), {"held": way is not None}
                bit = console.m.r16(masks[WAYS.index(way)]) if way else 0
                where = (f"the evil fart {'taken over' if possessed else 'let out'}{f', steered {way}' if way else ''}"
                         f", from place {cursor} of the dice")

                def steps(frame):
                    console.m.w16(pad, bit if pressed["held"] else 0)
                    if not console.dead(THIS):
                        console.m.call(update, THIS)
                    if not model.dead:
                        model.update(world, (way,) if pressed["held"] else ())
                    if pressed["held"] and max(abs(model.vx), abs(model.vy)) >= flight.TOP:
                        pressed["held"] = False
                lasted[compare(where, console, world, lambda: [model.dead], lambda: [console.dead(THIS)],
                               steps)] += 1
                runs, calls = runs + 1, calls + len(world.asked)
    return Tally(runs, calls, lasted, console.m.steps)


def run_whirls(console, made, places, locks, frames):
    """a unit's slap locks' whirlwinds, each lock once and the first from
    each place of the dice"""
    construct, update, _held = made
    made_by = console.handed(construct, 0)
    alloc_site = next(s for s, (_t, a) in made_by.items() if any(b == ("ret", s) for _u, b in made_by.values()))
    alloc = made_by[alloc_site][0]
    orb_made = next(t for _s, (t, a) in made_by.items() if a == ("ret", alloc_site))
    walked = [(s, t, a) for s, (t, a) in sorted(made_by.items()) if a[0] == "at"]
    path = one({a for _s, _t, a in walked}, "the path the whirlwind's constructor walks")[2]
    second = console.handed(construct, 1)
    after = {t for s, t, _a in walked if any(("ret", w) in seen(second[s][1]) for w, _t, _b in walked)}
    first = one({t for _s, t, _a in walked} - after, "the routine for a camera's first record")
    nxt = one(after, "the routine for a camera's next record")
    asked = console.handed(update, 0)
    sends, (_ret, found_at) = next((t, a) for _s, (t, a) in asked.items() if a[0] == "ret")
    find = asked[found_at][0]
    maker = next(m for m in console.linked.makers["EXE"] if m.entry == orb_made)
    orb_update = slots(console.exe, maker.table)[1]
    born = console.handed(orb_update, 0)
    spirit = next(t for _s, (t, a) in born.items() if a[0] == "ret" and born[a[1]][0] == alloc)
    counted = console.handed(spirit, 1)
    count = one({counted[part[1]][0] for _s, (t, a) in counted.items() if t == console.found.roll
                 for part in uncut(a)[2:] if uncut(a)[0] == "op" and part[0] == "ret"},
                "what a spirit's constructor counts its frames by")
    bounds = [off for word, off in through(console.unit, construct, (LHU, LH)) if word == path]
    run = {construct, update, orb_made, orb_update, sends, spirit} | {t for _s, t in console.calls(sends)}
    orb = {}

    def allocate(m):
        orb.setdefault("made", []).append(console.fresh(handle=False))
        return orb["made"][-1]
    console.special = {event(console, update): lambda m: 0, alloc: allocate, first: lambda m: console.door,
                       nxt: lambda m: 0, find: lambda m: orb["at"], count: lambda m: frames}
    console.stub(run)
    runs, calls, lasted = 0, 0, collections.Counter()
    for n, (where, door, words, switch, _paths) in enumerate(locks):
        for cursor in places if not n else places[:1]:
            console.reset(cursor)
            console.door = console.fresh() if words else 0
            if words:
                console.m.mem[console.door - RAM:console.door - RAM + len(words)] = words
            console.m.mem[PATH - RAM:PATH - RAM + 0x40] = bytes(0x40)
            for off in bounds:
                console.m.w16(PATH + off, 1)
            console.m.w32(path, PATH)
            orb["made"] = []
            console.make(construct, THIS, door, switch, 100 * FP, 100 * FP, FP)
            if not words:
                if not console.dead(THIS) or orb["made"]:
                    raise Differs(f"{where}: its path places no door {door}, and the disc makes its whirlwind")
                lasted[0] += 1
                runs += 1
                continue
            orb["at"] = one(set(orb["made"]), "the orb the whirlwind's constructor allocates")
            if console.m.r32(orb["at"] + console.linked.kept) != maker.table:
                raise Differs(f"{where}: the orb's constructor leaves it another table than its update's")
            world = flight.World("AE", console.dice, cursor, START)
            model, gone = flight.Whirl(world, frames), {"orb": False}

            def steps(frame):
                if not console.dead(THIS):
                    console.m.call(update, THIS)
                if not gone["orb"]:
                    console.m.call(orb_update, orb["at"])
                    gone["orb"] = console.dead(orb["at"])
                if not model.dead:
                    model.update(world)
            lasted[compare(f"{where}, from place {cursor} of the dice", console, world,
                           lambda: [model.orb.dead, model.dead], lambda: [gone["orb"], console.dead(THIS)],
                           steps)] += 1
            runs, calls = runs + 1, calls + len(world.asked)
    return Tally(runs, calls, lasted, console.m.steps)


def uncut(value):
    """a value with the cuts around it taken off"""
    while value[0] == "cut":
        value = value[2]
    return value


def seen(value):
    """the parts of a value, one of several each of its own"""
    return value[1] if value[0] == "one" else {value}


def one(found, what):
    if len(found) != 1:
        raise RuntimeError(f"{len(found)} candidates for {what}, expected one")
    return next(iter(found))


def compare(where, console, world, model, disc, steps):
    """an object run frame by frame on both sides until it is gone, which
    one that has made nothing yet is not: the frames it lasted"""
    for frame in range(START, START + LONGEST):
        console.m.w32(console.frame, frame)
        world.frame = frame
        steps(frame)
        asked = [a for a in console.asked if a[0] == frame]
        mine = [a for a in world.asked if a[0] == frame]
        if asked != mine:
            raise Differs(f"{where}, frame {frame - START}: the disc asks for {asked}, the model {mine}")
        if console.m.r8(console.found.cursor) != world.cursor:
            raise Differs(f"{where}, frame {frame - START}: the dice's cursor at {console.m.r8(console.found.cursor)}"
                          f" on the disc, at {world.cursor} in the model")
        gone, ours = disc(), model()
        if gone != ours:
            raise Differs(f"{where}, frame {frame - START}: gone on the disc {gone}, in the model {ours}")
        if gone and all(gone):
            return frame - START
    raise Differs(f"{where}: still there {LONGEST} frames on")


def locks(discs, linked):
    """(where, its door's number, the door's record or None where its path
    places no such door, the switch it sets, the overlays its path loads)
    for each slap lock with a ghost the game places"""
    placed = records.placed(discs, "AE", ("SlapLock", "Door"))
    doors = collections.defaultdict(dict)
    for p in placed:
        if p.object["name"] == "Door":
            doors[p.short, p.path].setdefault(p.object["fields"]["door_number"], p.words)
    return [(f"the whirlwind of the slap lock at {p.short} P{p.path} ({p.object['x1']},{p.object['y1']})",
             p.object["fields"]["target_tomb_id_1"], doors[p.short, p.path].get(p.object["fields"]["target_tomb_id_1"]),
             p.object["fields"]["target_tomb_id_2"], set(linked.paths.get((p.short, p.path), ())))
            for p in placed if p.object["name"] == "SlapLock" and p.object["fields"]["has_ghost"]]


def report(disc, unit, what, got):
    """a run's line of the report, and whether it agrees"""
    if isinstance(got, str):
        return f"{disc} {unit}: {what}: {got}", False
    spans = ", ".join(f"{n} after {frames}" for frames, n in sorted(got.lasted.items()))
    return (f"{disc} {unit}: {what}: the disc's code and the model agree over {got.runs:,} runs and "
            f"{got.calls:,} calls for a sound, gone {spans} frames, in {got.steps:,} instructions"), True


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--game", choices=sorted(GAMES), required=True)
    ap.add_argument("--disc", nargs="+", help="the game's disc images, both of Exoddus's "
                    "(default $ODDWORLD_DISC_AO or $ODDWORLD_DISC_AE)")
    ap.add_argument("--overlay", action="append", help="an overlay to run, as often as wanted (default every one)")
    ap.add_argument("--places", type=int, default=16, help="the places of the dice each object runs from")
    args = ap.parse_args(argv)
    env = GAMES[args.game]["env"]
    images = args.disc or [p for p in os.environ.get(env, "").split(os.pathsep) if p]
    if not images:
        ap.error(f"no disc image: pass --disc or set ${env}")
    discs = [Disc(image) for image in images]
    linked = Linked.read(discs, args.game)
    found, classes = soundcode.tables(linked, soundcode.HANDED[args.game])
    voice = one({entry for (unit, entry) in classes["voice"].routines if unit == "EXE"}, "the voice's routine")
    places = sorted({256 * k // max(1, min(args.places, 256)) for k in range(max(1, min(args.places, 256)))})
    bursts = tables(linked, NAMES["burst"])
    frame = frame_word(linked, bursts["EXE"][1])
    sprites = json.loads((HERE.parent / "public" / f"sprites_{args.game.lower()}.json").read_text())
    frames = len(sprites["anims"].get(SPIRIT, {}).get("frames", ()))
    placed = locks(discs, linked) if tables(linked, NAMES["whirl"]) else []
    placed.sort(key=lambda lock: lock[2] is None)
    lines = []
    for what in ("burst", "fart", "whirl"):
        for name, made in sorted(tables(linked, NAMES[what]).items()):
            if args.overlay and name not in args.overlay:
                continue
            try:
                console = Console(linked, found, voice, frame, name)
                if what == "burst":
                    got = run_bursts(console, made, places)
                elif what == "fart":
                    got = run_farts(console, made, places)
                else:
                    held = [lock for lock in placed if name in lock[4]] or [
                        (f"the whirlwind of the game's first lock, which {name}'s paths place none of", *lock[1:])
                        for lock in placed[:1]]
                    got = run_whirls(console, made, places, held, frames)
            except (Differs, Fault, RuntimeError) as e:
                got = str(e)
            lines.append(report(images[0].split("/")[-1], name, NAMES[what], got))
            print(lines[-1][0], flush=True)
    failed = sum(not ok for _, ok in lines)
    if failed:
        sys.exit(f"{failed} of {len(lines)} runs differ from the model or would not run")


if __name__ == "__main__":
    main()
