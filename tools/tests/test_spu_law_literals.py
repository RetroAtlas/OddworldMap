"""The numbers tests/unit/spu-law.test.js holds the viewer's port of the voice's law to: stdlib only, no disc."""
import collections
import json
import re
import sys
import types
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import voice_trace  # noqa: E402
from literals import Literals, text, tones  # noqa: E402
from oddmap import spu, voice  # noqa: E402
from oddmap.fixed import s16  # noqa: E402


class PortLiterals(Literals):
    """the numbers the test holds the port to are the model's, over the sidecar the viewer ships and over the
    tones the test makes up"""
    # each call the test makes over what the site ships, as written, and how often: one more is a run to make here
    KEYED = {"keyed(ROW, bank, 0)": 2, "keyed(ROW, bank, 0, null)": 1, 'keyed(ROW, "NOWHERE", 50, 7)': 1,
             'keyed(ROW, "E1SNDFX", volume)': 2, 'keyed(ROW, "E1SNDFX", 24, to)': 3, "keyed(ROW, bank, 24, to)": 1,
             'keyed(ROW, "E1SNDFX", volume, to)': 1}
    # how often the test asks each thing a model answers: once more is a run for a test here to make
    ASKED = {"balance": 1, "bend": 1, "clamp": 1, "gain": 2, "keyed": 16, "main": 1, "pitch": 5, "rate": 1,
             "repitch": 9, "sides": 7, "sounded": 10}

    def toned(self, *given):
        """(a bank whole and centred, its one tone) for the tone the test makes of a centre, a shift, a volume
        and a pan, each the test's own where none is given"""
        own = self.one(self.law, r"const tone = \(centre = (\d+), shift = (\d+), volume = (\d+), pan = (\d+)\) => "
                       r"\(\{centre, shift, volume, pan\}\);")
        fields = dict(zip(("centre", "shift", "volume", "pan"), [*given, *map(int, own[len(given):])]))
        made = voice_trace.bank(self.row, [{**self.hum, **fields}])
        return made, made.tones[self.row.program][0]

    def test_the_calls_the_test_makes_are_the_ones_made_here(self):
        self.assertEqual(collections.Counter(re.findall(r"\bkeyed\(ROW, [^()]*\)", self.law)), self.KEYED)
        self.assertEqual(collections.Counter(re.findall(rf"\b({'|'.join(self.ASKED)})\(", self.law)), self.ASKED)
        file = voice_trace.GAMES[self.tables.game]["sounds_file"]
        self.stands(self.law, 'const site = new URL("../../public/", import.meta.url); '
                    f'const SOUNDS = JSON.parse(readFileSync(new URL("{file}", site), "utf8"));')
        self.stands(self.law, f"const ROW = SOUNDS.effects.{self.WORD};")
        self.digested(self.law)

    def test_the_voice_the_test_holds_the_rows_own_call_to_in_every_bank_is_the_models(self):
        banks = voice_trace.sweep(self.tables)["effects"][self.WORD]
        keys = [bank for bank, held in banks.items() if held]
        self.assertEqual((len(keys), len(banks)), (6, 7))
        self.stands(self.law, f"tones(ROW, bank).length), {json.dumps(keys)});")
        self.stands(self.law, "assert.equal(voices.length, held.length ? 1 : 0, bank);")
        own = self.voice(self.BANK)
        self.stands(self.law, "const [word, left, right, adsr1, adsr2, reverb, priority] = "
                    + text([own[part] for part in ("pitch", "left", "right", "adsr1", "adsr2", "reverb", "priority")])
                    + ";")
        self.stands(self.law, f"const [speed, part] = {text([own['rate'], own['gains'][0]])};")
        other = {}
        for bank in keys:
            held = self.voice(bank)
            self.assertEqual(banks[bank], [held])
            self.assertEqual(held, {**own, "file": held["file"], "adsr2": held["adsr2"]}, bank)
            if held["adsr2"] != own["adsr2"]:
                other[bank] = held["adsr2"]
        (bank, second), = other.items()
        self.stands(self.law, f'const second = bank === "{bank}" ? {second} : adsr2;')

    def test_the_sides_the_test_holds_a_volume_to_are_the_models(self):
        after = f') {{const [held] = keyed(ROW, "{self.BANK}", volume);'
        for volume, side in self.table(self.law, "for (const [volume, side] of ", after, 25):
            self.assertEqual(self.voice(self.BANK, volume)["left"], side, volume)

    def test_the_pitches_the_test_holds_a_changed_voice_to_are_the_models(self):
        low, high, volume = -260, 260, 24
        self.stands(self.law, f"for (let to = {low}; to <= {high}; to++) {{if (to === 0) continue; "
                    f'const [{{pitch: word}}] = keyed(ROW, "{self.BANK}", {volume}, to); '
                    "if (runs.at(-1) !== word) runs.push(to, word);}")
        runs = []
        for to in (to for to in range(low, high + 1) if to):
            word = self.voice(self.BANK, volume, to)["pitch"]
            if runs[-1:] != [word]:
                runs += [to, word]
        self.stands(self.law, f"assert.deepEqual(runs, {json.dumps(runs)});")
        after = (f') if (word === null) assert.throws(() => keyed(ROW, "{self.BANK}", {volume}, to), /off its table/, '
                 f'`${{to}}`); else assert.equal(keyed(ROW, "{self.BANK}", {volume}, to)[0].pitch, word, `${{to}}`);')
        far = self.table(self.law, "for (const [to, word] of ", after, 11)
        made = voice_trace.calls(self.tables, self.WORD, self.BANK, [volume], [to for to, _ in far])["calls"]
        for (to, word), got in zip(far, made):
            if word is None:
                self.assertIn("off its table", got["refused"], to)
            else:
                self.assertEqual([held["pitch"] for held in got["voices"]], [word], to)

    def test_the_words_the_test_digests_of_the_hum_at_every_pitch_that_reads_its_table_are_the_models(self):
        low, high, volume = -4607, 0x7FFF, 24
        after = (f") {{const words = []; for (let to = {low}; to <= {high:#x}; to++) {{const [{{pitch: word}}] = "
                 f"keyed(ROW, bank, {volume}, to);")
        sha = self.one(self.law, r'const sha = "([0-9a-f]{40})"; for \(const bank of ')
        for bank in self.table(self.law, "for (const bank of ", after, 3):
            made = voice_trace.calls(self.tables, self.WORD, bank, [volume], range(low, high + 1))["calls"]
            self.assertEqual([got for got in made if len(got.get("voices", ())) != 1], [], bank)
            words = [got["voices"][0]["pitch"] for got in made]
            self.assertEqual([word for word in words if not 0 <= word <= 0xFFFF], [], bank)
            self.assertEqual(spu.digest([s16(word) for word in words]), sha, bank)
        self.stands(self.law, "assert.ok(Number.isInteger(word) && word >= 0 && word <= 0xffff, "
                    "`${bank} at ${to}: ${word}`); words.push(word);} assert.equal(digest(words), sha, bank);")

    def test_what_the_test_has_a_browser_play_of_a_voice_is_the_models(self):
        volume, to, word, side, speed, part = self.table(
            self.law, "const [volume, to, word, side, speed, part] = ", ";", 6)
        got = self.voice(self.BANK, volume, to)
        self.assertEqual([got["pitch"], got["left"], got["rate"], got["gains"][0]], [word, side, speed, part])
        coarse = int(self.one(self.law, r"sounded\(held, SOUNDS\.volume, (\d+)\)\.rate"))
        self.stands(self.law, f"assert.equal(sounded(held, SOUNDS.volume, {coarse}).rate, "
                    f"{text(self.voice(self.BANK, volume, to, coarse)['rate'])});")
        self.stands(self.law, f'assert.equal(sounded(keyed(ROW, "{self.BANK}", volume)[0], SOUNDS.volume).rate, '
                    f"{text(self.voice(self.BANK, volume)['rate'])});")

    def test_the_pitches_the_test_asks_of_tones_of_its_own_are_the_models(self):
        sha, first, second, last = self.table(self.law, "const [sha, first, second, last] = ", "; const table = [];", 4)
        self.stands(self.law, "for (let note = 60; note < 72; note++) for (let shift = 0; shift < 128; shift += 8) "
                    "table.push(pitch(note, tone(60, shift))); assert.equal(digest(table), sha); "
                    "assert.deepEqual([table[0], table[1], table[191]], [first, second, last]);")
        table = [voice.pitch("AO", note, self.toned(60, shift)[1])
                 for note in range(60, 72) for shift in range(0, 128, 8)]
        self.assertEqual([spu.digest(table), table[0], table[1], table[191]], [sha, first, second, last])
        after = ") if (word === null) assert.throws(() => pitch(note, tone(centre, shift)), /off its table/);"
        for note, centre, shift, word in self.table(self.law, "for (const [note, centre, shift, word] of ", after, 18):
            self.answers(word, "off its table", voice.pitch, "AO", note, self.toned(centre, shift)[1])
        before = "for (const [note, fine, centre, shift, word] of "
        after = ") if (word === null) assert.throws(() => repitch(note, fine, tone(centre, shift)), /off its table/);"
        for note, fine, centre, shift, word in self.table(self.law, before, after, 20):
            self.answers(word, "off its table", voice.repitch, note, fine, self.toned(centre, shift)[1])
        after = ") assert.deepEqual(bend(to), [semitones, fine],"
        for to, semitones, fine in self.table(self.law, "for (const [to, semitones, fine] of ", after, 12):
            self.assertEqual(voice.bend(to), (semitones, fine), to)

    def test_the_volumes_and_the_sides_the_test_asks_of_tones_of_its_own_are_the_models(self):
        after = ") assert.equal(clamp(volume), held,"
        for volume, held in self.table(self.law, "for (const [volume, held] of ", after, 9):
            self.assertEqual(voice.clamp(volume), held, volume)
        after = ") assert.deepEqual(balance(left, right), [volume, pan],"
        for left, right, volume, pan in self.table(self.law, "for (const [left, right, volume, pan] of ", after, 10):
            self.assertEqual(voice.balance(left, right), (volume, pan), (left, right))
        before = "for (const [volume, pan, loud, across, left, right] of "
        after = ") assert.deepEqual(sides(volume, pan, tone(60, 0, loud, across)), [left, right],"
        for volume, pan, loud, across, left, right in self.table(self.law, before, after, 24):
            made, held = self.toned(60, 0, loud, across)
            self.assertEqual(voice.sides("AO", volume, pan, made, self.row.program, held), (left, right),
                             (volume, pan, loud, across))
        after = ") assert.equal(main(volume), word,"
        for volume, word in self.table(self.law, "for (const [volume, word] of ", after, 6):
            self.assertEqual(voice.main(volume), word, volume)
        for word, hertz in self.table(self.law, "for (const [word, hertz] of ", ") assert.equal(rate(word), hertz,", 6):
            self.assertEqual(voice.rate(word), hertz, word)
        for word, part in self.table(self.law, "for (const [word, part] of ", ") assert.equal(gain(word), part,", 3):
            self.assertEqual(voice.gain(word), part, word)
        *words, none = self.one(self.law, r"for \(const word of \[([^\]]*)\]\) assert\.throws\(\(\) => gain\(word\), "
                                r"/no fixed volume/\);").split(", ")
        self.assertEqual((len(words), none), (3, "NaN"))
        for word in words:
            self.refused("no fixed volume", voice.gain, int(word, 0))

    def rows(self):
        """the three rows the test makes of tones of its own, each from its making to the next one's"""
        self.stands(self.law, f"const HUM = ROW.tones.{self.BANK}[0];")
        self.assertEqual(sorted(tones(self.law)), ["one", "shifted", "two", "under"])
        made = self.law.split("const row = ")[1:]
        self.assertEqual(len(made), 3)
        return made

    def tone(self, name):
        """(a bank whole and centred, its one tone) for a tone the test makes of the hum's"""
        made = voice_trace.bank(self.row, [{**self.hum, **tones(self.law)[name]}])
        return made, made.tones[self.row.program][0]

    def test_the_voices_the_test_holds_of_a_row_of_two_tones_of_its_own_are_the_models(self):
        text = self.rows()[0]
        names = self.one(text, r"^\{\.\.\.ROW, tones: \{BANK: \[(\w+(?:, \w+)*)\]\}\};").split(", ")
        volume, to, held = self.one(text, r'assert\.deepEqual\(keyed\(row, "BANK", (\d+), (-?\d+)\), \[(.*?)\]\); '
                                    r"assert\.notDeepEqual")
        held = re.findall(r'\{file: "(\w+)", pitch: repitch\((\d+), (\d+), (\w+)\), left: sides\((\d+), (\d+), \4\)'
                          r"\[0\], right: sides\(\5, \6, \4\)\[1\], adsr1: ([\w.]+), adsr2: ([\w.]+), reverb: (\w+), "
                          r"priority: (\d+)\}", held)
        got = voice_trace.call(self.sidecar(self.law, names), "Row", "BANK", int(volume), int(to))
        self.assertEqual(([name for _, _, _, name, *_ in held], len(got)), (names, 2))

        def word(named):
            return self.hum[named[4:]] if named.startswith("HUM.") else int(named, 0)

        parts = ("file", "pitch", "left", "right", "adsr1", "adsr2", "reverb", "priority")
        for (file, note, fine, name, loud, pan, adsr1, adsr2, reverb, priority), keyed in zip(held, got):
            bank, toned = self.tone(name)
            self.assertEqual([keyed[part] for part in parts],
                             [file, voice.repitch(int(note), int(fine), toned),
                              *voice.sides("AO", int(loud), int(pan), bank, self.row.program, toned),
                              word(adsr1), word(adsr2), json.loads(reverb), int(priority)], name)
        self.stands(text, "assert.notDeepEqual(sides(50, 64, two), sides(50, 64, one)); "
                    "assert.notEqual(repitch(60, 16, two), repitch(60, 16, one));")
        self.assertNotEqual((got[0]["left"], got[0]["right"]), (got[1]["left"], got[1]["right"]))
        self.assertNotEqual(got[0]["pitch"], got[1]["pitch"])

    def test_a_pitch_of_none_and_one_of_zero_part_on_the_model_as_the_test_has_them_part(self):
        text = self.rows()[1]
        made = self.sidecar(self.law, [self.one(text, r"^\{\.\.\.ROW, tones: \{BANK: \[(\w+)\]\}\};")])
        volume, to, note, fine, name = self.one(text, r'assert\.equal\(keyed\(row, "BANK", (\d+), (-?\d+)\)\[0\]'
                                                r"\.pitch, repitch\((\d+), (-?\d+), (\w+)\)\);")
        changed = voice_trace.call(made, "Row", "BANK", int(volume), int(to))[0]["pitch"]
        self.assertEqual(changed, voice.repitch(int(note), int(fine), self.tone(name)[1]))
        self.stands(text, f'assert.equal(keyed(row, "BANK", {volume})[0].pitch, pitch({note}, {name})); '
                    f"assert.notEqual(repitch({note}, {fine}, {name}), pitch({note}, {name}));")
        keyed = voice_trace.call(made, "Row", "BANK", int(volume))[0]["pitch"]
        self.assertEqual(keyed, voice.pitch("AO", int(note), self.tone(name)[1]))
        self.assertNotEqual(changed, keyed)

    def test_a_tone_that_reads_off_the_table_as_keyed_is_refused_by_the_model_as_the_test_has_it(self):
        text = self.rows()[2]
        note, name = self.one(text, r"^\{\.\.\.ROW, note: (\d+), tones: \{BANK: \[(\w+)\]\}\};")
        made = self.sidecar(self.law, [name], note=int(note))
        above, fine = self.one(text, rf"assert\.doesNotThrow\(\(\) => repitch\((\d+), (\d+), {name}\)\);")
        voice.repitch(int(above), int(fine), self.tone(name)[1])
        refusals = re.findall(r'assert\.throws\(\(\) => keyed\(row, "BANK", (\d+)(?:, (\d+) \* (\d+))?\), '
                              r"/off its table/\);", text)
        self.assertEqual([bool(by) for _, _, by in refusals], [True, False])
        for volume, semitones, by in refusals:
            to = int(semitones) * int(by) if by else None
            self.refused("off its table", voice_trace.call, made, "Row", "BANK", int(volume), to)

    def test_what_the_test_has_a_browser_play_of_a_voice_it_alters_is_the_models(self):
        _, _, word, side, speed, _ = self.table(self.law, "const [volume, to, word, side, speed, part] = ", ";", 6)

        def played(volume=self.tables.volume, **altered):
            held = types.SimpleNamespace(**{"pitch": word, "left": side, "right": side, **altered})
            return voice_trace.played(held, volume, voice_trace.GRID)

        self.stands(self.law, f"assert.deepEqual(sounded(held, SOUNDS.volume, {voice_trace.GRID}), "
                    "sounded(held, SOUNDS.volume));")
        right, main, left, none = self.one(self.law, r"assert\.deepEqual\(sounded\(\{\.\.\.held, right: (\d+)\}, "
                                           r"(\d+)\), \{rate: speed, left: ([\d.]+), right: (\d+)\}\);")
        self.assertEqual(played(int(main), right=int(right)), {"rate": speed, "gains": [float(left), float(none)]})
        fast, rate = self.one(self.law, r"assert\.equal\(sounded\(\{\.\.\.held, pitch: (0x[0-9a-f]+)\}, "
                              r"SOUNDS\.volume\)\.rate, ([\d.]+)\);")
        self.assertEqual(played(pitch=int(fast, 0))["rate"], float(rate))
        full = re.findall(r"assert\.throws\(\(\) => sounded\(\{\.\.\.held, (left|right): (0x[0-9a-f]+)\}, "
                          r"SOUNDS\.volume\), /no fixed volume/\);", self.law)
        self.assertEqual([name for name, _ in full], ["left", "right"])
        for name, value in full:
            self.refused("no fixed volume", lambda: played(**{name: int(value, 0)}))


if __name__ == "__main__":
    unittest.main()
