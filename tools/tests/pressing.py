"""What a press of a sequence plays, by the models: the sequencer's run of it, each note keyed by the model of
the voice in a library of its own, keyed off and cut as the console does, each voice's level at a blank its
envelope's to its body's end. The numbers a unit test of the viewer's press is held to."""
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import voice_trace  # noqa: E402
from spu_trace import LONGEST  # noqa: E402
from oddmap import sequencer, spu, voice  # noqa: E402
from oddmap.sound import Effect  # noqa: E402

KIND = 0                            # the kind a press's sequence keys its voices under, its slot's and its track's
CHANNEL = 127                       # a channel's volume, which no sequence the emit carries changes
BLANKS = 2                          # the vertical blanks to a tick of the engine's
BLANK = voice.HERTZ // (BLANKS * 30)    # the frames the SPU gives from one blank to the next
MINUTE = 3600                       # the blanks a press follows a sequence through
SITE = Path(__file__).resolve().parents[2] / "public"


def s16(value):
    return (value & 0xFFFF) - 0x10000 if value & 0x8000 else value & 0xFFFF


def lasting(data, pitch, adsr1, adsr2, off=None):
    """the frames a voice of a body sounds at a pitch, keyed off at a frame or never: to its body's end or to
    the first frame its level is none at after it has sounded, none for a voice that does neither within the
    minute a voice is followed for; the frames as the SPU's trace counts them a frame at a time, read off the
    steps the model's envelope runs"""
    form = spu.shape(data)
    end = None if form.repeat else spu.ends(spu.SAMPLES * (form.end + 1), pitch)
    ticks = (LONGEST if end is None else end) - spu.QUIET
    held, steps = spu.Envelope(adsr1, adsr2), []
    keyed = None if off is None else max(0, off - spu.QUIET)
    if keyed is not None and keyed < ticks:
        steps += held.run(keyed)
        held.key_off()
        steps += [(keyed + done, level) for done, level in held.run(ticks - keyed)]
    else:
        steps += held.run(max(ticks, 0))
    sounded = next((done for done, level in steps if level), None)
    if sounded is not None:
        silent = next((done for done, level in steps if done > sounded and not level), None)
        if silent is not None:
            return spu.QUIET - 1 + silent
    return None if end is None else end


def drawn(voiced):
    """[the frames a voice of a press is drawn for by the model and their digest], for the frames its schedule
    gives it, or none for a voice that never ends"""
    _, file, pitch, adsr1, adsr2, off, frames = voiced
    if frames is None:
        return [None, None]
    heard = spu.heard((SITE / file).read_bytes(), pitch, adsr1, adsr2, frames, 0, off)
    return [len(heard), spu.digest(heard)]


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


class Library(voice.World):
    """the model's library for a press, keeping the places each key-on gives in the order it gives them, a row's
    pitch rolled to the one the press settles"""
    def __init__(self, game, around):
        super().__init__(game, (), 0, around)
        self.given, self.to = [], None

    def allot(self, priority):
        place = super().allot(priority)
        self.given.append(place)
        return place

    def roll(self, low, high):
        return self.to


ROWS, NOTES = 2, 1                  # the numbers a press opens a row's bank and a sequence's note's under
LONE = 0                            # the number it opens a note with no row's under, as the game's loader does


def press(game, plays, bodies=None, around=()):
    """[[(a voice's file, pitch, sides, envelope words, reverb, start, key-off, cut, and the frames it is drawn
    for)] of each call] of a press in a bank, on one library of the model's, each call made at its blank: a row
    called through the game's player at its volume or its two sides, for an object at half scale where it says
    so, and the pitch the press settles, or a note with no row through the game's player of one at its volume
    and that pitch, its tones
    keyed there and keyed off at its hold, or a sequence started there at its volumes under a kind of its own,
    the order it is called in, each tone of each note a key-on of its own at the blank the sequencer keys it at,
    keyed off at its note's key-off or the sequence's; the sequences already playing ticked at a blank ahead of
    the calls made at it, a pitch off the pitch table read at the words around it given. A call is a dict: a
    row's `row`, `tones`, `volume`, `pitch`, `sides` and `half`, its `at` and `off_at` in blanks, a note with no
    row's `lone`, its program and note as a row, `tones`, `volume`, `pitch`, `at` and `off_at`, or a sequence's `body`,
    `sides`, `repeat`, `hold`, `keys` and `at`, its notes keying the tones `keys` lists for their program and
    note"""
    bodies = bodies or {}
    world = Library(game, around)
    empty = Effect("", 0, 0, 0, 0, 0, 0)
    world.open(voice_trace.bank(empty, ()))
    world.open(voice_trace.bank(empty, ()))
    held, made, playing = {}, [[] for _ in plays], []

    def key_on(n, file, place, at, off_at):
        over = held.get(place)
        cutting = occupant(over, at + 2)
        if cutting and cutting["cut"] is None:
            cutting["cut"] = (at - cutting["at"]) * BLANK
        keyed = world.voices[place]
        data = bodies.get(file)
        form = data and spu.shape(data)
        end = None if not data or form.repeat else spu.ends(spu.SAMPLES * (form.end + 1), keyed.pitch)
        one = {"file": file, "pitch": keyed.pitch, "left": keyed.left, "right": keyed.right, "adsr1": keyed.adsr1,
               "adsr2": keyed.adsr2, "reverb": bool(world.reverb >> place & 1), "at": at, "place": place,
               "off_at": off_at, "over": over, "cutting": cutting, "end": end,
               "off": None if off_at is None else (off_at - at) * BLANK, "cut": None, "keyed": False, "ran": 0,
               "envelope": spu.Envelope(keyed.adsr1, keyed.adsr2)}
        held[place] = one
        made[n].append(one)

    def step(sequence, at):
        seq, n, kind, keys = sequence["seq"], sequence["n"], sequence["kind"], sequence["keys"]
        if at - sequence["from"] > MINUTE:
            raise ValueError("a sequence that plays past a minute")
        for call in (seq.stop() if at - sequence["from"] == sequence["until"] else []) + seq.tick():
            if call[0] == "key_on":
                _, _, _, program, note, velocity, pan = call
                for tone in keys.get(f"{program}/{note}", []):
                    world.banks[NOTES] = voice_trace.bank(Effect("", 0, program, note, 0, 0, 0), [tone])
                    mask = world.key_on_note(kind, NOTES, program, note, velocity, pan, CHANNEL, seq.left, seq.right)
                    if mask > 0:
                        key_on(n, tone["file"], mask.bit_length() - 1, at, None)
            elif call[0] in ("key_off", "off"):
                program, note = call[3:5] if call[0] == "key_off" else (None, None)
                places = [place for place, keyed in enumerate(world.voices) if not world.reserved >> place & 1 and (
                    keyed.kind == kind and (call[0] == "off" or (keyed.bank, keyed.program, s16(keyed.note)) ==
                                            (NOTES, s16(program), note & 0xFFFF)))]
                if call[0] == "off":
                    world.key_off_kind(kind)
                else:
                    world.key_off_note(kind, NOTES, program, note)
                for place in places:
                    keyed_off(held, place, at)

    at = 0
    while any(one["at"] >= at for one in plays) or any(sequence["seq"].flags for sequence in playing):
        world.blank([reported(held.get(place), at) for place in range(voice.VOICES)])
        for sequence in playing:
            if sequence["seq"].flags:
                step(sequence, at)
        for one in (one for voiced in made for one in voiced):
            if one["off_at"] == at and held.get(one["place"]) is one:
                world.key_off(one["place"])
        for n, one in enumerate(plays):
            if one["at"] != at:
                continue
            if "lone" in one:
                row, tones = one["lone"], one["tones"]
                world.to, world.given = one["pitch"], []
                world.banks[LONE] = voice_trace.bank(row, tones)
                ends = voice_trace.NONE if one["pitch"] is None else voice_trace.ROLLED
                world.play_note(LONE, row.program, row.note, one["volume"], *ends)
                for place in world.given:
                    if place is not None:
                        key_on(n, tones[world.voices[place].slot]["file"], place, at, one["off_at"])
                continue
            if "row" in one:
                row, tones = one["row"], one["tones"]
                world.to, world.given = one["pitch"], []
                world.banks[ROWS], world.blocks = voice_trace.bank(row, tones), [ROWS]
                ends = voice_trace.NONE if one["pitch"] is None else voice_trace.ROLLED
                scale = voice.HALF if one.get("half") else 0
                if one["sides"] is None:
                    world.play(row, world.asked(row, one["volume"], scale), *ends)
                else:
                    world.play_sides(row, *world.asked_sides(*one["sides"], scale), *ends)
                for place in world.given:
                    if place is not None:
                        key_on(n, tones[world.voices[place].slot]["file"], place, at, one["off_at"])
                continue
            seq = sequencer.Sequence(game, one["body"])
            seq.volumes(*(voice.clamp(s16(side)) for side in one["sides"]))
            seq.play(one["repeat"])
            sequence = {"seq": seq, "n": n, "kind": KIND + len(playing), "from": at, "keys": one["keys"],
                        "until": None if one["hold"] is None else one["hold"] * BLANKS}
            playing.append(sequence)
            step(sequence, at)
        at += 1
    out = []
    for voiced in made:
        lines = []
        for one in voiced:
            if one.get("unkeyed") or one["cut"] == 0:
                continue
            data = bodies.get(one["file"])
            frames = None
            if data is not None:
                lasts = lasting(data, one["pitch"], one["adsr1"], one["adsr2"], one["off"])
                frames = one["cut"] if lasts is None else lasts if one["cut"] is None else min(lasts, one["cut"])
            lines.append([one["file"], one["pitch"], one["left"], one["right"], one["adsr1"], one["adsr2"],
                          one["reverb"], one["at"] * BLANK, one["off"], one["cut"], frames])
        out.append(lines)
    return out


def pressed(game, keys, volume, body, sides, repeat, hold=None, bodies=None, around=()):
    """[(a voice's file, pitch, sides, envelope words, reverb, start, key-off, cut, and the frames it is drawn
    for)] of a sequence's press in a bank whose tones by program and note are `keys`, its notes keyed in a
    library of the model's at the sequence's volumes with nothing else keyed in it, each tone of a note a key-on
    of its own as the library's key-on gives each its voice in turn, a pitch off the pitch table read at the
    words around it given"""
    played = {"at": 0, "body": body, "sides": sides, "repeat": repeat, "hold": hold, "keys": keys}
    return press(game, [played], bodies, around)[0]
