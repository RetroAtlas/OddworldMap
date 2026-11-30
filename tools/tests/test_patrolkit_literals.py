"""The numbers tests/unit/patrolkit.test.js holds the brain kit's roll to: stdlib only, no disc."""
import json
import re
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

from literals import source  # noqa: E402
from oddmap import voice  # noqa: E402


class PortLiterals(unittest.TestCase):
    """the rolls the test holds the kit's to are the model's, the engine's roll on dice of the test's own"""
    ROLLS = 11                      # the rolls the test holds: one more is a run to make here

    def test_the_rolls_the_test_holds_are_the_engines_on_the_same_dice(self):
        held = source("patrolkit.test.js")
        found = re.findall(r"const ROLLS = (\[.*?\]);", held)
        self.assertEqual(len(found), 1)
        rolls = json.loads(re.sub(r"\b0x[0-9a-f]+\b", lambda word: str(int(word[0], 16)), found[0]))
        self.assertEqual(len(rolls), self.ROLLS)
        for low, high, taken, rolled, moved in rolls:
            world = voice.World("AO", taken + [0] * (256 - len(taken)))
            self.assertEqual([world.roll(low, high), world.cursor], [rolled, moved], (low, high, taken))
        for literal in ("const st = {seed: 0, dice: [...taken, ...new Array(256 - taken.length).fill(0)]};",
                        "const got = randomRange(st, () => st.dice[st.seed++ & 255], low, high);",
                        "assert.deepEqual([got, st.seed], [rolled, moved], `${low}..${high} on ${taken}`);"):
            self.assertEqual(held.count(literal), 1, literal)
        self.assertEqual(len(re.findall(r"\brandomRange\(", held)), 1)


if __name__ == "__main__":
    unittest.main()
