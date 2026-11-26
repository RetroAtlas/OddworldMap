#!/usr/bin/env python3
"""Hold the model of the SPU's decode and interpolator to a console's own
voice: the captures the test suite of PCSX-Redux's nugget repository keeps,
each a stretch of the ring of sound RAM into which the SPU writes one voice,
after its envelope and before its two sides, compared sample for sample with
tools/oddmap/spu.py over the body and the pitch the capture's test keys.

    python3 tools/spu_verify.py                     # the checkout beside this repo, or $ODDWORLD_NUGGET's
    python3 tools/spu_verify.py --checkout <path> --each

The suite is another project's, under its own licence, and nothing of it is
in this tree: the captures, and the sources that say which body and pitch
each was keyed with, are read off a checkout at the revision oddmap/paths.py
pins. A capture is its ring from the first sample on. That first sample is
the newest the ring holds, the voice a lap on; silence follows, to the frame
drawn from the body's first four samples, whose place in the ring is looked
for; and the envelope's level, of which the model has none, is taken as the
captures show it: none for two frames, three steps up, then the half at
which it stays. A capture taken long after its key-on is looked for at every
turn of the ring. A body whose first block is filtered is tried with every
two samples running of its own loop carried into the key-on, the voice
having gone round it since the upload.

The captures are what answers here: the model is right as far as the two
agree, and the first sample they differ on is named with its capture.
"""
import argparse
import collections
import itertools
import re
import struct
import subprocess
import sys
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
CHECKS = "ASSERT_GOLDEN"            # what its checks of a capture end on
RING = 512                          # the frames a ring holds
LEVELS = (0, 0, 0x3800, 0x7000, 0x7FFF)     # the level each of a capture's first frames stands at
STAYS = 0x3FFF                      # and every frame after them
EARLY = range(16)                   # how far into its ring a capture's first frame is looked for
LATE = range(0x4000, 0x4000 + RING)  # and how far before it, for a capture taken long after its key-on
LAPS = 64                           # the laps a loop is given to come round to where it stood
SILENT, KEY_ON, JUMP, MOVED, ENDS = "silent", "a key-on", "a loop's jump", "a jump past the first block", "an end"
Fit = collections.namedtuple("Fit", "off first before where")
Reach = collections.namedtuple("Reach", "filters shifts flags indices edges")
Capture = collections.namedtuple("Capture", "name pitch kept fit reach why", defaults=(None, (), None, None, None))


def value(text, names=None):
    """a C expression of whole numbers: brackets, `<<`, `==`, `|` and the
    conditional, over numbers and the names given"""
    tokens = re.findall(r"0[xX][0-9a-fA-F]+[uU]?|\d+[uU]?|\w+|<<|==|[()|?:]", text)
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
        if token == "(":
            inner = choice()
            take(")")
            return inner
        if token in names:
            return names[token]
        if not token[0].isdigit():
            raise unknown
        return int(token.rstrip("uU"), 0)

    def chain(lower, sign, join):
        out = lower()
        while at < len(tokens) and tokens[at] == sign:
            take()
            out = join(out, lower())
        return out

    def choice():
        out = chain(lambda: chain(lambda: chain(atom, "<<", lambda a, b: a << b), "==", lambda a, b: int(a == b)),
                    "|", lambda a, b: a | b)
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


def closing(text, at):
    """where the bracket opened at a place closes"""
    depth = 0
    for place in range(at, len(text)):
        depth += (text[place] == "(") - (text[place] == ")")
        if not depth:
            return place
    raise ValueError("a bracket the suite's sources never close")


def parts(text):
    """a call's arguments, split at the commas outside any bracket"""
    out, depth, start = [], 0, 0
    for place, char in enumerate(text):
        depth += (char == "(") - (char == ")")
        if char == "," and not depth:
            out.append(text[start:place])
            start = place + 1
    return [part.strip() for part in out + [text[start:]]]


def source(folder):
    """the suite's sources as one text: comments gone, continued lines
    joined, the macros that write a test written out where they are used and
    every other line of the preprocessor's dropped"""
    text = "\n".join(path.read_text() for path in sorted(Path(folder).glob("*.c")))
    text = re.sub(r"//[^\n]*", "", re.sub(r"/\*.*?\*/", " ", text, flags=re.S)).replace("\\\n", " ")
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
    for test in re.finditer(r"\bCESTER_(?:MAYBE_)?TEST\(", text):
        body = parts(text[test.end():closing(text, test.end() - 1)])[-1]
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


def level(frame):
    """the level a capture's voice stands at in a frame"""
    return LEVELS[frame] if frame < len(LEVELS) else STAYS


def heard(body, pitch, frames, before=spu.STILL):
    """a voice's frames as a capture has them, each at its level"""
    return [spu.levelled(sample, level(frame)) for frame, sample in enumerate(spu.voice(body, pitch, frames, before))]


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


def fit(kept, body, pitch):
    """a capture beside the model, at the place of its first frame and with
    the two samples carried into its key-on that leave the fewest samples
    differing: those samples, the frame's place, the two carried and where
    the body's loop has them. A capture taken long after its key-on has its
    first frame before its ring, and nothing carried"""
    best = None
    for before, where in [(spu.STILL, [])] + sorted(carried(body).items()):
        for places in (EARLY, [-turn for turn in LATE]):
            frames = heard(body, pitch, RING - min(places) + 1, before)
            for first in places:
                off = differing(kept, frames, first)
                if best is None or len(off) < len(best.off):
                    best = Fit(off, first, before, tuple(where))
                if not off:
                    return best
            if where:
                break
    return best


def reached(kept, body, pitch, found):
    """what the samples a capture keeps reach of the model: the filters,
    shifts and flags of the blocks its sounding frames have come to, the
    interpolator's indices, and the edges of a body, each by its word"""
    form = spu.shape(body)
    whole = spu.SAMPLES * (form.end + 1)
    last = None if form.repeat else spu.ends(whole, pitch)
    frames = {(place or RING) - found.first for place in range(len(kept))}
    sounding = [frame for frame in frames if frame >= 0 and level(frame) and (last is None or frame < last)]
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
    """every capture of a folder beside the model: its name, the pitch its
    test keys, its samples, how the model fits them and, where it has every
    one, what they reach of it; or why the capture cannot be compared"""
    folder, out = Path(folder), []
    tests = keyed(source(folder))
    for path in sorted(folder.glob("*.test.pcm")):
        name = path.name[:-len(".test.pcm")]
        try:
            kept = capture(path)
            if not tests.get(name):
                raise ValueError(f"{name} is a capture of no voice the reader sees keyed")
            body, pitch = tests[name]
            found = fit(kept, body, pitch)
            out.append(Capture(name, pitch, kept, found, None if found.off else reached(kept, body, pitch, found)))
        except (ValueError, RuntimeError) as e:
            out.append(Capture(name, why=str(e)))
    return out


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
    words = {place for index in indices for place in spu.taps(index)}
    pairs = [held.fit.where for held in good if held.fit.where]
    lines += [
        f"{len(good)} of {len(results)} captures are the model's in every sample: "
        f"{sum(len(held.kept) for held in good):,} samples, {sum(sum(map(bool, held.kept)) for held in good):,} of "
        "them not silent",
        f" {edges[KEY_ON]} from a key-on, the first frame so many frames into the ring: "
        + ", ".join(f"{first} in {count}" for first, count in sorted(placed.items(), key=lambda at: (-at[1], at[0])))
        + f"; {sum(held.fit.first < 0 for held in sounding)} taken long after its key-on; {edges[SILENT]} silent",
        f" pitches {listed({held.pitch for held in sounding}, hex)}; {len(indices)} of the interpolator's 256 "
        f"indices, {len(words)} of its {len(spu.GAUSS)} words",
        f" filters {listed(set().union(*(held.reach.filters for held in good)))}; shifts "
        f"{listed(set().union(*(held.reach.shifts for held in good)))}; flags "
        f"{listed(set().union(*(held.reach.flags for held in good)))}",
        f" {JUMP} in {edges[JUMP]}, {MOVED} in {edges[MOVED]}; {ENDS} without repeat in {edges[ENDS]}",
        f" two samples carried into the key-on in {len(pairs)}, the last two of a word of four of the body's own "
        f"loop in {sum(all(place % 4 == 3 for place in where) for where in pairs)}",
    ]
    return lines, len(results) - len(good)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--checkout", type=Path, default=NUGGET,
                    help=f"the nugget checkout (default ${NUGGET_ENV}, else the one beside this repo)")
    ap.add_argument("--each", action="store_true", help="list every capture, not only the ones that differ")
    args = ap.parse_args(argv)
    try:
        lines, failed = report(check(pinned(args.checkout)), args.each)
    except (RuntimeError, ValueError) as e:
        sys.exit(str(e))
    print(f"nugget at {NUGGET_COMMIT[:9]}, {SUITE}:")
    for line in lines:
        print(line)
    if failed:
        sys.exit(f"{failed} captures differ from the model or would not be read")


if __name__ == "__main__":
    main()
