"""The calls the PC build makes for a sound, as the pinned decomp's source
has them, and where they and the census of the console's code part: a second
reading of the same calls by another route."""
import collections
import re

from oddmap.decomp import cached
from oddmap.paths import HERE, REPO

# the decomp's name of each routine a call is compared through, by the census's word for it
ROUTINES = {
    "AO": {
        "plain": "SFX_Play_43AD70", "pitched": "SFX_Play_43AE60", "sided": "SFX_Play_43ADE0",
        "camera": "SFX_Play_43AED0", "seq": "SND_SEQ_PlaySeq_4775A0", "seqsides": "SND_SEQ_Play_477760",
        "voice": "Mudokon_SFX_42A4D0", "move": "Environment_SFX_42A220", "sligmove": "Slig_SoundEffect_46F310",
        "sligspeak": "Slig_GameSpeak_SFX_46F560", "slog": "Sfx_475BD0", "scrab": "Scrab_SFX_460B80",
        "paramite": "Sound_44DBB0", "elum": "Elum_SFX_416E10"},
    "AE": {
        "plain": "SFX_Play_46FA90", "pitched": "SFX_Play_46FBA0", "sided": "SFX_Play_46FB10",
        "camera": "SFX_Play_46FC20", "seq": "SND_SEQ_PlaySeq_4CA960", "seqsides": "SND_SEQ_Play_4CAB10",
        "voice": "Mudokon_SFX_457EC0", "move": "Environment_SFX_457A40", "sligmove": "Slig_SoundEffect_4BFFE0",
        "sligspeak": "Slig_GameSpeak_SFX_4C04F0", "slog": "Sfx_4C7D30", "scrab": "Scrab_SFX_4AADB0",
        "paramite": "Sound_48F600", "fleech": "Sound_430520", "glukstep": "PlaySound_4447D0",
        "glukspeak": "PlaySound_GameSpeak_444AF0"}}
MAIN = ("plain", "pitched", "sided", "camera")     # the calls of the main table, an effect first
PLAYERS = ("seq", "seqsides")                      # the sequences' players, a sequence first
# the numbers a call of each routine hands it after what it is called for, by a row's words for them
NUMBERS = {
    "plain": ("volume",), "camera": ("volume",), "pitched": ("volume", "pitch"), "sided": ("left", "right"),
    "seq": ("repeat",), "seqsides": ("repeat", "left", "right"), "voice": ("volume", "pitch"),
    "move": ("volume", "pitch"), "sligspeak": ("volume", "pitch"), "scrab": ("volume", "pitch"),
    "glukspeak": ("volume", "pitch"), "sligmove": (), "slog": (), "elum": (), "fleech": (), "glukstep": ()}
PARAMITE = {"AO": (), "AE": ("pitch",)}

KEYBOARD = "the pause menu's page that takes a save's name off a keyboard"
BOMB = "a moving bomb's hum with the hero far off, which the console's makes no quieter"
ROCK = "the rolling rock, whose factory the decomp leaves unwritten"
WHISTLE = "a Mudokon's whistle, which the decomp's calls its voice routine for"
# the census's rows of numbers alone that no call of the decomp could be, each with where the PC build parts
CONSOLE = {
    "AO": {("seq", "WHISTLE1", 1): WHISTLE, ("seq", "WHISTLE2", 1): WHISTLE},
    "AE": {("camera", "IngameTransition", 50): ROCK, ("seqsides", "SLIGBOMB", 1, 40, 13): ROCK,
           ("seqsides", "SLIGBOMB", 1, 60, 60): ROCK,
           ("pitched", "IngameTransition", 120, 2400): "the memory card's pages, which the PC build has none of",
           ("plain", "GreenTick", 35): "the UXB's tick, which the decomp's calls for through a routine of its own "
                                       "that is handed the effect"}}
# the decomp's calls of numbers alone that no row of the census could be, each with where the console parts
PC = {
    "AO": {("pitched", "PossessEffect#21", 30, 2600): KEYBOARD, ("pitched", "PossessEffect#21", 70, 2200): KEYBOARD,
           ("plain", "ElectricZap", 0): KEYBOARD, ("plain", "SackWobble", 0): KEYBOARD,
           ("plain", "SecurityOrb", 12): BOMB},
    "AE": {("pitched", "PossessEffect#17", 30, 2400): KEYBOARD, ("pitched", "PossessEffect#17", 30, 2600): KEYBOARD,
           ("pitched", "PossessEffect#17", 70, 2200): KEYBOARD, ("plain", "ElectricZap", 0): KEYBOARD,
           ("plain", "SecurityOrb", 12): BOMB,
           ("camera", "GreenTick", 50): "the timed mine's tick, a class no overlay links",
           ("voice", 10, 0, 1000): "the hero's laugh as a Fleech's bite kills him, where the console's says its "
                                   "word 16"}}


def uncommented(text):
    """a source file's text with its comments out, each line where it was"""
    text = re.sub(r"/\*.*?\*/", lambda found: "\n" * found[0].count("\n"), text, flags=re.S)
    return re.sub(r"//[^\n]*", "", text)


def arguments(text, at):
    """the arguments of the call whose opening bracket stands at a place of a text, each as written"""
    depth, start, out = 0, at + 1, []
    for place in range(at, len(text)):
        if text[place] in "([{":
            depth += 1
        elif text[place] in ")]}":
            depth -= 1
            if not depth:
                out.append(text[start:place])
                break
        elif text[place] == "," and depth == 1:
            out.append(text[start:place])
            start = place + 1
    return [re.sub(r"\s+", " ", part.strip()) for part in out if part.strip()]


def calls_in(text, routines):
    """the calls a source file's text makes of the routines named, {a routine's name: the census's word for
    it}, a routine's own definition being none: each its line, the word and its arguments as written, as
    `701 plain(SoundEffect::AbeGenericMovement_37, 20, 0)`"""
    text = uncommented(text)
    lines = text.split("\n")
    out = []
    for found in re.finditer(r"\b(" + "|".join(map(re.escape, routines)) + r")\s*\(", text):
        at = text.count("\n", 0, found.start())
        if not re.match(r"\w[\w:\*&<> ]*\s+(\w+::)?" + re.escape(found[1]) + r"\s*\(", lines[at]):
            out.append(f"{at + 1} {routines[found[1]]}({', '.join(arguments(text, found.end() - 1))})")
    return out


def parse_calls(game_key):
    """{a source file of a game's: the calls it makes of a routine compared}, the files that make none left out"""
    routines = {name: word for word, name in ROUTINES[game_key].items()}
    lib = REPO / "Source" / f"AliveLib{game_key}"
    held = {path.relative_to(lib).as_posix(): calls_in(path.read_text(errors="replace"), routines)
            for path in sorted(lib.rglob("*.cpp"))}
    return {name: calls for name, calls in held.items() if calls}


def load_calls(game_key, game):
    """a game's calls for a sound as the decomp has them, off the cache"""
    return cached(HERE / "data" / game["pccalls_cache"], lambda: parse_calls(game_key))


def number(text):
    """the number an argument is written as, a cast of one among them, or none for one that is no one number"""
    cast = re.fullmatch(r"static_cast<\w+>\((.*)\)", text)
    text = cast[1].strip() if cast else text
    return int(text, 0) if re.fullmatch(r"-?(?:0x[0-9a-fA-F]+|\d+)", text) else None


def parts(game_key, routine):
    """a row's words for the numbers a call of a routine hands it after what it is called for"""
    return PARAMITE[game_key] if routine == "paramite" else NUMBERS[routine]


def said(game_key, calls, effects):
    """[(a routine, what a call names it is called for, the numbers it hands it after)] of the decomp's calls:
    an effect of the main table by its word, a class's word and a sequence by their places, as many as the call
    names, and none for a number that is no one number"""
    words = collections.Counter(row["name"] for row in effects)
    out = []
    for call in (call for held in calls.values() for call in held):
        routine, args = call[call.index(" ") + 1:call.index("(")], arguments(call, call.index("("))
        if routine in MAIN:
            firsts = [name if words[name] == 1 else f"{name}#{place}"
                      for name, place in re.findall(r"\bSoundEffect::(\w+?)_(\d+)\b", args[0])]
        else:
            firsts = [int(place) for place in re.findall(r"\b\w+::\w+?_(\d+)\b", args[0])]
            firsts = firsts or [found for found in [number(args[0])] if found is not None]
        rest = [number(text) for text in args[1:1 + len(parts(game_key, routine))]]
        out.append((routine, firsts, rest + [None] * (len(parts(game_key, routine)) - len(rest))))
    return out


def counted(game_key, census):
    """[(a routine, what a row says it is called for, what it says of the numbers handed after)] of the
    census's rows of the routines compared: an effect by its word, a class's word and a sequence by their
    places; each a number, a list where the row lists several, or none where it has no one number"""
    place = {name: held["place"] for name, held in census["sequences"].items()}

    def told(value, of):
        if isinstance(value, list):
            held = [told(each, of) for each in value]
            return None if None in held else held
        return of(value)

    def count(value):
        return value if isinstance(value, int) and not isinstance(value, bool) else None

    def word(value):
        return value if isinstance(value, str) and re.fullmatch(r"\w+(#\d+)?", value) else None

    def sequence(value):
        return place.get(value) if isinstance(value, str) else None

    out = []
    for row in census["calls"]:
        routine = row["routine"]
        if routine not in ROUTINES[game_key]:
            continue
        first = told(row["effect"], word) if routine in MAIN else \
            told(row["sequence"], sequence) if routine in PLAYERS else told(row["word"], count)
        out.append((routine, first, [told(row.get(part), count) for part in parts(game_key, routine)]))
    return out


def lone(value):
    """whether what a row says of a number is one number, or one word"""
    return value is not None and not isinstance(value, list)


def holds(held, value):
    """whether what a row says of a number could be a number: it, one of a list, or no one number"""
    return held is None or value in (held if isinstance(held, list) else [held])


def parted(game_key, census, calls, effects):
    """(the census's rows of numbers alone that no call of the decomp could be, a number the call does not
    write standing for any, and the decomp's calls of numbers alone that no row of the census could be, a number
    the row does not have standing for any but what it is called for), each (its routine, what it is called
    for, a sequence by its name, its numbers)"""
    theirs, ours = said(game_key, calls, effects), counted(game_key, census)
    names = {held["place"]: name for name, held in census["sequences"].items()}

    def shape(routine, first, rest):
        return (routine, names.get(first, first) if routine in PLAYERS else first, *rest)

    by = collections.defaultdict(list)
    for routine, firsts, rest in theirs:
        for first in firsts:
            by[routine, first].append(rest)
    console = {shape(routine, first, rest) for routine, first, rest in ours
               if lone(first) and all(map(lone, rest))
               and not any(all(his is None or mine == his for mine, his in zip(rest, held))
                           for held in by[routine, first])}
    rows = collections.defaultdict(list)
    for routine, first, rest in ours:
        rows[routine].append((first, rest))
    pc = {shape(routine, firsts[0], rest) for routine, firsts, rest in theirs
          if len(firsts) == 1 and None not in rest
          and not any(first is not None and holds(first, firsts[0]) and all(map(holds, held, rest))
                      for first, held in rows[routine])}
    return sorted(console, key=repr), sorted(pc, key=repr)
