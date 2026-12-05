"""What a press of a sequence plays, by the models: the sequencer's run of it, each note keyed by the model of
the voice in a library of its own, keyed off and cut as the console does, each voice's level at a blank its
envelope's to its body's end. The numbers a unit test of the viewer's press is held to."""
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import voice_trace  # noqa: E402
from literals import lasting  # noqa: E402
from oddmap import sequencer, spu, voice  # noqa: E402
from oddmap.sound import Effect  # noqa: E402

KIND = 0                            # the kind a press's sequence keys its voices under, its slot's and its track's
CHANNEL = 127                       # a channel's volume, which no sequence the emit carries changes
BLANKS = 2                          # the vertical blanks to a tick of the engine's
BLANK = voice.HERTZ // (BLANKS * 30)    # the frames the SPU gives from one blank to the next
MINUTE = 3600                       # the blanks a press follows a sequence through


def s16(value):
    return (value & 0xFFFF) - 0x10000 if value & 0x8000 else value & 0xFFFF


def level_of(held, frame):
    """a voice's level at a frame of its own: its envelope run on to it and keyed off at its own frame, none
    from its body's end"""
    if (held["end"] is not None and frame >= held["end"]) or frame < spu.QUIET:
        return 0
    to = frame - spu.QUIET + 1
    keyed_at = None if held["off"] is None else max(0, held["off"] - spu.QUIET)
    if keyed_at is not None and not held["keyed"] and to >= keyed_at:
        held["envelope"].run(keyed_at - held["ran"])
        held["ran"] = keyed_at
        held["envelope"].key_off()
        held["keyed"] = True
    held["envelope"].run(to - held["ran"])
    held["ran"] = to
    return held["envelope"].level


def occupant(held, at):
    """the voice the SPU holds in a place at a blank: the last keyed there that a blank before handed it"""
    while held is not None:
        if held["at"] <= at - 2 and not held.get("unkeyed"):
            return held
        held = held["over"]
    return None


def reported(held, at):
    voice_ = occupant(held, at)
    return level_of(voice_, (at - voice_["at"] - 1) * BLANK) if voice_ else 0


def keyed_off(held, place, at):
    voice_ = held.get(place)
    if voice_ is None or voice_["off"] is not None:
        return
    if voice_["at"] < at:
        voice_["off"] = (at - voice_["at"]) * BLANK
        return
    if voice_["cutting"] and reported(voice_["cutting"], at + 1):
        raise ValueError("a note keyed off in the blank it took a sounding voice's place in")
    voice_["unkeyed"] = True
    if voice_["cutting"]:
        voice_["cutting"]["cut"] = None


def pressed(game, keys, volume, body, sides, repeat, hold=None, bodies=None):
    """[(a voice's file, pitch, sides, envelope words, reverb, start, key-off, cut, and the frames it is drawn
    for)] of a sequence's press in a bank whose tones by program and note are `keys`, its notes keyed in a
    library of the model's at the sequence's volumes, each tone of a note a key-on of its own as the library's
    key-on gives each its voice in turn"""
    bodies = bodies or {}
    seq = sequencer.Sequence(game, body)
    seq.volumes(*(voice.clamp(s16(side)) for side in sides))
    seq.play(repeat)
    world = voice.World(game, ())
    empty = Effect("", 0, 0, 0, 0, 0, 0)
    world.open(voice_trace.bank(empty, ()))
    number = world.open(voice_trace.bank(empty, ()))
    held, out, until, at = {}, [], None if hold is None else hold * BLANKS, 0
    while seq.flags:
        if at > MINUTE:
            raise ValueError("a sequence that plays past a minute")
        world.blank([reported(held.get(place), at) for place in range(voice.VOICES)])
        for call in (seq.stop() if at == until else []) + seq.tick():
            if call[0] == "key_on":
                _, _, _, program, note, velocity, pan = call
                for tone in keys.get(f"{program}/{note}", []):
                    world.banks[number] = voice_trace.bank(Effect("", 0, program, note, 0, 0, 0), [tone])
                    mask = world.key_on_note(KIND, number, program, note, velocity, pan, CHANNEL, seq.left, seq.right)
                    if mask <= 0:
                        continue
                    place = mask.bit_length() - 1
                    over = held.get(place)
                    cutting = occupant(over, at + 2)
                    if cutting and cutting["cut"] is None:
                        cutting["cut"] = (at - cutting["at"]) * BLANK
                    keyed = world.voices[place]
                    data = bodies.get(tone["file"])
                    form = data and spu.shape(data)
                    end = None if not data or form.repeat else spu.ends(spu.SAMPLES * (form.end + 1), keyed.pitch)
                    made = {"file": tone["file"], "pitch": keyed.pitch, "left": keyed.left, "right": keyed.right,
                            "adsr1": keyed.adsr1, "adsr2": keyed.adsr2, "reverb": bool(world.reverb >> place & 1),
                            "at": at, "over": over, "cutting": cutting, "end": end, "off": None, "cut": None,
                            "keyed": False, "ran": 0, "envelope": spu.Envelope(keyed.adsr1, keyed.adsr2)}
                    held[place] = made
                    out.append(made)
            elif call[0] in ("key_off", "off"):
                program, note = call[3:5] if call[0] == "key_off" else (None, None)
                places = [place for place, keyed in enumerate(world.voices) if not world.reserved >> place & 1 and (
                    keyed.kind == KIND and (call[0] == "off" or (keyed.bank, keyed.program, s16(keyed.note)) ==
                                            (number, s16(program), note & 0xFFFF)))]
                if call[0] == "off":
                    world.key_off_kind(KIND)
                else:
                    world.key_off_note(KIND, number, program, note)
                for place in places:
                    keyed_off(held, place, at)
        at += 1
    lines = []
    for made in out:
        if made.get("unkeyed") or made["cut"] == 0:
            continue
        data = bodies.get(made["file"])
        frames = None
        if data is not None:
            lasts = lasting(data, made["pitch"], made["adsr1"], made["adsr2"], made["off"])
            frames = made["cut"] if lasts is None else lasts if made["cut"] is None else min(lasts, made["cut"])
        lines.append([made["file"], made["pitch"], made["left"], made["right"], made["adsr1"], made["adsr2"],
                      made["reverb"], made["at"] * BLANK, made["off"], made["cut"], frames])
    return lines
