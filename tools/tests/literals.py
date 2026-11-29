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
from oddmap.paths import ROOT  # noqa: E402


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


class Literals(unittest.TestCase):
    """the numbers a unit test of the viewer's holds its port of the two models to are the models', over
    the index, the banks' files and the bodies the viewer ships and over the bodies and tones the test makes up"""
    GAME, WORD, BANK = "AO", "HintFly", "E1SNDFX"

    @classmethod
    def setUpClass(cls):
        cls.games = {key: voice_trace.committed(key) for key in ("AO", "AE")}
        cls.tables = cls.games[cls.GAME]
        cls.spu, cls.law, cls.pool, cls.mix, cls.passed = (source(name) for name in (
            "spu.test.js", "spu-law.test.js", "spu-pool.test.js", "soundmix.test.js", "soundmix-pass.test.js"))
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
