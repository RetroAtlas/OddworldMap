"""What a compiled function hands the calls it makes, read without running it:
a pass over the function's blocks that keeps, for every register and every
slot of its frame, the value as far as the code says it, an expression of
numbers, the function's own arguments, what its calls returned and what it
loaded. Where two paths meet a value is one of the few they carry, and one
that is more than the pass keeps is said to be computed.

A value is a tuple:
    ("lit", n)                      a number of 32 bits
    ("arg", k)                      the function's k-th argument
    ("in", register)                a register as the caller left it
    ("ret", site)                   what the call at site returned
    ("sp", delta)                   the address of a slot of the frame
    ("slot", delta)                 a slot of the frame nothing stored to
    ("load", kind, base, offset)    a byte, half or word loaded through a value
    ("at", kind, address)           one loaded from an address the code names
    ("tab", kind, address, index)   one loaded from a table by an index
    ("op", name, a, b)              arithmetic, "*." the engine's product of two 16.16 numbers and
                                    "/." their quotient, "/" and "%" a signed quotient and remainder,
                                    "/u" and "%u" unsigned ones
    ("cut", kind, a)                a value cut to a byte or a half
    ("one", {values})               one of several, by the path taken
    TOP                             a value the pass does not keep
    MANY                            more values than a path may leave
"""
import collections
import functools
import itertools
import math

from oddmap import fixed

M32 = 0xFFFFFFFF
FEW = 16                            # the values a path may leave a register one of
DEEP = 6                            # the arithmetic an expression may nest
JOINT = 16                          # the walks a block may take, one for each joint value of what it computes from
WAYS = 4096                         # the walks of blocks the ways to a call may take
SP = 29
TOP, MANY = ("top",), ("many",)
SCRATCH = (1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 24, 25)  # what a call leaves no word in
LOADS = {32: "b", 33: "h", 35: "w", 36: "bu", 37: "hu"}
STORES = {40: 1, 41: 2, 43: 4}
ARITHMETIC = {32: "+", 33: "+", 34: "-", 35: "-", 36: "&", 37: "|", 38: "^", 39: "nor", 42: "<", 43: "<u"}
CUTS = {"b": "s8", "bu": "u8", "h": "s16", "hu": "u16"}
WITHIN = {("u8", "s16"), ("u8", "u16"), ("s8", "s16")}

Flow = collections.namedtuple("Flow", "start end calls stores loads edges spans branches taken")


def lit(n):
    return ("lit", n & M32)


def signed(n, bits=32):
    return n - (1 << bits) if n >> (bits - 1) & 1 else n


def alternatives(value):
    return value[1] if value[0] == "one" else (value,)


def join(a, b):
    """what two paths leave between them"""
    if a == b:
        return a
    held = _halved(frozenset(alternatives(a)) | frozenset(alternatives(b)))
    if len(held) == 1:
        return next(iter(held))
    return ("one", held) if len(held) <= FEW and MANY not in held else MANY


def _halved(held):
    """values paths leave with each pair of a value shifted down and the
    value with the shift's low bits set added shifted down made the one
    value they are, the signed quotient by the shift's power of two that
    compiled code branches on the value's sign to work, and either of the
    pair beside that quotient taken into it"""
    out = set(held)
    for value in held:
        if value[0] == "op" and value[1] == ">>" and value[3][0] == "lit" and value[2][0] == "op" \
                and value[2][1] == "+" and value[2][3] == lit((1 << value[3][1]) - 1):
            whole, plain = ("op", "/", value[2][2], lit(1 << value[3][1])), ("op", ">>", value[2][2], value[3])
            if plain in out or whole in out:
                out -= {value, plain}
                out.add(_kept(whole))
    for value in held:
        if value[0] == "op" and value[1] == ">>" and value[3][0] == "lit" \
                and ("op", "/", value[2], lit(1 << value[3][1])) in out:
            out.discard(value)
    return frozenset(out)


def _spread(make, *values):
    """a value made of others, of each of the alternatives they are"""
    held = [alternatives(value) for value in values]
    if math.prod(len(a) for a in held) > FEW:
        return MANY
    out = None
    for parts in itertools.product(*held):
        made = make(*parts)
        out = made if out is None else join(out, made)
    return out


def depth(value):
    if value[0] == "op":
        return 1 + max(depth(value[2]), depth(value[3]))
    if value[0] in ("load", "cut"):
        return (value[0] == "load") + depth(value[2])
    return 1 + depth(value[3]) if value[0] == "tab" else 0


def _kept(value):
    """a value, or of one that nests more arithmetic than the pass keeps
    what is left: the address a sum starts on, a number past sixteen bits,
    over something computed"""
    if depth(value) <= DEEP:
        return value
    if value[0] == "op" and value[1] == "+":
        for part in value[2:]:
            if part[0] == "lit" and part[1] >> 16:
                return ("op", "+", part, TOP)
    return TOP


def _worked(name, x, y):
    """arithmetic over two numbers, or None where the console's is left alone"""
    sx, sy = signed(x), signed(y)
    if name in ("/", "%", "/u", "%u", "/.") and not y:
        return None
    if name in ("/", "%"):
        quotient = abs(sx) // abs(sy) * (1 if (sx < 0) == (sy < 0) else -1)
        return quotient if name == "/" else sx - quotient * sy
    if name in ("/u", "%u"):
        return x // y if name == "/u" else x % y
    if name == "/.":
        return fixed.fpdiv(sx, sy)
    return {"+": x + y, "-": x - y, "&": x & y, "|": x | y, "^": x ^ y, "nor": ~(x | y), "<<": x << (y & 31),
            ">>>": x >> (y & 31), ">>": sx >> (y & 31), "<": int(sx < sy), "<u": int(x < y), "*": sx * sy,
            "*hi": (sx * sy) >> 32, "*u": x * y, "*uhi": (x * y) >> 32, "*.": (sx * sy) >> 16}[name]


def _width(value):
    """the cut a value already lies within"""
    if value[0] == "cut":
        return value[1]
    return CUTS.get(value[1]) if value[0] in ("load", "at", "tab") else None


def _cut(kind, value):
    if value in (TOP, MANY):
        return TOP
    if value[0] == "lit":
        bits = int(kind[1:])
        low = value[1] & ((1 << bits) - 1)
        return lit(signed(low, bits) if kind[0] == "s" else low)
    held = _width(value)
    return value if held == kind or (held, kind) in WITHIN else ("cut", kind, value)


def cut(kind, value):
    """a value cut to a byte or a half, signed or not"""
    return _spread(lambda v: _cut(kind, v), value)


def _times(value):
    """a value as a number times another, (the other, the number), a shift
    left being a product by the shift's power of two"""
    if value[0] == "op" and value[1] in ("*", "<<") and value[3][0] == "lit":
        return value[2], value[3][1] if value[1] == "*" else 1 << (value[3][1] & 31)
    return value, 1


def _product(value, n):
    """a value times a number, of a product the product of its number"""
    n &= M32
    if value[0] == "lit":
        return lit(value[1] * n)
    if value[0] == "op" and value[1] == "*" and value[3][0] == "lit":
        value, n = value[2], value[3][1] * n & M32
    return lit(0) if not n else value if n == 1 else _kept(("op", "*", value, lit(n)))


SAMPLED = sorted({0, 1, -1, 0x7FFFFFFF, -0x80000000, *range(-300, 301), *(sign * k * k * k for k in range(1, 1291)
                                                                        for sign in (1, -1))})


@functools.lru_cache(maxsize=None)
def _divisor(signs, shift, magic, added=False):
    """the number compiled code divides by in taking the high word of the
    product with a magic number, signed or not, the dividend added where
    `added`, and shifting it down, the dividend's sign taken off where it is
    signed: where that work comes to the quotient cut toward zero at every
    number sampled about a multiple of it, else None"""
    d = round((1 << (32 + shift)) / magic) if magic else 0
    if d < 2:
        return None
    m = signed(magic) if signs else magic
    for k in SAMPLED:
        for x in (k * d - 1, k * d, k * d + 1, k):
            if not (-0x80000000 <= x <= 0x7FFFFFFF if signs else 0 <= x <= M32):
                continue
            work = ((((x * m) >> 32) + (x if added else 0)) >> shift) - (x >> 31) if signs \
                else (x * m) >> (32 + shift)
            if work != (abs(x) // d if x >= 0 else -(-x // d)):
                return None
    return d


def _magic(a, b):
    """a, less b, as the signed quotient by a number compiled code works by
    the high word of the product with a magic number, the dividend added
    where the number passes 31 bits, shifted down, and the dividend's sign,
    b, taken off; or None"""
    if not (b[0] == "op" and b[1] == ">>" and b[3] == lit(31)):
        return None
    x, shift = b[2], 0
    if a[0] == "op" and a[1] == ">>" and a[3][0] == "lit":
        a, shift = a[2], a[3][1]
    added = a[0] == "op" and a[1] == "+" and x in a[2:]
    if added:
        a = a[3] if a[2] == x else a[2]
    if not (a[0] == "op" and a[1] == "*hi" and x in a[2:]):
        return None
    magic = a[3] if a[2] == x else a[2]
    if magic[0] != "lit":
        return None
    d = _divisor(True, shift, magic[1], added)
    return d and _kept(("op", "/", x, lit(d)))


def _op(name, a, b):
    zero = lit(0)
    if b == zero and name in ("+", "-", "|", "^", "<<", ">>", ">>>"):
        return a
    if a == zero and name in ("+", "|", "^"):
        return b
    for lost in (MANY, TOP):
        if lost in (a, b):
            known = b if a == lost else a
            return ("op", "+", known, TOP) if name == "+" and known[0] == "lit" and known[1] >> 16 else TOP
    if a[0] == "lit" and b[0] == "lit":
        worked = _worked(name, a[1], b[1])
        if worked is not None:
            return lit(worked)
    if name == "+" and b[0] == "sp" and a[0] == "lit":
        a, b = b, a
    if name == "+" and a[0] == "sp" and b[0] == "lit":
        return ("sp", a[1] + signed(b[1]))
    if name == "+" and b[0] == "lit" and a[0] == "op" and a[1] == "+" and a[3][0] == "lit":
        return _op("+", a[2], lit(a[3][1] + b[1]))
    if name in (">>", ">>>") and b[0] == "lit" and b[1] in (16, 24) and a[0] == "op" and a[3][0] == "lit":
        kind = ("s" if name == ">>" else "u") + str(32 - b[1])
        if a[1] == "<<" and a[3][1] >= b[1]:
            return _cut(kind, _op("<<", a[2], lit(a[3][1] - b[1])))
        if a[1] == "*" and not a[3][1] & ((1 << b[1]) - 1):
            return _cut(kind, _product(a[2], a[3][1] >> b[1]))
    if name == "&" and b[0] == "lit" and b[1] in (0xFF, 0xFFFF):
        return _cut("u8" if b[1] == 0xFF else "u16", a)
    if name == "*" and "lit" in (a[0], b[0]):
        return _product(*((a, b[1]) if b[0] == "lit" else (b, a[1])))
    if name == "<<" and b[0] == "lit" and b[1] not in (16, 24) and a[0] == "op" and a[1] == "*" \
            and a[3][0] == "lit":
        return _product(a[2], a[3][1] << (b[1] & 31))
    if name in ("+", "-"):
        (x, m), (y, n) = _times(a), _times(b)
        if x == y and (m, n) != (1, 1):
            return _product(x, m + n if name == "+" else m - n)
    if name == "-":
        quotient = _magic(a, b)
        if quotient:
            return quotient
        whole, n = _times(b)
        if whole[0] == "op" and whole[1] in ("/", "/u") and whole[2] == a and whole[3] == lit(n):
            return _kept(("op", "%" + whole[1][1:], a, whole[3]))
    if name == ">>" and b[0] == "lit" and 0 < b[1] < 32 and a[0] == "op" and a[1] == "+":
        for x, sign in ((a[2], a[3]), (a[3], a[2])):
            if sign == (("op", ">>>", x, lit(31)) if b[1] == 1 else
                        ("op", ">>>", ("op", ">>", x, lit(31)), lit(32 - b[1]))):
                return _kept(("op", "/", x, lit(1 << b[1])))
    if name == ">>>" and b[0] == "lit" and a[0] == "op" and a[1] == "*uhi" and "lit" in (a[2][0], a[3][0]):
        x, magic = (a[2], a[3]) if a[3][0] == "lit" else (a[3], a[2])
        d = _divisor(False, b[1], magic[1])
        if d:
            return _kept(("op", "/u", x, lit(d)))
    if name in ("+", "|"):
        for high, low in ((a, b), (b, a)):
            if (high[0] == low[0] == "op" and (high[1], high[3], low[1], low[3]) == ("<<", lit(16), ">>>", lit(16))
                    and high[2][0] == low[2][0] == "op" and (high[2][1], low[2][1]) == ("*hi", "*")
                    and high[2][2:] == low[2][2:]):
                return _op("*.", *high[2][2:])
    return _kept(("op", name, a, b))


def op(name, a, b):
    """arithmetic over two values, worked out where both are numbers"""
    return _spread(lambda x, y: _op(name, x, y), a, b)


def _load(kind, base, offset):
    if base in (TOP, MANY):
        return TOP
    if base[0] == "lit":
        return ("at", kind, (base[1] + offset) & M32)
    if base[0] == "op" and base[1] == "+" and "lit" in (base[2][0], base[3][0]):
        fixed, index = (base[2], base[3]) if base[2][0] == "lit" else (base[3], base[2])
        return ("tab", kind, (fixed[1] + offset) & M32, index)
    return _kept(("load", kind, base, offset))


class State:
    """the registers and the frame's slots at a place in a function"""
    __slots__ = ("regs", "slots", "hi", "lo")

    def __init__(self):
        self.regs, self.slots, self.hi, self.lo = {}, {}, TOP, TOP

    def copy(self):
        other = State()
        other.regs, other.slots, other.hi, other.lo = dict(self.regs), dict(self.slots), self.hi, self.lo
        return other

    def get(self, reg):
        return lit(0) if reg == 0 else self.regs.get(reg, ("in", reg))

    def set(self, reg, value):
        if reg:
            self.regs[reg] = value

    def slot(self, delta):
        """a slot of the frame: what was stored there, or for one past the
        frame's own that nothing was, the argument a caller left there"""
        if delta in self.slots:
            return self.slots[delta]
        return ("arg", delta // 4) if delta >= 16 and not delta % 4 else ("slot", delta)

    def joined(self, other):
        """this state with another's values joined in, or None where that
        changes nothing"""
        out = self.copy()
        for reg in set(self.regs) | set(other.regs):
            out.regs[reg] = join(self.get(reg), other.get(reg))
        for delta in set(self.slots) | set(other.slots):
            out.slots[delta] = join(self.slot(delta), other.slot(delta))
        out.hi, out.lo = join(self.hi, other.hi), join(self.lo, other.lo)
        same = (all(out.regs[reg] == self.get(reg) for reg in out.regs)
                and all(out.slots[delta] == self.slot(delta) for delta in out.slots)
                and (out.hi, out.lo) == (self.hi, self.lo))
        return None if same else out


def _entered():
    state = State()
    for k in range(4):
        state.regs[4 + k] = ("arg", k)
    state.regs[SP] = ("sp", 0)
    return state


def argument(state, k):
    """the k-th argument a call made in a state is handed: a register for
    the first four, and from there a slot at the foot of the frame"""
    if k < 4:
        return state.get(4 + k)
    sp = state.get(SP)
    return state.slot(sp[1] + 4 * k) if sp[0] == "sp" else TOP


def _fields(w):
    return w >> 26, w >> 21 & 31, w >> 16 & 31, w >> 11 & 31, w >> 6 & 31, w & 63


def _step(state, w, pc, taken, stores, loads):
    """what one instruction leaves of a state"""
    code, rs, rt, rd, shift, fn = _fields(w)
    imm = w & 0xFFFF
    simm = signed(imm, 16)

    def put(reg, value):
        state.set(reg, value)
        if value[0] == "sp" and reg != SP:
            taken.add(value[1])

    if code == 0:
        a, b = state.get(rs), state.get(rt)
        if fn in ARITHMETIC:
            put(rd, op(ARITHMETIC[fn], a, b))
        elif fn in (0, 2, 3):
            put(rd, op({0: "<<", 2: ">>>", 3: ">>"}[fn], b, lit(shift)))
        elif fn in (4, 6, 7):
            put(rd, op({4: "<<", 6: ">>>", 7: ">>"}[fn], b, a))
        elif fn in (24, 25):
            sign = "" if fn == 24 else "u"
            state.lo, state.hi = op("*" + sign, a, b), op(f"*{sign}hi", a, b)
        elif fn in (26, 27):
            sign = "" if fn == 26 else "u"
            state.lo, state.hi = op("/" + sign, a, b), op("%" + sign, a, b)
        elif fn in (16, 18):
            put(rd, state.hi if fn == 16 else state.lo)
        elif fn == 17:
            state.hi = a
        elif fn == 19:
            state.lo = a
    elif code in (8, 9):
        put(rt, op("+", state.get(rs), lit(simm)))
    elif code in (10, 11):
        put(rt, op("<" if code == 10 else "<u", state.get(rs), lit(simm)))
    elif code in (12, 13, 14):
        put(rt, op({12: "&", 13: "|", 14: "^"}[code], state.get(rs), lit(imm)))
    elif code == 15:
        put(rt, lit(imm << 16))
    elif code in LOADS:
        kind = LOADS[code]

        def loaded(base):
            if base[0] != "sp":
                return _load(kind, base, simm)
            held = state.slot(base[1] + simm)
            return held if kind == "w" or held[0] == "slot" else cut(CUTS[kind], held)
        put(rt, _spread(loaded, state.get(rs)))
        loads[pc] = state.get(rt)
    elif code in STORES:
        base = state.get(rs)
        if base[0] == "sp":
            for part in range(1, STORES[code]):
                state.slots.pop(base[1] + simm + part, None)
            state.slots[base[1] + simm] = state.get(rt)
        else:
            stores[pc] = (base, simm, state.get(rt), STORES[code])
    elif code in (34, 38) or (code in (16, 18) and rs in (0, 2)):
        put(rt, TOP)


def _uses(w):
    """what an instruction that is no jump, branch or call computes from and
    what it writes: (the registers it reads, the one it writes, the one of
    hi and lo it reads, the ones it writes)"""
    code, rs, rt, rd, _shift, fn = _fields(w)
    if code == 0:
        if fn in ARITHMETIC or fn in (4, 6, 7):
            return (rs, rt), rd, (), ()
        if fn in (0, 2, 3):
            return (rt,), rd, (), ()
        if fn in (24, 25, 26, 27):
            return (rs, rt), None, (), ("hi", "lo")
        if fn in (16, 18):
            return (), rd, ("hi" if fn == 16 else "lo",), ()
        return ((rs,), None, (), ("hi" if fn == 17 else "lo",)) if fn in (17, 19) else ((), None, (), ())
    if 8 <= code <= 14 or code in LOADS:
        return (rs,), rt, (), ()
    if code in STORES:
        return (rs, rt), None, (), ()
    return ((), rt, (), ()) if code in (15, 34, 38) or (code in (16, 18) and rs in (0, 2)) else ((), None, (), ())


def _reads(words, first, leaders, state):
    """what a block computes from before it writes it, as it begins in a
    state: ("reg", r), ("slot", delta) for a slot of the frame loaded through
    a register that holds the frame's address there, and ("hi",) and ("lo",).
    What a jump, a branch or a call reads it only hands on."""
    out, written, framed, a = set(), set(), True, first
    while a in words:
        code, _rs, _rt, _rd, _shift, fn = _fields(words[a])
        control = code in (1, 2, 3, 4, 5, 6, 7) or (code == 0 and fn in (8, 9))
        w = words.get(a + 4, 0) if control else words[a]
        reads, writes, held, kept = _uses(w)
        out |= {("reg", reg) for reg in reads if reg and ("reg", reg) not in written}
        out |= {(key,) for key in held if (key,) not in written}
        base, simm = w >> 21 & 31, signed(w & 0xFFFF, 16)
        place = state.get(base) if framed and base and ("reg", base) not in written else None
        if place is not None and place[0] == "sp" and w >> 26 in LOADS and ("slot", place[1] + simm) not in written:
            out.add(("slot", place[1] + simm))
        if place is not None and place[0] == "sp" and w >> 26 in STORES:
            written.add(("slot", place[1] + simm))
        written |= {("reg", writes)} if writes else set()
        written |= {(key,) for key in kept}
        if code == 3 or (code == 0 and fn == 9):
            written |= {("reg", reg) for reg in SCRATCH} | {("hi",), ("lo",)}
            framed = False
        elif control:
            break
        a += 8 if control else 4
        if a in leaders:
            break
    return out


def _held(state, key):
    if key[0] == "reg":
        return state.get(key[1])
    return state.slot(key[1]) if key[0] == "slot" else getattr(state, key[0])


def _walks(state, reads):
    """the states a block is walked from, so that a value it computes from
    twice is the same value both times: one for each joint value of what it
    computes from that is one of several, where those are few enough, and
    else the state itself"""
    held = [(key, sorted(value[1], key=repr)) for key in sorted(reads) for value in [_held(state, key)]
            if value[0] == "one"]
    if not held or math.prod(len(values) for _key, values in held) > JOINT:
        return [state]
    out = []
    for parts in itertools.product(*(values for _key, values in held)):
        walked = state.copy()
        for (key, _values), part in zip(held, parts):
            if key[0] == "reg":
                walked.set(key[1], part)
            elif key[0] == "slot":
                walked.slots[key[1]] = part
            else:
                setattr(walked, key[0], part)
        out.append(walked)
    return out


def _left(state, site, taken):
    """a state as a call leaves it"""
    for reg in SCRATCH:
        state.regs[reg] = TOP
    state.regs[2] = ("ret", site)
    state.hi = state.lo = TOP
    for delta in taken:
        state.slots[delta] = TOP


def _through(space, call, state):
    """what a call leaves in the frame through the address it hands first:
    what the routine called stores there, where the space answers `kept`
    for it, in the call's values"""
    target, called = call
    stored = space.kept(target) if target is not None and hasattr(space, "kept") else None
    at = called.get(4)

    def handed(part):
        return argument(called, part[1]) if part[0] == "arg" else None
    if stored and at[0] == "sp":
        for offset, value in stored:
            state.slots[at[1] + offset] = substituted(value, handed)


def _bounds(words):
    """the words each jump through a register may read of its table, by the
    jump's address: the number its index is held under by the unsigned
    comparison ahead of the shift that makes it a table's place, among the
    nine instructions before the jump"""
    out = {}
    for a, w in words.items():
        if w >> 26 or w & 63 != 8 or w >> 21 & 31 == 31:
            continue
        index = None
        for back in range(a - 4, a - 40, -4):
            code, rs, rt, _rd, shift, fn = _fields(words.get(back, 0))
            if index is None and not code and not fn and shift == 2 and rt:
                index = rt
            elif index is not None and code == 11 and rs == index:
                out[a] = words[back] & 0xFFFF
                break
    return out


def _leads(space, start, end, value, most=None):
    """where a jump through a register leads: the words of the table the
    register was loaded from, for as long as they lie in the function, and
    no more of them than `most`"""
    out = set()
    for table in alternatives(value):
        at = table[2] if table[0] == "tab" and table[1] == "w" else None
        read = 0
        while at is not None and space.holds(at) and start <= space.word(at) <= end and not space.word(at) & 3 \
                and (most is None or read < most):
            out.add(space.word(at))
            at, read = at + 4, read + 1
    return sorted(out)


def _walk(space, start, end, words, leaders, taken, first, state, compared=None, bounds=None, jumped=None):
    """a block walked from a state: (the state it leaves, where it leads,
    the address past it, and the calls, stores and loads it makes), with
    what a branch on two registers that ends it compares put in `compared`,
    and what a jump through a register goes through in `jumped`, the jump
    reading no more of its table than `bounds` holds it to"""
    state, a, leads, calls, stores, loads = state.copy(), first, None, {}, {}, {}
    while leads is None and a in words:
        w = words[a]
        code, rs, rt, _rd, _shift, fn = _fields(w)
        target = a & 0xF0000000 | (w & 0x3FFFFFF) << 2
        branch = a + 4 + (signed(w & 0xFFFF, 16) << 2)
        through = state.get(rs)
        if code == 3 or (code == 0 and fn == 9):
            _step(state, words.get(a + 4, 0), a + 4, taken, stores, loads)
            calls[a] = (target if code == 3 else None, state.copy())
            _left(state, a, taken)
            _through(space, calls[a], state)
            a += 8
        elif code in (1, 2, 4, 5, 6, 7) or (code == 0 and fn == 8):
            if code in (4, 5) and compared is not None:
                compared[a] = (code == 4, through, state.get(rt), branch, a + 8)
            if code == 0 and jumped is not None:
                jumped[a] = through
            _step(state, words.get(a + 4, 0), a + 4, taken, stores, loads)
            if code == 2:
                leads = [target]
            elif code == 0:
                leads = _leads(space, start, end, through, (bounds or {}).get(a))
                leaders.update(leads)
            else:
                leads = [branch] if code == 4 and rs == rt else [branch, a + 8]
            a += 8
            break
        else:
            _step(state, w, a, taken, stores, loads)
            a += 4
        if a in leaders:
            leads = [a]
    return state, leads, a, calls, stores, loads


def run(space, start, end):
    """the pass over the function from its entry to the address of its
    return, in an address space that answers `holds` and `word`, and may
    answer `kept`, what a routine called stores through the address it is
    handed first, each value at its offset and in the routine's own
    arguments: the state
    each of its calls is made in, by the call's address, with the call's
    target, or None for one through a register; what it stores off its
    frame, by the store's address, as the value stored through, the offset,
    the value stored and its width; what it loads, by the load's address;
    its blocks, each by its first address, as where it leads and the
    address it ends on; what each branch on two registers compares, by the
    branch's address, as whether it is taken on their being equal, the two
    values and where it leads taken and not; and the slots of its frame
    whose address it puts in a register"""
    words = {a: space.word(a) for a in range(start, end + 8, 4)}
    bounds = _bounds(words)
    leaders, taken = {start}, set()
    for a, w in words.items():
        if w >> 26 in (1, 4, 5, 6, 7):
            leaders.add(a + 4 + (signed(w & 0xFFFF, 16) << 2))
        elif w >> 26 == 2:
            leaders.add(a & 0xF0000000 | (w & 0x3FFFFFF) << 2)
    while True:
        known = (set(leaders), set(taken))
        ins, calls, stores, loads, edges, spans, branches = {start: _entered()}, {}, {}, {}, {}, {}, {}
        work = [start]
        while work:
            first = work.pop()
            state = leads = None
            made, kept, read, judged = {}, {}, {}, {}
            for walked in _walks(ins[first], _reads(words, first, leaders, ins[first])):
                compared = {}
                left, led, a, called, stored, loaded = _walk(space, start, end, words, leaders, taken, first, walked,
                                                             compared, bounds)
                for pc, (equal, x, y, led_to, past) in compared.items():
                    judged[pc] = (equal, join(judged[pc][1], x), join(judged[pc][2], y), led_to, past) \
                        if pc in judged else (equal, x, y, led_to, past)
                state = left if state is None else state.joined(left) or state
                leads = led if leads is None else list(dict.fromkeys(leads + (led or [])))
                for site, (target, at) in called.items():
                    made[site] = (target, made[site][1].joined(at) or made[site][1] if site in made else at)
                for pc, (base, offset, value, width) in stored.items():
                    kept[pc] = (join(kept[pc][0], base), offset, join(kept[pc][2], value), width) if pc in kept \
                        else (base, offset, value, width)
                for pc, value in loaded.items():
                    read[pc] = join(read[pc], value) if pc in read else value
            calls.update(made)
            stores.update(kept)
            loads.update(read)
            branches.update(judged)
            edges[first], spans[first] = [lead for lead in leads or () if lead in words], a - 4
            for lead in edges[first]:
                joined = ins[lead].joined(state) if lead in ins else state.copy()
                if joined is not None:
                    ins[lead] = joined
                    work.append(lead)
        if known == (leaders, taken):
            return Flow(start, end, calls, stores, loads, edges, spans, branches, frozenset(taken))


def _held_state(state):
    return tuple(sorted(state.regs.items())), tuple(sorted(state.slots.items())), state.hi, state.lo


def _reached(edges, start):
    """the blocks a walk along `edges` from `start` comes to, `start` among
    them only where a loop leads back to it"""
    out, front = set(), [start]
    while front:
        for lead in edges.get(front.pop(), ()):
            if lead not in out:
                out.add(lead)
                front.append(lead)
    return out


def ways(space, made, site, most=WAYS, settle=None):
    """the states the call at `site` of a function the pass `made` is made
    in, one for each way to it from the function's entry that passes each
    block once at the most, each way walked alone, so that the values one
    way leaves stay together where the pass joins them with another's: a
    block is walked once for each state it is entered in and each set of the
    blocks ahead of it on the way to the call that the way has passed, which
    is all a way past it depends on, through the blocks that lead to the
    call alone, and past `most` walks the ways are None. Where `settle` says
    what a value comes to, a way leads on from a branch whose two values it
    settles to numbers only where the comparison takes it, and from a jump
    through a register it settles to a number, or to a word a load reads,
    only to the place that names"""
    words = {a: space.word(a) for a in range(made.start, made.end + 8, 4)}
    bounds = _bounds(words)
    leaders, taken = set(made.spans), set(made.taken)
    block = next(first for first, last in made.spans.items() if first <= site <= last)
    back = collections.defaultdict(list)
    for first, leads in made.edges.items():
        for lead in leads:
            back[lead].append(first)
    leading = _reached(back, block) | {block}
    ahead = {first: _reached(made.edges, first) & leading for first in leading}
    out, walked, stack = {}, set(), [(made.start, _entered(), frozenset([made.start]))]
    while stack:
        first, state, seen = stack.pop()
        key = (first, _held_state(state), seen & ahead[first])
        if key in walked:
            continue
        walked.add(key)
        if len(walked) > most:
            return None
        compared, jumped = ({}, {}) if settle else (None, None)
        left, _leads, _past, calls, _stores, _loads = _walk(space, made.start, made.end, words, leaders, taken, first,
                                                            state, compared, bounds, jumped)
        if first == block:
            out.setdefault(_held_state(calls[site][1]), calls[site][1])
            continue
        leads = made.edges.get(first, ())
        if settle:
            leads = _settled(space, leads, compared, jumped, settle)
        stack += [(lead, left, seen | {lead}) for lead in leads if lead in leading and lead not in seen]
    return list(out.values())


def _settled(space, leads, compared, jumped, settle):
    """where a block leads, of `leads`, once `settle` says what the branch
    that ends it compares or what the jump that ends it goes through"""
    for equal, x, y, taken, past in compared.values():
        x, y = settle(x), settle(y)
        if x[0] == y[0] == "lit":
            return [taken if (x == y) == equal else past]
    for through in jumped.values():
        to = settle(through)
        if to[0] == "at" and to[1] == "w" and space.holds(to[2]):
            to = lit(space.word(to[2]))
        if to[0] == "lit":
            return [lead for lead in leads if lead == to[1]]
    return leads


def returned(space, made):
    """what a function the pass `made` returns, in its own arguments, where
    each of its blocks leads one way at the most; else None"""
    if any(len(leads) > 1 for leads in made.edges.values()):
        return None
    words = {a: space.word(a) for a in range(made.start, made.end + 8, 4)}
    leaders, taken, state, first, seen = set(made.spans), set(made.taken), _entered(), made.start, set()
    while first not in seen:
        seen.add(first)
        state, leads, _past, _calls, _stores, _loads = _walk(space, made.start, made.end, words, leaders, taken, first,
                                                             state)
        if not leads:
            return state.get(2)
        first = leads[0]
    return None


def text(value, named=lambda value: None):
    """a value as words, a part of it by what `named` answers for it where
    it answers; whatever holds more than the pass keeps is `computed`, but
    for a load from a table, which is said with its table"""
    said = named(value)
    if said is not None:
        return said
    kind = value[0]
    if kind == "lit":
        return str(signed(value[1])) if -0x10000 < signed(value[1]) < 0x10000 else f"{value[1]:#x}"
    if kind == "arg":
        return f"arg{value[1]}"
    parts = [text(part, named) for part in value[2:] if isinstance(part, tuple)]
    if kind == "tab":
        return f"{value[1]}[{value[2]:#x} + {parts[0]}]"
    if kind in ("in", "sp", "slot", "top", "many", "ret") or "computed" in parts:
        return "computed"
    if kind == "load":
        return f"{value[1]}[{parts[0]}{value[3]:+#x}]"
    if kind == "at":
        return f"{value[1]}[{value[2]:#x}]"
    if kind == "cut":
        return f"{value[1]}({parts[0]})"
    if kind == "op":
        return f"({parts[0]} {value[1]} {parts[1]})"
    said = sorted({text(part, named) for part in value[1]})
    return said[0] if len(said) == 1 else "one of {" + ", ".join(said) + "}"


def substituted(value, given):
    """a value with each part `given` answers for replaced by its answer,
    and the arithmetic over it worked out again"""
    said = given(value)
    if said is not None:
        return said
    kind = value[0]
    if kind == "one":
        out = None
        for part in value[1]:
            made = substituted(part, given)
            out = made if out is None else join(out, made)
        return out
    if kind == "op":
        return op(value[1], substituted(value[2], given), substituted(value[3], given))
    if kind == "cut":
        return cut(value[1], substituted(value[2], given))
    if kind == "load":
        return _spread(lambda base: _load(value[1], base, value[3]), substituted(value[2], given))
    if kind == "tab":
        return _spread(lambda index: _load(value[1], _op("+", lit(value[2]), index), 0),
                       substituted(value[3], given))
    return value


def leaves(value):
    """every value an expression is made of, itself among them"""
    yield value
    for part in value[1] if value[0] == "one" else value[2:]:
        if isinstance(part, tuple):
            yield from leaves(part)
