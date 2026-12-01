"""Where an executable holds the routines that set the SPU's reverb up in Abe's
Oddysee or Abe's Exoddus, and the table of presets they set it from: each
found by its shape, from the start of the game's sound and the loader of a
level's banks, which tools/oddmap/voicecode.py finds, so that no release
needs an address given. Both games compile the routines apart to one law and
one shape."""
import collections
import struct

from oddmap.exe import A0, A1, argument, calls, one
from oddmap.voicecode import _bounds, _built, _indexed, _makers, _targets

LW = 35                             # the load a table of words is told by
ROW = struct.Struct("<I32H")        # a preset: the mask of the registers it writes, then their 32 words
SPAN = 0x10000                      # the SPU's memory in eights of bytes, at whose end a work area ends

Code = collections.namedtuple("Code", "start loader depth type on off clear parameters writer enable guard transfer "
                              "wait starts rows modes mode")
Preset = collections.namedtuple("Preset", "mode start registers")


def code(exe, voice):
    """where an executable holds the routines that set its reverb up, given
    its image and what voicecode.code finds in it, the start of the game's
    sound and the loader of a level's banks among it.

    Of the start's calls and the loader's, the reverb's depth is the one
    routine both make handed two zeros; the loader's last call turns the
    reverb on, which the start makes too, and the start's one call between
    its depth and its turning on sets the reverb's type, handed the mode the
    start sets it to; the loader's first call turns the reverb off, and its
    call after its first of the depth clears the work area. The depth's one
    call writes the reverb's parameters, which the type calls too, and of
    the parameters' calls the one that nothing else makes writes a preset's
    registers. The turning on and off both call the reverb's enable, whose
    one call is the guard on the work area, which the clearing makes too,
    and of the clearing's other calls the one it makes three times running
    is the transfer to the SPU's memory and its last the wait for the
    transfer's end. The parameters load the work area's starts by an index,
    a mode a word, and the presets are the one table they build past those;
    the modes are as many as the number the type holds a mode under."""
    start, loader = voice.start, voice.loader
    started, loaded = calls(exe, start), calls(exe, loader)

    def zeros(sites):
        return {target for site, target in sites if argument(exe, site, A0) == 0 == argument(exe, site, A1)}

    depth = one(zeros(started) & zeros(loaded), "the reverb's depth, the routine the start and the loader both call "
                "handed two zeros")
    if loaded[-1][1] not in _targets(exe, start):
        raise RuntimeError("the loader's last call is none the start makes, to turn the reverb on by")
    on = loaded[-1][1]
    placed = [target for _, target in started]
    if on not in placed[placed.index(depth):]:
        raise RuntimeError("the start turns the reverb on before it sets its depth, or never")
    at = placed.index(depth)
    site, type_ = one(started[at + 1:placed.index(on, at)],
                      "the reverb's type, the start's call between its depth and its turning on")
    mode = argument(exe, site, A0)
    if mode is None:
        raise RuntimeError("the start hands the reverb's type no number")
    off = loaded[0][1]
    reached = [target for _, target in loaded]
    clear = reached[reached.index(depth) + 1]
    parameters = one(set(_targets(exe, depth)) & set(_targets(exe, type_)),
                     "the reverb's parameters, the depth's call that the type makes too")
    writer = one({target for target in _targets(exe, parameters) if _makers(exe, target) == {parameters}},
                 "the writer of a preset's registers, the parameters' call that nothing else makes")
    enable = one(set(_targets(exe, on)) & set(_targets(exe, off)), "the reverb's enable, the call the turning on and "
                 "off both make")
    guard = one(set(_targets(exe, enable)) & set(_targets(exe, clear)), "the guard on the work area, the enable's call "
                "that the clearing makes too")
    cleared = _targets(exe, clear)
    transfer = one({target for target in cleared if cleared.count(target) == 3},
                   "the transfer to the SPU's memory, the clearing's call made three times")
    if cleared[-1] in (transfer, guard):
        raise RuntimeError("the clearing ends on no call of its own, to wait for a transfer's end by")
    starts = one(_indexed(exe, parameters, LW), "the work area's starts, the words the parameters load by an index")
    return Code(start=start, loader=loader, depth=depth, type=type_, on=on, off=off, clear=clear,
                parameters=parameters, writer=writer, enable=enable, guard=guard, transfer=transfer, wait=cleared[-1],
                starts=starts,
                rows=one({built for built in _built(exe, parameters) if built > starts},
                         "the presets, the one table the parameters build past the work area's starts"),
                modes=one(_bounds(exe, type_), "the modes, the number the type holds a mode under"), mode=mode)


def preset(exe, found, mode=None):
    """the preset of a mode, the one the start sets by default: its work
    area's start, in eights of bytes, and the words it writes to the
    reverb's 32 registers in their order, refused where it writes some of
    them and leaves the rest as they stood, or its work area starts off the
    SPU's memory"""
    mode = found.mode if mode is None else mode
    if not 0 <= mode < found.modes:
        raise ValueError(f"mode {mode} of a table of {found.modes}, which the type refuses")
    mask, *registers = ROW.unpack_from(exe.data, exe.offset(found.rows + ROW.size * mode))
    if mask:
        raise ValueError(f"the preset of mode {mode} writes the registers of mask {mask:#x} alone, the rest standing "
                         "as they were")
    start = exe.word(found.starts + 4 * mode)
    if not 0 < start < SPAN:
        raise ValueError(f"the work area of mode {mode} starts at {start:#x}, off the SPU's memory")
    return Preset(mode, start, tuple(registers))
