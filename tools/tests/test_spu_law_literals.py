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
from literals import Literals, digest, js, text, tones  # noqa: E402
from oddmap import spu, voice  # noqa: E402
from oddmap.fixed import s16  # noqa: E402


class PortLiterals(Literals):
    """the numbers the test holds the port to are the model's, over the indexes and banks' files the viewer ships
    and over the tones the test makes up"""
    # each call the test makes of an index it names, as written, and how often: one more is a run to make here
    KEYED = {'keyed(AO, "HintFly", E1, volume)': 2, 'keyed(AO, "HintFly", E1, 24, to)': 3,
             'keyed(AO, "HintFly", BANKS.AO[bank], 24, to)': 1, 'keyed(AO, "HintFly", E1, volume, to)': 1,
             "keyed(sounds, effect, BANKS[sounds.game][bank], 0)": 1, "keyed(sounds, effect, held, 0)": 1,
             "keyed(sounds, effect, held, 0, null)": 1, "keyed(sounds, effect, BANKS[sounds.game][bank], handed)": 1,
             'keyed(AE, "RedTick", MINES, volume)': 1, 'keyed(theirs, "RedTick", MINES, volume)': 1,
             'keyed(AE, "LCDScreen", MINES, 1)': 1, 'keyed(AO, "HintFly", E1, 50, 7)': 1,
             'keyed(sounds, "Row", bank, 0)': 1, 'keyed(sounds, "Row", bank, 0, 0)': 1,
             'keyed(carried, "Row", held, 24)': 1, 'keyed(carried, "Row", held, 24, 0)': 1,
             # the port's silence and its refusals, which no model answers
             'keyed(AO, "HintFly", NOWHERE, 50, 7)': 1, 'keyed(AE, "RedTick", NOWHERE, 50, 7)': 1,
             'keyed(AO, effect, E1, 50, 7)': 1, 'keyed(AE, "HintFly", MINES, 50, 7)': 1,
             'keyed(none, "RedTick", MINES, 35)': 1, 'keyed(none, "Bell", MINES, 35)': 1}
    NAMED = "E1"                    # the test's name for the file of the bank it asks most of
    MADE = 6                        # the calls it makes of a row of its own, a game's key in hand
    # how often the test asks each thing a model answers: once more is a run for a test here to make
    ASKED = {"asked": 6, "askedSides": 2, "balance": 1, "bend": 1, "clamp": 2, "gain": 2, "keyed": 32,
             "keyedLone": 1, "keyedNote": 5, "keyedSides": 6, "main": 1, "pitch": 12,
             "rate": 1, "repitch": 12, "sides": 9, "sounded": 12, "thirds": 1}

    def toned(self, *given):
        """(a bank whole and centred, its one tone) for the tone the test makes of a centre, a shift, a volume
        and a pan, each the test's own where none is given"""
        own = self.one(self.law, r"const tone = \(centre = (\d+), shift = (\d+), volume = (\d+), pan = (\d+)\) => "
                       r"\(\{centre, shift, volume, pan\}\);")
        fields = dict(zip(("centre", "shift", "volume", "pan"), [*given, *map(int, own[len(given):])]))
        made = voice_trace.bank(self.row, [{**self.hum, **fields}])
        return made, made.tones[self.row.program][0]

    def test_the_pitches_the_test_has_read_off_the_table_are_the_models_at_the_words_it_carries_there(self):
        held = self.one(self.law, r"const AROUND = \{([^{}]*)\};")
        around = {int(place): int(word, 0) for place, word in re.findall(r'"?(-?\d+)"?: (0x[0-9a-f]+|\d+)', held)}
        _, low = self.toned(127, 0)
        _, under = self.toned(120, 0)
        _, wide = self.toned(60, 129)
        _, wider = self.toned(60, 255)
        _, edge = self.toned(61, 0)
        read = [voice.pitch("AO", 0, low, around), voice.pitch("AO", 59, under, around),
                voice.repitch(70, 127, wide, around), voice.repitch(70, 127, wider, around),
                voice.repitch(0, 0, edge, around)]
        self.stands(self.law, f"const READ = {json.dumps(read)};")
        self.stands(self.law, "const read = [pitch(\"AO\", 0, tone(127, 0), AROUND), pitch(\"AO\", 59, tone(120, 0), "
                    "AROUND), repitch(70, 127, tone(60, 129), AROUND), repitch(70, 127, tone(60, 255), AROUND), "
                    "repitch(0, 0, tone(61, 0), AROUND)];")
        with self.assertRaisesRegex(ValueError, "a pitch read -112 halves"):
            voice.pitch("AO", 0, low, {-111: 1})
        self.stands(self.law, 'assert.throws(() => pitch("AO", 0, tone(127, 0), {"-111": 1}), /a pitch read -112 '
                    'halves/);')

    def test_the_calls_the_test_makes_are_the_ones_made_here(self):
        self.assertEqual(collections.Counter(re.findall(r"\bkeyed\(\w+, (?:[^()]|\(\w+\))*\)", self.law)), self.KEYED)
        self.assertEqual(len(re.findall(r"\bkeyed\(made\(", self.law)), self.MADE)
        self.assertEqual(collections.Counter(re.findall(rf"\b({'|'.join(self.ASKED)})\(", self.law)), self.ASKED)
        self.stands(self.law, 'const site = new URL("../../public/", import.meta.url); const load = (file) => '
                    'JSON.parse(readFileSync(new URL(file, site), "utf8")); '
                    f"const [{', '.join(self.games)}] = {json.dumps([key.lower() for key in self.games])}"
                    ".map((game) => load(`sounds_${game}.json`));")
        self.stands(self.law, "const BANKS = Object.fromEntries([AO, AE].map(({game, banks}) => [game, "
                    "Object.fromEntries(Object.entries(banks).map(([bank, file]) => [bank, load(file)]))]));")
        for key in self.games:
            self.assertEqual(voice_trace.GAMES[key]["sounds_file"], f"sounds_{key.lower()}.json")
        self.stands(self.law, f"const [{self.NAMED}, MINES] = [BANKS.{self.GAME}.{self.BANK}, BANKS.AE.MINES];")
        self.stands(self.law, f"const ROW = {self.GAME}.sounds.{self.WORD};")
        self.stands(self.law, "const made = (game, row) => ({game, sounds: {Row: row}}); const filed = (row, tones) => "
                    "({tones, keys: {[`${row.program}/${row.note}`]: tones.map((_, n) => n)}});")
        self.digested(self.law)

    TOLD = ("file", "pitch", "left", "right", "adsr1", "adsr2", "reverb", "priority", "rate")
    PAIRS = 6                       # the pairs the test holds by their numbers beside the digest

    def told(self, held):
        """a voice of a call's run and what a browser plays of it, as a line of the test's digest tells it"""
        return [held[part] for part in self.TOLD] + held["gains"]

    def test_the_digest_the_test_holds_every_effect_in_every_bank_to_is_of_its_own_game_s_model_s_voices(self):
        self.stands(self.law, "const told = (sounds, voice) => [voice.file, voice.pitch, voice.left, voice.right, "
                    "voice.adsr1, voice.adsr2, voice.reverb, voice.priority, "
                    "...Object.values(sounded(voice, sounds.volume))];")
        self.stands(self.law, "const under = (row) => [...row.in, ...row.silent].sort();")
        self.stands(self.law, "const swept = (sounds) => rows(sounds).flatMap(([effect, row]) => "
                    "under(row).map((bank) => {const voices = keyed(sounds, effect, BANKS[sounds.game][bank], 0); "
                    "return JSON.stringify([effect, bank, voices.map((v) => told(sounds, v))]);}));")
        self.stands(self.law, 'const rows = (sounds) => Object.entries(sounds.sounds).filter(([id]) => '
                    '!/^(seq|note)\\//.test(id));')
        self.stands(self.law, 'assert.equal(createHash("sha1").update(lines.join("\\n")).digest("hex"), '
                    "LAW[sounds.game]);")
        for key in self.games:
            swept = voice_trace.sweep(self.games[key])["effects"]
            lines = [js([word, bank, [self.told(held) for held in voices]])
                     for word, banks in swept.items() for bank, voices in banks.items()]
            self.stands(self.law, f'{key}: "{digest(lines)}"')

    def test_the_digest_the_test_holds_every_note_every_bank_keys_to_is_of_its_own_game_s_model_s_voices(self):
        notes = self.table(self.law, "const NOTES = ", ";", 5)
        self.stands(self.law, "const noted = (sounds) => Object.entries(BANKS[sounds.game]).flatMap(([bank, held]) => "
                    'Object.keys(held.keys).flatMap((key) => {const [program, note] = key.split("/").map(Number); '
                    "return NOTES.map(([velocity, pan, channel, left, right], n) => {const voices = keyedNote(sounds, "
                    "held, {program, note, velocity, pan, channel, left, right}); return JSON.stringify([bank, key, n, "
                    "voices.map((v) => told(sounds, v))]);});}));")
        for key in self.games:
            tables = self.games[key]
            lines = [js([bank, held, n, [self.told(voice) for voice in voice_trace.note(
                tables, bank, *map(int, held.split("/")), *note)]])
                for bank in tables.keys for held in tables.keys[bank] for n, note in enumerate(notes)]
            self.stands(self.law, f'{key}: "{digest(lines)}"')

    def test_the_digest_the_test_holds_every_note_with_no_row_every_bank_keys_to_is_of_its_game_s_model_s_voices(self):
        lones = self.rows(self.law, "const LONES = ", ";", 5)
        self.stands(self.law, "const lone = (sounds) => Object.entries(BANKS[sounds.game]).flatMap(([bank, held]) => "
                    'Object.keys(held.keys).flatMap((key) => {const [program, note] = key.split("/").map(Number); '
                    "return LONES.map(([volume, to], n) => {const voices = keyedLone(sounds, held, {program, note}, "
                    "volume, to); return JSON.stringify([bank, key, n, voices.map((v) => told(sounds, v))]);});}));")
        for key in self.games:
            tables = self.games[key]
            lines = [js([bank, held, n, [self.told(voice) for voice in voice_trace.lone(
                tables, bank, *map(int, held.split("/")), volume, to)]])
                for bank in tables.keys for held in tables.keys[bank] for n, (volume, to) in enumerate(lones)]
            self.stands(self.law, f'{key}: "{digest(lines)}"')

    def test_a_note_the_test_keys_at_no_velocity_or_volume_keys_as_the_model_keys_it(self):
        self.stands(self.law, "const at = (velocity, channel, left) => keyedNote(AO, E1, {program, note, velocity, "
                    "pan: 64, channel, left, right: 127});")
        self.stands(self.law, "const {program, note} = AO.sounds.HintFly;")
        tables = self.games["AO"]
        program, note = tables.effects["HintFly"][0].program, tables.effects["HintFly"][0].note
        self.assertEqual(voice_trace.note(tables, self.BANK, program, note, 0, 64, 127, 127, 127), [])
        sides = [[(held["left"], held["right"]) for held in voice_trace.note(tables, self.BANK, program, note, 100,
                                                                             64, channel, left, 127)]
                 for channel, left in ((127, 127), (0, 127), (127, 0))]
        self.assertTrue(all(left and right for left, right in sides[0]))
        self.assertTrue(all(not left and not right for left, right in sides[1]))
        self.assertTrue(all(not left and right for left, right in sides[2]))
        self.assertEqual(voice_trace.note(tables, self.BANK, 127, 0, 100, 64, 127, 127, 127), [])

    def test_the_voices_the_test_holds_each_of_its_pairs_to_are_its_own_game_s_model_s(self):
        self.stands(self.law, "for (const [sounds, effect, bank, ...voice] of PAIRS) {")
        self.stands(self.law, "assert.deepEqual(voices.map((v) => told(sounds, v)), voice.length ? [voice] : [], said);")
        pairs = re.findall(r"\[(AO|AE), (\"\w+\", \"\w+\"(?:, [^\[\]]*?)?)\]", self.one(
            self.law, r"const PAIRS = \[(.*?)\];"))
        self.assertEqual(len(pairs), self.PAIRS)
        for key, held in pairs:
            word, bank, *voice = json.loads(f"[{held}]")
            made = voice_trace.call(self.games[key], word, bank)
            self.assertEqual([self.told(got) for got in made], [voice] if voice else [], (key, word, bank))

    def test_the_volume_the_test_has_a_call_ask_its_player_for_and_the_sides_it_keys_are_the_models(self):
        self.stands(self.law, "for (const [sounds, calls] of [" + ", ".join(f"[{key}, CALLS_{key}]" for key in self.games)
                    + "]) for (const [effect, bank, volume, half, handed, side] of calls) {"
                    "const said = `${sounds.game} ${effect} ${bank} at ${volume}, half scale ${half}`; "
                    "assert.equal(asked(sounds, effect, volume, half), handed, said); "
                    "const [voice] = keyed(sounds, effect, BANKS[sounds.game][bank], handed); "
                    "assert.deepEqual([voice.left, voice.right], [side, side], said);}")
        for key, rows in (("AO", 7), ("AE", 8)):
            tables = self.games[key]
            for effect, bank, volume, half, handed, side in self.table(self.law, f"const CALLS_{key} = ", ";", rows):
                row = tables.effects[effect][0]
                scale = voice.HALF if half else 0
                self.assertEqual(voice.World(key, ()).asked(row, volume, scale), handed, (key, effect, volume, half))
                (held,) = voice_trace.call(tables, effect, bank, volume, half=half)
                self.assertEqual((held["left"], held["right"]), (side, side), (key, effect, bank, volume, half))
                self.assertEqual(voice_trace.call(tables, effect, bank, handed), [held])
        after = (') ["AO", "AE"].forEach((game, at) => assert.equal(asked(made(game, {...ROW, volume: own}), "Row", '
                 "volume, half), handed[at],")
        for own, volume, half, *handed in self.table(self.law, "for (const [own, volume, half, ...handed] of ", after, 22):
            for key, want in zip(("AO", "AE"), handed):
                asked = voice.World(key, ()).asked(self.row._replace(volume=own), volume, voice.HALF if half else 0)
                self.assertEqual(asked, want, (key, own, volume, half))
        after = ") assert.equal(thirds(volume), part,"
        for volume, part in self.table(self.law, "for (const [volume, part] of ", after, 16):
            self.assertEqual(voice.thirds(volume), part, volume)

    SIDED = 7                       # the calls at two sides the test holds by their numbers

    def test_the_voices_the_test_holds_a_call_at_two_sides_to_are_each_game_s_model_s(self):
        self.stands(self.law, "for (const [sounds, effect, bank, left, right, half, to, ...voice] of SIDED) {")
        self.stands(self.law, "const handed = askedSides(left, right, half); const voices = keyedSides(sounds, effect, "
                    "BANKS[sounds.game][bank], ...handed, to); assert.deepEqual(voices.map((v) => [v.pitch, v.left, "
                    "v.right]), [voice], said);}")
        rows = re.findall(r"\[(AO|AE), (\"\w+\", \"\w+\", [^\[\]]*)\]", self.one(self.law, r"const SIDED = \[(.*?)\];"))
        self.assertEqual(len(rows), self.SIDED)
        for key, held in rows:
            word, bank, left, right, half, to, *want = json.loads(f"[{held}]")
            (got,) = voice_trace.call(self.games[key], word, bank, to=to, half=half, sides=(left, right))
            self.assertEqual([got["pitch"], got["left"], got["right"]], want, (key, word, bank, left, right, half))
        self.assertTrue(any(key == "AE" for key, _ in rows) and any(key == "AO" for key, _ in rows))
        self.stands(self.law, 'assert.notDeepEqual(keyedSides(AE, "LCDScreen", MINES, 1, 1).map((v) => v.left), '
                    'keyed(AE, "LCDScreen", MINES, 1).map((v) => v.left));')
        self.assertNotEqual(voice_trace.call(self.games["AE"], "LCDScreen", "MINES", sides=(1, 1)),
                            voice_trace.call(self.games["AE"], "LCDScreen", "MINES", 1))
        self.stands(self.law, 'assert.deepEqual(keyedSides(AO, "HintFly", E1, 50, 50, 7), keyed(AO, "HintFly", E1, 50, 7));')
        self.assertEqual(voice_trace.call(self.tables, self.WORD, self.BANK, to=7, sides=(50, 50)),
                         voice_trace.call(self.tables, self.WORD, self.BANK, 50, 7))
        after = ") assert.deepEqual(askedSides(left, right, half), held,"
        for left, right, half, *held in self.table(self.law, "for (const [left, right, half, ...held] of ", after, 4):
            self.assertEqual(list(voice.World.asked_sides(left, right, voice.HALF if half else 0)), held, (left, right))

    def test_the_sides_the_test_holds_an_index_to_under_the_game_it_says_are_that_game_s_model_s(self):
        self.stands(self.law, 'const theirs = {...AE, game: "AO"};')
        after = (') {const [own] = keyed(AE, "RedTick", MINES, volume); '
                 "assert.deepEqual([own.left, own.right], [side, side], `${volume}`); "
                 'const [told] = keyed(theirs, "RedTick", MINES, volume); '
                 "assert.deepEqual([told.left, told.right], [other, other], `${volume} by Oddysee's law`);}")
        theirs = self.games["AE"]._replace(game="AO")
        for volume, side, other in self.table(self.law, "for (const [volume, side, other] of ", after, 15):
            for tables, want in ((self.games["AE"], side), (theirs, other)):
                (held,) = voice_trace.call(tables, "RedTick", "MINES", volume)
                self.assertEqual((held["left"], held["right"]), (want, want), (tables.game, volume))
        named = self.one(self.law, r"for \(const game of \[undefined, ([^\]]*)\]\) \{const none = \{\.\.\.AE, game\};")
        for game in [None, *json.loads(f"[{named}]")]:
            self.refused("no build of the library", voice.build, game)
        asked = (r'assert\.throws\(\(\) => (keyed\(none, "\w+", MINES, 35\)|keyedSides\(none, "Bell", MINES, 35, 35\)|'
                 r'asked\(none, "\w+", 35, false\)|pitch\(game, 60, tone\(\)\)|sides\(game, 50, 64, tone\(\)\)), '
                 r"/no build of the library/, `\$\{game\}`\);")
        self.assertEqual(len(re.findall(asked, self.law)), 7)

    def test_the_sides_the_test_holds_a_volume_to_are_the_models(self):
        after = f') {{const [held] = keyed({self.GAME}, "{self.WORD}", {self.NAMED}, volume);'
        for volume, side in self.table(self.law, "for (const [volume, side] of ", after, 25):
            self.assertEqual(self.voice(self.BANK, volume)["left"], side, volume)

    def test_the_pitches_the_test_holds_a_changed_voice_to_are_the_models(self):
        low, high, volume = -260, 260, 24
        hum = f'keyed({self.GAME}, "{self.WORD}", {self.NAMED}, {volume}, to)'
        self.stands(self.law, f"for (let to = {low}; to <= {high}; to++) {{if (to === 0) continue; "
                    f"const [{{pitch: word}}] = {hum}; if (runs.at(-1) !== word) runs.push(to, word);}}")
        runs = []
        for to in (to for to in range(low, high + 1) if to):
            word = self.voice(self.BANK, volume, to)["pitch"]
            if runs[-1:] != [word]:
                runs += [to, word]
        self.stands(self.law, f"assert.deepEqual(runs, {json.dumps(runs)});")
        after = (f") if (word === null) assert.throws(() => {hum}, /off its table/, `${{to}}`); "
                 f"else assert.equal({hum}[0].pitch, word, `${{to}}`);")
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
                 f'keyed({self.GAME}, "{self.WORD}", BANKS.{self.GAME}[bank], {volume}, to);')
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
        main = f"{self.GAME}.volume"
        coarse = int(self.one(self.law, rf"sounded\(held, {re.escape(main)}, (\d+)\)\.rate"))
        self.stands(self.law, f"assert.equal(sounded(held, {main}, {coarse}).rate, "
                    f"{text(self.voice(self.BANK, volume, to, coarse)['rate'])});")
        self.stands(self.law, f'assert.equal(sounded(keyed({self.GAME}, "{self.WORD}", {self.NAMED}, volume)[0], '
                    f"{main}).rate, {text(self.voice(self.BANK, volume)['rate'])});")

    def test_the_pitches_the_test_asks_of_tones_of_its_own_are_the_models(self):
        sha, first, second, last = self.table(self.law, "const [sha, first, second, last] = ",
                                              f"; for (const game of {json.dumps(list(self.games))}) {{const table = [];", 4)
        self.stands(self.law, "for (let note = 60; note < 72; note++) for (let shift = 0; shift < 128; shift += 8) "
                    "table.push(pitch(game, note, tone(60, shift))); assert.equal(digest(table), sha, game); "
                    "assert.deepEqual([table[0], table[1], table[191]], [first, second, last], game);}")
        for key in self.games:
            table = [voice.pitch(key, note, self.toned(60, shift)[1])
                     for note in range(60, 72) for shift in range(0, 128, 8)]
            self.assertEqual([spu.digest(table), table[0], table[1], table[191]], [sha, first, second, last], key)
        after = ') if (word === null) assert.throws(() => pitch("AO", note, tone(centre, shift)), /off its table/);'
        for note, centre, shift, word in self.table(self.law, "for (const [note, centre, shift, word] of ", after, 18):
            self.answers(word, "off its table", voice.pitch, "AO", note, self.toned(centre, shift)[1])
        after = (') ["AE", "AO"].forEach((game, at) => {const [word, said] = [words[at], '
                 "`${game}: ${note} of ${centre} and ${shift}`]; if (word === null) "
                 "assert.throws(() => pitch(game, note, tone(centre, shift)), /off its table/, said); "
                 "else assert.equal(pitch(game, note, tone(centre, shift)), word, said);});")
        apart = self.table(self.law, "for (const [note, centre, shift, ...words] of ", after, 27)
        for note, centre, shift, *words in apart:
            for key, word in zip(("AE", "AO"), words):
                self.answers(word, "off its table", voice.pitch, key, note, self.toned(centre, shift)[1])
        self.assertTrue(any(theirs != ours for *_, theirs, ours in apart))
        before = "for (const [note, fine, centre, shift, word] of "
        after = ") if (word === null) assert.throws(() => repitch(note, fine, tone(centre, shift)), /off its table/);"
        for note, fine, centre, shift, word in self.table(self.law, before, after, 20):
            self.answers(word, "off its table", voice.repitch, note, fine, self.toned(centre, shift)[1])
        after = ") assert.deepEqual(bend(to), [semitones, fine],"
        for to, semitones, fine in self.table(self.law, "for (const [to, semitones, fine] of ", after, 12):
            self.assertEqual(voice.bend(to), (semitones, fine), to)

    def test_the_volumes_and_the_sides_the_test_asks_of_tones_of_its_own_are_the_models(self):
        least = int(self.one(self.law, r"\) \{assert\.equal\(clamp\(volume\), held, `\$\{volume\}`\); "
                             r"assert\.equal\(clamp\(volume, (\d+)\), low,"))
        self.assertEqual([voice.build(key).least for key in ("AO", "AE")], [voice.QUIET, least])
        for volume, held, low in self.table(self.law, "for (const [volume, held, low] of ",
                                            ") {assert.equal(clamp(volume), held,", 11):
            self.assertEqual((voice.clamp(volume), voice.clamp(volume, least)), (held, low), volume)
        after = ") assert.deepEqual(balance(left, right), [volume, pan],"
        for left, right, volume, pan in self.table(self.law, "for (const [left, right, volume, pan] of ", after, 10):
            self.assertEqual(voice.balance(left, right), (volume, pan), (left, right))
        before = "for (const [volume, pan, loud, across, left, right] of "
        for key, rows in (("AO", 24), ("AE", 28)):
            after = f') assert.deepEqual(sides("{key}", volume, pan, tone(60, 0, loud, across)), [left, right],'
            for volume, pan, loud, across, left, right in self.table(self.law, before, after, rows):
                made, held = self.toned(60, 0, loud, across)
                self.assertEqual(voice.sides(key, volume, pan, made, self.row.program, held), (left, right),
                                 (key, volume, pan, loud, across))
        after = ") assert.equal(main(volume), word,"
        for volume, word in self.table(self.law, "for (const [volume, word] of ", after, 6):
            self.assertEqual(voice.main(volume), word, volume)
        for word, hertz in self.table(self.law, "for (const [word, hertz] of ", ") assert.equal(rate(word), hertz,", 7):
            self.assertEqual(voice.rate(word), hertz, word)
        for word, part in self.table(self.law, "for (const [word, part] of ", ") assert.equal(gain(word), part,", 3):
            self.assertEqual(voice.gain(word), part, word)
        *words, none = self.one(self.law, r"for \(const word of \[([^\]]*)\]\) assert\.throws\(\(\) => gain\(word\), "
                                r"/no fixed volume/\);").split(", ")
        self.assertEqual((len(words), none), (3, "NaN"))
        for word in words:
            self.refused("no fixed volume", voice.gain, int(word, 0))

    def own_tones(self):
        """the test's hum is the tone the hint fly's row keys in the bank it asks most of, and the tones it
        makes of it are its own"""
        self.stands(self.law, f"const [HUM] = tones(ROW, {self.NAMED});")
        self.assertEqual(sorted(tones(self.law)), ["below", "falls", "loud", "one", "sharp", "shifted", "two"])

    def tone(self, name):
        """(a bank whole and centred, its one tone) for a tone the test makes of the hum's"""
        made = voice_trace.bank(self.row, [{**self.hum, **tones(self.law)[name]}])
        return made, made.tones[self.row.program][0]

    def test_the_voices_the_test_holds_of_a_row_of_two_tones_of_its_own_are_the_models(self):
        self.own_tones()
        text = self.law
        names, volume, to, held = self.one(text, r'assert\.deepEqual\(keyed\(made\("AO", ROW\), "Row", filed\(ROW, '
                                           r"\[(\w+(?:, \w+)*)\]\), (\d+), (-?\d+)\), \[(.*?)\]\); assert\.notDeepEqual")
        names = names.split(", ")
        held = re.findall(r'\{file: "(\w+)", pitch: repitch\((\d+), (\d+), (\w+)\), left: sides\("AO", (\d+), (\d+), \4\)'
                          r'\[0\], right: sides\("AO", \5, \6, \4\)\[1\], adsr1: ([\w.]+), adsr2: ([\w.]+), '
                          r"reverb: (\w+), priority: (\d+)\}", held)
        got = voice_trace.call(self.indexed(self.law, names), "Row", "BANK", int(volume), int(to))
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
        self.stands(text, 'assert.notDeepEqual(sides("AO", 50, 64, two), sides("AO", 50, 64, one)); '
                    "assert.notEqual(repitch(60, 16, two), repitch(60, 16, one));")
        self.assertNotEqual((got[0]["left"], got[0]["right"]), (got[1]["left"], got[1]["right"]))
        self.assertNotEqual(got[0]["pitch"], got[1]["pitch"])

    def test_a_pitch_of_none_and_one_of_zero_part_on_the_model_as_the_test_has_them_part(self):
        self.own_tones()
        text = self.law
        made = self.indexed(self.law, [self.one(text, r"const bank = filed\(ROW, \[(\w+)\]\); assert\.equal\(")])
        volume, to, note, fine, name = self.one(text, r'assert\.equal\(keyed\(made\("AO", ROW\), "Row", bank, (\d+), '
                                                r"(-?\d+)\)\[0\]\.pitch, repitch\((\d+), (-?\d+), (\w+)\)\);")
        changed = voice_trace.call(made, "Row", "BANK", int(volume), int(to))[0]["pitch"]
        self.assertEqual(changed, voice.repitch(int(note), int(fine), self.tone(name)[1]))
        self.stands(text, f'assert.equal(keyed(made("AO", ROW), "Row", bank, {volume})[0].pitch, '
                    f'pitch("AO", {note}, {name})); '
                    f'assert.notEqual(repitch({note}, {fine}, {name}), pitch("AO", {note}, {name}));')
        keyed = voice_trace.call(made, "Row", "BANK", int(volume))[0]["pitch"]
        self.assertEqual(keyed, voice.pitch("AO", int(note), self.tone(name)[1]))
        self.assertNotEqual(changed, keyed)

    def test_a_tone_that_reads_off_the_table_as_keyed_is_refused_by_the_model_as_the_test_has_it(self):
        self.own_tones()
        text = self.law
        note, name = self.one(text, r"const row = \{\.\.\.ROW, note: (\d+)\}; const bank = filed\(row, \[(\w+)\]\);")
        made = self.indexed(self.law, [name], note=int(note))
        above, fine = self.one(text, rf"assert\.doesNotThrow\(\(\) => repitch\((\d+), (\d+), {name}\)\);")
        voice.repitch(int(above), int(fine), self.tone(name)[1])
        refusals = re.findall(r'assert\.throws\(\(\) => keyed\(made\("AO", row\), "Row", bank, (\d+)'
                              r"(?:, (\d+) \* (\d+))?\), /off its table/\);", text)
        self.assertEqual([bool(by) for _, _, by in refusals], [True, False])
        for volume, semitones, by in refusals:
            to = int(semitones) * int(by) if by else None
            self.refused("off its table", voice_trace.call, made, "Row", "BANK", int(volume), to)

    def test_the_voices_the_test_holds_of_a_row_of_tones_the_builds_read_apart_are_each_game_s_model_s(self):
        note, names = self.one(self.law, r"const row = \(volume\) => \(\{\.\.\.ROW, note: (\d+), volume\}\); "
                               r"const bank = filed\(row\(0\), \[(\w+(?:, \w+)*)\]\);")
        after = (') assert.deepEqual(keyed(made(game, row(own)), "Row", bank, volume, to)'
                 ".flatMap((voice) => [voice.pitch, voice.left, voice.right]), words,")
        made = self.table(self.law, "for (const [game, own, volume, to, ...words] of ", after, 12)
        for game, own, volume, to, *words in made:
            tables = self.indexed(self.law, names.split(", "), game=game, note=int(note), volume=own)
            got = voice_trace.call(tables, "Row", "BANK", volume, to)
            self.assertEqual([held[part] for held in got for part in ("pitch", "left", "right")], words,
                             (game, own, volume, to))
        self.assertEqual({game for game, *_ in made}, set(self.games))
        game, own, volume, lefts = self.one(
            self.law, r'const theirs = made\("(\w+)", row\((\d+)\)\); assert\.deepEqual\(keyed\(theirs, "Row", bank, '
            r'asked\(theirs, "Row", (\d+), true\)\)\.map\(\(voice\) => voice\.left\), (\[[\d, ]*\])\);')
        tables = self.indexed(self.law, names.split(", "), game=game, note=int(note), volume=int(own))
        self.assertEqual([held["left"] for held in voice_trace.call(tables, "Row", "BANK", int(volume), half=True)],
                         json.loads(lefts))

    def test_a_voice_keyed_at_a_pitch_of_none_is_played_at_a_rate_of_none_by_the_model_as_the_test_has_it(self):
        side, part = self.table(self.law, "const [side, part] = ", ";", 2)
        game, note, name, main = self.one(
            self.law, r'const sounds = made\("(\w+)", \{\.\.\.ROW, note: (\d+)\}\); '
            r'const bank = filed\(sounds\.sounds\.Row, \[(\w+)\]\); const \[still\] = keyed\(sounds, "Row", bank, 0\); '
            r"assert\.deepEqual\(\[still\.pitch, still\.left, still\.right\], \[0, side, side\]\); "
            r"assert\.deepEqual\(sounded\(still, (\d+)\), \{rate: 0, left: part, right: part\}\);")
        tables = self.indexed(self.law, [name], main=int(main), game=game, note=int(note))
        (still,) = voice_trace.call(tables, "Row", "BANK")
        self.assertEqual([still[part] for part in ("pitch", "left", "right", "rate", "gains")],
                         [0, side, side, 0, [part, part]])
        to, word, rate = self.one(self.law, r'const \[moved\] = keyed\(sounds, "Row", bank, 0, (-?\d+)\); '
                                  rf"assert\.deepEqual\(\[moved\.pitch, sounded\(moved, {main}\)\.rate\], "
                                  r"\[(\d+), ([\d.]+)\]\);")
        (moved,) = voice_trace.call(tables, "Row", "BANK", 0, int(to))
        self.assertEqual((moved["pitch"], moved["rate"]), (int(word), float(rate)))

    def test_what_the_test_has_a_browser_play_of_a_voice_it_alters_is_the_models(self):
        _, _, word, side, speed, _ = self.table(self.law, "const [volume, to, word, side, speed, part] = ", ";", 6)
        main = f"{self.GAME}.volume"

        def played(volume=self.tables.volume, **altered):
            held = types.SimpleNamespace(**{"pitch": word, "left": side, "right": side, **altered})
            return voice_trace.played(held, volume, voice_trace.GRID)

        self.stands(self.law, f"assert.deepEqual(sounded(held, {main}, {voice_trace.GRID}), sounded(held, {main}));")
        right, other, left, none = self.one(self.law, r"assert\.deepEqual\(sounded\(\{\.\.\.held, right: (\d+)\}, "
                                            r"(\d+)\), \{rate: speed, left: ([\d.]+), right: (\d+)\}\);")
        self.assertEqual(played(int(other), right=int(right)), {"rate": speed, "gains": [float(left), float(none)]})
        fast, rate = self.one(self.law, r"assert\.equal\(sounded\(\{\.\.\.held, pitch: (0x[0-9a-f]+)\}, "
                              rf"{re.escape(main)}\)\.rate, ([\d.]+)\);")
        self.assertEqual(played(pitch=int(fast, 0))["rate"], float(rate))
        full = re.findall(r"assert\.throws\(\(\) => sounded\(\{\.\.\.held, (left|right): (0x[0-9a-f]+)\}, "
                          rf"{re.escape(main)}\), /no fixed volume/\);", self.law)
        self.assertEqual([name for name, _ in full], ["left", "right"])
        for name, value in full:
            self.refused("no fixed volume", lambda: played(**{name: int(value, 0)}))


if __name__ == "__main__":
    unittest.main()
