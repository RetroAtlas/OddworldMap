"""What a test of the builder's reads of a unit test of the viewer's sound to hold its numbers to the two
models' runs: the test's source, the bodies and tones it makes up, and the tables the viewer ships."""
import decimal
import hashlib
import json
import re
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1])]

import voice_trace  # noqa: E402
from oddmap import spu  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402

LONGEST = 60 * 44100                # the frames a voice that goes round is followed for to its none


def source(name):
    """a unit test's source on one line, its brackets closed up"""
    text = " ".join((ROOT / "tests" / "unit" / name).read_text().split())
    for old, new in (("[ ", "["), (", ]", "]"), ("{ ", "{"), (", }", "}"), (" }", "}"), ("( ", "("), (", )", ")")):
        text = text.replace(old, new)
    return text


def text(value):
    """a number or a list as a test writes it: a whole number bare"""
    return re.sub(r"(\d)\.0(?!\d)", r"\1", json.dumps(value))


def js(value):
    """a value as JSON.stringify writes it: no spaces, and a number in the fewest digits that read back
    as it, with no exponent and no point where it is whole"""
    if isinstance(value, bool) or value is None or isinstance(value, str):
        return json.dumps(value)
    if isinstance(value, float):
        return str(int(value)) if value.is_integer() else format(decimal.Decimal(repr(value)), "f")
    if isinstance(value, int):
        return str(value)
    return "[" + ",".join(js(part) for part in value) + "]"


def digest(lines):
    """the SHA-1 of lines joined by a newline, as a unit test takes it"""
    return hashlib.sha1("\n".join(lines).encode()).hexdigest()


def bodies(held):
    """(the bodies a unit test's source makes up, by name, each block its header, its flags and the fourteen
    bytes it names; those bytes by name)"""
    nibbles = dict(re.findall(r'const (\w+) = "([0-9a-f]{28})";', held))
    for names, pairs, times in re.findall(r'const \[([\w, ]+)\] = \[("[\w", ]+")\]\.map\(\(byte\) => '
                                          r"byte\.repeat\((\d+)\)\);", held):
        nibbles.update(zip(names.split(", "), (json.loads(pair) * int(times) for pair in pairs.split(", "))))
    made = re.findall(r"const (\w+) = body\(((?:\[0x[0-9a-f]{2}, \d, \w+\](?:, )?)+)\);", held)
    return {name: b"".join(bytes([int(header, 16), int(flags)]) + bytes.fromhex(nibbles[part])
                           for header, flags, part in re.findall(r"\[(0x[0-9a-f]{2}), (\d), (\w+)\]", blocks))
            for name, blocks in made}, nibbles


def tones(held):
    """what sets apart each tone a unit test's source makes of the hum's, by the tone's name"""
    return {name: {key: json.loads(value) if value[0] == '"' else int(value, 0)
                   for key, value in re.findall(r'(\w+): ("[^"]*"|0x[0-9a-f]+|-?\d+)', fields)}
            for name, fields in re.findall(r"const (\w+) = \{\.\.\.HUM, ([^{}]*)\};", held)}


def sounding(data, pitch, adsr1, adsr2, off=None):
    """[the level each frame of a voice of a body is drawn at, keyed off at a frame or never], by the model's
    envelope a frame at a time as far as the voice sounds: to its body's end or the first frame its level is none
    at after it has sounded, from which a release or a mute keeps it none; None for a voice that does neither
    within the minute a voice is followed for"""
    form = spu.shape(data)
    end = None if form.repeat else spu.ends(spu.SAMPLES * (form.end + 1), pitch)
    held, levels, sounded = spu.Envelope(adsr1, adsr2), [], False
    for frame in range(LONGEST if end is None else end):
        if frame == off:
            held.key_off()
        level = held.tick() if frame >= spu.QUIET else 0
        if sounded and not level:
            return levels
        sounded = sounded or level > 0
        levels.append(level)
    return None if end is None else levels


def lasting(data, pitch, adsr1, adsr2, off=None):
    """the frames a voice of a body sounds at a pitch, keyed off at a frame or never, by the model's levels; None
    for a voice that never ends"""
    levels = sounding(data, pitch, adsr1, adsr2, off)
    return None if levels is None else len(levels)


def heard_to_end(data, pitch, adsr1, adsr2, off=None):
    """[a voice's frames as the model's heard draws them] as far as it sounds, at the levels `sounding` gives"""
    levels = sounding(data, pitch, adsr1, adsr2, off)
    return [spu.levelled(sample, level) for sample, level in zip(spu.voice(data, pitch, len(levels)), levels)]


class Literals(unittest.TestCase):
    """the numbers a unit test of the viewer's holds its port of the two models to are the models', over
    the index, the banks' files and the bodies the viewer ships and over the bodies and tones the test makes up"""
    GAME, WORD, BANK = "AO", "HintFly", "E1SNDFX"

    @classmethod
    def setUpClass(cls):
        cls.games = {key: voice_trace.committed(key) for key in ("AO", "AE")}
        cls.tables = cls.games[cls.GAME]
        cls.spu, cls.law, cls.pool, cls.mix, cls.passed, cls.press, cls.wet, cls.edges = (source(name) for name in (
            "spu.test.js", "spu-law.test.js", "spu-pool.test.js", "soundmix.test.js", "soundmix-pass.test.js",
            "soundmix-press.test.js", "soundmix-reverb.test.js", "soundmix-edges.test.js"))
        cls.row, banks = cls.tables.effects[cls.WORD]
        cls.hum = banks[cls.BANK][0]

    def stands(self, held, literal):
        self.assertEqual(held.count(literal), 1, f"{literal[:90]} in the test's source")

    def one(self, held, pattern):
        """what a pattern holds of a test's source, which it is to match once"""
        found = re.findall(pattern, held)
        self.assertEqual(len(found), 1, f"{pattern} in the test's source")
        return found[0]

    def table(self, held, before, after, rows):
        """the one array a test's source holds between two texts, read, of so many rows"""
        found = json.loads(self.one(held, re.escape(before) + r"(\[[^;(){}=]*?\])" + re.escape(after)))
        self.assertEqual(len(found), rows, before)
        return found

    def rows(self, held, before, after, count):
        """the one array a test's source holds between two texts, its comments taken out, its hexadecimal
        read and a made-up body named by its name, of so many rows"""
        text = self.one(held, re.escape(before) + r"(\[[^;(){}=]*?\])" + re.escape(after))
        text = re.sub(r"\b0x[0-9a-f]+\b", lambda word: str(int(word[0], 16)), re.sub(r"//[^\[\]]*", "", text))
        found = json.loads(re.sub(r"\[([A-Z]+), ", r'["\1", ', text))
        self.assertEqual(len(found), count, before)
        return found

    def refused(self, why, answer, *args):
        """a model's words for what it refuses, which are to hold a text"""
        with self.assertRaises(ValueError) as refusal:
            answer(*args)
        self.assertIn(why, str(refusal.exception))

    def answers(self, held, why, answer, *args):
        """a model answers what the test holds, or refuses where the test holds none"""
        if held is None:
            self.refused(why, answer, *args)
        else:
            self.assertEqual(answer(*args), held, args[:-1])

    def digested(self, held):
        """a test's digest is to be the SHA-1 of its samples as sixteen bits each, the low byte first"""
        self.stands(held, 'const digest = (samples) => createHash("sha1") '
                    '.update(new Uint8Array(Int16Array.from(samples).buffer)) .digest("hex");')

    def indexed(self, held, names, main=None, game=GAME, **row):
        """the tables of a game's index whose one row keys, in a bank of its own, tones a test makes of the
        hum's"""
        made = dict(tones(held), HUM={})
        return voice_trace.Tables(game, self.tables.volume if main is None else main,
                                  {"Row": (self.row._replace(**row), {"BANK": [{**self.hum, **made[name]}
                                                                               for name in names]})}, {})

    def voice(self, bank, volume=0, to=None, finer=voice_trace.GRID):
        """the one voice a call for the hint fly's row keys in a bank, its two sides alike"""
        (held,) = voice_trace.call(self.tables, self.WORD, bank, volume, to, finer)
        self.assertEqual((held["left"], held["gains"][0]), (held["right"], held["gains"][1]))
        return held
