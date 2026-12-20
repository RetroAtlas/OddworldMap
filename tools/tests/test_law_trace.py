"""What the law's trace adds to the model it runs, and the file of runs it writes: stdlib only, no disc."""

import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import law_trace  # noqa: E402
import voice_trace  # noqa: E402
from oddmap import fixture, spu, voice  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402


class Trace(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.hum = law_trace.Hum()

    def test_a_voice_is_told_by_its_parts_in_a_lines_order_then_what_a_browser_plays_of_it(self):
        held = dict(zip(law_trace.TOLD, "abcdefghi"), gains=["j", "k"], more="l")
        self.assertEqual(law_trace.told(held), list("abcdefghijk"))

    def test_an_answer_is_none_where_the_model_refuses_in_the_words_kept_and_an_error_in_others(self):
        def refusing():
            raise ValueError("a pitch read off its table")

        self.assertEqual(law_trace.answered(law_trace.OFF, voice.thirds, 5), 3)
        self.assertIsNone(law_trace.answered(law_trace.OFF, refusing))
        with self.assertRaisesRegex(ValueError, "a pitch read off its table"):
            law_trace.answered(law_trace.FIXED, refusing)

    def test_what_the_model_is_to_hold_as_the_port_does_is_an_error_where_it_does_not(self):
        law_trace.holds("one is one", [1])
        with self.assertRaisesRegex(ValueError, "the model does not hold that one is two"):
            law_trace.holds("one is two", [])

    def test_the_hum_is_the_first_tone_its_row_keys_in_the_bank_it_is_asked_in(self):
        row, banks = voice_trace.committed(law_trace.GAME).effects[law_trace.WORD]
        self.assertEqual((self.hum.row, self.hum.tone), (row, banks[law_trace.BANK][0]))
        self.assertEqual(sorted(self.hum.games), ["AE", "AO"])

    def test_a_tone_made_up_stands_alone_in_a_bank_of_its_own_whole_and_centred(self):
        program = self.hum.row.program
        for bank, tone, apart in ((*self.hum.bare(72, 9, 100, 20), {"centre": 72, "shift": 9, "volume": 100, "pan": 20}),
                                  (*self.hum.bare(), {"centre": 60, "shift": 0, "volume": 127, "pan": 64}),
                                  (*self.hum.made(**law_trace.TONES["one"]), law_trace.TONES["one"])):
            self.assertEqual(tone._asdict(), {part: {**self.hum.tone, **apart}[part] for part in tone._fields})
            self.assertEqual(bank.tones, {program: [tone]})
            self.assertEqual((bank.header.volume, bank.header.pan), (voice_trace.WHOLE, voice.CENTRE))
            self.assertEqual((bank.programs[program].volume, bank.programs[program].pan),
                             (voice_trace.WHOLE, voice.CENTRE))

    def test_a_row_made_up_is_the_hums_changed_and_keys_the_tones_named_in_their_order(self):
        tables = self.hum.indexed(["one", "two"], game="AE", main=100, around={5: 6}, note=7, volume=8)
        row, banks = tables.effects["Row"]
        self.assertEqual((tables.game, tables.volume, tables.around), ("AE", 100, {5: 6}))
        self.assertEqual(row, self.hum.row._replace(note=7, volume=8))
        self.assertEqual(banks, {"BANK": [{**self.hum.tone, **law_trace.TONES[name]} for name in ("one", "two")]})
        self.assertEqual(tables.keys, {"BANK": {f"{row.program}/7": banks["BANK"]}})
        plain = self.hum.indexed(["below"])
        self.assertEqual((plain.game, plain.volume, plain.effects["Row"][0]),
                         (law_trace.GAME, self.hum.tables.volume, self.hum.row))

    def test_a_sweep_is_a_line_a_sound_and_a_bank_and_a_banks_line_counts_and_digests_a_line_a_call_of_each_key(self):
        tables = self.hum.indexed(["one", "two"])
        row = tables.effects["Row"][0]
        voices = voice_trace.call(tables, "Row", "BANK")
        self.assertEqual(len(voices), 2)
        self.assertEqual(list(law_trace.swept(tables)),
                         [[law_trace.GAME, "Row", "BANK", [law_trace.told(held) for held in voices]]])
        calls = law_trace.LONES[:2]
        lines = [fixture.js(["BANK", f"{row.program}/{row.note}", n, [law_trace.told(held) for held in voice_trace.lone(
            tables, "BANK", row.program, row.note, *call)]]) for n, call in enumerate(calls)]
        self.assertEqual(law_trace.banked(tables, "BANK", calls, voice_trace.lone),
                         [law_trace.GAME, "BANK", 2, fixture.digest(lines)])
        self.assertNotEqual(*lines)

    def test_the_hums_one_voice_is_its_calls_and_its_words_are_digested_as_sixteen_bits_each(self):
        (held,) = voice_trace.call(self.hum.tables, law_trace.WORD, "MLSNDFX", 24, 7, 2)
        self.assertEqual(self.hum.keyed("MLSNDFX", 24, 7, 2), held)
        words = [self.hum.keyed(law_trace.BANK, 24, to)["pitch"] for to in range(-9, 10)]
        self.assertGreater(len(set(words)), 1)
        self.assertEqual(self.hum.read(law_trace.BANK, 24, -9, 9), spu.digest(words))
        low = law_trace.UNWORDED
        self.assertIsNone(law_trace.answered(law_trace.OFF, self.hum.keyed, law_trace.BANK, 24, low))
        self.assertIsNotNone(law_trace.answered(law_trace.OFF, self.hum.keyed, law_trace.BANK, 24, low + 1))
        self.assertEqual(self.hum.read(law_trace.BANK, 24, low, low + 1),
                         spu.digest([0, self.hum.keyed(law_trace.BANK, 24, low + 1)["pitch"]]))

    def test_the_runs_the_port_is_held_to_are_the_file_committed(self):
        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
            law_trace.main(["--fixture", str(Path(tmp) / "law-runs.json")])
            fresh = (Path(tmp) / "law-runs.json").read_bytes()
        self.assertEqual(fresh, (ROOT / "tests/fixtures/law-runs.json").read_bytes(),
                         "law-runs.json differs from a fresh run: rerun "
                         "`python3 tools/law_trace.py --fixture tests/fixtures/law-runs.json`")
        held = json.loads(fresh)
        for name in ("swept", "noted", "lone", "calls", "sided", "built"):
            self.assertEqual({row[0] for row in held[name]}, {"AO", "AE"}, name)
        self.assertEqual(sorted(held["tones"]), sorted({name for part in ("order", "signed") for name in held[part]["tones"]}
                                                       | {held[part]["tone"] for part in ("below", "carried", "none")}
                                                       | {name for name, *_ in held["zero"]}))


if __name__ == "__main__":
    unittest.main()
