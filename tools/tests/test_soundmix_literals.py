"""The numbers tests/unit/soundmix.test.js and tests/unit/soundmix-pass.test.js hold of the two models, the hint
fly's with them: stdlib only, no disc."""
import collections
import itertools
import json
import re
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import hintfly_trace  # noqa: E402
import lcd_trace  # noqa: E402
import voice_trace  # noqa: E402
from literals import Literals, digest, js, tones  # noqa: E402
from oddmap import sounds, voice  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402


class PortLiterals(Literals):
    """the numbers the two tests hold of the models are the models', over the sidecar and the bodies the viewer
    ships and over the tones the second makes up"""
    # each call the test makes over what the site ships, as written, and how often: one more is a run to make here
    VOICED = {'voices(heard, SOUNDS, "E1SNDFX")': 2, 'voices(heard, SOUNDS, "MLSNDFX")': 1,
              'voices(heard, SOUNDS, "D1SNDFX")': 1, 'voices(heard, SOUNDS, "D2ENDER")': 1,
              'voices(heard, SOUNDS, "NOWHERE")': 1, "voices(heard, SOUNDS, null)": 1,
              'voices([{...heard[0], effect}], SOUNDS, "E1SNDFX")': 1}
    HEARD, PLAYED = 2, 8            # the swarms the test has a pass hear, and the banks whose files it asks for
    TICKED, SCREENS = 10, 2         # the voices of what ticks the test holds, and the LCD screens it has heard
    # how often the test asks each thing a model answers: once more is a run for a test here to make
    ASKED = {"bodyBuffer": 1, "bodyFiles": 10, "grid": 1, "keyed": 4, "sounded": 4, "voices": 13}
    SIDECARS = {"SOUNDS": "AO", "EXODDUS": "AE"}        # the test's name for each game's sidecar
    PRESSES = 6                     # the presses the test holds by their numbers beside the digest

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.flies = hintfly_trace.committed()

    def test_the_calls_the_test_makes_are_the_ones_made_here(self):
        self.assertEqual(collections.Counter(re.findall(r"\bvoices\([^()]*SOUNDS, [^()]*\)", self.passed)), self.VOICED)
        self.assertEqual(len(re.findall(r"= heardOf\(", self.passed)), self.HEARD)
        self.assertEqual(len(re.findall(rf"\bbodyFiles\((?:{'|'.join(self.SIDECARS)}), ", self.passed)), self.PLAYED)
        self.assertEqual(collections.Counter(re.findall(rf"\b({'|'.join(self.ASKED)})\(", self.passed)), self.ASKED)
        for name, key in self.SIDECARS.items():
            self.stands(self.passed, f'const {name} = pub("{voice_trace.GAMES[key]["sounds_file"]}");')

    def test_the_buffer_the_test_makes_of_a_shipped_body_is_as_long_as_the_models_grid_and_at_the_spus_rate(self):
        pad = int(self.one(self.spu, r"assert\.equal\(drawn\.length, count \+ (\d+), file\);"))
        self.stands(self.law, f"assert.equal(HERTZ, {voice.HERTZ});")
        long = self.one(self.passed, r"const bytes = new Uint8Array\(readFileSync\(new URL\(`\.\./\.\./public/"
                        r"\$\{(\w+)\}`, import\.meta\.url\)\)\); const made = bodyBuffer\(bytes\);")
        file = self.one(self.passed, rf'\b{long} = "([^"]+)"')
        frames = voice_trace.body(self.tables, file)["grids"][voice_trace.GRID]["count"] + pad
        self.stands(self.passed, f"const BUFFER = {{length: {frames}}};")
        self.stands(self.passed, f"assert.deepEqual(made.shape, {{length: {frames}, sampleRate: {voice.HERTZ}}});")

    def askings(self, seed, ticks):
        """[tick, volume, pitch] of every asking of a swarm at rest, its cursors from a seed"""
        rest = hintfly_trace.trace(self.flies, 0, ticks, seed=seed)["sounds"]
        return [[int(part) for part in asked.split(":")] for asked in rest.get(self.WORD, "").split()]

    def swarms(self):
        """the swarms the test has a pass hear as a path places them: each its name there, its place among its
        path's objects, the bank of its level, the ticks it is heard through and the askings the test holds"""
        runs = re.findall(r'const (\w+) = placed\("\w+", \d+, (\d+)\); assert\.deepEqual\(\[\1\.cam\.name, '
                          r'bankOf\(SOUNDS, \1\.lvl, \1\.path\)\], \["\w+", "(\w+)"\]\); const heard = heardOf\(\1, (\d+)\); '
                          r"assert\.deepEqual\(told\(heard\), (\[.*?\])\);", self.passed)
        self.assertEqual(len(runs), self.HEARD)
        return [(name, int(place), bank, int(ticks), json.loads(held)) for name, place, bank, ticks, held in runs]

    def test_the_askings_the_test_has_a_pass_hear_of_a_swarm_are_the_hint_flys_models(self):
        seed = int(self.one(self.mix, r"const swarm = \(seed = (\d+)\) =>"))
        ticks = int(self.one(self.mix, r"for \(let tick = 1; tick <= (\d+); tick\+\+\) for \(let pass = 0;"))
        self.stands(self.mix, f"const ASKINGS = {json.dumps(self.askings(seed, ticks))};")
        for name, place, _, ticks, held in self.swarms():
            self.assertEqual(held, self.askings(place & 255, ticks), name)

    def test_the_voices_the_test_has_a_pass_start_of_an_asking_are_the_models(self):
        files = dict(zip(("LONG", "SHORT"), self.one(self.passed, r'const LONG = "([^"]+)", SHORT = "([^"]+)";')))
        sounding = self.table(self.passed, "const SOUNDING = ", ";", 7)
        heard = []
        for name, _, bank, _, asked in self.swarms():
            made = [voice_trace.call(self.tables, self.WORD, bank, volume, to) for _, volume, to in asked]
            heard.append(any(made))
            if not any(made):
                self.stands(self.passed, f'assert.deepEqual(voices(heard, SOUNDS, "{bank}"), []);')
                continue
            self.stands(self.passed, f'voices(heard, SOUNDS, "{bank}"), '
                        f"SOUNDING.map(([rate, gain]) => voiced({name}.record, LONG, rate, gain)));")
            self.assertEqual([[(held["file"], held["rate"], *held["gains"]) for held in voices] for voices in made],
                             [[(files["LONG"], rate, gain, gain)] for rate, gain in sounding], name)
        self.assertEqual(heard, [True, False])
        rate, gain = self.table(self.passed, "const [rate, gain] = ", ";", 2)
        volume = int(self.one(self.passed, r"const heard = \[\{record, effect, tick: 1, pitch: null, volume: (\d+)\}\];"))
        self.stands(self.passed, f'const [record, effect] = [{{}}, "{self.WORD}"];')
        loud = re.findall(r'assert\.deepEqual\(voices\(heard, SOUNDS, "(\w+)"\), '
                          r"\[voiced\(record, (LONG|SHORT), rate, gain(?:, (\w+))?\)\]\);", self.passed)
        self.assertEqual([(file, named) for _, file, named in loud], [("SHORT", ""), ("LONG", "d1")])
        words = ("priority", "adsr1", "adsr2")
        for bank, file, named in loud:
            held, tone = self.voice(bank, volume), self.hum
            if named:
                self.stands(self.passed, f"const {named} = SOUNDS.effects.{self.WORD}.tones.{bank}[0]; "
                            f"assert.notEqual({named}.adsr2, HUM.adsr2);")
                tone = self.tables.effects[self.WORD][1][bank][0]
                self.assertNotEqual(tone["adsr2"], self.hum["adsr2"])
            self.assertEqual([held["file"], held["rate"], held["gains"][0], held["reverb"]],
                             [files[file], rate, gain, True], bank)
            self.assertEqual([held[word] for word in words], [tone[word] for word in words], bank)
        to, volume, bank, count = self.one(
            self.passed, r'const heard = \[\{record: \{\}, effect: "HintFly", tick: 1, pitch: (-?\d+), volume: (\d+)\}\]; '
            r'assert\.equal\(voices\(heard, SOUNDS, "(\w+)"\)\.length, (\d+)\);')
        self.assertEqual(len(voice_trace.call(self.tables, self.WORD, bank, int(volume), int(to))), int(count))

    def test_the_files_the_test_has_a_bank_play_are_the_ones_the_models_voices_play_there_of_the_effects_heard(self):
        files = dict(re.findall(r'\b([A-Z_]+) = "(sounds/[a-z]+/\w+\.vb)"', self.passed))
        hearing = " ".join((ROOT / "public" / "js" / "engine" / "hearing.js").read_text().split())
        heard = re.findall(r"(\w+): \w+", self.one(hearing, r"const TESTS = \{([^{}]*)\};"))
        self.assertIn(self.WORD, heard)
        swept = {name: [banks for word, banks in voice_trace.sweep(self.games[key])["effects"].items() if word in heard]
                 for name, key in self.SIDECARS.items()}
        played = re.findall(rf"bodyFiles\(({'|'.join(self.SIDECARS)}), \"(\w+)\"\), \[([A-Z_, ]*)\]\)", self.passed)
        self.assertEqual(len(played), self.PLAYED)
        for name, bank, held in played:
            keyed = dict.fromkeys(voice["file"] for banks in swept[name] for voice in banks.get(bank, ()))
            self.assertEqual(list(keyed), [files[body] for body in held.split(", ") if body], (name, bank))

    def test_the_voice_the_test_has_a_pass_start_of_each_thing_that_ticks_is_its_games_models(self):
        self.stands(self.passed, "const sounds = pub(file); const [tone] = sounds.effects[effect].tones[bank]; "
                    "const ticked = [{record, effect, tick: 1, pitch: null, volume}]; "
                    "assert.deepEqual(voices(ticked, sounds, bank), "
                    "[{...voiced(record, tone.file, rate, gain, tone), reverb: wet}], `${file} ${effect} ${bank}`);")
        made = self.table(self.passed, "for (const [file, effect, bank, volume, rate, gain, wet] of ",
                          ") {const sounds = pub(file);", self.TICKED)
        games = {voice_trace.GAMES[key]["sounds_file"]: tables for key, tables in self.games.items()}
        self.assertEqual({file for file, *_ in made}, set(games))
        for tables in games.values():
            self.assertEqual({effect for file, effect, *_ in made if games[file] is tables},
                             set(tables.effects) - {self.WORD})
        for file, effect, bank, volume, rate, gain, wet in made:
            (held,) = voice_trace.call(games[file], effect, bank, volume)
            self.assertEqual([held["rate"], *held["gains"], held["reverb"]], [rate, gain, gain, wet],
                             (file, effect, bank))

    @staticmethod
    def rolled(low, high, dice):
        """the engine's roll between two ends on the next of a press's dice, or the end where they meet"""
        low, high = sorted((low, high))
        if low == high:
            return high
        span = high - low
        if span < sounds.WIDE:
            return low + next(dice) % (span + 1)
        return low + (257 * next(dice)) % (span + 1)

    def pressed(self, calls, dice):
        """[(the effect, the volume, the pitch or None)] a press asks of an entry's calls on dice of its own,
        each volume rolled where it is a roll and then its pitch as the player settles it"""
        dice = itertools.cycle(dice)
        out = []
        for call in calls:
            volume, pitch = call["volume"], call.get("pitch", 0)
            loud = self.rolled(*volume, dice) if isinstance(volume, list) else volume
            low, high = pitch if isinstance(pitch, list) else (pitch, pitch)
            out.append((call["effect"], loud, self.rolled(low, high, dice) if low or high else None))
        return out

    def presses(self):
        """every press the test digests, a line each, as the test writes its lines"""
        cards = json.loads((ROOT / "public" / "soundcards.json").read_text())
        lines = []
        for game, kinds in cards.items():
            tables = self.games[game]
            for kind, held in kinds.items():
                for entry in held["sounds"]:
                    calls = entry["calls"]
                    banks = sorted({bank for call in calls for bank, toned in tables.effects[call["effect"]][1].items()
                                    if toned})
                    high = [b - a for call in calls for v in (call["volume"], call.get("pitch"))
                            if isinstance(v, list) and v[0] != v[1] for a, b in [v]]
                    for bank in banks:
                        for dice in ([0], high) if high else ([0],):
                            asked = self.pressed(calls, dice)
                            voiced = [[held["file"], held["rate"], *held["gains"], held["reverb"]]
                                      for effect, volume, pitch in asked
                                      for held in voice_trace.call(tables, effect, bank, volume, pitch)]
                            lines.append(js([game, kind, entry["id"], bank, dice,
                                             [[volume, pitch] for _, volume, pitch in asked], voiced]))
        return lines

    def test_the_digest_the_test_holds_a_press_of_every_sound_of_the_catalogue_to_is_its_games_models(self):
        self.stands(self.mix, 'assert.equal(createHash("sha1").update(lines.join("\\n")).digest("hex"), PRESSED);')
        self.stands(self.mix, "const voiced = started.map((v) => [v.file, v.rate, v.left, v.right, v.wet]); "
                    "lines.push(JSON.stringify([game, type, id, bank, dice, asked, voiced]));")
        self.stands(self.mix, f'const PRESSED = "{digest(self.presses())}";')

    def test_the_presses_the_test_holds_by_their_numbers_are_lines_of_its_digest(self):
        made = self.presses()
        held = self.table(self.mix, "const PRESSES = ", ";", self.PRESSES)
        for press in held:
            self.assertIn(js(press), made, press[:4])

    def test_the_ticks_the_test_has_a_pass_hear_of_an_lcd_screen_are_the_lcd_screens_models(self):
        made = self.table(self.mix, "for (const [g, short, id, at, name, ticks, last] of ",
                          ") {const way = shipped(g, short, id);", self.SCREENS)
        self.assertEqual({game for game, *_ in made}, set(self.games))
        for game, short, path, place, _, ticks, last in made:
            held, screens = lcd_trace.committed(game)
            record = next(record for *named, record in screens if named == [short, path, place])
            asked = lcd_trace.trace(game, held, place, record, last)["sounds"]
            self.assertEqual(list(asked), ["LCDScreen"])
            self.assertEqual(asked["LCDScreen"], " ".join(f"{tick}:0" for tick in ticks.split()), (game, short, path))

    def test_the_voices_the_test_has_a_pass_start_of_a_bank_of_two_tones_it_makes_up_are_the_models(self):
        self.stands(self.passed, f"const HUM = SOUNDS.effects.{self.WORD}.tones.{self.BANK}[0];")
        self.stands(self.passed, "const voiced = (record, file, rate, gain, tone = HUM) => ({record, file, rate, "
                    "left: gain, right: gain, reverb: true, priority: tone.priority, adsr1: tone.adsr1, "
                    "adsr2: tone.adsr2});")
        self.assertEqual(sorted(tones(self.passed)), ["marked", "panned", "shifted"])
        long = self.one(self.passed, r'const LONG = "([^"]+)",')
        rate, gain = self.table(self.passed, "const [rate, gain] = ", ";", 2)
        volume = int(self.one(self.passed, r"const heard = \[\{record, effect, tick: 1, pitch: null, volume: (\d+)\}\];"))
        marked = {**self.hum, **tones(self.passed)["marked"]}
        self.stands(self.passed, "const sounds = {...SOUNDS, effects: {HintFly: {...SOUNDS.effects.HintFly, tones: "
                    '{BANK: [marked, HUM]}}}}; assert.deepEqual(voices(heard, sounds, "BANK"), '
                    f'[{{...voiced(record, "{marked["file"]}", rate, gain, marked), reverb: false}}, '
                    "voiced(record, LONG, rate, gain)]);")
        got = voice_trace.call(self.sidecar(self.passed, ["marked", "HUM"]), "Row", "BANK", volume)
        parts = ("file", "rate", "reverb", "priority", "adsr1", "adsr2")
        self.assertEqual([[held[part] for part in parts] + held["gains"] for held in got],
                         [[tone["file"], rate, reverb, tone["priority"], tone["adsr1"], tone["adsr2"], gain, gain]
                          for tone, reverb in ((marked, False), ({**self.hum, "file": long}, True))])

    def test_the_voices_the_test_has_a_pass_start_of_an_effect_it_makes_up_part_as_the_models(self):
        file = tones(self.passed)["shifted"]["file"]
        own = int(self.one(self.passed, r"const bell = \{\.\.\.SOUNDS\.effects\.HintFly, volume: (\d+), "
                           r"tones: \{BANK: \[shifted\]\}\};"))
        bell = self.sidecar(self.passed, ["shifted"], volume=own)
        self.stands(self.passed, "const sounds = {...SOUNDS, effects: {...SOUNDS.effects, Bell: bell}}; "
                    'const asked = (volume, pitch) => voices([{record: {}, effect: "Bell", tick: 1, pitch, volume}], '
                    'sounds, "BANK"); const want = (volume, pitch) => keyed(sounds, "Bell", "BANK", volume, pitch)'
                    ".map((word) => sounded(word, sounds.volume));")
        self.stands(self.passed, f'assert.equal(voice.file, "{file}"); assert.deepEqual('
                    "[{rate: voice.rate, left: voice.left, right: voice.right}], want(volume, pitch));")
        after = ") {const [voice] = asked(volume, pitch);"
        for volume, to in self.table(self.passed, "for (const [volume, pitch] of ", after, 4):
            self.assertEqual([held["file"] for held in voice_trace.call(bell, "Row", "BANK", volume, to)], [file])
        volumes, pitches, size = self.one(self.passed, r"new Set\(\[([\d, ]+)\]\.flatMap\(\(volume\) => \[([\w, ]+)\]"
                                          r"\.map\(\(pitch\) => JSON\.stringify\(want\(volume, pitch\)\)\)\)\)\.size, "
                                          r"(\d+)\);")
        wants = {json.dumps(voice_trace.call(bell, "Row", "BANK", volume, to))
                 for volume in json.loads(f"[{volumes}]") for to in json.loads(f"[{pitches}]")}
        self.assertEqual(len(wants), int(size))

    def test_the_sides_the_test_has_a_pass_start_a_panned_tone_at_part_as_the_models(self):
        main = int(self.one(self.passed, r"const row = \{\.\.\.SOUNDS\.effects\.HintFly, tones: \{BANK: \[panned\]\}\}; "
                            r"const sounds = \{\.\.\.SOUNDS, volume: (\d+), effects: \{HintFly: row\}\};"))
        to, volume = self.one(self.passed, r"const \[voice\] = voices\(\[\{record: \{\}, "
                              rf'effect: "{self.WORD}", tick: 1, pitch: (-?\d+), volume: (\d+)\}}\], sounds, "BANK"\); '
                              rf'const \[word\] = keyed\(sounds, "{self.WORD}", "BANK", \2, \1\);')
        more = self.one(self.passed, rf'assert\.notEqual\(word\.left, keyed\(sounds, "{self.WORD}", "BANK", (\d+), {to}\)'
                        r"\[0\]\.left\);")
        self.stands(self.passed, "assert.deepEqual([voice.rate, voice.left, voice.right], "
                    f"Object.values(sounded(word, {main}))); assert.ok(voice.left > voice.right && voice.right > 0); "
                    f"assert.notDeepEqual(sounded(word, {main}), sounded(word, SOUNDS.volume)); "
                    f'assert.notEqual(word.pitch, keyed(sounds, "{self.WORD}", "BANK", {volume})[0].pitch);')
        panned, full = self.sidecar(self.passed, ["panned"], main=main), self.sidecar(self.passed, ["panned"])
        (held,) = voice_trace.call(panned, "Row", "BANK", int(volume), int(to))
        self.assertTrue(held["gains"][0] > held["gains"][1] > 0)
        self.assertNotEqual(held["gains"], voice_trace.call(full, "Row", "BANK", int(volume), int(to))[0]["gains"])
        self.assertNotEqual(held["pitch"], voice_trace.call(panned, "Row", "BANK", int(volume))[0]["pitch"])
        self.assertNotEqual(held["left"], voice_trace.call(panned, "Row", "BANK", int(more), int(to))[0]["left"])

    def test_the_voice_the_test_has_a_pass_start_of_an_asking_is_the_model_s_of_the_game_its_sidecar_says(self):
        effect, volume = self.one(self.passed, r'const heard = \[\{record, effect: "(\w+)", tick: 1, pitch: null, '
                                  r"volume: (\d+)\}\]; for \(const \[file, bank, rate, gain\] of ")
        self.stands(self.passed, f"const sounds = pub(file); const [tick] = sounds.effects.{effect}.tones[bank]; "
                    "assert.deepEqual(voices(heard, sounds, bank), [voiced(record, tick.file, rate, gain, tick)], file);")
        made = self.table(self.passed, "for (const [file, bank, rate, gain] of ", ") {const sounds = pub(file);", 2)
        self.assertEqual(sorted(file for file, *_ in made),
                         sorted(voice_trace.GAMES[key]["sounds_file"] for key in self.games))
        for key, tables in self.games.items():
            (bank, rate, gain), = [row[1:] for row in made if row[0] == voice_trace.GAMES[key]["sounds_file"]]
            (held,) = voice_trace.call(tables, effect, bank, int(volume))
            tone, = tables.effects[effect][1][bank]
            self.assertEqual([held["rate"], *held["gains"], held["reverb"]], [rate, gain, gain, True], key)
            self.assertEqual([held[part] for part in ("file", "priority", "adsr1", "adsr2")],
                             [tone[part] for part in ("file", "priority", "adsr1", "adsr2")], key)


if __name__ == "__main__":
    unittest.main()
