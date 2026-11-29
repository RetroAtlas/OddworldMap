#!/usr/bin/env python3
"""Hold the model of the SPU's decode, interpolator and envelope to a
console's own voice: the captures the test suite of PCSX-Redux's nugget
repository keeps, each a stretch of the ring of sound RAM into which the SPU
writes one voice, after its envelope and before its two sides, compared
sample for sample with tools/oddmap/spu.py over the body, the pitch and the
envelope words the capture's test keys; the levels the same suite's tests of
the envelope read of a voice, each held to the asserts its test makes; and
its test of two voices keyed apart, whose slow steps fall together.

    python3 tools/spu_verify.py                     # the checkout beside this repo, or $ODDWORLD_NUGGET's
    python3 tools/spu_verify.py --checkout <path> --each

The suite is another project's, under its own licence, and nothing of it is
in this tree: the captures, and the sources that say which body, pitch and
envelope words each was keyed with and what each test asserts, are read off
a checkout at the revision oddmap/paths.py pins. A capture is its ring from
the first sample on. That first sample is the newest the ring holds, the
voice a lap on; silence follows, to the frame drawn from the body's first
four samples, whose place in the ring is looked for; and every frame stands
at the level the model's envelope gives it. A capture taken long after its
key-on is looked for at every turn of the ring. A body whose first block is
filtered is tried with every two samples running of its own loop carried
into the key-on, the voice having gone round it since the upload.

A test of the envelope reads a voice's level where it leaves none and then
once a lap of the ring, and the model's reads are taken as its helper takes
them under every timeline a console leaves free: how far past the edge it
follows the key-on is serviced, whether a read at an edge finds that edge's
own sample stepped, how many samples on a key-off takes effect, and where
the clock every voice's steps fall by stands. The two agree where one
timeline holds every assert of every capture. The test of two voices is run
as its own run takes it, the two polled as they rise.

The captures are what answers here: the model is right as far as the two
agree, and the first sample they differ on is named with its capture.
"""
import argparse
import bisect
import collections
import copy
import itertools
import operator
import re
import struct
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from oddmap import spu  # noqa: E402
from oddmap.paths import NUGGET, NUGGET_COMMIT, NUGGET_ENV  # noqa: E402

SOURCE = "https://github.com/pcsx-redux/nugget"
SUITE = "tests/spu/spu"             # where a checkout keeps the suite
HEADER = struct.Struct("<4s3I")     # a capture's form, its header's size, and its lead-in and its period in bytes
UPLOADS = ("run_voice1_with_sample", "spu_adpcm_edge_run_capture_keep_on")  # the suite's calls that upload and key
BUILDS, BUILT = "spu_adpcm_edge_block", "sample"    # its call that writes a block of a body a test builds, and the body
REKEYS = "spu_voice1_keyon"         # its call that keys what was uploaded last
WORDS = ("adsrLo", "adsrHi")        # the registers it writes a voice's two envelope words to
CHECKS = "ASSERT_GOLDEN"            # what its checks of a capture end on
CAPTURES = ("spu_adsr_capture", "spu_adsr_capture_with_keyoff")    # its calls that read a voice's level
EQUAL, NEAR = "cester_assert_uint_eq", ("cester_assert_true", "spu_envx_near")  # its asserts of a level read
GRIDS = "adsr_grid_run"             # its call that keys two voices apart and times their steps
POLLED = ("ADSR_GRID_POLL", "ADSR_GRID_MAX_LAG", "ADSR_GRID_STEPS_A", "ADSR_GRID_STEPS_B")  # that call's numbers
TICKS = 768                         # the timer's ticks a sample, at the processor's clock
RING = 512                          # the frames a ring holds
EARLY = range(16)                   # how far into its ring a capture's first frame is looked for
LATE = range(0x4000, 0x4000 + RING)  # and how far before it, for a capture taken long after its key-on
LAPS = 64                           # the laps a loop is given to come round to where it stood
SERVICED = range(2, 4)              # how many samples past an edge the key-on written after it may be serviced
RELEASED = range(1, 8)              # and past a read's edge a key-off written after the read take effect
CLOCKS = range(32)                  # where the step clock may stand at an edge, every place of a period of 32
DEEP = 64                           # the macros an expression may be written out through
JOINS = (("*", operator.mul), ("<<", operator.lshift), ("<", operator.lt), ("==", operator.eq),
         ("&", operator.and_), ("|", operator.or_))     # the operators between two numbers, the tightest first
CALL = re.compile(r"\b(\w+)\s*\(")
LOOP = re.compile(r"\s*(?:(?:int|unsigned)\s+)?(\w+)\s*=\s*(\d+)\s*;\s*\1\s*<\s*(\d+)\s*;\s*\1\+\+\s*")
SILENT, KEY_ON, JUMP, MOVED, ENDS = "silent", "a key-on", "a loop's jump", "a jump past the first block", "an end"
Fit = collections.namedtuple("Fit", "off first before where")
Reach = collections.namedtuple("Reach", "filters shifts flags indices edges")
Capture = collections.namedtuple("Capture", "name pitch adsr kept fit reach why",
                                 defaults=(None, None, (), None, None, None))
Read = collections.namedtuple("Read", "test adsr count off bounds")
Timeline = collections.namedtuple("Timeline", "serviced sees released clock")
Grid = collections.namedtuple("Grid", "words delays poll lag first second least longest")


def expanded(text, macros):
    """an expression with the macros it uses written out as the
    preprocessor writes them, a function-like one's parameters each given
    its argument at once"""
    for _ in range(DEEP):
        used = next((found for found in re.finditer(r"\b[A-Za-z_]\w*", text) if found.group() in macros), None)
        if used is None:
            return text
        definitions = set(macros[used.group()])
        if len(definitions) != 1:
            raise ValueError(f"a macro the sources define {len(definitions)} ways: {used.group()}")
        ((params, body),) = definitions
        end = used.end() - 1
        if params is not None:
            opened = re.match(r"\s*\(", text[used.end():])
            if not opened:
                raise ValueError(f"a macro used with no arguments: {used.group()}")
            end = closing(text, used.end() + opened.end() - 1)
            given = parts(text[used.end() + opened.end():end])
            if len(given) != len(params):
                raise ValueError(f"{used.group()} given {len(given)} arguments, where it takes {len(params)}")
            body = re.sub(rf"\b(?:{'|'.join(map(re.escape, params))})\b",
                          lambda found: given[params.index(found.group())], body)
        text = f"{text[:used.start()]} {body} {text[end + 1:]}"
    raise ValueError(f"an expression whose macros are written out past {DEEP}")


def value(text, names=None, macros=None):
    """a C expression of whole numbers: brackets, `!`, `*`, `<<`, `<`, `==`,
    `&`, `|` and the conditional, over numbers, the names given and the
    macros given, written out"""
    text = expanded(text, macros or {})
    tokens = re.findall(r"0[xX][0-9a-fA-F]+[uU]?|\d+[uU]?|\w+|<<|==|[()|?:&!*<]", text)
    names, at = names or {}, 0
    unknown = ValueError(f"an expression the reader does not know: {text.strip()}")
    if "".join(tokens) != "".join(text.split()):
        raise unknown

    def take(token=None):
        nonlocal at
        if at == len(tokens) or token not in (None, tokens[at]):
            raise unknown
        at += 1
        return tokens[at - 1]

    def atom():
        token = take()
        if token == "!":
            return int(not atom())
        if token == "(":
            inner = choice()
            take(")")
            return inner
        if token in names:
            return names[token]
        if not token[0].isdigit():
            raise unknown
        return int(token.rstrip("uU"), 0)

    def joined(level):
        if level < 0:
            return atom()
        sign, join = JOINS[level]
        out = joined(level - 1)
        while at < len(tokens) and tokens[at] == sign:
            take()
            out = int(join(out, joined(level - 1)))
        return out

    def choice():
        out = joined(len(JOINS) - 1)
        if at < len(tokens) and tokens[at] == "?":
            take()
            yes = choice()
            take(":")
            no = choice()
            return yes if out else no
        return out

    out = choice()
    if at != len(tokens):
        raise unknown
    return out


def closing(text, at, pair="()"):
    """where the bracket opened at a place closes"""
    depth = 0
    for place in range(at, len(text)):
        depth += (text[place] == pair[0]) - (text[place] == pair[1])
        if not depth:
            return place
    raise ValueError("a bracket the suite's sources never close")


def parts(text, most=None):
    """a call's arguments, split at the commas outside any bracket, at most
    so many of them"""
    out, depth, start = [], 0, 0
    for place, char in enumerate(text):
        depth += (char == "(") - (char == ")")
        if char == "," and not depth and len(out) != most:
            out.append(text[start:place])
            start = place + 1
    return [part.strip() for part in out + [text[start:]]]


def tests(text):
    """[(a test's name, its body)] of every test the sources write, the body
    all its macro is handed past the name and the suite"""
    out = []
    for test in re.finditer(r"\bCESTER_(?:MAYBE_)?TEST\(", text):
        name, _, body = parts(text[test.end():closing(text, test.end() - 1)], 2)
        out.append((name, body))
    return out


def read(folder):
    """the suite's sources as one text: comments gone, the words of each
    literal of text gone, so that no bracket in one is counted, and
    continued lines joined"""
    text = "\n".join(path.read_text() for path in sorted(Path(folder).glob("*.c")))
    return re.sub(r"//[^\n]*|/\*.*?\*/|\"(?:\\.|[^\"\\\n])*\"|'(?:\\.|[^'\\\n])*'",
                  lambda found: {"//": "", "/*": " "}.get(found.group()[:2], found.group()[0] * 2), text, flags=re.S
                  ).replace("\\\n", " ")


def defines(text):
    """{a macro the sources define: [(its parameters, or None for one that
    takes none, what it stands for)], a definition each time one is
    written}"""
    out = {}
    for name, params, body in re.findall(r"^[ \t]*#[ \t]*define[ \t]+(\w+)(\([^)]*\))?(.*)$", text, re.M):
        out.setdefault(name, []).append((tuple(parts(params[1:-1])) if params else None, body.strip()))
    return out


def source(folder):
    """the suite's sources as `read` gives them, the macros that write a
    test written out where they are used and every other line of the
    preprocessor's dropped"""
    text = read(folder)
    macros = re.findall(r"^[ \t]*#[ \t]*define[ \t]+(\w+)\(([^)]*)\)[ \t]+(.*\bCESTER_\w*TEST\(.*)$", text, re.M)
    text = re.sub(r"^[ \t]*#.*$", "", text, flags=re.M)
    for name, params, body in macros:
        out, at = [], 0
        for used in re.finditer(rf"\b{name}\(", text):
            end = closing(text, used.end() - 1)
            written = body
            for param, given in zip(parts(params), parts(text[used.end():end])):
                written = re.sub(rf"\b{param}\b", given, re.sub(rf"\s*##\s*{param}\b", given, written))
            out += [text[at:used.start()], written]
            at = end + 1
        text = "".join(out) + text[at:]
    return text


def arrays(text):
    """{an array of bytes the sources name: its bytes}"""
    return {name: bytes(int(word, 0) for word in re.findall(r"0[xX][0-9a-fA-F]+|\d+", body))
            for name, body in re.findall(r"\buint8_t\s+(\w+)\s*\[\d*\][^=;{]*=\s*\{([^}]*)\}", text)}


def keyed(text):
    """{a capture's name: (the body its test uploads, the pitch it keys it
    at)}, or None for a capture whose voice the reader does not see keyed.
    A test builds a body a block at a time, in a counted loop over the one
    call or call by call, or names one; uploads it and keys it; may key it
    again; and checks a capture after each"""
    named, out = arrays(text), {}
    for _, body in tests(text):
        if CHECKS not in body:
            continue
        built, loaded, rounds = bytearray(4 * spu.BLOCK), None, [{}]
        for call in re.finditer(r"\b(\w+)\s*\(", body):
            end = closing(body, call.end() - 1)
            name, given = call.group(1), body[call.end():end]
            if name == "for":
                loop = re.fullmatch(r"\s*int\s+(\w+)\s*=\s*(\d+)\s*;\s*\1\s*<\s*(\d+)\s*;\s*\1\+\+\s*", given)
                if not loop or body[end + 1:].lstrip().startswith("{"):
                    raise ValueError(f"a loop the reader does not know: for ({given.strip()})")
                rounds = [{loop.group(1): number} for number in range(int(loop.group(2)), int(loop.group(3)))]
                continue
            if name == BUILDS:
                _, place, header, flags, payload = parts(given)
                if payload not in named:
                    raise ValueError(f"a block of bytes the sources do not name: {payload}")
                for names in rounds:
                    start = spu.BLOCK * value(place, names)
                    built[start:start + spu.BLOCK] = bytes([value(header, names), value(flags, names)]) + named[payload]
            elif name in UPLOADS:
                which, pitch = parts(given)
                known = which == BUILT or which in named
                loaded = (bytes(built) if which == BUILT else named[which], value(pitch)) if known else None
            elif name == REKEYS and loaded:
                loaded = (loaded[0], value(parts(given)[1]))
            elif name.endswith(CHECKS):
                if out.setdefault(given.strip(), loaded) != loaded:
                    raise ValueError(f"two tests key the capture {given.strip()} apart")
            rounds = [{}]
    return out


def defined(text, name):
    """the body of a function the sources define once"""
    found = [opened.end() - 1 for opened in re.finditer(rf"\b{name}\s*\([^()]*\)\s*{{", text)]
    if len(found) != 1:
        raise ValueError(f"the sources define {name} {len(found)} times, where the reader takes one")
    return text[found[0] + 1:closing(text, found[0], "{}")]


def words(text):
    """(the two envelope words a capture's voice is keyed with): the ones
    the call that keys what was uploaded last writes, which each call that
    uploads and keys makes"""
    for name in UPLOADS:
        if not re.search(rf"\b{REKEYS}\s*\(", defined(text, name)):
            raise ValueError(f"{name} keys its voice other than through {REKEYS}")
    out = []
    for register in WORDS:
        written = re.findall(rf"\.{register}\s*=\s*([^;]+);", defined(text, REKEYS))
        if len(written) != 1:
            raise ValueError(f"{REKEYS} writes {register} {len(written)} times, where the reader takes it once")
        out.append(value(written[0]))
    return tuple(out)


def capture(path):
    """a capture's samples: its lead-in and one period, as its header counts
    them"""
    data = Path(path).read_bytes()
    form, length, lead, period = HEADER.unpack_from(data.ljust(HEADER.size, b"\0"))
    if form != b"PCMT" or length < HEADER.size or not 0 < lead + period == len(data) - length or (lead | period) % 2:
        raise ValueError(f"{Path(path).name} is no capture: its header does not count what it keeps")
    return list(struct.unpack_from(f"<{(lead + period) // 2}h", data, length))


def pinned(root):
    """the suite's folder in a nugget checkout that sits on the pinned
    revision with nothing in that folder changed, added or left out of it"""
    def git(*args):
        return subprocess.run(["git", "-C", str(root), *args], stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                              text=True)
    top = git("rev-parse", "--show-toplevel")
    if top.returncode or not Path(top.stdout.strip()).samefile(root):
        raise RuntimeError(f"no git checkout of nugget at {root}: clone {SOURCE} there or point ${NUGGET_ENV} at one")
    head = git("rev-parse", "HEAD")
    if head.returncode:
        raise RuntimeError(f"the checkout at {root} has no commit checked out")
    if head.stdout.strip() != NUGGET_COMMIT:
        raise RuntimeError(f"the checkout at {root} is at {head.stdout.strip()[:9]} but the captures are pinned to "
                           f"{NUGGET_COMMIT[:9]}: check that out, or re-pin (move NUGGET_COMMIT once the check passes "
                           "there)")
    changed = git("status", "--porcelain", "--untracked-files=all", "--ignored", "--", SUITE).stdout.rstrip()
    if changed:
        raise RuntimeError(f"the checkout at {root} has local changes under {SUITE}, where the captures are to be "
                           f"the pinned revision's own:\n{changed}")
    return Path(root) / SUITE


def carried(body):
    """{two samples a key-on may find a body's filter holding, the later
    first: where the body has them, by the later one's place}: every two
    running of a voice that goes round the body from a still filter until it
    stands where it stood a lap before, as one keyed off goes on doing.
    None where the body's first block is not filtered or it does not go
    round"""
    form = spu.shape(body)
    if not form.repeat or not 0 < body[0] >> 4 < len(spu.FILTERS):
        return {}
    voiced, seen = spu.stream(body), set()
    samples = list(itertools.islice(voiced, spu.SAMPLES * (form.end + 1)))
    while tuple(samples[-2:]) not in seen:
        if len(seen) == LAPS:
            raise RuntimeError(f"a loop that has not come round to where it stood in {LAPS} laps")
        seen.add(tuple(samples[-2:]))
        samples += itertools.islice(voiced, spu.SAMPLES * (form.end + 1 - form.start))
    out = {}
    for place in range(1, len(samples)):
        out.setdefault((samples[place], samples[place - 1]), []).append(place)
    return out


def differing(kept, frames, first):
    """(the place, the voice's sample) of each of a capture's samples that
    is not the voice's, its first frame standing at a place of the ring: the
    ring's first sample is the voice a lap on, and every other one before
    the first frame is silence"""
    ours = [frames[(place or RING) - first] if (place or RING) >= first else 0 for place in range(len(kept))]
    return [(place, sample) for place, sample in enumerate(ours) if sample != kept[place]]


def fit(kept, body, pitch, adsr):
    """a capture beside the model, at the place of its first frame and with
    the two samples carried into its key-on that leave the fewest samples
    differing: those samples, the frame's place, the two carried and where
    the body's loop has them. A capture taken long after its key-on has its
    first frame before its ring, and nothing carried"""
    best = None
    for before, where in [(spu.STILL, [])] + sorted(carried(body).items()):
        for places in (EARLY, [-turn for turn in LATE]):
            frames = spu.heard(body, pitch, *adsr, RING - min(places) + 1, before=before)
            for first in places:
                off = differing(kept, frames, first)
                if best is None or len(off) < len(best.off):
                    best = Fit(off, first, before, tuple(where))
                if not off:
                    return best
            if where:
                break
    return best


def reached(kept, body, pitch, adsr, found):
    """what the samples a capture keeps reach of the model: the filters,
    shifts and flags of the blocks its sounding frames have come to, the
    interpolator's indices, and the edges of a body, each by its word"""
    form = spu.shape(body)
    whole = spu.SAMPLES * (form.end + 1)
    last = None if form.repeat else spu.ends(whole, pitch)
    frames = {(place or RING) - found.first for place in range(len(kept))}
    levels = spu.envelope(*adsr, max(frames) + 1, end=last)
    sounding = [frame for frame in frames if frame >= 0 and levels[frame]]
    if not any(kept) or not sounding:
        return Reach(set(), set(), set(), set(), {SILENT})
    blocks, indices, edges = set(), set(), set()
    for frame in sounding:
        newest, index = spu.place(frame, pitch)
        indices.add(index)
        if newest < whole:
            blocks.add(newest // spu.SAMPLES)
        else:
            blocks.add(form.start + (newest - whole) // spu.SAMPLES % (form.end + 1 - form.start))
            edges.update([JUMP, MOVED] if form.start else [JUMP])
    if found.first >= 0:
        edges.add(KEY_ON)
    if last in frames:
        edges.add(ENDS)
    return Reach({body[spu.BLOCK * at] >> 4 for at in blocks}, {body[spu.BLOCK * at] & 15 for at in blocks},
                 {body[spu.BLOCK * at + 1] for at in blocks}, indices, edges)


def check(folder):
    """every capture of a folder beside the model: its name, the pitch and
    the envelope words its test keys, its samples, how the model fits them
    and, where it has every one, what they reach of it; or why the capture
    cannot be compared"""
    folder, out = Path(folder), []
    text = source(folder)
    tests, adsr = keyed(text), words(text)
    for path in sorted(folder.glob("*.test.pcm")):
        name = path.name[:-len(".test.pcm")]
        try:
            kept = capture(path)
            if not tests.get(name):
                raise ValueError(f"{name} is a capture of no voice the reader sees keyed")
            body, pitch = tests[name]
            found = fit(kept, body, pitch, adsr)
            out.append(Capture(name, pitch, adsr, kept, found,
                               None if found.off else reached(kept, body, pitch, adsr, found)))
        except (ValueError, RuntimeError) as e:
            out.append(Capture(name, why=str(e)))
    return out


def asserted(statement, macros):
    """(the array, the index, the level asserted and how far either side of
    it a read may stand) of an assert of a level read, written out, or None
    for a call that asserts nothing"""
    statement = expanded(statement, macros)
    for form, given in ((rf"{EQUAL}\((.*)\)", 2), (rf"{NEAR[0]}\(\s*{NEAR[1]}\((.*)\)\s*\)", 3)):
        found = re.fullmatch(rf"\s*{form}\s*", statement, re.S)
        if found:
            args = parts(found.group(1))
            got = re.fullmatch(r"\(*\s*(\w+)\s*\[\s*(\w+)\s*\]\s*\)*", args[-1])
            if len(args) != given or not got:
                raise ValueError(f"an assert of no level read: {statement.strip()}")
            return got.group(1), got.group(2), args[0], args[1] if given == 3 else "0"
    if "cester_assert" in statement:
        raise ValueError(f"an assert the reader does not know: {statement.strip()}")
    return None


def envelopes(text, macros):
    """[every capture a test of the envelope reads and asserts of]: its
    test, its envelope words, how many reads it takes, the read after which
    it writes a key-off or None, and ((a read, the level asserted of it, how
    far either side the read may stand)), a loop's rounds each, every
    expression read as the macros write it"""
    out = []
    for name, body in tests(text):
        if not re.search(rf"\b(?:{'|'.join(CAPTURES)})\s*\(", body):
            continue
        names, taken, buffer, rounds, at = {}, None, None, None, 0
        for named, given in re.findall(r"\bconst\s+uint32_t\s+(\w+)\s*=\s*([^;]+);", body):
            names[named] = value(given, names, macros)
        while True:
            call = CALL.search(body, at)
            if not call:
                break
            end = closing(body, call.end() - 1)
            called, given, at = call.group(1), body[call.end():end], end + 1
            if called == "for":
                loop = LOOP.fullmatch(given)
                if not loop or body[at:].lstrip().startswith("{"):
                    raise ValueError(f"a loop the reader does not know: for ({given.strip()})")
                rounds = loop.group(1), range(int(loop.group(2)), int(loop.group(3)))
                continue
            bound = None if called in CAPTURES else asserted(f"{called}({given})", macros)
            if called in CAPTURES:
                args = parts(given)
                if rounds or len(args) != 3 + CAPTURES.index(called):
                    raise ValueError(f"a capture the reader does not know: {called}({given.strip()})")
                adsr, count, *off = (value(arg, names, macros) for arg in args[:1] + args[2:])
                buffer, taken = args[1], Read(name, adsr, count, off[0] if off else None, [])
                out.append(taken)
            elif bound:
                array, index, nominal, margin = bound
                if taken is None or array != buffer:
                    raise ValueError(f"{name} asserts of {array}, no capture's reads")
                for number in [{rounds[0]: turn} for turn in rounds[1]] if rounds and index == rounds[0] else [{}]:
                    place = value(index, number)
                    if not 0 <= place < taken.count:
                        raise ValueError(f"{name} asserts read {place} of a capture that takes {taken.count}")
                    taken.bounds.append((place, value(nominal, names, macros), value(margin, names, macros)))
            rounds = None
    return [held._replace(bounds=tuple(held.bounds)) for held in out]


def traced(held, samples, cache):
    """(the samples run at each change of an envelope's level from where it
    stands, the level after each, the level it started at), kept in the
    cache given"""
    key = held.adsr1, held.adsr2, held.phase, held.level, held.clock, samples
    if key not in cache:
        changes = copy.copy(held).run(samples)
        cache[key] = [ran for ran, _ in changes], [after for _, after in changes], held.level
    return cache[key]


def at(course, ran):
    """the level of a traced envelope after so many samples"""
    runs, levels, level = course
    place = bisect.bisect_right(runs, ran)
    return levels[place - 1] if place else level


def taken(read, timeline, cache):
    """[the level each read of a capture of the envelope finds] under a
    timeline, as its test's helper takes them: the key-on serviced so many
    samples past the edge it follows and the envelope's first step LATCH
    on, the helper reading the level where it leaves none and then at each
    later edge, every RING samples, a read finding its edge's own sample
    stepped or not, and a key-off written after the read named taking
    effect so many samples past that read's edge, the clock every voice's
    steps fall by standing at its place at the edge"""
    first = timeline.serviced + spu.LATCH
    span = spu.COUNTED + RING * (read.count + 1)
    rising = traced(spu.Envelope(read.adsr & 0xFFFF, read.adsr >> 16, timeline.clock + first), span, cache)
    if not rising[0]:
        raise ValueError(f"{read.test} reads an envelope that never leaves none, after a wait the model cannot time")
    onset = first + rising[0][0] - 1
    out, after = [], None
    for index in range(read.count):
        when = (onset // RING + index) * RING if index else onset
        sample = when - 1 + timeline.sees if index else onset
        out.append(at(rising, sample - first + 1) if after is None else at(after[1], sample - after[0] + 1))
        if index == read.off:
            off = when + timeline.released
            held = spu.Envelope(read.adsr & 0xFFFF, read.adsr >> 16, timeline.clock + first)
            held.run(off - first)
            held.key_off()
            after = off, traced(held, span, cache)
    return out


def missed(read, timeline, cache):
    """[(the read, the level asserted, how far either side it may stand,
    the level found)] of every assert of a capture its reads miss under a
    timeline"""
    found = taken(read, timeline, cache)
    return [(place, nominal, margin, found[place]) for place, nominal, margin in read.bounds
            if abs(found[place] - nominal) > margin]


def holding(read):
    """the timelines under which every assert of a capture of the envelope
    holds, a key-off's latency free where it writes none"""
    cache, out = {}, set()
    for serviced, sees, clock in itertools.product(SERVICED, (0, 1), CLOCKS):
        for released in RELEASED if read.off is not None else RELEASED[:1]:
            if not missed(read, Timeline(serviced, sees, released, clock), cache):
                out.update(Timeline(serviced, sees, later, clock)
                           for later in (RELEASED if read.off is None else [released]))
    return out


def timed(reads):
    """[the timelines under which every assert of a capture holds], a
    capture each, spread over the machine's cores"""
    with ProcessPoolExecutor() as pool:
        return list(pool.map(holding, reads))


def stepping(text, macros):
    """the test of two voices keyed apart: the envelope words of each of its
    runs, the timer's ticks between the two key-ons of each, its run's
    ticks between polls, the greatest lag it takes, the steps it times of
    the first voice and of the second, the fewest it asserts are checked,
    and the ticks it polls for at the most"""
    found = []
    for _, body in tests(text):
        run = re.search(rf"\bint\s+(\w+)\s*=\s*{GRIDS}\s*\(", body)
        if run:
            found.append((body, run))
    if len(found) != 1:
        raise ValueError(f"{len(found)} tests run {GRIDS}, where the reader takes one")
    body, run = found[0]
    given = parts(body[run.end():closing(body, run.end() - 1)])
    delayed = len(given) == 3 and re.fullmatch(r"(\w+)\s*\[\s*\w+\s*\]", given[1])
    worst = len(given) == 3 and re.fullmatch(r"&\s*(\w+)", given[2])
    if not delayed or not worst:
        raise ValueError(f"a run of {GRIDS} the reader does not know")
    delays = re.search(rf"\b{delayed.group(1)}\s*\[\s*\]\s*=\s*\{{([^}}]*)\}}", body)
    loop = re.search(r"\bfor\s*\(\s*int\s+(\w+)\s*=\s*(\d+)\s*;\s*\1\s*<=\s*(\d+)\s*;\s*\1\+\+\s*\)", body)
    least = re.search(rf"\bcester_assert_int_ge\(\s*{run.group(1)}\s*,\s*([^;]*)\)\s*;", body)
    most = re.search(rf"\bcester_assert_uint_le\(\s*{worst.group(1)}\s*,\s*([^;]*)\)\s*;", body)
    longest = re.search(r"\bwhile\s*\(\s*\w+\s*<\s*(\w+)\s*&&", defined(text, GRIDS))
    if not (delays and loop and least and most and longest):
        raise ValueError(f"a test of {GRIDS} the reader does not know")
    names = {}
    for named, expression in re.findall(r"\bconst\s+uint32_t\s+(\w+)\s*=\s*([^;]+);", body):
        names[named] = value(expression, names, macros)
    poll, lag, first, second = (value(name, macros=macros) for name in POLLED)
    if value(most.group(1), macros=macros) != lag:
        raise ValueError(f"a test of {GRIDS} that asserts a lag its run does not take")
    shifts = range(int(loop.group(2)), int(loop.group(3)) + 1)
    return Grid([value(given[0], {**names, loop.group(1): shift}, macros) for shift in shifts],
                [value(delay) for delay in parts(delays.group(1))], poll, lag, first, second,
                value(least.group(1), macros=macros), value(longest.group(1)))


def polled(grid, adsr, delay, clock):
    """(how many of the second voice's steps the run checks, the greatest
    lag it finds from one of them back to the latest step of the first
    voice's before it, in the timer's ticks) of two voices keyed at the
    words `delay` ticks apart, each serviced on the first even sample at
    least two past its key-on and stepping LATCH samples on, the clock every
    voice's steps fall by standing at `clock` at the first voice's first
    step, both read at every poll as the test's run reads them, the second
    first"""
    starts = [-(-(keyed // TICKS + 2) // 2) * 2 + spu.LATCH for keyed in (0, delay)]
    held = [spu.Envelope(adsr & 0xFFFF, adsr >> 16, clock + start - starts[0]) for start in starts]
    ran, last, times, counts = [0, 0], [0, 0], ([], []), (grid.first, grid.second)
    for tick in range(0, grid.longest, grid.poll):
        if len(times[0]) == grid.first and len(times[1]) == grid.second:
            break
        for which in (1, 0):
            if tick < (0, delay)[which]:
                continue
            due = tick // TICKS - starts[which] + 1
            if due > ran[which]:
                held[which].run(due - ran[which])
                ran[which] = due
            if held[which].level != last[which] and len(times[which]) < counts[which]:
                times[which].append(tick)
                last[which] = held[which].level
    checked, worst = 0, 0
    for later in times[1]:
        if not times[0] or later > times[0][-1] + grid.lag:
            break
        worst = max(worst, min((later - earlier for earlier in times[0] if earlier <= later), default=0xFFFFFFFF))
        checked += 1
    return checked, worst


def listed(numbers, form=str):
    """numbers in their order, a run of three or more by its two ends"""
    runs = []
    for number in sorted(numbers):
        if runs and runs[-1][-1] == number - 1:
            runs[-1].append(number)
        else:
            runs.append([number])
    return ", ".join(f"{form(run[0])} to {form(run[-1])}" if len(run) > 2 else ", ".join(map(form, run))
                     for run in runs)


def stood(levels):
    """an envelope's levels frame by frame, by their runs"""
    runs = []
    for frame, level in enumerate(levels):
        if runs and runs[-1][0] == level:
            runs[-1][2] = frame
        else:
            runs.append([level, frame, frame])
    return spoken([(hex(level) if level else "none") + (f" for {last - first + 1} frames" if last > first else "")
                   for level, first, last in runs[:-1]] + [f"{hex(runs[-1][0])} from frame {runs[-1][1]} on"])


def spoken(items):
    """items as a list in words, the last two joined by `and`"""
    return " and ".join(filter(None, [", ".join(items[:-1]), items[-1]]))


def report(results, each=False):
    """a run's lines, and how many captures differ or would not be read"""
    lines, good = [], [held for held in results if held.reach]
    for held in results:
        if held.why:
            lines.append(held.why)
        elif held.fit.off:
            place, ours = held.fit.off[0]
            lines.append(f"{held.name}: {len(held.fit.off)} of {len(held.kept)} samples differ where the model fits "
                         f"best, the first of them sample {place}: the capture's {held.kept[place]}, the model's "
                         f"{ours}")
        elif each:
            where = "silent" if SILENT in held.reach.edges else "taken long after its key-on" if held.fit.first < 0 \
                else f"its first frame {held.fit.first} frames into the ring"
            if held.fit.where:
                where += (f", {held.fit.before[1]} and {held.fit.before[0]} carried into the key-on, the samples "
                          f"{held.fit.where[0] - 1} and {held.fit.where[0]} on from its body's first")
            lines.append(f" {held.name} at {held.pitch:#x}, {len(held.kept)} kept: {where}")
    sounding = [held for held in good if SILENT not in held.reach.edges]
    edges = collections.Counter(edge for held in good for edge in held.reach.edges)
    placed = collections.Counter(held.fit.first for held in sounding if held.fit.first >= 0)
    indices = set().union(*(held.reach.indices for held in good))
    words_ = {place for index in indices for place in spu.taps(index)}
    pairs = [held.fit.where for held in good if held.fit.where]
    lines += [
        f"{len(good)} of {len(results)} captures are the model's in every sample: "
        f"{sum(len(held.kept) for held in good):,} samples, {sum(sum(map(bool, held.kept)) for held in good):,} of "
        "them not silent",
        f" {edges[KEY_ON]} from a key-on, the first frame so many frames into the ring: "
        + ", ".join(f"{first} in {count}" for first, count in sorted(placed.items(), key=lambda at: (-at[1], at[0])))
        + f"; {sum(held.fit.first < 0 for held in sounding)} taken long after its key-on; {edges[SILENT]} silent",
    ] + [f" keyed at the envelope words {adsr[0]:#x} and {adsr[1]:#x}, a voice's level "
         f"{stood(spu.envelope(*adsr, RING))}" for adsr in sorted({held.adsr for held in good})] + [
        f" pitches {listed({held.pitch for held in sounding}, hex)}; {len(indices)} of the interpolator's 256 "
        f"indices, {len(words_)} of its {len(spu.GAUSS)} words",
        f" filters {listed(set().union(*(held.reach.filters for held in good)))}; shifts "
        f"{listed(set().union(*(held.reach.shifts for held in good)))}; flags "
        f"{listed(set().union(*(held.reach.flags for held in good)))}",
        f" {JUMP} in {edges[JUMP]}, {MOVED} in {edges[MOVED]}; {ENDS} without repeat in {edges[ENDS]}",
        f" two samples carried into the key-on in {len(pairs)}, the last two of a word of four of the body's own "
        f"loop in {sum(all(place % 4 == 3 for place in where) for where in pairs)}",
    ]
    return lines, len(results) - len(good)


def timelines(reads, passing, each=False):
    """the lines of the tests of the envelope, and whether one timeline
    holds every assert of every capture"""
    lines, common = [], set.intersection(*passing) if passing else set()
    every = list(itertools.starmap(Timeline, itertools.product(SERVICED, (0, 1), RELEASED, CLOCKS)))
    for held, times in zip(reads, passing):
        if not times:
            cache = {}
            least = min((missed(held, timeline, cache) for timeline in every), key=len)
            place, nominal, margin, found = least[0]
            lines.append(f"{held.test}, the capture at {held.adsr:#010x}: no timeline holds every assert, the fewest "
                         f"missed {len(least)} of {len(held.bounds)}, the first read {place}: {found:#x} where "
                         f"{nominal:#x} and {margin} either side is asserted")
        elif each:
            lines.append(f" {held.test}, the capture at {held.adsr:#010x}: {held.count} reads, {len(held.bounds)} "
                         f"asserts, held under {len(times):,} timelines")
    if passing and all(passing) and not common:
        lines.append("no timeline holds every assert of every capture, though each capture's are held under some")
    bounds = [bound for held in reads for bound in held.bounds]
    found = {part: {getattr(timeline, part) for timeline in common} for part in Timeline._fields}
    lines.append(f"{len(reads)} captures of the envelope's tests, {len(bounds):,} asserts of their reads, "
                 f"{sum(not margin for _, _, margin in bounds):,} of them exact: {len(common):,} of {len(every):,} "
                 "timelines hold every one" + (
                     f", the key-on serviced {listed(found['serviced'])} samples past the edge, a key-off taking "
                     f"effect {listed(found['released'])} samples past the edge of the read it follows, a read at an "
                     f"edge finding the edge's own sample "
                     f"{spoken([('unstepped', 'stepped')[sees] for sees in sorted(found['sees'])])}, the step clock at "
                     f"{len(found['clock'])} of {len(CLOCKS)} places in a period of {len(CLOCKS)} samples" if common
                     else ""))
    return lines, bool(common)


def scenario(grid):
    """the line of the test of two voices keyed apart, and whether each of
    its runs holds its asserts at every place of the step clock"""
    runs = [polled(grid, adsr, delay, clock) for adsr in grid.words for delay in grid.delays for clock in CLOCKS]
    apart = spoken([f"{delay / TICKS:g}" for delay in grid.delays])
    return (f"{len(grid.words) * len(grid.delays)} runs of two voices keyed {apart} samples apart at the envelope "
            f"words {spoken(list(map(hex, grid.words)))}, at each of {len(CLOCKS)} places of the step clock in a "
            f"period of {len(CLOCKS)} samples: the second's steps checked {min(checked for checked, _ in runs)} "
            f"times at the fewest, {grid.least} asserted, "
            f"and their greatest lag {max(worst for _, worst in runs)} of the timer's ticks, {grid.lag} asserted"), \
        all(checked >= grid.least and worst <= grid.lag for checked, worst in runs)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--checkout", type=Path, default=NUGGET,
                    help=f"the nugget checkout (default ${NUGGET_ENV}, else the one beside this repo)")
    ap.add_argument("--each", action="store_true", help="list every capture, not only the ones that differ")
    args = ap.parse_args(argv)
    try:
        folder = pinned(args.checkout)
        lines, failed = report(check(folder), args.each)
        text, macros = source(folder), defines(read(folder))
        reads = envelopes(text, macros)
        more, held = timelines(reads, timed(reads), args.each)
        line, stepped = scenario(stepping(text, macros))
    except (RuntimeError, ValueError) as e:
        sys.exit(str(e))
    print(f"nugget at {NUGGET_COMMIT[:9]}, {SUITE}:")
    for told in lines + more + [line]:
        print(told)
    wrong = [f"{failed} captures differ from the model or would not be read"] * bool(failed) \
        + ["no timeline holds every assert of the envelope's tests"] * (not held) \
        + ["the test of two voices keyed apart fails its asserts"] * (not stepped)
    if wrong:
        sys.exit("; ".join(wrong))


if __name__ == "__main__":
    main()
