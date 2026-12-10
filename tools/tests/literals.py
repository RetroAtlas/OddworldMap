"""What a test of the builder's reads of a unit test of the viewer's press to hold its numbers to the models'
runs: the test's source, and the tables the viewer ships."""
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


class Literals(unittest.TestCase):
    """the numbers a unit test of the viewer's holds its press to are the models', over the index, the banks'
    files and the bodies the viewer ships"""
    GAME, WORD, BANK = "AO", "HintFly", "E1SNDFX"

    @classmethod
    def setUpClass(cls):
        cls.games = {key: voice_trace.committed(key) for key in ("AO", "AE")}
        cls.tables = cls.games[cls.GAME]
        cls.press, cls.wet, cls.edges = (source(name) for name in (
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
