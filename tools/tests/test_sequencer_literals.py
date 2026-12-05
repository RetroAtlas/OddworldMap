"""The numbers tests/unit/sequencer.test.js holds the viewer's port of the sequencer to: the model's runs by
hand, its timings and its runs of every sequence the site ships. Stdlib only, no disc."""
import hashlib
import json
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import sequencer_trace  # noqa: E402
from literals import js, source  # noqa: E402
from oddmap import sequencer  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402

GAMES = ("AO", "AE")


def told(run):
    """a run as the test tells it: its beats a minute, step, two volumes, the blank it stood still at, how many
    calls it made and their digest, or the words for what is refused"""
    if "refused" in run:
        return run["refused"]
    return [run["bpm"], run["step"], run["left"], run["right"], run["blanks"], len(run["calls"]), run["digest"]]


class PortLiterals(unittest.TestCase):
    """the test's chunks, runs, timings and digest are the model's"""

    @classmethod
    def setUpClass(cls):
        cls.text = source("sequencer.test.js")
        held = (ROOT / "tests" / "unit" / "sequencer.test.js").read_text()
        cls.held = held

    def table(self, name):
        """the one array the test's source holds under a name, kept on a line a row"""
        start = self.held.index(f"const {name} = [\n") + len(f"const {name} = ")
        return json.loads(self.held[start:self.held.index("\n];\n", start) + 2].replace(",\n]", "\n]"))

    def test_the_runs_by_hand_and_their_chunks_are_the_models(self):
        chunks, rows = [], []
        for game in GAMES:
            for name, body, made, refusal in sequencer.by_hand():
                if body.hex() not in chunks:
                    chunks.append(body.hex())
                for plan in made:
                    run = sequencer_trace.run(game, body, plan.repeat, plan.left, plan.right, plan.rate, plan.later,
                                              plan.limit, plan.hand)
                    hand = [[*field, value] if isinstance(field, tuple) else [field, value] for field, value in plan.hand]
                    rows.append([name, game, chunks.index(body.hex()), plan.repeat, plan.left, plan.right, plan.rate,
                                 hand, [list(event) for event in plan.later], plan.limit, refusal, told(run)])
        self.assertEqual(self.table("CHUNKS"), chunks)
        self.assertEqual(self.table("HAND"), rows)

    def test_the_test_s_chunk_cut_short_and_the_words_it_is_refused_in_are_the_models(self):
        self.assertIn(f'const CUT = "{sequencer.chunk(sequencer.notes(2))[:-4].hex()}";', self.text)
        self.assertIn(f'const RUN_OUT = "{sequencer.RUN_OUT}";', self.text)

    def test_the_tests_own_runs_are_the_models(self):
        chunks, rows = self.table("CHUNKS"), self.table("OWN")
        self.assertEqual([(row[1], row[2]) for row in rows], [("AO", 18), ("AE", 18), ("AO", 14), ("AE", 14)])
        for name, game, chunk, repeat, left, right, rate, hand, later, limit, refusal, made in rows:
            run = sequencer_trace.run(game, bytes.fromhex(chunks[chunk]), repeat, left, right, rate,
                                      [tuple(event) for event in later], limit, hand)
            self.assertEqual((refusal, made), (None, told(run)), f"{game}: {name}")
        self.assertIn("of [...HAND, ...OWN]) assert.deepEqual(run(game, bytes(CHUNKS[chunk]), "
                      "{repeat, left, right, rate, hand, later, limit}), made,", self.text)

    def test_the_timings_are_the_models(self):
        timings = [list(sequencer.timing(480, 500000)), list(sequencer.timing(480, 500000, 50)),
                   list(sequencer.timing(89, 15000000)), list(sequencer.timing(9, 1000000))]
        self.assertIn(f"const TIMINGS = {js(timings)};".replace(",", ", ").replace(",  ", ", "), self.text)
        self.assertIn("[timing(480, 500000), timing(480, 500000, 50), timing(89, 15000000), timing(9, 1000000)]",
                      self.text)

    def test_the_runs_of_every_sequence_the_site_ships_are_the_models(self):
        lines = []
        for game in GAMES:
            index = json.loads((ROOT / "public" / f"sounds_{game.lower()}.json").read_text())
            for file in dict.fromkeys(sound["file"] for sound in index["sounds"].values() if sound.get("file")):
                runs = sequencer_trace.exemplar(game, (ROOT / "public" / file).read_bytes())
                lines.append(js([game, file] + [told(runs[key]) for key in ("plain", "twice", "played again",
                                                                         "stopped and played", "for good", "PAL",
                                                                         "past a byte")]))
        digest = hashlib.sha1("\n".join(lines).encode()).hexdigest()
        self.assertIn(f'const SHIPPED = {{count: {len(lines)}, digest: "{digest}"}};', self.text)

    def test_the_test_runs_a_sequence_as_the_trace_does(self):
        for line in ('const digest = (calls) => createHash("sha1").update(JSON.stringify(calls)).digest("hex");',
                     'if (at === blank && what === "stop") calls.push(...stop(seq).map((call) => [blank, ...call])); '
                     "else if (at === blank) play(seq, count);",
                     "calls.push(...tick(seq).map((call) => [blank, ...call])); "
                     "if (still(seq) && later.every(([at]) => at <= blank)) {blanks = blank + 1; break;}",
                     "return [seq.bpm, seq.step, seq.left, seq.right, blanks, calls.length, digest(calls)];",
                     "const half = Math.max(1, Math.floor(plain[4] / 2)); "
                     "const late = Math.max(1, Math.floor((5 * plain[4]) / 2));"):
            self.assertEqual(self.text.count(line), 1, line[:80])


if __name__ == "__main__":
    unittest.main()
