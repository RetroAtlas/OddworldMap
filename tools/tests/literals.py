"""What a test of the builder's reads of a unit test of the viewer's sound to hold its numbers to the two
models' runs: the test's source, the tones it makes up, and the tables the viewer ships."""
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
        cls.spu, cls.law, cls.mix, cls.passed, cls.press, cls.wet, cls.edges = (source(name) for name in (
            "spu.test.js", "spu-law.test.js", "soundmix.test.js", "soundmix-pass.test.js", "soundmix-press.test.js",
            "soundmix-reverb.test.js", "soundmix-edges.test.js"))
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
